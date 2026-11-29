import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { handle, ok, readBody } from "@/server/http/api"
import { requireSessionUser } from "@/server/http/request"
import { createApiKey, listApiKeys } from "@/server/shop/agents"

const body = z.object({ name: z.string().trim().min(1).max(80) })

export const Route = createFileRoute("/api/v1/api-keys/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        handle(async () => {
          const { user } = await requireSessionUser(request)
          return ok({ items: await listApiKeys(user.id) })
        }),
      POST: ({ request }) =>
        handle(async () => {
          const { user } = await requireSessionUser(request)
          const { name } = await readBody(request, body)
          return ok(await createApiKey(user.id, name), 201)
        }),
    },
  },
})
