import { ReceiptStore } from "./store.js";
import { App } from "./app.js";

const store = new ReceiptStore(window.SUPABASE_CONFIG || {});
const app = new App(store);
app.init();
