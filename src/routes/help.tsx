import { createFileRoute, Link } from "@tanstack/react-router"
import { EnvelopeSimpleIcon, ClockIcon, TruckIcon } from "@phosphor-icons/react"
import { InfoPage } from "@/components/layout/info-page"
import { Accordion } from "@/components/ui/accordion"
import { pageHead } from "@/components/seo"

const faqs: { q: string; a: React.ReactNode }[] = [
  { q: "Where is my order?", a: <>Once your parcel is collected you will get an email with a tracking link. Standard delivery takes 4 to 6 working days. See <Link to="/shipping" className="underline underline-offset-4">shipping</Link> for every region.</> },
  { q: "Can I change or cancel my order?", a: "We pack quickly, but if you write to us within two hours of ordering we can usually change the address, swap a size or cancel. After that the parcel is on its way and you can return it instead." },
  { q: "How do I pay?", a: "At checkout you can pay by card with Pebble Pay, or from your Pebble & Co. wallet balance. Cards are processed securely and we only keep the brand, last four digits and expiry." },
  { q: "What is the wallet?", a: "Every account has a wallet, a store balance in US dollars that you can top up with a card. It is the quickest way to check out, and refunds can be sent straight back to it." },
  { q: "Are the colours accurate?", a: "We photograph in daylight and do not retouch colour, but glazes and dyes vary between batches and screens. If a piece looks different in your home, you can return it within 30 days." },
  { q: "Is stoneware dishwasher safe?", a: "All of our stoneware is dishwasher and microwave safe unless the product page says otherwise. Avoid moving a piece straight from the freezer to a hot oven." },
  { q: "How do I wash linen?", a: "Machine wash warm (40°C) on a gentle cycle, tumble dry low or line dry. Linen softens with every wash. Skip fabric softener, as it coats the fibres." },
  { q: "Do you ship internationally?", a: <>Yes, to Canada, the UK, the EU and most other countries. Duties are calculated at checkout. Details are on our <Link to="/shipping" className="underline underline-offset-4">shipping page</Link>.</> },
  { q: "How do returns work?", a: <>You have 30 days from delivery. Email us and we send a label. <Link to="/returns" className="underline underline-offset-4">Read the full policy</Link>.</> },
  { q: "Can I buy a gift card?", a: "Not yet. For a gift, add a note at checkout and we will leave the price off the packing slip." },
]

export const Route = createFileRoute("/help")({
  head: () => pageHead({ title: "Help and contact", description: "Answers to common questions about orders, shipping, returns and care, and how to reach the Pebble & Co. team." }),
  component: () => (
    <InfoPage eyebrow="Help" title="How can we help?" intro="Most questions are answered below. If yours is not, a real person reads every message and replies within one working day." wide>
      <div className="grid gap-12 lg:grid-cols-[1.6fr_1fr] lg:gap-20">
        <div>
          <h2 className="!mt-0">Frequently asked</h2>
          <div className="border-t border-line">
            {faqs.map((f) => (
              <Accordion key={f.q} title={f.q}>
                <p>{f.a}</p>
              </Accordion>
            ))}
          </div>
        </div>
        <aside>
          <div className="rounded-3xl bg-paper-2 p-7 lg:sticky lg:top-24">
            <h2 className="!mt-0">Contact us</h2>
            <ul className="!mt-5 !list-none !p-0 space-y-5">
              <li className="flex gap-3">
                <EnvelopeSimpleIcon size={20} className="mt-0.5 shrink-0 text-clay" />
                <span><span className="block font-medium text-ink">Email</span><a href="mailto:hello@pebbleandco.com">hello@pebbleandco.com</a></span>
              </li>
              <li className="flex gap-3">
                <ClockIcon size={20} className="mt-0.5 shrink-0 text-clay" />
                <span><span className="block font-medium text-ink">Hours</span>Monday to Friday, 9am to 5pm Eastern. We reply within one working day.</span>
              </li>
              <li className="flex gap-3">
                <TruckIcon size={20} className="mt-0.5 shrink-0 text-clay" />
                <span><span className="block font-medium text-ink">Order questions</span>Include your order number and we can answer in one go.</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </InfoPage>
  ),
})
