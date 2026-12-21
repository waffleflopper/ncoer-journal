import { spawn } from "node:child_process"
import { existsSync, mkdirSync } from "node:fs"
import { homedir } from "node:os"
import { join, resolve } from "node:path"

const model = resolve("models/bullets.qnt")
const work = resolve("evidence/models")
mkdirSync(work, { recursive: true })

const phoneJava = join(homedir(), "Android/jdk-21")
const java = existsSync(phoneJava) ? phoneJava : process.env.JAVA_HOME
const env = {
  ...process.env,
  JAVA_HOME: java,
  PATH: `${join(java, "bin")}:${process.env.PATH}`,
  OUT_DIR: work,
}

const quint = (...args) =>
  new Promise((done) => {
    let output = ""
    const child = spawn("pnpm", ["quint", ...args], { env })
    child.stdout.on("data", (chunk) => (output += chunk))
    child.stderr.on("data", (chunk) => (output += chunk))
    child.on("close", () => done(output))
  })

const search = (main, invariant) =>
  quint(
    "run",
    model,
    `--main=${main}`,
    `--invariant=${invariant}`,
    "--backend=typescript",
    "--max-samples=20000",
    "--max-steps=12",
  )

const checks = [
  {
    name: "an unchecked bullet is never shared",
    expected: "[ok] No violation found",
    running: quint(
      "verify",
      model,
      "--main=saved_together",
      "--inductive-invariant=everySavedCheckHappened",
      "--invariant=onlyCheckedIsShared",
    ),
  },
  {
    name: "saving a check in pieces is caught",
    expected: "[violation] Found an issue",
    running: search("saved_apart", "onlyCheckedIsShared"),
  },
  {
    name: "a checked bullet can be shared",
    expected: "[violation] Found an issue",
    running: search("saved_together", "nothingIsShared"),
  },
]

let failed = false
for (const { name, expected, running } of checks) {
  const output = await running
  const passed = output.includes(expected)
  console.log(`${passed ? "pass" : "FAIL"}  ${name}`)
  if (!passed) {
    console.error(output)
    failed = true
  }
}
process.exit(failed ? 1 : 0)
