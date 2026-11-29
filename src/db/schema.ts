import { sql } from "drizzle-orm"
import {
  index,
  int,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core"

/** All timestamps are epoch milliseconds stored as integers. */
const ts = (name: string) => int(name).notNull().default(sql`(unixepoch() * 1000)`)

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: ts("created_at"),
    totpSecret: text("totp_secret"),
    totpEnabled: int("totp_enabled", { mode: "boolean" }).notNull().default(false),
    failedLogins: int("failed_logins").notNull().default(0),
    lockedUntil: int("locked_until"),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email)]
)

export const sessions = sqliteTable(
  "sessions",
  {
    /** SHA-256 (hex) of the random session token held in the cookie. */
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    createdAt: ts("created_at"),
    expiresAt: int("expires_at").notNull(),
    lastSeenAt: ts("last_seen_at"),
    userAgent: text("user_agent"),
    ip: text("ip"),
    twoFactorPending: int("two_factor_pending", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (t) => [index("sessions_user_idx").on(t.userId)]
)

export const addresses = sqliteTable(
  "addresses",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    fullName: text("full_name").notNull(),
    line1: text("line1").notNull(),
    line2: text("line2"),
    city: text("city").notNull(),
    region: text("region").notNull(),
    postalCode: text("postal_code").notNull(),
    country: text("country").notNull().default("US"),
    phone: text("phone"),
    isDefault: int("is_default", { mode: "boolean" }).notNull().default(false),
    createdAt: ts("created_at"),
  },
  (t) => [index("addresses_user_idx").on(t.userId)]
)

export const paymentMethods = sqliteTable(
  "payment_methods",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    brand: text("brand").notNull(),
    last4: text("last4").notNull(),
    expMonth: int("exp_month").notNull(),
    expYear: int("exp_year").notNull(),
    isDefault: int("is_default", { mode: "boolean" }).notNull().default(false),
    createdAt: ts("created_at"),
  },
  (t) => [index("payment_methods_user_idx").on(t.userId)]
)

export const carts = sqliteTable(
  "carts",
  {
    /** Also the value of the `pb_cart` cookie for guest carts. */
    id: text("id").primaryKey(),
    userId: text("user_id"),
    createdAt: ts("created_at"),
    updatedAt: ts("updated_at"),
  },
  (t) => [uniqueIndex("carts_user_idx").on(t.userId)]
)

export const cartItems = sqliteTable(
  "cart_items",
  {
    id: text("id").primaryKey(),
    cartId: text("cart_id").notNull(),
    sku: text("sku").notNull(),
    qty: int("qty").notNull(),
    addedAt: ts("added_at"),
  },
  (t) => [uniqueIndex("cart_items_cart_sku_idx").on(t.cartId, t.sku)]
)

export const orders = sqliteTable(
  "orders",
  {
    id: text("id").primaryKey(),
    number: text("number").notNull(),
    userId: text("user_id").notNull(),
    status: text("status").notNull().default("paid"),
    subtotal: int("subtotal").notNull(),
    shippingMethod: text("shipping_method").notNull(),
    shippingCost: int("shipping_cost").notNull(),
    tax: int("tax").notNull(),
    total: int("total").notNull(),
    paidWith: text("paid_with").notNull(),
    cardBrand: text("card_brand"),
    cardLast4: text("card_last4"),
    placedVia: text("placed_via").notNull().default("web"),
    clientId: text("client_id"),
    clientName: text("client_name"),
    shippingAddress: text("shipping_address", { mode: "json" }).notNull(),
    refundedTo: text("refunded_to"),
    createdAt: ts("created_at"),
    updatedAt: ts("updated_at"),
  },
  (t) => [
    uniqueIndex("orders_number_idx").on(t.number),
    index("orders_user_idx").on(t.userId),
  ]
)

export const orderItems = sqliteTable(
  "order_items",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id").notNull(),
    sku: text("sku").notNull(),
    productSlug: text("product_slug").notNull(),
    name: text("name").notNull(),
    options: text("options", { mode: "json" }).notNull(),
    unitPrice: int("unit_price").notNull(),
    qty: int("qty").notNull(),
    image: text("image").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)]
)

export const wallets = sqliteTable("wallets", {
  userId: text("user_id").primaryKey(),
  balance: int("balance").notNull().default(0),
  updatedAt: ts("updated_at"),
})

export const walletTransactions = sqliteTable(
  "wallet_transactions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    /** topup | purchase | refund */
    type: text("type").notNull(),
    /** Signed cents: positive adds to the balance, negative spends it. */
    amount: int("amount").notNull(),
    balanceAfter: int("balance_after").notNull(),
    description: text("description").notNull(),
    clientId: text("client_id"),
    clientName: text("client_name"),
    orderId: text("order_id"),
    createdAt: ts("created_at"),
  },
  (t) => [index("wallet_tx_user_idx").on(t.userId, t.createdAt)]
)

export const apiKeys = sqliteTable(
  "api_keys",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    prefix: text("prefix").notNull(),
    hash: text("hash").notNull(),
    scopes: text("scopes", { mode: "json" }).$type<string[]>().notNull(),
    createdAt: ts("created_at"),
    lastUsedAt: int("last_used_at"),
    revokedAt: int("revoked_at"),
  },
  (t) => [uniqueIndex("api_keys_hash_idx").on(t.hash), index("api_keys_user_idx").on(t.userId)]
)

/** One row per connected agent (an API key or an OAuth client) with its spending limits. */
export const agentLimits = sqliteTable(
  "agent_limits",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    /** api_key | oauth */
    kind: text("kind").notNull(),
    /** API key id or OAuth client id. */
    clientId: text("client_id").notNull(),
    clientName: text("client_name").notNull(),
    perOrderLimit: int("per_order_limit"),
    monthlyLimit: int("monthly_limit"),
    enabled: int("enabled", { mode: "boolean" }).notNull().default(true),
    createdAt: ts("created_at"),
    lastUsedAt: int("last_used_at"),
  },
  (t) => [uniqueIndex("agent_limits_client_idx").on(t.userId, t.kind, t.clientId)]
)

export const refundRequests = sqliteTable(
  "refund_requests",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id").notNull(),
    userId: text("user_id").notNull(),
    sku: text("sku").notNull(),
    reason: text("reason").notNull(),
    status: text("status").notNull().default("pending"),
    createdAt: ts("created_at"),
  },
  (t) => [index("refund_requests_order_idx").on(t.orderId)]
)

/** Units sold per SKU. Availability = catalog stock - sold. */
export const stockAdjustments = sqliteTable("stock_adjustments", {
  sku: text("sku").primaryKey(),
  sold: int("sold").notNull().default(0),
})

export type User = typeof users.$inferSelect
export type Session = typeof sessions.$inferSelect
export type Address = typeof addresses.$inferSelect
export type PaymentMethod = typeof paymentMethods.$inferSelect
export type Order = typeof orders.$inferSelect
export type OrderItem = typeof orderItems.$inferSelect
