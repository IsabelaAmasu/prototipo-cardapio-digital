// =========================================================
// LOGIN DO ADMIN — autenticação real via Supabase Auth
// =========================================================

const loginForm = document.getElementById("login-form");
const loginErrorEl = document.getElementById("login-error");
const loginSubmitBtn = document.getElementById("login-submit-btn");

// Se já existe sessão ativa, pula direto para o dashboard.
(async function redirectIfAlreadyLoggedIn() {
  const { data } = await supabaseClient.auth.getSession();
  if (data.session) {
    window.location.href = "dashboard.html";
  }
})();

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideError();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    showError("Preencha e-mail e senha.");
    return;
  }

  setLoading(true);

  const { error } = await supabaseClient.auth.signInWithPassword({
    email,
    password,
  });

  setLoading(false);

  if (error) {
    showError("E-mail ou senha inválidos.");
    return;
  }

  window.location.href = "dashboard.html";
});

function showError(message) {
  loginErrorEl.textContent = message;
  loginErrorEl.hidden = false;
}

function hideError() {
  loginErrorEl.hidden = true;
}

function setLoading(isLoading) {
  loginSubmitBtn.disabled = isLoading;
  loginSubmitBtn.textContent = isLoading ? "Entrando..." : "Entrar";
}
