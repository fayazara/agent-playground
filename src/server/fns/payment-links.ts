import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { requireWebUser } from "../http/fn"
import * as links from "../shop/payment-links"
import { listPaymentMethods } from "../shop/account"
import { getWallet } from "../shop/wallet"
import { ShopError } from "../shop/errors"
import { paymentInput } from "../shop/schemas"

const idInput = z.object({ id: z.string().min(1).max(64) })

/** Everything the /pay page needs. Links are private to their account: anyone else learns only that. */
export const getPaymentRequest = createServerFn({ method: "GET" })
  .inputValidator(idInput)
  .handler(async ({ data }) => {
    const { user } = await requireWebUser()
    try {
      const link = await links.getPaymentLink(user.id, data.id)
      const [cards, wallet] = await Promise.all([listPaymentMethods(user.id), getWallet(user.id, 1)])
      return { state: "found" as const, link, cards, walletBalance: wallet.balance }
    } catch (e) {
      if (!(e instanceof ShopError && e.code === "not_found")) throw e
      if (await links.paymentLinkExists(data.id)) return { state: "other_account" as const }
      return { state: "not_found" as const }
    }
  })

export const payPaymentRequest = createServerFn({ method: "POST" })
  .inputValidator(idInput.extend({ payment: paymentInput }))
  .handler(async ({ data }) => {
    const { user } = await requireWebUser()
    return links.payPaymentLink(user.id, data.id, data.payment)
  })

export const declinePaymentRequest = createServerFn({ method: "POST" })
  .inputValidator(idInput)
  .handler(async ({ data }) => {
    const { user } = await requireWebUser()
    return links.declinePaymentLink(user.id, data.id)
  })

export const listPaymentRequests = createServerFn({ method: "GET" }).handler(async () => {
  const { user } = await requireWebUser()
  return links.listPaymentLinks(user.id, { limit: 20 })
})
