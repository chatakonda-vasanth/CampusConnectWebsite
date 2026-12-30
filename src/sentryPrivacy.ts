import type {
  Breadcrumb,
  ErrorEvent,
  EventHint,
  StackFrame,
} from "@sentry/react"

const errorTypes = new Set([
  "AggregateError",
  "DOMException",
  "Error",
  "EvalError",
  "RangeError",
  "ReferenceError",
  "SyntaxError",
  "TypeError",
  "URIError",
])

const appChunk =
  /^\/assets\/(?:index|Dashboard|TeamCall|daily-esm|rolldown-runtime|src|tracking)-[A-Za-z0-9_-]{8}\.js$/

function scrubFrame(frame: StackFrame): StackFrame | null {
  if (!frame.filename) return null
  try {
    const url = new URL(frame.filename, "https://app.invalid")
    if (!["http:", "https:"].includes(url.protocol)) return null
    if (!appChunk.test(url.pathname)) return null
    // Never keep the host, query, fragment, source snippets, or function text.
    return {
      filename: url.pathname,
      lineno: Number.isSafeInteger(frame.lineno) ? frame.lineno : undefined,
      colno: Number.isSafeInteger(frame.colno) ? frame.colno : undefined,
      in_app: true,
    }
  } catch {
    return null
  }
}

export function scrubSentryBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  if (crumb.category !== "navigation") return null
  return {
    category: "navigation",
    timestamp: Number.isFinite(crumb.timestamp) ? crumb.timestamp : undefined,
  }
}

export function scrubSentryEvent(
  event: ErrorEvent,
  hint?: EventHint,
): ErrorEvent {
  // Attachments are sent separately from the event in an envelope.
  if (hint) hint.attachments = []
  const values = event.exception?.values?.slice(-5).map((exception) => {
    const frames = exception.stacktrace?.frames
      ?.slice(-50)
      .map(scrubFrame)
      .filter((frame) => frame !== null)
    return {
      type: errorTypes.has(exception.type ?? "") ? exception.type : "Error",
      value: "Frontend error",
      ...(frames?.length ? { stacktrace: { frames } } : {}),
    }
  })
  const breadcrumbs = event.breadcrumbs
    ?.slice(-20)
    .map(scrubSentryBreadcrumb)
    .filter((crumb) => crumb !== null)
  // Rebuild rather than redact: arbitrary text can appear in any extra field.
  return {
    type: undefined,
    event_id: /^[a-f0-9]{32}$/i.test(event.event_id ?? "")
      ? event.event_id
      : undefined,
    timestamp: Number.isFinite(event.timestamp) ? event.timestamp : undefined,
    level: "error",
    platform: "javascript",
    environment: "production",
    ...(values?.length
      ? { exception: { values } }
      : { message: "Frontend error" }),
    ...(breadcrumbs?.length ? { breadcrumbs } : {}),
  }
}
