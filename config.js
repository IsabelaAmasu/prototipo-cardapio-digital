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
  url: "https://pjmtbxfzwxmyahdvewdk.supabase.co",
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBqbXRieGZ6d3hteWFoZHZld2RrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY3MTg4NzQsImV4cCI6MjExMjI5NDg3NH0.TXRxkfAkpAeqT6yU6U7RYW99MXd-U-SvV4KqVMDSiU4",
};

// Observação: tanto a "anon key" (JWT, usada acima) quanto a nova
// "Publishable key" (formato sb_publishable_...) funcionam aqui sem
// nenhuma mudança de código — createClient(url, key) aceita as duas.
// Se preferir usar a publishable key, basta trocar o valor de anonKey:
// anonKey: "sb_publishable_kayxA5H9xfpwpYGSuiy5Tg_voUH3Enk",
