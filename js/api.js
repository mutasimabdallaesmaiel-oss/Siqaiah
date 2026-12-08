/*
 * Siqaiah data layer. Chooses one of two modes on start:
 *   server mode — the page was opened from server.js: calls go to /api/<method> and data lives in data/db.json;
 *   local mode  — index.html opened from disk or a plain web server: the same rules (js/core.js) run in this
 *                 browser and data lives in localStorage, on this device only.
 */
(function () {
  'use strict';

  var DB_KEY = 'siqaiah-db-v2';
  var TOKEN_KEY = 'siqaiah-token-v2';
  var mode = 'local';
  var core = null;
  var memory = { db: null, token: null }; // used when the browser blocks storage

  function storageGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function storageSet(k, v) { try { if (v === null) window.localStorage.removeItem(k); else window.localStorage.setItem(k, v); return true; } catch (e) { return false; } }

  function randomHex(n) {
    var a = new Uint8Array(n);
    window.crypto.getRandomValues(a);
    var s = '';
    for (var i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2);
    return s;
  }
  function makeCore() {
    return window.SiqCore.createCore({
      data: window.SIQ_DATA,
      sha256: window.SIQ_SHA256,
      randomToken: randomHex,
      // local mode: salted, iterated SHA-256 (server mode uses scrypt)
      hashPassword: function (pw, salt) {
        var h = window.SIQ_SHA256(salt + ':' + pw);
        for (var i = 0; i < 3000; i++) h = window.SIQ_SHA256(salt + h);
        return 'sha256x3000$' + h;
      },
      now: function () { return new Date(); }
    });
  }

  function loadDb() {
    var raw = storageGet(DB_KEY);
    if (raw) {
      try { var db = JSON.parse(raw); if (db && db.v === window.SiqCore.VERSION) return db; } catch (e) { /* fall through */ }
    }
    if (memory.db) return memory.db;
    var fresh = core.seed();
    saveDb(fresh);
    return fresh;
  }
  function saveDb(db) {
    if (!storageSet(DB_KEY, JSON.stringify(db))) memory.db = db;
  }

  function token() { return memory.token || storageGet(TOKEN_KEY); }
  function setToken(t) { if (!storageSet(TOKEN_KEY, t)) memory.token = t; else memory.token = null; }

  function detect() {
    if (!/^https?:$/.test(window.location.protocol) || !window.fetch) return Promise.resolve('local');
    return window.fetch('api/ping', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j && j.siqaiah ? 'server' : 'local'; })
      .catch(function () { return 'local'; });
  }

  function callLocal(method, payload) {
    var db = loadDb();
    var res;
    try { res = core.call(db, method, token(), payload); } catch (e) {
      if (window.console) console.error(e);
      res = { ok: false, error: 'server' };
    }
    if (res.changed) saveDb(db);
    delete res.changed;
    return Promise.resolve(res);
  }
  function callServer(method, payload) {
    var headers = { 'Content-Type': 'application/json' };
    var t = token();
    if (t) headers.Authorization = 'Bearer ' + t;
    return window.fetch('api/' + method, { method: 'POST', headers: headers, body: JSON.stringify(payload || {}), cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'server' }; }); })
      .catch(function () { return { ok: false, error: 'offline' }; });
  }

  window.SiqAPI = {
    init: function () {
      core = makeCore();
      return detect().then(function (m) { mode = m; return m; });
    },
    mode: function () { return mode; },
    call: function (method, payload) {
      var p = mode === 'server' ? callServer(method, payload) : callLocal(method, payload);
      return p.then(function (res) {
        if (res && res.ok && (method === 'signIn' || method === 'signUp')) setToken(res.data.token);
        if (method === 'signOut' || (res && res.error === 'auth' && token())) setToken(null);
        return res;
      });
    },
    hasToken: function () { return !!token(); },
    priceLines: function (catalog, lines) {
      try { return window.SiqCore.priceLines(catalog, lines, { skipMissing: true }); } catch (e) { return null; }
    },
    // other tabs of this browser changed the local store (local mode only)
    onExternalChange: function (fn) {
      window.addEventListener('storage', function (ev) { if (mode === 'local' && (ev.key === DB_KEY || ev.key === TOKEN_KEY)) fn(); });
    }
  };
})();
