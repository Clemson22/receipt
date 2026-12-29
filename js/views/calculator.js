import { makeEl, iconButton, toast, confirmDialog, icons } from "../ui.js";
import { calcLineTotal, calcServiceTotal } from "../model.js";
import { newId } from "../utils.js";
import { openCatalogPicker } from "../catalog-picker.js";

function renderReceiptLines(model, container) {
  const fragment = document.createDocumentFragment();
  model.generateReceipt().forEach((line) => {
    const el = makeEl("div");
    switch (line.type) {
      case "divider":
        el.className = "receipt-divider";
        break;
      case "title":
        el.className = "receipt-title";
        el.textContent = line.content;
        break;
      case "id":
        el.className = "receipt-id";
        el.textContent = line.content;
        break;
      case "prepayment": {
        el.className = "prepayment-line";
        const box = makeEl("div", "prepayment-container");
        box.append(
          makeEl("span", "", line.name),
          makeEl("span", "", `${line.price} грн`),
        );
        el.append(box);
        break;
      }
      case "service":
        el.className = "service-title";
        el.textContent = line.content;
        break;
      case "subservice": {
        el.className = "subservice-line";
        const containerEl = makeEl("div", "subservice-container");
        const nameContainer = makeEl("div", "subservice-name-container");
        nameContainer.append(
          makeEl("span", "subservice-name", `${line.number} ${line.name}`),
        );
        const priceContainer = makeEl("div", "subservice-price-container");
        priceContainer.append(makeEl("span", "subservice-price", line.price));
        containerEl.append(nameContainer, priceContainer);
        el.append(containerEl);
        break;
      }
      case "total":
        el.className = "total-line";
        el.append(
          makeEl("span", "", line.label),
          makeEl("span", "", line.value),
        );
        break;
      default:
        el.className = "employee-info";
        line.content.split("\n").forEach((part, index) => {
          if (index > 0) el.append(document.createElement("br"));
          el.append(part);
        });
    }
    fragment.append(el);
  });
  container.innerHTML = "";
  container.append(fragment);
}

export function renderCalculatorView(root, app) {
  root.innerHTML = "";
  const readOnly = Boolean(app.readOnly);

  if (readOnly) {
    const banner = makeEl("div", "readonly-banner");
    const info = makeEl("div", "readonly-info");
    info.append(
      makeEl("strong", "", `Перегляд чека № ${app.model.receiptNumber}`),
      makeEl("span", "", "Чек з історії — редагування недоступне"),
    );
    const backBtn = makeEl("button", "btn btn-secondary btn-sm");
    backBtn.type = "button";
    backBtn.innerHTML = `${icons.arrowLeft}<span>До поточного чека</span>`;
    backBtn.addEventListener("click", () => app.exitReadOnly());
    banner.append(info, backBtn);
    root.append(banner);
  }

  const layout = makeEl("div", "calc-layout");
  const editor = makeEl("section", "calc-editor");
  const preview = makeEl("aside", "calc-preview");

  // ----- Services card
  const servicesCard = makeEl("div", "card");
  const servicesHead = makeEl("div", "card-head");
  servicesHead.append(makeEl("h2", "", "Послуги"));
  const editorTotal = makeEl("span", "pill pill-primary", "0 грн");
  servicesHead.append(editorTotal);
  const servicesList = makeEl("div", "services-list");
  const addServiceBtn = makeEl("button", "btn btn-add-service btn-block");
  addServiceBtn.type = "button";
  addServiceBtn.innerHTML = `${icons.plus}<span>Додати послугу</span>`;
  addServiceBtn.hidden = readOnly;
  servicesCard.append(servicesHead, servicesList, addServiceBtn);

  // ----- Prepayment card (top of editor)
  const prepayCard = makeEl("div", "card prepay-card");
  const prepayHead = makeEl("div", "card-head prepay-head");
  prepayHead.append(
    makeEl("h2", "", "Передплата"),
    makeEl("span", "card-hint", "Не йде до загальної суми"),
  );
  const prepayGrid = makeEl("div", "prepay-grid");
  const prepayName = makeEl("input", "input");
  prepayName.type = "text";
  prepayName.id = "prepaymentName";
  prepayName.maxLength = 100;
  prepayName.placeholder = "Назва передплати";
  const prepayPrice = makeEl("input", "input");
  prepayPrice.type = "number";
  prepayPrice.id = "prepaymentPrice";
  prepayPrice.min = "0";
  prepayPrice.step = "any";
  prepayPrice.inputMode = "decimal";
  prepayPrice.placeholder = "0";
  prepayName.readOnly = readOnly;
  prepayPrice.readOnly = readOnly;
  const prepayNameField = makeEl("div", "field");
  const prepayNameLabel = makeEl("label", "field-label", "Назва");
  prepayNameLabel.htmlFor = "prepaymentName";
  prepayNameField.append(prepayNameLabel, prepayName);
  const prepayPriceField = makeEl("div", "field");
  const prepayPriceLabel = makeEl("label", "field-label", "Сума, грн");
  prepayPriceLabel.htmlFor = "prepaymentPrice";
  prepayPriceField.append(prepayPriceLabel, prepayPrice);
  prepayGrid.append(prepayNameField, prepayPriceField);
  prepayCard.append(prepayHead, prepayGrid);
  editor.append(prepayCard, servicesCard);

  // ----- Employee / Customer cards
  const makeSwitch = (checked, ariaLabel, onChange) => {
    const sw = makeEl("label", "switch");
    sw.title = readOnly ? "Недоступно в перегляді чека" : "Додавати в чек";
    if (readOnly) sw.classList.add("disabled");
    const check = document.createElement("input");
    check.type = "checkbox";
    check.className = "switch-input";
    check.checked = checked !== false;
    check.disabled = readOnly;
    check.setAttribute("aria-label", ariaLabel);
    check.addEventListener("change", () => onChange(check.checked));
    sw.append(check, makeEl("span", "switch-track"));
    return sw;
  };

  const makeField = (labelText, id, placeholder, maxLength) => {
    const field = makeEl("div", "field");
    const label = makeEl("label", "field-label", labelText);
    label.htmlFor = id;
    const input = makeEl("input", "input");
    input.type = "text";
    input.id = id;
    input.placeholder = placeholder;
    input.maxLength = maxLength;
    input.readOnly = readOnly;
    field.append(label, input);
    return { field, input };
  };

  const empName = makeField("ПІБ", "employeeName", "Ім'я виконавця", 100);
  const empPhone = makeField("Телефон", "employeePhone", "Телефон виконавця", 40);
  const custName = makeField("Ім'я", "customerName", "Ім'я замовника", 100);
  const custPhone = makeField("Телефон", "customerPhone", "Телефон замовника", 40);
  const custAddr = makeField("Адреса", "customerAddress", "Адреса замовника", 200);

  const employeeCard = makeEl("div", "card");
  const empHead = makeEl("div", "card-head");
  empHead.append(
    makeEl("h2", "", "Виконавець"),
    makeSwitch(
      app.model.visibility.employee,
      "Додавати виконавця в чек",
      (checked) => {
        app.model.visibility.employee = checked;
        refreshReceipt();
      },
    ),
  );
  employeeCard.append(empHead, empName.field, empPhone.field);

  const customerCard = makeEl("div", "card");
  const custHead = makeEl("div", "card-head");
  custHead.append(
    makeEl("h2", "", "Замовник"),
    makeSwitch(
      app.model.visibility.customer,
      "Додавати замовника в чек",
      (checked) => {
        app.model.visibility.customer = checked;
        refreshReceipt();
      },
    ),
  );
  customerCard.append(custHead, custName.field, custPhone.field, custAddr.field);

  const people = makeEl("div", "two-col");
  people.append(employeeCard, customerCard);
  editor.append(people);

  // ----- Preview
  const previewCard = makeEl("div", "card preview-card");
  const previewHead = makeEl("div", "card-head");
  previewHead.append(makeEl("h2", "", "Попередній перегляд"));
  const draftNumber = makeEl("span", "pill pill-primary");
  previewHead.append(draftNumber);
  const receiptBox = makeEl("div", "receipt-container");
  const receipt = makeEl("div", "receipt");
  receipt.id = "receipt";
  const receiptContent = makeEl("div");
  receiptContent.id = "receiptContent";
  receipt.append(receiptContent);
  receiptBox.append(receipt);

  const actions = makeEl("div", "preview-actions");
  const primaryBtn = makeEl("button", "btn btn-primary btn-block");
  primaryBtn.type = "button";
  primaryBtn.innerHTML = readOnly
    ? `${icons.download}<span>Завантажити PNG</span>`
    : `${icons.save}<span>Зберегти чек</span>`;
  actions.append(primaryBtn);
  previewCard.append(previewHead, receiptBox, actions);
  preview.append(previewCard);

  layout.append(editor, preview);

  // ----- Mobile sticky bar
  const mobileBar = makeEl("div", "mobile-bar");
  const mobileTotalWrap = makeEl("div", "mobile-total");
  mobileTotalWrap.append(makeEl("span", "mobile-total-label", "Разом"));
  const mobileTotal = makeEl("strong", "mobile-total-value", "0 грн");
  mobileTotalWrap.append(mobileTotal);
  const mobilePreviewBtn = makeEl("button", "btn btn-secondary btn-sm");
  mobilePreviewBtn.type = "button";
  mobilePreviewBtn.innerHTML = `${icons.eye}<span>Чек</span>`;
  const mobileActionBtn = makeEl("button", "btn btn-primary btn-sm");
  mobileActionBtn.type = "button";
  mobileActionBtn.innerHTML = readOnly
    ? `${icons.download}<span>PNG</span>`
    : `${icons.save}<span>Зберегти</span>`;
  mobileBar.append(mobileTotalWrap, mobilePreviewBtn, mobileActionBtn);

  root.append(layout, mobileBar);

  function lineTotalText(subservice) {
    const { unitPrice, lineTotal } = calcLineTotal(subservice);
    return unitPrice ? `${lineTotal} грн` : "";
  }

  function renderServices() {
    servicesList.innerHTML = "";
    app.model.services.forEach((service, index) => {
      servicesList.append(createServiceElement(service, index));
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
    nameInput.readOnly = readOnly;
    nameInput.setAttribute("aria-label", "Назва послуги");
    nameInput.addEventListener("input", (e) => {
      service.name = e.target.value;
      refreshReceipt();
    });
    const removeBtn = iconButton("icon-btn danger", icons.close);
    removeBtn.title = "Видалити послугу";
    removeBtn.setAttribute("aria-label", "Видалити послугу");
    removeBtn.addEventListener("click", async () => {
      const ok = await confirmDialog(
        `Видалити послугу «${service.name || "без назви"}» разом із підпослугами?`,
        { title: "Видалення послуги", confirmLabel: "Видалити", danger: true },
      );
      if (!ok) return;
      app.model.removeService(service.id);
      renderServices();
      refreshReceipt();
    });
    header.append(badge, nameInput);
    if (!readOnly) header.append(removeBtn);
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
      app.model.addSubservice(service.id);
      renderServices();
      refreshReceipt();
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
    serviceTotal.title = "Сума по цій послузі";
    if (!readOnly) serviceActions.append(addSubBtn, catalogBtn);
    serviceActions.append(serviceTotal);
    card.append(serviceActions);

    return card;
  }

  function createSubserviceElement(service, subservice) {
    const row = makeEl("div", readOnly ? "subservice readonly" : "subservice");
    row.dataset.id = subservice.id;

    const nameInput = makeEl("input", "input sub-name");
    nameInput.type = "text";
    nameInput.value = subservice.name;
    nameInput.placeholder = "Назва підпослуги";
    nameInput.maxLength = 120;
    nameInput.readOnly = readOnly;
    nameInput.setAttribute("aria-label", "Назва підпослуги");
    nameInput.addEventListener("input", (e) => {
      subservice.name = e.target.value;
      refreshReceipt();
    });

    const priceWrap = makeEl("div", "price-field");
    const priceInput = makeEl("input", "input price-input");
    priceInput.type = "number";
    priceInput.min = "0";
    priceInput.step = "any";
    priceInput.inputMode = "decimal";
    priceInput.placeholder = "0";
    priceInput.value = subservice.price;
    priceInput.readOnly = readOnly;
    priceInput.setAttribute("aria-label", "Ціна");
    priceWrap.append(priceInput, makeEl("span", "suffix", "грн"));

    const qtyField = makeEl("div", "qty-field");
    const qtyLabel = makeEl("label", "qty-label");
    const qtyCheck = makeEl("input", "qty-check");
    qtyCheck.type = "checkbox";
    qtyCheck.title = "Враховувати кількість";
    qtyCheck.checked = subservice.useQuantity === true;
    qtyCheck.disabled = readOnly;
    qtyLabel.append(qtyCheck, makeEl("span", "", "К-ть"));
    const qtyInput = makeEl("input", "input qty-input");
    qtyInput.type = "number";
    qtyInput.min = "1";
    qtyInput.step = "1";
    qtyInput.inputMode = "numeric";
    qtyInput.value = subservice.quantity || 1;
    qtyInput.disabled = !subservice.useQuantity || readOnly;
    qtyInput.setAttribute("aria-label", "Кількість");
    qtyField.append(qtyLabel, qtyInput);

    const lineTotal = makeEl("span", "line-total", lineTotalText(subservice));

    const removeBtn = iconButton("icon-btn danger", icons.close);
    removeBtn.title = "Видалити підпослугу";
    removeBtn.setAttribute("aria-label", "Видалити підпослугу");
    removeBtn.addEventListener("click", () => {
      app.model.removeSubservice(service.id, subservice.id);
      renderServices();
      refreshReceipt();
    });

    priceInput.addEventListener("input", (e) => {
      subservice.price = e.target.value;
      lineTotal.textContent = lineTotalText(subservice);
      refreshReceipt();
    });

    qtyCheck.addEventListener("change", (e) => {
      subservice.useQuantity = e.target.checked;
      qtyInput.disabled = !e.target.checked;
      if (!e.target.checked) {
        qtyInput.value = 1;
        subservice.quantity = 1;
      }
      lineTotal.textContent = lineTotalText(subservice);
      refreshReceipt();
    });

    qtyInput.addEventListener("input", (e) => {
      const value = parseInt(e.target.value, 10);
      subservice.quantity = Number.isFinite(value) && value > 0 ? value : 1;
      lineTotal.textContent = lineTotalText(subservice);
      refreshReceipt();
    });

    row.append(nameInput, priceWrap, qtyField, lineTotal);
    if (!readOnly) row.append(removeBtn);
    return row;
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
        refreshReceipt();
      },
    });
  }

  function updateServiceTotals() {
    servicesList.querySelectorAll(".service-card").forEach((card) => {
      const service = app.model.services.find(
        (item) => item.id === card.dataset.id,
      );
      const badge = card.querySelector(".service-total");
      if (service && badge) {
        badge.textContent = `${calcServiceTotal(service)} грн`;
      }
    });
  }

  function refreshReceipt() {
    renderReceiptLines(app.model, receiptContent);
    const totals = app.model.getTotals();
    editorTotal.textContent = `${totals.total} грн`;
    mobileTotal.textContent = `${totals.total} грн`;
    draftNumber.textContent = `№ ${app.model.receiptNumber}`;
    updateServiceTotals();
    app.persistDraft();
  }

  async function downloadReceiptPng() {
    refreshReceipt();
    if (typeof html2canvas === "undefined") {
      toast("Не вдалося завантажити модуль експорту", "error");
      return false;
    }
    const clone = receipt.cloneNode(true);
    clone.id = "receipt-clone";
    Object.assign(clone.style, {
      position: "absolute",
      left: "-9999px",
      top: "0",
      width: "var(--receipt-width)",
      backgroundColor: "white",
      visibility: "visible",
      opacity: "1",
    });
    document.body.appendChild(clone);

    await new Promise((resolve) => setTimeout(resolve, 200));
    try {
      const canvas = await html2canvas(clone, {
        scale: 2,
        logging: false,
        useCORS: true,
        allowTaint: true,
      });
      const link = document.createElement("a");
      link.download = `receipt-${app.model.receiptNumber}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      clone.remove();
      return true;
    } catch (error) {
      console.error("Error generating receipt:", error);
      clone.remove();
      toast("Не вдалося згенерувати зображення", "error");
      return false;
    }
  }

  let saving = false;
  async function saveAndStartNext() {
    if (saving) return;
    saving = true;
    const original = primaryBtn.innerHTML;
    primaryBtn.disabled = true;
    mobileActionBtn.disabled = true;
    primaryBtn.textContent = "Зберігаємо…";
    try {
      const saved = await app.saveReceiptToHistory();
      if (!saved) return;
      const pngOk = await downloadReceiptPng();
      app.createNextReceipt();
      toast(
        pngOk
          ? "Чек збережено, PNG завантажено. Створено новий чек."
          : "Чек збережено. Створено новий чек.",
      );
      app.renderActiveView();
    } finally {
      saving = false;
      if (primaryBtn.isConnected) {
        primaryBtn.disabled = false;
        mobileActionBtn.disabled = false;
        primaryBtn.innerHTML = original;
      }
    }
  }

  let downloading = false;
  async function downloadOnly() {
    if (downloading) return;
    downloading = true;
    const original = primaryBtn.innerHTML;
    primaryBtn.disabled = true;
    mobileActionBtn.disabled = true;
    primaryBtn.textContent = "Завантаження…";
    try {
      await downloadReceiptPng();
    } finally {
      downloading = false;
      if (primaryBtn.isConnected) {
        primaryBtn.disabled = false;
        mobileActionBtn.disabled = false;
        primaryBtn.innerHTML = original;
      }
    }
  }

  if (readOnly) {
    primaryBtn.addEventListener("click", downloadOnly);
    mobileActionBtn.addEventListener("click", downloadOnly);
  } else {
    primaryBtn.addEventListener("click", saveAndStartNext);
    mobileActionBtn.addEventListener("click", saveAndStartNext);
  }
  mobilePreviewBtn.addEventListener("click", () => {
    previewCard.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  addServiceBtn.addEventListener("click", () => {
    app.model.addService();
    renderServices();
    refreshReceipt();
  });

  prepayName.addEventListener("input", () => {
    app.model.updatePrepayment(prepayName.value, prepayPrice.value);
    refreshReceipt();
  });
  prepayPrice.addEventListener("input", () => {
    app.model.updatePrepayment(prepayName.value, prepayPrice.value);
    refreshReceipt();
  });
  empName.input.addEventListener("input", () => {
    app.model.updateEmployeeInfo(empName.input.value, empPhone.input.value);
    refreshReceipt();
  });
  empPhone.input.addEventListener("input", () => {
    app.model.updateEmployeeInfo(empName.input.value, empPhone.input.value);
    refreshReceipt();
  });
  const updateCustomer = () => {
    app.model.updateCustomerInfo(
      custName.input.value,
      custPhone.input.value,
      custAddr.input.value,
    );
    refreshReceipt();
  };
  custName.input.addEventListener("input", updateCustomer);
  custPhone.input.addEventListener("input", updateCustomer);
  custAddr.input.addEventListener("input", updateCustomer);

  empName.input.value = app.model.employee.name;
  empPhone.input.value = app.model.employee.phone;
  custName.input.value = app.model.customer.name;
  custPhone.input.value = app.model.customer.phone;
  custAddr.input.value = app.model.customer.address;
  prepayName.value = app.model.prepayment.name;
  prepayPrice.value = app.model.prepayment.price;

  renderServices();
  refreshReceipt();
}
