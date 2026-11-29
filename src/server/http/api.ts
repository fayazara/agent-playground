import { z, ZodError } from "zod"
import { ShopError } from "../shop/errors"
import type { CartView } from "../shop/cart"
import { cartCookie, isSecureRequest } from "./cookies"
import { getGuestCartId, type Authed } from "./request"

/** Small toolkit for REST route handlers. Every endpoint returns JSON and errors as { error: { code, message } }. */

export function ok(body: unknown, status = 200, setCookies: string[] = []) {
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" })
  for (const c of setCookies) headers.append("set-cookie", c)
  return new Response(JSON.stringify(body), { status, headers })
}

export function errorResponse(err: unknown) {
  if (err instanceof ShopError)
    return ok({ error: { code: err.code, message: err.message } }, err.status)
  if (err instanceof ZodError)
    return ok(
      {
        error: { code: "invalid_request", message: "The request didn't pass validation.", issues: err.issues },
      },
      400
    )
  console.error("Unhandled API error", err)
  return ok({ error: { code: "internal_error", message: "Something went wrong on our side. Please try again." } }, 500)
}

/** Run a handler and turn thrown ShopError / ZodError into the standard error response. */
export async function handle(fn: () => Promise<Response>) {
  try {
    return await fn()
  } catch (err) {
    return errorResponse(err)
  }
}

export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    throw new ShopError("invalid_request", "The request body must be valid JSON.")
  }
  const parsed = schema.safeParse(raw)
  if (!parsed.success) throw parsed.error
  return parsed.data
}

export function readQuery<T extends z.ZodType>(request: Request, schema: T): z.infer<T> {
  const url = new URL(request.url)
  const parsed = schema.safeParse(Object.fromEntries(url.searchParams))
  if (!parsed.success) throw parsed.error
  return parsed.data
}

/** Respond with a cart, setting the guest-cart cookie when a new guest cart was created. */
export function cartResponse(request: Request, authed: Authed | null, cart: CartView, status = 200) {
  const cookies: string[] = []
  if (!authed && cart.cartId && cart.cartId !== getGuestCartId(request))
    cookies.push(cartCookie(cart.cartId, isSecureRequest(request)))
  return ok(cart, status, cookies)
}
