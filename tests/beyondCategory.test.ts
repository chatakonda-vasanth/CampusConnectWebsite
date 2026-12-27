import assert from "node:assert/strict"
import { test } from "node:test"
import { resolveBeyondCategory } from "../supabase/functions/server/beyondCategory.ts"

test("recognizes all six categories, ignoring case and matching plurals", () => {
  for (const [title, category] of [
    ["INTERNS", "Internships"],
    ["Stipend awards", "Scholarships"],
    ["Olympiads and quizzes", "Competitions"],
    ["Boot camps", "Workshops"],
    ["NGOs and communities", "Community service"],
    ["Full-time vacancies", "Career opportunities"],
  ]) {
    assert.equal(resolveBeyondCategory(title, ""), category)
  }
})

test("weighs title matches more heavily and breaks ties in priority order", () => {
  assert.equal(resolveBeyondCategory("Webinar", "jobs and hiring"), "Workshops")
  assert.equal(
    resolveBeyondCategory("Hackathon and scholarship", ""),
    "Scholarships",
  )
  assert.equal(
    resolveBeyondCategory("Internship", "grant, scholarship, fellowship"),
    "Internships",
  )
})

test("returns no category for unrelated words or partial matches", () => {
  const category = resolveBeyondCategory("International updates", "Campus news")
  assert.equal(category, "")
  assert.equal(resolveBeyondCategory("An announcement", ""), "")
})

test("retains a manual category when the title and description change", () => {
  assert.equal(
    resolveBeyondCategory("Hiring", "Apply for job vacancies", "Workshops"),
    "Workshops",
  )
})
