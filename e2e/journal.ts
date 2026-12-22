import type { Page } from "@playwright/test"

export class JournalScreen {
  readonly page: Page
  constructor(page: Page) {
    this.page = page
  }

  readonly status = () => this.page.locator("header").getByRole("status")
  readonly entry = (text: string) => this.page.getByRole("listitem").filter({ hasText: text })

  readonly sheet = () => this.page.getByRole("dialog")

  // WHY: A press on a sheet that is still sliding in can land beside the button.
  async opened() {
    await this.page.locator("[role=dialog][data-open]:not([data-starting-style])").waitFor()
    await this.sheet().evaluate((sheet) =>
      Promise.allSettled(sheet.getAnimations().map(({ finished }) => finished)),
    )
  }

  async settle() {
    await this.sheet().waitFor({ state: "detached" })
  }

  async log(what: string, impact = "") {
    await this.page.getByRole("button", { name: "Add to your journal" }).click()
    await this.opened()
    await this.page.getByLabel("What did you do?").fill(what)
    await this.page.getByLabel("What came of it?").fill(impact)
    await this.page.getByRole("button", { name: "Log it" }).click()
    await this.entry(what).waitFor()
    await this.settle()
  }

  async change(text: string, label: "What did you do?" | "What came of it?", value: string) {
    await this.entry(text).getByRole("button").click()
    await this.opened()
    await this.page.getByLabel(label).fill(value)
    await this.page.getByRole("button", { name: "Save" }).click()
    await this.entry(value).waitFor()
    await this.settle()
  }

  async remove(text: string) {
    await this.entry(text).getByRole("button").click()
    await this.opened()
    await this.page.getByRole("button", { name: "Delete" }).click()
    await this.entry(text).waitFor({ state: "detached" })
    await this.settle()
  }

  async code() {
    await this.page.getByRole("button", { name: "Devices" }).click()
    await this.opened()
    const code = await this.page.getByLabel("This device’s code").innerText()
    await this.page.getByRole("button", { name: "Close" }).click()
    await this.settle()
    return code
  }

  async join(code: string) {
    await this.page.getByRole("button", { name: "Devices" }).click()
    await this.opened()
    await this.page.getByLabel("Code from your other device").fill(code)
    await this.page.getByRole("button", { name: "Use this code" }).click()
    await this.page.getByText("Done. Reopen the app to finish.").waitFor()
    await this.page.reload()
  }

  async tab(name: "Log" | "Bullets") {
    await this.page.getByRole("navigation").getByRole("button", { name }).click()
  }

  async startBullet(what: string) {
    await this.entry(what).getByRole("button").first().click()
    await this.opened()
    await this.page.getByRole("button", { name: "I’ll write it myself" }).click()
  }

  async writeBullet(what: string, text: string, block: string) {
    await this.startBullet(what)
    await this.page.getByLabel("NCOER bullet").fill(text)
    await this.sheet().getByRole("button", { name: block }).click()
    await this.page.getByRole("button", { name: "Use this bullet" }).click()
    await this.settle()
    await this.entry(text).waitFor()
  }

  async writeWithClaude(count: string) {
    await this.page.getByRole("button", { name: `Write ${count}` }).click()
  }

  async checkNext() {
    await this.page.getByRole("button", { name: /^Check (it|the next one)$/ }).click()
    await this.opened()
  }

  text() {
    return this.page.getByRole("main").innerText()
  }
}
