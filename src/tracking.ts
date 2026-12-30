import { scrubSentryBreadcrumb, scrubSentryEvent } from "./sentryPrivacy"

const client = __ENABLE_SENTRY__
  ? import("@sentry/react")
      .then((sentry) => {
        sentry.init({
          dsn: "https://9219da2fce86ec4f2e3d3d623a6f051a@o4512690987859968.ingest.us.sentry.io/4512690994413568",
          environment: "production",
          sendDefaultPii: false,
          sendClientReports: false,
          enableLogs: false,
          enhanceFetchErrorMessages: false,
          defaultIntegrations: false,
          integrations: [
            sentry.globalHandlersIntegration(),
            sentry.breadcrumbsIntegration({
              history: true,
              console: false,
              dom: false,
              fetch: false,
              xhr: false,
              sentry: false,
            }),
          ],
          transportOptions: {
            fetchOptions: {
              credentials: "omit",
              referrerPolicy: "no-referrer",
            },
          },
          beforeSend: scrubSentryEvent,
          beforeBreadcrumb: scrubSentryBreadcrumb,
        })
        return sentry
      })
      .catch(() => undefined)
  : undefined

export function reportFrontendError(error: unknown) {
  // Reporting is best effort; blocked scripts and network requests must not
  // affect the app or the error boundary.
  void client?.then((sentry) => sentry?.captureException(error)).catch(() => {})
}
