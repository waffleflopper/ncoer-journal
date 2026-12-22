import { App } from "@capacitor/app"

const open: Array<BackWatcher> = []

class BackWatcher extends EventTarget {
  constructor() {
    super()
    open.push(this)
  }

  requestClose() {
    if (!this.dispatchEvent(new Event("cancel", { cancelable: true }))) return
    this.destroy()
    this.dispatchEvent(new Event("close"))
  }

  destroy() {
    const index = open.indexOf(this)
    if (index !== -1) open.splice(index, 1)
  }
}

// WHY: Effect's dialogs close on Android's back button through CloseWatcher, which app web views lack.
Object.defineProperty(globalThis, "CloseWatcher", { value: BackWatcher })

void App.addListener("backButton", () => {
  const top = open.at(-1)
  if (top === undefined) void App.minimizeApp()
  else top.requestClose()
})
