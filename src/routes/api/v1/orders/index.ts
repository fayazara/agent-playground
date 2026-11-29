import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { handle, ok, readQuery } from "@/server/http/api"
import { requireUser } from "@/server/http/request"
import { listOrders } from "@/server/shop/orders"

const query = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
})

export const Route = createFileRoute("/api/v1/orders/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        handle(async () => {
          const { user } = await requireUser(request)
          return ok({ items: await listOrders(user.id, readQuery(request, query)) })
        }),
    },
  },
})
