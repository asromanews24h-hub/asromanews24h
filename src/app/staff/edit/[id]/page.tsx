import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { updatePost, deletePost } from "../../actions";
import { ImageUpload } from "@/components/image-upload";

export default async function EditPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase } = await requireStaff();

  const [{ data: post }, { data: cats }] = await Promise.all([
    supabase
      .from("posts")
      .select("id,title,slug,excerpt,content,cover_image,status,published_at,is_breaking,category_id")
      .eq("id", id)
      .single(),
    supabase.from("categories").select("id,name").order("name"),
  ]);

  if (!post) notFound();

  const publishedLocal = post.published_at
    ? new Date(post.published_at).toISOString().slice(0, 16)
    : "";

  return (
    <main className="min-h-screen bg-[#f7f3ed] py-10">
      <div className="container max-w-3xl">
        <Link href="/staff" className="text-xs font-bold text-roma-wine">
          ← Dashboard
        </Link>
        <h1 className="display mt-4 text-4xl text-roma-deep">MODIFICA NOTIZIA</h1>
        <p className="mt-2 text-sm text-gray-500">Slug: {post.slug}</p>

        <form action={updatePost} className="mt-6 space-y-5 rounded-2xl border bg-white p-6 shadow-editorial">
          <input type="hidden" name="id" value={post.id} />
          <Field label="Titolo">
            <input
              required
              name="title"
              minLength={5}
              maxLength={180}
              defaultValue={post.title}
              className="w-full rounded-lg border p-3"
            />
          </Field>
          <Field label="Sommario">
            <textarea
              name="excerpt"
              maxLength={400}
              rows={2}
              defaultValue={post.excerpt ?? ""}
              className="w-full rounded-lg border p-3"
            />
          </Field>
          <Field label="Contenuto">
            <textarea
              required
              name="content"
              minLength={20}
              rows={14}
              defaultValue={post.content}
              className="w-full rounded-lg border p-3 font-mono text-sm"
            />
          </Field>
          <Field label="Categoria">
            <select
              name="category_id"
              defaultValue={post.category_id ?? ""}
              className="w-full rounded-lg border p-3"
            >
              <option value="">Senza categoria</option>
              {(cats ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="URL immagine di copertina (oppure carica sotto)">
            <input
              name="cover_image"
              defaultValue={post.cover_image ?? ""}
              className="w-full rounded-lg border p-3"
              placeholder="https://..."
            />
          </Field>
          <Field label="Carica nuova immagine (max 8 MB)">
            <ImageUpload />
          </Field>
          <Field label="Stato">
            <select name="status" defaultValue={post.status} className="w-full rounded-lg border p-3">
              <option value="draft">Bozza</option>
              <option value="published">Pubblicata</option>
              <option value="scheduled">Programmata</option>
            </select>
          </Field>
          <Field label="Data pubblicazione">
            <input
              name="published_at"
              type="datetime-local"
              defaultValue={publishedLocal}
              className="w-full rounded-lg border p-3"
            />
          </Field>
          <label className="flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" name="is_breaking" defaultChecked={post.is_breaking} value="true" />
            Breaking news (banner in alto)
          </label>
          <div className="flex flex-wrap gap-3 pt-2">
            <button className="rounded-xl bg-roma-wine px-6 py-3 font-bold text-white">
              Salva modifiche
            </button>
            <Link
              href={`/notizie/${post.slug}`}
              className="rounded-xl border px-6 py-3 font-bold"
              target="_blank"
            >
              Anteprima pubblica
            </Link>
          </div>
        </form>

        <form action={deletePost} className="mt-6">
          <input type="hidden" name="id" value={post.id} />
          <button
            type="submit"
            className="rounded-xl border border-red-300 bg-red-50 px-5 py-3 text-sm font-bold text-red-700"
            onClick={undefined}
          >
            Elimina definitivamente
          </button>
        </form>
      </div>
    </main>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-2 text-xs font-bold text-gray-700">
      {label}
      {children}
    </label>
  );
}
