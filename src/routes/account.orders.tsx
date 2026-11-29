import { Link, createFileRoute } from "@tanstack/react-router"
import { listOrders } from "@/server/fns/orders"
import { buttonClass } from "@/components/ui/button"
import { AccountHeading, Empty, OrderRow } from "@/components/account/parts"
import { pageHead } from "@/components/seo"

export const Route = createFileRoute("/account/orders")({
  loader: () => listOrders(),
  head: () => pageHead({ title: "Your orders", description: "Track, cancel or return your Pebble & Co. orders." }),
  component: Orders,
})

function Orders() {
  const orders = Route.useLoaderData()
  return (
    <div>
      <AccountHeading title="Orders" intro="Track deliveries, cancel an order before it ships, or start a return." />
      {orders.length ? (
        <div className="space-y-3">{orders.map((o) => <OrderRow key={o.number} order={o} />)}</div>
      ) : (
        <Empty title="No orders yet" body="Once you place an order it will appear here." action={<Link to="/" className={buttonClass()}>Start shopping</Link>} />
      )}
    </div>
  )
}
