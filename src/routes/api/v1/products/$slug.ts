import { createFileRoute } from "@tanstack/react-router"
import { handle, ok } from "@/server/http/api"
import { getProductDetail } from "@/server/shop/catalog"

export const Route = createFileRoute("/api/v1/products/$slug")({
  server: {
    handlers: {
      GET: ({ params }) => handle(async () => ok(await getProductDetail(params.slug))),
    },
  },
})
