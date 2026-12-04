/* Darzi Register — application logic (Alpine.js, no build step) */

/* ---------------- helpers ---------------- */

const FRACS = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 };

function roundQ(v) { return Math.round(v * 4) / 4; }

/* Accepts 42, 18.5, 18½, "18 1/2", Urdu digits */
function parseNum(v) {
  if (v === null || v === undefined) return null;
  let s = String(v).trim();
  if (!s) return null;
  s = s.replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/,/g, '');
  let m = s.match(/^(-?\d+(?:\.\d+)?)\s*([¼½¾⅓⅔⅛⅜⅝⅞])$/);
  if (m) return parseFloat(m[1]) + (FRACS[m[2]] || 0);
  m = s.match(/^(-?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (m) return parseFloat(m[1]) + parseFloat(m[2]) / parseFloat(m[3]);
  m = s.match(/-?\d+(?:\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

/* 18.5 -> "18½" */
function fmtNum(v) {
  const n = parseNum(v);
  if (n === null || isNaN(n)) return '';
  const q = roundQ(n);
  const i = Math.floor(q);
  const f = Math.round((q - i) * 4);
  const map = { 0: '', 1: '¼', 2: '½', 3: '¾' };
  return String(i) + map[f];
}

function normPhone(p) {
  let s = String(p || '').replace(/[^\d+]/g, '');
  if (s.startsWith('0092')) s = '0' + s.slice(4);
  else if (s.startsWith('+92')) s = '0' + s.slice(3);
  else if (s.startsWith('92') && s.length >= 12) s = '0' + s.slice(2);
  return s;
}

function waNumber(p) {
  const n = normPhone(p);
  return n.length === 11 && n.startsWith('0') ? '92' + n.slice(1) : '';
}

const pad2 = (n) => String(n).padStart(2, '0');
const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const todayISO = () => isoOf(new Date());

function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return isoOf(d);
}

function diffDays(a, b) {
  return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
}

function monthsSince(iso) {
  if (!iso) return 0;
  return Math.max(0, Math.round(diffDays(iso, todayISO()) / 30.44));
}

function dispDate(iso, lang) {
  if (!iso) return '—';
  try {
    const loc = lang === 'ur' ? 'ur-PK-u-nu-latn' : 'en-GB';
    return new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso + 'T00:00:00'));
  } catch (e) { return iso; }
}

function nextFriday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const delta = (5 - d.getDay() + 7) % 7;
  d.setDate(d.getDate() + delta);
  return isoOf(d);
}

/* Next Eid al-Fitr / al-Adha via Umm al-Qura calendar (offline Intl) */
function nextEid() {
  try {
    const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', day: 'numeric' });
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    for (let i = 0; i < 400; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      let mo = 0, dy = 0;
      for (const p of fmt.formatToParts(d)) {
        if (p.type === 'month') mo = +p.value;
        if (p.type === 'day') dy = +p.value;
      }
      if ((mo === 10 && dy === 1) || (mo === 12 && dy === 10)) return isoOf(d);
    }
  } catch (e) { /* ignore */ }
  return null;
}

async function hashPin(pin) {
  try {
    if (window.crypto && crypto.subtle && crypto.subtle.digest) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('darzi:' + pin));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (e) { /* insecure context fallback */ }
  return 'p:' + pin;
}

function resizeImage(file, max = 900) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(fr.error);
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('image'));
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s);
        c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.72));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

function downloadFile(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
}

const money = (n) => Number(n || 0).toLocaleString('en-US');

/* inline SVG icon pulled from the sprite in index.html */
const ico = (name, cls) =>
  '<svg class="ico' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';

/* tiny SVG glyphs for style picture-tiles */
const GLYPHS = {
  collar: {
    plain: '<path d="M6 18V8h28v10"/>',
    band: '<path d="M9 18v-7h22v7"/>',
    ban: '<path d="M6 16q14-11 28 0"/>',
  },
  patti: {
    plain: '<path d="M15 4v18M25 4v18"/>',
    contrast: '<path d="M15 4v18M25 4v18"/><rect x="17" y="7" width="6" height="12" fill="currentColor" stroke="none" opacity=".35"/>',
    hidden: '<path d="M20 4v18"/><circle cx="16" cy="9" r="1.5" fill="currentColor" stroke="none"/><circle cx="16" cy="16" r="1.5" fill="currentColor" stroke="none"/>',
  },
  pockets: {
    side: '<rect x="6" y="6" width="28" height="15" rx="2"/><path d="M10 11h9"/>',
    front: '<rect x="6" y="6" width="28" height="15" rx="2"/><rect x="14" y="9" width="12" height="9"/>',
    both: '<rect x="6" y="6" width="28" height="15" rx="2"/><path d="M10 11h8M22 11h8"/>',
  },
  cuffs: {
    with: '<path d="M7 5h13l9 11H16z"/><path d="M16 16h14"/>',
    without: '<path d="M7 5h13l9 11H16z"/>',
  },
  daaman: {
    straight: '<path d="M5 17h30"/>',
    curved: '<path d="M5 13q15 9 30 0"/>',
  },
  shalwarType: {
    plain: '<path d="M13 4v18M27 4v18"/>',
    cut: '<path d="M11 5l9 16M29 5l-9 16"/>',
    pleats: '<path d="M11 4v18M17 4v18M23 4v18M29 4v18"/>',
  },
};

/* ---------------- app component ---------------- */

document.addEventListener('alpine:init', () => {
  Alpine.data('app', () => ({
    /* state */
    ready: false,
    phase: 'lock',
    route: { name: 'orders', id: null },
    lang: 'en',
    theme: 'light',
    effTheme: 'light',
    textSize: 'default',
    shop: { name: '', phone: '' },
    pinHash: '',
    online: navigator.onLine,
    orders: [],
    customers: [],
    form: null,
    formErr: false,
    activeTab: 'kameez',
    activePoint: null,
    prev: null,
    prevAgeMonths: null,
    draftNotice: false,
    retBanner: false,
    matchedCust: null,
    searchQ: '',       // orders list search
    formQ: '',         // customer search inside the new-order form
    orderFrom: 'orders',
    newFrom: 'orders',
    filter: 'pending',
    custQ: '',
    changed: {},
    receiptOrder: null,
    confirm: null,
    toast: null,
    toastTimer: null,
    su: { step: 1, lang: 'en', name: '', phone: '', pin: '', pin2: '', err: '' },
    lockPin: '',
    lockErr: false,
    shake: 0,
    pinForm: { cur: '', n1: '', n2: '', msg: '', err: false },
    filters: [
      { k: 'pending', t: 'pending' },
      { k: 'dueToday', t: 'dueToday' },
      { k: 'dueWeek', t: 'dueWeek' },
      { k: 'overdue', t: 'overdue' },
      { k: 'all', t: 'all' },
    ],
    _nextToken: 1,
    _draft: null,
    _suppressDraft: false,
    _draftTimer: null,
    _phoneTimer: null,
    lastActivity: Date.now(),
    idleTimer: null,
    eidDate: null,

    /* ---------- lifecycle ---------- */
    async init() {
      try {
        const [lang, theme, textSize, shop, pinHash, nextToken, draft] = await Promise.all([
          Settings.get('lang', 'en'),
          Settings.get('theme', 'light'),
          Settings.get('textSize', 'default'),
          Settings.get('shop', null),
          Settings.get('pinHash', ''),
          Settings.get('nextToken', 1),
          Settings.get('draft', null),
        ]);
        this.lang = lang;
        this.theme = theme;
        this.textSize = textSize;
        this._nextToken = nextToken;
        this._draft = draft;
        if (shop) { this.shop = shop; this.pinHash = pinHash || ''; }
        this.applyLang();
        this.applyTheme();
        this.applyTextSize();
        this.phase = !shop ? 'setup' : (this.pinHash ? 'lock' : 'app');
        if (this.phase === 'app') await this.loadAll();
      } catch (e) {
        console.error('init failed', e);
        this.phase = 'setup';
      }

      this.eidDate = nextEid();

      window.addEventListener('hashchange', () => this.onRoute());
      window.addEventListener('online', () => { this.online = true; });
      window.addEventListener('offline', () => { this.online = false; });
      ['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { this.lastActivity = Date.now(); }, { passive: true }));
      this.idleTimer = setInterval(() => this.checkIdle(), 30000);

      try {
        Alpine.effect(() => this.watchForm());
      } catch (e) { /* older alpine */ }

      if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
        navigator.serviceWorker.register('sw.js').catch(() => {});
      }

      this.onRoute();
      if (!this.form) this.form = this.blankForm();
      this.ready = true;
    },

    async loadAll() {
      const [orders, customers] = await Promise.all([IDB.getAll('orders'), IDB.getAll('customers')]);
      this.orders = orders || [];
      this.customers = customers || [];
    },

    checkIdle() {
      if (this.phase === 'app' && Date.now() - this.lastActivity > 10 * 60 * 1000) this.lockNow();
    },

    /* ---------- i18n / prefs ---------- */
    t(key, vars) {
      const dict = I18N[this.lang] || I18N.en;
      let s = dict[key];
      if (s === undefined || s === null) s = I18N.en[key] !== undefined ? I18N.en[key] : key;
      if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
      return s;
    },
    flabel(f) { return this.lang === 'ur' ? f.ur : f.en; },
    pieceName(k) {
      const p = PIECES.find((x) => x.k === k);
      return p ? (this.lang === 'ur' ? p.ur : p.en) : k;
    },
    styleLabel(cat, k) {
      const o = (STYLE_OPTS[cat] || []).find((x) => x.k === k);
      return o ? this.t(o.t) : k;
    },
    styleGlyph(cat, k) {
      const g = (GLYPHS[cat] || {})[k];
      if (!g) return '';
      return `<svg class="glyph" viewBox="0 0 40 26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${g}</svg>`;
    },

    applyLang() {
      document.documentElement.lang = this.lang;
      document.documentElement.dir = this.lang === 'ur' ? 'rtl' : 'ltr';
    },
    async setLang(l) {
      this.lang = l;
      this.applyLang();
      await Settings.set('lang', l);
    },
    async toggleLang() { await this.setLang(this.lang === 'en' ? 'ur' : 'en'); },

    applyTheme() {
      let eff = this.theme;
      if (eff === 'system') {
        try { eff = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; }
        catch (e) { eff = 'light'; }
      }
      this.effTheme = eff;
      document.documentElement.dataset.theme = eff;
    },
    async setTheme(v) { this.theme = v; this.applyTheme(); await Settings.set('theme', v); },

    applyTextSize() { document.documentElement.dataset.textsize = this.textSize; },
    async setTextSize(v) { this.textSize = v; this.applyTextSize(); await Settings.set('textSize', v); },

    /* ---------- routing ---------- */
    go(hash) {
      // remember where a drill-down was opened from so Back returns there
      const cur = this.route.name;
      if (hash.indexOf('#/order/') === 0) {
        this.orderFrom = cur === 'customer' ? 'customer'
          : (cur === 'new' || cur === 'review') ? 'new' : 'orders';
      } else if (hash === '#/new' && cur !== 'review' && cur !== 'order') {
        this.newFrom = cur === 'customer' ? 'customer' : 'orders';
      }
      location.hash = hash;
    },

    /* ---------- contextual top bar ---------- */
    get hasBack() {
      return ['new', 'review', 'order', 'customer'].includes(this.route.name);
    },
    get pageTitle() {
      const r = this.route.name;
      if (r === 'new') return this.t('newOrder');
      if (r === 'review') return this.t('reviewOrder');
      if (r === 'order') return this.detailOrder ? '#' + this.detailOrder.token : this.t('navOrders');
      if (r === 'customer') return this.detailCustomer ? this.detailCustomer.name : this.t('navCustomers');
      if (r === 'customers') return this.t('navCustomers');
      if (r === 'settings') return this.t('navSettings');
      return this.t('navOrders');
    },
    back() {
      const r = this.route.name;
      if (r === 'review') { this.go('#/new'); return; }
      if (r === 'new') {
        if (this.newFrom === 'customer' && this.form && this.form.customerId) this.go('#/customer/' + this.form.customerId);
        else this.go('#/orders');
        return;
      }
      if (r === 'order') {
        const o = this.detailOrder;
        if (this.orderFrom === 'customer' && o && o.customerId) this.go('#/customer/' + o.customerId);
        else if (this.orderFrom === 'new') this.go('#/new');
        else this.go('#/orders');
        return;
      }
      if (r === 'customer') { this.go('#/customers'); return; }
      this.go('#/orders');
    },
    onRoute() {
      const prev = this.route;
      const h = (location.hash || '').replace(/^#\/?/, '');
      const parts = h.split('/');
      const valid = ['orders', 'new', 'review', 'order', 'customers', 'customer', 'settings'];
      this.route = { name: valid.includes(parts[0]) ? parts[0] : 'orders', id: parts[1] || null };

      if (prev.name === 'new' && this.route.name !== 'new') this.scheduleDraft(true);
      if (this.phase !== 'app') return;

      if (this.route.name === 'new') this.enterNew();
      if (this.route.name === 'review' && !this.form) this.go('#/new');
      if (this.route.name === 'orders') this.loadOrders();
      if (this.route.name === 'customers') this.loadCustomers();
    },

    async loadOrders() { this.orders = (await IDB.getAll('orders')) || []; },
    async loadCustomers() { this.customers = (await IDB.getAll('customers')) || []; },

    /* ---------- setup / lock ---------- */
    async finishSetup() {
      const s = this.su;
      s.err = '';
      if (!s.name.trim()) { s.err = this.t('enterShopName'); return; }
      if (normPhone(s.phone).length < 10) { s.err = this.t('enterPhone'); return; }
      if (!/^\d{4}$/.test(s.pin) || s.pin !== s.pin2) { s.err = this.t(s.pin && s.pin2 ? 'pinMismatch' : 'enterPin4'); return; }
      this.shop = { name: s.name.trim(), phone: normPhone(s.phone) };
      this.pinHash = await hashPin(s.pin);
      await Settings.set('shop', this.shop);
      await Settings.set('pinHash', this.pinHash);
      await Settings.set('lang', s.lang);
      await Settings.set('nextToken', 1);
      this.applyLang();
      this.phase = 'app';
      await this.loadAll();
      this.go('#/orders');
    },
    async lockNow() {
      this.phase = 'lock';
      this.lockPin = '';
      this.lockErr = false;
      if (!location.hash || location.hash === '#/new') this.go('#/orders');
    },
    async tryUnlock() {
      const ok = (await hashPin(this.lockPin)) === this.pinHash;
      if (ok) {
        this.lockErr = false;
        this.phase = 'app';
        this.lockPin = '';
        this.lastActivity = Date.now();
        await this.loadAll();
        this.onRoute();
      } else {
        this.lockErr = true;
        this.shake++;
        this.lockPin = '';
      }
    },
    lockKey(d) {
      if (d === 'del') { this.lockPin = this.lockPin.slice(0, -1); return; }
      if (this.lockPin.length < 4) {
        this.lockPin += d;
        if (this.lockPin.length === 4) setTimeout(() => this.tryUnlock(), 120);
      }
    },

    /* ---------- order form ---------- */
    blankForm() {
      return {
        customerId: null,
        name: '',
        phone: '',
        profile: 'gents',
        pieces: ['kameez', 'shalwar'],
        orderType: 'new',
        suits: 1,
        deliveryDate: '',
        price: '',
        advance: '',
        measurements: { kameez: {}, shalwar: {}, coat: {} },
        style: { collar: 'plain', patti: 'plain', pockets: 'side', cuffs: 'with', daaman: 'straight', shalwarType: 'plain', fit: 'regular' },
        clothMeters: '',
        notes: '',
        photos: [],
      };
    },
    enterNew() {
      this.formErr = false;
      this.retBanner = false;
      this.matchedCust = null;
      this.activePoint = null;
      this.activeTab = 'kameez';
      const d = this._draft;
      this._draft = null;
      // Restore a stored draft only when the in-memory form is empty
      // (returning to a half-filled form keeps what is already on screen).
      if (!this.formHasContent(this.form) && d && d.form && this.formHasContent(d.form)) {
        this.form = d.form;
        this.prev = d.prev || null;
        this.prevAgeMonths = d.prevAgeMonths != null ? d.prevAgeMonths : null;
        this.draftNotice = true;
      } else if (!this.formHasContent(this.form)) {
        this.form = this.blankForm();
        this.prev = null;
        this.prevAgeMonths = null;
        this.draftNotice = false;
      } else {
        this.draftNotice = false;
      }
    },
    formHasContent(f) {
      if (!f) return false;
      if (f.name || f.phone || f.deliveryDate || f.price || f.notes || f.clothMeters) return true;
      return Object.values(f.measurements || {}).some((m) => Object.keys(m).length > 0);
    },
    get tabs() {
      const t = ['kameez', 'shalwar'];
      if (this.form && this.form.pieces.some((p) => ['waistcoat', 'pantcoat', 'sherwani'].includes(p))) t.push('coat');
      return t;
    },
    get activeFields() { return FIELDS[this.activeTab] || FIELDS.kameez; },
    get balance() {
      if (!this.form) return 0;
      const p = parseNum(this.form.price) || 0;
      const a = parseNum(this.form.advance) || 0;
      return Math.max(0, roundQ(p - a));
    },
    get nextTokenPreview() { return this._nextToken; },

    setPiece(k) {
      const i = this.form.pieces.indexOf(k);
      if (i >= 0) { if (this.form.pieces.length > 1) this.form.pieces.splice(i, 1); }
      else this.form.pieces.push(k);
    },
    suitStep(d) { this.form.suits = Math.min(50, Math.max(1, (this.form.suits || 1) + d)); },
    quickFriday() { this.form.deliveryDate = nextFriday(); },
    quickEid() {
      if (!this.eidDate) return;
      this.form.deliveryDate = addDays(this.eidDate, -3);
    },

    phoneChanged() {
      clearTimeout(this._phoneTimer);
      this._phoneTimer = setTimeout(() => {
        if (!this.form) return;
        const p = normPhone(this.form.phone);
        if (p.length >= 10) {
          const c = this.customers.find((x) => x.phone === p);
          if (c) { this.matchedCust = c; this.retBanner = true; return; }
        }
        this.matchedCust = null;
        this.retBanner = false;
      }, 350);
    },

    async loadCustomerIntoForm(c) {
      this.form.customerId = c.id;
      if (!this.form.name) this.form.name = c.name || '';
      if (c.profile) this.form.profile = c.profile;
      this.form.phone = c.phone || this.form.phone;
      this.formQ = '';
      this.retBanner = false;
      this.matchedCust = null;
      await this.loadPrev(c.id);
    },
    async loadPrev(customerId) {
      const os = this.orders.filter((o) => o.customerId === customerId);
      const withM = os.filter((o) => o.measurements && Object.values(o.measurements).some((m) => m && Object.keys(m).length));
      withM.sort((a, b) => (b.takenAt || 0) - (a.takenAt || 0));
      if (withM.length) {
        this.prev = { m: withM[0].measurements, at: withM[0].takenAt };
        this.prevAgeMonths = monthsSince(isoOf(new Date(withM[0].takenAt || Date.now())));
      } else {
        this.prev = null;
        this.prevAgeMonths = null;
      }
    },
    get searchHits() {
      const q = (this.formQ || '').trim().toLowerCase();
      if (!q) return [];
      const nq = q.replace(/\D/g, '');
      const out = [];
      this.customers.forEach((c) => {
        if (c.name.toLowerCase().includes(q) || (nq && (c.phone || '').includes(nq))) out.push({ type: 'cust', c });
      });
      if (nq) this.orders.forEach((o) => {
        if (String(o.token).includes(nq) && !out.some((x) => x.type === 'ord' && x.o.id === o.id)) out.push({ type: 'ord', o });
      });
      return out.slice(0, 8);
    },
    pickHit(h) {
      this.formQ = '';
      if (h.type === 'cust') this.loadCustomerIntoForm(h.c);
      else this.go('#/order/' + h.o.id);
    },

    step(f, dir) {
      const key = this.activeTab + '.' + f.k;
      const cur = parseNum(this.form.measurements[this.activeTab][f.k]);
      let v = (cur === null ? 0 : cur) + dir * 0.5;
      v = Math.max(0, roundQ(v));
      this.form.measurements[this.activeTab][f.k] = fmtNum(v);
      this.activePoint = f.k;
    },
    focusField(f) {
      this.activePoint = f.k;
      const el = document.querySelector('input[data-fk="' + this.activeTab + '_' + f.k + '"]');
      if (el) el.focus();
    },
    /* SVG point overlay: <template> can't live inside <svg> (SVG namespace),
       so we build the point markup as HTML and delegate clicks. */
    pointsMarkup() {
      return (this.activeFields || []).map((f) => {
        const on = this.activePoint === f.k ? ' on' : '';
        return '<g class="pt' + on + '" data-k="' + f.k + '" role="button" tabindex="0">' +
          '<circle cx="' + f.pt.x + '" cy="' + f.pt.y + '" r="8"></circle>' +
          '<text x="' + f.lbl.x + '" y="' + f.lbl.y + '" text-anchor="' + (f.lbl.a || 'start') + '">' +
          this.flabel(f) +
          '</text></g>';
      }).join('');
    },
    onPointClick(e) {
      const g = (e.target && e.target.closest) ? e.target.closest('g.pt') : null;
      if (!g) return;
      const f = (this.activeFields || []).find((x) => x.k === g.getAttribute('data-k'));
      if (f) this.focusField(f);
    },
    focusNext(i) {
      const els = document.querySelectorAll('.formpage .mval');
      if (els[i + 1]) els[i + 1].focus();
    },
    mBlur(f) {
      const v = parseNum(this.form.measurements[this.activeTab][f.k]);
      if (v === null) this.form.measurements[this.activeTab][f.k] = '';
      else this.form.measurements[this.activeTab][f.k] = fmtNum(roundQ(v));
    },
    get warnings() {
      const w = {};
      if (!this.form) return w;
      for (const tab of Object.keys(FIELDS)) {
        const vals = this.form.measurements[tab] || {};
        for (const f of FIELDS[tab]) {
          const v = parseNum(vals[f.k]);
          if (v === null || isNaN(v)) continue;
          const msgs = [];
          if (v < 10 && v > 0 && v * 10 >= f.min && v * 10 <= f.max) {
            msgs.push(this.t('warnMaybe10', { v: fmtNum(v * 10) }));
          } else if (v < f.min) {
            msgs.push(this.t('warnRange', { min: f.min, max: f.max, u: this.t('inUnit') }));
          } else if (v > f.max) {
            msgs.push(this.t('warnRange', { min: f.min, max: f.max, u: this.t('inUnit') }));
          }
          const lam = parseNum(vals.lambai);
          if (f.k === 'bazu' && lam !== null && v > lam) msgs.push(this.t('warnSleeve'));
          if (msgs.length) w[tab + '.' + f.k] = msgs.join(' ');
        }
      }
      return w;
    },
    prevVal(f) {
      if (!this.prev || !this.prev.m) return null;
      const m = this.prev.m[this.activeTab];
      if (!m || m[f.k] === null || m[f.k] === undefined || m[f.k] === '') return null;
      return fmtNum(m[f.k]);
    },
    async copyPrev() {
      if (!this.prev || !this.prev.m) return;
      for (const tab of Object.keys(this.prev.m)) {
        if (!this.form.measurements[tab]) this.form.measurements[tab] = {};
        Object.assign(this.form.measurements[tab], this.prev.m[tab]);
      }
      this.showToast(this.t('copied'));
    },

    /* ---------- draft autosave ---------- */
    watchForm() {
      if (this._suppressDraft || this.phase !== 'app' || this.route.name !== 'new' || !this.form) return;
      // Deep-touch every field except photo data (kept out for speed on low-end phones).
      JSON.stringify({ ...this.form, photos: (this.form.photos || []).length });
      this.scheduleDraft(false);
    },
    scheduleDraft(flush) {
      clearTimeout(this._draftTimer);
      const write = async () => {
        if (this._suppressDraft || !this.form) return;
        if (this.formHasContent(this.form)) {
          await Settings.set('draft', { form: this.form, prev: this.prev, prevAgeMonths: this.prevAgeMonths });
        } else {
          await Settings.del('draft');
        }
      };
      if (flush) write();
      else this._draftTimer = setTimeout(write, 500);
    },
    async discardDraft() {
      this._suppressDraft = true;
      this.form = this.blankForm();
      this.prev = null;
      this.prevAgeMonths = null;
      this.draftNotice = false;
      await Settings.del('draft');
      setTimeout(() => { this._suppressDraft = false; }, 300);
      this.showToast(this.t('discarded'));
    },

    /* ---------- validation / save ---------- */
    validateForm() {
      if (!this.form.name.trim()) return false;
      if (normPhone(this.form.phone).length < 10) return false;
      if (!this.form.deliveryDate) return false;
      if (parseNum(this.form.price) === null) return false;
      return true;
    },
    openReview() {
      this.formErr = !this.validateForm();
      if (this.formErr) { this.showToast(this.t('missingFields')); return; }
      this.changed = {};
      if (this.prev && this.prev.m) {
        for (const tab of Object.keys(FIELDS)) {
          const pm = this.prev.m[tab] || {};
          const cm = this.form.measurements[tab] || {};
          for (const f of FIELDS[tab]) {
            if (pm[f.k] === null || pm[f.k] === undefined || pm[f.k] === '') continue;
            const b = parseNum(cm[f.k]);
            if (b === null) continue;
            const a = parseNum(pm[f.k]);
            if (roundQ(b) !== roundQ(a)) this.changed[tab + '.' + f.k] = true;
          }
        }
      }
      this.scheduleDraft(true);
      this.go('#/review');
    },
    cleanMeasurements() {
      const out = { kameez: {}, shalwar: {}, coat: {} };
      for (const tab of Object.keys(FIELDS)) {
        const vals = (this.form.measurements || {})[tab] || {};
        for (const f of FIELDS[tab]) {
          const v = parseNum(vals[f.k]);
          if (v !== null && !isNaN(v)) out[tab][f.k] = roundQ(v);
        }
      }
      return out;
    },
    async confirmSave() {
      if (!this.validateForm()) { this.formErr = true; this.go('#/new'); return; }
      try {
        const phone = normPhone(this.form.phone);
        let cust = this.customers.find((c) => c.phone === phone);
        if (!cust) {
          cust = { name: this.form.name.trim(), phone, profile: this.form.profile, createdAt: Date.now() };
          cust.id = await IDB.put('customers', cust);
          this.customers.push(cust);
        } else if (cust.name !== this.form.name.trim() || cust.profile !== this.form.profile) {
          cust.name = this.form.name.trim() || cust.name;
          cust.profile = this.form.profile;
          await IDB.put('customers', cust);
        }
        const token = await Settings.get('nextToken', 1);
        const price = parseNum(this.form.price) || 0;
        const advance = parseNum(this.form.advance) || 0;
        const order = {
          token,
          customerId: cust.id,
          name: cust.name,
          phone: cust.phone,
          profile: this.form.profile,
          pieces: [...this.form.pieces],
          orderType: this.form.orderType,
          suits: this.form.suits || 1,
          deliveryDate: this.form.deliveryDate,
          price: roundQ(price),
          advance: roundQ(advance),
          balance: Math.max(0, roundQ(price - advance)),
          status: 'received',
          statusLog: [{ k: 'received', at: Date.now() }],
          measurements: this.cleanMeasurements(),
          style: { ...this.form.style },
          clothMeters: this.form.clothMeters || '',
          notes: this.form.notes || '',
          photos: [...(this.form.photos || [])],
          takenAt: Date.now(),
          updatedAt: Date.now(),
        };
        order.id = await IDB.put('orders', order);
        await Settings.set('nextToken', token + 1);
        this._nextToken = token + 1;

        this._suppressDraft = true;
        await Settings.del('draft');
        this.form = this.blankForm();
        this.prev = null;
        this.prevAgeMonths = null;
        this.draftNotice = false;
        setTimeout(() => { this._suppressDraft = false; }, 400);

        await this.loadOrders();
        await this.loadCustomers();
        this.showToast(this.t('saved'));
        this.go('#/orders');
        this.receiptOrder = order;
      } catch (e) {
        console.error(e);
        this.showToast(this.t('missingFields'));
      }
    },
    async cancelForm() {
      this.askConfirm(this.t('discardDraft') + '?', async () => {
        await this.discardDraft();
        this.go('#/orders');
      });
    },

    /* ---------- orders list ---------- */
    get stats() {
      const t = todayISO();
      let pending = 0, dueToday = 0, overdue = 0;
      for (const o of this.orders) {
        if (o.status === 'delivered') continue;
        pending++;
        if (o.deliveryDate === t) dueToday++;
        else if (o.deliveryDate && o.deliveryDate < t) overdue++;
      }
      return { pending, dueToday, overdue };
    },
    filterCount(k) {
      const t = todayISO();
      return this.orders.filter((o) => this.matchFilter(o, k, t)).length;
    },
    matchFilter(o, k, t) {
      if (k === 'all') return true;
      if (o.status === 'delivered') return false;
      if (k === 'pending') return true;
      if (k === 'dueToday') return o.deliveryDate === t;
      if (k === 'overdue') return !!o.deliveryDate && o.deliveryDate < t;
      if (k === 'dueWeek') return !!o.deliveryDate && o.deliveryDate >= t && o.deliveryDate <= addDays(t, 7);
      return true;
    },
    get filteredOrders() {
      const q = (this.searchQ || '').trim().toLowerCase();
      const nq = q.replace(/\D/g, '');
      let list = this.orders.filter((o) => this.matchFilter(o, this.filter, todayISO()));
      if (q) {
        list = list.filter((o) => {
          if ((o.name || '').toLowerCase().includes(q)) return true;
          if (nq && (o.phone || '').includes(nq)) return true;
          if (nq && String(o.token).includes(nq)) return true;
          return false;
        });
      }
      list.sort((a, b) => {
        const da = a.deliveryDate || '9999-99-99';
        const db = b.deliveryDate || '9999-99-99';
        if (da !== db) return da < db ? -1 : 1;
        return (a.token || 0) - (b.token || 0);
      });
      return list;
    },
    statusMeta(o) { return STATUSES.find((s) => s.k === o.status) || STATUSES[0]; },
    statusIcon(o) { return ico(this.statusMeta(o).icon); },
    logIcon(k) { return ico((STATUSES.find((s) => s.k === k) || STATUSES[0]).icon); },
    statusLabel(o) { const s = this.statusMeta(o); return this.t('st' + s.k[0].toUpperCase() + s.k.slice(1)); },
    dueClass(o) {
      if (o.status === 'delivered' || !o.deliveryDate) return '';
      const t = todayISO();
      if (o.deliveryDate < t) return 'over';
      if (o.deliveryDate === t) return 'today';
      return '';
    },
    dueLabel(o) {
      if (!o.deliveryDate) return '—';
      if (o.status === 'delivered') return dispDate(o.deliveryDate, this.lang);
      const t = todayISO();
      if (o.deliveryDate === t) return ico('calendar') + ' ' + this.t('today');
      if (o.deliveryDate === addDays(t, 1)) return this.t('tomorrow');
      if (o.deliveryDate < t) return ico('alert') + ' ' + dispDate(o.deliveryDate, this.lang);
      return dispDate(o.deliveryDate, this.lang);
    },
    balanceLabel(o) {
      const paid = !o.balance || o.balance <= 0;
      return (paid ? ico('check') : '') + this.t('rs') + ' ' + money(o.balance);
    },
    piecesLabel(o) { return (o.pieces || []).map((p) => this.pieceName(p)).join(', '); },
    async advance(o) {
      const i = STATUSES.findIndex((s) => s.k === o.status);
      if (i < 0 || i >= STATUSES.length - 1) return;
      const prev = o.status;
      o.status = STATUSES[i + 1].k;
      o.statusLog = o.statusLog || [];
      o.statusLog.push({ k: o.status, at: Date.now() });
      o.updatedAt = Date.now();
      await IDB.put('orders', o);
      this.showToast(this.t('statusUpdated'), async () => {
        o.status = prev;
        o.statusLog.pop();
        await IDB.put('orders', o);
        this.showToast(this.t('undo'));
      });
    },
    get detailOrder() {
      if (this.route.name !== 'order') return null;
      return this.orders.find((o) => o.id === +this.route.id) || null;
    },
    async askDelete() {
      const o = this.detailOrder;
      if (!o) return;
      this.askConfirm(this.t('deleteConfirm'), async () => {
        await IDB.del('orders', o.id);
        await this.loadOrders();
        this.showToast(this.t('deleted'));
        this.go('#/orders');
      });
    },

    /* ---------- customers ---------- */
    get customerList() {
      const q = (this.custQ || '').trim().toLowerCase();
      const nq = q.replace(/\D/g, '');
      let list = [...this.customers];
      if (q) list = list.filter((c) => (c.name || '').toLowerCase().includes(q) || (nq && (c.phone || '').includes(nq)));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      return list;
    },
    ordersOf(id) {
      return this.orders.filter((o) => o.customerId === id).sort((a, b) => (b.takenAt || 0) - (a.takenAt || 0));
    },
    custStats(id) {
      const os = this.ordersOf(id);
      return {
        n: os.length,
        delivered: os.filter((o) => o.status === 'delivered').length,
        due: os.reduce((s, o) => s + (Number(o.balance) || 0), 0),
      };
    },
    get detailCustomer() {
      if (this.route.name !== 'customer') return null;
      return this.customers.find((c) => c.id === +this.route.id) || null;
    },
    async startOrderFor(cust) {
      this.form = this.blankForm();
      this.form.customerId = cust.id;
      this.form.name = cust.name || '';
      this.form.phone = cust.phone || '';
      this.form.profile = cust.profile || 'gents';
      await this.loadPrev(cust.id);
      this._suppressDraft = false;
      this.go('#/new');
    },

    /* ---------- photos ---------- */
    async addPhotos(e) {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      for (const f of files) {
        if ((this.form.photos || []).length >= 6) break;
        try {
          const url = await resizeImage(f);
          this.form.photos = this.form.photos || [];
          this.form.photos.push(url);
        } catch (err) { /* skip bad file */ }
      }
      this.scheduleDraft(true);
    },
    removePhoto(i) {
      this.form.photos.splice(i, 1);
      this.scheduleDraft(true);
    },

    /* ---------- receipt / share ---------- */
    receiptText(o) {
      const shop = this.shop.name || this.t('appName');
      const pieces = this.piecesLabel(o);
      const bal = this.t('rs') + ' ' + money(o.balance);
      if (this.lang === 'ur') {
        return [
          `${shop} — آرڈر #${o.token}`,
          `${o.name} — ${o.suits} سوئیلے: ${pieces}`,
          `تاریخِ ڈیلیوری: ${dispDate(o.deliveryDate, 'ur')}`,
          `سلائی ${this.t('rs')} ${money(o.price)} | ایڈوانس ${this.t('rs')} ${money(o.advance)} | باقی رقم ${bal}`,
        ].join('\n');
      }
      return [
        `${shop} — Order #${o.token}`,
        `${o.name} — ${o.suits} suit(s): ${pieces}`,
        `Delivery: ${dispDate(o.deliveryDate, 'en')}`,
        `Price Rs ${money(o.price)} | Advance Rs ${money(o.advance)} | Balance ${bal}`,
      ].join('\n');
    },
    readyText(o) {
      const shop = this.shop.name || this.t('appName');
      if (this.lang === 'ur') {
        return `آپ کا سوئیلہ تیار ہے۔ ٹوکن #${o.token} — ${shop}۔ باقی رقم ${this.t('rs')} ${money(o.balance)}۔`;
      }
      return `Your suit is ready. Token #${o.token} — ${shop}. Balance Rs ${money(o.balance)}.`;
    },
    shareWhatsApp(o, kind) {
      const text = kind === 'ready' ? this.readyText(o) : this.receiptText(o);
      const num = waNumber(o.phone);
      const url = num
        ? `https://wa.me/${num}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`;
      window.open(url, '_blank', 'noopener');
    },
    async copyReceipt(o) {
      const text = this.receiptText(o);
      try {
        await navigator.clipboard.writeText(text);
        this.showToast(this.t('copiedToast'));
      } catch (e) {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        this.showToast(this.t('copiedToast'));
      }
    },
    printReceipt() { window.print(); },

    /* ---------- settings ---------- */
    async exportData() {
      try {
        const [settings, customers, orders] = await Promise.all([
          IDB.getAll('settings'),
          IDB.getAll('customers'),
          IDB.getAll('orders'),
        ]);
        const payload = {
          app: 'darzi-register',
          v: 1,
          exportedAt: new Date().toISOString(),
          settings: (settings || []).filter((r) => r.key !== 'draft'),
          customers: customers || [],
          orders: orders || [],
        };
        downloadFile(`darzi-backup-${todayISO()}.json`, JSON.stringify(payload), 'application/json');
      } catch (e) { console.error(e); }
    },
    async importFromFile(e) {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      let payload;
      try { payload = JSON.parse(await file.text()); } catch (err) { this.showToast(this.t('importWarn')); return; }
      if (!payload || payload.app !== 'darzi-register') { this.showToast(this.t('importWarn')); return; }
      this.askConfirm(this.t('importWarn') + ' ' + this.t('yes') + '?', async () => {
        try {
          for (const s of STORES) await IDB.clear(s);
          if (payload.settings) await IDB.bulkPut('settings', payload.settings.filter((r) => r.key !== 'draft'));
          if (payload.customers) await IDB.bulkPut('customers', payload.customers);
          if (payload.orders) await IDB.bulkPut('orders', payload.orders);
          const [lang, theme, textSize, shop, pinHash, nextToken] = await Promise.all([
            Settings.get('lang', 'en'), Settings.get('theme', 'light'), Settings.get('textSize', 'default'),
            Settings.get('shop', null), Settings.get('pinHash', ''), Settings.get('nextToken', 1),
          ]);
          this.lang = lang; this.theme = theme; this.textSize = textSize;
          this.shop = shop || { name: '', phone: '' };
          this.pinHash = pinHash || '';
          this._nextToken = nextToken;
          this._draft = null;
          this.applyLang(); this.applyTheme(); this.applyTextSize();
          await this.loadAll();
          this.showToast(this.t('restored'));
        } catch (err) { console.error(err); this.showToast(this.t('importWarn')); }
      });
    },
    async changePin() {
      const p = this.pinForm;
      p.err = false;
      if ((await hashPin(p.cur)) !== this.pinHash) { p.err = true; p.msg = this.t('pinWrongCurrent'); return; }
      if (!/^\d{4}$/.test(p.n1) || p.n1 !== p.n2) { p.err = true; p.msg = this.t('pinMismatch'); return; }
      this.pinHash = await hashPin(p.n1);
      await Settings.set('pinHash', this.pinHash);
      p.cur = p.n1 = p.n2 = '';
      p.msg = this.t('pinChanged');
      p.err = false;
    },
    async saveShopInfo() {
      await Settings.set('shop', this.shop);
      this.showToast(this.t('saved'));
    },
    loadSampleData() {
      this.askConfirm(this.t('sampleWarn'), async () => {
        const t = todayISO();
        const cust = { name: 'Ahmed Raza', phone: '03001234567', profile: 'gents', createdAt: Date.now() - 86400000 };
        cust.id = await IDB.put('customers', cust);
        const token = await Settings.get('nextToken', 1);
        const mk = (i, o) => Object.assign({
          customerId: cust.id, name: cust.name, phone: cust.phone, profile: 'gents',
          pieces: ['kameez', 'shalwar'], orderType: 'new', suits: 1,
          status: 'received', statusLog: [{ k: 'received', at: Date.now() }],
          measurements: { kameez: {}, shalwar: {}, coat: {} },
          style: { collar: 'plain', patti: 'plain', pockets: 'side', cuffs: 'with', daaman: 'straight', shalwarType: 'plain', fit: 'regular' },
          clothMeters: '4.5', notes: '', photos: [],
          takenAt: Date.now() - i * 3600000, updatedAt: Date.now(),
        }, o);
        const o1 = mk(2, { token, deliveryDate: addDays(t, -1), price: 4500, advance: 1500, balance: 3000, status: 'stitching', statusLog: [{ k: 'received', at: Date.now() - 7200000 }, { k: 'cutting', at: Date.now() - 5400000 }, { k: 'stitching', at: Date.now() - 3600000 }], measurements: { kameez: { lambai: 42, teera: 18, chhati: 40, kamar: 38, hip: 42, ghera: 44, bazu: 24, gala: 15, cuff: 9 }, shalwar: { lambai: 40, poncha: 8, kamar: 38, hip: 42, ran: 24, chorai: 22 }, coat: {} } });
        const o2 = mk(1, { token: token + 1, deliveryDate: t, price: 2500, advance: 2500, balance: 0, status: 'ready', statusLog: [{ k: 'received', at: Date.now() - 7200000 }, { k: 'cutting', at: Date.now() - 5400000 }, { k: 'stitching', at: Date.now() - 3600000 }, { k: 'ready', at: Date.now() - 1800000 }], pieces: ['kameez'], orderType: 'alteration', suits: 1, measurements: { kameez: { lambai: 41, teera: 17.5, chhati: 38 }, shalwar: {}, coat: {} } });
        o1.id = await IDB.put('orders', o1);
        o2.id = await IDB.put('orders', o2);
        await Settings.set('nextToken', token + 2);
        this._nextToken = token + 2;
        await this.loadAll();
        await this.loadCustomers();
        this.showToast(this.t('sampleDone'));
      });
    },

    /* ---------- confirm / toast / misc ---------- */
    askConfirm(msg, fn) { this.confirm = { msg, fn }; },
    async runConfirm() {
      const c = this.confirm;
      this.confirm = null;
      if (c && c.fn) await c.fn();
    },
    showToast(msg, undoFn) {
      clearTimeout(this.toastTimer);
      this.toast = { msg, undo: undoFn || null };
      this.toastTimer = setTimeout(() => { this.toast = null; }, undoFn ? 6000 : 3000);
    },
    async doUndo() {
      const t = this.toast;
      this.toast = null;
      clearTimeout(this.toastTimer);
      if (t && t.undo) await t.undo();
    },
  }));
});
