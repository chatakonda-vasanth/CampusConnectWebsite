import assert from "node:assert/strict"
import test from "node:test"
import {
  createApp,
  type AppDependencies,
} from "../supabase/functions/server/app.ts"

const route = "/make-server-706caf0e"
const postId = "00000000-0000-4000-8000-000000000001"
const otherId = "00000000-0000-4000-8000-000000000002"
const allowedOrigin = "https://campus.example"
const academicFields = {
  rollNumber: "NU24CS1042",
  email: "student@example.test",
  identifier: "student@example.test",
  section: "A",
  year: "2nd year",
  branch: "CSE",
}
const samplePost = {
  title: "Campus event",
  description: "Bring your campus ID",
  sections: ["Official"],
}

function fixture() {
  const rows = new Map<string, unknown>()
  const kv: AppDependencies["kv"] = {
    get: async (key) => structuredClone(rows.get(key)),
    set: async (key, value) => {
      rows.set(key, structuredClone(value))
    },
    del: async (key) => {
      rows.delete(key)
    },
    mget: async (keys) =>
      keys.filter((key) => rows.has(key)).map((key) => rows.get(key)),
    mset: async (keys, values) => {
      for (const [index, key] of keys.entries()) {
        await kv.set(key, values[index])
      }
    },
    mdel: async (keys) => {
      for (const key of keys) await kv.del(key)
    },
    getByPrefix: async (prefix) =>
      [...rows]
        .filter(([key]) => key.startsWith(prefix))
        .map(([, value]) => structuredClone(value)),
  }

  const student = {
    ...academicFields,
    id: "student",
    role: "student",
    name: "Student",
  }
  const profiles = [
    student,
    { id: "faculty", role: "faculty", name: "Faculty" },
    { id: "other-faculty", role: "faculty", name: "Other faculty" },
    { id: "volunteer", role: "volunteer", name: "Volunteer" },
    // An authenticated profile outside the three allowed portal roles.
    { id: "observer", role: "observer", name: "Observer" },
  ]
  const tokens = new Map<string, string>()
  for (const profile of profiles) {
    rows.set(`profile:${profile.id}`, profile)
    tokens.set(`test-token:${profile.id}`, profile.id)
  }

  const signed: string[] = []
  const removed: string[] = []
  const updates: {
    id: string
    attributes: unknown
  }[] = []
  const admin = {
    auth: {
      async getUser(token: string) {
        const id = tokens.get(token)
        return id
          ? { data: { user: { id } }, error: null }
          : { data: { user: null }, error: { status: 401 } }
      },
      admin: {
        async updateUserById(id: string, attributes: unknown) {
          updates.push({ id, attributes })
          return { error: null }
        },
      },
    },
    storage: {
      from(bucket: string) {
        assert.equal(bucket, "make-706caf0e-attachments")
        return {
          async createSignedUrl(path: string) {
            signed.push(path)
            const signedUrl = `https://storage.example.test/${path}`
            return { data: { signedUrl }, error: null }
          },
          async remove(paths: string[]) {
            removed.push(...paths)
            return { error: null }
          },
        }
      },
    },
    async rpc(name: string) {
      assert.equal(name, "consume_rate_limit")
      return { data: true, error: null }
    },
    from(table: string) {
      assert.equal(table, "campusconnect_notifications")
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        limit: async () => ({ data: [], error: null }),
      }
      return query
    },
    channel: () => ({ send: async () => "ok" }),
    removeChannel: async () => "ok",
  }
  const app = createApp({
    kv,
    // Only the SDK methods reached by these requests are faked.
    admin: () => admin as unknown as ReturnType<AppDependencies["admin"]>,
    publicClient: () => {
      throw new Error("Unexpected public Supabase client call")
    },
    env: {
      get: (name) => (name === "ALLOWED_ORIGINS" ? allowedOrigin : undefined),
    },
  })

  async function request(
    method: string,
    path: string,
    user?: string,
    body?: unknown,
    origin?: string,
  ) {
    const headers = new Headers()
    if (user) headers.set("Authorization", `Bearer test-token:${user}`)
    if (origin) headers.set("Origin", origin)
    if (body !== undefined) headers.set("Content-Type", "application/json")
    return app.request(`${route}${path}`, {
      method,
      headers,
      body: JSON.stringify(body),
    })
  }

  async function seedPost(
    id: string,
    authorId: string,
    fields: Record<string, unknown> = {},
  ) {
    await kv.set(`post:${id}`, { ...samplePost, id, authorId, ...fields })
  }

  return { app, kv, request, seedPost, student, signed, removed, updates }
}

const protectedRoutes = [
  ["POST", "/auth/reset-password", "observer", { password: "test-password" }],
  ["GET", "/auth/me", "observer"],
  ["PUT", "/auth/profile", "faculty"],
  ["POST", "/auth/profile/assets/:kind", "faculty"],
  ["GET", "/group-finder/subgroups", "faculty"],
  ["POST", "/group-finder/subgroups", "faculty"],
  ["GET", "/group-finder/join-requests", "faculty"],
  ["GET", "/group-finder/join-requests/mine", "faculty"],
  ["POST", "/group-finder/subgroups/:id/join-requests", "faculty"],
  ["PUT", "/group-finder/join-requests/:id", "faculty"],
  ["POST", "/group-finder/join-requests/:id/cancel", "faculty"],
  ["PUT", "/group-finder/subgroups/:id", "faculty"],
  ["DELETE", "/group-finder/subgroups/:id", "faculty"],
  ["GET", "/group-finder/saved", "faculty"],
  ["POST", "/group-finder/subgroups/:id/save", "faculty"],
  ["DELETE", "/group-finder/subgroups/:id/save", "faculty"],
  ["GET", "/profiles/:id", "observer"],
  ["GET", "/notifications", "observer"],
  ["POST", "/notifications/read", "observer"],
  ["GET", "/posts", "observer"],
  ["PUT", "/posts/:id", "student"],
  ["DELETE", "/posts/:id", "student"],
  ["POST", "/uploads", "student"],
  ["POST", "/uploads/cleanup", "student"],
] as const

test("authorization cases account for every registered endpoint", () => {
  const publicRoutes = [
    "GET /health",
    "POST /auth/register",
    "POST /auth/login",
    "POST /auth/forgot-password",
    "POST /auth/refresh",
  ]
  const registered = fixture()
    .app.routes.filter(({ path }) => path.startsWith(`${route}/`))
    .map(({ method, path }) => `${method} ${path.slice(route.length)}`)
  assert.deepEqual(
    registered.sort(),
    [
      ...publicRoutes,
      ...protectedRoutes.map(([method, path]) => `${method} ${path}`),
    ].sort(),
  )
})

for (const [method, pattern, wrongRole, body] of protectedRoutes) {
  test(`${method} ${pattern} rejects unauthorized callers`, async () => {
    const { request } = fixture()
    const path = pattern.replace(":id", postId).replace(":kind", "photo")
    for (const user of [undefined, "unrecognized-token"]) {
      const response = await request(method, path, user, body)
      assert.equal(response.status, 401)
      assert.deepEqual(await response.json(), { error: "Unauthorized." })
    }
    const response = await request(method, path, wrongRole, body)
    assert.equal(response.status, 403)
    assert.deepEqual(await response.json(), {
      error: "You do not have permission to access this resource.",
    })
  })
}

test("GET /posts applies academic targeting and ownership", async () => {
  const { seedPost, request } = fixture()
  const targeting = {
    targetYears: ["2nd year"],
    targetBranches: ["CSE"],
    targetClassSections: ["A"],
  }
  await seedPost("match", "faculty", targeting)
  await seedPost("wrong-year", "faculty", {
    ...targeting,
    targetYears: ["3rd year"],
  })
  await seedPost("wrong-branch", "faculty", {
    ...targeting,
    targetBranches: ["ECE"],
  })
  await seedPost("wrong-section", "other-faculty", {
    ...targeting,
    targetClassSections: ["B"],
  })
  await seedPost("campus-wide", "other-faculty")
  for (const [user, expected] of [
    ["student", ["campus-wide", "match"]],
    ["faculty", ["match", "wrong-branch", "wrong-year"]],
    ["other-faculty", ["campus-wide", "wrong-section"]],
  ] as const) {
    const response = await request("GET", "/posts", user)
    assert.equal(response.status, 200)
    const { posts } = await response.json()
    assert.deepEqual(posts.map(({ id }: { id: string }) => id).sort(), expected)
  }
})

test("foreign and profile paths cannot be attached, signed, or removed", async () => {
  const { request, kv, seedPost, signed, removed } = fixture()
  const paths = [
    `other-faculty/post-attachments/${otherId}/flyer.png`,
    "profiles/student/photo-avatar.png",
    `faculty/post-attachments/${postId}/mismatched-owner.png`,
  ]
  for (const path of paths) {
    await kv.set(`post-upload:${path}`, {
      ownerId: "other-faculty",
      postId,
      path,
      type: "image/png",
      size: 100,
    })
    const fields = { attachmentPaths: [path], heroPath: path }
    const write = await request("PUT", `/posts/${postId}`, "faculty", {
      ...samplePost,
      ...fields,
    })
    assert.equal(write.status, 400)
    assert.equal(await kv.get(`post:${postId}`), undefined)
    const cleanup = await request("POST", "/uploads/cleanup", "faculty", {
      paths: [path],
    })
    assert.equal(cleanup.status, 400)

    // Seed a bad reference directly, since PUT will not store one.
    await seedPost(postId, "faculty", fields)
    for (const user of ["faculty", "student"]) {
      const response = await request("GET", "/posts", user)
      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), { posts: [] })
    }
    const deletion = await request("DELETE", `/posts/${postId}`, "faculty")
    assert.equal(deletion.status, 400)
    assert.ok(await kv.get(`post:${postId}`))
    await kv.del(`post:${postId}`)
  }
  assert.deepEqual(signed, [])
  assert.deepEqual(removed, [])
})

test("valid recorded attachments can be signed and removed by the author", async () => {
  const { request, kv, seedPost, signed, removed } = fixture()
  const path = `faculty/post-attachments/${postId}/flyer.png`
  await kv.set(`post-upload:${path}`, {
    ownerId: "faculty",
    postId,
    path,
    type: "image/png",
    size: 100,
  })
  await seedPost(postId, "faculty", { attachmentPaths: [path], heroPath: path })
  assert.equal((await request("GET", "/posts", "faculty")).status, 200)
  assert.deepEqual(signed, [path])
  const deletion = await request("DELETE", `/posts/${postId}`, "faculty")
  assert.equal(deletion.status, 200)
  assert.deepEqual(removed, [path])
  assert.equal(await kv.get(`post:${postId}`), undefined)
  assert.equal(await kv.get(`post-upload:${path}`), undefined)
})

test("legacy posts are author-only and only safe old files are cleaned up", async () => {
  const { request, kv, seedPost, signed, removed } = fixture()
  const file = `${otherId}-flyer.png`
  const safe = `faculty/${file}`
  await seedPost(postId, "faculty", {
    attachmentPaths: [
      safe,
      `other-faculty/${file}`,
      `faculty-extra/${file}`,
      `profiles/faculty/${file}`,
      `faculty/../other-faculty/${file}`,
      `faculty/${otherId}-unsafe..png`,
      `faculty/${otherId}-unsafe\\file.png`,
    ],
    heroPath: safe,
    heroImage: "https://storage.example.test/old-signed-url",
    attachmentCount: 7,
  })
  const author = await request("GET", "/posts", "faculty")
  assert.equal(author.status, 200)
  const { posts } = await author.json()
  assert.equal(posts.length, 1)
  assert.equal(posts[0].legacy, true)
  assert.equal(posts[0].heroImage, "")
  assert.equal(posts[0].attachmentCount, 0)
  assert.equal("attachmentPaths" in posts[0], false)
  assert.equal("heroPath" in posts[0], false)
  for (const user of ["student", "other-faculty", "volunteer"]) {
    const response = await request("GET", "/posts", user)
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { posts: [] })
  }
  const deletion = await request("DELETE", `/posts/${postId}`, "faculty")
  assert.equal(deletion.status, 200)
  assert.equal(await kv.get(`post:${postId}`), undefined)
  assert.deepEqual(removed, [safe])
  assert.deepEqual(signed, [])
})

test("volunteers can publish to Clubs but not other sections", async () => {
  const { request, kv } = fixture()
  for (const section of ["Official", "Sports", "Beyond Campus"]) {
    const response = await request("PUT", `/posts/${postId}`, "volunteer", {
      ...samplePost,
      sections: [section],
    })
    assert.equal(response.status, 400, section)
    assert.deepEqual(await response.json(), { error: "Post data is invalid." })
    assert.equal(await kv.get(`post:${postId}`), undefined)
  }
  const clubPost = await request("PUT", `/posts/${postId}`, "volunteer", {
    ...samplePost,
    sections: ["Clubs"],
  })
  assert.equal(clubPost.status, 200)
})

test("student profile edits preserve protected fields", async () => {
  const { request, kv, updates } = fixture()
  const response = await request("PUT", "/auth/profile", "student", {
    name: "Updated Name",
    profileVisibility: "campus",
    profileNotifications: true,
    rollNumber: "DIFFERENT",
    email: "different@example.test",
    identifier: "different",
    section: "B",
    year: "4th year",
    branch: "ECE",
    role: "faculty",
    id: "other-faculty",
  })
  assert.equal(response.status, 200)
  const { profile } = await response.json()
  const stored = await kv.get("profile:student")
  const protectedFields = { ...academicFields, role: "student", id: "student" }
  for (const [key, original] of Object.entries(protectedFields)) {
    assert.equal(profile[key], original, key)
    assert.equal(stored[key], original, key)
  }
  assert.equal(stored.name, "Updated Name")
  assert.equal(updates.length, 1)
  assert.equal(updates[0].id, "student")
  assert.deepEqual(updates[0].attributes, {
    user_metadata: { name: "Updated Name", role: "student" },
  })
})

test("another faculty member cannot edit or delete the author's post", async () => {
  const { seedPost, kv, request } = fixture()
  await seedPost(postId, "faculty")
  const edit = await request("PUT", `/posts/${postId}`, "other-faculty", {
    ...samplePost,
    title: "Unauthorized edit",
  })
  assert.equal(edit.status, 403)
  assert.deepEqual(await edit.json(), {
    error: "Only the original creator can edit this post.",
  })
  const deletion = await request("DELETE", `/posts/${postId}`, "other-faculty")
  assert.equal(deletion.status, 403)
  assert.deepEqual(await deletion.json(), {
    error: "Only the original creator can delete this post.",
  })
  assert.equal((await kv.get(`post:${postId}`)).title, samplePost.title)
})

test("posts reject unsafe schemes but accept ordinary colons", async () => {
  const { request, kv } = fixture()
  const urlAtLimit = `https://example.com/${"a".repeat(280)}`
  for (const description of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "click data:text/html,x",
    "ftp://example.com",
    "file:///etc/passwd",
    "blob:https://example.com/id",
    "vbscript:msgbox(1)",
    "https://",
    `${urlAtLimit}a`,
    Array.from({ length: 11 }, (_, i) => `https://example.com/${i}`).join(" "),
  ]) {
    const response = await request("PUT", `/posts/${postId}`, "faculty", {
      ...samplePost,
      description,
    })
    assert.equal(response.status, 400, description)
    assert.equal(await kv.get(`post:${postId}`), undefined)
  }
  const unsafeTitle = await request("PUT", `/posts/${postId}`, "faculty", {
    ...samplePost,
    title: "javascript:alert(1)",
  })
  assert.equal(unsafeTitle.status, 400)
  const colonText = "Venue:Auditorium Time:10:00 Note:bring ID"
  const accepted = await request("PUT", `/posts/${postId}`, "faculty", {
    ...samplePost,
    title: "Venue:Auditorium",
    description: `${colonText} https://example.com/a,`,
  })
  assert.equal(accepted.status, 200)
  const { post } = await accepted.json()
  assert.deepEqual(post.links, ["https://example.com/a"])
  const boundary = await request("PUT", `/posts/${postId}`, "faculty", {
    ...samplePost,
    description: [
      urlAtLimit,
      ...Array.from({ length: 9 }, (_, i) => `https://example.com/${i}`),
    ].join(" "),
  })
  assert.equal(boundary.status, 200)
  assert.equal((await boundary.json()).post.links.length, 10)
})

test("profile lookup redacts private fields and enforces privacy", async () => {
  const { request, kv, signed } = fixture()
  const other = {
    ...academicFields,
    id: "other-student",
    role: "student",
    name: "Another student",
    mobile: "+15555550100",
    personalEmail: "personal@example.test",
    photoPath: "profiles/other-student/photo-avatar.png",
    resumePath: "profiles/other-student/resume-cv.pdf",
    resumeName: "cv.pdf",
    resumeUrl: "https://storage.example.test/private",
  }
  const profileKey = `profile:${other.id}`
  const path = `/profiles/${other.id}`
  await kv.set(profileKey, { ...other, profileVisibility: "campus" })
  const publicResponse = await request("GET", path, "student")
  assert.equal(publicResponse.status, 200)
  const { profile } = await publicResponse.json()
  assert.equal(profile.id, other.id)
  for (const key of [
    "email",
    "identifier",
    "rollNumber",
    "mobile",
    "personalEmail",
    "photoPath",
    "resumePath",
    "resumeName",
    "resumeUrl",
  ]) {
    assert.equal(key in profile, false, key)
  }
  assert.deepEqual(signed, [])
  await kv.set(profileKey, { ...other, profileVisibility: "private" })
  const privateResponse = await request("GET", path, "student")
  assert.equal(privateResponse.status, 403)
  assert.deepEqual(await privateResponse.json(), {
    error: "This profile is private.",
  })
  const own = await request("GET", "/profiles/student", "student")
  assert.equal(own.status, 200)
  assert.equal((await own.json()).profile.rollNumber, academicFields.rollNumber)
})

test("CORS omits the allow-origin header for unlisted origins", async () => {
  const { request } = fixture()
  const unknownOrigin = "https://other.example"
  const header = "Access-Control-Allow-Origin"
  for (const method of ["GET", "OPTIONS"]) {
    const fromOrigin = (origin: string) =>
      request(method, "/health", undefined, undefined, origin)
    const blocked = await fromOrigin(unknownOrigin)
    assert.equal(blocked.status, method === "GET" ? 200 : 204)
    assert.equal(blocked.headers.get(header), null)
    const allowed = await fromOrigin(allowedOrigin)
    assert.equal(allowed.headers.get(header), allowedOrigin)
  }
})

test("notifications accepts all three portal roles", async () => {
  const { request } = fixture()
  for (const user of ["student", "faculty", "volunteer"]) {
    const response = await request("GET", "/notifications", user)
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { notifications: [] })
  }
})

test("removed section-change endpoints return 404 for authenticated users", async () => {
  const { request } = fixture()
  for (const [method, path, user] of [
    ["POST", "/section-change-requests", "student"],
    ["GET", "/section-change-requests", "faculty"],
    ["PUT", `/section-change-requests/${postId}`, "faculty"],
    ["POST", "/section-change-requests/read", "student"],
  ]) {
    const response = await request(method, path, user)
    assert.equal(response.status, 404, `${method} ${path}`)
  }
})
