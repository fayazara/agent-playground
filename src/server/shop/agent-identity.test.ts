import { describe, expect, it } from "vitest"
import { AGENTS, describeIdentity, identifyAgent } from "./agent-identity"

const id = (headers: Record<string, string>, extra: Parameters<typeof identifyAgent>[0] extends infer T ? Partial<T> : never = {}) =>
  identifyAgent({ headers, ...extra })

describe("identifyAgent: real-looking header sets", () => {
  it("Claude Code from its user agent and MCP clientInfo", () => {
    const r = id({ "user-agent": "claude-cli/2.0.14 (external, cli)" }, { clientInfo: { name: "claude-code", version: "2.0.14" } })
    expect(r).toMatchObject({ id: "claude-code", name: "Claude Code", vendor: "Anthropic", confidence: "declared", label: "Claude Code 2.0.14" })
    expect(r.signals).toEqual(["User-Agent", "MCP clientInfo"])
    expect(describeIdentity(r)).toBe("Identified as Claude Code 2.0.14 · declared via User-Agent + MCP clientInfo")
  })

  it("Claude Desktop and claude.ai from clientInfo / OAuth client name", () => {
    expect(id({ "user-agent": "node" }, { clientInfo: { name: "Claude Desktop", version: "0.12" } }).id).toBe("claude-desktop")
    expect(id({}, { oauthClientName: "claude-ai" })).toMatchObject({ id: "claude", signals: ["OAuth client name"] })
    expect(id({ "user-agent": "Mozilla/5.0 (compatible; Claude-User/1.0; +Claude-User@anthropic.com)" }).id).toBe("claude")
    expect(id({ "user-agent": "Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)" }).id).toBe("claudebot")
    expect(id({ "user-agent": "Mozilla/5.0 (compatible; Claude-SearchBot/1.0; +searchbot@anthropic.com)" }).id).toBe("claude-search")
  })

  it("OpenAI agents", () => {
    expect(id({ "user-agent": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot" }).id).toBe("chatgpt-user")
    expect(id({ "user-agent": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot" }).id).toBe("oai-searchbot")
    expect(id({ "user-agent": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.1; +https://openai.com/gptbot" }).id).toBe("gptbot")
    expect(id({ "user-agent": "Mozilla/5.0 ... ChatGPT agent" }).id).toBe("chatgpt-agent")
    expect(id({ "user-agent": "openai-mcp/1.0.0" }).id).toBe("openai-mcp")
    expect(id({}, { oauthClientName: "ChatGPT" })).toMatchObject({ id: "chatgpt-user", vendor: "OpenAI" })
    expect(id({ "user-agent": "codex_cli_rs/0.40.0" }, { clientInfo: { name: "codex-mcp-client" } }).id).toBe("codex")
  })

  it("Google, xAI and Perplexity", () => {
    expect(id({ "user-agent": "Mozilla/5.0 (compatible; Google-Extended)" }).id).toBe("gemini")
    expect(id({ "user-agent": "GoogleAgent-Mariner" }).id).toBe("google-agent")
    expect(id({}, { clientInfo: { name: "gemini-cli" } }).id).toBe("gemini")
    expect(id({ "user-agent": "Mozilla/5.0 (compatible; Grok/1.0; +https://x.ai)" }).id).toBe("grok")
    expect(id({ "user-agent": "Mozilla/5.0 (compatible; GrokBot/1.0; +https://x.ai)" }).id).toBe("grok")
    expect(id({ "user-agent": "Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)" }).id).toBe("perplexity")
    expect(id({ "user-agent": "Perplexity-User/1.0" }).id).toBe("perplexity")
  })

  it("coding tools", () => {
    expect(id({ "user-agent": "Cursor/0.45.2" }).id).toBe("cursor")
    expect(id({}, { clientInfo: { name: "cursor-vscode", version: "1.0.0" } }).id).toBe("cursor")
    expect(id({ "user-agent": "GitHubCopilotChat/0.22.4 vscode/1.96" }).id).toBe("github-copilot")
    expect(id({}, { clientInfo: { name: "Visual Studio Code", version: "1.99" } }).id).toBe("vscode")
    expect(id({ "user-agent": "Windsurf/1.2" }).id).toBe("windsurf")
    expect(id({}, { clientInfo: { name: "goose" } }).id).toBe("goose")
    expect(id({ "user-agent": "opencode/0.5.1" }).id).toBe("opencode")
    expect(id({}, { clientInfo: { name: "mcp-remote", version: "0.1.9" } }).id).toBe("mcp-remote")
    expect(id({}, { clientInfo: { name: "fast-agent-mcp", version: "0.2" } }).id).toBe("fast-agent")
    expect(id({ "user-agent": "modelcontextprotocol-inspector/0.16" }).id).toBe("mcp-inspector")
  })

  it("scripts only count when nothing better is known", () => {
    expect(id({ "user-agent": "curl/8.7.1" })).toMatchObject({ id: "script", name: "Script", label: "curl 8.7.1", confidence: "guessed" })
    expect(id({ "user-agent": "python-requests/2.32.3" }).id).toBe("script")
    expect(id({ "user-agent": "node" }).id).toBe("script")
    expect(id({ "user-agent": "axios/1.7.2" }).id).toBe("script")
    // an MCP client riding on Node's fetch is still Claude Code
    expect(id({ "user-agent": "node" }, { clientInfo: { name: "claude-code", version: "2.0.1" } }).id).toBe("claude-code")
  })

  it("X-Agent-Name for your own agents, with and without a registry entry", () => {
    const b = id({ "x-agent-name": "bdots/1.2", "user-agent": "node" })
    expect(b).toMatchObject({ id: "bdots", name: "bdots", vendor: "Coworkers", label: "bdots 1.2", confidence: "declared", logo: "monogram" })
    expect(b.signals).toContain("X-Agent-Name header")
    expect(id({ "user-agent": "coworkers-agent/0.3" }).id).toBe("bdots")
    const mine = id({ "x-agent-name": "Invoice Bot/0.9", "x-agent-vendor": "Acme" })
    expect(mine).toMatchObject({ id: "invoice-bot", name: "Invoice Bot", vendor: "Acme", label: "Invoice Bot 0.9", logo: "monogram", confidence: "declared" })
  })

  it("an unknown client that names itself still gets a name", () => {
    expect(id({}, { clientInfo: { name: "acme-shopper", version: "3.1" } })).toMatchObject({ id: "acme-shopper", label: "acme-shopper 3.1", confidence: "declared" })
    expect(id({}, { oauthClientName: "Homebrew Helper" })).toMatchObject({ name: "Homebrew Helper", confidence: "declared" })
  })

  it("falls back to a guessed identity with the given name", () => {
    expect(id({}, { fallbackName: "Shopping assistant" })).toMatchObject({ name: "Shopping assistant", confidence: "guessed", signals: [] })
    expect(id({})).toMatchObject({ id: "unknown", name: "Unidentified agent", confidence: "guessed" })
  })

  it("accepts a Headers object", () => {
    const h = new Headers({ "User-Agent": "Cursor/0.45.2", "X-Agent-Name": "cursor" })
    expect(identifyAgent({ headers: h })).toMatchObject({ id: "cursor", signals: ["X-Agent-Name header", "User-Agent"] })
  })
})

describe("identifyAgent: nothing client-sent is ever 'verified'", () => {
  const sig = { "signature-agent": '"https://chatgpt.com"', signature: "sig1=:AAAA:", "signature-input": 'sig1=("@authority");created=1;keyid="x";tag="web-bot-auth"' }

  it("a Signature-Agent header without verification is only declared", () => {
    const r = id({ ...sig, "user-agent": "Mozilla/5.0 ChatGPT agent" })
    expect(r.id).toBe("chatgpt-agent")
    expect(r.confidence).toBe("declared")
    expect(r.signals).toContain("Signature-Agent header")
  })

  it("a forged Signature-Agent with a garbage signature is still declared, whatever it claims", () => {
    for (const ua of ["curl/8.0", "Mozilla/5.0", "GPTBot/1.1", ""]) {
      const r = id({ ...sig, "user-agent": ua, signature: "sig1=:bm90LWEtcmVhbC1zaWduYXR1cmU=:" })
      expect(r.confidence).not.toBe("verified")
    }
    expect(id({ "signature-agent": "https://claude.ai" }).confidence).toBe("declared")
    expect(id({ "signature-agent": "https://claude.ai", "x-agent-name": "verified" }).confidence).not.toBe("verified")
  })

  it("claiming to be verified in any header or client name does nothing", () => {
    expect(id({ "x-agent-name": "Claude Code (verified)", "x-verified-bot": "true", "cf-verified-bot": "1" }).confidence).toBe("declared")
    expect(id({}, { clientInfo: { name: "claude-code verified" } }).confidence).toBe("declared")
  })

  it("only Cloudflare's edge fields can verify", () => {
    expect(id({ "user-agent": "GPTBot/1.1" }, { cf: { verifiedBotCategory: "AI Crawler" } })).toMatchObject({ confidence: "verified" })
    expect(id({ "user-agent": "GPTBot/1.1" }, { cf: { botManagement: { verifiedBot: true } } }).signals).toContain("Cloudflare verified bot")
    expect(id({ "user-agent": "GPTBot/1.1" }, { cf: {} }).confidence).toBe("declared")
    // verified by the edge but nothing in our registry matches: no identity to verify
    expect(id({ "user-agent": "SomethingNew/1" }, { cf: { verifiedBotCategory: "AI Crawler" }, fallbackName: "key" }).confidence).toBe("guessed")
  })
})

describe("registry", () => {
  it("has unique ids", () => {
    expect(new Set(AGENTS.map((a) => a.id)).size).toBe(AGENTS.length)
  })
})
