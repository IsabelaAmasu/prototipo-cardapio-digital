// =========================================================
// GERENCIAMENTO DE CATEGORIAS — CRUD + reordenação
// =========================================================

const categoriesLoadingEl = document.getElementById("categories-loading");
const categoriesListEl = document.getElementById("categories-list");
const categoryItemTemplate = document.getElementById("category-item-template");
const newCategoryForm = document.getElementById("new-category-form");
const newCategoryNameInput = document.getElementById("new-category-name");

const editCategoryModal = document.getElementById("edit-category-modal");
const editCategoryNameInput = document.getElementById("edit-category-name");

const deleteCategoryModal = document.getElementById("delete-category-modal");
const deleteCategoryTextEl = document.getElementById("delete-category-text");

let categories = [];
let productCountsByCategory = {};
let categoryIdBeingEdited = null;
let categoryIdBeingDeleted = null;

document.addEventListener("admin:authenticated", init);

async function init() {
  await loadCategories();
  renderCategories();

  newCategoryForm.addEventListener("submit", handleCreateCategory);
  document.getElementById("cancel-edit-category-btn").addEventListener("click", closeEditModal);
  document.getElementById("confirm-edit-category-btn").addEventListener("click", confirmEditCategory);
  document.getElementById("cancel-delete-category-btn").addEventListener("click", closeDeleteModal);
  document.getElementById("confirm-delete-category-btn").addEventListener("click", confirmDeleteCategory);
}

// ---------------------------------------------------------
// CARREGAMENTO
// ---------------------------------------------------------

async function loadCategories() {
  const { data: categoryData, error: categoryError } = await supabaseClient
    .from("categories")
    .select("*")
    .order("display_order", { ascending: true });

  if (categoryError) {
    showToast("Erro ao carregar categorias.", "error");
    return;
  }
  categories = categoryData || [];

  const { data: productData, error: productError } = await supabaseClient
    .from("products")
    .select("category_id");

  if (!productError && productData) {
    productCountsByCategory = productData.reduce((acc, p) => {
      if (p.category_id) acc[p.category_id] = (acc[p.category_id] || 0) + 1;
      return acc;
    }, {});
  }
}

// ---------------------------------------------------------
// RENDERIZAÇÃO
// ---------------------------------------------------------

function renderCategories() {
  categoriesLoadingEl.hidden = true;
  categoriesListEl.innerHTML = "";

  if (categories.length === 0) {
    categoriesListEl.innerHTML = '<p class="empty-state">Nenhuma categoria cadastrada ainda.</p>';
    return;
  }

  categories.forEach((category, index) => {
    const item = categoryItemTemplate.content.cloneNode(true);
    item.querySelector(".category-item__name").textContent = category.name;
    const count = productCountsByCategory[category.id] || 0;
    item.querySelector(".category-item__count").textContent =
      `${count} produto${count === 1 ? "" : "s"}`;

    const moveUpBtn = item.querySelector(".move-up-btn");
    const moveDownBtn = item.querySelector(".move-down-btn");
    moveUpBtn.disabled = index === 0;
    moveDownBtn.disabled = index === categories.length - 1;
    moveUpBtn.addEventListener("click", () => moveCategory(index, -1));
    moveDownBtn.addEventListener("click", () => moveCategory(index, 1));

    item.querySelector(".add-product-btn").addEventListener("click", () => {
      window.location.href = `products.html?new=1&category=${category.id}`;
    });
    item.querySelector(".edit-category-btn").addEventListener("click", () => openEditModal(category));
    item.querySelector(".delete-category-btn").addEventListener("click", () => openDeleteModal(category));

    categoriesListEl.appendChild(item);
  });
}

// ---------------------------------------------------------
// CRIAR
// ---------------------------------------------------------

async function handleCreateCategory(event) {
  event.preventDefault();
  const name = newCategoryNameInput.value.trim();
  if (!name) return;

  const nextOrder = categories.length
    ? Math.max(...categories.map((c) => c.display_order || 0)) + 1
    : 1;

  const { error } = await supabaseClient
    .from("categories")
    .insert({ name, display_order: nextOrder });

  if (error) {
    showToast("Erro ao criar categoria.", "error");
    return;
  }

  newCategoryForm.reset();
  showToast("Categoria criada.", "success");
  await loadCategories();
  renderCategories();
}

// ---------------------------------------------------------
// EDITAR NOME
// ---------------------------------------------------------

function openEditModal(category) {
  categoryIdBeingEdited = category.id;
  editCategoryNameInput.value = category.name;
  editCategoryModal.hidden = false;
}

function closeEditModal() {
  categoryIdBeingEdited = null;
  editCategoryModal.hidden = true;
}

async function confirmEditCategory() {
  const newName = editCategoryNameInput.value.trim();
  if (!newName || !categoryIdBeingEdited) return closeEditModal();

  const { error } = await supabaseClient
    .from("categories")
    .update({ name: newName })
    .eq("id", categoryIdBeingEdited);

  closeEditModal();

  if (error) {
    showToast("Erro ao editar categoria.", "error");
    return;
  }

  showToast("Categoria atualizada.", "success");
  await loadCategories();
  renderCategories();
}

// ---------------------------------------------------------
// EXCLUIR (trata produtos vinculados)
// ---------------------------------------------------------

function openDeleteModal(category) {
  categoryIdBeingDeleted = category.id;
  const count = productCountsByCategory[category.id] || 0;

  deleteCategoryTextEl.textContent =
    count > 0
      ? `Esta categoria possui ${count} produto${count === 1 ? "" : "s"} vinculado${count === 1 ? "" : "s"}. ` +
        `Ao excluir, esses produtos deixarão de ter categoria e passarão a aparecer em "Sem categoria" ` +
        `na tela de Produtos, onde você poderá reatribuí-los. Eles não serão excluídos.`
      : "Esta categoria não possui produtos vinculados. Esta ação não pode ser desfeita.";

  deleteCategoryModal.hidden = false;
}

function closeDeleteModal() {
  categoryIdBeingDeleted = null;
  deleteCategoryModal.hidden = true;
}

async function confirmDeleteCategory() {
  if (!categoryIdBeingDeleted) return;

  // A foreign key de products.category_id está configurada com
  // "on delete set null", então os produtos vinculados não são
  // excluídos — apenas ficam sem categoria.
  const { error } = await supabaseClient
    .from("categories")
    .delete()
    .eq("id", categoryIdBeingDeleted);

  closeDeleteModal();

  if (error) {
    showToast("Erro ao excluir categoria.", "error");
    return;
  }

  showToast("Categoria excluída.", "success");
  await loadCategories();
  renderCategories();
}

// ---------------------------------------------------------
// REORDENAR
// ---------------------------------------------------------

async function moveCategory(index, direction) {
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= categories.length) return;

  const current = categories[index];
  const target = categories[targetIndex];

  const currentOrder = current.display_order;
  const targetOrder = target.display_order;

  // Duas atualizações separadas (mais seguro que upsert, que exigiria
  // reenviar todos os campos obrigatórios da linha).
  const [{ error: error1 }, { error: error2 }] = await Promise.all([
    supabaseClient.from("categories").update({ display_order: targetOrder }).eq("id", current.id),
    supabaseClient.from("categories").update({ display_order: currentOrder }).eq("id", target.id),
  ]);

  if (error1 || error2) {
    showToast("Erro ao reordenar categorias.", "error");
    return;
  }

  await loadCategories();
  renderCategories();
}

// ---------------------------------------------------------
// UTILITÁRIOS
// ---------------------------------------------------------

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
