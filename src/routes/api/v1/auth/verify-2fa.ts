import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { handle, ok, readBody } from "@/server/http/api"
import { clearCartCookie, isSecureRequest, sessionCookies } from "@/server/http/cookies"
import { getClientMeta, getSessionToken } from "@/server/http/request"
import { completeTwoFactor } from "@/server/shop/auth"
import { ShopError } from "@/server/shop/errors"

const body = z.object({ code: z.string().min(6).max(10) })

export const Route = createFileRoute("/api/v1/auth/verify-2fa")({
  server: {
    handlers: {
      POST: ({ request }) =>
        handle(async () => {
          const { code } = await readBody(request, body)
          const token = getSessionToken(request)
          if (!token) throw new ShopError("unauthorized", "Your sign-in has expired. Please sign in again.")
          const { user } = await completeTwoFactor(token, code, getClientMeta(request))
          const secure = isSecureRequest(request)
          return ok({ status: "ok", user }, 200, [...sessionCookies(token, user, secure), clearCartCookie(secure)])
        }),
    },
  },
})
