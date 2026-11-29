import { createFileRoute, Link } from "@tanstack/react-router"
import { InfoPage } from "@/components/layout/info-page"
import { ImageBox } from "@/components/shop/product-card"
import { buttonClass } from "@/components/ui/button"
import { pageHead } from "@/components/seo"

export const Route = createFileRoute("/about")({
  head: () => pageHead({ title: "Our story", description: "Pebble & Co. began with one mug and a potter in Portugal. Meet the workshops and the thinking behind the shop.", image: "/images/hero/story.webp" }),
  component: () => (
    <InfoPage
      eyebrow="Our story"
      title="One mug, a potter in Portugal, and a long list of things we wanted to keep."
      intro="Pebble & Co. started in 2019 in a rented flat in Lisbon, when two friends could not find a mug they wanted to drink from every day."
    >
      <div className="not-prose -mt-2 mb-10 overflow-hidden rounded-3xl">
        <ImageBox src="/images/hero/story.webp" alt="A potter trimming the foot of a stoneware bowl" eager />
      </div>
      <p>Mina had spent years in restaurant kitchens. Tomás ran a small design studio. Between them they owned a lot of cups that chipped, glazes that crazed and linen that never softened. A family pottery outside Porto agreed to make fifty mugs to Mina&rsquo;s specification, a rounded base, a thick lip, a reactive blue that breaks to green in daylight. They sold out in nine days.</p>
      <h2>How we choose</h2>
      <p>We add a piece only after it has lived in our own homes for a season. If it chips in the first month, if the lid sticks, if it looks better in the photograph than on the shelf, it does not go on sale. That is why the catalogue is small and changes slowly.</p>
      <h2>The people who make it</h2>
      <p>Our stoneware comes from two family-run potteries in northern Portugal. Linen is woven in Lithuania and washed in Latvia. Oak is milled in Poland from FSC-certified forests, and the glass is blown in a studio in Småland. We visit each workshop every year, and we pay on delivery rather than haggling over price.</p>
      <h2>Made to last, wrapped to match</h2>
      <p>Every box is packed in recyclable paper and board. We repair what we can: chipped glaze can be re-fired, oak can be re-oiled, and we will tell you how. If something does fail, we replace it.</p>
      <Link to="/c/$category" params={{ category: "tableware" }} className={buttonClass({ size: "lg", className: "mt-8 !text-paper no-underline" })}>
        Start with the mug
      </Link>
    </InfoPage>
  ),
})
