import { execFileSync, spawn } from "node:child_process"
import { homedir } from "node:os"
import { join } from "node:path"

const sdk = join(homedir(), "Android/Sdk")
const env = {
  ...process.env,
  ANDROID_HOME: sdk,
  JAVA_HOME: join(homedir(), "Android/jdk-21"),
  VITE_SYNC_URL: "ws://127.0.0.1:46787",
  PATH: `${join(sdk, "platform-tools")}:${process.env.PATH}`,
}
const run = (command, args, options = {}) =>
  execFileSync(command, args, { stdio: "inherit", env, ...options })

run("pnpm", ["build"])
run("pnpm", ["exec", "cap", "sync", "android"], { cwd: "apps/mobile" })
run("./gradlew", ["assembleDebug", "--no-daemon", "-q"], { cwd: "apps/mobile/android" })

const avd = process.argv[2] ?? "ncoer-new"
const emulator = spawn(
  join(sdk, "emulator/emulator"),
  ["-avd", avd, "-no-window", "-no-audio", "-no-boot-anim", "-no-metrics", "-no-snapshot-save"],
  { env, stdio: "ignore" },
)
try {
  run("adb", [
    "wait-for-device",
    "shell",
    'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 1; done',
  ])
  run("adb", ["reverse", "tcp:46787", "tcp:46787"])
  run("pnpm", ["exec", "playwright", "test", "-c", "playwright.android.config.ts"])
} finally {
  emulator.kill("SIGTERM")
}
