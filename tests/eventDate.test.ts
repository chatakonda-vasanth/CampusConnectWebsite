import assert from "node:assert/strict"
import { test } from "node:test"
import { findEventDate } from "../src/eventDate.ts"

const today = new Date(2026, 7, 14)

test("finds common dates in event descriptions and poster text", () => {
  for (const text of [
    "Event date: 30th December, 2026",
    "Join us on December 30, 2026",
    "📅 30/12/2026",
    "SAVE THE DATE\n2026-12-30",
  ]) {
    assert.equal(findEventDate(text, today), "2026-12-30")
  }
})

test("prefers a labeled event date and does not use a sign-up deadline", () => {
  const draft = "Registration deadline: 15 August 2026\nEvent date:\n2 Sep 2026"
  assert.equal(findEventDate(draft, today), "2026-09-02")
  assert.equal(findEventDate("Register by 29 Aug 2026", today), "")
})

test("avoids guessing when dates conflict or are invalid", () => {
  assert.equal(findEventDate("30 Dec 2026 or 31 Dec 2026", today), "")
  assert.equal(findEventDate("30 February 2026", today), "")
  assert.equal(findEventDate("https://example.com/2026-12-30", today), "")
})

test("uses the next occurrence when the year is omitted", () => {
  assert.equal(findEventDate("10th August", today), "2027-08-10")
})
