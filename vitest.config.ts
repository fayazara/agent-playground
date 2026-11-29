import { defineConfig } from "vitest/config"

// Unit tests for pure modules only; the app itself runs on workerd via `cf dev`.
export default defineConfig({
  test: { include: ["src/**/*.test.ts"], environment: "node" },
})
