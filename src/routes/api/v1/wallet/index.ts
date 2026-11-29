import { createFileRoute } from "@tanstack/react-router"
import { handle, ok } from "@/server/http/api"
import { requireUser } from "@/server/http/request"
import { getWallet } from "@/server/shop/wallet"

export const Route = createFileRoute("/api/v1/wallet/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        handle(async () => {
          const { user } = await requireUser(request)
          return ok(await getWallet(user.id))
        }),
    },
  },
})
