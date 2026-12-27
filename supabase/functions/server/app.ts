import type { createClient, User } from "@supabase/supabase-js"
import { Hono } from "hono"
import { cors } from "hono/cors"
import { logger } from "hono/logger"
import { isBeyondCategory } from "./beyondCategory.ts"
import { createDailyClient, type DailyRoom } from "./daily.ts"
import {
  SecurityPolicyError,
  canPublishPostSections,
  canRemoveLegacyPostAttachment,
  enforcePostWritePolicy,
  extractValidatedHttpLinks,
  filterPostsForViewer,
  isLegacyPostAttachmentPath,
  isValidPostAttachmentPath,
  isValidProfileAssetPath,
  preserveProtectedStudentIdentity,
  requirePostOwner,
} from "./security.ts"

type Client = ReturnType<typeof createClient<any>>

export type AppDependencies = {
  kv: {
    get(key: string): Promise<any>
    set(key: string, value: unknown): Promise<void>
    del(key: string): Promise<void>
    mget(keys: string[]): Promise<any[]>
    mset(keys: string[], values: unknown[]): Promise<void>
    mdel(keys: string[]): Promise<void>
    getByPrefix(prefix: string): Promise<any[]>
  }
  admin: () => Pick<
    Client,
    "auth" | "storage" | "rpc" | "from" | "channel" | "removeChannel"
  >
  publicClient: () => Pick<Client, "auth">
  env: { get(name: string): string | undefined }
  dailyFetch?: typeof fetch
}

const route = "/make-server-706caf0e"
const attachmentBucket = "make-706caf0e-attachments"
const serviceName = "CampusConnect API"
const groupFinderParents = new Set([
  "Ideate Group",
  "Hackathon Group",
  "Project Group",
  "Study Group",
])
const allowedYears = new Set(["1st year", "2nd year", "3rd year", "4th year"])
const allowedBranches = new Set([
  "CSE",
  "CSM",
  "ECE",
  "EEE",
  "CIVIL",
  "MECHANICAL",
])
const allowedClassSections = new Set(["A", "B", "C", "D", "E"])
const allowedClubs = new Set([
  "Training and Placement Club",
  "Coders Club",
  "Centre for Innovation and Entrepreneurship Club",
  "IEEE Club",
  "English Club",
])
const postAttachmentTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
])
const profilePhotoTypes = new Set(["image/jpeg", "image/png", "image/webp"])
const profileResumeTypes = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
])
const maxPostAttachmentSize = 10 * 1024 * 1024
const maxPostAttachments = 10
const messagePageSize = 40
const messageIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const localhostOrigin = "http://localhost:5173"
type PortalRole = "student" | "faculty" | "volunteer"
interface InspectedUpload {
  contentType: string
  size: number
}
type Profile = {
  id: string
  role: PortalRole
  name: string
  email: string
  identifier: string
  club?: string | null
  rollNumber?: string
  section?: string
  year?: string
  branch?: string
  bio?: string
  mobile?: string
  personalEmail?: string
  githubUrl?: string
  linkedinUrl?: string
  technicalSkills?: string[]
  interests?: string[]
  domains?: string[]
  currentProjects?: string[]
  pastProjects?: string[]
  teammateProjects?: string[]
  hackathons?: string[]
  certifications?: string[]
  awards?: string[]
  clubs?: string[]
  volunteerClubs?: string[]
  registeredEvents?: string[]
  attendedEvents?: string[]
  profileVisibility?: "campus" | "private"
  profileNotifications?: boolean
  photoPath?: string
  photoUrl?: string
  resumePath?: string
  resumeUrl?: string
  resumeName?: string
}

const errorResponse = (c: any, message: string, status = 400) =>
  c.json({ error: message }, status)
const isStaffRole = (role: unknown): role is "faculty" | "volunteer" =>
  role === "faculty" || role === "volunteer"
const postAttachmentPrefix = (profileId: string) =>
  `${profileId}/post-attachments/`

class InvalidPostStoragePathError extends Error {}
class ValidationError extends Error {}

function sanitizeText(value: unknown) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(
      /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g,
      "",
    )
    .trim()
}

function assertSafeLinks(text: string) {
  try {
    extractValidatedHttpLinks(text)
  } catch {
    throw new ValidationError()
  }
}

function parseTextList(value: unknown, maxItems: number) {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > maxItems)
    throw new ValidationError()
  const items = value.map((item) => {
    if (typeof item !== "string") throw new ValidationError()
    const sanitized = sanitizeText(item)
    if (!sanitized || sanitized.length > 160) throw new ValidationError()
    assertSafeLinks(sanitized)
    return sanitized
  })
  return [...new Set(items)]
}

function parseTargetArray(
  value: unknown,
  allowedValues: Set<string>,
  maxItems: number,
) {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > maxItems)
    throw new ValidationError()
  const targets = value.map((item) => {
    if (typeof item !== "string") throw new ValidationError()
    return sanitizeText(item)
  })
  if (targets.some((item) => !allowedValues.has(item)))
    throw new ValidationError()
  return [...new Set(targets)]
}

function parseIsoDate(value: unknown) {
  const date = sanitizeText(value)
  if (!date) return ""
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ValidationError()
  const parsed = new Date(`${date}T00:00:00.000Z`)
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  )
    throw new ValidationError()
  return date
}

function startsWithBytes(bytes: Uint8Array, signature: number[]) {
  return signature.every((byte, index) => bytes[index] === byte)
}

function containsAscii(bytes: Uint8Array, text: string) {
  const pattern = new TextEncoder().encode(text)
  outer: for (
    let index = 0;
    index <= bytes.length - pattern.length;
    index += 1
  ) {
    for (let offset = 0; offset < pattern.length; offset += 1) {
      if (bytes[index + offset] !== pattern[offset]) continue outer
    }
    return true
  }
  return false
}

function detectUploadContentType(bytes: Uint8Array) {
  if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg"
  if (
    startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  ) {
    return "image/png"
  }
  if (
    startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp"
  }
  if (
    startsWithBytes(bytes, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) ||
    startsWithBytes(bytes, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
  ) {
    return "image/gif"
  }
  if (startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return "application/pdf"
  }
  if (startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    if (containsAscii(bytes, "word/")) {
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    }
    if (containsAscii(bytes, "ppt/")) {
      return "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    }
  }
  return ""
}

async function inspectUpload(
  file: File,
  allowedTypes: Set<string>,
  maxSize: number,
) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const contentType = detectUploadContentType(bytes)
  if (
    bytes.byteLength === 0 ||
    bytes.byteLength > maxSize ||
    !allowedTypes.has(contentType)
  ) {
    throw new ValidationError()
  }
  return { contentType, size: bytes.byteLength }
}

export function createApp({
  kv, admin, publicClient, env, dailyFetch = fetch,
}: AppDependencies) {
  const app = new Hono()
  const allowedOrigins = new Set([
    localhostOrigin,
    ...(env.get("ALLOWED_ORIGINS") ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  ])

  app.use("*", logger(console.log))
  app.use(
    "/*",
    cors({
      origin: (origin) => (allowedOrigins.has(origin) ? origin : ""),
      allowHeaders: ["Content-Type", "Authorization", "apikey"],
      allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      exposeHeaders: ["Content-Length"],
      maxAge: 600,
    }),
  )

  async function resolveProfile(
    c: any,
    user: User,
    loginPortal?: PortalRole,
  ): Promise<Profile | Response> {
    const key = `profile:${user.id}`
    const saved = (await kv.get(key)) as Profile | null
    const metadata = user.app_metadata
    const staffRole = metadata?.role
    const denied = () =>
      errorResponse(c, "This account cannot access the selected portal.", 403)

    if (isStaffRole(staffRole)) {
      if (
        (saved && saved.role !== staffRole) ||
        (loginPortal && loginPortal !== staffRole)
      )
        return denied()
      if (!saved && !loginPortal) return errorResponse(c, "Unauthorized.", 401)

      const name =
        typeof metadata.name === "string" ? sanitizeText(metadata.name) : ""
      if (!name || name.length > 100)
        return errorResponse(
          c,
          "A staff name must be configured by an administrator.",
          403,
        )
      const identifier =
        (typeof metadata.identifier === "string" &&
          sanitizeText(metadata.identifier)) || user.id
      const club =
        staffRole === "volunteer" &&
        typeof metadata.club === "string" &&
        allowedClubs.has(metadata.club)
          ? metadata.club
          : null
      const profile: Profile = {
        ...saved,
        id: user.id,
        role: staffRole,
        name,
        email: user.email ?? "",
        identifier,
        club,
      }
      if (
        !saved ||
        saved.name !== name ||
        saved.identifier !== identifier ||
        saved.club !== club ||
        saved.email !== profile.email
      ) {
        await kv.set(key, profile)
      }
      return profile
    }

    if (isStaffRole(saved?.role) || isStaffRole(loginPortal)) return denied()
    return saved ?? (loginPortal ? denied() : errorResponse(c, "Unauthorized.", 401))
  }

  function isTransientAuthError(error: { status?: number } | null) {
    return error !== null && (error.status === 0 || (error.status ?? 0) >= 500)
  }

  async function requireRole(
    c: any,
    allowedRoles: PortalRole[],
  ): Promise<Profile | Response> {
    const token = c.req.header("Authorization")?.replace(/^Bearer\s+/i, "")
    if (!token) return errorResponse(c, "Unauthorized.", 401)
    const { data, error } = await admin().auth.getUser(token)
    if (isTransientAuthError(error)) throw error
    if (error || !data.user) return errorResponse(c, "Unauthorized.", 401)
    const profile = await resolveProfile(c, data.user)
    if (profile instanceof Response) return profile
    if (!allowedRoles.includes(profile.role)) {
      return errorResponse(
        c,
        "You do not have permission to access this resource.",
        403,
      )
    }
    return profile
  }

  function validatePostStoragePaths(post: any, ownerId: string) {
    const attachmentPaths = post.attachmentPaths ?? []
    const heroPath = post.heroPath ?? ""
    if (
      !Array.isArray(attachmentPaths) ||
      attachmentPaths.length > maxPostAttachments ||
      attachmentPaths.some(
        (path: unknown) => !isValidPostAttachmentPath(path, ownerId),
      ) ||
      (heroPath !== "" && !isValidPostAttachmentPath(heroPath, ownerId)) ||
      (heroPath !== "" && !attachmentPaths.includes(heroPath))
    ) {
      throw new InvalidPostStoragePathError(
        "Post attachments contain an invalid storage path.",
      )
    }
    return {
      attachmentPaths: attachmentPaths as string[],
      heroPath: heroPath as string,
    }
  }

  async function validatePostAttachmentRecords(
    attachmentPaths: string[],
    ownerId: string,
    postId?: string,
  ) {
    const records = await Promise.all(
      attachmentPaths.map((path) => kv.get(`post-upload:${path}`)),
    )
    if (
      records.some(
        (record: any, index: number) =>
          !record ||
          record.ownerId !== ownerId ||
          record.path !== attachmentPaths[index] ||
          (postId !== undefined && record.postId !== postId) ||
          !postAttachmentTypes.has(record.type) ||
          !Number.isInteger(record.size) ||
          record.size < 0 ||
          record.size > maxPostAttachmentSize,
      )
    ) {
      throw new ValidationError()
    }
  }

  async function removePostUploads(attachmentPaths: string[], ownerId: string) {
    if (attachmentPaths.length === 0) return true
    if (
      attachmentPaths.some((path) => !isValidPostAttachmentPath(path, ownerId))
    ) {
      return false
    }
    const { error } = await admin()
      .storage.from(attachmentBucket)
      .remove(attachmentPaths)
    if (error) return false
    await kv.mdel(attachmentPaths.map((path) => `post-upload:${path}`))
    return true
  }

  async function getLegacyPostAttachmentPaths(
    post: any,
    author: Profile,
  ): Promise<string[] | null> {
    if (
      author.role === "student" ||
      post.authorId !== author.id ||
      !Array.isArray(post.attachmentPaths) ||
      post.attachmentPaths.length > maxPostAttachments ||
      !post.attachmentPaths.some(isLegacyPostAttachmentPath)
    ) {
      return null
    }
    const paths = new Set<string>(
      post.attachmentPaths.filter((path: unknown) => typeof path === "string"),
    )
    if (typeof post.heroPath === "string" && post.heroPath) paths.add(post.heroPath)
    const records = await kv.mget([...paths].map((path) => `post-upload:${path}`))
    if (records.length > 0) return null
    // Only flat, author-owned legacy attachment keys may be removed.
    return [
      ...new Set<string>(
        post.attachmentPaths.filter((path: unknown) =>
          canRemoveLegacyPostAttachment(path, author.id),
        ),
      ),
    ]
  }

  async function enforceRateLimit(key: string, limit: number, windowMs: number) {
    const { data, error } = await admin().rpc("consume_rate_limit", {
      p_key: key,
      p_limit: limit,
      p_window_seconds: Math.ceil(windowMs / 1000),
    })
    if (error) throw new Error("Rate limiter unavailable")
    return data === true
  }

  async function rateLimitKey(scope: string, c: any, userId?: string) {
    const address =
      c.req.header("cf-connecting-ip") ??
      c.req.header("x-real-ip") ??
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
      "unknown"
    const subject = userId ? `user:${userId}` : `ip:${address}`
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(`${scope}:${address}:${subject}`),
    )
    return `${scope}:${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")}`
  }

  async function broadcastChange(scope: "posts") {
    try {
      const client = admin()
      const channel = client.channel("campusconnect-updates")
      await channel.send({
        type: "broadcast",
        event: "data-changed",
        payload: { scope },
      })
      await client.removeChannel(channel)
    } catch (error) {
      console.log("Realtime broadcast error:", error)
    }
  }

  async function withSignedHero(post: any, viewer: Profile) {
    const ownerId = String(post.authorId ?? "")
    const { attachmentPaths, heroPath } = validatePostStoragePaths(post, ownerId)
    await validatePostAttachmentRecords(attachmentPaths, ownerId, String(post.id))
    const {
      attachmentPaths: _rawAttachmentPaths,
      heroPath: _rawHeroPath,
      heroImage: _clientHeroImage,
      ...safePost
    } = post
    let heroImage = ""
    if (heroPath) {
      const { data, error } = await admin()
        .storage.from(attachmentBucket)
        .createSignedUrl(heroPath, 60 * 60)
      heroImage = error ? "" : data.signedUrl
    }
    return post.authorId === viewer.id
      ? { ...safePost, attachmentPaths, heroPath, heroImage }
      : { ...safePost, heroImage }
  }

  async function readablePost(post: any, viewer: Profile) {
    try {
      return await withSignedHero(post, viewer)
    } catch (error) {
      if (
        !(error instanceof InvalidPostStoragePathError) &&
        !(error instanceof ValidationError)
      ) throw error
      if ((await getLegacyPostAttachmentPaths(post, viewer)) === null) return null
      const {
        attachmentPaths: _attachmentPaths,
        heroPath: _heroPath,
        heroImage: _heroImage,
        links: _links,
        ...safePost
      } = post
      return {
        ...safePost,
        legacy: true,
        attachmentCount: 0,
        heroImage: "",
        links: [],
      }
    }
  }

  async function projectVisiblePosts(posts: any[], viewer: Profile) {
    return (await Promise.all(
      filterPostsForViewer(posts, viewer).map((post) => readablePost(post, viewer)),
    )).filter((post) => post !== null)
  }

  async function withSignedProfile(profile: Profile) {
    const signedProfile = { ...profile, photoUrl: "", resumeUrl: "" }
    const storage = admin().storage.from(attachmentBucket)
    if (isValidProfileAssetPath(profile.photoPath, profile.id, "photo")) {
      const { data } = await storage.createSignedUrl(profile.photoPath, 60 * 60)
      signedProfile.photoUrl = data?.signedUrl ?? ""
    }
    if (isValidProfileAssetPath(profile.resumePath, profile.id, "resume")) {
      const { data } = await storage.createSignedUrl(profile.resumePath, 60 * 60)
      signedProfile.resumeUrl = data?.signedUrl ?? ""
    }
    return signedProfile
  }

  app.get(`${route}/health`, (c) =>
    c.json({ status: "ok", service: serviceName }),
  )

  app.post(`${route}/auth/register`, async (c) => {
    try {
      const body = await c.req.json<Record<string, any>>()
      const name = sanitizeText(body.name)
      const rollNumber = sanitizeText(body.rollNumber).toUpperCase()
      const section = sanitizeText(body.section).toUpperCase()
      const year = sanitizeText(body.year)
      const branch = sanitizeText(body.branch).toUpperCase()
      const email = sanitizeText(body.email).toLowerCase()
      const password = String(body.password ?? "")
      if (
        !(await enforceRateLimit(
          await rateLimitKey("register", c),
          5,
          60 * 60 * 1000,
        ))
      ) {
        return errorResponse(
          c,
          "Too many registration attempts. Please try again later.",
          429,
        )
      }
      if (
        !name ||
        name.length > 100 ||
        !rollNumber ||
        rollNumber.length > 50 ||
        !email ||
        email.length > 254 ||
        !password ||
        !allowedClassSections.has(section) ||
        !allowedYears.has(year) ||
        !allowedBranches.has(branch)
      ) {
        return errorResponse(
          c,
          "Complete all required student registration fields.",
        )
      }
      assertSafeLinks(name)
      if (password.length < 8)
        return errorResponse(c, "Password must contain at least 8 characters.")
      const allowedDomains = (env.get("ALLOWED_STUDENT_EMAIL_DOMAINS") ?? "")
        .split(",")
        .map((domain) => domain.trim().toLowerCase())
        .filter(Boolean)
      const emailDomain = email.split("@")[1] ?? ""
      if (allowedDomains.length > 0 && !allowedDomains.includes(emailDomain)) {
        return errorResponse(c, "Use an approved university email address.", 400)
      }
      const { data, error } = await publicClient().auth.signUp({
        email,
        password,
        options: { data: { name, role: "student" } },
      })
      if (
        error?.message.toLowerCase().includes("already") ||
        error?.message.toLowerCase().includes("registered")
      ) {
        return errorResponse(
          c,
          "An account already exists for this email address or roll number.",
          409,
        )
      }
      if (error || !data.user)
        return errorResponse(c, "Unable to create student account.")
      const profile: Profile = {
        id: data.user.id,
        role: "student",
        name,
        email,
        identifier: email,
        rollNumber,
        section,
        year,
        branch,
      }
      const { error: identityError } = await admin().from("students").insert({
        user_id: profile.id,
        roll_number: rollNumber,
        email,
      })
      if (identityError) {
        await admin().auth.admin.deleteUser(profile.id)
        if (identityError.code === "23505") {
          return errorResponse(
            c,
            "An account already exists for this email address or roll number.",
            409,
          )
        }
        throw new Error("Identity persistence failed")
      }
      await kv.set(`profile:${profile.id}`, profile)
      return c.json({ profile }, 201)
    } catch (error) {
      if (error instanceof ValidationError)
        return errorResponse(c, "Registration data is invalid.", 400)
      console.log("Student registration error")
      return errorResponse(c, "Unable to create student account.", 500)
    }
  })

  app.post(`${route}/auth/login`, async (c) => {
    try {
      const body = await c.req.json<Record<string, any>>()
      const role = body.role as PortalRole
      const identifier = String(body.identifier ?? "")
        .trim()
        .toLowerCase()
      const password = String(body.password ?? "")
      if (
        !["student", "faculty", "volunteer"].includes(role) ||
        !identifier ||
        !password
      ) {
        return errorResponse(c, "Enter your account ID and password.")
      }
      const loginWindowMs = 15 * 60 * 1000
      const tooManyAttempts = () =>
        errorResponse(
          c,
          "Too many sign-in attempts. Please try again later.",
          429,
        )
      if (
        !(await enforceRateLimit(
          await rateLimitKey("login-ip", c),
          300,
          loginWindowMs,
        ))
      ) {
        return tooManyAttempts()
      }
      let email = identifier
      if (role !== "student") {
        const identity = await kv.get(`identity:${role}:${identifier}`)
        email =
          identity?.email ??
          (identifier.includes("@")
            ? identifier
            : `${identifier}@campusconnect.local`)
      }
      if (
        !(await enforceRateLimit(
          await rateLimitKey("login-account-ip", c, email.trim().toLowerCase()),
          10,
          loginWindowMs,
        ))
      ) {
        return tooManyAttempts()
      }
      const { data, error } = await publicClient().auth.signInWithPassword({
        email,
        password,
      })
      if (error || !data.session || !data.user)
        return errorResponse(c, "The supplied credentials are incorrect.", 401)
      if (role === "student" && !data.user.email_confirmed_at) {
        return errorResponse(
          c,
          "Verify your email address before signing in.",
          403,
        )
      }
      const profile = await resolveProfile(c, data.user, role)
      if (profile instanceof Response) return profile
      if (profile.role !== role)
        return errorResponse(
          c,
          "This account cannot access the selected portal.",
          403,
        )
      return c.json({
        profile: await withSignedProfile(profile),
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
      })
    } catch (error) {
      console.log("Login error:", error)
      return errorResponse(c, "Unable to sign in.", 500)
    }
  })

  app.post(`${route}/auth/forgot-password`, async (c) => {
    try {
      const { email, redirectTo } = await c.req.json<Record<string, any>>()
      const normalizedEmail = String(email ?? "")
        .trim()
        .toLowerCase()
      if (!normalizedEmail)
        return errorResponse(c, "Enter your student email address.")
      if (
        !(await enforceRateLimit(
          await rateLimitKey("password-reset", c),
          5,
          60 * 60 * 1000,
        ))
      ) {
        return errorResponse(
          c,
          "Too many reset requests. Please try again later.",
          429,
        )
      }
      const redirectUrl = String(redirectTo ?? "")
      await publicClient().auth.resetPasswordForEmail(
        normalizedEmail,
        redirectUrl.startsWith("https://") ||
          redirectUrl.startsWith("http://localhost")
          ? { redirectTo: redirectUrl }
          : undefined,
      )
      return c.json({ success: true })
    } catch {
      return errorResponse(c, "Unable to request a password reset.", 500)
    }
  })

  app.post(`${route}/auth/reset-password`, async (c) => {
    try {
      const { password } = await c.req.json<Record<string, any>>()
      if (String(password ?? "").length < 8)
        return errorResponse(c, "Password must contain at least 8 characters.")
      const authorization = await requireRole(c, [
        "student",
        "faculty",
        "volunteer",
      ])
      if (authorization instanceof Response) return authorization
      const { error: updateError } = await admin().auth.admin.updateUserById(
        authorization.id,
        { password: String(password) },
      )
      if (updateError)
        return errorResponse(c, "Unable to update your password.", 400)
      return c.json({ success: true })
    } catch {
      return errorResponse(c, "Unable to update your password.", 500)
    }
  })

  app.post(`${route}/auth/refresh`, async (c) => {
    try {
      const { refreshToken } = await c.req.json<Record<string, any>>()
      if (typeof refreshToken !== "string" || !refreshToken) {
        return errorResponse(c, "Your session has expired.", 401)
      }
      const { data, error } = await publicClient().auth.refreshSession({
        refresh_token: refreshToken,
      })
      if (error || !data.session || !data.user) {
        const status = isTransientAuthError(error) ? 500 : 401
        return errorResponse(
          c,
          status === 401
            ? "Your session has expired."
            : "Unable to refresh session.",
          status,
        )
      }
      const profile = await resolveProfile(c, data.user)
      if (profile instanceof Response) return profile
      return c.json({
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
      })
    } catch {
      return errorResponse(c, "Unable to refresh session.", 500)
    }
  })

  app.get(`${route}/auth/me`, async (c) => {
    const authorization = await requireRole(c, [
      "student",
      "faculty",
      "volunteer",
    ])
    if (authorization instanceof Response) return authorization
    return c.json({ profile: await withSignedProfile(authorization) })
  })

  app.put(`${route}/auth/profile`, async (c) => {
    try {
      const authorization = await requireRole(c, ["student"])
      if (authorization instanceof Response) return authorization
      const profile = authorization
      const body = await c.req.json<Record<string, any>>()
      const name = sanitizeText(body.name)
      const bio = sanitizeText(body.bio)
      const mobile = sanitizeText(body.mobile)
      const personalEmail = sanitizeText(body.personalEmail).toLowerCase()
      const githubUrl = sanitizeText(body.githubUrl)
      const linkedinUrl = sanitizeText(body.linkedinUrl)
      if (
        !["campus", "private"].includes(body.profileVisibility) ||
        typeof body.profileNotifications !== "boolean"
      ) {
        throw new ValidationError()
      }
      const profileVisibility = body.profileVisibility as "campus" | "private"
      const profileNotifications = body.profileNotifications
      if (!name || name.length > 100) {
        throw new ValidationError()
      }
      if (mobile && !/^\+?[0-9\s()-]{7,20}$/.test(mobile)) {
        throw new ValidationError()
      }
      if (
        personalEmail &&
        (personalEmail.length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(personalEmail))
      ) {
        throw new ValidationError()
      }
      if (bio.length > 500) throw new ValidationError()
      ;[name, bio, mobile, personalEmail].forEach(assertSafeLinks)
      const isAllowedProfileUrl = (value: string, hostname: string) => {
        if (!value) return true
        if (value.length > 300) return false
        try {
          const url = new URL(value)
          return (
            (url.protocol === "http:" || url.protocol === "https:") &&
            (url.hostname === hostname || url.hostname.endsWith(`.${hostname}`))
          )
        } catch {
          return false
        }
      }
      if (
        !isAllowedProfileUrl(githubUrl, "github.com") ||
        !isAllowedProfileUrl(linkedinUrl, "linkedin.com")
      ) {
        throw new ValidationError()
      }
      const technicalSkills = parseTextList(body.technicalSkills, 30)
      const interests = parseTextList(body.interests, 30)
      const domains = parseTextList(body.domains, 30)
      const currentProjects = parseTextList(body.currentProjects, 20)
      const pastProjects = parseTextList(body.pastProjects, 30)
      const teammateProjects = parseTextList(body.teammateProjects, 20)
      const hackathons = parseTextList(body.hackathons, 30)
      const certifications = parseTextList(body.certifications, 30)
      const awards = parseTextList(body.awards, 30)
      const clubs = parseTextList(body.clubs, 20)
      const volunteerClubs = parseTextList(body.volunteerClubs, 20)
      const registeredEvents = parseTextList(body.registeredEvents, 50)
      const attendedEvents = parseTextList(body.attendedEvents, 100)
      if (
        clubs.some((club) => !allowedClubs.has(club)) ||
        volunteerClubs.some(
          (club) => !allowedClubs.has(club) || !clubs.includes(club),
        )
      ) {
        throw new ValidationError()
      }
      const updatedProfile: Profile = preserveProtectedStudentIdentity(profile, {
        name,
        bio,
        mobile,
        personalEmail,
        githubUrl,
        linkedinUrl,
        technicalSkills,
        interests,
        domains,
        currentProjects,
        pastProjects,
        teammateProjects,
        hackathons,
        certifications,
        awards,
        clubs,
        volunteerClubs,
        registeredEvents,
        attendedEvents,
        profileVisibility,
        profileNotifications,
      })
      const { error } = await admin().auth.admin.updateUserById(profile.id, {
        user_metadata: { name, role: profile.role },
      })
      if (error) return errorResponse(c, "Unable to update your profile.", 400)
      await kv.set(`profile:${profile.id}`, updatedProfile)
      return c.json({ profile: await withSignedProfile(updatedProfile) })
    } catch (error) {
      if (error instanceof ValidationError)
        return errorResponse(c, "Profile data is invalid.", 400)
      console.log("Profile update error")
      return errorResponse(c, "Unable to update your profile.", 500)
    }
  })

  app.post(`${route}/auth/profile/assets/:kind`, async (c) => {
    try {
      const authorization = await requireRole(c, ["student"])
      if (authorization instanceof Response) return authorization
      const profile = authorization
      const kind = c.req.param("kind")
      if (kind !== "photo" && kind !== "resume")
        return errorResponse(c, "Choose a valid profile file type.")
      const form = await c.req.formData()
      const file = form.get("file")
      if (!(file instanceof File))
        return errorResponse(c, "Choose a file to upload.")
      const isPhoto = kind === "photo"
      const maxSize = isPhoto ? 5 * 1024 * 1024 : 10 * 1024 * 1024
      let inspectedFile: InspectedUpload
      try {
        inspectedFile = await inspectUpload(
          file,
          isPhoto ? profilePhotoTypes : profileResumeTypes,
          maxSize,
        )
      } catch {
        return errorResponse(
          c,
          isPhoto
            ? "Upload a JPG, PNG, or WebP photo no larger than 5 MB."
            : "Upload a PDF or DOCX resume no larger than 10 MB.",
        )
      }
      const client = admin()
      const originalName = sanitizeText(file.name).slice(0, 255)
      const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "-")
      const path = `profiles/${profile.id}/${kind}-${crypto.randomUUID()}-${safeName}`
      const { error: uploadError } = await client.storage
        .from(attachmentBucket)
        .upload(path, file, {
          contentType: inspectedFile.contentType,
          upsert: false,
        })
      if (uploadError)
        return errorResponse(c, "Unable to upload this profile file.", 500)
      const previousPath = isPhoto ? profile.photoPath : profile.resumePath
      if (
        isValidProfileAssetPath(
          previousPath,
          profile.id,
          isPhoto ? "photo" : "resume",
        )
      ) {
        const { error: removeError } = await client.storage
          .from(attachmentBucket)
          .remove([previousPath])
        if (removeError) console.log("Profile asset cleanup error:", removeError)
      }
      const updatedProfile: Profile = isPhoto
        ? { ...profile, photoPath: path }
        : { ...profile, resumePath: path, resumeName: originalName }
      await kv.set(`profile:${profile.id}`, updatedProfile)
      return c.json({ profile: await withSignedProfile(updatedProfile) }, 201)
    } catch (error) {
      console.log("Profile asset upload error")
      return errorResponse(c, "Unable to upload this profile file.", 500)
    }
  })

  app.get(`${route}/group-finder/subgroups`, async (c) => {
    const authorization = await requireRole(c, ["student"])
    if (authorization instanceof Response) return authorization
    const profile = authorization
    const parentGroup = String(c.req.query("parent") ?? "").trim()
    if (!groupFinderParents.has(parentGroup))
      return errorResponse(c, "Choose a valid parent group.")
    const client = admin()
    const { data: teams, error } = await client
      .from("campusconnect_group_teams")
      .select("*")
      .eq("parent_group", parentGroup)
      .order("created_at", { ascending: false })
    if (error) return errorResponse(c, "Unable to load teams.", 500)
    const teamIds = (teams ?? []).map((team) => team.id)
    const { data: members } = teamIds.length
      ? await client
          .from("campusconnect_group_members")
          .select("team_id")
          .in("team_id", teamIds)
      : { data: [] }
    const { data: requests } = teamIds.length
      ? await client
          .from("campusconnect_group_join_requests")
          .select("id,team_id,status")
          .eq("requester_id", profile.id)
          .in("team_id", teamIds)
      : { data: [] }
    const subgroups = await Promise.all(
      (teams ?? []).map(async (team) => {
        const leader = (await kv.get(
          `profile:${team.team_leader_id}`,
        )) as Profile | null
        return {
          id: team.id,
          parentGroup: team.parent_group,
          teamName: team.team_name,
          teamLeadName:
            leader?.profileVisibility === "private" &&
            team.team_leader_id !== profile.id
              ? "Private student"
              : team.team_lead_name,
          requirements: team.requirements,
          size: team.capacity,
          memberCount: (members ?? []).filter(
            (member) => member.team_id === team.id,
          ).length,
          remarks: team.remarks,
          creatorId: team.team_leader_id,
          createdAt: team.created_at,
          request:
            (requests ?? []).find((request) => request.team_id === team.id) ??
            null,
        }
      }),
    )
    return c.json({ subgroups })
  })

  app.post(`${route}/group-finder/subgroups`, async (c) => {
    try {
      const authorization = await requireRole(c, ["student"])
      if (authorization instanceof Response) return authorization
      const profile = authorization
      if (
        !(await enforceRateLimit(
          await rateLimitKey("group-create", c, profile.id),
          20,
          24 * 60 * 60 * 1000,
        ))
      ) {
        return errorResponse(
          c,
          "You have created too many teams today. Please try again later.",
          429,
        )
      }
      const body = await c.req.json<Record<string, any>>()
      const parentGroup = sanitizeText(body.parentGroup)
      const teamName = sanitizeText(body.teamName)
      const teamLeadName = sanitizeText(profile.name)
      const requirements = sanitizeText(body.requirements)
      const size = Number(body.size)
      const remarks = sanitizeText(body.remarks)
      if (!groupFinderParents.has(parentGroup)) throw new ValidationError()
      if (
        !teamName ||
        teamName.length > 100 ||
        !teamLeadName ||
        teamLeadName.length > 100
      ) {
        throw new ValidationError()
      }
      if (!requirements || requirements.length > 1_000) {
        throw new ValidationError()
      }
      if (!Number.isInteger(size) || size < 2 || size > 20)
        throw new ValidationError()
      if (remarks.length > 500) throw new ValidationError()
      ;[teamName, teamLeadName, requirements, remarks].forEach(assertSafeLinks)
      const client = admin()
      const { data: team, error } = await client
        .from("campusconnect_group_teams")
        .insert({
          parent_group: parentGroup,
          team_name: teamName,
          team_leader_id: profile.id,
          team_lead_name: teamLeadName,
          requirements,
          capacity: size,
          remarks,
        })
        .select("*")
        .single()
      if (error || !team) throw new Error("Team creation failed")
      const { error: memberError } = await client
        .from("campusconnect_group_members")
        .insert({ team_id: team.id, user_id: profile.id })
      if (memberError) {
        await client.from("campusconnect_group_teams").delete().eq("id", team.id)
        throw new Error("Team membership creation failed")
      }
      const subgroup = {
        id: team.id,
        parentGroup,
        teamName,
        teamLeadName,
        requirements,
        size,
        memberCount: 1,
        remarks,
        creatorId: profile.id,
        createdAt: team.created_at,
        request: null,
      }
      return c.json({ subgroup }, 201)
    } catch (error) {
      if (error instanceof ValidationError)
        return errorResponse(c, "Team data is invalid.", 400)
      console.log("Group Finder team creation error")
      return errorResponse(c, "Unable to create this team.", 500)
    }
  })

  type MessageRow = {
    id: string
    sender_id: string
    body: string
    created_at: string
  }

  function dailyClient() {
    const key = env.get("DAILY_API_KEY")
    return key ? createDailyClient(key, dailyFetch) : null
  }

  async function deleteRevokedRooms(teamId?: string) {
    const daily = dailyClient()
    if (!daily) return
    try {
      let query = admin()
        .from("campusconnect_team_calls")
        .select("room_name")
        .not("closed_at", "is", null)
        .is("deleted_at", null)
        .gt("expires_at", new Date().toISOString())
      if (teamId) query = query.eq("team_id", teamId)
      const { data, error } = await query.limit(12)
      if (error) return
      await Promise.allSettled((data ?? []).map(async ({ room_name }) => {
        await daily.remove(room_name)
        await admin().from("campusconnect_team_calls")
          .update({ deleted_at: new Date().toISOString() })
          .eq("room_name", room_name)
          .not("closed_at", "is", null)
      }))
    } catch {
      // Revoked rooms stay queued for another attempt; no tokens can be issued.
    }
  }

  async function getCall(teamId: string, userId: string, mode?: "voice" | "video") {
    const { data, error } = await admin().rpc("campusconnect_get_or_start_call", {
      p_team_id: teamId,
      p_user_id: userId,
      p_room_name: mode ? crypto.randomUUID() : null,
      p_mode: mode ?? null,
    })
    return {
      error,
      room: (data?.room ?? null) as DailyRoom | null,
      owner: data?.is_owner === true,
    }
  }

  async function discardRevokedRoom(room: DailyRoom, daily: ReturnType<typeof createDailyClient>) {
    try {
      // A room can finish provisioning after an earlier DELETE returned 404.
      await daily.remove(room.room_name)
    } catch {
      await admin().from("campusconnect_team_calls").update({ deleted_at: null })
        .eq("room_name", room.room_name).not("closed_at", "is", null)
    }
  }

  function messageForViewer(
    row: MessageRow,
    viewer: Profile,
    sender?: Profile | null,
  ) {
    const own = row.sender_id === viewer.id
    return {
      id: row.id,
      body: row.body,
      createdAt: row.created_at,
      own,
      senderName: own
        ? "You"
        : sender?.profileVisibility === "private"
          ? "Private student"
          : sender?.name ?? "Teammate",
    }
  }

  app.get(`${route}/group-finder/subgroups/:id/messages`, async (c) => {
    c.header("Cache-Control", "no-store")
    const viewer = await requireRole(c, ["student"])
    if (viewer instanceof Response) return viewer
    const teamId = c.req.param("id")
    const before = c.req.query("before") ?? null
    if (
      !messageIdPattern.test(teamId) ||
      (before !== null && !messageIdPattern.test(before))
    )
      return errorResponse(c, "Invalid conversation request.", 400)
    const { data, error } = await admin().rpc("campusconnect_list_team_messages", {
      p_team_id: teamId,
      p_user_id: viewer.id,
      p_before: before,
    })
    if (error) {
      return error.code === "42501"
        ? errorResponse(c, "Only team members can open this conversation.", 403)
        : errorResponse(c, "Unable to load team messages.", 500)
    }
    const rows = (data ?? []) as MessageRow[]
    const page = rows.slice(0, messagePageSize)
    const senderIds = [...new Set(page.map((row) => row.sender_id))]
    const senders = new Map<string, Profile | null>(
      await Promise.all(
        senderIds
          .filter((id) => id !== viewer.id)
          .map(async (id) => [id, await kv.get(`profile:${id}`)] as const),
      ),
    )
    return c.json({
      messages: page
        .reverse()
        .map((row) => messageForViewer(row, viewer, senders.get(row.sender_id))),
      nextBefore: rows.length > messagePageSize ? rows[messagePageSize - 1].id : null,
    })
  })

  app.post(`${route}/group-finder/subgroups/:id/messages`, async (c) => {
    const viewer = await requireRole(c, ["student"])
    if (viewer instanceof Response) return viewer
    const teamId = c.req.param("id")
    if (!messageIdPattern.test(teamId))
      return errorResponse(c, "Invalid conversation request.", 400)
    const membership = await admin().rpc("campusconnect_can_chat", {
      p_team_id: teamId,
      p_user_id: viewer.id,
    })
    if (membership.error) return errorResponse(c, "Unable to send your message.", 500)
    if (membership.data !== true)
      return errorResponse(c, "Only team members can send messages.", 403)
    const input = await c.req.json<Record<string, unknown>>().catch(() => null)
    const body = typeof input?.body === "string" ? sanitizeText(input.body) : ""
    if (!body || body.length > 1000)
      return errorResponse(c, "Enter a message between 1 and 1,000 characters.", 400)
    try {
      if (!(await enforceRateLimit(`team-message:${viewer.id}`, 30, 60_000)))
        return errorResponse(c, "Too many messages. Try again in a minute.", 429)
      const { data, error } = await admin().rpc("campusconnect_send_team_message", {
        p_team_id: teamId,
        p_user_id: viewer.id,
        p_body: body,
      })
      if (error?.code === "42501")
        return errorResponse(c, "Only team members can send messages.", 403)
      if (error || !data) throw new Error("Team message write failed")
      return c.json({ message: messageForViewer(data as MessageRow, viewer) }, 201)
    } catch {
      return errorResponse(c, "Unable to send your message.", 500)
    }
  })

  app.get(`${route}/group-finder/subgroups/:id/call`, async (c) => {
    c.header("Cache-Control", "no-store")
    const viewer = await requireRole(c, ["student"])
    if (viewer instanceof Response) return viewer
    const teamId = c.req.param("id")
    if (!messageIdPattern.test(teamId))
      return errorResponse(c, "Invalid team.", 400)
    const { error, room } = await getCall(teamId, viewer.id)
    if (error?.code === "42501")
      return errorResponse(c, "Only team members can join a call.", 403)
    if (error) return errorResponse(c, "Unable to load the team call.", 500)
    await deleteRevokedRooms(teamId)
    return c.json({
      available: Boolean(dailyClient()),
      call: room?.ready ? { mode: room.mode, expiresAt: room.expires_at } : null,
    })
  })

  app.post(`${route}/group-finder/subgroups/:id/call`, async (c) => {
    c.header("Cache-Control", "no-store")
    const viewer = await requireRole(c, ["student"])
    if (viewer instanceof Response) return viewer
    const teamId = c.req.param("id")
    if (!messageIdPattern.test(teamId))
      return errorResponse(c, "Invalid team.", 400)
    const input = await c.req.json<Record<string, unknown>>().catch(() => null)
    const mode = input?.mode
    const daily = dailyClient()
    let provisioned: DailyRoom | null = null
    try {
      let access = await getCall(teamId, viewer.id)
      if (access.error?.code === "42501")
        return errorResponse(c, "Only team members can join a call.", 403)
      if (access.error) throw new Error("Call check failed")
      if (mode !== undefined && mode !== "voice" && mode !== "video")
        return errorResponse(c, "Choose a voice or video call.", 400)
      if (!daily) return errorResponse(c, "Team calling is not configured yet.", 503)
      if (!input) return errorResponse(c, "Invalid call request.", 400)
      if (!(await enforceRateLimit(`team-call:${viewer.id}`, 12, 60_000)))
        return errorResponse(c, "Too many call requests. Try again in a minute.", 429)
      await deleteRevokedRooms()
      if (!access.room && mode) access = await getCall(teamId, viewer.id, mode)
      if (access.error?.code === "42501")
        return errorResponse(c, "Only team members can join a call.", 403)
      if (access.error) throw new Error("Call reservation failed")
      const room = access.room
      if (!room) return errorResponse(c, "This call is no longer active.", 409)
      provisioned = room
      const url = await daily.ensureRoom(room)
      const confirmed = await getCall(teamId, viewer.id)
      if (confirmed.error && confirmed.error.code !== "42501")
        throw new Error("Call confirmation failed")
      if (confirmed.room?.room_name !== room.room_name) {
        await discardRevokedRoom(room, daily)
        return errorResponse(c, "Your access to this call ended.", 403)
      }
      const token = await daily.token(room, viewer, confirmed.owner)
      const final = await getCall(teamId, viewer.id)
      if (final.error && final.error.code !== "42501")
        throw new Error("Call confirmation failed")
      if (final.room?.room_name !== room.room_name || final.owner !== confirmed.owner) {
        if (final.room?.room_name !== room.room_name)
          await discardRevokedRoom(room, daily)
        return errorResponse(c, "Your access to this call ended.", 403)
      }
      if (!final.room.ready) {
        const { data, error } = await admin().from("campusconnect_team_calls")
          .update({ ready: true }).eq("room_name", room.room_name)
          .is("closed_at", null).select("room_name").maybeSingle()
        if (error) throw new Error("Call activation failed")
        if (!data) {
          await discardRevokedRoom(room, daily)
          return errorResponse(c, "This call has ended.", 409)
        }
      }
      return c.json({ url, token, mode: room.mode, expiresAt: room.expires_at })
    } catch {
      if (provisioned) await deleteRevokedRooms(teamId)
      return errorResponse(c, "Unable to connect to the team call. Try again.", 502)
    }
  })

  app.delete(`${route}/group-finder/subgroups/:id/call`, async (c) => {
    const viewer = await requireRole(c, ["student"])
    if (viewer instanceof Response) return viewer
    const teamId = c.req.param("id")
    if (!messageIdPattern.test(teamId)) return errorResponse(c, "Invalid team.", 400)
    const { error, room, owner } = await getCall(teamId, viewer.id)
    if (error && error.code !== "42501")
      return errorResponse(c, "Unable to end the team call.", 500)
    if (!owner) return errorResponse(c, "Only the team leader can end the call.", 403)
    if (room) {
      const { error: closeError } = await admin().from("campusconnect_team_calls")
        .update({ closed_at: new Date().toISOString() })
        .eq("room_name", room.room_name).is("closed_at", null)
      if (closeError) return errorResponse(c, "Unable to end the team call.", 500)
    }
    await deleteRevokedRooms(teamId)
    return c.json({ success: true })
  })

  app.delete(`${route}/group-finder/subgroups/:id/members/:memberId`, async (c) => {
    const viewer = await requireRole(c, ["student"])
    if (viewer instanceof Response) return viewer
    const teamId = c.req.param("id")
    const memberId = c.req.param("memberId")
    if (!messageIdPattern.test(teamId) || !messageIdPattern.test(memberId))
      return errorResponse(c, "Invalid team or member.", 400)
    const { error } = await admin().rpc("campusconnect_remove_team_member", {
      p_team_id: teamId, p_leader_id: viewer.id, p_member_id: memberId,
    })
    if (error?.code === "42501")
      return errorResponse(c, "Only the team leader can remove a teammate.", 403)
    if (error) return errorResponse(c, "Unable to remove this teammate.", 500)
    await deleteRevokedRooms(teamId)
    return c.json({ success: true })
  })

  app.get(`${route}/group-finder/join-requests`, async (c) => {
    const authorization = await requireRole(c, ["student"])
    if (authorization instanceof Response) return authorization
    const profile = authorization
    const client = admin()
    const { data: teams, error: teamError } = await client
      .from("campusconnect_group_teams")
      .select("id,parent_group,team_name")
      .eq("team_leader_id", profile.id)
    if (teamError) return errorResponse(c, "Unable to load join requests.", 500)
    const teamIds = (teams ?? []).map((team) => team.id)
    if (teamIds.length === 0) return c.json({ requests: [] })
    const { data: rows, error } = await client
      .from("campusconnect_group_join_requests")
      .select("*")
      .in("team_id", teamIds)
      .order("updated_at", { ascending: false })
    if (error) return errorResponse(c, "Unable to load join requests.", 500)
    const requests = await Promise.all(
      (rows ?? []).map(async (request) => {
        const requester = (await kv.get(
          `profile:${request.requester_id}`,
        )) as Profile | null
        const team = teams?.find((item) => item.id === request.team_id)
        return {
          id: request.id,
          subgroupId: request.team_id,
          parentGroup: team?.parent_group ?? "",
          teamName: team?.team_name ?? "",
          teamLeaderId: profile.id,
          requesterId: request.requester_id,
          requesterName:
            requester?.profileVisibility === "private"
              ? "Private student"
              : (requester?.name ?? "Student"),
          status: request.status,
          createdAt: request.created_at,
          updatedAt: request.updated_at,
        }
      }),
    )
    return c.json({ requests })
  })

  app.get(`${route}/group-finder/join-requests/mine`, async (c) => {
    const authorization = await requireRole(c, ["student"])
    if (authorization instanceof Response) return authorization
    const { data, error } = await admin()
      .from("campusconnect_group_join_requests")
      .select("id,team_id,status,created_at,updated_at")
      .eq("requester_id", authorization.id)
    return error
      ? errorResponse(c, "Unable to load join requests.", 500)
      : c.json({ requests: data ?? [] })
  })

  app.post(`${route}/group-finder/subgroups/:id/join-requests`, async (c) => {
    try {
      const authorization = await requireRole(c, ["student"])
      if (authorization instanceof Response) return authorization
      const profile = authorization
      const requestedSubgroupId = sanitizeText(c.req.param("id"))
      if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          requestedSubgroupId,
        )
      ) {
        throw new ValidationError()
      }
      if (
        !(await enforceRateLimit(
          await rateLimitKey("join-request", c, profile.id),
          30,
          60 * 60 * 1000,
        ))
      ) {
        return errorResponse(
          c,
          "Too many join requests. Please try again later.",
          429,
        )
      }
      const client = admin()
      const { data: request, error } = await client.rpc(
        "campusconnect_request_to_join",
        {
          p_team_id: requestedSubgroupId,
          p_requester_id: profile.id,
        },
      )
      if (error)
        return errorResponse(
          c,
          error.message.includes("TEAM_FULL")
            ? "This team is full."
            : "Unable to send this join request.",
          400,
        )
      const { data: team } = await client
        .from("campusconnect_group_teams")
        .select("id,parent_group,team_name,team_leader_id")
        .eq("id", requestedSubgroupId)
        .single()
      const leader = team
        ? (await kv.get(`profile:${team.team_leader_id}`)) as Profile | null
        : null
      if (team && leader?.profileNotifications !== false) {
        await client.from("campusconnect_notifications").insert({
          user_id: team.team_leader_id,
          type: "group_join_requested",
          data: {
            requestId: request.id,
            teamId: team.id,
            teamName: team.team_name,
            requesterName:
              profile.profileVisibility === "private"
                ? "Private student"
                : profile.name,
          },
        })
      }
      const joinRequest = {
        ...request,
        subgroupId: request.team_id,
        status: request.status,
      }
      return c.json({ joinRequest }, 201)
    } catch (error) {
      if (error instanceof ValidationError)
        return errorResponse(c, "Join request data is invalid.", 400)
      console.log("Group join request error")
      return errorResponse(c, "Unable to send this join request.", 500)
    }
  })

  app.put(`${route}/group-finder/join-requests/:id`, async (c) => {
    const authorization = await requireRole(c, ["student"])
    if (authorization instanceof Response) return authorization
    const decision = sanitizeText((await c.req.json<Record<string, any>>()).status)
    const { data: request, error } = await admin().rpc(
      "campusconnect_respond_join_request",
      {
        p_request_id: c.req.param("id"),
        p_leader_id: authorization.id,
        p_decision: decision,
      },
    )
    if (error)
      return errorResponse(
        c,
        error.message.includes("TEAM_FULL")
          ? "This team is full."
          : "Unable to update this request.",
        400,
      )
    if (decision === "declined") await deleteRevokedRooms(request.team_id)
    const requester = (await kv.get(
      `profile:${request.requester_id}`,
    )) as Profile | null
    if (requester?.profileNotifications !== false) {
      await admin()
        .from("campusconnect_notifications")
        .insert({
          user_id: request.requester_id,
          type:
            decision === "accepted"
              ? "group_join_accepted"
              : "group_join_declined",
          data: { requestId: request.id, teamId: request.team_id },
        })
    }
    return c.json({ request })
  })

  app.post(`${route}/group-finder/join-requests/:id/cancel`, async (c) => {
    const authorization = await requireRole(c, ["student"])
    if (authorization instanceof Response) return authorization
    const { data, error } = await admin().rpc(
      "campusconnect_cancel_join_request",
      {
        p_request_id: c.req.param("id"),
        p_requester_id: authorization.id,
      },
    )
    if (error) return errorResponse(c, "Unable to cancel this request.", 400)
    const { data: team } = await admin()
      .from("campusconnect_group_teams")
      .select("team_leader_id")
      .eq("id", data.team_id)
      .single()
    const leader = team
      ? (await kv.get(`profile:${team.team_leader_id}`)) as Profile | null
      : null
    if (team && leader?.profileNotifications !== false) {
      await admin()
        .from("campusconnect_notifications")
        .insert({
          user_id: team.team_leader_id,
          type: "group_join_cancelled",
          data: { requestId: data.id, teamId: data.team_id },
        })
    }
    return c.json({ request: data })
  })

  app.put(`${route}/group-finder/subgroups/:id`, async (c) => {
    const authorization = await requireRole(c, ["student"])
    if (authorization instanceof Response) return authorization
    const body = await c.req.json<Record<string, any>>()
    const teamName = sanitizeText(body.teamName)
    const requirements = sanitizeText(body.requirements)
    const remarks = sanitizeText(body.remarks)
    const size = Number(body.size)
    if (
      !teamName ||
      teamName.length > 100 ||
      !requirements ||
      requirements.length > 1000 ||
      remarks.length > 500 ||
      !Number.isInteger(size) ||
      size < 2 ||
      size > 20
    ) {
      return errorResponse(c, "Team data is invalid.", 400)
    }
    const { error } = await admin().rpc("campusconnect_update_team", {
      p_team_id: c.req.param("id"),
      p_leader_id: authorization.id,
      p_team_name: teamName,
      p_requirements: requirements,
      p_capacity: size,
      p_remarks: remarks,
    })
    if (error) {
      return errorResponse(
        c,
        error.message.includes("CAPACITY_BELOW_MEMBERS")
          ? "Team size cannot be below the current member count."
          : "Only the team leader can edit this team.",
        error.message.includes("CAPACITY") ? 400 : 403,
      )
    }
    await deleteRevokedRooms(c.req.param("id"))
    return c.json({ success: true })
  })

  app.delete(`${route}/group-finder/subgroups/:id`, async (c) => {
    const authorization = await requireRole(c, ["student"])
    if (authorization instanceof Response) return authorization
    const { data, error } = await admin()
      .from("campusconnect_group_teams")
      .delete()
      .eq("id", c.req.param("id"))
      .eq("team_leader_id", authorization.id)
      .select("id")
      .maybeSingle()
    if (error || !data)
      return errorResponse(c, "Only the team leader can delete this team.", 403)
    await deleteRevokedRooms(data.id)
    return c.json({ success: true })
  })

  app.get(`${route}/group-finder/saved`, async (c) => {
    const authorization = await requireRole(c, ["student"])
    if (authorization instanceof Response) return authorization
    const { data: saved, error } = await admin()
      .from("campusconnect_saved_teams")
      .select("team_id")
      .eq("user_id", authorization.id)
    if (error) return errorResponse(c, "Unable to load saved teams.", 500)
    const ids = (saved ?? []).map((item) => item.team_id)
    if (!ids.length) return c.json({ subgroups: [] })
    const { data: teams } = await admin()
      .from("campusconnect_group_teams")
      .select("*")
      .in("id", ids)
    const subgroups = await Promise.all(
      (teams ?? []).map(async (team) => {
        const leader = (await kv.get(
          `profile:${team.team_leader_id}`,
        )) as Profile | null
        return {
          id: team.id,
          parentGroup: team.parent_group,
          teamName: team.team_name,
          teamLeadName:
            leader?.profileVisibility === "private" &&
            team.team_leader_id !== authorization.id
              ? "Private student"
              : team.team_lead_name,
          requirements: team.requirements,
          size: team.capacity,
          remarks: team.remarks,
          creatorId: team.team_leader_id,
          createdAt: team.created_at,
        }
      }),
    )
    return c.json({ subgroups })
  })

  app.post(`${route}/group-finder/subgroups/:id/save`, async (c) => {
    const authorization = await requireRole(c, ["student"])
    if (authorization instanceof Response) return authorization
    const { error } = await admin()
      .from("campusconnect_saved_teams")
      .upsert({ user_id: authorization.id, team_id: c.req.param("id") })
    return error
      ? errorResponse(c, "Unable to save this team.", 400)
      : c.json({ success: true })
  })

  app.delete(`${route}/group-finder/subgroups/:id/save`, async (c) => {
    const authorization = await requireRole(c, ["student"])
    if (authorization instanceof Response) return authorization
    await admin()
      .from("campusconnect_saved_teams")
      .delete()
      .eq("user_id", authorization.id)
      .eq("team_id", c.req.param("id"))
    return c.json({ success: true })
  })

  app.get(`${route}/profiles/:id`, async (c) => {
    const authorization = await requireRole(c, [
      "student",
      "faculty",
      "volunteer",
    ])
    if (authorization instanceof Response) return authorization
    const requested = (await kv.get(
      `profile:${c.req.param("id")}`,
    )) as Profile | null
    if (!requested) return errorResponse(c, "Profile not found.", 404)
    if (
      requested.id !== authorization.id &&
      requested.profileVisibility === "private"
    ) {
      return errorResponse(c, "This profile is private.", 403)
    }
    const {
      email: _email,
      identifier: _identifier,
      rollNumber: _rollNumber,
      mobile: _mobile,
      personalEmail: _personalEmail,
      resumePath: _resumePath,
      resumeUrl: _resumeUrl,
      resumeName: _resumeName,
      photoPath: _photoPath,
      ...publicProfile
    } = requested
    return c.json({
      profile:
        requested.id === authorization.id
          ? await withSignedProfile(requested)
          : publicProfile,
    })
  })

  app.get(`${route}/notifications`, async (c) => {
    const authorization = await requireRole(c, [
      "student",
      "faculty",
      "volunteer",
    ])
    if (authorization instanceof Response) return authorization
    const { data, error } = await admin()
      .from("campusconnect_notifications")
      .select("id,type,data,read_at,created_at")
      .eq("user_id", authorization.id)
      .order("created_at", { ascending: false })
      .limit(50)
    return error
      ? errorResponse(c, "Unable to load notifications.", 500)
      : c.json({ notifications: data ?? [] })
  })

  app.post(`${route}/notifications/read`, async (c) => {
    const authorization = await requireRole(c, [
      "student",
      "faculty",
      "volunteer",
    ])
    if (authorization instanceof Response) return authorization
    const { ids } = await c.req.json<Record<string, any>>()
    if (!Array.isArray(ids) || ids.length > 50)
      return errorResponse(c, "Notification data is invalid.", 400)
    let query = admin()
      .from("campusconnect_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", authorization.id)
    query = ids.length > 0 ? query.in("id", ids) : query.is("read_at", null)
    await query
    return c.json({ success: true })
  })

  app.get(`${route}/posts`, async (c) => {
    const authorization = await requireRole(c, [
      "student",
      "faculty",
      "volunteer",
    ])
    if (authorization instanceof Response) return authorization
    try {
      const posts = await kv.getByPrefix("post:")
      const visiblePosts = await projectVisiblePosts(posts, authorization)
      visiblePosts.sort((a, b) =>
        String(b.updatedAt).localeCompare(String(a.updatedAt)),
      )
      return c.json({ posts: visiblePosts })
    } catch (error) {
      if (
        error instanceof InvalidPostStoragePathError ||
        error instanceof ValidationError
      ) {
        return errorResponse(c, "Unable to load posts.", 400)
      }
      console.log("Post read error")
      return errorResponse(c, "Unable to load posts.", 500)
    }
  })

  app.get(`${route}/posts/saved`, async (c) => {
    const viewer = await requireRole(c, ["student", "faculty", "volunteer"])
    if (viewer instanceof Response) return viewer
    c.header("Cache-Control", "no-store")
    try {
      const keys: string[] = []
      const pageSize = 200
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await admin()
          .from("campusconnect_saved_posts")
          .select("post_key")
          .eq("user_id", viewer.id)
          .order("saved_at", { ascending: false })
          .order("post_key")
          .range(offset, offset + pageSize - 1)
        if (error) throw error
        if (!data?.length) break
        keys.push(...data.map((row) => row.post_key))
        if (data.length < pageSize) break
      }
      const savedPosts = new Map()
      for (let offset = 0; offset < keys.length; offset += pageSize) {
        const posts = (await kv.mget(keys.slice(offset, offset + pageSize))).filter(Boolean)
        for (const post of await projectVisiblePosts(posts, viewer))
          savedPosts.set(`post:${post.id}`, post)
      }
      return c.json({ posts: keys.flatMap((key) => savedPosts.has(key) ? [savedPosts.get(key)] : []) })
    } catch {
      return errorResponse(c, "Unable to load saved posts.", 500)
    }
  })

  app.post(`${route}/posts/:id/save`, async (c) => {
    const viewer = await requireRole(c, ["student", "faculty", "volunteer"])
    if (viewer instanceof Response) return viewer
    const id = c.req.param("id")
    if (!/^[a-z0-9_-]{1,128}$/i.test(id))
      return errorResponse(c, "Invalid post.", 400)
    try {
      const postKey = `post:${id}`
      const post = await kv.get(postKey)
      if (!post || !(await projectVisiblePosts([post], viewer)).length)
        return errorResponse(c, "You cannot save this post.", 403)
      const { error } = await admin()
        .from("campusconnect_saved_posts")
        .upsert({ user_id: viewer.id, post_key: postKey }, {
          onConflict: "user_id,post_key",
          ignoreDuplicates: true,
        })
      if (error?.code === "23503")
        return errorResponse(c, "You cannot save this post.", 403)
      if (error) throw error
      return c.json({ success: true })
    } catch {
      return errorResponse(c, "Unable to save this post.", 500)
    }
  })

  app.delete(`${route}/posts/:id/save`, async (c) => {
    const viewer = await requireRole(c, ["student", "faculty", "volunteer"])
    if (viewer instanceof Response) return viewer
    const id = c.req.param("id")
    if (!/^[a-z0-9_-]{1,128}$/i.test(id))
      return errorResponse(c, "Invalid post.", 400)
    const { error } = await admin()
      .from("campusconnect_saved_posts")
      .delete()
      .eq("user_id", viewer.id)
      .eq("post_key", `post:${id}`)
    return error
      ? errorResponse(c, "Unable to remove this saved post.", 500)
      : c.json({ success: true })
  })

  app.put(`${route}/posts/:id`, async (c) => {
    const authorization = await requireRole(c, [
      "student",
      "faculty",
      "volunteer",
    ])
    if (authorization instanceof Response) return authorization
    const profile = authorization
    if (profile.role === "volunteer" && !profile.club)
      return errorResponse(
        c,
        "A valid club assignment is required to publish posts.",
        403,
      )
    let newAttachmentPaths: string[] = []
    try {
      if (
        !(await enforceRateLimit(
          await rateLimitKey("post-write", c, profile.id),
          30,
          60 * 60 * 1000,
        ))
      ) {
        return errorResponse(
          c,
          "Too many post updates. Please try again later.",
          429,
        )
      }
      const id = sanitizeText(c.req.param("id"))
      if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          id,
        )
      ) {
        throw new ValidationError()
      }
      const existingPost = await kv.get(`post:${id}`)
      if (profile.role === "student" && existingPost) {
        return errorResponse(
          c,
          "Students can only create new Sports posts.",
          403,
        )
      }
      const body = await c.req.json<Record<string, any>>()
      if (
        profile.role === "volunteer" &&
        ((body.club != null && body.club !== profile.club) ||
          (existingPost && existingPost.club !== profile.club))
      ) {
        return errorResponse(
          c,
          "You can only publish for your assigned club.",
          403,
        )
      }
      const existingPaths = existingPost
        ? validatePostStoragePaths(existingPost, profile.id)
        : { attachmentPaths: [], heroPath: "" }
      const title = sanitizeText(body.title)
      const description = sanitizeText(body.description)
      assertSafeLinks(title)

      if (
        !Array.isArray(body.sections) ||
        body.sections.length === 0 ||
        body.sections.length > 4
      ) {
        throw new ValidationError()
      }
      const sections: string[] = [
        ...new Set<string>(
          (body.sections as unknown[]).map((section: unknown) => {
            if (typeof section !== "string") throw new ValidationError()
            return sanitizeText(section)
          }),
        ),
      ]
      if (
        profile.role === "student" &&
        (!canPublishPostSections("student", sections) || sanitizeText(body.club))
      ) {
        return errorResponse(c, "Students can only publish in Sports.", 403)
      }
      const targetYears = parseTargetArray(
        body.targetYears,
        allowedYears,
        allowedYears.size,
      )
      const isBeyond = sections.includes("Beyond Campus")
      const categoryInput =
        body.beyondCategory === undefined
          ? isBeyond
            ? (existingPost?.beyondCategory ?? "")
            : ""
          : body.beyondCategory
      if (categoryInput !== "" && (!isBeyond || !isBeyondCategory(categoryInput))) {
        throw new ValidationError()
      }
      const targetBranches = parseTargetArray(
        body.targetBranches,
        allowedBranches,
        allowedBranches.size,
      )
      const targetClassSections = parseTargetArray(
        body.targetClassSections,
        allowedClassSections,
        allowedClassSections.size,
      )
      const eventDate = parseIsoDate(body.eventDate)
      const club = profile.role === "volunteer" ? profile.club : null
      if (profile.role !== "volunteer" && sanitizeText(body.club)) {
        throw new ValidationError()
      }

      const attachmentPaths =
        body.attachmentPaths === undefined
          ? existingPaths.attachmentPaths
          : body.attachmentPaths
      const heroPath =
        body.heroPath === undefined ? existingPaths.heroPath : body.heroPath
      let links: string[]
      try {
        links = enforcePostWritePolicy({
          actor: profile,
          existingPost,
          title,
          description,
          sections,
          attachmentPaths,
          heroPath,
        }).links
      } catch (error) {
        if (error instanceof SecurityPolicyError && error.code === "NOT_OWNER") {
          return errorResponse(
            c,
            "Only the original creator can edit this post.",
            403,
          )
        }
        throw new ValidationError()
      }
      validatePostStoragePaths({ attachmentPaths, heroPath }, profile.id)
      await validatePostAttachmentRecords(attachmentPaths, profile.id, id)
      newAttachmentPaths = attachmentPaths.filter(
        (path: string) => !existingPaths.attachmentPaths.includes(path),
      )
      const suppliedAttachmentCount =
        body.attachmentCount === undefined
          ? attachmentPaths.length
          : Number(body.attachmentCount)
      if (
        !Number.isInteger(suppliedAttachmentCount) ||
        suppliedAttachmentCount < 0 ||
        suppliedAttachmentCount > maxPostAttachments ||
        suppliedAttachmentCount !== attachmentPaths.length
      ) {
        throw new ValidationError()
      }

      const authorName = sanitizeText(existingPost?.authorName ?? profile.name)
      if (!authorName || authorName.length > 100) throw new ValidationError()
      const post = {
        id,
        title,
        description,
        sections,
        authorId: profile.id,
        beyondCategory: categoryInput,
        authorName,
        authorRole: profile.role,
        attachmentCount: attachmentPaths.length,
        attachmentPaths,
        eventDate,
        heroPath,
        links,
        club,
        targetYears,
        targetBranches,
        targetClassSections,
        createdAt: existingPost?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      const removedPaths = existingPaths.attachmentPaths.filter(
        (path: string) => !post.attachmentPaths.includes(path),
      )
      if (removedPaths.length > 0) {
        await validatePostAttachmentRecords(removedPaths, profile.id, id)
      }
      await kv.set(`post:${id}`, post)
      newAttachmentPaths = []
      if (removedPaths.length > 0) {
        if (!(await removePostUploads(removedPaths, profile.id)))
          console.log("Replaced attachment cleanup error")
      }
      await broadcastChange("posts")
      return c.json({ post: await withSignedHero(post, profile) })
    } catch (error) {
      if (newAttachmentPaths.length > 0)
        await removePostUploads(newAttachmentPaths, profile.id)
      if (
        error instanceof ValidationError ||
        error instanceof InvalidPostStoragePathError
      ) {
        return errorResponse(c, "Post data is invalid.", 400)
      }
      console.log("Post write error")
      return errorResponse(c, "Unable to save this post.", 500)
    }
  })

  app.delete(`${route}/posts/:id`, async (c) => {
    const authorization = await requireRole(c, ["faculty", "volunteer"])
    if (authorization instanceof Response) return authorization
    const profile = authorization
    const id = c.req.param("id")
    const post = await kv.get(`post:${id}`)
    if (!post) return errorResponse(c, "Post not found.", 404)
    if (
      profile.role === "volunteer" &&
      (!profile.club || post.club !== profile.club)
    )
      return errorResponse(
        c,
        "You can only delete posts for your assigned club.",
        403,
      )
    try {
      requirePostOwner(post, profile.id)
    } catch {
      return errorResponse(
        c,
        "Only the original creator can delete this post.",
        403,
      )
    }
    try {
      try {
        const { attachmentPaths } = validatePostStoragePaths(post, profile.id)
        await validatePostAttachmentRecords(attachmentPaths, profile.id, id)
        if (!(await removePostUploads(attachmentPaths, profile.id))) {
          return errorResponse(c, "Unable to delete this post.", 500)
        }
      } catch (error) {
        if (
          !(error instanceof InvalidPostStoragePathError) &&
          !(error instanceof ValidationError)
        ) {
          throw error
        }
        const legacyPaths = await getLegacyPostAttachmentPaths(post, profile)
        if (legacyPaths === null)
          return errorResponse(c, "Post data is invalid.", 400)
        if (legacyPaths.length > 0) {
          const { error: storageError } = await admin()
            .storage.from(attachmentBucket)
            .remove(legacyPaths)
          if (storageError)
            return errorResponse(c, "Unable to delete this post.", 500)
        }
      }
      await kv.del(`post:${id}`)
      await broadcastChange("posts")
      return c.json({ success: true })
    } catch (error) {
      console.log("Post delete error")
      return errorResponse(c, "Unable to delete this post.", 500)
    }
  })

  app.post(`${route}/uploads`, async (c) => {
    const authorization = await requireRole(c, [
      "student",
      "faculty",
      "volunteer",
    ])
    if (authorization instanceof Response) return authorization
    const profile = authorization
    if (
      !(await enforceRateLimit(
        await rateLimitKey("upload", c, profile.id),
        20,
        60 * 60 * 1000,
      ))
    ) {
      return errorResponse(c, "Too many uploads. Please try again later.", 429)
    }
    const form = await c.req.formData()
    const postId = sanitizeText(form.get("postId"))
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        postId,
      )
    ) {
      return errorResponse(c, "Upload data is invalid.", 400)
    }
    const files = form
      .getAll("files")
      .filter((item): item is File => item instanceof File)
    if (files.length === 0)
      return errorResponse(c, "Choose at least one file to upload.")
    if (files.length > maxPostAttachments)
      return errorResponse(c, "Upload data is invalid.", 400)
    let inspectedFiles: InspectedUpload[]
    try {
      inspectedFiles = await Promise.all(
        files.map((file) =>
          inspectUpload(file, postAttachmentTypes, maxPostAttachmentSize),
        ),
      )
    } catch {
      return errorResponse(
        c,
        "Each attachment must be a supported image or document no larger than 10 MB.",
      )
    }
    const client = admin()
    const uploads = []
    const uploadedPaths: string[] = []
    for (const [index, file] of files.entries()) {
      const inspectedFile = inspectedFiles[index]
      const originalName = sanitizeText(file.name).slice(0, 255)
      const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "-")
      const path = `${postAttachmentPrefix(profile.id)}${postId}/${crypto.randomUUID()}-${safeName}`
      const { error } = await client.storage
        .from(attachmentBucket)
        .upload(path, file, {
          contentType: inspectedFile.contentType,
          upsert: false,
        })
      if (error) {
        await removePostUploads(uploadedPaths, profile.id)
        return errorResponse(c, "Unable to upload attachments.", 500)
      }
      uploadedPaths.push(path)
      try {
        await kv.set(`post-upload:${path}`, {
          ownerId: profile.id,
          postId,
          path,
          type: inspectedFile.contentType,
          size: inspectedFile.size,
          createdAt: new Date().toISOString(),
        })
      } catch {
        await removePostUploads(uploadedPaths, profile.id)
        return errorResponse(c, "Unable to upload attachments.", 500)
      }
      await validatePostAttachmentRecords([path], profile.id, postId)
      const { data, error: signedUrlError } = await client.storage
        .from(attachmentBucket)
        .createSignedUrl(path, 60 * 60)
      if (signedUrlError) {
        await removePostUploads(uploadedPaths, profile.id)
        return errorResponse(c, "Unable to upload attachments.", 500)
      }
      uploads.push({
        name: originalName,
        type: inspectedFile.contentType,
        url: data.signedUrl,
        path,
      })
    }
    return c.json({ uploads }, 201)
  })

  app.post(`${route}/uploads/cleanup`, async (c) => {
    const authorization = await requireRole(c, [
      "student",
      "faculty",
      "volunteer",
    ])
    if (authorization instanceof Response) return authorization
    const profile = authorization
    try {
      const { paths } = await c.req.json<Record<string, any>>()
      const { attachmentPaths } = validatePostStoragePaths(
        { attachmentPaths: paths, heroPath: "" },
        profile.id,
      )
      await validatePostAttachmentRecords(attachmentPaths, profile.id)
      const posts = await kv.getByPrefix("post:")
      const referencedPaths = new Set(
        posts
          .filter(
            (post) =>
              post.authorId === profile.id && Array.isArray(post.attachmentPaths),
          )
          .flatMap((post) => post.attachmentPaths),
      )
      const unreferencedPaths = attachmentPaths.filter(
        (path) => !referencedPaths.has(path),
      )
      if (!(await removePostUploads(unreferencedPaths, profile.id))) {
        return errorResponse(c, "Unable to clean up attachments.", 500)
      }
      return c.json({ success: true })
    } catch (error) {
      if (
        error instanceof InvalidPostStoragePathError ||
        error instanceof ValidationError
      ) {
        return errorResponse(c, "Upload cleanup data is invalid.", 400)
      }
      console.log("Upload cleanup error")
      return errorResponse(c, "Unable to clean up attachments.", 500)
    }
  })

  return app
}
