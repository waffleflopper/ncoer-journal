import { join } from "node:path"
import { _android, type AndroidDevice } from "@playwright/test"
import { JournalScreen } from "./journal.ts"

const name = "com.ncoerjournal.app"
const apk = join(
  import.meta.dirname,
  "../apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk",
)

export class Phone {
  readonly #device: AndroidDevice
  private constructor(device: AndroidDevice) {
    this.#device = device
  }

  static async connect() {
    const [device] = await _android.devices()
    if (device === undefined) throw new Error("Start the ncoer-test emulator first")
    device.setDefaultTimeout(15_000)
    await device.shell(`pm uninstall ${name}`)
    await device.installApk(apk)
    return new Phone(device)
  }

  async open() {
    await this.#device.shell(`am force-stop ${name}`)
    await this.#device.shell(`am start -W -n ${name}/.MainActivity`)
    const webView = await this.#device.webView({ pkg: name })
    return new JournalScreen(await webView.page())
  }

  async back() {
    await this.#device.shell("input keyevent KEYCODE_BACK")
  }

  async inFront() {
    const windows = await this.#device.shell("dumpsys activity activities")
    return /topResumedActivity=.*/u.exec(windows.toString())?.[0].includes(name) ?? false
  }

  async screenshot(path: string) {
    await this.#device.screenshot({ path })
  }

  async close() {
    await this.#device.close()
  }
}
