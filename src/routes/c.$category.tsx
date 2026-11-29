import { createFileRoute, Link, notFound } from "@tanstack/react-router"
import { useMemo } from "react"
import { getCategory, searchProducts, type CategorySlug, type SortKey } from "@/data/catalog"
import { Container } from "@/components/ui/container"
import { ImageBox, ProductGrid } from "@/components/shop/product-card"
import { ListingControls, parseSort } from "@/components/shop/listing-controls"
import { CategoryChips, EmptyState } from "@/components/shop/empty-state"
import { buttonClass } from "@/components/ui/button"
import { pageHead } from "@/components/seo"

interface Search {
  sort?: SortKey
  maxPrice?: number
  inStock?: boolean
}

export const Route = createFileRoute("/c/$category")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    sort: s.sort && parseSort(s.sort) !== "featured" ? parseSort(s.sort) : undefined,
    maxPrice: Number(s.maxPrice) > 0 ? Number(s.maxPrice) : undefined,
    inStock: s.inStock === true || s.inStock === "true" ? true : undefined,
  }),
  loader: ({ params }) => {
    const category = getCategory(params.category)
    if (!category) throw notFound()
    return { category }
  },
  head: ({ loaderData }) =>
    loaderData
      ? pageHead({ title: loaderData.category.name, description: loaderData.category.blurb, image: loaderData.category.image })
      : {},
  component: CategoryPage,
})

function CategoryPage() {
  const { category } = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const sort = search.sort ?? "featured"
  const maxPrice = search.maxPrice ?? 0
  const inStock = search.inStock ?? false

  const items = useMemo(
    () => searchProducts({ category: category.slug as CategorySlug, sort, maxPrice: maxPrice || undefined, inStock }),
    [category.slug, sort, maxPrice, inStock],
  )

  return (
    <>
      <Container className="pt-5 sm:pt-8">
        <section className="grid items-center gap-8 overflow-hidden rounded-3xl bg-paper-2 md:grid-cols-[1fr_1.1fr]">
          <div className="order-2 px-6 pb-9 md:order-1 md:p-12 lg:p-16">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-clay-dark">Shop</p>
            <h1 className="font-display mt-3 text-4xl leading-tight sm:text-5xl">{category.name}</h1>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-ink-2">{category.blurb}</p>
          </div>
          <div className="order-1 md:order-2">
            <ImageBox src={category.image} alt="" eager />
          </div>
        </section>
      </Container>

      <Container className="mt-10 sm:mt-14">
        <ListingControls
          sort={sort}
          maxPrice={maxPrice}
          inStock={inStock}
          count={items.length}
          onChange={(next) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                ...(next.sort !== undefined ? { sort: next.sort === "featured" ? undefined : next.sort } : {}),
                ...(next.maxPrice !== undefined ? { maxPrice: next.maxPrice || undefined } : {}),
                ...(next.inStock !== undefined ? { inStock: next.inStock || undefined } : {}),
              }),
              replace: true,
              resetScroll: false,
            })
          }
        />
        {items.length ? (
          <ProductGrid products={items} />
        ) : (
          <EmptyState title="Nothing matches those filters" body="Try a higher price limit, or include pieces that are currently out of stock.">
            <Link
              to="/c/$category"
              params={{ category: category.slug }}
              search={{}}
              className={buttonClass({ variant: "secondary", className: "mt-6" })}
            >
              Clear filters
            </Link>
            <CategoryChips />
          </EmptyState>
        )}
      </Container>
    </>
  )
}
