import { createHmac } from "node:crypto"
import { describe, expect, it } from "vitest"
import {
  canonicalJson,
  checkCallbackUrl,
  decodeCursor,
  encodeCursor,
  generateWebhookSecret,
  isNonGlobalAddress,
  parseWebhookSecret,
  signPayload,
  verifyWebhook,
  webhookHeaders,
  webhookMessageId,
} from "./webhook-core"

describe("Standard Webhooks signing", () => {
  // Test vector from the Standard Webhooks reference libraries.
  const secret = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw"
  const id = "msg_p5jXN8AQM9LWM0D4loKWxJek"
  const ts = 1614265330
  const body = '{"test": 2432232314}'

  it("matches the reference signature", async () => {
    expect(await signPayload(secret, id, ts, body)).toBe("v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=")
  })

  it("matches an independent HMAC over id.timestamp.body", async () => {
    const key = Buffer.from(secret.slice(6), "base64")
    const expected = "v1," + createHmac("sha256", key).update(`${id}.${ts}.${body}`).digest("base64")
    expect(await signPayload(secret, id, ts, body)).toBe(expected)
  })

  it("verifies, rejects tampering and stale timestamps, and accepts multi-signatures", async () => {
    const s1 = generateWebhookSecret()
    const s2 = generateWebhookSecret()
    const msg = webhookMessageId()
    const headers = await webhookHeaders([s1, s2], msg, body)
    expect(headers["webhook-signature"].split(" ")).toHaveLength(2)
    expect(await verifyWebhook(s1, headers, body)).toBe(true)
    expect(await verifyWebhook(s2, headers, body)).toBe(true)
    expect(await verifyWebhook(s1, headers, body + " ")).toBe(false)
    expect(await verifyWebhook(s1, headers, body, Date.now() + 10 * 60_000)).toBe(false)
  })

  it("only accepts whsec_ secrets of 24 to 64 bytes", () => {
    expect(parseWebhookSecret(generateWebhookSecret())).toHaveLength(32)
    expect(parseWebhookSecret("whsec_" + Buffer.alloc(16).toString("base64"))).toBeNull()
    expect(parseWebhookSecret("whsec_" + Buffer.alloc(65).toString("base64"))).toBeNull()
    expect(parseWebhookSecret("hunter2")).toBeNull()
  })

  it("makes header-safe message ids", () => {
    expect(webhookMessageId()).toMatch(/^msg_[A-Za-z0-9]{27}$/)
    expect(webhookMessageId("verification")).toMatch(/^msg_verification_[A-Za-z0-9]{24}$/)
  })
})

describe("callback URL policy", () => {
  it("requires https", () => {
    expect(checkCallbackUrl("http://hooks.example.com/x")).toEqual({ ok: false, reason: "https_required" })
  })
  it.each([
    "https://localhost/hook",
    "https://127.0.0.1/hook",
    "https://10.1.2.3/hook",
    "https://172.20.0.1/hook",
    "https://192.168.1.1/hook",
    "https://169.254.169.254/latest/meta-data",
    "https://100.64.0.1/",
    "https://0.0.0.0/",
    "https://[::1]/",
    "https://[fd00::1]/",
    "https://[fe80::1]/",
    "https://[::ffff:127.0.0.1]/",
    "https://printer.local/",
    "https://intranet/",
    "https://svc.internal/",
  ])("rejects %s", (url) => {
    expect(checkCallbackUrl(url)).toMatchObject({ ok: false, reason: "host_not_allowed" })
  })
  it("rejects credentials in the URL", () => {
    expect(checkCallbackUrl("https://user:pw@hooks.acme.io/x")).toMatchObject({ ok: false })
  })
  it("accepts public hosts", () => {
    expect(checkCallbackUrl("https://hooks.acme.io/mcp/123").ok).toBe(true)
    expect(checkCallbackUrl("https://8.8.8.8/x").ok).toBe(true)
    expect(checkCallbackUrl("https://[2606:4700::1111]/x").ok).toBe(true)
  })
  it("classifies resolved addresses", () => {
    expect(isNonGlobalAddress("192.168.0.10")).toBe(true)
    expect(isNonGlobalAddress("2001:db8::1")).toBe(true)
    expect(isNonGlobalAddress("1.1.1.1")).toBe(false)
  })
})

describe("cursors", () => {
  it("round-trips and rejects foreign values", () => {
    expect(decodeCursor(encodeCursor(0))).toBe(0)
    expect(decodeCursor(encodeCursor(123456))).toBe(123456)
    expect(decodeCursor("123")).toBeNull()
    expect(decodeCursor("pc1_!!")).toBeNull()
  })
  it("compares arguments canonically", () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: [1, 2] } })).toBe(canonicalJson({ a: { c: [1, 2], d: 2 }, b: 1 }))
  })
})
