import { createFileRoute } from "@tanstack/react-router"
import { handle, ok } from "@/server/http/api"
import { absoluteLink } from "@/server/http/payment-links"
import { requireUser } from "@/server/http/request"
import { getPaymentLink } from "@/server/shop/payment-links"

export const Route = createFileRoute("/api/v1/payment-links/$id/")({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        handle(async () => {
          const { user } = await requireUser(request)
          return ok(absoluteLink(await getPaymentLink(user.id, params.id), new URL(request.url).origin))
        }),
    },
  },
})
