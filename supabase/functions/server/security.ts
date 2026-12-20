export type SecurityRole = "student" | "faculty" | "volunteer"

const postSectionsByRole: Record<Exclude<SecurityRole, "student">, ReadonlySet<string>> =
  {
    faculty: new Set(["Official", "Clubs", "Sports", "Beyond Campus"]),
    volunteer: new Set(["Clubs"]),
  }

interface TargetedPost {
  targetYears?: unknown
  targetBranches?: unknown
  targetClassSections?: unknown
}

interface StudentTargetProfile {
  role?: SecurityRole
  id?: string
  year?: string
  branch?: string
  section?: string
}

interface PostVisibilityRecord extends TargetedPost {
  authorId?: string
}

interface PostWritePolicyInput {
  actor: {
    id: string
    role: SecurityRole
  }
  existingPost?: { authorId?: string } | null
  title: string
  description: string
  sections: string[]
  attachmentPaths: unknown
  heroPath: unknown
}

export class SecurityPolicyError extends Error {
  code: "NOT_OWNER" | "INVALID_POST"

  constructor(code: "NOT_OWNER" | "INVALID_POST") {
    super(code)
    this.code = code
  }
}

export function isPostTargetedToStudent(
  post: TargetedPost,
  profile: StudentTargetProfile,
) {
  const matchesTarget = (target: unknown, value: string | undefined) => {
    const storedTarget = target ?? []
    return (
      Array.isArray(storedTarget) &&
      (storedTarget.length === 0 ||
        (typeof value === "string" && storedTarget.includes(value)))
    )
  }
  return (
    matchesTarget(post.targetYears, profile.year) &&
    matchesTarget(post.targetBranches, profile.branch) &&
    matchesTarget(post.targetClassSections, profile.section)
  )
}

export function filterPostsForViewer<T extends PostVisibilityRecord>(
  posts: T[],
  profile: StudentTargetProfile,
) {
  return posts.filter((post) =>
    profile.role === "student"
      ? isPostTargetedToStudent(post, profile)
      : post.authorId === profile.id,
  )
}

export function isValidPostAttachmentPath(
  path: unknown,
  ownerId: string,
): path is string {
  const prefix = `${ownerId}/post-attachments/`
  if (typeof path !== "string" || !path.startsWith(prefix)) return false
  const suffix = path.slice(prefix.length)
  return (
    suffix.length > 0 &&
    !suffix.includes("\\") &&
    suffix
      .split("/")
      .every(
        (segment) => segment.length > 0 && segment !== "." && segment !== "..",
      )
  )
}

export function isValidProfileAssetPath(
  path: unknown,
  ownerId: string,
  kind: "photo" | "resume",
): path is string {
  const prefix = `profiles/${ownerId}/${kind}-`
  if (typeof path !== "string" || !path.startsWith(prefix)) return false
  const suffix = path.slice(prefix.length)
  return (
    suffix.length > 0 &&
    !suffix.includes("/") &&
    !suffix.includes("\\") &&
    suffix !== "." &&
    suffix !== ".."
  )
}

export function canPublishPostSections(role: SecurityRole, sections: string[]) {
  if (role === "student" || sections.length === 0) return false
  return sections.every((section) => postSectionsByRole[role].has(section))
}

export function extractValidatedHttpLinks(description: string) {
  if (/\b(?:javascript|data|vbscript):/i.test(description)) {
    throw new Error("INVALID_LINK")
  }
  const schemePattern = /\b([a-z][a-z0-9+.-]*):(?:\/\/)?[^\s<>"']+/gi
  for (const match of description.matchAll(schemePattern)) {
    const scheme = match[1]?.toLowerCase()
    if (
      (scheme !== "http" && scheme !== "https") ||
      !/^https?:\/\//i.test(match[0])
    ) {
      throw new Error("INVALID_LINK")
    }
  }
  const matches = description.match(/(?:https?:\/\/|www\.)[^\s<>"']+/gi) ?? []
  const links = [
    ...new Set(
      matches.map((match) => {
        const cleaned = match.replace(/[),.!?;:]+$/, "")
        const href = cleaned.startsWith("www.") ? `https://${cleaned}` : cleaned
        if (href.length > 300) throw new Error("INVALID_LINK")
        try {
          const url = new URL(href)
          if (url.protocol !== "http:" && url.protocol !== "https:") {
            throw new Error("INVALID_LINK")
          }
          return url.toString()
        } catch {
          throw new Error("INVALID_LINK")
        }
      }),
    ),
  ]
  if (links.length > 10) throw new Error("INVALID_LINK")
  return links
}

export function enforcePostWritePolicy(input: PostWritePolicyInput) {
  if (input.existingPost) requirePostOwner(input.existingPost, input.actor.id)
  if (
    input.title.length < 1 ||
    input.title.length > 200 ||
    input.description.length < 1 ||
    input.description.length > 10_000 ||
    !canPublishPostSections(input.actor.role, input.sections) ||
    !Array.isArray(input.attachmentPaths) ||
    input.attachmentPaths.length > 10 ||
    input.attachmentPaths.some(
      (path) => !isValidPostAttachmentPath(path, input.actor.id),
    ) ||
    (input.heroPath !== "" &&
      !isValidPostAttachmentPath(input.heroPath, input.actor.id)) ||
    (input.heroPath !== "" && !input.attachmentPaths.includes(input.heroPath))
  ) {
    throw new SecurityPolicyError("INVALID_POST")
  }
  try {
    return { links: extractValidatedHttpLinks(input.description) }
  } catch {
    throw new SecurityPolicyError("INVALID_POST")
  }
}

export function preserveProtectedStudentIdentity<T extends {
  id: string
  role: SecurityRole
  rollNumber?: string
  email: string
  identifier: string
  section?: string
  year?: string
  branch?: string
},
U extends Record<string, unknown>,>(storedProfile: T, updates: U) {
  return {
    ...storedProfile,
    ...updates,
    rollNumber: storedProfile.rollNumber,
    email: storedProfile.email,
    identifier: storedProfile.identifier,
    section: storedProfile.section,
    year: storedProfile.year,
    branch: storedProfile.branch,
    role: storedProfile.role,
    id: storedProfile.id,
  }
}

export function canManagePost(post: { authorId?: string }, userId: string) {
  return post.authorId === userId
}

export function requirePostOwner(post: { authorId?: string }, userId: string) {
  if (!canManagePost(post, userId)) {
    throw new SecurityPolicyError("NOT_OWNER")
  }
}
