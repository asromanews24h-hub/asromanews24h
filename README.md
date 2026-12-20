# Romanews24 — sito in HTML (Vercel + Supabase)

Nessuna installazione, nessuna build: sono file HTML/CSS/JS caricati su Vercel, più 4 piccole funzioni in `api/` (anteprime social degli articoli, sitemap, risultati delle partite, suggerimento da link). Il database, il login e le immagini stanno su Supabase.

## Cosa c'è

**Sito pubblico** — home con "Roma in campo" (prossima partita con conto alla rovescia, ultimi risultati, prossimi impegni), feed notizie con scroll infinito, pagina articolo (gallery, condivisione, reazioni, commenti moderati, correlate), categorie, tag, ricerca, **Calendario e risultati** (`/partite`), **Giornale del Giorno** con archivio, banner Breaking News, tema chiaro/scuro, SEO (meta, Open Graph, JSON-LD, sitemap).

**Area staff** (`/admin/`) — dashboard con grafico visite, elenco notizie con filtri e azioni rapide (pubblica/ritira, duplica), editor completo (Markdown con anteprima, foto, gallery, tag, programmazione, anteprima Google, contatori, salvataggio automatico di sicurezza, suggerimento da link), **card social + PDF per ogni notizia**, libreria media, giornale (genera/modifica/pubblica), partite (sync automatica o a mano), categorie e tag, moderazione commenti, gestione team (Admin/Redattore), impostazioni.

## Le card (come i tuoi esempi, senza barra di ricerca)

Nell'editor, sezione **Card social + PDF**: scrivi nome, fascia ("Intervista", "Conferenza stampa"…) e citazione; le parole tra `*asterischi*` diventano gialle. Vedi l'anteprima dal vivo. Quando salvi, il browser genera la card 1080×1350 (e una slide per ogni riga di "slide successive") e il **PDF del carosello**, e li salva su Supabase. Sono scaricabili dall'editor (PNG/PDF) e la card diventa l'immagine di anteprima quando condividi il link.

Metti nella cartella `assets/` i tuoi file del brand (PNG con sfondo trasparente):
- `wolf.png` — il lupo rosso (compare in alto a sinistra)
- `logo.png` — logo ROMANEWS24 (facoltativo: senza, viene disegnato a testo)

Per ritoccare posizioni e dimensioni: `assets/card.js` (misure in pixel, commentate).
Usa foto **caricate come file** nell'editor: le immagini incollate da altri siti possono non funzionare nelle card.

## Messa online, passo per passo

### 1) Supabase
1. Crea un progetto su supabase.com.
2. **Database → Extensions**: attiva **pg_cron** (serve al Giornale automatico).
3. **SQL Editor**:
   - progetto nuovo → incolla ed esegui `supabase/schema.sql`, poi (facoltativo) `supabase/seed.sql`;
   - hai **già eseguito il vecchio schema** → esegui solo `supabase/migration.sql` (aggiunge il necessario senza toccare i dati).
4. **Authentication → Sign In / Providers**: disattiva **"Allow new users to sign up"** (così nessun estraneo può creare account).
5. **Authentication → Users → Add user**: crea il tuo utente (email + password). Poi rendilo admin, nel SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'tua@email.it';
   ```
   I nuovi utenti partono "In attesa" (nessun accesso) finché non li abiliti da **Team**.
6. **Authentication → URL Configuration**: Site URL = indirizzo del sito; aggiungi `https://tuosito/admin/` ai Redirect URLs (serve per il link via email).
7. **Project Settings → API**: copia *Project URL*, chiave *anon* e chiave *service_role*.

### 2) `config.js`
Apri `config.js` e inserisci URL Supabase, chiave **anon**, indirizzo del sito e i link social. La chiave anon è pubblica per progetto: la sicurezza la fanno le regole del database (RLS). **Mai** la service_role qui.

### 3) Vercel
1. Carica la cartella su un repository GitHub e importalo su vercel.com (*Add New → Project*). Framework: **Other**, nessun build command, nessuna output directory.
2. **Settings → Environment Variables**:

| Variabile | Valore |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | chiave anon |
| `SITE_URL` | `https://www.tuodominio.it` |
| `SUPABASE_SERVICE_ROLE_KEY` | chiave service_role (solo server) |
| `FOOTBALL_DATA_TOKEN` | token gratuito di football-data.org (vedi sotto) |
| `FOOTBALL_TEAM_ID` | facoltativa, default `100` (AS Roma) |

3. Deploy. Poi apri `/admin/` e accedi.

### 4) Partite automatiche
1. Registrati su football-data.org (piano gratuito) e copia il token nelle variabili Vercel.
2. Il calendario si aggiorna da solo: quando qualcuno visita il sito, se i dati sono vecchi vengono rinfrescati (ogni 30 minuti; ogni 2 minuti se c'è una partita in corso o imminente). Il piano gratuito ha limite di 10 richieste al minuto e copre solo alcune competizioni: per le altre (o se non imposti il token) aggiungi le partite a mano da **Partite → Aggiungi**.
3. **Verifica una volta** che l'ID squadra sia corretto: dall'admin premi "Aggiorna da football-data" e controlla che le partite siano della Roma.

## Giornale del Giorno automatico
Tutto dentro Supabase (pg_cron), senza server: ogni ora al minuto 5 controlla l'ora di Roma. Di sera (default 22) crea la bozza dell'edizione di domani con le notizie delle ultime 24 ore (punteggio = visualizzazioni + breaking + freschezza); di mattina (default 07) la pubblica se "pubblica in automatico" è attivo o se l'hai segnata "pronta". Gli orari si cambiano da **Impostazioni**. Da **Giornale** puoi generarla a mano, correggere titoli e sommari, togliere notizie e vedere l'anteprima.

## Prompt facoltativo per riscrivere il Giornale con un'IA
```
Sei il caporedattore del quotidiano digitale "Romanews24 – Il Giornale del Giorno", dedicato alla AS Roma.
Ti passo le notizie delle ultime 24 ore (JSON: id, titolo, estratto, categoria, visualizzazioni, breaking).
Scegli l'apertura (priorità: breaking, partita, mercato ufficiale), fino a 4 "in evidenza" e 8 "in breve".
Per ognuna scrivi titolo da quotidiano (max 70 caratteri) e sommario (apertura 35-45 parole, evidenza 25-30, breve 15-20).
Italiano sobrio, nessun dato che non sia nel testo, niente clickbait, non inventare dichiarazioni.
Rispondi SOLO con JSON: {"headline":{"postId","title","summary"},"featured":[...],"briefs":[...]}
```

## Da sapere
- **Fonti esterne**: "Importa" legge solo titolo, descrizione e immagine pubblici di un link; il testo lo scrivi tu citando la fonte. Verifica sempre i diritti di foto e loghi.
- **Non incluse**: notifiche push (strada consigliata: OneSignal) e un filtro anti-spam oltre al campo trappola e alla moderazione.
- **Privacy e Cookie Policy** sono modelli: fai rivedere i testi prima di andare online.
- **Non verificato dal vivo qui**: collegamento a un vero progetto Supabase, risposta reale di football-data.org e generazione del PDF con la libreria jsPDF (caricata da cdnjs). Ho collaudato interfaccia, card, salvataggio, funzioni `api/` e conversione dei dati con un Supabase simulato: al primo avvio reale controlla questi tre punti.
- Il font Anton (OFL) è incluso in `assets/fonts/`.

## Struttura
```
index.html  partite.html  giornale.html  chi-siamo / contatti / privacy / cookie .html
config.js   vercel.json   robots.txt
assets/     style.css, app.js, matches.js, card.js, article.js, md.js, fonts/  (+ wolf.png, logo.png tuoi)
api/        news.js (articolo con anteprime social), matches.js + _football.js, sitemap.js, suggest.js
admin/      index.html, admin.css, main.js, core.js e una vista per sezione (v-*.js)
supabase/   schema.sql, migration.sql, seed.sql
```
