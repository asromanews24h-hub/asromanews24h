import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
export async function requireStaff(allowed: ("admin" | "editor")[] = ["admin", "editor"]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/staff/login");
  // The user is already verified by getUser(); the profile is read with the
  // service role so a missing/legacy RLS policy cannot silently lock staff out.
  const { data: row } = await createAdminClient().from("profiles").select("*").eq("id", user.id).maybeSingle();
  // Works with both the new schema (display_name) and the legacy one (full_name).
  const profile = row ? { role: String(row.role ?? ""), display_name: (row.display_name ?? row.full_name ?? null) as string | null } : null;
  if (!profile) redirect("/staff/login?e=noprofile");
  if (!allowed.includes(profile.role as "admin" | "editor")) redirect("/staff/login?e=role");
  return { supabase, user, profile };
}
