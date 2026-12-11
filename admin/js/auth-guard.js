// =========================================================
// PROTEÇÃO DE ROTAS ADMINISTRATIVAS
// Inclua este script em TODA página do /admin, exceto index.html (login).
// Ele redireciona para a tela de login se não houver sessão ativa.
// =========================================================

(async function guardRoute() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error || !data.session) {
    window.location.href = "index.html";
    return;
  }

  // Mantém o painel protegido mesmo se a sessão expirar/for encerrada
  // em outra aba.
  supabaseClient.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      window.location.href = "index.html";
    }
  });

  document.dispatchEvent(new CustomEvent("admin:authenticated"));
})();

async function handleLogout() {
  await supabaseClient.auth.signOut();
  window.location.href = "index.html";
}
