import { getRequest, setResponseHeader } from "@tanstack/react-start/server"
import type { CartView } from "../shop/cart"
import { cartCookie, isSecureRequest } from "./cookies"
import { getCartOwner, getGuestCartId, getSessionUser, requireSessionUser } from "./request"

/** Helpers for `createServerFn` handlers. Server-only. */

export const currentRequest = () => getRequest()

export function setCookies(cookies: string[]) {
  if (cookies.length) setResponseHeader("Set-Cookie", cookies)
}

/** The signed-in user for this call, or throws 401. Server functions are always the "web" channel. */
export async function requireWebUser() {
  return requireSessionUser(getRequest(), "web")
}

export async function webViewer() {
  return getSessionUser(getRequest())
}

/** Cart owner for this call (user cart if signed in, else guest cookie). */
export async function webCartOwner() {
  const request = getRequest()
  const user = await getSessionUser(request)
  return getCartOwner(request, user ? { user, actor: { userId: user.id, via: "web" }, method: "session" } : null)
}

/** Return a cart and make sure the guest-cart cookie points at it. */
export function withCartCookie(cart: CartView) {
  const request = getRequest()
  if (cart.cartId && cart.cartId !== getGuestCartId(request)) {
    // Only guests need the cookie; signed-in carts are found by user id, so a stray cookie is harmless.
    setCookies([cartCookie(cart.cartId, isSecureRequest(request))])
  }
  return cart
}
