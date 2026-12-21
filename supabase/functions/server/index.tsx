import { createClient } from "jsr:@supabase/supabase-js@2.49.8"
import { createApp } from "./app.ts"
import * as kv from "./kv_store.tsx"

const admin = () =>
  createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  )
const publicClient = () =>
  createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
  )
const realDeps = { kv, admin, publicClient, env: Deno.env }

Deno.serve(createApp(realDeps).fetch)
