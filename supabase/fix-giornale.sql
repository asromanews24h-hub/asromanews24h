-- Ripara il Giornale del Giorno: ricrea le funzioni e ricarica la cache di Supabase.
do $$ begin create extension if not exists pg_cron with schema extensions; exception when others then raise notice 'pg_cron non attivo: attivalo da Database > Extensions'; end $$;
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

do $$ begin
  perform cron.unschedule('newspaper-tick');
exception when others then null; end $$;
do $$ begin
  perform cron.schedule('newspaper-tick', '5 * * * *', 'select public.newspaper_tick()');
exception when others then raise notice 'cron non pianificato (pg_cron spento): la generazione manuale funziona comunque'; end $$;

notify pgrst, 'reload schema';
