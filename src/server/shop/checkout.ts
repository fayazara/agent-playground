import { and, eq, gte, sql } from "drizzle-orm"
import { db } from "@/db"
import {
  cartItems,
  orderItems,
  orders,
  stockAdjustments,
  walletTransactions,
  wallets,
} from "@/db/schema"
import { addAddress, getAddress } from "./account"
import { assertAgentMayPurchase } from "./agents"
import { getCart, type CartOwner } from "./cart"
import { newId, ShopError } from "./errors"
import {
  FREE_SHIPPING_THRESHOLD,
  formatMoney,
  SHIPPING_METHODS,
  shippingCost,
  taxFor,
  type ShippingMethodId,
} from "./money"
import { toOrderView, type OrderView } from "./orders"
import { chargeCardPayment, paymentProcessingDelay } from "./pay"
import type { CheckoutInput } from "./schemas"
import { isAgent, type Actor, type ShippingAddress } from "./types"
import { ensureWallet } from "./wallet"

export async function getQuote(owner: CartOwner, shippingMethod?: ShippingMethodId) {
  const cart = await getCart(owner)
  const options = (Object.keys(SHIPPING_METHODS) as ShippingMethodId[]).map((id) => {
    const cost = shippingCost(id, cart.subtotal)
    const tax = taxFor(cart.subtotal)
    return {
      id,
      label: SHIPPING_METHODS[id].label,
      description: SHIPPING_METHODS[id].description,
      cost,
      tax,
      total: cart.subtotal + cost + tax,
    }
  })
  const selected = shippingMethod ? (options.find((o) => o.id === shippingMethod) ?? null) : null
  return {
    lines: cart.lines,
    itemCount: cart.itemCount,
    subtotal: cart.subtotal,
    hasIssues: cart.hasIssues,
    shippingOptions: options,
    selected,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    amountToFreeShipping: Math.max(0, FREE_SHIPPING_THRESHOLD - cart.subtotal),
    taxRate: 0.08,
  }
}

async function newOrderNumber() {
  for (let i = 0; i < 8; i++) {
    const n = `PB-${10000 + Math.floor(Math.random() * 90000)}`
    const hit = await db.select({ id: orders.id }).from(orders).where(eq(orders.number, n)).get()
    if (!hit) return n
  }
  return `PB-${Date.now().toString().slice(-7)}`
}

/** Place an order from the actor's cart. The single entry point for every channel (web, API, MCP, WebMCP). */
export async function checkout(actor: Actor, input: CheckoutInput): Promise<OrderView> {
  const agent = isAgent(actor)
  if (actor.scopes && !actor.scopes.includes("purchase"))
    throw new ShopError("forbidden", "This API key can only read. Create a key with purchase access to place orders.")
  if (agent && input.payment.type !== "wallet")
    throw new ShopError("invalid_request", "Agents pay from the account wallet. Set payment to { \"type\": \"wallet\" }.")

  const cart = await getCart({ userId: actor.userId })
  if (!cart.lines.length) throw new ShopError("invalid_request", "Your cart is empty.")
  if (cart.hasIssues) {
    const bad = cart.lines.filter((l) => l.issue).map((l) => `${l.name} (${l.issue})`)
    throw new ShopError("out_of_stock", `Some items aren't available in the quantity you chose: ${bad.join(", ")}.`)
  }

  // Shipping address snapshot.
  let ship: ShippingAddress
  if ("addressId" in input.address) {
    const a = await getAddress(actor.userId, input.address.addressId)
    const { id: _id, isDefault: _d, ...rest } = a
    ship = rest
  } else {
    const a = input.address.address
    ship = { ...a, line2: a.line2 ?? null, phone: a.phone ?? null }
  }
  const saveAddress = !("addressId" in input.address) && !!input.address.save

  const subtotal = cart.subtotal
  const shipCost = shippingCost(input.shippingMethod, subtotal)
  const tax = taxFor(subtotal)
  const total = subtotal + shipCost + tax
  const method = SHIPPING_METHODS[input.shippingMethod]

  // Payment.
  let card: { brand: string; last4: string } | null = null
  let balanceAfter = 0
  const payWallet = input.payment.type === "wallet"
  if (input.payment.type === "wallet") {
    if (agent) await assertAgentMayPurchase(actor, total)
    await paymentProcessingDelay()
    const w = await ensureWallet(actor.userId)
    const debited = await db
      .update(wallets)
      .set({ balance: sql`${wallets.balance} - ${total}`, updatedAt: Date.now() })
      .where(and(eq(wallets.userId, actor.userId), gte(wallets.balance, total)))
      .returning({ balance: wallets.balance })
    if (!debited.length)
      throw new ShopError(
        "insufficient_funds",
        `Your wallet balance (${formatMoney(w.balance)}) isn't enough for this order (${formatMoney(total)}). Add funds to your wallet or pay with a card.`
      )
    balanceAfter = debited[0]!.balance
  } else {
    card = await chargeCardPayment(actor.userId, input.payment)
  }

  // Only remember a new address once payment has gone through.
  if (saveAddress) await addAddress(actor.userId, ship)

  // Record everything in one batch. If it fails after a wallet debit, give the money back.
  const orderId = newId()
  const number = await newOrderNumber()
  const now = Date.now()
  const placedVia = actor.via
  try {
    await db.batch([
      db.insert(orders).values({
        id: orderId,
        number,
        userId: actor.userId,
        status: "paid",
        subtotal,
        shippingMethod: method.id,
        shippingCost: shipCost,
        tax,
        total,
        paidWith: payWallet ? "wallet" : "card",
        cardBrand: card?.brand ?? null,
        cardLast4: card?.last4 ?? null,
        placedVia,
        clientId: actor.clientId ?? null,
        clientName: actor.clientName ?? null,
        shippingAddress: ship,
        createdAt: now,
        updatedAt: now,
      }),
      db.insert(orderItems).values(
        cart.lines.map((l) => ({
          id: newId(),
          orderId,
          sku: l.sku,
          productSlug: l.productSlug,
          name: l.name,
          options: l.options,
          unitPrice: l.unitPrice,
          qty: l.qty,
          image: l.image,
        }))
      ),
      ...cart.lines.map((l) =>
        db
          .insert(stockAdjustments)
          .values({ sku: l.sku, sold: l.qty })
          .onConflictDoUpdate({
            target: stockAdjustments.sku,
            set: { sold: sql`${stockAdjustments.sold} + ${l.qty}` },
          })
      ),
      db.delete(cartItems).where(eq(cartItems.cartId, cart.cartId!)),
      ...(payWallet
        ? [
            db.insert(walletTransactions).values({
              id: newId(),
              userId: actor.userId,
              type: "purchase",
              amount: -total,
              balanceAfter,
              description: `Order ${number}`,
              clientId: actor.clientId ?? null,
              clientName: actor.clientName ?? null,
              orderId,
              createdAt: now,
            }),
          ]
        : []),
    ])
  } catch (err) {
    if (payWallet)
      await db
        .update(wallets)
        .set({ balance: sql`${wallets.balance} + ${total}` })
        .where(eq(wallets.userId, actor.userId))
    throw err
  }

  const row = (await db.select().from(orders).where(eq(orders.id, orderId)).get())!
  return toOrderView(row)
}
