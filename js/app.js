import { ReceiptService } from "./model.js";
import { newReceiptNumber } from "./utils.js";
import { makeEl, iconButton, toast, confirmDialog, icons, cloudError } from "./ui.js";
import { renderAuthView, renderSplashView } from "./views/auth.js";
import { renderCalculatorView } from "./views/calculator.js";
import { renderTemplatesView } from "./views/templates.js";
import { renderHistoryView } from "./views/history.js";
import { renderCatalogView } from "./views/catalog.js";

const VALID_TABS = ["calculator", "templates", "history", "catalog"];

export class App {
  constructor(store) {
    this.initTheme();
    this.store = store;
    this.dom = document.getElementById("app");
    this.model = new ReceiptService();
    this.user = null;
    this.workspaceUserId = undefined;
    this.workspaceToken = 0;
    this.workspaceReady = false;
    this.historyId = null;
    this.templateId = null;
    this.templateName = "";
    this.activeTab = "calculator";
    this.readOnly = false;
    this.isAdmin = false;
    this.oauthError = null;
    this.viewRoot = null;
  }

  initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem("receiptTheme");
    } catch (error) {
      saved = null;
    }
    const prefersDark =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    this.theme =
      saved === "dark" || saved === "light"
        ? saved
        : prefersDark
          ? "dark"
          : "light";
    this.applyTheme();
  }

  applyTheme() {
    document.documentElement.dataset.theme = this.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        "content",
        this.theme === "dark" ? "#0b1120" : "#4f46e5",
      );
    }
  }

  updateThemeToggles() {
    const dark = this.theme === "dark";
    const label = dark ? "Світла тема" : "Темна тема";
    document.querySelectorAll(".theme-toggle").forEach((btn) => {
      btn.innerHTML = dark ? icons.sun : icons.moon;
      btn.title = label;
      btn.setAttribute("aria-label", label);
    });
  }

  toggleTheme() {
    this.theme = this.theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("receiptTheme", this.theme);
    } catch (error) {
      /* ignore */
    }
    this.applyTheme();
    this.updateThemeToggles();
  }

  makeThemeToggle(extraClass = "") {
    const dark = this.theme === "dark";
    const label = dark ? "Світла тема" : "Темна тема";
    const btn = iconButton(
      `icon-btn theme-toggle ${extraClass}`.trim(),
      dark ? icons.sun : icons.moon,
    );
    btn.title = label;
    btn.setAttribute("aria-label", label);
    btn.addEventListener("click", () => this.toggleTheme());
    return btn;
  }

  setupNetworkEvents() {
    window.addEventListener("offline", () => {
      toast("Немає з’єднання. Зміни зберігаються локально.", "info");
    });
    window.addEventListener("online", async () => {
      toast("З’єднання відновлено");
      if (!this.user) return;
      if (["templates", "history", "catalog"].includes(this.activeTab)) {
        this.renderActiveView();
      }
      try {
        const admin = (await this.store.isAdmin()) === true;
        if (admin !== this.isAdmin) {
          this.isAdmin = admin;
          if (!admin && this.activeTab === "catalog") {
            this.activeTab = "calculator";
          }
          this.renderShell();
        }
      } catch (error) {
        /* ignore */
      }
    });
  }

  setupPwaUpdates() {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    const sw = navigator.serviceWorker;
    const hadController = Boolean(sw.controller);
    let reloadRequested = false;
    let bannerShown = false;
    this.swRegistration = null;

    const showBanner = () => {
      if (bannerShown || document.querySelector(".update-banner")) return;
      bannerShown = true;
      const banner = makeEl("div", "update-banner");
      banner.setAttribute("role", "status");
      banner.append(makeEl("span", "", "Доступне оновлення застосунку"));
      const reloadBtn = makeEl("button", "btn btn-primary btn-sm", "Перезапустити");
      reloadBtn.type = "button";
      reloadBtn.addEventListener("click", () => {
        reloadRequested = true;
        if (this.swRegistration?.waiting) {
          reloadRequested = true;
          this.swRegistration.waiting.postMessage({ type: "SKIP_WAITING" });
          setTimeout(() => window.location.reload(), 800);
        } else {
          window.location.reload();
        }
      });
      const closeBtn = iconButton("icon-btn", icons.close);
      closeBtn.title = "Закрити";
      closeBtn.setAttribute("aria-label", "Закрити");
      closeBtn.addEventListener("click", () => banner.remove());
      banner.append(reloadBtn, closeBtn);
      document.body.append(banner);
    };

    sw.addEventListener("controllerchange", () => {
      if (reloadRequested) {
        window.location.reload();
        return;
      }
      if (hadController) showBanner();
    });

    sw.getRegistration?.()
      .then((registration) => {
        this.swRegistration = registration;
        if (registration?.waiting) showBanner();
      })
      .catch(() => {});
  }

  async init() {
    this.captureAuthError();
    this.setupNetworkEvents();
    this.setupPwaUpdates();
    renderSplashView(this.dom, "Завантаження…");
    if (!this.store.configured) {
      renderAuthView(this.dom, this);
      return;
    }

    let gotAuthEvent = false;
    this.store.onAuthChange((user) => {
      gotAuthEvent = true;
      this.handleUser(user);
    });
    const user = await this.store.getUser();
    if (!gotAuthEvent) this.handleUser(user);
  }

  captureAuthError() {
    const params = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const error =
      params.get("error_description") ||
      hash.get("error_description") ||
      params.get("error") ||
      hash.get("error");
    if (error) {
      this.oauthError = error;
      this.cleanAuthUrl();
    }
  }

  cleanAuthUrl() {
    const url = new URL(window.location.href);
    const keys = ["code", "error", "error_code", "error_description"];
    let changed = false;
    keys.forEach((key) => {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    });
    const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
    let hashChanged = false;
    keys.forEach((key) => {
      if (hash.has(key)) {
        hash.delete(key);
        hashChanged = true;
      }
    });
    if (hashChanged) url.hash = hash.toString() ? "#" + hash.toString() : "";
    if (changed || hashChanged) {
      window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    }
  }

  handleUser(user) {
    const nextId = user?.id ?? null;
    if (nextId === this.workspaceUserId) return;
    this.user = user;
    this.workspaceUserId = nextId;
    if (user) {
      this.cleanAuthUrl();
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setTimeout(
          () =>
            toast(
              "Ви офлайн: доступні чернетка та перегляд, зміни зберігаються локально.",
              "info",
            ),
          600,
        );
      }
      this.loadWorkspaceForUser();
    } else {
      this.workspaceToken++;
      this.workspaceReady = false;
      this.isAdmin = false;
      this.readOnly = false;
      this.model = new ReceiptService();
      this.historyId = null;
      this.templateId = null;
      this.templateName = "";
      this.viewRoot = null;
      renderAuthView(this.dom, this);
    }
  }

  draftKey() {
    return `receiptDraft:${this.workspaceUserId}`;
  }

  readDraft() {
    if (!this.workspaceUserId) return null;
    try {
      const raw = localStorage.getItem(this.draftKey());
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      console.warn("Draft read failed:", error);
      return null;
    }
  }

  readLegacyDraft() {
    const keys = ["receiptTemplate", "receiptDraft:local"];
    for (const key of keys) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        localStorage.removeItem(key);
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      } catch (error) {
        try {
          localStorage.removeItem(key);
        } catch (removeError) {
          /* ignore */
        }
      }
    }
    return null;
  }

  collectDraft() {
    return {
      ...this.model.toData(),
      historyId: this.historyId,
      templateId: this.templateId,
      templateName: this.templateName,
    };
  }

  persistDraft() {
    if (!this.workspaceReady || !this.workspaceUserId || this.readOnly) return;
    try {
      localStorage.setItem(this.draftKey(), JSON.stringify(this.collectDraft()));
    } catch (error) {
      console.warn("Draft save failed:", error);
    }
  }

  applyInitial() {
    this.readOnly = false;
    this.model = new ReceiptService();
    this.historyId = null;
    this.templateId = null;
    this.templateName = "";
  }

  applyTemplate(template) {
    this.readOnly = false;
    this.model = new ReceiptService();
    this.model.loadData(template.data);
    this.historyId = null;
    this.templateId = template.id;
    this.templateName = template.name;
  }

  openHistoryReceipt(record) {
    // Сохраняем редактируемый черновик, чтобы вернуться к нему после просмотра
    this.persistDraft();
    this.model = new ReceiptService();
    this.model.loadData(record.data);
    if (typeof record.number === "string" && record.number) {
      this.model.receiptNumber = record.number;
    }
    this.historyId = record.id;
    this.templateId = null;
    this.templateName = "";
    this.readOnly = true;
  }

  leaveReadOnlyState() {
    this.readOnly = false;
    const draft = this.readDraft();
    if (draft) this.applyDraftState(draft);
    else this.applyInitial();
  }

  exitReadOnly() {
    if (!this.readOnly) return;
    this.leaveReadOnlyState();
    this.activeTab = "calculator";
    this.saveActiveTab("calculator");
    this.renderShell();
  }

  applyDraftState(draft) {
    this.readOnly = false;
    this.model = new ReceiptService();
    this.model.loadData(draft);
    this.historyId = typeof draft.historyId === "string" ? draft.historyId : null;
    this.templateId = typeof draft.templateId === "string" ? draft.templateId : null;
    this.templateName =
      typeof draft.templateName === "string" ? draft.templateName : "";
  }

  async loadWorkspaceForUser() {
    const token = ++this.workspaceToken;
    this.workspaceReady = false;
    renderSplashView(this.dom, "Завантаження даних…");

    let draft = this.readDraft();
    if (!draft) draft = this.readLegacyDraft();

    const adminPromise = this.store.isAdmin().catch((error) => {
      console.warn("isAdmin check failed:", error);
      return false;
    });
    const templatePromise = draft
      ? Promise.resolve(null)
      : this.store.getDefaultTemplate().catch((error) => {
          console.warn("Default template load failed:", error);
          return null;
        });
    const [isAdmin, template] = await Promise.all([adminPromise, templatePromise]);
    if (token !== this.workspaceToken) return;

    this.isAdmin = isAdmin === true;
    if (draft) this.applyDraftState(draft);
    else if (template) this.applyTemplate(template);
    else this.applyInitial();

    const savedTab = this.readActiveTab();
    if (
      savedTab &&
      VALID_TABS.includes(savedTab) &&
      (savedTab !== "catalog" || this.isAdmin)
    ) {
      this.activeTab = savedTab;
    } else {
      this.activeTab = "calculator";
    }

    this.workspaceReady = true;
    this.persistDraft();
    this.renderShell();
  }

  tabKey() {
    return `receiptActiveTab:${this.workspaceUserId}`;
  }

  readActiveTab() {
    if (!this.workspaceUserId) return null;
    try {
      return localStorage.getItem(this.tabKey());
    } catch (error) {
      return null;
    }
  }

  saveActiveTab(tab) {
    if (!this.workspaceUserId) return;
    try {
      localStorage.setItem(this.tabKey(), tab);
    } catch (error) {
      /* ignore */
    }
  }

  templateDraftKey() {
    return `templateBuilderDraft:${this.workspaceUserId || "local"}`;
  }

  readTemplateDraft() {
    try {
      const raw = localStorage.getItem(this.templateDraftKey());
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || !parsed.data) return null;
      return parsed;
    } catch (error) {
      return null;
    }
  }

  saveTemplateDraft(draft) {
    try {
      localStorage.setItem(this.templateDraftKey(), JSON.stringify(draft));
    } catch (error) {
      console.warn("Template draft save failed:", error);
    }
  }

  clearTemplateDraft() {
    try {
      localStorage.removeItem(this.templateDraftKey());
    } catch (error) {
      /* ignore */
    }
  }

  renderShell() {
    this.dom.innerHTML = "";
    const shell = makeEl("div", "app-shell");

    const bg = makeEl("div", "auth-bg app-bg");
    bg.setAttribute("aria-hidden", "true");
    bg.append(
      makeEl("span", "auth-blob auth-blob-1"),
      makeEl("span", "auth-blob auth-blob-2"),
      makeEl("span", "auth-blob auth-blob-3"),
    );

    const topbar = makeEl("header", "topbar");
    const barInner = makeEl("div", "topbar-inner");
    const brand = makeEl("div", "brand");
    brand.append(makeEl("span", "brand-logo", "🧾"));
    const title = makeEl("h1", "", "Генератор чеків");
    brand.append(title);

    const nav = makeEl("nav", "app-nav");
    nav.setAttribute("aria-label", "Розділи");
    const tabs = [
      { id: "calculator", label: "Калькулятор", icon: icons.calculator },
      { id: "templates", label: "Шаблони", icon: icons.templates },
      { id: "history", label: "Історія", icon: icons.history },
    ];
    if (this.isAdmin) {
      tabs.push({ id: "catalog", label: "Кошторис", icon: icons.catalog });
    }
    tabs.forEach((tab) => {
      const btn = makeEl("button", "nav-tab");
      btn.type = "button";
      btn.dataset.tab = tab.id;
      btn.innerHTML = `${tab.icon}<span>${tab.label}</span>`;
      btn.addEventListener("click", () => this.navigate(tab.id));
      nav.append(btn);
    });

    const account = makeEl("div", "account");
    const emailEl = makeEl("span", "user-email", this.user?.email || "");
    emailEl.title = this.user?.email || "";
    const logoutBtn = iconButton("icon-btn logout-btn", icons.logout);
    logoutBtn.title = "Вийти";
    logoutBtn.setAttribute("aria-label", "Вийти з акаунта");
    logoutBtn.addEventListener("click", async () => {
      const ok = await confirmDialog(
        "Вийти з акаунта? Черновик залишиться на цьому пристрої.",
        { title: "Вихід", confirmLabel: "Вийти", danger: true },
      );
      if (!ok) return;
      try {
        await this.store.signOut();
        toast("Ви вийшли з акаунта");
      } catch (error) {
        cloudError(error, "Не вдалося вийти");
      }
    });
    account.append(emailEl, this.makeThemeToggle(), logoutBtn);

    barInner.append(brand, nav, account);
    topbar.append(barInner);

    const main = makeEl("main", "app-main");
    main.id = "viewRoot";
    shell.append(bg, topbar, main);
    this.dom.append(shell);
    this.viewRoot = main;
    this.navEl = nav;

    if (
      !VALID_TABS.includes(this.activeTab) ||
      (this.activeTab === "catalog" && !this.isAdmin)
    ) {
      this.activeTab = "calculator";
    }
    this.updateNav();
    this.renderActiveView();
  }

  updateNav() {
    if (!this.navEl) return;
    this.navEl.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === this.activeTab);
      btn.setAttribute(
        "aria-current",
        btn.dataset.tab === this.activeTab ? "page" : "false",
      );
    });
  }

  navigate(tab) {
    if (!VALID_TABS.includes(tab)) return;
    if (tab === "catalog" && !this.isAdmin) return;
    if (this.readOnly && tab !== "calculator") this.leaveReadOnlyState();
    this.activeTab = tab;
    this.saveActiveTab(tab);
    this.updateNav();
    this.renderActiveView();
    window.scrollTo({ top: 0 });
  }

  renderActiveView() {
    if (!this.viewRoot) return;
    switch (this.activeTab) {
      case "templates":
        renderTemplatesView(this.viewRoot, this);
        break;
      case "history":
        renderHistoryView(this.viewRoot, this);
        break;
      case "catalog":
        renderCatalogView(this.viewRoot, this);
        break;
      default:
        renderCalculatorView(this.viewRoot, this);
    }
  }

  async saveReceiptToHistory() {
    if (!this.user || !this.store.configured) return false;
    try {
      const totals = this.model.getTotals();
      const saved = await this.store.saveReceipt({
        id: this.historyId || undefined,
        number: this.model.receiptNumber,
        customerName: this.model.customer.name,
        total: totals.total,
        prepayment: totals.prepayment,
        data: this.model.toData(),
      });
      this.historyId = saved.id;
      this.persistDraft();
      return true;
    } catch (error) {
      cloudError(error, "Не вдалося зберегти чек");
      return false;
    }
  }

  createNextReceipt() {
    // Новый чек = копия текущего состояния (услуги, цены, исполнитель, заказчик...)
    // с новым номером; шаблон при этом не подтягивается.
    const snapshot = this.model.toData();
    const next = new ReceiptService();
    next.loadData(snapshot);
    next.receiptNumber = newReceiptNumber();
    this.model = next;
    this.historyId = null;
    this.templateId = null;
    this.templateName = "";
    this.persistDraft();
  }
}
