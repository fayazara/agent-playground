import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { handle, ok, readBody, readQuery } from "@/server/http/api"
import { absoluteLink, createPaymentLinkBody } from "@/server/http/payment-links"
import { requireUser } from "@/server/http/request"
import { createPaymentLink, listPaymentLinks } from "@/server/shop/payment-links"

const query = z.object({
  status: z.enum(["open", "paid", "declined", "cancelled", "expired"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
})

export const Route = createFileRoute("/api/v1/payment-links/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        handle(async () => {
          const { user } = await requireUser(request)
          const q = readQuery(request, query)
          const origin = new URL(request.url).origin
          const items = await listPaymentLinks(user.id, { status: q.status ? [q.status] : undefined, limit: q.limit })
          return ok({ items: items.map((l) => absoluteLink(l, origin)) })
        }),
      POST: ({ request }) =>
        handle(async () => {
          const { actor } = await requireUser(request)
          const body = await readBody(request, createPaymentLinkBody)
          const { link, callbackSecret } = await createPaymentLink(actor, body)
          const res = absoluteLink(link, new URL(request.url).origin)
          // The callback signing secret is shown once, like an API key.
          return ok(callbackSecret ? { ...res, callbackSecret } : res, 201)
        }),
    },
  },
})
