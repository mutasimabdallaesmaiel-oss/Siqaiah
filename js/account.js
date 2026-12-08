/* Siqaiah (سقاية) — sign in, sign up and the customer's account (profile, orders, tickets, security). */
(function () {
  'use strict';
  var SIQ = window.SIQ, t = SIQ.t, L = SIQ.L, esc = SIQ.esc, icon = SIQ.icon;

  function safeNext(next) {
    // only follow in-app paths after signing in
    return typeof next === 'string' && /^\/[A-Za-z0-9/_\-.%?=&]*$/.test(next) && next.indexOf('//') < 0 ? next : null;
  }
  function zoneOptions(withBlank) {
    var c = SIQ.cache.catalog;
    var groups = Object.keys(c.cities).map(function (city) {
      return { group: L(c.cities[city]), items: c.zones.filter(function (z) { return z.city === city; }).map(function (z) { return { v: z.id, l: L(z) + (z.live ? '' : ' — ' + t('comingSoon')) }; }) };
    });
    return withBlank ? [{ v: '', l: '—' }].concat(groups) : groups;
  }

  /* ---------- sign in ---------- */
  SIQ.views.signin = function (r) {
    if (SIQ.cache.me) { SIQ.go(safeNext(r.query.next) || '/account'); return null; }
    var next = safeNext(r.query.next);
    return SIQ.api('demoInfo').then(function (d) { return signinHtml(next, d.ok ? d.data : null); });
  };
  function signinHtml(next, demo) {
    return SIQ.banner({ art: 'account', title: t('signInTitle'), sub: t('signInSub'), crumbs: [{ href: '#/', label: t('home') }, { label: t('signIn') }] }) +
      '<div class="auth-wrap">' +
        '<form class="panel auth-card" data-form="signIn" novalidate>' +
          (next === '/checkout' ? '<div class="alert alert-ok">' + esc(t('signInToCheckout')) + '</div>' : '') +
          '<input type="hidden" name="next" value="' + esc(next || '') + '">' +
          SIQ.field({ name: 'login', label: t('login'), auto: 'username', dir: 'ltr', required: true, max: 120 }) +
          SIQ.field({ name: 'password', label: t('password'), type: 'password', auto: 'current-password', required: true, max: 128 }) +
          '<button type="submit" class="btn btn-primary btn-block">' + esc(t('signIn')) + '</button>' +
          '<a class="small" href="#/support">' + esc(t('forgot')) + '</a>' +
          '<div class="auth-switch">' + esc(t('noAccount')) + ' <a href="#/signup' + (next ? '?next=' + encodeURIComponent(next) : '') + '">' + esc(t('signUp')) + '</a></div>' +
        '</form>' +
        (demo ? '<aside class="panel demo-box"><b>' + esc(t('demoAdminHint')) + '</b><span dir="ltr">' + esc(demo.email) + '</span><span dir="ltr">' + esc(demo.password) + '</span>' +
          '<button type="button" class="btn btn-ghost" data-action="fill-demo-admin" data-email="' + esc(demo.email) + '" data-password="' + esc(demo.password) + '">' + esc(t('useDemoAdmin')) + '</button></aside>' : '') +
      '</div>';
  }
  SIQ.actions['fill-demo-admin'] = function (el) {
    var f = document.querySelector('[data-form="signIn"]');
    if (!f) return;
    f.elements.login.value = el.getAttribute('data-email'); f.elements.password.value = el.getAttribute('data-password');
    f.querySelector('[type="submit"]').focus();
  };
  SIQ.forms.signIn = function (form) {
    var d = SIQ.formData(form);
    SIQ.busy(form, true);
    SIQ.api('signIn', { login: d.login, password: d.password }).then(function (r) {
      SIQ.busy(form, false);
      if (!r.ok) { SIQ.showErrors(form, r.error === 'bad_login' ? { error: 'bad_login', fields: { password: 'bad_login' } } : r); return; }
      SIQ.cache.me = r.data.user;
      SIQ.toast(t('welcome', { name: r.data.user.name.split(' ')[0] }));
      SIQ.go(safeNext(d.next) || (r.data.user.role === 'admin' ? '/admin' : '/account'));
    });
  };

  /* ---------- sign up ---------- */
  SIQ.views.signup = function (r) {
    if (SIQ.cache.me) { SIQ.go('/account'); return null; }
    var next = safeNext(r.query.next);
    return SIQ.banner({ art: 'account', title: t('signUpTitle'), sub: t('signUpSub'), crumbs: [{ href: '#/', label: t('home') }, { label: t('signUp') }] }) +
      '<div class="auth-wrap">' +
        '<form class="panel auth-card" data-form="signUp" novalidate>' +
          '<input type="hidden" name="next" value="' + esc(next || '') + '">' +
          SIQ.field({ name: 'name', label: t('fullName'), auto: 'name', required: true, max: 60 }) +
          SIQ.field({ name: 'phone', label: t('mobile'), type: 'tel', auto: 'tel', inputmode: 'tel', dir: 'ltr', placeholder: '05xxxxxxxx', required: true, max: 20 }) +
          SIQ.field({ name: 'email', label: t('emailOptional'), type: 'email', auto: 'email', dir: 'ltr', max: 120 }) +
          SIQ.field({ name: 'zone', label: t('districtOptional'), value: SIQ.state.zone, options: zoneOptions(true) }) +
          SIQ.field({ name: 'password', label: t('password'), type: 'password', auto: 'new-password', required: true, hint: t('passwordRules'), max: 128 }) +
          SIQ.field({ name: 'password2', label: t('confirmPassword'), type: 'password', auto: 'new-password', required: true, max: 128 }) +
          '<label class="check" data-field-wrap="terms"><input type="checkbox" name="terms">' + esc(t('terms')) + '</label>' +
          '<button type="submit" class="btn btn-primary btn-block">' + esc(t('signUp')) + '</button>' +
          '<div class="auth-switch">' + esc(t('haveAccount')) + ' <a href="#/signin' + (next ? '?next=' + encodeURIComponent(next) : '') + '">' + esc(t('signIn')) + '</a></div>' +
        '</form>' +
        '<aside class="panel perks"><h2 class="h16">' + esc(L({ ar: 'لماذا تنشئ حسابًا؟', en: 'Why create an account?' })) + '</h2>' +
          '<div class="info-line">' + icon('pin') + '<span>' + esc(L({ ar: 'نحفظ عنوانك ورقمك لتطلب بضغطة.', en: 'We save your address and number so you can order in one tap.' })) + '</span></div>' +
          '<div class="info-line">' + icon('list') + '<span>' + esc(L({ ar: 'تتابع حالة كل طلب وتعيد الطلب بسهولة.', en: 'Follow every order and reorder easily.' })) + '</span></div>' +
          '<div class="info-line">' + icon('chat') + '<span>' + esc(L({ ar: 'تتابع ردود الدعم على تذاكرك.', en: 'See support replies to your tickets.' })) + '</span></div>' +
          '<div class="info-line">' + icon('shield') + '<span>' + esc(L({ ar: 'كلمة المرور تُحفظ مشفّرة، ولا نشارك بياناتك.', en: 'Your password is stored hashed and we do not share your details.' })) + '</span></div>' +
        '</aside>' +
      '</div>';
  };
  SIQ.forms.signUp = function (form) {
    var d = SIQ.formData(form);
    SIQ.busy(form, true);
    SIQ.api('signUp', d).then(function (r) {
      SIQ.busy(form, false);
      if (!r.ok) { SIQ.showErrors(form, r); return; }
      SIQ.cache.me = r.data.user;
      if (r.data.user.zone) { SIQ.state.zone = r.data.user.zone; SIQ.save(); }
      SIQ.toast(t('welcome', { name: r.data.user.name.split(' ')[0] }));
      SIQ.go(safeNext(d.next) || '/account');
    });
  };

  SIQ.actions['toggle-pw'] = function (el) {
    var input = document.getElementById(el.getAttribute('aria-controls'));
    if (!input) return;
    var show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    el.setAttribute('aria-pressed', show ? 'true' : 'false');
    el.textContent = show ? t('hidePassword') : t('showPassword');
  };

  SIQ.actions['sign-out'] = function () {
    SIQ.api('signOut').then(function () {
      SIQ.cache.me = null;
      SIQ.resetCheckout();
      SIQ.toast(t('signedOut'));
      SIQ.go('/');
    });
  };

  /* ---------- account ---------- */
  function accountShell(tab, body) {
    var me = SIQ.cache.me;
    var tabs = [
      { id: '', key: 'tabProfile', icon: 'user' }, { id: 'orders', key: 'tabOrders', icon: 'list' },
      { id: 'tickets', key: 'tabTickets', icon: 'chat' }, { id: 'security', key: 'tabSecurity', icon: 'shield' }
    ];
    return SIQ.banner({ art: 'account', title: t('hello', { name: me.name.split(' ')[0] }), sub: t('memberSince') + ' ' + SIQ.fmtDate(me.createdAt) + ' · ' + me.phone, crumbs: [{ href: '#/', label: t('home') }, { label: t('account') }],
      actions: me.role === 'admin' ? '<div class="cta-row"><a class="btn btn-aqua" href="#/admin">' + icon('chart') + esc(t('admin')) + '</a></div>' : '' }) +
      '<div class="acct">' +
        '<nav class="acct-tabs" aria-label="' + esc(t('account')) + '">' + tabs.map(function (x) {
          return '<a href="#/account' + (x.id ? '/' + x.id : '') + '"' + (tab === x.id ? ' class="on" aria-current="page"' : '') + '>' + icon(x.icon) + esc(t(x.key)) + '</a>';
        }).join('') + '<button type="button" data-action="sign-out">' + icon('logout') + esc(t('signOut')) + '</button></nav>' +
        '<div class="acct-body">' + body + '</div>' +
      '</div>';
  }

  SIQ.views.account = function (r) {
    if (!SIQ.cache.me) { SIQ.go('/signin?next=' + encodeURIComponent('/' + r.parts.join('/'))); return null; }
    var tab = r.parts[1] || '';
    if (tab === 'orders') return SIQ.api('myOrders').then(function (res) { return accountShell(tab, ordersList(res.ok ? res.data : [])); });
    if (tab === 'tickets') return SIQ.api('myTickets').then(function (res) { return accountShell(tab, ticketsList(res.ok ? res.data : [])); });
    if (tab === 'security') return accountShell(tab, securityForm());
    return accountShell('', profileForm());
  };

  function profileForm() {
    var me = SIQ.cache.me;
    return '<form class="panel" data-form="profile" novalidate><h2 class="h16">' + esc(t('tabProfile')) + '</h2>' +
      '<div class="fields-2">' + SIQ.field({ name: 'name', label: t('fullName'), value: me.name, auto: 'name', required: true, max: 60 }) +
      SIQ.field({ name: 'phone', label: t('mobile'), value: me.phone, type: 'tel', auto: 'tel', dir: 'ltr', required: true, max: 20 }) + '</div>' +
      SIQ.field({ name: 'email', label: t('emailOptional'), value: me.email, type: 'email', auto: 'email', dir: 'ltr', max: 120 }) +
      '<h3 class="h15 mt8">' + esc(t('savedAddress')) + '</h3>' +
      SIQ.field({ name: 'zone', label: t('district'), value: me.zone, options: zoneOptions(true) }) +
      '<div class="fields-2">' + SIQ.field({ name: 'building', label: t('building'), value: me.building, auto: 'address-line1', max: 20 }) +
      SIQ.field({ name: 'floor', label: t('floor'), value: me.floor, inputmode: 'numeric', max: 10 }) + '</div>' +
      '<label class="check"><input type="checkbox" name="elevator"' + (me.elevator !== false ? ' checked' : '') + '>' + esc(t('elevator')) + '</label>' +
      '<div><button type="submit" class="btn btn-primary">' + esc(t('save')) + '</button></div></form>';
  }
  SIQ.forms.profile = function (form) {
    var d = SIQ.formData(form);
    SIQ.busy(form, true);
    SIQ.api('updateProfile', d).then(function (r) {
      SIQ.busy(form, false);
      if (!r.ok) { SIQ.showErrors(form, r); return; }
      SIQ.cache.me = r.data;
      if (r.data.zone) { SIQ.state.zone = r.data.zone; SIQ.save(); }
      SIQ.resetCheckout();
      SIQ.toast(t('saved'));
      SIQ.render({ keepScroll: true });
    });
  };

  function ordersList(orders) {
    if (!orders.length) return SIQ.empty('list', t('noOrders'), '', '<a class="btn btn-primary" href="#/">' + esc(t('shopNow')) + '</a>');
    return '<div class="stack12">' + orders.map(function (o) {
      return '<article class="panel order-card"><div class="row-between"><b dir="ltr">' + esc(o.no) + '</b>' + SIQ.statusPill(o.status) + '</div>' +
        '<span class="small muted">' + esc(SIQ.fmtDateTime(o.createdAt)) + ' · ' + esc(SIQ.slotText(o)) + '</span><span class="small">' + esc(SIQ.recipientText(o)) + '</span>' +
        '<div class="row-between"><span>' + o.cartons + ' ' + esc(t('cartons')) + '</span><b>' + esc(SIQ.amount(o.total)) + '</b></div>' +
        '<div class="cta-row"><a class="btn btn-ghost" href="#/order/' + encodeURIComponent(o.no) + '">' + esc(t('details')) + '</a><button type="button" class="btn btn-primary" data-action="reorder" data-no="' + esc(o.no) + '">' + esc(t('reorder')) + '</button></div></article>';
    }).join('') + '</div>';
  }

  function ticketsList(tickets) {
    var head = '<div class="row-between"><h2 class="h16">' + esc(t('myTickets')) + '</h2><a class="btn btn-primary" href="#/support#ticket">' + esc(t('ticketTitle')) + '</a></div>';
    if (!tickets.length) return head + SIQ.empty('chat', t('noTickets'), '', '');
    return head + '<div class="stack12">' + tickets.map(function (tk) {
      return '<a class="panel ticket-row" href="#/support/ticket/' + encodeURIComponent(tk.id) + '"><div class="row-between"><b>' + esc(tk.subject) + '</b>' + SIQ.ticketPill(tk.status) + '</div>' +
        '<span class="small muted"><span dir="ltr">' + esc(tk.id) + '</span> · ' + esc(t('cat_' + tk.category)) + ' · ' + esc(SIQ.fmtDateTime(tk.updatedAt)) + '</span></a>';
    }).join('') + '</div>';
  }

  function securityForm() {
    return '<form class="panel" data-form="password" novalidate><h2 class="h16">' + esc(t('changePassword')) + '</h2>' +
      SIQ.field({ name: 'current', label: t('currentPassword'), type: 'password', auto: 'current-password', required: true, max: 128 }) +
      SIQ.field({ name: 'next', label: t('newPassword'), type: 'password', auto: 'new-password', required: true, hint: t('passwordRules'), max: 128 }) +
      SIQ.field({ name: 'next2', label: t('confirmNewPassword'), type: 'password', auto: 'new-password', required: true, max: 128 }) +
      '<div><button type="submit" class="btn btn-primary">' + esc(t('changePassword')) + '</button></div></form>';
  }
  SIQ.forms.password = function (form) {
    var d = SIQ.formData(form);
    SIQ.busy(form, true);
    SIQ.api('changePassword', d).then(function (r) {
      SIQ.busy(form, false);
      if (!r.ok) { SIQ.showErrors(form, r); return; }
      form.reset();
      SIQ.clearErrors(form);
      form.insertAdjacentHTML('afterbegin', '<div class="alert alert-ok form-alert" role="status">' + esc(t('passwordChanged')) + '</div>');
    });
  };
})();
