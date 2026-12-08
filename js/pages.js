/* Siqaiah (سقاية) — About us and Support (FAQ, contact, tickets, order tracking). */
(function () {
  'use strict';
  var SIQ = window.SIQ, t = SIQ.t, L = SIQ.L, esc = SIQ.esc, icon = SIQ.icon;

  /* ---------- About us ---------- */
  SIQ.views.about = function () {
    var c = SIQ.cache.catalog, x = SIQ.T();
    var live = c.zones.filter(function (z) { return z.live; });
    var phases = {};
    c.zones.forEach(function (z) { (phases[z.phase] = phases[z.phase] || []).push(z); });
    var valueIcons = ['shield', 'clock', 'stairs', 'heart', 'ear'];
    var roadmap = Object.keys(phases).sort().map(function (n) {
      var zs = phases[n];
      var isLive = zs.every(function (z) { return z.live; });
      var cities = zs.map(function (z) { return z.city; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).map(function (k) { return L(c.cities[k]); }).join(' · ');
      return '<li class="' + (isLive ? 'live' : '') + '"><span class="node">' + n + '</span><div><span class="small muted">' + esc(t('phase', { n: n })) + ' · ' + esc(isLive ? t('phaseLive') : L(zs[0].opens)) + '</span>' +
        '<b>' + esc(cities) + '</b><span>' + esc(zs.map(L).join('، ')) + '</span></div></li>';
    }).join('') + '<li><span class="node">' + (Object.keys(phases).length + 1) + '</span><div><span class="small muted">' + esc(t('phase', { n: Object.keys(phases).length + 1 })) + '</span><b>' + esc(t('phase4Title')) + '</b><span>' + esc(t('phase4Text')) + '</span></div></li>';
    return SIQ.banner({ art: 'about', size: 'lg', kicker: x.brandName, title: t('about'), sub: t('aboutSub'), crumbs: [{ href: '#/', label: t('home') }, { label: t('about') }] }) +
      '<section class="story">' +
        '<div class="story-text"><h2 class="h-display">' + esc(t('storyTitle')) + '</h2><p>' + esc(t('storyText')) + '</p>' +
          '<div class="name-note"><img src="assets/mark.svg" alt="" width="56" height="56"><div><b>' + esc(t('nameTitle')) + '</b><p>' + esc(t('nameText')) + '</p></div></div></div>' +
        '<div class="story-media"><img src="assets/banners/delivery.webp" alt="" loading="lazy" width="1920" height="520"></div>' +
      '</section>' +
      '<section class="mv" id="mission">' +
        '<article class="mv-card mission">' + icon('drop') + '<span class="pill pill-gold">' + esc(t('missionTitle')) + '</span><p>' + esc(t('missionText')) + '</p></article>' +
        '<article class="mv-card vision" id="vision">' + icon('eye') + '<span class="pill pill-white">' + esc(t('visionTitle')) + '</span><p>' + esc(t('visionText')) + '</p></article>' +
      '</section>' +
      '<section><div class="section-head"><h2 class="h-display">' + esc(t('valuesTitle')) + '</h2></div>' +
        '<div class="values mt12">' + x.values.map(function (v, i) {
          return '<article class="value">' + icon(valueIcons[i] || 'star') + '<b>' + esc(v.t) + '</b><p>' + esc(v.d) + '</p></article>';
        }).join('') + '</div></section>' +
      '<section class="numbers" aria-label="' + esc(t('numbersTitle')) + '">' +
        '<div><b>' + c.products.length + '</b><span>' + esc(t('numProducts')) + '</span></div>' +
        '<div><b>' + Object.keys(c.brands).length + '</b><span>' + esc(t('numBrands')) + '</span></div>' +
        '<div><b>' + live.length + '</b><span>' + esc(t('numZones')) + '</span></div>' +
        '<div><b>' + Object.keys(c.cities).length + '</b><span>' + esc(t('numCities')) + '</span></div>' +
      '</section>' +
      '<section id="roadmap"><div class="section-head"><h2 class="h-display">' + esc(t('roadmapTitle')) + '</h2></div><ol class="roadmap mt12">' + roadmap + '</ol></section>' +
      '<section class="about-teaser"><div><h2 class="h-display light">' + esc(t('aboutCta')) + '</h2><p class="teaser-text">' + esc(t('aboutCtaText')) + '</p>' +
        '<div class="cta-row"><a class="btn btn-aqua" href="#/c/all">' + esc(t('shopNow')) + '</a><a class="btn btn-ghost-light" href="#/support">' + esc(t('support')) + '</a></div></div></section>';
  };

  /* ---------- Support ---------- */
  function vars() {
    var d = SIQ.cache.catalog.delivery;
    return { h: SIQ.hourText(d.sameDayCutoffHour), n: d.freeFromCartons, fee: SIQ.money(d.fee) };
  }
  function fill(s) { var v = vars(); return String(s).replace('{h}', v.h).replace('{n}', v.n).replace('{fee}', v.fee); }

  function ticketForm(prefOrder) {
    var me = SIQ.cache.me;
    var cats = window.SiqCore.TICKET_CATEGORIES.map(function (k) { return { v: k, l: t('cat_' + k) }; });
    return '<form class="panel" data-form="ticket" id="ticket" novalidate><h2 class="h16">' + esc(t('ticketTitle')) + '</h2><p class="small muted m0">' + esc(t('ticketSub')) + '</p>' +
      (me ? '<p class="small m0">' + esc(t('orderingAs')) + ' <b>' + esc(me.name) + '</b> · <span dir="ltr">' + esc(me.phone) + '</span></p>' :
        '<div class="fields-2">' + SIQ.field({ name: 'name', label: t('yourName'), auto: 'name', required: true, max: 60, idPrefix: 'tk-' }) +
        SIQ.field({ name: 'phone', label: t('mobile'), type: 'tel', auto: 'tel', dir: 'ltr', placeholder: '05xxxxxxxx', required: true, max: 20, idPrefix: 'tk-' }) + '</div>') +
      '<div class="fields-2">' + SIQ.field({ name: 'category', label: t('category'), value: prefOrder ? 'order' : '', options: [{ v: '', l: t('chooseOne') }].concat(cats), required: true, idPrefix: 'tk-' }) +
      SIQ.field({ name: 'orderNo', label: t('orderNoOptional'), value: prefOrder || '', dir: 'ltr', max: 30, idPrefix: 'tk-' }) + '</div>' +
      SIQ.field({ name: 'subject', label: t('subject'), required: true, max: 100, idPrefix: 'tk-' }) +
      SIQ.field({ name: 'message', label: t('message'), type: 'textarea', required: true, max: 2000, rows: 5, idPrefix: 'tk-' }) +
      '<div class="row-between wrap"><button type="submit" class="btn btn-primary">' + esc(t('sendTicket')) + '</button>' + (me ? '' : '<span class="small muted">' + esc(t('ticketGuestNote')) + '</span>') + '</div></form>';
  }

  function trackForm() {
    return '<form class="panel" data-form="track" id="track" novalidate><h2 class="h16">' + esc(t('trackTitle')) + '</h2><p class="small muted m0">' + esc(t('trackSub')) + '</p>' +
      '<div class="fields-2">' + SIQ.field({ name: 'no', label: t('orderNo'), dir: 'ltr', placeholder: 'SQ-261201-1001', required: true, max: 30, idPrefix: 'tr-' }) +
      SIQ.field({ name: 'phone', label: t('mobile'), type: 'tel', dir: 'ltr', placeholder: '05xxxxxxxx', required: true, max: 20, idPrefix: 'tr-' }) + '</div>' +
      '<div><button type="submit" class="btn btn-navy">' + esc(t('trackBtn')) + '</button></div><div id="track-result" aria-live="polite"></div></form>';
  }

  SIQ.views.support = function (r) {
    var sub = r.parts[1];
    if (sub === 'ticket') return ticketView(decodeURIComponent(r.parts[2] || ''));
    var c = SIQ.cache.catalog, s = c.store, x = SIQ.T();
    var quick = [
      { href: '#/support/track', icon: 'truck', label: t('quickTrack'), sub: t('trackSub') },
      { href: 'https://wa.me/' + s.whatsapp, icon: 'chat', label: t('quickWhatsapp'), sub: '+' + s.whatsapp, ext: true, ltr: true },
      { href: 'tel:' + s.phone, icon: 'phone', label: t('quickCall'), sub: s.phone, ltr: true },
      { href: 'mailto:' + s.email, icon: 'mail', label: t('quickEmail'), sub: s.email, ltr: true }
    ];
    var myTickets = SIQ.cache.me ? SIQ.api('myTickets') : Promise.resolve({ ok: true, data: [] });
    return myTickets.then(function (res) {
      var tickets = res.ok ? res.data : [];
      return SIQ.banner({ art: 'support', size: 'lg', title: t('support'), sub: t('supportSub'), crumbs: [{ href: '#/', label: t('home') }, { label: t('support') }],
          actions: '<div class="cta-row"><a class="btn btn-aqua" href="#/support#ticket">' + esc(t('ticketTitle')) + '</a><span class="hours">' + icon('clock') + esc(L(s.hours)) + '</span></div>' }) +
        '<section class="quick">' + quick.map(function (q) {
          return '<a class="quick-card" href="' + esc(q.href) + '"' + (q.ext ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + icon(q.icon) + '<b>' + esc(q.label) + '</b><span' + (q.ltr ? ' dir="ltr"' : '') + '>' + esc(q.sub) + '</span></a>';
        }).join('') + '</section>' +
        (sub === 'track' ? trackForm() : '') +
        '<div class="support-grid">' +
          '<section id="faq"><h2 class="h-display">' + esc(t('faqTitle')) + '</h2><div class="faq mt12">' + x.faqs.map(function (f, i) {
            return '<details' + (i === 0 ? ' open' : '') + '><summary>' + esc(f.q) + '</summary><p>' + esc(fill(f.a)) + '</p></details>';
          }).join('') + '</div></section>' +
          '<div class="stack16">' + ticketForm(r.query.order) +
            (tickets.length ? '<section class="panel"><h2 class="h16">' + esc(t('myTickets')) + '</h2>' + tickets.slice(0, 5).map(function (tk) {
              return '<a class="ticket-mini" href="#/support/ticket/' + encodeURIComponent(tk.id) + '"><span><b>' + esc(tk.subject) + '</b><small dir="ltr">' + esc(tk.id) + '</small></span>' + SIQ.ticketPill(tk.status) + '</a>';
            }).join('') + '</section>' : '') +
            (sub === 'track' ? '' : trackForm()) +
          '</div>' +
        '</div>';
    });
  };

  SIQ.forms.ticket = function (form) {
    var d = SIQ.formData(form);
    SIQ.busy(form, true);
    SIQ.api('createTicket', d).then(function (r) {
      SIQ.busy(form, false);
      if (!r.ok) { SIQ.showErrors(form, r); return; }
      form.reset();
      SIQ.clearErrors(form);
      form.insertAdjacentHTML('afterbegin', '<div class="alert alert-ok form-alert" role="status" tabindex="-1">' + esc(t('ticketSent', { id: r.data.id })) +
        (SIQ.cache.me ? ' <a href="#/support/ticket/' + encodeURIComponent(r.data.id) + '">' + esc(t('details')) + '</a>' : '') + '</div>');
      form.querySelector('.form-alert').focus();
    });
  };

  SIQ.forms.track = function (form) {
    var d = SIQ.formData(form);
    var out = form.querySelector('#track-result');
    SIQ.busy(form, true);
    SIQ.api('trackOrder', d).then(function (r) {
      SIQ.busy(form, false);
      if (!r.ok) { SIQ.showErrors(form, r.error === 'track_not_found' ? { error: 'track_not_found' } : r); out.innerHTML = ''; return; }
      SIQ.clearErrors(form);
      var o = r.data, last = o.history[o.history.length - 1];
      var steps = ['new', 'confirmed', 'out', 'delivered'], reached = steps.indexOf(o.status);
      out.innerHTML = '<div class="track-card">' +
        (o.status === 'cancelled' ? '<div class="alert alert-warn">' + esc(t('st_cancelled')) + '</div>' :
          '<ol class="tracker">' + steps.map(function (s, i) { return '<li class="' + (i <= reached ? 'done' : '') + (i === reached ? ' now' : '') + '"><span class="dot">' + (i <= reached ? icon('check') : '') + '</span><span>' + esc(t('st_' + s)) + '</span></li>'; }).join('') + '</ol>') +
        '<dl class="kv"><dt>' + esc(t('orderNo')) + '</dt><dd dir="ltr" class="ta-start">' + esc(o.no) + '</dd><dt>' + esc(t('eta')) + '</dt><dd>' + esc(SIQ.slotText(o)) + '</dd>' +
        '<dt>' + esc(t('cartons')) + '</dt><dd>' + o.cartons + '</dd><dt>' + esc(t('lastUpdate')) + '</dt><dd>' + esc(SIQ.fmtDateTime(last.at)) + '</dd></dl></div>';
    });
  };

  function thread(tk, viewerIsAdmin) {
    return '<div class="thread">' + tk.messages.map(function (m) {
      var mine = viewerIsAdmin ? m.from === 'admin' : m.from === 'customer';
      var who = m.from === 'admin' ? (viewerIsAdmin ? m.name : t('supportTeam')) : (viewerIsAdmin ? m.name : t('you'));
      return '<div class="msg ' + (mine ? 'mine' : 'theirs') + (m.from === 'admin' ? ' staff' : '') + '"><div class="msg-head"><b>' + esc(who) + '</b><span>' + esc(SIQ.fmtDateTime(m.at)) + '</span></div><p>' + esc(m.text) + '</p></div>';
    }).join('') + '</div>';
  }
  SIQ.thread = thread;

  function ticketView(id) {
    if (!SIQ.cache.me) { SIQ.go('/signin?next=' + encodeURIComponent('/support/ticket/' + id)); return null; }
    return SIQ.api('myTickets').then(function (res) {
      var tk = null;
      (res.ok ? res.data : []).forEach(function (x) { if (x.id === id) tk = x; });
      if (!tk) return SIQ.views.notFound();
      return SIQ.banner({ art: 'support', title: tk.subject, sub: tk.id + ' · ' + t('cat_' + tk.category) + (tk.orderNo ? ' · ' + tk.orderNo : ''), crumbs: [{ href: '#/support', label: t('support') }, { href: '#/account/tickets', label: t('myTickets') }, { label: tk.id }] }) +
        '<section class="panel"><div class="row-between"><h2 class="h16">' + esc(tk.subject) + '</h2>' + SIQ.ticketPill(tk.status) + '</div>' + thread(tk, false) +
        (tk.status === 'closed' ? '' : '<form data-form="ticketReply" novalidate><input type="hidden" name="id" value="' + esc(tk.id) + '">' +
          SIQ.field({ name: 'message', label: t('reply'), type: 'textarea', rows: 3, required: true, max: 2000 }) +
          '<div><button type="submit" class="btn btn-primary">' + esc(t('sendReply')) + '</button></div></form>') + '</section>';
    });
  }
  SIQ.forms.ticketReply = function (form) {
    var d = SIQ.formData(form);
    SIQ.busy(form, true);
    SIQ.api('replyTicket', d).then(function (r) {
      SIQ.busy(form, false);
      if (!r.ok) { SIQ.showErrors(form, r); return; }
      SIQ.render({ keepScroll: true });
    });
  };
})();
