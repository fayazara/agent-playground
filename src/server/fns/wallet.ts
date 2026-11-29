import { createServerFn } from "@tanstack/react-start"
import { requireWebUser } from "../http/fn"
import { topUpInput } from "../shop/schemas"
import * as wallet from "../shop/wallet"

export const getWallet = createServerFn({ method: "GET" }).handler(async () => {
  const { user } = await requireWebUser()
  return wallet.getWallet(user.id)
})

/** amount in cents ($10 to $1,000). */
export const topUpWallet = createServerFn({ method: "POST" })
  .inputValidator(topUpInput)
  .handler(async ({ data }) => {
    const { actor } = await requireWebUser()
    return wallet.topUpWallet(actor, data.amount, data.payment)
  })
