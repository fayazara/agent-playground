import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, createFileRoute } from "@tanstack/react-router"
import { CaretDownIcon, PauseIcon, PlayIcon, WarningCircleIcon, XIcon } from "@phosphor-icons/react"
import { getActivity, getActivityFilters } from "@/server/fns/activity"
import type { ActivityView } from "@/server/shop/activity"
import { ACTIVITY_CHANNELS, isActivityChannel, type ActivityChannel } from "@/server/shop/activity-core"
import { agentDefById, describeIdentity } from "@/server/shop/agent-identity"
import { Badge } from "@/components/ui/badge"
import { Button, buttonClass } from "@/components/ui/button"
import { cn } from "@/components/ui/cn"
import { Select } from "@/components/ui/field"
import { AgentMark } from "@/components/account/agent-logo"
import { AccountHeading, CopyButton, Empty } from "@/components/account/parts"
import { pageHead } from "@/components/seo"

interface Search {
  agent?: string
  app?: string
  channel?: ActivityChannel
  errors?: boolean
}

const PAGE = 40
const POLL_MS = 2500

export const Route = createFileRoute("/account/activity")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    agent: typeof s.agent === "string" && s.agent ? s.agent.slice(0, 80) : undefined,
    app: typeof s.app === "string" && s.app ? s.app.slice(0, 60) : undefined,
    channel: isActivityChannel(s.channel) ? s.channel : undefined,
    errors: s.errors === true || s.errors === "true" ? true : undefined,
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const [page, filters] = await Promise.all([getActivity({ data: toQuery(deps) }), getActivityFilters()])
    return { page, filters }
  },
  head: () => pageHead({ title: "Activity", description: "A live timeline of everything agents and API keys do on your account." }),
  component: ActivityPage,
})

const toQuery = (s: Search) => ({ limit: PAGE, agent: s.agent, app: s.app, channel: s.channel, errors: s.errors })

const CHANNEL_LABEL: Record<ActivityChannel, string> = {
  mcp: "MCP",
  api: "REST API",
  webmcp: "WebMCP",
  markdown: "Markdown",
  web: "Website",
  oauth: "OAuth",
  auth: "Sign-in",
  account: "Account",
}

/* ------------------------------- formatting ------------------------------- */

const timeFmt = new Map<string, Intl.DateTimeFormat>()
function fmt(tz: string, kind: "time" | "day" | "full" | "key") {
  const id = `${tz}|${kind}`
  let f = timeFmt.get(id)
  if (!f) {
    const o: Record<typeof kind, Intl.DateTimeFormatOptions> = {
      time: { hour: "numeric", minute: "2-digit", second: "2-digit" },
      day: { weekday: "long", month: "long", day: "numeric" },
      full: { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", timeZoneName: "short" },
      key: { year: "numeric", month: "2-digit", day: "2-digit" },
    }
    try {
      f = new Intl.DateTimeFormat("en-US", { ...o[kind], timeZone: tz })
    } catch {
      f = new Intl.DateTimeFormat("en-US", { ...o[kind], timeZone: "UTC" })
    }
    timeFmt.set(id, f)
  }
  return f
}

function dayHeading(iso: string, tz: string, now = Date.now()) {
  const key = (t: number) => fmt(tz, "key").format(t)
  const t = new Date(iso).getTime()
  if (key(t) === key(now)) return "Today"
  if (key(t) === key(now - 86_400_000)) return "Yesterday"
  return fmt(tz, "day").format(t)
}

const duration = (ms: number | null) => (ms == null ? "" : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`)

/* --------------------------------- the page --------------------------------- */

function ActivityPage() {
  const data = Route.useLoaderData()
  const search = Route.useSearch()
  // Filters live in the URL: a new filter is a new feed.
  return <Feed key={JSON.stringify(search)} initial={data.page} filters={data.filters} search={search} />
}

type Filters = Awaited<ReturnType<typeof getActivityFilters>>

function Feed({ initial, filters, search }: { initial: Awaited<ReturnType<typeof getActivity>>; filters: Filters; search: Search }) {
  const navigate = Route.useNavigate()
  const { user } = Route.useRouteContext()
  const query = useMemo(() => toQuery(search), [search])

  const [items, setItems] = useState<ActivityView[]>(initial.items)
  const [hasMore, setHasMore] = useState(initial.hasMore)
  const [fresh, setFresh] = useState<Set<number>>(new Set())
  const [open, setOpen] = useState<Set<number>>(new Set())
  const [paused, setPaused] = useState(false)
  const [visible, setVisible] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [tz, setTz] = useState(filters.timeZone)
  const [loadError, setLoadError] = useState(false)

  const topRef = useRef(initial.items[0]?.seq ?? initial.cursor)
  useEffect(() => {
    topRef.current = items[0]?.seq ?? topRef.current
  }, [items])

  // The edge guessed the visitor's time zone for the server render; the browser knows it.
  useEffect(() => {
    try {
      setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || filters.timeZone)
    } catch {
      /* keep the guess */
    }
  }, [filters.timeZone])

  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState === "visible")
    onVis()
    document.addEventListener("visibilitychange", onVis)
    return () => document.removeEventListener("visibilitychange", onVis)
  }, [])

  const freshTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const poll = useCallback(async () => {
    const page = await getActivity({ data: { ...query, after: topRef.current } })
    setLoadError(false)
    if (page.hasMore) {
      // More happened than one page holds: start over from the newest.
      const first = await getActivity({ data: query })
      setItems(first.items)
      setHasMore(first.hasMore)
      return
    }
    if (!page.items.length) return
    setItems((prev) => {
      const seen = new Set(prev.map((r) => r.seq))
      return [...page.items.filter((r) => !seen.has(r.seq)), ...prev]
    })
    setFresh(new Set(page.items.map((r) => r.seq)))
    clearTimeout(freshTimer.current)
    freshTimer.current = setTimeout(() => setFresh(new Set()), 900)
  }, [query])

  // Poll while live and the tab is in view. Coming back to the tab (or resuming) catches up straight away.
  const ranOnce = useRef(false)
  useEffect(() => {
    if (paused || !visible) return
    let alive = true
    let timer: ReturnType<typeof setTimeout>
    const loop = async () => {
      try {
        await poll()
      } catch {
        if (alive) setLoadError(true)
      }
      if (alive) timer = setTimeout(loop, POLL_MS)
    }
    timer = setTimeout(loop, ranOnce.current ? 0 : POLL_MS)
    ranOnce.current = true
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [paused, visible, poll])
  useEffect(() => () => clearTimeout(freshTimer.current), [])

  async function showEarlier() {
    const last = items[items.length - 1]
    if (!last || loadingMore) return
    setLoadingMore(true)
    try {
      const page = await getActivity({ data: { ...query, before: last.seq } })
      setItems((prev) => {
        const seen = new Set(prev.map((r) => r.seq))
        return [...prev, ...page.items.filter((r) => !seen.has(r.seq))]
      })
      setHasMore(page.hasMore)
    } catch {
      setLoadError(true)
    }
    setLoadingMore(false)
  }

  const groups = useMemo(() => {
    const out: Array<{ key: string; label: string; rows: ActivityView[] }> = []
    const now = Date.now()
    for (const r of items) {
      const key = fmt(tz, "key").format(new Date(r.createdAt))
      const last = out[out.length - 1]
      if (last?.key === key) last.rows.push(r)
      else out.push({ key, label: dayHeading(r.createdAt, tz, now), rows: [r] })
    }
    return out
  }, [items, tz])

  const filtered = !!(search.agent || search.app || search.channel || search.errors)
  const set = (patch: Partial<Search>) => void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  const appsByVendor = useMemo(() => {
    const m = new Map<string, Filters["apps"]>()
    for (const a of filters.apps) m.set(a.vendor ?? "Other", [...(m.get(a.vendor ?? "Other") ?? []), a])
    return [...m.entries()]
  }, [filters.apps])

  return (
    <div>
      <AccountHeading
        title="Activity"
        intro="Everything your agents and API keys do on your account, in order, as it happens."
        action={<LiveToggle paused={paused} onToggle={() => setPaused((p) => !p)} />}
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Select className="w-[calc(50%-0.25rem)] sm:w-auto sm:min-w-44" value={search.agent ?? ""} aria-label="Filter by agent or key" onChange={(e) => set({ agent: e.target.value || undefined })}>
          <option value="">Anyone</option>
          {filters.actors.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
          {search.agent && !filters.actors.some((a) => a.id === search.agent) ? <option value={search.agent}>Selected agent</option> : null}
        </Select>
        <Select className="w-[calc(50%-0.25rem)] sm:w-auto sm:min-w-44" value={search.app ?? ""} aria-label="Filter by app" onChange={(e) => set({ app: e.target.value || undefined })}>
          <option value="">Any app</option>
          {appsByVendor.map(([vendor, apps]) => (
            <optgroup key={vendor} label={vendor}>
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </optgroup>
          ))}
          {search.app && !filters.apps.some((a) => a.id === search.app) ? <option value={search.app}>{search.app}</option> : null}
        </Select>
        <Select className="w-[calc(50%-0.25rem)] sm:w-auto sm:min-w-40" value={search.channel ?? ""} aria-label="Filter by channel" onChange={(e) => set({ channel: (e.target.value || undefined) as ActivityChannel | undefined })}>
          <option value="">Every channel</option>
          {ACTIVITY_CHANNELS.map((c) => (
            <option key={c} value={c}>
              {CHANNEL_LABEL[c]}
            </option>
          ))}
        </Select>
        <button
          type="button"
          aria-pressed={!!search.errors}
          onClick={() => set({ errors: search.errors ? undefined : true })}
          className={cn(
            "inline-flex h-11 items-center gap-2 rounded-full px-4 text-[0.9375rem] font-medium transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96]",
            search.errors ? "bg-danger-soft text-danger" : "bg-card text-ink-2 shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-paper-2 hover:text-ink",
          )}
        >
          <WarningCircleIcon size={17} weight={search.errors ? "fill" : "regular"} /> Errors only
        </button>
        {filtered ? (
          <button
            type="button"
            onClick={() => void navigate({ search: {}, replace: true })}
            className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-sm text-ink-2 transition-[color,transform] duration-150 ease-[var(--ease-out)] hover:text-ink active:scale-[0.96]"
          >
            <XIcon size={14} /> Clear
          </button>
        ) : null}
      </div>

      {loadError ? (
        <p role="status" className="mb-4 rounded-2xl bg-paper-2 px-5 py-3 text-sm text-ink-2">
          Couldn&rsquo;t refresh just now. We&rsquo;ll keep trying.
        </p>
      ) : null}

      {items.length === 0 ? (
        filtered ? (
          <Empty
            title="Nothing matches"
            body="No activity fits these filters yet. New activity shows up here as it happens."
            action={
              <Button variant="secondary" onClick={() => void navigate({ search: {}, replace: true })}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <Empty
            title="No activity yet"
            body="When an assistant or an API key uses your account, each step it takes will appear here as it happens. Connect one to get started."
            action={
              <Link to="/account/agents" className={buttonClass()}>
                Connect an agent
              </Link>
            }
          />
        )
      ) : (
        <div className="space-y-8">
          {groups.map((g) => (
            <section key={g.key} aria-label={g.label}>
              <h3 suppressHydrationWarning className="mb-2 px-1 text-sm font-medium text-ink-2">
                {g.label}
              </h3>
              <ul className="divide-y divide-line rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--color-line)]">
                {g.rows.map((r) => (
                  <Row
                    key={r.seq}
                    item={r}
                    tz={tz}
                    ownerName={user.name}
                    isFresh={fresh.has(r.seq)}
                    expanded={open.has(r.seq)}
                    onToggle={() =>
                      setOpen((prev) => {
                        const next = new Set(prev)
                        if (!next.delete(r.seq)) next.add(r.seq)
                        return next
                      })
                    }
                  />
                ))}
              </ul>
            </section>
          ))}
          {hasMore ? (
            <div className="flex justify-center">
              <Button variant="secondary" onClick={showEarlier} disabled={loadingMore}>
                {loadingMore ? "Loading…" : "Show earlier"}
              </Button>
            </div>
          ) : null}
        </div>
      )}

      <p className="mt-8 text-xs leading-relaxed text-ink-3">
        Activity is kept for 30 days. Passwords, card numbers, security codes and keys are never recorded.
      </p>
    </div>
  )
}

function LiveToggle({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={!paused}
      onClick={onToggle}
      className="inline-flex h-10 items-center gap-2.5 rounded-full bg-card pr-4 pl-3.5 text-sm font-medium shadow-[inset_0_0_0_1px_var(--color-line)] transition-[background-color,transform] duration-150 ease-[var(--ease-out)] hover:bg-paper-2 active:scale-[0.96]"
    >
      <span aria-hidden className={cn("relative size-2 rounded-full", paused ? "bg-ink-3" : "live-dot bg-moss")} />
      <span className="w-12 text-left">{paused ? "Paused" : "Live"}</span>
      {paused ? <PlayIcon size={14} weight="fill" className="text-ink-2" /> : <PauseIcon size={14} weight="fill" className="text-ink-2" />}
      <span className="sr-only">{paused ? "Resume live updates" : "Pause live updates"}</span>
    </button>
  )
}

/* ----------------------------------- rows ----------------------------------- */

/** True when the summary already contains the error message, so the row needn't show it twice. */
const norm = (s: string) => s.toLowerCase().replace(/[.\s"“”]+/g, " ").trim()
const repeats = (summary: string, error: string) => norm(summary).includes(norm(error))

function who(item: ActivityView, ownerName: string) {
  if (item.actor.type === "person") {
    const stranger = item.actor.name === "Someone"
    // A failed sign-in from a script or agent shows what made it, not just "Someone".
    if (stranger && item.agent && agentDefById(item.agent.id))
      return { name: item.agent.label, mark: "agent" as const, sub: null as string | null, markName: item.agent.label }
    return { name: stranger ? "Someone" : "You", mark: stranger ? ("stranger" as const) : ("owner" as const), sub: null as string | null, markName: stranger ? "Someone" : ownerName }
  }
  const name = item.actor.name ?? (item.actor.type === "api_key" ? "API key" : "Agent")
  const label = item.agent?.label ?? null
  // Show the product behind a call only when it adds something to the name we already show.
  const sub = label && !name.toLowerCase().includes(label.split(" ")[0]!.toLowerCase()) ? label : null
  return { name, mark: "agent" as const, sub, markName: name }
}

function Row({ item, tz, ownerName, expanded, isFresh, onToggle }: { item: ActivityView; tz: string; ownerName: string; expanded: boolean; isFresh: boolean; onToggle: () => void }) {
  const w = who(item, ownerName)
  const failed = item.outcome === "error"
  const panel = `activity-${item.seq}`
  return (
    <li className={cn("grid grid-rows-[1fr] first:rounded-t-2xl last:rounded-b-2xl", isFresh && "activity-enter")}>
      <div className="min-h-0">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={panel}
          onClick={onToggle}
          className="group/row flex w-full items-start gap-3 px-3.5 py-3.5 text-left transition-colors duration-150 ease-[var(--ease-out)] hover:bg-paper focus-visible:relative focus-visible:z-10 focus-visible:rounded-2xl focus-visible:outline-offset-[-2px] sm:gap-3.5 sm:px-4"
        >
          <span className="group/tip relative mt-0.5">
            <AgentMark appId={item.agent?.id} name={w.markName} kind={w.mark} />
            {item.agent ? (
              <span
                role="tooltip"
                className="pointer-events-none absolute top-full left-0 z-30 mt-2 hidden w-max max-w-[17rem] rounded-lg bg-ink px-2.5 py-1.5 text-xs leading-snug text-paper opacity-0 shadow-[var(--shadow-pop)] transition-opacity duration-150 md:block md:group-hover/tip:opacity-100 md:group-hover/tip:delay-300"
              >
                {describeIdentity(item.agent)}
              </span>
            ) : null}
          </span>

          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] leading-snug text-pretty text-ink">{item.summary}</span>
            <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-2">
              <span className="font-medium text-ink">{w.name}</span>
              {w.sub ? <span className="text-ink-3">{w.sub}</span> : null}
              <span className="rounded-md bg-paper-2 px-1.5 py-0.5 text-[0.6875rem] leading-none font-medium tracking-wide text-ink-2 uppercase">{CHANNEL_LABEL[item.channel]}</span>
              {failed ? <span className="rounded-md bg-danger-soft px-1.5 py-0.5 text-[0.6875rem] leading-none font-medium tracking-wide text-danger uppercase">Failed</span> : null}
            </span>
            {failed && item.errorMessage && !repeats(item.summary, item.errorMessage) ? <span className="mt-1.5 line-clamp-2 block text-sm text-danger">{item.errorMessage}</span> : null}
          </span>

          <span className="flex shrink-0 items-start gap-2">
            <span className="text-right">
              <time suppressHydrationWarning dateTime={item.createdAt} className="block text-sm tabular-nums text-ink-2">
                {fmt(tz, "time").format(new Date(item.createdAt))}
              </time>
              <span className="mt-0.5 block text-xs tabular-nums text-ink-3">{duration(item.durationMs)}</span>
            </span>
            <CaretDownIcon size={14} aria-hidden className={cn("mt-1 hidden text-ink-3 transition-transform duration-200 ease-[var(--ease-out)] sm:block", expanded && "rotate-180")} />
          </span>
        </button>

        <div id={panel} inert={!expanded} className={cn("grid transition-[grid-template-rows] duration-200 ease-[var(--ease-out)]", expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
          <div className="min-h-0 overflow-hidden">
            <Details item={item} tz={tz} />
          </div>
        </div>
      </div>
    </li>
  )
}

const CONFIDENCE_TONE = { verified: "moss", declared: "neutral", guessed: "clay" } as const

function Details({ item, tz }: { item: ActivityView; tz: string }) {
  const hasInput = item.input !== null && item.input !== undefined && !(typeof item.input === "object" && Object.keys(item.input as object).length === 0)
  const json = hasInput ? JSON.stringify(item.input, null, 2) : ""
  const rows: Array<[string, React.ReactNode]> = [
    ["Action", <code key="a" className="break-all">{item.action}</code>],
    ["Channel", CHANNEL_LABEL[item.channel]],
    ["Status", item.httpStatus ? `HTTP ${item.httpStatus}` : item.outcome === "error" ? (item.errorCode ?? "Error") : "OK"],
    ["Time", <span key="t" suppressHydrationWarning>{fmt(tz, "full").format(new Date(item.createdAt))}</span>],
  ]
  if (item.durationMs != null) rows.push(["Took", duration(item.durationMs)])
  if (item.country) rows.push(["Country", item.country])
  return (
    <div className="space-y-4 px-3.5 pb-4 sm:pr-4 sm:pl-[4.0625rem]">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-ink-3">{k}</dt>
            <dd className="min-w-0 text-ink tabular-nums">{v}</dd>
          </div>
        ))}
        {item.agent ? (
          <div className="contents">
            <dt className="text-ink-3">Agent</dt>
            <dd className="min-w-0 text-ink">
              <span className="mr-2">{describeIdentity(item.agent)}</span>
              <Badge tone={CONFIDENCE_TONE[item.agent.confidence]}>{item.agent.confidence}</Badge>
            </dd>
          </div>
        ) : null}
        {item.userAgent ? (
          <div className="contents">
            <dt className="text-ink-3">User agent</dt>
            <dd className="min-w-0 text-ink-2 break-words">{item.userAgent}</dd>
          </div>
        ) : null}
        {item.outcome === "error" && item.errorMessage ? (
          <div className="contents">
            <dt className="text-ink-3">Error</dt>
            <dd className="min-w-0 text-danger">{item.errorMessage}</dd>
          </div>
        ) : null}
      </dl>
      {hasInput ? (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-sm text-ink-3">Input</p>
            <CopyButton value={json} label="Copy" className="h-8 px-3 text-xs" />
          </div>
          <pre className="max-h-64 overflow-auto rounded-xl bg-paper-2 p-3.5 font-mono text-xs leading-relaxed text-ink-2">{json}</pre>
        </div>
      ) : null}
    </div>
  )
}
