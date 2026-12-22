import { join } from "node:path"
import { expect, test } from "@playwright/test"
import { FakeClaude } from "./claude.ts"
import { JournalScreen } from "./journal.ts"
import { Phone } from "./phone.ts"
import { SyncServer } from "./server.ts"

const evidence = (name: string) => join(import.meta.dirname, "../evidence", `${name}.png`)

test("the Android app keeps entries offline and syncs with the website", async ({ page }) => {
  const server = new SyncServer()
  const claude = new FakeClaude()
  const phone = await Phone.connect()
  try {
    const first = await phone.open()
    await first.log("Logged on the phone with no signal")
    await expect(first.status()).toHaveText("Offline. Saved on this device")

    const reopened = await phone.open()
    await expect(reopened.entry("Logged on the phone with no signal")).toBeVisible()
    await phone.screenshot(evidence("6-android-offline"))

    await claude.start()
    await server.start()
    await page.goto("/")
    const web = new JournalScreen(page)
    await web.join(await reopened.code())
    await expect(web.entry("Logged on the phone with no signal")).toBeVisible({ timeout: 20_000 })
    await web.change("Logged on the phone with no signal", "What came of it?", "Seen on both")
    await expect(reopened.entry("Seen on both")).toBeVisible()
    await phone.screenshot(evidence("7-android-after-sync"))

    await reopened.tab("Bullets")
    await reopened.writeWithClaude("1 bullet")
    await expect(reopened.page.getByRole("heading", { name: "1 to check" })).toBeVisible()
  } finally {
    claude.stop()
    await phone.close()
    await server.dispose()
  }
})

test("the Android back button closes a sheet, keeps unsaved writing, then leaves the app", async () => {
  const phone = await Phone.connect()
  try {
    const journal = await phone.open()
    await journal.page.getByRole("button", { name: "Add to your journal" }).click()
    await journal.opened()
    await phone.screenshot(evidence("8-android-sheet"))
    await phone.back()
    await journal.settle()
    expect(await phone.inFront()).toBe(true)

    await journal.log("Ran the battalion range", "240 Soldiers qualified")
    await journal.tab("Bullets")
    await journal.startBullet("Ran the battalion range")
    await phone.back()
    await journal.page.getByText("This bullet isn’t saved yet.").waitFor()
    await phone.screenshot(evidence("9-android-unsaved-bullet"))
    await phone.back()
    await expect(journal.page.getByLabel("NCOER bullet")).toHaveValue(/battalion range/)
    await journal.sheet().getByRole("button", { name: "Leads" }).click()
    await journal.page.getByRole("button", { name: "Use this bullet" }).click()
    await journal.settle()
    await phone.screenshot(evidence("10-android-bullets"))

    await phone.back()
    await expect.poll(() => phone.inFront()).toBe(false)
  } finally {
    await phone.close()
  }
})
