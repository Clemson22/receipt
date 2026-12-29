import { roundMoney, newId, newReceiptNumber, pickStrings } from "./utils.js";

const DEFAULT_VISIBILITY = {
  employee: true,
  customer: true,
};

export function calcLineTotal(subservice) {
  const unitPrice = Math.max(0, parseFloat(subservice.price) || 0);
  const quantity =
    subservice.useQuantity === true
      ? Math.max(1, parseInt(subservice.quantity, 10) || 1)
      : 1;
  return { unitPrice, quantity, lineTotal: roundMoney(unitPrice * quantity) };
}

export function calcServiceTotal(service) {
  let total = 0;
  (service?.subservices || []).forEach((subservice) => {
    total = roundMoney(total + calcLineTotal(subservice).lineTotal);
  });
  return total;
}

export class ReceiptService {
  constructor() {
    this.receiptNumber = newReceiptNumber();
    this.services = this.getInitialServices();
    this.employee = {
      name: "",
      phone: "",
    };
    this.customer = {
      name: "",
      phone: "",
      address: "",
    };
    this.prepayment = {
      name: "",
      price: "",
    };
    this.visibility = { ...DEFAULT_VISIBILITY };
  }

  getInitialServices() {
    return [
      {
        id: newId(),
        name: "Матеріал та розхідники",
        subservices: [
          "Камери",
          "Розподільчі коробки",
          "РоЕ сплітери",
          "Конектори",
          "Натягувачі",
          "Крюки",
          "Хомути",
          "Кріплення",
        ].map((name) => ({
          id: newId(),
          name,
          price: "",
          quantity: 1,
          useQuantity: true,
        })),
      },
      {
        id: newId(),
        name: "Робота",
        subservices: ["Монтаж", "Налаштування"].map((name) => ({
          id: newId(),
          name,
          price: "",
          quantity: 1,
          useQuantity: false,
        })),
      },
    ];
  }

  updatePrepayment(name, price) {
    this.prepayment.name = name;
    this.prepayment.price = price;
  }

  addService() {
    // Новая услуга без подуслуг: пользователь сам добавляет вручную
    // или выбирает из кошториса
    const newService = {
      id: newId(),
      name: "Додаткові послуги",
      subservices: [],
    };
    this.services.push(newService);
    return newService;
  }

  removeService(serviceId) {
    this.services = this.services.filter((service) => service.id !== serviceId);
  }

  addSubservice(serviceId) {
    const service = this.services.find((s) => s.id === serviceId);
    if (service) {
      const newSubservice = {
        id: newId(),
        name: "",
        price: "",
        quantity: 1,
        useQuantity: false,
      };
      service.subservices.push(newSubservice);
      return newSubservice;
    }
    return null;
  }

  removeSubservice(serviceId, subserviceId) {
    const service = this.services.find((s) => s.id === serviceId);
    if (service) {
      service.subservices = service.subservices.filter(
        (sub) => sub.id !== subserviceId,
      );
    }
  }

  updateEmployeeInfo(name, phone) {
    this.employee.name = name;
    this.employee.phone = phone;
  }

  updateCustomerInfo(name, phone, address) {
    this.customer.name = name;
    this.customer.phone = phone;
    this.customer.address = address;
  }

  getLineTotal(subservice) {
    return calcLineTotal(subservice);
  }

  getTotals() {
    let total = 0;
    this.services.forEach((service) => {
      total = roundMoney(total + calcServiceTotal(service));
    });
    const prepayment = roundMoney(
      Math.max(0, parseFloat(this.prepayment.price) || 0),
    );
    // Правило подсчёта: предоплата просто выводится в чеке, итог = сумма услуг
    return { total, prepayment };
  }

  generateReceipt() {
    const lines = [];
    const totals = this.getTotals();

    lines.push({ type: "title", content: "ЧЕК" });
    lines.push({ type: "divider" });
    lines.push({ type: "id", content: "id: " + this.receiptNumber });
    lines.push({ type: "divider" });

    const prepaymentName = String(this.prepayment.name || "").trim();
    if (prepaymentName || totals.prepayment > 0) {
      lines.push({
        type: "prepayment",
        name: prepaymentName || "Передплата",
        price: totals.prepayment,
      });
      lines.push({ type: "divider" });
    }

    let visibleServiceIndex = 0;
    this.services.forEach((service) => {
      const subLines = [];
      service.subservices.forEach((subservice) => {
        const { unitPrice, quantity, lineTotal } = calcLineTotal(subservice);
        if (unitPrice !== 0) {
          subLines.push({
            type: "subservice",
            name: subservice.name,
            price: `${lineTotal} грн`,
            number: `${visibleServiceIndex + 1}.${subLines.length + 1}`,
            quantity,
            unitPrice,
          });
        }
      });

      if (subLines.length === 0) return;
      visibleServiceIndex++;
      lines.push({
        type: "service",
        content: `${visibleServiceIndex}) ${service.name}`,
      });
      lines.push(...subLines);
    });

    lines.push({ type: "divider" });
    lines.push({
      type: "total",
      label: "Загальна сума",
      value: `${totals.total} грн`,
    });

    // Нижний блок чека: два перемикачі — «Виконавець» і «Замовник»
    const visible = this.visibility;
    const footer = [];
    const hasValue = (value) => String(value || "").trim() !== "";

    if (visible.employee) {
      if (hasValue(this.employee.name))
        footer.push({ type: "text", content: `Виконавець: ${this.employee.name}` });
      if (hasValue(this.employee.phone))
        footer.push({
          type: "text",
          content: `Телефон виконавця:\n${this.employee.phone}`,
        });
      footer.push({
        type: "text",
        content: `Підпис виконавця:\n\n_________________`,
      });
    }

    if (visible.customer) {
      if (hasValue(this.customer.name))
        footer.push({ type: "text", content: `Замовник: ${this.customer.name}` });
      if (hasValue(this.customer.phone))
        footer.push({
          type: "text",
          content: `Телефон замовника:\n${this.customer.phone}`,
        });
      if (hasValue(this.customer.address))
        footer.push({
          type: "text",
          content: `Адреса замовника:\n${this.customer.address}`,
        });
      footer.push({
        type: "text",
        content: `Підпис замовника:\n\n_________________`,
      });
    }

    if (footer.length) {
      lines.push({ type: "divider" });
      lines.push(...footer);
    }

    return lines;
  }

  toData() {
    return JSON.parse(
      JSON.stringify({
        number: this.receiptNumber,
        services: this.services,
        employee: this.employee,
        customer: this.customer,
        prepayment: this.prepayment,
        visibility: this.visibility,
      }),
    );
  }

  loadData(data) {
    const d = data && typeof data === "object" ? data : {};

    if (typeof d.number === "string" && d.number.trim()) {
      this.receiptNumber = d.number.trim();
    }

    if (Array.isArray(d.services)) {
      this.services = d.services
        .filter((s) => s && typeof s === "object")
        .map((s) => ({
          id: typeof s.id === "string" && s.id ? s.id : newId(),
          name: typeof s.name === "string" ? s.name : "",
          subservices: (Array.isArray(s.subservices) ? s.subservices : [])
            .filter((sub) => sub && typeof sub === "object")
            .map((sub) => ({
              id: typeof sub.id === "string" && sub.id ? sub.id : newId(),
              name: typeof sub.name === "string" ? sub.name : "",
              price:
                typeof sub.price === "number" || typeof sub.price === "string"
                  ? sub.price
                  : "",
              quantity:
                typeof sub.quantity === "number" ||
                typeof sub.quantity === "string"
                  ? sub.quantity
                  : 1,
              useQuantity:
                typeof sub.useQuantity === "boolean"
                  ? sub.useQuantity
                  : s.name === "Матеріал та розхідники",
            })),
        }));
    }

    this.employee = pickStrings(this.employee, d.employee);
    this.customer = pickStrings(this.customer, d.customer);
    this.prepayment = pickStrings(this.prepayment, d.prepayment);

    this.visibility = { ...DEFAULT_VISIBILITY };
    if (d.visibility && typeof d.visibility === "object") {
      Object.keys(DEFAULT_VISIBILITY).forEach((key) => {
        if (typeof d.visibility[key] === "boolean") {
          this.visibility[key] = d.visibility[key];
        }
      });
    }
    return this;
  }
}
