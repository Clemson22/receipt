export class ReceiptStore {
  constructor(config = {}) {
    const url = typeof config.url === "string" ? config.url.trim() : "";
    const anonKey =
      typeof config.anonKey === "string" ? config.anonKey.trim() : "";
    this.configured =
      typeof supabase !== "undefined" &&
      /^https:\/\/.+/.test(url) &&
      anonKey.length > 20 &&
      !url.includes("YOUR") &&
      !anonKey.includes("YOUR");
    this.client = this.configured ? supabase.createClient(url, anonKey) : null;
    this.user = null;
  }

  onAuthChange(callback) {
    if (!this.client) return;
    this.client.auth.onAuthStateChange((_event, session) => {
      this.user = session?.user ?? null;
      callback(this.user);
    });
  }

  async getUser() {
    if (!this.client) return null;
    try {
      const { data } = await this.client.auth.getSession();
      this.user = data.session?.user ?? null;
    } catch (error) {
      console.warn("Session restore failed:", error);
      this.user = null;
    }
    return this.user;
  }

  async signInWithGoogle() {
    const { error } = await this.client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + window.location.pathname,
      },
    });
    if (error) throw error;
  }

  async signOut() {
    const { error } = await this.client.auth.signOut();
    if (error) throw error;
    this.user = null;
  }

  requireClient() {
    if (!this.client || !this.user) {
      throw new Error("Потрібно увійти в акаунт");
    }
  }

  async isAdmin() {
    this.requireClient();
    const { data, error } = await this.client.rpc("is_admin");
    if (error) throw error;
    return data === true;
  }

  async listTemplates() {
    this.requireClient();
    const { data, error } = await this.client
      .from("templates")
      .select("*")
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async getDefaultTemplate() {
    if (!this.client || !this.user) return null;
    const { data, error } = await this.client
      .from("templates")
      .select("*")
      .eq("is_default", true)
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async saveTemplate({ id, name, data }) {
    this.requireClient();
    const payload = { user_id: this.user.id, name, data };
    const query = id
      ? this.client.from("templates").update(payload).eq("id", id)
      : this.client.from("templates").insert(payload);
    const { data: row, error } = await query.select().single();
    if (error) throw error;
    return row;
  }

  async setDefaultTemplate(id, makeDefault) {
    this.requireClient();
    if (makeDefault) {
      const { error } = await this.client
        .from("templates")
        .update({ is_default: false })
        .eq("user_id", this.user.id)
        .eq("is_default", true);
      if (error) throw error;
    }
    const { error } = await this.client
      .from("templates")
      .update({ is_default: makeDefault })
      .eq("id", id);
    if (error) throw error;
  }

  async deleteTemplate(id) {
    this.requireClient();
    const { error } = await this.client.from("templates").delete().eq("id", id);
    if (error) throw error;
  }

  async listReceipts() {
    this.requireClient();
    const { data, error } = await this.client
      .from("receipts")
      .select(
        "id, number, customer_name, total, prepayment, created_at, data",
      )
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return data || [];
  }

  async saveReceipt({ id, number, customerName, total, prepayment, data }) {
    this.requireClient();
    const payload = {
      user_id: this.user.id,
      number,
      customer_name: customerName || "",
      total,
      prepayment,
      data,
    };
    const query = id
      ? this.client.from("receipts").update(payload).eq("id", id)
      : this.client.from("receipts").insert(payload);
    const { data: row, error } = await query.select("id").single();
    if (error) throw error;
    return row;
  }

  async deleteReceipt(id) {
    this.requireClient();
    const { error } = await this.client.from("receipts").delete().eq("id", id);
    if (error) throw error;
  }

  async listCatalog() {
    this.requireClient();
    const { data, error } = await this.client
      .from("catalog_items")
      .select("id, name, price, unit");
    if (error) throw error;
    return (data || []).sort((a, b) =>
      String(a.name).localeCompare(String(b.name), "uk"),
    );
  }

  async saveCatalogItem({ id, name, price, unit }) {
    this.requireClient();
    const payload = {
      name: String(name).trim(),
      price,
      unit: String(unit || "шт").trim() || "шт",
    };
    const query = id
      ? this.client.from("catalog_items").update(payload).eq("id", id)
      : this.client.from("catalog_items").insert(payload);
    const { data, error } = await query.select().single();
    if (error) throw error;
    return data;
  }

  async deleteCatalogItem(id) {
    this.requireClient();
    const { error } = await this.client
      .from("catalog_items")
      .delete()
      .eq("id", id);
    if (error) throw error;
  }
}
