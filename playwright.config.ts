import { defineConfig, devices } from "@playwright/test"

// WHY: Playwright only knows Ubuntu, so on other systems it refuses to start Safari's engine even when it works.
process.env["PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS"] = "1"

const chrome = { browserName: "chromium", viewport: { width: 390, height: 844 } } as const
const safari = { ...devices["iPhone 15"], browserName: "webkit" } as const

export default defineConfig({
  testDir: "e2e",
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { outputFolder: "evidence/report", open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:46173",
    trace: "retain-on-failure",
    actionTimeout: 5_000,
  },
  webServer: { command: "node scripts/serve.mjs", port: 46173 },
  projects: [
    { name: "sync-chrome", testMatch: "sync.e2e.ts", use: chrome },
    {
      name: "sync-safari",
      testMatch: "sync.e2e.ts",
      grepInvert: /desktop app/,
      use: safari,
      // WHY: Both start the sync server on the one port the app was built for, so they take turns.
      dependencies: ["sync-chrome"],
    },
    ...[
      { name: "screens-chrome", use: chrome },
      { name: "screens-safari", use: safari },
    ].map(({ name, use }) => ({
      name,
      testMatch: "screens.e2e.ts",
      fullyParallel: true,
      use: { ...use, video: "on" as const, trace: "on" as const },
    })),
  ],
})
