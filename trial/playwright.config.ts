import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: "http://127.0.0.1:46173",
    viewport: { width: 390, height: 844 },
    trace: "retain-on-failure",
    actionTimeout: 5_000,
  },
  webServer: { command: "node scripts/serve.mjs", port: 46173 },
})
