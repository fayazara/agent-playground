/** MCP servers (Streamable HTTP, stateless): authenticated /mcp and the read-only /mcp/public. SERVER-ONLY. */
import { McpServer } from "@modelcontextprotocol/server"
import { createMcpHandler, getMcpAuthContext } from "agents/mcp/server"
import { isAgentConnected, ShopError, type Actor } from "@/server/shop"
import { publicTools, tools, type ToolDef } from "./tools"

const SERVER_INFO = { name: "Pebble & Co.", version: "1.0.0" }

const INSTRUCTIONS =
  "Pebble & Co. is an online homeware shop (stoneware, linen, oak, glass, lighting). Search or browse with search_products, list_categories and get_product, add the variant SKU you want with add_to_cart, review it with get_checkout_quote, then place the order with checkout. Orders are paid from the account's Pebble wallet within the spending limits its owner set; use get_wallet and whoami to see the balance and limits. Prices are integer US cents in structured results."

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
      async (input: unknown) => {
        try {
          let actor: Actor | null = null
          if (authed) {
            actor = actorFromAuth()
            if (!actor?.clientId) throw new ShopError("unauthorized", "This connection isn't signed in. Reconnect to Pebble & Co.")
            if (!(await isAgentConnected(actor.userId, actor.clientId)))
              throw new ShopError(
                "forbidden",
                `${actor.clientName ?? "This agent"} has been disconnected or paused on the account. The account owner can reconnect it under Account, Agents and API.`
              )
          }
          const result = await t.handler(actor, input as never)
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

/** Authenticated: mount behind OAuthProvider's apiRoute. */
export const mcpHandler = createMcpHandler(createAuthedServer, { route: "/mcp" })
/** Unauthenticated, read-only. */
export const publicMcpHandler = createMcpHandler(createPublicServer, { route: "/mcp/public" })
