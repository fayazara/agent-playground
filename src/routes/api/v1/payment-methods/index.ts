import { createFileRoute } from "@tanstack/react-router"
import { handle, ok } from "@/server/http/api"
import { requireUser } from "@/server/http/request"
import { listPaymentMethods } from "@/server/shop/account"

export const Route = createFileRoute("/api/v1/payment-methods/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        handle(async () => {
          const { user } = await requireUser(request)
          return ok({ items: await listPaymentMethods(user.id) })
        }),
    },
  },
})
