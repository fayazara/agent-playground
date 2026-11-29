import { createFileRoute } from "@tanstack/react-router"
import { handle, ok, readBody } from "@/server/http/api"
import { requireUser } from "@/server/http/request"
import { topUpInput } from "@/server/shop/schemas"
import { topUpWallet } from "@/server/shop/wallet"

export const Route = createFileRoute("/api/v1/wallet/topup")({
  server: {
    handlers: {
      POST: ({ request }) =>
        handle(async () => {
          const { actor } = await requireUser(request)
          const body = await readBody(request, topUpInput)
          return ok(await topUpWallet(actor, body.amount, body.payment), 201)
        }),
    },
  },
})
