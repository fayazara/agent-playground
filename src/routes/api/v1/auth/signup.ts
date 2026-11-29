import { createFileRoute } from "@tanstack/react-router"
import { handle, ok, readBody } from "@/server/http/api"
import { clearCartCookie, isSecureRequest, sessionCookies } from "@/server/http/cookies"
import { getClientMeta } from "@/server/http/request"
import { signUp } from "@/server/shop/auth"
import { signUpInput } from "@/server/shop/schemas"

export const Route = createFileRoute("/api/v1/auth/signup")({
  server: {
    handlers: {
      POST: ({ request }) =>
        handle(async () => {
          const input = await readBody(request, signUpInput)
          const secure = isSecureRequest(request)
          const { user, token } = await signUp(input, getClientMeta(request))
          return ok({ user }, 201, [...sessionCookies(token, user, secure), clearCartCookie(secure)])
        }),
    },
  },
})
