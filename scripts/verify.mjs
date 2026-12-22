import { spawn } from "node:child_process"

const run = (name, command) =>
  new Promise((resolve) => {
    const started = performance.now()
    let output = ""
    const child = spawn(command, { shell: true })
    child.stdout.on("data", (chunk) => (output += chunk))
    child.stderr.on("data", (chunk) => (output += chunk))
    child.on("close", (code) => {
      const seconds = ((performance.now() - started) / 1000).toFixed(1)
      console.log(`${code === 0 ? "pass" : "FAIL"}  ${name}  ${seconds}s`)
      if (code !== 0) console.error(output)
      resolve(code === 0)
    })
  })

const checks = await Promise.all([
  run("no silenced checks or keys", "pnpm guard"),
  run("types", "pnpm types"),
  run("server types", "pnpm types:server"),
  run("lint", "pnpm lint"),
  run("folder boundaries", "pnpm deps"),
  run("unused code", "pnpm unused"),
  run("format", "pnpm format:check"),
  run("tests", "pnpm test"),
  run("bullet safety proof", "pnpm models"),
  run("build", "VITE_SERVER_URL=http://127.0.0.1:46787 pnpm build"),
])
const passed = checks.every(Boolean) && (await run("real devices", "pnpm e2e"))
process.exit(passed ? 0 : 1)
