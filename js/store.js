/* Siqaiah (سقاية) — store pages: home, shop, product, cart, checkout and order confirmation. */
(function () {
  'use strict';
  var SIQ = window.SIQ, t = SIQ.t, L = SIQ.L, esc = SIQ.esc, icon = SIQ.icon, money = SIQ.money;
  var pdp = null;   // product page selections
  var co = null;    // checkout form values
  var heroIndex = 0;

  function cat() { return SIQ.cache.catalog; }
  function totals() { return window.SiqAPI.priceLines(cat(), SIQ.state.cart) || { lines: [], subtotal: 0, cartons: 0, fee: 0, total: 0, vat: 0 }; }
  function lineKey(id, mode) { return id + '|' + mode; }

  SIQ.addToCart = function (id, qty, free, mode) {
    var p = SIQ.product(id);
    if (!p) return;
    mode = p.subscription ? 'sub' : (mode || 'once');
    var line = null;
    SIQ.state.cart.forEach(function (l) { if (lineKey(l.id, l.mode) === lineKey(id, mode)) line = l; });
    if (line) { line.qty = Math.min(100, line.qty + qty); line.free = (line.free || 0) + (free || 0); }
    else SIQ.state.cart.push({ id: id, qty: qty, free: free || 0, mode: mode });
    SIQ.save();
    SIQ.renderChrome(SIQ.currentPage);
    SIQ.toast(t('added'));
  };

  /* ---------- shared bits ---------- */
  function locationButton() {
    var z = SIQ.zone(SIQ.state.zone) || cat().zones[0];
    return '<button class="loc-btn" type="button" data-action="zones">' + icon('pin') +
      '<span class="loc-text"><span class="loc-label">' + esc(t('deliverTo')) + '</span><span class="loc-value">' + esc((SIQ.state.lang === 'ar' ? 'حي ' : '') + SIQ.zoneLabel(z)) + '</span></span>' +
      '<span class="loc-change">' + esc(t('change')) + '</span></button>';
  }
  function notCoveredAlert(z) {
    var joined = (SIQ.state.waitlisted || []).indexOf(z.id) >= 0;
    var me = SIQ.cache.me;
    return '<div class="alert alert-warn" role="status"><b>' + esc(t('notCovered')) + '</b> — ' + esc(t('notCoveredText', { when: L(z.opens) })) +
      (joined ? '<div class="mt8">' + esc(t('waitlisted')) + '</div>' :
        '<form class="waitlist-form" data-form="waitlist"><input type="hidden" name="zone" value="' + esc(z.id) + '">' +
          (me ? '<input type="hidden" name="phone" value="' + esc(me.phone) + '">' : '<label class="visually-hidden" for="wl-phone-' + esc(z.id) + '">' + esc(t('waitlistPhone')) + '</label><input id="wl-phone-' + esc(z.id) + '" name="phone" type="tel" inputmode="tel" dir="ltr" placeholder="05xxxxxxxx" autocomplete="tel">') +
          '<button class="btn btn-navy" type="submit">' + esc(t('joinWaitlist')) + '</button></form>') + '</div>';
  }
  SIQ.forms.waitlist = function (form) {
    var d = SIQ.formData(form);
    SIQ.busy(form, true);
    SIQ.api('joinWaitlist', d).then(function (r) {
      SIQ.busy(form, false);
      if (!r.ok) { SIQ.toast(SIQ.errText(r.fields ? r.fields[Object.keys(r.fields)[0]] : r.error), 'bad'); return; }
      SIQ.state.waitlisted = (SIQ.state.waitlisted || []).concat([d.zone]);
      SIQ.save(); SIQ.toast(t('waitlisted')); SIQ.render();
    });
  };

  /* ---------- home ---------- */
  SIQ.views.home = function () {
    var c = cat();
    var z = SIQ.zone(SIQ.state.zone) || c.zones[0];
    var best = c.products.filter(function (p) { return p.best; });
    var offers = c.products.filter(function (p) { return p.cat === 'offers' || p.mosquePack; });
    var live = c.zones.filter(function (q) { return q.live; }).map(L).join(' · ');
    var byId = function (id) { return SIQ.product(id); };
    var slides = [
      { art: 'launch', cls: 'on-navy', pill: 'pill-gold', badge: 'heroLaunchBadge', title: 'heroLaunchTitle', text: 'heroLaunchText', cta: 'heroLaunchCta', btn: 'btn-aqua', id: 'OFR-MAN-20P5' },
      { art: 'mosque', cls: 'on-navy', pill: 'pill-white', badge: 'heroMosqueBadge', title: 'heroMosqueTitle', text: 'heroMosqueText', cta: 'heroMosqueCta', btn: 'btn-aqua', id: 'SQY-MAN-10' },
      { art: 'subscribe', cls: 'on-navy', pill: 'pill-gold', badge: 'heroSubBadge', title: 'heroSubTitle', text: 'heroSubText', cta: 'heroSubCta', btn: 'btn-aqua', id: 'SUB-NOV-6' }
    ].filter(function (s) { return byId(s.id); });
    // one tile per brand, using that brand's best-known product photo
    var brandTiles = Object.keys(c.brands).map(function (k) {
      var ps = c.products.filter(function (p) { return p.brand === k && p.cat === 'c330'; });
      if (!ps.length) ps = c.products.filter(function (p) { return p.brand === k; });
      if (!ps.length) return '';
      var b = c.brands[k];
      return '<a class="brand-tile" href="#/c/all?q=' + encodeURIComponent(b.en) + '">' + SIQ.productImg(ps[0], 'brand-img') + '<b>' + esc(L(b)) + '</b><small>' + esc(SIQ.state.lang === 'ar' ? b.en : b.ar) + '</small></a>';
    }).join('');
    return '' +
      '<div class="home-top">' + locationButton() + SIQ.searchBox('q-home') + '</div>' +
      (z.live ? '' : notCoveredAlert(z)) +
      '<section class="hero" aria-roledescription="carousel" aria-label="' + esc(L({ ar: 'العروض', en: 'Offers' })) + '">' +
        '<div class="hero-track">' + slides.map(function (s, i) {
          var p = byId(s.id);
          return '<div class="slide ' + s.cls + '" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + ' / ' + slides.length + '">' +
            '<img class="banner-art" src="assets/banners/' + s.art + '.webp" alt="" width="1920" height="520"' + (i ? ' loading="lazy"' : '') + '>' +
            '<div class="slide-text"><span class="pill ' + s.pill + '">' + esc(t(s.badge)) + '</span>' +
            '<h2>' + esc(t(s.title)) + '</h2><p>' + esc(t(s.text)) + '</p>' +
            '<div class="cta-row"><a class="btn ' + s.btn + '" href="#/p/' + s.id + '">' + esc(t(s.cta)) + '</a><b class="slide-price">' + esc(SIQ.amount(p.price)) + '</b></div></div></div>';
        }).join('') + '</div>' +
        '<div class="dots">' + slides.map(function (s, i) {
          return '<button type="button" data-action="hero" data-i="' + i + '" aria-label="' + (i + 1) + '"' + (i === heroIndex ? ' class="on" aria-current="true"' : '') + '></button>';
        }).join('') + '</div>' +
      '</section>' +
      SIQ.categoryChips('') +
      '<section class="trust" aria-label="' + esc(L({ ar: 'مزايا سقاية', en: 'Why Siqaiah' })) + '">' +
        '<div>' + icon('truck') + esc(L({ ar: 'توصيل نفس اليوم قبل ', en: 'Same-day if ordered by ' }) + SIQ.hourText(c.delivery.sameDayCutoffHour)) + '</div><div>' + icon('stairs') + esc(t('trustFloors')) + '</div><div>' + icon('card') + esc(t('trustPay')) + '</div></section>' +
      '<section><div class="section-head"><h2>' + esc(t('bestSellers')) + '</h2><a href="#/c/all">' + esc(t('seeAll')) + '</a></div>' +
        '<div class="grid mt12">' + best.map(SIQ.productCard).join('') + '</div></section>' +
      '<section class="brands"><div class="section-head"><div><h2>' + esc(t('ourBrands')) + '</h2><p class="small muted m0">' + esc(t('ourBrandsSub')) + '</p></div></div>' +
        '<div class="brand-row mt12">' + brandTiles + '</div></section>' +
      (offers.length ? '<section><div class="section-head"><h2>' + esc(L({ ar: 'العروض وسقيا المساجد', en: 'Offers and mosque Siqaya' })) + '</h2><a href="#/c/offers">' + esc(t('seeAll')) + '</a></div>' +
        '<div class="grid mt12">' + offers.map(SIQ.productCard).join('') + '</div></section>' : '') +
      '<section class="about-teaser"><div><span class="pill pill-gold">' + esc(t('missionTitle')) + '</span><p class="teaser-text">' + esc(t('missionText')) + '</p>' +
        '<div class="cta-row"><a class="btn btn-aqua" href="#/about">' + esc(t('about')) + '</a><a class="btn btn-ghost-light" href="#/support">' + esc(t('support')) + '</a></div></div></section>' +
      '<p class="coverage">' + esc(t('coverageNow')) + ' <b>' + esc(live) + '</b><br>' + esc(t('coverageSoon')) + '</p>';
  };
  SIQ.after.home = function () {
    var track = document.querySelector('.hero-track');
    if (!track) return;
    track.addEventListener('scroll', function () {
      var i = Math.round(Math.abs(track.scrollLeft) / track.clientWidth);
      if (i !== heroIndex) { heroIndex = i; markDots(); }
    }, { passive: true });
  };
  function markDots() {
    var dots = document.querySelectorAll('.dots button');
    for (var i = 0; i < dots.length; i++) {
      dots[i].classList.toggle('on', i === heroIndex);
      if (i === heroIndex) dots[i].setAttribute('aria-current', 'true'); else dots[i].removeAttribute('aria-current');
    }
  }
  SIQ.actions.hero = function (el) {
    heroIndex = +el.getAttribute('data-i');
    var track = document.querySelector('.hero-track');
    if (track) track.scrollTo({ left: (SIQ.state.lang === 'ar' ? -1 : 1) * heroIndex * track.clientWidth });
    markDots();
  };

  /* ---------- district sheet ---------- */
  SIQ.actions.zones = function () {
    var c = cat();
    SIQ.openSheet('<div class="sheet-head"><h2 id="zones-h">' + esc(t('chooseDistrict')) + '</h2><button type="button" class="icon-btn" data-action="close-sheet" aria-label="' + esc(t('closeSheet')) + '">' + icon('close') + '</button></div>' +
      Object.keys(c.cities).map(function (city) {
        return '<div class="city-title">' + esc(L(c.cities[city])) + '</div><div role="radiogroup" aria-label="' + esc(L(c.cities[city])) + '">' + c.zones.filter(function (z) { return z.city === city; }).map(function (z) {
          return '<button type="button" class="zone" role="radio" aria-checked="' + (z.id === SIQ.state.zone) + '" data-action="pick-zone" data-zone="' + esc(z.id) + '"><span>' + esc(L(z)) + '</span><small class="' + (z.live ? 'live' : 'soon') + '">' + esc(z.live ? t('openNow') : L(z.opens)) + '</small></button>';
        }).join('') + '</div>';
      }).join(''), 'zones-h');
    var first = document.querySelector('#sheet-root [aria-checked="true"]') || document.querySelector('#sheet-root .zone');
    if (first) first.focus();
  };
  SIQ.actions['pick-zone'] = function (el) {
    SIQ.state.zone = el.getAttribute('data-zone'); SIQ.save();
    if (co) co.zone = SIQ.state.zone;
    SIQ.closeSheet(); SIQ.render();
  };

  /* ---------- shop / category ---------- */
  SIQ.views.category = function (r) {
    var c = cat(), catId = r.parts[1] || 'all', q = r.query.q || '';
    var list = c.products.filter(function (p) {
      if (catId !== 'all' && p.cat !== catId && !(catId === 'offers' && p.mosquePack)) return false;
      if (!q) return true;
      var b = c.brands[p.brand] || {};
      var hay = (p.name.ar + ' ' + p.name.en + ' ' + b.ar + ' ' + b.en + ' ' + p.pack.ar + ' ' + p.pack.en).toLowerCase();
      return hay.indexOf(q.toLowerCase()) >= 0;
    });
    var cc = null;
    c.categories.forEach(function (x) { if (x.id === catId) cc = x; });
    var title = cc ? L(cc) : t('allProducts');
    return SIQ.banner({ art: 'shop', title: title, sub: q ? '“' + q + '” · ' + list.length : L({ ar: list.length + ' منتجًا · التوصيل مجاني من ' + c.delivery.freeFromCartons + ' كراتين', en: list.length + ' products · free delivery from ' + c.delivery.freeFromCartons + ' cartons' }), crumbs: [{ href: '#/', label: t('home') }, { label: t('shop') }] }) +
      SIQ.searchBox('q-cat', q) +
      SIQ.categoryChips(catId) +
      (list.length ? '<div class="grid">' + list.map(SIQ.productCard).join('') + '</div>' :
        SIQ.empty('search', t('noResults'), '', '<a class="btn btn-ghost" href="#/c/all">' + esc(t('allProducts')) + '</a>'));
  };
  SIQ.actions['quick-add'] = function (el) { SIQ.addToCart(el.getAttribute('data-id'), 1, 0, 'once'); };

  /* ---------- product ---------- */
  function tiers(c) {
    return [
      { qty: 1, free: 0, title: t('oneCarton'), note: t('noteFee', { fee: money(c.delivery.fee) }) },
      { qty: 5, free: 0, title: t('fiveCartons'), note: c.delivery.freeFromCartons <= 5 ? t('noteFree') : t('noteFee', { fee: money(c.delivery.fee) }) },
      { qty: 10, free: 1, title: t('tenPlusOne'), note: t('noteBest') }
    ];
  }
  SIQ.views.product = function (r) {
    var c = cat(), id = decodeURIComponent(r.parts[1] || ''), p = SIQ.product(id);
    if (!p) return SIQ.views.notFound();
    if (!pdp || pdp.id !== id) pdp = { id: id, tier: p.noTiers ? -1 : 1, qty: 1, mode: 'once' };
    var canSub = window.SiqCore.canSubscribe(p) && !p.subscription;
    var unit = pdp.mode === 'sub' ? Math.round(p.price * 0.95 * 100) / 100 : p.price;
    var body = '', total, cartons;
    if (p.noTiers) {
      total = p.price * pdp.qty; cartons = p.cartons * pdp.qty;
      body += '<div class="panel row-between"><b>' + esc(t('quantity')) + '</b>' +
        '<div class="stepper"><button type="button" data-action="pdp-qty" data-d="-1" aria-label="' + esc(t('decrease')) + '">' + icon('minus') + '</button><output aria-live="polite">' + pdp.qty + '</output><button type="button" data-action="pdp-qty" data-d="1" aria-label="' + esc(t('increase')) + '">' + icon('plus') + '</button></div></div>';
    } else {
      var ts = tiers(c), sel = ts[pdp.tier];
      total = unit * sel.qty; cartons = sel.qty + sel.free;
      body += '<div role="radiogroup" aria-label="' + esc(t('chooseQty')) + '" class="stack10"><b class="h16">' + esc(t('chooseQty')) + '</b>' +
        ts.map(function (x, i) {
          return '<button type="button" class="option" role="radio" aria-checked="' + (i === pdp.tier) + '" data-action="pdp-tier" data-i="' + i + '"><span class="radio"></span><span class="opt-text"><span class="opt-title">' + esc(x.title) + '</span><span class="opt-note">' + esc(x.note) + '</span></span><span class="opt-price">' + esc(SIQ.amount(unit * x.qty)) + '</span></button>';
        }).join('') + '</div>';
      if (canSub) {
        body += '<div class="segmented" role="group" aria-label="' + esc(t('purchaseType')) + '">' +
          '<button type="button" data-action="pdp-mode" data-mode="once" aria-pressed="' + (pdp.mode === 'once') + '">' + esc(t('buyOnce')) + '</button>' +
          '<button type="button" data-action="pdp-mode" data-mode="sub" aria-pressed="' + (pdp.mode === 'sub') + '">' + esc(t('subscribe')) + '</button></div>';
      }
    }
    var fee = cartons >= c.delivery.freeFromCartons ? 0 : c.delivery.fee;
    var related = c.products.filter(function (x) { return x.cat === p.cat && x.id !== p.id; }).slice(0, 4);
    var b = SIQ.brand(p);
    return SIQ.banner({ art: p.mosquePack || p.cat === 'c200' ? 'mosque' : p.subscription ? 'subscribe' : 'shop', size: 'xs', title: L(b), crumbs: [{ href: '#/', label: t('home') }, { href: '#/c/' + p.cat, label: L(c.categories.filter(function (x) { return x.id === p.cat; })[0]) }, { label: L(p.name) }] }) +
      '<div class="pdp">' +
        '<div class="pdp-media">' + SIQ.productImg(p, 'pdp-img', true) + (p.badge ? '<span class="tag pill pill-gold">' + esc(L(p.badge)) + '</span>' : '') + '</div>' +
        '<div class="stack16">' +
          '<div class="stack6">' +
            '<span class="brand-line">' + esc(L(b)) + '</span>' +
            '<h1 class="pdp-title">' + esc(L(p.name)) + '</h1>' +
            '<span class="muted">' + esc(L(p.pack)) + '</span>' +
            '<span class="pdp-price">' + esc(SIQ.amount(p.price)) + ' <span class="small muted fw5">' + esc(p.subscription ? t('perMonth') + ' · ' + t('inclVat') : t('inclVat')) + '</span></span>' +
          '</div>' + body +
          '<section class="panel">' +
            '<div class="info-line">' + icon('truck') + '<span>' + esc(t('deliveryToday', { h: SIQ.hourText(c.delivery.sameDayCutoffHour) })) + '</span></div>' +
            '<div class="info-line">' + icon('tag') + '<span>' + esc(t('deliveryFreeRule', { n: c.delivery.freeFromCartons, fee: money(c.delivery.fee) })) + '</span></div>' +
            '<div class="info-line">' + icon('stairs') + '<span>' + esc(t('deliveryFloors')) + '</span></div>' +
          '</section>' +
          (p.subscription ? '' : '<a class="gift-link" href="#/cart" data-action="gift-hint"><span><b>' + esc(t('giftMosque')) + '</b><small>' + esc(t('giftMosqueText')) + '</small></span>' + icon('fwd', 'flip') + '</a>') +
          '<p class="small muted m0">' + esc(t('priceBasis')) + ': ' + esc(p.priceBasis) + '</p>' +
        '</div>' +
      '</div>' +
      '<div class="sticky-bar"><div class="sum"><span class="small muted">' + esc(t('total')) + (fee ? ' + ' + esc(money(fee)) + ' ' + esc(t('delivery')) : '') + '</span><b>' + esc(SIQ.amount(total)) + '</b></div>' +
        '<button type="button" class="btn btn-primary" data-action="pdp-add">' + esc(t('addToCart')) + '</button></div>' +
      (related.length ? '<section><div class="section-head"><h2>' + esc(L({ ar: 'قد يعجبك أيضًا', en: 'You may also like' })) + '</h2></div><div class="grid mt12">' + related.map(SIQ.productCard).join('') + '</div></section>' : '');
  };
  SIQ.actions['pdp-tier'] = function (el) { pdp.tier = +el.getAttribute('data-i'); SIQ.render({ keepScroll: true }); };
  SIQ.actions['pdp-mode'] = function (el) { pdp.mode = el.getAttribute('data-mode'); SIQ.render({ keepScroll: true }); };
  SIQ.actions['pdp-qty'] = function (el) { pdp.qty = Math.max(1, Math.min(50, pdp.qty + (+el.getAttribute('data-d')))); SIQ.render({ keepScroll: true }); };
  SIQ.actions['pdp-add'] = function () {
    var p = SIQ.product(pdp.id);
    if (!p) return;
    if (p.noTiers) SIQ.addToCart(p.id, pdp.qty, 0, p.subscription ? 'sub' : 'once');
    else { var tr = tiers(cat())[pdp.tier]; SIQ.addToCart(p.id, tr.qty, tr.free, pdp.mode); }
  };
  SIQ.actions['gift-hint'] = function () { ensureCheckout(); co.recipient = 'mosque'; };
  SIQ.resetProductPage = function () { pdp = null; };

  /* ---------- cart ---------- */
  function summaryRows(tt) {
    return '<div class="summary-row"><span>' + esc(t('subtotal')) + ' (' + tt.cartons + ' ' + esc(t('cartons')) + ')</span><span>' + esc(SIQ.amount(tt.subtotal)) + '</span></div>' +
      '<div class="summary-row"><span>' + esc(t('delivery')) + '</span><span' + (tt.fee ? '' : ' class="free-txt"') + '>' + esc(tt.fee ? SIQ.amount(tt.fee) : t('free')) + '</span></div>' +
      '<div class="summary-row small muted"><span>' + esc(t('vatIncluded')) + '</span><span>' + esc(SIQ.amount(tt.vat)) + '</span></div>' +
      '<div class="summary-row total"><span>' + esc(t('total')) + '</span><span>' + esc(SIQ.amount(tt.total)) + '</span></div>';
  }
  SIQ.summaryRows = summaryRows;

  SIQ.views.cart = function () {
    var c = cat();
    var tt = totals();
    var banner = SIQ.banner({ art: 'shop', title: t('cart'), sub: tt.cartons ? tt.cartons + ' ' + t('cartons') : '', crumbs: [{ href: '#/', label: t('home') }, { label: t('cart') }] });
    if (!tt.lines.length) return banner + SIQ.empty('cart', t('emptyCart'), t('emptyCartText'), '<a class="btn btn-primary" href="#/">' + esc(t('shopNow')) + '</a>');
    var need = Math.max(0, c.delivery.freeFromCartons - tt.cartons);
    return banner +
      '<div class="two-col">' +
        '<section class="panel lines">' + tt.lines.map(function (l) {
          var p = SIQ.product(l.id);
          var key = lineKey(l.id, l.mode);
          var meta = money(l.unit) + ' ' + SIQ.cur() + ' × ' + l.qty + (l.free ? ' + ' + l.free + ' ' + t('free2') : '') + (l.mode === 'sub' ? ' · ' + t('monthly') : '');
          return '<div class="line"><a class="thumb-s" href="#/p/' + encodeURIComponent(p.id) + '" tabindex="-1" aria-hidden="true">' + SIQ.productImg(p, 'line-img') + '</a>' +
            '<div class="meta"><b>' + esc(L(p.name)) + '</b><span>' + esc(meta) + '</span><span>' + l.cartons + ' ' + esc(t('cartons')) + '</span></div>' +
            '<div class="end"><b>' + esc(money(l.total)) + '</b>' +
              '<div class="stepper"><button type="button" data-action="line-qty" data-key="' + esc(key) + '" data-d="-1" aria-label="' + esc(t('decrease') + ': ' + L(p.name)) + '">' + icon('minus') + '</button><output>' + l.qty + '</output><button type="button" data-action="line-qty" data-key="' + esc(key) + '" data-d="1" aria-label="' + esc(t('increase') + ': ' + L(p.name)) + '">' + icon('plus') + '</button></div>' +
              '<button type="button" class="link-btn" data-action="line-remove" data-key="' + esc(key) + '">' + esc(t('remove')) + '</button>' +
            '</div></div>';
        }).join('') + '</section>' +
        '<aside class="panel summary">' + summaryRows(tt) +
          (need ? '<div class="small need">' + esc(t('addMoreForFree', { n: need })) + '</div><div class="progress" aria-hidden="true"><span style="width:' + Math.round(tt.cartons / c.delivery.freeFromCartons * 100) + '%"></span></div>' : '') +
          '<a class="btn btn-primary btn-block" href="#/checkout">' + esc(t('checkout')) + ' · ' + esc(SIQ.amount(tt.total)) + '</a>' +
          (SIQ.cache.me ? '' : '<p class="small muted m0">' + esc(t('signInToCheckout')) + '</p>') +
        '</aside>' +
      '</div>';
  };
  function changeLine(el, remove) {
    var key = el.getAttribute('data-key');
    SIQ.state.cart = SIQ.state.cart.filter(function (l) {
      if (lineKey(l.id, l.mode) !== key) return true;
      if (remove) return false;
      l.qty += +el.getAttribute('data-d');
      if (l.qty <= 0) return false;
      if (l.free && l.qty < 10) l.free = 0; // the "+1 free" needs 10 paid cartons
      return true;
    });
    SIQ.save(); SIQ.render({ keepScroll: true });
  }
  SIQ.actions['line-qty'] = function (el) { changeLine(el, false); };
  SIQ.actions['line-remove'] = function (el) { changeLine(el, true); };

  /* ---------- checkout (signed-in customers) ---------- */
  function ensureCheckout() {
    var me = SIQ.cache.me;
    if (!co) {
      co = { recipient: 'home', zone: (me && me.zone) || SIQ.state.zone, building: me ? me.building : '', floor: me ? me.floor : '', elevator: me ? me.elevator !== false : true,
        mosque: '', phone: me ? me.phone : '', slot: '', pay: 'mada', notes: '', saveAddress: true, errors: {} };
    }
    if (!SIQ.zone(co.zone)) co.zone = SIQ.state.zone;
  }
  SIQ.resetCheckout = function () { co = null; };

  SIQ.views.checkout = function () {
    if (!totals().lines.length) { SIQ.go('/cart'); return null; }
    if (!SIQ.cache.me) { SIQ.go('/signin?next=' + encodeURIComponent('/checkout')); return null; }
    return SIQ.loadCatalog().then(function () { return checkoutHtml(); }); // fresh prices and delivery times
  };
  function checkoutHtml() {
    var c = cat(), me = SIQ.cache.me;
    ensureCheckout();
    var z = SIQ.zone(co.zone);
    var tt = totals();
    var e = co.errors || {};
    var slots = c.slotOptions;
    if (!slots.some(function (s) { return s.key === co.slot; })) co.slot = '';
    var zoneOptions = Object.keys(c.cities).map(function (city) {
      return { group: L(c.cities[city]), items: c.zones.filter(function (q) { return q.city === city; }).map(function (q) { return { v: q.id, l: L(q) + (q.live ? '' : ' — ' + t('comingSoon')) }; }) };
    });
    function field(id, name, label, input) {
      var err = e[name];
      return '<div class="field' + (err ? ' invalid' : '') + '"><label for="' + id + '">' + esc(label) + '</label>' + input + (err ? '<span class="err" id="' + id + '-err">' + esc(SIQ.errText(err)) + '</span>' : '') + '</div>';
    }
    function inp(id, name, extra) {
      return '<input id="' + id + '" data-co="' + name + '" value="' + esc(co[name]) + '"' + (e[name] ? ' aria-invalid="true" aria-describedby="' + id + '-err"' : '') + ' ' + (extra || '') + '>';
    }
    var addr = co.recipient === 'home'
      ? '<div class="fields-2">' + field('f-bldg', 'building', t('building'), inp('f-bldg', 'building', 'autocomplete="address-line1" maxlength="20"')) + field('f-floor', 'floor', t('floor'), inp('f-floor', 'floor', 'inputmode="numeric" maxlength="10"')) + '</div>' +
        '<label class="check"><input type="checkbox" data-co="elevator"' + (co.elevator ? ' checked' : '') + '>' + esc(t('elevator')) + '</label>' +
        '<label class="check"><input type="checkbox" data-co="saveAddress"' + (co.saveAddress ? ' checked' : '') + '>' + esc(t('saveAddress')) + '</label>'
      : field('f-mosque', 'mosque', t('mosqueName'), inp('f-mosque', 'mosque', 'autocomplete="off" maxlength="80"')) + '<p class="small muted m0">' + esc(t('mosqueHint')) + '</p>';
    return SIQ.banner({ art: 'delivery', title: t('checkout'), sub: t('orderingAs') + ' ' + me.name + ' · ' + me.phone, crumbs: [{ href: '#/', label: t('home') }, { href: '#/cart', label: t('cart') }, { label: t('checkout') }] }) +
      (Object.keys(e).length ? '<div class="alert alert-warn" role="alert">' + esc(t('fixErrors')) + '</div>' : '') +
      (co.serverError ? '<div class="alert alert-warn" role="alert">' + esc(SIQ.errText(co.serverError)) + '</div>' : '') +
      '<div class="two-col">' +
        '<div class="stack16">' +
          '<section class="panel"><h2 class="h16">' + esc(t('whereTo')) + '</h2>' +
            '<div class="segmented" role="group" aria-label="' + esc(t('whereTo')) + '"><button type="button" data-action="recipient" data-v="home" aria-pressed="' + (co.recipient === 'home') + '">' + icon('home') + esc(t('myHome')) + '</button><button type="button" data-action="recipient" data-v="mosque" aria-pressed="' + (co.recipient === 'mosque') + '">' + icon('mosque') + esc(t('aMosque')) + '</button></div>' +
            field('f-zone', 'zone', t('district'), '<select id="f-zone" data-co="zone">' + zoneOptions.map(function (g) { return '<optgroup label="' + esc(g.group) + '">' + g.items.map(function (it) { return '<option value="' + esc(it.v) + '"' + (it.v === co.zone ? ' selected' : '') + '>' + esc(it.l) + '</option>'; }).join('') + '</optgroup>'; }).join('') + '</select>') +
            (z && !z.live ? notCoveredAlert(z) : '') +
            addr +
            field('f-phone', 'phone', t('phone'), inp('f-phone', 'phone', 'type="tel" inputmode="tel" autocomplete="tel" placeholder="' + esc(t('phoneHint')) + '" dir="ltr"')) +
            field('f-notes', 'notes', t('notes'), inp('f-notes', 'notes', 'maxlength="300"')) +
          '</section>' +
          '<section class="panel"><h2 class="h16" id="slot-h">' + esc(t('slot')) + '</h2>' +
            (e.slot ? '<span class="err-inline">' + esc(SIQ.errText(e.slot)) + '</span>' : '') +
            '<div class="slots" role="radiogroup" aria-labelledby="slot-h">' + slots.map(function (s) {
              var day = s.offset === 0 ? t('today') : s.offset === 1 ? t('tomorrow') : t('dayAfter');
              return '<button type="button" class="slot" role="radio" aria-checked="' + (s.key === co.slot) + '" data-action="slot" data-key="' + esc(s.key) + '"><b>' + esc(day) + '</b><span>' + esc(L(SIQ.slotById(s.slotId))) + '</span></button>';
            }).join('') + '</div></section>' +
          '<section class="panel"><h2 class="h16">' + esc(t('payment')) + '</h2>' +
            ['mada', 'applePay', 'card'].map(function (m) {
              return '<label class="pay"><input type="radio" name="pay" value="' + m + '" data-co="pay"' + (co.pay === m ? ' checked' : '') + '>' + esc(t(m)) + '</label>';
            }).join('') + '</section>' +
        '</div>' +
        '<aside class="panel summary"><h2 class="h16">' + esc(t('cart')) + '</h2>' +
          tt.lines.map(function (l) {
            return '<div class="summary-row small"><span>' + esc(L(l.name)) + ' × ' + l.qty + (l.free ? ' (+' + l.free + ')' : '') + '</span><span>' + esc(money(l.total)) + '</span></div>';
          }).join('') +
          summaryRows(tt) +
          '<button type="button" class="btn btn-primary btn-block" data-action="place-order"' + (z && z.live ? '' : ' disabled') + '>' + esc(t('placeOrder')) + ' · ' + esc(SIQ.amount(tt.total)) + '</button>' +
          '<p class="small muted m0">' + esc(t('demoNote')) + '</p>' +
        '</aside>' +
      '</div>';
  }

  SIQ.actions.recipient = function (el) { ensureCheckout(); co.recipient = el.getAttribute('data-v'); co.errors = {}; SIQ.render({ keepScroll: true }); };
  SIQ.actions.slot = function (el) {
    ensureCheckout(); co.slot = el.getAttribute('data-key'); if (co.errors) delete co.errors.slot;
    SIQ.render({ keepScroll: true }).then(function () { var b = document.querySelector('[data-action="slot"][data-key="' + co.slot + '"]'); if (b) b.focus(); });
  };
  SIQ.actions['place-order'] = function (el) {
    ensureCheckout();
    el.disabled = true;
    co.serverError = null;
    SIQ.api('placeOrder', {
      lines: SIQ.state.cart, recipient: co.recipient, zone: co.zone, building: co.building, floor: co.floor, elevator: co.elevator,
      mosque: co.mosque, phone: co.phone, notes: co.notes, slot: co.slot, pay: co.pay, saveAddress: co.saveAddress
    }).then(function (r) {
      if (r.ok) {
        SIQ.state.cart = []; SIQ.save(); co = null;
        SIQ.loadMe();
        SIQ.go('/order/' + encodeURIComponent(r.data.no));
        return;
      }
      if (r.error === 'auth') { SIQ.go('/signin?next=' + encodeURIComponent('/checkout')); return; }
      co.errors = r.fields || {};
      if (r.error !== 'fields') co.serverError = r.error;
      var refresh = r.error === 'product_unavailable' || (r.fields && r.fields.slot) ? SIQ.loadCatalog() : Promise.resolve();
      refresh.then(function () { return SIQ.render({ keepScroll: true }); }).then(function () {
        var first = document.querySelector('[aria-invalid="true"]') || document.querySelector('.alert');
        if (first) { if (!first.hasAttribute('tabindex') && first.classList.contains('alert')) first.setAttribute('tabindex', '-1'); first.focus(); }
      });
    });
  };

  // keep typed checkout values between re-renders
  document.addEventListener('input', function (ev) {
    var f = ev.target.getAttribute && ev.target.getAttribute('data-co');
    if (!f || !co || ev.target.type === 'checkbox' || ev.target.type === 'radio' || ev.target.tagName === 'SELECT') return;
    co[f] = ev.target.value;
    if (co.errors && co.errors[f]) {
      delete co.errors[f];
      var wrap = ev.target.closest('.field');
      if (wrap) { wrap.classList.remove('invalid'); var er = wrap.querySelector('.err'); if (er) er.remove(); }
      ev.target.removeAttribute('aria-invalid');
    }
  });
  document.addEventListener('change', function (ev) {
    var f = ev.target.getAttribute && ev.target.getAttribute('data-co');
    if (!f || !co) return;
    if (f === 'zone') { co.zone = ev.target.value; SIQ.state.zone = ev.target.value; SIQ.save(); SIQ.render({ keepScroll: true }); }
    else if (f === 'elevator' || f === 'saveAddress') co[f] = ev.target.checked;
    else if (f === 'pay') co.pay = ev.target.value;
  });

  /* ---------- order confirmation / detail ---------- */
  SIQ.views.order = function (r) {
    if (!SIQ.cache.me) { SIQ.go('/signin?next=' + encodeURIComponent('/' + r.parts.join('/'))); return null; }
    var no = decodeURIComponent(r.parts[1] || '');
    return SIQ.api('myOrders').then(function (res) {
      var o = null;
      (res.ok ? res.data : []).forEach(function (x) { if (x.no === no) o = x; });
      if (!o) return SIQ.views.notFound();
      var fresh = o.history.length === 1 && (Date.now() - new Date(o.createdAt).getTime()) < 10 * 60 * 1000;
      return SIQ.banner({ art: 'delivery', title: fresh ? t('orderPlaced') : t('orderNo') + ' ' + o.no, sub: fresh ? t('orderPlacedText') : SIQ.fmtDateTime(o.createdAt), crumbs: [{ href: '#/account/orders', label: t('viewOrders') }, { label: o.no }] }) +
        SIQ.orderDetail(o, true);
    });
  };

  SIQ.orderDetail = function (o, customer) {
    var steps = ['new', 'confirmed', 'out', 'delivered'];
    var reached = steps.indexOf(o.status);
    var track = o.status === 'cancelled' ? '<div class="alert alert-warn">' + esc(t('st_cancelled')) + '</div>' :
      '<ol class="tracker">' + steps.map(function (s, i) { return '<li class="' + (i <= reached ? 'done' : '') + (i === reached ? ' now' : '') + '"><span class="dot">' + (i <= reached ? icon('check') : '') + '</span><span>' + esc(t('st_' + s)) + '</span></li>'; }).join('') + '</ol>';
    return '<div class="two-col">' +
      '<section class="panel">' + track +
        '<dl class="kv"><dt>' + esc(t('orderNo')) + '</dt><dd dir="ltr" class="ta-start">' + esc(o.no) + '</dd>' +
          '<dt>' + esc(t('eta')) + '</dt><dd>' + esc(SIQ.slotText(o)) + '</dd>' +
          '<dt>' + esc(t('recipient')) + '</dt><dd>' + esc(SIQ.recipientText(o)) + '</dd>' +
          '<dt>' + esc(t('phone')) + '</dt><dd dir="ltr" class="ta-start">' + esc(o.phone) + '</dd>' +
          '<dt>' + esc(t('payment')) + '</dt><dd>' + esc(t(o.pay)) + '</dd>' +
          (o.driver ? '<dt>' + esc(t('driver')) + '</dt><dd>' + esc(o.driver) + '</dd>' : '') + '</dl>' +
        (customer && o.status === 'new' ? '<div><button type="button" class="btn btn-ghost danger" data-action="cancel-order" data-no="' + esc(o.no) + '">' + esc(t('cancelOrder')) + '</button></div>' : '') +
      '</section>' +
      '<aside class="panel summary"><h2 class="h16">' + esc(t('items')) + '</h2>' +
        o.lines.map(function (l) { return '<div class="summary-row small"><span>' + esc(L(l.name)) + ' × ' + l.qty + (l.free ? ' (+' + l.free + ')' : '') + '</span><span>' + esc(money(l.total)) + '</span></div>'; }).join('') +
        summaryRows(o) +
        (customer ? '<div class="cta-row"><button type="button" class="btn btn-primary" data-action="reorder" data-no="' + esc(o.no) + '">' + esc(t('reorder')) + '</button><a class="btn btn-ghost" href="#/support?order=' + encodeURIComponent(o.no) + '">' + esc(t('support')) + '</a></div>' : '') +
      '</aside></div>';
  };

  SIQ.actions['cancel-order'] = function (el) {
    if (!window.confirm(t('cancelConfirm'))) return;
    SIQ.api('cancelMyOrder', { no: el.getAttribute('data-no') }).then(function (r) {
      SIQ.toast(r.ok ? t('orderCancelled') : SIQ.errText(r.error), r.ok ? '' : 'bad');
      SIQ.render({ keepScroll: true });
    });
  };
  SIQ.actions.reorder = function (el) {
    SIQ.api('myOrders').then(function (r) {
      var o = null;
      (r.ok ? r.data : []).forEach(function (x) { if (x.no === el.getAttribute('data-no')) o = x; });
      if (!o) return;
      o.lines.forEach(function (l) { if (SIQ.product(l.id)) SIQ.addToCart(l.id, l.qty, l.free, l.mode); });
      SIQ.go('/cart');
    });
  };
})();
