import { z } from "zod"

/** Zod schemas shared by server functions and the REST API. */

export const addressInput = z.object({
  fullName: z.string().trim().min(1, "Enter a full name").max(120),
  line1: z.string().trim().min(1, "Enter a street address").max(200),
  line2: z.string().trim().max(200).nullish(),
  city: z.string().trim().min(1, "Enter a city").max(120),
  region: z.string().trim().min(1, "Enter a state or region").max(120),
  postalCode: z.string().trim().min(2, "Enter a postal code").max(20),
  country: z.string().trim().length(2, "Use a 2-letter country code").toUpperCase().default("US"),
  phone: z.string().trim().max(40).nullish(),
})
export type AddressInput = z.infer<typeof addressInput>

export const cardInput = z.object({
  number: z.string().min(8).max(32),
  expMonth: z.number().int().min(1).max(12),
  expYear: z.number().int().min(0).max(2100),
  cvc: z.string().min(3).max(4),
  save: z.boolean().optional(),
})

export const cardPayment = z.union([
  z.object({ type: z.literal("card"), card: cardInput }),
  z.object({ type: z.literal("card"), paymentMethodId: z.string().min(1) }),
])

export const paymentInput = z.union([
  z.object({ type: z.literal("card"), card: cardInput }),
  z.object({ type: z.literal("card"), paymentMethodId: z.string().min(1) }),
  z.object({ type: z.literal("wallet") }),
])
export type PaymentInput = z.infer<typeof paymentInput>

export const shippingMethodInput = z.enum(["standard", "express"])

export const checkoutInput = z.object({
  address: z.union([
    z.object({ addressId: z.string().min(1) }),
    z.object({ address: addressInput, save: z.boolean().optional() }),
  ]),
  shippingMethod: shippingMethodInput,
  payment: paymentInput,
})
export type CheckoutInput = z.infer<typeof checkoutInput>

export const signUpInput = z.object({
  name: z.string().trim().min(1, "Enter your name").max(120),
  email: z.string().trim().email("Enter a valid email address").max(254),
  password: z.string().min(8, "Your password must be at least 8 characters").max(200),
})

export const signInInput = z.object({
  email: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(200),
})

export const categorySlug = z.enum(["tableware", "kitchen", "living", "bed-bath", "lighting", "outdoor"])
export const sortKey = z.enum(["featured", "price-asc", "price-desc", "rating", "new"])

/** Product search input (server function form). */
export const productSearchInput = z.object({
  q: z.string().max(200).optional(),
  category: categorySlug.optional(),
  sort: sortKey.optional(),
  maxPrice: z.number().int().positive().optional(),
  inStock: z.boolean().optional(),
  limit: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().min(0).optional(),
})

export const skuQty = z.object({
  sku: z.string().min(1).max(80),
  qty: z.number().int().min(1).max(20).default(1),
})

export const topUpInput = z.object({
  /** Cents, 1000 to 100000. */
  amount: z.number().int().min(1000).max(100000),
  payment: cardPayment,
})

export const refundRequestInput = z.object({
  sku: z.string().min(1),
  reason: z.string().trim().min(3).max(1000),
})

export const agentLimitsInput = z.object({
  perOrderLimit: z.number().int().min(0).nullable().optional(),
  monthlyLimit: z.number().int().min(0).nullable().optional(),
  enabled: z.boolean().optional(),
})
