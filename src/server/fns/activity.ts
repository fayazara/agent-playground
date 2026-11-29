import { createServerFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import { z } from "zod"
import { requireWebUser } from "../http/fn"
import { listActivity, listActivityActors, listActivityApps, parseChannels } from "../shop/activity"

const query = z.object({
  after: z.number().int().min(0).optional(),
  before: z.number().int().min(1).optional(),
  limit: z.number().int().min(1).max(200).optional(),
  agent: z.string().max(80).optional(),
  app: z.string().max(60).optional(),
  vendor: z.string().max(60).optional(),
  /** Comma-separated channels. */
  channel: z.string().max(120).optional(),
  errors: z.boolean().optional(),
})

/** A page of the account's activity, newest first. `after` is the live cursor; `before` pages back in time. */
export const getActivity = createServerFn({ method: "GET" })
  .inputValidator(query)
  .handler(async ({ data }) => {
    const { user } = await requireWebUser()
    return listActivity(user.id, {
      after: data.after,
      before: data.before,
      limit: data.limit,
      agent: data.agent,
      app: data.app,
      vendor: data.vendor,
      channels: parseChannels(data.channel),
      errorsOnly: data.errors,
    })
  })

/** Everything the filter menus and the day headings need. */
export const getActivityFilters = createServerFn({ method: "GET" }).handler(async () => {
  const { user } = await requireWebUser()
  const [actors, apps] = await Promise.all([listActivityActors(user.id), listActivityApps(user.id)])
  // Cloudflare tells us the visitor's time zone; the browser corrects it after hydration if it differs.
  const tz = (getRequest() as Request & { cf?: { timezone?: string } }).cf?.timezone
  return { actors, apps, timeZone: typeof tz === "string" && tz ? tz : "UTC" }
})
