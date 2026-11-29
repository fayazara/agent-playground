import { createFileRoute } from "@tanstack/react-router"
import { handle, ok, readBody } from "@/server/http/api"
import { requireUser } from "@/server/http/request"
import { checkout } from "@/server/shop/checkout"
import { checkoutInput } from "@/server/shop/schemas"

export const Route = createFileRoute("/api/v1/checkout/")({
  server: {
    handlers: {
      POST: ({ request }) =>
        handle(async () => {
          const { actor } = await requireUser(request)
          const input = await readBody(request, checkoutInput)
          return ok(await checkout(actor, input), 201)
        }),
    },
  },
})
