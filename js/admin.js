/* Siqaiah (سقاية) — admin panel: overview, orders, customers, products, districts, support tickets, settings. */
(function () {
  'use strict';
  var SIQ = window.SIQ, t = SIQ.t, L = SIQ.L, esc = SIQ.esc, icon = SIQ.icon, money = SIQ.money;
  var filter = { status: 'open', zone: '', q: '' };
  var ticketFilter = 'open';

  var SECTIONS = [
    { id: '', key: 'a_dash', icon: 'chart' }, { id: 'orders', key: 'a_orders', icon: 'list' }, { id: 'customers', key: 'a_customers', icon: 'users' },
    { id: 'products', key: 'a_products', icon: 'box' }, { id: 'zones', key: 'a_zones', icon: 'map' }, { id: 'tickets', key: 'a_tickets', icon: 'chat' },
    { id: 'settings', key: 'a_settings', icon: 'settings' }
  ];

  function shell(section, title, body, actions) {
    return SIQ.banner({ art: 'admin', size: 'xs', title: t('adminTitle'), sub: SIQ.cache.me.name + ' · ' + (window.SiqAPI.mode() === 'server' ? t('modeServer') : t('modeLocal')), crumbs: [{ href: '#/', label: t('home') }, { label: t('admin') }] }) +
      '<div class="admin">' +
        '<nav class="admin-nav" aria-label="' + esc(t('adminTitle')) + '">' + SECTIONS.map(function (s) {
          var on = section === s.id;
          return '<a href="#/admin' + (s.id ? '/' + s.id : '') + '"' + (on ? ' class="on" aria-current="page"' : '') + '>' + icon(s.icon) + esc(t(s.key)) + '</a>';
        }).join('') + '</nav>' +
        '<div class="admin-body"><div class="admin-head"><h2>' + esc(title) + '</h2><div class="admin-actions">' + (actions || '') + '</div></div>' + body + '</div>' +
      '</div>';
  }

  SIQ.views.admin = function (r) {
    var me = SIQ.cache.me;
    if (!me) { SIQ.go('/signin?next=' + encodeURIComponent('/' + r.parts.join('/'))); return null; }
    if (me.role !== 'admin') {
      return SIQ.banner({ art: 'admin', title: t('admin'), crumbs: [{ href: '#/', label: t('home') }, { label: t('admin') }] }) +
        SIQ.empty('shield', t('adminsOnly'), '', '<a class="btn btn-primary" href="#/">' + esc(t('home')) + '</a>');
    }
    var s = r.parts[1] || '';
    if (s === 'orders') return orders();
    if (s === 'order') return orderDetail(decodeURIComponent(r.parts[2] || ''));
    if (s === 'customers') return customers(r.query.q || '');
    if (s === 'products') return products();
    if (s === 'zones') return zones();
    if (s === 'tickets') return tickets();
    if (s === 'ticket') return ticketDetail(decodeURIComponent(r.parts[2] || ''));
    if (s === 'settings') return settings();
    return dashboard();
  };

  function fail(section, res) { return shell(section, t(SECTIONS.filter(function (x) { return x.id === section; })[0].key), '<div class="alert alert-warn">' + esc(SIQ.errText(res.error)) + '</div>'); }
  function zoneName(id) { var z = SIQ.zone(id); return z ? L(z) : id; }

  /* ---------- overview ---------- */
  function bars(items, fmt) {
    var max = Math.max.apply(null, items.map(function (i) { return i.v; }).concat([1]));
    return '<div class="bars">' + items.map(function (i) {
      return '<div class="bar-row"><span>' + esc(i.k) + '</span><div class="track"><span style="width:' + Math.round(i.v / max * 100) + '%"></span></div><b>' + esc(fmt ? fmt(i.v) : i.v) + '</b></div>';
    }).join('') + '</div>';
  }
  function dashboard() {
    return SIQ.api('adminStats').then(function (r) {
      if (!r.ok) return fail('', r);
      var s = r.data, c = SIQ.cache.catalog;
      function kpi(label, value, ic, href) { return '<a class="kpi" href="' + (href || '#/admin/orders') + '">' + icon(ic) + '<span>' + esc(label) + '</span><b>' + esc(value) + '</b></a>'; }
      var maxDay = Math.max.apply(null, s.days.map(function (d) { return d.revenue; }).concat([1]));
      var chart = '<div class="col-chart" role="img" aria-label="' + esc(t('last14')) + '">' + s.days.map(function (d) {
        var h = Math.round(d.revenue / maxDay * 100);
        var label = new Intl.DateTimeFormat(SIQ.state.lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { day: 'numeric', month: 'numeric', timeZone: 'UTC' }).format(new Date(d.day + 'T12:00:00Z'));
        return '<div class="col" title="' + esc(label + ': ' + SIQ.amount(d.revenue) + ' · ' + d.orders) + '"><span class="col-val">' + (d.revenue ? Math.round(d.revenue) : '') + '</span><span class="col-bar" style="height:' + Math.max(h, d.revenue ? 4 : 1) + '%"></span><span class="col-lbl">' + esc(label) + '</span></div>';
      }).join('') + '</div>';
      var zoneItems = c.zones.filter(function (z) { return z.live || s.byZone[z.id]; }).map(function (z) { return { k: L(z), v: s.byZone[z.id] || 0 }; });
      var slotItems = c.slots.map(function (x) { return { k: L(x), v: s.bySlot[x.id] || 0 }; });
      var prodItems = Object.keys(s.byProduct).map(function (id) { var p = SIQ.product(id); return { k: p ? L(SIQ.brand(p)) + ' · ' + L(p.pack) : id, v: s.byProduct[id] }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 6);
      var statusChips = window.SiqCore.STATUSES.map(function (st) { return '<a class="stat-chip st-' + st + '" href="#/admin/orders" data-action="admin-filter-status" data-status="' + st + '"><b>' + (s.byStatus[st] || 0) + '</b>' + esc(t('st_' + st)) + '</a>'; }).join('');
      var body = '<div class="kpis">' +
          kpi(t('kpiToday'), s.todayOrders, 'clock') + kpi(t('kpiOpen'), s.open, 'truck') +
          kpi(t('kpiRevenue'), Math.round(s.revenue).toLocaleString('en-US') + ' ' + SIQ.cur(), 'chart') + kpi(t('kpiAov'), SIQ.amount(s.aov), 'tag') +
          kpi(t('kpiCartons'), s.cartons.toLocaleString('en-US'), 'box') + kpi(t('kpiCustomers'), s.customers, 'users', '#/admin/customers') +
          kpi(t('kpiTickets'), s.openTickets, 'chat', '#/admin/tickets') + kpi(t('kpiWaitlist'), s.waitlist, 'map', '#/admin/zones') +
        '</div>' +
        (s.orders ? '' : '<div class="alert alert-ok row-between wrap"><span>' + esc(t('noOrdersYet')) + '</span><button type="button" class="btn btn-navy" data-action="admin-samples">' + esc(t('loadSamples')) + '</button></div>') +
        '<section class="panel"><h3 class="h16">' + esc(t('last14')) + ' (' + esc(SIQ.cur()) + ')</h3>' + chart + '</section>' +
        '<section class="panel"><h3 class="h16">' + esc(t('byStatus')) + '</h3><div class="stat-chips">' + statusChips + '</div></section>' +
        '<div class="grid-2">' +
          '<section class="panel"><h3 class="h16">' + esc(t('byDistrict')) + '</h3>' + bars(zoneItems) + '</section>' +
          '<section class="panel"><h3 class="h16">' + esc(t('bySlot')) + '</h3>' + bars(slotItems) + '</section>' +
        '</div>' +
        '<section class="panel"><h3 class="h16">' + esc(t('topProducts')) + '</h3>' + (prodItems.length ? bars(prodItems) : '<p class="muted m0">—</p>') + '</section>' +
        '<section class="panel"><div class="row-between"><h3 class="h16">' + esc(t('recentOrders')) + '</h3><a href="#/admin/orders">' + esc(t('seeAll')) + '</a></div>' +
          (s.recent.length ? '<div class="table-wrap"><table><thead><tr><th>' + esc(t('orderNo')) + '</th><th>' + esc(t('date')) + '</th><th>' + esc(t('customer')) + '</th><th>' + esc(t('district')) + '</th><th>' + esc(t('total')) + '</th><th>' + esc(t('status')) + '</th></tr></thead><tbody>' +
            s.recent.map(function (o) {
              return '<tr><td dir="ltr"><a href="#/admin/order/' + encodeURIComponent(o.no) + '">' + esc(o.no) + '</a></td><td>' + esc(SIQ.fmtDateTime(o.createdAt)) + '</td><td>' + esc(o.customer.name) + '</td><td>' + esc(zoneName(o.zone)) + '</td><td>' + esc(money(o.total)) + '</td><td>' + SIQ.statusPill(o.status) + '</td></tr>';
            }).join('') + '</tbody></table></div>' : '<p class="muted m0">—</p>') +
        '</section>';
      return shell('', t('a_dash'), body, '<button type="button" class="btn btn-ghost" data-action="admin-refresh">' + esc(t('refresh')) + '</button>' + (s.orders ? '' : ''));
    });
  }
  SIQ.actions['admin-samples'] = function (el) {
    el.disabled = true;
    SIQ.api('adminSeedSamples').then(function (r) {
      if (r.ok) SIQ.toast(t('samplesLoaded', { n: r.data.orders })); else SIQ.toast(SIQ.errText(r.error), 'bad');
      SIQ.render({ keepScroll: true });
    });
  };
  SIQ.actions['admin-refresh'] = function () { SIQ.loadCatalog().then(function () { SIQ.render({ keepScroll: true }); }); };
  SIQ.actions['admin-filter-status'] = function (el, ev) { ev.preventDefault(); filter.status = el.getAttribute('data-status'); SIQ.go('/admin/orders'); };

  /* ---------- orders ---------- */
  function orders() {
    return SIQ.api('adminOrders', filter).then(function (r) {
      if (!r.ok) return fail('orders', r);
      var list = r.data, c = SIQ.cache.catalog;
      SIQ.lastAdminOrders = list;
      var chips = ['open', ''].concat(window.SiqCore.STATUSES).map(function (st) {
        var label = st === '' ? t('all') : st === 'open' ? t('openOnly') : t('st_' + st);
        return '<button type="button" class="chip' + (filter.status === st ? ' on' : '') + '" aria-pressed="' + (filter.status === st) + '" data-action="orders-status" data-status="' + st + '">' + esc(label) + '</button>';
      }).join('');
      var tools = '<form class="filters" data-form="orderFilter" role="search">' +
        '<div class="chips" role="group" aria-label="' + esc(t('status')) + '">' + chips + '</div>' +
        '<div class="filter-row"><label class="visually-hidden" for="of-zone">' + esc(t('district')) + '</label><select id="of-zone" name="zone" data-action-change="orders-zone"><option value="">' + esc(t('allZones')) + '</option>' +
          c.zones.map(function (z) { return '<option value="' + esc(z.id) + '"' + (filter.zone === z.id ? ' selected' : '') + '>' + esc(L(z)) + '</option>'; }).join('') + '</select>' +
        '<label class="visually-hidden" for="of-q">' + esc(t('searchOrders')) + '</label><input id="of-q" name="q" type="search" value="' + esc(filter.q) + '" placeholder="' + esc(t('searchOrders')) + '">' +
        '<button type="submit" class="btn btn-ghost">' + icon('search') + '<span class="visually-hidden">' + esc(t('searchOrders')) + '</span></button></div></form>';
      var table = list.length ? '<div class="table-wrap"><table class="stack"><thead><tr><th>' + esc(t('orderNo')) + '</th><th>' + esc(t('date')) + '</th><th>' + esc(t('customer')) + '</th><th>' + esc(t('district')) + '</th><th>' + esc(t('eta')) + '</th><th>' + esc(t('cartons')) + '</th><th>' + esc(t('total')) + '</th><th>' + esc(t('status')) + '</th></tr></thead><tbody>' +
        list.map(function (o) {
          return '<tr><td class="c-no" dir="ltr"><a href="#/admin/order/' + encodeURIComponent(o.no) + '">' + esc(o.no) + '</a></td><td class="c-date">' + esc(SIQ.fmtDateTime(o.createdAt)) + '</td>' +
            '<td class="c-cust">' + esc(o.customer.name) + '<br><small dir="ltr">' + esc(o.phone) + '</small></td><td class="c-zone">' + esc(zoneName(o.zone)) + (o.recipient === 'mosque' ? ' · ' + icon('mosque', 'inline-ic') : '') + '</td>' +
            '<td class="c-slot">' + esc(SIQ.slotText(o)) + '</td><td class="c-ctn">' + o.cartons + ' <span class="m-only">' + esc(t('cartons')) + '</span></td><td class="c-total">' + esc(SIQ.amount(o.total)) + '</td>' +
            '<td class="c-status"><label class="visually-hidden" for="st-' + esc(o.no) + '">' + esc(t('status')) + '</label><select id="st-' + esc(o.no) + '" class="st-select st-' + esc(o.status) + '" data-order-status="' + esc(o.no) + '">' +
              window.SiqCore.STATUSES.map(function (st) { return '<option value="' + st + '"' + (o.status === st ? ' selected' : '') + '>' + esc(t('st_' + st)) + '</option>'; }).join('') + '</select></td></tr>';
        }).join('') + '</tbody></table></div>' : SIQ.empty('list', t('noOrders'), '', '');
      return shell('orders', t('a_orders') + ' (' + list.length + ')', tools + table,
        '<button type="button" class="btn btn-ghost" data-action="orders-csv"' + (list.length ? '' : ' disabled') + '>' + icon('download') + esc(t('exportCsv')) + '</button><button type="button" class="btn btn-ghost" data-action="admin-refresh">' + esc(t('refresh')) + '</button>');
    });
  }
  SIQ.actions['orders-status'] = function (el) { filter.status = el.getAttribute('data-status'); SIQ.render({ keepScroll: true }); };
  SIQ.forms.orderFilter = function (form) { var d = SIQ.formData(form); filter.zone = d.zone || ''; filter.q = d.q || ''; SIQ.render({ keepScroll: true }); };
  document.addEventListener('change', function (ev) {
    var el = ev.target;
    if (el.getAttribute && el.getAttribute('data-action-change') === 'orders-zone') { filter.zone = el.value; SIQ.render({ keepScroll: true }); return; }
    if (el.hasAttribute && el.hasAttribute('data-order-status')) {
      var no = el.getAttribute('data-order-status');
      el.disabled = true;
      SIQ.api('adminUpdateOrder', { no: no, status: el.value }).then(function (r) {
        el.disabled = false;
        if (!r.ok) { SIQ.toast(SIQ.errText(r.error), 'bad'); SIQ.render({ keepScroll: true }); return; }
        el.className = 'st-select st-' + r.data.status;
        SIQ.toast(no + ' · ' + t('st_' + r.data.status));
      });
    }
  });

  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // keep spreadsheet apps from running cell text as a formula
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  SIQ.actions['orders-csv'] = function () {
    var list = SIQ.lastAdminOrders || [];
    var head = ['order_no', 'created_at', 'customer', 'customer_phone', 'delivery_phone', 'district', 'recipient', 'building', 'floor', 'mosque', 'delivery_date', 'slot', 'items', 'cartons', 'subtotal', 'delivery_fee', 'total', 'vat', 'payment', 'status', 'driver'];
    var rows = list.map(function (o) {
      var s = SIQ.slotById(o.slotId);
      return [o.no, o.createdAt, o.customer.name, o.customer.phone, o.phone, zoneName(o.zone), o.recipient, o.building, o.floor, o.mosque, o.slotDate.slice(0, 10), s ? s.en : o.slotId,
        o.lines.map(function (l) { return l.id + ' x' + l.qty + (l.free ? '+' + l.free : ''); }).join(' | '), o.cartons, o.subtotal, o.fee, o.total, o.vat, o.pay, o.status, o.driver];
    });
    var csv = '﻿' + [head].concat(rows).map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
    SIQ.download('siqaiah-orders-' + new Date().toISOString().slice(0, 10) + '.csv', csv, 'text/csv;charset=utf-8');
  };

  function orderDetail(no) {
    return SIQ.api('adminOrder', { no: no }).then(function (r) {
      if (!r.ok) return fail('orders', r);
      var o = r.data;
      var form = '<form class="panel" data-form="adminOrder" novalidate><input type="hidden" name="no" value="' + esc(o.no) + '"><h3 class="h16">' + esc(t('saveChanges')) + '</h3>' +
        SIQ.field({ name: 'status', label: t('status'), value: o.status, options: window.SiqCore.STATUSES.map(function (st) { return { v: st, l: t('st_' + st) }; }) }) +
        SIQ.field({ name: 'driver', label: t('driver'), value: o.driver, max: 60 }) +
        SIQ.field({ name: 'note', label: t('internalNote'), value: o.note, type: 'textarea', rows: 3, max: 500 }) +
        '<div><button type="submit" class="btn btn-primary">' + esc(t('saveChanges')) + '</button></div></form>';
      var customer = '<section class="panel"><h3 class="h16">' + esc(t('customer')) + '</h3><dl class="kv"><dt>' + esc(t('fullName')) + '</dt><dd>' + esc(o.customer.name) + '</dd>' +
        '<dt>' + esc(t('mobile')) + '</dt><dd dir="ltr" class="ta-start"><a href="tel:' + esc(o.customer.phone) + '">' + esc(o.customer.phone) + '</a></dd>' +
        (o.customerEmail ? '<dt>' + esc(t('email')) + '</dt><dd dir="ltr" class="ta-start">' + esc(o.customerEmail) + '</dd>' : '') +
        '<dt>' + esc(t('ordersCount')) + '</dt><dd>' + o.customerOrders + '</dd>' +
        (o.notes ? '<dt>' + esc(t('notes')) + '</dt><dd>' + esc(o.notes) + '</dd>' : '') + '</dl></section>';
      var hist = '<section class="panel"><h3 class="h16">' + esc(t('history')) + '</h3><ol class="history">' + o.history.slice().reverse().map(function (h) {
        return '<li>' + SIQ.statusPill(h.status) + '<span class="small muted">' + esc(SIQ.fmtDateTime(h.at)) + ' · ' + esc(h.by) + '</span></li>';
      }).join('') + '</ol></section>';
      return shell('orders', t('orderNo') + ' ' + o.no, SIQ.orderDetail(o, false) + '<div class="grid-2">' + form + '<div class="stack16">' + customer + hist + '</div></div>',
        '<a class="btn btn-ghost" href="#/admin/orders">' + icon('back', 'flip') + esc(t('a_orders')) + '</a>');
    });
  }
  SIQ.forms.adminOrder = function (form) {
    var d = SIQ.formData(form);
    SIQ.busy(form, true);
    SIQ.api('adminUpdateOrder', d).then(function (r) {
      SIQ.busy(form, false);
      if (!r.ok) { SIQ.showErrors(form, r); return; }
      SIQ.toast(t('saved'));
      SIQ.render({ keepScroll: true });
    });
  };

  /* ---------- customers ---------- */
  function customers(q) {
    return SIQ.api('adminCustomers', { q: q }).then(function (r) {
      if (!r.ok) return fail('customers', r);
      var me = SIQ.cache.me;
      var tools = '<form class="filters" data-form="customerSearch" role="search"><div class="filter-row"><label class="visually-hidden" for="cs-q">' + esc(t('searchOrders')) + '</label><input id="cs-q" name="q" type="search" value="' + esc(q) + '" placeholder="' + esc(L({ ar: 'الاسم أو الجوال أو البريد', en: 'Name, mobile or email' })) + '"><button type="submit" class="btn btn-ghost">' + icon('search') + '<span class="visually-hidden">' + esc(t('search')) + '</span></button></div></form>';
      var table = r.data.length ? '<div class="table-wrap"><table><thead><tr><th>' + esc(t('fullName')) + '</th><th>' + esc(t('mobile')) + '</th><th>' + esc(t('district')) + '</th><th>' + esc(t('ordersCount')) + '</th><th>' + esc(t('spend')) + '</th><th>' + esc(t('joined')) + '</th><th>' + esc(t('role')) + '</th><th>' + esc(t('status')) + '</th><th></th></tr></thead><tbody>' +
        r.data.map(function (c) {
          var self = c.id === me.id;
          return '<tr><td><b>' + esc(c.name) + '</b>' + (c.email ? '<br><small dir="ltr">' + esc(c.email) + '</small>' : '') + '</td><td dir="ltr">' + esc(c.phone) + '</td><td>' + esc(c.zone ? zoneName(c.zone) : '—') + '</td>' +
            '<td>' + c.orders + '</td><td>' + esc(money(c.spend)) + '</td><td>' + esc(SIQ.fmtDate(c.createdAt)) + '</td>' +
            '<td><span class="status ' + (c.role === 'admin' ? 'st-out' : 'st-confirmed') + '">' + esc(t('r_' + c.role)) + '</span></td>' +
            '<td><span class="status ' + (c.active ? 'st-delivered' : 'st-cancelled') + '">' + esc(c.active ? t('activeLabel') : t('blockedLabel')) + '</span></td>' +
            '<td class="row-actions">' + (self ? '' :
              '<button type="button" class="btn-sm" data-action="cust-active" data-id="' + esc(c.id) + '" data-v="' + (!c.active) + '">' + esc(c.active ? t('block') : t('unblock')) + '</button>' +
              '<button type="button" class="btn-sm" data-action="cust-role" data-id="' + esc(c.id) + '" data-v="' + (c.role === 'admin' ? 'customer' : 'admin') + '">' + esc(c.role === 'admin' ? t('makeCustomer') : t('makeAdmin')) + '</button>') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : SIQ.empty('users', t('noResults'), '', '');
      return shell('customers', t('a_customers') + ' (' + r.data.length + ')', tools + table);
    });
  }
  SIQ.forms.customerSearch = function (form) { SIQ.go('/admin/customers' + (form.elements.q.value ? '?q=' + encodeURIComponent(form.elements.q.value) : '')); };
  function updateCustomer(payload) {
    SIQ.api('adminUpdateCustomer', payload).then(function (r) {
      SIQ.toast(r.ok ? t('saved') : SIQ.errText(r.error), r.ok ? '' : 'bad');
      SIQ.render({ keepScroll: true });
    });
  }
  SIQ.actions['cust-active'] = function (el) { updateCustomer({ id: el.getAttribute('data-id'), active: el.getAttribute('data-v') === 'true' }); };
  SIQ.actions['cust-role'] = function (el) { updateCustomer({ id: el.getAttribute('data-id'), role: el.getAttribute('data-v') }); };

  /* ---------- products ---------- */
  function products() {
    return SIQ.api('adminProducts').then(function (r) {
      if (!r.ok) return fail('products', r);
      var body = '<p class="small muted m0">' + esc(t('imageHint')) + '</p><div class="admin-products">' + r.data.map(function (p) {
        return '<form class="panel prod-admin' + (p.active ? '' : ' is-hidden') + '" data-form="adminProduct" novalidate><input type="hidden" name="id" value="' + esc(p.id) + '">' +
          '<div class="prod-head">' + SIQ.productImg(p, 'prod-thumb') + '<div><b>' + esc(L(p.name)) + '</b><span class="small muted" dir="ltr">' + esc(p.id) + '</span><span class="small muted">' + esc(L(p.pack)) + '</span></div></div>' +
          '<div class="fields-2">' + SIQ.field({ name: 'price', label: t('price') + ' (' + SIQ.cur() + ')', value: money(p.price), inputmode: 'decimal', dir: 'ltr', idPrefix: p.id + '-', max: 10 }) +
          '<label class="check switch" data-field-wrap="active"><input type="checkbox" name="active"' + (p.active ? ' checked' : '') + '>' + esc(t('available')) + '</label></div>' +
          SIQ.field({ name: 'image', label: t('image'), value: p.image, dir: 'ltr', idPrefix: p.id + '-', max: 200 }) +
          '<div><button type="submit" class="btn btn-primary">' + esc(t('save')) + '</button></div></form>';
      }).join('') + '</div>';
      return shell('products', t('a_products') + ' (' + r.data.length + ')', body);
    });
  }
  SIQ.forms.adminProduct = function (form) {
    var d = SIQ.formData(form);
    SIQ.busy(form, true);
    SIQ.api('adminUpdateProduct', d).then(function (r) {
      SIQ.busy(form, false);
      if (!r.ok) { SIQ.showErrors(form, r); return; }
      SIQ.clearErrors(form);
      form.classList.toggle('is-hidden', !r.data.active);
      var img = form.querySelector('img');
      if (img && img.getAttribute('src') !== r.data.image) img.src = r.data.image;
      SIQ.toast(t('saved'));
      SIQ.loadCatalog();
    });
  };

  /* ---------- districts ---------- */
  function zones() {
    return Promise.all([SIQ.api('adminZones'), SIQ.api('adminWaitlist')]).then(function (rs) {
      if (!rs[0].ok) return fail('zones', rs[0]);
      var c = SIQ.cache.catalog, list = rs[0].data, wl = rs[1].ok ? rs[1].data : [];
      var body = '<p class="small muted m0">' + esc(t('zonesNote')) + '</p>' + Object.keys(c.cities).map(function (city) {
        return '<section class="panel"><h3 class="h16">' + esc(L(c.cities[city])) + '</h3><div class="zone-admin">' + list.filter(function (z) { return z.city === city; }).map(function (z) {
          return '<div class="zone-row"><div><b>' + esc(L(z)) + '</b><span class="small muted">' + esc(t('phaseShort')) + ' ' + z.phase + ' · ' + esc(L(z.opens)) + ' · ' + z.orders + ' ' + esc(t('ordersCount')) + ' · ' + z.waitlist + ' ' + esc(t('waitlistCount')) + '</span></div>' +
            '<label class="switch"><input type="checkbox" data-zone-live="' + esc(z.id) + '"' + (z.live ? ' checked' : '') + '><span>' + esc(t('liveToggle')) + '</span></label></div>';
        }).join('') + '</div></section>';
      }).join('') +
        '<section class="panel"><h3 class="h16">' + esc(t('kpiWaitlist')) + ' (' + wl.length + ')</h3>' + (wl.length ? '<div class="table-wrap"><table><thead><tr><th>' + esc(t('district')) + '</th><th>' + esc(t('mobile')) + '</th><th>' + esc(t('date')) + '</th></tr></thead><tbody>' +
          wl.map(function (w) { return '<tr><td>' + esc(zoneName(w.zone)) + '</td><td dir="ltr">' + esc(w.phone) + '</td><td>' + esc(SIQ.fmtDateTime(w.at)) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="muted m0">—</p>') + '</section>';
      return shell('zones', t('a_zones'), body);
    });
  }
  document.addEventListener('change', function (ev) {
    var el = ev.target;
    if (!el.hasAttribute || !el.hasAttribute('data-zone-live')) return;
    SIQ.api('adminUpdateZone', { id: el.getAttribute('data-zone-live'), live: el.checked }).then(function (r) {
      if (!r.ok) { SIQ.toast(SIQ.errText(r.error), 'bad'); el.checked = !el.checked; return; }
      SIQ.toast(t('saved'));
      SIQ.loadCatalog().then(function () { SIQ.renderChrome('admin'); });
    });
  });

  /* ---------- support tickets ---------- */
  function tickets() {
    return SIQ.api('adminTickets', { status: ticketFilter === 'all' ? '' : ticketFilter }).then(function (r) {
      if (!r.ok) return fail('tickets', r);
      var chips = [['open', 'ticketsOpen'], ['answered', 'ticketsAnswered'], ['closed', 'ticketsClosed'], ['all', 'all']].map(function (x) {
        return '<button type="button" class="chip' + (ticketFilter === x[0] ? ' on' : '') + '" aria-pressed="' + (ticketFilter === x[0]) + '" data-action="tickets-filter" data-v="' + x[0] + '">' + esc(t(x[1])) + '</button>';
      }).join('');
      var list = r.data.length ? '<div class="stack12">' + r.data.map(function (tk) {
        var last = tk.messages[tk.messages.length - 1];
        return '<a class="panel ticket-row" href="#/admin/ticket/' + encodeURIComponent(tk.id) + '"><div class="row-between"><b>' + esc(tk.subject) + '</b>' + SIQ.ticketPill(tk.status) + '</div>' +
          '<span class="small muted"><span dir="ltr">' + esc(tk.id) + '</span> · ' + esc(tk.name) + ' · <span dir="ltr">' + esc(tk.phone) + '</span> · ' + esc(t('cat_' + tk.category)) + (tk.orderNo ? ' · <span dir="ltr">' + esc(tk.orderNo) + '</span>' : '') + ' · ' + esc(SIQ.fmtDateTime(tk.updatedAt)) + '</span>' +
          '<span class="small clamp">' + esc(last.text) + '</span></a>';
      }).join('') + '</div>' : SIQ.empty('chat', t('noTickets'), '', '');
      return shell('tickets', t('a_tickets'), '<div class="chips" role="group" aria-label="' + esc(t('status')) + '">' + chips + '</div>' + list);
    });
  }
  SIQ.actions['tickets-filter'] = function (el) { ticketFilter = el.getAttribute('data-v'); SIQ.render({ keepScroll: true }); };

  function ticketDetail(id) {
    return SIQ.api('adminTicket', { id: id }).then(function (r) {
      if (!r.ok) return fail('tickets', r);
      var tk = r.data;
      var info = '<dl class="kv"><dt>' + esc(t('customer')) + '</dt><dd>' + esc(tk.name) + '</dd><dt>' + esc(t('mobile')) + '</dt><dd dir="ltr" class="ta-start"><a href="tel:' + esc(tk.phone) + '">' + esc(tk.phone) + '</a></dd>' +
        (tk.email ? '<dt>' + esc(t('email')) + '</dt><dd dir="ltr" class="ta-start">' + esc(tk.email) + '</dd>' : '') +
        '<dt>' + esc(t('category')) + '</dt><dd>' + esc(t('cat_' + tk.category)) + '</dd>' +
        (tk.orderNo ? '<dt>' + esc(t('orderNo')) + '</dt><dd dir="ltr" class="ta-start"><a href="#/admin/order/' + encodeURIComponent(tk.orderNo) + '">' + esc(tk.orderNo) + '</a></dd>' : '') +
        '<dt>' + esc(t('date')) + '</dt><dd>' + esc(SIQ.fmtDateTime(tk.createdAt)) + '</dd></dl>';
      var form = '<form data-form="adminTicketReply" novalidate><input type="hidden" name="id" value="' + esc(tk.id) + '">' +
        SIQ.field({ name: 'message', label: t('reply'), type: 'textarea', rows: 4, max: 2000 }) +
        '<div class="cta-row"><button type="submit" class="btn btn-primary" name="mode" value="reply">' + esc(t('sendReply')) + '</button>' +
        '<button type="submit" class="btn btn-navy" name="mode" value="close">' + esc(t('replyAndClose')) + '</button>' +
        (tk.status === 'closed' ? '<button type="button" class="btn btn-ghost" data-action="ticket-status" data-id="' + esc(tk.id) + '" data-v="open">' + esc(t('reopenTicket')) + '</button>'
          : '<button type="button" class="btn btn-ghost" data-action="ticket-status" data-id="' + esc(tk.id) + '" data-v="closed">' + esc(t('closeTicket')) + '</button>') + '</div></form>';
      return shell('tickets', tk.subject, '<div class="grid-2 wide-first"><section class="panel"><div class="row-between"><span class="small muted" dir="ltr">' + esc(tk.id) + '</span>' + SIQ.ticketPill(tk.status) + '</div>' + SIQ.thread(tk, true) + form + '</section><section class="panel">' + info + '</section></div>',
        '<a class="btn btn-ghost" href="#/admin/tickets">' + icon('back', 'flip') + esc(t('a_tickets')) + '</a>');
    });
  }
  SIQ.forms.adminTicketReply = function (form, submitter) {
    var d = SIQ.formData(form);
    var payload = { id: d.id, message: d.message };
    if (submitter && submitter.value === 'close') payload.status = 'closed';
    SIQ.busy(form, true);
    SIQ.api('adminReplyTicket', payload).then(function (r) {
      SIQ.busy(form, false);
      if (!r.ok) { SIQ.showErrors(form, r); return; }
      SIQ.toast(t('saved'));
      SIQ.render({ keepScroll: true });
    });
  };
  SIQ.actions['ticket-status'] = function (el) {
    SIQ.api('adminReplyTicket', { id: el.getAttribute('data-id'), status: el.getAttribute('data-v') }).then(function (r) {
      SIQ.toast(r.ok ? t('saved') : SIQ.errText(r.error), r.ok ? '' : 'bad');
      SIQ.render({ keepScroll: true });
    });
  };

  /* ---------- settings ---------- */
  function settings() {
    return SIQ.api('adminSettings').then(function (r) {
      if (!r.ok) return fail('settings', r);
      var s = r.data;
      var body = '<form class="panel" data-form="adminSettings" novalidate><h3 class="h16">' + esc(t('storeContact')) + '</h3>' +
          '<div class="fields-2">' + SIQ.field({ name: 'phone', label: t('storePhone'), value: s.phone, dir: 'ltr', max: 20 }) + SIQ.field({ name: 'whatsapp', label: t('whatsapp'), value: s.whatsapp, dir: 'ltr', inputmode: 'numeric', max: 20 }) + '</div>' +
          SIQ.field({ name: 'email', label: t('storeEmail'), value: s.email, type: 'email', dir: 'ltr', max: 120 }) +
          '<div class="fields-2">' + SIQ.field({ name: 'hoursAr', label: t('hoursAr'), value: s.hoursAr, dir: 'rtl', max: 80 }) + SIQ.field({ name: 'hoursEn', label: t('hoursEn'), value: s.hoursEn, dir: 'ltr', max: 80 }) + '</div>' +
          '<h3 class="h16 mt8">' + esc(t('deliveryRules')) + '</h3>' +
          '<div class="fields-3">' + SIQ.field({ name: 'fee', label: t('deliveryFee'), value: s.fee, inputmode: 'decimal', dir: 'ltr', max: 6 }) +
          SIQ.field({ name: 'freeFrom', label: t('freeFrom'), value: s.freeFrom, inputmode: 'numeric', dir: 'ltr', max: 3 }) +
          SIQ.field({ name: 'cutoff', label: t('cutoffHour'), value: s.cutoff, inputmode: 'numeric', dir: 'ltr', max: 2 }) + '</div>' +
          '<div><button type="submit" class="btn btn-primary">' + esc(t('saveChanges')) + '</button></div></form>' +
        '<section class="panel"><h3 class="h16">' + esc(t('dataTools')) + '</h3>' +
          '<p class="small m0">' + esc(t('modeLabel')) + ': <b>' + esc(window.SiqAPI.mode() === 'server' ? t('modeServer') : t('modeLocal')) + '</b></p>' +
          '<div class="cta-row"><button type="button" class="btn btn-ghost" data-action="admin-samples">' + esc(t('loadSamples')) + '</button>' +
          '<button type="button" class="btn btn-ghost" data-action="admin-export">' + icon('download') + esc(t('exportJson')) + '</button>' +
          '<button type="button" class="btn btn-ghost danger" data-action="admin-reset">' + esc(t('resetAll')) + '</button></div></section>';
      return shell('settings', t('a_settings'), body);
    });
  }
  SIQ.forms.adminSettings = function (form) {
    var d = SIQ.formData(form);
    SIQ.busy(form, true);
    SIQ.api('adminUpdateSettings', d).then(function (r) {
      SIQ.busy(form, false);
      if (!r.ok) { SIQ.showErrors(form, r); return; }
      SIQ.clearErrors(form);
      SIQ.toast(t('saved'));
      SIQ.loadCatalog().then(function () { SIQ.renderChrome('admin'); });
    });
  };
  SIQ.actions['admin-export'] = function () {
    SIQ.api('adminExport').then(function (r) {
      if (!r.ok) { SIQ.toast(SIQ.errText(r.error), 'bad'); return; }
      SIQ.download('siqaiah-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(r.data, null, 2), 'application/json');
    });
  };
  SIQ.actions['admin-reset'] = function () {
    if (!window.confirm(t('resetAllConfirm'))) return;
    SIQ.api('adminReset').then(function (r) {
      SIQ.toast(r.ok ? t('resetDone') : SIQ.errText(r.error), r.ok ? '' : 'bad');
      SIQ.state.cart = []; SIQ.save();
      SIQ.loadCatalog().then(function () { SIQ.go('/admin'); SIQ.render(); });
    });
  };
})();
