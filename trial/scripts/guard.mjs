import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"

const silenced =
  /(?:oxlint|eslint)-(?:disable|enable)|@ts-(?:ignore|nocheck|expect-error)|@effect-(?:diagnostics|expect)|(?:prettier|oxfmt)-ignore|(?:v8|c8|istanbul) ignore/
const keys = /sk-ant-[\w-]{20}|-----BEGIN [A-Z ]*PRIVATE KEY|gh[pousr]_\w{30}|AKIA[0-9A-Z]{16}/

const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { encoding: "utf8" })
  .split("\n")
  .filter(
    (file) => /\.(?:[cm]?[jt]s|jsonc?|ya?ml|html|css)$/.test(file) && file !== "scripts/guard.mjs",
  )

const failures = files.flatMap((file) => {
  const text = readFileSync(file, "utf8")
  return [
    ...(silenced.test(text) ? [`${file}: silences a check. Fix the problem instead.`] : []),
    ...(keys.test(text) ? [`${file}: contains a secret key. Move it to .env.`] : []),
  ]
})
if (failures.length > 0) {
  console.error(failures.join("\n"))
  process.exit(1)
}
