-- Romanews24 seed data (demo). Replace with real content before production.
-- Categories
insert into public.categories (name, slug, description, color) values
  ('Calciomercato', 'calciomercato', 'Trattative, rinnovi e voci di mercato giallorosse', '#7d1024'),
  ('Partita', 'partita', 'Cronache, formazioni e analisi post-gara', '#c8102e'),
  ('Allenamento', 'allenamento', 'Report dagli allenamenti e aggiornamenti medici', '#f2bd35'),
  ('Interviste', 'interviste', 'Dichiarazioni di giocatori, allenatore e dirigenza', '#8b0000'),
  ('Stadio', 'stadio', 'Olimpico, tifosi e atmosphere giallorossa', '#b9273d'),
  ('Giovanili', 'giovanili', 'Primavera e settore giovanile', '#650d1b')
on conflict (slug) do nothing;

-- Tags
insert into public.tags (name, slug) values
  ('AS Roma', 'as-roma'),
  ('Giallorossi', 'giallorossi'),
  ('Serie A', 'serie-a'),
  ('Champions League', 'champions-league'),
  ('Dybala', 'dybala'),
  ('Dovbyk', 'dovbyk'),
  ('Ranieri', 'ranieri'),
  ('Friedkin', 'friedkin')
on conflict (slug) do nothing;

-- Demo posts (clearly marked as sample content)
with cat as (
  select id, slug from public.categories
)
insert into public.posts (
  title, slug, excerpt, content, cover_image, status, published_at, is_breaking, category_id, views_count
)
select
  v.title, v.slug, v.excerpt, v.content, v.cover_image, 'published'::public.post_status,
  now() - (v.hours || ' hours')::interval, v.is_breaking,
  (select id from cat where slug = v.cat_slug), v.views
from (values
  (
    'Roma, Ranieri: "Questa squadra ha carattere. Continuiamo così"',
    'roma-ranieri-carattere-continua-cosi',
    'Il tecnico giallorosso analizza la vittoria e guarda già al prossimo impegno di campionato.',
    E'Claudio Ranieri ha parlato ai microfoni di Romanews24 dopo la gara.\n\n"Sono soddisfatto del carattere dimostrato dai ragazzi. Abbiamo sofferto in alcuni momenti, ma abbiamo saputo reagire. Questo è lo spirito che voglio vedere ogni domenica."\n\nL''allenatore ha elogiato in particolare il lavoro del reparto offensivo e la solidità difensiva mostrata nel secondo tempo.\n\n"Ora dobbiamo recuperare energie e preparare la prossima partita con la stessa intensità. La strada è ancora lunga, ma la direzione è quella giusta."\n\nRanieri ha inoltre sottolineato l''importanza del supporto dei tifosi: "L''Olimpico è un''arma in più. Quando lo stadio spinge, i giocatori danno di più."',
    null,
    'interviste',
    true,
    18,
    1240
  ),
  (
    'Calciomercato Roma: focus sul centrocampo, tre nomi in valutazione',
    'calciomercato-roma-centrocampo-tre-nomi',
    'La dirigenza giallorossa continua a lavorare sul mercato invernale. Priorità al rinforzo a centrocampo.',
    E'La Roma sta valutando diverse opzioni per rafforzare il centrocampo nella sessione di mercato invernale.\n\nSecondo quanto raccolto da Romanews24, tre profili sono finiti sotto la lente della dirigenza. Si tratta di calciatori con caratteristiche complementari rispetto all''attuale rosa.\n\nIl club preferisce muoversi con discrezione: nessun contatto formale è stato ancora formalizzato, ma i primi sondaggi sono già partiti.\n\nL''obiettivo è arrivare a gennaio con un quadro chiaro e, se le condizioni saranno favorevoli, chiudere almeno un''operazione mirata.\n\nRestano prioritari anche i rinnovi di alcuni contratti in scadenza, su cui il lavoro prosegue parallelamente.',
    null,
    'calciomercato',
    false,
    30,
    2890
  ),
  (
    'Dovbyk ancora decisivo: gol e prestazione completa all''Olimpico',
    'dovbyk-gol-prestazione-olimpico',
    'L''attaccante ucraino continua a essere un punto di riferimento offensivo. I numeri parlano chiaro.',
    E'Artem Dovbyk ha messo ancora una volta la firma su una gara importante per la Roma.\n\nIl centravanti ha realizzato il gol del vantaggio e ha offerto una prestazione completa, lavorando anche in fase di non possesso.\n\nI numeri da inizio stagione confermano il rendimento elevato: gol, assist e un impatto costante nelle manovre offensive.\n\nIn casa giallorossa si guarda con interesse alla crescita del giocatore e al suo adattamento al campionato italiano.\n\n"È un attaccante completo, che dà punti e fa crescere chi gli gioca vicino" è il giudizio che circola in ambiente.',
    null,
    'partita',
    false,
    42,
    3560
  ),
  (
    'Allenamento a Trigoria: lavoro tattico e recupero dei nazionali',
    'allenamento-trigoria-lavoro-tattico',
    'Ripresa delle attività dopo la pausa. Focus su organizzazione difensiva e transizioni.',
    E'La Roma ha ripreso gli allenamenti a Trigoria con un programma orientato al lavoro tattico.\n\nNella mattinata si è lavorato soprattutto sull''organizzazione difensiva e sulle transizioni negative. Nel pomeriggio spazio al possesso palla e alle esercitazioni di finalizzazione.\n\nSono rientrati in gruppo alcuni nazionali, mentre altri continuano un percorso di recupero personalizzato.\n\nLo staff tecnico monitora attentamente i carichi in vista del prossimo impegno di campionato.\n\nNessuna novità particolare sul fronte infortuni: la situazione resta sotto controllo.',
    null,
    'allenamento',
    false,
    8,
    980
  ),
  (
    'Olimpico sold out: l''appello della curva e il messaggio della società',
    'olimpico-sold-out-appello-curva',
    'Grande risposta del pubblico. La società ringrazia i tifosi e invita a continuare il sostegno.',
    E'L''Olimpico sarà ancora una volta pieno per la prossima gara casalinga della Roma.\n\nI biglietti sono andati esauriti in tempi record, confermando la grande partecipazione della tifoseria.\n\nDalla Curva Sud è arrivato un messaggio chiaro di supporto alla squadra, mentre la società ha pubblicato un comunicato di ringraziamento.\n\n"Il vostro sostegno è fondamentale. Insieme siamo più forti" è il tono del messaggio ufficiale.\n\nL''atmosfera che si respira in queste ore è quella tipica delle grandi serate giallorosse.',
    null,
    'stadio',
    false,
    55,
    2100
  ),
  (
    'Primavera Roma: vittoria convincente e giovani in evidenza',
    'primavera-roma-vittoria-giovani',
    'Buona prestazione della formazione Primavera. Diversi under si sono messi in mostra.',
    E'La Primavera della Roma ha ottenuto una vittoria convincente nel turno di campionato.\n\nLa squadra ha mostrato personalità e qualità tecnica, con diversi giovani che hanno realizzato prestazioni di rilievo.\n\nLo staff del settore giovanile continua a lavorare sull''inserimento progressivo dei talenti più pronti verso la prima squadra.\n\nAlcuni profili sono già stati aggregati in più occasioni agli allenamenti con i grandi.\n\nIl percorso resta lungo, ma i segnali sono positivi.',
    null,
    'giovanili',
    false,
    72,
    740
  )
) as v(title, slug, excerpt, content, cover_image, cat_slug, is_breaking, hours, views)
on conflict (slug) do nothing;
