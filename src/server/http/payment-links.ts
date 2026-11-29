import { z } from "zod"
import { addressInput, shippingMethodInput } from "../shop/schemas"
import type { PaymentLinkView } from "../shop/payment-links"

/** REST body for POST /api/v1/payment-links. `callback_url` / `callback_secret` are accepted as aliases. */
export const createPaymentLinkBody = z
  .object({
    address: z.union([z.object({ addressId: z.string().min(1) }), z.object({ address: addressInput })]),
    shippingMethod: shippingMethodInput,
    note: z.string().trim().max(500).optional(),
    callbackUrl: z.string().max(2048).optional(),
    callback_url: z.string().max(2048).optional(),
    callbackSecret: z.string().max(200).optional(),
    callback_secret: z.string().max(200).optional(),
  })
  .transform(({ callback_url, callback_secret, ...b }) => ({
    ...b,
    callbackUrl: b.callbackUrl ?? callback_url,
    callbackSecret: b.callbackSecret ?? callback_secret,
  }))

/** A link with absolute URLs, for API callers who pass them on. */
export const absoluteLink = (l: PaymentLinkView, origin: string) => ({
  ...l,
  url: `${origin}${l.url}`,
  orderUrl: l.orderUrl ? `${origin}${l.orderUrl}` : null,
})
