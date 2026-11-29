import { bindings, defineConfig } from "cf/config"

export default defineConfig({
  accountId: "7e259235995e0f3d11b31545743b30a3",
  worker: {
    name: "pebble-and-co",
    compatibilityDate: "2026-09-01",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "src/server.ts",
    observability: {
      enabled: true,
    },
    env: {
      DB: bindings.d1({
        name: "pebble-shop-db",
        id: "c392110c-000e-436d-8ac8-b571492d4d80",
      }),
      OAUTH_KV: bindings.kv({ id: "0fa71fa39559432ebc3ba3ef66697dc9" }),
    },
  },
})
