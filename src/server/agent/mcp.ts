/** MCP servers (Streamable HTTP, stateless): authenticated /mcp and the read-only /mcp/public. SERVER-ONLY. */
import { McpServer, ProtocolError } from "@modelcontextprotocol/server"
import { createMcpHandler, getMcpAuthContext } from "agents/mcp/server"
import { isAgentConnected, ShopError, type Actor } from "@/server/shop"
import { installExtensions, routingHeaderRejection } from "./extensions"
import { TASKS_EXTENSION } from "./tasks"
import { publicTools, tools, type ToolDef } from "./tools"

const SERVER_INFO = { name: "Pebble & Co.", version: "1.0.0" }

const INSTRUCTIONS =
  "Pebble & Co. is an online homeware shop (stoneware, linen, oak, glass, lighting). Search or browse with search_products, list_categories and get_product, add the variant SKU you want with add_to_cart, review it with get_checkout_quote, then place the order with checkout. Orders are paid from the account's Pebble wallet within the spending limits its owner set; use get_wallet and whoami to see the balance and limits. When the wallet is short or an order is over your limit, ask the owner to pay with create_payment_link and then wait_for_payment, which returns as soon as they pay. Prices are integer US cents in structured results. This server also supports the MCP Tasks and Events extensions (payment_link.* and order.* events)."

function actorFromAuth(): Actor | null {
  const props = getMcpAuthContext()?.props
  if (!props || typeof props.userId !== "string") return null
  return {
    userId: props.userId,
    via: "mcp",
    clientId: typeof props.clientId === "string" ? props.clientId : undefined,
    clientName: typeof props.clientName === "string" ? props.clientName : undefined,
  }
}

/** The connected agent for this request, or a ShopError when the connection was revoked. */
async function requireAgent(): Promise<Actor> {
  const actor = actorFromAuth()
  if (!actor?.clientId) throw new ShopError("unauthorized", "This connection isn't signed in. Reconnect to Pebble & Co.")
  if (!(await isAgentConnected(actor.userId, actor.clientId)))
    throw new ShopError(
      "forbidden",
      `${actor.clientName ?? "This agent"} has been disconnected or paused on the account. The account owner can reconnect it under Account, Agents and API.`
    )
  return actor
}

function register(server: McpServer, list: ToolDef[], authed: boolean) {
  for (const t of list) {
    const { spec } = t
    server.registerTool(
      spec.name,
      {
        title: spec.title,
        description: spec.description,
        inputSchema: spec.input,
        annotations: {
          title: spec.title,
          readOnlyHint: spec.readOnly,
          destructiveHint: !spec.readOnly && !!spec.destructive,
          idempotentHint: spec.readOnly,
          openWorldHint: false,
        },
      },
      async (input: unknown, ctx) => {
        try {
          const actor: Actor | null = authed ? await requireAgent() : null
          const req = ctx.http?.req
          const result = await t.handler(actor, input as never, {
            origin: req ? new URL(req.url).origin : "",
            // Tasks: only when this request declared the extension (per-request client capabilities).
            tasks: authed && !!server.server.getClientCapabilities()?.extensions?.[TASKS_EXTENSION],
            signal: ctx.mcpReq.signal,
          })
          // MCP Tasks: answer with a CreateTaskResult (resultType "task") instead of the CallToolResult.
          if (result.task) return { resultType: "task", ...result.task } as never
          return {
            content: [{ type: "text" as const, text: result.text }],
            structuredContent: result.data,
          }
        } catch (err) {
          if (err instanceof ShopError) {
            return {
              isError: true,
              content: [{ type: "text" as const, text: err.message }],
              structuredContent: { error: { code: err.code, message: err.message } },
            }
          }
          throw err
        }
      }
    )
  }
}

const createAuthedServer = () => {
  const server = new McpServer(SERVER_INFO, { instructions: INSTRUCTIONS })
  register(server, tools as unknown as ToolDef[], true)
  installExtensions(server, async () => {
    try {
      return await requireAgent()
    } catch (e) {
      throw new ProtocolError(-32024, e instanceof Error ? e.message : "Forbidden")
    }
  })
  return server
}

const createPublicServer = () => {
  const server = new McpServer(
    { ...SERVER_INFO, name: "Pebble & Co. (browse)" },
    {
      instructions:
        "Read-only access to the Pebble & Co. catalogue: search_products, get_product, list_categories and get_shipping_info. To put things in a bag and buy, connect to /mcp with your account.",
    }
  )
  register(server, publicTools as unknown as ToolDef[], false)
  return server
}

const authedHandler = createMcpHandler(createAuthedServer, { route: "/mcp" })

/** Authenticated: mount behind OAuthProvider's apiRoute. */
export async function mcpHandler(request: Request, env: unknown, ctx: ExecutionContext) {
  return (await routingHeaderRejection(request)) ?? authedHandler(request, env, ctx)
}
/** Unauthenticated, read-only. */
export const publicMcpHandler = createMcpHandler(createPublicServer, { route: "/mcp/public" })
