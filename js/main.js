/* Siqaiah (سقاية) — routing, shared events and start-up. */
(function () {
  'use strict';
  var SIQ = window.SIQ, t = SIQ.t, esc = SIQ.esc;

  /* ---------- routes ---------- */
  var ROUTES = {
    '': 'home', c: 'category', p: 'product', cart: 'cart', checkout: 'checkout', order: 'order',
    signin: 'signin', signup: 'signup', account: 'account', about: 'about', support: 'support', admin: 'admin'
  };
  var REDIRECTS = { orders: '/account/orders', ops: '/admin' }; // v1 links

  function parseHash() {
    var h = window.location.hash.replace(/^#/, '') || '/';
    var anchor = '';
    var ai = h.indexOf('#');
    if (ai >= 0) { anchor = h.slice(ai + 1); h = h.slice(0, ai); }
    var query = {};
    var qi = h.indexOf('?');
    if (qi >= 0) {
      h.slice(qi + 1).split('&').forEach(function (kv) {
        if (!kv) return;
        var i = kv.indexOf('=');
        try { query[decodeURIComponent(i < 0 ? kv : kv.slice(0, i))] = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { /* ignore bad escapes */ }
      });
      h = h.slice(0, qi);
    }
    return { parts: h.split('/').filter(Boolean), query: query, anchor: anchor };
  }
  SIQ.parseHash = parseHash;
  SIQ.go = function (path) { window.location.hash = '#' + path; };

  SIQ.views.notFound = function () {
    return SIQ.banner({ art: 'support', title: t('notFound'), crumbs: [{ href: '#/', label: t('home') }] }) +
      SIQ.empty('search', t('notFound'), '', '<a class="btn btn-primary" href="#/">' + esc(t('home')) + '</a>');
  };

  var seq = 0;
  SIQ.render = function (opts) {
    opts = opts || {};
    var my = ++seq;
    var r = parseHash();
    var page = r.parts[0] || '';
    if (REDIRECTS[page]) { SIQ.go(REDIRECTS[page]); return Promise.resolve(); }
    var name = ROUTES.hasOwnProperty(page) ? ROUTES[page] : 'notFound';
    SIQ.currentPage = page;
    var app = document.getElementById('app');
    var y = window.scrollY;
    var out;
    try { out = SIQ.views[name](r); } catch (e) { if (window.console) console.error(e); out = errorBox(); }
    if (out && typeof out.then === 'function' && !opts.keepScroll) app.setAttribute('aria-busy', 'true');
    return Promise.resolve(out).catch(function (e) { if (window.console) console.error(e); return errorBox(); }).then(function (html) {
      app.removeAttribute('aria-busy');
      if (my !== seq || html === null || html === undefined) return; // a newer render started, or the view redirected
      SIQ.renderChrome(page === 'signup' ? 'signup' : page);
      document.body.setAttribute('data-page', page || 'home');
      app.innerHTML = html;
      if (SIQ.after[name]) SIQ.after[name](r);
      if (opts.keepScroll) window.scrollTo(0, y);
      else if (r.anchor) { var el = document.getElementById(r.anchor); if (el) el.scrollIntoView(); }
      else window.scrollTo(0, 0);
    });
  };
  function errorBox() { return '<div class="alert alert-warn" role="alert">' + esc(t('err_server')) + '</div>'; }

  /* ---------- events ---------- */
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-action]');
    if (!el) return;
    var a = el.getAttribute('data-action');
    if (a === 'close-sheet') {
      if (el.classList.contains('sheet-backdrop') && ev.target !== el) return; // click inside the sheet
      SIQ.closeSheet(); return;
    }
    if (a === 'lang') { SIQ.state.lang = SIQ.state.lang === 'ar' ? 'en' : 'ar'; SIQ.save(); SIQ.render({ keepScroll: true }); return; }
    if (SIQ.actions[a]) SIQ.actions[a](el, ev);
  });

  document.addEventListener('submit', function (ev) {
    var form = ev.target;
    if (form.hasAttribute('data-search')) {
      ev.preventDefault();
      var q = (form.querySelector('input').value || '').trim();
      SIQ.go('/c/all' + (q ? '?q=' + encodeURIComponent(q) : ''));
      return;
    }
    var name = form.getAttribute('data-form');
    if (name && SIQ.forms[name]) { ev.preventDefault(); SIQ.forms[name](form, ev.submitter || null); }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && document.getElementById('sheet-root').innerHTML) SIQ.closeSheet();
  });

  window.addEventListener('hashchange', function () {
    var page = parseHash().parts[0] || '';
    if (page !== 'p') SIQ.resetProductPage();
    SIQ.render();
  });

  /* ---------- start ---------- */
  function boot() {
    document.getElementById('app').innerHTML = '<div class="loading">' + esc(t('loading')) + '</div>';
    window.SiqAPI.init().then(function () {
      return Promise.all([SIQ.loadCatalog(), SIQ.loadMe()]);
    }).then(function (rs) {
      if (!rs[0].ok) throw new Error(rs[0].error);
      // in local mode, other tabs of this browser can change the store (e.g. an admin tab)
      window.SiqAPI.onExternalChange(function () {
        Promise.all([SIQ.loadCatalog(), SIQ.loadMe()]).then(function () { SIQ.render({ keepScroll: true }); });
      });
      return SIQ.render();
    }).catch(function (e) {
      if (window.console) console.error(e);
      document.getElementById('app').innerHTML = '<div class="alert alert-warn" role="alert">' + esc(t('err_offline')) + '</div>';
    });
  }
  boot();
})();
