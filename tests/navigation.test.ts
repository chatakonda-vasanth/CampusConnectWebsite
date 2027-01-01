import assert from "node:assert/strict"
import test from "node:test"
import { createMemoryRouter } from "react-router"
import {
  getRecoveryToken,
  registerPath,
  resolvePage,
  sectionPaths,
  signInPath,
  subsectionPath,
} from "../src/routes.ts"

const clubs = ["Training and Placement Club", "English Club"]

test("dashboard sections resolve from their own URLs", () => {
  for (const [section, pathname] of Object.entries(sectionPaths)) {
    const page = resolvePage(pathname, "", "student", clubs)
    assert.equal(page.kind, "dashboard")
    assert.equal(page.route.section, section)
  }
  assert.deepEqual(
    resolvePage(subsectionPath("Clubs", clubs[0]), "", "student", clubs),
    {
      kind: "dashboard",
      route: { section: "Clubs", club: clubs[0], parent: sectionPaths.Clubs },
    },
  )
  assert.deepEqual(resolvePage("/clubs/not-a-club", "", "student", clubs), {
    kind: "redirect",
    to: "/",
  })
  assert.deepEqual(resolvePage("/unknown", "", "student", clubs), {
    kind: "redirect",
    to: "/",
  })
})

test("protected URLs preserve sign-in and role restrictions", () => {
  for (const pathname of Object.values(sectionPaths)) {
    assert.deepEqual(resolvePage(pathname, "", undefined, clubs), {
      kind: "redirect",
      to: signInPath,
    })
  }
  for (const [pathname, role] of [
    [sectionPaths.Official, "volunteer"],
    [subsectionPath("Beyond Campus", "Workshops"), "volunteer"],
    [sectionPaths.Sports, "faculty"],
    [subsectionPath("Group Finder", "Study Group"), "volunteer"],
  ] as const) {
    assert.deepEqual(resolvePage(pathname, "", role, clubs), {
      kind: "redirect",
      to: "/",
    })
  }
  assert.equal(resolvePage("/official", "", "faculty", clubs).kind, "dashboard")
  assert.equal(resolvePage("/clubs", "", "volunteer", clubs).kind, "dashboard")
})

test("password-reset fragments take priority over all route redirects", () => {
  const hash = "#access_token=example%2Bvalue&type=recovery"
  assert.equal(getRecoveryToken(hash), "example+value")
  for (const path of ["/", signInPath, registerPath, "/unknown"]) {
    for (const role of [undefined, "student"] as const) {
      assert.deepEqual(resolvePage(path, hash, role, clubs), {
        kind: "auth",
        mode: "login",
      })
    }
  }
  assert.equal(getRecoveryToken("#not-a-reset"), "")
})

test("finishing password reset replaces the token-bearing history entry", async () => {
  const router = createMemoryRouter([{ path: "*" }], {
    initialEntries: [registerPath, "/#access_token=example"],
  })
  await router.navigate(signInPath, { replace: true })
  await router.navigate(-1)
  assert.equal(router.state.location.pathname, registerPath)
  await router.navigate(1)
  assert.equal(router.state.location.pathname, signInPath)
  assert.equal(router.state.location.hash, "")
  router.dispose()
})

test("back and forward resolve route views from history, including subsections", async () => {
  const router = createMemoryRouter([{ path: "*" }], {
    initialEntries: [signInPath],
  })
  const page = (role?: "student") =>
    resolvePage(
      router.state.location.pathname,
      router.state.location.hash,
      role,
      clubs,
    )
  await router.navigate(registerPath)
  assert.deepEqual(page(), { kind: "auth", mode: "register" })
  await router.navigate(-1)
  assert.deepEqual(page(), { kind: "auth", mode: "login" })
  await router.navigate(1)
  assert.deepEqual(page(), { kind: "auth", mode: "register" })

  await router.navigate(sectionPaths["Beyond Campus"])
  await router.navigate(subsectionPath("Beyond Campus", "Workshops"))
  const workshopPage = page("student")
  assert.equal(workshopPage.kind, "dashboard")
  assert.equal(workshopPage.route.beyond, "Workshops")
  await router.navigate(-1)
  const parentPage = page("student")
  assert.equal(parentPage.kind, "dashboard")
  assert.equal(parentPage.route.beyond, undefined)
  await router.navigate(1)
  assert.deepEqual(page("student"), workshopPage)
  router.dispose()
})
