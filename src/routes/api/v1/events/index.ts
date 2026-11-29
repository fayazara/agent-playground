import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { handle, ok, readQuery } from "@/server/http/api"
import { requireUser } from "@/server/http/request"
import { ShopError } from "@/server/shop/errors"
import { cursorToSeq, isEventType, readEvents } from "@/server/shop/events"
import { syncAccount } from "@/server/shop/payment-links"

const query = z.object({
  cursor: z.string().max(200).optional(),
  type: z.string().max(400).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
})

/**
 * The account's event log, oldest first. Without `cursor` it starts at the beginning; `cursor=now`
 * returns no events and the current position. Pass the returned `cursor` back to resume.
 */
export const Route = createFileRoute("/api/v1/events/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        handle(async () => {
          const { user } = await requireUser(request)
          const q = readQuery(request, query)
          const types = q.type?.split(",").map((t) => t.trim()).filter(Boolean)
          const unknown = types?.find((t) => !isEventType(t))
          if (unknown) throw new ShopError("invalid_request", `Unknown event type "${unknown}".`)
          await syncAccount(user.id)
          const afterSeq = q.cursor === "now" ? null : q.cursor ? cursorToSeq(q.cursor) : 0
          const r = await readEvents(user.id, { afterSeq, types, limit: q.limit })
          return ok({
            items: r.events.map((e) => ({ id: e.id, type: e.type, subject: e.subject, data: e.data, createdAt: e.createdAt })),
            cursor: r.cursor,
            hasMore: r.hasMore,
          })
        }),
    },
  },
})
