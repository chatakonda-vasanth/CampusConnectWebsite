import assert from "node:assert/strict"
import test from "node:test"
import {
  canRemoveLegacyPostAttachment,
  enforcePostWritePolicy,
  extractValidatedHttpLinks,
  filterPostsForViewer,
  isLegacyPostAttachmentPath,
  isValidProfileAssetPath,
  preserveProtectedStudentIdentity,
  requirePostOwner,
} from "../supabase/functions/server/security.ts"

test("student cannot read posts outside their targeting", () => {
  const posts = [
    {
      id: "outside-target",
      targetYears: ["3rd year"],
      targetBranches: ["CSE"],
      targetClassSections: ["A"],
    },
    {
      id: "inside-target",
      targetYears: [],
      targetBranches: ["CSE"],
      targetClassSections: ["A"],
    },
  ]
  assert.deepEqual(
    filterPostsForViewer(posts, {
      id: "student-a",
      role: "student",
      year: "2nd year",
      branch: "CSE",
      section: "A",
    }).map((post) => post.id),
    ["inside-target"],
  )
})

test("faculty cannot sign or delete another user's attachment path", () => {
  const path = "faculty-a/post-attachments/flyer.pdf"
  assert.throws(
    () =>
      enforcePostWritePolicy({
        actor: { id: "faculty-b", role: "faculty" },
        title: "Event",
        description: "Event details",
        sections: ["Official"],
        attachmentPaths: [path],
        heroPath: path,
      }),
    /INVALID_POST/,
  )
  const profilePath = "profiles/student-a/photo-avatar.png"
  assert.equal(isValidProfileAssetPath(profilePath, "student-a", "photo"), true)
  assert.equal(
    isValidProfileAssetPath(profilePath, "student-b", "photo"),
    false,
  )
  assert.equal(
    isValidProfileAssetPath(
      "profiles/student-a/photo-../student-b/avatar.png",
      "student-a",
      "photo",
    ),
    false,
  )
})

test("volunteer cannot post to a disallowed section", () => {
  for (const section of ["Official", "Sports", "Beyond Campus"]) {
    assert.throws(
      () =>
        enforcePostWritePolicy({
          actor: { id: "volunteer-a", role: "volunteer" },
          title: "Update",
          description: "Campus update",
          sections: [section],
          attachmentPaths: [],
          heroPath: "",
        }),
      /INVALID_POST/,
    )
  }
})

test("student cannot change protected identity or academic targeting fields", () => {
  const stored = {
    id: "student-a",
    role: "student" as const,
    rollNumber: "NU24CS1042",
    email: "student@northwood.edu",
    identifier: "student@northwood.edu",
    section: "A",
    year: "2nd year",
    branch: "CSE",
    name: "Student",
  }
  const updated = preserveProtectedStudentIdentity(stored, {
    id: "attacker",
    role: "faculty",
    rollNumber: "ATTACKER",
    email: "attacker@example.com",
    identifier: "attacker@example.com",
    section: "E",
    year: "4th year",
    branch: "EEE",
    name: "Updated Student",
  })
  assert.equal(updated.id, stored.id)
  assert.equal(updated.role, stored.role)
  assert.equal(updated.rollNumber, stored.rollNumber)
  assert.equal(updated.email, stored.email)
  assert.equal(updated.identifier, stored.identifier)
  assert.equal(updated.section, stored.section)
  assert.equal(updated.year, stored.year)
  assert.equal(updated.branch, stored.branch)
  assert.equal(updated.name, "Updated Student")
})

test("non-owner cannot edit or delete a post", () => {
  assert.throws(
    () =>
      enforcePostWritePolicy({
        actor: { id: "faculty-b", role: "faculty" },
        existingPost: { authorId: "faculty-a" },
        title: "Update",
        description: "Campus update",
        sections: ["Official"],
        attachmentPaths: [],
        heroPath: "",
      }),
    /NOT_OWNER/,
  )
  assert.throws(
    () => requirePostOwner({ authorId: "faculty-a" }, "faculty-b"),
    /NOT_OWNER/,
  )
})

test("javascript links are rejected by the post policy layer", () => {
  assert.throws(
    () =>
      enforcePostWritePolicy({
        actor: { id: "faculty-a", role: "faculty" },
        title: "Update",
        description: "Click javascript:alert(1)",
        sections: ["Official"],
        attachmentPaths: [],
        heroPath: "",
      }),
    /INVALID_POST/,
  )
})

test("only leading link schemes are checked in whitespace-separated tokens", () => {
  for (const text of ["Venue:Auditorium", "Time:10:00", "Note:bring ID"]) {
    assert.deepEqual(extractValidatedHttpLinks(text), [])
  }
  assert.deepEqual(extractValidatedHttpLinks("https://example.com/a"), [
    "https://example.com/a",
  ])
  assert.deepEqual(
    extractValidatedHttpLinks("See WWW.example.com/a, or info:https://ignored"),
    ["https://www.example.com/a"],
  )

  for (const text of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "click data:text/html,x",
    "ftp://example.com",
    "file:///etc/passwd",
    "blob:https://example.com/id",
    "vbscript:msgbox(1)",
    "https://",
  ]) {
    assert.throws(() => extractValidatedHttpLinks(text), /INVALID_LINK/)
  }
})

test("post URLs still enforce the link count and length limits", () => {
  const links = Array.from({ length: 11 }, (_, i) => `https://example.com/${i}`)
  const allowedLinks = links.slice(0, 10).join(" ")
  const tooManyLinks = links.join(" ")
  assert.equal(extractValidatedHttpLinks(allowedLinks).length, 10)
  assert.throws(() => extractValidatedHttpLinks(tooManyLinks), /INVALID_LINK/)
  const url = `https://example.com/${"a".repeat(280)}`
  assert.deepEqual(extractValidatedHttpLinks(url), [url])
  assert.throws(() => extractValidatedHttpLinks(`${url}a`), /INVALID_LINK/)
})

test("legacy cleanup is limited to flat, safe paths owned by the author", () => {
  const owner = "faculty-a"
  const file = "482214ab-06a3-4304-bbda-1b69699b6950-flyer.pdf"
  assert.equal(isLegacyPostAttachmentPath(`${owner}/${file}`), true)
  assert.equal(canRemoveLegacyPostAttachment(`${owner}/${file}`, owner), true)
  for (const path of [
    `faculty-other/${file}`,
    `faculty-ab/${file}`,
    `profiles/${owner}/${file}`,
    `${owner}/../faculty-other/${file}`,
    `${owner}/${file}..`,
    `${owner}\\other/${file}`,
    `${owner}/${file}\\other`,
    `${owner}/post-attachments/${file}`,
  ]) {
    assert.equal(canRemoveLegacyPostAttachment(path, owner), false)
  }
  assert.equal(
    canRemoveLegacyPostAttachment(`profiles/${file}`, "profiles"),
    false,
  )
})
