import { createFileRoute } from "@tanstack/react-router"
import { handle, ok } from "@/server/http/api"
import { requireSessionUser } from "@/server/http/request"
import { listAgents } from "@/server/shop/agents"

export const Route = createFileRoute("/api/v1/agents/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        handle(async () => {
          const { user } = await requireSessionUser(request)
          return ok({ items: await listAgents(user.id) })
        }),
    },
  },
})
