// =========================================================
// CONFIGURAÇÃO DO SUPABASE
// =========================================================
// Preencha com as credenciais PÚBLICAS do seu projeto Supabase.
// Encontre em: Supabase > Project Settings > API
//   - Project URL        -> SUPABASE_URL
//   - anon / public key  -> SUPABASE_ANON_KEY
//
// IMPORTANTE: nunca coloque aqui a "service_role key".
// A anon key é segura para ficar no frontend, pois as permissões
// reais são controladas pelas políticas RLS no banco de dados.
// =========================================================

window.SUPABASE_CONFIG = {
  url: "COLOQUE_AQUI_SUA_SUPABASE_URL",
  anonKey: "COLOQUE_AQUI_SUA_SUPABASE_ANON_KEY",
};
