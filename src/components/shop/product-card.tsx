import { Link } from "@tanstack/react-router"
import type { Product } from "@/data/catalog"
import { Price } from "@/components/ui/price"
import { Rating } from "@/components/ui/rating"
import { Badge } from "@/components/ui/badge"

export function isSoldOut(p: Product) {
  return p.variants.every((v) => v.stock <= 0)
}

/** 4:3 image box with a soft placeholder so nothing jumps while the image loads. */
export function ImageBox({ src, alt, className = "", eager }: { src: string; alt: string; className?: string; eager?: boolean }) {
  return (
    <div className={`relative aspect-[4/3] overflow-hidden bg-paper-2 ${className}`}>
      <img
        src={src}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        width={1200}
        height={900}
        className="absolute inset-0 size-full object-cover"
        onError={(e) => {
          e.currentTarget.style.visibility = "hidden"
        }}
      />
      <span className="img-outline pointer-events-none absolute inset-0" aria-hidden />
    </div>
  )
}

export function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const soldOut = isSoldOut(product)
  const prices = product.variants.map((v) => v.price)
  const varies = Math.min(...prices) !== Math.max(...prices)
  return (
    <Link to="/p/$slug" params={{ slug: product.slug }} className="group block rounded-2xl">
      <div className="relative overflow-hidden rounded-2xl">
        <div className="transition-transform duration-500 ease-[var(--ease-out)] group-hover:scale-[1.03]">
          <ImageBox src={product.image} alt={product.name} eager={priority} />
        </div>
        <div className="absolute top-3 left-3 flex gap-1.5">
          {soldOut ? <Badge tone="ink">Sold out</Badge> : null}
          {!soldOut && product.isNew ? <Badge tone="moss" className="bg-paper/90">New</Badge> : null}
          {!soldOut && product.compareAtPrice ? <Badge tone="clay" className="bg-paper/90">Sale</Badge> : null}
        </div>
      </div>
      <div className="mt-3.5 px-0.5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-display text-lg leading-snug [text-wrap:balance]">{product.name}</h3>
          <Price cents={product.price} compareAt={product.compareAtPrice} from={varies} className="shrink-0 text-[0.9375rem]" />
        </div>
        <p className="mt-0.5 line-clamp-1 text-sm text-ink-2">{product.tagline}</p>
        {product.reviewCount > 0 ? <Rating value={product.rating} count={product.reviewCount} size={13} className="mt-2" /> : null}
      </div>
    </Link>
  )
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.slug}>
          <ProductCard product={p} priority={i < 4} />
        </li>
      ))}
    </ul>
  )
}
