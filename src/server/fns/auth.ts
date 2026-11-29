import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import {
  clearCartCookie,
  clearSessionCookies,
  isSecureRequest,
  pendingSessionCookie,
  sessionCookies,
} from "../http/cookies"
import { currentRequest, requireWebUser, setCookies, webCartOwner, webViewer } from "../http/fn"
import { getClientMeta, getSessionToken } from "../http/request"
import * as agents from "../shop/agents"
import * as auth from "../shop/auth"
import { cartCount } from "../shop/cart"
import { ShopError } from "../shop/errors"
import { signInInput, signUpInput } from "../shop/schemas"

/** Header data: who is signed in and how many items are in the cart. Safe to call for guests. */
export const getViewer = createServerFn({ method: "GET" }).handler(async () => {
  const user = await webViewer()
  return { user, cartCount: await cartCount(await webCartOwner()) }
})

export const signUp = createServerFn({ method: "POST" })
  .inputValidator(signUpInput)
  .handler(async ({ data }) => {
    const request = currentRequest()
    const secure = isSecureRequest(request)
    const { user, token } = await auth.signUp(data, getClientMeta(request))
    setCookies([...sessionCookies(token, user, secure), clearCartCookie(secure)])
    return { user }
  })

/** Returns `{ status: "ok", user }` or `{ status: "two_factor_required" }` (then call verifyTwoFactor). */
export const signIn = createServerFn({ method: "POST" })
  .inputValidator(signInInput)
  .handler(async ({ data }) => {
    const request = currentRequest()
    const secure = isSecureRequest(request)
    const res = await auth.signIn(data, getClientMeta(request))
    if (res.status === "two_factor_required") {
      setCookies(pendingSessionCookie(res.token, secure))
      return { status: "two_factor_required" as const }
    }
    setCookies([...sessionCookies(res.token, res.user, secure), clearCartCookie(secure)])
    return { status: "ok" as const, user: res.user }
  })

export const verifyTwoFactor = createServerFn({ method: "POST" })
  .inputValidator(z.object({ code: z.string().min(6).max(10) }))
  .handler(async ({ data }) => {
    const request = currentRequest()
    const token = getSessionToken(request)
    if (!token) throw new ShopError("unauthorized", "Your sign-in has expired. Please sign in again.")
    const { user } = await auth.completeTwoFactor(token, data.code, getClientMeta(request))
    const secure = isSecureRequest(request)
    setCookies([...sessionCookies(token, user, secure), clearCartCookie(secure)])
    return { user }
  })

export const signOut = createServerFn({ method: "POST" }).handler(async () => {
  const request = currentRequest()
  const token = getSessionToken(request)
  if (token) await auth.signOut(token)
  setCookies(clearSessionCookies(isSecureRequest(request)))
  return { ok: true as const }
})

export const changePassword = createServerFn({ method: "POST" })
  .inputValidator(z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8).max(200) }))
  .handler(async ({ data }) => {
    const { user } = await requireWebUser()
    return auth.changePassword(user.id, data, getSessionToken(currentRequest()))
  })

export const updateProfile = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      name: z.string().trim().min(1).max(120).optional(),
      email: z.string().trim().email().max(254).optional(),
      currentPassword: z.string().optional(),
    })
  )
  .handler(async ({ data }) => {
    const { user } = await requireWebUser()
    const updated = await auth.updateProfile(user.id, data)
    const request = currentRequest()
    const token = getSessionToken(request)
    if (token) setCookies(sessionCookies(token, updated, isSecureRequest(request)))
    return { user: updated }
  })

export const listSessions = createServerFn({ method: "GET" }).handler(async () => {
  const { user } = await requireWebUser()
  return auth.listSessions(user.id, getSessionToken(currentRequest()))
})

export const revokeSession = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }) => {
    const { user } = await requireWebUser()
    return auth.revokeSession(user.id, data.id)
  })

/** Returns `{ secret, otpauthUrl, qrDataUrl }`; render qrDataUrl in an <img>. */
export const beginTwoFactorSetup = createServerFn({ method: "POST" }).handler(async () => {
  const { user } = await requireWebUser()
  return auth.beginTotpSetup(user.id)
})

export const confirmTwoFactor = createServerFn({ method: "POST" })
  .inputValidator(z.object({ code: z.string().min(6).max(10) }))
  .handler(async ({ data }) => {
    const { user } = await requireWebUser()
    return auth.confirmTotp(user.id, data.code)
  })

export const disableTwoFactor = createServerFn({ method: "POST" })
  .inputValidator(z.object({ password: z.string().min(1) }))
  .handler(async ({ data }) => {
    const { user } = await requireWebUser()
    return auth.disableTotp(user.id, data.password)
  })

/* API keys */

export const listApiKeys = createServerFn({ method: "GET" }).handler(async () => {
  const { user } = await requireWebUser()
  return agents.listApiKeys(user.id)
})

/** The returned `key` is shown once; it is not stored. */
export const createApiKey = createServerFn({ method: "POST" })
  .inputValidator(z.object({ name: z.string().trim().min(1).max(80) }))
  .handler(async ({ data }) => {
    const { user } = await requireWebUser()
    return agents.createApiKey(user.id, data.name)
  })

export const revokeApiKey = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }) => {
    const { user } = await requireWebUser()
    return agents.revokeApiKey(user.id, data.id)
  })
