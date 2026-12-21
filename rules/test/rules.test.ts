import { spawnSync } from "node:child_process"
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { afterAll, assert, beforeAll, describe, it } from "vitest"

const root = join(import.meta.dirname, "../..")
const folder = join(root, ".rules-check")

const imports = `import { Html } from "effect/ui/html"
import { cn } from "@ncoer/ui/cn"
import { Button } from "@ncoer/ui/Button"
`
const view = (body: string) => `${imports}
export const view = (h: Html.H<never>, tone: string) => [tone, Button, cn, ${body}]
`

const bad: Record<string, { readonly rule: string; readonly code: string }> = {
  rawColor: { rule: "no-raw-colors", code: view('h.p.class(cn("bg-red-500"))') },
  oddSize: { rule: "no-arbitrary-values", code: view('h.p.class(cn("p-[13px]"))') },
  typo: { rule: "no-unknown-classes", code: view('h.p.class(cn("flexx"))') },
  builtClass: { rule: "style(classes)", code: view("h.p.class(cn(`text-${tone}`))") },
  bareClass: { rule: "style(classes)", code: view('h.p.class("flex")') },
  inlineStyle: { rule: "style(classes)", code: view('h.p.style({ color: "red" })') },
  restyledButton: {
    rule: "style(classes)",
    code: view('Button(h, { variant: "main", class: cn("bg-ink") })'),
  },
  narration: { rule: "comments-explain-why", code: "// adds one\nexport const a = 1 + 1\n" },
  blockComment: {
    rule: "comments-explain-why",
    code: "/** WHY: long enough reason here */\nexport const a = 1\n",
  },
  anyType: { rule: "no-explicit-any", code: "export const a: any = 1\n" },
  cast: {
    rule: "no-unsafe-type-assertion",
    code: "export const f = (a: unknown) => a as string\n",
  },
  lostEffect: {
    rule: "floating-effect",
    code: 'import { Effect } from "effect"\nEffect.log("lost")\n',
  },
  clock: { rule: "global-date", code: "export const now = () => Date.now()\n" },
  asyncWork: { rule: "async-function", code: "export const f = async () => 1\n" },
}

const good: Record<string, string> = {
  layoutOnButton: view('Button(h, { variant: "main", class: cn("mt-4 w-full") })'),
  reason: "// WHY: the server counts from one, not zero\nexport const first = 1\n",
}

let output = ""
beforeAll(() => {
  mkdirSync(folder, { recursive: true })
  for (const [name, { code }] of Object.entries(bad))
    writeFileSync(join(folder, `${name}.ts`), code)
  for (const [name, code] of Object.entries(good)) writeFileSync(join(folder, `${name}.ts`), code)
  output = spawnSync(
    "pnpm",
    ["exec", "effect-tsgo", "oxlint", "--type-aware", "--no-ignore", ".rules-check"],
    { cwd: root, encoding: "utf8" },
  ).stdout
}, 60_000)
afterAll(() => rmSync(folder, { recursive: true, force: true }))

const reported = (name: string) =>
  output.split("\n").filter((line) => line.includes(`.rules-check/${name}.ts:`))

describe("house rules", () => {
  for (const [name, { rule }] of Object.entries(bad))
    it(`rejects ${name}`, () => {
      assert.isTrue(
        reported(name).some((line) => line.includes(rule)),
        reported(name).join("\n"),
      )
    })
  for (const name of Object.keys(good))
    it(`allows ${name}`, () => assert.deepStrictEqual(reported(name), []))
})
