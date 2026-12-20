-- =====================================================================
-- Romanews24 - schema Supabase completo (esegui nel SQL Editor)
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- Profili e ruoli ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  role text not null default 'pending' check (role in ('admin','editor','pending')),
  created_at timestamptz not null default now()
);

-- Crea il profilo automaticamente alla registrazione con ruolo 'pending' (nessun accesso).
-- Sicuro per default: solo tu, da SQL o dall'admin, abiliti 'editor' o 'admin'.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email) values (new.id, new.raw_user_meta_data->>'full_name', new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Funzioni di supporto per le policy RLS
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin','editor'));
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- Categorie e tag ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  color text default '#8E1F2F',
  sort_order int not null default 0
);
create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique
);

-- ---------- Notizie ----------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text,
  content text not null default '',            -- markdown
  cover_url text,
  gallery text[] not null default '{}',
  category_id uuid references public.categories(id) on delete set null,
  status text not null default 'draft' check (status in ('draft','scheduled','published')),
  publish_at timestamptz,                      -- pubblicazione (o programmazione)
  author_id uuid references public.profiles(id) on delete set null,
  is_breaking boolean not null default false,
  views int not null default 0,
  source_url text,
  -- Dati per la card/PDF stile social (vedi src/lib/card):
  -- { "speaker": "Donyell Malen", "label": "Intervista",
  --   "quote": "Oggi mi trovo al *posto giusto*...", "extra": ["seconda slide", ...] }
  card jsonb,
  card_image text,   -- URL PNG della card di copertina (Supabase Storage), usata come Open Graph
  card_pdf text,     -- URL del PDF del carosello (Supabase Storage)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (
    setweight(to_tsvector('italian', coalesce(title,'')), 'A') ||
    setweight(to_tsvector('italian', coalesce(excerpt,'')), 'B') ||
    setweight(to_tsvector('italian', coalesce(content,'')), 'C')
  ) stored
);
create index posts_publish_idx on public.posts (status, publish_at desc);
create index posts_search_idx on public.posts using gin (search);
create index posts_category_idx on public.posts (category_id);

create table public.post_tags (
  post_id uuid references public.posts(id) on delete cascade,
  tag_id uuid references public.tags(id) on delete cascade,
  primary key (post_id, tag_id)
);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger posts_touch before update on public.posts
  for each row execute function public.touch_updated_at();

-- ---------- Giornale del Giorno ----------
create table public.daily_newspapers (
  id uuid primary key default gen_random_uuid(),
  edition_date date not null unique,           -- data di uscita (mattina)
  title text not null,
  headline_post_id uuid references public.posts(id) on delete set null,
  -- { "headline": {postId,title,summary}, "featured":[...], "briefs":[...] }
  layout jsonb not null default '{}',
  status text not null default 'draft' check (status in ('draft','ready','published')),
  auto_publish boolean not null default true,
  publish_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- Visualizzazioni e reazioni ----------
create table public.post_views (
  id bigint generated always as identity primary key,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index post_views_post_idx on public.post_views (post_id, created_at desc);

create table public.post_reactions (
  post_id uuid references public.posts(id) on delete cascade,
  emoji text not null check (emoji in ('🔥','❤️','👏','😡','💛')),
  count int not null default 0,
  primary key (post_id, emoji)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_name text not null check (char_length(author_name) between 2 and 40),
  body text not null check (char_length(body) between 2 and 1000),
  approved boolean not null default false,     -- moderazione
  created_at timestamptz not null default now()
);

create table public.site_settings (
  key text primary key,
  value jsonb not null
);
insert into public.site_settings (key, value) values
  ('breaking', '{"active": false, "text": "", "href": ""}'),
  ('newspaper', '{"gen_hour": 22, "pub_hour": 7}');   -- ore di Roma: bozza alle 22, uscita alle 07

-- RPC sicure (security definer) per contatori pubblici
create or replace function public.track_view(p_post uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into post_views (post_id) values (p_post);
  update posts set views = views + 1 where id = p_post;
end $$;

create or replace function public.react(p_post uuid, p_emoji text) returns int
language plpgsql security definer set search_path = public as $$
declare c int;
begin
  insert into post_reactions (post_id, emoji, count) values (p_post, p_emoji, 1)
  on conflict (post_id, emoji) do update set count = post_reactions.count + 1
  returning count into c;
  return c;
end $$;
grant execute on function public.track_view(uuid) to anon, authenticated;
grant execute on function public.react(uuid, text) to anon, authenticated;

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.posts enable row level security;
alter table public.post_tags enable row level security;
alter table public.daily_newspapers enable row level security;
alter table public.post_views enable row level security;
alter table public.post_reactions enable row level security;
alter table public.comments enable row level security;
alter table public.site_settings enable row level security;

-- profiles: ognuno legge il proprio, lo staff legge tutti, solo admin modifica i ruoli
create policy "profiles_read_own_or_staff" on public.profiles for select
  using (id = auth.uid() or public.is_staff());
create policy "profiles_update_own_name" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));
create policy "profiles_admin_all" on public.profiles for all
  using (public.is_admin()) with check (public.is_admin());

-- categorie / tag: lettura pubblica, scrittura staff
create policy "categories_read" on public.categories for select using (true);
create policy "categories_write" on public.categories for all using (public.is_staff()) with check (public.is_staff());
create policy "tags_read" on public.tags for select using (true);
create policy "tags_write" on public.tags for all using (public.is_staff()) with check (public.is_staff());

-- posts: il pubblico vede solo pubblicate (o programmate già scadute); lo staff vede tutto
create policy "posts_public_read" on public.posts for select
  using (status in ('published','scheduled') and publish_at is not null and publish_at <= now());
create policy "posts_staff_read" on public.posts for select using (public.is_staff());
create policy "posts_staff_insert" on public.posts for insert with check (public.is_staff());
create policy "posts_staff_update" on public.posts for update using (public.is_staff()) with check (public.is_staff());
create policy "posts_admin_delete" on public.posts for delete using (public.is_admin());

create policy "post_tags_read" on public.post_tags for select using (true);
create policy "post_tags_write" on public.post_tags for all using (public.is_staff()) with check (public.is_staff());

-- giornale: pubblico vede solo quelli pubblicati; staff gestisce
create policy "newspapers_public_read" on public.daily_newspapers for select using (status = 'published');
create policy "newspapers_staff_all" on public.daily_newspapers for all using (public.is_staff()) with check (public.is_staff());

-- views: nessun accesso diretto (si usa track_view); statistiche solo staff
create policy "views_staff_read" on public.post_views for select using (public.is_staff());

-- reazioni: lettura pubblica, incremento solo via react()
create policy "reactions_read" on public.post_reactions for select using (true);

-- commenti: il pubblico può inserire (non approvati) e leggere gli approvati; lo staff modera
create policy "comments_public_read" on public.comments for select using (approved = true);
create policy "comments_public_insert" on public.comments for insert with check (approved = false);
create policy "comments_staff_all" on public.comments for all using (public.is_staff()) with check (public.is_staff());

-- impostazioni: lettura pubblica (banner breaking), scrittura staff
create policy "settings_read" on public.site_settings for select using (true);
create policy "settings_write" on public.site_settings for all using (public.is_staff()) with check (public.is_staff());


-- =====================================================================
-- PARTITE DELLA ROMA (calendario + risultati)
-- Riempita in automatico da api/matches.js (football-data.org) e/o a mano dall'admin.
-- =====================================================================
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  external_id bigint unique,                       -- id football-data (null = inserita a mano)
  kickoff timestamptz not null,
  competition text not null,
  round text,                                      -- es. "Giornata 17"
  home_team text not null,
  away_team text not null,
  home_crest text,
  away_crest text,
  home_score int,
  away_score int,
  status text not null default 'scheduled' check (status in ('scheduled','live','finished','postponed','cancelled')),
  venue text,
  updated_at timestamptz not null default now()
);
create index if not exists matches_kickoff_idx on public.matches (kickoff);
alter table public.matches enable row level security;
drop policy if exists "matches_read" on public.matches;
drop policy if exists "matches_staff_write" on public.matches;
create policy "matches_read" on public.matches for select using (true);
create policy "matches_staff_write" on public.matches for all using (public.is_staff()) with check (public.is_staff());

-- =====================================================================
-- STORAGE: bucket pubblico "media" per immagini
-- =====================================================================
insert into storage.buckets (id, name, public) values ('media', 'media', true)
on conflict (id) do nothing;

create policy "media_public_read" on storage.objects for select using (bucket_id = 'media');
create policy "media_staff_insert" on storage.objects for insert
  with check (bucket_id = 'media' and public.is_staff());
create policy "media_staff_update" on storage.objects for update
  using (bucket_id = 'media' and public.is_staff());
create policy "media_staff_delete" on storage.objects for delete
  using (bucket_id = 'media' and public.is_staff());

-- =====================================================================
-- GIORNALE DEL GIORNO AUTOMATICO (tutto dentro Supabase, nessun server)
-- Richiede l'estensione pg_cron: Dashboard -> Database -> Extensions -> pg_cron (ON)
-- =====================================================================
create extension if not exists pg_cron with schema extensions;

-- Costruisce (o rigenera) la bozza dell'edizione p_edition dalle notizie delle ultime 24h.
-- Punteggio = visualizzazioni + 500 se breaking + bonus freschezza (max 200).
-- 1 = apertura, 2-5 = in evidenza, 6-13 = in breve. Non tocca edizioni già pronte/pubblicate.
create or replace function public._generate_newspaper(p_edition date) returns uuid
language plpgsql security definer set search_path = public as $$
declare lay jsonb; pid uuid; top_id uuid;
begin
  if exists (select 1 from daily_newspapers where edition_date = p_edition and status <> 'draft') then
    return null;
  end if;

  with r as (
    select p.id, p.title, coalesce(p.excerpt, left(p.content, 220)) as summary, p.cover_url as image, c.name as category,
      row_number() over (order by (p.views + case when p.is_breaking then 500 else 0 end
        + greatest(0, 200 * (1 - extract(epoch from (now() - p.publish_at)) / 86400)))  desc) as rn
    from posts p left join categories c on c.id = p.category_id
    where p.status in ('published','scheduled') and p.publish_at between now() - interval '24 hours' and now()
  )
  select jsonb_build_object(
    'headline', (select jsonb_build_object('postId', id, 'title', title, 'summary', summary, 'image', image, 'category', category) from r where rn = 1),
    'featured', coalesce((select jsonb_agg(jsonb_build_object('postId', id, 'title', title, 'summary', summary, 'image', image, 'category', category) order by rn) from r where rn between 2 and 5), '[]'::jsonb),
    'briefs',   coalesce((select jsonb_agg(jsonb_build_object('postId', id, 'title', title, 'summary', summary, 'image', image, 'category', category) order by rn) from r where rn between 6 and 13), '[]'::jsonb)
  ), (select id from r where rn = 1) into lay, top_id;

  if top_id is null then return null; end if;   -- nessuna notizia nelle ultime 24h

  insert into daily_newspapers (edition_date, title, headline_post_id, layout, status)
  values (p_edition, 'Il Giornale del Giorno', top_id, lay, 'draft')
  on conflict (edition_date) do update
    set layout = excluded.layout, headline_post_id = excluded.headline_post_id
  returning id into pid;
  return pid;
end $$;

-- Pubblica l'edizione di oggi (ora di Roma) se è bozza con auto_publish attivo, oppure "pronta".
create or replace function public._publish_newspaper() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update daily_newspapers set status = 'published', published_at = now()
  where edition_date = (now() at time zone 'Europe/Rome')::date
    and ((status = 'draft' and auto_publish) or status = 'ready');
  get diagnostics n = row_count;
  return n;
end $$;

-- Eseguita ogni ora da pg_cron: agisce solo all'ora di Roma configurata (gestisce da sola ora legale/solare).
create or replace function public.newspaper_tick() returns void
language plpgsql security definer set search_path = public as $$
declare h int := extract(hour from (now() at time zone 'Europe/Rome'));
        cfg jsonb; gen_h int; pub_h int;
begin
  select value into cfg from site_settings where key = 'newspaper';
  gen_h := coalesce((cfg->>'gen_hour')::int, 22);
  pub_h := coalesce((cfg->>'pub_hour')::int, 7);
  if h = gen_h then perform _generate_newspaper((now() at time zone 'Europe/Rome')::date + 1); end if;
  if h = pub_h then perform _publish_newspaper(); end if;
end $$;

-- Generazione manuale dall'admin (solo staff)
create or replace function public.admin_generate_newspaper(p_edition date) returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'non autorizzato'; end if;
  return _generate_newspaper(p_edition);
end $$;

revoke execute on function public._generate_newspaper(date) from public, anon, authenticated;
revoke execute on function public._publish_newspaper() from public, anon, authenticated;
revoke execute on function public.newspaper_tick() from public, anon, authenticated;
grant execute on function public.admin_generate_newspaper(date) to authenticated;

-- Pianifica: minuto 5 di ogni ora (reimpostabile senza errori)
do $$ begin perform cron.unschedule('newspaper-tick'); exception when others then null; end $$;
select cron.schedule('newspaper-tick', '5 * * * *', $$select public.newspaper_tick()$$);

-- Visualizzazioni per giorno (grafico della dashboard admin, solo staff)
create or replace function public.views_by_day(p_days int default 14) returns table(day date, n bigint)
language sql stable security definer set search_path = public as $$
  select d::date, count(v.id)
  from generate_series((now() at time zone 'Europe/Rome')::date - (p_days - 1), (now() at time zone 'Europe/Rome')::date, interval '1 day') d
  left join post_views v on (v.created_at at time zone 'Europe/Rome')::date = d::date
  where public.is_staff()
  group by d order by d;
$$;
grant execute on function public.views_by_day(int) to authenticated;
