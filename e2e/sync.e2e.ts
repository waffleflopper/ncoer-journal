import { join } from "node:path"
import { _electron, type BrowserContext, expect, test } from "@playwright/test"
import { Schema } from "effect"
import { FakeClaude } from "./claude.ts"
import { JournalScreen } from "./journal.ts"
import { SyncServer } from "./server.ts"

const decodeCode = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ publicKey: Schema.String })),
)

const evidence = (name: string) => join(import.meta.dirname, "../evidence", `${name}.png`)

const openWeb = async (context: BrowserContext) => {
  const page = await context.newPage()
  await page.goto("/")
  return new JournalScreen(page)
}

const openDesktop = async (userData: string) => {
  const app = await _electron.launch({
    args: [
      join(import.meta.dirname, "../apps/desktop/dist/main.js"),
      `--user-data-dir=${userData}`,
      "--ozone-platform=headless",
      "--ozone-override-screen-size=1280,1000",
    ],
  })
  return { app, journal: new JournalScreen(await app.firstWindow()) }
}

test("two devices edit the same entry offline and both keep every change", async ({ browser }) => {
  const server = new SyncServer()
  try {
    await server.start()
    const phone = await openWeb(await browser.newContext())
    const laptop = await openWeb(await browser.newContext())
    await phone.log("Ran the battalion range")
    await laptop.join(await phone.code())
    await expect(laptop.entry("Ran the battalion range")).toBeVisible()

    await server.stop()
    await expect(phone.status()).toHaveText("Offline. Saved on this device")
    await phone.change("Ran the battalion range", "What did you do?", "Ran the brigade range")
    await phone.log("Mentored two corporals")
    await laptop.change("Ran the battalion range", "What came of it?", "240 Soldiers qualified")
    await laptop.log("Inspected 14 vehicles")
    await phone.page.reload()
    await laptop.page.reload()
    await expect(phone.entry("Mentored two corporals")).toBeVisible()
    await expect(laptop.entry("Inspected 14 vehicles")).toBeVisible()
    await expect(phone.entry("Inspected 14 vehicles")).toHaveCount(0)
    await phone.page.screenshot({ path: evidence("1-phone-offline") })
    await laptop.page.screenshot({ path: evidence("2-laptop-offline") })

    await server.start()
    for (const device of [phone, laptop]) {
      const merged = device.entry("Ran the brigade range")
      await expect(merged).toContainText("240 Soldiers qualified", { timeout: 20_000 })
      await expect(device.entry("Mentored two corporals")).toBeVisible()
      await expect(device.entry("Inspected 14 vehicles")).toBeVisible()
    }
    expect(await phone.text()).toBe(await laptop.text())
    await phone.page.screenshot({ path: evidence("3-phone-after-sync") })
    await laptop.page.screenshot({ path: evidence("4-laptop-after-sync") })

    const stored = server.storedBytes()
    const { publicKey } = decodeCode(Buffer.from(await phone.code(), "base64url").toString())
    expect(stored.includes(publicKey)).toBe(true)
    for (const secret of ["brigade", "corporals", "vehicles", "qualified"])
      expect(stored.includes(secret)).toBe(false)
  } finally {
    await server.dispose()
  }
})

const refuseStorage = (times: number) => {
  const open = Reflect.get(IDBFactory.prototype, "open")
  let refused = 0
  IDBFactory.prototype.open = function (...args) {
    if (refused++ >= times) return open.apply(this, args)
    const request = open.apply(this, ["refused", 1])
    request.addEventListener("upgradeneeded", () => request.transaction?.abort())
    return request
  }
}

test("the journal opens when the browser refuses its storage for a moment", async ({ page }) => {
  await page.addInitScript(refuseStorage, 2)
  await page.goto("/")
  await expect(page.getByRole("heading", { name: "Your log" })).toBeVisible()
})

test("a journal that can't open says nothing was erased", async ({ page }) => {
  await page.addInitScript(refuseStorage, 1000)
  await page.goto("/")
  await expect(page.getByRole("heading", { name: "Your journal didn’t open" })).toBeVisible()
  await page.screenshot({ path: evidence("journal-did-not-open") })
})

test("two tabs show each other's entries", async ({ browser }) => {
  const context = await browser.newContext()
  const first = await openWeb(context)
  const second = await openWeb(context)
  await first.log("Logged in the first tab")
  await expect(second.entry("Logged in the first tab")).toBeVisible()
  await second.log("Logged later")
  await expect(first.page.getByRole("listitem").first()).toContainText("Logged later")
  await second.change("Logged in the first tab", "What came of it?", "Seen in both")
  await expect(first.entry("Seen in both")).toBeVisible()
  await first.remove("Logged in the first tab")
  await expect(second.entry("Logged in the first tab")).toHaveCount(0)
})

test("a delete on one device wins over an older edit on both", async ({ browser }) => {
  const server = new SyncServer()
  try {
    await server.start()
    const phone = await openWeb(await browser.newContext())
    const laptop = await openWeb(await browser.newContext())
    await phone.log("Logged by mistake")
    await laptop.join(await phone.code())
    await expect(laptop.entry("Logged by mistake")).toBeVisible()
    await server.stop()
    await laptop.change("Logged by mistake", "What came of it?", "Edited first")
    await phone.remove("Logged by mistake")
    await phone.log("Kept")
    await server.start()
    await expect(laptop.entry("Kept")).toBeVisible({ timeout: 20_000 })
    await expect(laptop.entry("Logged by mistake")).toHaveCount(0)
    await expect(phone.entry("Logged by mistake")).toHaveCount(0)
    expect(await phone.text()).toBe(await laptop.text())
  } finally {
    await server.dispose()
  }
})

test("a bullet asks to be checked again when the other device edits its entry", async ({
  browser,
}) => {
  const server = new SyncServer()
  const bullet = "o ran the battalion range; 240 Soldiers qualified"
  try {
    await server.start()
    const phone = await openWeb(await browser.newContext())
    const laptop = await openWeb(await browser.newContext())
    await phone.log("Ran the battalion range", "240 Soldiers qualified")
    await laptop.join(await phone.code())
    await expect(laptop.entry("Ran the battalion range")).toBeVisible()

    await server.stop()
    await laptop.change("Ran the battalion range", "What came of it?", "204 Soldiers qualified")
    await phone.tab("Bullets")
    await phone.writeBullet("Ran the battalion range", bullet, "Leads")
    await expect(phone.entry(bullet)).not.toContainText("Check again")

    await server.start()
    await laptop.tab("Bullets")
    for (const device of [phone, laptop])
      await expect(device.entry(bullet)).toContainText("Check again", { timeout: 20_000 })
    expect(await phone.text()).toBe(await laptop.text())
  } finally {
    await server.dispose()
  }
})

test("Claude writes bullets, the NCO checks them, and Stop stops waiting", async ({ page }) => {
  const server = new SyncServer()
  const claude = new FakeClaude()
  const bullet = page.getByLabel("NCOER bullet")
  try {
    await claude.start()
    await server.start()
    await page.goto("/")
    const journal = new JournalScreen(page)
    for (const what of ["Ran range one", "Ran range two", "Ran range three"])
      await journal.log(what)
    await journal.tab("Bullets")
    await journal.writeWithClaude("3 bullets")
    await expect(page.getByRole("heading", { name: "3 to check" })).toBeVisible()
    expect(claude.asked).toBe(1)

    await journal.checkNext()
    await expect(bullet).toHaveValue("o ran range three; written by Claude")
    await journal.page.getByRole("button", { name: "Make it shorter" }).click()
    await expect(bullet).toHaveValue("o shorter")
    await journal.page.getByRole("button", { name: "Go back to the wording before" }).click()
    await expect(bullet).toHaveValue("o ran range three; written by Claude")
    await journal.page.getByRole("button", { name: "Use this bullet" }).click()
    await journal.settle()
    await expect(page.getByRole("heading", { name: "2 to check" })).toBeVisible()

    await journal.checkNext()
    await journal.page.getByRole("button", { name: "Don’t use this suggestion" }).click()
    await journal.settle()
    await page.reload()
    await journal.tab("Bullets")
    await expect(page.getByRole("heading", { name: "1 to check" })).toBeVisible()

    claude.answering = false
    await journal.writeWithClaude("1 bullet")
    await expect.poll(() => claude.asked).toBe(3)
    await page.getByRole("button", { name: "Stop" }).click()
    await expect(page.getByRole("button", { name: "Write 1 bullet" })).toBeVisible()
    expect(claude.asked).toBe(3)

    await journal.entry("Ran range two").getByRole("button").click()
    await journal.opened()
    await page.getByRole("button", { name: "Write it for me" }).click()
    await expect.poll(() => claude.asked).toBe(4)
    await page.getByRole("button", { name: "Close" }).click()
    await journal.settle()
    await expect(page.getByRole("button", { name: "Write 1 bullet" })).toBeVisible()
    expect(claude.asked).toBe(4)

    await server.stop()
    await journal.writeWithClaude("1 bullet")
    await expect(page.getByRole("alert")).toContainText("You need a connection")
    expect(server.log().toLowerCase()).toContain("/bullets")
    expect(server.log().toLowerCase()).not.toContain("range")
  } finally {
    claude.stop()
    await server.dispose()
  }
})

test("the desktop app syncs with the website and keeps entries after a restart", async ({
  browser,
}, info) => {
  const server = new SyncServer()
  const claude = new FakeClaude()
  const userData = info.outputPath("desktop-data")
  try {
    await claude.start()
    await server.start()
    const web = await openWeb(await browser.newContext())
    await web.log("Logged on the website")
    const first = await openDesktop(userData)
    await first.journal.join(await web.code())
    await expect(first.journal.entry("Logged on the website")).toBeVisible()
    await first.journal.log("Logged on the desktop")
    await expect(web.entry("Logged on the desktop")).toBeVisible()
    await first.journal.page.screenshot({ path: evidence("5-desktop") })
    await first.journal.tab("Bullets")
    await first.journal.writeWithClaude("2 bullets")
    await expect(first.journal.page.getByRole("heading", { name: "2 to check" })).toBeVisible()
    await first.app.close()

    await server.stop()
    const second = await openDesktop(userData)
    await expect(second.journal.entry("Logged on the desktop")).toBeVisible()
    await second.app.close()
  } finally {
    claude.stop()
    await server.dispose()
  }
})
