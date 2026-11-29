import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { handle, ok, readBody } from "@/server/http/api"
import { getActorFromRequest, getCartOwner } from "@/server/http/request"
import { getQuote } from "@/server/shop/checkout"
import { shippingMethodInput } from "@/server/shop/schemas"

const body = z.object({ shippingMethod: shippingMethodInput.optional() })

export const Route = createFileRoute("/api/v1/checkout/quote")({
  server: {
    handlers: {
      POST: ({ request }) =>
        handle(async () => {
          const raw = request.headers.get("content-length") === "0" ? {} : await readBody(request, body)
          const authed = await getActorFromRequest(request)
          return ok(await getQuote(await getCartOwner(request, authed), raw.shippingMethod))
        }),
    },
  },
})
