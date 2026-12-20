import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
export async function requireStaff(allowed: ("admin" | "editor")[] = ["admin", "editor"]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/staff/login");
  // The user is already verified by getUser(); the profile is read with the
  // service role so a missing/legacy RLS policy cannot silently lock staff out.
  // Prefer the service role (bypasses RLS); fall back to the user's own session
  // if the key is not configured, so a missing env var does not lock staff out.
  const reader = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase;
  const { data: row, error } = await reader.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (error) redirect("/staff/login?e=db&m=" + encodeURIComponent(error.message.slice(0, 160)));
  // Works with both the new schema (display_name) and the legacy one (full_name).
  const profile = row ? { role: String(row.role ?? ""), display_name: (row.display_name ?? row.full_name ?? null) as string | null } : null;
  if (!profile) redirect("/staff/login?e=noprofile");
  if (!allowed.includes(profile.role as "admin" | "editor")) redirect("/staff/login?e=role");
  return { supabase, user, profile };
}
