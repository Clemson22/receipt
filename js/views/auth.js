import { makeEl, GOOGLE_ICON_SVG } from "../ui.js";
import { errorText } from "../utils.js";

function createAuthBackground() {
  const bg = makeEl("div", "auth-bg");
  bg.setAttribute("aria-hidden", "true");
  bg.append(
    makeEl("span", "auth-blob auth-blob-1"),
    makeEl("span", "auth-blob auth-blob-2"),
    makeEl("span", "auth-blob auth-blob-3"),
  );
  return bg;
}

export function renderSplashView(root, text = "Завантаження…") {
  root.innerHTML = "";
  const screen = makeEl("div", "auth-screen");
  const card = makeEl("div", "splash");
  card.append(makeEl("div", "auth-logo", "🧾"));
  card.append(makeEl("p", "splash-text", text));
  screen.append(createAuthBackground(), card);
  root.append(screen);
}

export function renderAuthView(root, app) {
  root.innerHTML = "";
  const screen = makeEl("div", "auth-screen");
  const card = makeEl("div", "auth-card");

  card.append(
    makeEl("div", "auth-logo", "🧾"),
    makeEl("h1", "auth-title", "Генератор чеків"),
    makeEl(
      "p",
      "auth-subtitle",
      "Швидкі чеки для товарів та послуг: калькулятор, кошторис, шаблони й історія в одному місці.",
    ),
  );

  const themeToggle =
    app && typeof app.makeThemeToggle === "function"
      ? app.makeThemeToggle("auth-theme-toggle")
      : null;

  if (!app.store.configured) {
    card.append(
      makeEl(
        "div",
        "auth-notice",
        "Supabase не налаштовано. Заповніть config.js (url і anonKey) та перезавантажте сторінку.",
      ),
    );
    screen.append(createAuthBackground());
    if (themeToggle) screen.append(themeToggle);
    screen.append(card);
    root.append(screen);
    return;
  }

  const features = makeEl("ul", "auth-features");
  [
    "Калькулятор чеків з автопідрахунком",
    "Кошторис товарів і швидке додавання позицій",
    "Шаблони та історія чеків у хмарі",
  ].forEach((text) => features.append(makeEl("li", "", text)));
  card.append(features);

  const btn = makeEl("button", "btn btn-google btn-block btn-lg");
  btn.type = "button";
  btn.innerHTML = `${GOOGLE_ICON_SVG}<span>Продовжити з Google</span>`;
  const errorEl = makeEl("p", "form-error auth-error");
  errorEl.hidden = true;
  card.append(btn, errorEl);

  screen.append(createAuthBackground());
  if (themeToggle) screen.append(themeToggle);
  screen.append(card);
  root.append(screen);

  if (app.oauthError) {
    errorEl.textContent = `Не вдалося увійти через Google: ${app.oauthError}`;
    errorEl.hidden = false;
    app.oauthError = null;
  }

  btn.addEventListener("click", async () => {
    errorEl.hidden = true;
    btn.disabled = true;
    const original = btn.innerHTML;
    btn.textContent = "Переходимо до Google…";
    try {
      await app.store.signInWithGoogle();
    } catch (error) {
      btn.disabled = false;
      btn.innerHTML = original;
      errorEl.textContent = errorText(error);
      errorEl.hidden = false;
    }
  });
}
