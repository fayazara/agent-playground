import { createFileRoute } from "@tanstack/react-router"
import { handle, ok, readBody } from "@/server/http/api"
import {
  clearCartCookie,
  isSecureRequest,
  pendingSessionCookie,
  sessionCookies,
} from "@/server/http/cookies"
import { getClientMeta } from "@/server/http/request"
import { signIn } from "@/server/shop/auth"
import { signInInput } from "@/server/shop/schemas"

export const Route = createFileRoute("/api/v1/auth/signin")({
  server: {
    handlers: {
      POST: ({ request }) =>
        handle(async () => {
          const input = await readBody(request, signInInput)
          const secure = isSecureRequest(request)
          const res = await signIn(input, getClientMeta(request))
          if (res.status === "two_factor_required")
            return ok({ status: res.status, message: "Enter the 6-digit code from your authenticator app." }, 200, pendingSessionCookie(res.token, secure))
          return ok({ status: "ok", user: res.user }, 200, [...sessionCookies(res.token, res.user, secure), clearCartCookie(secure)])
        }),
    },
  },
})
