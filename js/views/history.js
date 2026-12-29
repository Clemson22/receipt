import { makeEl, iconButton, toast, confirmDialog, icons, cloudError } from "../ui.js";
import { errorText, formatDateTime } from "../utils.js";

export function renderHistoryView(root, app) {
  root.innerHTML = "";
  const page = makeEl("div", "page");
  const head = makeEl("div", "page-head page-head-row");
  const headText = makeEl("div");
  const titleRow = makeEl("div", "page-title");
  const pageIcon = makeEl("span", "page-icon");
  pageIcon.innerHTML = icons.history;
  titleRow.append(pageIcon, makeEl("h2", "", "Історія чеків"));
  headText.append(
    titleRow,
    makeEl(
      "p",
      "page-subtitle",
      "Збережені чеки. Відкрийте чек для перегляду та завантаження PNG.",
    ),
  );
  const counter = makeEl("span", "pill pill-soft templates-counter", "0");
  counter.title = "Збережених чеків";
  head.append(headText, counter);
  page.append(head);

  const listCard = makeEl("div", "card");
  const listEl = makeEl("div", "view-list");
  listCard.append(listEl);
  page.append(listCard);
  root.append(page);

  async function loadList() {
    listEl.innerHTML = "";
    listEl.append(makeEl("p", "state-text", "Завантаження…"));
    let receipts;
    try {
      receipts = await app.store.listReceipts();
    } catch (error) {
      listEl.innerHTML = "";
      listEl.append(makeEl("p", "form-error", errorText(error)));
      return;
    }
    listEl.innerHTML = "";
    counter.textContent = String(receipts.length);
    if (!receipts.length) {
      listEl.append(
        makeEl(
          "p",
          "state-text",
          "Збережених чеків ще немає. Створіть чек у калькуляторі та натисніть «Зберегти чек».",
        ),
      );
      return;
    }
    receipts.forEach((record) => {
      const row = makeEl("div", "list-row");
      if (app.historyId === record.id) row.classList.add("list-row-current");
      const rowIcon = makeEl("span", "row-icon");
      rowIcon.innerHTML = icons.history;
      const info = makeEl("div", "list-row-info");
      const customer = record.customer_name || "Без замовника";
      info.append(
        makeEl("span", "list-row-title", `№ ${record.number} · ${customer}`),
        makeEl(
          "span",
          "list-row-meta",
          `${formatDateTime(record.created_at)} · ${record.total} грн`,
        ),
      );
      const actions = makeEl("div", "list-row-actions");

      const openBtn = makeEl("button", "btn btn-primary btn-sm", "Відкрити");
      openBtn.type = "button";
      openBtn.addEventListener("click", () => {
        app.openHistoryReceipt(record);
        toast(`Чек № ${record.number} відкрито (перегляд)`);
        app.navigate("calculator");
      });

      const del = iconButton("icon-btn danger", icons.trash);
      del.title = "Видалити чек";
      del.setAttribute("aria-label", "Видалити чек");
      del.addEventListener("click", async () => {
        const ok = await confirmDialog(
          `Видалити чек № ${record.number} з історії?`,
          { title: "Видалення чека", confirmLabel: "Видалити", danger: true },
        );
        if (!ok) return;
        try {
          await app.store.deleteReceipt(record.id);
          if (app.historyId === record.id) {
            app.historyId = null;
            app.persistDraft();
          }
          await loadList();
          toast("Чек видалено з історії");
        } catch (error) {
          cloudError(error, "Не вдалося видалити чек");
        }
      });

      actions.append(openBtn, del);
      row.append(rowIcon, info, actions);
      listEl.append(row);
    });
  }

  loadList();
}
