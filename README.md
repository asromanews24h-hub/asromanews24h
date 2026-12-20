# Romanews24

Portale di notizie calcistiche dedicato all'AS Roma.  
Stack: **Next.js 15 (App Router) + Supabase + Tailwind + Vercel**.

Lingua interfaccia: **Italiano**. Colori ufficiali giallorossi.

---

## Funzionalità

### Pubblico
- Homepage con feed notizie (card, categorie, views)
- Pagina articolo completa + Open Graph + share (WhatsApp, Telegram, X, Facebook, copia link)
- Giornale del Giorno (edizione automatica dalle ultime 24h)
- Categorie, ricerca full-text (italiano)
- Pagine statiche: Chi siamo, Contatti, Privacy, Cookie
- SEO: metadata dinamici, sitemap, robots

### Staff / Admin
- Login Supabase Auth (email + password)
- Ruoli: `admin` e `editor` (via tabella `profiles` + RLS)
- Dashboard con conteggi e lista articoli
- Creazione / modifica / eliminazione notizie
- Upload immagini su Supabase Storage
- Stati: bozza · programmata · pubblicata
- Flag Breaking news

### Automazioni (Vercel Cron)
- `0 6 * * *` → pubblica articoli programmati (`/api/cron/publish-scheduled`)
- `0 5 * * *` → genera bozza (o pubblica) del Giornale del Giorno (`/api/cron/newspaper`)

---

## Setup passo-passo

### 1. Supabase

1. Crea un nuovo progetto su [supabase.com](https://supabase.com).
2. Vai in **SQL Editor** e esegui in ordine:
   - `supabase/schema.sql` (tabelle, indici, RLS, storage policies, funzioni)
   - `supabase/seed.sql` (categorie, tag, 6 notizie demo)
3. **Authentication → Providers**: abilita Email.
4. **Authentication → URL Configuration**:
   - Site URL: `https://tuo-dominio.vercel.app` (o `http://localhost:3000` in dev)
   - Redirect URLs: aggiungi `http://localhost:3000/**` e `https://tuo-dominio.vercel.app/**`
5. **Storage**: lo schema crea il bucket `romanews-media`. Verifica che esista e sia pubblico in lettura.
6. Crea il primo utente staff:
   - Authentication → Users → Add user (email + password)
   - Copia l'UUID dell'utente
   - In SQL Editor:
     ```sql
     insert into public.profiles (id, display_name, role)
     values ('UUID-DELL-UTENTE', 'Redazione', 'admin')
     on conflict (id) do update set role = 'admin';
     ```

### 2. Variabili d'ambiente

Copia `.env.example` in `.env.local` e compila:

```env
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # MAI esporre al client
CRON_SECRET=una-stringa-lunga-e-casuale
# Opzionale: pubblica automaticamente il giornale invece di lasciarlo in bozza
# AUTO_PUBLISH_NEWSPAPER=true
```

### 3. Locale

```bash
npm install
npm run dev
```

Apri http://localhost:3000  
Staff: http://localhost:3000/staff/login

### 4. Deploy su Vercel

1. Push del repo su GitHub.
2. Import project su Vercel.
3. Aggiungi le stesse env vars (con `NEXT_PUBLIC_SITE_URL` = URL di produzione).
4. Deploy.
5. In Vercel → Project → Settings → Cron Jobs: i job definiti in `vercel.json` vengono registrati automaticamente.
6. Verifica che `CRON_SECRET` sia impostato: le route cron controllano `Authorization: Bearer <CRON_SECRET>`.

---

## Struttura cartelle

```
src/
  app/
    (public)/          # layout pubblico
      page.tsx         # homepage
      notizie/[slug]/  # articolo
      categoria/[slug]
      ricerca/
      giornale/
      [page]/          # chi-siamo, contatti, privacy, cookie
    staff/             # area protetta
      login/
      nuovo/
      edit/[id]/
      actions.ts       # server actions
    api/
      cron/
        newspaper/
        publish-scheduled/
      staff/upload/
  components/          # UI riutilizzabile
  lib/
    supabase/          # client, server, admin, public
    auth.ts
    types.ts
    utils.ts
supabase/
  schema.sql
  seed.sql
```

---

## Schema database (principale)

| Tabella | Ruolo |
|---------|--------|
| `profiles` | Utenti staff + ruolo |
| `categories` | Categorie notizie |
| `tags` / `post_tags` | Tag |
| `posts` | Articoli (full-text search italiano) |
| `post_images` | Gallery |
| `daily_newspapers` + `newspaper_posts` | Giornale del giorno |
| `comments` | Commenti moderati |
| `post_reactions` | Like/reazioni |
| `news_suggestions` | Coda suggerimenti da fonti esterne |
| `site_settings` | Breaking banner, link social |

Tutte le tabelle hanno **RLS**. Solo lo staff autenticato con profilo può scrivere.

---

## Generazione Giornale del Giorno

Il cron `/api/cron/newspaper` (ogni giorno alle 05:00 UTC ≈ 06:00/07:00 Italia):

1. Prende le notizie pubblicate nelle ultime 24 ore.
2. Crea/aggiorna l'edizione del giorno (`daily_newspapers`).
3. Collega gli articoli ordinati in `newspaper_posts`.
4. Di default lascia lo stato **draft** (lo staff può rivedere).  
   Imposta `AUTO_PUBLISH_NEWSPAPER=true` solo dopo aver definito la policy editoriale.

Puoi anche richiamare manualmente l'endpoint con header `Authorization: Bearer $CRON_SECRET`.

---

## SEO e performance

- `generateMetadata` dinamico su articoli (title, description, OG, Twitter card).
- `sitemap.ts` e `robots.ts`.
- `revalidate` ISR (60s homepage/articoli, 300s giornale).
- Immagini su Supabase Storage + `next/image` con remotePatterns.
- Font Oswald (display) + system sans.
- Mobile-first, colori Roma (`roma-deep`, `roma-wine`, `roma-gold`).

Consigli extra:
- Aggiungere Tiptap/Lexical per rich-text vero.
- Abilitare Supabase Realtime per breaking news live.
- OneSignal / Web Push per notifiche.
- Rate-limit sulle view e sui commenti.
- Completare Privacy/Cookie con testi legali reali + banner consenso.

---

## Checklist pre-produzione

- [ ] RLS testata con utenti anon e staff
- [ ] Bucket Storage e policy verificate
- [ ] Primo admin creato e login funzionante
- [ ] Cron secret e job attivi su Vercel
- [ ] Site URL e redirect Auth aggiornati
- [ ] Seed demo sostituito con contenuti reali
- [ ] Privacy Policy e Cookie Policy legali
- [ ] Backup Supabase e monitoring errori

---

Romanews24 – il cuore giallorosso, ogni giorno.
