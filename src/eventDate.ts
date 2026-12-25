const months = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
]
const monthPattern = months
  .map((month) => `${month.slice(0, 3)}(?:${month.slice(3)})?`)
  .join("|")
const namedMonth = `(${monthPattern}|sept)\\.?`
const day = "(\\d{1,2})(?:st|nd|rd|th)?"
const year = "(?:[,\\s-]+(20\\d{2}))?"
const dayFirst = new RegExp(`\\b${day}\\s+${namedMonth}${year}\\b`, "gi")
const monthFirst = new RegExp(`\\b${namedMonth}\\s+${day}${year}\\b`, "gi")
const numericDate =
  /(?<![\d./-])(\d{1,2})[./-](\d{1,2})[./-](20\d{2})(?![\d./-])/g
const eventLabel = /\b(?:event date|date of event|event on|held on)\b/i
const deadlineLabel =
  /\b(?:deadline|register by|rsvp by|last date|apply by|registration (?:closes|deadline))\b/i

function monthNumber(name: string) {
  const prefix = name.slice(0, 3).toLowerCase()
  return months.findIndex((month) => month.startsWith(prefix)) + 1
}

function isoDate(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date.toISOString().slice(0, 10)
    : ""
}

export function findEventDate(text: string, today = new Date()) {
  const currentYear = today.getFullYear()
  const todayDate = isoDate(currentYear, today.getMonth() + 1, today.getDate())
  const dates = new Set<string>()
  const labeledDates = new Set<string>()
  const lines = text
    .normalize("NFKC")
    .replace(/https?:\/\/\S+/gi, "")
    .split(/\r?\n/)
  for (const [index, line] of lines.entries()) {
    const previousLabel = lines[index - 1]?.trim().endsWith(":")
      ? lines[index - 1]
      : ""
    const context = `${previousLabel} ${line}`
    const labeled = eventLabel.test(context)
    if (!labeled && deadlineLabel.test(context)) continue
    const destination = labeled ? labeledDates : dates
    const add = (day: string, month: number, year?: string) => {
      const eventYear = year ? Number(year) : currentYear
      const inferred = isoDate(eventYear, month, Number(day))
      if (!inferred) return
      const value =
        !year && inferred < todayDate
          ? isoDate(currentYear + 1, month, Number(day))
          : inferred
      if (value) destination.add(value)
    }
    for (const match of line.matchAll(/\b(20\d{2})-(\d{2})-(\d{2})\b/g))
      add(match[3], Number(match[2]), match[1])
    for (const match of line.matchAll(numericDate))
      add(match[1], Number(match[2]), match[3])
    for (const match of line.matchAll(dayFirst))
      add(match[1], monthNumber(match[2]), match[3])
    for (const match of line.matchAll(monthFirst))
      add(match[2], monthNumber(match[1]), match[3])
  }
  const candidates = labeledDates.size ? labeledDates : dates
  return candidates.size === 1 ? [...candidates][0] : ""
}
