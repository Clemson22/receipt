import { errorText } from "./utils.js";

export function makeEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function iconButton(className, iconSvg) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = className;
  btn.innerHTML = iconSvg;
  return btn;
}

export function toast(message, type = "success") {
  const rootEl = document.getElementById("toasts");
  if (!rootEl) return;
  const el = makeEl("div", `toast toast-${type}`, message);
  rootEl.append(el);
  setTimeout(() => el.remove(), 3500);
}

export function cloudError(error, fallback) {
  console.error(fallback, error);
  toast(`${fallback}: ${errorText(error)}`, "error");
}

export function openModal({
  title = "",
  body = null,
  onClose = null,
  className = "",
} = {}) {
  const rootEl = document.getElementById("modalRoot");
  const overlay = makeEl("div", "modal-overlay");
  const dialog = makeEl("div", `modal ${className}`.trim());
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");

  const head = makeEl("div", "modal-head");
  const titleEl = makeEl("h3", "modal-title", title);
  const closeBtn = iconButton("icon-btn modal-close", icons.close);
  closeBtn.setAttribute("aria-label", "Закрити");
  closeBtn.addEventListener("click", () => closeModal(dialog));
  head.append(titleEl, closeBtn);

  const bodyWrap = makeEl("div", "modal-body");
  if (body) bodyWrap.append(body);
  dialog.append(head, bodyWrap);
  overlay.append(dialog);
  overlay._onClose = onClose || null;
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeModal(dialog);
  });
  rootEl.append(overlay);
  document.body.classList.add("modal-open");

  const focusable = bodyWrap.querySelector(
    "input:not([type=hidden]), button, select, textarea",
  );
  setTimeout(() => (focusable || closeBtn).focus(), 0);

  return {
    body: bodyWrap,
    dialog,
    close: () => closeModal(dialog),
    setTitle: (value) => {
      titleEl.textContent = value;
    },
  };
}

export function closeModal(dialog) {
  const rootEl = document.getElementById("modalRoot");
  if (!rootEl) return;
  const overlay = dialog
    ? dialog.closest(".modal-overlay")
    : rootEl.lastElementChild;
  if (!overlay) return;
  const onClose = overlay._onClose;
  overlay.remove();
  if (!rootEl.children.length) document.body.classList.remove("modal-open");
  if (onClose) onClose();
}

export function closeTopModal() {
  closeModal();
}

export function confirmDialog(
  message,
  { title = "Підтвердження", confirmLabel = "Так", danger = false } = {},
) {
  return new Promise((resolve) => {
    let settled = false;
    const settle = (value) => {
      if (!settled) {
        settled = true;
        resolve(value);
      }
    };
    const body = makeEl("div", "form-stack");
    body.append(makeEl("p", "modal-text", message));
    const actions = makeEl("div", "modal-actions");
    const cancelBtn = makeEl("button", "btn btn-secondary", "Скасувати");
    cancelBtn.type = "button";
    const okBtn = makeEl(
      "button",
      danger ? "btn btn-danger" : "btn btn-primary",
      confirmLabel,
    );
    okBtn.type = "button";
    actions.append(cancelBtn, okBtn);
    body.append(actions);
    const modal = openModal({ title, body, onClose: () => settle(false) });
    cancelBtn.addEventListener("click", () => modal.close());
    okBtn.addEventListener("click", () => {
      settle(true);
      modal.close();
    });
  });
}

const icon = (paths) =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const icons = {
  calculator: icon(
    '<rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="10" x2="8.01" y2="10"/><line x1="12" y1="10" x2="12.01" y2="10"/><line x1="16" y1="10" x2="16.01" y2="10"/><line x1="8" y1="14" x2="8.01" y2="14"/><line x1="12" y1="14" x2="12.01" y2="14"/><line x1="16" y1="14" x2="16.01" y2="14"/><line x1="8" y1="18" x2="16" y2="18"/>',
  ),
  templates: icon(
    '<path d="M4 4h10l4 4v12H4z"/><path d="M14 4v4h4"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
  ),
  history: icon(
    '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>',
  ),
  catalog: icon(
    '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><polyline points="3.3 7.9 12 12.9 20.7 7.9"/><line x1="12" y1="21" x2="12" y2="12.9"/>',
  ),
  logout: icon(
    '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  ),
  plus: icon(
    '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  ),
  trash: icon(
    '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  ),
  edit: icon(
    '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z"/>',
  ),
  star: icon(
    '<polygon points="12 2 15.1 8.6 22 9.3 17 14 18.2 20.9 12 17.8 5.8 20.9 7 14 2 9.3 8.9 8.6 12 2"/>',
  ),
  download: icon(
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  ),
  save: icon(
    '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
  ),
  fileplus: icon(
    '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/>',
  ),
  search: icon(
    '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  ),
  close: icon(
    '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  ),
  check: icon('<polyline points="20 6 9 17 4 12"/>'),
  arrowLeft: icon(
    '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  ),
  sun: icon(
    '<circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="6.34" y2="6.34"/><line x1="17.66" y1="17.66" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="6.34" y2="17.66"/><line x1="17.66" y1="6.34" x2="19.07" y2="4.93"/>',
  ),
  moon: icon('<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'),
  eye: icon(
    '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  ),
};

export const GOOGLE_ICON_SVG = `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.4-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

if (typeof document !== "undefined") {
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeTopModal();
  });
}
