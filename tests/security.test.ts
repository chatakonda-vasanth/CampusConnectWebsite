import assert from "node:assert/strict"
import test from "node:test"
import {
  enforcePostWritePolicy,
  filterPostsForViewer,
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
