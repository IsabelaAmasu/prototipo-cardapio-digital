// Inicializa o cliente Supabase usando as credenciais de config.js
// Depende do script UMD do supabase-js carregado antes deste arquivo.

if (typeof supabase === "undefined") {
  console.error(
    "[Supabase] A biblioteca supabase-js não carregou. Verifique sua conexão " +
      "com a internet ou se o CDN (cdn.jsdelivr.net) não está bloqueado."
  );
}

if (
  !window.SUPABASE_CONFIG ||
  !window.SUPABASE_CONFIG.url ||
  !window.SUPABASE_CONFIG.anonKey ||
  window.SUPABASE_CONFIG.url.includes("COLOQUE_AQUI")
) {
  console.error(
    "[Supabase] config.js não está preenchido corretamente. Confira a URL " +
      "e a chave em config.js (na raiz do projeto)."
  );
}

const { createClient } = supabase;

const supabaseClient = createClient(
  window.SUPABASE_CONFIG.url,
  window.SUPABASE_CONFIG.anonKey
);
