import { assert, describe, it } from "@effect/vitest"
import {
  AccomplishmentId,
  byMonth,
  changedNotes,
  logged,
  newestFirst,
  recentMonths,
} from "./Accomplishment.ts"
import { Day, dayNumber, isDay, monthName } from "./Day.ts"

const entry = (id: string, date: string) =>
  logged(AccomplishmentId.make(id), { what: id, impact: "", date: Day.make(date) })

describe("Accomplishment", () => {
  it("lists the newest first in the same order on every device", () => {
    const rows = [entry("b", "2026-11-02"), entry("a", "2026-11-02"), entry("c", "2026-12-01")]
    const ids = (list: typeof rows) => newestFirst(list).map(({ id }) => String(id))
    assert.deepStrictEqual(ids(rows), ["c", "b", "a"])
    assert.deepStrictEqual(ids(rows.toReversed()), ["c", "b", "a"])
  })

  it("shows whole recent months until there are enough entries", () => {
    const months = byMonth([
      entry("d", "2026-12-01"),
      entry("c", "2026-11-02"),
      entry("b", "2026-11-01"),
      entry("a", "2026-10-01"),
    ])
    const shown = (atLeast: number) => recentMonths(months, atLeast).map(({ month }) => month)
    assert.deepStrictEqual(shown(1), ["2026-12"])
    assert.deepStrictEqual(shown(2), ["2026-12", "2026-11"])
    assert.deepStrictEqual(shown(4), ["2026-12", "2026-11", "2026-10"])
  })

  it("groups by month in order", () => {
    const months = byMonth([
      entry("c", "2026-12-01"),
      entry("a", "2026-11-02"),
      entry("b", "2026-11-01"),
    ])
    assert.deepStrictEqual(
      months.map(({ month, entries }) => [month, entries.length]),
      [
        ["2026-12", 1],
        ["2026-11", 2],
      ],
    )
  })

  it("writes only the fields that changed, so another device's edit survives", () => {
    const before = entry("a", "2026-11-02")
    assert.deepStrictEqual(changedNotes(before, before), {})
    assert.deepStrictEqual(changedNotes(before, { ...before, impact: "New" }), { impact: "New" })
  })
})

describe("Day", () => {
  it("rejects anything that isn't a calendar day", () => {
    assert.isTrue(isDay("2026-12-20"))
    for (const text of ["", "2026-13-01", "2026-12-32", "12/20/2026"]) assert.isFalse(isDay(text))
  })

  it("shows the same day in every time zone", () => {
    assert.strictEqual(dayNumber(Day.make("2026-12-01")), "1")
    assert.strictEqual(monthName("2026-12"), "December 2026")
  })
})
