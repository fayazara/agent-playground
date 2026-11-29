import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { handle, ok, readBody } from "@/server/http/api"
import { requireSessionUser } from "@/server/http/request"
import { disableTotp } from "@/server/shop/auth"

export const Route = createFileRoute("/api/v1/me/2fa/disable")({
  server: {
    handlers: {
      POST: ({ request }) =>
        handle(async () => {
          const { user } = await requireSessionUser(request)
          const { password } = await readBody(request, z.object({ password: z.string().min(1) }))
          return ok(await disableTotp(user.id, password))
        }),
    },
  },
})
