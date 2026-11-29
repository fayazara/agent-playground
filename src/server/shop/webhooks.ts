import { and, count, eq, gt, isNotNull, isNull, lt, or } from "drizzle-orm"
import { db } from "@/db"
import { eventSubscriptions, paymentLinks } from "@/db/schema"
import { isAgentConnected } from "./agents"
import { ShopError } from "./errors"
import {
  applyMaxAge,
  cursorToSeq,
  headSeq,
  isEventType,
  parseEventArguments,
  readEvents,
  type ShopEventType,
} from "./events"
import {
  canonicalJson,
  categorizeFetchError,
  categorizeStatus,
  checkCallbackUrl,
  encodeCursor,
  isIpLiteral,
  isNonGlobalAddress,
  parseWebhookSecret,
  sha256HexOf,
  timingSafeEqual,
  webhookHeaders,
  webhookMessageId,
  type DeliveryErrorCategory,
} from "./webhook-core"

/**
 * Outbound webhooks. Two kinds:
 *  1. MCP Events extension webhook subscriptions (`events/subscribe`), delivered as EventOccurrence
 *     bodies with Standard Webhooks signatures and `X-MCP-Subscription-Id`.
 *  2. The REST `callback_url` on a payment link: one signed Standard Webhooks POST when it resolves.
 * Every request goes through `safeFetch`: https only, DNS resolved and checked against non-global
 * ranges before each attempt, no redirects, 5 second timeout.
 */

/** Error carried to the MCP layer with the Events extension's named codes. */
export class EventsProtocolError extends Error {
  constructor(
    readonly code: number,
    message: string,
    readonly data?: Record<string, unknown>
  ) {
    super(message)
  }
}
export const EVENTS_ERR = {
  InvalidParams: -32602,
  NotFound: -32023,
  Forbidden: -32024,
  ResourceExhausted: -32025,
  Unsupported: -32026,
  CallbackEndpointError: -32027,
} as const

const MIN = 60_000
const DEFAULT_TTL = 60 * MIN
const MAX_TTL = 24 * 60 * MIN
const MIN_TTL = MIN
const MAX_SUBSCRIPTIONS = 25
const ROTATION_GRACE = 10 * MIN
const SUSPEND_AFTER = 60 * MIN
const ATTEMPT_DELAYS = [0, 1500, 4000]
const TIMEOUT_MS = 5000

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/* ------------------------------ Safe fetch ------------------------------ */

class DeliveryFailure extends Error {
  constructor(readonly category: DeliveryErrorCategory | "host_not_allowed") {
    super(category)
  }
}

/** Resolve a hostname over DNS-over-HTTPS and check every address is globally routable. */
async function assertPublicHost(hostname: string) {
  const host = hostname.replace(/^\[|\]$/g, "")
  if (isIpLiteral(host)) {
    if (isNonGlobalAddress(host)) throw new DeliveryFailure("host_not_allowed")
    return
  }
  const addrs: string[] = []
  for (const type of ["A", "AAAA"]) {
    try {
      const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`, {
        headers: { accept: "application/dns-json" },
        signal: AbortSignal.timeout(3000),
      })
      const json = (await res.json()) as { Answer?: Array<{ type: number; data: string }> }
      for (const a of json.Answer ?? []) if (a.type === 1 || a.type === 28) addrs.push(a.data)
    } catch {
      /* treated as unresolvable below */
    }
  }
  if (!addrs.length) throw new DeliveryFailure("connection_refused")
  if (addrs.some(isNonGlobalAddress)) throw new DeliveryFailure("host_not_allowed")
}

/**
 * POST to a client-supplied URL. Re-validates the URL and its DNS answers on every call (a host
 * that resolved publicly at subscribe time may not now), never follows redirects.
 */
async function safePost(rawUrl: string, headers: Record<string, string>, body: string) {
  const check = checkCallbackUrl(rawUrl)
  if (!check.ok) throw new DeliveryFailure("host_not_allowed")
  await assertPublicHost(check.url.hostname)
  try {
    return await fetch(check.url.toString(), {
      method: "POST",
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (err) {
    throw new DeliveryFailure(categorizeFetchError(err))
  }
}

type AttemptResult = { ok: true } | { ok: false; final: boolean; category: DeliveryErrorCategory | "host_not_allowed" }

/** One delivery with bounded retries. Each attempt keeps webhook-id and re-signs with a fresh timestamp. */
async function deliverWithRetry(url: string, secrets: string[], body: string, extraHeaders: Record<string, string>, msgId = webhookMessageId()): Promise<AttemptResult> {
  let last: AttemptResult = { ok: false, final: false, category: "connection_refused" }
  for (const delay of ATTEMPT_DELAYS) {
    if (delay) await sleep(delay)
    try {
      const headers = { ...(await webhookHeaders(secrets, msgId, body)), ...extraHeaders }
      const res = await safePost(url, headers, body)
      if (res.status >= 200 && res.status < 300) return { ok: true }
      // 410 and 413 are non-retryable for this delivery; redirects are failures (never followed).
      last = { ok: false, final: res.status === 410 || res.status === 413, category: categorizeStatus(res.status) }
      if (last.final) return last
    } catch (err) {
      const category = err instanceof DeliveryFailure ? err.category : "connection_refused"
      last = { ok: false, final: category === "host_not_allowed", category }
      if (last.final) return last
    }
  }
  return last
}

/* ------------------------ Events subscriptions ------------------------ */

type SubRow = typeof eventSubscriptions.$inferSelect

export interface SubscribeInput {
  name: unknown
  arguments?: unknown
  delivery: unknown
  cursor?: unknown
  maxAgeMs?: unknown
  /** undefined = server default, null = no expiry requested. */
  ttlMs?: unknown
}

export interface Principal {
  userId: string
  clientId: string
}

const principalKey = (p: Principal) => `${p.userId}:${p.clientId}`

function eventName(name: unknown): ShopEventType {
  if (typeof name !== "string" || !isEventType(name))
    throw new EventsProtocolError(EVENTS_ERR.NotFound, `Unknown event type${typeof name === "string" ? ` "${name}"` : ""}. Call events/list to see them.`, { kind: "event" })
  return name
}

function args(name: ShopEventType, raw: unknown) {
  try {
    return { filter: parseEventArguments(name, raw), json: canonicalJson(raw ?? {}) }
  } catch (e) {
    throw new EventsProtocolError(EVENTS_ERR.InvalidParams, e instanceof ShopError ? e.message : "Invalid arguments.")
  }
}

function deliveryUrl(delivery: unknown, needSecret: boolean) {
  if (!delivery || typeof delivery !== "object") throw new EventsProtocolError(EVENTS_ERR.InvalidParams, "delivery must be an object with url and secret.")
  const d = delivery as Record<string, unknown>
  if (d.mode !== undefined && d.mode !== "webhook")
    throw new EventsProtocolError(EVENTS_ERR.Unsupported, "Only webhook delivery uses events/subscribe.", { feature: "deliveryMode", value: d.mode })
  const check = checkCallbackUrl(d.url)
  if (!check.ok)
    throw new EventsProtocolError(
      EVENTS_ERR.InvalidParams,
      check.reason === "https_required"
        ? "delivery.url must use https://."
        : check.reason === "host_not_allowed"
          ? "delivery.url must point at a publicly reachable host."
          : "delivery.url is not a valid URL.",
      { reason: check.reason }
    )
  if (needSecret && !parseWebhookSecret(d.secret))
    throw new EventsProtocolError(EVENTS_ERR.InvalidParams, "delivery.secret must be whsec_ followed by base64 of 24 to 64 random bytes.")
  return { url: check.url.toString(), secret: d.secret as string }
}

async function subscriptionId(principal: string, url: string, name: string, argsJson: string) {
  return `sub_${(await sha256HexOf(canonicalJson([principal, url, name, argsJson]))).slice(0, 16)}`
}

function grantTtl(ttlMs: unknown) {
  if (ttlMs === undefined) return DEFAULT_TTL
  // A no-expiry request (null) gets a finite grant: this server holds subscriptions for at most a day.
  if (ttlMs === null) return MAX_TTL
  if (typeof ttlMs !== "number" || !Number.isFinite(ttlMs)) throw new EventsProtocolError(EVENTS_ERR.InvalidParams, "ttlMs must be an integer number of milliseconds or null.")
  return Math.min(MAX_TTL, Math.max(MIN_TTL, Math.floor(ttlMs)))
}

/** Prove the endpoint wants deliveries: a signed `verification` envelope whose nonce it must echo. */
async function verifyEndpoint(url: string, secret: string, id: string) {
  const challenge = webhookMessageId().slice(4)
  const body = JSON.stringify({ type: "verification", challenge })
  try {
    const headers = { ...(await webhookHeaders([secret], webhookMessageId("verification"), body)), "X-MCP-Subscription-Id": id }
    const res = await safePost(url, headers, body)
    if (res.status < 200 || res.status >= 300) throw new DeliveryFailure(categorizeStatus(res.status))
    const echoed = (await res.json().catch(() => null)) as { challenge?: unknown } | null
    if (typeof echoed?.challenge !== "string" || !timingSafeEqual(echoed.challenge, challenge)) throw new DeliveryFailure("challenge_failed")
  } catch (err) {
    const reason = err instanceof DeliveryFailure ? err.category : "connection_refused"
    if (reason === "host_not_allowed")
      throw new EventsProtocolError(EVENTS_ERR.InvalidParams, "delivery.url must point at a publicly reachable host.", { reason })
    throw new EventsProtocolError(EVENTS_ERR.CallbackEndpointError, "The callback endpoint did not confirm the subscription.", { reason })
  }
}

const iso = (ms: number | null | undefined) => (ms == null ? null : new Date(ms).toISOString())

function deliveryStatus(s: SubRow) {
  return {
    active: s.active,
    lastDeliveryAt: iso(s.lastDeliveryAt),
    lastError: s.lastError,
    ...(s.failedSince ? { failedSince: iso(s.failedSince) } : {}),
  }
}

/** `events/subscribe`: idempotent upsert keyed by (principal, url, name, arguments). */
export async function subscribeWebhook(p: Principal, input: SubscribeInput) {
  const name = eventName(input.name)
  const { json } = args(name, input.arguments)
  const { url, secret } = deliveryUrl(input.delivery, true)
  let supplied: number | null
  try {
    supplied = input.cursor == null ? null : cursorToSeq(String(input.cursor))
  } catch (e) {
    throw new EventsProtocolError(EVENTS_ERR.InvalidParams, (e as Error).message)
  }
  const maxAgeMs = typeof input.maxAgeMs === "number" ? input.maxAgeMs : undefined
  const ttl = grantTtl(input.ttlMs)

  const principal = principalKey(p)
  const id = await subscriptionId(principal, url, name, json)
  const now = Date.now()
  const existing = await db.select().from(eventSubscriptions).where(eq(eventSubscriptions.id, id)).get()

  if (!existing) {
    const [{ n }] = (await db
      .select({ n: count() })
      .from(eventSubscriptions)
      .where(and(eq(eventSubscriptions.principal, principal), gt(eventSubscriptions.expiresAt, now)))) as [{ n: number }]
    if (n >= MAX_SUBSCRIPTIONS)
      throw new EventsProtocolError(EVENTS_ERR.ResourceExhausted, `This connection already has ${MAX_SUBSCRIPTIONS} webhook subscriptions.`, { limit: "subscriptions", max: MAX_SUBSCRIPTIONS })
  }

  // Verification is cached per (principal, url).
  const verified =
    existing?.verifiedAt ??
    (
      await db
        .select({ v: eventSubscriptions.verifiedAt })
        .from(eventSubscriptions)
        .where(and(eq(eventSubscriptions.principal, principal), eq(eventSubscriptions.url, url), isNotNull(eventSubscriptions.verifiedAt), gt(eventSubscriptions.expiresAt, now)))
        .get()
    )?.v
  if (!verified) await verifyEndpoint(url, secret, id)

  const head = await headSeq(p.userId)
  let truncated = false
  let cursorSeq: number
  const live = existing && existing.expiresAt > now
  if (supplied === null) {
    cursorSeq = live ? existing.cursorSeq : head
  } else if (live && supplied <= existing.cursorSeq) {
    cursorSeq = existing.cursorSeq // at or behind the in-flight position: no-op
  } else {
    const floored = await applyMaxAge(p.userId, Math.min(supplied, head), head, maxAgeMs)
    cursorSeq = floored.after
    truncated = floored.truncated
  }

  const rotated = existing && existing.secret !== secret
  const values = {
    secret,
    previousSecret: rotated ? existing.secret : (existing?.previousSecret ?? null),
    previousSecretUntil: rotated ? now + ROTATION_GRACE : (existing?.previousSecretUntil ?? null),
    cursorSeq,
    expiresAt: now + ttl,
    verifiedAt: verified ?? now,
    active: true,
    updatedAt: now,
  }
  if (existing) await db.update(eventSubscriptions).set(values).where(eq(eventSubscriptions.id, id))
  else
    await db.insert(eventSubscriptions).values({ id, userId: p.userId, principal, name, arguments: json, url, createdAt: now, ...values })

  if (cursorSeq < head) {
    const { afterEvents } = await import("./events")
    afterEvents(p.userId)
  }

  return {
    id,
    refreshBefore: new Date(now + ttl).toISOString(),
    cursor: encodeCursor(cursorSeq),
    truncated,
    ...(existing ? { deliveryStatus: deliveryStatus(existing) } : {}),
  }
}

/** `events/unsubscribe`: resolve by the same key and delete. */
export async function unsubscribeWebhook(p: Principal, input: { name: unknown; arguments?: unknown; delivery: unknown }) {
  const name = eventName(input.name)
  const { json } = args(name, input.arguments)
  const { url } = deliveryUrl(input.delivery, false)
  const id = await subscriptionId(principalKey(p), url, name, json)
  const res = await db.delete(eventSubscriptions).where(eq(eventSubscriptions.id, id)).returning({ id: eventSubscriptions.id })
  if (!res.length) throw new EventsProtocolError(EVENTS_ERR.NotFound, "No webhook subscription matches that name, arguments and delivery.url.", { kind: "subscription" })
  return {}
}

/* ------------------------------ Delivery ------------------------------ */

const LEASE_MS = 25_000

async function claim(id: string) {
  const now = Date.now()
  const got = await db
    .update(eventSubscriptions)
    .set({ leaseUntil: now + LEASE_MS })
    .where(and(eq(eventSubscriptions.id, id), or(isNull(eventSubscriptions.leaseUntil), lt(eventSubscriptions.leaseUntil, now))))
    .returning({ id: eventSubscriptions.id })
  return got.length > 0
}

function signingSecrets(s: SubRow) {
  return s.previousSecret && s.previousSecretUntil && s.previousSecretUntil > Date.now() ? [s.secret, s.previousSecret] : [s.secret]
}

/** Tell the endpoint the subscription is gone, then forget it. */
async function terminate(s: SubRow, error: { code: number; message: string; data?: Record<string, unknown> }) {
  const body = JSON.stringify({ type: "terminated", error })
  await deliverWithRetry(s.url, signingSecrets(s), body, { "X-MCP-Subscription-Id": s.id }, webhookMessageId("terminated")).catch(() => {})
  await db.delete(eventSubscriptions).where(eq(eventSubscriptions.id, s.id))
}

async function deliverSubscription(s: SubRow) {
  const [, clientId] = s.principal.split(":")
  if (!clientId || !(await isAgentConnected(s.userId, clientId))) {
    await terminate(s, { code: EVENTS_ERR.Forbidden, message: "Forbidden", data: { reason: "The agent was disconnected from the account." } })
    return
  }
  const filter = parseEventArguments(s.name as ShopEventType, JSON.parse(s.arguments))
  let cursorSeq = s.cursorSeq
  for (let round = 0; round < 5; round++) {
    const batch = await readEvents(s.userId, { afterSeq: cursorSeq, types: [s.name], filter, limit: 20 })
    for (const e of batch.events) {
      const body = JSON.stringify({ eventId: e.id, name: e.type, timestamp: e.createdAt, data: e.data, cursor: encodeCursor(e.seq) })
      const result = await deliverWithRetry(s.url, signingSecrets(s), body, { "X-MCP-Subscription-Id": s.id })
      const now = Date.now()
      // Acknowledged or abandoned: either way the watermark moves past it (replay can recover it).
      cursorSeq = e.seq
      if (result.ok) {
        await db
          .update(eventSubscriptions)
          .set({ cursorSeq, lastDeliveryAt: now, lastError: null, failedSince: null, updatedAt: now })
          .where(eq(eventSubscriptions.id, s.id))
      } else {
        const failedSince = s.failedSince ?? now
        s.failedSince = failedSince
        const lastError = result.category === "host_not_allowed" ? "connection_refused" : result.category
        await db
          .update(eventSubscriptions)
          .set({ cursorSeq, lastError, failedSince, active: now - failedSince < SUSPEND_AFTER, updatedAt: now })
          .where(eq(eventSubscriptions.id, s.id))
        if (now - failedSince >= SUSPEND_AFTER) return
      }
    }
    cursorSeq = batch.cursorSeq
    await db.update(eventSubscriptions).set({ cursorSeq }).where(eq(eventSubscriptions.id, s.id))
    if (!batch.hasMore) return
  }
}

/** Deliver new events to every live webhook subscription of an account. Runs in `waitUntil`. */
export async function deliverPending(userId: string) {
  const now = Date.now()
  const subs = await db
    .select()
    .from(eventSubscriptions)
    .where(and(eq(eventSubscriptions.userId, userId), eq(eventSubscriptions.active, true), gt(eventSubscriptions.expiresAt, now)))
    .all()
  await Promise.all(
    subs.map(async (s) => {
      if (!(await claim(s.id))) return
      try {
        await deliverSubscription(s)
      } finally {
        await db.update(eventSubscriptions).set({ leaseUntil: null }).where(eq(eventSubscriptions.id, s.id))
      }
    })
  )
  // Expired subscriptions are reclaimed lazily.
  await db.delete(eventSubscriptions).where(and(eq(eventSubscriptions.userId, userId), lt(eventSubscriptions.expiresAt, now - MIN)))
}

/* ------------------------- Payment link callbacks ------------------------- */

/** One Standard Webhooks POST to a payment link's `callback_url` when it is resolved. */
export async function sendPaymentLinkCallback(linkId: string, type: ShopEventType, data: Record<string, unknown>) {
  const link = await db.select().from(paymentLinks).where(eq(paymentLinks.id, linkId)).get()
  if (!link?.callbackUrl || !link.callbackSecret) return
  const body = JSON.stringify({ type, timestamp: new Date().toISOString(), data })
  const result = await deliverWithRetry(link.callbackUrl, [link.callbackSecret], body, {})
  if (!result.ok) console.warn("[webhooks] payment link callback failed", linkId, result.category)
}

