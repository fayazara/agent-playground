/**
 * Activity log capture for the agent-facing doors: REST (`/api/v1`), Markdown pages and the MCP server.
 * Everything here runs after the response is on its way (`waitUntil`) and never throws. SERVER-ONLY.
 */
import { getMcpAuthContext } from "agents/mcp/server"
import { getActorFromRequest } from "@/server/http/request"
import { parseCookies, COOKIES } from "@/server/http/cookies"
import {
  actorOf,
  afterResponse,
  currentScope,
  errorInfo,
  failureReason,
  logActivity,
  matchApiRoute,
  summarize,
  writeActivity,
  type AuthedLike,
  type SummaryContext,
} from "@/server/shop/activity"
import type { Actor } from "@/server/shop"

type Json = Record<string, any>

const MAX_BODY = 16_384

const hasCredentials = (request: Request) =>
  !!request.headers.get("authorization") || !!parseCookies(request.headers.get("cookie"))[COOKIES.session]

async function resolveWho(request: Request): Promise<AuthedLike | null> {
  const scope = currentScope()
  if (scope?.who) return scope.who
  try {
    return await getActorFromRequest(request)
  } catch {
    return null // a bad key can't be attributed to an account
  }
}

const isRecord = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v)

async function readJson(source: { text(): Promise<string> } | null, max = 65_536): Promise<unknown> {
  if (!source) return null
  try {
    const text = await source.text()
    if (!text || text.length > max) return null
    return JSON.parse(text)
  } catch {
    return null
  }
}

/* --------------------------------- REST --------------------------------- */

export interface RestTap {
  started: number
  body: { text(): Promise<string> } | null
}

/**
 * Call before handing the request to the app. Returns null (and costs nothing) for anonymous traffic;
 * otherwise keeps a clone of a small JSON body so the log can show what was sent.
 */
export function beginRestTap(request: Request): RestTap | null {
  if (!hasCredentials(request)) return null
  if (request.method === "OPTIONS" || request.method === "HEAD") return null
  if (matchApiRoute(request.method, new URL(request.url).pathname).skip) return null
  let body: { text(): Promise<string> } | null = null
  const length = Number(request.headers.get("content-length") ?? 0)
  if (request.method !== "GET" && request.body && (request.headers.get("content-type") ?? "").includes("json") && length <= MAX_BODY) body = request.clone()
  return { started: Date.now(), body }
}

/** Call with the app's response. Logs the call as the account it authenticated as, if it did. */
export function finishRestTap(tap: RestTap | null, request: Request, res: Response) {
  if (!tap) return
  const scope = currentScope()
  const url = new URL(request.url)
  const route = matchApiRoute(request.method, url.pathname)
  const durationMs = Date.now() - tap.started
  const status = res.status
  const resClone = (res.headers.get("content-type") ?? "").includes("json") ? res.clone() : null
  afterResponse(async () => {
    const who = await resolveWho(request)
    if (!who) return
    const [body, data] = await Promise.all([readJson(tap.body, MAX_BODY), readJson(resClone)])
    const query = Object.fromEntries(url.searchParams)
    if (typeof query.q === "string") {
      ;(query as Json).query = query.q
      delete query.q
    }
    const input: Json = { ...route.params, ...query, ...(isRecord(body) ? body : {}) }
    const apiError = isRecord(data) && isRecord(data.error) ? data.error : null
    const error = status >= 400 ? { code: String(apiError?.code ?? `http_${status}`), message: String(apiError?.message ?? `The request failed with status ${status}.`) } : null
    const { actor, channelHint } = actorOf(who, scope)
    const channel = channelHint ?? "api"
    const summary = route.op ? summarize(route.op, { input, data: isRecord(data) ? data : null, error }) : error ? `Tried ${route.action} · ${failureReason(error)}` : `Called ${route.action}`
    await writeActivity(
      {
        userId: who.user.id,
        channel,
        actor,
        action: channel === "webmcp" && scope?.webmcpTool ? scope.webmcpTool : route.action,
        summary,
        input,
        outcome: error ? "error" : "ok",
        errorCode: error?.code,
        errorMessage: error?.message,
        httpStatus: status,
        durationMs,
      },
      scope
    )
  })
}

/* -------------------------------- Markdown -------------------------------- */

/** A Markdown page was served. Logged only when the caller is signed in or holds an API key. */
export function trackMarkdown(request: Request, path: string, how: "suffix" | "accept", res: Response, started: number) {
  if (!hasCredentials(request)) return
  if (path === "/account/activity") return // reading the feed is never part of the feed
  const scope = currentScope()
  const durationMs = Date.now() - started
  const status = res.status
  afterResponse(async () => {
    const who = await resolveWho(request)
    if (!who) return
    const { actor } = actorOf(who, scope)
    const missing = status >= 400
    await writeActivity(
      {
        userId: who.user.id,
        channel: "markdown",
        actor,
        action: `page ${path}`,
        summary: missing ? `Tried to read ${path} as Markdown · page not found` : `Read ${path === "/" ? "the home page" : path} as Markdown`,
        input: { path, negotiated: how === "accept" ? "Accept: text/markdown" : ".md suffix" },
        outcome: missing ? "error" : "ok",
        errorCode: missing ? "not_found" : null,
        errorMessage: missing ? "That page doesn't exist." : null,
        httpStatus: status,
        durationMs,
      },
      scope
    )
  })
}

/* ----------------------------------- MCP ----------------------------------- */

/** The connected agent for the current MCP request, from the OAuth token's props. */
export function mcpAuthActor(): Actor | null {
  const props = getMcpAuthContext()?.props
  if (!props || typeof props.userId !== "string") return null
  return {
    userId: props.userId,
    via: "mcp",
    clientId: typeof props.clientId === "string" ? props.clientId : undefined,
    clientName: typeof props.clientName === "string" ? props.clientName : undefined,
  }
}

export interface McpLog {
  action: string
  summary?: string
  input?: unknown
  /** Result data, for tools. */
  data?: Json | null
  error?: { code?: string; message?: string } | null
  /** Completes "Tried to ..." when there's an error and no tool-specific wording. */
  verb?: string
  durationMs?: number
}

export function logMcp(actor: Actor | null, e: McpLog) {
  if (!actor) return
  const error = e.error ?? null
  const ctx: SummaryContext = { input: isRecord(e.input) ? e.input : null, data: e.data ?? null, error }
  const summary = e.summary ?? (error && e.verb ? `Tried to ${e.verb} · ${failureReason(error)}` : summarize(e.action, ctx))
  logActivity({
    userId: actor.userId,
    channel: "mcp",
    actor: { type: "agent", id: actor.clientId ?? null, name: actor.clientName ?? "Connected agent" },
    action: e.action,
    summary,
    input: e.input,
    outcome: error ? "error" : "ok",
    errorCode: error?.code != null ? String(error.code) : null,
    errorMessage: error?.message ?? null,
    durationMs: e.durationMs,
  })
}

export { errorInfo }
