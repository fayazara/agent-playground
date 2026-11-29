/**
 * Pure helpers for outbound webhooks and event cursors. No Workers imports, so it can be unit tested.
 *
 * - Standard Webhooks signing (https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md):
 *   `webhook-id`, `webhook-timestamp`, `webhook-signature: v1,<base64 HMAC-SHA256(secret, id.timestamp.body)>`.
 * - Callback URL policy: https only, no credentials, no hosts that are not globally routable
 *   (IANA IPv4/IPv6 special-purpose registries), as the MCP Events extension requires.
 * - Opaque event cursors over `shop_events.seq`.
 */

const enc = new TextEncoder()

function b64(bytes: Uint8Array) {
  let s = ""
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

function unb64(s: string) {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

const ALNUM = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
function alnum(length: number) {
  let out = ""
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < 248 && out.length < length) out += ALNUM[b % 62]
    }
  }
  return out
}

/* ------------------------------ Secrets ------------------------------ */

/** Decode a Standard Webhooks symmetric secret (`whsec_` + base64 of 24 to 64 bytes). Null when malformed. */
export function parseWebhookSecret(secret: unknown): Uint8Array | null {
  if (typeof secret !== "string") return null
  const m = /^whsec_([A-Za-z0-9+/]+={0,2})$/.exec(secret)
  if (!m) return null
  try {
    const bytes = unb64(m[1]!)
    return bytes.length >= 24 && bytes.length <= 64 ? bytes : null
  } catch {
    return null
  }
}

/** A fresh `whsec_` secret (32 random bytes). */
export function generateWebhookSecret() {
  return `whsec_${b64(crypto.getRandomValues(new Uint8Array(32)))}`
}

/** High-entropy, header-safe message id. Control envelopes use `msg_<type>_<random>`. */
export function webhookMessageId(controlType?: string) {
  return controlType ? `msg_${controlType}_${alnum(24)}` : `msg_${alnum(27)}`
}

/* ------------------------------ Signing ------------------------------ */

export async function signPayload(secret: string, msgId: string, timestamp: number, body: string) {
  const key = parseWebhookSecret(secret)
  if (!key) throw new Error("Invalid webhook secret")
  const k = await crypto.subtle.importKey("raw", key as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
  const mac = await crypto.subtle.sign("HMAC", k, enc.encode(`${msgId}.${timestamp}.${body}`))
  return `v1,${b64(new Uint8Array(mac))}`
}

/**
 * The Standard Webhooks headers for one delivery attempt. Several secrets (during rotation) give a
 * space-delimited multi-signature header; the receiver accepts the delivery if any one verifies.
 */
export async function webhookHeaders(secrets: string[], msgId: string, body: string, now = Date.now()) {
  const timestamp = Math.floor(now / 1000)
  const sigs = await Promise.all(secrets.map((s) => signPayload(s, msgId, timestamp, body)))
  return {
    "content-type": "application/json",
    "webhook-id": msgId,
    "webhook-timestamp": String(timestamp),
    "webhook-signature": sigs.join(" "),
  }
}

/** Receiver-side verification, used by tests and documented for integrators. */
export async function verifyWebhook(
  secret: string,
  headers: { "webhook-id": string; "webhook-timestamp": string; "webhook-signature": string },
  body: string,
  now = Date.now(),
  toleranceSec = 300
) {
  const ts = Number(headers["webhook-timestamp"])
  if (!Number.isFinite(ts) || Math.abs(now / 1000 - ts) > toleranceSec) return false
  const expected = await signPayload(secret, headers["webhook-id"], ts, body)
  return headers["webhook-signature"].split(" ").some((s) => timingSafeEqual(s, expected))
}

export function timingSafeEqual(a: string, b: string) {
  const x = enc.encode(a)
  const y = enc.encode(b)
  let diff = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}

/* --------------------------- Callback URLs --------------------------- */

export type UrlCheck = { ok: true; url: URL } | { ok: false; reason: "invalid_url" | "https_required" | "host_not_allowed" }

function ipv4Parts(host: string): number[] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (!m) return null
  const parts = m.slice(1).map(Number)
  return parts.every((n) => n <= 255) ? parts : null
}

/** True for IPv4 addresses in the IANA special-purpose registry that are not globally reachable. */
export function isNonGlobalIPv4(host: string) {
  const p = ipv4Parts(host)
  if (!p) return false
  const [a, b, c] = p as [number, number, number, number]
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113) ||
    a >= 224
  )
}

function expandIPv6(host: string): number[] | null {
  let h = host.replace(/^\[|\]$/g, "").toLowerCase()
  const zone = h.indexOf("%")
  if (zone >= 0) h = h.slice(0, zone)
  if (!h.includes(":")) return null
  // Embedded IPv4 (::ffff:10.0.0.1).
  const v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(h)
  if (v4) {
    const p = ipv4Parts(v4[1]!)
    if (!p) return null
    h = h.slice(0, -v4[1]!.length) + `${((p[0]! << 8) | p[1]!).toString(16)}:${((p[2]! << 8) | p[3]!).toString(16)}`
  }
  const [head, tail, extra] = h.split("::")
  if (extra !== undefined) return null
  const left = head ? head.split(":") : []
  const right = tail !== undefined ? (tail ? tail.split(":") : []) : []
  const fill = tail !== undefined ? 8 - left.length - right.length : 0
  if (fill < 0 || (tail === undefined && left.length !== 8)) return null
  const groups = [...left, ...Array(fill).fill("0"), ...right].map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN))
  return groups.length === 8 && groups.every((g) => !Number.isNaN(g)) ? groups : null
}

/** True for IPv6 addresses outside global unicast, or inside special-purpose blocks (loopback, ULA, link-local, mapped v4, documentation...). */
export function isNonGlobalIPv6(host: string) {
  const g = expandIPv6(host)
  if (!g) return false
  const [a, b] = g as [number, number]
  // IPv4-mapped / translated: judge the embedded IPv4 address.
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) {
    const v4 = `${g[6]! >> 8}.${g[6]! & 255}.${g[7]! >> 8}.${g[7]! & 255}`
    return isNonGlobalIPv4(v4)
  }
  if ((a & 0xe000) !== 0x2000) return true // only 2000::/3 is global unicast (covers ::, ::1, fc00::/7, fe80::/10, ff00::/8)
  if (a === 0x2001 && b < 0x0200) return true // 2001::/23 IETF protocol assignments (Teredo, ORCHID, ...)
  if (a === 0x2001 && b === 0x0db8) return true // documentation
  if (a === 0x2002) return true // 6to4 can tunnel to any IPv4
  if (a === 0x3fff && b < 0x1000) return true // documentation (3fff::/20)
  return false
}

export function isIpLiteral(host: string) {
  return ipv4Parts(host) !== null || expandIPv6(host) !== null
}

export function isNonGlobalAddress(ip: string) {
  return ipv4Parts(ip) ? isNonGlobalIPv4(ip) : isNonGlobalIPv6(ip)
}

const BLOCKED_SUFFIXES = [".localhost", ".local", ".internal", ".home.arpa", ".lan", ".intranet", ".corp", ".test", ".invalid", ".example"]

/**
 * Static checks for a client-supplied callback URL: well-formed, `https:`, no userinfo, and a host
 * that is either a public IP literal or a dotted DNS name outside reserved suffixes. DNS resolution
 * is checked separately, at subscribe time and again before every delivery.
 */
export function checkCallbackUrl(raw: unknown): UrlCheck {
  if (typeof raw !== "string" || raw.length > 2048) return { ok: false, reason: "invalid_url" }
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return { ok: false, reason: "invalid_url" }
  }
  if (url.protocol !== "https:") return { ok: false, reason: "https_required" }
  if (url.username || url.password) return { ok: false, reason: "invalid_url" }
  const host = url.hostname.toLowerCase().replace(/\.$/, "")
  if (!host) return { ok: false, reason: "invalid_url" }
  if (isIpLiteral(host)) return isNonGlobalAddress(host) ? { ok: false, reason: "host_not_allowed" } : { ok: true, url }
  if (host === "localhost" || !host.includes(".") || BLOCKED_SUFFIXES.some((s) => host.endsWith(s)))
    return { ok: false, reason: "host_not_allowed" }
  return { ok: true, url }
}

/* ------------------------------ Cursors ------------------------------ */

/** Opaque cursor for a position in an account's event log. */
export function encodeCursor(seq: number) {
  return `pc1_${btoa(`seq:${seq}`).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_")}`
}

/** The seq a cursor points at, or null when it isn't one of ours. */
export function decodeCursor(cursor: string): number | null {
  if (typeof cursor !== "string" || !cursor.startsWith("pc1_")) return null
  try {
    const raw = atob(cursor.slice(4).replace(/-/g, "+").replace(/_/g, "/"))
    const m = /^seq:(\d{1,15})$/.exec(raw)
    return m ? Number(m[1]) : null
  } catch {
    return null
  }
}

/** JSON with sorted keys, for comparing subscription arguments by value. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`
  if (value && typeof value === "object")
    return `{${Object.keys(value as object)
      .sort()
      .filter((k) => (value as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`)
      .join(",")}}`
  return JSON.stringify(value ?? null)
}

export async function sha256HexOf(input: string) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(input)))
  return Array.from(d, (x) => x.toString(16).padStart(2, "0")).join("")
}

/** Map a failed outbound attempt to the Events extension's fixed `lastError` categories. */
export type DeliveryErrorCategory = "connection_refused" | "timeout" | "tls_error" | "http_4xx" | "http_5xx" | "challenge_failed"

export function categorizeFetchError(err: unknown): DeliveryErrorCategory {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err)
  if (/timeout|timed out|abort/i.test(msg)) return "timeout"
  if (/tls|ssl|certificate/i.test(msg)) return "tls_error"
  return "connection_refused"
}

export function categorizeStatus(status: number): DeliveryErrorCategory {
  return status >= 500 ? "http_5xx" : "http_4xx"
}
