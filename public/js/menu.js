// =========================================================
// CARDÁPIO PÚBLICO — lógica de carregamento e renderização
// =========================================================

const categoryNavEl = document.getElementById("category-nav");
const menuContentEl = document.getElementById("menu-content");
const loadingMessageEl = document.getElementById("loading-message");

const productCardTemplate = document.getElementById("product-card-template");
const categorySectionTemplate = document.getElementById("category-section-template");

init();

async function init() {
  try {
    const [establishment, categories, products] = await Promise.all([
      fetchEstablishmentInfo(),
      fetchCategories(),
      fetchAvailableProducts(),
    ]);

    renderEstablishmentInfo(establishment);
    renderMenu(categories, products);
  } catch (err) {
    // Loga o erro completo no console — é essencial para diagnosticar:
    // - "Failed to fetch" / erro de rede        -> URL errada em config.js ou CORS/CDN bloqueado
    // - status 401 "Invalid API key"             -> anonKey errada ou de outro projeto
    // - status 404 / "relation ... does not exist" -> sql/schema.sql não foi executado nesse projeto
    // - status 42501 "permission denied"         -> falta GRANT ou política RLS de SELECT
    console.error("Erro ao carregar o cardápio:", err);
    loadingMessageEl.textContent =
      "Não foi possível carregar o cardápio agora. Tente novamente em instantes.";

    const detailEl = document.createElement("p");
    detailEl.className = "state-message";
    detailEl.style.fontSize = "11px";
    detailEl.style.opacity = "0.7";
    detailEl.textContent = `Detalhe técnico: ${err?.message || err?.error_description || "veja o console (F12)"}`;
    loadingMessageEl.insertAdjacentElement("afterend", detailEl);
  }
}

// ---------------------------------------------------------
// BUSCA DE DADOS
// ---------------------------------------------------------

async function fetchEstablishmentInfo() {
  // maybeSingle() não lança erro se a linha ainda não existir — nesse caso
  // seguimos com os textos padrão (NOME DO ESTABELECIMENTO etc.).
  const { data, error } = await supabaseClient
    .from("establishment_info")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error) throw error;
  return data;
}

async function fetchCategories() {
  const { data, error } = await supabaseClient
    .from("categories")
    .select("*")
    .order("display_order", { ascending: true });

  if (error) throw error;
  return data || [];
}

async function fetchAvailableProducts() {
  // O cardápio público mostra somente produtos disponíveis.
  const { data, error } = await supabaseClient
    .from("products")
    .select("*")
    .eq("available", true)
    .order("display_order", { ascending: true });

  if (error) throw error;
  return data || [];
}

// ---------------------------------------------------------
// RENDERIZAÇÃO: INFORMAÇÕES DO ESTABELECIMENTO
// ---------------------------------------------------------

function renderEstablishmentInfo(info) {
  if (!info) return;

  const name = info.name || "NOME DO ESTABELECIMENTO";

  document.title = name;
  setText("establishment-name", name);
  setText("footer-name", name);

  // Subtítulo é opcional: só mostra o elemento se houver texto cadastrado.
  const subtitleEl = document.getElementById("establishment-subtitle");
  if (subtitleEl) {
    if (info.subtitle) {
      subtitleEl.textContent = info.subtitle;
      subtitleEl.hidden = false;
    } else {
      subtitleEl.hidden = true;
    }
  }
  setText("footer-address", info.address || "Endereço não informado");
  setText("footer-phone", info.phone || "Contato não informado");

  // Logo
  const logoEl = document.getElementById("logo-placeholder");
  if (info.logo_url) {
    logoEl.innerHTML = `<img src="${escapeAttr(info.logo_url)}" alt="Logo" />`;
    logoEl.style.background = "transparent";
  }

  // Banner
  const bannerEl = document.getElementById("banner-placeholder");
  if (info.banner_url) {
    bannerEl.innerHTML = `<img src="${escapeAttr(info.banner_url)}" alt="Foto do estabelecimento" />`;
  }

  // Instagram (botão do cabeçalho, botão flutuante e rodapé)
  const instagramUrl = info.instagram_url || null;
  [
    "header-instagram-btn",
    "floating-instagram-btn",
    "footer-instagram-btn",
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (instagramUrl) {
      el.href = instagramUrl;
    } else {
      el.style.display = "none";
    }
  });
}

// ---------------------------------------------------------
// RENDERIZAÇÃO: NAVEGAÇÃO + PRODUTOS POR CATEGORIA
// ---------------------------------------------------------

function renderMenu(categories, products) {
  loadingMessageEl.remove();
  categoryNavEl.innerHTML = "";
  menuContentEl.innerHTML = "";

  if (!categories.length) {
    menuContentEl.innerHTML =
      '<p class="state-message">Nenhuma categoria cadastrada ainda.</p>';
    return;
  }

  const productsByCategory = groupProductsByCategory(products);

  categories.forEach((category) => {
    const categoryProducts = productsByCategory[category.id] || [];

    // Botão de navegação (sempre mostra a categoria, mesmo sem produtos)
    const navBtn = document.createElement("button");
    navBtn.type = "button";
    navBtn.className = "category-nav__btn";
    navBtn.textContent = category.name;
    navBtn.addEventListener("click", () => {
      // Marca como ativo imediatamente ao clicar, sem depender do scroll-spy
      // (importante para a última categoria, que nem sempre "ativa" sozinha
      // ao rolar, pois pode não haver mais conteúdo abaixo dela na página).
      categoryNavEl
        .querySelectorAll(".category-nav__btn")
        .forEach((btn) => btn.classList.remove("is-active"));
      navBtn.classList.add("is-active");

      document
        .getElementById(`category-${category.id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    categoryNavEl.appendChild(navBtn);

    // Seção da categoria
    const section = categorySectionTemplate.content.cloneNode(true);
    const sectionEl = section.querySelector(".category-section");
    sectionEl.id = `category-${category.id}`;
    section.querySelector(".category-section__title").textContent = category.name;

    const grid = section.querySelector(".category-section__grid");
    if (categoryProducts.length === 0) {
      const emptyMsg = document.createElement("p");
      emptyMsg.className = "state-message";
      emptyMsg.textContent = "Nenhum produto disponível nesta categoria.";
      grid.appendChild(emptyMsg);
    } else {
      categoryProducts.forEach((product) => {
        grid.appendChild(buildProductCard(product));
      });
    }

    menuContentEl.appendChild(section);
  });
}

function groupProductsByCategory(products) {
  return products.reduce((acc, product) => {
    const key = product.category_id || "sem-categoria";
    if (!acc[key]) acc[key] = [];
    acc[key].push(product);
    return acc;
  }, {});
}

function buildProductCard(product) {
  const card = productCardTemplate.content.cloneNode(true);
  const imageWrapper = card.querySelector(".product-card__image-wrapper");

  if (product.image_url) {
    const img = document.createElement("img");
    img.src = product.image_url;
    img.alt = product.name || "Foto do produto";
    imageWrapper.innerHTML = "";
    imageWrapper.appendChild(img);
  } else {
    imageWrapper.innerHTML = '<span class="image-fallback-text">FOTO DO PRODUTO</span>';
  }

  card.querySelector(".product-card__name").textContent =
    product.name || "NOME DO PRODUTO";
  card.querySelector(".product-card__description").textContent =
    product.description || "DESCRIÇÃO DO PRODUTO";
  card.querySelector(".product-card__price").textContent = formatPrice(product.price);

  return card;
}

// ---------------------------------------------------------
// UTILITÁRIOS
// ---------------------------------------------------------

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function formatPrice(value) {
  const number = Number(value || 0);
  return number.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function escapeAttr(value) {
  return String(value).replace(/"/g, "&quot;");
}

// ---------------------------------------------------------
// ENGRENAGEM DO ADMIN — só funciona no desktop; no mobile fica
// parado no fluxo normal lá embaixo da página.
// ---------------------------------------------------------

(function setupAdminAccessScrollBehavior() {
  const adminBtn = document.getElementById("admin-access-btn");
  if (!adminBtn) return;

  const MOBILE_BREAKPOINT = 640;
  let hideTimeout = null;

  function syncMobileState() {
    if (window.innerWidth <= MOBILE_BREAKPOINT) {
      clearTimeout(hideTimeout);
      adminBtn.classList.remove("is-scrolling");
    }
  }

  syncMobileState();
  window.addEventListener("resize", syncMobileState, { passive: true });

  window.addEventListener(
    "scroll",
    () => {
      if (window.innerWidth <= MOBILE_BREAKPOINT) {
        adminBtn.classList.remove("is-scrolling");
        return;
      }

      adminBtn.classList.add("is-scrolling");
      clearTimeout(hideTimeout);
      hideTimeout = setTimeout(() => {
        adminBtn.classList.remove("is-scrolling");
      }, 500);
    },
    { passive: true }
  );
})();