import { join } from "node:path"
import { _android, type AndroidDevice, test } from "@playwright/test"
import { JournalScreen } from "./journal.ts"

const name = "com.ncoerjournal.app"
const apk = join(
  import.meta.dirname,
  "../apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk",
)

const step = <A>(title: string, run: () => Promise<A>) => test.step(title, run, { timeout: 60_000 })

export class Phone {
  readonly #device: AndroidDevice
  private constructor(device: AndroidDevice) {
    this.#device = device
  }

  static async connect() {
    const device = await step("find the phone", async () => (await _android.devices())[0])
    if (device === undefined) throw new Error("No emulated phone is running")
    device.setDefaultTimeout(30_000)
    await step("remove the old app", () => device.shell(`pm uninstall ${name}`))
    await step("install the app", () => device.installApk(apk))
    return new Phone(device)
  }

  async open() {
    await step("stop the app", () => this.#device.shell(`am force-stop ${name}`))
    await step("start the app", () => this.#device.shell(`am start -W -n ${name}/.MainActivity`))
    const webView = await step("find its page", () => this.#device.webView({ pkg: name }))
    return new JournalScreen(await step("connect to its page", () => webView.page()))
  }

  async back() {
    await this.#device.shell("input keyevent KEYCODE_BACK")
  }

  async inFront() {
    const windows = await this.#device.shell("dumpsys activity activities")
    return /topResumedActivity=.*/u.exec(windows.toString())?.[0].includes(name) ?? false
  }

  async screenshot(path: string) {
    const picture = await this.#device.screenshot({ path })
    // WHY: A blank picture of this phone is under 16 KB, and nobody notices one that passes.
    if (picture.length < 30_000) throw new Error(`The picture is blank: ${path}`)
  }

  async close() {
    await this.#device.close()
  }
}
