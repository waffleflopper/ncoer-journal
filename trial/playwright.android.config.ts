import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.android.ts",
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: { baseURL: "http://127.0.0.1:46173", viewport: { width: 390, height: 844 } },
  webServer: { command: "node scripts/serve.mjs", port: 46173 },
})
