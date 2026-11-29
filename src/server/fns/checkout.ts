import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { requireWebUser, webCartOwner } from "../http/fn"
import { summarize, tracked } from "../shop/activity"
import * as checkout from "../shop/checkout"
import { checkoutInput, shippingMethodInput } from "../shop/schemas"

/** Itemised quote with every shipping option. Pass `shippingMethod` to also get `selected`. */
export const getQuote = createServerFn({ method: "POST" })
  .inputValidator(z.object({ shippingMethod: shippingMethodInput.optional() }))
  .handler(async ({ data }) => checkout.getQuote(await webCartOwner(), data.shippingMethod))

/** Places the order. Throws a ShopError (message is customer-safe) when payment is declined, stock ran out, etc. */
export const placeOrder = createServerFn({ method: "POST" })
  .inputValidator(checkoutInput)
  .handler(async ({ data }) => {
    const { actor } = await requireWebUser()
    return tracked(
      { userId: actor.userId, channel: "web", action: "checkout", input: data, verb: "check out", ok: (order) => summarize("checkout", { data: order }) },
      () => checkout.checkout(actor, data)
    )
  })
