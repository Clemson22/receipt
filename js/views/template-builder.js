import { makeEl, iconButton, toast, confirmDialog, icons, cloudError } from "../ui.js";
import { ReceiptService, calcLineTotal, calcServiceTotal } from "../model.js";
import { newId } from "../utils.js";
import { openCatalogPicker } from "../catalog-picker.js";

export function renderTemplateBuilder(
  root,
  app,
  { template = null, source = "blank", draft = null, templatesCount = 0, onDone = () => {} } = {},
) {
  root.innerHTML = "";
  const editingId = draft ? draft.templateId || null : template?.id || null;
  const isEdit = Boolean(editingId);
  const editorDraft = new ReceiptService();

  if (draft && draft.data) {
    editorDraft.loadData(draft.data);
  } else if (template) {
    editorDraft.loadData(template.data);
  } else if (source === "current") {
    editorDraft.loadData(app.model.toData());
  } else {
    // Пустой конструктор: без значений по умолчанию, только данные текущего пользователя
    editorDraft.services = [];
    editorDraft.employee = { ...app.model.employee };
    editorDraft.customer = { ...app.model.customer };
    editorDraft.prepayment = { ...app.model.prepayment };
    editorDraft.visibility = { ...app.model.visibility };
  }

  let touched = Boolean(draft);

  const page = makeEl("div", "page builder-page");
  const head = makeEl("div", "page-head");
  const titleRow = makeEl("div", "builder-title-row");
  const backBtn = makeEl("button", "btn btn-secondary btn-sm builder-back");
  backBtn.type = "button";
  backBtn.innerHTML = `${icons.arrowLeft}<span>До шаблонів</span>`;
  titleRow.append(
    backBtn,
    makeEl("h2", "", isEdit ? "Редактор шаблону" : "Конструктор шаблону"),
  );
  head.append(titleRow);
  page.append(head);

  // ----- Name card
  const nameCard = makeEl("div", "card");
  const nameField = makeEl("div", "field");
  const nameLabel = makeEl("label", "field-label", "Назва шаблону");
  nameLabel.htmlFor = "builderNameInput";
  const nameInput = makeEl("input", "input");
  nameInput.id = "builderNameInput";
  nameInput.type = "text";
  nameInput.maxLength = 60;
  nameInput.required = true;
  nameInput.placeholder = "Введіть назву шаблону";
  nameInput.value = draft
    ? draft.name || ""
    : template?.name || "";
  nameInput.addEventListener("input", () => {
    touched = true;
    persistDraftState();
  });
  nameField.append(nameLabel, nameInput);
  nameCard.append(nameField);
  page.append(nameCard);

  // ----- Services card
  const servicesCard = makeEl("div", "card");
  const servicesHead = makeEl("div", "card-head");
  servicesHead.append(makeEl("h2", "", "Послуги та ціни за замовчуванням"));
  const builderTotal = makeEl(
    "span",
    "pill pill-primary",
    `${editorDraft.getTotals().total} грн`,
  );
  builderTotal.title = "Сума цін за замовчуванням";
  servicesHead.append(builderTotal);
  const servicesList = makeEl("div", "services-list builder-services");
  const addServiceBtn = makeEl("button", "btn btn-add-service btn-block");
  addServiceBtn.type = "button";
  addServiceBtn.innerHTML = `${icons.plus}<span>Додати послугу</span>`;
  servicesCard.append(servicesHead, servicesList, addServiceBtn);
  page.append(servicesCard);

  // ----- Footer actions
  const actions = makeEl("div", "builder-actions");
  const cancelBtn = makeEl("button", "btn btn-secondary", "Скасувати");
  cancelBtn.type = "button";
  const saveBtn = makeEl("button", "btn btn-primary");
  saveBtn.type = "button";
  saveBtn.innerHTML = `${icons.save}<span>${isEdit ? "Зберегти зміни" : "Зберегти шаблон"}</span>`;
  actions.append(cancelBtn, saveBtn);
  page.append(actions);

  root.append(page);

  function persistDraftState() {
    if (!touched) return;
    const data = editorDraft.toData();
    delete data.number;
    app.saveTemplateDraft({
      templateId: editingId,
      name: nameInput.value,
      data,
    });
  }

  function lineTotalText(subservice) {
    const { unitPrice, lineTotal } = calcLineTotal(subservice);
    return unitPrice ? `${lineTotal} грн` : "";
  }

  function refreshTotals() {
    touched = true;
    servicesList.querySelectorAll(".service-card").forEach((card) => {
      const service = editorDraft.services.find(
        (s) => s.id === card.dataset.id,
      );
      const badge = card.querySelector(".service-total");
      if (service && badge) {
        badge.textContent = `${calcServiceTotal(service)} грн`;
      }
    });
    builderTotal.textContent = `${editorDraft.getTotals().total} грн`;
    persistDraftState();
  }

  function renderServices() {
    servicesList.innerHTML = "";
    editorDraft.services.forEach((service, index) => {
      servicesList.append(createServiceElement(service, index));
    });
  }

  function openCatalogPickerForService(service) {
    openCatalogPicker(app, {
      title: `Кошторис → «${service.name || "Послуга"}»`,
      onPick: (item, qty) => {
        service.subservices.push({
          id: newId(),
          name: item.name,
          price: item.price,
          quantity: qty,
          useQuantity: qty > 1,
        });
        renderServices();
        refreshTotals();
      },
    });
  }

  function createServiceElement(service, index) {
    const card = makeEl("div", "service-card");
    card.dataset.id = service.id;

    const header = makeEl("div", "service-header");
    const badge = makeEl("span", "service-index", String(index + 1));
    const nameInput = makeEl("input", "input service-name-input");
    nameInput.type = "text";
    nameInput.value = service.name;
    nameInput.placeholder = "Назва послуги";
    nameInput.maxLength = 120;
    nameInput.setAttribute("aria-label", "Назва послуги");
    nameInput.addEventListener("input", (e) => {
      service.name = e.target.value;
      touched = true;
      persistDraftState();
    });

    const removeBtn = iconButton("icon-btn danger", icons.close);
    removeBtn.title = "Видалити послугу";
    removeBtn.setAttribute("aria-label", "Видалити послугу");
    removeBtn.addEventListener("click", async () => {
      const ok = await confirmDialog(
        `Видалити послугу «${service.name || "без назви"}» з шаблону?`,
        { title: "Видалення послуги", confirmLabel: "Видалити", danger: true },
      );
      if (!ok) return;
      editorDraft.removeService(service.id);
      renderServices();
      refreshTotals();
    });
    header.append(badge, nameInput, removeBtn);
    card.append(header);

    const subList = makeEl("div", "subservice-list");
    service.subservices.forEach((subservice) => {
      subList.append(createSubserviceElement(service, subservice));
    });
    card.append(subList);

    const serviceActions = makeEl("div", "service-actions");
    const addSubBtn = makeEl("button", "btn btn-secondary btn-sm");
    addSubBtn.type = "button";
    addSubBtn.innerHTML = `${icons.plus}<span>Підпослуга</span>`;
    addSubBtn.addEventListener("click", () => {
      editorDraft.addSubservice(service.id);
      renderServices();
      refreshTotals();
    });
    const catalogBtn = makeEl("button", "btn btn-secondary btn-sm");
    catalogBtn.type = "button";
    catalogBtn.innerHTML = `${icons.catalog}<span>З кошторису</span>`;
    catalogBtn.addEventListener("click", () =>
      openCatalogPickerForService(service),
    );
    const serviceTotal = makeEl(
      "span",
      "pill pill-soft service-total",
      `${calcServiceTotal(service)} грн`,
    );
    serviceTotal.title = "Сума цін за замовчуванням по цій послузі";
    serviceActions.append(addSubBtn, catalogBtn, serviceTotal);
    card.append(serviceActions);

    return card;
  }

  function createSubserviceElement(service, subservice) {
    const row = makeEl("div", "subservice");
    row.dataset.id = subservice.id;

    const nameInput = makeEl("input", "input sub-name");
    nameInput.type = "text";
    nameInput.value = subservice.name;
    nameInput.placeholder = "Назва підпослуги";
    nameInput.maxLength = 120;
    nameInput.setAttribute("aria-label", "Назва підпослуги");
    nameInput.addEventListener("input", (e) => {
      subservice.name = e.target.value;
      touched = true;
      persistDraftState();
    });

    const priceWrap = makeEl("div", "price-field");
    const priceInput = makeEl("input", "input price-input");
    priceInput.type = "number";
    priceInput.min = "0";
    priceInput.step = "any";
    priceInput.inputMode = "decimal";
    priceInput.placeholder = "0";
    priceInput.value = subservice.price;
    priceInput.setAttribute("aria-label", "Ціна за замовчуванням");
    priceWrap.append(priceInput, makeEl("span", "suffix", "грн"));

    const qtyField = makeEl("div", "qty-field");
    const qtyLabel = makeEl("label", "qty-label");
    const qtyCheck = makeEl("input", "qty-check");
    qtyCheck.type = "checkbox";
    qtyCheck.title = "Враховувати кількість";
    qtyCheck.checked = subservice.useQuantity === true;
    qtyLabel.append(qtyCheck, makeEl("span", "", "К-ть"));
    const qtyInput = makeEl("input", "input qty-input");
    qtyInput.type = "number";
    qtyInput.min = "1";
    qtyInput.step = "1";
    qtyInput.inputMode = "numeric";
    qtyInput.value = subservice.quantity || 1;
    qtyInput.disabled = !subservice.useQuantity;
    qtyInput.setAttribute("aria-label", "Кількість за замовчуванням");
    qtyField.append(qtyLabel, qtyInput);

    const lineTotal = makeEl("span", "line-total", lineTotalText(subservice));

    const removeBtn = iconButton("icon-btn danger", icons.close);
    removeBtn.title = "Видалити підпослугу";
    removeBtn.setAttribute("aria-label", "Видалити підпослугу");
    removeBtn.addEventListener("click", () => {
      editorDraft.removeSubservice(service.id, subservice.id);
      renderServices();
      refreshTotals();
    });

    priceInput.addEventListener("input", (e) => {
      subservice.price = e.target.value;
      lineTotal.textContent = lineTotalText(subservice);
      refreshTotals();
    });
    qtyCheck.addEventListener("change", (e) => {
      subservice.useQuantity = e.target.checked;
      qtyInput.disabled = !e.target.checked;
      if (!e.target.checked) {
        qtyInput.value = 1;
        subservice.quantity = 1;
      }
      lineTotal.textContent = lineTotalText(subservice);
      refreshTotals();
    });
    qtyInput.addEventListener("input", (e) => {
      const value = parseInt(e.target.value, 10);
      subservice.quantity = Number.isFinite(value) && value > 0 ? value : 1;
      lineTotal.textContent = lineTotalText(subservice);
      refreshTotals();
    });

    row.append(nameInput, priceWrap, qtyField, lineTotal, removeBtn);
    return row;
  }

  function leave() {
    if (touched) {
      persistDraftState();
      toast("Чернетку шаблону збережено локально", "info");
    }
    onDone();
  }

  backBtn.addEventListener("click", leave);
  cancelBtn.addEventListener("click", leave);
  addServiceBtn.addEventListener("click", () => {
    editorDraft.addService();
    renderServices();
    refreshTotals();
  });

  saveBtn.addEventListener("click", async () => {
    const name = nameInput.value.trim();
    if (!name) {
      toast("Вкажіть назву шаблону", "error");
      nameInput.focus();
      return;
    }
    if (!isEdit && templatesCount >= 5) {
      toast(
        "Можна зберегти не більше 5 шаблонів. Видаліть один, щоб створити новий.",
        "error",
      );
      return;
    }
    const original = saveBtn.innerHTML;
    saveBtn.disabled = true;
    backBtn.disabled = true;
    cancelBtn.disabled = true;
    saveBtn.textContent = "Зберігаємо…";
    try {
      const data = editorDraft.toData();
      delete data.number;
      const saved = await app.store.saveTemplate({
        id: editingId || undefined,
        name,
        data,
      });
      if (app.templateId === saved.id) {
        app.templateName = saved.name;
        app.persistDraft();
      }
      app.clearTemplateDraft();
      toast(isEdit ? "Шаблон оновлено" : "Шаблон збережено");
      onDone();
    } catch (error) {
      saveBtn.disabled = false;
      backBtn.disabled = false;
      cancelBtn.disabled = false;
      saveBtn.innerHTML = original;
      cloudError(error, "Не вдалося зберегти шаблон");
    }
  });

  renderServices();
}
