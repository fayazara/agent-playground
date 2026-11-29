import { createFileRoute } from "@tanstack/react-router"
import { handle, ok } from "@/server/http/api"
import { requireUser } from "@/server/http/request"
import { cancelOrder } from "@/server/shop/orders"

export const Route = createFileRoute("/api/v1/orders/$number/cancel")({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        handle(async () => {
          const { actor } = await requireUser(request)
          return ok(await cancelOrder(actor, params.number))
        }),
    },
  },
})
