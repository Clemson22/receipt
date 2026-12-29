import { makeEl, iconButton, toast, confirmDialog, icons, cloudError } from "../ui.js";
import { errorText, formatDateTime } from "../utils.js";
import { renderTemplateBuilder } from "./template-builder.js";

const MAX_TEMPLATES = 5;

export function renderTemplatesView(root, app) {
  root.innerHTML = "";
  const page = makeEl("div", "page");
  const head = makeEl("div", "page-head page-head-row");
  const headText = makeEl("div");
  const titleRow = makeEl("div", "page-title");
  const pageIcon = makeEl("span", "page-icon");
  pageIcon.innerHTML = icons.templates;
  titleRow.append(pageIcon, makeEl("h2", "", "Шаблони"));
  headText.append(
    titleRow,
    makeEl(
      "p",
      "page-subtitle",
      "Конструктор шаблонів: створюйте та редагуйте набори послуг із цінами за замовчуванням.",
    ),
  );
  const counter = makeEl("span", "pill pill-soft templates-counter", `0 / ${MAX_TEMPLATES}`);
  head.append(headText, counter);
  page.append(head);

  let localDraft = app.readTemplateDraft();
  const draftBannerSlot = makeEl("div");
  page.append(draftBannerSlot);

  const actionsCard = makeEl("div", "card");
  const toolbar = makeEl("div", "templates-toolbar");
  const newBtn = makeEl("button", "btn btn-primary");
  newBtn.type = "button";
  newBtn.innerHTML = `${icons.plus}<span>Новий шаблон</span>`;
  const fromCurrentBtn = makeEl("button", "btn btn-secondary");
  fromCurrentBtn.type = "button";
  fromCurrentBtn.innerHTML = `${icons.fileplus}<span>З поточного чека</span>`;
  toolbar.append(newBtn, fromCurrentBtn);
  const defaultHint = `Шаблон зберігає послуги, підпослуги, ціни за замовчуванням, виконавця та замовника. Ліміт — ${MAX_TEMPLATES} шаблонів.`;
  const actionsHint = makeEl("p", "form-hint", defaultHint);
  actionsCard.append(toolbar, actionsHint);
  page.append(actionsCard);

  const listCard = makeEl("div", "card");
  const listHead = makeEl("div", "card-head");
  listHead.append(makeEl("h2", "", "Мої шаблони"));
  const listEl = makeEl("div", "view-list");
  listCard.append(listHead, listEl);
  page.append(listCard);
  root.append(page);

  let templates = [];
  const reload = () => renderTemplatesView(root, app);
  const openBuilder = (options) =>
    renderTemplateBuilder(root, app, {
      ...options,
      templatesCount: templates.length,
      onDone: reload,
    });
  const resumeDraft = () =>
    renderTemplateBuilder(root, app, {
      draft: localDraft,
      templatesCount: templates.length,
      onDone: reload,
    });

  function renderDraftBanner() {
    draftBannerSlot.innerHTML = "";
    if (!localDraft) return;
    const card = makeEl("div", "card draft-banner");
    const info = makeEl("div", "draft-info");
    info.append(
      makeEl("span", "pill pill-soft", "Чернетка"),
      makeEl("strong", "draft-name", localDraft.name || "Без назви"),
      makeEl(
        "span",
        "form-hint",
        localDraft.templateId
          ? "Незбережені зміни шаблону збережено локально"
          : "Незавершений шаблон збережено локально",
      ),
    );
    const actions = makeEl("div", "list-row-actions");
    const resumeBtn = makeEl("button", "btn btn-primary btn-sm", "Продовжити");
    resumeBtn.type = "button";
    resumeBtn.addEventListener("click", () => resumeDraft());
    const discardBtn = makeEl("button", "btn btn-secondary btn-sm", "Видалити");
    discardBtn.type = "button";
    discardBtn.addEventListener("click", async () => {
      const ok = await confirmDialog("Видалити незавершену чернетку шаблону?", {
        title: "Видалення чернетки",
        confirmLabel: "Видалити",
        danger: true,
      });
      if (!ok) return;
      app.clearTemplateDraft();
      localDraft = null;
      renderDraftBanner();
    });
    actions.append(resumeBtn, discardBtn);
    card.append(info, actions);
    draftBannerSlot.append(card);
  }

  async function confirmDiscardDraft() {
    if (!localDraft) return true;
    const ok = await confirmDialog(
      "Є незавершена чернетка шаблону. Почати інший і видалити чернетку?",
      {
        title: "Незавершена чернетка",
        confirmLabel: "Видалити чернетку",
        danger: true,
      },
    );
    if (!ok) return false;
    app.clearTemplateDraft();
    localDraft = null;
    return true;
  }

  newBtn.addEventListener("click", async () => {
    if (templates.length >= MAX_TEMPLATES) return;
    if (!(await confirmDiscardDraft())) return;
    openBuilder({ template: null, source: "blank" });
  });
  fromCurrentBtn.addEventListener("click", async () => {
    if (templates.length >= MAX_TEMPLATES) return;
    if (!(await confirmDiscardDraft())) return;
    openBuilder({ template: null, source: "current" });
  });
  renderDraftBanner();

  function updateLimitState() {
    const limitReached = templates.length >= MAX_TEMPLATES;
    counter.textContent = `${templates.length} / ${MAX_TEMPLATES}`;
    newBtn.disabled = limitReached;
    fromCurrentBtn.disabled = limitReached;
    actionsHint.textContent = limitReached
      ? `Досягнуто ліміт: ${MAX_TEMPLATES} шаблонів. Видаліть один, щоб створити новий.`
      : defaultHint;
    actionsHint.classList.toggle("limit-reached", limitReached);
  }

  async function loadList() {
    listEl.innerHTML = "";
    listEl.append(makeEl("p", "state-text", "Завантаження…"));
    try {
      templates = await app.store.listTemplates();
    } catch (error) {
      listEl.innerHTML = "";
      listEl.append(makeEl("p", "form-error", errorText(error)));
      return;
    }
    updateLimitState();
    listEl.innerHTML = "";
    if (!templates.length) {
      listEl.append(
        makeEl(
          "p",
          "state-text",
          "Шаблонів ще немає. Натисніть «Новий шаблон» або «З поточного чека», щоб створити перший.",
        ),
      );
      return;
    }
    templates.forEach((tpl) => {
      const row = makeEl("div", "list-row");
      if (app.templateId === tpl.id) row.classList.add("list-row-current");
      const rowIcon = makeEl("span", "row-icon");
      rowIcon.innerHTML = icons.templates;
      const info = makeEl("div", "list-row-info");
      info.append(
        makeEl("span", "list-row-title", tpl.name),
        makeEl(
          "span",
          "list-row-meta",
          `Оновлено: ${formatDateTime(tpl.updated_at)}${tpl.is_default ? " · стандартний" : ""}`,
        ),
      );
      const actions = makeEl("div", "list-row-actions");

      const loadBtn = makeEl("button", "btn btn-primary btn-sm", "Завантажити");
      loadBtn.type = "button";
      loadBtn.addEventListener("click", async () => {
        const ok = await confirmDialog(
          `Завантажити шаблон «${tpl.name}»? Поточні дані буде замінено.`,
          { title: "Завантаження шаблону", confirmLabel: "Завантажити" },
        );
        if (!ok) return;
        app.applyTemplate(tpl);
        app.persistDraft();
        toast(`Шаблон «${tpl.name}» завантажено`);
        app.navigate("calculator");
      });

      const editBtn = makeEl("button", "btn btn-secondary btn-sm");
      editBtn.type = "button";
      editBtn.innerHTML = `${icons.edit}<span>Редагувати</span>`;
      editBtn.addEventListener("click", async () => {
        if (localDraft && localDraft.templateId === tpl.id) {
          resumeDraft();
          return;
        }
        if (!(await confirmDiscardDraft())) return;
        openBuilder({ template: tpl });
      });

      const star = iconButton(
        `icon-btn${tpl.is_default ? " active" : ""}`,
        icons.star,
      );
      star.title = tpl.is_default
        ? "Стандартний шаблон (для нового чека)"
        : "Зробити стандартним";
      star.setAttribute("aria-label", star.title);
      star.addEventListener("click", async () => {
        star.disabled = true;
        try {
          await app.store.setDefaultTemplate(tpl.id, !tpl.is_default);
          await loadList();
        } catch (error) {
          star.disabled = false;
          cloudError(error, "Не вдалося оновити шаблон");
        }
      });

      const del = iconButton("icon-btn danger", icons.trash);
      del.title = "Видалити шаблон";
      del.setAttribute("aria-label", "Видалити шаблон");
      del.addEventListener("click", async () => {
        const ok = await confirmDialog(`Видалити шаблон «${tpl.name}»?`, {
          title: "Видалення шаблону",
          confirmLabel: "Видалити",
          danger: true,
        });
        if (!ok) return;
        try {
          await app.store.deleteTemplate(tpl.id);
          if (app.templateId === tpl.id) {
            app.templateId = null;
            app.templateName = "";
            app.persistDraft();
          }
          await loadList();
          toast("Шаблон видалено");
        } catch (error) {
          cloudError(error, "Не вдалося видалити шаблон");
        }
      });

      actions.append(loadBtn, editBtn, star, del);
      row.append(rowIcon, info, actions);
      listEl.append(row);
    });
  }

  loadList();
}
