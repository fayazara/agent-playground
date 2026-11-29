import { inArray } from "drizzle-orm"
import { db } from "@/db"
import { stockAdjustments } from "@/db/schema"
import {
  categories,
  findVariant,
  getCategory,
  getProduct,
  products,
  searchProducts,
  type CategorySlug,
  type Product,
  type SortKey,
} from "@/data/catalog"
import { ShopError } from "./errors"

/** Units sold per SKU (live). Missing SKUs have sold 0. */
export async function getSoldMap(skus?: string[]) {
  const rows =
    skus && skus.length
      ? await db.select().from(stockAdjustments).where(inArray(stockAdjustments.sku, skus)).all()
      : skus
        ? []
        : await db.select().from(stockAdjustments).all()
  return new Map(rows.map((r) => [r.sku, r.sold]))
}

/** Units currently available for a SKU: catalog stock minus units sold. */
export async function getAvailability(skus: string[]) {
  const sold = await getSoldMap(skus)
  const out = new Map<string, number>()
  for (const sku of skus) {
    const hit = findVariant(sku)
    out.set(sku, hit ? Math.max(0, hit.variant.stock - (sold.get(sku) ?? 0)) : 0)
  }
  return out
}

export interface ProductSummary {
  slug: string
  name: string
  category: CategorySlug
  tagline: string
  price: number
  compareAtPrice?: number
  image: string
  rating: number
  reviewCount: number
  tags: string[]
  options: Product["options"]
  isNew: boolean
  featured: boolean
  inStock: boolean
  url: string
}

export interface VariantView {
  sku: string
  options: Record<string, string>
  price: number
  available: number
  inStock: boolean
}

export type ProductDetail = Omit<Product, "variants" | "price"> & {
  price: number
  variants: VariantView[]
  inStock: boolean
  url: string
}

function summarize(p: Product, sold: Map<string, number>): ProductSummary {
  return {
    slug: p.slug,
    name: p.name,
    category: p.category,
    tagline: p.tagline,
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    image: p.image,
    rating: p.rating,
    reviewCount: p.reviewCount,
    tags: p.tags,
    options: p.options,
    isNew: !!p.isNew,
    featured: !!p.featured,
    inStock: p.variants.some((v) => v.stock - (sold.get(v.sku) ?? 0) > 0),
    url: `/p/${p.slug}`,
  }
}

export async function listProducts(opts: {
  q?: string
  category?: CategorySlug
  sort?: SortKey
  maxPrice?: number
  inStock?: boolean
  limit?: number
  offset?: number
}) {
  const sold = await getSoldMap()
  // searchProducts' own inStock filter ignores sold units, so filter live here.
  const list = searchProducts({
    q: opts.q,
    category: opts.category,
    sort: opts.sort,
    maxPrice: opts.maxPrice,
  }).map((p) => summarize(p, sold))
  const filtered = opts.inStock ? list.filter((p) => p.inStock) : list
  const offset = opts.offset ?? 0
  const limit = opts.limit ?? 100
  return { total: filtered.length, items: filtered.slice(offset, offset + limit) }
}

export async function getProductDetail(slug: string): Promise<ProductDetail> {
  const p = getProduct(slug)
  if (!p) throw new ShopError("not_found", `We couldn't find a product called "${slug}".`)
  const sold = await getSoldMap(p.variants.map((v) => v.sku))
  const variants = p.variants.map((v) => {
    const available = Math.max(0, v.stock - (sold.get(v.sku) ?? 0))
    return { sku: v.sku, options: v.options, price: v.price, available, inStock: available > 0 }
  })
  return { ...p, variants, inStock: variants.some((v) => v.inStock), url: `/p/${p.slug}` }
}

export function listCategories() {
  return categories.map((c) => ({
    ...c,
    productCount: products.filter((p) => p.category === c.slug).length,
  }))
}

export { getCategory }
