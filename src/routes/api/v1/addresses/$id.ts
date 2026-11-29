import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { handle, ok, readBody } from "@/server/http/api"
import { requireUser } from "@/server/http/request"
import { deleteAddress, listAddresses, setDefaultAddress } from "@/server/shop/account"

const patch = z.object({ isDefault: z.literal(true) })

export const Route = createFileRoute("/api/v1/addresses/$id")({
  server: {
    handlers: {
      PATCH: ({ request, params }) =>
        handle(async () => {
          const { user } = await requireUser(request)
          await readBody(request, patch)
          await setDefaultAddress(user.id, params.id)
          return ok({ items: await listAddresses(user.id) })
        }),
      DELETE: ({ request, params }) =>
        handle(async () => {
          const { user } = await requireUser(request)
          return ok(await deleteAddress(user.id, params.id))
        }),
    },
  },
})
