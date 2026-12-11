// =========================================================
// CONFIGURAÇÕES DO ESTABELECIMENTO
// =========================================================

const settingsForm = document.getElementById("settings-form");
const nameInput = document.getElementById("name-input");
const subtitleInput = document.getElementById("subtitle-input");
const instagramInput = document.getElementById("instagram-input");
const phoneInput = document.getElementById("phone-input");
const addressInput = document.getElementById("address-input");
const logoInput = document.getElementById("logo-input");
const bannerInput = document.getElementById("banner-input");
const logoPreview = document.getElementById("logo-preview");
const bannerPreview = document.getElementById("banner-preview");
const removeLogoBtn = document.getElementById("remove-logo-btn");
const removeBannerBtn = document.getElementById("remove-banner-btn");
const settingsFormError = document.getElementById("settings-form-error");
const saveSettingsBtn = document.getElementById("save-settings-btn");

let currentLogoUrl = null;
let currentBannerUrl = null;
let originalLogoUrl = null; // valor salvo no banco ao abrir a página
let originalBannerUrl = null;
let selectedLogoFile = null;
let selectedBannerFile = null;

document.addEventListener("admin:authenticated", init);

async function init() {
  await loadSettings();

  logoInput.addEventListener("change", (e) => handlePreview(e, logoPreview, (file) => (selectedLogoFile = file), removeLogoBtn));
  bannerInput.addEventListener("change", (e) => handlePreview(e, bannerPreview, (file) => (selectedBannerFile = file), removeBannerBtn));
  removeLogoBtn.addEventListener("click", () => handleRemoveImage("logo"));
  removeBannerBtn.addEventListener("click", () => handleRemoveImage("banner"));
  settingsForm.addEventListener("submit", handleSave);
}

async function loadSettings() {
  const { data, error } = await supabaseClient
    .from("establishment_info")
    .select("*")
    .eq("id", 1)
    .single();

  if (error) {
    showToast("Erro ao carregar informações.", "error");
    return;
  }

  nameInput.value = data.name || "";
  subtitleInput.value = data.subtitle || "";
  instagramInput.value = data.instagram_url || "";
  phoneInput.value = data.phone || "";
  addressInput.value = data.address || "";
  currentLogoUrl = data.logo_url || null;
  currentBannerUrl = data.banner_url || null;
  originalLogoUrl = currentLogoUrl;
  originalBannerUrl = currentBannerUrl;

  if (currentLogoUrl) {
    logoPreview.innerHTML = `<img src="${escapeAttr(currentLogoUrl)}" alt="" />`;
    removeLogoBtn.hidden = false;
  }
  if (currentBannerUrl) {
    bannerPreview.innerHTML = `<img src="${escapeAttr(currentBannerUrl)}" alt="" />`;
    removeBannerBtn.hidden = false;
  }
}

function handlePreview(event, previewEl, setFile, removeBtn) {
  const file = event.target.files?.[0];
  if (!file) return;
  setFile(file);
  const reader = new FileReader();
  reader.onload = (e) => {
    previewEl.innerHTML = `<img src="${escapeAttr(e.target.result)}" alt="" />`;
    removeBtn.hidden = false;
  };
  reader.readAsDataURL(file);
}

function handleRemoveImage(which) {
  // Volta para o placeholder cinza. A remoção só é persistida de fato
  // quando o formulário é salvo.
  if (which === "logo") {
    selectedLogoFile = null;
    currentLogoUrl = null;
    logoInput.value = "";
    logoPreview.innerHTML = "LOGO";
    removeLogoBtn.hidden = true;
  } else {
    selectedBannerFile = null;
    currentBannerUrl = null;
    bannerInput.value = "";
    bannerPreview.innerHTML = "FOTO DO ESTABELECIMENTO";
    removeBannerBtn.hidden = true;
  }
}

async function handleSave(event) {
  event.preventDefault();
  hideFormError();
  setSaving(true);

  try {
    let logoUrl = currentLogoUrl;
    let bannerUrl = currentBannerUrl;

    if (selectedLogoFile) {
      logoUrl = await uploadEstablishmentImage(selectedLogoFile, "logo");
    }
    if (selectedBannerFile) {
      bannerUrl = await uploadEstablishmentImage(selectedBannerFile, "banner");
    }

    const payload = {
      name: nameInput.value.trim() || "NOME DO ESTABELECIMENTO",
      subtitle: subtitleInput.value.trim() || null,
      instagram_url: instagramInput.value.trim() || null,
      phone: phoneInput.value.trim() || null,
      address: addressInput.value.trim() || null,
      logo_url: logoUrl,
      banner_url: bannerUrl,
    };

    const { error } = await supabaseClient
      .from("establishment_info")
      .update(payload)
      .eq("id", 1);

    if (error) throw error;

    // Limpeza best-effort dos arquivos antigos no Storage quando a foto
    // foi trocada ou removida. Não impede o salvamento se falhar.
    if (originalLogoUrl && originalLogoUrl !== logoUrl) {
      deleteEstablishmentImageFile(originalLogoUrl);
    }
    if (originalBannerUrl && originalBannerUrl !== bannerUrl) {
      deleteEstablishmentImageFile(originalBannerUrl);
    }

    currentLogoUrl = logoUrl;
    currentBannerUrl = bannerUrl;
    originalLogoUrl = logoUrl;
    originalBannerUrl = bannerUrl;
    selectedLogoFile = null;
    selectedBannerFile = null;

    showToast("Informações atualizadas com sucesso.", "success");
  } catch (err) {
    console.error(err);
    showFormError("Não foi possível salvar as alterações. Tente novamente.");
  } finally {
    setSaving(false);
  }
}

async function deleteEstablishmentImageFile(publicUrl) {
  const path = extractStoragePath(publicUrl, "establishment-images");
  if (!path) return;
  try {
    await supabaseClient.storage.from("establishment-images").remove([path]);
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

async function uploadEstablishmentImage(file, prefix) {
  const fileExt = file.name.split(".").pop();
  const filePath = `${prefix}/${crypto.randomUUID()}.${fileExt}`;

  const { error: uploadError } = await supabaseClient.storage
    .from("establishment-images")
    .upload(filePath, file, { cacheControl: "3600", upsert: false });

  if (uploadError) throw uploadError;

  const { data } = supabaseClient.storage.from("establishment-images").getPublicUrl(filePath);
  return data.publicUrl;
}

function setSaving(isSaving) {
  saveSettingsBtn.disabled = isSaving;
  saveSettingsBtn.textContent = isSaving ? "Salvando..." : "Salvar alterações";
}

function showFormError(message) {
  settingsFormError.textContent = message;
  settingsFormError.hidden = false;
}

function hideFormError() {
  settingsFormError.hidden = true;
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

function escapeAttr(value) {
  return String(value).replace(/"/g, "&quot;");
}
