/** Markdown for agents: content negotiation + `.md` suffix, rendered from the same data as the HTML pages. SERVER-ONLY. */
import { categories, getCategory } from "@/data/catalog"
import type { CategorySlug } from "@/data/catalog"
import {
  FREE_SHIPPING_THRESHOLD,
  ShopError,
  TAX_RATE,
  formatMoney,
  getCart,
  getProductDetail,
  getPaymentLink,
  getWallet,
  listCategories,
  listOrders,
  listProducts,
  type ProductSummary,
} from "@/server/shop"
import { getActorFromRequest, getCartOwner, getSessionUser } from "@/server/http/request"
import { isActivityChannel, listActivity, type ActivityView } from "@/server/shop/activity"

const $ = formatMoney

/** True when the Accept header prefers text/markdown over text/html. */
export function prefersMarkdown(accept: string | null) {
  if (!accept) return false
  let md = 0
  let html = 0
  let any = 0
  for (const part of accept.split(",")) {
    const [type, ...params] = part.trim().split(";")
    const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="))
    const weight = q ? Number(q.slice(2)) : 1
    const t = type!.trim().toLowerCase()
    if (Number.isNaN(weight)) continue
    if (t === "text/markdown" || t === "text/x-markdown") md = Math.max(md, weight)
    else if (t === "text/html" || t === "application/xhtml+xml") html = Math.max(html, weight)
    else if (t === "*/*" || t === "text/*") any = Math.max(any, weight)
  }
  // `*/*` alone does not opt in to Markdown.
  return md > 0 && md >= html && md >= any
}

/** Paths that have a Markdown rendition (without the `.md` suffix). */
export function hasMarkdownTwin(path: string) {
  return (
    path === "/" ||
    /^\/(shipping|returns|help|about|cart|search|account|orders)$/.test(path) ||
    /^\/account\/(orders|activity)$/.test(path) ||
    /^\/c\/[^/]+$/.test(path) ||
    /^\/pay\/[^/]+$/.test(path) ||
    /^\/p\/[^/]+$/.test(path)
  )
}

/** `/p/pebble-mug.md` -> `/p/pebble-mug`; `/index.md` -> `/`. Null when there is no suffix. */
export function stripMarkdownSuffix(pathname: string) {
  if (!pathname.endsWith(".md")) return null
  const p = pathname.slice(0, -3)
  if (p === "/index" || p === "") return "/"
  return p
}

export const markdownTwinPath = (path: string) => (path === "/" ? "/index.md" : `${path}.md`)

const MD_HEADERS = {
  "content-type": "text/markdown; charset=utf-8",
  vary: "Accept",
  "cache-control": "no-cache",
}

function md(body: string, status = 200, extra: Record<string, string> = {}) {
  const tokens = Math.ceil(body.length / 4)
  return new Response(body, { status, headers: { ...MD_HEADERS, "x-markdown-tokens": String(tokens), ...extra } })
}

function productLine(p: ProductSummary) {
  return `- [${p.name}](${p.url}) — ${p.tagline}. From ${$(p.price)}${p.compareAtPrice ? ` (was ${$(p.compareAtPrice)})` : ""}. ${p.rating.toFixed(1)}/5 from ${p.reviewCount} reviews. ${p.inStock ? "In stock." : "Sold out."}`
}

const FOOTER = `---\nAgents: connect to the shop over MCP at /mcp (read-only browsing at /mcp/public) or the REST API under /api/v1. See [/llms.txt](/llms.txt).`

async function home() {
  const [feat, newest] = await Promise.all([
    listProducts({ sort: "featured", limit: 8 }),
    listProducts({ sort: "new", limit: 4 }),
  ])
  return `# Pebble & Co.

Considered homeware: stoneware, linen, oak, glass and lighting for the everyday. Free standard shipping on orders over ${$(FREE_SHIPPING_THRESHOLD)}, 30-day returns.

## Shop by category

${listCategories()
  .map((c) => `- [${c.name}](/c/${c.slug}) (${c.productCount}) — ${c.blurb}`)
  .join("\n")}

## Featured

${feat.items.map(productLine).join("\n")}

## New in

${newest.items.map(productLine).join("\n")}

## Help

- [Shipping](/shipping) · [Returns](/returns) · [Help and contact](/help) · [Our story](/about)

${FOOTER}
`
}

async function category(slug: string) {
  const c = getCategory(slug)
  if (!c) return null
  const r = await listProducts({ category: c.slug as CategorySlug, sort: "featured" })
  return `# ${c.name}

${c.blurb}

${r.total} product${r.total === 1 ? "" : "s"}:

${r.items.map(productLine).join("\n")}

[Back to all categories](/)

${FOOTER}
`
}

async function product(slug: string) {
  let p
  try {
    p = await getProductDetail(slug)
  } catch (e) {
    if (e instanceof ShopError && e.code === "not_found") return null
    throw e
  }
  const optionNames = p.options.map((o) => o.name)
  const rows = p.variants.map((v) => {
    const opts = optionNames.map((n) => v.options[n] ?? "—")
    return `| ${opts.join(" | ")}${opts.length ? " | " : ""}\`${v.sku}\` | ${$(v.price)} | ${v.inStock ? `${v.available} available` : "Sold out"} |`
  })
  const header = `| ${[...optionNames, "SKU", "Price", "Availability"].join(" | ")} |`
  const sep = `| ${[...optionNames, "SKU", "Price", "Availability"].map(() => "---").join(" | ")} |`
  const cat = getCategory(p.category)
  return `# ${p.name}

${p.tagline}

- Category: [${cat?.name ?? p.category}](/c/${p.category})
- Price: from ${$(p.price)}${p.compareAtPrice ? ` (was ${$(p.compareAtPrice)})` : ""}
- Rating: ${p.rating.toFixed(1)}/5 from ${p.reviewCount} reviews
- Availability: ${p.inStock ? "In stock" : "Sold out"}
- Image: ${p.image}

${p.description}

## Details

${p.details.map((d) => `- ${d}`).join("\n")}

## Care

${p.care}

## Variants

${header}
${sep}
${rows.join("\n")}

Add a variant to the bag by its SKU (MCP \`add_to_cart\`, REST \`POST /api/v1/cart/items\`).

## Reviews

${
  p.reviews.length
    ? p.reviews.map((r) => `- **${r.rating}/5 — ${r.title}** (${r.author}, ${r.date.slice(0, 10)}): ${r.body}`).join("\n")
    : "No reviews yet."
}

${FOOTER}
`
}

async function search(url: URL) {
  const q = url.searchParams.get("q")?.trim() ?? ""
  const category = url.searchParams.get("category") ?? undefined
  const sort = url.searchParams.get("sort") ?? undefined
  const r = await listProducts({
    q: q || undefined,
    category: categories.some((c) => c.slug === category) ? (category as CategorySlug) : undefined,
    sort: ["featured", "price-asc", "price-desc", "rating", "new"].includes(sort ?? "") ? (sort as never) : undefined,
    limit: 40,
  })
  return `# ${q ? `Search results for "${q}"` : "All products"}

${r.total} product${r.total === 1 ? "" : "s"} found.

${r.items.map(productLine).join("\n") || "Nothing matched. Try a broader word, or browse by category."}

Filters: \`/search.md?q=mug&category=tableware&sort=price-asc\`

${FOOTER}
`
}

const SHIPPING = `# Shipping

Orders are packed by hand in our Lisbon and Brooklyn studios and leave within one to two working days. Ceramics and glass travel in recyclable paper and cardboard, never plastic.

## Rates and delivery times

| Method | Time | Price |
| --- | --- | --- |
| Standard delivery | 4 to 6 business days | $6, free on orders of ${$(FREE_SHIPPING_THRESHOLD)} or more |
| Express delivery | 1 to 2 business days | $18 |

Sales tax is ${(TAX_RATE * 100).toFixed(0)}% of the subtotal. Orders placed before 1pm Eastern on a working day usually go out the same day. International destinations (Canada, UK, EU, rest of world) are quoted at checkout, with duties calculated in advance.

## Large and fragile pieces

Floor lamps, oak furniture and planters over 10 kg ship on a freight service with a two-person drop to your door where available. We email a delivery window before they leave us.

## Tracking

You receive a tracking link by email as soon as your parcel is collected. Orders with several items sometimes arrive in more than one box. You are only charged shipping once.

## Something wrong with your delivery?

If a parcel arrives damaged or goes missing, write to hello@pebbleandco.com within 14 days with your order number and a photo. We will send a replacement or refund you in full. See also [returns](/returns).

${FOOTER}
`

const RETURNS = `# Returns and exchanges

If something is not right for your home, send it back within 30 days of delivery for a refund.

## How to return an order

- Email hello@pebbleandco.com with your order number and the items you would like to return (agents can use the \`request_refund\` MCP tool or \`POST /api/v1/orders/{number}/refund-request\`).
- We reply within one working day with a prepaid label (US orders) or return instructions (international).
- Pack the items in their original packaging where you can, and drop the parcel at any carrier location.
- Your refund is issued to the original payment method, or to your Pebble & Co. wallet if you prefer, within 3 working days of the parcel reaching us.

## What we can accept

Items must be unused, unwashed and in saleable condition. Linen and towels that have been laundered cannot be returned unless faulty. Candles, and anything made to order or engraved, are final sale.

## Costs

US returns are free. For international orders the return postage is paid by you, and original shipping charges are not refunded unless the item was faulty or sent in error.

## Damaged or faulty items

A chip, crack, or a defect that affects use: email a photo within 14 days of delivery and we will replace it or refund it in full, including shipping. You do not need to send the damaged item back.

## Exchanges

The quickest way to exchange is to place a new order for the item you want and return the original.

## Cancelling

Orders that have not shipped can be cancelled from your account (or with the \`cancel_order\` MCP tool); the money goes back to your wallet.

${FOOTER}
`

const HELP = `# Help and contact

Most questions are answered below. A real person reads every message and replies within one working day: hello@pebbleandco.com, Monday to Friday, 9am to 5pm Eastern.

## Frequently asked

**Where is my order?** Once your parcel is collected you will get an email with a tracking link. Standard delivery within the US takes 4 to 6 business days. See [shipping](/shipping).

**Can I change or cancel my order?** Orders that have not shipped can be cancelled from your account. After that you can return it instead.

**How do I pay?** At checkout you can pay by card with Pebble Pay, or from your Pebble & Co. wallet balance. We only keep the card brand, last four digits and expiry.

**What is the wallet?** Every account has a wallet, a store balance in US dollars that you top up with a card. It is the quickest way to check out, refunds can go straight back to it, and it is how connected agents pay: you can set per-order and monthly spending limits for each agent.

**Are the colours accurate?** We photograph in daylight and do not retouch colour, but glazes and dyes vary between batches and screens. If a piece looks different in your home, you can return it within 30 days.

**Is stoneware dishwasher safe?** All of our stoneware is dishwasher and microwave safe unless the product page says otherwise. Avoid moving a piece straight from the freezer to a hot oven.

**How do I wash linen?** Machine wash warm (40°C) on a gentle cycle, tumble dry low or line dry. Skip fabric softener.

**Do you ship internationally?** Yes, to Canada, the UK, the EU and most other countries. See [shipping](/shipping).

**How do returns work?** You have 30 days from delivery. See [returns](/returns).

**Can I buy a gift card?** Not yet. For a gift, add a note at checkout and we will leave the price off the packing slip.

${FOOTER}
`

const ABOUT = `# Our story

Pebble & Co. started in 2019 in a rented flat in Lisbon, when two friends could not find a mug they wanted to drink from every day.

Mina had spent years in restaurant kitchens. Tomás ran a small design studio. A family pottery outside Porto agreed to make fifty mugs to Mina's specification: a rounded base, a thick lip, a reactive blue that breaks to green in daylight. They sold out in nine days.

## How we choose

We add a piece only after it has lived in our own homes for a season. If it chips in the first month, if the lid sticks, if it looks better in the photograph than on the shelf, it does not go on sale. That is why the catalogue is small and changes slowly.

## The people who make it

Our stoneware comes from two family-run potteries in northern Portugal. Linen is woven in Lithuania and washed in Latvia. Oak is milled in Poland from FSC-certified forests, and the glass is blown in a studio in Småland. We visit each workshop every year.

## Made to last, wrapped to match

Every box is packed in recyclable paper and board. We repair what we can: chipped glaze can be re-fired, oak can be re-oiled, and we will tell you how. If something does fail, we replace it.

[Start with the mug](/c/tableware)

${FOOTER}
`

async function cart(request: Request) {
  const owner = await getCartOwner(request)
  const c = await getCart(owner)
  if (!c.lines.length) return `# Your bag\n\nYour bag is empty. [Browse the shop](/).\n\n${FOOTER}\n`
  return `# Your bag

${c.lines
  .map((l) => `- ${l.qty} x [${l.name}](/p/${l.productSlug}) (${Object.values(l.options).join(" / ") || "standard"}) \`${l.sku}\` — ${$(l.lineTotal)}${l.issue ? ` — **${l.issue}**` : ""}`)
  .join("\n")}

Subtotal: ${$(c.subtotal)}. Shipping and tax are calculated at checkout (standard shipping is free over ${$(FREE_SHIPPING_THRESHOLD)}).

${FOOTER}
`
}

async function account(request: Request, ordersOnly: boolean) {
  const user = await getSessionUser(request)
  if (!user)
    return md(`# Account\n\nYou are not signed in. [Sign in](/signin) to see your orders and wallet.\n\n${FOOTER}\n`, 401)
  const [orders, wallet] = await Promise.all([listOrders(user.id, { limit: 20 }), getWallet(user.id, 5)])
  const ol = orders.length
    ? orders
        .map((o) => `- **${o.number}** — ${o.status}, ${$(o.total)}, ${o.createdAt.slice(0, 10)}, ${o.itemCount} item${o.itemCount === 1 ? "" : "s"}${o.placedVia !== "web" && o.clientName ? ` (placed via ${o.clientName})` : ""}`)
        .join("\n")
    : "No orders yet."
  return md(`# ${ordersOnly ? "Your orders" : `Account — ${user.name}`}

${ordersOnly ? "" : `Wallet balance: ${$(wallet.balance)}\n\n`}## Orders

${ol}

${FOOTER}
`)
}

const CHANNEL_NAME = { mcp: "MCP", api: "REST API", webmcp: "WebMCP", markdown: "Markdown", web: "website", oauth: "OAuth", auth: "sign-in", account: "account" } as const

function activityLine(r: ActivityView) {
  const who = r.actor.type === "person" ? (r.actor.name === "Someone" ? "Someone" : "You") : (r.actor.name ?? "An agent")
  const app = r.agent && !who.toLowerCase().includes(r.agent.label.split(" ")[0]!.toLowerCase()) ? `, ${r.agent.label}` : ""
  const took = r.durationMs != null ? `, ${r.durationMs} ms` : ""
  const err = r.outcome === "error" ? ` **Failed**${r.errorMessage ? `: ${r.errorMessage.replace(/[.\s]+$/, "")}` : ""}.` : ""
  return `- \`${r.createdAt.slice(11, 19)}\` #${r.seq} · **${who}**${app} via ${CHANNEL_NAME[r.channel]} — ${r.summary}${err} (\`${r.action}\`${r.httpStatus ? `, HTTP ${r.httpStatus}` : ""}${took})`
}

/** The Activity timeline as Markdown. Takes the same filters as the page: agent, app, channel, errors, before. */
async function activity(request: Request) {
  let authed
  try {
    authed = await getActorFromRequest(request)
  } catch {
    authed = null
  }
  if (!authed)
    return md(`# Activity\n\nYou are not signed in. [Sign in](/signin?redirect=%2Faccount%2Factivity) to see what agents have done on your account.\n\n${FOOTER}\n`, 401)
  const q = new URL(request.url).searchParams
  const channel = q.get("channel")
  const before = Number(q.get("before"))
  const limit = Math.min(Math.max(Number(q.get("limit")) || 50, 1), 100)
  const page = await listActivity(authed.user.id, {
    limit,
    before: before > 0 ? before : undefined,
    agent: q.get("agent") || undefined,
    app: q.get("app") || undefined,
    channels: isActivityChannel(channel) ? [channel] : undefined,
    errorsOnly: q.get("errors") === "true",
  })
  const days: string[] = []
  const byDay = new Map<string, ActivityView[]>()
  for (const r of page.items) {
    const d = r.createdAt.slice(0, 10)
    if (!byDay.has(d)) (byDay.set(d, []), days.push(d))
    byDay.get(d)!.push(r)
  }
  const last = page.items[page.items.length - 1]
  const more = page.hasMore && last ? `\n[Show earlier](/account/activity.md?before=${last.seq}${q.get("agent") ? `&agent=${encodeURIComponent(q.get("agent")!)}` : ""}${channel ? `&channel=${channel}` : ""}${q.get("errors") === "true" ? "&errors=true" : ""})\n` : ""
  return md(`# Activity

What agents, API keys and you did on this account, newest first. Times are UTC. Passwords, card numbers, security codes and keys are never recorded.

Filters: \`?agent=<agent or key id>\`, \`?app=claude-code\`, \`?channel=mcp|api|webmcp|markdown|web|oauth|auth\`, \`?errors=true\`, \`?before=<#>\`. Live: \`GET /api/v1/activity?after=<#>\` returns only newer rows.

${page.items.length ? days.map((d) => `## ${d}\n\n${byDay.get(d)!.map(activityLine).join("\n")}`).join("\n\n") : "Nothing here yet. When an assistant or an API key uses the account, each step is listed here."}
${more}
${FOOTER}
`)
}

async function payRequest(request: Request, id: string) {
  const user = await getSessionUser(request)
  if (!user)
    return md(`# Payment request\n\nSign in to see this payment request: [sign in](/signin?redirect=${encodeURIComponent(`/pay/${id}`)}).\n\n${FOOTER}\n`, 401)
  let l
  try {
    l = await getPaymentLink(user.id, id)
  } catch (e) {
    if (e instanceof ShopError && e.code === "not_found")
      return md(`# Payment request not found\n\nThere is no payment request with this link on the account you're signed in to.\n\n${FOOTER}\n`, 404)
    throw e
  }
  const a = l.shippingAddress
  const status: Record<typeof l.status, string> = {
    open: `Waiting for payment. Expires ${l.expiresAt}.`,
    paid: `Paid. Order [${l.orderNumber}](/orders/${l.orderNumber}).`,
    declined: "Declined by the account owner. Nothing was charged.",
    cancelled: "Withdrawn before it was paid. Nothing was charged.",
    expired: "Expired unpaid. Nothing was charged.",
  }
  return md(`# Payment request

- Requested by: ${l.agent ?? "an assistant"}, ${l.createdAt}
- Status: **${l.status}**. ${status[l.status]}
${l.note ? `- Note: ${l.note}\n` : ""}
## Items

${l.lines.map((i) => `- ${i.qty} x [${i.name}](/p/${i.productSlug}) (${Object.values(i.options).join(" / ") || "standard"}) \`${i.sku}\` — ${$(i.lineTotal)}`).join("\n")}

## Totals

| | |
| --- | --- |
| Subtotal | ${$(l.subtotal)} |
| ${l.shippingMethod.label} | ${l.shippingCost ? $(l.shippingCost) : "Free"} |
| Tax | ${$(l.tax)} |
| **Total** | **${$(l.total)}** |

## Delivery

${a.fullName}, ${a.line1}${a.line2 ? `, ${a.line2}` : ""}, ${a.city}, ${a.region} ${a.postalCode}, ${a.country}

${l.status === "open" ? "The account owner pays on this page in a browser, with a card or the Pebble wallet, or declines. Agents follow along with `wait_for_payment` (MCP) or `GET /api/v1/payment-links/{id}/wait`.\n\n" : ""}${FOOTER}
`)
}

/**
 * Render a Markdown page for a normalised path (no `.md` suffix) or return null when this route has none.
 * Authenticated pages (cart, account) read the session cookie.
 */
export async function renderMarkdownPage(request: Request, path: string): Promise<Response | null> {
  const url = new URL(request.url)
  let body: string | Response | null = null
  if (path === "/") body = await home()
  else if (path === "/shipping") body = SHIPPING
  else if (path === "/returns") body = RETURNS
  else if (path === "/help") body = HELP
  else if (path === "/about") body = ABOUT
  else if (path === "/search") body = await search(url)
  else if (path === "/cart") body = await cart(request)
  else if (path === "/account") return account(request, false)
  else if (path === "/account/activity") return activity(request)
  else if (path === "/account/orders" || path === "/orders") return account(request, true)
  else if (path.startsWith("/pay/")) return payRequest(request, decodeURIComponent(path.slice(5)))
  else if (path.startsWith("/c/")) body = await category(decodeURIComponent(path.slice(3)))
  else if (path.startsWith("/p/")) body = await product(decodeURIComponent(path.slice(3)))
  if (body === null) return null
  return typeof body === "string" ? md(body) : body
}
