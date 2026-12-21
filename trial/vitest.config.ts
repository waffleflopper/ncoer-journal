import { defineConfig } from "vitest/config"

export default defineConfig({
  test: { include: ["{apps,packages,rules}/**/*.test.ts"], environment: "happy-dom" },
})
