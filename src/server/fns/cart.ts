import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { webCartOwner, withCartCookie } from "../http/fn"
import * as cart from "../shop/cart"
import { skuQty } from "../shop/schemas"

export const getCart = createServerFn({ method: "GET" }).handler(async () =>
  cart.getCart(await webCartOwner())
)

export const addToCart = createServerFn({ method: "POST" })
  .inputValidator(skuQty)
  .handler(async ({ data }) => withCartCookie(await cart.addToCart(await webCartOwner(), data.sku, data.qty)))

/** qty 0 removes the line. */
export const updateCartItem = createServerFn({ method: "POST" })
  .inputValidator(z.object({ sku: z.string().min(1), qty: z.number().int().min(0).max(20) }))
  .handler(async ({ data }) => cart.updateCartItem(await webCartOwner(), data.sku, data.qty))

export const removeFromCart = createServerFn({ method: "POST" })
  .inputValidator(z.object({ sku: z.string().min(1) }))
  .handler(async ({ data }) => cart.removeFromCart(await webCartOwner(), data.sku))

export const clearCart = createServerFn({ method: "POST" }).handler(async () =>
  cart.clearCart(await webCartOwner())
)
