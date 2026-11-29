import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { handle, ok, readQuery } from "@/server/http/api"
import { absoluteLink } from "@/server/http/payment-links"
import { requireUser } from "@/server/http/request"
import { getOrder } from "@/server/shop/orders"
import { waitForPayment } from "@/server/shop/payment-links"

const query = z.object({ timeout: z.coerce.number().int().min(0).max(30).default(25) })

/** Long-poll: returns as soon as the link leaves `open`, or after `timeout` seconds (max 30). */
export const Route = createFileRoute("/api/v1/payment-links/$id/wait")({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        handle(async () => {
          const { user } = await requireUser(request)
          const { timeout } = readQuery(request, query)
          const { link, timedOut } = await waitForPayment(user.id, params.id, timeout * 1000, request.signal)
          const order = link.orderNumber ? await getOrder(user.id, link.orderNumber) : null
          return ok({ ...absoluteLink(link, new URL(request.url).origin), timedOut, order })
        }),
    },
  },
})
