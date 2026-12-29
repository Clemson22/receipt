import { makeEl, iconButton, toast, confirmDialog, openModal, icons, cloudError } from "../ui.js";
import { errorText, roundMoney } from "../utils.js";

export function renderCatalogView(root, app) {
  root.innerHTML = "";
  const page = makeEl("div", "page");
  const head = makeEl("div", "page-head");
  const titleRow = makeEl("div", "page-title");
  const pageIcon = makeEl("span", "page-icon");
  pageIcon.innerHTML = icons.catalog;
  titleRow.append(pageIcon, makeEl("h2", "", "Кошторис (товари)"));
  head.append(
    titleRow,
    makeEl(
      "p",
      "page-subtitle",
      "Довідник товарів і цін. Усі користувачі можуть додавати позиції з кошторису в чеки, редагування — лише для адміністратора.",
    ),
  );
  page.append(head);

  const toolbarCard = makeEl("div", "card");
  const toolbar = makeEl("div", "catalog-toolbar");
  const searchWrap = makeEl("div", "search-field");
  const searchIcon = makeEl("span", "search-icon");
  searchIcon.innerHTML = icons.search;
  const searchInput = makeEl("input", "input");
  searchInput.type = "search";
  searchInput.placeholder = "Пошук у кошторисі…";
  searchInput.setAttribute("aria-label", "Пошук у кошторисі");
  searchWrap.append(searchIcon, searchInput);
  const addBtn = makeEl("button", "btn btn-primary");
  addBtn.type = "button";
  addBtn.innerHTML = `${icons.plus}<span>Додати товар</span>`;
  toolbar.append(searchWrap, addBtn);
  const stats = makeEl("p", "form-hint catalog-stats", "Усього позицій: 0");
  toolbarCard.append(toolbar, stats);
  page.append(toolbarCard);

  const listCard = makeEl("div", "card");
  const listEl = makeEl("div", "catalog-list");
  listCard.append(listEl);
  page.append(listCard);
  root.append(page);

  let items = [];
  searchInput.addEventListener("input", renderList);

  function renderList() {
    const q = searchInput.value.trim().toLowerCase();
    const filtered = items.filter(
      (item) =>
        !q ||
        item.name.toLowerCase().includes(q) ||
        String(item.unit).toLowerCase().includes(q),
    );
    stats.textContent = `Усього позицій: ${items.length}`;
    listEl.innerHTML = "";
    if (!items.length) {
      listEl.append(
        makeEl(
          "p",
          "state-text",
          "Кошторис порожній. Натисніть «Додати товар», щоб створити першу позицію.",
        ),
      );
      return;
    }
    if (!filtered.length) {
      listEl.append(makeEl("p", "state-text", "Нічого не знайдено"));
      return;
    }
    filtered.forEach((item) => {
      const row = makeEl("div", "catalog-row");
      const info = makeEl("div", "catalog-info");
      info.append(
        makeEl("span", "catalog-name", item.name),
        makeEl("span", "catalog-unit", item.unit),
      );
      const price = makeEl("div", "catalog-price", `${item.price} грн`);
      const actions = makeEl("div", "catalog-actions");

      const editBtn = iconButton("icon-btn", icons.edit);
      editBtn.title = "Редагувати";
      editBtn.setAttribute("aria-label", "Редагувати товар");
      editBtn.addEventListener("click", () => openItemForm(item));

      const delBtn = iconButton("icon-btn danger", icons.trash);
      delBtn.title = "Видалити";
      delBtn.setAttribute("aria-label", "Видалити товар");
      delBtn.addEventListener("click", async () => {
        const ok = await confirmDialog(
          `Видалити товар «${item.name}» з кошторису?`,
          { title: "Видалення товару", confirmLabel: "Видалити", danger: true },
        );
        if (!ok) return;
        try {
          await app.store.deleteCatalogItem(item.id);
          toast("Товар видалено");
          await loadItems();
        } catch (error) {
          cloudError(error, "Не вдалося видалити товар");
        }
      });

      actions.append(editBtn, delBtn);
      row.append(info, price, actions);
      listEl.append(row);
    });
  }

  function openItemForm(item = null) {
    const form = makeEl("form", "form-stack");

    const nameField = makeEl("div", "field");
    const nameLabel = makeEl("label", "field-label", "Назва товару");
    nameLabel.htmlFor = "catalogName";
    const nameInput = makeEl("input", "input");
    nameInput.id = "catalogName";
    nameInput.type = "text";
    nameInput.required = true;
    nameInput.maxLength = 150;
    nameInput.placeholder = "Наприклад: Кабель UTP";
    nameInput.value = item?.name || "";
    nameField.append(nameLabel, nameInput);

    const row = makeEl("div", "form-row");
    const priceField = makeEl("div", "field");
    const priceLabel = makeEl("label", "field-label", "Ціна, грн");
    priceLabel.htmlFor = "catalogPrice";
    const priceInput = makeEl("input", "input");
    priceInput.id = "catalogPrice";
    priceInput.type = "number";
    priceInput.min = "0";
    priceInput.step = "any";
    priceInput.inputMode = "decimal";
    priceInput.required = true;
    priceInput.placeholder = "0";
    priceInput.value = item ? item.price : "";
    priceField.append(priceLabel, priceInput);

    const unitField = makeEl("div", "field");
    const unitLabel = makeEl("label", "field-label", "Одиниця");
    unitLabel.htmlFor = "catalogUnit";
    const unitInput = makeEl("input", "input");
    unitInput.id = "catalogUnit";
    unitInput.type = "text";
    unitInput.maxLength = 20;
    unitInput.placeholder = "шт";
    unitInput.value = item?.unit || "шт";
    unitField.append(unitLabel, unitInput);
    row.append(priceField, unitField);

    const errorEl = makeEl("p", "form-error");
    errorEl.hidden = true;
    const actions = makeEl("div", "modal-actions");
    const cancelBtn = makeEl("button", "btn btn-secondary", "Скасувати");
    cancelBtn.type = "button";
    const saveBtn = makeEl("button", "btn btn-primary", "Зберегти");
    saveBtn.type = "submit";
    actions.append(cancelBtn, saveBtn);

    form.append(nameField, row, errorEl, actions);
    const modal = openModal({
      title: item ? "Редагувати товар" : "Новий товар",
      body: form,
    });
    cancelBtn.addEventListener("click", () => modal.close());

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = nameInput.value.trim();
      const priceRaw = parseFloat(priceInput.value);
      const unit = unitInput.value.trim() || "шт";
      if (!name) {
        nameInput.focus();
        return;
      }
      if (!Number.isFinite(priceRaw) || priceRaw < 0) {
        errorEl.textContent = "Вкажіть коректну ціну";
        errorEl.hidden = false;
        return;
      }
      errorEl.hidden = true;
      saveBtn.disabled = true;
      saveBtn.textContent = "Зберігаємо…";
      try {
        await app.store.saveCatalogItem({
          id: item?.id,
          name,
          price: roundMoney(priceRaw),
          unit,
        });
        modal.close();
        toast(item ? "Товар оновлено" : "Товар додано");
        await loadItems();
      } catch (error) {
        saveBtn.disabled = false;
        saveBtn.textContent = "Зберегти";
        errorEl.textContent = errorText(error);
        errorEl.hidden = false;
      }
    });
  }

  async function loadItems() {
    listEl.innerHTML = "";
    listEl.append(makeEl("p", "state-text", "Завантаження…"));
    try {
      items = await app.store.listCatalog();
      renderList();
    } catch (error) {
      listEl.innerHTML = "";
      listEl.append(makeEl("p", "form-error", errorText(error)));
    }
  }

  addBtn.addEventListener("click", () => openItemForm());
  loadItems();
}
