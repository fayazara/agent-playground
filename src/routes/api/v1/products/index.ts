import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { handle, ok, readQuery } from "@/server/http/api"
import { listProducts } from "@/server/shop/catalog"
import { categorySlug, sortKey } from "@/server/shop/schemas"

const query = z.object({
  q: z.string().max(200).optional(),
  category: categorySlug.optional(),
  sort: sortKey.optional(),
  /** Maximum price in cents. */
  max_price: z.coerce.number().int().positive().optional(),
  in_stock: z.enum(["true", "false", "1", "0"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
})

export const Route = createFileRoute("/api/v1/products/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        handle(async () => {
          const p = readQuery(request, query)
          const res = await listProducts({
            q: p.q,
            category: p.category,
            sort: p.sort,
            maxPrice: p.max_price,
            inStock: p.in_stock === "true" || p.in_stock === "1",
            limit: p.limit,
            offset: p.offset,
          })
          return ok(res)
        }),
    },
  },
})
