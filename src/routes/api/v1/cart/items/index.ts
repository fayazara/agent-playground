import { createFileRoute } from "@tanstack/react-router"
import { cartResponse, handle, readBody } from "@/server/http/api"
import { getActorFromRequest, getCartOwner } from "@/server/http/request"
import { addToCart } from "@/server/shop/cart"
import { skuQty } from "@/server/shop/schemas"

export const Route = createFileRoute("/api/v1/cart/items/")({
  server: {
    handlers: {
      POST: ({ request }) =>
        handle(async () => {
          const body = await readBody(request, skuQty)
          const authed = await getActorFromRequest(request)
          const cart = await addToCart(await getCartOwner(request, authed), body.sku, body.qty)
          return cartResponse(request, authed, cart, 201)
        }),
    },
  },
})
