import { createFileRoute } from "@tanstack/react-router"
import { cartResponse, handle } from "@/server/http/api"
import { getActorFromRequest, getCartOwner } from "@/server/http/request"
import { clearCart, getCart } from "@/server/shop/cart"

export const Route = createFileRoute("/api/v1/cart/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        handle(async () => {
          const authed = await getActorFromRequest(request)
          return cartResponse(request, authed, await getCart(await getCartOwner(request, authed)))
        }),
      DELETE: ({ request }) =>
        handle(async () => {
          const authed = await getActorFromRequest(request)
          return cartResponse(request, authed, await clearCart(await getCartOwner(request, authed)))
        }),
    },
  },
})
