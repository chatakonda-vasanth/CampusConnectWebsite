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

type SavedPostRow = {
  user_id: string
  post_key: string
}

type FixtureAuthUser = {
  id: string
  email: string
  email_confirmed_at: string
  app_metadata: Record<string, unknown>
  user_metadata?: Record<string, unknown>
}

type PasswordResetError = {
  status: number
  code: string
  message: string
}

function fixture(enableDaily = false, resetError?: PasswordResetError) {
  const rows = new Map<string, unknown>()
  const loginAttempts = new Map<string, number>()
  const savedPostRows: SavedPostRow[] = []
  const kv: AppDependencies["kv"] = {
    get: async (key) => structuredClone(rows.get(key)),
    set: async (key, value) => {
      rows.set(key, structuredClone(value))
    },
    del: async (key) => {
      rows.delete(key)
      for (let index = savedPostRows.length - 1; index >= 0; index--) {
        if (savedPostRows[index].post_key === key) {
          savedPostRows.splice(index, 1)
        }
      }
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
    { id: "teammate", role: "student", name: "Teammate" },
    { id: "pending", role: "student", name: "Pending student" },
    { id: "outsider", role: "student", name: "Other student" },
    { id: "faculty", role: "faculty", name: "Faculty" },
    { id: "other-faculty", role: "faculty", name: "Other faculty" },
    { id: "volunteer", role: "volunteer", name: "Volunteer" },
    // An authenticated profile outside the three allowed portal roles.
    { id: "observer", role: "observer", name: "Observer" },
  ]
  const tokens = new Map<string, string>()
  const authUsers = new Map<string, FixtureAuthUser>()
  for (const profile of profiles) {
    rows.set(`profile:${profile.id}`, profile)
    tokens.set(`test-token:${profile.id}`, profile.id)
    const app_metadata =
      profile.role === "faculty" || profile.role === "volunteer"
        ? {
            role: profile.role,
            name: profile.name,
            identifier: profile.id,
            club: profile.role === "volunteer" ? "English Club" : undefined,
          }
        : {}
    authUsers.set(profile.id, {
      id: profile.id,
      email: `${profile.id}@vidyamilan.local`,
      email_confirmed_at: "2025-01-01T00:00:00Z",
      app_metadata,
    })
  }

  const signed: string[] = []
  const removed: string[] = []
  const updates: {
    id: string
    attributes: unknown
  }[] = []
  const teamMessages: {
    id: string
    sender_id: string
    body: string
    created_at: string
  }[] = []
  const dailyRequests: {
    path: string
    method: string
    body: Record<string, any> | undefined
  }[] = []
  let call: {
    room_name: string
    mode: string
    capacity: number
    expires_at: string
    ready: boolean
  } | null = null
  let revokedRoom: string | null = null
  let confirmedDeleted = false
  const admin = {
    auth: {
      async getUser(token: string) {
        const id = tokens.get(token)
        const user = id && authUsers.get(id)
        return user
          ? { data: { user }, error: null }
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
    async rpc(name: string, args: Record<string, unknown>) {
      if (name === "consume_rate_limit") {
        const key = String(args.p_key)
        if (!key.startsWith("login-")) return { data: true, error: null }
        assert.equal(args.p_window_seconds, 15 * 60)
        const count = (loginAttempts.get(key) ?? 0) + 1
        loginAttempts.set(key, count)
        return { data: count <= Number(args.p_limit), error: null }
      }
      const member =
        args.p_team_id === postId &&
        ["student", "teammate"].includes(String(args.p_user_id))
      if (name === "campusconnect_can_chat") {
        return { data: member, error: null }
      }
      if (name === "campusconnect_get_or_start_call") {
        if (!member) return { data: null, error: { code: "42501" } }
        if (!call && args.p_room_name) {
          call = {
            room_name: String(args.p_room_name),
            mode: String(args.p_mode),
            capacity: 4,
            expires_at: new Date(Date.now() + 7_200_000).toISOString(),
            ready: false,
          }
        }
        const is_owner = args.p_user_id === "student"
        return { data: { room: call, is_owner }, error: null }
      }
      assert.ok(
        name === "campusconnect_list_team_messages" ||
          name === "campusconnect_send_team_message",
      )
      if (!member) {
        return { data: null, error: { code: "42501" } }
      }
      if (name === "campusconnect_list_team_messages") {
        const rows = [...teamMessages].reverse()
        const cursor = rows.findIndex((row) => row.id === args.p_before)
        const missingCursor = args.p_before && cursor === -1
        const page = missingCursor ? [] : rows.slice(cursor + 1)
        return { data: page.slice(0, 41), error: null }
      }
      const message = {
        id: crypto.randomUUID(),
        sender_id: String(args.p_user_id),
        body: String(args.p_body),
        created_at: new Date().toISOString(),
      }
      teamMessages.push(message)
      return { data: message, error: null }
    },
    from(table: string) {
      if (table === "students") {
        return { insert: async () => ({ error: null }) }
      }
      if (table === "campusconnect_saved_posts") {
        const filters: [keyof SavedPostRow, string][] = []
        const matches = (row: SavedPostRow) =>
          filters.every(([key, value]) => row[key] === value)
        let removing = false
        const query = {
          select: () => query,
          eq(key: keyof SavedPostRow, value: string) {
            filters.push([key, value])
            return query
          },
          order: () => query,
          async range(from: number, to: number) {
            return {
              data: savedPostRows.filter(matches).slice(from, to + 1),
              error: null,
            }
          },
          async upsert(row: SavedPostRow) {
            if (!rows.has(row.post_key)) return { error: { code: "23503" } }
            const sameSave = (item: SavedPostRow) =>
              item.user_id === row.user_id && item.post_key === row.post_key
            const exists = savedPostRows.some(sameSave)
            if (!exists) savedPostRows.unshift(row)
            return { error: null }
          },
          delete() {
            removing = true
            return query
          },
          then(resolve: (result: { error: null }) => unknown) {
            assert.ok(removing)
            for (let index = savedPostRows.length - 1; index >= 0; index--) {
              if (matches(savedPostRows[index])) savedPostRows.splice(index, 1)
            }
            return resolve({ error: null })
          },
        }
        return query
      }
      if (table === "campusconnect_team_calls") {
        const query = {
          select: () => query,
          not: () => query,
          is: () => query,
          gt: () => query,
          eq: () => query,
          update(values: Record<string, unknown>) {
            if (call && values.ready === true) call.ready = true
            if (call && values.closed_at) {
              revokedRoom = call.room_name
              call = null
            }
            if (values.deleted_at) confirmedDeleted = true
            return query
          },
          limit: async () => ({
            data:
              revokedRoom && !confirmedDeleted
                ? [{ room_name: revokedRoom }]
                : [],
            error: null,
          }),
          maybeSingle: async () => ({ data: call, error: null }),
        }
        return query
      }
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
  const publicClient = {
    auth: {
      async resetPasswordForEmail() {
        return { data: {}, error: resetError ?? null }
      },
      async signUp({ email }: { email: string }) {
        return { data: { user: { id: "new-student", email } }, error: null }
      },
      async signInWithPassword({ email }: { email: string }) {
        const user = [...authUsers.values()].find((row) => row.email === email)
        const session = user
          ? {
              access_token: `test-token:${user.id}`,
              refresh_token: `refresh:${user.id}`,
            }
          : null
        return { data: { user, session }, error: null }
      },
    },
  }
  const app = createApp({
    kv,
    // Only the SDK methods reached by these requests are faked.
    admin: () => admin as unknown as ReturnType<AppDependencies["admin"]>,
    publicClient: () =>
      publicClient as unknown as ReturnType<AppDependencies["publicClient"]>,
    env: {
      get(name) {
        if (name === "ALLOWED_ORIGINS") return allowedOrigin
        if (name === "DAILY_API_KEY" && enableDaily) return "server-test-key"
      },
    },
    async dailyFetch(input, init) {
      assert.ok(enableDaily)
      const url = new URL(String(input))
      assert.equal(url.origin, "https://api.daily.co")
      const headers = new Headers(init?.headers)
      assert.equal(headers.get("Authorization"), "Bearer server-test-key")
      const path = url.pathname
      const method = init?.method ?? "GET"
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      dailyRequests.push({ path, method, body })
      if (path === "/v1/meeting-tokens") {
        return Response.json({ token: "meeting-token" })
      }
      if (method === "DELETE") return Response.json({ deleted: true })
      return Response.json({
        privacy: "private",
        url: `https://test.daily.co/${call?.room_name}`,
      })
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

  return {
    app,
    authUsers,
    kv,
    request,
    seedPost,
    student,
    signed,
    removed,
    updates,
    dailyRequests,
  }
}

test("password reset logs only error status and code without changing the response", async (t) => {
  const log = t.mock.method(console, "error", () => {})
  const body = { email: "student@example.test" }
  const error = {
    status: 404,
    code: "user_not_found",
    message: `Could not reset ${body.email}; token: example-reset-token`,
  }
  const failed = await fixture(false, error).request(
    "POST",
    "/auth/forgot-password",
    undefined,
    body,
  )
  const succeeded = await fixture().request(
    "POST",
    "/auth/forgot-password",
    undefined,
    body,
  )
  for (const response of [failed, succeeded]) {
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { success: true })
  }
  assert.deepEqual(
    log.mock.calls.map((call) => call.arguments),
    [[{ status: 404, code: "user_not_found" }]],
  )
})

const registrationInput = {
  name: "New Student",
  rollNumber: "NU24CS1043",
  section: "A",
  year: "2nd year",
  branch: "CSE",
  email: "new-student@example.test",
  password: "test-password",
}

test("JSON write routes reject unknown and oversized fields", async () => {
  const { request, kv, updates } = fixture()
  const cases = [
    {
      method: "POST",
      path: "/auth/register",
      input: registrationInput,
      oversized: { password: "x".repeat(1025) },
      wrongType: { email: ["new-student@example.test"] },
      error: "Registration data is invalid.",
    },
    {
      method: "POST",
      path: "/auth/login",
      input: {
        role: "faculty",
        identifier: "faculty",
        password: "test-password",
      },
      oversized: { identifier: "x".repeat(255) },
      wrongType: { password: 12345678 },
      error: "Enter your account ID and password.",
    },
    {
      method: "PUT",
      path: "/auth/profile",
      user: "student",
      input: {
        name: "Edited Student",
        profileVisibility: "campus",
        profileNotifications: true,
      },
      oversized: { awards: ["x".repeat(161)] },
      wrongType: { profileNotifications: "true" },
      error: "Profile data is invalid.",
    },
    {
      method: "PUT",
      path: `/posts/${postId}`,
      user: "faculty",
      input: samplePost,
      oversized: { description: "x".repeat(10_001) },
      wrongType: { sections: "Official" },
      error: "Post data is invalid.",
    },
  ]
  for (const item of cases) {
    const { method, path, user, input, oversized, wrongType, error } = item
    for (const patch of [{ unexpected: true }, oversized, wrongType]) {
      const response = await request(method, path, user, { ...input, ...patch })
      assert.equal(response.status, 400, path)
      assert.deepEqual(await response.json(), { error }, path)
    }
  }
  assert.equal(await kv.get("profile:new-student"), undefined)
  assert.equal(await kv.get(`post:${postId}`), undefined)
  assert.equal(updates.length, 0)
})

test("registration preserves valid requests and the password minimum message", async () => {
  const { request, kv } = fixture()
  const shortPassword = await request("POST", "/auth/register", undefined, {
    ...registrationInput,
    password: "short",
  })
  assert.equal(shortPassword.status, 400)
  assert.deepEqual(await shortPassword.json(), {
    error: "Password must contain at least 8 characters.",
  })
  const valid = await request(
    "POST",
    "/auth/register",
    undefined,
    registrationInput,
  )
  assert.equal(valid.status, 201)
  const saved = await kv.get("profile:new-student")
  assert.equal(saved.email, registrationInput.email)
  assert.equal(saved.role, "student")
})

test("malformed JSON and oversized JSON bodies return a validation error", async () => {
  const { app } = fixture()
  for (const body of ["{", " ".repeat(512 * 1024) + "{}"]) {
    const response = await app.request(`${route}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    })
    assert.equal(response.status, 400)
    assert.deepEqual(await response.json(), {
      error: "Enter your account ID and password.",
    })
  }
})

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
  ["GET", "/group-finder/subgroups/:id/messages", "faculty"],
  ["POST", "/group-finder/subgroups/:id/messages", "faculty"],
  ["GET", "/group-finder/subgroups/:id/call", "faculty"],
  ["POST", "/group-finder/subgroups/:id/call", "faculty"],
  ["DELETE", "/group-finder/subgroups/:id/call", "faculty"],
  ["DELETE", "/group-finder/subgroups/:id/members/:memberId", "faculty"],
  ["GET", "/group-finder/saved", "faculty"],
  ["POST", "/group-finder/subgroups/:id/save", "faculty"],
  ["DELETE", "/group-finder/subgroups/:id/save", "faculty"],
  ["GET", "/profiles/:id", "observer"],
  ["GET", "/notifications", "observer"],
  ["POST", "/notifications/read", "observer"],
  ["GET", "/posts", "observer"],
  ["GET", "/posts/saved", "observer"],
  ["POST", "/posts/:id/save", "observer"],
  ["DELETE", "/posts/:id/save", "observer"],
  ["PUT", "/posts/:id", "observer"],
  ["DELETE", "/posts/:id", "student"],
  ["POST", "/uploads", "observer"],
  ["POST", "/uploads/cleanup", "observer"],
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
    const path = pattern
      .replace(":id", postId)
      .replace(":kind", "photo")
      .replace(":memberId", otherId)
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

test("saved posts use the same visibility rules as the feed", async () => {
  const { request, seedPost } = fixture()
  await seedPost(postId, "faculty", { targetBranches: ["ECE"] })
  const path = `/posts/${postId}/save`
  const feed = await request("GET", "/posts", "student")
  assert.deepEqual(await feed.json(), { posts: [] })
  const denied = await request("POST", path, "student")
  assert.equal(denied.status, 403)
  assert.equal((await request("POST", path, "other-faculty")).status, 403)

  await seedPost(postId, "faculty", { targetBranches: ["CSE"] })
  assert.equal((await request("POST", path, "student")).status, 200)
  const saved = await request("GET", "/posts/saved", "student")
  assert.equal((await saved.json()).posts[0].id, postId)

  await seedPost(postId, "faculty", { targetBranches: ["ECE"] })
  const hidden = await request("GET", "/posts/saved", "student")
  assert.deepEqual(await hidden.json(), { posts: [] })
})

test("a user can only list or remove their own post saves", async () => {
  const { request, seedPost } = fixture()
  await seedPost(postId, "faculty")
  const path = `/posts/${postId}/save`
  assert.equal((await request("POST", path, "student")).status, 200)
  assert.equal((await request("POST", path, "student")).status, 200)
  const other = await request("GET", "/posts/saved?userId=student", "teammate")
  assert.deepEqual(await other.json(), { posts: [] })
  const body = { userId: "student" }
  const attempt = await request("DELETE", path, "teammate", body)
  assert.equal(attempt.status, 200)
  const owner = await request("GET", "/posts/saved", "student")
  const { posts } = await owner.json()
  const ids = posts.map((post: { id: string }) => post.id)
  assert.deepEqual(ids, [postId])
  assert.equal((await request("DELETE", path, "student")).status, 200)
  const removed = await request("GET", "/posts/saved", "student")
  assert.deepEqual(await removed.json(), { posts: [] })
})

test("deleting a post removes its saves", async () => {
  const { request, seedPost } = fixture()
  await seedPost(postId, "faculty")
  const saved = await request("POST", `/posts/${postId}/save`, "student")
  assert.equal(saved.status, 200)
  const removed = await request("DELETE", `/posts/${postId}`, "faculty")
  assert.equal(removed.status, 200)
  const deleted = await request("GET", "/posts/saved", "student")
  assert.deepEqual(await deleted.json(), { posts: [] })
  await seedPost(postId, "faculty")
  const recreated = await request("GET", "/posts/saved", "student")
  assert.deepEqual(await recreated.json(), { posts: [] })
})

test("team conversations share messages only with accepted teammates", async () => {
  const { request, kv } = fixture()
  const path = `/group-finder/subgroups/${postId}/messages`
  const empty = await request("GET", path, "student")
  assert.equal(empty.status, 200)
  assert.deepEqual(await empty.json(), { messages: [], nextBefore: null })

  const sent = await request("POST", path, "student", {
    body: "  Meet in the library.  ",
    sender_id: "pending",
  })
  assert.equal(sent.status, 201)
  const { message } = await sent.json()
  assert.equal(message.body, "Meet in the library.")
  assert.equal(message.own, true)

  await kv.set("profile:student", {
    id: "student",
    role: "student",
    name: "Student",
    profileVisibility: "private",
  })
  const read = await request("GET", path, "teammate")
  assert.equal(read.status, 200)
  assert.deepEqual(await read.json(), {
    messages: [{ ...message, own: false, senderName: "Private student" }],
    nextBefore: null,
  })

  const reply = await request("POST", path, "teammate", { body: "See you!" })
  assert.equal(reply.status, 201)
  const blockedRead = await request("GET", path, "pending")
  assert.equal(blockedRead.status, 403)
  const blockedWrite = await request("POST", path, "pending", { body: "Hello" })
  assert.equal(blockedWrite.status, 403)
  const otherTeam = `/group-finder/subgroups/${otherId}/messages`
  assert.equal((await request("GET", otherTeam, "student")).status, 403)
  const history = await request("GET", path, "student")
  assert.equal(history.status, 200)
  assert.deepEqual(
    (await history.json()).messages.map(({ body }: { body: string }) => body),
    ["Meet in the library.", "See you!"],
  )
})

test("team messages store and return angle brackets as plain text", async () => {
  const { request } = fixture()
  const path = `/group-finder/subgroups/${postId}/messages`
  const text = "<b>Team meeting</b>\u0000"
  const sent = await request("POST", path, "student", { body: text })
  assert.equal(sent.status, 201)
  assert.equal((await sent.json()).message.body, "<b>Team meeting</b>")
  const read = await request("GET", path, "teammate")
  assert.match(read.headers.get("content-type") ?? "", /application\/json/)
  assert.equal((await read.json()).messages[0].body, "<b>Team meeting</b>")
})

test("only accepted teammates can access or provision the team call", async () => {
  const { request, dailyRequests } = fixture(true)
  const path = `/group-finder/subgroups/${postId}/call`
  for (const user of ["outsider", "pending", "faculty", "volunteer"]) {
    const read = await request("GET", path, user)
    assert.equal(read.status, 403)
    const token = await request("POST", path, user, { mode: "video" })
    assert.equal(token.status, 403)
  }
  const foreign = `/group-finder/subgroups/${otherId}/call`
  const rejected = await request("POST", foreign, "teammate", { mode: "video" })
  assert.equal(rejected.status, 403)
  assert.deepEqual(dailyRequests, [])
})

test("call tokens are room-bound and ownership comes from the team", async () => {
  const { request, dailyRequests } = fixture(true)
  const path = `/group-finder/subgroups/${postId}/call`
  const started = await request("POST", path, "teammate", {
    mode: "voice",
    room_name: "attacker-room",
    user_name: "Impersonator",
    is_owner: true,
  })
  assert.equal(started.status, 200)
  assert.equal(started.headers.get("cache-control"), "no-store")
  const connection = await started.json()
  assert.equal(connection.token, "meeting-token")
  assert.equal(connection.mode, "voice")
  assert.ok(!JSON.stringify(connection).includes("server-test-key"))
  const [room, memberToken] = dailyRequests
  const roomName = room.body?.name
  assert.match(roomName, /^[0-9a-f-]{36}$/)
  assert.notEqual(roomName, postId)
  assert.equal(room.body?.privacy, "private")
  assert.equal(room.body?.properties.max_participants, 4)
  assert.equal(room.body?.properties.enable_recording, null)
  assert.ok(room.body?.properties.exp - Date.now() / 1000 > 7_195)
  const properties = memberToken.body?.properties
  assert.equal(properties.room_name, roomName)
  assert.equal(properties.user_name, "Teammate")
  assert.equal(properties.is_owner, false)
  assert.deepEqual(properties.permissions, { canSend: ["audio"] })
  assert.ok(properties.exp - Date.now() / 1000 <= 900)
  assert.ok(properties.exp - Date.now() / 1000 > 895)
  const joined = await request("POST", path, "student", {})
  assert.equal(joined.status, 200)
  assert.equal(dailyRequests.at(-1)?.body?.properties.is_owner, true)
  const unauthorizedEnd = await request("DELETE", path, "teammate")
  assert.equal(unauthorizedEnd.status, 403)
  const ended = await request("DELETE", path, "student")
  assert.equal(ended.status, 200)
  const last = dailyRequests.at(-1)
  assert.equal(last?.method, "DELETE")
  assert.equal(last?.path, `/v1/rooms/${roomName}`)
  const expired = await request("POST", path, "teammate", {})
  assert.equal(expired.status, 409)
})

test("video calls allow video and appear in the team call status", async () => {
  const { request, dailyRequests } = fixture(true)
  const path = `/group-finder/subgroups/${postId}/call`
  const started = await request("POST", path, "student", { mode: "video" })
  assert.equal(started.status, 200)
  const { expiresAt } = await started.json()
  assert.equal(dailyRequests[0].body?.properties.start_video_off, false)
  assert.equal(dailyRequests[1].body?.properties.permissions, undefined)
  const status = await request("GET", path, "teammate")
  assert.deepEqual(await status.json(), {
    available: true,
    call: { mode: "video", expiresAt },
  })
})

test("team messages reject blank or oversized input and invalid IDs", async () => {
  const { request } = fixture()
  const path = `/group-finder/subgroups/${postId}/messages`
  for (const body of [" \n ", "a".repeat(1001), false]) {
    assert.equal((await request("POST", path, "student", { body })).status, 400)
  }
  const invalidTeam = "/group-finder/subgroups/not-a-team/messages"
  assert.equal((await request("GET", invalidTeam, "student")).status, 400)
  const invalidCursor = `${path}?before=invalid`
  assert.equal((await request("GET", invalidCursor, "student")).status, 400)
})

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
  for (const sections of [
    ["Official"],
    ["Sports"],
    ["Beyond Campus"],
    ["Clubs", "Beyond Campus"],
  ]) {
    const response = await request("PUT", `/posts/${postId}`, "volunteer", {
      ...samplePost,
      sections,
    })
    assert.equal(response.status, 400, sections.join(", "))
    assert.deepEqual(await response.json(), { error: "Post data is invalid." })
    assert.equal(await kv.get(`post:${postId}`), undefined)
  }
  const clubPost = await request("PUT", `/posts/${postId}`, "volunteer", {
    ...samplePost,
    sections: ["Clubs"],
    club: "English Club",
  })
  assert.equal(clubPost.status, 200)
})

function signInFrom(
  app: ReturnType<typeof createApp>,
  identifier: string,
  ip: string,
) {
  return app.request(`${route}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip },
    body: JSON.stringify({
      role: "faculty",
      identifier,
      password: "test-password",
    }),
  })
}

test("sign-in limits each account and IP pair to ten attempts", async () => {
  const { app } = fixture()
  const ip = "192.0.2.1"
  for (let attempt = 0; attempt < 10; attempt++) {
    const response = await signInFrom(app, "faculty", ip)
    assert.equal(response.status, 200)
  }
  const blocked = await signInFrom(app, " FACULTY@vidyamilan.local ", ip)
  assert.equal(blocked.status, 429)
  assert.deepEqual(await blocked.json(), {
    error: "Too many sign-in attempts. Please try again later.",
  })
  assert.equal((await signInFrom(app, "other-faculty", ip)).status, 200)
  assert.equal((await signInFrom(app, "faculty", "192.0.2.2")).status, 200)
})

test("sign-in limits each IP to 300 attempts across accounts", async () => {
  const { app } = fixture()
  const ip = "192.0.2.1"
  for (let attempt = 0; attempt < 300; attempt++) {
    const identifier = `unknown-${Math.floor(attempt / 10)}`
    const response = await signInFrom(app, identifier, ip)
    assert.equal(response.status, 401)
  }
  const blocked = await signInFrom(app, "faculty", ip)
  assert.equal(blocked.status, 429)
  assert.deepEqual(await blocked.json(), {
    error: "Too many sign-in attempts. Please try again later.",
  })
  assert.equal((await signInFrom(app, "faculty", "192.0.2.2")).status, 200)
})

test("staff portals reject self-selected metadata and stale staff roles", async () => {
  for (const role of ["faculty", "volunteer"] as const) {
    const { authUsers, kv, request } = fixture()
    const user = authUsers.get(role)!
    const login = { identifier: role, role, password: "test-password" }
    const saved = await kv.get(`profile:${role}`)
    user.user_metadata = { ...user.app_metadata }
    user.app_metadata = {}
    await kv.del(`profile:${role}`)
    assert.equal(
      (await request("POST", "/auth/login", undefined, login)).status,
      403,
    )
    assert.equal(await kv.get(`profile:${role}`), undefined)

    await kv.set(`profile:${role}`, saved)
    assert.equal(
      (await request("POST", "/auth/login", undefined, login)).status,
      403,
    )
    assert.equal((await request("GET", "/auth/me", role)).status, 403)
    user.app_metadata = { role: role === "faculty" ? "volunteer" : "faculty" }
    assert.equal((await request("GET", "/posts", role)).status, 403)
  }
})

test("staff name and identifier come from app metadata, never profile edits", async () => {
  for (const role of ["faculty", "volunteer"] as const) {
    const { authUsers, kv, request } = fixture()
    const user = authUsers.get(role)!
    const profileKey = `profile:${role}`
    const allowedClub = role === "volunteer" ? "English Club" : null
    user.user_metadata = {
      name: "User name",
      club: "IEEE Club",
      identifier: "user-id",
    }
    user.app_metadata.name = "Staff directory name"
    user.app_metadata.identifier = "directory-id"
    await kv.del(profileKey)
    const credentials = {
      identifier: role,
      role,
      password: "test-password",
    }
    const extraFields = await request("POST", "/auth/login", undefined, {
      ...credentials,
      name: "Body name",
      club: "Coders Club",
    })
    assert.equal(extraFields.status, 400)
    assert.equal(await kv.get(profileKey), undefined)
    const login = await request("POST", "/auth/login", undefined, credentials)
    assert.equal(login.status, 200)
    const { profile } = await login.json()
    assert.equal(profile.name, "Staff directory name")
    assert.equal(profile.identifier, "directory-id")
    assert.equal(profile.club, allowedClub)
    user.app_metadata.name = "Updated directory name"
    const relogin = await request("POST", "/auth/login", undefined, {
      identifier: role,
      role,
      password: "test-password",
    })
    assert.equal(relogin.status, 200)
    assert.equal((await relogin.json()).profile.name, "Updated directory name")

    user.app_metadata.name = "Latest directory name"
    const edit = await request("PUT", "/auth/profile", role, {
      name: "Edited name",
      club: "Coders Club",
    })
    assert.equal(edit.status, 403)
    const me = await request("GET", "/auth/me", role)
    assert.equal((await me.json()).profile.name, "Latest directory name")
    assert.equal((await kv.get(profileKey)).club, allowedClub)
    assert.equal((await kv.get(profileKey)).name, "Latest directory name")
    const post = await request("PUT", `/posts/${postId}`, role, {
      ...samplePost,
      sections: [role === "faculty" ? "Official" : "Clubs"],
      authorName: "Body author",
    })
    assert.equal(post.status, 200)
    assert.equal(
      (await kv.get(`post:${postId}`)).authorName,
      "Latest directory name",
    )
  }
})

test("volunteer writes use the current assigned club and require post ownership", async () => {
  const { authUsers, kv, request, seedPost } = fixture()
  const path = `/posts/${postId}`
  const body = { ...samplePost, title: "IEEE Club event", sections: ["Clubs"] }
  const write = (fields = {}) =>
    request("PUT", path, "volunteer", { ...body, ...fields })
  assert.equal((await write({ club: "IEEE Club" })).status, 403)
  assert.equal((await write()).status, 200)
  assert.equal((await kv.get(`post:${postId}`)).club, "English Club")
  assert.equal((await write({ club: "IEEE Club" })).status, 403)
  assert.equal((await write({ title: "Updated club event" })).status, 200)
  assert.equal((await kv.get(`post:${postId}`)).club, "English Club")
  assert.equal((await request("DELETE", path, "volunteer")).status, 200)

  await seedPost(postId, "another-volunteer", { ...body, club: "English Club" })
  assert.equal((await write()).status, 403)
  assert.equal((await request("DELETE", path, "volunteer")).status, 403)

  await seedPost(postId, "volunteer", { ...body, club: "English Club" })
  const user = authUsers.get("volunteer")!
  user.app_metadata.club = "IEEE Club"
  assert.equal((await write()).status, 403)
  assert.equal((await request("DELETE", path, "volunteer")).status, 403)
  assert.equal((await kv.get("profile:volunteer")).club, "IEEE Club")
  assert.equal((await kv.get(`post:${postId}`)).club, "English Club")

  for (const club of [undefined, "Unlisted Club"]) {
    user.app_metadata.club = club
    assert.equal((await write()).status, 403)
    assert.equal((await request("DELETE", path, "volunteer")).status, 403)
    assert.equal(
      (await request("PUT", `/posts/${otherId}`, "volunteer", body)).status,
      403,
    )
    assert.equal((await kv.get("profile:volunteer")).club, null)
  }
})

test("student club preferences never grant club posting permission", async () => {
  const { kv, request, seedPost, student } = fixture()
  const body = { ...samplePost, sections: ["Clubs"], club: "English Club" }
  await kv.set("profile:student", {
    ...student,
    clubs: ["English Club"],
    volunteerClubs: ["English Club"],
  })
  await seedPost(postId, "student", body)
  assert.equal(
    (await request("PUT", `/posts/${otherId}`, "student", body)).status,
    403,
  )
  assert.equal(
    (await request("PUT", `/posts/${postId}`, "student", body)).status,
    403,
  )
  assert.equal(
    (await request("DELETE", `/posts/${postId}`, "student")).status,
    403,
  )
})

test("students can create posts in Sports only", async () => {
  const { kv, request } = fixture()
  const path = `/posts/${postId}`
  for (const fields of [
    { sections: ["Official"] },
    { sections: ["Beyond Campus"] },
    { sections: ["Sports", "Official"] },
    { sections: ["Sports"], club: "English Club" },
  ]) {
    const response = await request("PUT", path, "student", {
      ...samplePost,
      ...fields,
    })
    assert.equal(response.status, 403)
    assert.equal(await kv.get(`post:${postId}`), undefined)
  }
  const body = { ...samplePost, sections: ["Sports"], authorRole: "faculty" }
  const created = await request("PUT", path, "student", body)
  assert.equal(created.status, 200)
  const { post } = await created.json()
  assert.deepEqual(post.sections, ["Sports"])
  assert.equal(post.authorId, "student")
  assert.equal(post.authorRole, "student")
  assert.equal(post.club, null)
  const feed = await request("GET", "/posts", "teammate")
  const { posts } = await feed.json()
  assert.ok(posts.some((entry: { id: string }) => entry.id === postId))
  assert.equal((await request("PUT", path, "student", body)).status, 403)
})

test("faculty can publish in Official and Beyond Campus only", async () => {
  const { request, kv } = fixture()
  const path = `/posts/${postId}`
  for (const fields of [
    { sections: ["Clubs"] },
    { sections: ["Official", "Clubs"] },
    { sections: ["Sports"] },
    { sections: ["Official", "Sports"] },
    { club: "English Club" },
  ]) {
    const response = await request("PUT", path, "faculty", {
      ...samplePost,
      ...fields,
    })
    assert.equal(response.status, 400)
    assert.equal(await kv.get(`post:${postId}`), undefined)
  }
  const sections = ["Official", "Beyond Campus"]
  const allowed = await request("PUT", path, "faculty", {
    ...samplePost,
    sections,
  })
  assert.equal(allowed.status, 200)
  const rejectedEdit = await request("PUT", path, "faculty", {
    ...samplePost,
    sections: ["Official", "Sports"],
  })
  assert.equal(rejectedEdit.status, 400)
  assert.deepEqual((await kv.get(`post:${postId}`)).sections, sections)
})

test("validates and preserves Beyond Campus categories", async () => {
  const { request } = fixture()
  const path = `/posts/${postId}`
  const post = { ...samplePost, sections: ["Beyond Campus"] }
  for (const body of [
    { ...post, beyondCategory: "Other" },
    { ...post, beyondCategory: null },
    { ...samplePost, beyondCategory: "Workshops" },
  ]) {
    assert.equal((await request("PUT", path, "faculty", body)).status, 400)
  }
  const created = await request("PUT", path, "faculty", {
    ...post,
    beyondCategory: "Workshops",
  })
  assert.equal(created.status, 200)
  const updated = await request("PUT", path, "faculty", {
    ...post,
    title: "Internship",
  })
  assert.equal(updated.status, 200)
  assert.equal((await updated.json()).post.beyondCategory, "Workshops")
  const cleared = await request("PUT", path, "faculty", {
    ...post,
    beyondCategory: "",
  })
  assert.equal(cleared.status, 200)
  assert.equal((await cleared.json()).post.beyondCategory, "")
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

test("health reports the Vidya Milan API service name", async () => {
  const { request } = fixture()
  const response = await request("GET", "/health")
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    status: "ok",
    service: "Vidya Milan API",
  })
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
