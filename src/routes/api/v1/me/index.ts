import { createFileRoute } from "@tanstack/react-router"
import { handle, ok } from "@/server/http/api"
import { requireUser } from "@/server/http/request"
import { getWallet } from "@/server/shop/wallet"
import { cartCount } from "@/server/shop/cart"

export const Route = createFileRoute("/api/v1/me/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        handle(async () => {
          const { user, actor } = await requireUser(request)
          const wallet = await getWallet(user.id, 1)
          return ok({
            user,
            walletBalance: wallet.balance,
            cartItemCount: await cartCount({ userId: user.id }),
            authenticatedAs: actor.clientId ? { type: "api_key", name: actor.clientName, scopes: actor.scopes } : { type: "session" },
          })
        }),
    },
  },
})
