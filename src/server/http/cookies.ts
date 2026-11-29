import type { SessionUser } from "../shop/types"

export const COOKIES = {
  /** HttpOnly session token. */
  session: "pb_session",
  /** Readable by the UI: URL-encoded JSON `{ name, firstName }`. */
  user: "pb_user",
  /** HttpOnly id of the guest cart. */
  cart: "pb_cart",
} as const

const MONTH = 30 * 86_400

export function parseCookies(header: string | null | undefined) {
  const out: Record<string, string> = {}
  if (!header) return out
  for (const part of header.split(";")) {
    const i = part.indexOf("=")
    if (i < 0) continue
    const k = part.slice(0, i).trim()
    if (!k) continue
    try {
      out[k] = decodeURIComponent(part.slice(i + 1).trim())
    } catch {
      out[k] = part.slice(i + 1).trim()
    }
  }
  return out
}

function serialize(
  name: string,
  value: string,
  o: { maxAge: number; httpOnly: boolean; secure: boolean }
) {
  return [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    `Max-Age=${o.maxAge}`,
    "SameSite=Lax",
    o.httpOnly ? "HttpOnly" : "",
    o.secure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ")
}

export const isSecureRequest = (request: Request) => new URL(request.url).protocol === "https:"

/** Set-Cookie header values that sign the browser in. */
export function sessionCookies(token: string, user: SessionUser, secure: boolean) {
  return [
    serialize(COOKIES.session, token, { maxAge: MONTH, httpOnly: true, secure }),
    serialize(COOKIES.user, JSON.stringify({ name: user.name, firstName: user.firstName }), {
      maxAge: MONTH,
      httpOnly: false,
      secure,
    }),
  ]
}

/** Cookie for a session that still needs its 2FA code (short-lived, no greeting cookie). */
export function pendingSessionCookie(token: string, secure: boolean) {
  return [serialize(COOKIES.session, token, { maxAge: 600, httpOnly: true, secure })]
}

export function clearSessionCookies(secure: boolean) {
  return [COOKIES.session, COOKIES.user].map((n) =>
    serialize(n, "", { maxAge: 0, httpOnly: n === COOKIES.session, secure })
  )
}

export const cartCookie = (id: string, secure: boolean) =>
  serialize(COOKIES.cart, id, { maxAge: MONTH, httpOnly: true, secure })

export const clearCartCookie = (secure: boolean) =>
  serialize(COOKIES.cart, "", { maxAge: 0, httpOnly: true, secure })
