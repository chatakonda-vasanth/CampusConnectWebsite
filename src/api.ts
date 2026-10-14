import { createClient } from "@supabase/supabase-js";
import { projectId, publicAnonKey } from "../utils/supabase/info";

export type PortalRole = "student" | "faculty" | "volunteer";

export type UserProfile = {
  id: string;
  role: PortalRole;
  name: string;
  email: string;
  identifier: string;
  rollNumber?: string;
  section?: string;
  year?: string;
  branch?: string;
};

const apiUrl = `https://${projectId}.supabase.co/functions/v1/make-server-706caf0e`;
const sessionKey = "campusconnect-session";
const realtimeClient = createClient(`https://${projectId}.supabase.co`, publicAnonKey);

type StoredSession = {
  accessToken: string;
  refreshToken: string;
};

function getSession(): StoredSession | null {
  const storedSession = localStorage.getItem(sessionKey);
  if (!storedSession) return null;
  try {
    return JSON.parse(storedSession) as StoredSession;
  } catch {
    localStorage.removeItem(sessionKey);
    return null;
  }
}

function saveSession(session: StoredSession) {
  localStorage.setItem(sessionKey, JSON.stringify(session));
}

async function request<T>(path: string, options: RequestInit = {}, authenticated = true): Promise<T> {
  const session = getSession();
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
  headers.set("apikey", publicAnonKey);
  if (!headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${authenticated && session?.accessToken ? session.accessToken : publicAnonKey}`);
  }

  let response = await fetch(`${apiUrl}${path}`, { ...options, headers });
  if (authenticated && response.status === 401 && session?.refreshToken) {
    const refreshResponse = await fetch(`${apiUrl}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: publicAnonKey, Authorization: `Bearer ${publicAnonKey}` },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    });
    if (refreshResponse.ok) {
      const refreshedSession = await refreshResponse.json() as StoredSession;
      saveSession(refreshedSession);
      headers.set("Authorization", `Bearer ${refreshedSession.accessToken}`);
      response = await fetch(`${apiUrl}${path}`, { ...options, headers });
    }
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error ?? "The server could not complete this request.");
  return payload as T;
}

export async function registerStudent(input: {
  name: string;
  rollNumber: string;
  section: string;
  year: string;
  branch: string;
  email: string;
  password: string;
}) {
  return request<{ profile: UserProfile }>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  }, false);
}

export async function login(role: PortalRole, identifier: string, password: string) {
  const result = await request<{ profile: UserProfile; accessToken: string; refreshToken: string }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ role, identifier, password }),
  }, false);
  saveSession({ accessToken: result.accessToken, refreshToken: result.refreshToken });
  return result.profile;
}

export async function requestPasswordReset(email: string) {
  await request<{ success: true }>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email, redirectTo: window.location.origin }),
  }, false);
}

export async function completePasswordReset(accessToken: string, password: string) {
  await request<{ success: true }>("/auth/reset-password", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ password }),
  }, false);
}

export async function restoreProfile() {
  if (!getSession()) return null;
  try {
    const result = await request<{ profile: UserProfile }>("/auth/me");
    return result.profile;
  } catch {
    localStorage.removeItem(sessionKey);
    return null;
  }
}

export function logout() {
  localStorage.removeItem(sessionKey);
}

export async function getPosts<T>() {
  const result = await request<{ posts: T[] }>("/posts");
  return result.posts;
}

export async function savePost<T extends { id: string }>(post: T) {
  const result = await request<{ post: T }>(`/posts/${post.id}`, {
    method: "PUT",
    body: JSON.stringify(post),
  });
  return result.post;
}

export async function deletePost(id: string) {
  await request<{ success: true }>(`/posts/${id}`, { method: "DELETE" });
}

export async function uploadAttachments(files: File[]) {
  if (files.length === 0) return [];
  const form = new FormData();
  files.forEach((file) => form.append("files", file));
  const result = await request<{ uploads: { name: string; type: string; url: string; path: string }[] }>("/uploads", {
    method: "POST",
    body: form,
  });
  return result.uploads;
}

export async function createSectionChangeRequest<T>(requestedSection: string, reason: string) {
  const result = await request<{ request: T }>("/section-change-requests", {
    method: "POST",
    body: JSON.stringify({ requestedSection, reason }),
  });
  return result.request;
}

export async function getSectionChangeRequests<T>() {
  const result = await request<{ requests: T[] }>("/section-change-requests");
  return result.requests;
}

export async function updateSectionChangeRequest<T>(id: string, status: "approved" | "declined") {
  const result = await request<{ request: T }>(`/section-change-requests/${id}`, {
    method: "PUT",
    body: JSON.stringify({ status }),
  });
  return result.request;
}

export async function markSectionChangeRequestsRead() {
  await request<{ success: true }>("/section-change-requests/read", { method: "POST" });
}

export function subscribeToBackendChanges(onChange: (scope: "posts" | "section-requests") => void) {
  const channel = realtimeClient
    .channel("campusconnect-updates")
    .on("broadcast", { event: "data-changed" }, ({ payload }) => {
      if (payload?.scope === "posts" || payload?.scope === "section-requests") onChange(payload.scope);
    })
    .subscribe();
  return () => {
    void realtimeClient.removeChannel(channel);
  };
}
