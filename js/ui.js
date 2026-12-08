/*
 * Siqaiah (سقاية) — shared interface helpers: state, text, icons, header, page banners, footer, forms.
 * Views live in store.js, account.js, pages.js and admin.js; main.js routes between them.
 */
(function () {
  'use strict';

  var TXT = window.SIQ_TEXT;
  var UI_KEY = 'siqaiah-ui-v2';

  var SIQ = window.SIQ = { views: {}, actions: {}, forms: {}, after: {}, cache: { catalog: null, me: null } };

  /* ---------- page state kept in this browser (language, district, cart) ---------- */
  function loadUi() {
    var d = { lang: 'ar', zone: 'salamah', cart: [] };
    try {
      var s = JSON.parse(window.localStorage.getItem(UI_KEY) || 'null');
      if (s) {
        d.lang = s.lang === 'en' ? 'en' : 'ar';
        if (typeof s.zone === 'string') d.zone = s.zone;
        if (Array.isArray(s.cart)) d.cart = s.cart.filter(function (l) { return l && typeof l.id === 'string'; });
      }
    } catch (e) { /* storage blocked */ }
    return d;
  }
  SIQ.state = loadUi();
  SIQ.save = function () { try { window.localStorage.setItem(UI_KEY, JSON.stringify(SIQ.state)); } catch (e) { /* keep in memory */ } };

  /* ---------- text ---------- */
  SIQ.T = function () { return TXT[SIQ.state.lang]; };
  SIQ.t = function (key, vars) {
    var s = SIQ.T()[key];
    if (s === undefined) s = key;
    if (vars) Object.keys(vars).forEach(function (k) { s = String(s).split('{' + k + '}').join(vars[k]); });
    return s;
  };
  SIQ.L = function (obj) { return obj ? (obj[SIQ.state.lang] || obj.ar || '') : ''; };
  SIQ.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  var t = SIQ.t, L = SIQ.L, esc = SIQ.esc;

  SIQ.money = function (n) { return (Math.round((+n || 0) * 100) / 100).toFixed(2); };
  SIQ.cur = function () { return SIQ.cache.catalog ? L(SIQ.cache.catalog.currency) : 'SAR'; };
  SIQ.priceHtml = function (n, extra) { return '<span class="price">' + SIQ.money(n) + ' <span class="cur">' + esc(SIQ.cur()) + (extra ? ' ' + esc(extra) : '') + '</span></span>'; };
  SIQ.amount = function (n) { return SIQ.money(n) + ' ' + SIQ.cur(); };
  SIQ.hourText = function (h) {
    if (SIQ.state.lang === 'ar') return h === 12 ? '12 ظهرًا' : h < 12 ? h + ' صباحًا' : (h - 12) + (h < 16 ? ' ظهرًا' : ' مساءً');
    return h === 12 ? '12 pm' : h < 12 ? h + ' am' : (h - 12) + ' pm';
  };
  SIQ.errText = function (code) { var k = 'err_' + code; var s = SIQ.T()[k]; return s || t('err_server'); };

  /* ---------- catalog lookups ---------- */
  SIQ.product = function (id) { var c = SIQ.cache.catalog; if (!c) return null; for (var i = 0; i < c.products.length; i++) if (c.products[i].id === id) return c.products[i]; return null; };
  SIQ.zone = function (id) { var c = SIQ.cache.catalog; if (!c) return null; for (var i = 0; i < c.zones.length; i++) if (c.zones[i].id === id) return c.zones[i]; return null; };
  SIQ.brand = function (p) { return SIQ.cache.catalog.brands[p.brand] || { ar: p.brand, en: p.brand, tint: '#CFEFF3' }; };
  SIQ.zoneLabel = function (z) { return z ? L(z) + (SIQ.state.lang === 'ar' ? '، ' : ', ') + L(SIQ.cache.catalog.cities[z.city]) : ''; };
  SIQ.slotById = function (id) { var s = null; SIQ.cache.catalog.slots.forEach(function (x) { if (x.id === id) s = x; }); return s; };

  /* ---------- dates ---------- */
  function locale() { return SIQ.state.lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB'; }
  SIQ.fmtDay = function (iso) { return new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(iso)); };
  SIQ.fmtDate = function (iso) { return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Riyadh' }).format(new Date(iso)); };
  SIQ.fmtDateTime = function (iso) { return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' }).format(new Date(iso)); };
  SIQ.slotText = function (o) { var s = SIQ.slotById(o.slotId); return SIQ.fmtDay(o.slotDate) + ' · ' + (s ? L(s) : ''); };
  SIQ.recipientText = function (o) {
    var where = SIQ.zoneLabel(SIQ.zone(o.zone)) || o.zone;
    return o.recipient === 'mosque' ? L({ ar: 'مسجد: ', en: 'Mosque: ' }) + o.mosque + ' — ' + where
      : L({ ar: 'مبنى ', en: 'Building ' }) + o.building + L({ ar: '، الدور ', en: ', floor ' }) + o.floor + ' — ' + where;
  };
  SIQ.statusPill = function (s) { return '<span class="status st-' + esc(s) + '">' + esc(t('st_' + s)) + '</span>'; };
  SIQ.ticketPill = function (s) { return '<span class="status ts-' + esc(s) + '">' + esc(t('ts_' + s)) + '</span>'; };

  /* ---------- icons ---------- */
  var ICONS = {
    cart: '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    truck: '<path d="M1 6h13v10H1zM14 10h4l3 3v3h-7"/><circle cx="5" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    stairs: '<path d="M3 21h4v-4h4v-4h4V9h4V5h2"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    mosque: '<path d="M4 21V11a8 8 0 0 1 16 0v10M2 21h20M12 1.5v2M9 21v-5a3 3 0 0 1 6 0v5"/>',
    repeat: '<path d="M20 12a8 8 0 1 1-3-6.2M20 4v5h-5"/>',
    tag: '<path d="M20 12l-8 8-9-9V4h7z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    box: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 11h18M9 4h6v3H9z"/>',
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    back: '<path d="M9 6l6 6-6 6"/>', fwd: '<path d="M15 6l-6 6 6 6"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5h.01"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/>',
    phone: '<path d="M5 3h3l2 5-2.5 1.5a11 11 0 0 0 7 7L16 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/>',
    heart: '<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>',
    drop: '<path d="M12 3c-.8 2-5 6-5 10a5 5 0 0 0 10 0c0-4-4.2-8-5-10z"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    ear: '<path d="M7 9a5 5 0 0 1 10 0c0 3-3 4-3 7a3 3 0 0 1-6 0M10 9a2 2 0 0 1 4 0"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.6-5.5 6.5-5.5s5.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.5 3.5 5.2"/>',
    map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
  };
  SIQ.icon = function (name, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  };
  var icon = SIQ.icon;

  /* ---------- images ---------- */
  SIQ.productImg = function (p, cls, eager) {
    var b = SIQ.brand(p);
    return '<img class="' + (cls || 'p-img') + '" src="' + esc(p.image) + '" alt="' + esc(L(p.name) + ' · ' + L(p.pack)) + '" width="600" height="600"' + (eager ? '' : ' loading="lazy"') + ' decoding="async" style="background:' + esc(b.tint) + '">';
  };

  /* Page banner: illustration behind a title, on every page */
  SIQ.banner = function (o) {
    var crumbs = o.crumbs ? '<nav class="crumbs" aria-label="' + esc(L({ ar: 'مسار التصفح', en: 'Breadcrumb' })) + '">' + o.crumbs.map(function (c, i) {
      return (i ? '<span aria-hidden="true">/</span>' : '') + (c.href ? '<a href="' + c.href + '">' + esc(c.label) + '</a>' : '<span aria-current="page">' + esc(c.label) + '</span>');
    }).join('') + '</nav>' : '';
    return '<section class="page-banner ' + (o.size || 'sm') + '">' +
      '<img class="banner-art" src="assets/banners/' + esc(o.art) + '.webp" alt="" width="1920" height="520">' +
      '<div class="banner-text">' + crumbs +
        (o.kicker ? '<span class="pill pill-gold">' + esc(o.kicker) + '</span>' : '') +
        '<h1>' + esc(o.title) + '</h1>' + (o.sub ? '<p>' + esc(o.sub) + '</p>' : '') + (o.actions || '') +
      '</div></section>';
  };

  /* ---------- header, bottom nav, footer ---------- */
  SIQ.cartCount = function () {
    var n = 0;
    SIQ.state.cart.forEach(function (l) { if (SIQ.product(l.id)) n += (l.qty || 0) + (l.free || 0); });
    return n;
  };

  SIQ.renderChrome = function (page) {
    var x = SIQ.T(), me = SIQ.cache.me;
    document.documentElement.lang = x.lang;
    document.documentElement.dir = x.dir;
    document.getElementById('demo-strip').textContent = window.SiqAPI.mode() === 'server' ? x.demoServer : x.demoLocal;
    var count = SIQ.cartCount();
    var badge = count ? '<span class="badge-count">' + count + '</span>' : '';
    var nav = [
      { href: '#/', key: 'home', page: '' },
      { href: '#/c/all', key: 'shop', page: 'c' },
      { href: '#/about', key: 'about', page: 'about' },
      { href: '#/support', key: 'support', page: 'support' }
    ];
    if (me && me.role === 'admin') nav.push({ href: '#/admin', key: 'admin', page: 'admin' });
    var first = me ? String(me.name).split(' ')[0] : '';
    document.getElementById('header').innerHTML =
      '<div class="header-inner">' +
        '<a class="logo" href="#/" aria-label="' + esc(x.brandName + ' — ' + x.home) + '"><img src="assets/logo-horizontal.svg" alt="سقاية Siqaiah" width="128" height="48"></a>' +
        '<nav class="top-nav" aria-label="' + esc(L({ ar: 'القائمة الرئيسية', en: 'Main menu' })) + '">' +
          nav.map(function (n) { return '<a href="' + n.href + '"' + (page === n.page ? ' class="active" aria-current="page"' : '') + '>' + esc(x[n.key]) + '</a>'; }).join('') +
        '</nav>' +
        '<form class="header-search search" data-search role="search"><label class="visually-hidden" for="q-desk">' + esc(x.searchLabel) + '</label>' + icon('search') + '<input id="q-desk" name="q" type="search" placeholder="' + esc(x.search) + '"></form>' +
        '<div class="header-actions">' +
          '<button class="lang-btn" data-action="lang" type="button" lang="' + (SIQ.state.lang === 'ar' ? 'en' : 'ar') + '">' + esc(x.switchTo) + '</button>' +
          (me ? '<a class="acct-btn" href="#/account" aria-label="' + esc(x.account) + '">' + icon('user') + '<span>' + esc(first) + '</span></a>'
              : '<a class="acct-btn" href="#/signin">' + icon('user') + '<span>' + esc(x.signIn) + '</span></a>') +
          '<a class="icon-btn dark" href="#/cart" aria-label="' + esc(x.cart + (count ? ', ' + count : '')) + '">' + icon('cart') + badge + '</a>' +
        '</div>' +
      '</div>';
    var bottom = [
      { href: '#/', key: 'home', icon: 'home', page: '' },
      { href: '#/c/all', key: 'shop', icon: 'grid', page: 'c' },
      { href: '#/cart', key: 'cart', icon: 'cart', page: 'cart', badge: true },
      { href: '#/support', key: 'support', icon: 'help', page: 'support' },
      me && me.role === 'admin' && page === 'admin' ? { href: '#/admin', key: 'admin', icon: 'chart', page: 'admin' } : { href: me ? '#/account' : '#/signin', key: 'account', icon: 'user', page: me ? 'account' : 'signin' }
    ];
    document.getElementById('bottom-nav').innerHTML = bottom.map(function (n) {
      var on = page === n.page || (n.page === 'signin' && page === 'signup');
      return '<a href="' + n.href + '"' + (on ? ' class="active" aria-current="page"' : '') + '>' + icon(n.icon) + (n.badge ? badge : '') + esc(x[n.key]) + '</a>';
    }).join('');
    document.getElementById('site-footer').innerHTML = footerHtml();
    document.title = x.brandName + ' | ' + L({ ar: 'توصيل المياه في جدة ومكة', en: 'Water delivery in Jeddah & Makkah' });
  };

  function footerHtml() {
    var x = SIQ.T(), c = SIQ.cache.catalog, s = c ? c.store : null;
    var live = c ? c.zones.filter(function (z) { return z.live; }).map(L).join(' · ') : '';
    return '<div class="footer-inner">' +
      '<div class="f-brand"><img src="assets/logo-horizontal-white.svg" alt="سقاية Siqaiah" width="150" height="56"><p>' + esc(x.footerTagline) + '</p>' +
        (live ? '<p class="f-cover">' + icon('pin') + '<span>' + esc(live) + '</span></p>' : '') + '</div>' +
      '<div><h2>' + esc(x.footerShop) + '</h2><a href="#/c/c330">' + esc(L(c ? c.categories[0] : null)) + '</a><a href="#/c/c200">' + esc(L(c ? c.categories[1] : null)) + '</a><a href="#/c/offers">' + esc(L(c ? c.categories[2] : null)) + '</a><a href="#/c/subs">' + esc(L(c ? c.categories[3] : null)) + '</a></div>' +
      '<div><h2>' + esc(x.footerCompany) + '</h2><a href="#/about">' + esc(x.about) + '</a><a href="#/about#mission">' + esc(x.missionTitle) + '</a><a href="#/about#roadmap">' + esc(x.roadmapTitle) + '</a><a href="#/admin">' + esc(x.admin) + '</a></div>' +
      '<div><h2>' + esc(x.footerHelp) + '</h2><a href="#/support">' + esc(x.support) + '</a><a href="#/support/track">' + esc(x.quickTrack) + '</a><a href="#/support#faq">' + esc(x.faqTitle) + '</a><a href="#/account">' + esc(x.account) + '</a></div>' +
      (s ? '<div><h2>' + esc(x.footerContact) + '</h2><a href="tel:' + esc(s.phone) + '" dir="ltr">' + icon('phone') + esc(s.phone) + '</a><a href="https://wa.me/' + esc(s.whatsapp) + '" target="_blank" rel="noopener noreferrer" dir="ltr">' + icon('chat') + '+' + esc(s.whatsapp) + '</a><a href="mailto:' + esc(s.email) + '">' + icon('mail') + esc(s.email) + '</a><span>' + icon('clock') + esc(L(s.hours)) + '</span></div>' : '') +
      '</div><div class="footer-base"><span>© ' + new Date().getFullYear() + ' ' + esc(x.rights) + '</span><span>' + esc(x.trustPay) + '</span></div>';
  }

  /* ---------- small shared components ---------- */
  SIQ.searchBox = function (id, value) {
    return '<form class="search mobile-search" data-search role="search"><label class="visually-hidden" for="' + id + '">' + esc(t('searchLabel')) + '</label>' + icon('search') + '<input id="' + id + '" name="q" type="search" value="' + esc(value || '') + '" placeholder="' + esc(t('search')) + '"></form>';
  };

  SIQ.productCard = function (p) {
    var badge = p.badge ? '<span class="tag pill pill-gold">' + esc(L(p.badge)) + '</span>' : '';
    var href = '#/p/' + encodeURIComponent(p.id);
    return '<article class="card">' +
      '<a class="thumb" href="' + href + '" tabindex="-1" aria-hidden="true">' + SIQ.productImg(p) + badge + '</a>' +
      '<span class="brand-line">' + esc(L(SIQ.brand(p))) + '</span>' +
      '<h3><a href="' + href + '">' + esc(L(p.name)) + '</a></h3>' +
      '<span class="pack">' + esc(L(p.pack)) + '</span>' +
      '<div class="row">' + SIQ.priceHtml(p.price, p.subscription ? t('perMonth') : '') +
        '<button class="add-btn" type="button" data-action="quick-add" data-id="' + esc(p.id) + '" aria-label="' + esc(t('addToCart') + ': ' + L(p.name)) + '">' + icon('plus') + '</button>' +
      '</div></article>';
  };

  SIQ.categoryChips = function (active) {
    var items = [{ id: 'all', ar: 'الكل', en: 'All', icon: 'grid' }].concat(SIQ.cache.catalog.categories);
    return '<nav class="cats" aria-label="' + esc(t('categories')) + '">' + items.map(function (c) {
      return '<a class="cat' + (active === c.id ? ' on' : '') + '" href="#/c/' + c.id + '"' + (active === c.id ? ' aria-current="page"' : '') + '>' + icon(c.icon) + esc(L(c)) + '</a>';
    }).join('') + '</nav>';
  };

  SIQ.empty = function (iconName, title, text, action) {
    return '<div class="panel empty">' + '<div class="empty-icon">' + icon(iconName) + '</div><h2>' + esc(title) + '</h2>' + (text ? '<p class="muted">' + esc(text) + '</p>' : '') + (action || '') + '</div>';
  };

  /* ---------- form helpers ---------- */
  SIQ.field = function (o) {
    // o: {name, label, type, value, required, hint, auto, inputmode, dir, options:[{v,l}], attrs}
    var id = 'f-' + (o.idPrefix || '') + o.name;
    var input;
    if (o.options) {
      input = '<select id="' + id + '" name="' + o.name + '"' + (o.required ? ' required' : '') + '>' + o.options.map(function (op) {
        if (op.group) return '<optgroup label="' + esc(op.group) + '">' + op.items.map(function (it) { return '<option value="' + esc(it.v) + '"' + (String(it.v) === String(o.value) ? ' selected' : '') + '>' + esc(it.l) + '</option>'; }).join('') + '</optgroup>';
        return '<option value="' + esc(op.v) + '"' + (String(op.v) === String(o.value) ? ' selected' : '') + '>' + esc(op.l) + '</option>';
      }).join('') + '</select>';
    } else if (o.type === 'textarea') {
      input = '<textarea id="' + id + '" name="' + o.name + '" rows="' + (o.rows || 4) + '"' + (o.required ? ' required' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + '>' + esc(o.value || '') + '</textarea>';
    } else {
      input = '<input id="' + id + '" name="' + o.name + '" type="' + (o.type || 'text') + '" value="' + esc(o.value || '') + '"' +
        (o.required ? ' required' : '') + (o.auto ? ' autocomplete="' + o.auto + '"' : '') + (o.inputmode ? ' inputmode="' + o.inputmode + '"' : '') +
        (o.dir ? ' dir="' + o.dir + '"' : '') + (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + (o.attrs || '') + '>';
      if (o.type === 'password') input = '<div class="pw-wrap">' + input + '<button type="button" class="pw-toggle" data-action="toggle-pw" aria-controls="' + id + '" aria-pressed="false">' + esc(t('showPassword')) + '</button></div>';
    }
    return '<div class="field" data-field-wrap="' + o.name + '"><label for="' + id + '">' + esc(o.label) + '</label>' + input +
      (o.hint ? '<span class="hint" id="' + id + '-hint">' + esc(o.hint) + '</span>' : '') + '</div>';
  };

  SIQ.formData = function (form) {
    var out = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.disabled || el.tagName === 'BUTTON') return;
      if (el.type === 'checkbox') out[el.name] = el.checked;
      else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; }
      else out[el.name] = el.value;
    });
    return out;
  };

  SIQ.clearErrors = function (form) {
    Array.prototype.forEach.call(form.querySelectorAll('.field.invalid'), function (w) { w.classList.remove('invalid'); });
    Array.prototype.forEach.call(form.querySelectorAll('.err'), function (e) { e.remove(); });
    Array.prototype.forEach.call(form.querySelectorAll('[aria-invalid]'), function (e) { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); });
    var a = form.querySelector('.form-alert'); if (a) a.remove();
  };

  SIQ.showErrors = function (form, res) {
    SIQ.clearErrors(form);
    var first = null;
    if (res.fields) {
      Object.keys(res.fields).forEach(function (name) {
        var el = form.querySelector('[name="' + name + '"]');
        var wrap = form.querySelector('[data-field-wrap="' + name + '"]') || (el && el.closest('.field, .check'));
        if (!wrap) return;
        wrap.classList.add('invalid');
        var id = (el && el.id ? el.id : 'f-' + name) + '-err';
        wrap.insertAdjacentHTML('beforeend', '<span class="err" id="' + id + '">' + esc(SIQ.errText(res.fields[name])) + '</span>');
        if (el) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', id); if (!first) first = el; }
      });
    }
    var msg = res.error === 'fields' ? t('fixErrors') : SIQ.errText(res.error);
    form.insertAdjacentHTML('afterbegin', '<div class="alert alert-warn form-alert" role="alert" tabindex="-1">' + esc(msg) + '</div>');
    (first || form.querySelector('.form-alert')).focus();
  };

  SIQ.busy = function (form, on) {
    var b = form.querySelector('[type="submit"]');
    if (!b) return;
    b.disabled = !!on;
    b.setAttribute('aria-busy', on ? 'true' : 'false');
  };

  /* ---------- API wrapper: refreshes the signed-in user when a session ends ---------- */
  SIQ.api = function (method, payload) {
    return window.SiqAPI.call(method, payload).then(function (res) {
      if (!res.ok && res.error === 'auth') SIQ.cache.me = null;
      return res;
    });
  };
  SIQ.loadCatalog = function () {
    return SIQ.api('catalog').then(function (r) { if (r.ok) SIQ.cache.catalog = r.data; return r; });
  };
  SIQ.loadMe = function () {
    return SIQ.api('me').then(function (r) { SIQ.cache.me = r.ok ? r.data : null; return SIQ.cache.me; });
  };

  /* ---------- toast + sheet ---------- */
  var toastTimer = null;
  SIQ.toast = function (msg, kind) {
    var root = document.getElementById('toast-root');
    root.innerHTML = '<div class="toast' + (kind === 'bad' ? ' bad' : '') + '">' + esc(msg) + '</div>';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { root.innerHTML = ''; }, 2400);
  };
  SIQ.openSheet = function (html, labelId) {
    SIQ.lastFocus = document.activeElement;
    document.getElementById('sheet-root').innerHTML = '<div class="sheet-backdrop" data-action="close-sheet"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="' + labelId + '">' + html + '</div></div>';
  };
  SIQ.closeSheet = function () {
    document.getElementById('sheet-root').innerHTML = '';
    if (SIQ.lastFocus && SIQ.lastFocus.focus) SIQ.lastFocus.focus();
  };

  /* ---------- downloads (CSV / JSON) ---------- */
  SIQ.download = function (name, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
})();
