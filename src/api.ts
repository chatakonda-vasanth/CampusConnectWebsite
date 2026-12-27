import { createClient } from "@supabase/supabase-js"
import { projectId, publicAnonKey } from "../utils/supabase/info"

export type PortalRole = "student" | "faculty" | "volunteer"

export type UserProfile = {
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

export type StudentProfileUpdate = {
  name: string
  bio: string
  mobile: string
  personalEmail: string
  githubUrl: string
  linkedinUrl: string
  technicalSkills: string[]
  interests: string[]
  domains: string[]
  currentProjects: string[]
  pastProjects: string[]
  teammateProjects: string[]
  hackathons: string[]
  certifications: string[]
  awards: string[]
  clubs: string[]
  volunteerClubs: string[]
  registeredEvents: string[]
  attendedEvents: string[]
  profileVisibility: "campus" | "private"
  profileNotifications: boolean
}

const apiUrl = `https://${projectId}.supabase.co/functions/v1/make-server-706caf0e`
const legacySessionKey = "campusconnect-session"
const refreshSessionKey = "campusconnect-session-refresh"
const realtimeClient = createClient(
  `https://${projectId}.supabase.co`,
  publicAnonKey,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  },
)

type StoredSession = {
  accessToken: string
  refreshToken: string
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

let pendingRefresh: {
  token: string
  generation: number
  promise: Promise<StoredSession>
} | null = null
let activeSession: StoredSession | null = null
let teamRealtime: typeof realtimeClient | null = null
let sessionGeneration = 0
localStorage.removeItem(legacySessionKey)
sessionStorage.removeItem(legacySessionKey)

function getSession(): StoredSession | null {
  return activeSession
}

function saveSession(session: StoredSession) {
  sessionStorage.setItem(refreshSessionKey, session.refreshToken)
  activeSession = session
  void teamRealtime?.realtime
    .setAuth(session.accessToken)
    .catch(() => undefined)
}

function clearSession() {
  sessionGeneration += 1
  activeSession = null
  void teamRealtime?.realtime.disconnect()
  teamRealtime = null
  pendingRefresh = null
  sessionStorage.removeItem(refreshSessionKey)
}

async function refreshStoredSession(refreshToken: string) {
  const generation = sessionGeneration
  if (
    pendingRefresh?.token !== refreshToken ||
    pendingRefresh.generation !== generation
  ) {
    const promise = (async () => {
      const response = await fetch(`${apiUrl}/auth/refresh`, {
        method: "POST",
        signal: AbortSignal.timeout(10_000),
        headers: {
          "Content-Type": "application/json",
          apikey: publicAnonKey,
          Authorization: `Bearer ${publicAnonKey}`,
        },
        body: JSON.stringify({ refreshToken }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new ApiError(
          payload.error ?? "Unable to refresh your session.",
          response.status,
        )
      }
      if (
        typeof payload.accessToken !== "string" ||
        !payload.accessToken ||
        typeof payload.refreshToken !== "string" ||
        !payload.refreshToken
      ) {
        throw new ApiError("Unable to refresh your session.", 500)
      }
      if (
        sessionGeneration !== generation ||
        sessionStorage.getItem(refreshSessionKey) !== refreshToken
      ) {
        throw new ApiError("The active session changed while refreshing.", 409)
      }
      const refreshedSession = {
        accessToken: payload.accessToken,
        refreshToken: payload.refreshToken,
      }
      saveSession(refreshedSession)
      return refreshedSession
    })().finally(() => {
      if (pendingRefresh?.promise === promise) pendingRefresh = null
    })
    pendingRefresh = { token: refreshToken, generation, promise }
  }
  return pendingRefresh.promise
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  authenticated = true,
): Promise<T> {
  const session = getSession()
  const generation = sessionGeneration
  const headers = new Headers(options.headers)
  if (!(options.body instanceof FormData))
    headers.set("Content-Type", "application/json")
  headers.set("apikey", publicAnonKey)
  if (!headers.has("Authorization")) {
    headers.set(
      "Authorization",
      `Bearer ${
        authenticated && session?.accessToken
          ? session.accessToken
          : publicAnonKey
      }`,
    )
  }

  let response = await fetch(`${apiUrl}${path}`, { ...options, headers })
  if (
    authenticated &&
    response.status === 401 &&
    session &&
    activeSession &&
    sessionGeneration === generation
  ) {
    let retrySession = activeSession
    try {
      if (retrySession === session)
        retrySession = await refreshStoredSession(session.refreshToken)
      if (sessionGeneration !== generation)
        throw new ApiError("The active session changed while refreshing.", 409)
      headers.set("Authorization", `Bearer ${retrySession.accessToken}`)
      response = await fetch(`${apiUrl}${path}`, { ...options, headers })
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 401 &&
        activeSession === retrySession &&
        sessionGeneration === generation
      ) {
        clearSession()
      }
      throw error
    }
    if (
      response.status === 401 &&
      activeSession === retrySession &&
      sessionGeneration === generation
    ) {
      clearSession()
    }
  }

  const payload = await response.json().catch(() => ({}))
  if (!response.ok)
    throw new ApiError(
      payload.error ?? "The server could not complete this request.",
      response.status,
    )
  return payload as T
}

export async function registerStudent(input: {
  name: string
  rollNumber: string
  section: string
  year: string
  branch: string
  email: string
  password: string
}) {
  return request<{ profile: UserProfile }>(
    "/auth/register",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    false,
  )
}

export async function login(
  role: PortalRole,
  identifier: string,
  password: string,
) {
  const result = await request<{
    profile: UserProfile
    accessToken: string
    refreshToken: string
  }>(
    "/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ role, identifier, password }),
    },
    false,
  )
  sessionGeneration += 1
  saveSession({
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
  })
  return result.profile
}

export async function requestPasswordReset(email: string) {
  await request<{ success: true }>(
    "/auth/forgot-password",
    {
      method: "POST",
      body: JSON.stringify({ email, redirectTo: window.location.origin }),
    },
    false,
  )
}

export async function completePasswordReset(
  accessToken: string,
  password: string,
) {
  await request<{ success: true }>(
    "/auth/reset-password",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ password }),
    },
    false,
  )
}

export async function restoreProfile() {
  const refreshToken = sessionStorage.getItem(refreshSessionKey)
  if (!refreshToken) return null
  const generation = sessionGeneration
  const session = getSession()
  try {
    const result = session
      ? await request<{ profile: UserProfile }>("/auth/me", {
          signal: AbortSignal.timeout(10_000),
        })
      : await request<{ profile: UserProfile }>(
          "/auth/me",
          {
            headers: {
              Authorization: `Bearer ${(await refreshStoredSession(refreshToken)).accessToken}`,
            },
            signal: AbortSignal.timeout(10_000),
          },
          false,
        )
    if (sessionGeneration !== generation)
      throw new ApiError("The active session changed while restoring.", 409)
    return result.profile
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      if (sessionGeneration === generation) clearSession()
      return null
    }
    throw error
  }
}

export async function updateStudentProfile(input: StudentProfileUpdate) {
  const result = await request<{ profile: UserProfile }>("/auth/profile", {
    method: "PUT",
    body: JSON.stringify(input),
  })
  return result.profile
}

export async function uploadProfileAsset(kind: "photo" | "resume", file: File) {
  const form = new FormData()
  form.append("file", file)
  const result = await request<{ profile: UserProfile }>(
    `/auth/profile/assets/${kind}`,
    {
      method: "POST",
      body: form,
    },
  )
  return result.profile
}

export async function getGroupFinderSubgroups<T>(
  profileId: string,
  parentGroup: string,
) {
  void profileId
  const result = await request<{ subgroups: T[] }>(
    `/group-finder/subgroups?parent=${encodeURIComponent(parentGroup)}`,
  )
  return result.subgroups
}

export type TeamMessage = {
  id: string
  body: string
  createdAt: string
  own: boolean
  senderName: string
}

type TeamMessagePage = {
  messages: TeamMessage[]
  nextBefore: string | null
}

function teamMessagesPath(teamId: string) {
  return `/group-finder/subgroups/${encodeURIComponent(teamId)}/messages`
}

export function getTeamMessages(teamId: string, before?: string) {
  const query = before ? `?before=${encodeURIComponent(before)}` : ""
  return request<TeamMessagePage>(`${teamMessagesPath(teamId)}${query}`, {
    signal: AbortSignal.timeout(10_000),
  })
}

export async function sendTeamMessage(teamId: string, body: string) {
  const path = teamMessagesPath(teamId)
  const result = await request<{ message: TeamMessage }>(path, {
    method: "POST",
    body: JSON.stringify({ body }),
  })
  return result.message
}

export type TeamCallMode = "voice" | "video"

type TeamCallStatus = {
  mode: TeamCallMode
  expiresAt: string
}

export type TeamCallConnection = TeamCallStatus & {
  url: string
  token: string
}

function teamCallPath(teamId: string) {
  return `/group-finder/subgroups/${encodeURIComponent(teamId)}/call`
}

export function getTeamCall(teamId: string) {
  return request<{
    available: boolean
    call: TeamCallStatus | null
  }>(teamCallPath(teamId), { signal: AbortSignal.timeout(12_000) })
}

export function joinTeamCall(teamId: string, mode?: TeamCallMode) {
  return request<TeamCallConnection>(teamCallPath(teamId), {
    method: "POST",
    body: JSON.stringify(mode ? { mode } : {}),
    signal: AbortSignal.timeout(40_000),
  })
}

export function endTeamCall(teamId: string) {
  return request<{ success: true }>(teamCallPath(teamId), { method: "DELETE" })
}

export function subscribeToTeamChanges(teamId: string, onChange: () => void) {
  const client = (teamRealtime ??= createClient(
    `https://${projectId}.supabase.co`,
    publicAnonKey,
    { accessToken: async () => getSession()?.accessToken ?? null },
  ))
  let disposed = false
  const channel = client.channel(`team-chat:${teamId}`, {
    config: { private: true },
  })
  channel.on("broadcast", { event: "data-changed" }, ({ payload }) => {
    if (payload?.teamId === teamId) onChange()
  })
  void client.realtime
    .setAuth(getSession()?.accessToken)
    .then(() => {
      if (!disposed && getSession()) channel.subscribe()
    })
    .catch(() => undefined)
  return () => {
    disposed = true
    void client.removeChannel(channel)
  }
}

export async function createGroupFinderSubgroup<T>(
  profileId: string,
  profileName: string,
  input: {
    parentGroup: string
    teamName: string
    teamLeadName: string
    requirements: string
    size: number
    remarks: string
  },
) {
  void profileId
  void profileName
  const result = await request<{ subgroup: T }>("/group-finder/subgroups", {
    method: "POST",
    body: JSON.stringify({
      parentGroup: input.parentGroup,
      teamName: input.teamName,
      requirements: input.requirements,
      size: input.size,
      remarks: input.remarks,
    }),
  })
  return result.subgroup
}

export async function requestToJoinGroup<T>(
  profileId: string,
  input: {
    subgroupId: string
    parentGroup: string
    teamName: string
    teamLeaderId: string
  },
) {
  void profileId
  const result = await request<{ joinRequest: T }>(
    `/group-finder/subgroups/${input.subgroupId}/join-requests`,
    {
      method: "POST",
      body: JSON.stringify({}),
    },
  )
  return result.joinRequest
}

export async function getGroupJoinRequests<T>(profileId: string) {
  void profileId
  const result = await request<{ requests: T[] }>("/group-finder/join-requests")
  return result.requests
}

export async function getMyGroupJoinRequests<T>() {
  const result = await request<{ requests: T[] }>(
    "/group-finder/join-requests/mine",
  )
  return result.requests
}

export async function updateGroupJoinRequest<T>(
  id: string,
  status: "accepted" | "declined",
) {
  const result = await request<{ request: T }>(
    `/group-finder/join-requests/${id}`,
    {
      method: "PUT",
      body: JSON.stringify({ status }),
    },
  )
  return result.request
}

export async function cancelGroupJoinRequest<T>(id: string) {
  const result = await request<{ request: T }>(
    `/group-finder/join-requests/${id}/cancel`,
    {
      method: "POST",
      body: JSON.stringify({}),
    },
  )
  return result.request
}

export async function updateGroupFinderSubgroup(
  id: string,
  input: {
    teamName: string
    requirements: string
    size: number
    remarks: string
  },
) {
  await request<{ success: true }>(`/group-finder/subgroups/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  })
}

export async function deleteGroupFinderSubgroup(id: string) {
  await request<{ success: true }>(`/group-finder/subgroups/${id}`, {
    method: "DELETE",
  })
}

export async function getSavedGroupFinderSubgroups<T>() {
  const result = await request<{ subgroups: T[] }>("/group-finder/saved")
  return result.subgroups
}

export async function setGroupFinderSubgroupSaved(id: string, saved: boolean) {
  await request<{ success: true }>(`/group-finder/subgroups/${id}/save`, {
    method: saved ? "POST" : "DELETE",
    ...(saved ? { body: JSON.stringify({}) } : {}),
  })
}

export async function markNotificationsRead(ids: string[]) {
  await request<{ success: true }>("/notifications/read", {
    method: "POST",
    body: JSON.stringify({ ids }),
  })
}

export function logout() {
  clearSession()
  for (const storage of [sessionStorage, localStorage]) {
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index)
      if (!key?.startsWith("campusconnect-")) continue
      const keepPreference =
        key === "campusconnect-theme" || key.startsWith("campusconnect-read-")
      if (storage !== localStorage || !keepPreference) storage.removeItem(key)
    }
  }
}

export async function getPosts<T>() {
  const result = await request<{ posts: T[] }>("/posts")
  return result.posts
}

export async function getSavedPosts<T>() {
  const result = await request<{ posts: T[] }>("/posts/saved")
  return result.posts
}

export async function setPostSaved(id: string, saved: boolean) {
  await request<{ success: true }>(`/posts/${encodeURIComponent(id)}/save`, {
    method: saved ? "POST" : "DELETE",
  })
}

export async function savePost<T extends { id: string }>(post: T) {
  const result = await request<{ post: T }>(`/posts/${post.id}`, {
    method: "PUT",
    body: JSON.stringify(post),
  })
  return result.post
}

export async function deletePost(id: string) {
  await request<{ success: true }>(`/posts/${id}`, { method: "DELETE" })
}

interface UploadedAttachment {
  name: string
  type: string
  url: string
  path: string
}

export async function uploadAttachments(files: File[], postId: string) {
  if (files.length === 0) return []
  const form = new FormData()
  files.forEach((file) => form.append("files", file))
  form.append("postId", postId)
  const result = await request<{ uploads: UploadedAttachment[] }>("/uploads", {
    method: "POST",
    body: form,
  })
  return result.uploads
}

export async function deleteUploadedAttachments(paths: string[]) {
  if (paths.length === 0) return
  await request<{ success: true }>("/uploads/cleanup", {
    method: "POST",
    body: JSON.stringify({ paths }),
  })
}

export function subscribeToBackendChanges(onChange: (scope: "posts") => void) {
  const channel = realtimeClient
    .channel("campusconnect-updates")
    .on("broadcast", { event: "data-changed" }, ({ payload }) => {
      if (payload?.scope === "posts") onChange(payload.scope)
    })
    .subscribe()
  return () => {
    void realtimeClient.removeChannel(channel)
  }
}
