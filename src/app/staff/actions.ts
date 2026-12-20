"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";

const PostInput = z.object({
  title: z.string().min(5).max(180),
  excerpt: z.string().max(400).optional(),
  content: z.string().min(20),
  category_id: z.string().uuid().optional().or(z.literal("")),
  status: z.enum(["draft", "published", "scheduled"]),
  published_at: z.string().optional(),
  cover_image: z.string().url().optional().or(z.literal("")),
  is_breaking: z.string().optional(),
});

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 170);
}

function resolvePublishedAt(status: string, published_at?: string) {
  if (status === "published") {
    return published_at && published_at.length > 0
      ? new Date(published_at).toISOString()
      : new Date().toISOString();
  }
  if (status === "scheduled" && published_at) {
    return new Date(published_at).toISOString();
  }
  return null;
}

export async function savePost(formData: FormData) {
  const { supabase, user } = await requireStaff();
  const raw = Object.fromEntries(formData);
  // ImageUpload may put a file or a hidden field; prefer explicit cover_image URL
  const coverFromUpload = formData.get("cover_image_url");
  if (typeof coverFromUpload === "string" && coverFromUpload.startsWith("http")) {
    raw.cover_image = coverFromUpload;
  }
  const parsed = PostInput.safeParse(raw);
  if (!parsed.success) throw new Error("Dati articolo non validi.");
  const v = parsed.data;
  const slug = slugify(v.title) + "-" + Date.now().toString(36);

  const { error } = await supabase.from("posts").insert({
    title: v.title,
    slug,
    excerpt: v.excerpt || null,
    content: v.content,
    category_id: v.category_id || null,
    status: v.status,
    published_at: resolvePublishedAt(v.status, v.published_at),
    cover_image: v.cover_image || null,
    is_breaking: v.is_breaking === "true",
    author_id: user.id,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/");
  revalidatePath("/staff");
  revalidatePath("/giornale");
  redirect("/staff?created=1");
}

export async function updatePost(formData: FormData) {
  const { supabase } = await requireStaff();
  const id = String(formData.get("id") || "");
  if (!id) throw new Error("ID mancante");

  const raw = Object.fromEntries(formData);
  const coverFromUpload = formData.get("cover_image_url");
  if (typeof coverFromUpload === "string" && coverFromUpload.startsWith("http")) {
    raw.cover_image = coverFromUpload;
  }

  const parsed = PostInput.safeParse(raw);
  if (!parsed.success) throw new Error("Dati articolo non validi.");
  const v = parsed.data;

  const { error } = await supabase
    .from("posts")
    .update({
      title: v.title,
      excerpt: v.excerpt || null,
      content: v.content,
      category_id: v.category_id || null,
      status: v.status,
      published_at: resolvePublishedAt(v.status, v.published_at),
      cover_image: v.cover_image || null,
      is_breaking: v.is_breaking === "true",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) throw new Error(error.message);

  revalidatePath("/");
  revalidatePath("/staff");
  revalidatePath(`/staff/edit/${id}`);
  revalidatePath("/giornale");
  redirect("/staff?updated=1");
}

export async function deletePost(formData: FormData) {
  const { supabase, profile } = await requireStaff();
  // Only admin can delete, or allow editors too for simplicity
  const id = String(formData.get("id") || "");
  if (!id) throw new Error("ID mancante");

  const { error } = await supabase.from("posts").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/");
  revalidatePath("/staff");
  redirect("/staff?deleted=1");
}

export async function signOut() {
  const { supabase } = await requireStaff();
  await supabase.auth.signOut();
  redirect("/staff/login");
}
