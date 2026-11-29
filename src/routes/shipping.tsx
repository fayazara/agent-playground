import { createFileRoute, Link } from "@tanstack/react-router"
import { InfoPage } from "@/components/layout/info-page"
import { pageHead } from "@/components/seo"

export const Route = createFileRoute("/shipping")({
  head: () => pageHead({ title: "Shipping", description: "Delivery zones, times and costs for Pebble & Co. orders. Free standard shipping over $120." }),
  component: () => (
    <InfoPage
      eyebrow="Help"
      title="Shipping"
      intro="Orders are packed by hand in our Lisbon and Brooklyn studios and leave within one to two working days. Ceramics and glass travel in recyclable paper and cardboard, never plastic."
    >
      <h2>Rates and delivery times</h2>
      <table>
        <thead>
          <tr><th>Service</th><th>Delivery time</th><th>Cost</th></tr>
        </thead>
        <tbody>
          <tr><td>Standard delivery</td><td>4–6 working days</td><td>$6, free on orders of $120 or more</td></tr>
          <tr><td>Express delivery</td><td>1–2 working days</td><td>$18</td></tr>
        </tbody>
      </table>
      <p>The same rates apply wherever we deliver, including Canada, the UK and the EU.</p>
      <p>Delivery times are counted from dispatch, not from the day you order. Orders placed before 1pm Eastern on a working day usually go out the same day.</p>

      <h2>Large and fragile pieces</h2>
      <p>Floor lamps, oak furniture and planters over 10 kg ship on a freight service with a two-person drop to your door where available. We will email you a delivery window before they leave us.</p>

      <h2>Tracking</h2>
      <p>You will receive a tracking link by email as soon as your parcel is collected. Orders with several items sometimes arrive in more than one box. You are only charged shipping once.</p>

      <h2>Duties and taxes</h2>
      <p>US orders include sales tax where it applies. For orders to Canada, the UK, the EU and the rest of the world, duties and import taxes are calculated at checkout and paid by you in advance, so there are no surprise charges at the door.</p>

      <h2>Something wrong with your delivery?</h2>
      <p>If a parcel arrives damaged or goes missing, write to <a href="mailto:hello@pebbleandco.com">hello@pebbleandco.com</a> within 14 days with your order number and a photo. We will send a replacement or refund you in full. See also our <Link to="/returns">returns policy</Link>.</p>
    </InfoPage>
  ),
})
