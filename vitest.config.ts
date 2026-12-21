import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "app",
          include: ["{apps/web,packages,rules}/**/*.test.ts"],
          environment: "happy-dom",
        },
      },
      { test: { name: "server", include: ["apps/server/**/*.test.ts"], environment: "node" } },
    ],
  },
})
