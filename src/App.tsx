import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import {
  cancelGroupJoinRequest,
  completePasswordReset,
  createGroupFinderSubgroup,
  deleteGroupFinderSubgroup,
  deleteUploadedAttachments,
  deletePost,
  getGroupJoinRequests,
  getGroupFinderSubgroups,
  getMyGroupJoinRequests,
  getSavedGroupFinderSubgroups,
  getPosts,
  login,
  logout,
  registerStudent,
  requestPasswordReset,
  requestToJoinGroup,
  restoreProfile,
  savePost,
  setGroupFinderSubgroupSaved,
  subscribeToBackendChanges,
  updateStudentProfile,
  updateGroupFinderSubgroup,
  updateGroupJoinRequest,
  markNotificationsRead,
  uploadAttachments,
  uploadProfileAsset,
  type PortalRole,
  type StudentProfileUpdate,
  type UserProfile,
} from "./api"

const Dashboard = lazy(() => import("./Dashboard"))

export type IconName = "home" | "calendar" | "megaphone" | "users" | "user" | "bookmark" | "search" | "bell" | "plus" | "arrow" | "clock" | "location" | "shield" | "graduation" | "chevron" | "check" | "close" | "menu" | "upload" | "eye" | "eyeOff" | "swap" | "globe" | "palette" | "sun" | "moon" | "edit"

export type ProfileSection = "Overview" | "Contact" | "Skills" | "Projects" | "Resume" | "Achievements" | "My Clubs" | "My Activity" | "Settings"
export function Icon({
  name,
  className = "size-5",
}: {
  name: IconName
  className?: string
}) {
  const paths: Record<IconName, ReactNode> = {
    home: (
      <>
        <path d="m3 10 9-7 9 7" />
        <path d="M5 9v11h14V9" />
        <path d="M9 20v-6h6v6" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    megaphone: (
      <>
        <path d="m3 11 15-5v12L3 14v-3Z" />
        <path d="M11.6 16.3 13 21H7l-1.8-6" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    bookmark: <path d="M6 3h12v18l-6-4-6 4V3Z" />,
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    arrow: (
      <>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    location: (
      <>
        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
    shield: (
      <>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    graduation: (
      <>
        <path d="m2 10 10-5 10 5-10 5L2 10Z" />
        <path d="M6 12.5V17c3 2 9 2 12 0v-4.5M22 10v6" />
      </>
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
    check: <path d="m5 12 4 4L19 6" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    upload: (
      <>
        <path d="M12 16V4" />
        <path d="m7 9 5-5 5 5" />
        <path d="M5 14v5h14v-5" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    ),
    eyeOff: (
      <>
        <path d="m3 3 18 18" />
        <path d="M10.6 6.2A11 11 0 0 1 12 6c6.5 0 10 6 10 6a16 16 0 0 1-2 2.8M6.6 6.6C3.6 8.3 2 12 2 12s3.5 6 10 6a10 10 0 0 0 4.1-.8" />
      </>
    ),
    swap: (
      <>
        <path d="M7 7h12l-3-3" />
        <path d="m19 7-3 3" />
        <path d="M17 17H5l3 3" />
        <path d="m5 17 3-3" />
      </>
    ),
    globe: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c3 3.3 3 14.7 0 18M12 3c-3 3.3-3 14.7 0 18" />
      </>
    ),
    palette: (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="8" cy="9" r="1" />
        <circle cx="12" cy="7" r="1" />
        <circle cx="16" cy="9" r="1" />
        <path d="M15 16c0 1.1-.9 2-2 2h-1a2 2 0 0 1 0-4h1" />
      </>
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </>
    ),
    moon: <path d="M20.5 14.2A8 8 0 0 1 9.8 3.5 9 9 0 1 0 20.5 14.2Z" />,
    edit: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
      </>
    ),
  }

  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

export function AppButton({
  children,
  className = "",
  onClick,
  label,
  type = "button",
  disabled = false,
  ariaExpanded,
  ariaChecked,
  role,
}: {
  children: ReactNode
  className?: string
  onClick?: () => void
  label?: string
  type?: "button" | "submit"
  disabled?: boolean
  ariaExpanded?: boolean
  ariaChecked?: boolean
  role?: "switch"
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      aria-label={label}
      aria-expanded={ariaExpanded}
      aria-checked={ariaChecked}
      role={role}
      disabled={disabled}
      className={`cursor-pointer transition-all duration-200 ease-out active:scale-[0.98] ${className}`}
    >
      {children}
    </button>
  )
}

export function LinkifiedText({ text }: { text: string }) {
  return (
    <>
      {text.split(/((?:https?:\/\/|www\.)[^\s]+)/gi).map((part, index) => {
        if (!/^(?:https?:\/\/|www\.)/i.test(part)) return part
        const trailingPunctuation = part.match(/[),.!?;:]+$/)?.[0] ?? ""
        const linkText = trailingPunctuation
          ? part.slice(0, -trailingPunctuation.length)
          : part
        const href = linkText.startsWith("www.")
          ? `https://${linkText}`
          : linkText
        if (!safeExternalUrl(href)) return part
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
        )
      })}
    </>
  )
}

export function safeExternalUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : ""
  } catch {
    return ""
  }
}

export function extractLinks(text: string) {
  const matches = text.match(/(?:https?:\/\/|www\.)[^\s<]+/gi) ?? []
  return [
    ...new Set(
      matches.map((match) => {
        const cleanedLink = match.replace(/[),.!?;:]+$/, "")
        const href = cleanedLink.startsWith("www.")
          ? `https://${cleanedLink}`
          : cleanedLink
        return safeExternalUrl(href)
      }),
    ),
  ].filter(Boolean)
}

export function inferClubFromContent(text: string) {
  const normalizedText = text.toLowerCase()
  const clubAliases: Record<string, string[]> = {
    "Training and Placement Club": [
      "training and placement",
      "placement club",
      "t&p club",
    ],
    "Coders Club": ["coders club", "coding club", "programming club"],
    "Centre for Innovation and Entrepreneurship Club": [
      "centre for innovation",
      "center for innovation",
      "entrepreneurship club",
      "cie club",
    ],
    "IEEE Club": ["ieee club", "ieee student"],
    "English Club": ["english club", "literary club", "public speaking club"],
  }

  return (
    Object.entries(clubAliases).find(([, aliases]) =>
      aliases.some((alias) => normalizedText.includes(alias)),
    )?.[0] ?? ""
  )
}

export function inferPostSections(
  text: string,
  role: PortalRole,
  detectedClub: string,
) {
  const normalizedText = text.toLowerCase()
  const sectionKeywords: Record<string, string[]> = {
    Sports: [
      "sport",
      "tournament",
      "match",
      "cricket",
      "football",
      "basketball",
      "volleyball",
      "athletic",
      "trial",
      "team selection",
    ],
    "Beyond Campus": [
      "internship",
      "scholarship",
      "competition",
      "hackathon",
      "career",
      "placement",
      "job",
      "off-campus",
      "industry",
      "external opportunity",
    ],
    Clubs: [
      "club",
      "society",
      "chapter",
      "student community",
      "member meetup",
      "open mic",
      "coding challenge",
    ],
    Official: [
      "official",
      "notice",
      "administration",
      "university",
      "campus",
      "holiday",
      "closure",
      "deadline",
      "registration",
      "policy",
    ],
  }

  const inferredSections = Object.entries(sectionKeywords)
    .filter(([, keywords]) =>
      keywords.some((keyword) => normalizedText.includes(keyword)),
    )
    .map(([section]) => section)

  if (detectedClub && !inferredSections.includes("Clubs"))
    inferredSections.push("Clubs")
  return inferredSections.length > 0
    ? inferredSections
    : [role === "volunteer" ? "Clubs" : "Official"]
}

export function MultiSelect({
  label,
  options,
  selected,
  onChange,
  allLabel,
}: {
  label: string
  options: string[]
  selected: string[]
  onChange: (items: string[]) => void
  allLabel: string
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (
        detailsRef.current?.open &&
        !detailsRef.current.contains(event.target as Node)
      ) {
        detailsRef.current.removeAttribute("open")
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideClick)
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsideClick)
  }, [])

  const toggleItem = (item: string) => {
    onChange(
      selected.includes(item)
        ? selected.filter((value) => value !== item)
        : [...selected, item],
    )
  }

  return (
    <div>
      <p className="mb-2 text-xs font-bold text-ink">{label}</p>
      <details ref={detailsRef} className="group relative">
        <summary className="flex cursor-pointer list-none items-center justify-between rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none transition hover:border-brand focus:ring-4 focus:ring-brand-soft">
          <span
            className={
              selected.length ? "font-semibold text-ink" : "text-muted"
            }
          >
            {selected.length === 0
              ? allLabel
              : selected.length === 1
                ? selected[0]
                : `${selected.length} selected`}
          </span>
          <Icon
            name="chevron"
            className="size-4 rotate-90 text-muted transition group-open:-rotate-90"
          />
        </summary>
        <div className="absolute left-0 right-0 top-full z-20 mt-2 max-h-64 overflow-y-auto rounded-xl border border-line bg-panel p-2 shadow-xl">
          <AppButton
            onClick={() => onChange([])}
            className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-semibold ${
              selected.length === 0
                ? "bg-brand-soft text-brand"
                : "text-muted hover:bg-surface"
            }`}
          >
            <span
              className={`grid size-4 place-items-center rounded border ${
                selected.length === 0
                  ? "border-brand bg-brand text-white"
                  : "border-slate-300"
              }`}
            >
              {selected.length === 0 && (
                <Icon name="check" className="size-3" />
              )}
            </span>
            {allLabel}
          </AppButton>
          {options.map((item) => {
            const checked = selected.includes(item)
            return (
              <AppButton
                key={item}
                onClick={() => toggleItem(item)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-semibold ${
                  checked
                    ? "bg-brand-soft text-brand"
                    : "text-ink hover:bg-surface"
                }`}
              >
                <span
                  className={`grid size-4 place-items-center rounded border ${
                    checked
                      ? "border-brand bg-brand text-white"
                      : "border-slate-300"
                  }`}
                >
                  {checked && <Icon name="check" className="size-3" />}
                </span>
                {item}
              </AppButton>
            )
          })}
        </div>
      </details>
    </div>
  )
}

export function ProfileListEditor({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string[]
  onChange: (value: string[]) => void
  placeholder: string
}) {
  return (
    <label className="sm:col-span-2">
      <span className="mb-2 block text-xs font-bold text-ink">{label}</span>
      <textarea
        value={value.join("\n")}
        onChange={(event) =>
          onChange(
            event.target.value
              .split(/\r?\n/)
              .map((item) => item.trim())
              .filter(Boolean),
          )
        }
        rows={3}
        placeholder={placeholder}
        className="w-full resize-y rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
      />
      <span className="mt-1 block text-[10px] font-semibold text-muted">
        Enter one item per line.
      </span>
    </label>
  )
}

interface ProfileTagListProps {
  items: string[]
  empty: string
}

export function ProfileTagList({ items, empty }: ProfileTagListProps) {
  if (items.length === 0)
    return <p className="mt-5 text-xs font-bold text-muted">{empty}</p>
  return (
    <div className="mt-5 flex flex-wrap gap-2">
      {items.map((item) => (
        <span
          key={item}
          className="rounded-full bg-brand-soft px-3 py-1.5 text-xs font-bold text-brand"
        >
          {item}
        </span>
      ))}
    </div>
  )
}

export type Theme = "default" | "light" | "dark"

interface ThemeOption {
  value: Theme
  label: string
  icon: IconName
}

const themes: ThemeOption[] = [
  { value: "default", label: "Default", icon: "palette" },
  { value: "light", label: "Light", icon: "sun" },
  { value: "dark", label: "Dark", icon: "moon" },
]

export type SharedPost = {
  id: string
  title: string
  description: string
  sections: string[]
  authorRole: PortalRole
  attachmentCount: number
  eventDate: string
  heroImage: string
  links: string[]
  club: string
  authorId?: string
  authorName?: string
  createdAt?: string
  updatedAt?: string
  targetYears?: string[]
  targetBranches?: string[]
  targetClassSections?: string[]
  attachmentPaths?: string[]
  heroPath?: string
  legacy?: boolean
}

export type FinderSubgroup = {
  id: string
  parentGroup: string
  teamName: string
  teamLeadName: string
  requirements: string
  size: number
  memberCount?: number
  remarks: string
  creatorId: string
  createdAt: string
  request?: {
    id: string
    status: "pending" | "accepted" | "declined" | "cancelled"
  } | null
}

export interface GroupJoinRequestStatus {
  id: string
  team_id: string
  status: string
}

export type GroupJoinRequest = {
  id: string
  subgroupId: string
  parentGroup: string
  teamName: string
  teamLeaderId: string
  requesterId: string
  requesterName: string
  status: "pending" | "accepted" | "declined" | "cancelled"
  createdAt: string
}

export const campusClubs = [
  [
    "T&P",
    "Training and Placement Club",
    "Build career readiness through placement preparation, workshops, and industry sessions.",
    "Career development",
    "bg-violet-100 text-violet-700",
  ],
  [
    "CC",
    "Coders Club",
    "Practice problem-solving, collaborate on projects, and grow your programming skills.",
    "Technology",
    "bg-sky-100 text-sky-700",
  ],
  [
    "CIE",
    "Centre for Innovation and Entrepreneurship Club",
    "Turn ideas into impact through innovation challenges, mentorship, and startup support.",
    "Innovation",
    "bg-amber-100 text-amber-700",
  ],
  [
    "IEEE",
    "IEEE Club",
    "Connect with the global engineering community through technical events and research.",
    "Engineering",
    "bg-indigo-100 text-indigo-700",
  ],
  [
    "EC",
    "English Club",
    "Strengthen communication, public speaking, writing, and literary appreciation.",
    "Communication",
    "bg-emerald-100 text-emerald-700",
  ],
] as const

export function ThemeSwitcher({
  theme,
  onChange,
  compact = false,
}: {
  theme: Theme
  onChange: (theme: Theme) => void
  compact?: boolean
}) {
  return (
    <div
      className={`rounded-2xl border border-line bg-surface p-1 ${
        compact ? "inline-flex" : "grid grid-cols-3"
      }`}
      role="group"
      aria-label="Color theme"
    >
      {themes.map((option) => (
        <AppButton
          key={option.value}
          label={`${option.label} theme`}
          onClick={() => onChange(option.value)}
          className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold ${
            theme === option.value
              ? "bg-panel text-brand shadow-sm"
              : "text-muted hover:text-ink"
          }`}
        >
          <Icon name={option.icon} className="size-4" />
          <span className={compact ? "hidden sm:inline" : ""}>
            {option.label}
          </span>
        </AppButton>
      ))}
    </div>
  )
}

const portalDetails: Record<PortalRole, {
  title: string
  description: string
  icon: IconName
}> = {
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
}

function AuthPortal({
  onAuthenticated,
  theme,
  onThemeChange,
}: {
  onAuthenticated: (profile: UserProfile) => void
  theme: Theme
  onThemeChange: (theme: Theme) => void
}) {
  const [role, setRole] = useState<PortalRole>("student")
  const [studentMode, setStudentMode] = useState<"login" | "register">("login")
  const [registered, setRegistered] = useState(false)
  const [registrationName, setRegistrationName] = useState("")
  const [registrationRollNumber, setRegistrationRollNumber] = useState("")
  const [registrationSection, setRegistrationSection] = useState("")
  const [registrationYear, setRegistrationYear] = useState("")
  const [registrationBranch, setRegistrationBranch] = useState("")
  const [registrationEmail, setRegistrationEmail] = useState("")
  const [registrationPassword, setRegistrationPassword] = useState("")
  const [passwordConfirmation, setPasswordConfirmation] = useState("")
  const [passwordError, setPasswordError] = useState("")
  const [showRegistrationPasswords, setShowRegistrationPasswords] =
    useState(false)
  const [loginIdentifier, setLoginIdentifier] = useState("")
  const [loginPassword, setLoginPassword] = useState("")
  const [showLoginPassword, setShowLoginPassword] = useState(false)
  const [authError, setAuthError] = useState("")
  const [authMessage, setAuthMessage] = useState("")
  const [authSubmitting, setAuthSubmitting] = useState(false)
  const [recoveryToken, setRecoveryToken] = useState(
    () =>
      new URLSearchParams(window.location.hash.slice(1)).get("access_token") ??
      "",
  )
  const [recoveryPassword, setRecoveryPassword] = useState("")
  const [recoveryConfirmation, setRecoveryConfirmation] = useState("")

  const selectRole = (nextRole: PortalRole) => {
    setRole(nextRole)
    setRegistered(false)
    setRegistrationPassword("")
    setPasswordConfirmation("")
    setPasswordError("")
    setAuthError("")
    setAuthMessage("")
    setLoginIdentifier("")
    setLoginPassword("")
    setShowLoginPassword(false)
    setShowRegistrationPasswords(false)
    if (nextRole !== "student") setStudentMode("login")
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setAuthError("")
    if (role === "student" && studentMode === "register") {
      if (registrationPassword !== passwordConfirmation) {
        setPasswordError("Passwords do not match. Please retype your password.")
        return
      }
      setAuthSubmitting(true)
      try {
        await registerStudent({
          name: registrationName,
          rollNumber: registrationRollNumber,
          section: registrationSection,
          year: registrationYear,
          branch: registrationBranch,
          email: registrationEmail,
          password: registrationPassword,
        })
        setPasswordError("")
        setRegistered(true)
      } catch (error) {
        setAuthError(
          error instanceof Error
            ? error.message
            : "Unable to create your account.",
        )
      } finally {
        setAuthSubmitting(false)
      }
      return
    }
    setAuthSubmitting(true)
    try {
      const profile = await login(role, loginIdentifier, loginPassword)
      onAuthenticated(profile)
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "Unable to sign in.",
      )
    } finally {
      setAuthSubmitting(false)
    }
  }

  const handlePasswordReset = async () => {
    setAuthError("")
    setAuthMessage("")
    if (!loginIdentifier.trim()) {
      setAuthError("Enter your student email address first.")
      return
    }
    try {
      await requestPasswordReset(loginIdentifier)
      setAuthMessage(
        "If an account exists for this email, a password reset link has been sent.",
      )
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : "Unable to request a password reset.",
      )
    }
  }

  const handleRecoverySubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    setAuthError("")
    if (recoveryPassword !== recoveryConfirmation) {
      setAuthError("Passwords do not match. Please retype your password.")
      return
    }
    setAuthSubmitting(true)
    try {
      await completePasswordReset(recoveryToken, recoveryPassword)
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      )
      setRecoveryToken("")
      setRecoveryPassword("")
      setRecoveryConfirmation("")
      setAuthMessage("Your password has been updated. You can now sign in.")
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : "Unable to update your password.",
      )
    } finally {
      setAuthSubmitting(false)
    }
  }

  return (
    <div className="relative min-h-screen bg-surface lg:grid lg:grid-cols-[0.9fr_1.1fr]">
      <div className="absolute right-5 top-5 z-20 sm:right-8 sm:top-8">
        <ThemeSwitcher theme={theme} onChange={onThemeChange} compact />
      </div>
      <section className="relative hidden min-h-screen overflow-hidden bg-strong p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -left-28 bottom-8 size-96 rounded-full border-[64px] border-white/5" />
        <div className="absolute -right-20 top-24 size-64 rounded-full bg-brand/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-xl bg-brand text-white">
            <Icon name="graduation" />
          </div>
          <div>
            <p className="text-xl font-extrabold tracking-tight">
              Campus<span className="text-brand-light">Connect</span>
            </p>
            <p className="text-xs text-white/50">Northwood University</p>
          </div>
        </div>
        <div className="relative my-auto max-w-xl">
          <div className="mb-7 grid size-14 place-items-center rounded-2xl bg-white/10 text-brand-light">
            <Icon name="users" className="size-7" />
          </div>
          <h1 className="text-5xl font-extrabold leading-tight tracking-tight">
            One campus.
            <br />
            Every connection.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/60">
            A trusted space for students, faculty, and club teams to share
            opportunities and keep campus life moving.
          </p>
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
        <p className="relative text-xs text-white/35">
          A secure university community platform
        </p>
      </section>

      <main className="flex min-h-screen items-center justify-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-2xl">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="grid size-10 place-items-center rounded-xl bg-brand text-white">
              <Icon name="graduation" />
            </div>
            <p className="text-lg font-extrabold text-navy">
              Campus<span className="text-brand">Connect</span>
            </p>
          </div>

          <div>
            <p className="text-sm font-bold text-brand">
              Welcome to your campus
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
              Choose your portal
            </h2>
            <p className="mt-2 text-sm text-muted">
              Select your role to access the right campus tools.
            </p>
          </div>

          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            {(Object.keys(portalDetails) as PortalRole[]).map((portalRole) => {
              const portal = portalDetails[portalRole]
              const selected = role === portalRole
              return (
                <AppButton
                  key={portalRole}
                  onClick={() => selectRole(portalRole)}
                  className={`rounded-2xl border p-4 text-left ${
                    selected
                      ? "border-brand bg-brand-soft ring-2 ring-brand/10"
                      : "border-line bg-panel hover:border-slate-300"
                  }`}
                >
                  <div
                    className={`grid size-10 place-items-center rounded-xl ${
                      selected ? "bg-brand text-white" : "bg-surface text-muted"
                    }`}
                  >
                    <Icon name={portal.icon} className="size-5" />
                  </div>
                  <p
                    className={`mt-3 text-sm font-extrabold ${
                      selected ? "text-brand" : "text-navy"
                    }`}
                  >
                    {portal.title}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">
                    {portal.description}
                  </p>
                </AppButton>
              )
            })}
          </div>

          <div className="mt-5 rounded-3xl border border-line bg-panel p-6 shadow-xl shadow-strong/5 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-extrabold text-navy">
                  {recoveryToken
                    ? "Create a new password"
                    : role === "student" && studentMode === "register"
                      ? "Create student account"
                      : `${portalDetails[role].title} sign in`}
                </h3>
                <p className="mt-1 text-xs text-muted">
                  {recoveryToken
                    ? "Choose a secure password for your student account."
                    : role === "student"
                      ? studentMode === "register"
                        ? "Register with your official university details."
                        : "Use your student credentials to continue."
                      : "Use the ID and password issued by the main administrator."}
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">
                Secure access
              </span>
            </div>

            {recoveryToken ? (
              <form className="mt-7 space-y-4" onSubmit={handleRecoverySubmit}>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-ink">
                    New password
                  </span>
                  <input
                    required
                    minLength={8}
                    value={recoveryPassword}
                    onChange={(event) =>
                      setRecoveryPassword(event.target.value)
                    }
                    type="password"
                    placeholder="Enter a new secure password"
                    className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-ink">
                    Confirm new password
                  </span>
                  <input
                    required
                    minLength={8}
                    value={recoveryConfirmation}
                    onChange={(event) =>
                      setRecoveryConfirmation(event.target.value)
                    }
                    type="password"
                    placeholder="Retype your new password"
                    className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                  />
                </label>
                {authError && (
                  <p
                    role="alert"
                    aria-live="assertive"
                    className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600"
                  >
                    {authError}
                  </p>
                )}
                <AppButton
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3.5 text-sm font-bold text-white shadow-sm hover:bg-brand-dark"
                >
                  {authSubmitting ? "Updating password..." : "Update password"}{" "}
                  <Icon name="arrow" className="size-4" />
                </AppButton>
              </form>
            ) : registered ? (
              <div className="mt-7 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <div className="grid size-10 place-items-center rounded-full bg-emerald-600 text-white">
                  <Icon name="check" />
                </div>
                <p className="mt-4 font-extrabold text-navy">
                  Registration received
                </p>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  Your student profile has been created. Check your email to
                  verify the account, then sign in to continue.
                </p>
                <AppButton
                  onClick={() => {
                    setRegistered(false)
                    setStudentMode("login")
                    setLoginIdentifier(registrationEmail)
                  }}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-dark"
                >
                  Continue to sign in <Icon name="arrow" className="size-4" />
                </AppButton>
              </div>
            ) : (
              <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
                {role === "student" && studentMode === "register" ? (
                  <>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">
                        Full name
                      </span>
                      <input
                        required
                        value={registrationName}
                        onChange={(event) =>
                          setRegistrationName(event.target.value)
                        }
                        type="text"
                        placeholder="Enter your full name"
                        className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">
                        University roll number
                      </span>
                      <input
                        required
                        value={registrationRollNumber}
                        onChange={(event) =>
                          setRegistrationRollNumber(event.target.value)
                        }
                        type="text"
                        placeholder="e.g. NU24CS1042"
                        className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm uppercase outline-none transition placeholder:normal-case placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">
                        Section
                      </span>
                      <select
                        required
                        value={registrationSection}
                        onChange={(event) =>
                          setRegistrationSection(event.target.value)
                        }
                        className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                      >
                        <option value="" disabled>
                          Select your section
                        </option>
                        <option>A</option>
                        <option>B</option>
                        <option>C</option>
                        <option>D</option>
                        <option>E</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">
                        Year
                      </span>
                      <select
                        required
                        value={registrationYear}
                        onChange={(event) =>
                          setRegistrationYear(event.target.value)
                        }
                        className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                      >
                        <option value="" disabled>
                          Select your year
                        </option>
                        <option>1st year</option>
                        <option>2nd year</option>
                        <option>3rd year</option>
                        <option>4th year</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">
                        Branch
                      </span>
                      <select
                        required
                        value={registrationBranch}
                        onChange={(event) =>
                          setRegistrationBranch(event.target.value)
                        }
                        className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                      >
                        <option value="" disabled>
                          Select your branch
                        </option>
                        <option>CSE</option>
                        <option>CSM</option>
                        <option>ECE</option>
                        <option>EEE</option>
                        <option>CIVIL</option>
                        <option>MECHANICAL</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">
                        Email address
                      </span>
                      <input
                        required
                        value={registrationEmail}
                        onChange={(event) =>
                          setRegistrationEmail(event.target.value)
                        }
                        type="email"
                        placeholder="name@example.com"
                        className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                      />
                      <span className="mt-2 block text-[11px] text-muted">
                        Personal, professional, and institutional email
                        addresses are accepted.
                      </span>
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">
                        Create password
                      </span>
                      <input
                        required
                        minLength={8}
                        type={showRegistrationPasswords ? "text" : "password"}
                        value={registrationPassword}
                        onChange={(event) => {
                          setRegistrationPassword(event.target.value)
                          setPasswordError("")
                        }}
                        placeholder="Create a secure password"
                        className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                      />
                      <span className="mt-2 block text-[11px] text-muted">
                        Use at least 8 characters.
                      </span>
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">
                        Retype password
                      </span>
                      <input
                        required
                        minLength={8}
                        type={showRegistrationPasswords ? "text" : "password"}
                        value={passwordConfirmation}
                        onChange={(event) => {
                          setPasswordConfirmation(event.target.value)
                          setPasswordError("")
                        }}
                        placeholder="Enter the password again"
                        className={`w-full rounded-xl border bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:bg-panel focus:ring-4 ${
                          passwordError
                            ? "border-rose-400 focus:border-rose-500 focus:ring-rose-50"
                            : "border-line focus:border-brand focus:ring-brand-soft"
                        }`}
                      />
                      {passwordError && (
                        <span
                          role="alert"
                          aria-live="assertive"
                          className="mt-2 block text-[11px] font-semibold text-rose-600"
                        >
                          {passwordError}
                        </span>
                      )}
                    </label>
                    <AppButton
                      onClick={() =>
                        setShowRegistrationPasswords((visible) => !visible)
                      }
                      className="flex w-fit items-center gap-2 rounded-lg px-1 py-1 text-xs font-bold text-brand hover:text-brand-dark"
                    >
                      <Icon
                        name={showRegistrationPasswords ? "eyeOff" : "eye"}
                        className="size-4"
                      />
                      {showRegistrationPasswords
                        ? "Hide passwords"
                        : "Show passwords"}
                    </AppButton>
                  </>
                ) : (
                  <>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-ink">
                        {role === "student"
                          ? "Email address"
                          : `${portalDetails[role].title} ID`}
                      </span>
                      <input
                        required
                        value={loginIdentifier}
                        onChange={(event) =>
                          setLoginIdentifier(event.target.value)
                        }
                        type={role === "student" ? "email" : "text"}
                        placeholder={
                          role === "student"
                            ? "Enter your email address"
                            : "Enter your issued ID"
                        }
                        className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-2 flex items-center justify-between text-xs font-bold text-ink">
                        Password
                        {role === "student" && (
                          <AppButton
                            onClick={() => void handlePasswordReset()}
                            className="text-[11px] text-brand"
                          >
                            Forgot password?
                          </AppButton>
                        )}
                      </span>
                      <input
                        required
                        value={loginPassword}
                        onChange={(event) =>
                          setLoginPassword(event.target.value)
                        }
                        type={
                          role === "student" && showLoginPassword
                            ? "text"
                            : "password"
                        }
                        placeholder="Enter your password"
                        className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                      />
                    </label>
                    {role === "student" && (
                      <AppButton
                        onClick={() =>
                          setShowLoginPassword((visible) => !visible)
                        }
                        label={
                          showLoginPassword ? "Hide password" : "Show password"
                        }
                        className="flex w-fit items-center gap-2 rounded-lg px-1 py-1 text-xs font-bold text-brand hover:text-brand-dark"
                      >
                        <Icon
                          name={showLoginPassword ? "eyeOff" : "eye"}
                          className="size-4"
                        />
                        {showLoginPassword ? "Hide password" : "Show password"}
                      </AppButton>
                    )}
                  </>
                )}

                {authError && (
                  <p
                    role="alert"
                    aria-live="assertive"
                    className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600"
                  >
                    {authError}
                  </p>
                )}
                {authMessage && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700"
                  >
                    {authMessage}
                  </p>
                )}
                <AppButton
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3.5 text-sm font-bold text-white shadow-sm hover:bg-brand-dark"
                >
                  {authSubmitting
                    ? "Please wait..."
                    : role === "student" && studentMode === "register"
                      ? "Register student account"
                      : "Sign in to portal"}
                  <Icon name="arrow" className="size-4" />
                </AppButton>
              </form>
            )}

            {role === "student" && !registered && !recoveryToken && (
              <div className="mt-6 border-t border-line pt-5 text-center">
                <p className="text-xs text-muted">
                  {studentMode === "login"
                    ? "New to CampusConnect?"
                    : "Already registered?"}{" "}
                  <AppButton
                    onClick={() =>
                      setStudentMode(
                        studentMode === "login" ? "register" : "login",
                      )
                    }
                    className="font-bold text-brand"
                  >
                    {studentMode === "login"
                      ? "Register as a student"
                      : "Sign in instead"}
                  </AppButton>
                </p>
              </div>
            )}

            {role !== "student" && (
              <div className="mt-6 flex items-start gap-3 rounded-xl bg-surface p-3 text-xs text-muted">
                <Icon
                  name="shield"
                  className="mt-0.5 size-4 shrink-0 text-brand"
                />
                <p>
                  Faculty and club volunteer accounts are created by the main
                  administrator. Contact administration if you have not received
                  your credentials.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

export default function App() {
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [sharedPosts, setSharedPosts] = useState<SharedPost[]>([])
  const [postLoadError, setPostLoadError] = useState("")
  const [postReloadToken, setPostReloadToken] = useState(0)
  const [restoringSession, setRestoringSession] = useState(true)
  const [sessionRestoreError, setSessionRestoreError] = useState("")
  const [theme, setTheme] = useState<Theme>(() => {
    const savedTheme = localStorage.getItem("campusconnect-theme")
    return savedTheme === "light" ||
      savedTheme === "dark" ||
      savedTheme === "default"
      ? savedTheme
      : "default"
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem("campusconnect-theme", theme)
  }, [theme])

  const restoreSession = async (isCurrent = () => true) => {
    setRestoringSession(true)
    setSessionRestoreError("")
    try {
      const restoredProfile = await restoreProfile()
      if (isCurrent()) setProfile(restoredProfile)
    } catch {
      if (isCurrent()) {
        setSessionRestoreError(
          "CampusConnect could not reach the server. Your session is still saved. Check your connection and try again.",
        )
      }
    } finally {
      if (isCurrent()) setRestoringSession(false)
    }
  }

  useEffect(() => {
    let current = true
    void restoreSession(() => current)
    return () => {
      current = false
    }
  }, [])

  useEffect(() => {
    if (!profile) return
    let cancelled = false
    const refreshSignedProfileUrls = async () => {
      try {
        const refreshedProfile = await restoreProfile()
        if (!cancelled) setProfile(refreshedProfile)
      } catch {
        // Keep the verified profile and retry later when refresh fails transiently.
      }
    }
    const refreshTimer = window.setInterval(
      () => void refreshSignedProfileUrls(),
      50 * 60 * 1000,
    )
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible")
        void refreshSignedProfileUrls()
    }
    document.addEventListener("visibilitychange", refreshWhenVisible)
    return () => {
      cancelled = true
      window.clearInterval(refreshTimer)
      document.removeEventListener("visibilitychange", refreshWhenVisible)
    }
  }, [profile?.id])

  useEffect(() => {
    if (!profile) {
      setSharedPosts([])
      setPostLoadError("")
      return
    }
    const refreshDashboardData = () => {
      getPosts<SharedPost>()
        .then((posts) => {
          setSharedPosts(posts)
          setPostLoadError("")
        })
        .catch((error) =>
          setPostLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load campus posts. Please try again.",
          ),
        )
    }
    refreshDashboardData()
    const unsubscribe = subscribeToBackendChanges((scope) => {
      if (scope === "posts") {
        getPosts<SharedPost>()
          .then((posts) => {
            setSharedPosts(posts)
            setPostLoadError("")
          })
          .catch(() =>
            setPostLoadError(
              "Campus posts could not be refreshed. Your current posts may be out of date.",
            ),
          )
      }
    })
    const refreshTimer = window.setInterval(refreshDashboardData, 60_000)
    return () => {
      unsubscribe()
      window.clearInterval(refreshTimer)
    }
  }, [profile, postReloadToken])

  if (restoringSession) {
    return (
      <div className="grid min-h-screen place-items-center bg-surface text-ink">
        <div className="text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand text-white">
            <Icon name="graduation" />
          </div>
          <p role="status" className="mt-4 text-sm font-bold text-muted">
            Restoring your secure session...
          </p>
        </div>
      </div>
    )
  }

  if (sessionRestoreError) {
    return (
      <div className="grid min-h-screen place-items-center bg-surface px-5 text-ink">
        <div className="max-w-md rounded-3xl border border-line bg-panel p-8 text-center shadow-xl">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
            <Icon name="shield" />
          </div>
          <h1 className="mt-5 text-xl font-extrabold text-navy">
            Unable to restore your session
          </h1>
          <p
            role="alert"
            aria-live="assertive"
            className="mt-2 text-sm leading-relaxed text-muted"
          >
            {sessionRestoreError}
          </p>
          <AppButton
            onClick={() => void restoreSession()}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white hover:bg-brand-dark"
          >
            Try again <Icon name="arrow" className="size-4" />
          </AppButton>
        </div>
      </div>
    )
  }

  return (
    <div className="theme-motion" data-theme={theme}>
      {profile ? (
        <Suspense
          fallback={
            <div className="grid min-h-screen place-items-center bg-surface text-sm font-bold text-muted">
              Loading your dashboard...
            </div>
          }
        >
          <Dashboard
            role={profile.role}
            profile={profile}
            postLoadError={postLoadError}
            onRetryPosts={() => setPostReloadToken((token) => token + 1)}
            onLogout={() => {
              logout()
              setProfile(null)
            }}
            theme={theme}
            onThemeChange={setTheme}
            sharedPosts={sharedPosts}
            onSavePost={async (post, attachments) => {
              const uploads = await uploadAttachments(attachments, post.id)
              try {
                const uploadedHeroImage = uploads.find((upload) =>
                  upload.type.startsWith("image/"),
                )?.url
                const persistedPost = await savePost<SharedPost>({
                  ...post,
                  heroImage: uploadedHeroImage ?? post.heroImage,
                  heroPath:
                    uploads.find((upload) => upload.type.startsWith("image/"))
                      ?.path ?? post.heroPath,
                  attachmentCount:
                    uploads.length > 0 ? uploads.length : post.attachmentCount,
                  attachmentPaths:
                    uploads.length > 0
                      ? uploads.map((upload) => upload.path)
                      : post.attachmentPaths,
                })
                setSharedPosts((currentPosts) => {
                  const exists = currentPosts.some(
                    (currentPost) => currentPost.id === persistedPost.id,
                  )
                  if (!exists) return [persistedPost, ...currentPosts]
                  return currentPosts.map((currentPost) =>
                    currentPost.id === persistedPost.id
                      ? persistedPost
                      : currentPost,
                  )
                })
                return persistedPost
              } catch (error) {
                await deleteUploadedAttachments(
                  uploads.map((upload) => upload.path),
                ).catch(() => undefined)
                throw error
              }
            }}
            onDeletePost={async (post) => {
              await deletePost(post.id)
              setSharedPosts((currentPosts) =>
                currentPosts.filter(
                  (currentPost) => currentPost.id !== post.id,
                ),
              )
            }}
            onGetFinderSubgroups={(parentGroup) =>
              getGroupFinderSubgroups<FinderSubgroup>(profile.id, parentGroup)
            }
            onCreateFinderSubgroup={(input) =>
              createGroupFinderSubgroup<FinderSubgroup>(
                profile.id,
                profile.name,
                input,
              )
            }
            onRequestToJoinGroup={(subgroup) =>
              requestToJoinGroup<GroupJoinRequest>(profile.id, {
                subgroupId: subgroup.id,
                parentGroup: subgroup.parentGroup,
                teamName: subgroup.teamName,
                teamLeaderId: subgroup.creatorId,
              })
            }
            onGetGroupJoinRequests={() =>
              getGroupJoinRequests<GroupJoinRequest>(profile.id)
            }
            onUpdateProfile={async (input) => {
              const updatedProfile = await updateStudentProfile(input)
              setProfile(updatedProfile)
              return updatedProfile
            }}
            onUploadProfileAsset={async (kind, file) => {
              const updatedProfile = await uploadProfileAsset(kind, file)
              setProfile(updatedProfile)
              return updatedProfile
            }}
          />
        </Suspense>
      ) : (
        <AuthPortal
          onAuthenticated={setProfile}
          theme={theme}
          onThemeChange={setTheme}
        />
      )}
    </div>
  )
}
