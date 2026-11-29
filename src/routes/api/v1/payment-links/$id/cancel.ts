import { createFileRoute } from "@tanstack/react-router"
import { handle, ok } from "@/server/http/api"
import { absoluteLink } from "@/server/http/payment-links"
import { requireUser } from "@/server/http/request"
import { cancelPaymentLink } from "@/server/shop/payment-links"

export const Route = createFileRoute("/api/v1/payment-links/$id/cancel")({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        handle(async () => {
          const { actor } = await requireUser(request)
          return ok(absoluteLink(await cancelPaymentLink(actor, params.id), new URL(request.url).origin))
        }),
    },
  },
})
