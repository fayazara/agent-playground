import { createFileRoute } from "@tanstack/react-router"
import { buildOpenApi } from "@/server/openapi"

export const Route = createFileRoute("/openapi.json")({
  server: {
    handlers: {
      GET: ({ request }) =>
        new Response(JSON.stringify(buildOpenApi(new URL(request.url).origin), null, 2), {
          headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "public, max-age=300",
            "access-control-allow-origin": "*",
          },
        }),
    },
  },
})
