import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  completePasswordReset,
  createGroupFinderSubgroup,
  deletePost,
  getGroupJoinRequests,
  getGroupFinderSubgroups,
  getPosts,
  login,
  logout,
  registerStudent,
  requestPasswordReset,
  requestToJoinGroup,
  restoreProfile,
  savePost,
  subscribeToBackendChanges,
  updateStudentProfile,
  uploadAttachments,
  uploadProfileAsset,
  type PortalRole,
  type StudentProfileUpdate,
  type UserProfile,
} from "./api";

type IconName =
  | "home"
  | "calendar"
  | "megaphone"
  | "users"
  | "user"
  | "bookmark"
  | "search"
  | "bell"
  | "plus"
  | "arrow"
  | "clock"
  | "location"
  | "shield"
  | "graduation"
  | "chevron"
  | "check"
  | "close"
  | "menu"
  | "upload"
  | "eye"
  | "eyeOff"
  | "swap"
  | "globe"
  | "palette"
  | "sun"
  | "moon"
  | "edit";


type ProfileSection =
  | "Overview"
  | "Contact"
  | "Skills"
  | "Projects"
  | "Resume"
  | "Achievements"
  | "My Clubs"
  | "My Activity"
  | "Settings";
function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  const paths: Record<IconName, ReactNode> = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9" /><path d="M9 20v-6h6v6" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    megaphone: <><path d="m3 11 15-5v12L3 14v-3Z" /><path d="M11.6 16.3 13 21H7l-1.8-6" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    bookmark: <path d="M6 3h12v18l-6-4-6 4V3Z" />,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    location: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></>,
    graduation: <><path d="m2 10 10-5 10 5-10 5L2 10Z" /><path d="M6 12.5V17c3 2 9 2 12 0v-4.5M22 10v6" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    check: <path d="m5 12 4 4L19 6" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    upload: <><path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M5 14v5h14v-5" /></>,
    eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="2.5" /></>,
    eyeOff: <><path d="m3 3 18 18" /><path d="M10.6 6.2A11 11 0 0 1 12 6c6.5 0 10 6 10 6a16 16 0 0 1-2 2.8M6.6 6.6C3.6 8.3 2 12 2 12s3.5 6 10 6a10 10 0 0 0 4.1-.8" /></>,
    swap: <><path d="M7 7h12l-3-3" /><path d="m19 7-3 3" /><path d="M17 17H5l3 3" /><path d="m5 17 3-3" /></>,
    globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.3 3 14.7 0 18M12 3c-3 3.3-3 14.7 0 18" /></>,
    palette: <><circle cx="12" cy="12" r="9" /><circle cx="8" cy="9" r="1" /><circle cx="12" cy="7" r="1" /><circle cx="16" cy="9" r="1" /><path d="M15 16c0 1.1-.9 2-2 2h-1a2 2 0 0 1 0-4h1" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
    moon: <path d="M20.5 14.2A8 8 0 0 1 9.8 3.5 9 9 0 1 0 20.5 14.2Z" />,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
  };

  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function AppButton({
  children,
  className = "",
  onClick,
  label,
  type = "button",
  disabled = false,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  label?: string;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return <button type={type} onClick={onClick} aria-label={label} disabled={disabled} className={`cursor-pointer transition-all duration-200 ease-out active:scale-[0.98] ${className}`}>{children}</button>;
}

function LinkifiedText({ text }: { text: string }) {
  return (
    <>
      {text.split(/((?:https?:\/\/|www\.)[^\s]+)/gi).map((part, index) => {
        if (!/^(?:https?:\/\/|www\.)/i.test(part)) return part;
        const trailingPunctuation = part.match(/[),.!?;:]+$/)?.[0] ?? "";
        const linkText = trailingPunctuation ? part.slice(0, -trailingPunctuation.length) : part;
        const href = linkText.startsWith("www.") ? `https://${linkText}` : linkText;
        return (
          <span key={`${linkText}-${index}`}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-brand-light underline decoration-brand-light/50 underline-offset-2 transition-colors hover:text-white hover:decoration-white"
            >
              {linkText}
            </a>
            {trailingPunctuation}
          </span>
        );
      })}
    </>
  );
}

function extractLinks(text: string) {
  const matches = text.match(/(?:https?:\/\/|www\.)[^\s<]+/gi) ?? [];
  return [...new Set(matches.map((match) => {
    const cleanedLink = match.replace(/[),.!?;:]+$/, "");
    return cleanedLink.startsWith("www.") ? `https://${cleanedLink}` : cleanedLink;
  }))];
}

function inferClubFromContent(text: string) {
  const normalizedText = text.toLowerCase();
  const clubAliases: Record<string, string[]> = {
    "Training and Placement Club": ["training and placement", "placement club", "t&p club"],
    "Coders Club": ["coders club", "coding club", "programming club"],
    "Centre for Innovation and Entrepreneurship Club": ["centre for innovation", "center for innovation", "entrepreneurship club", "cie club"],
    "IEEE Club": ["ieee club", "ieee student"],
    "English Club": ["english club", "literary club", "public speaking club"],
  };

  return Object.entries(clubAliases).find(([, aliases]) => aliases.some((alias) => normalizedText.includes(alias)))?.[0] ?? "";
}

function inferPostSections(text: string, role: PortalRole, detectedClub: string) {
  const normalizedText = text.toLowerCase();
  const sectionKeywords: Record<string, string[]> = {
    Sports: ["sport", "tournament", "match", "cricket", "football", "basketball", "volleyball", "athletic", "trial", "team selection"],
    "Beyond Campus": ["internship", "scholarship", "competition", "hackathon", "career", "placement", "job", "off-campus", "industry", "external opportunity"],
    Clubs: ["club", "society", "chapter", "student community", "member meetup", "open mic", "coding challenge"],
    Official: ["official", "notice", "administration", "university", "campus", "holiday", "closure", "deadline", "registration", "policy"],
  };

  const inferredSections = Object.entries(sectionKeywords)
    .filter(([, keywords]) => keywords.some((keyword) => normalizedText.includes(keyword)))
    .map(([section]) => section);

  if (detectedClub && !inferredSections.includes("Clubs")) inferredSections.push("Clubs");
  return inferredSections.length > 0 ? inferredSections : [role === "volunteer" ? "Clubs" : "Official"];
}

function MultiSelect({
  label,
  options,
  selected,
  onChange,
  allLabel,
}: {
  label: string;
  options: string[];
  selected: string[];
  onChange: (items: string[]) => void;
  allLabel: string;
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (detailsRef.current?.open && !detailsRef.current.contains(event.target as Node)) {
        detailsRef.current.removeAttribute("open");
      }
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, []);

  const toggleItem = (item: string) => {
    onChange(selected.includes(item) ? selected.filter((value) => value !== item) : [...selected, item]);
  };

  return (
    <div>
      <p className="mb-2 text-xs font-bold text-ink">{label}</p>
      <details ref={detailsRef} className="group relative">
        <summary className="flex cursor-pointer list-none items-center justify-between rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none transition hover:border-brand focus:ring-4 focus:ring-brand-soft">
          <span className={selected.length ? "font-semibold text-ink" : "text-muted"}>
            {selected.length === 0 ? allLabel : selected.length === 1 ? selected[0] : `${selected.length} selected`}
          </span>
          <Icon name="chevron" className="size-4 rotate-90 text-muted transition group-open:-rotate-90" />
        </summary>
        <div className="absolute left-0 right-0 top-full z-20 mt-2 max-h-64 overflow-y-auto rounded-xl border border-line bg-panel p-2 shadow-xl">
          <AppButton onClick={() => onChange([])} className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-semibold ${selected.length === 0 ? "bg-brand-soft text-brand" : "text-muted hover:bg-surface"}`}>
            <span className={`grid size-4 place-items-center rounded border ${selected.length === 0 ? "border-brand bg-brand text-white" : "border-slate-300"}`}>{selected.length === 0 && <Icon name="check" className="size-3" />}</span>
            {allLabel}
          </AppButton>
          {options.map((item) => {
            const checked = selected.includes(item);
            return (
              <AppButton key={item} onClick={() => toggleItem(item)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-semibold ${checked ? "bg-brand-soft text-brand" : "text-ink hover:bg-surface"}`}>
                <span className={`grid size-4 place-items-center rounded border ${checked ? "border-brand bg-brand text-white" : "border-slate-300"}`}>{checked && <Icon name="check" className="size-3" />}</span>
                {item}
              </AppButton>
            );
          })}
        </div>
      </details>
    </div>
  );
}

function ProfileListEditor({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  placeholder: string;
}) {
  return (
    <label className="sm:col-span-2">
      <span className="mb-2 block text-xs font-bold text-ink">{label}</span>
      <textarea
        value={value.join("\n")}
        onChange={(event) => onChange(event.target.value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean))}
        rows={3}
        placeholder={placeholder}
        className="w-full resize-y rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
      />
      <span className="mt-1 block text-[10px] font-semibold text-muted">Enter one item per line.</span>
    </label>
  );
}

function ProfileTagList({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) return <p className="mt-5 text-xs font-bold text-muted">{empty}</p>;
  return (
    <div className="mt-5 flex flex-wrap gap-2">
      {items.map((item) => (
        <span key={item} className="rounded-full bg-brand-soft px-3 py-1.5 text-xs font-bold text-brand">{item}</span>
      ))}
    </div>
  );
}

type Theme = "default" | "light" | "dark";

const themes: { value: Theme; label: string; icon: IconName }[] = [
  { value: "default", label: "Default", icon: "palette" },
  { value: "light", label: "Light", icon: "sun" },
  { value: "dark", label: "Dark", icon: "moon" },
];

type SharedPost = {
  id: string;
  title: string;
  description: string;
  sections: string[];
  authorRole: PortalRole;
  attachmentCount: number;
  eventDate: string;
  heroImage: string;
  links: string[];
  club: string;
  authorId?: string;
  authorName?: string;
  createdAt?: string;
  updatedAt?: string;
  targetYears?: string[];
  targetBranches?: string[];
  targetClassSections?: string[];
  attachmentPaths?: string[];
  heroPath?: string;
};

type FinderSubgroup = {
  id: string;
  parentGroup: string;
  teamName: string;
  teamLeadName: string;
  requirements: string;
  size: number;
  remarks: string;
  creatorId: string;
  createdAt: string;
};

type GroupJoinRequest = {
  id: string;
  subgroupId: string;
  parentGroup: string;
  teamName: string;
  teamLeaderId: string;
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  status: "pending";
  createdAt: string;
};

const campusClubs = [
  ["T&P", "Training and Placement Club", "Build career readiness through placement preparation, workshops, and industry sessions.", "Career development", "bg-violet-100 text-violet-700"],
  ["CC", "Coders Club", "Practice problem-solving, collaborate on projects, and grow your programming skills.", "Technology", "bg-sky-100 text-sky-700"],
  ["CIE", "Centre for Innovation and Entrepreneurship Club", "Turn ideas into impact through innovation challenges, mentorship, and startup support.", "Innovation", "bg-amber-100 text-amber-700"],
  ["IEEE", "IEEE Club", "Connect with the global engineering community through technical events and research.", "Engineering", "bg-indigo-100 text-indigo-700"],
  ["EC", "English Club", "Strengthen communication, public speaking, writing, and literary appreciation.", "Communication", "bg-emerald-100 text-emerald-700"],
] as const;

function ThemeSwitcher({ theme, onChange, compact = false }: { theme: Theme; onChange: (theme: Theme) => void; compact?: boolean }) {
  return (
    <div className={`rounded-2xl border border-line bg-surface p-1 ${compact ? "inline-flex" : "grid grid-cols-3"}`} role="group" aria-label="Color theme">
      {themes.map((option) => (
        <AppButton
          key={option.value}
          label={`${option.label} theme`}
          onClick={() => onChange(option.value)}
          className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold ${
            theme === option.value ? "bg-panel text-brand shadow-sm" : "text-muted hover:text-ink"
          }`}
        >
          <Icon name={option.icon} className="size-4" />
          <span className={compact ? "hidden sm:inline" : ""}>{option.label}</span>
        </AppButton>
      ))}
    </div>
  );
}

function Dashboard({
  role,
  profile,
  onLogout,
  theme,
  onThemeChange,
  sharedPosts,
  onSavePost,
  onDeletePost,
  onGetFinderSubgroups,
  onCreateFinderSubgroup,
  onRequestToJoinGroup,
  onGetGroupJoinRequests,
  onUpdateProfile,
  onUploadProfileAsset,
}: {
  role: PortalRole;
  profile: UserProfile;
  onLogout: () => void;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  sharedPosts: SharedPost[];
  onSavePost: (post: SharedPost, attachments: File[]) => Promise<SharedPost>;
  onDeletePost: (post: SharedPost) => Promise<void>;
  onGetFinderSubgroups: (parentGroup: string) => Promise<FinderSubgroup[]>;
  onCreateFinderSubgroup: (input: {
    parentGroup: string;
    teamName: string;
    teamLeadName: string;
    requirements: string;
    size: number;
    remarks: string;
  }) => Promise<FinderSubgroup>;
  onRequestToJoinGroup: (subgroup: FinderSubgroup) => Promise<GroupJoinRequest>;
  onGetGroupJoinRequests: () => Promise<GroupJoinRequest[]>;
  onUpdateProfile: (input: StudentProfileUpdate) => Promise<UserProfile>;
  onUploadProfileAsset: (kind: "photo" | "resume", file: File) => Promise<UserProfile>;
}) {
  const [activeNav, setActiveNav] = useState("All");
  const [dismissedNoticeId, setDismissedNoticeId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [postSections, setPostSections] = useState<string[]>([]);
  const [postTitle, setPostTitle] = useState("");
  const [postDescription, setPostDescription] = useState("");
  const [postEventDate, setPostEventDate] = useState("");
  const [selectedYears, setSelectedYears] = useState<string[]>([]);
  const [selectedBranches, setSelectedBranches] = useState<string[]>([]);
  const [selectedClassSections, setSelectedClassSections] = useState<string[]>([]);
  const [publishedPost, setPublishedPost] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [query, setQuery] = useState("");
  const [sectionHistory, setSectionHistory] = useState<string[]>([]);
  const [selectedClub, setSelectedClub] = useState<string | null>(null);
  const [selectedFinderGroup, setSelectedFinderGroup] = useState<string | null>(null);
  const [finderSubgroups, setFinderSubgroups] = useState<FinderSubgroup[]>([]);
  const [finderGroupLoading, setFinderGroupLoading] = useState(false);
  const [finderGroupError, setFinderGroupError] = useState("");
  const [savedFinderSubgroups, setSavedFinderSubgroups] = useState<FinderSubgroup[]>(() => {
    try {
      const stored = localStorage.getItem(`campusconnect-saved-groups:${profile.id}`);
      return stored ? JSON.parse(stored) as FinderSubgroup[] : [];
    } catch {
      return [];
    }
  });
  const [requestedSubgroupIds, setRequestedSubgroupIds] = useState<Set<string>>(new Set());
  const [groupJoinRequests, setGroupJoinRequests] = useState<GroupJoinRequest[]>([]);
  const [sendingJoinRequestId, setSendingJoinRequestId] = useState<string | null>(null);
  const [teamName, setTeamName] = useState("");
  const [teamLeadName, setTeamLeadName] = useState(profile.name);
  const [teamRequirements, setTeamRequirements] = useState("");
  const [teamSize, setTeamSize] = useState("4");
  const [teamRemarks, setTeamRemarks] = useState("");
  const [creatingSubgroup, setCreatingSubgroup] = useState(false);
  const [subgroupModalOpen, setSubgroupModalOpen] = useState(false);
  const [selectedSharedPost, setSelectedSharedPost] = useState<SharedPost | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [composerError, setComposerError] = useState("");
  const [savingPost, setSavingPost] = useState(false);
  const [profileName, setProfileName] = useState(profile.name)
  const [profileYear, setProfileYear] = useState(profile.year ?? "1st year")
  const [profileBranch, setProfileBranch] = useState(profile.branch ?? "CSE")
  const [profileBio, setProfileBio] = useState(profile.bio ?? "")
  const [profileMobile, setProfileMobile] = useState(profile.mobile ?? "")
  const [profilePersonalEmail, setProfilePersonalEmail] = useState(profile.personalEmail ?? "")
  const [profileGithubUrl, setProfileGithubUrl] = useState(
    profile.githubUrl ?? "",
  )
  const [profileLinkedinUrl, setProfileLinkedinUrl] = useState(
    profile.linkedinUrl ?? "",
  )
  const [profileError, setProfileError] = useState("")
  const [savingProfile, setSavingProfile] = useState(false)
  const [editingProfileSection, setEditingProfileSection] = useState<ProfileSection | null>(null)
  const [activeProfileSection, setActiveProfileSection] =
    useState<ProfileSection>("Overview")
  const [profilePhoto, setProfilePhoto] = useState("")
  const [profileVisibility, setProfileVisibility] =
    useState<"campus" | "private">(profile.profileVisibility ?? "campus")
  const [profileNotifications, setProfileNotifications] = useState(profile.profileNotifications !== false)
  const [technicalSkills, setTechnicalSkills] = useState(profile.technicalSkills ?? [])
  const [profileInterests, setProfileInterests] = useState(profile.interests ?? [])
  const [profileDomains, setProfileDomains] = useState(profile.domains ?? [])
  const [currentProjects, setCurrentProjects] = useState(profile.currentProjects ?? [])
  const [pastProjects, setPastProjects] = useState(profile.pastProjects ?? [])
  const [teammateProjects, setTeammateProjects] = useState(profile.teammateProjects ?? [])
  const [hackathons, setHackathons] = useState(profile.hackathons ?? [])
  const [certifications, setCertifications] = useState(profile.certifications ?? [])
  const [awards, setAwards] = useState(profile.awards ?? [])
  const [profileClubs, setProfileClubs] = useState(profile.clubs ?? [])
  const [volunteerClubs, setVolunteerClubs] = useState(profile.volunteerClubs ?? [])
  const [registeredEvents, setRegisteredEvents] = useState(profile.registeredEvents ?? [])
  const [attendedEvents, setAttendedEvents] = useState(profile.attendedEvents ?? [])
  const [uploadingProfileAsset, setUploadingProfileAsset] = useState<"photo" | "resume" | null>(null)

  const chooseProfilePhoto = async (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return
    const reader = new FileReader()
    reader.onload = () =>
      setProfilePhoto(typeof reader.result === "string" ? reader.result : "")
    reader.readAsDataURL(file)
    setUploadingProfileAsset("photo")
    setProfileError("")
    try {
      await onUploadProfileAsset("photo", file)
      setProfilePhoto("")
      setPublishedPost("Profile photo updated successfully")
    } catch (error) {
      setProfilePhoto("")
      setProfileError(error instanceof Error ? error.message : "Unable to upload your profile photo.")
    } finally {
      setUploadingProfileAsset(null)
    }
  }

  const chooseResume = async (file?: File) => {
    if (!file) return
    setUploadingProfileAsset("resume")
    setProfileError("")
    try {
      await onUploadProfileAsset("resume", file)
      setPublishedPost("Resume updated successfully")
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : "Unable to upload your resume.")
    } finally {
      setUploadingProfileAsset(null)
    }
  }

  const openProfileEditor = (section: ProfileSection) => {
    setActiveProfileSection(section)
    setProfileName(profile.name)
    setProfileYear(profile.year ?? "1st year")
    setProfileBranch(profile.branch ?? "CSE")
    setProfileBio(profile.bio ?? "")
    setProfileMobile(profile.mobile ?? "")
    setProfilePersonalEmail(profile.personalEmail ?? "")
    setProfileGithubUrl(profile.githubUrl ?? "")
    setProfileLinkedinUrl(profile.linkedinUrl ?? "")
    setTechnicalSkills(profile.technicalSkills ?? [])
    setProfileInterests(profile.interests ?? [])
    setProfileDomains(profile.domains ?? [])
    setCurrentProjects(profile.currentProjects ?? [])
    setPastProjects(profile.pastProjects ?? [])
    setTeammateProjects(profile.teammateProjects ?? [])
    setHackathons(profile.hackathons ?? [])
    setCertifications(profile.certifications ?? [])
    setAwards(profile.awards ?? [])
    setProfileClubs(profile.clubs ?? [])
    setVolunteerClubs(profile.volunteerClubs ?? [])
    setRegisteredEvents(profile.registeredEvents ?? [])
    setAttendedEvents(profile.attendedEvents ?? [])
    setProfileVisibility(profile.profileVisibility ?? "campus")
    setProfileNotifications(profile.profileNotifications !== false)
    setProfileError("")
    setEditingProfileSection(section)
  }

  const getProfileInput = (overrides: Partial<StudentProfileUpdate> = {}): StudentProfileUpdate => ({
    name: profileName.trim(),
    year: profileYear,
    branch: profileBranch,
    bio: profileBio.trim(),
    mobile: profileMobile.trim(),
    personalEmail: profilePersonalEmail.trim(),
    githubUrl: profileGithubUrl.trim(),
    linkedinUrl: profileLinkedinUrl.trim(),
    technicalSkills,
    interests: profileInterests,
    domains: profileDomains,
    currentProjects,
    pastProjects,
    teammateProjects,
    hackathons,
    certifications,
    awards,
    clubs: profileClubs,
    volunteerClubs,
    registeredEvents,
    attendedEvents,
    profileVisibility,
    profileNotifications,
    ...overrides,
  })

  const persistProfile = async (overrides: Partial<StudentProfileUpdate> = {}) => {
    setSavingProfile(true)
    setProfileError("")
    try {
      await onUpdateProfile(getProfileInput(overrides))
      setPublishedPost("Profile updated successfully")
      return true
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : "Unable to update your profile.")
      return false
    } finally {
      setSavingProfile(false)
    }
  }

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (await persistProfile()) {
      setEditingProfileSection(null)
    }
  }

  const profileSectionEditor = (section: ProfileSection) => {
    if (editingProfileSection !== section) return null
    const editorTitles: Record<ProfileSection, string> = {
      Overview: "Edit overview",
      Contact: "Edit contact details",
      Skills: "Edit skills and interests",
      Projects: "Edit projects",
      Resume: "Replace resume",
      Achievements: "Edit achievements",
      "My Clubs": "Edit club memberships",
      "My Activity": "Edit event activity",
      Settings: "Edit settings",
    }
    return (
      <form onSubmit={saveProfile} className="mt-5 rounded-3xl border border-brand/20 bg-brand-soft/35 p-5 shadow-sm sm:p-6 md:col-span-3 lg:col-span-2">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand">Profile editor</p>
            <h3 className="mt-1 text-base font-extrabold text-navy">{editorTitles[section]}</h3>
          </div>
          <AppButton onClick={() => setEditingProfileSection(null)} label={`Close ${section} editor`} className="grid size-9 place-items-center rounded-xl bg-panel text-muted shadow-sm hover:text-ink">
            <Icon name="close" className="size-4" />
          </AppButton>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {section === "Overview" && (
            <>
              <label className="sm:col-span-2">
                <span className="mb-2 block text-xs font-bold text-ink">Full name</span>
                <input value={profileName} onChange={(event) => setProfileName(event.target.value)} maxLength={100} required className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/10" />
              </label>
              <label>
                <span className="mb-2 block text-xs font-bold text-ink">Academic year</span>
                <select value={profileYear} onChange={(event) => setProfileYear(event.target.value)} className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand">
                  {["1st year", "2nd year", "3rd year", "4th year"].map((year) => <option key={year}>{year}</option>)}
                </select>
              </label>
              <label>
                <span className="mb-2 block text-xs font-bold text-ink">Department</span>
                <select value={profileBranch} onChange={(event) => setProfileBranch(event.target.value)} className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand">
                  {["CSE", "CSM", "ECE", "EEE", "CIVIL", "MECHANICAL"].map((branch) => <option key={branch}>{branch}</option>)}
                </select>
              </label>
              <label className="sm:col-span-2">
                <span className="mb-2 block text-xs font-bold text-ink">Bio</span>
                <textarea value={profileBio} onChange={(event) => setProfileBio(event.target.value)} maxLength={500} rows={4} placeholder="Share your interests, goals, and what you are currently exploring." className="w-full resize-y rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand" />
                <span className="mt-1 block text-right text-[10px] font-semibold text-muted">{profileBio.length}/500</span>
              </label>
            </>
          )}
          {section === "Contact" && (
            <>
              <label>
                <span className="mb-2 block text-xs font-bold text-ink">Phone</span>
                <input type="tel" value={profileMobile} onChange={(event) => setProfileMobile(event.target.value)} maxLength={20} placeholder="+91 98765 43210" className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand" />
              </label>
              <label>
                <span className="mb-2 block text-xs font-bold text-ink">Personal email</span>
                <input type="email" value={profilePersonalEmail} onChange={(event) => setProfilePersonalEmail(event.target.value)} maxLength={254} placeholder="you@example.com" className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand" />
              </label>
              <label>
                <span className="mb-2 block text-xs font-bold text-ink">LinkedIn</span>
                <input type="url" value={profileLinkedinUrl} onChange={(event) => setProfileLinkedinUrl(event.target.value)} placeholder="https://linkedin.com/in/username" className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand" />
              </label>
              <label>
                <span className="mb-2 block text-xs font-bold text-ink">GitHub</span>
                <input type="url" value={profileGithubUrl} onChange={(event) => setProfileGithubUrl(event.target.value)} placeholder="https://github.com/username" className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand" />
              </label>
            </>
          )}
          {section === "Skills" && (
            <>
              <ProfileListEditor label="Technical skills" value={technicalSkills} onChange={setTechnicalSkills} placeholder={"React\nPython\nUI design"} />
              <ProfileListEditor label="Interests" value={profileInterests} onChange={setProfileInterests} placeholder={"Hackathons\nPhotography\nRobotics"} />
              <ProfileListEditor label="Domains" value={profileDomains} onChange={setProfileDomains} placeholder={"Web development\nArtificial intelligence"} />
            </>
          )}
          {section === "Projects" && (
            <>
              <ProfileListEditor label="Current projects" value={currentProjects} onChange={setCurrentProjects} placeholder={"Campus navigation app\nSmart attendance system"} />
              <ProfileListEditor label="Past projects" value={pastProjects} onChange={setPastProjects} placeholder={"Portfolio website\nWeather dashboard"} />
              <ProfileListEditor label="Projects looking for teammates" value={teammateProjects} onChange={setTeammateProjects} placeholder="Use the exact title of a current project" />
            </>
          )}
          {section === "Achievements" && (
            <>
              <ProfileListEditor label="Hackathons" value={hackathons} onChange={setHackathons} placeholder={"Northwood HackFest finalist\nCampus Code Sprint winner"} />
              <ProfileListEditor label="Certifications" value={certifications} onChange={setCertifications} placeholder={"AWS Cloud Foundations\nGoogle UX Design"} />
              <ProfileListEditor label="Awards" value={awards} onChange={setAwards} placeholder={"Dean's List 2026\nBest Club Volunteer"} />
            </>
          )}
          {section === "My Clubs" && (
            <>
              <ProfileListEditor label="Clubs joined" value={profileClubs} onChange={setProfileClubs} placeholder={"Coders Club\nIEEE Club"} />
              <ProfileListEditor label="Clubs where you volunteer" value={volunteerClubs} onChange={setVolunteerClubs} placeholder="Use the exact club name from Clubs joined" />
            </>
          )}
          {section === "My Activity" && (
            <>
              <ProfileListEditor label="Registered events" value={registeredEvents} onChange={setRegisteredEvents} placeholder={"Annual Tech Symposium\nOpen Mic Night"} />
              <ProfileListEditor label="Attended events" value={attendedEvents} onChange={setAttendedEvents} placeholder={"Freshers Welcome\nAI Workshop"} />
            </>
          )}
        </div>
        {profileError && <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-xs font-bold text-rose-600">{profileError}</p>}
        <div className="mt-5 flex justify-end">
          <AppButton type="submit" disabled={savingProfile} className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-60">
            <Icon name="check" className="size-4" /> {savingProfile ? "Saving..." : `Save ${section.toLowerCase()}`}
          </AppButton>
        </div>
      </form>
    )
  }

  const navigateToSection = (nextSection: string) => {
    setSelectedClub(null);
    setSelectedFinderGroup(null);
    if (nextSection === activeNav) return;
    setSectionHistory((history) => [...history, activeNav]);
    setActiveNav(nextSection);
  };

  const openFinderGroup = async (groupName: string) => {
    setSelectedFinderGroup(groupName)
    setFinderGroupLoading(true)
    setFinderGroupError("")
    try {
      setFinderSubgroups(await onGetFinderSubgroups(groupName))
    } catch (error) {
      setFinderGroupError(error instanceof Error ? error.message : "Unable to load teams in this group.")
    } finally {
      setFinderGroupLoading(false)
    }
  }

  useEffect(() => {
    onGetGroupJoinRequests().then(setGroupJoinRequests).catch(() => undefined)
  }, [])

  const toggleSavedSubgroup = (subgroup: FinderSubgroup) => {
    setSavedFinderSubgroups((savedSubgroups) => {
      const exists = savedSubgroups.some((savedSubgroup) => savedSubgroup.id === subgroup.id)
      const nextSubgroups = exists
        ? savedSubgroups.filter((savedSubgroup) => savedSubgroup.id !== subgroup.id)
        : [subgroup, ...savedSubgroups]
      localStorage.setItem(`campusconnect-saved-groups:${profile.id}`, JSON.stringify(nextSubgroups))
      return nextSubgroups
    })
  }

  const sendJoinRequest = async (subgroup: FinderSubgroup) => {
    setSendingJoinRequestId(subgroup.id)
    setFinderGroupError("")
    try {
      await onRequestToJoinGroup(subgroup)
      setRequestedSubgroupIds((ids) => new Set(ids).add(subgroup.id))
      setPublishedPost("Join request sent successfully")
    } catch (error) {
      setFinderGroupError(error instanceof Error ? error.message : "Unable to send your join request.")
    } finally {
      setSendingJoinRequestId(null)
    }
  }

  const submitFinderSubgroup = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedFinderGroup) return
    setCreatingSubgroup(true)
    setFinderGroupError("")
    try {
      const subgroup = await onCreateFinderSubgroup({
        parentGroup: selectedFinderGroup,
        teamName: teamName.trim(),
        teamLeadName: teamLeadName.trim(),
        requirements: teamRequirements.trim(),
        size: Number(teamSize),
        remarks: teamRemarks.trim(),
      })
      setFinderSubgroups((subgroups) => [subgroup, ...subgroups])
      setTeamName("")
      setTeamLeadName(profile.name)
      setTeamRequirements("")
      setTeamSize("4")
      setTeamRemarks("")
      setSubgroupModalOpen(false)
      setPublishedPost("Team created successfully")
    } catch (error) {
      setFinderGroupError(error instanceof Error ? error.message : "Unable to create this team.")
    } finally {
      setCreatingSubgroup(false)
    }
  }

  const returnToPreviousSection = () => {
    if (selectedClub) {
      setSelectedClub(null);
      return;
    }
    setSectionHistory((history) => {
      const previousSection = history.at(-1);
      if (!previousSection) return history;
      setActiveNav(previousSection);
      return history.slice(0, -1);
    });
  };

  const closePostModal = () => {
    setModalOpen(false);
    setEditingPostId(null);
    setAttachments([]);
    setPostSections([]);
    setPostTitle("");
    setPostDescription("");
    setPostEventDate("");
    setSelectedYears([]);
    setSelectedBranches([]);
    setSelectedClassSections([]);
  };

  const editPost = (post: SharedPost) => {
    setEditingPostId(post.id);
    setPostTitle(post.title);
    setPostDescription(post.description);
    setPostSections(post.sections);
    setPostEventDate(post.eventDate);
    setAttachments([]);
    setSelectedYears(post.targetYears ?? []);
    setSelectedBranches(post.targetBranches ?? []);
    setSelectedClassSections(post.targetClassSections ?? []);
    setSelectedSharedPost(null);
    setModalOpen(true);
  };

  const publishPost = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const existingPost = sharedPosts.find((post) => post.id === editingPostId);
    const enteredTitle = postTitle.trim();
    const enteredDescription = postDescription.trim();
    const descriptionLines = enteredDescription.split(/\r?\n/);
    const useFirstLineAsTitle = !enteredTitle && descriptionLines.length > 1 && descriptionLines[0].trim().length > 0;
    const attachmentNames = attachments.map((file) => file.name).join("\n");
    const contentForClassification = `${enteredTitle}\n${enteredDescription}\n${attachmentNames}`;
    const detectedClub = inferClubFromContent(contentForClassification);
    const sections = postSections.length > 0
      ? postSections
      : inferPostSections(contentForClassification, role, detectedClub);
    setSavingPost(true);
    setComposerError("");
    try {
      await onSavePost({
        id: existingPost?.id ?? crypto.randomUUID(),
        title: enteredTitle || (useFirstLineAsTitle ? descriptionLines[0].trim() : `${sections.join(" and ")} update`),
        description: (useFirstLineAsTitle ? descriptionLines.slice(1).join("\n").trim() : enteredDescription) || "A new campus update has been shared with the community.",
        sections,
        authorId: existingPost?.authorId ?? profile.id,
        authorName: existingPost?.authorName ?? profile.name,
        authorRole: existingPost?.authorRole ?? role,
        attachmentCount: attachments.length > 0 ? attachments.length : existingPost?.attachmentCount ?? 0,
        eventDate: postEventDate,
        heroImage: existingPost?.heroImage ?? "",
        heroPath: existingPost?.heroPath ?? "",
        links: extractLinks(postDescription),
        club: sections.includes("Clubs") ? detectedClub : "",
        targetYears: selectedYears,
        targetBranches: selectedBranches,
        targetClassSections: selectedClassSections,
        attachmentPaths: existingPost?.attachmentPaths ?? [],
      }, attachments);
      setPublishedPost(existingPost ? "Post updated successfully" : "Post published successfully");
      closePostModal();
    } catch (error) {
      setComposerError(error instanceof Error ? error.message : "Unable to save this post.");
    } finally {
      setSavingPost(false);
    }
  };

  const sectionNav = [
    ["All", "home"],
    ["Official", "shield"],
    ["Clubs", "users"],
    ["Sports", "calendar"],
    ["Beyond Campus", "globe"],
    ["Group Finder", "search"],
    ["Saved", "bookmark"],
    ["My Profile", "user"],
  ] as const;
  const nav = sectionNav.filter(([item]) => {
    const hiddenFromVolunteers = item === "Official" || item === "Sports" || item === "Beyond Campus";
    return !(role === "volunteer" && hiddenFromVolunteers) && (role === "student" || item !== "Group Finder");
  });

  const studentSectionCopy: Record<string, { eyebrow: string; title: string; description: string }> = {
    All: {
      eyebrow: "Everything happening on campus",
      title: "Campus overview",
      description: "Campus sections and resources—all in one place.",
    },
    Official: {
      eyebrow: "Verified university information",
      title: "Official",
      description: "Important announcements and notices from university administration.",
    },
    Clubs: {
      eyebrow: "Connect with your community",
      title: "Clubs",
      description: "Explore student-led activities, societies, and cultural events.",
    },
    Sports: {
      eyebrow: "Move, compete, belong",
      title: "Sports",
      description: "Follow campus games, tournaments, trials, and recreation activities.",
    },
    "Beyond Campus": {
      eyebrow: "Opportunities without boundaries",
      title: "Beyond Campus",
      description: "Discover internships, competitions, scholarships, and experiences beyond the university.",
    },
    "Group Finder": {
      eyebrow: "Find your people",
      title: "Group Finder",
      description: "Discover student teams and groups that match your interests, goals, and availability.",
    },
    Saved: {
      eyebrow: "Your personal collection",
      title: "Saved",
      description: "Quickly return to announcements and activities you want to remember.",
    },
    "My Profile": {
      eyebrow: "Account and access",
      title: "My Profile",
      description: "Review your campus identity, role, and account permissions.",
    },
  };
  const currentStudentSection = selectedClub
    ? {
        eyebrow: "Club post archive",
        title: selectedClub,
        description: `Posts published by ${selectedClub}.`,
      }
    : studentSectionCopy[activeNav] ?? studentSectionCopy.All;
  const visibleSharedPosts = sharedPosts.filter((post) => {
    const appearsInSection = activeNav === "All" || post.sections.includes(activeNav);
    const reachesStudent = role !== "student"
      || ((post.targetYears?.length ?? 0) === 0 || post.targetYears?.includes(profile.year ?? ""))
      && ((post.targetBranches?.length ?? 0) === 0 || post.targetBranches?.includes(profile.branch ?? ""))
      && ((post.targetClassSections?.length ?? 0) === 0 || post.targetClassSections?.includes(profile.section ?? ""));
    return appearsInSection && reachesStudent && (!selectedClub || post.club === selectedClub);
  });
  const featuredPost = visibleSharedPosts[0];
  const featuredNoticeId = featuredPost?.id ?? "default-official-announcement";
  const showFeaturedNotice = dismissedNoticeId !== featuredNoticeId
    && (featuredPost
      ? activeNav === "All" || featuredPost.sections.includes(activeNav)
      : activeNav === "All" || (role !== "volunteer" && activeNav === "Official"));
  const detectedPostLinks = extractLinks(postDescription);
  return (
    <div className="min-h-screen bg-surface text-ink">
      <aside className={`fixed inset-y-0 left-0 z-40 w-72 overflow-y-auto overscroll-contain border-r border-line bg-panel p-5 transition-transform duration-300 ease-out lg:translate-x-0 ${mobileNav ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex min-h-full flex-col">
          <div className="flex items-center justify-between px-2 py-2">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-brand text-white shadow-sm"><Icon name="graduation" /></div>
              <div>
                <p className="text-lg font-extrabold tracking-tight text-navy">Campus<span className="text-brand">Connect</span></p>
                <p className="text-xs font-medium text-muted">Northwood University</p>
              </div>
            </div>
            <AppButton label="Close menu" className="text-muted lg:hidden" onClick={() => setMobileNav(false)}><Icon name="close" /></AppButton>
          </div>

          <nav className="mt-10 space-y-1" aria-label="Primary">
            {nav.map(([item, icon]) => (
              <AppButton
                key={item}
                onClick={() => {
                  navigateToSection(item);
                  setMobileNav(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${activeNav === item ? "bg-brand-soft text-brand" : "text-muted hover:bg-surface hover:text-ink"}`}
              >
                <Icon name={icon} className="size-5" />
                {item}
                {(item === "Announcements" || item === "Official") && <span className="ml-auto grid size-6 place-items-center rounded-full bg-rose-50 text-xs text-rose-600">3</span>}
              </AppButton>
            ))}
          </nav>

          <div className="mt-auto rounded-2xl bg-strong p-4 text-white">
            <div className="mb-3 grid size-9 place-items-center rounded-lg bg-white/10 text-brand-light"><Icon name="shield" /></div>
            <p className="text-sm font-bold">Need campus support?</p>
            <p className="mt-1 text-xs leading-relaxed text-white/60">Access safety contacts and student services anytime.</p>
            <AppButton className="mt-4 flex items-center gap-2 text-xs font-bold text-brand-light">View support <Icon name="arrow" className="size-4" /></AppButton>
          </div>

          <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
            <div className="grid size-10 place-items-center rounded-full bg-violet-100 text-sm font-bold text-violet-700">AM</div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{profile.name}</p>
              <p className="truncate text-xs text-muted">{role === "faculty" ? "Faculty portal" : role === "volunteer" ? "Club management portal" : `${profile.branch ?? "Student"} · ${profile.year ?? ""} · Section ${profile.section ?? "—"}`}</p>
            </div>
            <AppButton onClick={onLogout} className="text-xs font-bold text-muted hover:text-brand">Sign out</AppButton>
          </div>
        </div>
      </aside>

      {mobileNav && <div className="fixed inset-0 z-30 bg-strong/40 lg:hidden" onClick={() => setMobileNav(false)} />}

      <main className="lg:ml-72">
        <header className="sticky top-0 z-20 flex h-20 items-center gap-4 border-b border-line bg-panel/90 px-5 backdrop-blur md:px-8 lg:px-10">
          <AppButton label="Open menu" onClick={() => setMobileNav(true)} className="rounded-lg p-2 text-muted hover:bg-surface lg:hidden"><Icon name="menu" /></AppButton>
          <div className="relative max-w-lg flex-1">
            <Icon name="search" className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search events, clubs, announcements..."
              className="w-full rounded-xl border border-line bg-surface py-3 pl-11 pr-4 text-sm outline-none transition placeholder:text-muted focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
            />
          </div>
          <ThemeSwitcher theme={theme} onChange={onThemeChange} compact />
          <div className="relative">
            <AppButton
              label="Notifications"
              onClick={() => {
                const opening = !notificationOpen
                setNotificationOpen(opening)
                if (opening && role === "student") {
                  void onGetGroupJoinRequests().then(setGroupJoinRequests).catch(() => undefined)
                }
              }}
              className={`relative rounded-xl border p-3 ${notificationOpen ? "border-brand bg-brand-soft text-brand" : "border-line text-muted hover:bg-surface"}`}
            >
              <Icon name="bell" className="size-5" />
              {groupJoinRequests.length > 0 && (
                <span className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full border-2 border-panel bg-rose-500 px-1 text-[8px] font-extrabold leading-3 text-white">{groupJoinRequests.length}</span>
              )}
            </AppButton>
            {notificationOpen && (
              <div className="absolute right-0 top-full z-30 mt-3 w-80 overflow-hidden rounded-2xl border border-line bg-panel shadow-xl sm:w-96">
                <div className="flex items-center justify-between border-b border-line px-5 py-4">
                  <div>
                    <p className="text-sm font-extrabold text-navy">Notifications</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {groupJoinRequests.length} team join request{groupJoinRequests.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <AppButton label="Close notifications" onClick={() => setNotificationOpen(false)} className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-ink">
                    <Icon name="close" className="size-4" />
                  </AppButton>
                </div>
                {groupJoinRequests.length > 0 ? (
                  <div className="max-h-96 overflow-y-auto p-3">
                    {groupJoinRequests.map((request) => (
                      <div key={request.id} className="mb-2 rounded-xl bg-surface p-4 last:mb-0">
                        <div className="flex items-start gap-3">
                          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Icon name="users" className="size-4" /></div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-navy">{request.requesterName} requested to join</p>
                            <p className="mt-1 text-xs font-bold text-brand">{request.teamName}</p>
                            <p className="mt-1 break-all text-[10px] text-muted">{request.requesterEmail}</p>
                            <span className="mt-3 inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-[9px] font-bold text-amber-700">Pending request</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="px-6 py-10 text-center">
                    <div className="mx-auto grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><Icon name="bell" className="size-5" /></div>
                    <p className="mt-4 text-sm font-extrabold text-navy">No new notifications</p>
                    <p className="mt-1 text-xs text-muted">Team join requests will appear here.</p>
                  </div>
                )}
              </div>
            )}
          </div>
          {role !== "student" && (
            <AppButton onClick={() => { setEditingPostId(null); setPostTitle(""); setPostDescription(""); setPostEventDate(""); setAttachments([]); setPostSections([]); setSelectedYears([]); setSelectedBranches([]); setSelectedClassSections([]); setModalOpen(true); }} className="hidden items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-brand-dark sm:flex">
              <Icon name="plus" className="size-4" /> Create post
            </AppButton>
          )}
        </header>

        <div className="mx-auto max-w-screen-2xl p-5 md:p-8 lg:p-10">
          {!(activeNav === "Group Finder" && selectedFinderGroup) && (
            <section className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="flex items-start gap-3">
                {(selectedClub || sectionHistory.length > 0) && (
                  <AppButton
                    label="Return to previous section"
                    onClick={returnToPreviousSection}
                    className="mt-1 grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-panel text-muted shadow-sm hover:border-brand hover:text-brand"
                  >
                    <Icon name="arrow" className="size-5 rotate-180" />
                  </AppButton>
                )}
                <div>
                  <p className="mb-1 text-sm font-semibold text-brand">{currentStudentSection.eyebrow}</p>
                  <h1 className="text-3xl font-extrabold tracking-tight text-navy md:text-4xl">{currentStudentSection.title}</h1>
                  <p className="mt-2 text-sm text-muted md:text-base">{currentStudentSection.description}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm font-medium text-muted"><span className="size-2 rounded-full bg-emerald-500" /> Campus is open · Normal operations</div>
            </section>
          )}

          {showFeaturedNotice && (
            <section className="relative mb-8 overflow-hidden rounded-3xl bg-strong px-6 py-7 text-white shadow-xl shadow-strong/10 md:px-9 md:py-8">
              <div className="absolute -right-12 -top-20 size-64 rounded-full border-[40px] border-white/5" />
              <div className="absolute bottom-0 right-1/4 size-24 rounded-full bg-brand/20 blur-2xl" />
              <div className="relative flex items-start gap-5">
                <div className="hidden size-12 shrink-0 place-items-center rounded-2xl bg-brand text-white sm:grid"><Icon name="megaphone" /></div>
                <div className="max-w-3xl">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-brand px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
                      {featuredPost ? featuredPost.sections.join(" · ") : "Official announcement"}
                    </span>
                    <span className="text-xs text-white/50">{featuredPost ? "Posted just now" : "Posted 2 hours ago"}</span>
                  </div>
                  <h2 className="break-words text-xl font-bold md:text-2xl">
                    {featuredPost?.title ?? "Course registration for Spring 2025 opens Monday"}
                  </h2>
                  <p className="mt-2 line-clamp-3 max-w-2xl whitespace-pre-wrap break-words text-sm leading-relaxed text-white/65">
                    {featuredPost?.description ?? "Review your academic plan and clear any account holds before registration begins. Priority slots are available in the student portal."}
                  </p>
                  <AppButton
                    onClick={() => featuredPost && setSelectedSharedPost(featuredPost)}
                    className="mt-5 flex items-center gap-2 text-sm font-bold text-brand-light"
                  >
                    {featuredPost ? "Read full post" : "Read full announcement"} <Icon name="arrow" className="size-4" />
                  </AppButton>
                </div>
                <AppButton label="Dismiss announcement" onClick={() => setDismissedNoticeId(featuredNoticeId)} className="ml-auto rounded-lg p-2 text-white/50 hover:bg-white/10 hover:text-white"><Icon name="close" className="size-5" /></AppButton>
              </div>
            </section>
          )}

          {visibleSharedPosts.length > 0 && (
            <section className="mb-8">
              <div className="mb-4 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-extrabold text-navy">{selectedClub ? `Posts by ${selectedClub}` : "Recent community posts"}</h2>
                  <p className="mt-1 text-sm text-muted">
                    {selectedClub ? "Updates published specifically for this club." : "Updates published by faculty and club volunteers across CampusConnect."}
                  </p>
                </div>
                <span className="rounded-full bg-brand-soft px-3 py-2 text-xs font-bold text-brand">{visibleSharedPosts.length} posts</span>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {visibleSharedPosts.map((post) => (
                  <div key={post.id} className="relative">
                    <AppButton
                      label={`Open ${post.title}`}
                      onClick={() => setSelectedSharedPost(post)}
                      className="group h-full w-full rounded-2xl border border-line bg-panel p-5 text-left shadow-sm hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md"
                    >
                      <div className="flex items-start gap-4">
                        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-[10px] font-extrabold text-brand">
                          {post.authorRole === "faculty" ? "FM" : "CV"}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className={`flex flex-wrap items-center gap-2 ${post.authorId === profile.id ? "pr-32" : ""}`}>
                            <span className="rounded-full bg-surface px-2.5 py-1 text-[10px] font-bold text-brand">{post.sections.join(" · ")}</span>
                            <span className="text-[10px] font-medium text-muted">Just now</span>
                          </div>
                          <h2 className="mt-4 break-words text-base font-extrabold leading-snug text-navy">{post.title}</h2>
                          <p className="mt-2 line-clamp-3 break-words text-xs leading-relaxed text-muted">{post.description}</p>
                          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                            <span className="text-[11px] font-bold text-muted">
                              Posted by {post.authorRole === "faculty" ? "Faculty" : "Club Volunteer"}
                            </span>
                            <span className="flex items-center gap-2 text-[10px] font-bold text-brand">
                              {post.attachmentCount > 0 && `${post.attachmentCount} attachment${post.attachmentCount === 1 ? "" : "s"} · `}
                              Open flyer <Icon name="arrow" className="size-3 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          </div>
                        </div>
                      </div>
                    </AppButton>
                    {role !== "student" && post.authorId === profile.id && (
                      <div className="absolute right-4 top-4 z-10 flex gap-2">
                        <AppButton
                          label={`Edit ${post.title}`}
                          onClick={() => editPost(post)}
                          className="flex items-center gap-1.5 rounded-lg border border-line bg-panel px-2.5 py-2 text-[10px] font-bold text-brand shadow-sm hover:border-brand hover:bg-brand-soft"
                        >
                          <Icon name="edit" className="size-3.5" /> Edit
                        </AppButton>
                        <AppButton
                          label={`Delete ${post.title}`}
                          onClick={() => {
                            if (window.confirm(`Delete "${post.title}"? This cannot be undone.`)) void onDeletePost(post);
                          }}
                          className="grid size-8 place-items-center rounded-lg border border-line bg-panel text-rose-600 shadow-sm hover:border-rose-300 hover:bg-rose-50"
                        >
                          <Icon name="close" className="size-3.5" />
                        </AppButton>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeNav === "All" && (
            <section className="mb-8">
              <div className="mb-4">
                <h2 className="text-lg font-extrabold text-navy">Browse every section</h2>
                <p className="mt-1 text-sm text-muted">Jump directly to the information that matters to you.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {[
                  ["Official", "shield", "3 new notices", "Verified university updates", "bg-violet-50 text-violet-700"],
                  ["Clubs", "users", "12 activities", "Societies and student communities", "bg-amber-50 text-amber-700"],
                  ["Sports", "calendar", "4 upcoming", "Games, trials, and recreation", "bg-emerald-50 text-emerald-700"],
                  ["Beyond Campus", "globe", "8 opportunities", "Internships, competitions, and scholarships", "bg-cyan-50 text-cyan-700"],
                  ["Group Finder", "search", "16 open groups", "Study circles, project teams, and activities", "bg-orange-50 text-orange-700"],
                  ["Saved", "bookmark", "Your collection", "Important content kept for later", "bg-rose-50 text-rose-700"],
                  ["My Profile", "user", "Account settings", "Identity, role, and portal access", "bg-slate-100 text-slate-700"],
                ].filter(([title]) => {
                  const hiddenFromVolunteers = title === "Official" || title === "Sports" || title === "Beyond Campus";
                  return !(role === "volunteer" && hiddenFromVolunteers) && (role === "student" || title !== "Group Finder");
                }).map(([title, icon, count, copy, color]) => (
                  <AppButton key={title} onClick={() => navigateToSection(title)} className="group rounded-2xl border border-line bg-panel p-5 text-left shadow-sm hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md">
                    <div className="flex items-start justify-between">
                      <div className={`grid size-10 place-items-center rounded-xl ${color}`}><Icon name={icon as IconName} className="size-5" /></div>
                      <Icon name="arrow" className="size-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand" />
                    </div>
                    <p className="mt-4 text-sm font-extrabold text-navy">{title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{copy}</p>
                    <p className="mt-3 text-[11px] font-bold text-brand">{count}</p>
                  </AppButton>
                ))}
              </div>
            </section>
          )}

          {activeNav === "Clubs" && !selectedClub && (
            <section>
              <div className="mb-5">
                <h2 className="text-lg font-extrabold text-navy">Campus clubs</h2>
                <p className="mt-1 text-sm text-muted">Explore communities for careers, technology, innovation, and communication.</p>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {campusClubs.map(([initials, name, description, category, color]) => (
                  <AppButton key={name} onClick={() => setSelectedClub(name)} className="group flex flex-col rounded-2xl border border-line bg-panel p-5 text-left shadow-sm hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md">
                    <div className="flex items-start justify-between gap-4">
                      <div className={`grid size-12 shrink-0 place-items-center rounded-xl text-xs font-extrabold ${color}`}>{initials}</div>
                      <span className="rounded-full bg-surface px-3 py-1 text-[10px] font-bold text-muted">{category}</span>
                    </div>
                    <h2 className="mt-5 text-base font-extrabold leading-snug text-navy">{name}</h2>
                    <p className="mt-2 flex-1 text-xs leading-relaxed text-muted">{description}</p>
                    <div className="mt-5 flex items-center gap-2 border-t border-line pt-4 text-xs font-bold text-brand">
                      View club posts <Icon name="arrow" className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </AppButton>
                ))}
              </div>
            </section>
          )}

          {activeNav === "Clubs" && selectedClub && visibleSharedPosts.length === 0 && (
            <section className="rounded-3xl border border-dashed border-line bg-panel px-6 py-16 text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"><Icon name="megaphone" className="size-6" /></div>
              <h2 className="mt-5 text-lg font-extrabold text-navy">No posts from this club yet</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">Published updates from {selectedClub} will appear here.</p>
            </section>
          )}

          {role !== "volunteer" && activeNav === "Beyond Campus" && (
            <section>
              <div className="mb-5">
                <h2 className="text-lg font-extrabold text-navy">Explore external opportunities</h2>
                <p className="mt-1 text-sm text-muted">Take your skills and ambitions beyond the university community.</p>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {[
                  ["Internships", "Industry experience", "Find internships and practical learning opportunities with external organizations.", "users", "bg-violet-50 text-violet-700"],
                  ["Competitions", "Challenge yourself", "Explore hackathons, technical contests, debates, and national-level challenges.", "graduation", "bg-sky-50 text-sky-700"],
                  ["Scholarships", "Fund your growth", "Stay informed about scholarships, grants, fellowships, and financial support.", "shield", "bg-emerald-50 text-emerald-700"],
                  ["Workshops", "Learn from experts", "Join conferences, boot camps, webinars, and professional certification programs.", "calendar", "bg-amber-50 text-amber-700"],
                  ["Community service", "Create an impact", "Volunteer with nonprofit organizations and participate in social initiatives.", "users", "bg-rose-50 text-rose-700"],
                  ["Career opportunities", "Plan your next step", "Discover entry-level roles, industry sessions, and off-campus placement drives.", "arrow", "bg-indigo-50 text-indigo-700"],
                ].map(([title, label, description, icon, color]) => (
                  <article key={title} className="group rounded-2xl border border-line bg-panel p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md">
                    <div className={`grid size-11 place-items-center rounded-xl ${color}`}><Icon name={icon as IconName} className="size-5" /></div>
                    <p className="mt-5 text-[10px] font-bold uppercase tracking-wider text-brand">{label}</p>
                    <h2 className="mt-1 text-base font-extrabold text-navy">{title}</h2>
                    <p className="mt-2 text-xs leading-relaxed text-muted">{description}</p>
                    <AppButton className="mt-5 flex items-center gap-2 text-xs font-bold text-brand">Explore opportunities <Icon name="arrow" className="size-4 transition group-hover:translate-x-0.5" /></AppButton>
                  </article>
                ))}
              </div>
            </section>
          )}

          {role === "student" && activeNav === "Group Finder" && (
            <section>
              {selectedFinderGroup ? (
                <>
                  <div className="mb-6 flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <AppButton onClick={() => setSelectedFinderGroup(null)} label="Back to Group Finder" className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-panel text-muted hover:border-brand hover:text-brand">
                        <Icon name="arrow" className="size-5 rotate-180" />
                      </AppButton>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-brand">Group Finder</p>
                        <h2 className="mt-1 text-2xl font-extrabold text-navy">{selectedFinderGroup}</h2>
                        <p className="mt-1 text-sm text-muted">Browse student teams or create a new team inside this group.</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="hidden rounded-full bg-brand-soft px-3 py-2 text-xs font-bold text-brand sm:inline-flex">{finderSubgroups.length} team{finderSubgroups.length === 1 ? "" : "s"}</span>
                      <AppButton onClick={() => setSubgroupModalOpen(true)} className="flex items-center gap-2 rounded-xl bg-brand px-3 py-3 text-xs font-bold text-white shadow-sm hover:bg-brand-dark sm:px-5 sm:text-sm">
                        <Icon name="plus" className="size-4" /> <span className="hidden sm:inline">Create team</span><span className="sm:hidden">Create</span>
                      </AppButton>
                    </div>
                  </div>

                  {finderGroupError && <p className="mb-5 rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600">{finderGroupError}</p>}

                  <div className="space-y-4">
                      {finderGroupLoading ? (
                        <div className="rounded-2xl border border-line bg-panel px-6 py-12 text-center text-sm font-bold text-muted">Loading teams...</div>
                      ) : finderSubgroups.length > 0 ? (
                        finderSubgroups.map((subgroup) => (
                          <article key={subgroup.id} className="rounded-2xl border border-line bg-panel p-5 shadow-sm">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-brand">Team</p>
                                <h3 className="mt-1 text-base font-extrabold text-navy">{subgroup.teamName}</h3>
                                <p className="mt-1 text-xs font-semibold text-muted">Led by {subgroup.teamLeadName}</p>
                              </div>
                              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">Size {subgroup.size}</span>
                            </div>
                            <div className="mt-4 rounded-xl bg-surface p-4">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Requirements</p>
                              <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-ink">{subgroup.requirements}</p>
                            </div>
                            {subgroup.remarks && <p className="mt-4 text-xs leading-relaxed text-muted"><span className="font-bold text-ink">Remarks:</span> {subgroup.remarks}</p>}
                            <div className="mt-5 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row">
                              <AppButton onClick={() => toggleSavedSubgroup(subgroup)} className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold ${savedFinderSubgroups.some((savedSubgroup) => savedSubgroup.id === subgroup.id) ? "bg-brand-soft text-brand" : "bg-surface text-ink hover:text-brand"}`}>
                                <Icon name="bookmark" className="size-4" /> {savedFinderSubgroups.some((savedSubgroup) => savedSubgroup.id === subgroup.id) ? "Saved" : "Save team"}
                              </AppButton>
                              {subgroup.creatorId === profile.id || (subgroup.creatorId === "local" && subgroup.teamLeadName === profile.name) ? (
                                <span className="flex flex-1 items-center justify-center rounded-xl bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-700">You lead this team</span>
                              ) : (
                                <AppButton
                                  onClick={() => void sendJoinRequest(subgroup)}
                                  disabled={sendingJoinRequestId === subgroup.id || requestedSubgroupIds.has(subgroup.id)}
                                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-xs font-bold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  <Icon name="users" className="size-4" />
                                  {requestedSubgroupIds.has(subgroup.id) ? "Request sent" : sendingJoinRequestId === subgroup.id ? "Sending..." : "Request to join"}
                                </AppButton>
                              )}
                            </div>
                          </article>
                        ))
                      ) : (
                        <div className="rounded-2xl border border-dashed border-line bg-panel px-6 py-12 text-center">
                          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand"><Icon name="users" /></div>
                          <h3 className="mt-4 text-sm font-extrabold text-navy">No teams created yet</h3>
                          <p className="mt-2 text-xs text-muted">Create the first team in {selectedFinderGroup}.</p>
                        </div>
                      )}
                  </div>
                </>
              ) : (
                <>
                  <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div>
                      <h2 className="text-lg font-extrabold text-navy">Groups looking for members</h2>
                      <p className="mt-1 text-sm text-muted">Open a group to browse teams or create your own subgroup.</p>
                    </div>
                    <span className="rounded-full bg-brand-soft px-3 py-2 text-xs font-bold text-brand">Student access</span>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {[
                      ["IG", "Ideate Group", "Ideas & innovation", "Open to all students", "Connect with creative students to brainstorm, validate, and develop promising new ideas.", "bg-amber-100 text-amber-700"],
                      ["HG", "Hackathon Group", "Build & compete", "Open to all branches", "Form a multidisciplinary team to prepare projects for upcoming campus and national hackathons.", "bg-violet-100 text-violet-700"],
                      ["PG", "Project Group", "Create & collaborate", "Open to all skills", "Meet students who want to plan, build, and showcase collaborative technical or creative projects.", "bg-emerald-100 text-emerald-700"],
                      ["SG", "Study Group", "Learn together", "Open to all years", "Find classmates for focused study sessions, exam preparation, and peer learning.", "bg-sky-100 text-sky-700"],
                    ].map(([initials, name, category, audience, description, color]) => (
                      <article key={name} className="flex flex-col rounded-2xl border border-line bg-panel p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md">
                        <div className={`grid size-11 place-items-center rounded-xl text-xs font-extrabold ${color}`}>{initials}</div>
                        <p className="mt-5 text-[10px] font-bold uppercase tracking-wider text-brand">{category}</p>
                        <h2 className="mt-1 text-base font-extrabold text-navy">{name}</h2>
                        <p className="mt-1 text-[11px] font-semibold text-muted">{audience}</p>
                        <p className="mt-3 flex-1 text-xs leading-relaxed text-muted">{description}</p>
                        <AppButton onClick={() => void openFinderGroup(name)} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-surface py-3 text-xs font-bold text-ink hover:bg-brand hover:text-white">Open group <Icon name="arrow" className="size-4" /></AppButton>
                      </article>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}

          {activeNav === "Saved" && (
            savedFinderSubgroups.length > 0 ? (
              <section>
                <div className="mb-5">
                  <h2 className="text-lg font-extrabold text-navy">Saved teams</h2>
                  <p className="mt-1 text-sm text-muted">Teams you saved from Group Finder.</p>
                </div>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {savedFinderSubgroups.map((subgroup) => (
                    <article key={subgroup.id} className="rounded-2xl border border-line bg-panel p-5 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-brand">{subgroup.parentGroup}</p>
                          <h3 className="mt-1 text-base font-extrabold text-navy">{subgroup.teamName}</h3>
                          <p className="mt-1 text-xs font-semibold text-muted">Led by {subgroup.teamLeadName}</p>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">Size {subgroup.size}</span>
                      </div>
                      <p className="mt-4 line-clamp-3 text-xs leading-relaxed text-muted">{subgroup.requirements}</p>
                      <div className="mt-5 flex gap-2">
                        <AppButton onClick={() => toggleSavedSubgroup(subgroup)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-soft px-4 py-3 text-xs font-bold text-brand">
                          <Icon name="bookmark" className="size-4" /> Remove
                        </AppButton>
                        <AppButton onClick={() => { setActiveNav("Group Finder"); void openFinderGroup(subgroup.parentGroup); }} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-xs font-bold text-white hover:bg-brand-dark">
                          Open <Icon name="arrow" className="size-4" />
                        </AppButton>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ) : (
              <section className="rounded-3xl border border-dashed border-line bg-panel px-6 py-16 text-center">
                <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"><Icon name="bookmark" className="size-6" /></div>
                <h2 className="mt-5 text-lg font-extrabold text-navy">Nothing saved yet</h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">Teams you save from Group Finder will appear here.</p>
                <AppButton onClick={() => navigateToSection("Group Finder")} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark">Browse groups <Icon name="arrow" className="size-4" /></AppButton>
              </section>
            )
          )}

          {activeNav === "My Profile" && (
            <section className="space-y-5">
              <div className="overflow-hidden rounded-3xl border border-line bg-panel shadow-sm">
                <div className="bg-gradient-to-r from-brand-soft via-panel to-violet-50 p-6 sm:p-8">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <div className="group relative size-24 shrink-0 overflow-hidden rounded-3xl bg-violet-100 text-violet-700 shadow-sm">
                      {profilePhoto || profile.photoUrl ? (
                        <img
                          src={profilePhoto || profile.photoUrl}
                          alt={`${profile.name}'s profile`}
                          className="size-full object-cover"
                        />
                      ) : (
                        <div className="grid size-full place-items-center text-2xl font-extrabold">
                          {profile.name
                            .split(/\s+/)
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((part) => part[0])
                            .join("")
                            .toUpperCase() ||
                            (role === "student"
                              ? "ST"
                              : role === "faculty"
                                ? "FM"
                                : "CV")}
                        </div>
                      )}
                      {role === "student" && (
                        <label className="absolute inset-x-0 bottom-0 cursor-pointer bg-strong/75 py-2 text-center text-[10px] font-bold text-white opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                          {uploadingProfileAsset === "photo" ? "Uploading..." : "Change photo"}
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(event) =>
                              chooseProfilePhoto(event.target.files?.[0])
                            }
                          />
                        </label>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="rounded-full bg-panel px-3 py-1 text-[11px] font-bold text-brand shadow-sm">
                        {role === "student"
                          ? "Student"
                          : role === "faculty"
                            ? "Faculty"
                            : "Club volunteer"}
                      </span>
                      <h2 className="mt-3 text-2xl font-extrabold text-navy">
                        {profile.name}
                      </h2>
                      <p className="mt-1 text-sm text-muted">
                        {role === "student"
                          ? `${profile.rollNumber ?? "Student"} · ${profile.branch ?? ""} · ${profile.year ?? ""} · Section ${profile.section ?? "—"}`
                          : role === "faculty"
                            ? "Northwood University Faculty"
                            : "Registered campus club team"}
                      </p>
                    </div>
                    {role === "student" && (
                      <AppButton
                        onClick={() => openProfileEditor("Overview")}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-panel px-4 py-2.5 text-xs font-bold text-ink shadow-sm hover:border-brand/40 hover:text-brand"
                      >
                        <Icon name="edit" className="size-4" /> Edit profile
                      </AppButton>
                    )}
                  </div>
                </div>

                {role === "student" && (
                  <div className="border-t border-line px-3 py-3 sm:px-5">
                    <div className="flex gap-1 overflow-x-auto pb-1">
                      {([
                        ["Overview", "user"],
                        ["Contact", "globe"],
                        ["Skills", "graduation"],
                        ["Projects", "bookmark"],
                        ["Resume", "upload"],
                        ["Achievements", "shield"],
                        ["My Clubs", "users"],
                        ["My Activity", "calendar"],
                        ["Settings", "edit"],
                      ] as const).map(([section, icon]) => (
                        <AppButton
                          key={section}
                          onClick={() => {
                            setActiveProfileSection(section)
                            setEditingProfileSection(null)
                                                }}
                          className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold ${
                            activeProfileSection === section
                              ? "bg-brand text-white shadow-sm"
                              : "text-muted hover:bg-surface hover:text-ink"
                          }`}
                        >
                          <Icon name={icon} className="size-4" /> {section}
                        </AppButton>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {role === "student" && profileError && activeProfileSection !== "Settings" && (
                <p className="rounded-2xl bg-rose-50 px-4 py-3 text-xs font-bold text-rose-600">{profileError}</p>
              )}

              {role === "student" && activeProfileSection === "Overview" && (
                <div className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
                  <div className="rounded-3xl border border-line bg-panel p-6 shadow-sm">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                          Overview
                        </p>
                        <h3 className="mt-1 text-lg font-extrabold text-navy">
                          Campus identity
                        </h3>
                      </div>
                      <div className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
                        <Icon name="user" />
                      </div>
                    </div>
                    <div className="mt-6 grid gap-3 sm:grid-cols-2">
                      {[
                        ["Name", profile.name],
                        ["Roll number", profile.rollNumber ?? "—"],
                        ["Academic year", profile.year ?? "—"],
                        ["Department", profile.branch ?? "—"],
                        ["Section", profile.section ?? "—"],
                      ].map(([label, value]) => (
                        <div key={label} className="rounded-2xl bg-surface p-4">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                            {label}
                          </p>
                          <p className="mt-2 break-words text-sm font-extrabold text-navy">
                            {value}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-3xl border border-line bg-panel p-6 shadow-sm">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                      Bio
                    </p>
                    <h3 className="mt-1 text-lg font-extrabold text-navy">
                      About me
                    </h3>
                    <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-muted">
                      {profile.bio ||
                        "Add a short bio to introduce your interests, goals, and what you are exploring at Northwood University."}
                    </p>
                    <AppButton
                      onClick={() => openProfileEditor("Overview")}
                      className="mt-6 inline-flex items-center gap-2 rounded-xl bg-surface px-4 py-3 text-xs font-bold text-ink hover:bg-brand-soft hover:text-brand"
                    >
                      <Icon name="edit" className="size-4" /> Add bio
                    </AppButton>
                  </div>
                  {profileSectionEditor("Overview")}
                </div>
              )}

              {role === "student" && activeProfileSection === "Contact" && (
                <div className="rounded-3xl border border-line bg-panel p-6 shadow-sm sm:p-8">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                    Contact
                  </p>
                  <h3 className="mt-1 text-xl font-extrabold text-navy">
                    How people can reach you
                  </h3>
                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    {[
                      ["Phone", profile.mobile || "Not added"],
                      ["University email", profile.email],
                      ["Personal email", profile.personalEmail || "Not added"],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="rounded-2xl border border-line bg-surface p-5"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                          {label}
                        </p>
                        <p className="mt-2 break-words text-sm font-extrabold text-navy">
                          {value}
                        </p>
                      </div>
                    ))}
                    <div className="rounded-2xl border border-line bg-surface p-5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                        LinkedIn
                      </p>
                      {profile.linkedinUrl ? (
                        <a
                          href={profile.linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 block break-all text-sm font-extrabold text-brand hover:underline"
                        >
                          {profile.linkedinUrl}
                        </a>
                      ) : (
                        <p className="mt-2 text-sm font-extrabold text-navy">
                          Not added
                        </p>
                      )}
                    </div>
                    <div className="rounded-2xl border border-line bg-surface p-5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                        GitHub
                      </p>
                      {profile.githubUrl ? (
                        <a
                          href={profile.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 block break-all text-sm font-extrabold text-brand hover:underline"
                        >
                          {profile.githubUrl}
                        </a>
                      ) : (
                        <p className="mt-2 text-sm font-extrabold text-navy">
                          Not added
                        </p>
                      )}
                    </div>
                  </div>
                  <AppButton
                    onClick={() => openProfileEditor("Contact")}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark"
                  >
                    <Icon name="edit" className="size-4" /> Edit contact details
                  </AppButton>
                  {profileSectionEditor("Contact")}
                </div>
              )}

              {role === "student" && activeProfileSection === "Skills" && (
                <div className="grid gap-5 md:grid-cols-3">
                  {[
                    [
                      "Technical skills",
                      "Add tools, languages, and technologies you work with.",
                      profile.technicalSkills ?? [],
                    ],
                    [
                      "Interests",
                      "Share topics and activities that keep you curious.",
                      profile.interests ?? [],
                    ],
                    [
                      "Domains",
                      "Highlight the fields where you want to learn or contribute.",
                      profile.domains ?? [],
                    ],
                  ].map(([title, description, items]) => (
                    <article
                      key={title}
                      className="rounded-3xl border border-line bg-panel p-6 shadow-sm"
                    >
                      <div className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand">
                        <Icon name="graduation" />
                      </div>
                      <h3 className="mt-5 text-base font-extrabold text-navy">
                        {title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted">
                        {description}
                      </p>
                      <ProfileTagList items={items as string[]} empty="Not added yet" />
                    </article>
                  ))}
                  <AppButton onClick={() => openProfileEditor("Skills")} className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark md:col-span-3 md:justify-self-start">
                    <Icon name="edit" className="size-4" /> Edit skills and interests
                  </AppButton>
                  {profileSectionEditor("Skills")}
                </div>
              )}

              {role === "student" && activeProfileSection === "Projects" && (
                <div className="rounded-3xl border border-line bg-panel p-6 shadow-sm sm:p-8">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                        Projects
                      </p>
                      <h3 className="mt-1 text-xl font-extrabold text-navy">
                        Current and past work
                      </h3>
                    </div>
                  </div>
                  {(profile.currentProjects?.length ?? 0) + (profile.pastProjects?.length ?? 0) > 0 ? (
                    <div className="mt-7 grid gap-4 sm:grid-cols-2">
                      {[
                        ...(profile.currentProjects ?? []).map((title) => ({
                          title,
                          status: "Current",
                          teammates: (profile.teammateProjects ?? []).includes(title),
                        })),
                        ...(profile.pastProjects ?? []).map((title) => ({
                          title,
                          status: "Past",
                          teammates: false,
                        })),
                      ].map((project) => (
                        <article key={`${project.status}-${project.title}`} className="rounded-2xl border border-line bg-surface p-5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-panel px-3 py-1 text-[10px] font-bold text-brand shadow-sm">{project.status}</span>
                            {project.teammates && <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">Looking for teammates</span>}
                          </div>
                          <h4 className="mt-4 text-sm font-extrabold text-navy">{project.title}</h4>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-7 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center">
                      <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-panel text-brand shadow-sm"><Icon name="bookmark" /></div>
                      <h4 className="mt-4 text-sm font-extrabold text-navy">No projects added yet</h4>
                      <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-muted">Showcase current work, completed projects, and opportunities that need teammates.</p>
                    </div>
                  )}
                  <AppButton onClick={() => openProfileEditor("Projects")} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark">
                    <Icon name="edit" className="size-4" /> Edit projects
                  </AppButton>
                  {profileSectionEditor("Projects")}
                </div>
              )}

              {role === "student" && activeProfileSection === "Resume" && (
                <div className="rounded-3xl border border-line bg-panel p-6 shadow-sm sm:p-8">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                    Resume
                  </p>
                  <h3 className="mt-1 text-xl font-extrabold text-navy">
                    Your latest resume
                  </h3>
                  {profile.resumePath ? (
                    <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center">
                      <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-panel text-brand shadow-sm">
                        <Icon name="upload" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-navy">
                          {profile.resumeName ?? "Resume"}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          Private file · Ready to preview
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <AppButton
                          onClick={() => profile.resumeUrl && window.open(profile.resumeUrl, "_blank", "noopener,noreferrer")}
                          className="rounded-xl border border-line bg-panel px-4 py-2.5 text-xs font-bold text-ink hover:text-brand"
                        >
                          Preview
                        </AppButton>
                        <label className="cursor-pointer rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-dark">
                          {uploadingProfileAsset === "resume" ? "Uploading..." : "Replace"}
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx"
                            className="sr-only"
                            onChange={(event) =>
                              chooseResume(event.target.files?.[0])
                            }
                          />
                        </label>
                      </div>
                    </div>
                  ) : (
                    <label className="mt-6 grid cursor-pointer place-items-center rounded-2xl border border-dashed border-brand/30 bg-brand-soft/35 px-6 py-12 text-center transition hover:border-brand hover:bg-brand-soft/60">
                      <span className="grid size-12 place-items-center rounded-2xl bg-panel text-brand shadow-sm">
                        <Icon name="upload" />
                      </span>
                      <span className="mt-4 text-sm font-extrabold text-navy">
                        {uploadingProfileAsset === "resume" ? "Uploading resume..." : "Upload your resume"}
                      </span>
                      <span className="mt-2 text-xs text-muted">
                        PDF, DOC, or DOCX
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx"
                        className="sr-only"
                        onChange={(event) =>
                          chooseResume(event.target.files?.[0])
                        }
                      />
                    </label>
                  )}
                  <p className="mt-4 text-xs leading-relaxed text-muted">Your resume is stored privately and opened through a temporary secure preview link.</p>
                </div>
              )}

              {role === "student" &&
                activeProfileSection === "Achievements" && (
                  <div className="grid gap-5 md:grid-cols-3">
                    {[
                      [
                        "Hackathons",
                        "Record participation, finalist positions, and winning builds.",
                        profile.hackathons ?? [],
                      ],
                      [
                        "Certifications",
                        "Keep professional and course credentials together.",
                        profile.certifications ?? [],
                      ],
                      [
                        "Awards",
                        "Celebrate academic, club, sports, and community recognition.",
                        profile.awards ?? [],
                      ],
                    ].map(([title, description, items]) => (
                      <article
                        key={title}
                        className="rounded-3xl border border-line bg-panel p-6 shadow-sm"
                      >
                        <div className="grid size-11 place-items-center rounded-xl bg-amber-50 text-amber-700">
                          <Icon name="shield" />
                        </div>
                        <h3 className="mt-5 text-base font-extrabold text-navy">
                          {title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-muted">
                          {description}
                        </p>
                        <ProfileTagList items={items as string[]} empty="Not added yet" />
                      </article>
                    ))}
                    <AppButton onClick={() => openProfileEditor("Achievements")} className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark md:col-span-3 md:justify-self-start">
                      <Icon name="edit" className="size-4" /> Edit achievements
                    </AppButton>
                    {profileSectionEditor("Achievements")}
                  </div>
                )}

              {role === "student" && activeProfileSection === "My Clubs" && (
                <div className="rounded-3xl border border-line bg-panel p-6 shadow-sm sm:p-8">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                    My Clubs
                  </p>
                  <h3 className="mt-1 text-xl font-extrabold text-navy">
                    Communities you belong to
                  </h3>
                  {(profile.clubs?.length ?? 0) > 0 ? (
                    <div className="mt-7 grid gap-4 sm:grid-cols-2">
                      {(profile.clubs ?? []).map((club) => (
                        <div key={club} className="rounded-2xl border border-line bg-surface p-5">
                          <div className="flex items-center justify-between gap-3">
                            <div className="grid size-10 place-items-center rounded-xl bg-panel text-brand shadow-sm"><Icon name="users" /></div>
                            {(profile.volunteerClubs ?? []).includes(club) && <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">Volunteer</span>}
                          </div>
                          <h4 className="mt-4 text-sm font-extrabold text-navy">{club}</h4>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-7 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center">
                      <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-panel text-brand shadow-sm"><Icon name="users" /></div>
                      <h4 className="mt-4 text-sm font-extrabold text-navy">No club memberships yet</h4>
                      <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-muted">Add clubs you belong to and mark the ones where you volunteer.</p>
                    </div>
                  )}
                  <div className="mt-5 flex flex-wrap gap-4">
                    <AppButton onClick={() => openProfileEditor("My Clubs")} className="inline-flex items-center gap-2 text-xs font-bold text-brand hover:underline">
                      <Icon name="edit" className="size-4" /> Edit my clubs
                    </AppButton>
                    <AppButton
                      onClick={() => navigateToSection("Clubs")}
                      className="inline-flex items-center gap-2 text-xs font-bold text-brand hover:underline"
                    >
                      Explore clubs <Icon name="arrow" className="size-4" />
                    </AppButton>
                  </div>
                  {profileSectionEditor("My Clubs")}
                </div>
              )}

              {role === "student" && activeProfileSection === "My Activity" && (
                <div className="rounded-3xl border border-line bg-panel p-6 shadow-sm sm:p-8">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                    My Activity
                  </p>
                  <h3 className="mt-1 text-xl font-extrabold text-navy">
                    Events and participation
                  </h3>
                  <div className="mt-7 grid gap-4 sm:grid-cols-2">
                    {[
                      [
                        "Registered events",
                        "Events you register for will appear here.",
                        profile.registeredEvents ?? [],
                      ],
                      [
                        "Attended events",
                        "Your completed campus activities will build your history.",
                        profile.attendedEvents ?? [],
                      ],
                    ].map(([title, description, items]) => (
                      <div
                        key={title}
                        className="rounded-2xl border border-line bg-surface p-5"
                      >
                        <div className="grid size-10 place-items-center rounded-xl bg-panel text-brand shadow-sm">
                          <Icon name="calendar" />
                        </div>
                        <h4 className="mt-4 text-sm font-extrabold text-navy">
                          {title}
                        </h4>
                        <p className="mt-2 text-xs leading-relaxed text-muted">
                          {description}
                        </p>
                        <ProfileTagList items={items as string[]} empty="No events added yet" />
                      </div>
                    ))}
                  </div>
                  <AppButton onClick={() => openProfileEditor("My Activity")} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark">
                    <Icon name="edit" className="size-4" /> Edit activity
                  </AppButton>
                  {profileSectionEditor("My Activity")}
                </div>
              )}

              {role === "student" && activeProfileSection === "Settings" && (
                <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
                  <div className="rounded-3xl border border-line bg-panel p-6 shadow-sm sm:p-8">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-brand">Settings</p>
                    <h3 className="mt-1 text-xl font-extrabold text-navy">Profile editing</h3>
                    <p className="mt-5 text-sm leading-relaxed text-muted">Edit each group of information directly inside its respective profile section. Privacy and notification preferences remain here in Settings.</p>
                    <AppButton onClick={() => openProfileEditor("Overview")} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark">
                      <Icon name="arrow" className="size-4" /> Go to Overview
                    </AppButton>
                  </div>
                  <div className="space-y-5">
                    <div className="rounded-3xl border border-line bg-panel p-6 shadow-sm">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                        Privacy
                      </p>
                      <h3 className="mt-1 text-base font-extrabold text-navy">
                        Profile visibility
                      </h3>
                      <div className="mt-5 grid gap-2">
                        {([
                          [
                            "campus",
                            "Campus community",
                            "Students, faculty, and volunteers can view your profile.",
                          ],
                          [
                            "private",
                            "Private",
                            "Only your core identity is visible to other people.",
                          ],
                        ] as const).map(([value, label, description]) => (
                          <AppButton
                            key={value}
                            onClick={() => {
                              setProfileVisibility(value)
                              void persistProfile({ profileVisibility: value })
                            }}
                            className={`rounded-2xl border p-4 text-left ${
                              profileVisibility === value
                                ? "border-brand bg-brand-soft/60"
                                : "border-line bg-surface hover:border-brand/30"
                            }`}
                          >
                            <span className="flex items-center gap-3 text-sm font-extrabold text-navy">
                              <span
                                className={`size-3 rounded-full border-2 ${
                                  profileVisibility === value
                                    ? "border-brand bg-brand"
                                    : "border-slate-300"
                                }`}
                              />{" "}
                              {label}
                            </span>
                            <span className="mt-2 block pl-6 text-xs leading-relaxed text-muted">
                              {description}
                            </span>
                          </AppButton>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-3xl border border-line bg-panel p-6 shadow-sm">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                            Notifications
                          </p>
                          <h3 className="mt-1 text-base font-extrabold text-navy">
                            Profile updates
                          </h3>
                          <p className="mt-2 text-xs leading-relaxed text-muted">
                            Receive notifications about club invitations,
                            project requests, and profile activity.
                          </p>
                        </div>
                        <AppButton
                          label="Toggle profile notifications"
                          onClick={() => {
                            const nextValue = !profileNotifications
                            setProfileNotifications(nextValue)
                            void persistProfile({ profileNotifications: nextValue })
                          }}
                          className={`relative h-7 w-12 shrink-0 rounded-full ${
                            profileNotifications ? "bg-brand" : "bg-slate-300"
                          }`}
                        >
                          <span
                            className={`absolute left-1 top-1 size-5 rounded-full bg-white shadow-sm transition-transform ${
                              profileNotifications
                                ? "translate-x-5"
                                : "translate-x-0"
                            }`}
                          />
                        </AppButton>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {role !== "student" && (
                <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
                  <div className="rounded-3xl border border-line bg-panel p-6 shadow-sm sm:p-8">
                    <div className="mt-8 grid gap-4 border-t border-line pt-6 sm:grid-cols-2">
                      <div className="rounded-2xl bg-surface p-4">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                          {role === "faculty" ? "Faculty ID" : "Volunteer ID"}
                        </p>
                        <p className="mt-2 text-sm font-extrabold text-navy">
                          {profile.identifier}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-surface p-4">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                          Account status
                        </p>
                        <p className="mt-2 flex items-center gap-2 text-sm font-extrabold text-emerald-700">
                          <span className="size-2 rounded-full bg-emerald-500" />{" "}
                          Active and verified
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-3xl bg-strong p-6 text-white sm:p-8">
                    <div className="grid size-11 place-items-center rounded-xl bg-white/10 text-brand-light">
                      <Icon name="shield" />
                    </div>
                    <h2 className="mt-5 text-lg font-extrabold">
                      Portal permissions
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-white/60">
                      Your verified account can view campus content and publish
                      posts for the community.
                    </p>
                    <div className="mt-6 space-y-3 text-xs font-semibold">
                      <p className="flex items-center gap-2">
                        <Icon
                          name="check"
                          className="size-4 text-emerald-400"
                        />{" "}
                        View all campus sections
                      </p>
                      <p className="flex items-center gap-2">
                        <Icon
                          name="check"
                          className="size-4 text-emerald-400"
                        />{" "}
                        Save important content
                      </p>
                      <p className="flex items-center gap-2">
                        <Icon
                          name="check"
                          className="size-4 text-emerald-400"
                        />{" "}
                        Create and publish posts
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-rose-100 bg-rose-50 p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-extrabold text-navy">
                    Sign out of CampusConnect
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    You’ll need to enter your portal credentials to return.
                  </p>
                </div>
                <AppButton
                  onClick={onLogout}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-panel px-5 py-3 text-xs font-bold text-rose-600 shadow-sm hover:bg-rose-600 hover:text-white"
                >
                  Sign out <Icon name="arrow" className="size-4" />
                </AppButton>
              </div>
            </section>
          )}
        </div>
      </main>

      {publishedPost && (
        <div className="motion-toast fixed bottom-6 right-6 z-50 flex max-w-sm items-center gap-3 rounded-2xl border border-emerald-200 bg-panel p-4 shadow-xl">
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700"><Icon name="check" className="size-5" /></div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-navy">{publishedPost}</p>
            <p className="mt-0.5 text-xs text-muted">
              {publishedPost.includes("Section change")
                ? "Administration will review your request."
                : publishedPost.includes("Profile")
                  ? "Your updated details are now visible across CampusConnect."
                : publishedPost.includes("saved")
                  ? "Find it anytime in the Saved section."
                  : "Your campus audience can now view it."}
            </p>
          </div>
          <AppButton label="Dismiss confirmation" onClick={() => setPublishedPost("")} className="text-muted hover:text-ink"><Icon name="close" className="size-4" /></AppButton>
        </div>
      )}

      {selectedSharedPost && (
        <div className="motion-overlay fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-strong/70 p-5 backdrop-blur-sm" onClick={() => setSelectedSharedPost(null)}>
          <div className="motion-dialog relative isolate my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-strong text-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
            {selectedSharedPost.heroImage && (
              <div className="absolute inset-0 z-0 overflow-hidden">
                <img src={selectedSharedPost.heroImage} alt="" className="h-full w-full scale-110 object-cover opacity-60 blur-2xl" />
                <div className="absolute inset-0 bg-strong/50" />
              </div>
            )}
            <AppButton
              label="Close event flyer"
              onClick={() => setSelectedSharedPost(null)}
              className="absolute right-5 top-5 z-10 rounded-xl bg-white/10 p-2 text-white/70 backdrop-blur hover:bg-white/20 hover:text-white"
            >
              <Icon name="close" />
            </AppButton>

            {selectedSharedPost.heroImage ? (
              <div className="relative z-[1] overflow-hidden border-b border-white/10 bg-black/20">
                <img src={selectedSharedPost.heroImage} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-65 blur-2xl" />
                <div className="absolute inset-0 bg-black/20" />
                <img src={selectedSharedPost.heroImage} alt={selectedSharedPost.title} className="relative z-[1] max-h-[70vh] w-full object-contain" />
              </div>
            ) : (
              <div className="relative z-[1] overflow-hidden border-b border-white/10 px-7 pb-10 pt-7 sm:px-10 sm:pb-12 sm:pt-9">
                <div className="flex flex-wrap items-center gap-2 pr-12">
                  <span className="rounded-full bg-brand px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-white">{selectedSharedPost.sections.join(" · ")}</span>
                  <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white/65">Campus event flyer</span>
                </div>
                <div className="mt-12 grid size-14 place-items-center rounded-2xl bg-white/10 text-brand-light">
                  <Icon name="calendar" className="size-7" />
                </div>
                <p className="mt-8 text-xs font-extrabold uppercase tracking-[0.24em] text-brand-light">You’re invited</p>
                <h2 className="mt-3 max-w-xl break-words text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">{selectedSharedPost.title}</h2>
              </div>
            )}

            <div className="relative z-[1] grid gap-4 px-7 py-7 sm:grid-cols-2 sm:px-10 sm:py-8">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <div className="flex items-center gap-3 text-brand-light">
                  <Icon name="calendar" className="size-5" />
                  <span className="text-[10px] font-extrabold uppercase tracking-wider">Event date</span>
                </div>
                <p className="mt-3 text-sm font-extrabold leading-relaxed text-white">
                  {selectedSharedPost.eventDate
                    ? new Date(`${selectedSharedPost.eventDate}T00:00:00`).toLocaleDateString("en-US", {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "Date to be announced"}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <div className="flex items-center gap-3 text-brand-light">
                  <Icon name="users" className="size-5" />
                  <span className="text-[10px] font-extrabold uppercase tracking-wider">Presented by</span>
                </div>
                <p className="mt-3 text-sm font-extrabold text-white">
                  {selectedSharedPost.authorRole === "faculty" ? "Northwood University Faculty" : "Campus Club Volunteer"}
                </p>
              </div>
              <div className="flex min-w-0 max-w-full items-start gap-3 overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-5 sm:col-span-2">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/20 text-brand-light"><Icon name="megaphone" className="size-5" /></div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-brand-light">Message from the post creator</p>
                    <p
                      className="mt-2 max-h-40 w-full max-w-full overflow-x-hidden overflow-y-auto whitespace-pre-wrap break-words pr-2 text-sm leading-relaxed text-white/70 [overflow-wrap:anywhere]"
                    >
                      <LinkifiedText text={selectedSharedPost.description} />
                    </p>
                  </div>
              </div>
              {selectedSharedPost.links.length > 0 && (
                <div className="min-w-0 rounded-2xl border border-white/10 bg-white/5 p-5 sm:col-span-2">
                  <div className="flex items-center gap-3 text-brand-light">
                    <Icon name="globe" className="size-5" />
                    <span className="text-[10px] font-extrabold uppercase tracking-wider">Related links</span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {selectedSharedPost.links.map((link) => (
                      <a
                        key={link}
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-bold text-brand-light transition hover:border-brand-light/40 hover:bg-white/10 hover:text-white"
                      >
                        <span className="truncate">{link.replace(/^https?:\/\//, "")}</span>
                        <Icon name="arrow" className="size-4 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="relative z-[1] flex items-center justify-between gap-4 border-t border-white/10 px-7 py-5 text-[10px] font-bold uppercase tracking-wider text-white/40 sm:px-10">
              <span>Northwood University</span>
              <span>CampusConnect</span>
            </div>
          </div>
        </div>
      )}

      {role === "student" && subgroupModalOpen && selectedFinderGroup && (
        <div className="motion-overlay fixed inset-0 z-50 bg-panel" onClick={() => setSubgroupModalOpen(false)}>
          <div className="h-screen w-screen overflow-y-auto bg-panel" onClick={(event) => event.stopPropagation()}>
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-panel/95 px-6 py-5 backdrop-blur sm:px-10">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand">{selectedFinderGroup}</p>
                <h2 className="mt-1 text-2xl font-extrabold text-navy">Create a team</h2>
                <p className="mt-2 text-xs leading-relaxed text-muted">Add a subgroup inside the selected Group Finder category.</p>
              </div>
              <AppButton label="Close team creator" onClick={() => setSubgroupModalOpen(false)} className="rounded-lg p-2 text-muted hover:bg-surface"><Icon name="close" /></AppButton>
            </div>
            <form onSubmit={submitFinderSubgroup} className="mx-auto max-w-4xl p-6 sm:p-10">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-ink">Team name</span>
                  <input required maxLength={100} value={teamName} onChange={(event) => setTeamName(event.target.value)} placeholder="Enter a team name" className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-ink">Team lead name</span>
                  <input required maxLength={100} value={teamLeadName} onChange={(event) => setTeamLeadName(event.target.value)} placeholder="Enter the team lead's name" className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-2 block text-xs font-bold text-ink">Requirements</span>
                  <textarea required maxLength={1000} rows={4} value={teamRequirements} onChange={(event) => setTeamRequirements(event.target.value)} placeholder="Skills, roles, or experience needed..." className="w-full resize-y rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-ink">Team size</span>
                  <input required type="number" min={2} max={50} value={teamSize} onChange={(event) => setTeamSize(event.target.value)} className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-ink">Remarks <span className="font-medium text-muted">(optional)</span></span>
                  <textarea maxLength={1000} rows={3} value={teamRemarks} onChange={(event) => setTeamRemarks(event.target.value)} placeholder="Add any other details..." className="w-full resize-y rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                </label>
              </div>
              {finderGroupError && <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600">{finderGroupError}</p>}
              <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
                <AppButton onClick={() => setSubgroupModalOpen(false)} className="rounded-xl px-5 py-3 text-xs font-bold text-muted hover:bg-surface">Cancel</AppButton>
                <AppButton type="submit" disabled={creatingSubgroup} className="flex items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-xs font-bold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60">
                  <Icon name="plus" className="size-4" /> {creatingSubgroup ? "Creating team..." : "Create team"}
                </AppButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {role !== "student" && modalOpen && (
        <div className="motion-overlay fixed inset-0 z-50 grid place-items-center bg-strong/60 p-5 backdrop-blur-sm" onClick={closePostModal}>
          <div className="motion-dialog max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-panel p-7 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand">{editingPostId ? "Revise and republish" : "Create and publish"}</p>
                <h2 className="mt-1 text-2xl font-extrabold text-navy">{editingPostId ? "Edit post" : "Create a post"}</h2>
              </div>
              <AppButton label="Close dialog" onClick={closePostModal} className="rounded-lg p-2 text-muted hover:bg-surface"><Icon name="close" /></AppButton>
            </div>
              <form className="mt-7 space-y-5" onSubmit={publishPost}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="mb-2 block text-xs font-bold text-ink">Post title <span className="font-medium text-muted">(optional)</span></span>
                    <input value={postTitle} onChange={(event) => setPostTitle(event.target.value)} type="text" placeholder="Enter a post title" className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                  </label>
                  <MultiSelect
                    label="Sections (optional — auto-detected)"
                    options={role === "volunteer" ? ["Clubs", "Beyond Campus"] : ["Official", "Clubs", "Sports", "Beyond Campus"]}
                    selected={postSections}
                    onChange={setPostSections}
                    allLabel="Auto-detect sections"
                  />
                  <label className="block">
                    <span className="mb-2 block text-xs font-bold text-ink">Event date <span className="font-medium text-muted">(optional)</span></span>
                    <input value={postEventDate} onChange={(event) => setPostEventDate(event.target.value)} type="date" className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                  </label>
                  <div className="rounded-2xl border border-line bg-surface p-4 sm:col-span-2">
                    <div className="mb-4">
                      <p className="text-sm font-extrabold text-navy">Student targeting</p>
                      <p className="mt-1 text-xs text-muted">Narrow this post to a specific student group, or leave these unchanged to reach everyone.</p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-3">
                      <MultiSelect label="Year" options={["1st year", "2nd year", "3rd year", "4th year"]} selected={selectedYears} onChange={setSelectedYears} allLabel="All years" />
                      <MultiSelect label="Branch" options={["CSE", "CSM", "ECE", "EEE", "CIVIL", "MECHANICAL"]} selected={selectedBranches} onChange={setSelectedBranches} allLabel="All branches" />
                      <MultiSelect label="Class section" options={["A", "B", "C", "D", "E"]} selected={selectedClassSections} onChange={setSelectedClassSections} allLabel="All sections" />
                    </div>
                  </div>
                  <label className="block sm:col-span-2">
                    <span className="mb-2 block text-xs font-bold text-ink">Description <span className="font-medium text-muted">(optional)</span></span>
                    <textarea value={postDescription} onChange={(event) => setPostDescription(event.target.value)} rows={4} placeholder="Add all the important details your audience needs..." className="w-full resize-none rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                  </label>
                  {detectedPostLinks.length > 0 && (
                    <div className="rounded-2xl border border-line bg-surface p-4 sm:col-span-2">
                      <div className="flex items-center gap-2">
                        <Icon name="globe" className="size-4 text-brand" />
                        <p className="text-xs font-extrabold text-navy">Detected links</p>
                      </div>
                      <div className="mt-3 space-y-2">
                        {detectedPostLinks.map((link) => (
                          <div key={link} className="truncate rounded-lg bg-panel px-3 py-2 text-[11px] font-semibold text-brand">{link}</div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <p className="mb-2 text-xs font-bold text-ink">Attachments <span className="font-medium text-muted">(optional)</span></p>
                  <label className="flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed border-line bg-surface px-6 py-8 text-center transition hover:border-brand hover:bg-brand-soft">
                    <input
                      type="file"
                      multiple
                      accept="image/*,.pdf,.doc,.docx,.ppt,.pptx"
                      className="hidden"
                      onChange={(event) => setAttachments(Array.from(event.target.files ?? []))}
                    />
                    <div className="grid size-11 place-items-center rounded-xl bg-panel text-brand shadow-sm"><Icon name="upload" /></div>
                    <span className="mt-3 text-sm font-extrabold text-navy">Upload photos, PDFs, or files</span>
                    <span className="mt-1 text-xs text-muted">Select multiple images, documents, presentations, or other attachments</span>
                  </label>
                  {attachments.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {attachments.map((file, index) => (
                        <div key={`${file.name}-${index}`} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
                          <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Icon name="upload" className="size-4" /></div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-ink">{file.name}</p>
                            <p className="mt-0.5 text-[10px] text-muted">{file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / (1024 * 1024)).toFixed(1)} MB`}</p>
                          </div>
                          <AppButton label={`Remove ${file.name}`} onClick={() => setAttachments((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="rounded-lg p-1.5 text-muted hover:bg-rose-50 hover:text-rose-600"><Icon name="close" className="size-4" /></AppButton>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-between">
                  <AppButton onClick={closePostModal} className="rounded-xl px-5 py-3 text-xs font-bold text-muted hover:bg-surface">Cancel</AppButton>
                  <AppButton type="submit" className="flex items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-xs font-bold text-white shadow-sm hover:bg-brand-dark">{savingPost ? "Saving..." : editingPostId ? "Save changes" : "Publish post"} <Icon name="arrow" className="size-4" /></AppButton>
                </div>
                {composerError && <p className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600">{composerError}</p>}
              </form>
          </div>
        </div>
      )}
    </div>
  );
}

const portalDetails: Record<PortalRole, { title: string; description: string; icon: IconName }> = {
  student: {
    title: "Student",
    description: "Discover events, follow clubs, and stay informed.",
    icon: "graduation",
  },
  faculty: {
    title: "Faculty",
    description: "Publish academic updates and guide students.",
    icon: "users",
  },
  volunteer: {
    title: "Club volunteer",
    description: "Create events and manage your club community.",
    icon: "megaphone",
  },
};

function AuthPortal({ onAuthenticated, theme, onThemeChange }: { onAuthenticated: (profile: UserProfile) => void; theme: Theme; onThemeChange: (theme: Theme) => void }) {
  const [role, setRole] = useState<PortalRole>("student");
  const [studentMode, setStudentMode] = useState<"login" | "register">("login");
  const [registered, setRegistered] = useState(false);
  const [registrationName, setRegistrationName] = useState("");
  const [registrationRollNumber, setRegistrationRollNumber] = useState("");
  const [registrationSection, setRegistrationSection] = useState("");
  const [registrationYear, setRegistrationYear] = useState("");
  const [registrationBranch, setRegistrationBranch] = useState("");
  const [registrationEmail, setRegistrationEmail] = useState("");
  const [registrationPassword, setRegistrationPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [showRegistrationPasswords, setShowRegistrationPasswords] = useState(false);
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [recoveryToken, setRecoveryToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("access_token") ?? "");
  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [recoveryConfirmation, setRecoveryConfirmation] = useState("");

  const selectRole = (nextRole: PortalRole) => {
    setRole(nextRole);
    setRegistered(false);
    setRegistrationPassword("");
    setPasswordConfirmation("");
    setPasswordError("");
    setAuthError("");
    setAuthMessage("");
    setLoginIdentifier("");
    setLoginPassword("");
    setShowLoginPassword(false);
    setShowRegistrationPasswords(false);
    if (nextRole !== "student") setStudentMode("login");
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError("");
    if (role === "student" && studentMode === "register") {
      if (registrationPassword !== passwordConfirmation) {
        setPasswordError("Passwords do not match. Please retype your password.");
        return;
      }
      setAuthSubmitting(true);
      try {
        await registerStudent({
          name: registrationName,
          rollNumber: registrationRollNumber,
          section: registrationSection,
          year: registrationYear,
          branch: registrationBranch,
          email: registrationEmail,
          password: registrationPassword,
        });
        setPasswordError("");
        setRegistered(true);
      } catch (error) {
        setAuthError(error instanceof Error ? error.message : "Unable to create your account.");
      } finally {
        setAuthSubmitting(false);
      }
      return;
    }
    setAuthSubmitting(true);
    try {
      const profile = await login(role, loginIdentifier, loginPassword);
      onAuthenticated(profile);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Unable to sign in.");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    setAuthError("");
    setAuthMessage("");
    if (!loginIdentifier.trim()) {
      setAuthError("Enter your student email address first.");
      return;
    }
    try {
      await requestPasswordReset(loginIdentifier);
      setAuthMessage("If an account exists for this email, a password reset link has been sent.");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Unable to request a password reset.");
    }
  };

  const handleRecoverySubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError("");
    if (recoveryPassword !== recoveryConfirmation) {
      setAuthError("Passwords do not match. Please retype your password.");
      return;
    }
    setAuthSubmitting(true);
    try {
      await completePasswordReset(recoveryToken, recoveryPassword);
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      setRecoveryToken("");
      setRecoveryPassword("");
      setRecoveryConfirmation("");
      setAuthMessage("Your password has been updated. You can now sign in.");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Unable to update your password.");
    } finally {
      setAuthSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-surface lg:grid lg:grid-cols-[0.9fr_1.1fr]">
      <div className="absolute right-5 top-5 z-20 sm:right-8 sm:top-8">
        <ThemeSwitcher theme={theme} onChange={onThemeChange} compact />
      </div>
      <section className="relative hidden min-h-screen overflow-hidden bg-strong p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -left-28 bottom-8 size-96 rounded-full border-[64px] border-white/5" />
        <div className="absolute -right-20 top-24 size-64 rounded-full bg-brand/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-xl bg-brand text-white"><Icon name="graduation" /></div>
          <div>
            <p className="text-xl font-extrabold tracking-tight">Campus<span className="text-brand-light">Connect</span></p>
            <p className="text-xs text-white/50">Northwood University</p>
          </div>
        </div>
        <div className="relative my-auto max-w-xl">
          <div className="mb-7 grid size-14 place-items-center rounded-2xl bg-white/10 text-brand-light"><Icon name="users" className="size-7" /></div>
          <h1 className="text-5xl font-extrabold leading-tight tracking-tight">One campus.<br />Every connection.</h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/60">A trusted space for students, faculty, and club teams to share opportunities and keep campus life moving.</p>
          <div className="mt-12 grid grid-cols-3 gap-4 border-t border-white/10 pt-8">
            {[
              ["45+", "Active clubs"],
              ["120+", "Monthly events"],
              ["8,000+", "Campus members"],
            ].map(([value, label]) => (
              <div key={label}>
                <p className="text-xl font-extrabold text-white">{value}</p>
                <p className="mt-1 text-xs text-white/45">{label}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-white/35">A secure university community platform</p>
      </section>

      <main className="flex min-h-screen items-center justify-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-2xl">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="grid size-10 place-items-center rounded-xl bg-brand text-white"><Icon name="graduation" /></div>
            <p className="text-lg font-extrabold text-navy">Campus<span className="text-brand">Connect</span></p>
          </div>

          <div>
            <p className="text-sm font-bold text-brand">Welcome to your campus</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">Choose your portal</h2>
            <p className="mt-2 text-sm text-muted">Select your role to access the right campus tools.</p>
          </div>

          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            {(Object.keys(portalDetails) as PortalRole[]).map((portalRole) => {
              const portal = portalDetails[portalRole];
              const selected = role === portalRole;
              return (
                <AppButton
                  key={portalRole}
                  onClick={() => selectRole(portalRole)}
                  className={`rounded-2xl border p-4 text-left ${selected ? "border-brand bg-brand-soft ring-2 ring-brand/10" : "border-line bg-panel hover:border-slate-300"}`}
                >
                  <div className={`grid size-10 place-items-center rounded-xl ${selected ? "bg-brand text-white" : "bg-surface text-muted"}`}><Icon name={portal.icon} className="size-5" /></div>
                  <p className={`mt-3 text-sm font-extrabold ${selected ? "text-brand" : "text-navy"}`}>{portal.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">{portal.description}</p>
                </AppButton>
              );
            })}
          </div>

          <div className="mt-5 rounded-3xl border border-line bg-panel p-6 shadow-xl shadow-strong/5 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-extrabold text-navy">
                  {recoveryToken ? "Create a new password" : role === "student" && studentMode === "register" ? "Create student account" : `${portalDetails[role].title} sign in`}
                </h3>
                <p className="mt-1 text-xs text-muted">
                  {recoveryToken
                    ? "Choose a secure password for your student account."
                    : role === "student"
                    ? studentMode === "register" ? "Register with your official university details." : "Use your student credentials to continue."
                    : "Use the ID and password issued by the main administrator."}
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">Secure access</span>
            </div>

            {recoveryToken ? (
              <form className="mt-7 space-y-4" onSubmit={handleRecoverySubmit}>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-ink">New password</span>
                  <input required minLength={8} value={recoveryPassword} onChange={(event) => setRecoveryPassword(event.target.value)} type="password" placeholder="Enter a new secure password" className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-ink">Confirm new password</span>
                  <input required minLength={8} value={recoveryConfirmation} onChange={(event) => setRecoveryConfirmation(event.target.value)} type="password" placeholder="Retype your new password" className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                </label>
                {authError && <p className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600">{authError}</p>}
                <AppButton type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3.5 text-sm font-bold text-white shadow-sm hover:bg-brand-dark">
                  {authSubmitting ? "Updating password..." : "Update password"} <Icon name="arrow" className="size-4" />
                </AppButton>
              </form>
            ) : registered ? (
              <div className="mt-7 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <div className="grid size-10 place-items-center rounded-full bg-emerald-600 text-white"><Icon name="check" /></div>
                <p className="mt-4 font-extrabold text-navy">Registration received</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">Your student profile has been created. Check your email to verify the account, then sign in to continue.</p>
                <AppButton onClick={() => { setRegistered(false); setStudentMode("login"); setLoginIdentifier(registrationEmail); }} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-dark">Continue to sign in <Icon name="arrow" className="size-4" /></AppButton>
              </div>
            ) : (
              <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
                {role === "student" && studentMode === "register" ? (
                  <>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">Full name</span>
                      <input required value={registrationName} onChange={(event) => setRegistrationName(event.target.value)} type="text" placeholder="Enter your full name" className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">University roll number</span>
                      <input required value={registrationRollNumber} onChange={(event) => setRegistrationRollNumber(event.target.value)} type="text" placeholder="e.g. NU24CS1042" className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm uppercase outline-none transition placeholder:normal-case placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">Section</span>
                      <select required value={registrationSection} onChange={(event) => setRegistrationSection(event.target.value)} className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft">
                        <option value="" disabled>Select your section</option>
                        <option>A</option>
                        <option>B</option>
                        <option>C</option>
                        <option>D</option>
                        <option>E</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">Year</span>
                      <select required value={registrationYear} onChange={(event) => setRegistrationYear(event.target.value)} className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft">
                        <option value="" disabled>Select your year</option>
                        <option>1st year</option>
                        <option>2nd year</option>
                        <option>3rd year</option>
                        <option>4th year</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">Branch</span>
                      <select required value={registrationBranch} onChange={(event) => setRegistrationBranch(event.target.value)} className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft">
                        <option value="" disabled>Select your branch</option>
                        <option>CSE</option>
                        <option>CSM</option>
                        <option>ECE</option>
                        <option>EEE</option>
                        <option>CIVIL</option>
                        <option>MECHANICAL</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">Email address</span>
                      <input required value={registrationEmail} onChange={(event) => setRegistrationEmail(event.target.value)} type="email" placeholder="name@example.com" className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                      <span className="mt-2 block text-[11px] text-muted">Personal, professional, and institutional email addresses are accepted.</span>
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">Create password</span>
                      <input
                        required
                        minLength={8}
                        type={showRegistrationPasswords ? "text" : "password"}
                        value={registrationPassword}
                        onChange={(event) => { setRegistrationPassword(event.target.value); setPasswordError(""); }}
                        placeholder="Create a secure password"
                        className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                      />
                      <span className="mt-2 block text-[11px] text-muted">Use at least 8 characters.</span>
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">Retype password</span>
                      <input
                        required
                        minLength={8}
                        type={showRegistrationPasswords ? "text" : "password"}
                        value={passwordConfirmation}
                        onChange={(event) => { setPasswordConfirmation(event.target.value); setPasswordError(""); }}
                        placeholder="Enter the password again"
                        className={`w-full rounded-xl border bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:bg-panel focus:ring-4 ${passwordError ? "border-rose-400 focus:border-rose-500 focus:ring-rose-50" : "border-line focus:border-brand focus:ring-brand-soft"}`}
                      />
                      {passwordError && <span className="mt-2 block text-[11px] font-semibold text-rose-600">{passwordError}</span>}
                    </label>
                    <AppButton
                      onClick={() => setShowRegistrationPasswords((visible) => !visible)}
                      className="flex w-fit items-center gap-2 rounded-lg px-1 py-1 text-xs font-bold text-brand hover:text-brand-dark"
                    >
                      <Icon name={showRegistrationPasswords ? "eyeOff" : "eye"} className="size-4" />
                      {showRegistrationPasswords ? "Hide passwords" : "Show passwords"}
                    </AppButton>
                  </>
                ) : (
                  <>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">{role === "student" ? "Email address" : `${portalDetails[role].title} ID`}</span>
                      <input required value={loginIdentifier} onChange={(event) => setLoginIdentifier(event.target.value)} type={role === "student" ? "email" : "text"} placeholder={role === "student" ? "Enter your email address" : "Enter your issued ID"} className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                    </label>
                    <label className="block">
                      <span className="mb-2 flex items-center justify-between text-xs font-bold text-ink">
                        Password
                        {role === "student" && <AppButton onClick={() => void handlePasswordReset()} className="text-[11px] text-brand">Forgot password?</AppButton>}
                      </span>
                      <input required value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} type={role === "student" && showLoginPassword ? "text" : "password"} placeholder="Enter your password" className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                    </label>
                    {role === "student" && (
                      <AppButton
                        onClick={() => setShowLoginPassword((visible) => !visible)}
                        label={showLoginPassword ? "Hide password" : "Show password"}
                        className="flex w-fit items-center gap-2 rounded-lg px-1 py-1 text-xs font-bold text-brand hover:text-brand-dark"
                      >
                        <Icon name={showLoginPassword ? "eyeOff" : "eye"} className="size-4" />
                        {showLoginPassword ? "Hide password" : "Show password"}
                      </AppButton>
                    )}
                  </>
                )}

                {authError && <p className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600">{authError}</p>}
                {authMessage && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">{authMessage}</p>}
                <AppButton type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3.5 text-sm font-bold text-white shadow-sm hover:bg-brand-dark">
                  {authSubmitting ? "Please wait..." : role === "student" && studentMode === "register" ? "Register student account" : "Sign in to portal"}
                  <Icon name="arrow" className="size-4" />
                </AppButton>
              </form>
            )}

            {role === "student" && !registered && !recoveryToken && (
              <div className="mt-6 border-t border-line pt-5 text-center">
                <p className="text-xs text-muted">
                  {studentMode === "login" ? "New to CampusConnect?" : "Already registered?"}{" "}
                  <AppButton onClick={() => setStudentMode(studentMode === "login" ? "register" : "login")} className="font-bold text-brand">
                    {studentMode === "login" ? "Register as a student" : "Sign in instead"}
                  </AppButton>
                </p>
              </div>
            )}

            {role !== "student" && (
              <div className="mt-6 flex items-start gap-3 rounded-xl bg-surface p-3 text-xs text-muted">
                <Icon name="shield" className="mt-0.5 size-4 shrink-0 text-brand" />
                <p>Faculty and club volunteer accounts are created by the main administrator. Contact administration if you have not received your credentials.</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default function App() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [sharedPosts, setSharedPosts] = useState<SharedPost[]>([]);
  const [restoringSession, setRestoringSession] = useState(true);
  const [theme, setTheme] = useState<Theme>(() => {
    const savedTheme = localStorage.getItem("campusconnect-theme");
    return savedTheme === "light" || savedTheme === "dark" || savedTheme === "default" ? savedTheme : "default";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("campusconnect-theme", theme);
  }, [theme]);

  useEffect(() => {
    restoreProfile().then(setProfile).finally(() => setRestoringSession(false));
  }, []);

  useEffect(() => {
    if (!profile) {
      setSharedPosts([]);
      return;
    }
    const refreshDashboardData = () => {
      getPosts<SharedPost>().then(setSharedPosts).catch((error) => console.error("Unable to load posts:", error));
    };
    refreshDashboardData();
    const unsubscribe = subscribeToBackendChanges((scope) => {
      if (scope === "posts") {
        getPosts<SharedPost>().then(setSharedPosts).catch((error) => console.error("Unable to refresh posts:", error));
      }
    });
    const refreshTimer = window.setInterval(refreshDashboardData, 60_000);
    return () => {
      unsubscribe();
      window.clearInterval(refreshTimer);
    };
  }, [profile]);

  if (restoringSession) {
    return (
      <div className="grid min-h-screen place-items-center bg-surface text-ink">
        <div className="text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand text-white"><Icon name="graduation" /></div>
          <p className="mt-4 text-sm font-bold text-muted">Restoring your secure session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="theme-motion" data-theme={theme}>
      {profile
        ? (
          <Dashboard
            role={profile.role}
            profile={profile}
            onLogout={() => {
              logout();
              setProfile(null);
            }}
            theme={theme}
            onThemeChange={setTheme}
            sharedPosts={sharedPosts}
            onSavePost={async (post, attachments) => {
              const uploads = await uploadAttachments(attachments);
              const uploadedHeroImage = uploads.find((upload) => upload.type.startsWith("image/"))?.url;
              const persistedPost = await savePost<SharedPost>({
                ...post,
                heroImage: uploadedHeroImage ?? post.heroImage,
                heroPath: uploads.find((upload) => upload.type.startsWith("image/"))?.path ?? post.heroPath,
                attachmentCount: uploads.length > 0 ? uploads.length : post.attachmentCount,
                attachmentPaths: uploads.length > 0 ? uploads.map((upload) => upload.path) : post.attachmentPaths,
              });
              setSharedPosts((currentPosts) => {
                const exists = currentPosts.some((currentPost) => currentPost.id === persistedPost.id);
                if (!exists) return [persistedPost, ...currentPosts];
                return currentPosts.map((currentPost) => currentPost.id === persistedPost.id ? persistedPost : currentPost);
              });
              return persistedPost;
            }}
            onDeletePost={async (post) => {
              await deletePost(post.id);
              setSharedPosts((currentPosts) => currentPosts.filter((currentPost) => currentPost.id !== post.id));
            }}
            onGetFinderSubgroups={(parentGroup) => getGroupFinderSubgroups<FinderSubgroup>(parentGroup)}
            onCreateFinderSubgroup={(input) => createGroupFinderSubgroup<FinderSubgroup>({ ...input, creatorId: profile.id })}
            onRequestToJoinGroup={(subgroup) => requestToJoinGroup<GroupJoinRequest>({
              subgroupId: subgroup.id,
              parentGroup: subgroup.parentGroup,
              teamName: subgroup.teamName,
              teamLeaderId: subgroup.creatorId,
              requesterId: profile.id,
              requesterName: profile.name,
              requesterEmail: profile.email,
            })}
            onGetGroupJoinRequests={() => getGroupJoinRequests<GroupJoinRequest>(profile.id)}
            onUpdateProfile={async (input) => {
              const updatedProfile = await updateStudentProfile(input);
              setProfile(updatedProfile);
              return updatedProfile;
            }}
            onUploadProfileAsset={async (kind, file) => {
              const updatedProfile = await uploadProfileAsset(kind, file);
              setProfile(updatedProfile);
              return updatedProfile;
            }}
          />
        )
        : <AuthPortal onAuthenticated={setProfile} theme={theme} onThemeChange={setTheme} />}
    </div>
  );
}
