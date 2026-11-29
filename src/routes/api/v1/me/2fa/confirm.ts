import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { handle, ok, readBody } from "@/server/http/api"
import { requireSessionUser } from "@/server/http/request"
import { confirmTotp } from "@/server/shop/auth"

export const Route = createFileRoute("/api/v1/me/2fa/confirm")({
  server: {
    handlers: {
      POST: ({ request }) =>
        handle(async () => {
          const { user } = await requireSessionUser(request)
          const { code } = await readBody(request, z.object({ code: z.string().min(6).max(10) }))
          return ok(await confirmTotp(user.id, code))
        }),
    },
  },
})
