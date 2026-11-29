import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import * as catalog from "../shop/catalog"
import { productSearchInput } from "../shop/schemas"

/** Live search: same filters as the REST API, with availability that accounts for units sold. */
export const searchProducts = createServerFn({ method: "GET" })
  .inputValidator(productSearchInput)
  .handler(async ({ data }) => catalog.listProducts(data))

/** Full product with per-variant live availability. */
export const getProductDetail = createServerFn({ method: "GET" })
  .inputValidator(z.object({ slug: z.string().min(1) }))
  .handler(async ({ data }) => catalog.getProductDetail(data.slug))

export const listCategories = createServerFn({ method: "GET" }).handler(async () => catalog.listCategories())
