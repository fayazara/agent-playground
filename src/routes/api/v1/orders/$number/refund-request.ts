import { createFileRoute } from "@tanstack/react-router"
import { handle, ok, readBody } from "@/server/http/api"
import { requireUser } from "@/server/http/request"
import { requestRefund } from "@/server/shop/orders"
import { refundRequestInput } from "@/server/shop/schemas"

export const Route = createFileRoute("/api/v1/orders/$number/refund-request")({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        handle(async () => {
          const { actor } = await requireUser(request)
          const body = await readBody(request, refundRequestInput)
          return ok(await requestRefund(actor, params.number, body), 201)
        }),
    },
  },
})
