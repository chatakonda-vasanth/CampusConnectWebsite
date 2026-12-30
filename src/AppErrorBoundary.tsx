import { Component, type ReactNode } from "react"
import { reportFrontendError } from "./tracking"

type Props = { children: ReactNode }
type State = { failed: boolean }

export default class AppErrorBoundary extends Component<Props, State> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error) {
    reportFrontendError(error)
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <main className="grid min-h-dvh place-items-center bg-surface p-6">
        <section className="w-full max-w-md rounded-3xl border border-line bg-panel p-6 text-center shadow-sm sm:p-8">
          <div role="alert">
            <h1 className="text-2xl font-extrabold text-navy">
              Something went wrong
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Vidya Milan couldn’t load this screen. Try reloading.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 min-h-11 rounded-xl bg-indigo-700 px-6 text-sm font-bold text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Reload
          </button>
        </section>
      </main>
    )
  }
}
