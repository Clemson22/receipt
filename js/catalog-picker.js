import { makeEl, openModal, icons } from "./ui.js";
import { errorText } from "./utils.js";

export async function openCatalogPicker(app, { title, onPick }) {
  const body = makeEl("div", "picker");
  const searchWrap = makeEl("div", "search-field");
  const searchIcon = makeEl("span", "search-icon");
  searchIcon.innerHTML = icons.search;
  const searchInput = makeEl("input", "input");
  searchInput.type = "search";
  searchInput.placeholder = "Пошук товару…";
  searchInput.setAttribute("aria-label", "Пошук товару");
  searchWrap.append(searchIcon, searchInput);
  const listEl = makeEl("div", "picker-list");
  body.append(searchWrap, listEl);
  openModal({ title, body, className: "modal-wide" });
  listEl.append(makeEl("p", "state-text", "Завантаження…"));

  let items = [];
  try {
    items = await app.store.listCatalog();
  } catch (error) {
    listEl.innerHTML = "";
    listEl.append(makeEl("p", "form-error", errorText(error)));
    return;
  }
  if (!items.length) {
    listEl.innerHTML = "";
    listEl.append(
      makeEl(
        "p",
        "state-text",
        "Кошторис порожній. Адміністратор може додати товари в розділі «Кошторис».",
      ),
    );
    return;
  }

  const renderItems = (filter = "") => {
    listEl.innerHTML = "";
    const q = filter.trim().toLowerCase();
    const filtered = items.filter(
      (item) => !q || item.name.toLowerCase().includes(q),
    );
    if (!filtered.length) {
      listEl.append(makeEl("p", "state-text", "Нічого не знайдено"));
      return;
    }
    filtered.forEach((item) => {
      const row = makeEl("div", "picker-row");
      const info = makeEl("div", "picker-info");
      info.append(
        makeEl("span", "picker-name", item.name),
        makeEl("span", "picker-meta", `${item.price} грн / ${item.unit}`),
      );
      const qtyInput = makeEl("input", "input qty-input");
      qtyInput.type = "number";
      qtyInput.min = "1";
      qtyInput.step = "1";
      qtyInput.value = "1";
      qtyInput.inputMode = "numeric";
      qtyInput.setAttribute("aria-label", "Кількість");
      const addBtn = makeEl("button", "btn btn-primary btn-sm", "Додати");
      addBtn.type = "button";
      addBtn.addEventListener("click", () => {
        const qty = Math.max(1, parseInt(qtyInput.value, 10) || 1);
        onPick(item, qty);
        addBtn.innerHTML = icons.check;
        addBtn.disabled = true;
        setTimeout(() => {
          addBtn.textContent = "Додати";
          addBtn.disabled = false;
        }, 700);
      });
      row.append(info, qtyInput, addBtn);
      listEl.append(row);
    });
  };
  renderItems();
  searchInput.addEventListener("input", () => renderItems(searchInput.value));
}
