import { matchRoutes } from "react-router"
import {
  beyondCategories,
  type BeyondCategory,
} from "../supabase/functions/server/beyondCategory.ts"
import type { PortalRole } from "./api"

export const signInPath = "/sign-in"
export const registerPath = "/register"

export const sectionPaths = {
  All: "/",
  Official: "/official",
  Clubs: "/clubs",
  Sports: "/clubs/sports",
  "Beyond Campus": "/beyond-campus",
  "Group Finder": "/group-finder",
  Saved: "/saved",
  "My Profile": "/my-profile",
} as const

type Section = keyof typeof sectionPaths
type NestedSection = "Clubs" | "Beyond Campus" | "Group Finder"
export type BeyondSelection = BeyondCategory | "Other"

export type DashboardRoute = {
  section: Section
  club?: string
  beyond?: BeyondSelection
  group?: string
  parent?: string
}

const groupNames = [
  "Ideate Group",
  "Hackathon Group",
  "Project Group",
  "Study Group",
]
const categoryNames: readonly BeyondSelection[] = [...beyondCategories, "Other"]
const nestedSections = ["Clubs", "Beyond Campus", "Group Finder"] as const
const authRoutes = [
  { path: signInPath, handle: "login" as const },
  { path: registerPath, handle: "register" as const },
]
const dashboardRoutes = [
  ...Object.entries(sectionPaths).map(([section, path]) => ({
    path,
    handle: { section: section as Section, nested: false },
  })),
  ...nestedSections.map((section) => ({
    path: `${sectionPaths[section]}/:name`,
    handle: { section, nested: true },
  })),
]

export function sectionPath(section: string) {
  const match = Object.entries(sectionPaths).find(([name]) => name === section)
  return match?.[1] ?? sectionPaths.All
}

export function subsectionPath(section: NestedSection, name: string) {
  return `${sectionPaths[section]}/${encodeURIComponent(name)}`
}

export function getRecoveryToken(hash: string) {
  return new URLSearchParams(hash.slice(1)).get("access_token") ?? ""
}

function dashboardRoute(pathname: string, clubNames: readonly string[]) {
  const match = matchRoutes(dashboardRoutes, pathname)?.at(-1)
  if (!match) return null
  const { section, nested } = match.route.handle
  const { name } = match.params
  if (!nested) {
    return {
      section,
      parent: section === "Sports" ? sectionPaths.Clubs : undefined,
    }
  }
  if (section === "Clubs" && name && clubNames.includes(name))
    return { section, club: name, parent: sectionPaths.Clubs }
  if (section === "Group Finder" && name && groupNames.includes(name))
    return { section, group: name, parent: sectionPaths["Group Finder"] }
  const beyond = categoryNames.find((category) => category === name)
  if (section === "Beyond Campus" && beyond)
    return { section, beyond, parent: sectionPaths["Beyond Campus"] }
  return null
}

type AuthPage = {
  kind: "auth"
  mode: "login" | "register"
}
type DashboardPage = {
  kind: "dashboard"
  route: DashboardRoute
}
type RedirectPage = {
  kind: "redirect"
  to: string
}
type Page = AuthPage | DashboardPage | RedirectPage

export function resolvePage(
  pathname: string,
  hash: string,
  role: PortalRole | undefined,
  clubNames: readonly string[],
): Page {
  if (getRecoveryToken(hash)) return { kind: "auth", mode: "login" }
  const authMode = matchRoutes(authRoutes, pathname)?.at(-1)?.route.handle
  if (authMode) {
    return role
      ? { kind: "redirect", to: sectionPaths.All }
      : { kind: "auth", mode: authMode }
  }
  const route = dashboardRoute(pathname, clubNames)
  if (!route) return { kind: "redirect", to: sectionPaths.All }
  if (!role) return { kind: "redirect", to: signInPath }
  if (
    ((route.section === "Sports" || route.section === "Group Finder") &&
      role !== "student") ||
    ((route.section === "Official" || route.section === "Beyond Campus") &&
      role === "volunteer")
  ) {
    return { kind: "redirect", to: sectionPaths.All }
  }
  return { kind: "dashboard", route }
}
