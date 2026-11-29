/**
 * Which agent made a request, worked out from whatever it tells us. Pure and data-driven: adding a vendor or a
 * teammate's own agent is one entry in AGENTS. No server imports, so the Activity page shares it.
 *
 * Signals, strongest first:
 *   1. `Signature-Agent` (Web Bot Auth). We do NOT verify the HTTP message signature, so this is only ever
 *      "declared": anyone can send the header.
 *   2. Cloudflare's own bot fields on `request.cf` (`verifiedBot`, `verifiedBotCategory`). They are set by the
 *      edge and cannot be spoofed by the client, so they are the only thing that can make a result "verified".
 *   3. `X-Agent-Name` (and optional `X-Agent-Vendor`): for agents people build themselves.
 *   4. User-Agent tokens.
 *   5. MCP `initialize` clientInfo.name, then the OAuth client_name from dynamic registration.
 * A generic HTTP client (curl, python-requests...) only counts as a "Script" when nothing better is found.
 */

export type AgentConfidence = "verified" | "declared" | "guessed"
export type AgentLogo = "claude" | "gemini" | "perplexity" | "cursor" | "copilot" | "windsurf" | "mcp" | "openai" | "grok" | "script" | "monogram"

export interface AgentDef {
  id: string
  name: string
  vendor: string | null
  logo: AgentLogo
  /** Monogram text and tile colour when there is no vendor mark (or as the mark's tint). */
  mono?: string
  color?: string
  /** What kind of thing it is, for the tooltip. */
  kind: "assistant" | "coding" | "crawler" | "script" | "tool" | "custom"
  /** Matched against the User-Agent. */
  ua?: RegExp
  /** Matched against MCP clientInfo.name and the OAuth client_name. */
  client?: RegExp
  /** Matched against X-Agent-Name. */
  header?: RegExp
  /** Matched against the host of Signature-Agent. */
  signatureHost?: RegExp
}

/** Order matters: the first entry that matches a signal wins, so specific products come before their vendor. */
export const AGENTS: AgentDef[] = [
  { id: "bdots", name: "bdots", vendor: "Coworkers", logo: "monogram", mono: "b", color: "#5b5b66", kind: "custom", ua: /\bbdots\b|\bcoworkers?\b/i, client: /\bbdots\b|\bcoworkers?\b/i, header: /^(bdots|coworkers?)\b/i },

  { id: "claude-code", name: "Claude Code", vendor: "Anthropic", logo: "claude", kind: "coding", ua: /claude[-_ ]code|claude-cli|claudecode/i, client: /claude[-_ ]?code/i, header: /claude[-_ ]?code/i },
  { id: "claude-desktop", name: "Claude Desktop", vendor: "Anthropic", logo: "claude", kind: "assistant", ua: /claude[-_ ]desktop/i, client: /claude[-_ ]?desktop/i },
  { id: "claude-search", name: "Claude Search", vendor: "Anthropic", logo: "claude", kind: "crawler", ua: /Claude-SearchBot/i },
  { id: "claudebot", name: "ClaudeBot", vendor: "Anthropic", logo: "claude", kind: "crawler", ua: /ClaudeBot/i },
  { id: "claude", name: "Claude", vendor: "Anthropic", logo: "claude", kind: "assistant", ua: /Claude-User|\bclaude\b/i, client: /^claude([ ._-]?ai)?$/i, signatureHost: /(^|\.)claude\.ai$|(^|\.)anthropic\.com$/i },
  { id: "anthropic", name: "Anthropic agent", vendor: "Anthropic", logo: "claude", kind: "assistant", ua: /anthropic/i, client: /anthropic/i },

  { id: "chatgpt-agent", name: "ChatGPT agent", vendor: "OpenAI", logo: "openai", kind: "assistant", ua: /ChatGPT[- ]agent/i, client: /chatgpt[- ]agent/i, signatureHost: /(^|\.)chatgpt\.com$/i },
  { id: "chatgpt-user", name: "ChatGPT", vendor: "OpenAI", logo: "openai", kind: "assistant", ua: /ChatGPT-User/i, client: /chatgpt/i },
  { id: "oai-searchbot", name: "OpenAI Search", vendor: "OpenAI", logo: "openai", kind: "crawler", ua: /OAI-SearchBot/i },
  { id: "gptbot", name: "GPTBot", vendor: "OpenAI", logo: "openai", kind: "crawler", ua: /GPTBot/i },
  { id: "codex", name: "Codex", vendor: "OpenAI", logo: "openai", kind: "coding", ua: /\bcodex\b/i, client: /\bcodex\b/i },
  { id: "openai-mcp", name: "OpenAI MCP client", vendor: "OpenAI", logo: "openai", kind: "assistant", ua: /openai-mcp/i, client: /openai/i },

  { id: "google-agent", name: "Google agent", vendor: "Google", logo: "gemini", kind: "assistant", ua: /Google-Agent|GoogleAgent|Mariner/i, client: /mariner/i },
  { id: "gemini", name: "Gemini", vendor: "Google", logo: "gemini", kind: "assistant", ua: /Gemini|Google-Extended/i, client: /gemini/i },

  { id: "grok", name: "Grok", vendor: "xAI", logo: "grok", kind: "assistant", ua: /\bGrok(Bot)?\b|\bxAI\b|\bx\.ai\b/i, client: /\bgrok\b|\bx-?ai\b/i },
  { id: "perplexity", name: "Perplexity", vendor: "Perplexity", logo: "perplexity", kind: "assistant", ua: /Perplexity(Bot|-User)?/i, client: /perplexity/i },

  { id: "cursor", name: "Cursor", vendor: "Anysphere", logo: "cursor", kind: "coding", ua: /\bcursor\b/i, client: /\bcursor\b/i },
  { id: "github-copilot", name: "GitHub Copilot", vendor: "GitHub", logo: "copilot", kind: "coding", ua: /copilot/i, client: /copilot/i },
  { id: "vscode", name: "VS Code", vendor: "Microsoft", logo: "monogram", mono: "VS", color: "#0078d4", kind: "coding", ua: /\bvscode\b|visual studio code/i, client: /visual studio code|\bvscode\b/i },
  { id: "windsurf", name: "Windsurf", vendor: "Codeium", logo: "windsurf", kind: "coding", ua: /windsurf|codeium/i, client: /windsurf|codeium/i },
  { id: "goose", name: "Goose", vendor: "Block", logo: "monogram", mono: "g", color: "#2f5d50", kind: "coding", ua: /\bgoose\b/i, client: /\bgoose\b/i },
  { id: "opencode", name: "OpenCode", vendor: null, logo: "monogram", mono: "oc", color: "#3b3b3b", kind: "coding", ua: /opencode/i, client: /opencode/i },

  { id: "mcp-inspector", name: "MCP Inspector", vendor: "Model Context Protocol", logo: "mcp", kind: "tool", ua: /mcp[- ]?inspector|modelcontextprotocol[-/ ]inspector/i, client: /mcp[- ]?inspector/i },
  { id: "mcp-remote", name: "mcp-remote", vendor: null, logo: "mcp", kind: "tool", client: /mcp-remote/i, ua: /mcp-remote/i },
  { id: "fast-agent", name: "fast-agent", vendor: null, logo: "monogram", mono: "fa", color: "#4f46e5", kind: "tool", client: /fast-?agent/i, ua: /fast-?agent/i },

  { id: "script", name: "Script", vendor: null, logo: "script", kind: "script", ua: /^(curl|wget|python-requests|python-httpx|python-urllib|aiohttp|httpx|node-fetch|node|undici|axios|got|okhttp|go-http-client|postmanruntime|insomnia|httpie|deno|bun|java|libwww-perl|ruby|php)\b/i },
]

const BY_ID = new Map(AGENTS.map((a) => [a.id, a]))

export const agentDefById = (id: string | null | undefined) => (id ? BY_ID.get(id) : undefined)

export interface AgentIdentity {
  id: string
  /** The product, e.g. "Claude Code". */
  name: string
  /** Name plus version when one was given, e.g. "Claude Code 2.1.4". */
  label: string
  vendor: string | null
  logo: AgentLogo
  confidence: AgentConfidence
  /** Human-readable reasons, e.g. ["MCP clientInfo", "User-Agent"]. */
  signals: string[]
}

export interface HeaderSource {
  get(name: string): string | null
}

export interface IdentifyInput {
  headers: HeaderSource | Record<string, string | null | undefined>
  /** `request.cf`, if present. Only `verifiedBot` / `verifiedBotCategory` are read. */
  cf?: { verifiedBotCategory?: unknown; botManagement?: { verifiedBot?: unknown } } | null
  /** `clientInfo` from the MCP `initialize` request (remembered per OAuth client). */
  clientInfo?: { name?: string | null; version?: string | null } | null
  /** `client_name` from OAuth dynamic client registration. */
  oauthClientName?: string | null
  /** A name to fall back on when nothing matched (an API key's name, for example). Never matched against the registry. */
  fallbackName?: string | null
}

const header = (h: IdentifyInput["headers"], name: string): string | null => {
  const v = typeof (h as HeaderSource).get === "function" ? (h as HeaderSource).get(name) : (h as Record<string, string | null | undefined>)[name] ?? (h as Record<string, string | null | undefined>)[name.toLowerCase()]
  const s = v?.trim()
  return s ? s.slice(0, 200) : null
}

/** `bdots/1.2` -> { name: "bdots", version: "1.2" } */
function splitNameVersion(raw: string) {
  const m = /^(.*?)[\s/@]+v?(\d[\w.+-]*)$/.exec(raw.trim())
  return m && m[1] ? { name: m[1].trim(), version: m[2]! } : { name: raw.trim(), version: null as string | null }
}

function firstMatch(text: string | null, field: "ua" | "client" | "header" | "signatureHost") {
  if (!text) return undefined
  return AGENTS.find((a) => a[field]?.test(text))
}

function uaVersion(ua: string, def: AgentDef) {
  // Product tokens look like `claude-code/2.1.4`, `Cursor/0.45`, `ChatGPT-User/1.0`.
  const re = /([A-Za-z][\w.-]*)\/(\d[\w.+-]*)/g
  for (let m = re.exec(ua); m; m = re.exec(ua)) if (def.ua?.test(m[1]!) || def.id.includes(m[1]!.toLowerCase())) return m[2]!
  return null
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "agent"

function hostOf(signatureAgent: string): string | null {
  // `"https://chatgpt.com"` (structured-field string) or a bare URL / host.
  const raw = signatureAgent.replace(/^"+|"+$/g, "").trim()
  try {
    return new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`).hostname.toLowerCase()
  } catch {
    return null
  }
}

/**
 * Work out who is calling. Always returns something: when no signal matches, the identity is an unnamed
 * "guessed" agent built from `fallbackName`, so the log still has a label to show.
 */
export function identifyAgent(input: IdentifyInput): AgentIdentity {
  const h = input.headers
  const ua = header(h, "user-agent")
  const agentHeader = header(h, "x-agent-name")
  const agentVendor = header(h, "x-agent-vendor")
  const sigAgent = header(h, "signature-agent")
  const sigHost = sigAgent ? hostOf(sigAgent) : null
  const cfVerified = !!(input.cf?.verifiedBotCategory || input.cf?.botManagement?.verifiedBot)

  // Candidate matches, strongest signal first.
  type Hit = { def: AgentDef; signal: string; version: string | null }
  const hits: Hit[] = []
  if (sigHost) {
    const def = AGENTS.find((a) => a.signatureHost?.test(sigHost))
    if (def) hits.push({ def, signal: "Signature-Agent header", version: null })
  }
  if (agentHeader) {
    const { name, version } = splitNameVersion(agentHeader)
    const def = firstMatch(name, "header") ?? firstMatch(name, "client")
    if (def) hits.push({ def, signal: "X-Agent-Name header", version })
  }
  if (ua) {
    const def = firstMatch(ua, "ua")
    if (def) hits.push({ def, signal: "User-Agent", version: uaVersion(ua, def) })
  }
  const ciName = input.clientInfo?.name?.trim()
  if (ciName) {
    const def = firstMatch(ciName, "client")
    if (def) hits.push({ def, signal: "MCP clientInfo", version: input.clientInfo?.version?.trim() || null })
  }
  const oauth = input.oauthClientName?.trim()
  if (oauth) {
    const def = firstMatch(oauth, "client")
    if (def) hits.push({ def, signal: "OAuth client name", version: null })
  }

  // A generic HTTP client only wins when nothing names a real product.
  const real = hits.filter((x) => x.def.kind !== "script")
  const chosen = real[0] ?? hits[0]

  if (chosen) {
    const agreeing = hits.filter((x) => x.def.id === chosen.def.id)
    const signals = agreeing.map((x) => x.signal)
    if (cfVerified) signals.push("Cloudflare verified bot")
    const version = agreeing.find((x) => x.version)?.version ?? null
    const guessed = chosen.def.kind === "script"
    // A script is labelled by its HTTP client ("curl 8.7.1"), which is the useful thing to see.
    const client = guessed ? /^([A-Za-z][\w.-]*)(?:\/(\S+))?/.exec(ua ?? "") : null
    const base = guessed && client ? client[1]! : chosen.def.name
    return {
      id: chosen.def.id,
      name: chosen.def.name,
      label: version ? `${base} ${version}` : base,
      vendor: chosen.def.vendor,
      logo: chosen.def.logo,
      // Only the edge can verify: a Signature-Agent header or any other client-sent value is a claim.
      confidence: cfVerified && !guessed ? "verified" : guessed ? "guessed" : "declared",
      signals,
    }
  }

  // An agent we don't know that still names itself (X-Agent-Name, MCP clientInfo, or OAuth client_name).
  const named = agentHeader
    ? { raw: agentHeader, signal: "X-Agent-Name header" }
    : ciName
      ? { raw: ciName, signal: "MCP clientInfo" }
      : oauth
        ? { raw: oauth, signal: "OAuth client name" }
        : null
  if (named) {
    const { name, version } = splitNameVersion(named.raw)
    const version2 = version ?? (named.signal === "MCP clientInfo" ? input.clientInfo?.version?.trim() || null : null)
    const signals = [named.signal]
    if (named.signal !== "MCP clientInfo" && ciName && ciName.toLowerCase() === name.toLowerCase()) signals.push("MCP clientInfo")
    return {
      id: slug(name),
      name: name.slice(0, 60),
      label: version2 ? `${name.slice(0, 60)} ${version2}` : name.slice(0, 60),
      vendor: agentVendor?.slice(0, 60) ?? null,
      logo: "monogram",
      confidence: "declared",
      signals,
    }
  }

  const fallback = input.fallbackName?.trim()
  return {
    id: fallback ? slug(fallback) : "unknown",
    name: fallback?.slice(0, 60) || "Unidentified agent",
    label: fallback?.slice(0, 60) || "Unidentified agent",
    vendor: null,
    logo: "monogram",
    confidence: "guessed",
    signals: ua ? ["User-Agent (not recognised)"] : [],
  }
}

/** "Identified as Claude Code · declared via MCP clientInfo + User-Agent" */
export function describeIdentity(i: { label: string; confidence: AgentConfidence; signals: string[] }): string {
  const how = i.signals.length ? ` via ${i.signals.join(" + ")}` : ""
  return `Identified as ${i.label} · ${i.confidence}${how}`
}
