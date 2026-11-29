import { createFileRoute } from "@tanstack/react-router"
import { handle, ok } from "@/server/http/api"
import { listCategories } from "@/server/shop/catalog"

export const Route = createFileRoute("/api/v1/categories/")({
  server: {
    handlers: {
      GET: () => handle(async () => ok({ items: listCategories() })),
    },
  },
})
