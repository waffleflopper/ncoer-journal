import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { expect, type Locator, test } from "@playwright/test"
import { JournalScreen } from "./journal.ts"

const fillLog = async (journal: JournalScreen) => {
  await journal.log("Ran the M4 range as the safety for 42 people", "40 qualified the first day")
  await journal.log("Helped 3 Soldiers get ready for the promotion board")
}

const screens: Record<string, (journal: JournalScreen) => Promise<void>> = {
  "log-empty": async () => {},
  log: fillLog,
  "log-add": async (journal) => {
    await journal.page.getByRole("button", { name: "Add to your journal" }).click()
    await journal.page.getByLabel("What did you do?").fill("Taught the new arrivals land nav")
  },
  "log-add-blank": async (journal) => {
    await journal.page.getByRole("button", { name: "Add to your journal" }).click()
    await journal.page.getByRole("button", { name: "Log it" }).click()
    await journal.page.getByText("Say what you did").waitFor()
  },
  "log-edit": async (journal) => {
    await fillLog(journal)
    await journal.entry("promotion board").getByRole("button").click()
    await journal.sheet().waitFor()
  },
  devices: async (journal) => {
    await journal.page.getByRole("button", { name: "Devices" }).click()
    await journal.page.getByLabel("This device’s code").waitFor()
  },
}

// WHY: It opens before anyone listens for "open", the worst moment a real server could pick.
const connectToNothing = () => {
  class QuietSocket extends EventTarget {
    static readonly OPEN = 1
    readyState = 0
    override addEventListener(...listen: Parameters<EventTarget["addEventListener"]>) {
      super.addEventListener(...listen)
      if (listen[0] !== "close") return
      this.readyState = QuietSocket.OPEN
      this.dispatchEvent(new Event("open"))
    }
    send() {}
    close() {}
  }
  Object.defineProperty(globalThis, "WebSocket", { value: QuietSocket })
}

const stopMoving = async (element: Locator) => {
  let last = -1
  await expect
    .poll(async () => {
      const top = (await element.boundingBox())?.y ?? -1
      const still = top === last
      last = top
      return still
    })
    .toBe(true)
  await expect(element.getByRole("heading")).toBeInViewport({ ratio: 1 })
}

const looks = {
  phone: {},
  "phone-dark": { colorScheme: "dark" },
  wide: { viewport: { width: 1280, height: 900 } },
} as const

for (const [name, reach] of Object.entries(screens))
  for (const [look, options] of Object.entries(looks))
    test.describe(() => {
      test.use(options)
      test(`${name} on ${look}`, async ({ page }, info) => {
        const folder = join(import.meta.dirname, "../evidence/screens", name)
        const file = join(folder, `${look}-${info.project.name.replace("screens-", "")}`)
        const console: Array<string> = []
        page.on("console", (message) => console.push(`${message.type()}: ${message.text()}`))
        const crashes: Array<string> = []
        page.on("pageerror", (error) => crashes.push(String(error)))

        await page.addInitScript(connectToNothing)
        await page.clock.install({ time: "2026-12-20T14:00:00" })
        await page.goto("/")
        const journal = new JournalScreen(page)
        await expect(journal.status()).toHaveText("Connected")
        await reach(journal)
        await page.evaluate(() => document.fonts.ready)
        for (const sheet of await page.getByRole("dialog").all()) await stopMoving(sheet)

        mkdirSync(folder, { recursive: true })
        const picture = await page.screenshot({ path: `${file}.png` })
        writeFileSync(`${file}.log`, [...console, ...crashes].join("\n"))
        await info.attach("screen", { body: picture, contentType: "image/png" })
        const width = await page.evaluate(() => [
          document.documentElement.scrollWidth,
          document.documentElement.clientWidth,
        ])
        expect(width[0], "the page scrolls sideways").toBe(width[1])
        expect(crashes).toEqual([])
      })
    })
