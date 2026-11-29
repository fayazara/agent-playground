import { createFileRoute } from "@tanstack/react-router"
import { handle, ok } from "@/server/http/api"
import { requireUser } from "@/server/http/request"
import { getOrder } from "@/server/shop/orders"

export const Route = createFileRoute("/api/v1/orders/$number/")({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        handle(async () => {
          const { user } = await requireUser(request)
          return ok(await getOrder(user.id, params.number))
        }),
    },
  },
})
