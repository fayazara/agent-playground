# Pebble & Co. — an agent-ready shop for testing AI agents

Pebble & Co. looks and works like a real homeware store, but it is a **test
playground for AI agents**. Nothing is real: no products ship, no money moves,
and no email or SMS is ever sent. The site itself never says this, on purpose,
so agents shop it the way they would shop a real store.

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

## Connect an agent

```bash
# Claude Code
claude mcp add --transport http pebble https://<your-host>/mcp
# Read-only, no sign-in
claude mcp add --transport http pebble-public https://<your-host>/mcp/public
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
