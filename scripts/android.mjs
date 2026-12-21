import { execFileSync, spawn } from "node:child_process"
import { mkdirSync, openSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { join, resolve } from "node:path"
import { setTimeout } from "node:timers/promises"

const sdk = process.env.ANDROID_HOME ?? join(homedir(), "Android/Sdk")
// WHY: Without this, Google's two tools can disagree about where phones are kept.
const avdHome = process.env.ANDROID_AVD_HOME ?? join(homedir(), ".android/avd")
mkdirSync(avdHome, { recursive: true })
const adb = join(sdk, "platform-tools/adb")
const env = {
  ...process.env,
  ANDROID_HOME: sdk,
  JAVA_HOME: process.env.JAVA_HOME ?? join(homedir(), "Android/jdk-21"),
  ANDROID_AVD_HOME: avdHome,
  VITE_SERVER_URL: "http://127.0.0.1:46787",
  PATH: `${join(sdk, "platform-tools")}:${process.env.PATH}`,
}
const run = (command, args, options = {}) =>
  execFileSync(command, args, { stdio: "inherit", env, ...options })

run("pnpm", ["build"])
run("pnpm", ["exec", "cap", "sync", "android"], { cwd: "apps/mobile" })
run(
  "./gradlew",
  ["assembleDebug", "--no-daemon", "-q", "-I", resolve("scripts/libraries.init.gradle")],
  {
    cwd: "apps/mobile/android",
  },
)

// WHY: The ordinary Android 37 phone crashes on GitHub whenever something takes a picture of it.
// This is the same Android, built by Google for automated tests.
const image = "system-images;android-37.0;google_atd;x86_64"
const avd = "ncoer-test-37"
const emulatorPath = join(sdk, "emulator/emulator")
const phones = execFileSync(emulatorPath, ["-list-avds"], { encoding: "utf8", env })
if (!phones.split("\n").includes(avd))
  run(
    join(sdk, "cmdline-tools/latest/bin/avdmanager"),
    ["create", "avd", "-n", avd, "-k", image, "-d", "pixel_7"],
    { input: "no\n", stdio: ["pipe", "inherit", "inherit"] },
  )
mkdirSync("evidence", { recursive: true })
const log = openSync("evidence/emulator.log", "w")
const emulator = spawn(
  emulatorPath,
  [
    "-avd",
    avd,
    "-no-window",
    "-no-audio",
    "-no-boot-anim",
    "-no-metrics",
    "-no-snapshot-save",
    "-gpu",
    "swiftshader",
  ],
  { env, stdio: ["ignore", log, log] },
)

const booted = () => {
  try {
    const answer = execFileSync(adb, ["shell", "getprop", "sys.boot_completed"], {
      env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 5_000,
    })
    return answer.trim() === "1"
  } catch {
    return false
  }
}

const saveFromPhone = (file, args) => {
  try {
    const output = execFileSync(adb, args, { env, timeout: 20_000, maxBuffer: 64 * 1024 * 1024 })
    writeFileSync(join("evidence", file), output)
  } catch (error) {
    console.error(`Could not save ${file}: ${error.message}`)
  }
}

const boot = async () => {
  for (let second = 0; second < 300; second++) {
    if (booted()) return
    if (emulator.exitCode !== null) break
    await setTimeout(1_000)
  }
  throw new Error("The emulated phone did not start. See evidence/emulator.log.")
}

try {
  await boot()
  run(adb, ["reverse", "tcp:46787", "tcp:46787"])
  // WHY: This phone draws nothing unless asked, so every picture of the app came out black.
  run(adb, ["shell", "setprop", "debug.hwui.drawing_enabled", "1"])
  run("pnpm", ["exec", "playwright", "test", "-c", "playwright.android.config.ts"])
} catch (error) {
  saveFromPhone("phone-failed.png", ["exec-out", "screencap", "-p"])
  saveFromPhone("phone-failed.log", ["logcat", "-d"])
  throw error
} finally {
  emulator.kill("SIGTERM")
}
