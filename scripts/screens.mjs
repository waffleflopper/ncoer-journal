import { spawnSync } from "node:child_process"

const [name] = process.argv.slice(2)
const run = (command, args) =>
  spawnSync(command, args, {
    stdio: "inherit",
    env: { ...process.env, VITE_SERVER_URL: "http://127.0.0.1:46787" },
  }).status ?? 1

const built = run("pnpm", ["exec", "vite", "build", "--config", "apps/web/vite.config.ts"])
const status =
  built ||
  run("pnpm", [
    "exec",
    "playwright",
    "test",
    "--project=screens-*",
    ...(name === undefined ? [] : ["-g", `^${name} `]),
  ])
console.log("Pictures, video and logs: evidence/screens. Everything together: evidence/report")
process.exit(status)
