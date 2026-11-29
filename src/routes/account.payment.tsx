import { useState } from "react"
import { Link, createFileRoute } from "@tanstack/react-router"
import { CreditCardIcon } from "@phosphor-icons/react"
import { deletePaymentMethod, listPaymentMethods, setDefaultPaymentMethod } from "@/server/fns/account"
import { Button, buttonClass } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/components/ui/toast"
import { errMsg } from "@/components/commerce/format"
import { AccountHeading, Empty, Notice } from "@/components/account/parts"
import { pageHead } from "@/components/seo"

export const Route = createFileRoute("/account/payment")({
  loader: () => listPaymentMethods(),
  head: () => pageHead({ title: "Payment methods", description: "Manage the cards saved to your account." }),
  component: Payment,
})

function Payment() {
  const initial = Route.useLoaderData()
  const [cards, setCards] = useState(initial)
  const toast = useToast()

  async function act(fn: () => Promise<unknown>, message: string) {
    try {
      await fn()
      setCards(await listPaymentMethods())
      toast(message)
    } catch (e) {
      toast(errMsg(e), "error")
    }
  }

  return (
    <div className="space-y-6">
      <AccountHeading title="Payment methods" intro="Cards you've saved for faster checkout. We only keep the card brand, last four digits and expiry date." />
      {cards.length ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {cards.map((c) => (
            <li key={c.id} className="flex flex-col rounded-3xl bg-card p-6 shadow-[var(--shadow-card)]">
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-11 place-items-center rounded-2xl bg-paper-2 text-ink-2"><CreditCardIcon size={22} /></span>
                {c.isDefault ? <Badge tone="moss">Default</Badge> : null}
              </div>
              <p className="mt-4 font-medium">{c.brand} ending {c.last4}</p>
              <p className="text-sm tabular-nums text-ink-2">Expires {String(c.expMonth).padStart(2, "0")}/{String(c.expYear).slice(-2)}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {!c.isDefault ? (
                  <Button size="sm" variant="secondary" onClick={() => act(() => setDefaultPaymentMethod({ data: { id: c.id } }), "Default card updated.")}>Make default</Button>
                ) : null}
                <Button size="sm" variant="ghost" onClick={() => act(() => deletePaymentMethod({ data: { id: c.id } }), "Card removed.")}>Remove</Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty
          title="No saved cards"
          body="Choose “Save this card” when you check out or add funds to your wallet and it will appear here."
          action={<Link to="/account/wallet" className={buttonClass()}>Add funds to wallet</Link>}
        />
      )}
      <Notice>New cards are saved when you pay at checkout or add funds to your wallet. Tick &ldquo;Save this card&rdquo; on the card form.</Notice>
    </div>
  )
}
