import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { handle, ok, readBody } from "@/server/http/api"
import { requireUser } from "@/server/http/request"
import { addAddress, listAddresses } from "@/server/shop/account"
import { addressInput } from "@/server/shop/schemas"

const body = addressInput.extend({ isDefault: z.boolean().optional() })

export const Route = createFileRoute("/api/v1/addresses/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        handle(async () => {
          const { user } = await requireUser(request)
          return ok({ items: await listAddresses(user.id) })
        }),
      POST: ({ request }) =>
        handle(async () => {
          const { user } = await requireUser(request)
          const input = await readBody(request, body)
          return ok(await addAddress(user.id, { ...input, line2: input.line2 ?? null, phone: input.phone ?? null }), 201)
        }),
    },
  },
})
