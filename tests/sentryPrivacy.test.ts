import assert from "node:assert/strict"
import test from "node:test"
import type { ErrorEvent, EventHint } from "@sentry/react"
import {
  scrubSentryBreadcrumb,
  scrubSentryEvent,
} from "../src/sentryPrivacy.ts"

const privateData = {
  email: "student@example.test",
  password: "test-password-value",
  token: "test-access-token",
  chat: "Private chat message",
  post: "Unpublished post text",
}
const privateText = Object.values(privateData).join(" ")
const resetUrl = `https://app.example.test/?email=${privateData.email}#access_token=${privateData.token}`
const timestamp = 1_700_000_000

test("Sentry reports keep only safe diagnostics and discard attachments", () => {
  const hint: EventHint = {
    attachments: [{ filename: "private.txt", data: privateText }],
  }
  const event: ErrorEvent = {
    type: undefined,
    event_id: "1234567890abcdef1234567890abcdef",
    timestamp,
    message: privateText,
    user: { email: privateData.email },
    request: {
      url: resetUrl,
      headers: { Authorization: `Bearer ${privateData.token}` },
      data: privateData,
    },
    logentry: { message: privateText },
    contexts: { custom: privateData },
    extra: { records: [privateData] },
    tags: { student: privateData.email },
    exception: {
      values: [
        {
          type: "TypeError",
          value: privateText,
          stacktrace: {
            frames: [
              {
                filename: `https://app.example.test/assets/index-aB01_xY2.js?password=${privateData.password}#access_token=${privateData.token}`,
                abs_path: resetUrl,
                function: privateData.chat,
                context_line: privateData.post,
                lineno: 12,
                colno: 34,
              },
              { filename: resetUrl, lineno: 10 },
              { filename: `https://app.example.test/${privateData.email}` },
            ],
          },
        },
        { type: privateData.email, value: privateText },
      ],
    },
    breadcrumbs: [
      { category: "console", message: privateText },
      { category: "navigation", data: { to: resetUrl }, timestamp },
    ],
  }

  assert.deepEqual(scrubSentryEvent(event, hint), {
    type: undefined,
    event_id: event.event_id,
    timestamp,
    level: "error",
    platform: "javascript",
    environment: "production",
    exception: {
      values: [
        {
          type: "TypeError",
          value: "Frontend error",
          stacktrace: {
            frames: [
              {
                filename: "/assets/index-aB01_xY2.js",
                lineno: 12,
                colno: 34,
                in_app: true,
              },
            ],
          },
        },
        { type: "Error", value: "Frontend error" },
      ],
    },
    breadcrumbs: [{ category: "navigation", timestamp }],
  })
  assert.deepEqual(hint.attachments, [])
})

test("Sentry breadcrumbs strip URLs and drop content breadcrumbs", () => {
  assert.deepEqual(
    scrubSentryBreadcrumb({
      category: "navigation",
      message: privateText,
      data: { from: resetUrl, to: resetUrl, ...privateData },
      timestamp,
    }),
    { category: "navigation", timestamp },
  )
  for (const category of ["console", "ui.input", "fetch", "xhr", "chat"]) {
    assert.equal(
      scrubSentryBreadcrumb({
        category,
        message: privateText,
        data: privateData,
      }),
      null,
    )
  }
})

test("Sentry events without an exception replace message text", () => {
  const event = scrubSentryEvent({
    type: undefined,
    message: `Private message at ${resetUrl}: ${privateText}`,
    event_id: privateData.token,
  })
  assert.equal(event.message, "Frontend error")
  assert.equal(event.event_id, undefined)
  assert.ok(!JSON.stringify(event).includes("access_token"))
})
