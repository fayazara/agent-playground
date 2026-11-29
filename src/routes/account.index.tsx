import { Link, createFileRoute } from "@tanstack/react-router"
import { ArrowRightIcon } from "@phosphor-icons/react"
import { listOrders } from "@/server/fns/orders"
import { getWallet } from "@/server/fns/wallet"
import { formatPrice } from "@/data/catalog"
import { buttonClass } from "@/components/ui/button"
import { AccountHeading, Empty, OrderRow, SubHeading } from "@/components/account/parts"
import { pageHead } from "@/components/seo"

export const Route = createFileRoute("/account/")({
  loader: async () => {
    const [orders, wallet] = await Promise.all([listOrders(), getWallet()])
    return { orders, balance: wallet.balance }
  },
  head: () => pageHead({ title: "Your account", description: "Your orders, addresses, wallet and security settings." }),
  component: Overview,
})

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"
}

function Overview() {
  const { orders, balance } = Route.useLoaderData()
  const { user } = Route.useRouteContext()
  const recent = orders.slice(0, 3)
  return (
    <div className="space-y-10">
      <AccountHeading title={`${greeting()}, ${user.firstName}`} intro="Here's what's happening with your orders and wallet." />
      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          to="/account/wallet"
          className="group rounded-3xl bg-ink p-6 text-paper shadow-[var(--shadow-card)] transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.99]"
        >
          <p className="text-sm text-paper/70">Wallet balance</p>
          <p className="font-display mt-2 text-4xl tabular-nums">{formatPrice(balance)}</p>
          <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-paper/80">
            Add funds <ArrowRightIcon size={14} className="transition-transform duration-150 group-hover:translate-x-0.5" />
          </p>
        </Link>
        <div className="rounded-3xl bg-card p-6 shadow-[var(--shadow-card)]">
          <p className="text-sm text-ink-2">Orders</p>
          <p className="font-display mt-2 text-4xl tabular-nums">{orders.length}</p>
          <Link to="/account/orders" className="mt-4 inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
            View all orders <ArrowRightIcon size={14} />
          </Link>
        </div>
      </div>
      <section>
        <SubHeading title="Recent orders" />
        {recent.length ? (
          <div className="space-y-3">{recent.map((o) => <OrderRow key={o.number} order={o} />)}</div>
        ) : (
          <Empty title="No orders yet" body="When you place an order it will show up here, along with delivery updates." action={<Link to="/" className={buttonClass()}>Start shopping</Link>} />
        )}
      </section>
    </div>
  )
}
