import { DateTime, Effect, Schema } from "effect"

export const Day = Schema.String.pipe(
  Schema.check(Schema.isPattern(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)),
  Schema.brand("Day"),
)
export type Day = typeof Day.Type

export const isDay = Schema.is(Day)

const pad = (value: number) => String(value).padStart(2, "0")

export const today: Effect.Effect<Day> = Effect.map(DateTime.nowInCurrentZone, (now) => {
  const { year, month, day } = DateTime.toParts(now)
  return Day.make(`${year}-${pad(month)}-${pad(day)}`)
}).pipe(DateTime.withCurrentZoneLocal)

const atNoonUtc = (day: string) => DateTime.makeUnsafe(`${day}T12:00:00Z`)

const format = (options: Intl.DateTimeFormatOptions) => (day: Day) =>
  DateTime.formatUtc(atNoonUtc(day), { ...options, locale: "en-US" })

export const dayNumber = format({ day: "numeric" })
export const weekday = format({ weekday: "short" })
export const monthName = (month: string) =>
  DateTime.formatUtc(atNoonUtc(`${month}-01`), { month: "long", year: "numeric", locale: "en-US" })
