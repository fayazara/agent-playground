# Pebble & Co. — an agent-ready shop for testing AI agents

Pebble & Co. looks and works like a real homeware store, but it is a **test
playground for AI agents**. Nothing is real: no products ship, no money moves,
and no email or SMS is ever sent. The site itself never says this, on purpose,
so agents shop it the way they would shop a real store.

**Live:** https://pebble-and-co.fayaz.workers.dev

**Powered fully by [Cloudflare](https://www.cloudflare.com)**: the site, API,
MCP servers, OAuth, database and assets all run on the Cloudflare Developer
Platform, on a single Worker.

It gives agents every door a modern shop can offer:

| Door | Where | Notes |
| --- | --- | --- |
| HTML storefront | `/` | Real accounts, bag, checkout, orders, account area |
| Markdown | any page with `Accept: text/markdown` or a `.md` suffix (`/p/pebble-mug.md`) | `Link: rel="alternate"` + `Vary: Accept` on HTML |
| MCP (OAuth 2.1) | `/mcp` | Streamable HTTP, dynamic client registration, consent screen with spending limits |
| MCP (public) | `/mcp/public` | Read-only catalogue tools, no sign-in |
| WebMCP | in the page | `document.modelContext.registerTool` (falls back to `navigator.modelContext`); same tools as MCP plus `get_current_page` / `navigate`; checkout asks the person to confirm |
| REST | `/api/v1/*`, spec at `/openapi.json` | Session cookie or `Authorization: Bearer pk_live_…` (Account → Agents & API) |
| Discovery | `/llms.txt`, `/llms-full.txt`, `/robots.txt`, `/sitemap.xml`, `/.well-known/api-catalog`, `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/mcp.json` | |

## Payments (simulated)

Checkout runs through **Pebble Pay**, an in-house fake processor. Only these
cards work; any future expiry and any 3-digit CVC:

| Card | Result |
| --- | --- |
| `4242 4242 4242 4242` | Visa, succeeds |
| `5555 5555 5555 4444` | Mastercard, succeeds |
| `4000 0000 0000 0002` | "Your card was declined." |
| `4000 0000 0000 9995` | "Your card has insufficient funds." |

Every other number is declined. Only brand, last 4 and expiry are stored.

### Wallet: how agents buy without a human

Each account has a wallet. The owner tops it up with a card, then connects an
agent — via OAuth on `/mcp` or with an API key — and can set a **per-order** and
**monthly** spending limit for it (on the consent screen or in Account → Agents
& API). Agents can only pay from the wallet, can't top it up, and every
purchase is labelled with the agent's name in the order and wallet history.

Orders move from paid → processing (2 min) → shipped (10 min) → delivered
(30 min) on their own, so cancel and refund flows can be tested.

### Payment links: asking the owner to pay

When the wallet is short or an order is over an agent's limit, the agent can
hand the purchase to the account owner. `create_payment_link` (MCP, WebMCP) or
`POST /api/v1/payment-links` freezes the bag, address and shipping method into a
link at `/pay/<id>`. The link expires after 30 minutes. The owner must be signed in to the same
account, sees the agent's name and note, and pays by card or wallet or declines.
Agent limits don't apply and the order doesn't count towards the agent's monthly
spend. Pending requests show under Account → Orders and on the overview.
An agent can cancel only its own links.

The agent can learn the outcome in several ways:

| Mechanism | Where | Spec followed |
| --- | --- | --- |
| Long-poll | `wait_for_payment` tool, `GET /api/v1/payment-links/{id}/wait?timeout=25` (max 30 s, checks every second) | — |
| MCP Tasks | `create_payment_link` returns a task when the request declares `io.modelcontextprotocol/tasks`; `tasks/get`, `tasks/update`, `tasks/cancel` | Tasks extension, revision **2026-07-28** (core protocol 2026-07-28) |
| MCP Events | `events/list`, `events/poll`, `events/subscribe` / `events/unsubscribe` (webhooks); no push | Events extension, **Beta (SEP-3415)** |
| REST events | `GET /api/v1/events?cursor=&type=` | — |
| Link callback | optional `callbackUrl` on `POST /api/v1/payment-links`, one signed POST when resolved | Standard Webhooks |

Task outcomes are `completed` (the result is the order), `failed` (JSON-RPC
error -32001 when declined, -32002 when expired) and `cancelled`.

The event types are `payment_link.created|paid|declined|cancelled|expired`,
`order.created` and `order.status_changed`. Webhooks are signed with Standard
Webhooks HMAC-SHA256 (`whsec_` secrets) and must use https. The endpoint must echo a
verification challenge, and private, loopback and link-local targets are refused,
both literal addresses and hosts that resolve to them via DNS. Subscriptions are
leased (`ttlMs`, at most 24 h) and must be renewed. State lives in D1:
`payment_links`, `shop_events`, `event_subscriptions`.

## Activity log

Account → Activity is a live timeline of everything agents and the account owner
do, in order: MCP tool calls and protocol methods (`initialize`, `tools/list`,
`tasks/*`, `events/*`), REST calls made with an API key or session, WebMCP tools,
authenticated Markdown reads, OAuth (consent, token issued or refreshed, agent
paused, limits changed or disconnected), sign-in (including failed attempts, 2FA,
sign-out, API keys) and the owner's own checkout, payments, top-ups and cancels.
Anonymous traffic (`/mcp/public`) and the feed's own polling are not recorded.

- Stored in D1 `activity_log` (separate from `shop_events`, which stays
  state-changes only). Rows are written in `waitUntil` and never fail a request.
  Kept 30 days, at most 5,000 rows per account, pruned opportunistically.
- Inputs are redacted before storage and cut to 2 KB: passwords, card numbers
  (last 4 only), CVCs, TOTP and OAuth codes, tokens, API keys, webhook secrets and
  cookies are never kept.
- Each row records which product made the call (`agent-identity.ts`: Claude Code,
  Cursor, ChatGPT, a script...) from `X-Agent-Name`, User-Agent, MCP `clientInfo`
  and the OAuth client name, with `verified` / `declared` / `guessed`. Only Cloudflare's
  own bot fields can say `verified`; `Signature-Agent` is not signature-checked, so it
  is `declared`. Send `X-Agent-Name: your-agent/1.0` from your own agents.
- Live: the page polls every 2.5 s with `after=<seq>` and pauses while the tab is hidden.
  `GET /api/v1/activity?after=&before=&agent=&app=&channel=&errors=` (session or key with
  `read`) serves the same data; `/account/activity.md` is the Markdown version.

## How it works

Everything is one Cloudflare Worker (`src/server.ts`). Each request goes through
the same pipeline:

```
request
  └─ Worker (src/server.ts)
       ├─ OAuth provider (@cloudflare/workers-oauth-provider)
       │    ├─ /authorize, /token, /register, /.well-known/oauth-*   → OAuth 2.1 + dynamic client registration
       │    └─ /mcp  (bearer token required)                         → authenticated MCP server
       ├─ /mcp/public                                                → read-only MCP server
       ├─ Accept: text/markdown or *.md                              → Markdown version of the page
       ├─ /llms.txt, /sitemap.xml, /.well-known/*                    → discovery documents
       └─ everything else                                            → TanStack Start (SSR pages, /api/v1 REST, server functions)
```

- **One shop core, many doors.** All business logic lives in `src/server/shop/`.
  The web UI, REST API, both MCP servers and WebMCP call the same functions,
  so an order placed by an agent over MCP is the same as one placed by a person
  clicking Pay.
- **Stateless MCP.** MCP uses Streamable HTTP via the Agents SDK's
  `createMcpHandler`, with no Durable Objects. Every request builds a fresh
  server, so all state lives in D1: carts, orders, wallets, payment links,
  MCP tasks, the event log and webhook subscriptions.
- **OAuth for agents.** `/mcp` is wrapped by Cloudflare's Workers OAuth Provider.
  Clients register themselves, the person signs in and approves the agent on a
  consent screen (with spending limits), and grants and tokens are stored in KV.
- **Events and realtime.** Every state change writes a row to the `shop_events`
  log in the same D1 batch. Long-polls and `events/poll` read from that log by
  cursor, and webhook delivery runs in `ctx.waitUntil` after the response so
  the agent's request isn't slowed down.
- **Orders that move on their own.** Order status (paid → processing → shipped
  → delivered) is worked out from the order's age when it's read, so there's no
  cron job to run.

## Stack

| Layer | What |
| --- | --- |
| Runtime | [Cloudflare Workers](https://developers.cloudflare.com/workers/) with Static Assets for images and fonts |
| Database | [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite) with [Drizzle ORM](https://orm.drizzle.team) |
| OAuth storage | [Workers KV](https://developers.cloudflare.com/kv/) |
| MCP | [Cloudflare Agents SDK](https://developers.cloudflare.com/agents/) (`createMcpHandler`) and the MCP TypeScript SDK |
| OAuth 2.1 | [`@cloudflare/workers-oauth-provider`](https://github.com/cloudflare/workers-oauth-provider) |
| App framework | [TanStack Start](https://tanstack.com/start) (React 19, SSR, file-based routes, server functions) |
| Styling | Tailwind CSS 4, Katagami type, Phosphor icons |
| Validation | Zod (shared by REST, MCP and WebMCP tool schemas) |
| Tooling | `cf` CLI for dev, migrations and deploys; Vite; Vitest |
| Observability | Workers Logs (`observability.enabled`) |

## Connect an agent

```bash
# Claude Code
claude mcp add --transport http pebble https://pebble-and-co.fayaz.workers.dev/mcp
# Read-only, no sign-in
claude mcp add --transport http pebble-public https://pebble-and-co.fayaz.workers.dev/mcp/public
```

Sign-in security to test against: passwords (PBKDF2), lockout after 5 wrong
tries for 5 minutes, optional TOTP 2FA (Account → Security), revocable
sessions and API keys.

## Develop

```bash
pnpm install
pnpm dev            # applies local D1 migrations, then http://localhost:3000
pnpm typecheck
pnpm build
```

Type is [Katagami](https://katagami.kevinliu.studio) (Serif for headings, Sans for
text, Mono for keys and URLs), self-hosted from `public/fonts/katagami/` as a
Latin subset under the SIL Open Font License (`OFL.txt` alongside).

Product images were generated with Replicate (`google/nano-banana-2-lite`):
`REPLICATE_API_TOKEN=… scripts/generate-images.sh` regenerates any missing
image from `scripts/image-prompts.json`.

## Deploy

```bash
pnpm db:migrate:prod   # apply migrations to the remote D1 database
pnpm run deploy
```

Bindings (`cloudflare.config.ts`): `DB` (D1 `pebble-shop-db`) and `OAUTH_KV`
(KV, OAuth clients/grants/tokens). No Durable Objects: MCP runs statelessly with
the Agents SDK's `createMcpHandler`, wrapped by
`@cloudflare/workers-oauth-provider` in `src/server.ts`.

## Layout

```
src/server.ts            worker entry: OAuth provider → MCP / Markdown / TanStack Start
src/server/shop/         shop logic (single source of truth for every door)
src/server/fns/          server functions for the UI
src/server/agent/        MCP tools, consent screen, Markdown, discovery
src/routes/api/v1/       REST API
src/webmcp/              in-page WebMCP tools
src/data/                catalogue (40 products) and types
src/components/          storefront design system
PLAN.md                  original plan (runs, scoring and traps are not built yet)
```

## Not built yet (from PLAN.md)

Per-run isolation with tasks and scoring, traps and difficulty levels, SMS /
magic-link / passkey / OAuth-ID sign-ins, CAPTCHA wall, leaderboard.
