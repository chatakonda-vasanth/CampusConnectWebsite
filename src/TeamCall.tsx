import { useEffect, useRef, useState } from "react"
import { AppButton } from "./App"
import {
  ApiError,
  endTeamCall,
  getTeamCall,
  joinTeamCall,
  type TeamCallConnection,
  type TeamCallMode,
} from "./api"

function CallIcon({ mode }: { mode: TeamCallMode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4"
    >
      {mode === "voice" ? (
        <path d="m6 3 4 4-2 3a13 13 0 0 0 6 6l3-2 4 4-2 3C10 22 2 14 3 5l3-2Z" />
      ) : (
        <>
          <rect x="3" y="6" width="13" height="12" rx="2" />
          <path d="m16 10 5-3v10l-5-3" />
        </>
      )}
    </svg>
  )
}

function CallFrame({
  connection,
  onLeave,
}: {
  connection: TeamCallConnection
  onLeave: () => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const onLeaveRef = useRef(onLeave)
  onLeaveRef.current = onLeave
  const [message, setMessage] = useState("Connecting to the call…")

  useEffect(() => {
    container.current?.parentElement?.querySelector("button")?.focus()
    let disposed = false
    let destroy: (() => Promise<void>) | undefined
    async function join() {
      try {
        const { default: DailyIframe } = await import("@daily-co/daily-js")
        if (disposed || !container.current) return
        const frame = DailyIframe.createFrame(container.current, {
          showLeaveButton: true,
          iframeStyle: {
            width: "100%",
            height: "100%",
            border: "0",
          },
        })
        frame.iframe()?.setAttribute("title", "Team call controls")
        destroy = () => frame.destroy()
        frame.on("left-meeting", () => {
          if (!disposed) onLeaveRef.current()
        })
        frame.on("camera-error", () => {
          if (!disposed) {
            setMessage("Camera and microphone need your permission.")
          }
        })
        await frame.join({
          url: connection.url,
          token: connection.token,
          startVideoOff: connection.mode === "voice",
        })
        if (!disposed) setMessage("")
      } catch {
        if (!disposed) {
          setMessage("Could not connect. Check your permissions and try again.")
        }
      }
    }
    void join()
    return () => {
      disposed = true
      if (destroy) void destroy().catch(() => undefined)
    }
  }, [connection])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
        <p className="text-sm font-semibold text-ink">
          {connection.mode === "voice" ? "Voice call" : "Video call"}
          {" · Calls aren’t recorded."}
        </p>
        <AppButton
          onClick={onLeave}
          className="min-h-11 rounded-xl border border-line bg-surface px-4 text-sm font-bold text-ink focus-visible:ring-2 focus-visible:ring-brand"
        >
          Leave
        </AppButton>
      </div>
      {message && (
        <p role="status" className="px-4 pb-2 text-sm text-muted">
          {message}
        </p>
      )}
      <div
        ref={container}
        className="min-h-0 flex-1 overflow-hidden bg-strong"
      />
    </div>
  )
}

const callButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-panel px-3 text-sm font-bold text-ink focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60"

export default function TeamCall({
  teamId,
  leader,
  revision,
  onActiveChange,
}: {
  teamId: string
  leader: boolean
  revision: number
  onActiveChange: (active: boolean) => void
}) {
  type CallStatus = Awaited<ReturnType<typeof getTeamCall>>
  const [status, setStatus] = useState<CallStatus>()
  const [connection, setConnection] = useState<TeamCallConnection | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let current = true
    void getTeamCall(teamId)
      .then((data) => {
        if (!current) return
        setStatus(data)
        if (connection && data.call?.expiresAt !== connection.expiresAt) {
          setConnection(null)
          setError("The team call ended.")
        }
      })
      .catch((reason: unknown) => {
        if (!current) return
        if (reason instanceof ApiError && reason.status === 403) {
          setConnection(null)
          setStatus({ available: false, call: null })
        }
        setError("Couldn't check team calls. Try again in a moment.")
      })
    return () => {
      current = false
    }
  }, [teamId, revision, refresh, connection])

  useEffect(() => {
    onActiveChange(Boolean(connection))
  }, [connection, onActiveChange])

  async function join(mode?: TeamCallMode) {
    if (busy) return
    setBusy(true)
    setError("")
    try {
      setConnection(await joinTeamCall(teamId, mode))
    } catch (reason) {
      setError(
        reason instanceof ApiError
          ? reason.message
          : "Couldn't connect to the call. Try again.",
      )
      setRefresh((value) => value + 1)
    } finally {
      setBusy(false)
    }
  }

  async function end() {
    setBusy(true)
    setError("")
    try {
      await endTeamCall(teamId)
      setConnection(null)
      setRefresh((value) => value + 1)
    } catch {
      setError("Couldn't end the call. Try again.")
    } finally {
      setBusy(false)
    }
  }

  if (connection) {
    const leave = () => setConnection(null)
    return <CallFrame connection={connection} onLeave={leave} />
  }

  return (
    <section
      aria-label="Team calling"
      className="border-b border-line px-4 py-3"
    >
      {status?.call ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto text-sm font-bold text-ink">
            {status.call.mode === "voice" ? "Voice" : "Video"} call in progress
          </p>
          <AppButton
            onClick={() => void join()}
            disabled={busy}
            className={callButtonClass}
          >
            Join call
          </AppButton>
          {leader && (
            <AppButton
              onClick={() => void end()}
              disabled={busy}
              className={callButtonClass}
            >
              End for everyone
            </AppButton>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {(["voice", "video"] as const).map((mode) => (
            <AppButton
              key={mode}
              onClick={() => void join(mode)}
              disabled={busy || !status?.available}
              className={callButtonClass}
            >
              <CallIcon mode={mode} />
              {mode === "voice" ? "Voice call" : "Video call"}
            </AppButton>
          ))}
        </div>
      )}
      <p className="mt-2 text-sm text-muted">
        Camera and microphone need your permission. Calls aren’t recorded.
      </p>
      {status?.available === false && !error && (
        <p className="mt-1 text-sm text-muted">
          Team calling is not configured yet.
        </p>
      )}
      {busy && (
        <p role="status" className="mt-1 text-sm text-muted">
          One moment…
        </p>
      )}
      {error && (
        <p role="alert" className="mt-1 text-sm text-ink">
          {error}
        </p>
      )}
    </section>
  )
}
