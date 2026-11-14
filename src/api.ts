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
  bio?: string;
  mobile?: string;
  personalEmail?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  technicalSkills?: string[];
  interests?: string[];
  domains?: string[];
  currentProjects?: string[];
  pastProjects?: string[];
  teammateProjects?: string[];
  hackathons?: string[];
  certifications?: string[];
  awards?: string[];
  clubs?: string[];
  volunteerClubs?: string[];
  registeredEvents?: string[];
  attendedEvents?: string[];
  profileVisibility?: "campus" | "private";
  profileNotifications?: boolean;
  photoPath?: string;
  photoUrl?: string;
  resumePath?: string;
  resumeUrl?: string;
  resumeName?: string;
};

export type StudentProfileUpdate = {
  name: string;
  year: string;
  branch: string;
  bio: string;
  mobile: string;
  personalEmail: string;
  githubUrl: string;
  linkedinUrl: string;
  technicalSkills: string[];
  interests: string[];
  domains: string[];
  currentProjects: string[];
  pastProjects: string[];
  teammateProjects: string[];
  hackathons: string[];
  certifications: string[];
  awards: string[];
  clubs: string[];
  volunteerClubs: string[];
  registeredEvents: string[];
  attendedEvents: string[];
  profileVisibility: "campus" | "private";
  profileNotifications: boolean;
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

export async function updateStudentProfile(input: StudentProfileUpdate) {
  const result = await request<{ profile: UserProfile }>("/auth/profile", {
    method: "PUT",
    body: JSON.stringify(input),
  });
  return result.profile;
}

export async function uploadProfileAsset(kind: "photo" | "resume", file: File) {
  const form = new FormData();
  form.append("file", file);
  const result = await request<{ profile: UserProfile }>(`/auth/profile/assets/${kind}`, {
    method: "POST",
    body: form,
  });
  return result.profile;
}

export async function getGroupFinderSubgroups<T>(parentGroup: string) {
  const localSubgroups = readLocalGroupFinderSubgroups<T>().filter((subgroup) => {
    return (subgroup as { parentGroup?: string }).parentGroup === parentGroup;
  });
  try {
    const result = await request<{ subgroups: T[] }>(`/group-finder/subgroups?parent=${encodeURIComponent(parentGroup)}`);
    const localIds = new Set(localSubgroups.map((subgroup) => (subgroup as { id?: string }).id));
    return [...localSubgroups, ...result.subgroups.filter((subgroup) => !localIds.has((subgroup as { id?: string }).id))];
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "The server could not complete this request.") throw error;
    return localSubgroups;
  }
}

export async function createGroupFinderSubgroup<T>(input: {
  parentGroup: string;
  teamName: string;
  teamLeadName: string;
  requirements: string;
  size: number;
  remarks: string;
  creatorId?: string;
}) {
  try {
    const result = await request<{ subgroup: T }>("/group-finder/subgroups", {
      method: "POST",
      body: JSON.stringify(input),
    });
    return result.subgroup;
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "The server could not complete this request.") throw error;
    const subgroup = {
      ...input,
      id: crypto.randomUUID(),
      creatorId: input.creatorId ?? "local",
      createdAt: new Date().toISOString(),
    } as T;
    const subgroups = readLocalGroupFinderSubgroups<T>();
    localStorage.setItem(localGroupFinderKey, JSON.stringify([subgroup, ...subgroups]));
    return subgroup;
  }
}

const localGroupFinderKey = "campusconnect-group-finder-subgroups";
const localGroupJoinRequestsKey = "campusconnect-group-join-requests";

function readLocalGroupFinderSubgroups<T>() {
  try {
    const stored = localStorage.getItem(localGroupFinderKey);
    return stored ? JSON.parse(stored) as T[] : [];
  } catch {
    localStorage.removeItem(localGroupFinderKey);
    return [];
  }
}

export async function requestToJoinGroup<T>(input: {
  subgroupId: string;
  parentGroup: string;
  teamName: string;
  teamLeaderId: string;
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
}) {
  try {
    const result = await request<{ joinRequest: T }>(`/group-finder/subgroups/${input.subgroupId}/join-requests`, {
      method: "POST",
      body: JSON.stringify(input),
    });
    return result.joinRequest;
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "The server could not complete this request.") throw error;
    const requests = readLocalGroupJoinRequests<T>();
    const duplicate = requests.find((request) => {
      const item = request as { subgroupId?: string; requesterId?: string; status?: string };
      return item.subgroupId === input.subgroupId && item.requesterId === input.requesterId && item.status === "pending";
    });
    if (duplicate) return duplicate;
    const joinRequest = {
      ...input,
      id: crypto.randomUUID(),
      status: "pending",
      createdAt: new Date().toISOString(),
    } as T;
    localStorage.setItem(localGroupJoinRequestsKey, JSON.stringify([joinRequest, ...requests]));
    return joinRequest;
  }
}

export async function getGroupJoinRequests<T>(teamLeaderId: string) {
  const localRequests = readLocalGroupJoinRequests<T>().filter((request) => {
    return (request as { teamLeaderId?: string }).teamLeaderId === teamLeaderId;
  });
  try {
    const result = await request<{ requests: T[] }>("/group-finder/join-requests");
    const localIds = new Set(localRequests.map((request) => (request as { id?: string }).id));
    return [...localRequests, ...result.requests.filter((request) => !localIds.has((request as { id?: string }).id))];
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "The server could not complete this request.") throw error;
    return localRequests;
  }
}

function readLocalGroupJoinRequests<T>() {
  try {
    const stored = localStorage.getItem(localGroupJoinRequestsKey);
    return stored ? JSON.parse(stored) as T[] : [];
  } catch {
    localStorage.removeItem(localGroupJoinRequestsKey);
    return [];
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
