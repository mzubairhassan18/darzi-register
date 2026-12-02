/* Darzi Register — tiny IndexedDB wrapper (no dependencies) */

const DB_NAME = 'darzi-register';
const DB_VER = 1;
const STORES = ['customers', 'orders', 'settings'];

/* Deep-converts Alpine reactive proxies (and anything else) into
   structured-clone-safe plain objects before writing. */
function toPlain(v) {
  if (v === null || v === undefined) return v;
  try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; }
}

const IDB = {
  _db: null,

  open() {
    if (this._db) return Promise.resolve(this._db);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('customers')) {
          const s = db.createObjectStore('customers', { keyPath: 'id', autoIncrement: true });
          s.createIndex('phone', 'phone', { unique: false });
        }
        if (!db.objectStoreNames.contains('orders')) {
          const s = db.createObjectStore('orders', { keyPath: 'id', autoIncrement: true });
          s.createIndex('customerId', 'customerId', { unique: false });
          s.createIndex('token', 'token', { unique: false });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      };
      req.onsuccess = () => { this._db = req.result; resolve(this._db); };
      req.onerror = () => reject(req.error);
    });
  },

  async _tx(store, mode, fn) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const s = tx.objectStore(store);
      let req = null;
      try { req = fn(s); } catch (e) { reject(e); return; }
      tx.oncomplete = () => {
        try { resolve(req ? req.result : undefined); } catch (e) { resolve(undefined); }
      };
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('aborted'));
    });
  },

  getAll(store) {
    return this._tx(store, 'readonly', (s) => s.getAll());
  },

  get(store, key) {
    return this._tx(store, 'readonly', (s) => s.get(key));
  },

  put(store, value) {
    return this._tx(store, 'readwrite', (s) => s.put(toPlain(value)));
  },

  del(store, key) {
    return this._tx(store, 'readwrite', (s) => s.delete(key));
  },

  clear(store) {
    return this._tx(store, 'readwrite', (s) => s.clear());
  },

  bulkPut(store, values) {
    return this._tx(store, 'readwrite', (s) => { values.forEach((v) => s.put(toPlain(v))); });
  },
};

/* settings helpers (key/value rows: { key, value }) */
const Settings = {
  async get(key, fallback = null) {
    const row = await IDB.get('settings', key);
    return row ? row.value : fallback;
  },
  async set(key, value) {
    return IDB.put('settings', { key, value });
  },
  async del(key) {
    return IDB.del('settings', key);
  },
};
