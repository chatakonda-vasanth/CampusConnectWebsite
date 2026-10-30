import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  completePasswordReset,
  createSectionChangeRequest,
  deletePost,
  getPosts,
  getSectionChangeRequests,
  login,
  logout,
  markSectionChangeRequestsRead,
  registerStudent,
  requestPasswordReset,
  restoreProfile,
  savePost,
  subscribeToBackendChanges,
  updateSectionChangeRequest,
  uploadAttachments,
  type PortalRole,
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
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  label?: string;
  type?: "button" | "submit";
}) {
  return <button type={type} onClick={onClick} aria-label={label} className={`cursor-pointer transition-all duration-200 ease-out active:scale-[0.98] ${className}`}>{children}</button>;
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
    Academics: ["academic", "class", "course", "exam", "lecture", "semester", "syllabus", "assignment", "faculty", "department", "workshop"],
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

type SectionChangeRequest = {
  id: string;
  studentId?: string;
  studentName: string;
  currentSection: string;
  requestedSection: string;
  reason: string;
  status?: "pending" | "approved" | "declined";
  createdAt?: string;
  readAt?: string | null;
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
  sectionChangeRequests,
  onSubmitSectionChangeRequest,
  onUpdateSectionChangeRequest,
  onMarkSectionChangeRequestsRead,
}: {
  role: PortalRole;
  profile: UserProfile;
  onLogout: () => void;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  sharedPosts: SharedPost[];
  onSavePost: (post: SharedPost, attachments: File[]) => Promise<SharedPost>;
  onDeletePost: (post: SharedPost) => Promise<void>;
  sectionChangeRequests: SectionChangeRequest[];
  onSubmitSectionChangeRequest: (requestedSection: string, reason: string) => Promise<SectionChangeRequest>;
  onUpdateSectionChangeRequest: (id: string, status: "approved" | "declined") => Promise<void>;
  onMarkSectionChangeRequestsRead: () => Promise<void>;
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
  const [sectionRequestOpen, setSectionRequestOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [query, setQuery] = useState("");
  const [sectionHistory, setSectionHistory] = useState<string[]>([]);
  const [selectedClub, setSelectedClub] = useState<string | null>(null);
  const [selectedSharedPost, setSelectedSharedPost] = useState<SharedPost | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [requestedSection, setRequestedSection] = useState("");
  const [sectionChangeReason, setSectionChangeReason] = useState("");
  const [composerError, setComposerError] = useState("");
  const [savingPost, setSavingPost] = useState(false);
  const [sectionRequestError, setSectionRequestError] = useState("");

  const navigateToSection = (nextSection: string) => {
    setSelectedClub(null);
    if (nextSection === activeNav) return;
    setSectionHistory((history) => [...history, activeNav]);
    setActiveNav(nextSection);
  };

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
    ["Academics", "graduation"],
    ["Clubs", "users"],
    ["Sports", "calendar"],
    ["Beyond Campus", "globe"],
    ["Group Finder", "search"],
    ["Saved", "bookmark"],
    ["My Profile", "user"],
  ] as const;
  const nav = sectionNav.filter(([item]) => {
    const hiddenFromVolunteers = item === "Official" || item === "Academics" || item === "Sports" || item === "Beyond Campus";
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
    Academics: {
      eyebrow: "Your academic campus",
      title: "Academics",
      description: "Registration notices, learning opportunities, and departmental updates.",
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
      : activeNav === "All" || (role !== "volunteer" && (activeNav === "Official" || activeNav === "Academics")));
  const unreadRequestCount = sectionChangeRequests.filter((request) => !request.readAt).length;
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
          {role === "student" && (
            <AppButton
              label="Request section change"
              onClick={() => setSectionRequestOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-line bg-panel p-3 text-muted hover:border-brand hover:bg-brand-soft hover:text-brand sm:px-4"
            >
              <Icon name="swap" className="size-5" />
              <span className="hidden text-xs font-bold md:inline">Change section</span>
            </AppButton>
          )}
          <ThemeSwitcher theme={theme} onChange={onThemeChange} compact />
          <div className="relative">
            <AppButton
              label="Notifications"
              onClick={() => {
                const opening = !notificationOpen;
                setNotificationOpen(opening);
                if (opening && role === "faculty" && unreadRequestCount > 0) {
                  void onMarkSectionChangeRequestsRead();
                }
              }}
              className={`relative rounded-xl border p-3 ${notificationOpen ? "border-brand bg-brand-soft text-brand" : "border-line text-muted hover:bg-surface"}`}
            >
              <Icon name="bell" className="size-5" />
              {(role !== "faculty" || unreadRequestCount > 0) && (
                <span className="absolute right-2 top-2 grid min-w-2 place-items-center rounded-full border-2 border-panel bg-rose-500 px-0.5 text-[8px] font-extrabold leading-3 text-white">
                  {role === "faculty" && unreadRequestCount > 0 ? unreadRequestCount : ""}
                </span>
              )}
            </AppButton>
            {notificationOpen && (
              <div className="absolute right-0 top-full z-30 mt-3 w-80 overflow-hidden rounded-2xl border border-line bg-panel shadow-xl sm:w-96">
                <div className="flex items-center justify-between border-b border-line px-5 py-4">
                  <div>
                    <p className="text-sm font-extrabold text-navy">Notifications</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {role === "faculty" ? `${sectionChangeRequests.length} section change request${sectionChangeRequests.length === 1 ? "" : "s"}` : "Your latest campus updates"}
                    </p>
                  </div>
                  <AppButton label="Close notifications" onClick={() => setNotificationOpen(false)} className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-ink">
                    <Icon name="close" className="size-4" />
                  </AppButton>
                </div>
                {role === "faculty" && sectionChangeRequests.length > 0 ? (
                  <div className="max-h-96 overflow-y-auto p-3">
                    {sectionChangeRequests.map((request) => (
                      <div key={request.id} className="mb-2 rounded-xl bg-surface p-4 last:mb-0">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-extrabold text-navy">{request.studentName}</p>
                            <p className="mt-1 text-[11px] font-semibold text-brand">
                              Section {request.currentSection} → Section {request.requestedSection}
                            </p>
                          </div>
                          <span className={`rounded-full px-2 py-1 text-[9px] font-bold ${
                            request.status === "approved"
                              ? "bg-emerald-100 text-emerald-700"
                              : request.status === "declined"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-amber-100 text-amber-700"
                          }`}>
                            {request.status === "approved" ? "Approved" : request.status === "declined" ? "Declined" : "Pending"}
                          </span>
                        </div>
                        <p className="mt-3 text-[11px] leading-relaxed text-muted">
                          {request.reason || "No reason was provided."}
                        </p>
                        <p className="mt-3 text-[9px] font-semibold uppercase tracking-wider text-muted">Submitted just now</p>
                        {(!request.status || request.status === "pending") && (
                          <div className="mt-3 flex gap-2 border-t border-line pt-3">
                            <AppButton onClick={() => void onUpdateSectionChangeRequest(request.id, "approved")} className="flex-1 rounded-lg bg-emerald-100 px-3 py-2 text-[10px] font-bold text-emerald-700 hover:bg-emerald-600 hover:text-white">Approve</AppButton>
                            <AppButton onClick={() => void onUpdateSectionChangeRequest(request.id, "declined")} className="flex-1 rounded-lg bg-rose-100 px-3 py-2 text-[10px] font-bold text-rose-700 hover:bg-rose-600 hover:text-white">Decline</AppButton>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="px-6 py-10 text-center">
                    <div className="mx-auto grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><Icon name="bell" className="size-5" /></div>
                    <p className="mt-4 text-sm font-extrabold text-navy">No new notifications</p>
                    <p className="mt-1 text-xs text-muted">New updates will appear here.</p>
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
                  ["Academics", "graduation", "5 updates", "Courses, workshops, and learning", "bg-sky-50 text-sky-700"],
                  ["Clubs", "users", "12 activities", "Societies and student communities", "bg-amber-50 text-amber-700"],
                  ["Sports", "calendar", "4 upcoming", "Games, trials, and recreation", "bg-emerald-50 text-emerald-700"],
                  ["Beyond Campus", "globe", "8 opportunities", "Internships, competitions, and scholarships", "bg-cyan-50 text-cyan-700"],
                  ["Group Finder", "search", "16 open groups", "Study circles, project teams, and activities", "bg-orange-50 text-orange-700"],
                  ["Saved", "bookmark", "Your collection", "Important content kept for later", "bg-rose-50 text-rose-700"],
                  ["My Profile", "user", "Account settings", "Identity, role, and portal access", "bg-slate-100 text-slate-700"],
                ].filter(([title]) => {
                  const hiddenFromVolunteers = title === "Official" || title === "Academics" || title === "Sports" || title === "Beyond Campus";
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
              <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <h2 className="text-lg font-extrabold text-navy">Groups looking for members</h2>
                  <p className="mt-1 text-sm text-muted">Connect with students who share your academic and extracurricular goals.</p>
                </div>
                <span className="rounded-full bg-brand-soft px-3 py-2 text-xs font-bold text-brand">View-only access</span>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {[
                  ["IG", "Ideate Group", "Ideas & innovation", "Open to all students", "6 spots open", "Connect with creative students to brainstorm, validate, and develop promising new ideas.", "bg-amber-100 text-amber-700"],
                  ["HG", "Hackathon Group", "Build & compete", "Open to all branches", "4 spots open", "Form a multidisciplinary team to prepare projects for upcoming campus and national hackathons.", "bg-violet-100 text-violet-700"],
                  ["SG", "Study Group", "Learn together", "Open to all years", "8 spots open", "Find classmates for focused study sessions, exam preparation, and peer learning.", "bg-sky-100 text-sky-700"],
                ].map(([initials, name, category, audience, spots, description, color]) => (
                  <article key={name} className="flex flex-col rounded-2xl border border-line bg-panel p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md">
                    <div className="flex items-start justify-between gap-4">
                      <div className={`grid size-11 place-items-center rounded-xl text-xs font-extrabold ${color}`}>{initials}</div>
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">{spots}</span>
                    </div>
                    <p className="mt-5 text-[10px] font-bold uppercase tracking-wider text-brand">{category}</p>
                    <h2 className="mt-1 text-base font-extrabold text-navy">{name}</h2>
                    <p className="mt-1 text-[11px] font-semibold text-muted">{audience}</p>
                    <p className="mt-3 flex-1 text-xs leading-relaxed text-muted">{description}</p>
                    <AppButton className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-surface py-3 text-xs font-bold text-ink hover:bg-brand hover:text-white">View group <Icon name="arrow" className="size-4" /></AppButton>
                  </article>
                ))}
              </div>
            </section>
          )}

          {activeNav === "Saved" && (
            <section className="rounded-3xl border border-dashed border-line bg-panel px-6 py-16 text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"><Icon name="bookmark" className="size-6" /></div>
              <h2 className="mt-5 text-lg font-extrabold text-navy">Nothing saved yet</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">Items you save from Official, Academics, Clubs, or Sports will appear here for easy access.</p>
              <AppButton onClick={() => navigateToSection("All")} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark">Browse campus sections <Icon name="arrow" className="size-4" /></AppButton>
            </section>
          )}

          {activeNav === "My Profile" && (
            <section className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-3xl border border-line bg-panel p-6 shadow-sm sm:p-8">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  <div className="grid size-20 shrink-0 place-items-center rounded-2xl bg-violet-100 text-2xl font-extrabold text-violet-700">
                    {role === "student" ? "AM" : role === "faculty" ? "FM" : "CV"}
                  </div>
                  <div className="min-w-0">
                    <span className="rounded-full bg-brand-soft px-3 py-1 text-[11px] font-bold text-brand">
                      {role === "student" ? "Student" : role === "faculty" ? "Faculty" : "Club volunteer"}
                    </span>
                    <h2 className="mt-3 text-2xl font-extrabold text-navy">
                      {profile.name}
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      {role === "student" ? `${profile.rollNumber ?? "Student"} · ${profile.branch ?? ""} · ${profile.year ?? ""} · Section ${profile.section ?? "—"}` : role === "faculty" ? "Northwood University Faculty" : "Registered campus club team"}
                    </p>
                  </div>
                </div>
                <div className="mt-8 grid gap-4 border-t border-line pt-6 sm:grid-cols-2">
                  <div className="rounded-2xl bg-surface p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{role === "student" ? "Student ID" : role === "faculty" ? "Faculty ID" : "Volunteer ID"}</p>
                    <p className="mt-2 text-sm font-extrabold text-navy">{role === "student" ? "NU24CS1042" : role === "faculty" ? "FAC-2024-018" : "CLUB-VOL-024"}</p>
                  </div>
                  <div className="rounded-2xl bg-surface p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Account status</p>
                    <p className="mt-2 flex items-center gap-2 text-sm font-extrabold text-emerald-700"><span className="size-2 rounded-full bg-emerald-500" /> Active and verified</p>
                  </div>
                </div>
                <div className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-rose-100 bg-rose-50 p-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-extrabold text-navy">Sign out of CampusConnect</p>
                    <p className="mt-1 text-xs text-muted">You’ll need to enter your portal credentials to return.</p>
                  </div>
                  <AppButton onClick={onLogout} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-panel px-5 py-3 text-xs font-bold text-rose-600 shadow-sm hover:bg-rose-600 hover:text-white">
                    Sign out <Icon name="arrow" className="size-4" />
                  </AppButton>
                </div>
              </div>
              <div className="rounded-3xl bg-strong p-6 text-white sm:p-8">
                <div className="grid size-11 place-items-center rounded-xl bg-white/10 text-brand-light"><Icon name="shield" /></div>
                <h2 className="mt-5 text-lg font-extrabold">Portal permissions</h2>
                <p className="mt-2 text-sm leading-relaxed text-white/60">
                  {role === "student"
                    ? "Your student account can view official notices, academics, clubs, and sports content."
                    : "Your verified account can view campus content and publish posts for the community."}
                </p>
                <div className="mt-6 space-y-3 text-xs font-semibold">
                  <p className="flex items-center gap-2"><Icon name="check" className="size-4 text-emerald-400" /> View all campus sections</p>
                  <p className="flex items-center gap-2"><Icon name="check" className="size-4 text-emerald-400" /> Save important content</p>
                  <p className={`flex items-center gap-2 ${role === "student" ? "text-white/35" : ""}`}><Icon name={role === "student" ? "close" : "check"} className={`size-4 ${role === "student" ? "" : "text-emerald-400"}`} /> Create and publish posts</p>
                </div>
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

      {role === "student" && sectionRequestOpen && (
        <div className="motion-overlay fixed inset-0 z-50 grid place-items-center bg-strong/60 p-5 backdrop-blur-sm" onClick={() => setSectionRequestOpen(false)}>
          <div className="motion-dialog w-full max-w-lg rounded-3xl bg-panel p-7 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand">Student service request</p>
                <h2 className="mt-1 text-2xl font-extrabold text-navy">Request a section change</h2>
                <p className="mt-2 text-xs leading-relaxed text-muted">Submit your preferred class section for review by the academic administration.</p>
              </div>
              <AppButton label="Close request" onClick={() => setSectionRequestOpen(false)} className="rounded-lg p-2 text-muted hover:bg-surface"><Icon name="close" /></AppButton>
            </div>
            <form
              className="mt-7 space-y-5"
              onSubmit={async (event) => {
                event.preventDefault();
                setSectionRequestError("");
                try {
                  await onSubmitSectionChangeRequest(requestedSection, sectionChangeReason.trim());
                  setRequestedSection("");
                  setSectionChangeReason("");
                  setSectionRequestOpen(false);
                  setPublishedPost("Section change request submitted");
                } catch (error) {
                  setSectionRequestError(error instanceof Error ? error.message : "Unable to submit this request.");
                }
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-surface px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Current section</p>
                  <p className="mt-1 text-sm font-extrabold text-navy">Section {profile.section ?? "—"}</p>
                </div>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-ink">Requested section</span>
                  <select required value={requestedSection} onChange={(event) => setRequestedSection(event.target.value)} className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft">
                    <option value="" disabled>Select a section</option>
                    {["A", "B", "C", "D", "E"].filter((section) => section !== profile.section).map((section) => (
                      <option key={section}>{section}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="mb-2 block text-xs font-bold text-ink">Reason for change <span className="font-medium text-muted">(optional)</span></span>
                <textarea value={sectionChangeReason} onChange={(event) => setSectionChangeReason(event.target.value)} rows={4} placeholder="Briefly explain why you need to change your section..." className="w-full resize-none rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
              </label>
              {sectionRequestError && <p className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600">{sectionRequestError}</p>}
              <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
                <AppButton onClick={() => setSectionRequestOpen(false)} className="rounded-xl px-5 py-3 text-xs font-bold text-muted hover:bg-surface">Cancel</AppButton>
                <AppButton type="submit" className="flex items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-xs font-bold text-white hover:bg-brand-dark">Submit request <Icon name="arrow" className="size-4" /></AppButton>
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
                    options={role === "volunteer" ? ["Clubs", "Beyond Campus"] : ["Official", "Academics", "Clubs", "Sports", "Beyond Campus"]}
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
                      <input required value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} type="password" placeholder="Enter your password" className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft" />
                    </label>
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
  const [sectionChangeRequests, setSectionChangeRequests] = useState<SectionChangeRequest[]>([]);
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
      setSectionChangeRequests([]);
      return;
    }
    const refreshDashboardData = () => {
      getPosts<SharedPost>().then(setSharedPosts).catch((error) => console.error("Unable to load posts:", error));
      if (profile.role === "faculty") {
        getSectionChangeRequests<SectionChangeRequest>()
          .then(setSectionChangeRequests)
          .catch((error) => console.error("Unable to load section change requests:", error));
      } else {
        setSectionChangeRequests([]);
      }
    };
    refreshDashboardData();
    const unsubscribe = subscribeToBackendChanges((scope) => {
      if (scope === "posts") {
        getPosts<SharedPost>().then(setSharedPosts).catch((error) => console.error("Unable to refresh posts:", error));
      }
      if (scope === "section-requests" && profile.role === "faculty") {
        getSectionChangeRequests<SectionChangeRequest>()
          .then(setSectionChangeRequests)
          .catch((error) => console.error("Unable to refresh section change requests:", error));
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
            sectionChangeRequests={sectionChangeRequests}
            onSubmitSectionChangeRequest={async (requestedSection, reason) => {
              const request = await createSectionChangeRequest<SectionChangeRequest>(requestedSection, reason);
              setSectionChangeRequests((currentRequests) => [request, ...currentRequests]);
              return request;
            }}
            onUpdateSectionChangeRequest={async (id, status) => {
              const updatedRequest = await updateSectionChangeRequest<SectionChangeRequest>(id, status);
              setSectionChangeRequests((currentRequests) => currentRequests.map((request) => request.id === id ? updatedRequest : request));
            }}
            onMarkSectionChangeRequestsRead={async () => {
              await markSectionChangeRequestsRead();
              const readAt = new Date().toISOString();
              setSectionChangeRequests((currentRequests) => currentRequests.map((request) => request.readAt ? request : { ...request, readAt }));
            }}
          />
        )
        : <AuthPortal onAuthenticated={setProfile} theme={theme} onThemeChange={setTheme} />}
    </div>
  );
}
