import { createFileRoute } from "@tanstack/react-router"
import { handle, ok, readBody } from "@/server/http/api"
import { requireSessionUser } from "@/server/http/request"
import { disconnectAgent, setAgentLimits } from "@/server/shop/agents"
import { agentLimitsInput } from "@/server/shop/schemas"

export const Route = createFileRoute("/api/v1/agents/$id")({
  server: {
    handlers: {
      PATCH: ({ request, params }) =>
        handle(async () => {
          const { user } = await requireSessionUser(request)
          return ok(await setAgentLimits(user.id, params.id, await readBody(request, agentLimitsInput)))
        }),
      DELETE: ({ request, params }) =>
        handle(async () => {
          const { user } = await requireSessionUser(request)
          return ok(await disconnectAgent(user.id, params.id))
        }),
    },
  },
})
