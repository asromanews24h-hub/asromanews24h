"use client";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
/** Counts a view from the browser, so article pages can stay cached (ISR). */
export function ViewTracker({ postId }: { postId: string }) {
  useEffect(() => {
    void createClient().rpc("track_post_view", { post_uuid: postId });
  }, [postId]);
  return null;
}
