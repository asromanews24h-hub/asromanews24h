// Configurazione PUBBLICA del sito. La anon key di Supabase è fatta per stare nel browser:
// la sicurezza è garantita dalla RLS del database. NON mettere qui la service_role key.
window.RN_CONFIG = {
  SUPABASE_URL: "https://INSERISCI-IL-TUO-PROGETTO.supabase.co",
  SUPABASE_ANON_KEY: "INSERISCI-LA-ANON-KEY",
  SITE_URL: "https://www.romanews24.it",
  SOCIAL: {
    TikTok: "https://www.tiktok.com/@romanews24",
    Instagram: "https://www.instagram.com/romanews24",
    X: "https://x.com/romanews24",
  },
};
