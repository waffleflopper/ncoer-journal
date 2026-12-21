import { execFileSync, spawn } from "node:child_process"
import { homedir } from "node:os"
import { join } from "node:path"

const sdk = process.env.ANDROID_HOME ?? join(homedir(), "Android/Sdk")
const env = {
  ...process.env,
  ANDROID_HOME: sdk,
  JAVA_HOME: process.env.JAVA_HOME ?? join(homedir(), "Android/jdk-21"),
  VITE_SYNC_URL: "ws://127.0.0.1:46787",
  PATH: `${join(sdk, "platform-tools")}:${process.env.PATH}`,
}
const run = (command, args, options = {}) =>
  execFileSync(command, args, { stdio: "inherit", env, ...options })

run("pnpm", ["build"])
run("pnpm", ["exec", "cap", "sync", "android"], { cwd: "apps/mobile" })
run("./gradlew", ["assembleDebug", "--no-daemon", "-q"], { cwd: "apps/mobile/android" })

const avd = "ncoer-new"
const emulatorPath = join(sdk, "emulator/emulator")
const phones = execFileSync(emulatorPath, ["-list-avds"], { encoding: "utf8", env })
if (!phones.split("\n").includes(avd))
  run(
    join(sdk, "cmdline-tools/latest/bin/avdmanager"),
    [
      "create",
      "avd",
      "-n",
      avd,
      "-k",
      "system-images;android-37.0;google_apis;x86_64",
      "-d",
      "pixel_7",
    ],
    { input: "no\n", stdio: ["pipe", "inherit", "inherit"] },
  )
const emulator = spawn(
  emulatorPath,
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
