import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { handle, ok, readQuery } from "@/server/http/api"
import { requireUser } from "@/server/http/request"
import { ShopError } from "@/server/shop/errors"
import { listActivity, parseChannels } from "@/server/shop/activity"

const query = z.object({
  after: z.coerce.number().int().min(0).optional(),
  before: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  agent: z.string().max(80).optional(),
  app: z.string().max(60).optional(),
  vendor: z.string().max(60).optional(),
  channel: z.string().max(120).optional(),
  errors: z.enum(["true", "false", "1", "0"]).optional(),
})

/**
 * The account's activity timeline, newest first. Pass the returned `cursor` back as `after` to get only newer rows.
 * Reading it is never logged, so polling it doesn't fill the timeline.
 */
export const Route = createFileRoute("/api/v1/activity/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        handle(async () => {
          const { user, actor } = await requireUser(request)
          if (actor.scopes && !actor.scopes.includes("read")) throw new ShopError("forbidden", "This API key doesn't have the read scope.")
          const q = readQuery(request, query)
          const page = await listActivity(user.id, {
            after: q.after,
            before: q.before,
            limit: q.limit,
            agent: q.agent,
            app: q.app,
            vendor: q.vendor,
            channels: parseChannels(q.channel),
            errorsOnly: q.errors === "true" || q.errors === "1",
          })
          return ok(page)
        }),
    },
  },
})
