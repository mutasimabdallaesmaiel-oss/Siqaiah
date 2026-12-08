/*
 * Siqaiah (سقاية) core — accounts, sessions, pricing, orders, support tickets and admin rules.
 *
 * One copy of the rules, used two ways:
 *   - local mode: the browser runs it against a database kept in localStorage (js/api.js);
 *   - server mode: server.js runs it against data/db.json, so several devices share one store.
 * Prices and totals are always recomputed here from the catalog; prices sent by a page are ignored.
 *
 * createCore(env) needs:
 *   env.data          the catalog (window.SIQ_DATA)
 *   env.hashPassword  (password, salt) -> hex string
 *   env.sha256        (string) -> hex string
 *   env.randomToken   (bytes) -> hex string
 *   env.now           () -> Date
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SiqCore = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = 2;
  var STATUSES = ['new', 'confirmed', 'out', 'delivered', 'cancelled'];
  var OPEN_STATUSES = ['new', 'confirmed', 'out'];
  var TICKET_CATEGORIES = ['order', 'delivery', 'payment', 'quality', 'account', 'mosque', 'suggestion', 'other'];
  var PAY_METHODS = ['mada', 'applePay', 'card'];
  var SESSION_DAYS = 30;
  var DEMO_ADMIN = { name: 'مدير المتجر', email: 'admin@siqaiah.demo', phone: '0500000000', password: 'Siqaiah@2026' };

  /* ---------- small helpers (no state) ---------- */
  function SiqError(code, fields) { this.siq = true; this.code = code; this.fields = fields || null; }
  function fail(code, fields) { throw new SiqError(code, fields); }
  function round2(n) { return Math.round(n * 100) / 100; }
  function str(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max || 200); }
  function latinDigits(s) {
    return String(s == null ? '' : s).replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }
  function normPhone(p) {
    var s = latinDigits(p).replace(/[\s\-().]/g, '');
    if (/^\+9665\d{8}$/.test(s)) s = '0' + s.slice(4);
    else if (/^009665\d{8}$/.test(s)) s = '0' + s.slice(5);
    else if (/^9665\d{8}$/.test(s)) s = '0' + s.slice(3);
    else if (/^5\d{8}$/.test(s)) s = '0' + s;
    return /^05\d{8}$/.test(s) ? s : null;
  }
  function normEmail(e) {
    var s = str(e, 120).toLowerCase();
    if (!s) return '';
    return /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/.test(s) ? s : null;
  }
  function int(v, min, max, dflt) {
    var n = parseInt(latinDigits(v), 10);
    if (isNaN(n)) return dflt;
    return Math.max(min, Math.min(max, n));
  }
  function num(v) {
    var s = latinDigits(v).replace(/\u066B/g, '.').replace(/[\u066C\s]/g, '');
    return s === '' ? NaN : Number(s);
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function riyadhParts(date) {
    var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(date);
    var get = function (type) { for (var i = 0; i < parts.length; i++) if (parts[i].type === type) return parts[i].value; return '0'; };
    return { y: +get('year'), m: +get('month'), d: +get('day'), h: +get('hour') % 24, min: +get('minute') };
  }
  function riyadhDay(date) { var p = riyadhParts(date); return p.y + '-' + ('0' + p.m).slice(-2) + '-' + ('0' + p.d).slice(-2); }

  /* ---------- pricing (also used by the page to show totals) ---------- */
  function findById(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function canSubscribe(p) { return !!(p.subscription || (!p.noTiers && p.cat === 'c330')); }
  function priceLines(catalog, lines, opts) {
    opts = opts || {};
    if (!Array.isArray(lines) || !lines.length) fail('cart_empty');
    if (lines.length > 30) fail('cart_too_big');
    var merged = {}, order = [];
    lines.forEach(function (l) {
      var p = findById(catalog.products, String(l && l.id));
      if (!p || p.active === false) { if (opts.skipMissing) return; fail('product_unavailable'); }
      var qty = int(l.qty, 1, 100, 1);
      var mode = p.subscription ? 'sub' : (l.mode === 'sub' && canSubscribe(p) ? 'sub' : 'once');
      var key = p.id + '|' + mode;
      if (!merged[key]) { merged[key] = { id: p.id, mode: mode, qty: 0, free: 0 }; order.push(key); }
      merged[key].qty = Math.min(100, merged[key].qty + qty);
      merged[key].free += int(l.free, 0, 10, 0);
    });
    var out = order.map(function (key) {
      var m = merged[key];
      var p = findById(catalog.products, m.id);
      var free = p.noTiers ? 0 : Math.min(m.free, Math.floor(m.qty / 10));
      var unit = m.mode === 'sub' && !p.subscription ? round2(p.price * 0.95) : p.price;
      return { id: p.id, name: p.name, brand: p.brand, mode: m.mode, qty: m.qty, free: free, unit: unit, total: round2(unit * m.qty), cartons: (m.qty + free) * p.cartons };
    });
    var subtotal = 0, cartons = 0;
    out.forEach(function (l) { subtotal += l.total; cartons += l.cartons; });
    subtotal = round2(subtotal);
    var d = catalog.delivery;
    var fee = cartons === 0 || cartons >= d.freeFromCartons ? 0 : d.fee;
    var total = round2(subtotal + fee);
    return { lines: out, subtotal: subtotal, cartons: cartons, fee: fee, total: total, vat: round2(total * catalog.vatRate / (1 + catalog.vatRate)) };
  }

  function slotOptions(catalogData, delivery, date) {
    var n = riyadhParts(date);
    var days = n.h < delivery.sameDayCutoffHour ? [0, 1] : [1, 2];
    var out = [];
    days.forEach(function (off) {
      catalogData.slots.forEach(function (s) {
        if (off === 0 && s.startHour < Math.max(16, n.h + 2)) return;
        out.push({ key: off + '-' + s.id, offset: off, slotId: s.id, date: new Date(Date.UTC(n.y, n.m - 1, n.d + off, 12)).toISOString() });
      });
    });
    return out.slice(0, 6);
  }

  /* ---------- the core ---------- */
  function createCore(env) {
    var D = env.data;
    function now() { return env.now ? env.now() : new Date(); }
    function iso() { return now().toISOString(); }

    function defaultSettings() {
      return {
        phone: '920000000', whatsapp: '966500000000', email: 'care@siqaiah.demo',
        hoursAr: 'يوميًا من 8 صباحًا إلى 10 مساءً', hoursEn: 'Daily, 8 am to 10 pm',
        fee: D.delivery.fee, freeFrom: D.delivery.freeFromCartons, cutoff: D.delivery.sameDayCutoffHour
      };
    }

    function makeUser(db, f) {
      var salt = env.randomToken(16);
      db.seq.user += 1;
      return {
        id: 'U' + db.seq.user, role: f.role || 'customer', name: f.name, phone: f.phone, email: f.email || '',
        salt: salt, hash: env.hashPassword(f.password, salt),
        zone: f.zone || '', building: '', floor: '', elevator: true, active: true, createdAt: f.createdAt || iso()
      };
    }

    function seed() {
      var db = { v: VERSION, users: [], sessions: [], orders: [], tickets: [], waitlist: [], products: {}, zones: {}, settings: defaultSettings(), seq: { user: 0, order: 1000, ticket: 100 } };
      db.users.push(makeUser(db, { role: 'admin', name: DEMO_ADMIN.name, phone: DEMO_ADMIN.phone, email: DEMO_ADMIN.email, password: DEMO_ADMIN.password }));
      return db;
    }

    /* catalog as the store sees it, with the admin's price, stock and zone changes applied */
    function catalog(db, includeInactive) {
      var s = db.settings;
      var products = D.products.map(function (p) {
        var o = db.products[p.id] || {};
        var q = clone(p);
        if (typeof o.price === 'number') q.price = o.price;
        q.active = o.active !== false;
        q.image = o.image || ('assets/products/' + p.id + '.webp');
        return q;
      }).filter(function (p) { return includeInactive || p.active; });
      var zones = D.zones.map(function (z) {
        var o = db.zones[z.id] || {};
        var q = clone(z);
        if (typeof o.live === 'boolean') q.live = o.live;
        return q;
      });
      var delivery = { fee: s.fee, freeFromCartons: s.freeFrom, sameDayCutoffHour: s.cutoff };
      return {
        currency: D.currency, vatRate: D.vatRate, delivery: delivery, slots: D.slots, categories: D.categories,
        brands: D.brands, cities: D.cities, products: products, zones: zones,
        slotOptions: slotOptions(D, delivery, now()),
        store: { phone: s.phone, whatsapp: s.whatsapp, email: s.email, hours: { ar: s.hoursAr, en: s.hoursEn } }
      };
    }

    function publicUser(u) {
      return u ? { id: u.id, role: u.role, name: u.name, phone: u.phone, email: u.email, zone: u.zone, building: u.building, floor: u.floor, elevator: u.elevator, createdAt: u.createdAt } : null;
    }
    function userById(db, id) { for (var i = 0; i < db.users.length; i++) if (db.users[i].id === id) return db.users[i]; return null; }
    function findOrder(db, no) { for (var i = 0; i < db.orders.length; i++) if (db.orders[i].no === no) return db.orders[i]; return null; }
    function findTicket(db, id) { for (var i = 0; i < db.tickets.length; i++) if (db.tickets[i].id === id) return db.tickets[i]; return null; }
    function zoneOk(db, id) { return findById(catalog(db).zones, id); }

    function authUser(db, token) {
      if (!token || typeof token !== 'string' || token.length > 200) return null;
      var th = env.sha256(token);
      var t = now().getTime();
      for (var i = 0; i < db.sessions.length; i++) {
        var s = db.sessions[i];
        if (s.th === th && s.exp > t) {
          var u = userById(db, s.uid);
          return u && u.active ? u : null;
        }
      }
      return null;
    }
    function newSession(db, u) {
      var token = env.randomToken(32);
      var t = now().getTime();
      db.sessions = db.sessions.filter(function (s) { return s.exp > t; });
      var mine = db.sessions.filter(function (s) { return s.uid === u.id; });
      if (mine.length >= 10) { var drop = mine[0]; db.sessions = db.sessions.filter(function (s) { return s !== drop; }); }
      db.sessions.push({ th: env.sha256(token), uid: u.id, exp: t + SESSION_DAYS * 86400000 });
      return token;
    }
    function checkPassword(u, pw) { return !!u && env.hashPassword(String(pw || ''), u.salt) === u.hash; }
    function passwordProblem(pw) {
      pw = String(pw || '');
      if (pw.length < 8) return 'password_short';
      if (pw.length > 128) return 'password_long';
      if (!/[A-Za-z؀-ۿ]/.test(pw) || !/\d/.test(latinDigits(pw))) return 'password_weak';
      return null;
    }

    function orderSummary(o) {
      return { no: o.no, createdAt: o.createdAt, status: o.status, zone: o.zone, recipient: o.recipient, building: o.building, floor: o.floor, elevator: o.elevator, mosque: o.mosque, phone: o.phone, slotId: o.slotId, slotDate: o.slotDate, pay: o.pay, lines: o.lines, subtotal: o.subtotal, fee: o.fee, total: o.total, vat: o.vat, cartons: o.cartons, history: o.history, driver: o.driver || '' };
    }
    function pushHistory(o, status, by) { o.history.push({ at: iso(), status: status, by: by }); o.status = status; }

    function ticketView(t, forAdmin) {
      var v = clone(t);
      if (!forAdmin) delete v.internal;
      return v;
    }

    /* ---------- methods ---------- */
    var M = {};

    M.catalog = { auth: 'none', fn: function (db, p, u) { return catalog(db, false); } };
    M.me = { auth: 'none', fn: function (db, p, u) { return publicUser(u); } };

    // The demo admin login is shown on the sign-in page only while its default password is unchanged.
    M.demoInfo = { auth: 'none', fn: function (db) {
      var a = null;
      db.users.forEach(function (x) { if (x.email === DEMO_ADMIN.email) a = x; });
      return a && a.role === 'admin' && a.active && checkPassword(a, DEMO_ADMIN.password) ? { email: DEMO_ADMIN.email, password: DEMO_ADMIN.password } : null;
    } };

    M.signUp = { auth: 'none', write: true, fn: function (db, p) {
      var f = {};
      var name = str(p.name, 60);
      if (name.length < 2) f.name = 'name';
      var phone = normPhone(p.phone);
      if (!phone) f.phone = 'phone';
      var email = normEmail(p.email);
      if (email === null) f.email = 'email';
      var pp = passwordProblem(p.password);
      if (pp) f.password = pp;
      if (p.password !== p.password2) f.password2 = 'password_match';
      var zone = str(p.zone, 30);
      if (zone && !zoneOk(db, zone)) zone = '';
      if (!p.terms) f.terms = 'terms';
      if (phone && db.users.some(function (x) { return x.phone === phone; })) f.phone = 'phone_taken';
      if (email && db.users.some(function (x) { return x.email === email; })) f.email = 'email_taken';
      if (Object.keys(f).length) fail('fields', f);
      var u = makeUser(db, { name: name, phone: phone, email: email, password: p.password, zone: zone });
      db.users.push(u);
      return { token: newSession(db, u), user: publicUser(u) };
    } };

    M.signIn = { auth: 'none', write: true, fn: function (db, p) {
      var login = str(p.login, 120);
      var phone = normPhone(login);
      var email = normEmail(login);
      var u = null;
      db.users.forEach(function (x) { if ((phone && x.phone === phone) || (email && x.email === email)) u = x; });
      if (!checkPassword(u, p.password)) fail('bad_login');
      if (!u.active) fail('blocked');
      return { token: newSession(db, u), user: publicUser(u) };
    } };

    M.signOut = { auth: 'none', write: true, fn: function (db, p, u, token) {
      if (token) { var th = env.sha256(String(token)); db.sessions = db.sessions.filter(function (s) { return s.th !== th; }); }
      return true;
    } };

    M.updateProfile = { auth: 'user', write: true, fn: function (db, p, u) {
      var f = {};
      var name = str(p.name, 60);
      if (name.length < 2) f.name = 'name';
      var email = normEmail(p.email);
      if (email === null) f.email = 'email';
      else if (email && db.users.some(function (x) { return x.email === email && x.id !== u.id; })) f.email = 'email_taken';
      var phone = normPhone(p.phone);
      if (!phone) f.phone = 'phone';
      else if (db.users.some(function (x) { return x.phone === phone && x.id !== u.id; })) f.phone = 'phone_taken';
      var zone = str(p.zone, 30);
      if (zone && !zoneOk(db, zone)) f.zone = 'zone';
      if (Object.keys(f).length) fail('fields', f);
      u.name = name; u.email = email; u.phone = phone; u.zone = zone;
      u.building = str(p.building, 20); u.floor = str(p.floor, 10); u.elevator = p.elevator !== false;
      return publicUser(u);
    } };

    M.changePassword = { auth: 'user', write: true, fn: function (db, p, u, token) {
      if (!checkPassword(u, p.current)) fail('fields', { current: 'bad_password' });
      var pp = passwordProblem(p.next);
      if (pp) fail('fields', { next: pp });
      if (p.next !== p.next2) fail('fields', { next2: 'password_match' });
      u.salt = env.randomToken(16);
      u.hash = env.hashPassword(p.next, u.salt);
      var keep = token ? env.sha256(String(token)) : '';
      db.sessions = db.sessions.filter(function (s) { return s.uid !== u.id || s.th === keep; }); // sign out other devices
      return true;
    } };

    M.placeOrder = { auth: 'user', write: true, fn: function (db, p, u) {
      var cat = catalog(db, false);
      var priced = priceLines(cat, p.lines);
      var f = {};
      var z = findById(cat.zones, str(p.zone, 30));
      if (!z) f.zone = 'zone';
      else if (!z.live) fail('zone_closed');
      var recipient = p.recipient === 'mosque' ? 'mosque' : 'home';
      var building = str(p.building, 20), floor = str(p.floor, 10), mosque = str(p.mosque, 80);
      if (recipient === 'home') { if (!building) f.building = 'required'; if (!floor) f.floor = 'required'; }
      else if (mosque.length < 2) f.mosque = 'required';
      var phone = normPhone(p.phone);
      if (!phone) f.phone = 'phone';
      var slot = findById(cat.slotOptions.map(function (s) { s.id = s.key; return s; }), str(p.slot, 10));
      if (!slot) f.slot = 'slot';
      var pay = PAY_METHODS.indexOf(p.pay) >= 0 ? p.pay : null;
      if (!pay) f.pay = 'required';
      if (Object.keys(f).length) fail('fields', f);
      var n = riyadhParts(now());
      db.seq.order += 1;
      var no = 'SQ-' + String(n.y).slice(2) + ('0' + n.m).slice(-2) + ('0' + n.d).slice(-2) + '-' + db.seq.order;
      var order = {
        no: no, uid: u.id, customer: { name: u.name, phone: u.phone }, createdAt: iso(),
        zone: z.id, recipient: recipient, building: recipient === 'home' ? building : '', floor: recipient === 'home' ? floor : '',
        elevator: recipient === 'home' ? p.elevator !== false : false, mosque: recipient === 'mosque' ? mosque : '', phone: phone,
        slotId: slot.slotId, slotDate: slot.date, pay: pay, notes: str(p.notes, 300),
        lines: priced.lines, subtotal: priced.subtotal, fee: priced.fee, total: priced.total, vat: priced.vat, cartons: priced.cartons,
        status: 'new', driver: '', note: '', history: [{ at: iso(), status: 'new', by: 'customer' }]
      };
      db.orders.unshift(order);
      if (p.saveAddress && recipient === 'home') { u.zone = z.id; u.building = building; u.floor = floor; u.elevator = order.elevator; }
      return orderSummary(order);
    } };

    M.myOrders = { auth: 'user', fn: function (db, p, u) {
      return db.orders.filter(function (o) { return o.uid === u.id; }).map(orderSummary);
    } };

    M.cancelMyOrder = { auth: 'user', write: true, fn: function (db, p, u) {
      var o = findOrder(db, str(p.no, 30));
      if (!o || o.uid !== u.id) fail('not_found');
      if (o.status !== 'new') fail('cannot_cancel');
      pushHistory(o, 'cancelled', 'customer');
      return orderSummary(o);
    } };

    M.trackOrder = { auth: 'none', fn: function (db, p) {
      var o = findOrder(db, str(p.no, 30).toUpperCase());
      var phone = normPhone(p.phone);
      if (!o || !phone || (o.phone !== phone && o.customer.phone !== phone)) fail('track_not_found');
      return { no: o.no, status: o.status, zone: o.zone, recipient: o.recipient, slotId: o.slotId, slotDate: o.slotDate, cartons: o.cartons, total: o.total, history: o.history };
    } };

    M.joinWaitlist = { auth: 'none', write: true, fn: function (db, p, u) {
      var z = zoneOk(db, str(p.zone, 30));
      if (!z) fail('fields', { zone: 'zone' });
      var phone = normPhone(p.phone || (u && u.phone));
      if (!phone) fail('fields', { phone: 'phone' });
      if (!db.waitlist.some(function (w) { return w.zone === z.id && w.phone === phone; })) db.waitlist.push({ zone: z.id, phone: phone, at: iso() });
      return true;
    } };

    M.createTicket = { auth: 'none', write: true, fn: function (db, p, u) {
      var f = {};
      var name = u ? u.name : str(p.name, 60);
      var phone = u ? u.phone : normPhone(p.phone);
      if (!u && name.length < 2) f.name = 'name';
      if (!phone) f.phone = 'phone';
      var category = TICKET_CATEGORIES.indexOf(p.category) >= 0 ? p.category : null;
      if (!category) f.category = 'required';
      var subject = str(p.subject, 100);
      if (subject.length < 3) f.subject = 'required';
      var message = str(p.message, 2000);
      if (message.length < 10) f.message = 'message_short';
      var orderNo = str(p.orderNo, 30).toUpperCase();
      if (Object.keys(f).length) fail('fields', f);
      db.seq.ticket += 1;
      var t = {
        id: 'T-' + db.seq.ticket, uid: u ? u.id : null, name: name, phone: phone, email: u ? u.email : (normEmail(p.email) || ''),
        category: category, subject: subject, orderNo: orderNo, status: 'open', createdAt: iso(), updatedAt: iso(),
        messages: [{ from: 'customer', name: name, text: message, at: iso() }]
      };
      db.tickets.unshift(t);
      return ticketView(t, false);
    } };

    M.myTickets = { auth: 'user', fn: function (db, p, u) {
      return db.tickets.filter(function (t) { return t.uid === u.id; }).map(function (t) { return ticketView(t, false); });
    } };

    M.replyTicket = { auth: 'user', write: true, fn: function (db, p, u) {
      var t = findTicket(db, str(p.id, 20));
      if (!t || t.uid !== u.id) fail('not_found');
      var text = str(p.message, 2000);
      if (text.length < 2) fail('fields', { message: 'required' });
      t.messages.push({ from: 'customer', name: u.name, text: text, at: iso() });
      t.status = 'open'; t.updatedAt = iso();
      return ticketView(t, false);
    } };

    /* ----- admin ----- */
    function customersWithStats(db) {
      return db.users.map(function (x) {
        var mine = db.orders.filter(function (o) { return o.uid === x.id; });
        var paid = mine.filter(function (o) { return o.status !== 'cancelled'; });
        return { id: x.id, role: x.role, name: x.name, phone: x.phone, email: x.email, zone: x.zone, active: x.active, createdAt: x.createdAt,
          orders: mine.length, spend: round2(paid.reduce(function (s, o) { return s + o.total; }, 0)), lastOrder: mine.length ? mine[0].createdAt : null };
      });
    }

    M.adminStats = { auth: 'admin', fn: function (db) {
      var today = riyadhDay(now());
      var live = db.orders.filter(function (o) { return o.status !== 'cancelled'; });
      var revenue = round2(live.reduce(function (s, o) { return s + o.total; }, 0));
      var cartons = live.reduce(function (s, o) { return s + o.cartons; }, 0);
      var days = [];
      for (var i = 13; i >= 0; i--) {
        var d = new Date(now().getTime() - i * 86400000);
        var key = riyadhDay(d);
        var dayOrders = live.filter(function (o) { return riyadhDay(new Date(o.createdAt)) === key; });
        days.push({ day: key, orders: dayOrders.length, revenue: round2(dayOrders.reduce(function (s, o) { return s + o.total; }, 0)) });
      }
      var byStatus = {};
      STATUSES.forEach(function (s) { byStatus[s] = db.orders.filter(function (o) { return o.status === s; }).length; });
      var byZone = {};
      live.forEach(function (o) { byZone[o.zone] = (byZone[o.zone] || 0) + 1; });
      var bySlot = {};
      live.forEach(function (o) { bySlot[o.slotId] = (bySlot[o.slotId] || 0) + 1; });
      var byProduct = {};
      live.forEach(function (o) { o.lines.forEach(function (l) { byProduct[l.id] = (byProduct[l.id] || 0) + l.cartons; }); });
      return {
        orders: db.orders.length, todayOrders: db.orders.filter(function (o) { return riyadhDay(new Date(o.createdAt)) === today; }).length,
        open: db.orders.filter(function (o) { return OPEN_STATUSES.indexOf(o.status) >= 0; }).length,
        revenue: revenue, cartons: cartons, aov: live.length ? round2(revenue / live.length) : 0,
        customers: db.users.filter(function (x) { return x.role === 'customer'; }).length,
        openTickets: db.tickets.filter(function (t) { return t.status === 'open'; }).length,
        waitlist: db.waitlist.length,
        days: days, byStatus: byStatus, byZone: byZone, bySlot: bySlot, byProduct: byProduct,
        recent: db.orders.slice(0, 6).map(function (o) { return { no: o.no, createdAt: o.createdAt, customer: o.customer, zone: o.zone, total: o.total, status: o.status }; })
      };
    } };

    M.adminOrders = { auth: 'admin', fn: function (db, p) {
      var status = str(p.status, 20), zone = str(p.zone, 30), q = str(p.q, 60).toLowerCase();
      return db.orders.filter(function (o) {
        if (status === 'open' && OPEN_STATUSES.indexOf(o.status) < 0) return false;
        if (status && status !== 'open' && o.status !== status) return false;
        if (zone && o.zone !== zone) return false;
        if (q && (o.no + ' ' + o.customer.name + ' ' + o.customer.phone + ' ' + o.phone + ' ' + o.mosque).toLowerCase().indexOf(q) < 0) return false;
        return true;
      }).map(function (o) { var s = orderSummary(o); s.customer = o.customer; s.uid = o.uid; s.note = o.note; return s; });
    } };

    M.adminOrder = { auth: 'admin', fn: function (db, p) {
      var o = findOrder(db, str(p.no, 30));
      if (!o) fail('not_found');
      var s = orderSummary(o); s.customer = o.customer; s.uid = o.uid; s.note = o.note; s.notes = o.notes;
      var c = userById(db, o.uid);
      s.customerEmail = c ? c.email : '';
      s.customerOrders = db.orders.filter(function (x) { return x.uid === o.uid; }).length;
      return s;
    } };

    M.adminUpdateOrder = { auth: 'admin', write: true, fn: function (db, p, u) {
      var o = findOrder(db, str(p.no, 30));
      if (!o) fail('not_found');
      if (p.status !== undefined) {
        if (STATUSES.indexOf(p.status) < 0) fail('fields', { status: 'required' });
        if (o.status === 'delivered' && p.status === 'cancelled') fail('cannot_cancel');
        if (p.status !== o.status) pushHistory(o, p.status, u.name);
      }
      if (p.driver !== undefined) o.driver = str(p.driver, 60);
      if (p.note !== undefined) o.note = str(p.note, 500);
      var s = orderSummary(o); s.customer = o.customer; s.uid = o.uid; s.note = o.note; s.notes = o.notes;
      return s;
    } };

    M.adminCustomers = { auth: 'admin', fn: function (db, p) {
      var q = str(p.q, 60).toLowerCase();
      return customersWithStats(db).filter(function (c) {
        return !q || (c.name + ' ' + c.phone + ' ' + c.email).toLowerCase().indexOf(q) >= 0;
      });
    } };

    M.adminUpdateCustomer = { auth: 'admin', write: true, fn: function (db, p, u) {
      var c = userById(db, str(p.id, 20));
      if (!c) fail('not_found');
      if (c.id === u.id) fail('not_self');
      if (typeof p.active === 'boolean') {
        c.active = p.active;
        if (!c.active) db.sessions = db.sessions.filter(function (s) { return s.uid !== c.id; });
      }
      if (p.role === 'admin' || p.role === 'customer') c.role = p.role;
      return customersWithStats(db).filter(function (x) { return x.id === c.id; })[0];
    } };

    M.adminProducts = { auth: 'admin', fn: function (db) { return catalog(db, true).products; } };

    M.adminUpdateProduct = { auth: 'admin', write: true, fn: function (db, p) {
      var base = findById(D.products, str(p.id, 30));
      if (!base) fail('not_found');
      var o = db.products[base.id] || {};
      var f = {};
      if (p.price !== undefined) {
        var price = num(p.price);
        if (isNaN(price) || price < 0.5 || price > 10000) f.price = 'price';
        else o.price = round2(price);
      }
      if (typeof p.active === 'boolean') o.active = p.active;
      if (p.image !== undefined) {
        var img = str(p.image, 200);
        if (img && (!/^[A-Za-z0-9_\-./]+\.(webp|png|jpe?g|svg)$/i.test(img) || img.indexOf('..') >= 0 || img.charAt(0) === '/')) f.image = 'image';
        else o.image = img;
      }
      if (Object.keys(f).length) fail('fields', f);
      db.products[base.id] = o;
      return findById(catalog(db, true).products, base.id);
    } };

    M.adminZones = { auth: 'admin', fn: function (db) {
      var c = catalog(db, true);
      return c.zones.map(function (z) {
        z.waitlist = db.waitlist.filter(function (w) { return w.zone === z.id; }).length;
        z.orders = db.orders.filter(function (o) { return o.zone === z.id; }).length;
        return z;
      });
    } };

    M.adminUpdateZone = { auth: 'admin', write: true, fn: function (db, p) {
      var z = findById(D.zones, str(p.id, 30));
      if (!z) fail('not_found');
      db.zones[z.id] = { live: !!p.live };
      return true;
    } };

    M.adminWaitlist = { auth: 'admin', fn: function (db) { return db.waitlist.slice().reverse(); } };

    M.adminTickets = { auth: 'admin', fn: function (db, p) {
      var status = str(p.status, 20);
      return db.tickets.filter(function (t) { return !status || t.status === status; }).map(function (t) { return ticketView(t, true); });
    } };

    M.adminTicket = { auth: 'admin', fn: function (db, p) {
      var t = findTicket(db, str(p.id, 20));
      if (!t) fail('not_found');
      return ticketView(t, true);
    } };

    M.adminReplyTicket = { auth: 'admin', write: true, fn: function (db, p, u) {
      var t = findTicket(db, str(p.id, 20));
      if (!t) fail('not_found');
      var text = str(p.message, 2000);
      if (text) { t.messages.push({ from: 'admin', name: u.name, text: text, at: iso() }); t.status = 'answered'; }
      if (p.status === 'closed' || p.status === 'open') t.status = p.status;
      if (!text && p.status === undefined) fail('fields', { message: 'required' });
      t.updatedAt = iso();
      return ticketView(t, true);
    } };

    M.adminSettings = { auth: 'admin', fn: function (db) { return clone(db.settings); } };

    M.adminUpdateSettings = { auth: 'admin', write: true, fn: function (db, p) {
      var s = db.settings, f = {};
      var phone = str(p.phone, 20); if (!/^[0-9+ ]{6,20}$/.test(latinDigits(phone))) f.phone = 'required';
      var wa = latinDigits(str(p.whatsapp, 20)).replace(/\D/g, ''); if (!/^\d{9,15}$/.test(wa)) f.whatsapp = 'whatsapp';
      var email = normEmail(p.email); if (!email) f.email = 'email';
      var fee = num(p.fee); if (isNaN(fee) || fee < 0 || fee > 200) f.fee = 'number';
      var freeFrom = int(p.freeFrom, 1, 100, NaN); if (isNaN(freeFrom)) f.freeFrom = 'number';
      var cutoff = int(p.cutoff, 6, 22, NaN); if (isNaN(cutoff)) f.cutoff = 'number';
      if (Object.keys(f).length) fail('fields', f);
      s.phone = latinDigits(phone); s.whatsapp = wa; s.email = email;
      s.hoursAr = str(p.hoursAr, 80) || s.hoursAr; s.hoursEn = str(p.hoursEn, 80) || s.hoursEn;
      s.fee = round2(fee); s.freeFrom = freeFrom; s.cutoff = cutoff;
      return clone(s);
    } };

    M.adminExport = { auth: 'admin', fn: function (db) {
      var out = clone(db);
      out.users.forEach(function (x) { delete x.salt; delete x.hash; });
      delete out.sessions;
      out.exportedAt = iso();
      return out;
    } };

    M.adminReset = { auth: 'admin', write: true, fn: function (db, p, u, token) {
      var fresh = seed();
      Object.keys(db).forEach(function (k) { delete db[k]; });
      Object.keys(fresh).forEach(function (k) { db[k] = fresh[k]; });
      // keep the person who reset signed in
      db.users = db.users.filter(function (x) { return x.email !== u.email && x.phone !== u.phone; });
      db.users.unshift(u);
      db.seq.user = Math.max(db.seq.user, parseInt(String(u.id).slice(1), 10) || 0);
      if (token) db.sessions.push({ th: env.sha256(String(token)), uid: u.id, exp: now().getTime() + SESSION_DAYS * 86400000 });
      return true;
    } };

    M.adminSeedSamples = { auth: 'admin', write: true, fn: function (db) {
      // Fictional customers and orders over the last 14 days so the dashboard has something to show.
      var seedN = 7;
      function rnd() { seedN = (seedN * 9301 + 49297) % 233280; return seedN / 233280; }
      function pick(a) { return a[Math.floor(rnd() * a.length)]; }
      var people = [
        ['أبو فهد', '0551234501'], ['أم سارة', '0551234502'], ['محمد العتيبي', '0551234503'], ['Sara Ahmed', '0551234504'],
        ['عبدالله الغامدي', '0551234505'], ['نورة الحربي', '0551234506'], ['Omar Khan', '0551234507'], ['خالد الزهراني', '0551234508']
      ];
      var users = people.map(function (pp) {
        var existing = null;
        db.users.forEach(function (x) { if (x.phone === pp[1]) existing = x; });
        if (existing) return existing;
        var x = makeUser(db, { name: pp[0], phone: pp[1], password: 'Demo@12345', zone: pick(['salamah', 'marwah', 'rawdah']) });
        x.building = String(10 + Math.floor(rnd() * 90)); x.floor = String(1 + Math.floor(rnd() * 6));
        db.users.push(x);
        return x;
      });
      var cat = catalog(db, false);
      var baskets = [
        [{ id: 'NOV-330-40', qty: 5 }], [{ id: 'BER-330-40', qty: 10, free: 1 }], [{ id: 'OFR-MAN-20P5', qty: 1 }],
        [{ id: 'SQY-MAN-10', qty: 1 }], [{ id: 'SUB-NOV-6', qty: 1 }], [{ id: 'IVA-330-40', qty: 2 }, { id: 'HAN-200-48', qty: 1 }],
        [{ id: 'NES-330-40', qty: 3 }], [{ id: 'OFR-SAH-10P2', qty: 1 }], [{ id: 'SAF-330-40', qty: 6 }], [{ id: 'AQF-330-40', qty: 1 }]
      ].filter(function (b) { return b.every(function (l) { return findById(cat.products, l.id); }); });
      var created = 0;
      for (var i = 0; i < 34; i++) {
        var u = pick(users);
        var daysAgo = Math.floor(rnd() * 14);
        var when = new Date(now().getTime() - daysAgo * 86400000 - Math.floor(rnd() * 10) * 3600000);
        var basket = pick(baskets);
        var priced = priceLines(cat, basket);
        var mosque = basket[0].id === 'SQY-MAN-10';
        var status = daysAgo >= 2 ? (rnd() < 0.08 ? 'cancelled' : 'delivered') : daysAgo === 1 ? pick(['delivered', 'delivered', 'out']) : pick(['new', 'confirmed', 'out']);
        var n = riyadhParts(when);
        db.seq.order += 1;
        var slot = pick(D.slots);
        var o = {
          no: 'SQ-' + String(n.y).slice(2) + ('0' + n.m).slice(-2) + ('0' + n.d).slice(-2) + '-' + db.seq.order, uid: u.id,
          customer: { name: u.name, phone: u.phone }, createdAt: when.toISOString(), zone: mosque ? pick(['salamah', 'marwah', 'rawdah']) : u.zone,
          recipient: mosque ? 'mosque' : 'home', building: mosque ? '' : u.building, floor: mosque ? '' : u.floor, elevator: !mosque, mosque: mosque ? pick(['جامع الحي', 'مسجد التقوى', 'مسجد الرحمة']) : '',
          phone: u.phone, slotId: slot.id, slotDate: new Date(Date.UTC(n.y, n.m - 1, n.d + 1, 12)).toISOString(), pay: pick(PAY_METHODS), notes: '',
          lines: priced.lines, subtotal: priced.subtotal, fee: priced.fee, total: priced.total, vat: priced.vat, cartons: priced.cartons,
          status: status, driver: status === 'new' ? '' : pick(['Driver 1', 'Driver 2']), note: '', sample: true,
          history: [{ at: when.toISOString(), status: 'new', by: 'customer' }].concat(status === 'new' ? [] : [{ at: when.toISOString(), status: status, by: 'admin' }])
        };
        db.orders.push(o);
        created++;
      }
      db.orders.sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
      var topics = [
        ['delivery', 'تأخر التوصيل', 'طلبي لم يصل في الموعد المحدد، متى سيصل؟'],
        ['quality', 'Damaged carton', 'One carton arrived with two broken bottles. Can you replace it?'],
        ['mosque', 'سقيا مسجد بشكل شهري', 'أرغب في توصيل 10 كراتين لمسجد الحي كل شهر، هل هذا ممكن؟']
      ];
      topics.forEach(function (tp, k) {
        var u = users[k];
        db.seq.ticket += 1;
        db.tickets.unshift({ id: 'T-' + db.seq.ticket, uid: u.id, name: u.name, phone: u.phone, email: '', category: tp[0], subject: tp[1], orderNo: '', status: 'open',
          createdAt: iso(), updatedAt: iso(), sample: true, messages: [{ from: 'customer', name: u.name, text: tp[2], at: iso() }] });
      });
      [['zahra', '0551234509'], ['batha', '0551234510'], ['zahra', '0551234511']].forEach(function (w) {
        if (!db.waitlist.some(function (x) { return x.zone === w[0] && x.phone === w[1]; })) db.waitlist.push({ zone: w[0], phone: w[1], at: iso() });
      });
      return { orders: created, customers: users.length };
    } };

    function call(db, method, token, payload) {
      var m = Object.prototype.hasOwnProperty.call(M, method) ? M[method] : null;
      if (!m) return { ok: false, error: 'unknown_method', changed: false };
      var u = authUser(db, token);
      if (m.auth === 'user' && !u) return { ok: false, error: 'auth', changed: false };
      if (m.auth === 'admin' && (!u || u.role !== 'admin')) return { ok: false, error: u ? 'forbidden' : 'auth', changed: false };
      try {
        var data = m.fn(db, payload && typeof payload === 'object' ? payload : {}, u, token);
        return { ok: true, data: data, changed: !!m.write };
      } catch (e) {
        if (e && e.siq) return { ok: false, error: e.code, fields: e.fields, changed: false };
        throw e;
      }
    }

    return { call: call, seed: seed, catalog: catalog, methods: Object.keys(M), demoAdmin: { email: DEMO_ADMIN.email, password: DEMO_ADMIN.password } };
  }

  return {
    VERSION: VERSION, STATUSES: STATUSES, OPEN_STATUSES: OPEN_STATUSES, TICKET_CATEGORIES: TICKET_CATEGORIES, PAY_METHODS: PAY_METHODS,
    createCore: createCore, priceLines: priceLines, normPhone: normPhone, riyadhParts: riyadhParts, riyadhDay: riyadhDay, canSubscribe: canSubscribe
  };
}));
