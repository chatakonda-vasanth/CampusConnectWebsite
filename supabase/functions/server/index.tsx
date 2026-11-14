import { createClient } from "jsr:@supabase/supabase-js@2.49.8";
import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";

const app = new Hono();
const route = "/make-server-706caf0e";
const attachmentBucket = "make-706caf0e-attachments";
const serviceName = "CampusConnect API";
const groupFinderParents = new Set(["Ideate Group", "Hackathon Group", "Project Group", "Study Group"]);
type PortalRole = "student" | "faculty" | "volunteer";
type Profile = {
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

const admin = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const publicClient = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
const errorResponse = (c: any, message: string, status = 400) => c.json({ error: message }, status);
const portalName = (role: PortalRole) => role === "faculty" ? "Faculty Member" : role === "volunteer" ? "Club Volunteer" : "Student";

app.use("*", logger(console.log));
app.use("/*", cors({
  origin: "*",
  allowHeaders: ["Content-Type", "Authorization", "apikey"],
  allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  exposeHeaders: ["Content-Length"],
  maxAge: 600,
}));

async function getAuthenticatedProfile(c: any): Promise<Profile | null> {
  const token = c.req.header("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin().auth.getUser(token);
  if (error || !data.user) return null;
  return await kv.get(`profile:${data.user.id}`) as Profile | null;
}

async function enforceRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const recordKey = `rate-limit:${key}`;
  const record = await kv.get(recordKey) as { count: number; resetsAt: number } | null;
  if (!record || record.resetsAt <= now) {
    await kv.set(recordKey, { count: 1, resetsAt: now + windowMs });
    return true;
  }
  if (record.count >= limit) return false;
  await kv.set(recordKey, { ...record, count: record.count + 1 });
  return true;
}

async function broadcastChange(scope: "posts" | "section-requests") {
  try {
    const client = admin();
    const channel = client.channel("campusconnect-updates");
    await channel.send({ type: "broadcast", event: "data-changed", payload: { scope } });
    await client.removeChannel(channel);
  } catch (error) {
    console.log("Realtime broadcast error:", error);
  }
}

async function withSignedHero(post: any) {
  if (!post.heroPath) return post;
  const { data, error } = await admin().storage.from(attachmentBucket).createSignedUrl(post.heroPath, 60 * 60);
  return { ...post, heroImage: error ? "" : data.signedUrl };
}

async function withSignedProfile(profile: Profile) {
  const signedProfile = { ...profile, photoUrl: "", resumeUrl: "" };
  const storage = admin().storage.from(attachmentBucket);
  if (profile.photoPath) {
    const { data } = await storage.createSignedUrl(profile.photoPath, 60 * 60);
    signedProfile.photoUrl = data?.signedUrl ?? "";
  }
  if (profile.resumePath) {
    const { data } = await storage.createSignedUrl(profile.resumePath, 60 * 60);
    signedProfile.resumeUrl = data?.signedUrl ?? "";
  }
  return signedProfile;
}

app.get(`${route}/health`, (c) => c.json({ status: "ok", service: serviceName }));

app.post(`${route}/auth/register`, async (c) => {
  try {
    const clientAddress = c.req.header("x-forwarded-for") ?? "unknown";
    if (!await enforceRateLimit(`register:${clientAddress}`, 5, 60 * 60 * 1000)) {
      return errorResponse(c, "Too many registration attempts. Please try again later.", 429);
    }
    const body = await c.req.json();
    const name = String(body.name ?? "").trim();
    const rollNumber = String(body.rollNumber ?? "").trim().toUpperCase();
    const section = String(body.section ?? "").trim().toUpperCase();
    const year = String(body.year ?? "").trim();
    const branch = String(body.branch ?? "").trim().toUpperCase();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!name || !rollNumber || !email || !password || !["A", "B", "C", "D", "E"].includes(section)
      || !["1st year", "2nd year", "3rd year", "4th year"].includes(year)
      || !["CSE", "CSM", "ECE", "EEE", "CIVIL", "MECHANICAL"].includes(branch)) {
      return errorResponse(c, "Complete all required student registration fields.");
    }
    if (password.length < 8) return errorResponse(c, "Password must contain at least 8 characters.");
    if (await kv.get(`identity:student:${email}`) || await kv.get(`roll:${rollNumber}`)) {
      return errorResponse(c, "An account already exists for this email address or roll number.", 409);
    }
    const { data, error } = await publicClient().auth.signUp({
      email,
      password,
      options: { data: { name, role: "student" } },
    });
    if (error || !data.user) return errorResponse(c, error?.message ?? "Unable to create student account.");
    const profile: Profile = { id: data.user.id, role: "student", name, email, identifier: email, rollNumber, section, year, branch };
    try {
      await kv.mset(
        [`profile:${profile.id}`, `identity:student:${email}`, `roll:${rollNumber}`],
        [profile, { userId: profile.id, email }, { userId: profile.id }],
      );
    } catch (storageError) {
      await admin().auth.admin.deleteUser(profile.id);
      throw storageError;
    }
    return c.json({ profile }, 201);
  } catch (error) {
    console.log("Student registration error:", error);
    return errorResponse(c, "Unable to create student account.", 500);
  }
});

app.post(`${route}/auth/login`, async (c) => {
  try {
    const clientAddress = c.req.header("x-forwarded-for") ?? "unknown";
    if (!await enforceRateLimit(`login:${clientAddress}`, 20, 15 * 60 * 1000)) {
      return errorResponse(c, "Too many sign-in attempts. Please try again later.", 429);
    }
    const body = await c.req.json();
    const role = body.role as PortalRole;
    const identifier = String(body.identifier ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!["student", "faculty", "volunteer"].includes(role) || !identifier || !password) {
      return errorResponse(c, "Enter your account ID and password.");
    }
    let email = identifier;
    if (role !== "student") {
      const identity = await kv.get(`identity:${role}:${identifier}`);
      email = identity?.email ?? (identifier.includes("@") ? identifier : `${identifier}@campusconnect.local`);
    }
    const { data, error } = await publicClient().auth.signInWithPassword({ email, password });
    if (error || !data.session || !data.user) return errorResponse(c, "The supplied credentials are incorrect.", 401);
    let profile = await kv.get(`profile:${data.user.id}`) as Profile | null;
    if (!profile && role !== "student" && data.user.user_metadata?.role === role) {
      profile = {
        id: data.user.id,
        role,
        name: String(data.user.user_metadata.name ?? portalName(role)),
        email,
        identifier: String(data.user.user_metadata.identifier ?? identifier).toLowerCase(),
      };
      await kv.mset(
        [`profile:${profile.id}`, `identity:${role}:${profile.identifier}`],
        [profile, { userId: profile.id, email }],
      );
    }
    if (!profile || profile.role !== role) return errorResponse(c, "This account cannot access the selected portal.", 403);
    return c.json({ profile: await withSignedProfile(profile), accessToken: data.session.access_token, refreshToken: data.session.refresh_token });
  } catch (error) {
    console.log("Login error:", error);
    return errorResponse(c, "Unable to sign in.", 500);
  }
});

app.post(`${route}/auth/forgot-password`, async (c) => {
  try {
    const clientAddress = c.req.header("x-forwarded-for") ?? "unknown";
    if (!await enforceRateLimit(`password-reset:${clientAddress}`, 5, 60 * 60 * 1000)) {
      return errorResponse(c, "Too many reset requests. Please try again later.", 429);
    }
    const { email, redirectTo } = await c.req.json();
    const normalizedEmail = String(email ?? "").trim().toLowerCase();
    if (!normalizedEmail) return errorResponse(c, "Enter your student email address.");
    const redirectUrl = String(redirectTo ?? "");
    await publicClient().auth.resetPasswordForEmail(
      normalizedEmail,
      redirectUrl.startsWith("https://") || redirectUrl.startsWith("http://localhost")
        ? { redirectTo: redirectUrl }
        : undefined,
    );
    return c.json({ success: true });
  } catch {
    return errorResponse(c, "Unable to request a password reset.", 500);
  }
});

app.post(`${route}/auth/reset-password`, async (c) => {
  try {
    const token = c.req.header("Authorization")?.replace(/^Bearer\s+/i, "");
    const { password } = await c.req.json();
    if (!token) return errorResponse(c, "This recovery link is invalid or has expired.", 401);
    if (String(password ?? "").length < 8) return errorResponse(c, "Password must contain at least 8 characters.");
    const { data, error } = await admin().auth.getUser(token);
    if (error || !data.user) return errorResponse(c, "This recovery link is invalid or has expired.", 401);
    const { error: updateError } = await admin().auth.admin.updateUserById(data.user.id, { password: String(password) });
    if (updateError) return errorResponse(c, updateError.message, 400);
    return c.json({ success: true });
  } catch {
    return errorResponse(c, "Unable to update your password.", 500);
  }
});

app.post(`${route}/auth/refresh`, async (c) => {
  try {
    const { refreshToken } = await c.req.json();
    const { data, error } = await publicClient().auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) return errorResponse(c, "Your session has expired.", 401);
    return c.json({ accessToken: data.session.access_token, refreshToken: data.session.refresh_token });
  } catch {
    return errorResponse(c, "Unable to refresh session.", 401);
  }
});

app.get(`${route}/auth/me`, async (c) => {
  const profile = await getAuthenticatedProfile(c);
  return profile ? c.json({ profile: await withSignedProfile(profile) }) : errorResponse(c, "Unauthorized.", 401);
});

app.put(`${route}/auth/profile`, async (c) => {
  try {
    const profile = await getAuthenticatedProfile(c);
    if (!profile) return errorResponse(c, "Unauthorized.", 401);
    if (profile.role !== "student") return errorResponse(c, "Only students can update this profile.", 403);
    const body = await c.req.json();
    const name = String(body.name ?? "").trim();
    const year = String(body.year ?? "").trim();
    const branch = String(body.branch ?? "").trim().toUpperCase();
    const bio = String(body.bio ?? "").trim();
    const mobile = String(body.mobile ?? "").trim();
    const personalEmail = String(body.personalEmail ?? "").trim().toLowerCase();
    const githubUrl = String(body.githubUrl ?? "").trim();
    const linkedinUrl = String(body.linkedinUrl ?? "").trim();
    const profileVisibility = body.profileVisibility === "private" ? "private" : "campus";
    const profileNotifications = body.profileNotifications !== false;
    const cleanList = (value: unknown, limit: number) => Array.isArray(value)
      ? [...new Set(value.map((item) => String(item).trim().slice(0, 160)).filter(Boolean))].slice(0, limit)
      : [];
    if (!name || name.length > 100
      || !["1st year", "2nd year", "3rd year", "4th year"].includes(year)
      || !["CSE", "CSM", "ECE", "EEE", "CIVIL", "MECHANICAL"].includes(branch)) {
      return errorResponse(c, "Enter a valid name, academic year, and department.");
    }
    if (mobile && !/^\+?[0-9\s()-]{7,20}$/.test(mobile)) {
      return errorResponse(c, "Enter a valid mobile number.");
    }
    if (personalEmail && (personalEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(personalEmail))) {
      return errorResponse(c, "Enter a valid personal email address.");
    }
    if (bio.length > 500) return errorResponse(c, "Keep your bio under 500 characters.");
    const isAllowedProfileUrl = (value: string, hostname: string) => {
      if (!value) return true;
      if (value.length > 300) return false;
      try {
        const url = new URL(value);
        return url.protocol === "https:" && (url.hostname === hostname || url.hostname.endsWith(`.${hostname}`));
      } catch {
        return false;
      }
    };
    if (!isAllowedProfileUrl(githubUrl, "github.com") || !isAllowedProfileUrl(linkedinUrl, "linkedin.com")) {
      return errorResponse(c, "Enter valid HTTPS GitHub and LinkedIn profile links.");
    }
    const updatedProfile: Profile = {
      ...profile,
      name,
      year,
      branch,
      bio,
      mobile,
      personalEmail,
      githubUrl,
      linkedinUrl,
      technicalSkills: cleanList(body.technicalSkills, 30),
      interests: cleanList(body.interests, 30),
      domains: cleanList(body.domains, 30),
      currentProjects: cleanList(body.currentProjects, 20),
      pastProjects: cleanList(body.pastProjects, 30),
      teammateProjects: cleanList(body.teammateProjects, 20),
      hackathons: cleanList(body.hackathons, 30),
      certifications: cleanList(body.certifications, 30),
      awards: cleanList(body.awards, 30),
      clubs: cleanList(body.clubs, 20),
      volunteerClubs: cleanList(body.volunteerClubs, 20),
      registeredEvents: cleanList(body.registeredEvents, 50),
      attendedEvents: cleanList(body.attendedEvents, 100),
      profileVisibility,
      profileNotifications,
    };
    const { error } = await admin().auth.admin.updateUserById(profile.id, {
      user_metadata: { name, role: profile.role },
    });
    if (error) return errorResponse(c, error.message, 400);
    await kv.set(`profile:${profile.id}`, updatedProfile);
    return c.json({ profile: await withSignedProfile(updatedProfile) });
  } catch (error) {
    console.log("Profile update error:", error);
    return errorResponse(c, "Unable to update your profile.", 500);
  }
});

app.post(`${route}/auth/profile/assets/:kind`, async (c) => {
  try {
    const profile = await getAuthenticatedProfile(c);
    if (!profile) return errorResponse(c, "Unauthorized.", 401);
    if (profile.role !== "student") return errorResponse(c, "Only students can update profile files.", 403);
    const kind = c.req.param("kind");
    if (kind !== "photo" && kind !== "resume") return errorResponse(c, "Choose a valid profile file type.");
    const form = await c.req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return errorResponse(c, "Choose a file to upload.");
    const isPhoto = kind === "photo";
    const allowedTypes = isPhoto
      ? new Set(["image/jpeg", "image/png", "image/webp"])
      : new Set(["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]);
    const maxSize = isPhoto ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
    if (!allowedTypes.has(file.type) || file.size > maxSize) {
      return errorResponse(c, isPhoto
        ? "Upload a JPG, PNG, or WebP photo no larger than 5 MB."
        : "Upload a PDF, DOC, or DOCX resume no larger than 10 MB.");
    }
    const client = admin();
    const { error: bucketError } = await client.storage.createBucket(attachmentBucket, { public: false });
    if (bucketError && !bucketError.message.toLowerCase().includes("already exists")) {
      return errorResponse(c, bucketError.message, 500);
    }
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const path = `profiles/${profile.id}/${kind}-${crypto.randomUUID()}-${safeName}`;
    const { error: uploadError } = await client.storage.from(attachmentBucket).upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    if (uploadError) return errorResponse(c, uploadError.message, 500);
    const previousPath = isPhoto ? profile.photoPath : profile.resumePath;
    if (previousPath) {
      const { error: removeError } = await client.storage.from(attachmentBucket).remove([previousPath]);
      if (removeError) console.log("Profile asset cleanup error:", removeError);
    }
    const updatedProfile: Profile = isPhoto
      ? { ...profile, photoPath: path }
      : { ...profile, resumePath: path, resumeName: file.name };
    await kv.set(`profile:${profile.id}`, updatedProfile);
    return c.json({ profile: await withSignedProfile(updatedProfile) }, 201);
  } catch (error) {
    console.log("Profile asset upload error:", error);
    return errorResponse(c, "Unable to upload this profile file.", 500);
  }
});

app.get(`${route}/group-finder/subgroups`, async (c) => {
  const profile = await getAuthenticatedProfile(c);
  if (!profile) return errorResponse(c, "Unauthorized.", 401);
  if (profile.role !== "student") return errorResponse(c, "Only students can access Group Finder.", 403);
  const parentGroup = String(c.req.query("parent") ?? "").trim();
  if (!groupFinderParents.has(parentGroup)) return errorResponse(c, "Choose a valid parent group.");
  const subgroups = (await kv.getByPrefix("group-subgroup:"))
    .filter((subgroup) => subgroup.parentGroup === parentGroup)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return c.json({ subgroups });
});

app.post(`${route}/group-finder/subgroups`, async (c) => {
  try {
    const profile = await getAuthenticatedProfile(c);
    if (!profile) return errorResponse(c, "Unauthorized.", 401);
    if (profile.role !== "student") return errorResponse(c, "Only students can create Group Finder teams.", 403);
    if (!await enforceRateLimit(`group-create:${profile.id}`, 20, 24 * 60 * 60 * 1000)) {
      return errorResponse(c, "You have created too many teams today. Please try again later.", 429);
    }
    const body = await c.req.json();
    const parentGroup = String(body.parentGroup ?? "").trim();
    const teamName = String(body.teamName ?? "").trim();
    const teamLeadName = String(body.teamLeadName ?? "").trim();
    const requirements = String(body.requirements ?? "").trim();
    const size = Number(body.size);
    const remarks = String(body.remarks ?? "").trim();
    if (!groupFinderParents.has(parentGroup)) return errorResponse(c, "Choose a valid parent group.");
    if (!teamName || teamName.length > 100 || !teamLeadName || teamLeadName.length > 100) {
      return errorResponse(c, "Enter a valid team name and team lead name.");
    }
    if (!requirements || requirements.length > 1_000) {
      return errorResponse(c, "Describe the team requirements in 1,000 characters or fewer.");
    }
    if (!Number.isInteger(size) || size < 2 || size > 50) {
      return errorResponse(c, "Team size must be between 2 and 50.");
    }
    if (remarks.length > 1_000) return errorResponse(c, "Keep remarks under 1,000 characters.");
    const subgroup = {
      id: crypto.randomUUID(),
      parentGroup,
      teamName,
      teamLeadName,
      requirements,
      size,
      remarks,
      creatorId: profile.id,
      createdAt: new Date().toISOString(),
    };
    await kv.set(`group-subgroup:${subgroup.id}`, subgroup);
    return c.json({ subgroup }, 201);
  } catch (error) {
    console.log("Group Finder team creation error:", error);
    return errorResponse(c, "Unable to create this team.", 500);
  }
});

app.get(`${route}/group-finder/join-requests`, async (c) => {
  const profile = await getAuthenticatedProfile(c);
  if (!profile) return errorResponse(c, "Unauthorized.", 401);
  if (profile.role !== "student") return errorResponse(c, "Only students can access Group Finder requests.", 403);
  const requests = (await kv.getByPrefix("group-join-request:"))
    .filter((request) => request.teamLeaderId === profile.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return c.json({ requests });
});

app.post(`${route}/group-finder/subgroups/:id/join-requests`, async (c) => {
  try {
    const profile = await getAuthenticatedProfile(c);
    if (!profile) return errorResponse(c, "Unauthorized.", 401);
    if (profile.role !== "student") return errorResponse(c, "Only students can request to join teams.", 403);
    const subgroup = await kv.get(`group-subgroup:${c.req.param("id")}`);
    if (!subgroup) return errorResponse(c, "This team could not be found.", 404);
    if (subgroup.creatorId === profile.id) return errorResponse(c, "You already lead this team.");
    const existingRequests = await kv.getByPrefix("group-join-request:");
    const duplicate = existingRequests.find((request) =>
      request.subgroupId === subgroup.id
      && request.requesterId === profile.id
      && request.status === "pending"
    );
    if (duplicate) return c.json({ joinRequest: duplicate });
    const joinRequest = {
      id: crypto.randomUUID(),
      subgroupId: subgroup.id,
      parentGroup: subgroup.parentGroup,
      teamName: subgroup.teamName,
      teamLeaderId: subgroup.creatorId,
      requesterId: profile.id,
      requesterName: profile.name,
      requesterEmail: profile.email,
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    await kv.set(`group-join-request:${joinRequest.id}`, joinRequest);
    return c.json({ joinRequest }, 201);
  } catch (error) {
    console.log("Group join request error:", error);
    return errorResponse(c, "Unable to send this join request.", 500);
  }
});

app.get(`${route}/posts`, async (c) => {
  if (!await getAuthenticatedProfile(c)) return errorResponse(c, "Unauthorized.", 401);
  const posts = await kv.getByPrefix("post:");
  posts.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  return c.json({ posts: await Promise.all(posts.map(withSignedHero)) });
});

app.put(`${route}/posts/:id`, async (c) => {
  const profile = await getAuthenticatedProfile(c);
  if (!profile) return errorResponse(c, "Unauthorized.", 401);
  if (profile.role === "student") return errorResponse(c, "Students cannot publish posts.", 403);
  if (!await enforceRateLimit(`post-write:${profile.id}`, 30, 60 * 60 * 1000)) {
    return errorResponse(c, "Too many post updates. Please try again later.", 429);
  }
  const id = c.req.param("id");
  const existingPost = await kv.get(`post:${id}`);
  if (existingPost && existingPost.authorId !== profile.id) {
    return errorResponse(c, "Only the original creator can edit this post.", 403);
  }
  const body = await c.req.json();
  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim();
  const sections = Array.isArray(body.sections) ? body.sections.map(String) : [];
  if (!title || !description || sections.length === 0) {
    return errorResponse(c, "A title, description, and at least one section are required.");
  }
  const allowedSections = new Set(["Official", "Clubs", "Sports", "Beyond Campus"]);
  if (title.length > 200 || description.length > 10_000 || sections.length > 5 || sections.some((section) => !allowedSections.has(section))) {
    return errorResponse(c, "Post content exceeds the allowed limits or contains an invalid section.");
  }
  const post = {
    id,
    title,
    description,
    sections,
    authorId: existingPost?.authorId ?? profile.id,
    authorName: existingPost?.authorName ?? profile.name,
    authorRole: existingPost?.authorRole ?? profile.role,
    attachmentCount: Number(body.attachmentCount ?? 0),
    attachmentPaths: Array.isArray(body.attachmentPaths) ? body.attachmentPaths.map(String) : existingPost?.attachmentPaths ?? [],
    eventDate: String(body.eventDate ?? ""),
    heroImage: String(body.heroImage ?? ""),
    heroPath: String(body.heroPath ?? existingPost?.heroPath ?? ""),
    links: Array.isArray(body.links) ? body.links.map(String) : [],
    club: String(body.club ?? ""),
    targetYears: Array.isArray(body.targetYears) ? body.targetYears.map(String) : [],
    targetBranches: Array.isArray(body.targetBranches) ? body.targetBranches.map(String) : [],
    targetClassSections: Array.isArray(body.targetClassSections) ? body.targetClassSections.map(String) : [],
    createdAt: existingPost?.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const previousPaths = Array.isArray(existingPost?.attachmentPaths) ? existingPost.attachmentPaths : [];
  const removedPaths = previousPaths.filter((path: string) => !post.attachmentPaths.includes(path));
  if (removedPaths.length > 0) {
    const { error } = await admin().storage.from(attachmentBucket).remove(removedPaths);
    if (error) console.log("Replaced attachment cleanup error:", error);
  }
  await kv.set(`post:${id}`, post);
  await broadcastChange("posts");
  return c.json({ post: await withSignedHero(post) });
});

app.delete(`${route}/posts/:id`, async (c) => {
  const profile = await getAuthenticatedProfile(c);
  if (!profile) return errorResponse(c, "Unauthorized.", 401);
  const id = c.req.param("id");
  const post = await kv.get(`post:${id}`);
  if (!post) return errorResponse(c, "Post not found.", 404);
  if (post.authorId !== profile.id) return errorResponse(c, "Only the original creator can delete this post.", 403);
  const attachmentPaths = Array.isArray(post.attachmentPaths) ? post.attachmentPaths : [];
  if (attachmentPaths.length > 0) {
    const { error } = await admin().storage.from(attachmentBucket).remove(attachmentPaths);
    if (error) console.log("Attachment cleanup error:", error);
  }
  await kv.del(`post:${id}`);
  await broadcastChange("posts");
  return c.json({ success: true });
});

app.post(`${route}/uploads`, async (c) => {
  const profile = await getAuthenticatedProfile(c);
  if (!profile) return errorResponse(c, "Unauthorized.", 401);
  if (profile.role === "student") return errorResponse(c, "Students cannot upload post attachments.", 403);
  if (!await enforceRateLimit(`upload:${profile.id}`, 20, 60 * 60 * 1000)) {
    return errorResponse(c, "Too many uploads. Please try again later.", 429);
  }
  const form = await c.req.formData();
  const files = form.getAll("files").filter((item): item is File => item instanceof File);
  if (files.length === 0) return errorResponse(c, "Choose at least one file to upload.");
  if (files.length > 10) return errorResponse(c, "Upload no more than 10 files at once.");
  const allowedTypes = new Set([
    "image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf",
    "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ]);
  if (files.some((file) => file.size > 10 * 1024 * 1024 || !allowedTypes.has(file.type))) {
    return errorResponse(c, "Each attachment must be a supported image or document no larger than 10 MB.");
  }
  const client = admin();
  const { error: bucketError } = await client.storage.createBucket(attachmentBucket, { public: false });
  if (bucketError && !bucketError.message.toLowerCase().includes("already exists")) {
    return errorResponse(c, bucketError.message, 500);
  }
  if (bucketError?.message.toLowerCase().includes("already exists")) {
    const { error: updateBucketError } = await client.storage.updateBucket(attachmentBucket, { public: false });
    if (updateBucketError) return errorResponse(c, updateBucketError.message, 500);
  }
  const uploads = [];
  for (const file of files) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const path = `${profile.id}/${crypto.randomUUID()}-${safeName}`;
    const { error } = await client.storage.from(attachmentBucket).upload(path, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });
    if (error) return errorResponse(c, error.message, 500);
    const { data, error: signedUrlError } = await client.storage.from(attachmentBucket).createSignedUrl(path, 60 * 60);
    if (signedUrlError) return errorResponse(c, signedUrlError.message, 500);
    uploads.push({ name: file.name, type: file.type, url: data.signedUrl, path });
  }
  return c.json({ uploads }, 201);
});

app.post(`${route}/section-change-requests`, async (c) => {
  const profile = await getAuthenticatedProfile(c);
  if (!profile) return errorResponse(c, "Unauthorized.", 401);
  if (profile.role !== "student") return errorResponse(c, "Only students can request a section change.", 403);
  if (!await enforceRateLimit(`section-request:${profile.id}`, 5, 24 * 60 * 60 * 1000)) {
    return errorResponse(c, "You have submitted too many section-change requests today.", 429);
  }
  const body = await c.req.json();
  const requestedSection = String(body.requestedSection ?? "").toUpperCase();
  const reason = String(body.reason ?? "").trim();
  if (!["A", "B", "C", "D", "E"].includes(requestedSection) || requestedSection === profile.section) {
    return errorResponse(c, "Choose a different valid section.");
  }
  const request = {
    id: crypto.randomUUID(),
    studentId: profile.id,
    studentName: profile.name,
    currentSection: profile.section ?? "",
    requestedSection,
    reason: reason.slice(0, 2_000),
    status: "pending",
    readAt: null,
    createdAt: new Date().toISOString(),
  };
  await kv.set(`section-request:${request.id}`, request);
  await broadcastChange("section-requests");
  return c.json({ request }, 201);
});

app.get(`${route}/section-change-requests`, async (c) => {
  const profile = await getAuthenticatedProfile(c);
  if (!profile) return errorResponse(c, "Unauthorized.", 401);
  if (profile.role !== "faculty") return errorResponse(c, "Only faculty can view section change requests.", 403);
  const requests = await kv.getByPrefix("section-request:");
  requests.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return c.json({ requests });
});

app.put(`${route}/section-change-requests/:id`, async (c) => {
  const profile = await getAuthenticatedProfile(c);
  if (!profile) return errorResponse(c, "Unauthorized.", 401);
  if (profile.role !== "faculty") return errorResponse(c, "Only faculty can review section change requests.", 403);
  const id = c.req.param("id");
  const request = await kv.get(`section-request:${id}`);
  if (!request) return errorResponse(c, "Request not found.", 404);
  const { status } = await c.req.json();
  if (!["approved", "declined"].includes(status)) return errorResponse(c, "Choose a valid request decision.");
  const updatedRequest = {
    ...request,
    status,
    reviewedBy: profile.id,
    reviewedAt: new Date().toISOString(),
    readAt: request.readAt ?? new Date().toISOString(),
  };
  await kv.set(`section-request:${id}`, updatedRequest);
  if (status === "approved" && request.studentId) {
    const studentProfile = await kv.get(`profile:${request.studentId}`) as Profile | null;
    if (studentProfile?.role === "student") {
      await kv.set(`profile:${studentProfile.id}`, { ...studentProfile, section: request.requestedSection });
    }
  }
  await broadcastChange("section-requests");
  return c.json({ request: updatedRequest });
});

app.post(`${route}/section-change-requests/read`, async (c) => {
  const profile = await getAuthenticatedProfile(c);
  if (!profile) return errorResponse(c, "Unauthorized.", 401);
  if (profile.role !== "faculty") return errorResponse(c, "Only faculty can read these notifications.", 403);
  const requests = await kv.getByPrefix("section-request:");
  const unreadRequests = requests.filter((request) => !request.readAt);
  if (unreadRequests.length > 0) {
    await kv.mset(
      unreadRequests.map((request) => `section-request:${request.id}`),
      unreadRequests.map((request) => ({ ...request, readAt: new Date().toISOString() })),
    );
    await broadcastChange("section-requests");
  }
  return c.json({ success: true });
});

Deno.serve(app.fetch);
