import { join } from "node:path"
import { defineConfig } from "vite"

export default defineConfig({
  root: import.meta.dirname,
  publicDir: false,
  build: {
    ssr: "src/main.ts",
    target: "node24",
    rolldownOptions: { external: ["electron"], output: { entryFileNames: "main.js" } },
  },
  plugins: [
    {
      name: "copy-web-app",
      closeBundle: {
        sequential: true,
        handler: async () => {
          const { cp } = await import("node:fs/promises")
          await cp(
            join(import.meta.dirname, "../web/dist"),
            join(import.meta.dirname, "dist/web"),
            { recursive: true },
          )
        },
      },
    },
  ],
})
