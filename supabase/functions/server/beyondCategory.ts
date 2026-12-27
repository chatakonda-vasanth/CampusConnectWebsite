// Evaluation order is also the tie-break order.
const keywords = {
  Internships: ["internships?", "interns?", "apprenticeships?", "trainees?"],
  Scholarships: [
    "scholarships?",
    "fellowships?",
    "grants?",
    "stipend awards?",
    "financial aids?",
  ],
  Competitions: [
    "competitions?",
    "hackathons?",
    "contests?",
    "debates?",
    "olympiads?",
    "challenges?",
    "quiz(?:zes)?",
  ],
  Workshops: [
    "workshops?",
    "webinars?",
    "seminars?",
    "bootcamps?",
    "boot camps?",
    "conferences?",
    "certifications?",
  ],
  "Community service": [
    "volunteers?",
    "ngos?",
    "donation drives?",
    "blood donations?",
    "social services?",
    "communit(?:y|ies)",
  ],
  "Career opportunities": [
    "jobs?",
    "hiring",
    "recruitments?",
    "placement drives?",
    "careers?",
    "vacanc(?:y|ies)",
    "full-time",
  ],
}

export type BeyondCategory = keyof typeof keywords
export const beyondCategories = Object.keys(keywords) as BeyondCategory[]

export function isBeyondCategory(value: unknown): value is BeyondCategory {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(keywords, value)
  )
}

const patterns = beyondCategories.map((category) => ({
  category,
  regex: new RegExp(
    `(?<![\\p{L}\\p{N}_])(?:${keywords[category].join("|").replace(/ /g, "\\s+")})(?![\\p{L}\\p{N}_])`,
    "giu",
  ),
}))

export function resolveBeyondCategory(
  title: string,
  description: string,
  choice?: unknown,
): BeyondCategory | "" {
  if (isBeyondCategory(choice)) return choice
  let highest = 0
  let result: BeyondCategory | "" = ""
  for (const { category, regex } of patterns) {
    const score =
      3 * [...title.matchAll(regex)].length +
      [...description.matchAll(regex)].length
    if (score > highest) {
      highest = score
      result = category
    }
  }
  return result
}
