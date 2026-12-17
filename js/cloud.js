// cloud.js — optional Google sign-in and cloud sync, using Supabase.
// Signed out: collections live only in this browser (storage.js).
// Signed in:  collections are saved to your Supabase database and follow you to any device.

// These two values are meant to be public. The database's row-level security
// policy is what keeps each person's collections private.
const SUPABASE_URL = 'https://gkbjjhwkavkycnprvwmp.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_ScqDL7Iw8kw4y5KtKZ6qmA_67Lp4G7O';

const Cloud = {
  client: (window.supabase && SUPABASE_URL)
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
    : null,
  user: null,
  queue: Promise.resolve(), // cloud writes run one at a time, in order
  onError: null,            // app.js sets this to show sync problems

  available() { return !!this.client; },

  // Returns the signed-in user, or null. Also finishes a sign-in after Google redirects back.
  async currentUser() {
    if (!this.client) return null;
    const { data, error } = await this.client.auth.getSession();
    if (error) console.warn('Session error:', error);
    this.user = data?.session?.user || null;
    return this.user;
  },

  async signIn() {
    const { error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin + location.pathname }
    });
    if (error) throw error;
  },

  async signOut() {
    await this.client.auth.signOut();
    this.user = null;
  },

  displayName() {
    const m = this.user?.user_metadata || {};
    return m.full_name || m.name || this.user?.email || 'your account';
  },

  // ---------- Reading and writing collections ----------
  toRow(c) {
    return { id: c.id, name: c.name, color: c.color, visible: c.visible,
             tutorial: !!c.tutorial, features: c.features, updated_at: new Date().toISOString() };
  },
  fromRow(r) {
    return { id: r.id, name: r.name, color: r.color, visible: r.visible,
             tutorial: r.tutorial, features: r.features || [] };
  },

  async fetchCollections() {
    const { data, error } = await this.client
      .from('collections').select('*').order('created_at', { ascending: true });
    if (error) throw error;
    return data.map(r => this.fromRow(r));
  },

  async upsertMany(collections) {
    if (!collections.length) return;
    const { error } = await this.client.from('collections').upsert(collections.map(c => this.toRow(c)));
    if (error) throw error;
  },

  // Called by storage.js after every change. change = { upsert: collection } or { remove: id }
  push(change) {
    const snapshot = change.upsert ? this.toRow(change.upsert) : null; // copy now, send later
    this.queue = this.queue
      .then(async () => {
        const { error } = snapshot
          ? await this.client.from('collections').upsert(snapshot)
          : await this.client.from('collections').delete().eq('id', change.remove);
        if (error) throw error;
      })
      .catch(err => { console.warn('Cloud sync failed:', err); if (this.onError) this.onError(err); });
  }
};
