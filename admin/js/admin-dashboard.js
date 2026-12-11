// =========================================================
// DASHBOARD — carrega contadores reais do Supabase
// =========================================================

document.addEventListener("admin:authenticated", loadStats);

async function loadStats() {
  const [{ count: totalProducts }, { count: totalCategories }, { count: availableProducts }, { count: unavailableProducts }] =
    await Promise.all([
      supabaseClient.from("products").select("*", { count: "exact", head: true }),
      supabaseClient.from("categories").select("*", { count: "exact", head: true }),
      supabaseClient.from("products").select("*", { count: "exact", head: true }).eq("available", true),
      supabaseClient.from("products").select("*", { count: "exact", head: true }).eq("available", false),
    ]);

  setText("stat-total-products", totalProducts ?? 0);
  setText("stat-total-categories", totalCategories ?? 0);
  setText("stat-available-products", availableProducts ?? 0);
  setText("stat-unavailable-products", unavailableProducts ?? 0);
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}
