export const roundMoney = (value) => Math.round(value * 100) / 100;

export const newId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now().toString(16) + "-" + Math.random().toString(16).slice(2);

export const newReceiptNumber = () => newId().split("-")[0].toUpperCase();

export const pickStrings = (defaults, source) => {
  const result = { ...defaults };
  if (source && typeof source === "object") {
    Object.keys(defaults).forEach((key) => {
      if (typeof source[key] === "string" || typeof source[key] === "number") {
        result[key] = String(source[key]);
      }
    });
  }
  return result;
};

export function formatDateTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function errorText(error) {
  const msg = String(error?.message || error || "").toLowerCase();
  if (
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("load failed")
  ) {
    return "Немає з'єднання з сервером";
  }
  if (msg.includes("invalid login credentials")) {
    return "Невірний email або пароль";
  }
  if (msg.includes("email not confirmed")) {
    return "Email не підтверджено. Перевірте пошту.";
  }
  if (
    msg.includes("already registered") ||
    msg.includes("already been registered")
  ) {
    return "Користувач з таким email вже існує";
  }
  if (msg.includes("password")) {
    return "Пароль має містити щонайменше 6 символів";
  }
  if (msg.includes("rate limit") || msg.includes("too many")) {
    return "Забагато спроб. Спробуйте пізніше.";
  }
  if (msg.includes("provider") && msg.includes("not enabled")) {
    return "Вхід через Google не увімкнено в Supabase (Authentication → Providers → Google)";
  }
  if (msg.includes("redirect")) {
    return "Адресу сайту не додано в Redirect URLs (Supabase → Authentication → URL Configuration)";
  }
  if (msg.includes("template_limit_reached")) {
    return "Можна зберегти не більше 5 шаблонів. Видаліть один, щоб створити новий";
  }
  if (
    msg.includes("duplicate key") ||
    msg.includes("catalog_items_name_uidx")
  ) {
    return "Товар з такою назвою вже є в кошторисі";
  }
  if (
    msg.includes("row-level security") ||
    msg.includes("permission denied")
  ) {
    return "Недостатньо прав для цієї дії (потрібен адміністратор)";
  }
  return error?.message || "Невідома помилка";
}
