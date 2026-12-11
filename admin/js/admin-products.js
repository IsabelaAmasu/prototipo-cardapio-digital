// =========================================================
// GERENCIAMENTO DE PRODUTOS — CRUD completo + upload de imagem
// =========================================================

const viewListEl = document.getElementById("view-list");
const viewFormEl = document.getElementById("view-form");
const productsLoadingEl = document.getElementById("products-loading");
const productsByCategoryEl = document.getElementById("products-by-category");

const productForm = document.getElementById("product-form");
const productIdInput = document.getElementById("product-id");
const productNameInput = document.getElementById("product-name");
const productDescriptionInput = document.getElementById("product-description");
const productPriceInput = document.getElementById("product-price");
const productCategorySelect = document.getElementById("product-category");
const productAvailableInput = document.getElementById("product-available");
const productImageInput = document.getElementById("product-image-input");
const productImagePreview = document.getElementById("product-image-preview");
const removeProductImageBtn = document.getElementById("remove-product-image-btn");
const productFormError = document.getElementById("product-form-error");
const formTitleEl = document.getElementById("form-title");
const saveProductBtn = document.getElementById("save-product-btn");

const categoryGroupTemplate = document.getElementById("category-group-template");
const productRowTemplate = document.getElementById("product-row-template");

const deleteModal = document.getElementById("delete-modal");

let allCategories = [];
let allProducts = [];
let selectedImageFile = null;
let currentImageUrl = null;
let originalImageUrl = null; // foto que o produto tinha ao abrir o formulário
let productIdPendingDelete = null;

document.addEventListener("admin:authenticated", init);

async function init() {
  await Promise.all([loadCategories(), loadProducts()]);
  renderProductList();

  document.getElementById("open-new-product-btn").addEventListener("click", () => openForm());
  document.getElementById("cancel-form-btn").addEventListener("click", () => showListView());
  productForm.addEventListener("submit", handleSaveProduct);
  productImageInput.addEventListener("change", handleImagePreview);
  removeProductImageBtn.addEventListener("click", handleRemoveImage);
  document.getElementById("cancel-delete-btn").addEventListener("click", closeDeleteModal);
  document.getElementById("confirm-delete-btn").addEventListener("click", confirmDeleteProduct);

  // Suporte a ?new=1 vindo do dashboard, e ?category=ID vindo da tela de categorias
  const params = new URLSearchParams(window.location.search);
  if (params.has("new")) {
    const preselectCategory = params.get("category") || "";
    openForm(null, preselectCategory);
  }
}

// ---------------------------------------------------------
// CARREGAMENTO DE DADOS
// ---------------------------------------------------------

async function loadCategories() {
  const { data, error } = await supabaseClient
    .from("categories")
    .select("*")
    .order("display_order", { ascending: true });

  if (error) {
    showToast("Erro ao carregar categorias.", "error");
    return;
  }
  allCategories = data || [];
  populateCategorySelect();
}

async function loadProducts() {
  const { data, error } = await supabaseClient
    .from("products")
    .select("*")
    .order("display_order", { ascending: true });

  if (error) {
    showToast("Erro ao carregar produtos.", "error");
    return;
  }
  allProducts = data || [];
}

function populateCategorySelect() {
  productCategorySelect.innerHTML = "";
  if (allCategories.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "Nenhuma categoria cadastrada";
    productCategorySelect.appendChild(opt);
    return;
  }
  allCategories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat.id;
    opt.textContent = cat.name;
    productCategorySelect.appendChild(opt);
  });
}

// ---------------------------------------------------------
// RENDERIZAÇÃO DA LISTAGEM (agrupada por categoria)
// ---------------------------------------------------------

function renderProductList() {
  productsLoadingEl.hidden = true;
  productsByCategoryEl.innerHTML = "";

  if (allCategories.length === 0) {
    productsByCategoryEl.innerHTML =
      '<p class="empty-state">Nenhuma categoria cadastrada. Crie uma categoria primeiro.</p>';
    return;
  }

  allCategories.forEach((category) => {
    const productsInCategory = allProducts.filter((p) => p.category_id === category.id);

    const group = categoryGroupTemplate.content.cloneNode(true);
    group.querySelector(".category-group__title").textContent =
      `${category.name} (${productsInCategory.length})`;

    const list = group.querySelector(".category-group__list");

    if (productsInCategory.length === 0) {
      list.innerHTML = '<p class="empty-state">Nenhum produto nesta categoria.</p>';
    } else {
      productsInCategory.forEach((product) => {
        list.appendChild(buildProductRow(product));
      });
    }

    productsByCategoryEl.appendChild(group);
  });

  // Produtos sem categoria (ex.: categoria foi excluída)
  const orphanProducts = allProducts.filter(
    (p) => !allCategories.some((c) => c.id === p.category_id)
  );
  if (orphanProducts.length > 0) {
    const group = categoryGroupTemplate.content.cloneNode(true);
    group.querySelector(".category-group__title").textContent = `Sem categoria (${orphanProducts.length})`;
    const list = group.querySelector(".category-group__list");
    orphanProducts.forEach((product) => list.appendChild(buildProductRow(product)));
    productsByCategoryEl.appendChild(group);
  }
}

function buildProductRow(product) {
  const row = productRowTemplate.content.cloneNode(true);
  const thumb = row.querySelector(".product-row__thumb");

  if (product.image_url) {
    thumb.innerHTML = `<img src="${escapeAttr(product.image_url)}" alt="" />`;
  } else {
    thumb.textContent = "FOTO";
  }

  row.querySelector(".product-row__name").textContent = product.name || "NOME DO PRODUTO";
  row.querySelector(".product-row__desc").textContent =
    product.description || "DESCRIÇÃO DO PRODUTO";
  row.querySelector(".product-row__price").textContent = formatPrice(product.price);

  const tag = row.querySelector(".tag");
  if (product.available) {
    tag.textContent = "Disponível";
    tag.classList.add("tag--available");
  } else {
    tag.textContent = "Indisponível";
    tag.classList.add("tag--unavailable");
  }

  row.querySelector(".edit-btn").addEventListener("click", () => openForm(product));
  row.querySelector(".delete-btn").addEventListener("click", () => openDeleteModal(product.id));

  return row;
}

// ---------------------------------------------------------
// FORMULÁRIO: ABRIR / FECHAR
// ---------------------------------------------------------

function openForm(product = null, preselectCategoryId = "") {
  productForm.reset();
  hideFormError();
  selectedImageFile = null;
  currentImageUrl = null;
  originalImageUrl = null;

  if (product) {
    formTitleEl.textContent = "Editar produto";
    productIdInput.value = product.id;
    productNameInput.value = product.name || "";
    productDescriptionInput.value = product.description || "";
    productPriceInput.value = product.price ?? "";
    productCategorySelect.value = product.category_id || "";
    productAvailableInput.checked = !!product.available;
    currentImageUrl = product.image_url || null;
    originalImageUrl = product.image_url || null;
    renderImagePreview(currentImageUrl);
  } else {
    formTitleEl.textContent = "Adicionar produto";
    productIdInput.value = "";
    productAvailableInput.checked = true;
    if (preselectCategoryId) productCategorySelect.value = preselectCategoryId;
    renderImagePreview(null);
  }

  viewListEl.hidden = true;
  viewFormEl.hidden = false;
  window.scrollTo({ top: 0 });
}

function handleRemoveImage() {
  // Limpa a seleção/foto atual e volta para o placeholder cinza
  // "FOTO DO PRODUTO". A remoção só é persistida de fato quando o
  // formulário é salvo.
  selectedImageFile = null;
  currentImageUrl = null;
  productImageInput.value = "";
  renderImagePreview(null);
}

function showListView() {
  viewFormEl.hidden = true;
  viewListEl.hidden = false;
  // Remove query params (?new=1) para não reabrir o formulário ao voltar
  window.history.replaceState({}, "", "products.html");
}

function handleImagePreview(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  selectedImageFile = file;
  const reader = new FileReader();
  reader.onload = (e) => renderImagePreview(e.target.result);
  reader.readAsDataURL(file);
}

function renderImagePreview(src) {
  if (src) {
    productImagePreview.innerHTML = `<img src="${escapeAttr(src)}" alt="" />`;
    removeProductImageBtn.hidden = false;
  } else {
    productImagePreview.innerHTML = "FOTO DO PRODUTO";
    removeProductImageBtn.hidden = true;
  }
}

// ---------------------------------------------------------
// SALVAR (criar ou editar)
// ---------------------------------------------------------

async function handleSaveProduct(event) {
  event.preventDefault();
  hideFormError();

  const name = productNameInput.value.trim();
  const price = parseFloat(productPriceInput.value);
  const categoryId = productCategorySelect.value;

  if (!name) return showFormError("Informe o nome do produto.");
  if (isNaN(price) || price < 0) return showFormError("Informe um preço válido.");
  if (!categoryId) return showFormError("Selecione uma categoria.");

  setSaving(true);

  try {
    let imageUrl = currentImageUrl;

    if (selectedImageFile) {
      imageUrl = await uploadProductImage(selectedImageFile);
    }

    const payload = {
      name,
      description: productDescriptionInput.value.trim(),
      price,
      category_id: categoryId,
      available: productAvailableInput.checked,
      image_url: imageUrl,
    };

    const existingId = productIdInput.value;

    if (existingId) {
      const { error } = await supabaseClient.from("products").update(payload).eq("id", existingId);
      if (error) throw error;
      showToast("Produto atualizado com sucesso.", "success");
    } else {
      const { error } = await supabaseClient.from("products").insert(payload);
      if (error) throw error;
      showToast("Produto adicionado com sucesso.", "success");
    }

    // Se a foto mudou (foi trocada) ou foi removida, apaga o arquivo antigo
    // do Storage para não acumular imagens órfãs. É "melhor esforço": se
    // falhar, não impede o salvamento do produto.
    if (originalImageUrl && originalImageUrl !== imageUrl) {
      deleteProductImageFile(originalImageUrl);
    }

    await loadProducts();
    renderProductList();
    showListView();
  } catch (err) {
    console.error(err);
    showFormError("Não foi possível salvar o produto. Tente novamente.");
  } finally {
    setSaving(false);
  }
}

async function deleteProductImageFile(publicUrl) {
  const path = extractStoragePath(publicUrl, "product-images");
  if (!path) return;
  try {
    await supabaseClient.storage.from("product-images").remove([path]);
  } catch (err) {
    console.warn("Não foi possível remover o arquivo antigo do Storage:", err);
  }
}

function extractStoragePath(publicUrl, bucket) {
  if (!publicUrl) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return publicUrl.slice(idx + marker.length);
}

async function uploadProductImage(file) {
  const fileExt = file.name.split(".").pop();
  const filePath = `products/${crypto.randomUUID()}.${fileExt}`;

  const { error: uploadError } = await supabaseClient.storage
    .from("product-images")
    .upload(filePath, file, { cacheControl: "3600", upsert: false });

  if (uploadError) throw uploadError;

  const { data } = supabaseClient.storage.from("product-images").getPublicUrl(filePath);
  return data.publicUrl;
}

// ---------------------------------------------------------
// EXCLUSÃO (com confirmação)
// ---------------------------------------------------------

function openDeleteModal(productId) {
  productIdPendingDelete = productId;
  deleteModal.hidden = false;
}

function closeDeleteModal() {
  productIdPendingDelete = null;
  deleteModal.hidden = true;
}

async function confirmDeleteProduct() {
  if (!productIdPendingDelete) return;

  const productBeingDeleted = allProducts.find((p) => p.id === productIdPendingDelete);

  const { error } = await supabaseClient
    .from("products")
    .delete()
    .eq("id", productIdPendingDelete);

  closeDeleteModal();

  if (error) {
    showToast("Erro ao excluir produto.", "error");
    return;
  }

  // Limpeza best-effort do arquivo de imagem no Storage, se houver.
  if (productBeingDeleted?.image_url) {
    deleteProductImageFile(productBeingDeleted.image_url);
  }

  showToast("Produto excluído.", "success");
  await loadProducts();
  renderProductList();
}

// ---------------------------------------------------------
// UTILITÁRIOS DE UI
// ---------------------------------------------------------

function setSaving(isSaving) {
  saveProductBtn.disabled = isSaving;
  saveProductBtn.textContent = isSaving ? "Salvando..." : "Salvar";
}

function showFormError(message) {
  productFormError.textContent = message;
  productFormError.hidden = false;
}

function hideFormError() {
  productFormError.hidden = true;
}

let toastTimeout = null;
function showToast(message, type = "success") {
  const toastEl = document.getElementById("toast");
  toastEl.textContent = message;
  toastEl.className = `toast toast--${type}`;
  toastEl.hidden = false;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.hidden = true;
  }, 3000);
}

function formatPrice(value) {
  const number = Number(value || 0);
  return number.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function escapeAttr(value) {
  return String(value).replace(/"/g, "&quot;");
}
