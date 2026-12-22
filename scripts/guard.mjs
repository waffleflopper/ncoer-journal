import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"

const silenced =
  /(?:oxlint|eslint)-(?:disable|enable)|@ts-(?:ignore|nocheck|expect-error)|@effect-(?:diagnostics|expect)|(?:prettier|oxfmt)-ignore|(?:v8|c8|istanbul) ignore/
const keys = /sk-ant-[\w-]{20}|-----BEGIN [A-Z ]*PRIVATE KEY|gh[pousr]_\w{30}|AKIA[0-9A-Z]{16}/

const looseAction = /^\s*(?:- )?uses: (?!.+@[0-9a-f]{40}\b)/m
const code = /\.(?:[cm]?[jt]s|jsonc?|ya?ml|html|css)$/

const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { encoding: "utf8" })
  .split("\n")
  .filter((file) => file !== "" && file !== "scripts/guard.mjs" && existsSync(file))

const failures = files.flatMap((file) => {
  const text = readFileSync(file, "utf8")
  const problems = [
    [keys.test(text), "contains a secret key. Move it to .env."],
    [
      code.test(file) && !file.startsWith("old/") && silenced.test(text),
      "silences a check. Fix the problem instead.",
    ],
    [
      file.startsWith(".github/") && looseAction.test(text),
      "uses an action without pinning its full commit id.",
    ],
    [
      file.startsWith(".github/workflows/") && /pull_request_target/.test(text),
      "would give pull requests from strangers access to secrets.",
    ],
  ]
  return problems.filter(([found]) => found).map(([, problem]) => `${file}: ${problem}`)
})
if (failures.length > 0) {
  console.error(failures.join("\n"))
  process.exit(1)
}
