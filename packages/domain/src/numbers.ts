const units =
  "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  )
const tens = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ")
const written = new RegExp(
  `\\b(?:(${tens.join("|")})[- ])?(${[...units, ...tens].join("|")})\\b`,
  "g",
)

const valueOf = (word: string) =>
  tens.includes(word) ? (tens.indexOf(word) + 2) * 10 : units.indexOf(word) + 1

const numbersIn = (text: string): Set<string> => {
  const lower = text.toLowerCase()
  const found = new Set(
    Array.from(text.matchAll(/\d[\d,]*(\.\d+)?/g), ([digits]) =>
      String(Number(digits.replaceAll(",", ""))),
    ),
  )
  for (const [, ten = "", last = ""] of lower.matchAll(written))
    found.add(String((ten === "" ? 0 : valueOf(ten)) + valueOf(last)))
  if (/\bdozen\b/.test(lower)) found.add("12")
  if (/\b(both|couple|pair|twice)\b/.test(lower)) found.add("2")
  return found
}

export const strayNumbers = (text: string, notes: string): ReadonlyArray<string> => {
  const known = numbersIn(notes)
  // WHY: "An hour" in the notes can fairly become "1 hour".
  if (/\b(an?|once|single)\b/i.test(notes)) known.add("1")
  return [...numbersIn(text)].filter((number) => !known.has(number))
}
