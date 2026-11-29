import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { cartResponse, handle, readBody } from "@/server/http/api"
import { getActorFromRequest, getCartOwner } from "@/server/http/request"
import { removeFromCart, updateCartItem } from "@/server/shop/cart"

const patch = z.object({ qty: z.number().int().min(0).max(20) })

export const Route = createFileRoute("/api/v1/cart/items/$sku")({
  server: {
    handlers: {
      PATCH: ({ request, params }) =>
        handle(async () => {
          const body = await readBody(request, patch)
          const authed = await getActorFromRequest(request)
          const cart = await updateCartItem(await getCartOwner(request, authed), params.sku, body.qty)
          return cartResponse(request, authed, cart)
        }),
      DELETE: ({ request, params }) =>
        handle(async () => {
          const authed = await getActorFromRequest(request)
          const cart = await removeFromCart(await getCartOwner(request, authed), params.sku)
          return cartResponse(request, authed, cart)
        }),
    },
  },
})
