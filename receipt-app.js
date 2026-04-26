class ReceiptApp {
  constructor() {
    this.service = new ReceiptService();
    this.initElements();
    this.initEventListeners();
    this.render();
    this.setupAutoUpdate();
    this.loadFromLocalStorage(false);
  }

  initElements() {
    this.elements = {
      servicesContainer: document.getElementById("services"),
      addServiceBtn: document.getElementById("addServiceBtn"),
      downloadBtn: document.getElementById("downloadReceiptBtn"),
      receiptContent: document.getElementById("receiptContent"),
      employeeName: document.getElementById("employeeName"),
      employeePhone: document.getElementById("employeePhone"),
      customerName: document.getElementById("customerName"),
      customerPhone: document.getElementById("customerPhone"),
      customerAddress: document.getElementById("customerAddress"),
      prepaymentName: document.getElementById("prepaymentName"),
      prepaymentPrice: document.getElementById("prepaymentPrice"),
      saveTemplateBtn: document.getElementById("saveTemplateBtn"),
      loadTemplateBtn: document.getElementById("loadTemplateBtn"),
      resetTemplateBtn: document.getElementById("resetTemplateBtn"),
    };
  }

  initEventListeners() {
    if (this.elements.addServiceBtn)
      this.elements.addServiceBtn.addEventListener("click", () =>
        this.addService(),
      );
    if (this.elements.downloadBtn)
      this.elements.downloadBtn.addEventListener("click", () =>
        this.downloadReceipt(),
      );

    if (this.elements.employeeName)
      this.elements.employeeName.addEventListener("input", () =>
        this.updateEmployeeInfo(),
      );
    if (this.elements.employeePhone)
      this.elements.employeePhone.addEventListener("input", () =>
        this.updateEmployeeInfo(),
      );
    if (this.elements.customerName)
      this.elements.customerName.addEventListener("input", () =>
        this.updateCustomerInfo(),
      );
    if (this.elements.customerPhone)
      this.elements.customerPhone.addEventListener("input", () =>
        this.updateCustomerInfo(),
      );
    if (this.elements.customerAddress)
      this.elements.customerAddress.addEventListener("input", () =>
        this.updateCustomerInfo(),
      );
    if (this.elements.prepaymentName)
      this.elements.prepaymentName.addEventListener("input", () =>
        this.updatePrepayment(),
      );
    if (this.elements.prepaymentPrice)
      this.elements.prepaymentPrice.addEventListener("input", () =>
        this.updatePrepayment(),
      );

    if (this.elements.saveTemplateBtn)
      this.elements.saveTemplateBtn.addEventListener("click", () =>
        this.saveToLocalStorage(),
      );
    if (this.elements.loadTemplateBtn)
      this.elements.loadTemplateBtn.addEventListener("click", () =>
        this.loadFromLocalStorage(),
      );
    if (this.elements.resetTemplateBtn)
      this.elements.resetTemplateBtn.addEventListener("click", () =>
        this.loadInitialTemplate(),
      );
  }

  setupAutoUpdate() {
    this.elements.servicesContainer?.addEventListener("input", () => {
      this.generateReceipt();
    });
  }

  updateEmployeeInfo() {
    this.service.updateEmployeeInfo(
      this.elements.employeeName.value,
      this.elements.employeePhone.value,
    );
    this.generateReceipt();
  }

  updateCustomerInfo() {
    this.service.updateCustomerInfo(
      this.elements.customerName.value,
      this.elements.customerPhone.value,
      this.elements.customerAddress.value,
    );
    this.generateReceipt();
  }

  updatePrepayment() {
    this.service.updatePrepayment(
      this.elements.prepaymentName.value,
      this.elements.prepaymentPrice.value,
    );
    this.generateReceipt();
  }

  render() {
    this.renderServices();
    this.generateReceipt();
  }

  renderServices() {
    if (!this.elements.servicesContainer) return;
    this.elements.servicesContainer.innerHTML = "";
    this.service.services.forEach((service) => {
      this.elements.servicesContainer.appendChild(
        this.createServiceElement(service),
      );
    });
  }

  createServiceElement(service) {
    const serviceEl = document.createElement("div");
    serviceEl.className = "service-card";
    serviceEl.dataset.id = service.id;

    const header = document.createElement("div");
    header.className = "service-header";

    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = service.name;
    nameInput.placeholder = "Назва послуги";
    nameInput.addEventListener("input", (e) => {
      service.name = e.target.value;
      this.generateReceipt();
    });

    const removeBtn = document.createElement("button");
    removeBtn.className = "btn btn-danger service-delete-btn";
    removeBtn.innerHTML = "×";
    removeBtn.title = "Видалити послугу";
    removeBtn.addEventListener("click", () => {
      this.service.removeService(service.id);
      this.generateReceipt();
      this.renderServices();
    });

    header.append(nameInput, removeBtn);
    serviceEl.append(header);

    // Підпослуги
    service.subservices.forEach((subservice) => {
      const subEl = document.createElement("div");
      subEl.className = "subservice";

      const inputsContainer = document.createElement("div");
      inputsContainer.className = "subservice-inputs";

      // Checkbox для кількості
      const qtyCheck = document.createElement("input");
      qtyCheck.type = "checkbox";
      qtyCheck.className = "qty-check";
      qtyCheck.title = "Враховувати кількість";
      qtyCheck.checked = subservice.useQuantity === true;

      const qtyLabel = document.createElement("label");
      qtyLabel.className = "qty-label";
      qtyLabel.textContent = "К-ть";
      qtyLabel.prepend(qtyCheck); // вставимо чекбокс у лейблу

      // Поле кількості
      const quantityInput = document.createElement("input");
      quantityInput.type = "number";
      quantityInput.value = subservice.quantity || 1;
      quantityInput.placeholder = "1";
      quantityInput.className = "qty-input";
      quantityInput.min = "1";
      quantityInput.step = "1";
      quantityInput.disabled = !subservice.useQuantity;

      // Оновлення властивості useQuantity через чекбокс
      qtyCheck.addEventListener("change", (e) => {
        subservice.useQuantity = e.target.checked;
        quantityInput.disabled = !e.target.checked;
        if (!e.target.checked) {
          quantityInput.value = 1; // скидаємо на 1
          subservice.quantity = 1;
        }
        this.generateReceipt();
      });

      quantityInput.addEventListener("input", (e) => {
        subservice.quantity = parseInt(e.target.value) || 1;
        this.generateReceipt();
      });

      // Поле назви
      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.value = subservice.name;
      nameInput.placeholder = "Назва підпослуги";
      nameInput.addEventListener("input", (e) => {
        subservice.name = e.target.value;
        this.generateReceipt();
      });

      // Поле ціни
      const priceInput = document.createElement("input");
      priceInput.type = "number";
      priceInput.value = subservice.price;
      priceInput.placeholder = "Ціна";
      priceInput.className = "price-input";
      priceInput.addEventListener("input", (e) => {
        subservice.price = parseFloat(e.target.value) || 0;
        this.generateReceipt();
      });

      // Збираємо ряд: чекбокс-лейбл, інпут кількості, назва, ціна
      inputsContainer.append(qtyLabel, quantityInput, nameInput, priceInput);

      const removeBtn = document.createElement("button");
      removeBtn.className = "btn btn-danger subservice-delete-btn";
      removeBtn.innerHTML = "×";
      removeBtn.title = "Видалити підпослугу";
      removeBtn.addEventListener("click", () => {
        this.service.removeSubservice(service.id, subservice.id);
        this.generateReceipt();
        this.renderServices();
      });

      subEl.append(inputsContainer, removeBtn);
      serviceEl.append(subEl);
    });

    const addSubBtn = document.createElement("button");
    addSubBtn.className = "btn";
    addSubBtn.innerHTML = "+ Додати підпослугу";
    addSubBtn.addEventListener("click", () => {
      this.service.addSubservice(service.id);
      this.renderServices();
    });
    serviceEl.append(addSubBtn);

    return serviceEl;
  }

  addService() {
    this.service.addService();
    this.renderServices();
  }

  generateReceipt() {
    if (!this.elements.receiptContent) return;

    const fragment = document.createDocumentFragment();
    const lines = this.service.generateReceipt();

    lines.forEach((line) => {
      const el = document.createElement("div");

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
        case "prepayment":
          el.className = "prepayment-line";
          el.innerHTML = `
            <div class="prepayment-container">
              <span>${line.name}</span>
              <span>${line.price} грн</span>
            </div>
          `;
          break;
        case "service":
          el.className = "service-title";
          el.textContent = line.content;
          break;
        case "subservice":
          el.className = "subservice-line";
          const displayName = line.name;
          el.innerHTML = `
            <div class="subservice-container">
              <div class="subservice-name-container">
                <span class="subservice-name">${line.number} ${displayName}</span>
              </div>
              <div class="subservice-price-container">
                <span class="subservice-price">${line.price}</span>
              </div>
            </div>
          `;
          break;
        case "total":
          el.className = "total-line";
          el.innerHTML = `
            <span>${line.label}</span>
            <span>${line.value}</span>
          `;
          break;
        default:
          el.className = "employee-info";
          el.innerHTML = line.content;
      }

      fragment.appendChild(el);
    });

    this.elements.receiptContent.innerHTML = "";
    this.elements.receiptContent.appendChild(fragment);
  }

  downloadReceipt() {
    this.generateReceipt();
    const receipt = document.getElementById("receipt");
    const originalButtonText = this.elements.downloadBtn.innerHTML;
    this.elements.downloadBtn.innerHTML = "Generating...";
    this.elements.downloadBtn.disabled = true;

    const clone = receipt.cloneNode(true);
    clone.id = "receipt-clone";

    const cloneStyles = {
      position: "absolute",
      left: "-9999px",
      top: "0",
      width: "var(--receipt-width)",
      backgroundColor: "white",
      visibility: "visible",
      opacity: "1",
    };

    Object.assign(clone.style, cloneStyles);
    document.body.appendChild(clone);

    setTimeout(() => {
      html2canvas(clone, {
        scale: 2,
        logging: false,
        useCORS: true,
        allowTaint: true,
      })
        .then((canvas) => {
          const link = document.createElement("a");
          link.download = "receipt.png";
          link.href = canvas.toDataURL("image/png");
          link.click();
          clone.remove();
          this.elements.downloadBtn.innerHTML = originalButtonText;
          this.elements.downloadBtn.disabled = false;
        })
        .catch((error) => {
          console.error("Error generating receipt:", error);
          clone.remove();
          this.elements.downloadBtn.innerHTML = originalButtonText;
          this.elements.downloadBtn.disabled = false;
        });
    }, 200);
  }

  saveToLocalStorage() {
    if (
      confirm(
        "Ви впевнені, що хочете зберегти поточний шаблон? Це перезапише попереднє збереження.",
      )
    ) {
      const template = {
        services: this.service.services,
        employee: this.service.employee,
        customer: this.service.customer,
        prepayment: this.service.prepayment,
      };
      localStorage.setItem("receiptTemplate", JSON.stringify(template));

      const alert = document.createElement("div");
      alert.className = "alert-success";
      alert.textContent = "Шаблон успішно збережено!";
      document.body.appendChild(alert);
      setTimeout(() => alert.remove(), 3000);
    }
  }

  loadInitialTemplate() {
    if (
      confirm(
        "Ви впевнені, що хочете завантажити початковий шаблон? Це видалить поточні дані.",
      )
    ) {
      this.service = new ReceiptService();

      this.elements.employeeName.value = this.service.employee.name;
      this.elements.employeePhone.value = this.service.employee.phone;
      this.elements.customerName.value = this.service.customer.name;
      this.elements.customerPhone.value = this.service.customer.phone;
      this.elements.customerAddress.value = this.service.customer.address;
      this.elements.prepaymentName.value = this.service.prepayment.name;
      this.elements.prepaymentPrice.value = this.service.prepayment.price;

      this.renderServices();
      this.generateReceipt();

      const alert = document.createElement("div");
      alert.className = "alert-success";
      alert.textContent = "Початковий шаблон успішно завантажено!";
      document.body.appendChild(alert);
      setTimeout(() => alert.remove(), 3000);
    }
  }

  loadFromLocalStorage(showConfirmation = true) {
    const savedTemplate = localStorage.getItem("receiptTemplate");
    if (savedTemplate) {
      const shouldLoad =
        !showConfirmation ||
        confirm(
          "Ви впевнені, що хочете завантажити збережений шаблон? Це перезапише поточні дані.",
        );
      if (shouldLoad) {
        try {
          const template = JSON.parse(savedTemplate);
          // Відновлюємо властивість useQuantity, якщо її немає
          template.services.forEach((s) => {
            s.subservices.forEach((sub) => {
              if (sub.useQuantity === undefined) {
                // логіка для старих шаблонів: матеріали – true, решта – false
                sub.useQuantity =
                  s.name === "Матеріал та розхідники" ? true : false;
              }
              if (sub.quantity === undefined) sub.quantity = 1;
            });
          });

          this.service.services = template.services;
          this.service.employee = template.employee;
          this.service.customer = template.customer;
          this.service.prepayment = template.prepayment;

          this.elements.employeeName.value = this.service.employee.name;
          this.elements.employeePhone.value = this.service.employee.phone;
          this.elements.customerName.value = this.service.customer.name;
          this.elements.customerPhone.value = this.service.customer.phone;
          this.elements.customerAddress.value = this.service.customer.address;
          this.elements.prepaymentName.value = this.service.prepayment.name;
          this.elements.prepaymentPrice.value = this.service.prepayment.price;

          this.renderServices();
          this.generateReceipt();

          if (showConfirmation) {
            const alert = document.createElement("div");
            alert.className = "alert-success";
            alert.textContent = "Шаблон успішно завантажено!";
            document.body.appendChild(alert);
            setTimeout(() => alert.remove(), 3000);
          }
        } catch (e) {
          console.error("Failed to load template:", e);
          const alert = document.createElement("div");
          alert.className = "alert-error";
          alert.textContent = "Помилка завантаження шаблону!";
          document.body.appendChild(alert);
          setTimeout(() => alert.remove(), 3000);
        }
      }
    } else if (showConfirmation) {
      const alert = document.createElement("div");
      alert.className = "alert-info";
      alert.textContent = "Збережений шаблон не знайдено!";
      document.body.appendChild(alert);
      setTimeout(() => alert.remove(), 3000);
    }
  }
}
