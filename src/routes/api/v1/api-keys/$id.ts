import { createFileRoute } from "@tanstack/react-router"
import { handle, ok } from "@/server/http/api"
import { requireSessionUser } from "@/server/http/request"
import { revokeApiKey } from "@/server/shop/agents"

export const Route = createFileRoute("/api/v1/api-keys/$id")({
  server: {
    handlers: {
      DELETE: ({ request, params }) =>
        handle(async () => {
          const { user } = await requireSessionUser(request)
          return ok(await revokeApiKey(user.id, params.id))
        }),
    },
  },
})
