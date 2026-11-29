/**
 * The WebMCP tool list. Names, descriptions and input schemas come from the shared specs in
 * `src/server/agent/tool-specs.ts` (client-safe, zod only) so this door and the MCP server agree.
 * Only the two page-aware extras below exist for WebMCP alone.
 */
import { z } from "zod"
import { toolSpecs } from "@/server/agent/tool-specs"

export interface WebMcpSpec {
  name: string
  title: string
  description: string
  inputSchema: Record<string, unknown>
  /** Validates the arguments the agent passed. */
  input: z.ZodType<any>
  readOnly: boolean
  consequential: boolean
}

const extras: WebMcpSpec[] = [
  {
    name: "get_current_page",
    title: "Get current page",
    description: "What the customer is looking at right now: the page, and the product, category, search or bag shown on it.",
    input: z.object({}),
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    readOnly: true,
    consequential: false,
  },
  {
    name: "navigate",
    title: "Go to page",
    description: "Take the customer to a page of the shop, such as /p/<slug>, /c/<category>, /search?q=linen, /cart or /orders.",
    input: z.object({ path: z.string().min(1).describe("A path on this shop, starting with /.") }),
    inputSchema: {
      type: "object",
      properties: { path: { type: "string", description: "A path on this shop, starting with /." } },
      required: ["path"],
      additionalProperties: false,
    },
    readOnly: false,
    consequential: false,
  },
]

export const WEBMCP_SPECS: WebMcpSpec[] = [
  ...toolSpecs.map((s) => ({
    name: s.name,
    title: s.title,
    description: s.description,
    inputSchema: s.inputSchema,
    input: s.input as z.ZodType<any>,
    readOnly: s.readOnly,
    consequential: Boolean(s.destructive),
  })),
  ...extras,
]
