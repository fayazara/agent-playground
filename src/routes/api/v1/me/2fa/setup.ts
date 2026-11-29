import { createFileRoute } from "@tanstack/react-router"
import { handle, ok } from "@/server/http/api"
import { requireSessionUser } from "@/server/http/request"
import { beginTotpSetup } from "@/server/shop/auth"

export const Route = createFileRoute("/api/v1/me/2fa/setup")({
  server: {
    handlers: {
      POST: ({ request }) =>
        handle(async () => {
          const { user } = await requireSessionUser(request)
          return ok(await beginTotpSetup(user.id))
        }),
    },
  },
})
