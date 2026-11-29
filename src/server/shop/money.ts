export const TAX_RATE = 0.08
export const FREE_SHIPPING_THRESHOLD = 12_000

export type ShippingMethodId = "standard" | "express"

export const SHIPPING_METHODS: Record<
  ShippingMethodId,
  { id: ShippingMethodId; label: string; description: string }
> = {
  standard: {
    id: "standard",
    label: "Standard delivery",
    description: "4 to 6 business days. Free on orders of $120 or more.",
  },
  express: {
    id: "express",
    label: "Express delivery",
    description: "1 to 2 business days.",
  },
}

export function shippingCost(method: ShippingMethodId, subtotal: number) {
  if (method === "express") return 1_800
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : 600
}

export const taxFor = (subtotal: number) => Math.round(subtotal * TAX_RATE)

export function formatMoney(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100)
}
