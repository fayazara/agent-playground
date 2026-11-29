import { createFileRoute } from "@tanstack/react-router"
import { handle, ok } from "@/server/http/api"
import { clearSessionCookies, isSecureRequest } from "@/server/http/cookies"
import { getSessionToken } from "@/server/http/request"
import { signOut } from "@/server/shop/auth"

export const Route = createFileRoute("/api/v1/auth/signout")({
  server: {
    handlers: {
      POST: ({ request }) =>
        handle(async () => {
          const token = getSessionToken(request)
          if (token) await signOut(token)
          return ok({ ok: true }, 200, clearSessionCookies(isSecureRequest(request)))
        }),
    },
  },
})
