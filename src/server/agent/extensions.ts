/**
 * MCP extensions on the authenticated /mcp server (protocol revision 2026-07-28):
 *  - Tasks  `io.modelcontextprotocol/tasks`  (ext-tasks, specification/2026-07-28): tasks/get, tasks/update, tasks/cancel
 *  - Events `io.modelcontextprotocol/events` (ext-events Beta, SEP-3415): events/list, events/poll,
 *    events/subscribe, events/unsubscribe. Push (events/stream) is not offered: the server is stateless.
 * Both are advertised in `server/discover`. All state is in D1. SERVER-ONLY.
 */
import { ProtocolError, type McpServer } from "@modelcontextprotocol/server"
import { z } from "zod"
import { db } from "@/db"
import { paymentLinks } from "@/db/schema"
import { and, eq } from "drizzle-orm"
import {
  EVENT_DESCRIPTORS,
  cancelPaymentLink,
  cursorToSeq,
  getPaymentLinkByTask,
  isEventType,
  parseEventArguments,
  readEvents,
  ShopError,
  syncAccount,
  type Actor,
} from "@/server/shop"
import { EVENTS_ERR, EventsProtocolError, subscribeWebhook, unsubscribeWebhook } from "@/server/shop/webhooks"
import { TASKS_EXTENSION, taskFromLink } from "./tasks"

export const EVENTS_EXTENSION = "io.modelcontextprotocol/events"

const MISSING_CAPABILITY = -32021

type Ctx = { http?: { req?: Request } }

const originOf = (ctx: Ctx) => {
  try {
    return ctx.http?.req ? new URL(ctx.http.req.url).origin : ""
  } catch {
    return ""
  }
}

function toProtocolError(err: unknown, notFound = EVENTS_ERR.NotFound): never {
  if (err instanceof ProtocolError) throw err
  if (err instanceof EventsProtocolError) throw new ProtocolError(err.code, err.message, err.data)
  if (err instanceof ShopError) {
    if (err.code === "invalid_request") throw new ProtocolError(EVENTS_ERR.InvalidParams, err.message)
    if (err.code === "not_found") throw new ProtocolError(notFound, err.message)
    if (err.code === "unauthorized" || err.code === "forbidden") throw new ProtocolError(EVENTS_ERR.Forbidden, err.message)
    throw new ProtocolError(-32603, err.message)
  }
  throw err
}

/** Registers the Tasks and Events extensions on a per-request McpServer. */
export function installExtensions(mcp: McpServer, resolveActor: () => Promise<Actor>) {
  const server = mcp.server
  server.registerCapabilities({ extensions: { [TASKS_EXTENSION]: {}, [EVENTS_EXTENSION]: {} } })

  /* ------------------------------- Tasks ------------------------------- */

  const requireTasks = () => {
    if (!server.getClientCapabilities()?.extensions?.[TASKS_EXTENSION])
      throw new ProtocolError(MISSING_CAPABILITY, "Missing required client capability", {
        requiredCapabilities: { extensions: { [TASKS_EXTENSION]: {} } },
      })
  }

  /** The task's link, only for the agent that created it (auth binding). */
  const findTask = async (taskId: string, actor: Actor) => {
    const r = await getPaymentLinkByTask(actor.userId, taskId)
    if (!r || r.clientId !== (actor.clientId ?? null)) throw new ProtocolError(-32602, "Failed to retrieve task: Task not found")
    return r
  }

  const taskParams = z.looseObject({ taskId: z.string().min(1).max(100) })

  server.setRequestHandler("tasks/get", { params: taskParams }, async (p, ctx) => {
    requireTasks()
    const actor = await resolveActor()
    return taskFromLink(await findTask(p.taskId, actor), originOf(ctx as Ctx))
  })

  // Payment-link tasks never ask for input, so there is never an outstanding inputRequests key:
  // responses are acknowledged and ignored, as the spec asks for keys that are not outstanding.
  server.setRequestHandler("tasks/update", { params: taskParams.extend({ inputResponses: z.record(z.string(), z.unknown()).optional() }) }, async (p) => {
    requireTasks()
    await findTask(p.taskId, await resolveActor())
    return {}
  })

  server.setRequestHandler("tasks/cancel", { params: taskParams }, async (p) => {
    requireTasks()
    const actor = await resolveActor()
    const r = await findTask(p.taskId, actor)
    if (r.status === "open") {
      try {
        await cancelPaymentLink(actor, r.id)
      } catch (e) {
        // Paid or resolved meanwhile: cancellation is cooperative, the task keeps its terminal state.
        if (!(e instanceof ShopError && e.code === "conflict")) throw e
      }
    }
    return {}
  })

  /* ------------------------------- Events ------------------------------- */

  const principal = async () => {
    const actor = await resolveActor()
    if (!actor.clientId) throw new ProtocolError(EVENTS_ERR.Forbidden, "Forbidden", { reason: "Webhook subscriptions need an authenticated agent." })
    return { actor, principal: { userId: actor.userId, clientId: actor.clientId } }
  }

  const eventName = (name: string) => {
    if (!isEventType(name)) throw new ProtocolError(EVENTS_ERR.NotFound, `Unknown event type "${name}". Call events/list to see them.`, { kind: "event" })
    return name
  }

  server.setRequestHandler("events/list", { params: z.looseObject({ cursor: z.string().optional() }).optional() }, async () => {
    await resolveActor()
    return {
      events: EVENT_DESCRIPTORS.map((d) => ({
        name: d.name,
        description: d.description,
        delivery: ["poll", "webhook"],
        inputSchema: d.inputSchema,
        payloadSchema: d.payloadSchema,
      })),
    }
  })

  const pollParams = z.looseObject({
    name: z.string(),
    arguments: z.record(z.string(), z.unknown()).nullish(),
    cursor: z.string().nullish(),
    maxAgeMs: z.number().int().min(0).nullish(),
    maxEvents: z.number().int().min(1).nullish(),
  })

  server.setRequestHandler("events/poll", { params: pollParams }, async (p) => {
    const actor = await resolveActor()
    const name = eventName(p.name)
    try {
      const filter = parseEventArguments(name, p.arguments ?? undefined)
      const afterSeq = cursorToSeq(p.cursor ?? null)
      await syncAccount(actor.userId)
      const r = await readEvents(actor.userId, { afterSeq, types: [name], filter, limit: Math.min(p.maxEvents ?? 50, 100), maxAgeMs: p.maxAgeMs ?? undefined })
      // Poll faster while a payment request is waiting on the owner.
      const waiting = name.startsWith("payment_link.")
        ? await db.select({ id: paymentLinks.id }).from(paymentLinks).where(and(eq(paymentLinks.userId, actor.userId), eq(paymentLinks.status, "open"))).limit(1).get()
        : null
      return {
        events: r.events.map((e) => ({ eventId: e.id, name: e.type, timestamp: e.createdAt, data: e.data })),
        cursor: r.cursor,
        truncated: r.truncated,
        hasMore: r.hasMore,
        nextPollMs: waiting ? 2000 : 30000,
      }
    } catch (e) {
      toProtocolError(e)
    }
  })

  server.setRequestHandler("events/stream", { params: z.looseObject({ name: z.string() }) }, async (p) => {
    await resolveActor()
    eventName(p.name)
    throw new ProtocolError(EVENTS_ERR.Unsupported, "Push delivery is not offered. Use events/poll or a webhook (events/subscribe).", { feature: "deliveryMode", value: "push" })
  })

  const subscribeParams = z.looseObject({
    name: z.string(),
    arguments: z.record(z.string(), z.unknown()).nullish(),
    delivery: z.unknown(),
    cursor: z.string().nullish(),
    maxAgeMs: z.number().int().min(0).nullish(),
    ttlMs: z.number().int().nullish(),
  })

  server.setRequestHandler("events/subscribe", { params: subscribeParams }, async (p) => {
    const { principal: who } = await principal()
    try {
      return await subscribeWebhook(who, {
        name: p.name,
        arguments: p.arguments ?? undefined,
        delivery: p.delivery,
        cursor: p.cursor,
        maxAgeMs: p.maxAgeMs ?? undefined,
        // Absent means "server default"; an explicit null asks for no expiry.
        ttlMs: "ttlMs" in p ? p.ttlMs : undefined,
      })
    } catch (e) {
      toProtocolError(e)
    }
  })

  server.setRequestHandler("events/unsubscribe", { params: z.looseObject({ name: z.string(), arguments: z.record(z.string(), z.unknown()).nullish(), delivery: z.unknown() }) }, async (p) => {
    const { principal: who } = await principal()
    try {
      return await unsubscribeWebhook(who, { name: p.name, arguments: p.arguments ?? undefined, delivery: p.delivery })
    } catch (e) {
      toProtocolError(e)
    }
  })
}

/**
 * Streamable HTTP routing headers. For these methods the client MUST send `Mcp-Name` (events:
 * `params.name`; tasks: `params.taskId`); a missing or different header is `400 HeaderMismatch`.
 * Checked before the SDK, which only validates `Mcp-Name` for core methods.
 */
const NAME_SOURCE: Record<string, "name" | "taskId"> = {
  "events/poll": "name",
  "events/stream": "name",
  "events/subscribe": "name",
  "events/unsubscribe": "name",
  "tasks/get": "taskId",
  "tasks/update": "taskId",
  "tasks/cancel": "taskId",
}

function decodeHeader(v: string) {
  // The transport's Base64 sentinel for values that are not plain ASCII.
  const m = /^=\?base64\?(.*)\?=$/i.exec(v)
  if (!m) return v
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(m[1]!), (c) => c.charCodeAt(0)))
  } catch {
    return v
  }
}

export async function routingHeaderRejection(request: Request): Promise<Response | null> {
  if (request.method !== "POST") return null
  let body: unknown
  try {
    body = await request.clone().json()
  } catch {
    return null
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return null
  const msg = body as { id?: unknown; method?: unknown; params?: Record<string, unknown> }
  const source = typeof msg.method === "string" ? NAME_SOURCE[msg.method] : undefined
  if (!source) return null
  const meta = msg.params?._meta as Record<string, unknown> | undefined
  if (!meta || !("io.modelcontextprotocol/protocolVersion" in meta)) return null // legacy era: not ours to judge
  const expected = msg.params?.[source]
  const header = request.headers.get("mcp-name")
  if (typeof expected !== "string" || (header !== null && decodeHeader(header.trim()) === expected)) return null
  const detail = header === null ? `the required Mcp-Name header is absent (expected params.${source})` : `the Mcp-Name header does not match params.${source}`
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id: msg.id ?? null,
      error: { code: -32020, message: `HeaderMismatch: ${detail}`, data: { mismatch: { header: header ?? "(missing)", body: String(expected) } } },
    }),
    { status: 400, headers: { "content-type": "application/json" } }
  )
}
