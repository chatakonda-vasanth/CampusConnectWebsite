import { z } from "zod"

export function sanitizeText(value: unknown) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(
      /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g,
      "",
    )
    .trim()
}

const password = z.string().max(1024)
const portalRole = z.enum(["student", "faculty", "volunteer"])
const normalizedText = (max: number) =>
  z.string().refine((value) => sanitizeText(value).length <= max)
const optionalText = (max: number) => normalizedText(max).nullish()
const textList = (maxItems: number, maxLength = 160) =>
  z.array(z.string().max(maxLength)).max(maxItems).optional()

export const registerRequest = z.strictObject({
  name: normalizedText(100),
  rollNumber: normalizedText(50),
  section: z.string().max(32),
  year: z.string().max(32),
  branch: z.string().max(32),
  email: normalizedText(254),
  password,
})

export const loginRequest = z.strictObject({
  role: portalRole,
  identifier: z.string().trim().max(254),
  password,
})

export const profileRequest = z.strictObject({
  name: normalizedText(100),
  bio: optionalText(500),
  mobile: optionalText(32),
  personalEmail: optionalText(254),
  githubUrl: optionalText(300),
  linkedinUrl: optionalText(300),
  technicalSkills: textList(30),
  interests: textList(30),
  domains: textList(30),
  currentProjects: textList(20),
  pastProjects: textList(30),
  teammateProjects: textList(20),
  hackathons: textList(30),
  certifications: textList(30),
  awards: textList(30),
  clubs: textList(20),
  volunteerClubs: textList(20),
  registeredEvents: textList(50),
  attendedEvents: textList(100),
  profileVisibility: z.enum(["campus", "private"]),
  profileNotifications: z.boolean(),
  // Known identity fields from older clients: validated, but never written.
  id: z.string().max(128).optional(),
  role: portalRole.optional(),
  rollNumber: z.string().max(50).optional(),
  email: z.string().max(254).optional(),
  identifier: z.string().max(254).optional(),
  section: z.string().max(32).optional(),
  year: z.string().max(32).optional(),
  branch: z.string().max(32).optional(),
})

export const postRequest = z.strictObject({
  title: normalizedText(200),
  description: normalizedText(10_000),
  sections: z.array(z.string().max(64)).min(1).max(4),
  club: optionalText(160),
  eventDate: optionalText(32),
  beyondCategory: z.string().max(64).optional(),
  targetYears: textList(4, 32),
  targetBranches: textList(6, 32),
  targetClassSections: textList(5, 32),
  attachmentPaths: textList(10, 1024),
  heroPath: z.string().max(1024).optional(),
  attachmentCount: z.number().int().min(0).max(10).optional(),
  // Clients may send a full post, but the server owns these fields.
  id: z.string().max(128).optional(),
  authorId: z.string().max(128).optional(),
  authorName: z.string().max(100).optional(),
  authorRole: portalRole.optional(),
  heroImage: z.string().max(8192).optional(),
  links: textList(128, 1024),
  createdAt: z.string().max(64).optional(),
  updatedAt: z.string().max(64).optional(),
  legacy: z.boolean().optional(),
})

const maxJsonBytes = 512 * 1024

export async function validateJson<T>(request: Request, schema: z.ZodType<T>) {
  if (
    !request.body ||
    Number(request.headers.get("Content-Length")) > maxJsonBytes
  )
    return null
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let bytes = 0
  let text = ""
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > maxJsonBytes) {
        void reader.cancel().catch(() => undefined)
        return null
      }
      text += decoder.decode(value, { stream: true })
    }
    const result = schema.safeParse(JSON.parse(text + decoder.decode()))
    return result.success ? result.data : null
  } catch {
    return null
  } finally {
    reader.releaseLock()
  }
}
