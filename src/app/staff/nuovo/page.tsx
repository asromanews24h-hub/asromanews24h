import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { savePost } from "../actions";
import { ImageUpload } from "@/components/image-upload";

export default async function NewPostPage() {
  const { supabase } = await requireStaff();
  const { data: cats } = await supabase.from("categories").select("id,name").order("name");

  return (
    <main className="min-h-screen bg-[#f7f3ed] py-10">
      <div className="container max-w-3xl">
        <Link href="/staff" className="text-xs font-bold text-roma-wine">
          ← Dashboard
        </Link>
        <h1 className="display mt-4 text-4xl text-roma-deep">NUOVA NOTIZIA</h1>
        <p className="mt-2 text-sm text-gray-500">
          Scrivi titolo, sommario e contenuto. Puoi pubblicare subito, salvare come bozza o programmare.
        </p>

        <form action={savePost} className="mt-6 space-y-5 rounded-2xl border bg-white p-6 shadow-editorial">
          <Field label="Titolo">
            <input
              required
              name="title"
              minLength={5}
              maxLength={180}
              className="w-full rounded-lg border p-3"
              placeholder="Es. Roma, Ranieri: «Siamo sulla strada giusta»"
            />
          </Field>
          <Field label="Sommario (estratto)">
            <textarea
              name="excerpt"
              maxLength={400}
              rows={2}
              className="w-full rounded-lg border p-3"
              placeholder="Breve riassunto che appare nelle card e in Google..."
            />
          </Field>
          <Field label="Contenuto (testo completo)">
            <textarea
              required
              name="content"
              minLength={20}
              rows={14}
              className="w-full rounded-lg border p-3 font-mono text-sm"
              placeholder="Scrivi l'articolo. Usa doppia a capo per i paragrafi."
            />
          </Field>
          <Field label="Categoria">
            <select name="category_id" className="w-full rounded-lg border p-3">
              <option value="">Senza categoria</option>
              {(cats ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="URL immagine di copertina (opzionale)">
            <input
              name="cover_image"
              className="w-full rounded-lg border p-3"
              placeholder="https://... oppure carica sotto"
            />
          </Field>
          <Field label="Carica immagine (max 8 MB)">
            <ImageUpload />
          </Field>
          <Field label="Stato">
            <select name="status" className="w-full rounded-lg border p-3" defaultValue="draft">
              <option value="draft">Bozza</option>
              <option value="published">Pubblica subito</option>
              <option value="scheduled">Programmata</option>
            </select>
          </Field>
          <Field label="Data pubblicazione (per programmate o backdate)">
            <input name="published_at" type="datetime-local" className="w-full rounded-lg border p-3" />
          </Field>
          <label className="flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" name="is_breaking" value="true" />
            Breaking news (appare in evidenza / banner)
          </label>
          <button className="rounded-xl bg-roma-wine px-6 py-3 font-bold text-white hover:bg-[#650d1b]">
            Salva notizia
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
