import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import {
  beyondCategories,
  resolveBeyondCategory,
  type BeyondCategory,
} from "../supabase/functions/server/beyondCategory"
import {
  ApiError,
  cancelGroupJoinRequest,
  deleteGroupFinderSubgroup,
  getMyGroupJoinRequests,
  getSavedGroupFinderSubgroups,
  getSavedPosts,
  getTeamMessages,
  markNotificationsRead,
  sendTeamMessage,
  setGroupFinderSubgroupSaved,
  setPostSaved,
  subscribeToTeamChanges,
  updateGroupFinderSubgroup,
  updateGroupJoinRequest,
  type PortalRole,
  type StudentProfileUpdate,
  type TeamMessage,
  type UserProfile,
} from "./api"
import TeamCall from "./TeamCall"
import { findEventDate } from "./eventDate"
import {
  AppButton,
  Icon,
  MultiSelect,
  ProfileListEditor,
  ProfileTagList,
  ThemeSwitcher,
  campusClubs,
  extractLinks,
  inferPostSections,
  safeExternalUrl,
  type FinderSubgroup,
  type GroupJoinRequest,
  type GroupJoinRequestStatus,
  type IconName,
  type ProfileSection,
  type SharedPost,
  type Theme,
} from "./App"

const focusableElements =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])'

function useAccessibleDialog(open: boolean, onClose: () => void) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const focusDialog = window.setTimeout(() => {
      const dialog = dialogRef.current
      const firstFocusable =
        dialog?.querySelector<HTMLElement>(focusableElements)
      ;(firstFocusable ?? dialog)?.focus()
    })
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        closeRef.current()
        return
      }
      if (event.key !== "Tab" || !dialogRef.current) return
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(focusableElements),
      ).filter((element) => element.offsetParent !== null)
      if (focusable.length === 0) {
        event.preventDefault()
        dialogRef.current.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      window.clearTimeout(focusDialog)
      document.removeEventListener("keydown", handleKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocusRef.current?.focus()
    }
  }, [open])

  return dialogRef
}

type MessageLink = {
  start: number
  end: number
  href: string
}

function scanMessageLinks(text: string) {
  const links: MessageLink[] = []
  // Mask URL characters before scanning for emphasis, preserving text offsets.
  const masked = text.replace(
    /(?<![\w:/@])(?:https?:\/\/|www\.)[^\s<>"`]+/gi,
    (match: string, start: number) => {
      let label = match.replace(/[.,!?;:]+$/, "")
      const extraParen = label.split(")").length > label.split("(").length
      if (label.endsWith(")") && extraParen) {
        label = label.slice(0, -1)
      }
      const marker = label.at(-1) ?? ""
      const lineStart = Math.max(
        text.lastIndexOf("\n", start - 1),
        text.lastIndexOf("\r", start - 1),
      )
      const prefix = text.slice(lineStart + 1, start)
      const opener = prefix.lastIndexOf(marker)
      if (
        /^[*_~]$/.test(marker) &&
        opener !== -1 &&
        !/\s/.test(prefix[opener + 1] ?? "")
      ) {
        label = label.slice(0, -1)
      }
      const url = /^www\./i.test(label) ? `https://${label}` : label
      const href = safeExternalUrl(url)
      if (href) links.push({ start, end: start + label.length, href })
      return "\ufffc".repeat(label.length) + match.slice(label.length)
    },
  )
  return { links, masked }
}

function renderMessageText(text: string, parsed = scanMessageLinks(text)) {
  const { links, masked } = parsed
  const nodes: ReactNode[] = []
  let linkIndex = 0
  const append = (start: number, end: number, Tag?: "strong" | "em" | "s") => {
    const appendText = (from: number, to: number) => {
      if (from >= to) return
      const value = text.slice(from, to)
      nodes.push(Tag ? <Tag key={from}>{value}</Tag> : value)
    }
    while (linkIndex < links.length && links[linkIndex].start < end) {
      const link = links[linkIndex++]
      appendText(start, link.start)
      nodes.push(
        <a
          key={link.start}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-brand underline underline-offset-2 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {text.slice(link.start, link.end)}
        </a>,
      )
      start = link.end
    }
    appendText(start, end)
  }
  const format =
    /\*([^*\s](?:[^*\r\n]*[^*\s])?)\*|_([^_\s](?:[^_\r\n]*[^_\s])?)_|~([^~\s](?:[^~\r\n]*[^~\s])?)~/g
  let offset = 0
  for (const match of masked.matchAll(format)) {
    const start = match.index
    const end = start + match[0].length
    append(offset, start)
    append(start + 1, end - 1, match[1] ? "strong" : match[2] ? "em" : "s")
    offset = end
  }
  append(offset, text.length)
  return nodes
}

type MessagePost = Pick<SharedPost, "title" | "description" | "club" | "authorRole" | "eventDate" | "heroImage">

function postOrganizer(post: MessagePost) {
  const fallback =
    post.authorRole === "faculty"
      ? "Faculty"
      : post.authorRole === "student"
        ? "Student"
        : "Club volunteer"
  return post.club?.trim() || fallback
}

function displayPostDate(value: string, fallback: string) {
  const input = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value
  const date = new Date(input)
  if (!Number.isFinite(date.getTime())) return fallback
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

function eventDateLabel(date: string) {
  return displayPostDate(date, "Date to be announced")
}

const messageAction =
  "inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-brand hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand"

function postCount(count: number) {
  return `${count} ${count === 1 ? "post" : "posts"}`
}

function isAnnouncement(post: SharedPost) {
  return post.authorRole === "faculty" || post.authorRole === "volunteer"
}

function UnreadPostBadge({ count }: { count?: number }) {
  if (count === 0) return null
  return (
    <span className="inline-flex min-h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-rose-100 px-2 text-xs font-bold text-rose-900">
      {count ?? "Unread"}
      {count !== undefined && <span className="sr-only"> unread posts</span>}
    </span>
  )
}

function readPostIds(key: string) {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]")
    return new Set<string>(
      Array.isArray(value) ? value.filter((id) => typeof id === "string") : [],
    )
  } catch {
    return new Set<string>()
  }
}

type BookmarkProps = {
  saved: boolean
  disabled: boolean
  onClick: () => void
}

type BeyondSelection = BeyondCategory | "Other"
type CategoryOverride = BeyondCategory | ""

function PostSaveButton({ saved, disabled, onClick }: BookmarkProps) {
  const background = saved ? "bg-brand-soft" : ""
  return (
    <button
      type="button"
      aria-pressed={saved}
      disabled={disabled}
      onClick={onClick}
      className={`${messageAction} ${background} disabled:cursor-wait`}
    >
      <Icon name="bookmark" className="size-4" />
      {saved ? "Saved" : "Save"}
    </button>
  )
}

export function EventMessageCard({
  post,
  mode,
  bookmark,
  unread,
  children,
}: {
  post: MessagePost
  mode: "feed" | "preview"
  bookmark?: ReactNode
  unread?: boolean
  children?: ReactNode
}) {
  const [failedImage, setFailedImage] = useState("")
  const [expanded, setExpanded] = useState(false)
  const [overflows, setOverflows] = useState(false)
  const descriptionId = useId()
  const viewportRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const isFeed = mode === "feed"
  const clamped = isFeed && !expanded
  const showPoster = Boolean(post.heroImage && post.heroImage !== failedImage)

  useEffect(() => {
    const viewport = viewportRef.current
    const text = textRef.current
    if (!isFeed || !viewport || !text) return
    const measure = () => {
      const cutoff = text.getBoundingClientRect().top + viewport.clientHeight
      if (clamped) setOverflows(text.offsetHeight > viewport.clientHeight)
      for (const anchor of text.querySelectorAll("a")) {
        const visible = !clamped || anchor.getBoundingClientRect().top < cutoff
        anchor.tabIndex = visible ? 0 : -1
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(text)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [clamped, isFeed, post.description])

  return (
    <article className="min-w-0 overflow-hidden rounded-2xl border border-line bg-panel text-left text-ink">
      {!isFeed && showPoster && (
        <img
          src={post.heroImage}
          alt={`Poster for ${post.title}`}
          className="block h-auto w-full"
          onError={() => setFailedImage(post.heroImage)}
        />
      )}
      <div className="min-w-0 px-4 py-4 sm:px-5">
        <header className="flex min-w-0 items-center gap-3 sm:gap-4">
          {isFeed && showPoster && (
            <img
              src={post.heroImage}
              alt={`Poster for ${post.title}`}
              loading="lazy"
              className="h-20 w-16 shrink-0 rounded-lg bg-slate-950 object-contain sm:h-24 sm:w-20"
              onError={() => setFailedImage(post.heroImage)}
            />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="min-w-0 text-lg font-bold leading-snug text-navy [overflow-wrap:anywhere]">
                {post.title}
              </h3>
              {unread && <UnreadPostBadge />}
            </div>
            <p className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">
              {postOrganizer(post)} · {eventDateLabel(post.eventDate)}
            </p>
            {failedImage && failedImage === post.heroImage && (
              <p className="mt-1 text-sm text-muted">Poster unavailable.</p>
            )}
          </div>
        </header>
        <div
          id={descriptionId}
          ref={viewportRef}
          className={`mt-3 text-[15px] leading-[1.6] sm:text-base ${
            clamped ? "max-h-[12.8em] overflow-clip" : ""
          }`}
        >
          <div
            ref={textRef}
            className="whitespace-pre-wrap [overflow-wrap:anywhere]"
          >
            {renderMessageText(post.description)}
          </div>
        </div>
        {isFeed && (
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {(overflows || expanded) && (
              <button
                type="button"
                aria-controls={descriptionId}
                aria-expanded={expanded}
                className={`${messageAction} -ml-2`}
                onClick={() => setExpanded((value) => !value)}
              >
                {expanded ? "Show less" : "Read more"}
              </button>
            )}
            <div className="ml-auto">{bookmark}</div>
          </div>
        )}
        {children}
      </div>
    </article>
  )
}

export function EventFlyerDialog({
  post,
  onClose,
  bookmark,
  bookmarkError,
}: {
  post: SharedPost
  onClose: () => void
  bookmark?: ReactNode
  bookmarkError?: string
}) {
  const dialogRef = useAccessibleDialog(true, onClose)
  const [imageFailed, setImageFailed] = useState(false)
  const showPoster = Boolean(post.heroImage && !imageFailed)
  const parsed = scanMessageLinks(post.description)
  const registration = parsed.links.at(-1)?.href
  const postedDate = displayPostDate(post.createdAt ?? "", "Date unavailable")

  return (
    <div
      className="motion-overlay fixed inset-0 z-50 grid place-items-center bg-slate-950/75 backdrop-blur-sm md:p-6"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="flyer-dialog-title"
        tabIndex={-1}
        className="relative grid h-dvh w-full min-w-0 max-w-5xl grid-rows-[minmax(0,1fr)_auto] overflow-hidden bg-panel text-ink shadow-2xl md:h-[min(44rem,calc(100dvh-3rem))] md:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] md:rounded-3xl md:border md:border-line"
        onClick={(event) => event.stopPropagation()}
      >
        <AppButton
          label="Close event flyer"
          onClick={onClose}
          className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-10 grid size-12 place-items-center rounded-full bg-slate-950 text-white ring-1 ring-white/60 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand md:right-4 md:top-4"
        >
          <Icon name="close" className="size-5" />
        </AppButton>
        <div className="min-w-0 overflow-y-auto overscroll-contain md:contents">
          <figure className="min-w-0 bg-surface md:row-span-2 md:flex md:min-h-0 md:flex-col md:border-r md:border-line">
            {showPoster ? (
              <div className="relative isolate h-[42svh] min-h-0 overflow-hidden bg-slate-950 md:h-auto md:flex-1">
                <img
                  src={post.heroImage}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 -z-10 h-full w-full scale-110 object-cover opacity-45 blur-2xl"
                />
                <img
                  src={post.heroImage}
                  alt={`Poster for ${post.title}`}
                  className="block h-full w-full object-contain"
                  onError={() => setImageFailed(true)}
                />
              </div>
            ) : (
              <div className="grid min-h-48 place-items-center bg-linear-to-br from-[#101932] to-[#26345a] px-8 py-14 text-center text-white md:flex-1 md:py-8">
                <div className="grid min-w-0 gap-3">
                  <div className="mx-auto grid size-12 place-items-center rounded-2xl border border-indigo-200/40 bg-slate-950 text-indigo-200">
                    <Icon name="calendar" className="size-6" />
                  </div>
                  <p className="text-xl font-bold leading-snug [overflow-wrap:anywhere]">
                    {post.title}
                  </p>
                  {imageFailed && (
                    <p className="text-sm text-slate-200">
                      Poster unavailable.
                    </p>
                  )}
                </div>
              </div>
            )}
            <figcaption className="border-b border-line px-5 py-3 text-sm text-muted [overflow-wrap:anywhere] md:border-b-0">
              Posted by {postOrganizer(post)} · {postedDate}
            </figcaption>
          </figure>

          <section className="flex min-h-0 min-w-0 flex-col md:col-start-2 md:row-start-1 md:overflow-hidden">
            <header className="border-b border-line px-5 py-5 md:max-h-[50%] md:shrink-0 md:overflow-y-auto md:py-7 md:pl-7 md:pr-20">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block max-w-full rounded-full bg-brand-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand [overflow-wrap:anywhere]">
                  {post.sections.join(" · ") || "Campus event"}
                </span>
                <div className="ml-auto">{bookmark}</div>
              </div>
              <h2
                id="flyer-dialog-title"
                className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-navy [overflow-wrap:anywhere] lg:text-3xl"
              >
                {post.title}
              </h2>
              {bookmarkError && (
                <p role="alert" className="mt-2 text-sm text-ink">
                  {bookmarkError}
                </p>
              )}
            </header>
            <div
              role="region"
              aria-label="Event description"
              tabIndex={0}
              className="min-h-0 flex-1 whitespace-pre-wrap px-5 py-5 text-[15px] leading-[1.6] [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand md:overflow-y-auto md:overscroll-contain md:px-7 md:text-base"
            >
              {renderMessageText(post.description, parsed)}
            </div>
          </section>
        </div>
        <footer
          className={`grid min-w-0 items-stretch gap-2.5 border-t border-line bg-panel px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 md:col-start-2 md:row-start-2 md:px-7 md:py-4 ${
            registration ? "grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]" : ""
          }`}
        >
          <div className="flex min-h-12 min-w-0 items-center gap-2.5 rounded-xl bg-brand-soft px-3 py-2.5 text-sm leading-tight text-ink">
            <Icon name="calendar" className="size-5 shrink-0 text-brand" />
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p className="font-medium">Event date</p>
              <p className="mt-0.5 font-bold">
                {eventDateLabel(post.eventDate)}
              </p>
            </div>
          </div>
          {registration && (
            <a
              href={registration}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 min-w-0 items-center justify-center rounded-xl bg-indigo-700 px-3 py-2.5 text-center text-sm font-bold leading-tight text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Register for the event
            </a>
          )}
        </footer>
      </div>
    </div>
  )
}

function usePosterDate(source: File | string | undefined) {
  const [result, setResult] = useState<{
    source: File | string
    date: string
  } | null>(null)

  useEffect(() => {
    if (!source) return
    let cancelled = false
    let worker: import("tesseract.js").Worker | undefined
    const stopWorker = () => {
      if (!worker) return
      void worker.terminate().catch(() => undefined)
      worker = undefined
    }
    const timeout = window.setTimeout(() => {
      cancelled = true
      stopWorker()
      setResult({ source, date: "" })
    }, 20_000)

    void (async () => {
      try {
        const { createWorker, OEM } = await import("tesseract.js")
        if (cancelled) return
        worker = await createWorker("eng", OEM.LSTM_ONLY, {
          errorHandler: () => undefined,
        })
        if (cancelled) return
        const { data } = await worker.recognize(source)
        if (!cancelled) setResult({ source, date: findEventDate(data.text) })
      } catch {
        if (!cancelled) setResult({ source, date: "" })
      } finally {
        window.clearTimeout(timeout)
        stopWorker()
      }
    })()

    return () => {
      cancelled = true
      window.clearTimeout(timeout)
      stopWorker()
    }
  }, [source])

  return {
    date: source && result?.source === source ? result.date : "",
    loading: Boolean(source && result?.source !== source),
  }
}

function PostDraftPreview({
  post,
  poster,
}: {
  post: MessagePost
  poster?: File
}) {
  const [posterUrl, setPosterUrl] = useState("")
  useEffect(() => {
    const url = poster ? URL.createObjectURL(poster) : ""
    setPosterUrl(url)
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [poster])

  return (
    <section aria-labelledby="post-preview-title">
      <h3 id="post-preview-title" className="mb-2 text-sm font-bold text-navy">
        Live preview
      </h3>
      <EventMessageCard
        mode="preview"
        post={{ ...post, heroImage: posterUrl || post.heroImage }}
      />
    </section>
  )
}

function mergeMessages(current: TeamMessage[], incoming: TeamMessage[]) {
  const messages = new Map(
    [...current, ...incoming].map((message) => [message.id, message]),
  )
  return [...messages.values()]
    .sort((a, b) => {
      const byDate = a.createdAt.localeCompare(b.createdAt)
      return byDate || a.id.localeCompare(b.id)
    })
    .slice(-500)
}

function TeamConversation({
  team,
  leader,
  onClose,
}: {
  team: FinderSubgroup
  leader: boolean
  onClose: () => void
}) {
  const dialogRef = useAccessibleDialog(true, onClose)
  const historyRef = useRef<HTMLDivElement>(null)
  const loaded = useRef(false)
  const scrollToLatest = useRef(true)
  const [messages, setMessages] = useState<TeamMessage[]>([])
  const [before, setBefore] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [readError, setReadError] = useState("")
  const [sendError, setSendError] = useState("")
  const [draft, setDraft] = useState("")
  const [sending, setSending] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [retry, setRetry] = useState(0)
  const [callRevision, setCallRevision] = useState(0)
  const [inCall, setInCall] = useState(false)

  useEffect(() => {
    let active = true
    let refreshing = false
    const refresh = async () => {
      if (refreshing) return
      refreshing = true
      try {
        const page = await getTeamMessages(team.id)
        if (!active) return
        const history = historyRef.current
        if (history) {
          const remaining =
            history.scrollHeight - history.clientHeight - history.scrollTop
          scrollToLatest.current = remaining < 72
        }
        if (!loaded.current) setBefore(page.nextBefore)
        loaded.current = true
        setMessages((current) => mergeMessages(current, page.messages))
        setReady(true)
        setReadError("")
      } catch (error) {
        if (!active) return
        if (error instanceof ApiError && error.status === 403) {
          loaded.current = false
          setReady(false)
          setBefore(null)
          setMessages([])
        }
        setReadError(
          error instanceof ApiError
            ? error.message
            : "Couldn't reach the conversation. Try again.",
        )
      } finally {
        refreshing = false
      }
    }
    void refresh()
    const checkForChanges = () => {
      void refresh()
      setCallRevision((value) => value + 1)
    }
    const unsubscribe = subscribeToTeamChanges(team.id, checkForChanges)
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") checkForChanges()
    }, 7_000)
    return () => {
      active = false
      window.clearInterval(timer)
      unsubscribe()
    }
  }, [retry, team.id])

  useEffect(() => {
    const history = historyRef.current
    if (history && scrollToLatest.current) {
      history.scrollTop = history.scrollHeight
    }
  }, [messages])

  const loadOlder = async () => {
    if (!before || loadingOlder) return
    setLoadingOlder(true)
    setSendError("")
    try {
      const page = await getTeamMessages(team.id, before)
      scrollToLatest.current = false
      setMessages((current) => mergeMessages(current, page.messages))
      setBefore(page.nextBefore)
    } catch {
      setSendError("Couldn't load earlier messages. Try again.")
    } finally {
      setLoadingOlder(false)
    }
  }

  const submitMessage = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!ready || sending || !draft.trim()) return
    setSending(true)
    setSendError("")
    try {
      const sent = await sendTeamMessage(team.id, draft.trim())
      scrollToLatest.current = true
      setMessages((current) => mergeMessages(current, [sent]))
      setDraft("")
    } catch (error) {
      setSendError(
        error instanceof ApiError
          ? error.message
          : "Couldn't send the message. Try again.",
      )
      if (error instanceof ApiError && error.status === 403) {
        setReady(false)
        setMessages([])
        setRetry((value) => value + 1)
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-strong/65 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="team-conversation-title"
        tabIndex={-1}
        className="flex h-[min(700px,90dvh)] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-line bg-panel text-ink shadow-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-line p-5">
          <div className="min-w-0">
            <p className="text-sm font-bold text-brand">Team conversation</p>
            <h2
              id="team-conversation-title"
              className="mt-1 break-words text-xl font-extrabold text-navy"
            >
              {team.teamName}
            </h2>
            <p className="mt-1 text-sm text-muted">
              Private to you and your teammates.
            </p>
          </div>
          <AppButton
            label="Close team conversation"
            onClick={onClose}
            className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface text-ink focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Icon name="close" />
          </AppButton>
        </header>
        {ready && (
          <TeamCall
            teamId={team.id}
            leader={leader}
            revision={callRevision}
            onActiveChange={setInCall}
          />
        )}
        {!inCall && readError && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-2">
            <p role="status" className="text-sm text-muted">
              {readError}
            </p>
            <AppButton
              onClick={() => setRetry((value) => value + 1)}
              className="min-h-11 rounded-xl px-3 text-sm font-bold text-brand focus-visible:ring-2 focus-visible:ring-brand"
            >
              Retry
            </AppButton>
          </div>
        )}
        <div
          ref={historyRef}
          role="log"
          aria-label="Team messages"
          aria-live="polite"
          className={
            inCall && ready
              ? "hidden"
              : "min-h-0 flex-1 overflow-y-auto bg-surface px-5 py-4"
          }
        >
          {before && ready && (
            <AppButton
              onClick={() => void loadOlder()}
              disabled={loadingOlder}
              className="mx-auto mb-3 block min-h-11 rounded-xl bg-panel px-4 text-sm font-bold text-brand focus-visible:ring-2 focus-visible:ring-brand"
            >
              {loadingOlder ? "Loading…" : "Load earlier messages"}
            </AppButton>
          )}
          {!ready && !readError && (
            <p className="py-8 text-center text-sm text-muted">
              Loading team messages…
            </p>
          )}
          {ready && messages.length === 0 && (
            <div className="py-10 text-center">
              <p className="font-extrabold text-navy">Start the conversation</p>
              <p className="mt-2 text-sm text-muted">
                Say hello or share the next step with your team.
              </p>
            </div>
          )}
          <ul className="space-y-3">
            {messages.map((message) => (
              <li
                key={message.id}
                className={`w-fit max-w-[90%] rounded-2xl px-4 py-3 ${
                  message.own ? "ml-auto bg-brand-soft" : "bg-panel"
                }`}
              >
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <span className="break-words text-sm font-bold text-navy">
                    {message.senderName}
                  </span>
                  <time
                    dateTime={message.createdAt}
                    className="text-sm text-muted"
                  >
                    {new Date(message.createdAt).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </time>
                </div>
                <p className="mt-1 break-words whitespace-pre-wrap text-sm text-ink">
                  {message.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
        <form
          onSubmit={submitMessage}
          className={inCall && ready ? "hidden" : "border-t border-line p-4"}
        >
          {sendError && (
            <p role="alert" className="mb-2 text-sm font-semibold text-ink">
              {sendError}
            </p>
          )}
          <label htmlFor="team-message-draft" className="sr-only">
            Message your team
          </label>
          <div className="flex items-end gap-2">
            <textarea
              id="team-message-draft"
              rows={2}
              value={draft}
              maxLength={1000}
              readOnly={sending}
              disabled={!ready}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Write a message…"
              className="min-w-0 flex-1 resize-none rounded-xl border border-line bg-surface px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-brand"
            />
            <AppButton
              type="submit"
              disabled={!ready || sending || !draft.trim()}
              className="min-h-11 shrink-0 rounded-xl bg-brand px-4 text-sm font-bold text-white hover:bg-brand-dark focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sending ? "Sending…" : "Send"}
            </AppButton>
          </div>
        </form>
      </div>
    </div>
  )
}

function relativePostTime(timestamp?: string) {
  if (!timestamp) return "Recently"
  const time = new Date(timestamp).getTime()
  if (!Number.isFinite(time)) return "Recently"
  const seconds = Math.max(0, Math.floor((Date.now() - time) / 1000))
  if (seconds < 60) return `${seconds || 1}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(timestamp).toLocaleDateString()
}

export default function Dashboard({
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
  postLoadError,
  onRetryPosts,
}: {
  role: PortalRole
  profile: UserProfile
  onLogout: () => void
  theme: Theme
  onThemeChange: (theme: Theme) => void
  sharedPosts: SharedPost[]
  onSavePost: (post: SharedPost, attachments: File[]) => Promise<SharedPost>
  onDeletePost: (post: SharedPost) => Promise<void>
  onGetFinderSubgroups: (parentGroup: string) => Promise<FinderSubgroup[]>
  onCreateFinderSubgroup: (input: {
    parentGroup: string
    teamName: string
    teamLeadName: string
    requirements: string
    size: number
    remarks: string
  }) => Promise<FinderSubgroup>
  onRequestToJoinGroup: (subgroup: FinderSubgroup) => Promise<GroupJoinRequest>
  onGetGroupJoinRequests: () => Promise<GroupJoinRequest[]>
  onUpdateProfile: (input: StudentProfileUpdate) => Promise<UserProfile>
  onUploadProfileAsset: (
    kind: "photo" | "resume",
    file: File,
  ) => Promise<UserProfile>
  postLoadError: string
  onRetryPosts: () => void
}) {
  const [activeNav, setActiveNav] = useState("All")
  const [dismissedNoticeId, setDismissedNoticeId] = useState<string | null>(
    null,
  )
  const [modalOpen, setModalOpen] = useState(false)
  const [attachments, setAttachments] = useState<File[]>([])
  const [postSections, setPostSections] = useState<string[]>([])
  const [categoryOverride, setCategoryOverride] = useState<CategoryOverride>("")
  const [postTitle, setPostTitle] = useState("")
  const [postDescription, setPostDescription] = useState("")
  const [postEventDate, setPostEventDate] = useState("")
  const [selectedYears, setSelectedYears] = useState<string[]>([])
  const [selectedBranches, setSelectedBranches] = useState<string[]>([])
  const [selectedClassSections, setSelectedClassSections] = useState<string[]>(
    [],
  )
  const [publishedPost, setPublishedPost] = useState("")
  const [mobileNav, setMobileNav] = useState(false)
  const [query, setQuery] = useState("")
  const [sectionHistory, setSectionHistory] = useState<string[]>([])
  const [selectedClub, setSelectedClub] = useState<string | null>(null)
  const [selectedBeyond, setSelectedBeyond] = useState<BeyondSelection | null>(
    null,
  )
  const [selectedFinderGroup, setSelectedFinderGroup] = useState<string | null>(
    null,
  )
  const [finderSubgroups, setFinderSubgroups] = useState<FinderSubgroup[]>([])
  const [finderGroupLoading, setFinderGroupLoading] = useState(false)
  const [finderGroupError, setFinderGroupError] = useState("")
  const [chatTeam, setChatTeam] = useState<FinderSubgroup | null>(null)
  const [savedFinderSubgroups, setSavedFinderSubgroups] =
    useState<FinderSubgroup[]>([])
  const [savedPostIds, setSavedPostIds] = useState<string[]>([])
  const [savedPostsLoading, setSavedPostsLoading] = useState(true)
  const [savedPostsError, setSavedPostsError] = useState("")
  const [savedPostsRetry, setSavedPostsRetry] = useState(0)
  const [pendingSaves, setPendingSaves] = useState<Set<string>>(new Set())
  const [saveErrors, setSaveErrors] = useState<Record<string, string>>({})
  const saveRevision = useRef(0)
  const saveInFlight = useRef(new Set<string>())
  const [requestedSubgroupIds, setRequestedSubgroupIds] = useState<Set<string>>(
    new Set(),
  )
  const [groupJoinRequests, setGroupJoinRequests] =
    useState<GroupJoinRequest[]>([])
  const [sendingJoinRequestId, setSendingJoinRequestId] =
    useState<string | null>(null)
  const [teamName, setTeamName] = useState("")
  const [teamLeadName, setTeamLeadName] = useState(profile.name)
  const [teamRequirements, setTeamRequirements] = useState("")
  const [teamSize, setTeamSize] = useState("4")
  const [teamRemarks, setTeamRemarks] = useState("")
  const [creatingSubgroup, setCreatingSubgroup] = useState(false)
  const [subgroupModalOpen, setSubgroupModalOpen] = useState(false)
  const [selectedSharedPost, setSelectedSharedPost] =
    useState<SharedPost | null>(null)
  const [editingPostId, setEditingPostId] = useState<string | null>(null)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const bellRef = useRef<HTMLDivElement>(null)
  const postReadKey = `campusconnect-read-${profile.id}`
  const [readIds, setReadIds] = useState(() => readPostIds(postReadKey))
  const [composerError, setComposerError] = useState("")
  const [savingPost, setSavingPost] = useState(false)
  const [profileName, setProfileName] = useState(profile.name)
  const [profileYear, setProfileYear] = useState(profile.year ?? "1st year")
  const [profileBranch, setProfileBranch] = useState(profile.branch ?? "CSE")
  const [profileBio, setProfileBio] = useState(profile.bio ?? "")
  const [profileMobile, setProfileMobile] = useState(profile.mobile ?? "")
  const [profilePersonalEmail, setProfilePersonalEmail] = useState(
    profile.personalEmail ?? "",
  )
  const [profileGithubUrl, setProfileGithubUrl] = useState(
    profile.githubUrl ?? "",
  )
  const [profileLinkedinUrl, setProfileLinkedinUrl] = useState(
    profile.linkedinUrl ?? "",
  )
  const [profileError, setProfileError] = useState("")
  const [savingProfile, setSavingProfile] = useState(false)
  const [editingProfileSection, setEditingProfileSection] =
    useState<ProfileSection | null>(null)
  const [activeProfileSection, setActiveProfileSection] =
    useState<ProfileSection>("Overview")
  const [profilePhoto, setProfilePhoto] = useState("")
  const [profileVisibility, setProfileVisibility] =
    useState<"campus" | "private">(profile.profileVisibility ?? "campus")
  const [profileNotifications, setProfileNotifications] = useState(
    profile.profileNotifications !== false,
  )
  const [technicalSkills, setTechnicalSkills] = useState(
    profile.technicalSkills ?? [],
  )
  const [profileInterests, setProfileInterests] = useState(
    profile.interests ?? [],
  )
  const [profileDomains, setProfileDomains] = useState(profile.domains ?? [])
  const [currentProjects, setCurrentProjects] = useState(
    profile.currentProjects ?? [],
  )
  const [pastProjects, setPastProjects] = useState(profile.pastProjects ?? [])
  const [teammateProjects, setTeammateProjects] = useState(
    profile.teammateProjects ?? [],
  )
  const [hackathons, setHackathons] = useState(profile.hackathons ?? [])
  const [certifications, setCertifications] = useState(
    profile.certifications ?? [],
  )
  const [awards, setAwards] = useState(profile.awards ?? [])
  const [profileClubs, setProfileClubs] = useState(profile.clubs ?? [])
  const [volunteerClubs, setVolunteerClubs] = useState(
    profile.volunteerClubs ?? [],
  )
  const [registeredEvents, setRegisteredEvents] = useState(
    profile.registeredEvents ?? [],
  )
  const [attendedEvents, setAttendedEvents] = useState(
    profile.attendedEvents ?? [],
  )
  const [uploadingProfileAsset, setUploadingProfileAsset] =
    useState<"photo" | "resume" | null>(null)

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
      setProfileError(
        error instanceof Error
          ? error.message
          : "Unable to upload your profile photo.",
      )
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
      setProfileError(
        error instanceof Error
          ? error.message
          : "Unable to upload your resume.",
      )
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

  const getProfileInput = (
    overrides: Partial<StudentProfileUpdate> = {},
  ): StudentProfileUpdate => ({
    name: profileName.trim(),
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

  const persistProfile = async (
    overrides: Partial<StudentProfileUpdate> = {},
  ) => {
    setSavingProfile(true)
    setProfileError("")
    try {
      await onUpdateProfile(getProfileInput(overrides))
      setPublishedPost("Profile updated successfully")
      return true
    } catch (error) {
      setProfileError(
        error instanceof Error
          ? error.message
          : "Unable to update your profile.",
      )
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
      <form
        onSubmit={saveProfile}
        className="mt-5 rounded-3xl border border-brand/20 bg-brand-soft/35 p-5 shadow-sm sm:p-6 md:col-span-3 lg:col-span-2"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
              Profile editor
            </p>
            <h3 className="mt-1 text-base font-extrabold text-navy">
              {editorTitles[section]}
            </h3>
          </div>
          <AppButton
            onClick={() => setEditingProfileSection(null)}
            label={`Close ${section} editor`}
            className="grid size-9 place-items-center rounded-xl bg-panel text-muted shadow-sm hover:text-ink"
          >
            <Icon name="close" className="size-4" />
          </AppButton>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {section === "Overview" && (
            <>
              <label className="sm:col-span-2">
                <span className="mb-2 block text-xs font-bold text-ink">
                  Full name
                </span>
                <input
                  value={profileName}
                  onChange={(event) => setProfileName(event.target.value)}
                  maxLength={100}
                  required
                  className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
                />
              </label>
              <label>
                <span className="mb-2 block text-xs font-bold text-ink">
                  Academic year
                </span>
                <select
                  value={profileYear}
                  disabled
                  className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand"
                >
                  {["1st year", "2nd year", "3rd year", "4th year"].map(
                    (year) => (
                      <option key={year}>{year}</option>
                    ),
                  )}
                </select>
              </label>
              <label>
                <span className="mb-2 block text-xs font-bold text-ink">
                  Department
                </span>
                <select
                  value={profileBranch}
                  disabled
                  className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand"
                >
                  {["CSE", "CSM", "ECE", "EEE", "CIVIL", "MECHANICAL"].map(
                    (branch) => (
                      <option key={branch}>{branch}</option>
                    ),
                  )}
                </select>
              </label>
              <label className="sm:col-span-2">
                <span className="mb-2 block text-xs font-bold text-ink">
                  Bio
                </span>
                <textarea
                  value={profileBio}
                  onChange={(event) => setProfileBio(event.target.value)}
                  maxLength={500}
                  rows={4}
                  placeholder="Share your interests, goals, and what you are currently exploring."
                  className="w-full resize-y rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand"
                />
                <span className="mt-1 block text-right text-[10px] font-semibold text-muted">
                  {profileBio.length}/500
                </span>
              </label>
            </>
          )}
          {section === "Contact" && (
            <>
              <label>
                <span className="mb-2 block text-xs font-bold text-ink">
                  Phone
                </span>
                <input
                  type="tel"
                  value={profileMobile}
                  onChange={(event) => setProfileMobile(event.target.value)}
                  maxLength={20}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand"
                />
              </label>
              <label>
                <span className="mb-2 block text-xs font-bold text-ink">
                  Personal email
                </span>
                <input
                  type="email"
                  value={profilePersonalEmail}
                  onChange={(event) =>
                    setProfilePersonalEmail(event.target.value)
                  }
                  maxLength={254}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand"
                />
              </label>
              <label>
                <span className="mb-2 block text-xs font-bold text-ink">
                  LinkedIn
                </span>
                <input
                  type="url"
                  value={profileLinkedinUrl}
                  onChange={(event) =>
                    setProfileLinkedinUrl(event.target.value)
                  }
                  placeholder="https://linkedin.com/in/username"
                  className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand"
                />
              </label>
              <label>
                <span className="mb-2 block text-xs font-bold text-ink">
                  GitHub
                </span>
                <input
                  type="url"
                  value={profileGithubUrl}
                  onChange={(event) => setProfileGithubUrl(event.target.value)}
                  placeholder="https://github.com/username"
                  className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-sm outline-none focus:border-brand"
                />
              </label>
            </>
          )}
          {section === "Skills" && (
            <>
              <ProfileListEditor
                label="Technical skills"
                value={technicalSkills}
                onChange={setTechnicalSkills}
                placeholder={"React\nPython\nUI design"}
              />
              <ProfileListEditor
                label="Interests"
                value={profileInterests}
                onChange={setProfileInterests}
                placeholder={"Hackathons\nPhotography\nRobotics"}
              />
              <ProfileListEditor
                label="Domains"
                value={profileDomains}
                onChange={setProfileDomains}
                placeholder={"Web development\nArtificial intelligence"}
              />
            </>
          )}
          {section === "Projects" && (
            <>
              <ProfileListEditor
                label="Current projects"
                value={currentProjects}
                onChange={setCurrentProjects}
                placeholder={"Campus navigation app\nSmart attendance system"}
              />
              <ProfileListEditor
                label="Past projects"
                value={pastProjects}
                onChange={setPastProjects}
                placeholder={"Portfolio website\nWeather dashboard"}
              />
              <ProfileListEditor
                label="Projects looking for teammates"
                value={teammateProjects}
                onChange={setTeammateProjects}
                placeholder="Use the exact title of a current project"
              />
            </>
          )}
          {section === "Achievements" && (
            <>
              <ProfileListEditor
                label="Hackathons"
                value={hackathons}
                onChange={setHackathons}
                placeholder={
                  "Northwood HackFest finalist\nCampus Code Sprint winner"
                }
              />
              <ProfileListEditor
                label="Certifications"
                value={certifications}
                onChange={setCertifications}
                placeholder={"AWS Cloud Foundations\nGoogle UX Design"}
              />
              <ProfileListEditor
                label="Awards"
                value={awards}
                onChange={setAwards}
                placeholder={"Dean's List 2026\nBest Club Volunteer"}
              />
            </>
          )}
          {section === "My Clubs" && (
            <>
              <ProfileListEditor
                label="Clubs joined"
                value={profileClubs}
                onChange={setProfileClubs}
                placeholder={"Coders Club\nIEEE Club"}
              />
              <ProfileListEditor
                label="Clubs where you volunteer"
                value={volunteerClubs}
                onChange={setVolunteerClubs}
                placeholder="Use the exact club name from Clubs joined"
              />
            </>
          )}
          {section === "My Activity" && (
            <>
              <ProfileListEditor
                label="Registered events"
                value={registeredEvents}
                onChange={setRegisteredEvents}
                placeholder={"Annual Tech Symposium\nOpen Mic Night"}
              />
              <ProfileListEditor
                label="Attended events"
                value={attendedEvents}
                onChange={setAttendedEvents}
                placeholder={"Freshers Welcome\nAI Workshop"}
              />
            </>
          )}
        </div>
        {profileError && (
          <p
            role="alert"
            aria-live="assertive"
            className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-xs font-bold text-rose-600"
          >
            {profileError}
          </p>
        )}
        <div className="mt-5 flex justify-end">
          <AppButton
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-60"
          >
            <Icon name="check" className="size-4" />{" "}
            {savingProfile ? "Saving..." : `Save ${section.toLowerCase()}`}
          </AppButton>
        </div>
      </form>
    )
  }

  const navigateToSection = (nextSection: string) => {
    setSelectedClub(null)
    setSelectedBeyond(null)
    setSelectedFinderGroup(null)
    if (nextSection === activeNav) return
    setSectionHistory((history) => [...history, activeNav])
    setActiveNav(nextSection)
  }

  const openFinderGroup = async (groupName: string) => {
    setSelectedFinderGroup(groupName)
    setFinderGroupLoading(true)
    setFinderGroupError("")
    try {
      setFinderSubgroups(await onGetFinderSubgroups(groupName))
    } catch (error) {
      setFinderGroupError(
        error instanceof Error
          ? error.message
          : "Unable to load teams in this group.",
      )
    } finally {
      setFinderGroupLoading(false)
    }
  }

  useEffect(() => {
    onGetGroupJoinRequests()
      .then(setGroupJoinRequests)
      .catch(() => undefined)
    getMyGroupJoinRequests<GroupJoinRequestStatus>()
      .then((requests) =>
        setRequestedSubgroupIds(
          new Set(
            requests
              .filter((request) => request.status === "pending")
              .map((request) => request.team_id),
          ),
        ),
      )
      .catch(() => undefined)
    getSavedGroupFinderSubgroups<FinderSubgroup>()
      .then(setSavedFinderSubgroups)
      .catch(() => undefined)
  }, [])

  const toggleSavedSubgroup = async (subgroup: FinderSubgroup) => {
    const exists = savedFinderSubgroups.some(
      (savedSubgroup) => savedSubgroup.id === subgroup.id,
    )
    try {
      await setGroupFinderSubgroupSaved(subgroup.id, !exists)
      setSavedFinderSubgroups((saved) =>
        exists
          ? saved.filter((item) => item.id !== subgroup.id)
          : [subgroup, ...saved],
      )
    } catch (error) {
      setFinderGroupError(
        error instanceof Error
          ? error.message
          : "Unable to update saved teams.",
      )
    }
  }

  const showingSaved = activeNav === "Saved"
  useEffect(() => {
    let current = true
    const revision = saveRevision.current
    setSavedPostsLoading(true)
    setSavedPostsError("")
    getSavedPosts<SharedPost>()
      .then((posts) => {
        if (current && revision === saveRevision.current)
          setSavedPostIds(posts.map((post) => post.id))
      })
      .catch(() => {
        if (current) setSavedPostsError("Unable to load saved posts.")
      })
      .finally(() => {
        if (current) setSavedPostsLoading(false)
      })
    return () => {
      current = false
    }
  }, [
    showingSaved,
    profile.branch,
    profile.year,
    profile.section,
    savedPostsRetry,
  ])

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === postReadKey) {
        setReadIds(readPostIds(postReadKey))
      }
    }
    window.addEventListener("storage", sync)
    return () => window.removeEventListener("storage", sync)
  }, [postReadKey])

  const markPostsRead = (ids: string[]) => {
    const stored = readPostIds(postReadKey)
    const next = new Set([...readIds, ...stored, ...ids])
    setReadIds(next)
    try {
      localStorage.setItem(postReadKey, JSON.stringify([...next]))
    } catch {
      // Keep the read state for this session when browser storage is unavailable.
    }
  }

  const togglePostSaved = async (id: string) => {
    if (saveInFlight.current.has(id)) return
    const saved = savedPostIds.includes(id)
    saveInFlight.current.add(id)
    setPendingSaves(new Set(saveInFlight.current))
    setSaveErrors((errors) => ({ ...errors, [id]: "" }))
    try {
      await setPostSaved(id, !saved)
      saveRevision.current += 1
      setSavedPostIds((ids) =>
        saved ? ids.filter((item) => item !== id) : [id, ...ids],
      )
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to update saved posts."
      setSaveErrors((errors) => ({ ...errors, [id]: message }))
    } finally {
      saveInFlight.current.delete(id)
      setPendingSaves(new Set(saveInFlight.current))
    }
  }

  const sendJoinRequest = async (subgroup: FinderSubgroup) => {
    setSendingJoinRequestId(subgroup.id)
    setFinderGroupError("")
    try {
      const request = await onRequestToJoinGroup(subgroup)
      setRequestedSubgroupIds((ids) => new Set(ids).add(subgroup.id))
      setFinderSubgroups((teams) =>
        teams.map((team) =>
          team.id === subgroup.id
            ? { ...team, request: { id: request.id, status: request.status } }
            : team,
        ),
      )
      setPublishedPost("Join request sent successfully")
    } catch (error) {
      setFinderGroupError(
        error instanceof Error
          ? error.message
          : "Unable to send your join request.",
      )
    } finally {
      setSendingJoinRequestId(null)
    }
  }

  const cancelJoinRequest = async (subgroup: FinderSubgroup) => {
    if (!subgroup.request) return
    try {
      await cancelGroupJoinRequest(subgroup.request.id)
      setRequestedSubgroupIds((ids) => {
        const next = new Set(ids)
        next.delete(subgroup.id)
        return next
      })
      setFinderSubgroups((teams) =>
        teams.map((team) =>
          team.id === subgroup.id
            ? {
                ...team,
                request: { ...subgroup.request!, status: "cancelled" },
              }
            : team,
        ),
      )
    } catch (error) {
      setFinderGroupError(
        error instanceof Error
          ? error.message
          : "Unable to cancel this request.",
      )
    }
  }

  const respondToJoinRequest = async (
    request: GroupJoinRequest,
    status: "accepted" | "declined",
  ) => {
    try {
      await updateGroupJoinRequest(request.id, status)
      setGroupJoinRequests((requests) =>
        requests.map((item) =>
          item.id === request.id ? { ...item, status } : item,
        ),
      )
    } catch (error) {
      setFinderGroupError(
        error instanceof Error
          ? error.message
          : "Unable to update this request.",
      )
    }
  }

  const submitFinderSubgroup = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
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
      setChatTeam(subgroup)
      setPublishedPost("Team created successfully")
    } catch (error) {
      setFinderGroupError(
        error instanceof Error ? error.message : "Unable to create this team.",
      )
    } finally {
      setCreatingSubgroup(false)
    }
  }

  const returnToPreviousSection = () => {
    if (selectedBeyond) {
      setSelectedBeyond(null)
      return
    }
    if (selectedClub) {
      setSelectedClub(null)
      return
    }
    setSectionHistory((history) => {
      const previousSection = history.at(-1)
      if (!previousSection) return history
      setActiveNav(previousSection)
      return history.slice(0, -1)
    })
  }

  const closePostModal = () => {
    setModalOpen(false)
    setEditingPostId(null)
    setAttachments([])
    setPostSections([])
    setCategoryOverride("")
    setPostTitle("")
    setPostDescription("")
    setPostEventDate("")
    setSelectedYears([])
    setSelectedBranches([])
    setSelectedClassSections([])
  }
  const canCreateSportsPost = role === "student" && activeNav === "Sports"
  const postComposerOpen =
    modalOpen && (role !== "student" || canCreateSportsPost)
  const openPostComposer = () => {
    closePostModal()
    setComposerError("")
    setPostSections(activeNav === "Beyond Campus" ? ["Beyond Campus"] : [])
    setModalOpen(true)
  }
  const closeFlyerModal = () => setSelectedSharedPost(null)
  const closeTeamModal = () => setSubgroupModalOpen(false)
  const teamDialogRef = useAccessibleDialog(
    subgroupModalOpen && Boolean(selectedFinderGroup),
    closeTeamModal,
  )
  const postDialogRef = useAccessibleDialog(postComposerOpen, closePostModal)

  const editPost = (post: SharedPost) => {
    setEditingPostId(post.id)
    setPostTitle(post.title)
    setPostDescription(post.description)
    setPostSections(post.sections)
    setCategoryOverride(post.beyondCategory || "")
    setPostEventDate(post.eventDate)
    setAttachments([])
    setSelectedYears(post.targetYears ?? [])
    setSelectedBranches(post.targetBranches ?? [])
    setSelectedClassSections(post.targetClassSections ?? [])
    setSelectedSharedPost(null)
    setModalOpen(true)
  }

  const existingPost = sharedPosts.find((post) => post.id === editingPostId)
  const attachmentNames = attachments.map((file) => file.name).join("\n")
  const classificationText = `${postTitle}\n${postDescription}\n${attachmentNames}`
  const facultySections = ["Official", "Beyond Campus"]
  const selectedFacultySections = postSections.filter((section) =>
    facultySections.includes(section),
  )
  const detectedBeyond = resolveBeyondCategory(postTitle, postDescription)
  const draftSections =
    role === "student"
      ? ["Sports"]
      : role === "volunteer"
        ? ["Clubs"]
        : selectedFacultySections.length
          ? selectedFacultySections
          : inferPostSections(classificationText)
  const showBeyondCategory =
    role === "faculty" && draftSections.includes("Beyond Campus")
  const draftCategory = categoryOverride || detectedBeyond
  const club = role === "volunteer" ? (profile.club ?? "") : ""
  const emptyPostDescription =
    "A new campus update has been shared with the community."
  const draftPoster = attachments.find((file) => file.type.startsWith("image/"))
  const describedDate = modalOpen ? findEventDate(postDescription) : ""
  const posterSource = draftPoster ?? existingPost?.heroImage
  const readPoster = modalOpen && !postEventDate && !describedDate
  const posterDate = usePosterDate(readPoster ? posterSource : undefined)
  const inferredDate = describedDate || posterDate.date
  const readingDate = readPoster && posterDate.loading
  const inferredFrom = describedDate ? "description" : "poster"
  const dateHint = readingDate
    ? "Reading the poster for an event date…"
    : !postEventDate && inferredDate
      ? `Will use ${eventDateLabel(inferredDate)} from the ${inferredFrom}.`
      : readPoster && posterSource
        ? "No clear date found in the description or poster. You can enter one."
        : "Leave blank to detect the date from the description or poster."
  const draftPost = {
    title: postTitle.trim() || `${draftSections.join(" and ")} update`,
    description: postDescription || emptyPostDescription,
    sections: draftSections,
    beyondCategory: showBeyondCategory ? draftCategory : "",
    authorRole: existingPost?.authorRole ?? role,
    eventDate: postEventDate || inferredDate,
    heroImage: existingPost?.heroImage ?? "",
    club,
  }

  const publishPost = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (readingDate || savingPost) return
    if (role === "student" && !canCreateSportsPost) return
    if (
      role === "volunteer" &&
      (!club || (existingPost && existingPost.club !== club))
    ) {
      setComposerError("You can only publish for your assigned club.")
      return
    }
    setSavingPost(true)
    setComposerError("")
    try {
      await onSavePost(
        {
          ...draftPost,
          id: existingPost?.id ?? crypto.randomUUID(),
          authorId: existingPost?.authorId ?? profile.id,
          authorName: existingPost?.authorName ?? profile.name,
          attachmentCount:
            attachments.length > 0
              ? attachments.length
              : (existingPost?.attachmentCount ?? 0),
          heroPath: existingPost?.heroPath ?? "",
          links: extractLinks(postDescription),
          targetYears: selectedYears,
          targetBranches: selectedBranches,
          targetClassSections: selectedClassSections,
          attachmentPaths: existingPost?.attachmentPaths ?? [],
        },
        attachments,
      )
      setPublishedPost(
        existingPost
          ? "Post updated successfully"
          : "Post published successfully",
      )
      closePostModal()
    } catch (error) {
      setComposerError(
        error instanceof Error ? error.message : "Unable to save this post.",
      )
    } finally {
      setSavingPost(false)
    }
  }

  const sectionNav = [
    ["All", "home"],
    ["Official", "shield"],
    ["Clubs", "users"],
    ["Beyond Campus", "globe"],
    ["Group Finder", "search"],
    ["Saved", "bookmark"],
    ["My Profile", "user"],
  ] as const
  const primarySection = activeNav === "Sports" ? "Clubs" : activeNav
  const nav = sectionNav.filter(([item]) => {
    const hiddenFromVolunteers = item === "Official" || item === "Beyond Campus"
    return (
      !(role === "volunteer" && hiddenFromVolunteers) &&
      (role === "student" || item !== "Group Finder")
    )
  })

  const studentSectionCopy: Record<string, {
    eyebrow: string
    title: string
    description: string
  }> = {
    All: {
      eyebrow: "Everything happening on campus",
      title: "Campus overview",
      description: "Campus sections and resources—all in one place.",
    },
    Official: {
      eyebrow: "Verified university information",
      title: "Official",
      description:
        "Important announcements and notices from university administration.",
    },
    Clubs: {
      eyebrow: "Connect with your community",
      title: "Clubs",
      description:
        "Explore student-led activities, societies, and cultural events.",
    },
    Sports: {
      eyebrow: "Clubs / Recreation",
      title: "Sports",
      description:
        "Follow campus games, tournaments, trials, and recreation activities.",
    },
    "Beyond Campus": {
      eyebrow: "Opportunities without boundaries",
      title: "Beyond Campus",
      description:
        "Discover internships, competitions, scholarships, and experiences beyond the university.",
    },
    "Group Finder": {
      eyebrow: "Find your people",
      title: "Group Finder",
      description:
        "Discover student teams and groups that match your interests, goals, and availability.",
    },
    Saved: {
      eyebrow: "Your personal collection",
      title: "Saved",
      description:
        "Quickly return to announcements and activities you want to remember.",
    },
    "My Profile": {
      eyebrow: "Account and access",
      title: "My Profile",
      description:
        "Review your campus identity, role, and account permissions.",
    },
  }
  const currentStudentSection = selectedBeyond
    ? {
        eyebrow: "Beyond Campus",
        title: selectedBeyond,
        description: "Browse posts in this category.",
      }
    : selectedClub
      ? {
          eyebrow: "Club post archive",
          title: selectedClub,
          description: `Posts published by ${selectedClub}.`,
        }
      : (studentSectionCopy[activeNav] ?? studentSectionCopy.All)
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const browsingBeyond = activeNav === "Beyond Campus"
  const showBeyondCategories = browsingBeyond && !selectedBeyond
  const hasSectionBack =
    selectedClub || selectedBeyond || sectionHistory.length > 0
  const showingProfilePosts = activeNav === "My Profile" && role !== "student"
  const postsById = new Map(sharedPosts.map((post) => [post.id, post]))
  const openedPost = selectedSharedPost
    ? postsById.get(selectedSharedPost.id)
    : undefined
  const savedVisiblePosts = savedPostIds.flatMap((id) => {
    const post = postsById.get(id)
    return post ? [post] : []
  })
  const beyondPosts = new Map(
    sharedPosts
      .filter(
        (post) =>
          post.authorRole === "faculty" &&
          !post.club?.trim() &&
          post.sections.includes("Beyond Campus"),
      )
      .map((post) => {
        const category = resolveBeyondCategory(
          post.title,
          post.description,
          post.beyondCategory,
        )
        return [post.id, category || "Other"]
      }),
  )
  const beyondCount = (category: string) =>
    [...beyondPosts.values()].filter((value) => value === category).length
  const matchesPostSearch = (post: SharedPost) => {
    if (!normalizedQuery) return true
    const searchableText = [
      post.title,
      post.description,
      post.authorName,
      post.club,
      ...post.sections,
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase()
    return searchableText.includes(normalizedQuery)
  }
  const profilePosts = showingProfilePosts
    ? sharedPosts.filter((post) => post.authorId === profile.id)
    : []
  const visibleProfilePosts = profilePosts.filter(matchesPostSearch)
  const visibleSharedPosts = sharedPosts.filter((post) => {
    if (showingProfilePosts) return false
    const club = post.club?.trim()
    const appearsInSection = selectedClub
      ? club === selectedClub
      : browsingBeyond
        ? beyondPosts.get(post.id) === selectedBeyond
        : !club && (activeNav === "All" || post.sections.includes(activeNav))
    return appearsInSection && matchesPostSearch(post)
  })
  const showNoMatchingPosts =
    normalizedQuery &&
    !showingProfilePosts &&
    !showBeyondCategories &&
    !visibleSharedPosts.length
  const showEmptyCategory =
    selectedBeyond && !normalizedQuery && !visibleSharedPosts.length
  const showEmptySports =
    canCreateSportsPost && !normalizedQuery && !visibleSharedPosts.length
  const sectionPostCount = (section: string) =>
    sharedPosts.filter(
      (post) => !post.club?.trim() && post.sections.includes(section),
    ).length
  const postNotifications = profileNotifications
    ? sharedPosts
        .filter(isAnnouncement)
        .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    : []
  const unreadPosts = postNotifications.filter((post) => !readIds.has(post.id))
  const unreadIds = new Set(unreadPosts.map((post) => post.id))
  const unreadByClub = (club: string) =>
    unreadPosts.filter((post) => post.club?.trim() === club).length
  const unreadBySection = (section: string) =>
    unreadPosts.filter((post) =>
      post.club?.trim()
        ? section === "Clubs"
        : section === "All" ||
          post.sections.includes(section) ||
          (role === "student" &&
            section === "Clubs" &&
            post.sections.includes("Sports")),
    ).length
  const openPost = (post: SharedPost) => {
    if (isAnnouncement(post) && !readIds.has(post.id)) markPostsRead([post.id])
    setSelectedSharedPost(post)
  }
  const pendingRequests = groupJoinRequests.filter(
    (request) => request.status === "pending",
  )
  const pendingNotificationCount = pendingRequests.length + unreadPosts.length
  const hasNotifications = postNotifications.length || groupJoinRequests.length
  const notificationLabel = pendingNotificationCount
    ? `Notifications (${pendingNotificationCount} unread)`
    : "Notifications"
  const featuredPost = selectedBeyond
    ? undefined
    : visibleSharedPosts.find(isAnnouncement)
  const featuredBanner =
    featuredPost?.id === dismissedNoticeId ? undefined : featuredPost
  const feedPosts = featuredBanner
    ? visibleSharedPosts.filter((post) => post.id !== featuredBanner.id)
    : visibleSharedPosts
  const bookmarkFor = (post: SharedPost) => (
    <PostSaveButton
      saved={savedPostIds.includes(post.id)}
      disabled={savedPostsLoading || pendingSaves.has(post.id)}
      onClick={() => void togglePostSaved(post.id)}
    />
  )
  const canManagePost = (post: SharedPost) =>
    post.authorId === profile.id &&
    (role === "faculty" ||
      (role === "volunteer" && Boolean(club) && post.club === club))
  const renderPostCard = (post: SharedPost) => (
    <EventMessageCard
      key={post.id}
      post={post}
      mode="feed"
      bookmark={bookmarkFor(post)}
      unread={unreadIds.has(post.id)}
    >
      {saveErrors[post.id] && (
        <p role="alert" className="mt-2 text-sm text-ink">
          {saveErrors[post.id]}
        </p>
      )}
      {post.legacy && post.authorId === profile.id && (
        <p className="mt-2 text-sm text-muted">
          Old post – attachments unavailable
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-2">
        <AppButton
          label={`Open ${post.title}`}
          onClick={() => openPost(post)}
          className={messageAction}
        >
          Open post
          <Icon name="arrow" className="size-4" />
        </AppButton>
        {canManagePost(post) && (
          <div className="ml-auto flex flex-wrap gap-1">
            {!post.legacy && (
              <AppButton
                label={`Edit ${post.title}`}
                onClick={() => editPost(post)}
                className={messageAction}
              >
                <Icon name="edit" className="size-4" /> Edit
              </AppButton>
            )}
            <AppButton
              label={`Delete ${post.title}`}
              onClick={() => {
                const confirmText = `Delete "${post.title}" permanently?`
                if (window.confirm(confirmText)) void onDeletePost(post)
              }}
              className={messageAction}
            >
              Delete
            </AppButton>
          </div>
        )}
      </div>
    </EventMessageCard>
  )
  return (
    <div className="min-h-screen bg-surface text-ink">
      <a
        href="#main-content"
        className="fixed left-4 top-4 z-[100] -translate-y-24 rounded-xl bg-brand px-4 py-3 text-sm font-bold text-white shadow-xl transition focus:translate-y-0"
      >
        Skip to main content
      </a>
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 overflow-y-auto overscroll-contain border-r border-line bg-panel p-5 transition-transform duration-300 ease-out lg:translate-x-0 ${
          mobileNav ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex min-h-full flex-col">
          <div className="flex items-center justify-between px-2 py-2">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-brand text-white shadow-sm">
                <Icon name="graduation" />
              </div>
              <div>
                <p className="text-lg font-extrabold tracking-tight text-navy">
                  Campus<span className="text-brand">Connect</span>
                </p>
                <p className="text-xs font-medium text-muted">
                  Northwood University
                </p>
              </div>
            </div>
            <AppButton
              label="Close menu"
              className="text-muted lg:hidden"
              onClick={() => setMobileNav(false)}
            >
              <Icon name="close" />
            </AppButton>
          </div>

          <nav className="mt-10 space-y-1" aria-label="Primary">
            {nav.map(([item, icon]) => (
              <AppButton
                key={item}
                onClick={() => {
                  if (item === "Clubs" && activeNav === "Sports") {
                    returnToPreviousSection()
                  } else {
                    navigateToSection(item)
                  }
                  setMobileNav(false)
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${
                  primarySection === item
                    ? "bg-brand-soft text-brand"
                    : "text-muted hover:bg-surface hover:text-ink"
                }`}
              >
                <Icon name={icon} className="size-5" />
                {item}
                <span className="ml-auto">
                  <UnreadPostBadge count={unreadBySection(item)} />
                </span>
              </AppButton>
            ))}
          </nav>

          <div className="mt-auto rounded-2xl bg-strong p-4 text-white">
            <div className="mb-3 grid size-9 place-items-center rounded-lg bg-white/10 text-brand-light">
              <Icon name="shield" />
            </div>
            <p className="text-sm font-bold">Need campus support?</p>
            <p className="mt-1 text-xs leading-relaxed text-white/60">
              Access safety contacts and student services anytime.
            </p>
          </div>

          <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
            <div className="grid size-10 place-items-center rounded-full bg-violet-100 text-sm font-bold text-violet-700">
              AM
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{profile.name}</p>
              <p className="truncate text-xs text-muted">
                {role === "faculty"
                  ? "Faculty portal"
                  : role === "volunteer"
                    ? "Club management portal"
                    : `${profile.branch ?? "Student"} · ${profile.year ?? ""} · Section ${profile.section ?? "—"}`}
              </p>
            </div>
            <AppButton
              onClick={onLogout}
              className="text-xs font-bold text-muted hover:text-brand"
            >
              Sign out
            </AppButton>
          </div>
        </div>
      </aside>

      {mobileNav && (
        <div
          className="fixed inset-0 z-30 bg-strong/40 lg:hidden"
          onClick={() => setMobileNav(false)}
        />
      )}

      <main id="main-content" tabIndex={-1} className="lg:ml-72">
        <header className="sticky top-0 z-20 flex h-20 items-center gap-4 border-b border-line bg-panel/90 px-5 backdrop-blur md:px-8 lg:px-10">
          <AppButton
            label="Open menu"
            onClick={() => setMobileNav(true)}
            className="rounded-lg p-2 text-muted hover:bg-surface lg:hidden"
          >
            <Icon name="menu" />
          </AppButton>
          <div className="relative max-w-lg flex-1">
            <Icon
              name="search"
              className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
            <input
              aria-label="Search campus posts"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search events, clubs, announcements..."
              className="w-full rounded-xl border border-line bg-surface py-3 pl-11 pr-4 text-sm outline-none transition placeholder:text-muted focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
            />
          </div>
          <ThemeSwitcher theme={theme} onChange={onThemeChange} compact />
          <div className="sm:relative" ref={bellRef}>
            <AppButton
              label={notificationLabel}
              ariaExpanded={notificationOpen}
              onClick={() => {
                const opening = !notificationOpen
                setNotificationOpen(opening)
                if (opening && role === "student") {
                  void onGetGroupJoinRequests()
                    .then(setGroupJoinRequests)
                    .catch(() => undefined)
                }
              }}
              className={`relative rounded-xl border p-3 ${
                notificationOpen
                  ? "border-brand bg-brand-soft text-brand"
                  : "border-line text-muted hover:bg-surface"
              }`}
            >
              <Icon name="bell" className="size-5" />
              {pendingNotificationCount > 0 && (
                <span className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full border-2 border-panel bg-rose-700 px-1 text-xs font-bold text-white">
                  {pendingNotificationCount}
                </span>
              )}
            </AppButton>
            {notificationOpen && (
              <div className="absolute inset-x-3 top-full z-30 mt-3 overflow-hidden rounded-2xl border border-line bg-panel shadow-xl sm:right-0 sm:left-auto sm:w-80">
                <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-3">
                  <div>
                    <p className="text-sm font-extrabold text-navy">
                      Notifications
                    </p>
                    <p className="mt-0.5 text-sm text-muted">
                      {groupJoinRequests.length} team join request
                      {groupJoinRequests.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <AppButton
                      onClick={() => {
                        const ids = unreadPosts.map((post) => post.id)
                        markPostsRead(ids)
                        void markNotificationsRead([]).catch(() => undefined)
                      }}
                      className={messageAction}
                    >
                      Mark read
                    </AppButton>
                    <AppButton
                      label="Close notifications"
                      onClick={() => setNotificationOpen(false)}
                      className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      <Icon name="close" className="size-4" />
                    </AppButton>
                  </div>
                </div>
                {hasNotifications > 0 ? (
                  <div className="max-h-96 overflow-y-auto p-3">
                    {postNotifications.map((post) => (
                      <AppButton
                        key={post.id}
                        onClick={() => {
                          bellRef.current?.querySelector("button")?.focus()
                          setNotificationOpen(false)
                          openPost(post)
                        }}
                        className="mb-2 flex min-h-11 w-full items-start justify-between gap-2 rounded-xl bg-surface px-3 py-3 text-left text-sm font-semibold text-ink hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand"
                      >
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          {postOrganizer(post)} posted: {post.title}
                        </span>
                        {unreadIds.has(post.id) && <UnreadPostBadge />}
                      </AppButton>
                    ))}
                    {groupJoinRequests.map((request) => (
                      <div
                        key={request.id}
                        className="mb-2 rounded-xl bg-surface p-4 last:mb-0"
                      >
                        <div className="flex items-start gap-3">
                          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                            <Icon name="users" className="size-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-navy">
                              {request.requesterName} requested to join
                            </p>
                            <p className="mt-1 text-xs font-bold text-brand">
                              {request.teamName}
                            </p>
                            <span className="mt-3 inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-[9px] font-bold text-amber-700">
                              {request.status}
                            </span>
                            {request.status === "pending" && (
                              <div className="mt-3 flex gap-2">
                                <AppButton
                                  onClick={() =>
                                    void respondToJoinRequest(
                                      request,
                                      "accepted",
                                    )
                                  }
                                  className="rounded-lg bg-emerald-600 px-3 py-2 text-[10px] font-bold text-white"
                                >
                                  Accept
                                </AppButton>
                                <AppButton
                                  onClick={() =>
                                    void respondToJoinRequest(
                                      request,
                                      "declined",
                                    )
                                  }
                                  className="rounded-lg bg-rose-50 px-3 py-2 text-[10px] font-bold text-rose-600"
                                >
                                  Decline
                                </AppButton>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="px-6 py-10 text-center">
                    <div className="mx-auto grid size-11 place-items-center rounded-xl bg-brand-soft text-brand">
                      <Icon name="bell" className="size-5" />
                    </div>
                    <p className="mt-4 text-sm font-extrabold text-navy">
                      No new notifications
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Campus posts and team join requests will appear here.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
          {((role === "volunteer" && Boolean(club)) ||
            (role === "faculty" && activeNav !== "Clubs")) && (
            <AppButton
              onClick={openPostComposer}
              className="hidden items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-brand-dark sm:flex"
            >
              <Icon name="plus" className="size-4" /> Create post
            </AppButton>
          )}
        </header>

        <div className="mx-auto max-w-screen-2xl p-5 md:p-8 lg:p-10">
          {postLoadError && (
            <div
              role="alert"
              aria-live="assertive"
              className="mb-6 flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700 sm:flex-row sm:items-center sm:justify-between"
            >
              <span>{postLoadError}</span>
              <AppButton
                onClick={onRetryPosts}
                className="shrink-0 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                Try again
              </AppButton>
            </div>
          )}
          {!(activeNav === "Group Finder" && selectedFinderGroup) && (
            <section className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="flex items-start gap-3">
                {hasSectionBack && (
                  <AppButton
                    label="Return to previous section"
                    onClick={returnToPreviousSection}
                    className="mt-1 grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-panel text-muted shadow-sm hover:border-brand hover:text-brand"
                  >
                    <Icon name="arrow" className="size-5 rotate-180" />
                  </AppButton>
                )}
                <div>
                  <p className="mb-1 text-sm font-semibold text-brand">
                    {currentStudentSection.eyebrow}
                  </p>
                  <h1 className="text-3xl font-extrabold tracking-tight text-navy md:text-4xl">
                    {currentStudentSection.title}
                  </h1>
                  <p className="mt-2 text-sm text-muted md:text-base">
                    {currentStudentSection.description}
                  </p>
                </div>
              </div>
              {canCreateSportsPost ? (
                <AppButton
                  onClick={openPostComposer}
                  className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:self-end"
                >
                  <Icon name="plus" className="size-4" /> Create post
                </AppButton>
              ) : (
                <div className="flex items-center gap-2 text-sm font-medium text-muted">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  Campus is open · Normal operations
                </div>
              )}
            </section>
          )}

          {featuredBanner && (
            <section className="relative mb-8 overflow-hidden rounded-3xl bg-strong px-6 py-7 text-white shadow-xl shadow-strong/10 md:px-9 md:py-8">
              <div className="absolute -right-12 -top-20 size-64 rounded-full border-[40px] border-white/5" />
              <div className="absolute bottom-0 right-1/4 size-24 rounded-full bg-brand/20 blur-2xl" />
              <div className="relative flex items-start gap-2 sm:gap-5">
                <div className="hidden size-12 shrink-0 place-items-center rounded-2xl bg-indigo-700 text-white sm:grid">
                  <Icon name="megaphone" />
                </div>
                <div className="min-w-0 max-w-3xl">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className="max-w-full rounded-full bg-indigo-700 px-3 py-1 text-xs font-bold uppercase tracking-wider [overflow-wrap:anywhere]">
                      {featuredBanner.sections.join(" · ") ||
                        postOrganizer(featuredBanner)}
                    </span>
                    <span className="text-sm text-slate-300">
                      Posted{" "}
                      {relativePostTime(
                        featuredBanner.updatedAt ?? featuredBanner.createdAt,
                      )}
                    </span>
                    {unreadIds.has(featuredBanner.id) && <UnreadPostBadge />}
                  </div>
                  <h2 className="text-xl font-bold [overflow-wrap:anywhere] md:text-2xl">
                    {featuredBanner.title}
                  </h2>
                  <p className="mt-2 line-clamp-3 max-w-2xl whitespace-pre-wrap text-sm leading-relaxed text-slate-200 [overflow-wrap:anywhere]">
                    {featuredBanner.description}
                  </p>
                  <AppButton
                    onClick={() => openPost(featuredBanner)}
                    className="mt-3 flex min-h-11 items-center gap-2 rounded-lg text-sm font-bold text-indigo-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-200"
                  >
                    Read full post
                    <Icon name="arrow" className="size-4" />
                  </AppButton>
                </div>
                <AppButton
                  label="Dismiss announcement"
                  onClick={() => setDismissedNoticeId(featuredBanner.id)}
                  className="ml-auto grid size-11 shrink-0 place-items-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-indigo-200"
                >
                  <Icon name="close" className="size-5" />
                </AppButton>
              </div>
            </section>
          )}

          {feedPosts.length > 0 && (
            <section className="mb-8">
              <div className="mb-4 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-extrabold text-navy">
                    {selectedBeyond
                      ? `${selectedBeyond} posts`
                      : selectedClub
                        ? `Posts by ${selectedClub}`
                        : "Recent community posts"}
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {selectedBeyond
                      ? "Opportunities shared by faculty."
                      : selectedClub
                        ? "Updates published specifically for this club."
                        : activeNav === "Sports"
                          ? "Campus games, tournaments, trials, and student sports updates."
                          : "Updates from across CampusConnect."}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-brand-soft px-3 py-2 text-xs font-bold text-brand">
                  {postCount(feedPosts.length)}
                </span>
              </div>
              <div className="grid items-start gap-4 lg:grid-cols-2">
                {feedPosts.map(renderPostCard)}
              </div>
            </section>
          )}

          {showEmptyCategory && (
            <p className="rounded-2xl border border-line bg-panel p-5 text-sm text-muted">
              There are no posts in this category yet.
            </p>
          )}

          {showEmptySports && (
            <p className="rounded-2xl border border-line bg-panel p-5 text-sm text-muted">
              No Sports posts yet. Share the first update.
            </p>
          )}

          {showNoMatchingPosts && (
            <section className="mb-8 rounded-3xl border border-dashed border-line bg-panel px-6 py-14 text-center">
              <Icon name="search" className="mx-auto size-7 text-brand" />
              <h2 className="mt-4 text-lg font-extrabold text-navy">
                No matching posts
              </h2>
              <p className="mt-2 text-sm text-muted">
                Try a different title, section, club, or keyword.
              </p>
              <AppButton
                onClick={() => setQuery("")}
                className="mt-5 rounded-xl bg-brand-soft px-4 py-2 text-xs font-bold text-brand"
              >
                Clear search
              </AppButton>
            </section>
          )}

          {activeNav === "All" && (
            <section className="mb-8">
              <div className="mb-4">
                <h2 className="text-lg font-extrabold text-navy">
                  Browse every section
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Jump directly to the information that matters to you.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {[
                  [
                    "Official",
                    "shield",
                    postCount(sectionPostCount("Official")),
                    "Verified university updates",
                    "bg-violet-50 text-violet-700",
                  ],
                  [
                    "Clubs",
                    "users",
                    postCount(
                      sectionPostCount("Clubs") +
                        (role === "student" ? sectionPostCount("Sports") : 0),
                    ),
                    "Societies and student communities",
                    "bg-amber-50 text-amber-700",
                  ],
                  [
                    "Beyond Campus",
                    "globe",
                    postCount(sectionPostCount("Beyond Campus")),
                    "Internships, competitions, and scholarships",
                    "bg-cyan-50 text-cyan-700",
                  ],
                  [
                    "Group Finder",
                    "search",
                    `${savedFinderSubgroups.length} saved teams`,
                    "Study circles, project teams, and activities",
                    "bg-orange-50 text-orange-700",
                  ],
                  [
                    "Saved",
                    "bookmark",
                    "Your collection",
                    "Important content kept for later",
                    "bg-rose-50 text-rose-700",
                  ],
                  [
                    "My Profile",
                    "user",
                    "Account settings",
                    "Identity, role, and portal access",
                    "bg-slate-100 text-slate-700",
                  ],
                ]
                  .filter(([title]) => {
                    const hiddenFromVolunteers =
                      title === "Official" || title === "Beyond Campus"
                    return (
                      !(role === "volunteer" && hiddenFromVolunteers) &&
                      (role === "student" || title !== "Group Finder")
                    )
                  })
                  .map(([title, icon, count, copy, color]) => (
                    <AppButton
                      key={title}
                      onClick={() => navigateToSection(title)}
                      className="group rounded-2xl border border-line bg-panel p-5 text-left shadow-sm hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between">
                        <div
                          className={`grid size-10 place-items-center rounded-xl ${color}`}
                        >
                          <Icon name={icon as IconName} className="size-5" />
                        </div>
                        <div className="flex items-center gap-2">
                          <UnreadPostBadge count={unreadBySection(title)} />
                          <Icon
                            name="arrow"
                            className="size-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand"
                          />
                        </div>
                      </div>
                      <p className="mt-4 text-sm font-extrabold text-navy">
                        {title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-muted">
                        {copy}
                      </p>
                      <p className="mt-3 text-[11px] font-bold text-brand">
                        {count}
                      </p>
                    </AppButton>
                  ))}
              </div>
            </section>
          )}

          {activeNav === "Clubs" && !selectedClub && (
            <section>
              <div className="mb-5">
                <h2 className="text-lg font-extrabold text-navy">
                  Campus clubs
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Explore communities for careers, technology, innovation, and
                  communication.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {role === "student" && (
                  <AppButton
                    onClick={() => navigateToSection("Sports")}
                    className="group flex flex-col rounded-2xl border border-line bg-panel p-5 text-left shadow-sm hover:border-brand/30 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="grid size-12 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                        <Icon name="calendar" className="size-5" />
                      </div>
                      <UnreadPostBadge count={unreadBySection("Sports")} />
                    </div>
                    <h3 className="mt-5 text-base font-extrabold text-navy">
                      Sports
                    </h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">
                      Games, trials, tournaments, and student sports updates.
                    </p>
                    <div className="mt-5 flex w-full items-center justify-between gap-2 border-t border-line pt-4 text-sm font-bold text-brand">
                      {postCount(sectionPostCount("Sports"))}
                      <Icon name="arrow" className="size-4" />
                    </div>
                  </AppButton>
                )}
                {campusClubs.map(
                  ([initials, name, description, category, color]) => (
                    <AppButton
                      key={name}
                      onClick={() => setSelectedClub(name)}
                      className="group flex flex-col rounded-2xl border border-line bg-panel p-5 text-left shadow-sm hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div
                          className={`grid size-12 shrink-0 place-items-center rounded-xl text-xs font-extrabold ${color}`}
                        >
                          {initials}
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <span className="rounded-full bg-surface px-3 py-1 text-xs font-bold text-muted">
                            {category}
                          </span>
                          <UnreadPostBadge count={unreadByClub(name)} />
                        </div>
                      </div>
                      <h2 className="mt-5 text-base font-extrabold leading-snug text-navy">
                        {name}
                      </h2>
                      <p className="mt-2 flex-1 text-xs leading-relaxed text-muted">
                        {description}
                      </p>
                      <div className="mt-5 flex items-center gap-2 border-t border-line pt-4 text-xs font-bold text-brand">
                        View club posts{" "}
                        <Icon
                          name="arrow"
                          className="size-4 transition-transform group-hover:translate-x-0.5"
                        />
                      </div>
                    </AppButton>
                  ),
                )}
              </div>
            </section>
          )}

          {activeNav === "Clubs" &&
            selectedClub &&
            visibleSharedPosts.length === 0 && (
              <section className="rounded-3xl border border-dashed border-line bg-panel px-6 py-16 text-center">
                <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand">
                  <Icon name="megaphone" className="size-6" />
                </div>
                <h2 className="mt-5 text-lg font-extrabold text-navy">
                  Posts by {selectedClub}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                  No matching posts from this club.
                </p>
              </section>
            )}

          {role !== "volunteer" && showBeyondCategories && (
            <section>
              <div className="mb-5">
                <h2 className="text-lg font-extrabold text-navy">
                  Explore external opportunities
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Take your skills and ambitions beyond the university
                  community.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {[
                  [
                    "Internships",
                    "Industry experience",
                    "Find internships and practical learning opportunities with external organizations.",
                    "users",
                    "bg-violet-50 text-violet-700",
                  ],
                  [
                    "Competitions",
                    "Challenge yourself",
                    "Explore hackathons, technical contests, debates, and national-level challenges.",
                    "graduation",
                    "bg-sky-50 text-sky-700",
                  ],
                  [
                    "Scholarships",
                    "Fund your growth",
                    "Stay informed about scholarships, grants, fellowships, and financial support.",
                    "shield",
                    "bg-emerald-50 text-emerald-700",
                  ],
                  [
                    "Workshops",
                    "Learn from experts",
                    "Join conferences, boot camps, webinars, and professional certification programs.",
                    "calendar",
                    "bg-amber-50 text-amber-700",
                  ],
                  [
                    "Community service",
                    "Create an impact",
                    "Volunteer with nonprofit organizations and participate in social initiatives.",
                    "users",
                    "bg-rose-50 text-rose-700",
                  ],
                  [
                    "Career opportunities",
                    "Plan your next step",
                    "Discover entry-level roles, industry sessions, and off-campus placement drives.",
                    "arrow",
                    "bg-indigo-50 text-indigo-700",
                  ],
                  [
                    "Other",
                    "More opportunities",
                    "Explore posts that don’t fit the other categories.",
                    "globe",
                    "bg-slate-100 text-slate-700",
                  ],
                ].map(([title, label, description, icon, color]) => (
                  <AppButton
                    key={title}
                    onClick={() => {
                      setQuery("")
                      setSelectedBeyond(title as BeyondSelection)
                    }}
                    className={`group rounded-2xl border border-line bg-panel p-5 text-left shadow-sm hover:border-brand focus-visible:outline-2 focus-visible:outline-brand ${
                      title === "Other" && !beyondCount(title) ? "hidden" : ""
                    }`}
                  >
                    <div
                      className={`grid size-11 place-items-center rounded-xl ${color}`}
                    >
                      <Icon name={icon as IconName} className="size-5" />
                    </div>
                    <p className="mt-5 text-xs font-bold uppercase tracking-wider text-brand">
                      {label}
                    </p>
                    <h2 className="mt-1 text-base font-extrabold text-navy">
                      {title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted">
                      {description}
                    </p>
                    <span className="mt-4 flex items-center justify-between text-sm font-bold text-brand">
                      {postCount(beyondCount(title))}
                      <Icon name="arrow" className="size-4" />
                    </span>
                  </AppButton>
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
                      <AppButton
                        onClick={() => setSelectedFinderGroup(null)}
                        label="Back to Group Finder"
                        className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-panel text-muted hover:border-brand hover:text-brand"
                      >
                        <Icon name="arrow" className="size-5 rotate-180" />
                      </AppButton>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-brand">
                          Group Finder
                        </p>
                        <h2 className="mt-1 text-2xl font-extrabold text-navy">
                          {selectedFinderGroup}
                        </h2>
                        <p className="mt-1 text-sm text-muted">
                          Browse student teams or create a new team inside this
                          group.
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="hidden rounded-full bg-brand-soft px-3 py-2 text-xs font-bold text-brand sm:inline-flex">
                        {finderSubgroups.length} team
                        {finderSubgroups.length === 1 ? "" : "s"}
                      </span>
                      <AppButton
                        onClick={() => setSubgroupModalOpen(true)}
                        className="flex items-center gap-2 rounded-xl bg-brand px-3 py-3 text-xs font-bold text-white shadow-sm hover:bg-brand-dark sm:px-5 sm:text-sm"
                      >
                        <Icon name="plus" className="size-4" />{" "}
                        <span className="hidden sm:inline">Create team</span>
                        <span className="sm:hidden">Create</span>
                      </AppButton>
                    </div>
                  </div>

                  {finderGroupError && (
                    <p
                      role="alert"
                      aria-live="assertive"
                      className="mb-5 rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600"
                    >
                      {finderGroupError}
                    </p>
                  )}

                  <div className="space-y-4">
                    {finderGroupLoading ? (
                      <div className="rounded-2xl border border-line bg-panel px-6 py-12 text-center text-sm font-bold text-muted">
                        Loading teams...
                      </div>
                    ) : finderSubgroups.length > 0 ? (
                      finderSubgroups.map((subgroup) => (
                        <article
                          key={subgroup.id}
                          className="rounded-2xl border border-line bg-panel p-5 shadow-sm"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-wider text-brand">
                                Team
                              </p>
                              <h3 className="mt-1 text-base font-extrabold text-navy">
                                {subgroup.teamName}
                              </h3>
                              <p className="mt-1 text-xs font-semibold text-muted">
                                Led by {subgroup.teamLeadName}
                              </p>
                            </div>
                            <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">
                              {subgroup.memberCount ?? 1}/{subgroup.size}{" "}
                              members
                            </span>
                          </div>
                          <div className="mt-4 rounded-xl bg-surface p-4">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                              Requirements
                            </p>
                            <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-ink">
                              {subgroup.requirements}
                            </p>
                          </div>
                          {subgroup.remarks && (
                            <p className="mt-4 text-xs leading-relaxed text-muted">
                              <span className="font-bold text-ink">
                                Remarks:
                              </span>{" "}
                              {subgroup.remarks}
                            </p>
                          )}
                          <div className="mt-5 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:flex-wrap">
                            {(subgroup.creatorId === profile.id ||
                              subgroup.request?.status === "accepted") && (
                              <AppButton
                                onClick={() => setChatTeam(subgroup)}
                                label={`Open team chat for ${subgroup.teamName}`}
                                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-dark focus-visible:ring-2 focus-visible:ring-brand"
                              >
                                <Icon name="users" className="size-4" />
                                Team chat
                              </AppButton>
                            )}
                            <AppButton
                              onClick={() => void toggleSavedSubgroup(subgroup)}
                              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold ${
                                savedFinderSubgroups.some(
                                  (savedSubgroup) =>
                                    savedSubgroup.id === subgroup.id,
                                )
                                  ? "bg-brand-soft text-brand"
                                  : "bg-surface text-ink hover:text-brand"
                              }`}
                            >
                              <Icon name="bookmark" className="size-4" />{" "}
                              {savedFinderSubgroups.some(
                                (savedSubgroup) =>
                                  savedSubgroup.id === subgroup.id,
                              )
                                ? "Saved"
                                : "Save team"}
                            </AppButton>
                            {subgroup.creatorId === profile.id ? (
                              <div className="flex flex-1 gap-2">
                                <AppButton
                                  onClick={() => {
                                    const nextName = window.prompt(
                                      "Team name",
                                      subgroup.teamName,
                                    )
                                    if (!nextName) return
                                    const nextRequirements = window.prompt(
                                      "Requirements",
                                      subgroup.requirements,
                                    )
                                    if (!nextRequirements) return
                                    const nextSize = Number(
                                      window.prompt(
                                        "Team size",
                                        String(subgroup.size),
                                      ),
                                    )
                                    if (!Number.isInteger(nextSize)) return
                                    const nextRemarks = window.prompt(
                                      "Remarks",
                                      subgroup.remarks,
                                    )
                                    if (nextRemarks === null) return
                                    void updateGroupFinderSubgroup(
                                      subgroup.id,
                                      {
                                        teamName: nextName,
                                        requirements: nextRequirements,
                                        size: nextSize,
                                        remarks: nextRemarks,
                                      },
                                    ).then(() =>
                                      setFinderSubgroups((teams) =>
                                        teams.map((team) =>
                                          team.id === subgroup.id
                                            ? {
                                                ...team,
                                                teamName: nextName,
                                                requirements: nextRequirements,
                                                size: nextSize,
                                                remarks: nextRemarks,
                                              }
                                            : team,
                                        ),
                                      ),
                                    )
                                  }}
                                  className="flex-1 rounded-xl bg-surface px-3 py-3 text-xs font-bold text-brand"
                                >
                                  Edit
                                </AppButton>
                                <AppButton
                                  onClick={() => {
                                    if (
                                      !window.confirm(
                                        `Delete "${subgroup.teamName}"?`,
                                      )
                                    )
                                      return
                                    void deleteGroupFinderSubgroup(
                                      subgroup.id,
                                    ).then(() =>
                                      setFinderSubgroups((teams) =>
                                        teams.filter(
                                          (team) => team.id !== subgroup.id,
                                        ),
                                      ),
                                    )
                                  }}
                                  className="flex-1 rounded-xl bg-rose-50 px-3 py-3 text-xs font-bold text-rose-600"
                                >
                                  Delete
                                </AppButton>
                              </div>
                            ) : subgroup.request?.status === "pending" ? (
                              <AppButton
                                onClick={() => void cancelJoinRequest(subgroup)}
                                className="flex flex-1 items-center justify-center rounded-xl bg-rose-50 px-4 py-3 text-xs font-bold text-rose-600"
                              >
                                Cancel request
                              </AppButton>
                            ) : subgroup.request?.status === "accepted" ? (
                              <span className="flex flex-1 items-center justify-center rounded-xl bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-700">
                                Team member
                              </span>
                            ) : (subgroup.memberCount ?? 1) >= subgroup.size ? (
                              <span className="flex flex-1 items-center justify-center rounded-xl bg-surface px-4 py-3 text-xs font-bold text-muted">
                                Team full
                              </span>
                            ) : (
                              <AppButton
                                onClick={() => void sendJoinRequest(subgroup)}
                                disabled={
                                  sendingJoinRequestId === subgroup.id ||
                                  requestedSubgroupIds.has(subgroup.id)
                                }
                                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-xs font-bold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                <Icon name="users" className="size-4" />
                                {requestedSubgroupIds.has(subgroup.id)
                                  ? "Request sent"
                                  : sendingJoinRequestId === subgroup.id
                                    ? "Sending..."
                                    : "Request to join"}
                              </AppButton>
                            )}
                          </div>
                        </article>
                      ))
                    ) : (
                      <div className="rounded-2xl border border-dashed border-line bg-panel px-6 py-12 text-center">
                        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
                          <Icon name="users" />
                        </div>
                        <h3 className="mt-4 text-sm font-extrabold text-navy">
                          No teams created yet
                        </h3>
                        <p className="mt-2 text-xs text-muted">
                          Create the first team in {selectedFinderGroup}.
                        </p>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div>
                      <h2 className="text-lg font-extrabold text-navy">
                        Groups looking for members
                      </h2>
                      <p className="mt-1 text-sm text-muted">
                        Open a group to browse teams or create your own
                        subgroup.
                      </p>
                    </div>
                    <span className="rounded-full bg-brand-soft px-3 py-2 text-xs font-bold text-brand">
                      Student access
                    </span>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {[
                      [
                        "IG",
                        "Ideate Group",
                        "Ideas & innovation",
                        "Open to all students",
                        "Connect with creative students to brainstorm, validate, and develop promising new ideas.",
                        "bg-amber-100 text-amber-700",
                      ],
                      [
                        "HG",
                        "Hackathon Group",
                        "Build & compete",
                        "Open to all branches",
                        "Form a multidisciplinary team to prepare projects for upcoming campus and national hackathons.",
                        "bg-violet-100 text-violet-700",
                      ],
                      [
                        "PG",
                        "Project Group",
                        "Create & collaborate",
                        "Open to all skills",
                        "Meet students who want to plan, build, and showcase collaborative technical or creative projects.",
                        "bg-emerald-100 text-emerald-700",
                      ],
                      [
                        "SG",
                        "Study Group",
                        "Learn together",
                        "Open to all years",
                        "Find classmates for focused study sessions, exam preparation, and peer learning.",
                        "bg-sky-100 text-sky-700",
                      ],
                    ].map(
                      ([
                        initials,
                        name,
                        category,
                        audience,
                        description,
                        color,
                      ]) => (
                        <article
                          key={name}
                          className="flex flex-col rounded-2xl border border-line bg-panel p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md"
                        >
                          <div
                            className={`grid size-11 place-items-center rounded-xl text-xs font-extrabold ${color}`}
                          >
                            {initials}
                          </div>
                          <p className="mt-5 text-[10px] font-bold uppercase tracking-wider text-brand">
                            {category}
                          </p>
                          <h2 className="mt-1 text-base font-extrabold text-navy">
                            {name}
                          </h2>
                          <p className="mt-1 text-[11px] font-semibold text-muted">
                            {audience}
                          </p>
                          <p className="mt-3 flex-1 text-xs leading-relaxed text-muted">
                            {description}
                          </p>
                          <AppButton
                            onClick={() => void openFinderGroup(name)}
                            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-surface py-3 text-xs font-bold text-ink hover:bg-brand hover:text-white"
                          >
                            Open group <Icon name="arrow" className="size-4" />
                          </AppButton>
                        </article>
                      ),
                    )}
                  </div>
                </>
              )}
            </section>
          )}

          {activeNav === "Saved" && (
            <section className="mb-8" aria-labelledby="saved-posts-title">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2
                  id="saved-posts-title"
                  className="text-lg font-extrabold text-navy"
                >
                  Saved posts
                </h2>
                <span className="rounded-full bg-brand-soft px-3 py-1.5 text-xs font-bold text-brand">
                  {postCount(savedVisiblePosts.length)}
                </span>
              </div>
              {savedPostsError && (
                <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-panel px-4 py-2">
                  <p role="alert" className="text-sm text-ink">
                    {savedPostsError}
                  </p>
                  <AppButton
                    className={messageAction}
                    onClick={() => setSavedPostsRetry((value) => value + 1)}
                  >
                    Retry
                  </AppButton>
                </div>
              )}
              {savedVisiblePosts.length > 0 ? (
                <div className="grid items-start gap-4 lg:grid-cols-2">
                  {savedVisiblePosts.map(renderPostCard)}
                </div>
              ) : !savedPostsError ? (
                <p
                  role="status"
                  className="rounded-2xl border border-line bg-panel p-4 text-sm text-muted"
                >
                  {savedPostsLoading
                    ? "Loading saved posts…"
                    : "Posts you save will appear here."}
                </p>
              ) : null}
            </section>
          )}

          {activeNav === "Saved" &&
            role === "student" &&
            (savedFinderSubgroups.length > 0 ? (
              <section>
                <div className="mb-5">
                  <h2 className="text-lg font-extrabold text-navy">
                    Saved teams
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    Teams you saved from Group Finder.
                  </p>
                </div>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {savedFinderSubgroups.map((subgroup) => (
                    <article
                      key={subgroup.id}
                      className="rounded-2xl border border-line bg-panel p-5 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-brand">
                            {subgroup.parentGroup}
                          </p>
                          <h3 className="mt-1 text-base font-extrabold text-navy">
                            {subgroup.teamName}
                          </h3>
                          <p className="mt-1 text-xs font-semibold text-muted">
                            Led by {subgroup.teamLeadName}
                          </p>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">
                          Size {subgroup.size}
                        </span>
                      </div>
                      <p className="mt-4 line-clamp-3 text-xs leading-relaxed text-muted">
                        {subgroup.requirements}
                      </p>
                      <div className="mt-5 flex gap-2">
                        <AppButton
                          onClick={() => void toggleSavedSubgroup(subgroup)}
                          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-soft px-4 py-3 text-xs font-bold text-brand"
                        >
                          <Icon name="bookmark" className="size-4" /> Remove
                        </AppButton>
                        <AppButton
                          onClick={() => {
                            setActiveNav("Group Finder")
                            void openFinderGroup(subgroup.parentGroup)
                          }}
                          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-xs font-bold text-white hover:bg-brand-dark"
                        >
                          Open <Icon name="arrow" className="size-4" />
                        </AppButton>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ) : (
              <section className="rounded-3xl border border-dashed border-line bg-panel px-6 py-16 text-center">
                <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand">
                  <Icon name="bookmark" className="size-6" />
                </div>
                <h2 className="mt-5 text-lg font-extrabold text-navy">
                  No saved teams yet
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                  Teams you save from Group Finder will appear here.
                </p>
                <AppButton
                  onClick={() => navigateToSection("Group Finder")}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark"
                >
                  Browse groups <Icon name="arrow" className="size-4" />
                </AppButton>
              </section>
            ))}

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
                          {uploadingProfileAsset === "photo"
                            ? "Uploading..."
                            : "Change photo"}
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp"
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
                            : (profile.club ?? "No club assigned")}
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

              {role === "student" &&
                profileError &&
                activeProfileSection !== "Settings" && (
                  <p
                    role="alert"
                    aria-live="assertive"
                    className="rounded-2xl bg-rose-50 px-4 py-3 text-xs font-bold text-rose-600"
                  >
                    {profileError}
                  </p>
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
                      {profile.linkedinUrl &&
                      safeExternalUrl(profile.linkedinUrl) ? (
                        <a
                          href={safeExternalUrl(profile.linkedinUrl)}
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
                      {profile.githubUrl &&
                      safeExternalUrl(profile.githubUrl) ? (
                        <a
                          href={safeExternalUrl(profile.githubUrl)}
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
                    {
                      id: "technical-skills",
                      title: "Technical skills",
                      description:
                        "Add tools, languages, and technologies you work with.",
                      items: profile.technicalSkills ?? [],
                    },
                    {
                      id: "interests",
                      title: "Interests",
                      description:
                        "Share topics and activities that keep you curious.",
                      items: profile.interests ?? [],
                    },
                    {
                      id: "domains",
                      title: "Domains",
                      description:
                        "Highlight the fields where you want to learn or contribute.",
                      items: profile.domains ?? [],
                    },
                  ].map(({ id, title, description, items }) => (
                    <article
                      key={id}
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
                      <ProfileTagList
                        items={items as string[]}
                        empty="Not added yet"
                      />
                    </article>
                  ))}
                  <AppButton
                    onClick={() => openProfileEditor("Skills")}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark md:col-span-3 md:justify-self-start"
                  >
                    <Icon name="edit" className="size-4" /> Edit skills and
                    interests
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
                  {(profile.currentProjects?.length ?? 0) +
                    (profile.pastProjects?.length ?? 0) >
                  0 ? (
                    <div className="mt-7 grid gap-4 sm:grid-cols-2">
                      {[
                        ...(profile.currentProjects ?? []).map((title) => ({
                          title,
                          status: "Current",
                          teammates: (profile.teammateProjects ?? []).includes(
                            title,
                          ),
                        })),
                        ...(profile.pastProjects ?? []).map((title) => ({
                          title,
                          status: "Past",
                          teammates: false,
                        })),
                      ].map((project) => (
                        <article
                          key={`${project.status}-${project.title}`}
                          className="rounded-2xl border border-line bg-surface p-5"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-panel px-3 py-1 text-[10px] font-bold text-brand shadow-sm">
                              {project.status}
                            </span>
                            {project.teammates && (
                              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">
                                Looking for teammates
                              </span>
                            )}
                          </div>
                          <h4 className="mt-4 text-sm font-extrabold text-navy">
                            {project.title}
                          </h4>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-7 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center">
                      <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-panel text-brand shadow-sm">
                        <Icon name="bookmark" />
                      </div>
                      <h4 className="mt-4 text-sm font-extrabold text-navy">
                        No projects added yet
                      </h4>
                      <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-muted">
                        Showcase current work, completed projects, and
                        opportunities that need teammates.
                      </p>
                    </div>
                  )}
                  <AppButton
                    onClick={() => openProfileEditor("Projects")}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark"
                  >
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
                          onClick={() =>
                            profile.resumeUrl &&
                            window.open(
                              profile.resumeUrl,
                              "_blank",
                              "noopener,noreferrer",
                            )
                          }
                          className="rounded-xl border border-line bg-panel px-4 py-2.5 text-xs font-bold text-ink hover:text-brand"
                        >
                          Preview
                        </AppButton>
                        <label className="cursor-pointer rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-dark">
                          {uploadingProfileAsset === "resume"
                            ? "Uploading..."
                            : "Replace"}
                          <input
                            type="file"
                            accept=".pdf,.docx"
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
                        {uploadingProfileAsset === "resume"
                          ? "Uploading resume..."
                          : "Upload your resume"}
                      </span>
                      <span className="mt-2 text-xs text-muted">
                        PDF or DOCX
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.docx"
                        className="sr-only"
                        onChange={(event) =>
                          chooseResume(event.target.files?.[0])
                        }
                      />
                    </label>
                  )}
                  <p className="mt-4 text-xs leading-relaxed text-muted">
                    Your resume is stored privately and opened through a
                    temporary secure preview link.
                  </p>
                </div>
              )}

              {role === "student" &&
                activeProfileSection === "Achievements" && (
                  <div className="grid gap-5 md:grid-cols-3">
                    {[
                      {
                        id: "hackathons",
                        title: "Hackathons",
                        description:
                          "Record participation, finalist positions, and winning builds.",
                        items: profile.hackathons ?? [],
                      },
                      {
                        id: "certifications",
                        title: "Certifications",
                        description:
                          "Keep professional and course credentials together.",
                        items: profile.certifications ?? [],
                      },
                      {
                        id: "awards",
                        title: "Awards",
                        description:
                          "Celebrate academic, club, sports, and community recognition.",
                        items: profile.awards ?? [],
                      },
                    ].map(({ id, title, description, items }) => (
                      <article
                        key={id}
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
                        <ProfileTagList
                          items={items as string[]}
                          empty="Not added yet"
                        />
                      </article>
                    ))}
                    <AppButton
                      onClick={() => openProfileEditor("Achievements")}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark md:col-span-3 md:justify-self-start"
                    >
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
                        <div
                          key={club}
                          className="rounded-2xl border border-line bg-surface p-5"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="grid size-10 place-items-center rounded-xl bg-panel text-brand shadow-sm">
                              <Icon name="users" />
                            </div>
                            {(profile.volunteerClubs ?? []).includes(club) && (
                              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">
                                Volunteer
                              </span>
                            )}
                          </div>
                          <h4 className="mt-4 text-sm font-extrabold text-navy">
                            {club}
                          </h4>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-7 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center">
                      <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-panel text-brand shadow-sm">
                        <Icon name="users" />
                      </div>
                      <h4 className="mt-4 text-sm font-extrabold text-navy">
                        No club memberships yet
                      </h4>
                      <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-muted">
                        Add clubs you belong to and mark the ones where you
                        volunteer.
                      </p>
                    </div>
                  )}
                  <div className="mt-5 flex flex-wrap gap-4">
                    <AppButton
                      onClick={() => openProfileEditor("My Clubs")}
                      className="inline-flex items-center gap-2 text-xs font-bold text-brand hover:underline"
                    >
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
                      {
                        id: "registered-events",
                        title: "Registered events",
                        description:
                          "Events you register for will appear here.",
                        items: profile.registeredEvents ?? [],
                      },
                      {
                        id: "attended-events",
                        title: "Attended events",
                        description:
                          "Your completed campus activities will build your history.",
                        items: profile.attendedEvents ?? [],
                      },
                    ].map(({ id, title, description, items }) => (
                      <div
                        key={id}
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
                        <ProfileTagList
                          items={items as string[]}
                          empty="No events added yet"
                        />
                      </div>
                    ))}
                  </div>
                  <AppButton
                    onClick={() => openProfileEditor("My Activity")}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark"
                  >
                    <Icon name="edit" className="size-4" /> Edit activity
                  </AppButton>
                  {profileSectionEditor("My Activity")}
                </div>
              )}

              {role === "student" && activeProfileSection === "Settings" && (
                <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
                  <div className="rounded-3xl border border-line bg-panel p-6 shadow-sm sm:p-8">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                      Settings
                    </p>
                    <h3 className="mt-1 text-xl font-extrabold text-navy">
                      Profile editing
                    </h3>
                    <p className="mt-5 text-sm leading-relaxed text-muted">
                      Edit each group of information directly inside its
                      respective profile section. Privacy and notification
                      preferences remain here in Settings.
                    </p>
                    <AppButton
                      onClick={() => openProfileEditor("Overview")}
                      className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark"
                    >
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
                          role="switch"
                          ariaChecked={profileNotifications}
                          onClick={() => {
                            const nextValue = !profileNotifications
                            setProfileNotifications(nextValue)
                            void persistProfile({
                              profileNotifications: nextValue,
                            })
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
                <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
                  <div className="min-w-0 rounded-3xl border border-line bg-panel p-4 shadow-sm sm:p-8">
                    <div className="grid gap-4 sm:grid-cols-2">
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
                    <section
                      aria-labelledby="profile-posts-title"
                      className="mt-6 border-t border-line pt-5"
                    >
                      <div className="mb-4 flex items-start justify-between gap-3">
                        <div>
                          <h2
                            id="profile-posts-title"
                            className="text-lg font-extrabold text-navy"
                          >
                            My Posts
                          </h2>
                          <p className="mt-1 text-sm text-muted">
                            Posts you’ve published on CampusConnect.
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-brand-soft px-3 py-1.5 text-xs font-bold text-brand">
                          {postCount(visibleProfilePosts.length)}
                        </span>
                      </div>
                      {visibleProfilePosts.length > 0 ? (
                        <div className="grid gap-3">
                          {visibleProfilePosts.map(renderPostCard)}
                        </div>
                      ) : (
                        <p className="rounded-2xl bg-surface px-4 py-4 text-sm text-muted">
                          {postLoadError
                            ? "Your posts couldn’t be loaded."
                            : profilePosts.length > 0
                              ? "None of your posts match this search."
                              : "You haven’t published any posts yet."}
                        </p>
                      )}
                    </section>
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
        <div
          role="status"
          aria-live="polite"
          className="motion-toast fixed bottom-6 right-6 z-50 flex max-w-sm items-center gap-3 rounded-2xl border border-emerald-200 bg-panel p-4 shadow-xl"
        >
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700">
            <Icon name="check" className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-navy">{publishedPost}</p>
            <p className="mt-0.5 text-xs text-muted">
              {publishedPost.includes("Profile")
                ? "Your updated details are now visible across CampusConnect."
                : publishedPost.includes("saved")
                  ? "Find it anytime in the Saved section."
                  : "Your campus audience can now view it."}
            </p>
          </div>
          <AppButton
            label="Dismiss confirmation"
            onClick={() => setPublishedPost("")}
            className="text-muted hover:text-ink"
          >
            <Icon name="close" className="size-4" />
          </AppButton>
        </div>
      )}

      {openedPost && (
        <EventFlyerDialog
          key={openedPost.id}
          post={openedPost}
          onClose={closeFlyerModal}
          bookmark={bookmarkFor(openedPost)}
          bookmarkError={saveErrors[openedPost.id]}
        />
      )}

      {role === "student" && chatTeam && (
        <TeamConversation
          key={chatTeam.id}
          team={chatTeam}
          leader={chatTeam.creatorId === profile.id}
          onClose={() => setChatTeam(null)}
        />
      )}
      {role === "student" && subgroupModalOpen && selectedFinderGroup && (
        <div
          className="motion-overlay fixed inset-0 z-50 bg-panel"
          onClick={closeTeamModal}
        >
          <div
            ref={teamDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="team-dialog-title"
            tabIndex={-1}
            className="h-screen w-screen overflow-y-auto bg-panel"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-panel/95 px-6 py-5 backdrop-blur sm:px-10">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand">
                  {selectedFinderGroup}
                </p>
                <h2
                  id="team-dialog-title"
                  className="mt-1 text-2xl font-extrabold text-navy"
                >
                  Create a team
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  Add a subgroup inside the selected Group Finder category.
                </p>
              </div>
              <AppButton
                label="Close team creator"
                onClick={closeTeamModal}
                className="rounded-lg p-2 text-muted hover:bg-surface"
              >
                <Icon name="close" />
              </AppButton>
            </div>
            <form
              onSubmit={submitFinderSubgroup}
              className="mx-auto max-w-4xl p-6 sm:p-10"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-ink">
                    Team name
                  </span>
                  <input
                    required
                    maxLength={100}
                    value={teamName}
                    onChange={(event) => setTeamName(event.target.value)}
                    placeholder="Enter a team name"
                    className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-ink">
                    Team lead name
                  </span>
                  <input
                    readOnly
                    value={profile.name}
                    className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted outline-none"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-2 block text-xs font-bold text-ink">
                    Requirements
                  </span>
                  <textarea
                    required
                    maxLength={1000}
                    rows={4}
                    value={teamRequirements}
                    onChange={(event) =>
                      setTeamRequirements(event.target.value)
                    }
                    placeholder="Skills, roles, or experience needed..."
                    className="w-full resize-y rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-ink">
                    Team size
                  </span>
                  <input
                    required
                    type="number"
                    min={2}
                    max={50}
                    value={teamSize}
                    onChange={(event) => setTeamSize(event.target.value)}
                    className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-ink">
                    Remarks{" "}
                    <span className="font-medium text-muted">(optional)</span>
                  </span>
                  <textarea
                    maxLength={1000}
                    rows={3}
                    value={teamRemarks}
                    onChange={(event) => setTeamRemarks(event.target.value)}
                    placeholder="Add any other details..."
                    className="w-full resize-y rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                  />
                </label>
              </div>
              {finderGroupError && (
                <p
                  role="alert"
                  aria-live="assertive"
                  className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600"
                >
                  {finderGroupError}
                </p>
              )}
              <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
                <AppButton
                  onClick={closeTeamModal}
                  className="rounded-xl px-5 py-3 text-xs font-bold text-muted hover:bg-surface"
                >
                  Cancel
                </AppButton>
                <AppButton
                  type="submit"
                  disabled={creatingSubgroup}
                  className="flex items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-xs font-bold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Icon name="plus" className="size-4" />{" "}
                  {creatingSubgroup ? "Creating team..." : "Create team"}
                </AppButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {postComposerOpen && (
        <div
          className="motion-overlay fixed inset-0 z-50 grid place-items-center bg-strong/60 p-5 backdrop-blur-sm"
          onClick={closePostModal}
        >
          <div
            ref={postDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="post-dialog-title"
            tabIndex={-1}
            className="motion-dialog max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-panel p-7 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand">
                  {editingPostId
                    ? "Revise and republish"
                    : "Create and publish"}
                </p>
                <h2
                  id="post-dialog-title"
                  className="mt-1 text-2xl font-extrabold text-navy"
                >
                  {editingPostId ? "Edit post" : "Create a post"}
                </h2>
              </div>
              <AppButton
                label="Close dialog"
                onClick={closePostModal}
                className="rounded-lg p-2 text-muted hover:bg-surface"
              >
                <Icon name="close" />
              </AppButton>
            </div>
            <form className="mt-7 space-y-5" onSubmit={publishPost}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="mb-2 block text-xs font-bold text-ink">
                    Post title{" "}
                    <span className="font-medium text-muted">(optional)</span>
                  </span>
                  <input
                    value={postTitle}
                    onChange={(event) => setPostTitle(event.target.value)}
                    type="text"
                    placeholder="Enter a post title"
                    className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                  />
                </label>
                {role === "student" ? (
                  <div>
                    <p className="mb-2 text-sm font-bold text-ink">Section</p>
                    <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm font-semibold text-ink">
                      Sports
                    </p>
                  </div>
                ) : role === "volunteer" ? (
                  <div>
                    <p className="mb-2 text-sm font-bold text-ink">
                      Assigned club
                    </p>
                    <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm font-semibold text-ink">
                      {club || "No club assigned"}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      Your account administrator sets this club.
                    </p>
                  </div>
                ) : (
                  <MultiSelect
                    label="Sections (optional — auto-detected)"
                    options={facultySections}
                    selected={selectedFacultySections}
                    onChange={setPostSections}
                    allLabel="Auto-detect sections"
                  />
                )}
                {showBeyondCategory && (
                  <label className="block">
                    <span className="mb-2 block text-sm font-bold text-ink">
                      Category: {draftCategory || "Other"}
                    </span>
                    <select
                      value={categoryOverride}
                      onChange={(event) =>
                        setCategoryOverride(
                          event.target.value as BeyondCategory | "",
                        )
                      }
                      className="min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      <option value="">
                        Auto-detect: {detectedBeyond || "Other"}
                      </option>
                      {beyondCategories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-ink">
                    Event date{" "}
                    <span className="font-medium text-muted">(optional)</span>
                  </span>
                  <input
                    value={postEventDate}
                    aria-describedby="event-date-help"
                    onChange={(event) => setPostEventDate(event.target.value)}
                    type="date"
                    className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none transition focus:border-brand focus:bg-panel focus:ring-4 focus:ring-brand-soft"
                  />
                  <span
                    id="event-date-help"
                    role="status"
                    className="mt-1 block text-sm text-muted"
                  >
                    {dateHint}
                  </span>
                </label>
                <div className="rounded-2xl border border-line bg-surface p-4 sm:col-span-2">
                  <div className="mb-4">
                    <p className="text-sm font-extrabold text-navy">
                      Student targeting
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Narrow this post to a specific student group, or leave
                      these unchanged to reach everyone.
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <MultiSelect
                      label="Year"
                      options={["1st year", "2nd year", "3rd year", "4th year"]}
                      selected={selectedYears}
                      onChange={setSelectedYears}
                      allLabel="All years"
                    />
                    <MultiSelect
                      label="Branch"
                      options={[
                        "CSE",
                        "CSM",
                        "ECE",
                        "EEE",
                        "CIVIL",
                        "MECHANICAL",
                      ]}
                      selected={selectedBranches}
                      onChange={setSelectedBranches}
                      allLabel="All branches"
                    />
                    <MultiSelect
                      label="Class section"
                      options={["A", "B", "C", "D", "E"]}
                      selected={selectedClassSections}
                      onChange={setSelectedClassSections}
                      allLabel="All sections"
                    />
                  </div>
                </div>
                <label className="block sm:col-span-2">
                  <span className="mb-2 block text-xs font-bold text-ink">
                    Description{" "}
                    <span className="font-medium text-muted">(optional)</span>
                  </span>
                  <textarea
                    value={postDescription}
                    onChange={(event) => setPostDescription(event.target.value)}
                    rows={9}
                    aria-describedby="post-format-help"
                    placeholder="Add all the important details your audience needs..."
                    className="min-h-56 w-full resize-y rounded-xl border border-line bg-surface px-4 py-3 text-base leading-[1.6] text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  />
                  <span
                    id="post-format-help"
                    className="mt-1 block text-sm text-muted"
                  >
                    Use *bold*, _italic_, and ~strikethrough~ on a single line.
                    Put the registration link last.
                  </span>
                </label>
              </div>

              <div>
                <p className="mb-2 text-xs font-bold text-ink">
                  Attachments{" "}
                  <span className="font-medium text-muted">(optional)</span>
                </p>
                <label className="flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed border-line bg-surface px-6 py-8 text-center transition hover:border-brand hover:bg-brand-soft">
                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.docx,.pptx"
                    className="hidden"
                    onChange={(event) =>
                      setAttachments(Array.from(event.target.files ?? []))
                    }
                  />
                  <div className="grid size-11 place-items-center rounded-xl bg-panel text-brand shadow-sm">
                    <Icon name="upload" />
                  </div>
                  <span className="mt-3 text-sm font-extrabold text-navy">
                    Upload photos, PDFs, or files
                  </span>
                  <span className="mt-1 text-xs text-muted">
                    Select multiple images, documents, presentations, or other
                    attachments
                  </span>
                </label>
                {attachments.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {attachments.map((file, index) => (
                      <div
                        key={`${file.name}-${index}`}
                        className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5"
                      >
                        <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                          <Icon name="upload" className="size-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-ink">
                            {file.name}
                          </p>
                          <p className="mt-0.5 text-[10px] text-muted">
                            {file.size < 1024 * 1024
                              ? `${Math.max(1, Math.round(file.size / 1024))} KB`
                              : `${(file.size / (1024 * 1024)).toFixed(1)} MB`}
                          </p>
                        </div>
                        <AppButton
                          label={`Remove ${file.name}`}
                          onClick={() =>
                            setAttachments((current) =>
                              current.filter(
                                (_, itemIndex) => itemIndex !== index,
                              ),
                            )
                          }
                          className="rounded-lg p-1.5 text-muted hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Icon name="close" className="size-4" />
                        </AppButton>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <PostDraftPreview post={draftPost} poster={draftPoster} />

              <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-between">
                <AppButton
                  onClick={closePostModal}
                  className="rounded-xl px-5 py-3 text-xs font-bold text-muted hover:bg-surface"
                >
                  Cancel
                </AppButton>
                <AppButton
                  type="submit"
                  disabled={savingPost || readingDate}
                  className="flex items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-xs font-bold text-white shadow-sm hover:bg-brand-dark"
                >
                  {readingDate
                    ? "Checking poster…"
                    : savingPost
                      ? "Saving..."
                      : editingPostId
                        ? "Save changes"
                        : "Publish post"}{" "}
                  <Icon name="arrow" className="size-4" />
                </AppButton>
              </div>
              {composerError && (
                <p
                  role="alert"
                  aria-live="assertive"
                  className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600"
                >
                  {composerError}
                </p>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
