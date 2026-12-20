import { createClient } from "@supabase/supabase-js"
import { projectId, publicAnonKey } from "../utils/supabase/info"

export type PortalRole = "student" | "faculty" | "volunteer"

export type UserProfile = {
  id: string
  role: PortalRole
  name: string
  email: string
  identifier: string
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

let refreshPromise: Promise<StoredSession> | null = null
let activeSession: StoredSession | null = null
localStorage.removeItem(legacySessionKey)

function getSession(): StoredSession | null {
  return activeSession
}

function saveSession(session: StoredSession) {
  activeSession = session
}

async function refreshStoredSession(refreshToken: string) {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const response = await fetch(`${apiUrl}/auth/refresh`, {
        method: "POST",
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
        typeof payload.refreshToken !== "string"
      ) {
        throw new ApiError("Unable to refresh your session.", 500)
      }
      const currentSession = getSession()
      if (!currentSession || currentSession.refreshToken !== refreshToken) {
        throw new ApiError("The active session changed while refreshing.", 409)
      }
      const refreshedSession = {
        accessToken: payload.accessToken,
        refreshToken: payload.refreshToken,
      }
      saveSession(refreshedSession)
      return refreshedSession
    })().finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  authenticated = true,
): Promise<T> {
  const session = getSession()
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
  if (authenticated && response.status === 401 && session?.refreshToken) {
    try {
      const refreshedSession = await refreshStoredSession(session.refreshToken)
      headers.set("Authorization", `Bearer ${refreshedSession.accessToken}`)
      response = await fetch(`${apiUrl}${path}`, { ...options, headers })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401)
        activeSession = null
      throw error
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
  if (!getSession()) return null
  try {
    const result = await request<{ profile: UserProfile }>("/auth/me")
    return result.profile
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      activeSession = null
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
  activeSession = null
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index)
    if (key?.startsWith("campusconnect-") && key !== "campusconnect-theme") {
      localStorage.removeItem(key)
    }
  }
}

export async function getPosts<T>() {
  const result = await request<{ posts: T[] }>("/posts")
  return result.posts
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
