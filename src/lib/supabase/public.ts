import { createClient as createSupabaseClient } from "@supabase/supabase-js";
/** Anonymous, cookie-less client for public pages. Because it never reads
 * cookies(), pages using it can be statically rendered and cached (ISR)
 * instead of hitting Supabase on every navigation. */
export function createPublicClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}
