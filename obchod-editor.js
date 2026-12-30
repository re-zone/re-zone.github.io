/* Re:Zone – editor obchodu a výroby (ReZone Core). Potřebuje index.html (DB, icon) a obchod-data.js (RZ_ED). */
(function () {
  'use strict';
  var X = window.RZ_ED, DB = window.RZ_PAGE.DB, BYID = window.RZ_PAGE.BYID, icon = window.RZ_PAGE.icon;
  var ls = function (k) { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch (e) { return null; } };
  if (window.RZ_ED_PATCH) window.RZ_ED_PATCH(X);
  var REPO = ls('rzed_repo') || 'AlzHighMr/ReZone', BRANCH = ls('rzed_branch') || 'main', TOKEN = ls('rzed_token');
  var STEP = 400, KEY = 'rz_obchod', KEYID = 'rz_obchod_id';
  var root = document.getElementById('view-edit');
  var h = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fold = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  var pl = function (n, a, b, c) { return n + ' ' + (n === 1 ? a : n > 1 && n < 5 ? b : c); };
  var q1 = function (s, r) { return (r || root).querySelector(s); };
  var qa = function (s, r) { return [].slice.call((r || root).querySelectorAll(s)); };

  // ================================================================ předměty
  var EXT = {}; X.x.forEach(function (r) { EXT[r[0]] = { n: r[1], b: r[2] }; });
  var OWN = {}; try { OWN = JSON.parse(localStorage.getItem(KEYID) || '{}') || {}; } catch (e) { OWN = {}; }
  var CATN = { zbrane: RZ_T('zbraně'), munice: RZ_T('munice'), obleky: RZ_T('obleky'), helmy: RZ_T('helmy'), medicina: RZ_T('lékařství'), jidlo: RZ_T('jídlo'), piti: RZ_T('pití'), doplnky: RZ_T('doplňky'), dily: RZ_T('díly'), opravy: RZ_T('opravy'), nastroje: RZ_T('nástroje'), nabytek: RZ_T('nábytek'), artefakty: RZ_T('artefakty'), knihy: RZ_T('recepty a návody'), granaty: RZ_T('granáty'), noze: RZ_T('nože'), zarizeni: RZ_T('zařízení'), prislusenstvi: RZ_T('příslušenství'), kontejnery: RZ_T('kontejnery'), mutanti: RZ_T('z mutantů'), haraburdi: RZ_T('harampádí'), nasivky: RZ_T('nášivky'), ukolove: RZ_T('úkolové'), vylepseni: RZ_T('vylepšení'), vlastni: RZ_T('vlastní'), jine: RZ_T('ostatní') };
  function baseOf(id) { var e = EXT[id]; return (e && e.b) || null; }
  function known(id) { return !!(BYID[id] || DB.names[id] || EXT[id] || OWN[id] || X.books[id] !== undefined); }
  function name(id) {
    if (OWN[id] && OWN[id][0]) return OWN[id][0];
    if (BYID[id]) return BYID[id].name;
    var n = DB.names[id] || (EXT[id] && EXT[id].n) || X.books[id] || id, b = baseOf(id);
    if (b && id.indexOf(b + '_') === 0 && n === ((BYID[b] && BYID[b].name) || DB.names[b])) {      // varianta: k názvu patří, čím se liší
      var s = id.slice(b.length + 1), a = (BYID[s] && BYID[s].name) || DB.names[s]; return n + ' – ' + (a && a.length < 26 ? a : s.replace(/_/g, ' '));
    }
    return n;
  }
  function item(id) { return BYID[id] || BYID[baseOf(id)] || null; }
  function cat(id) {
    var i = item(id); if (i) return i.cat;
    if (OWN[id]) return 'vlastni';
    return /^wpn_addon|^wpn_sil/.test(id) ? 'doplnky' : /^wpn_/.test(id) ? 'zbrane' : /^ammo_/.test(id) ? 'munice' : /outfit/.test(id) ? 'obleky' : /^helm_/.test(id) ? 'helmy' : /^prt_/.test(id) ? 'dily' : 'jine';
  }
  function price(id) { var i = BYID[id]; return i ? (i.cost != null ? i.cost : i.price) : null; }
  function pic(id, mh, mw) {
    var s = icon(id, mh, mw) || (baseOf(id) ? icon(baseOf(id), mh, mw) : ''), b = id;
    while (!s && b.split('_').length > 2) { b = b.slice(0, b.lastIndexOf('_')); s = icon(b, mh, mw); }      // ammo_..._bad apod.
    return s || '<span class="oe-noi" title="Bez ikonky">?</span>';
  }
  var IDX = null, COL = new Intl.Collator(RZ_LANG, { ignorePunctuation: true });
  function index() {
    if (IDX) return IDX;
    var seen = {}; IDX = [];
    var add = function (id) { if (!id || seen[id]) return; seen[id] = 1; var n = name(id); IDX.push({ id: id, n: n, k: fold(n), i: id.toLowerCase(), c: cat(id) }); };
    Object.keys(OWN).forEach(add); DB.items.forEach(function (i) { add(i.id); }); Object.keys(DB.names).forEach(function (k) { if (DB.names[k] && !/^\d*$/.test(k)) add(k); }); Object.keys(EXT).forEach(add);
    if (S.docs) allRows().forEach(function (r) { add(r.k); });
    IDX.forEach(function (e) { e.v = !!baseOf(e.id); });
    return IDX;
  }
  function find(q, c, lim) {
    q = fold(q).trim(); var w = q.split(/\s+/).filter(Boolean), out = [];
    index().forEach(function (e) {
      if (c && e.c !== c) return;
      var hay = e.k + ' ' + e.i;
      for (var j = 0; j < w.length; j++) if (hay.indexOf(w[j]) < 0) return;
      var s = !q ? 5 : e.i === q || e.i === 'wpn_' + q ? 0 : e.k === q ? 1 : e.k.indexOf(q) === 0 ? 2 : e.i.indexOf(q) >= 0 ? 3 : 4;
      out.push([s + (e.v ? 0.5 : 0), e]);
    });
    out.sort(function (a, b) { return a[0] - b[0] || (q ? a[1].n.length - b[1].n.length : 0) || COL.compare(a[1].n, b[1].n) || a[1].id.length - b[1].id.length; });
    var r = out.slice(0, lim || 40).map(function (x) { return x[1]; }); r.total = out.length; return r;
  }

  // ================================================================ soubory .ltx (řádky se mění po jednom, zbytek zůstane bajt po bajtu)
  function dec(buf) { var b = new Uint8Array(buf), s = ''; for (var i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return s; }
  function enc(s) { var b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; }
  function parse(text) {
    var L = text.split('\n'), secs = [], inc = [], s = null, lab = '', cr = 0;
    L.forEach(function (raw, i) {
      if (raw.slice(-1) === '\r') cr++;
      var r = raw.replace(/\r$/, ''), m = /^\s*;+\s*\[([^\]]+)\]\s*$/.exec(r);
      if (m) { lab = m[1].trim(); if (s) s.labs.push({ n: lab, i: i }); return; }
      if ((m = /^\s*#include\s+"([^"]+)"/.exec(r))) { inc.push(m[1].replace(/\\/g, '/')); return; }
      var t = r.split(';')[0].trim(); if (!t) return;
      if ((m = /^([!@]*)\[([^\]]+)\]\s*:?\s*(.*)$/.exec(t))) {
        s = { n: m[2].trim().toLowerCase(), m: m[1], par: m[3].split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean), a: i, keys: [], labs: [] };
        secs.push(s); lab = ''; return;
      }
      if (!s) return;
      var e = t.indexOf('='), k = (e < 0 ? t : t.slice(0, e)).trim();
      s.keys.push({ k: k.toLowerCase(), v: e < 0 ? null : t.slice(e + 1).trim(), i: i, lab: lab });
    });
    return { text: text, L: L, secs: secs, inc: inc, eol: cr > L.length / 2 ? '\r' : '' };
  }
  function norm(v) { return String(v == null ? '' : v).split(',').map(function (x) { x = x.trim(); return x !== '' && isFinite(x) ? String(Number(x)) : x.toLowerCase(); }).join(','); }
  function keyIn(doc, s, k) { var r = null; if (doc) doc.secs.forEach(function (x) { if (x.n === s) x.keys.forEach(function (y) { if (y.k === k) r = y; }); }); return r; }
  function pad(s, n) { while (s.length < n) s += ' '; return s; }
  function restyle(o, n) {                        // u změněného řádku zůstanou mezery, jaké tam byly
    var a = o.split(','), b = n.split(','); if (a.length !== b.length) return n;
    return b.map(function (x, i) { x = x.trim(); var y = a[i].trim(); return /^\s*/.exec(a[i])[0] + (y !== '' && x !== '' && isFinite(x) && Number(x) === Number(y) ? y : x); }).join(',');
  }
  function tail(L, doc) {                         // soubor bez prázdného řádku na konci zůstane bez něj
    var n = doc.L.length - 1;
    if (doc.eol && doc.L[n] !== '') { if (L.length > n + 1 && L[n] === doc.L[n]) L[n] += '\r'; L[L.length - 1] = L[L.length - 1].replace(/\r$/, ''); }
    return L.join('\n');
  }
  function applyEdit(doc, e) {
    var ss = doc.secs.filter(function (x) { return x.n === e.s; }), hits = [];
    e.err = '';
    if (!ss.length) { e.err = RZ_T('v souboru už není sekce [') + e.s + ']'; return doc; }
    ss.forEach(function (x) { x.keys.forEach(function (k) { if (k.k === e.k) hits.push(k); }); });
    var L = doc.L.slice();
    if (e.d) {
      if (!hits.length) { e.err = RZ_T('řádek už v souboru není'); return doc; }
      var del = {}; hits.forEach(function (k) { del[k.i] = 1; });
      return parse(tail(L.filter(function (x, i) { return !del[i]; }), doc));
    }
    if (hits.length) {
      var at = hits[hits.length - 1].i;
      L[at] = L[at].replace(/^(\s*[^=;]+?\s*=\s*)([^;\r]*?)(\s*(?:;[\s\S]*)?)$/, function (m0, a, b, c) { return a + restyle(b, e.v) + c; });
      return parse(L.join('\n'));
    }
    var sec = ss[0], eol = doc.eol, near = sec.keys.length ? sec.keys : null;
    var mark = e.v === '';
    var col = 34;
    (near || []).slice().reverse().some(function (k) { var p = L[k.i].indexOf('='); if (p > 0 && L[k.i].indexOf('\t') < 0) { col = p; return true; } return false; });
    var line = mark ? e.k : pad(e.k, Math.max(col, e.k.length + 1)) + '= ' + e.v;
    var last = sec.a; sec.keys.forEach(function (k) { last = Math.max(last, k.i); });
    var labs = sec.labs.filter(function (l) { return l.n === e.lab; });
    if (mark) {                                   // "!x_..." patří hned pod hlavičku sekce k ostatním
      var pos = sec.a; sec.keys.forEach(function (k) { if (k.k[0] === '!') pos = Math.max(pos, k.i); });
      L.splice(pos + 1, 0, line + eol);
    } else if (e.lab && labs.length) {
      var lb = labs[labs.length - 1], next = 1e9, p2 = lb.i;
      sec.labs.forEach(function (l) { if (l.i > lb.i) next = Math.min(next, l.i); });
      sec.keys.forEach(function (k) { if (k.i > lb.i && k.i < next) p2 = Math.max(p2, k.i); });
      L.splice(p2 + 1, 0, line + eol);
    } else {
      sec.labs.forEach(function (l) { last = Math.max(last, l.i); });
      if (e.lab && (sec.labs.length || e.mk)) L.splice(last + 1, 0, '' + eol, ';[' + e.lab + ']' + eol, line + eol);
      else L.splice(last + 1, 0, line + eol);
    }
    return parse(tail(L, doc));
  }

  // ================================================================ stav
  var S = { src: null, base: {}, bdoc: {}, docs: null, ed: [], hist: [], redo: [], busy: '', msg: '', tab: 'obchod', grp: 'rz_wp', ctab: '6', q: '', cq: '', idc: '', idq: '', idn: 150, lost: [] };
  var C = {};                                     // mezipaměť výpočtů, maže se při každé změně
  var P = 'configs/items/';
  var TD = P + 'trade/', PD = TD + 'presets/', CD = P + 'settings/';
  function rebuild(files) {
    var by = {}; S.ed.forEach(function (e) { (by[e.f] = by[e.f] || []).push(e); });
    (files || Object.keys(S.base)).forEach(function (f) {
      if (!S.bdoc[f]) return;
      var d = S.bdoc[f]; (by[f] || []).forEach(function (e) { d = applyEdit(d, e); }); S.docs[f] = d;
    });
    C = {};
  }
  function saveDraft() { try { localStorage.setItem(KEY, JSON.stringify({ ed: S.ed.map(function (e) { var o = { f: e.f, s: e.s, k: e.k }; if (e.d) o.d = 1; else o.v = e.v; if (e.lab) o.lab = e.lab; if (e.mk) o.mk = 1; return o; }) })); } catch (e) { /* soukromý režim */ } }
  function put(f, s, k, v, lab, mk) {              // v === null = smazat řádek
    var b = keyIn(S.bdoc[f], s, k), at = -1;
    S.ed.forEach(function (e, i) { if (e.f === f && e.s === s && e.k === k) at = i; });
    var ne = null;
    if (v === null) { if (b) ne = { f: f, s: s, k: k, d: 1 }; }
    else if (!b || norm(b.v) !== norm(v)) { ne = { f: f, s: s, k: k, v: v }; if (lab) ne.lab = lab; if (mk) ne.mk = 1; }
    var ed = S.ed.slice();
    if (at >= 0) { if (ne) ed[at] = ne; else ed.splice(at, 1); } else if (ne) ed.push(ne);
    S.ed = ed;
  }
  function change(fn, quiet) {
    var before = S.ed; fn();
    if (JSON.stringify(before) === JSON.stringify(S.ed)) return false;
    S.hist.push(before); if (S.hist.length > 200) S.hist.shift(); S.redo = [];
    var t = {}; before.concat(S.ed).forEach(function (e) { t[e.f] = 1; });
    rebuild(Object.keys(t)); saveDraft();
    if (quiet) bar(); else render(true);
    return true;
  }
  function jump(from, to) {
    if (!from.length) return;
    var old = S.ed; to.push(old); S.ed = from.pop();
    var t = {}; old.concat(S.ed).forEach(function (e) { t[e.f] = 1; });
    rebuild(Object.keys(t)); saveDraft(); render(true);
  }
  function changed() { return Object.keys(S.docs || {}).filter(function (f) { return S.docs[f].text !== S.base[f]; }); }

  // ================================================================ načtení Core
  function wanted(p) { return /^configs\/items\/trade\/(presets\/)?[^\/]+\.ltx$/.test(p) || /^configs\/items\/settings\/[^\/]*craft[^\/]*\.ltx$/.test(p); }
  function ghead(x) { var o = { 'Accept': 'application/vnd.github+json' }; if (TOKEN) o.Authorization = 'Bearer ' + TOKEN; for (var k in x || {}) o[k] = x[k]; return o; }
  function api(p, opt) {
    opt = opt || {}; opt.headers = ghead(opt.headers); opt.cache = 'no-store';
    return fetch('https://api.github.com/repos/' + REPO + p, opt).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        if (!r.ok) { var er = new Error((j && j.message) || 'HTTP ' + r.status); er.status = r.status; throw er; }
        return j;
      });
    });
  }
  function raw(ref, dir, f) { return 'https://raw.githubusercontent.com/' + REPO + '/' + ref + '/' + ('ReZone/mods/' + dir + '/gamedata/' + f).split('/').map(encodeURIComponent).join('/'); }
  function pool(list, n, fn) {
    var i = 0, out = [];
    var go = function () { if (i >= list.length) return Promise.resolve(); var j = i++; return fn(list[j], j).then(function (r) { out[j] = r; return go(); }); };
    var w = []; for (var k = 0; k < n; k++) w.push(go());
    return Promise.all(w).then(function () { return out; });
  }
  function loadGit() {
    busy(RZ_T('Načítám aktuální Core z GitHubu…'));
    var src = { kind: 'git', ref: BRANCH, dir: X.dir, note: '' }, files = X.files.slice();
    return api('/commits/' + encodeURIComponent(BRANCH)).then(function (c) {
      src.ref = c.sha; src.date = c.commit && c.commit.committer && c.commit.committer.date;
      return api('/contents/ReZone/mods?ref=' + c.sha);
    }).then(function (l) {
      var d = l.filter(function (x) { return x.type === 'dir' && /\[ReZone\] Core$/i.test(x.name); })[0];
      if (!d) throw new Error(RZ_T('v repozitáři není složka [ReZone] Core'));
      src.dir = d.name; return api('/git/trees/' + d.sha + '?recursive=1');
    }).then(function (t) {
      var l = t.tree.filter(function (x) { return x.type === 'blob' && x.path.indexOf('gamedata/') === 0 && wanted(x.path.slice(9)); }).map(function (x) { return x.path.slice(9); });
      if (l.length) files = l;
    }).catch(function (e) { src.ref = BRANCH; src.date = null; src.note = RZ_T('Seznam souborů z GitHubu se nepovedlo zjistit (') + e.message + RZ_T('), beru známé soubory z verze ') + X.core + '.'; })
      .then(function () {
        var n = 0, bs = {}, miss = [];
        return pool(files, 8, function (f) {
          return fetch(raw(src.ref, src.dir, f)).then(function (r) { if (r.status === 404) { miss.push(f); return null; } if (!r.ok) throw new Error(RZ_T('GitHub vrátil chybu ') + r.status); return r.arrayBuffer(); })
            .then(function (b) { if (b) bs[f] = dec(b); busy(RZ_T('Načítám aktuální Core z GitHubu… ') + (++n) + '/' + files.length); });
        }).then(function () {
          return fetch(raw(src.ref, src.dir, 'scripts/rezone_mcm.script')).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) { var m = /VERSION\s*=\s*"([^"]+)"/.exec(t.slice(0, 400)); if (m) src.ver = m[1]; }, function () { });
        }).then(function () { if (miss.length > files.length / 2) throw new Error(RZ_T('soubory Core na GitHubu nejsou')); start(src, bs); });
      }).catch(function (e) { S.busy = ''; S.msg = RZ_T('Core se z GitHubu nepovedlo načíst: ') + e.message + RZ_T('. Zkus to znovu, nebo otevři složku Core z počítače.'); render(); });
  }
  function dirChild(h0, n) { return h0.getDirectoryHandle(n).catch(function () { return null; }); }
  function findGamedata(h0, depth) {
    if (h0.name === 'gamedata') return Promise.resolve(h0);
    return dirChild(h0, 'gamedata').then(function (g) {
      if (g) return dirChild(g, 'configs').then(function (c) { return c ? g : null; });
      if (depth <= 0) return null;
      var subs = [];
      var it = h0.values();
      var go = function () { return it.next().then(function (r) { if (r.done) return; if (r.value.kind === 'directory' && r.value.name[0] !== '.') subs.push(r.value); return go(); }); };
      return go().then(function () {
        var c = subs.filter(function (x) { return /\[ReZone\] Core$/i.test(x.name); })[0] || subs.filter(function (x) { return x.name === 'mods'; })[0] || subs.filter(function (x) { return /^rezone$/i.test(x.name); })[0];
        return c ? findGamedata(c, depth - 1) : null;
      });
    });
  }
  function readTree(g, path, out) {
    var p = path.split('/').reduce(function (pr, n) { return pr.then(function (x) { return x && dirChild(x, n); }); }, Promise.resolve(g));
    return p.then(function (d) {
      if (!d) return;
      var it = d.values(), jobs = [];
      var go = function () {
        return it.next().then(function (r) {
          if (r.done) return; var v = r.value, f = path + '/' + v.name;
          if (v.kind === 'file' && wanted(f)) jobs.push(v.getFile().then(function (x) { return x.arrayBuffer(); }).then(function (b) { out[f] = dec(b); }));
          return go();
        });
      };
      return go().then(function () { return Promise.all(jobs); });
    });
  }
  function loadDir() {
    if (!window.showDirectoryPicker) { pickFiles(); return; }
    window.showDirectoryPicker({ id: 'rezone-core', mode: 'readwrite' }).then(function (d) {
      busy(RZ_T('Čtu složku ') + d.name + '…');
      return findGamedata(d, 4).then(function (g) {
        if (!g) throw new Error(RZ_T('ve složce „') + d.name + RZ_T('“ jsem nenašel mod [ReZone] Core. Vyber přímo jeho složku (tu, ve které je gamedata)'));
        var bs = {}, src = { kind: 'dir', label: d.name, gd: g };
        return readTree(g, 'configs/items/trade', bs).then(function () { return readTree(g, 'configs/items/trade/presets', bs); }).then(function () { return readTree(g, 'configs/items/settings', bs); })
          .then(function () { return dirChild(g, 'scripts').then(function (s) { return s ? s.getFileHandle('rezone_mcm.script').then(function (x) { return x.getFile(); }).then(function (x) { return x.slice(0, 400).text(); }) : ''; }).then(function (t) { var m = /VERSION\s*=\s*"([^"]+)"/.exec(t); if (m) src.ver = m[1]; }).catch(function () { }); })
          .then(function () { if (!bs[PD + 'trade_presets.ltx']) throw new Error(RZ_T('v té složce chybí configs\\items\\trade\\presets – je to opravdu ReZone Core?')); start(src, bs); });
      });
    }).catch(function (e) { S.busy = ''; if (e.name !== 'AbortError') S.msg = RZ_T('Složku se nepovedlo otevřít: ') + e.message + '.'; render(); });
  }
  function pickFiles() {
    var i = document.createElement('input'); i.type = 'file'; i.webkitdirectory = true; i.multiple = true;
    i.onchange = function () { useFiles([].slice.call(i.files)); }; i.click();
  }
  function useFiles(list) {
    var bs = {}, src = { kind: 'files', label: RZ_T('složka z počítače') }, jobs = [];
    busy(RZ_T('Čtu soubory…'));
    list.forEach(function (f) {
      var p = (f.webkitRelativePath || f.name).replace(/\\/g, '/'), at = p.search(/(^|\/)configs\/items\//);
      if (at >= 0) { var r = p.slice(at).replace(/^\//, ''); if (wanted(r) && !/\/(?!.*\[ReZone\] Core).*\[/i.test(p.slice(0, at))) jobs.push(f.arrayBuffer().then(function (b) { bs[r] = dec(b); })); }
      if (/scripts\/rezone_mcm\.script$/.test(p)) jobs.push(f.slice(0, 400).text().then(function (t) { var m = /VERSION\s*=\s*"([^"]+)"/.exec(t); if (m) src.ver = m[1]; }));
    });
    return Promise.all(jobs).then(function () {
      if (!bs[PD + 'trade_presets.ltx']) { S.busy = ''; S.msg = RZ_T('Ve vybrané složce není ReZone Core (chybí configs\\items\\trade\\presets).'); render(); return; }
      start(src, bs);
    });
  }
  function start(src, bs) {
    S.src = src; S.base = bs; S.bdoc = {}; S.docs = {}; S.busy = ''; S.msg = ''; S.hist = []; S.redo = []; S.lost = [];
    Object.keys(bs).forEach(function (f) { S.bdoc[f] = parse(bs[f]); });
    var dr = null; try { dr = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { dr = null; }
    S.ed = [];
    ((dr && dr.ed) || []).forEach(function (e) {
      var d = S.bdoc[e.f];
      if (!d || !d.secs.some(function (x) { return x.n === e.s; })) { S.lost.push(e); return; }
      put(e.f, e.s, e.k, e.d ? null : e.v, e.lab, e.mk);
    });
    rebuild(); IDX = null; saveDraft();
    if (S.ed.length) toast(RZ_T('Obnovil jsem ti ') + pl(S.ed.length, RZ_T('rozdělanou změnu'), RZ_T('rozdělané změny'), RZ_T('rozdělaných změn')) + RZ_T(' z minula.'));
    render();
  }

  // ================================================================ význam souborů
  var FAC = { stalker: RZ_T('Samotáři'), bandit: RZ_T('Bandité'), army: RZ_T('Armáda'), dolg: RZ_T('Povinnost'), freedom: RZ_T('Svoboda'), csky: RZ_T('Jasná obloha'), isg: 'ISG', killer: RZ_T('Žoldáci'), monolith: RZ_T('Monolit'), greh: RZ_T('Hřích'), renegade: RZ_T('Odpadlíci'), ecolog: RZ_T('Ekologové') };
  var GN = { rz_wp: [RZ_T('Zbraně WP (východní)'), 0], rz_nato: [RZ_T('Zbraně NATO (západní)'), 1], rz_att: [RZ_T('Doplňky na zbraně'), 2], rz_out_helm: [RZ_T('Helmy'), 3], rz_out_neutral: [RZ_T('Obleky pro všechny'), 4], rz_out_wp: [RZ_T('Obleky u strany WP'), 5], rz_out_nato: [RZ_T('Obleky u strany NATO'), 6], rz_barman: [RZ_T('Barmani'), 40], rz_medic: [RZ_T('Lékaři'), 41], rz_mechanic: [RZ_T('Mechanici'), 42], rz_ecolog: [RZ_T('Vědci'), 43], rz_butcher: [RZ_T('Řezník a lesník'), 44], hideout_furniture: [RZ_T('Nábytek do úkrytu'), 45], common_stock: [RZ_T('Společný základ všech'), 46] };
  var LABN = { pistols: RZ_T('Pistole'), shotguns: RZ_T('Brokovnice'), smg: RZ_T('Samopaly'), assault_rifle: RZ_T('Útočné pušky'), rifles: RZ_T('Pušky'), snipers: RZ_T('Odstřelovací pušky'), machine_guns: RZ_T('Kulomety'), launchers: RZ_T('Granátomety'), ammo: RZ_T('Munice'), melee: RZ_T('Nože a sekery'), explosives: RZ_T('Granáty a miny'), optics: RZ_T('Zaměřovače'), silencers: RZ_T('Tlumiče'), grenade_launchers: RZ_T('Podvěsné granátomety'), kits: RZ_T('Sady'), weapons: RZ_T('Frakční a speciální zbraně'), outfits: RZ_T('Obleky'), helmets: RZ_T('Helmy'), backpacks: RZ_T('Batohy'), meds: RZ_T('Léky'), drinks: RZ_T('Pití'), food: RZ_T('Jídlo'), smokes: RZ_T('Kuřivo'), camping: RZ_T('Táboření'), devices: RZ_T('Zařízení'), detectors: RZ_T('Detektory'), belt: RZ_T('Na opasek'), containers: RZ_T('Kontejnery'), exo: RZ_T('Exoskelety'), recipes: RZ_T('Recepty'), tools: RZ_T('Nástroje'), repair_kits: RZ_T('Opravné sady'), crafting: RZ_T('Suroviny na výrobu'), misc: RZ_T('Ostatní'), mutant_food: RZ_T('Maso'), mutant_parts: RZ_T('Z mutantů'), furniture: RZ_T('Nábytek'), storage: RZ_T('Úložné'), workshop: RZ_T('Dílna'), electronics: RZ_T('Elektronika'), lights: RZ_T('Světla'), walls_doors: RZ_T('Zdi a dveře'), security: RZ_T('Zabezpečení'), decor: RZ_T('Dekorace') };
  var SUBL = { 'Pistole': 'pistols', 'Brokovnice': 'shotguns', 'Samopaly': 'smg', 'Útočné pušky': 'assault_rifle', 'Odstřelovací pušky': 'snipers', 'Granátomety': 'launchers', 'Zaměřovače': 'optics', 'Tlumiče': 'silencers', 'Podvěsné granátomety': 'grenade_launchers', 'Dalekohledy a detektory': 'devices' };
  var CATL = { zbrane: 'rifles', munice: 'ammo', obleky: 'outfits', helmy: 'helmets', medicina: 'meds', piti: 'drinks', jidlo: 'food', knihy: 'recipes', opravy: 'repair_kits', dily: 'crafting', nabytek: 'furniture', granaty: 'explosives', noze: 'melee', prislusenstvi: 'belt', kontejnery: 'containers', zarizeni: 'devices', nastroje: 'tools', doplnky: 'optics', mutanti: 'mutant_parts' };
  function labName(l) { return LABN[l] || (l ? l : RZ_T('Bez kategorie')); }
  function bn(f) { return f.slice(f.lastIndexOf('/') + 1); }
  function isPreset(f) { return f.indexOf(PD) === 0; }
  function goods(f, s) {                          // je sekce seznam zboží?
    if (isPreset(f)) return bn(f) === 'trade_presets.ltx' ? s.n === 'common_stock' : bn(f) !== 'trade_discounts.ltx';
    return f.indexOf(TD) === 0 && /^(supplies|common_supplies)/.test(s.n);
  }
  function groups() {
    if (C.groups) return C.groups;
    var by = {}, out = [];
    Object.keys(S.docs).filter(isPreset).forEach(function (f) {
      S.docs[f].secs.forEach(function (s) {
        if (!goods(f, s)) return;
        var m = /^(.*?)_t(\d+)$/.exec(s.n), g = m ? m[1] : s.n, t = m ? +m[2] : 1;
        if (!by[g]) { var o = /^rz_out_(.+)$/.exec(g), n = GN[g] || (o && [(FAC[o[1]] || o[1]) + RZ_T(' – výstroj a zbraně'), 10 + Object.keys(FAC).indexOf(o[1])]) || [g, 60]; by[g] = { id: g, name: n[0], ord: n[1], secs: [] }; out.push(by[g]); }
        by[g].secs.push({ f: f, s: s, t: t, n: s.n });
      });
    });
    out.forEach(function (g) { g.secs.sort(function (a, b) { return a.t - b.t; }); });
    out.sort(function (a, b) { return a.ord - b.ord || a.name.localeCompare(b.name, RZ_LANG); });
    return (C.groups = out);
  }
  var TN = {}; X.traders.forEach(function (t) { TN[t[0]] = { name: t[1], where: t[2], fac: t[3] }; });
  function traders() {
    if (C.traders) return C.traders;
    var out = [];
    Object.keys(S.docs).forEach(function (f) {
      if (f.indexOf(TD) !== 0 || isPreset(f) || /^mod_/.test(bn(f))) return;
      var d = S.docs[f]; if (!d.secs.some(function (s) { return s.n === 'trader'; }) || !d.secs.some(function (s) { return goods(f, s); })) return;
      var i = TN[bn(f)] || { name: bn(f).replace(/\.ltx$/, ''), where: '', fac: RZ_T('ostatní') };
      out.push({ f: f, id: bn(f).slice(0, -4), name: i.name, where: i.where, fac: i.fac });
    });
    out.sort(function (a, b) { return a.name.localeCompare(b.name, RZ_LANG); });
    return (C.traders = out);
  }
  function trader(id) { return traders().filter(function (t) { return t.id === id; })[0]; }
  function mods(f) { var b = bn(f).slice(0, -4); return Object.keys(S.docs).filter(function (x) { return x.indexOf(TD + 'mod_' + b + '_') === 0; }).sort(); }
  function secOf(f, n, seen) {                    // sekce podle jména v souboru a v jeho #include
    seen = seen || {}; if (seen[f] || !S.docs[f]) return null; seen[f] = 1;
    var d = S.docs[f], r = null;
    d.secs.forEach(function (s) { if (s.n === n && !s.m) r = { f: f, s: s }; }); if (r) return r;
    for (var i = d.inc.length - 1; i >= 0; i--) { r = secOf(f.slice(0, f.lastIndexOf('/') + 1) + d.inc[i], n, seen); if (r) return r; }
    return null;
  }
  function stock(tf, n, seen) {                   // výsledný sortiment sekce: id -> { v, f, s }
    var ck = tf + '|' + n; C.stock = C.stock || {}; if (C.stock[ck]) return C.stock[ck];
    seen = seen || {}; if (seen[n]) return {}; seen[n] = 1;
    var r = secOf(tf, n), o = {}; if (!r) return o;
    r.s.par.forEach(function (p) { var q = stock(tf, p, seen); Object.keys(q).forEach(function (k) { o[k] = q[k]; }); });
    r.s.keys.forEach(function (k) { o[k.k] = { v: k.v, f: r.f, s: n, lab: k.lab }; });
    mods(tf).forEach(function (m) { S.docs[m].secs.forEach(function (s) { if (s.n === n) s.keys.forEach(function (k) { if (k.k[0] === '!') delete o[k.k.slice(1)]; else o[k.k] = { v: k.v, f: m, s: n, lab: k.lab }; }); }); });
    return (C.stock[ck] = o);
  }
  function reach(tf, n, out) { out = out || {}; if (out[n]) return out; var r = secOf(tf, n); if (!r) return out; out[n] = 1; r.s.par.forEach(function (p) { reach(tf, p, out); }); return out; }
  function num(n) { var m = /(\d+)$/.exec(n); return m ? +m[1] : 0; }
  function levels(t) {
    C.lev = C.lev || {}; if (C.lev[t.f]) return C.lev[t.f];
    var d = S.docs[t.f], bs = keyIn(d, 'trader', 'buy_supplies'), v = bs ? bs.v || '' : '';
    var line = bs ? d.L[bs.i].split(';')[0] : '', at = bs ? bs.i : 0;
    while ((line.split('"').length - 1) % 2 && ++at < d.L.length) line += ' ' + d.L[at].split(';')[0];
    v = line.slice(line.indexOf('=') + 1);
    var th = {}; v.replace(/actor_goodwill_ge\(\w+:(\d+)\)/g, function (m, x) { th[+x] = 1; });
    var rk = {}; Object.keys(th).map(Number).sort(function (a, b) { return a - b; }).forEach(function (x, i) { rk[x] = (i + 1) * STEP; });
    var lab = {}; v.replace(/(\{[^}]*\})\s*(\w+)/g, function (m, c, s) {
      var g = /actor_goodwill_ge\(\w+:(\d+)\)/.exec(c), k = /toolkit_task_done\((\d)\)/.exec(c), p = [];
      if (k) p.push(k[1] + RZ_T('. sada nářadí')); if (/drugkit_task_done/.test(c)) p.push(RZ_T('sada na drogy')); if (g) p.push(RZ_T('pověst ') + rk[+g[1]]);
      s = s.toLowerCase(); if (p.length && (!lab[s] || g)) lab[s] = p.join(' + ');
    });
    var out = d.secs.filter(function (s) { return goods(t.f, s) && !s.m; }).map(function (s) { return { n: s.n, f: t.f, s: s, t: num(s.n), label: lab[s.n] || (num(s.n) > 1 ? RZ_T('úroveň ') + num(s.n) : RZ_T('od začátku')) }; });
    out.sort(function (a, b) { return a.t - b.t; });
    return (C.lev[t.f] = out);
  }
  function usersOf(sec) {
    if (!C.users) { C.users = {}; traders().forEach(function (t) { var all = {}; levels(t).forEach(function (l) { reach(t.f, l.n, all); }); Object.keys(all).forEach(function (n) { (C.users[n] = C.users[n] || []).push(t); }); }); }
    return C.users[sec] || [];
  }
  function secTitle(f, n) {
    if (isPreset(f)) { var g = groups().filter(function (x) { return x.secs.some(function (s) { return s.n === n; }); })[0]; if (!g) return n; var t = g.secs.filter(function (s) { return s.n === n; })[0]; return g.name + (g.secs.length > 1 ? ' · tier ' + t.t : ''); }
    var tf = f; if (/^mod_/.test(bn(f))) { var o = traders().filter(function (x) { return mods(x.f).indexOf(f) >= 0; })[0]; if (o) tf = o.f; }
    var tr = traders().filter(function (x) { return x.f === tf; })[0]; if (!tr) return bn(f) + ' · ' + n;
    var l = levels(tr).filter(function (x) { return x.n === n; })[0]; return tr.name + ' · ' + (l ? l.label : n);
  }
  function secHash(f, n) {
    if (isPreset(f)) { var g = groups().filter(function (x) { return x.secs.some(function (s) { return s.n === n; }); })[0]; return '#editor/obchod/' + (g ? g.id : 'rz_wp'); }
    var tr = traders().filter(function (x) { return x.f === f || mods(x.f).indexOf(f) >= 0; })[0]; return '#editor/obchod/t:' + (tr ? tr.id : '');
  }
  function allRows() {
    if (C.rows) return C.rows;
    var o = [];
    Object.keys(S.docs || {}).forEach(function (f) { S.docs[f].secs.forEach(function (s) { if (goods(f, s)) s.keys.forEach(function (k) { if (k.k[0] !== '!' && k.v !== null) o.push({ f: f, s: s.n, k: k.k, v: k.v, lab: k.lab }); }); }); });
    return (C.rows = o);
  }
  function where(id) { if (!C.where) { C.where = {}; allRows().forEach(function (r) { (C.where[r.k] = C.where[r.k] || []).push(r); }); } return C.where[id] || []; }
  function val(v) { var p = String(v == null ? '' : v).split(','); return { c: parseInt(p[0], 10) || 0, p: p.length > 1 ? parseFloat(p[1]) || 0 : 1 }; }
  function mk(c, p) { return c + ', ' + String(Math.round(p * 1000) / 1000); }
  function pct(p) { return String(Math.round(p * 1000) / 10); }
  function barred(tf, id) { C.bar = C.bar || {}; var o = C.bar[tf] || (C.bar[tf] = stock(tf, 'trade_generic_sell')); return id in o && (o[id].v === null || o[id].v === ''); }
  function never(t, n) {                          // sadu má napsanou, ale skoro nic z ní prodávat nesmí (Hbitý)
    var r = secOf(t.f, n); if (!r) return false; var a = r.s.keys.filter(function (k) { return k.v !== null; }); return a.length > 3 && a.filter(function (k) { return barred(t.f, k.k); }).length > a.length / 2;
  }
  function ownerOf(f) { return isPreset(f) ? null : traders().filter(function (t) { return t.f === f || mods(t.f).indexOf(f) >= 0; })[0] || null; }
  function allow(f, id) { var t = ownerOf(f); if (t && barred(t.f, id) && S.bdoc[t.f].secs.some(function (s) { return s.n === 'trade_generic_sell'; })) put(t.f, 'trade_generic_sell', id, '1, 1'); }
  function drop(f, s, k) {                         // smaže řádek zboží i povolení, které k němu editor přidal
    put(f, s, k, null); var t = ownerOf(f);
    if (t && state(t.f, 'trade_generic_sell', k) === 'new' && !S.ed.some(function (e) { return !e.d && e.k === k && e.s !== 'trade_generic_sell' && ownerOf(e.f) === t; })) put(t.f, 'trade_generic_sell', k, null);
  }
  function sideOf(id) {
    if (!C.side) { C.side = { wp: {}, nato: {} }; allRows().forEach(function (r) { var m = /^rz_(wp|nato)_t/.exec(r.s); if (m) C.side[m[1]][r.k] = 1; }); }
    return (C.side.wp[id] ? 'wp' : '') + (C.side.nato[id] ? 'nato' : '');
  }
  function ammoOf(id) { var i = item(id); return (i && i.cat === 'zbrane' && i.det && i.det.ammo) || []; }

  // upozornění k položce v sekci (jen informace, nic neblokuje)
  function warns(f, n, id) {
    var w = [], us = isPreset(f) ? usersOf(n) : traders().filter(function (t) { return t.f === f || mods(t.f).indexOf(f) >= 0; });
    if (!known(id)) w.push('ID <b>' + h(id) + RZ_T('</b> neznám – pokud v modpacku není, hra ho v obchodě tiše přeskočí.'));
    var m = /^rz_(wp|nato)_t(\d)/.exec(n), sd = sideOf(id);
    if (m && cat(id) === 'zbrane' && sd && sd.indexOf(m[1]) < 0) w.push(RZ_T('Zbraň už je v sadě <b>') + (m[1] === 'wp' ? 'NATO' : 'WP') + RZ_T('</b> – prodávaly by ji obě strany.'));
    var pre = isPreset(f); if (pre) us = us.filter(function (t) { return !never(t, n); });
    var b = us.filter(function (t) { return barred(t.f, id); });
    if (b.length && !pre) w.push(RZ_T('Tenhle obchodník prodává jen vyjmenované věci, takže mu ji rovnou povolím.'));
    else if (b.length) w.push((b.length === us.length ? RZ_T('Tahle věc se tu neprodá') : RZ_T('Neprodá ji ') + h(b.slice(0, 4).map(function (t) { return t.name; }).join(', '))) + RZ_T(' – je na seznamu věcí, se kterými ') + (b.length === 1 ? RZ_T('obchodník') : RZ_T('obchodníci')) + RZ_T(' neobchoduje') + (b.length === 1 ? '' : RZ_T('jí')) + '.');
    var am = ammoOf(id);
    if (am.length) {
      var na = us.filter(function (t) { var l = levels(t), all = {}; l.forEach(function (x) { var q = stock(t.f, x.n); Object.keys(q).forEach(function (k) { if (val(q[k].v).c) all[k] = 1; }); }); return !am.some(function (a) { return all[a]; }); });
      if (na.length) w.push(RZ_T('Náboje do ní (') + h(am.slice(0, 2).map(name).join(', ')) + (am.length > 2 ? '…' : '') + RZ_T(') neprodává ') + h(na.slice(0, 4).map(function (t) { return t.name; }).join(', ')) + (na.length > 4 ? RZ_T(' a další') : '') + '.');
    }
    var oth = where(id).filter(function (r) { return !(r.f === f && r.s === n) && val(r.v).c; });
    var chain = {}; us.forEach(function (t) { levels(t).forEach(function (l) { reach(t.f, l.n, chain); }); });
    var dup = oth.filter(function (r) { return isPreset(r.f) ? chain[r.s] : us.some(function (t) { return t.f === r.f; }); });
    if (dup.length) w.push(RZ_T('Už je v: ') + h(dup.slice(0, 4).map(function (r) { return secTitle(r.f, r.s); }).join('; ')) + (dup.length > 4 ? RZ_T(' a dalších') : '') + RZ_T(' – vyšší úroveň přepíše nižší.'));
    return w;
  }

  // ================================================================ výroba
  function craftFiles() { return Object.keys(S.docs).filter(function (f) { return f.indexOf(CD) === 0; }).sort(function (a, b) { return (/mod_craft/.test(b) ? 1 : 0) - (/mod_craft/.test(a) ? 1 : 0) || a.localeCompare(b); }); }
  function ctabs() { return DB.tabs.map(function (t) { return [t[0], t[1]]; }); }
  function rcp(s, k, v, f, lab) { var p = String(v || '').split(',').map(function (x) { return x.trim(); }), parts = []; for (var i = 2; i + 1 < p.length; i += 2) if (p[i]) parts.push([p[i].toLowerCase(), +p[i + 1] || 0]); return { s: s, k: k, id: k.slice(2), tool: +p[0] || 0, book: (p[1] || '').toLowerCase(), parts: parts, f: f, lab: lab || '' }; }
  function recipes() {
    if (C.rec) return C.rec;
    var m = {}, ord = [], tabs = {}; ctabs().forEach(function (t) { tabs[t[0]] = 1; });
    var set = function (r) { var k = r.s + '|' + r.k; if (!(k in m)) ord.push(k); m[k] = r; };
    X.van.forEach(function (r) { set(rcp(r[0], r[1], r[2], '', '')); });
    craftFiles().forEach(function (f) { S.docs[f].secs.forEach(function (s) { if (!tabs[s.n]) return; s.keys.forEach(function (k) { if (k.k[0] === '!') { m[s.n + '|' + k.k.slice(1)] = null; return; } if (/^[a-z]_/.test(k.k) && k.v !== null) set(rcp(s.n, k.k, k.v, f, k.lab)); }); }); });
    return (C.rec = ord.map(function (k) { return m[k]; }).filter(Boolean));
  }
  function removedVan() {
    if (C.rem) return C.rem; var o = [], v = {}; X.van.forEach(function (r) { v[r[0] + '|' + r[1]] = r; });
    craftFiles().forEach(function (f) { S.docs[f].secs.forEach(function (s) { s.keys.forEach(function (k) { var r = k.k[0] === '!' && v[s.n + '|' + k.k.slice(1)]; if (r && !keyIn(S.docs[f], s.n, k.k.slice(1))) o.push({ f: f, s: s.n, k: k.k, r: rcp(r[0], r[1], r[2], '', '') }); }); }); });
    return (C.rem = o);
  }
  function craftHome(tab) {                       // do kterého souboru patří nový recept
    var l = craftFiles().filter(function (f) { return S.docs[f].secs.some(function (s) { return s.n === tab; }); });
    return l.filter(function (f) { return S.docs[f].secs.some(function (s) { return s.n === tab && s.keys.some(function (k) { return /^[a-z]_/.test(k.k); }); }); })[0] || l[0] || null;
  }
  function recVal(r) { return [r.tool, ' ' + r.book].concat(r.parts.map(function (p) { return '  ' + p[0] + ',' + p[1]; })).join(','); }
  function delRecipe(r) {
    if (r.f && (keyIn(S.bdoc[r.f], r.s, r.k) || S.ed.some(function (e) { return e.f === r.f && e.s === r.s && e.k === r.k; }))) put(r.f, r.s, r.k, null);
    if (X.van.some(function (v) { return v[0] === r.s && v[1] === r.k; })) { var f = craftHome(r.s); if (f) put(f, r.s, '!' + r.k, ''); }
  }
  function freeKey(tab, id, own) { var a = 'xyzabcdefghijklmnopqrstuvw'; for (var i = 0; i < a.length; i++) { var k = a[i] + '_' + id; if (k === own || !recipes().some(function (r) { return r.s === tab && r.k === k; })) return k; } return 'x_' + id; }
  function toolName(n) { return DB.tools[n] || RZ_T('nástroj ') + n; }
  function bookName(b) { return /_0$/.test(b) || !b ? RZ_T('umíš od začátku') : name(b); }
  function packs(id, n) { var p = X.pack[id]; return p ? pl(n, RZ_T('balení'), RZ_T('balení'), RZ_T('balení')) + ' = ' + n * p + RZ_T(' ks') : ''; }

  // ================================================================ vzhled
  var css = [
    '#view-edit .pane { padding-bottom: 120px; } body[data-view="edit"] .mast { display: none; }',
    '#view-edit h2.oe-h { font: 700 28px/1.1 var(--display); text-transform: uppercase; letter-spacing: .04em; margin: 0 0 4px; color: #ecebe6; }',
    '#view-edit .oe-sub { color: var(--muted); font-size: 14.5px; margin: 0 0 12px; max-width: 900px; } #view-edit .oe-sub a { color: #bdb8ad; }',
    '.oe-b { padding: 8px 13px; border: 1px solid #444; background: #1a1d1f; color: var(--text); font: 600 14.5px/1 var(--display); letter-spacing: .07em; text-transform: uppercase; cursor: pointer; border-radius: 2px; white-space: nowrap; } .oe-b:hover:not(:disabled) { border-color: var(--amber); color: #fff; } .oe-b:disabled { opacity: .4; cursor: default; }',
    '.oe-b.pri { background: linear-gradient(180deg, #c4492c, #8e3320); border-color: #8e3320; color: #fff; } .oe-b.sm { padding: 5px 9px; font-size: 12.5px; } .oe-b.am { border-color: var(--amber); color: var(--amber); } .oe-b.del { color: #ef8b78; }',
    '.oe-src { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; margin: 0 0 14px; padding: 9px 12px; background: #141719; border: 1px solid var(--line); border-left: 3px solid var(--green); font-size: 14.5px; } .oe-src .g { flex: 1 1 260px; min-width: 0; } .oe-src small { color: var(--muted); display: block; font-size: 13px; }',
    '.oe-src.bad { border-left-color: var(--red); }',
    '.oe-tabs { display: flex; gap: 2px; margin: 0 0 16px; flex-wrap: wrap; } .oe-tabs a { padding: 9px 15px 8px; background: #16191b; border: 1px solid var(--line); color: #bdb8ad; text-decoration: none; font: 600 15px/1 var(--display); letter-spacing: .07em; text-transform: uppercase; } .oe-tabs a.on { background: #2a2415; border-color: var(--amber); color: var(--amber); }',
    '.oe-in, .oe-pk input { width: 100%; min-width: 0; background: #1a1d1f; border: 1px solid #3a4044; color: #eee; font: 15px/1.3 var(--body); padding: 7px 9px; border-radius: 2px; } .oe-in:focus, .oe-pk input:focus { outline: none; border-color: var(--amber); } .oe-in.bad { border-color: var(--red); }',
    '.oe-add { position: sticky; top: 54px; z-index: 20; display: grid; grid-template-columns: minmax(200px, 1fr) 130px 170px 84px 92px auto; gap: 8px; align-items: start; padding: 11px 12px; margin: 0 0 14px; background: #191d1f; border: 1px solid #3a4044; border-left: 3px solid var(--amber); box-shadow: 0 10px 20px #0007; }',
    '.oe-add label > span, .oe-f > span { display: block; font: 600 11.5px/1.2 var(--mono); letter-spacing: .05em; text-transform: uppercase; color: #bdb8ad; margin: 0 0 4px; } .oe-add .oe-b { align-self: start; margin-top: 18px; height: 36px; }',
    '.oe-w { grid-column: 1 / -1; font-size: 13.5px; color: #e6c98f; } .oe-w div { padding: 1px 0 1px 16px; position: relative; } .oe-w div::before { content: "!"; position: absolute; left: 3px; font-weight: 700; color: var(--amber); }',
    '.oe-pk { position: relative; display: block; } .oe-pk small { display: block; color: var(--muted); font: 11.5px var(--mono); margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-transform: none; letter-spacing: 0; font-weight: 400; } .oe-pk small.bad { color: #ef8b78; }',
    '#oe-pop { position: fixed; z-index: 300; background: #15181a; border: 1px solid var(--amber); box-shadow: 0 18px 50px #000c; max-height: 340px; overflow: auto; } #oe-pop[hidden] { display: none; } #oe-pop .pi { display: flex; align-items: center; gap: 9px; padding: 5px 9px; cursor: pointer; border-bottom: 1px solid #23272a; } #oe-pop .pi.on, #oe-pop .pi:hover { background: #2a2415; } #oe-pop .ic { width: 52px; height: 28px; display: flex; align-items: center; justify-content: center; flex: none; } #oe-pop span.t { min-width: 0; flex: 1; } #oe-pop b { display: block; font: 600 14.5px/1.25 var(--body); color: #ecebe6; } #oe-pop small { display: block; color: var(--muted); font: 11.5px var(--mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } #oe-pop em { font: 11.5px var(--mono); color: #8d9a92; flex: none; } #oe-pop .none { padding: 9px 11px; color: var(--muted); font-size: 13.5px; }',
    '.oe-t { margin: 0 0 22px; scroll-margin-top: 170px; } .oe-t > h3 { display: flex; align-items: baseline; gap: 10px; font: 700 20px/1.1 var(--display); text-transform: uppercase; letter-spacing: .05em; color: var(--amber); margin: 0 0 4px; padding: 0 0 5px; border-bottom: 1px solid #3a3320; } .oe-t > h3 small { font: 13px var(--body); color: var(--muted); text-transform: none; letter-spacing: 0; }',
    '.oe-l { font: 600 12px/1 var(--mono); letter-spacing: .06em; text-transform: uppercase; color: #bdb8ad; margin: 13px 0 3px; }',
    '.oe-r { display: grid; grid-template-columns: 58px minmax(0, 1fr) 62px 88px 104px 34px; gap: 8px; align-items: center; padding: 4px 6px; border-bottom: 1px solid #1f2427; border-left: 3px solid transparent; } .oe-r:hover { background: #191d1f; } .oe-r .ic { height: 32px; display: flex; align-items: center; justify-content: center; } .oe-r.chg { border-left-color: var(--amber); } .oe-r.new { border-left-color: var(--green); background: #7fb0690d; } .oe-r.gone { border-left-color: var(--red); opacity: .75; } .oe-r.gone .n b { text-decoration: line-through; color: var(--muted); } .oe-r.flash { animation: oefl 1.8s; } @keyframes oefl { 0%, 40% { background: #e0a43a40; } }',
    '.oe-r .n { min-width: 0; } .oe-r .n b { font: 600 15px/1.25 var(--body); color: #ecebe6; cursor: pointer; } .oe-r .n b:hover { color: var(--amber); } .oe-r .n small { display: block; color: #7f8982; font: 11.5px/1.3 var(--mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .oe-r .oe-in { padding: 5px 6px; font: 14px var(--mono); } .oe-r .pc { display: flex; align-items: center; gap: 4px; color: var(--muted); font: 13px var(--mono); } .oe-r .oe-x { height: 32px; }',
    '.oe-x { background: none; border: 1px solid #3a4044; color: #ef8b78; cursor: pointer; font-size: 16px; line-height: 1; min-height: 32px; border-radius: 2px; } .oe-x:hover { border-color: var(--red); background: #3a1d19; }',
    '.oe-tag { font: 600 10.5px/1 var(--mono); padding: 2px 5px; border-radius: 2px; background: #2a2415; color: var(--amber); margin-left: 6px; vertical-align: 1px; } .oe-tag.g { background: #1f3320; color: #9bd28a; } .oe-tag.r { background: #3a1d19; color: #ef8b78; } .oe-tag.b { background: #1d3140; color: #8cc4e6; }',
    '.oe-noi { display: inline-flex; width: 30px; height: 26px; align-items: center; justify-content: center; border: 1px dashed #444b50; color: #6d766f; font: 600 13px var(--mono); }',
    '.oe-inh { margin: 6px 0 0; } .oe-inh summary { cursor: pointer; color: #bdb8ad; font-size: 14.5px; padding: 5px 0; } .oe-inh summary b { color: #ecebe6; } .oe-inh .oe-r { grid-template-columns: 58px minmax(0, 1fr) 110px auto; }',
    '.oe-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0; } .oe-chips a, .oe-chips span { font: 13px/1 var(--mono); padding: 5px 8px; border: 1px solid #3a4044; color: #bdb8ad; text-decoration: none; border-radius: 2px; } .oe-chips a:hover { border-color: var(--amber); color: var(--amber); }',
    '.oe-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; background: #0f1213f5; border-top: 2px solid var(--amber); box-shadow: 0 -10px 26px #000a; } .oe-bar[hidden] { display: none; } .oe-bar .in { max-width: 1600px; margin: 0 auto; padding: 10px 24px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; } .oe-bar .in > span { flex: 1 1 200px; font-size: 15px; } body[data-view="edit"] #nv-fab { display: none; }',
    '#oe-dlg { position: fixed; inset: 0; z-index: 200; background: #000b; display: flex; align-items: flex-start; justify-content: center; padding: 5vh 16px; } #oe-dlg[hidden] { display: none !important; } #oe-dlg .p { width: min(820px, 100%); max-height: 90vh; overflow-y: auto; background: #121415; border: 1px solid #3a4044; box-shadow: 0 30px 80px #000; padding: 20px 22px; } #oe-dlg h3 { font: 700 25px/1.1 var(--display); text-transform: uppercase; letter-spacing: .04em; color: var(--amber); margin: 0 0 6px; } #oe-dlg h4 { font: 600 13px/1 var(--mono); letter-spacing: .06em; text-transform: uppercase; color: #bdb8ad; margin: 18px 0 6px; } #oe-dlg p { margin: 0 0 8px; color: #c9cdc6; font-size: 15px; } #oe-dlg .ft { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; padding-top: 14px; border-top: 1px solid #2a2a2a; } #oe-dlg .oe-r { grid-template-columns: minmax(0, 1fr) 62px 88px 34px; } #oe-dlg .oe-r .t a { color: #ecebe6; text-decoration: none; font-size: 15px; } #oe-dlg .oe-r .t a:hover { color: var(--amber); }',
    '.oe-ov li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; padding: 6px 0; border-bottom: 1px solid #23272a; font-size: 14.5px; max-width: none; } .oe-ov { list-style: none; margin: 0; padding: 0; } .oe-ov small { display: block; color: var(--muted); font: 12px var(--mono); }',
    '.oe-g2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; } .oe-pr { display: grid; grid-template-columns: 46px minmax(0, 1fr) 80px 34px; gap: 8px; align-items: start; margin: 0 0 7px; } .oe-pr .ic { height: 34px; display: flex; align-items: center; justify-content: center; } .oe-pr .cn small { display: block; color: var(--muted); font: 11px/1.25 var(--mono); margin-top: 2px; }',
    '#view-edit .rcard { position: relative; border-left: 3px solid var(--line); } #view-edit .rcard.chg { border-left-color: var(--amber); } #view-edit .rcard.new { border-left-color: var(--green); } #view-edit .rcard .hd b { cursor: pointer; } #view-edit .rcard .bt { display: flex; gap: 6px; margin-top: 9px; } #view-edit .rcard .hd small { display: block; font: 11.5px var(--mono); color: #7f8982; font-weight: 400; overflow-wrap: anywhere; } #view-edit .rcard .hd > span:last-child { min-width: 0; }',
    '.oe-idr { display: grid; grid-template-columns: 58px minmax(0, 1fr) 130px 100px 140px; gap: 10px; align-items: center; padding: 5px 6px; border-bottom: 1px solid #1f2427; } .oe-idr:hover { background: #191d1f; } .oe-idr .ic { height: 34px; display: flex; align-items: center; justify-content: center; } .oe-idr b { font: 600 15px/1.25 var(--body); color: #ecebe6; } .oe-idr code { display: block; background: none; padding: 0; border: 0; font: 12px var(--mono); color: #a9b3ab; cursor: copy; overflow-wrap: anywhere; } .oe-idr code:hover { color: var(--amber); } .oe-idr .s { color: var(--muted); font-size: 13.5px; }',
    '#oe-toast { position: fixed; left: 50%; bottom: 84px; transform: translateX(-50%); z-index: 400; background: #1f3320; color: #d9f0cf; border: 1px solid var(--green); padding: 10px 16px; font-size: 15px; max-width: min(560px, 92vw); box-shadow: 0 12px 34px #000a; } #oe-toast[hidden] { display: none; }',
    '@media (max-width: 900px) { #view-edit .side { display: none !important; } .oe-add { position: static; grid-template-columns: 1fr 1fr; } .oe-add .oe-pk { grid-column: 1 / -1; } .oe-add .oe-b { margin-top: 0; grid-column: 1 / -1; } }',
    '@media (min-width: 901px) { .oe-mob { display: none !important; } }',
    '@media (max-width: 640px) { .oe-r { grid-template-columns: 50px minmax(0, 1fr) 34px; } .oe-r .n { grid-column: 2 / 3; } .oe-r .oe-x { grid-column: 3; grid-row: 1; } .oe-r .c1 { grid-column: 1; } .oe-r .pc { grid-column: 2; max-width: 110px; } .oe-r .tr { grid-column: 3; display: none; } .oe-inh .oe-r { grid-template-columns: 50px minmax(0, 1fr); } #oe-dlg .oe-r { grid-template-columns: 62px 88px 34px; } #oe-dlg .oe-r .t { grid-column: 1 / -1; } #oe-dlg .oe-r .oe-x { grid-row: auto; } .oe-g2 { grid-template-columns: 1fr; } .oe-idr { grid-template-columns: 50px minmax(0, 1fr) auto; } .oe-idr .s { display: none; } #oe-dlg .p { padding: 16px; } .oe-bar .in { padding: 9px 14px; } .oe-bar .oe-b { flex: 1 1 auto; } }'
  ].join('\n');
  var st0 = document.createElement('style'); st0.textContent = css; document.head.appendChild(st0);

  root.innerHTML = '<aside class="side" id="oe-side"></aside><div class="pane"><nav class="dbtabs" id="oe-db"></nav><div id="oe-main"></div></div>';
  var dbt = document.querySelector('#view-db .dbtabs'); q1('#oe-db').innerHTML = dbt.innerHTML; qa('#oe-db a').forEach(function (a) { a.classList.toggle('on', a.dataset.t === 'editor'); });
  var barEl = document.createElement('div'); barEl.className = 'oe-bar'; barEl.hidden = true; document.body.appendChild(barEl);
  var dlg = document.createElement('div'); dlg.id = 'oe-dlg'; dlg.hidden = true; document.body.appendChild(dlg);
  var pop = document.createElement('div'); pop.id = 'oe-pop'; pop.hidden = true; document.body.appendChild(pop);
  var tst = document.createElement('div'); tst.id = 'oe-toast'; tst.hidden = true; document.body.appendChild(tst);
  var tstT = 0;
  function toast(t) { tst.textContent = t; tst.hidden = false; clearTimeout(tstT); tstT = setTimeout(function () { tst.hidden = true; }, 4200); }
  function busy(t) { S.busy = t; var b = q1('#oe-busy'); if (b) b.textContent = t; else render(); }
  function closeDlg() { dlg.hidden = true; dlg.innerHTML = ''; document.body.style.overflow = ''; popClose(); if (S.stale) { S.stale = 0; render(true); } }
  function openDlg(html) { dlg.innerHTML = '<div class="p" role="dialog" aria-modal="true">' + html + '</div>'; dlg.hidden = false; document.body.style.overflow = 'hidden'; return dlg.firstChild; }
  dlg.addEventListener('mousedown', function (e) { if (e.target === dlg) closeDlg(); });
  document.addEventListener('keydown', function (e) {
    if (document.body.dataset.view !== 'edit') return;
    if (e.key === 'Escape' && !dlg.hidden && pop.hidden) { e.stopPropagation(); closeDlg(); }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && dlg.hidden && !/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) {
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); jump(S.hist, S.redo); }
      else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) { e.preventDefault(); jump(S.redo, S.hist); }
    }
  }, true);

  // ================================================================ našeptávač
  var pf = null, pi = 0, pls = [];
  function popClose() { pop.hidden = true; pf = null; }
  function popPlace() { if (!pf) return; var r = pf.getBoundingClientRect(), be = innerHeight - r.bottom; pop.style.left = Math.max(6, Math.min(r.left, innerWidth - Math.max(r.width, 380) - 6)) + 'px'; pop.style.width = Math.min(innerWidth - 12, Math.max(r.width, 380)) + 'px'; if (be < 260 && r.top > be) { pop.style.top = ''; pop.style.bottom = (innerHeight - r.top + 3) + 'px'; pop.style.maxHeight = Math.min(340, r.top - 10) + 'px'; } else { pop.style.bottom = ''; pop.style.top = (r.bottom + 3) + 'px'; pop.style.maxHeight = Math.min(340, be - 12) + 'px'; } }
  function popShow(inp) {
    pf = inp; var q = inp.value.trim(); pls = q ? find(q, null, 40) : []; pi = 0;
    var htm = pls.map(function (e, i) { var c = where(e.id).filter(function (r) { return val(r.v).c; }).length; return '<div class="pi' + (i ? '' : ' on') + '" data-i="' + i + '"><div class="ic">' + pic(e.id, 26, 50) + '</div><span class="t"><b>' + h(e.n) + '</b><small>' + h(e.id) + '</small></span><em>' + (c ? c + RZ_T('× v obchodě') : h(CATN[e.c] || '')) + '</em></div>'; }).join('');
    if (pls.total > pls.length) htm += RZ_T('<div class="none">…a dalších ') + (pls.total - pls.length) + RZ_T(', napiš víc z názvu nebo ID</div>');
    var id = q.toLowerCase();
    if (/^[a-z0-9_.\-+]{3,}$/.test(id) && /_/.test(id) && !known(id)) { pls.push({ id: id, n: id }); htm += '<div class="pi" data-i="' + (pls.length - 1) + RZ_T('"><div class="ic"><span class="oe-noi">+</span></div><span class="t"><b>Použít ID „') + h(id) + RZ_T('“</b><small>v databázi není – zkontroluj, že ho modpack zná</small></span></div>'); }
    if (!htm) htm = '<div class="none">' + (q ? RZ_T('Nic nenalezeno – zkus jiný název nebo ID.') : RZ_T('Piš název (i bez háčků) nebo ID, třeba „akm“ nebo „wpn_svd“.')) + '</div>';
    pop.innerHTML = htm; pop.hidden = false; popPlace();
  }
  function popMark() { [].forEach.call(pop.querySelectorAll('.pi'), function (d) { var on = +d.dataset.i === pi; d.classList.toggle('on', on); if (on) d.scrollIntoView({ block: 'nearest' }); }); }
  function pickSet(inp, id) { inp.dataset.id = id || ''; inp.value = id ? name(id) : ''; hint(inp); inp.dispatchEvent(new CustomEvent('pick', { bubbles: true })); }
  function hint(inp) { var s = inp.parentNode.querySelector('small'); if (!s) return; var id = inp.dataset.id, t = inp.value.trim(); s.className = !id && t ? 'bad' : ''; s.textContent = id ? id : t ? RZ_T('vyber z nabídky') : ''; }
  pop.addEventListener('mousedown', function (e) { var d = e.target.closest('.pi'); if (!d || !pf) return; e.preventDefault(); var i = pf; pickSet(i, pls[+d.dataset.i].id); popClose(); });
  window.addEventListener('resize', popPlace);
  document.addEventListener('scroll', function (e) { if (pf && e.target !== pop) popPlace(); }, true);
  function pickHtml(id, ph, cls) { return '<span class="oe-pk ' + (cls || '') + '"><input autocomplete="off" spellcheck="false" placeholder="' + h(ph || RZ_T('Název nebo ID…')) + '" data-id="' + h(id || '') + '" value="' + h(id ? name(id) : '') + '"><small>' + h(id || '') + '</small></span>'; }
  function isPick(t) { return t && t.tagName === 'INPUT' && t.parentNode && t.parentNode.classList.contains('oe-pk'); }
  document.addEventListener('focusin', function (e) { if (isPick(e.target)) { if (e.target.dataset.id) e.target.select(); else popShow(e.target); } });
  document.addEventListener('focusout', function (e) { if (isPick(e.target) && pf === e.target) setTimeout(function () { if (pf === e.target && document.activeElement !== e.target) popClose(); }, 120); });
  document.addEventListener('input', function (e) { if (isPick(e.target)) { e.target.dataset.id = ''; hint(e.target); popShow(e.target); e.target.dispatchEvent(new CustomEvent('pick', { bubbles: true })); } });
  document.addEventListener('keydown', function (e) {
    if (!isPick(e.target)) return;
    if (pop.hidden) { if (e.key === 'ArrowDown') popShow(e.target); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (pls.length) { pi = (pi + (e.key === 'ArrowDown' ? 1 : pls.length - 1)) % pls.length; popMark(); } }
    else if (e.key === 'Enter') { if (pls[pi]) { e.preventDefault(); e.stopPropagation(); pickSet(e.target, pls[pi].id); popClose(); } }
    else if (e.key === 'Escape') { e.stopPropagation(); popClose(); }
  }, true);

  // ================================================================ vykreslení
  function render(keep) {
    var y = window.scrollY, act = document.activeElement, m = q1('#oe-main');
    qa('#oe-db a').forEach(function (a) { a.classList.toggle('on', a.dataset.t === 'editor'); });
    if (S.busy || !S.docs) {
      q1('#oe-side').innerHTML = '';
      m.innerHTML = head() + (S.busy ? '<div class="oe-src"><div class="g" id="oe-busy">' + h(S.busy) + '</div></div>' : '<div class="oe-src bad"><div class="g">' + h(S.msg || RZ_T('Core ještě není načtený.')) + RZ_T('</div><button class="oe-b" data-a="git">Načíst z GitHubu</button><button class="oe-b" data-a="dir">Otevřít složku Core</button></div>'));
      bar(); return;
    }
    var b = S.tab === 'vyroba' ? craftView() : S.tab === 'id' ? idView() : tradeView();
    q1('#oe-side').innerHTML = side();
    m.innerHTML = head() + srcBox() + tabsHtml() + b;
    bar();
    if (keep) window.scrollTo({ top: y, behavior: 'instant' });
    if (act && act.id && document.getElementById(act.id)) document.getElementById(act.id).focus();
  }
  function head() { return RZ_T('<h2 class="oe-h">Editor obchodu a výroby</h2><p class="oe-sub">Uprav, co obchodníci prodávají a co jde vyrobit. Na konci si stáhneš hotové soubory pro ReZone Core, nebo je uložíš rovnou do své složky.</p>'); }
  function srcBox() {
    var s = S.src, t = s.kind === 'git' ? 'Core ' + (s.ver || '') + RZ_T(' z GitHubu') + (s.date ? RZ_T(', stav z ') + new Date(s.date).toLocaleString(RZ_LOC, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '') : 'Core ' + (s.ver || '') + RZ_T(' ze složky „') + s.label + '“';
    return '<div class="oe-src' + (s.note ? ' bad' : '') + '"><div class="g"><b>' + h(t) + '</b><small>' + h(s.note || (s.kind === 'dir' ? RZ_T('Změny jde uložit přímo do téhle složky.') : s.kind === 'git' ? RZ_T('Máš novější Core v počítači? Otevři jeho složku, ať upravuješ ji.') : RZ_T('Prohlížeč neumí zapisovat do složky, změny si stáhneš jako ZIP.'))) + '</small></div>' +
      '<button class="oe-b sm" data-a="git">' + (s.kind === 'git' ? RZ_T('Načíst znovu') : RZ_T('Vzít Core z GitHubu')) + RZ_T('</button><button class="oe-b sm" data-a="dir">Otevřít složku Core</button></div>') +
      (S.lost.length ? '<div class="oe-src bad"><div class="g">' + pl(S.lost.length, RZ_T('rozdělaná změna'), RZ_T('rozdělané změny'), RZ_T('rozdělaných změn')) + RZ_T(' z minula v téhle verzi Core nemá kam přijít: ') + h(S.lost.slice(0, 6).map(function (e) { return name(e.k.replace(/^!?[a-z]_(?=\w)/, function (x) { return e.f.indexOf(CD) === 0 ? '' : x; })) + ' (' + e.s + ')'; }).join(', ')) + '</div></div>' : '');
  }
  function tabsHtml() { return '<div class="oe-tabs"><a href="#editor/obchod/' + h(S.grp) + '" class="' + (S.tab === 'obchod' ? 'on' : '') + RZ_T('">Obchod</a><a href="#editor/vyroba/') + h(S.ctab) + '" class="' + (S.tab === 'vyroba' ? 'on' : '') + RZ_T('">Výroba</a><a href="#editor/id" class="') + (S.tab === 'id' ? 'on' : '') + RZ_T('">Databáze předmětů</a></div>'); }
  function edCount(fn) { return S.ed.filter(fn).length; }
  function side() {
    var c = function (n) { return n ? ' <span class="c" style="background:#3a2f17;color:var(--amber)">' + n + '</span>' : ''; };
    if (S.tab === 'vyroba') {
      var r = recipes(); return RZ_T('<h5>Záložky dílny</h5>') + ctabs().map(function (t) { return '<a href="#editor/vyroba/' + t[0] + '" class="' + (S.ctab === t[0] ? 'on' : '') + '">' + h(t[1]) + ' <span class="c">' + r.filter(function (x) { return x.s === t[0]; }).length + '</span></a>'; }).join('');
    }
    if (S.tab === 'id') {
      var by = {}; index().forEach(function (e) { by[e.c] = (by[e.c] || 0) + 1; });
      return RZ_T('<h5>Druh</h5><a href="#editor/id" class="') + (S.idc ? '' : 'on') + RZ_T('">Všechno <span class="c">') + index().length + '</span></a>' + Object.keys(CATN).filter(function (k) { return by[k]; }).map(function (k) { return '<a href="#editor/id/' + k + '" class="' + (S.idc === k ? 'on' : '') + '">' + h(CATN[k][0].toUpperCase() + CATN[k].slice(1)) + ' <span class="c">' + by[k] + '</span></a>'; }).join('');
    }
    var l = function (g) { var ss = {}; g.secs.forEach(function (s) { ss[s.f + '|' + s.n] = 1; }); return '<a href="#editor/obchod/' + g.id + '" class="' + (S.grp === g.id ? 'on' : '') + '">' + h(g.name) + c(edCount(function (e) { return ss[e.f + '|' + e.s]; })) + '</a>'; };
    var gs = groups();
    return RZ_T('<h5>Společné sady</h5>') + gs.filter(function (g) { return g.ord < 10; }).map(l).join('') + gs.filter(function (g) { return g.ord >= 40; }).map(l).join('') +
      RZ_T('<h5>Frakce</h5>') + gs.filter(function (g) { return g.ord >= 10 && g.ord < 40; }).map(l).join('') +
      RZ_T('<h5>Jednotliví obchodníci</h5>') + traders().map(function (t) { var ms = mods(t.f); return '<a href="#editor/obchod/t:' + t.id + '" class="' + (S.grp === 't:' + t.id ? 'on' : '') + '" title="' + h(t.where) + '">' + h(t.name) + c(edCount(function (e) { return e.f === t.f || ms.indexOf(e.f) >= 0; })) + '</a>'; }).join('');
  }
  function mobSel() {
    var o = function (v, n) { return '<option value="' + h(v) + '"' + (S.grp === v ? ' selected' : '') + '>' + h(n) + '</option>'; };
    return RZ_T('<label class="oe-f oe-mob" style="display:block;margin:0 0 12px"><span>Co upravuješ</span><select class="oe-in" data-a="grp"><optgroup label="Společné sady a frakce">') + groups().map(function (g) { return o(g.id, g.name); }).join('') + RZ_T('</optgroup><optgroup label="Obchodníci">') + traders().map(function (t) { return o('t:' + t.id, t.name); }).join('') + '</optgroup></select></label>';
  }
  function state(f, s, k) { var e = null; S.ed.forEach(function (x) { if (x.f === f && x.s === s && x.k === k) e = x; }); return !e ? '' : e.d ? 'gone' : keyIn(S.bdoc[f], s, k) ? 'chg' : 'new'; }
  function rowHtml(r, tiers) {
    var v = val(r.v), z = state(r.f, r.s, r.k), b = keyIn(S.bdoc[r.f], r.s, r.k), old = z === 'chg' && b ? val(b.v) : null;
    var dt = ' data-f="' + h(r.f) + '" data-s="' + h(r.s) + '" data-k="' + h(r.k) + '"';
    var tg = (z === 'new' ? RZ_T('<span class="oe-tag g">nové</span>') : '') + (v.c && v.p >= 1 ? RZ_T('<span class="oe-tag b">vždy</span>') : '') + (!v.c ? RZ_T('<span class="oe-tag r">neprodává</span>') : '') + (old ? RZ_T('<span class="oe-tag">bylo ') + old.c + '×, ' + pct(old.p).replace('.', RZ_DEC) + RZ_T(' %</span>') : '') + (/^mod_/.test(bn(r.f)) ? '<span class="oe-tag" title="' + h(bn(r.f)) + RZ_T('">z doplňku</span>') : '');
    return '<div class="oe-r ' + z + '"' + dt + '><div class="ic">' + pic(r.k, 32, 56) + RZ_T('</div><div class="n"><b data-a="info" title="Kde všude je, nahradit, odebrat">') + h(name(r.k)) + '</b>' + tg + '<small>' + h(r.k) + '</small></div>' +
      '<input class="oe-in c1" type="number" min="0" max="99" step="1" value="' + v.c + RZ_T('" data-e="c" aria-label="Počet kusů" title="Počet kusů">') +
      '<span class="pc"><input class="oe-in" type="number" min="0" max="100" step="5" value="' + pct(v.p) + RZ_T('" data-e="p" aria-label="Šance v procentech" title="Šance u každého kusu, že ho obchodník má">%</span>') +
      (tiers && tiers.length > 1 ? RZ_T('<select class="oe-in tr" data-e="t" title="Přesunout">') + tiers.map(function (t) { return '<option value="' + h(t.f + '|' + t.n) + '"' + (t.n === r.s && t.f === r.f ? ' selected' : '') + '>' + h(t.short) + '</option>'; }).join('') + '</select>' : '<span class="tr"></span>') +
      '<button class="oe-x" data-a="rm" title="Odebrat">×</button></div>';
  }
  function goneHtml(f, s, k, b) { return '<div class="oe-r gone" data-f="' + h(f) + '" data-s="' + h(s) + '" data-k="' + h(k) + '"><div class="ic">' + pic(k, 32, 56) + '</div><div class="n"><b data-a="info">' + h(name(k)) + RZ_T('</b><span class="oe-tag r">odebráno</span><small>') + h(k) + RZ_T('</small></div><span class="c1"></span><span class="pc"></span><button class="oe-b sm" data-a="back" style="grid-column:auto / span 2">Vrátit</button></div>'); }
  function match(k) { if (!S.q) return true; var w = fold(S.q).split(/\s+/), hay = fold(name(k)) + ' ' + k; return w.every(function (x) { return hay.indexOf(x) >= 0; }); }
  function secRows(sc, tiers) {                   // řádky jedné sekce rozdělené podle kategorií
    var ord = [], by = {}, n = 0;
    var add = function (l, x) { if (!by[l]) { by[l] = []; ord.push(l); } by[l].push(x); };
    sc.s.labs.forEach(function (l) { if (!by[l.n]) { by[l.n] = []; ord.push(l.n); } });
    sc.s.keys.forEach(function (k) { if (k.k[0] === '!' || k.v === null || !match(k.k)) return; n++; add(k.lab, rowHtml({ f: sc.f, s: sc.n, k: k.k, v: k.v }, tiers)); });
    S.ed.forEach(function (e) { if (e.d && e.f === sc.f && e.s === sc.n && match(e.k)) { var b = keyIn(S.bdoc[e.f], e.s, e.k); add(b ? b.lab : '', goneHtml(e.f, e.s, e.k, b)); } });
    return { n: n, html: ord.filter(function (l) { return by[l].length; }).map(function (l) { return (l || ord.length > 1 ? '<div class="oe-l">' + h(labName(l)) + '</div>' : '') + by[l].join(''); }).join('') };
  }
  function addBar(tiers, isTr) {
    var labs = {}; tiers.forEach(function (t) { t.s.labs.forEach(function (l) { labs[l.n] = 1; }); });
    if (!S.addT || !tiers.some(function (t) { return t.f + '|' + t.n === S.addT; })) S.addT = tiers[0].f + '|' + tiers[0].n;
    var a = S.add || (S.add = { c: 1, p: 50 });
    return RZ_T('<div class="oe-add" id="oe-add"><label><span>Přidat předmět</span>') + pickHtml(a.id, RZ_T('Název nebo ID, třeba „AKM“ nebo „wpn_svd“'), '') + '</label>' +
      '<label><span>' + (isTr ? RZ_T('Úroveň') : 'Tier') + '</span><select class="oe-in" id="oe-at">' + tiers.map(function (t) { var v = t.f + '|' + t.n; return '<option value="' + h(v) + '"' + (v === S.addT ? ' selected' : '') + '>' + h(t.short) + '</option>'; }).join('') + '</select></label>' +
      RZ_T('<label><span>Kategorie</span><select class="oe-in" id="oe-al" data-l="') + h(Object.keys(labs).join(',')) + '"></select></label>' +
      RZ_T('<label><span>Kusů</span><input class="oe-in" id="oe-ac" type="number" min="1" max="99" value="') + a.c + RZ_T('"></label><label><span>Šance %</span><input class="oe-in" id="oe-ap" type="number" min="1" max="100" step="5" value="') + a.p + '"></label>' +
      RZ_T('<button class="oe-b pri" data-a="add">Přidat</button><div class="oe-w" id="oe-aw"></div></div>');
  }
  function guess(id, have, f) {
    var w = where(id).filter(function (r) { return r.lab && have.indexOf(r.lab) >= 0; })[0]; if (w) return w.lab;
    var i = item(id), l = (i && SUBL[i.sub]) || CATL[cat(id)] || 'misc';
    if (have.indexOf(l) < 0 && cat(id) === 'zbrane') { if (have.indexOf('weapons') >= 0 || /outfits/.test(f)) l = 'weapons'; else if (l !== 'pistols' && have.indexOf('rifles') >= 0) l = 'rifles'; }
    return l;
  }
  function addSync(set) {
    var el = q1('#oe-add'); if (!el) return;
    var inp = q1('.oe-pk input', el), id = inp.dataset.id, a = S.add; a.id = id;
    var t = q1('#oe-at', el).value.split('|'), al = q1('#oe-al', el), have = al.dataset.l.split(',').filter(Boolean);
    if (set && id) {
      var w = where(id).filter(function (r) { return val(r.v).c; })[0], v = w ? val(w.v) : cat(id) === 'zbrane' ? { c: 1, p: 0.4 } : cat(id) === 'munice' ? { c: 3, p: 0.6 } : { c: 1, p: 0.5 };
      q1('#oe-ac', el).value = a.c = v.c; q1('#oe-ap', el).value = a.p = pct(v.p);
    }
    var secLabs = []; var d = S.docs[t[0]]; if (d) d.secs.forEach(function (s) { if (s.n === t[1]) secLabs = s.labs.map(function (l) { return l.n; }); });
    var useL = isPreset(t[0]) || secLabs.length, g = id ? guess(id, have, t[0]) : have[0] || '', cur = !set && al.value && a.keepL ? al.value : g;
    al.disabled = !useL; al.innerHTML = !useL ? RZ_T('<option value="">bez kategorií</option>') : have.concat(have.indexOf(g) < 0 && g ? [g] : []).map(function (l) { return '<option value="' + h(l) + '"' + (l === cur ? ' selected' : '') + '>' + h(labName(l)) + (secLabs.indexOf(l) < 0 ? RZ_T(' (nová)') : '') + '</option>'; }).join('');
    q1('#oe-aw', el).innerHTML = id ? warns(t[0], t[1], id).map(function (x) { return '<div>' + x + '</div>'; }).join('') : '';
  }
  function tradeView() {
    var tr = S.grp.slice(0, 2) === 't:' ? trader(S.grp.slice(2)) : null, g = tr ? null : groups().filter(function (x) { return x.id === S.grp; })[0];
    if (!tr && !g) { S.grp = groups()[0].id; g = groups()[0]; }
    return mobSel() + (tr ? traderView(tr) : groupView(g));
  }
  function filterBox(ph) { return '<div class="toolbar"><label class="tb-filter"><span aria-hidden="true">⌕</span><input id="oe-q" type="search" placeholder="' + h(ph) + '" value="' + h(S.q) + '"></label></div>'; }
  function groupView(g) {
    var tiers = g.secs.map(function (s) { return { f: s.f, n: s.n, s: s.s, short: g.secs.length > 1 ? 'tier ' + s.t : 'sada' }; }), us = {}, ul = [];
    g.secs.forEach(function (s) { usersOf(s.n).forEach(function (t) { if (!us[t.id]) { us[t.id] = 1; ul.push(t); } }); });
    var b = g.secs.map(function (s, i) {
      var r = secRows(s, tiers), par = s.s.par.filter(function (p) { return p !== 'common_stock'; });
      if (S.q && !r.n) return '';
      return '<section class="oe-t" id="oe-s-' + h(s.n) + '"><h3>' + h(g.secs.length > 1 ? 'Tier ' + s.t : g.name) + '<small>' + pl(r.n, RZ_T('položka'), RZ_T('položky'), RZ_T('položek')) + (par.length ? RZ_T(' · navíc k tomu ') + h(par.map(function (p) { return secTitle(s.f, p); }).join(', ')) : '') + '</small></h3>' + (r.html || RZ_T('<p class="oe-sub">Zatím prázdné.</p>')) + '</section>';
    }).join('');
    return '<h2 class="oe-h" style="font-size:24px">' + h(g.name) + RZ_T('</h2><p class="oe-sub">Sada je společná. Změna platí u všech, kdo z ní berou') + (ul.length ? ': ' + ul.map(function (t) { return '<a href="#editor/obchod/t:' + h(t.id) + '">' + h(t.name) + '</a>'; }).join(', ') : RZ_T(' (teď nikdo)')) + '.</p>' +
      addBar(tiers) + filterBox(RZ_T('Filtrovat v téhle sadě…')) + (b || RZ_T('<p class="empty">Nic nenalezeno.</p>'));
  }
  function traderView(t) {
    var lv = levels(t), ms = mods(t.f), tiers = lv.map(function (l) { return { f: t.f, n: l.n, s: l.s, short: l.label }; });
    var b = lv.map(function (l, i) {
      var r = secRows(l, tiers), extra = '';
      ms.forEach(function (m) { S.docs[m].secs.forEach(function (s) { if (s.n === l.n) { var x = secRows({ f: m, n: l.n, s: s }, null); r.n += x.n; extra += x.html; } }); });
      var inh = l.s.par.filter(function (p) { return !lv.some(function (x) { return x.n === p; }); }), own = {}, nb = 0, nz = 0;
      l.s.keys.forEach(function (k) { own[k.k] = 1; });
      var ih = inh.map(function (p) {
        var q = stock(t.f, p), ks = Object.keys(q).filter(function (k) { return !own[k] && match(k) && q[k].v !== null && val(q[k].v).c && (!barred(t.f, k) || (nz++, false)); }); nb += ks.length; if (!ks.length || !S.q && !S.open[l.f + l.n]) return '';
        return '<div class="oe-l">' + h(secTitle(secOf(t.f, p).f, p)) + '</div>' + ks.map(function (k) { var v = val(q[k].v); return '<div class="oe-r" data-f="' + h(t.f) + '" data-s="' + h(l.n) + '" data-k="' + h(k) + '"><div class="ic">' + pic(k, 32, 56) + '</div><div class="n"><b data-a="info">' + h(name(k)) + '</b><small>' + h(k) + '</small></div><span class="pc">' + v.c + '× ' + pct(v.p) + RZ_T(' %</span><span style="display:flex;gap:6px;flex-wrap:wrap"><button class="oe-b sm" data-a="own" data-v="') + h(q[k].v) + RZ_T('" title="Nastavit jen u tohohle obchodníka jiný počet nebo šanci">Jen tady jinak</button><button class="oe-b sm del" data-a="ban" title="Ostatní obchodníci ho budou prodávat dál">Tady neprodávat</button></span></div>'); }).join('');
      }).join('');
      if (S.q && !r.n && !nb) return '';
      return '<section class="oe-t" id="oe-s-' + h(l.n) + '"><h3>' + h(l.label) + '<small>' + (r.n ? pl(r.n, RZ_T('vlastní položka'), RZ_T('vlastní položky'), RZ_T('vlastních položek')) : RZ_T('bez vlastních položek')) + '</small></h3>' + r.html + extra +
        (inh.length ? '<div class="oe-chips">' + inh.map(function (p) { var x = secOf(t.f, p); return x ? '<a href="' + h(secHash(x.f, p)) + '" title="Upravit celou sadu">' + h(secTitle(x.f, p)) + '</a>' : '<span>' + h(p) + RZ_T(' (chybí)</span>'); }).join('') + '</div>' : '') +
        (nb ? '<details class="oe-inh" data-d="' + h(l.f + l.n) + '"' + (S.q || S.open[l.f + l.n] ? ' open' : '') + RZ_T('><summary>Ze společných sad bere navíc <b>') + pl(nb, RZ_T('věc'), RZ_T('věci'), RZ_T('věcí')) + '</b></summary>' + ih + '</details>' : '') + (nz && !S.q ? '<p class="oe-sub" style="margin:4px 0 0">' + (nb ? RZ_T('Dalších ') + nz : RZ_T('Ze sad nic, všech ') + nz + RZ_T(' věcí')) + RZ_T(' má v souboru zakázáno prodávat.</p>') : '') + '</section>';
    }).join('');
    return '<h2 class="oe-h" style="font-size:24px">' + h(t.name) + '</h2><p class="oe-sub">' + h([t.where, t.fac].filter(Boolean).join(' · ')) + ' · <code>' + h(bn(t.f)) + RZ_T('</code>. Věci přidané tady prodává jen on, zbytek má ze společných sad.</p>') +
      addBar(tiers, true) + filterBox(RZ_T('Filtrovat, i ve společných sadách…')) + (b || RZ_T('<p class="empty">Nic nenalezeno.</p>'));
  }
  S.open = {};

  function craftView() {
    if (!ctabs().some(function (t) { return t[0] === S.ctab; })) S.ctab = ctabs()[0][0];
    var tab = S.ctab, q = fold(S.cq).split(/\s+/).filter(Boolean), all = !!q.length;
    var hit = function (r) { var hay = fold(name(r.id) + ' ' + r.id + ' ' + r.parts.map(function (p) { return name(p[0]) + ' ' + p[0]; }).join(' ') + ' ' + bookName(r.book)); return q.every(function (w) { return hay.indexOf(w) >= 0; }); };
    var l = recipes().filter(function (r) { return (all || r.s === tab) && hit(r); }), by = {}, ord = [];
    var tn = {}; ctabs().forEach(function (t) { tn[t[0]] = t[1]; });
    l.forEach(function (r) { var k = all ? tn[r.s] : labName(r.lab); if (!by[k]) { by[k] = []; ord.push(k); } by[k].push(r); });
    var gone = S.ed.filter(function (e) { return e.d && e.k[0] !== '!' && e.f.indexOf(CD) === 0 && e.s === tab && !recipes().some(function (r) { return r.s === e.s && r.k === e.k; }); });
    var rem = removedVan().filter(function (x) { return x.s === tab; });
    return RZ_T('<label class="oe-f oe-mob" style="display:block;margin:0 0 12px"><span>Záložka dílny</span><select class="oe-in" data-a="ctab">') + ctabs().map(function (t) { return '<option value="' + t[0] + '"' + (t[0] === tab ? ' selected' : '') + '>' + h(t[1]) + '</option>'; }).join('') + '</select></label>' +
      RZ_T('<div class="toolbar"><label class="tb-filter"><span aria-hidden="true">⌕</span><input id="oe-cq" type="search" placeholder="Hledat ve všech receptech – výsledek, surovina, ID…" value="') + h(S.cq) + '"></label><span class="tb-count">' + pl(l.length, RZ_T('recept'), RZ_T('recepty'), RZ_T('receptů')) + RZ_T('</span><button class="oe-b pri" data-a="rnew">+ Nový recept</button></div>') +
      (gone.length ? '<div class="oe-chips">' + gone.map(function (e) { return '<a href="#" data-a="rback" data-f="' + h(e.f) + '" data-s="' + h(e.s) + '" data-k="' + h(e.k) + RZ_T('">odebráno: ') + h(name(e.k.slice(2))) + RZ_T(' – vrátit</a>'); }).join('') + '</div>' : '') +
      (ord.map(function (k) { return (ord.length > 1 || all ? '<div class="oe-l" style="margin:16px 0 8px">' + h(k) + '</div>' : '') + '<div class="rgrid">' + by[k].map(recCard).join('') + '</div>'; }).join('') || RZ_T('<p class="empty">Nic nenalezeno.</p>')) +
      (!all && rem.length ? '<details class="oe-inh" style="margin-top:22px" data-d="rem"' + (S.open.rem ? ' open' : '') + RZ_T('><summary>Core schovává <b>') + pl(rem.length, RZ_T('recept'), RZ_T('recepty'), RZ_T('receptů')) + RZ_T('</b> z původní hry</summary><div class="rgrid" style="margin-top:8px">') + (S.open.rem ? rem.map(function (x) { return '<article class="rcard"><div class="hd">' + pic(x.r.id, 38, 80) + '<span><b>' + h(name(x.r.id)) + '</b><small>' + h(x.r.id) + '</small></span></div><button class="oe-b sm" data-a="runhide" data-f="' + h(x.f) + '" data-s="' + h(x.s) + '" data-k="' + h(x.k) + RZ_T('">Vrátit do dílny</button></article>'); }).join('') : '') + '</div></details>' : '');
  }
  function recCard(r) {
    var z = r.f ? state(r.f, r.s, r.k) : ''; if (z === 'new' && X.van.some(function (v) { return v[0] === r.s && v[1] === r.k; })) z = 'chg';
    return '<article class="rcard ' + z + '" data-s="' + h(r.s) + '" data-k="' + h(r.k) + '"><div class="hd">' + pic(r.id, 42, 90) + '<span><b data-a="rinfo">' + h(name(r.id)) + '</b>' + (z === 'new' ? RZ_T('<span class="oe-tag g">nové</span>') : z === 'chg' ? RZ_T('<span class="oe-tag">změněno</span>') : '') + (!r.f ? RZ_T('<span class="oe-tag b">z původní hry</span>') : '') + '<small>' + h(r.id) + '</small></span></div><ul>' +
      r.parts.map(function (p) { return '<li>' + pic(p[0], 24, 48) + '<span>' + h(name(p[0])) + '</span><span class="x" title="' + h(packs(p[0], p[1])) + '">×' + p[1] + (X.pack[p[0]] ? RZ_T(' bal.') : '') + '</span></li>'; }).join('') + '</ul><span class="book' + (/_0$/.test(r.book) ? ' free' : '') + '">' + h(toolName(r.tool)) + ' · ' + h(bookName(r.book)) + RZ_T('</span><div class="bt"><button class="oe-b sm" data-a="redit">Upravit</button><button class="oe-b sm" data-a="rcopy">Kopie</button><button class="oe-b sm del" data-a="rdel">Odebrat</button></div></article>');
  }
  function recDlg(r, copy) {
    var ed = r && !copy, w = r ? { s: r.s, id: copy ? '' : r.id, tool: r.tool, book: r.book, parts: r.parts.map(function (p) { return p.slice(); }), lab: r.lab } : { s: S.ctab, id: '', tool: 1, book: 'recipe_basic_0', parts: [['', 1]], lab: '' };
    var p = openDlg('<h3>' + (ed ? RZ_T('Upravit recept') : RZ_T('Nový recept')) + RZ_T('</h3><label class="oe-f"><span>Co se vyrobí</span>') + pickHtml(w.id, RZ_T('Název nebo ID předmětu'), 'oe-res') + RZ_T('</label><div class="oe-g2" style="margin-top:12px"><label class="oe-f"><span>Záložka dílny</span><select class="oe-in" id="oe-rs">') + ctabs().filter(function (t) { return craftHome(t[0]); }).map(function (t) { return '<option value="' + t[0] + '"' + (t[0] === w.s ? ' selected' : '') + '>' + h(t[1]) + '</option>'; }).join('') + RZ_T('</select></label><label class="oe-f"><span>Skupina v souboru</span><select class="oe-in" id="oe-rl"></select></label><label class="oe-f"><span>Potřebné nářadí</span><select class="oe-in" id="oe-rt">') + Object.keys(DB.tools).map(function (k) { return '<option value="' + k + '"' + (+k === w.tool ? ' selected' : '') + '>' + h(DB.tools[k]) + '</option>'; }).join('') + RZ_T('</select></label><label class="oe-f"><span>Návod, který hráč musí mít</span><select class="oe-in" id="oe-rb"></select></label></div><h4>Suroviny (nejvýš 6)</h4><div id="oe-rp"></div><button class="oe-b sm" data-a="padd">+ Surovina</button><div class="oe-w" id="oe-rw" style="margin-top:12px"></div><div class="ft"><button class="oe-b pri" data-a="rsave">') + (ed ? RZ_T('Uložit recept') : RZ_T('Přidat recept')) + RZ_T('</button><button class="oe-b" data-a="close">Zrušit</button></div>'));
    var bk = Object.keys(X.books), seen0 = {}; recipes().forEach(function (x) { if (x.book && bk.indexOf(x.book) < 0) bk.push(x.book); });
    var kind = function (b) { return b.replace(/_\d+$/, ''); };
    q1('#oe-rb', p).innerHTML = RZ_T('<option value="recipe_basic_0">Žádný – umí to od začátku</option>') + bk.filter(function (b) { return !/_0$/.test(b); }).map(function (b) { return '<option value="' + h(b) + '"' + (b === w.book ? ' selected' : '') + '>' + h(name(b)) + '</option>'; }).join('');
    var parts = function () { q1('#oe-rp', p).innerHTML = w.parts.map(function (x, i) { return '<div class="oe-pr" data-i="' + i + '"><div class="ic">' + (x[0] ? pic(x[0], 30, 44) : '') + '</div>' + pickHtml(x[0], RZ_T('Surovina – název nebo ID'), 'oe-part') + '<div class="cn"><input class="oe-in" type="number" min="1" max="999" value="' + x[1] + RZ_T('" aria-label="Počet"><small>') + h(x[0] ? packs(x[0], x[1]) : '') + '</small></div><button class="oe-x" data-a="pdel" title="Odebrat surovinu">×</button></div>'; }).join(''); q1('[data-a=padd]', p).disabled = w.parts.length >= 6; };
    var labs = function () { var t = q1('#oe-rs', p).value, f = craftHome(t), l = [], c = {}; S.docs[f].secs.forEach(function (s) { if (s.n === t) s.keys.forEach(function (k) { if (k.lab && !c[k.lab]) { c[k.lab] = 1; l.push(k.lab); } }); }); q1('#oe-rl', p).innerHTML = l.length ? l.map(function (x) { return '<option value="' + h(x) + '"' + (x === w.lab ? ' selected' : '') + '>' + h(labName(x)) + '</option>'; }).join('') : RZ_T('<option value="">bez skupin</option>'); q1('#oe-rl', p).disabled = !l.length || (ed && t === w.s); };
    var warn = function () { var id = q1('.oe-res input', p).dataset.id, t = q1('#oe-rs', p).value, o = []; if (id && !known(id)) o.push('ID <b>' + h(id) + RZ_T('</b> neznám – recept na věc, kterou modpack nemá, by hru mohl shodit.')); w.parts.forEach(function (x) { if (x[0] && !known(x[0])) o.push(RZ_T('Surovinu <b>') + h(x[0]) + RZ_T('</b> neznám.')); }); var d = id && recipes().filter(function (x) { return x.id === id && !(ed && x.s === r.s && x.k === r.k); }); if (d && d.length) o.push(RZ_T('Na tohle už ') + (d.length === 1 ? RZ_T('je recept') : RZ_T('jsou ') + d.length + RZ_T(' recepty')) + ' (' + h(d.map(function (x) { return (ctabs().filter(function (y) { return y[0] === x.s; })[0] || [0, x.s])[1]; }).join(', ')) + RZ_T(') – bude jich víc.')); q1('#oe-rw', p).innerHTML = o.map(function (x) { return '<div>' + x + '</div>'; }).join(''); };
    parts(); labs(); warn();
    var err = function (t) { q1('#oe-rw', p).innerHTML = '<div style="color:#ef8b78">' + h(t) + '</div>'; };
    p.addEventListener('pick', function (e) { var d = e.target.closest('.oe-pr'); if (d) { var i = +d.dataset.i; w.parts[i][0] = e.target.dataset.id; q1('.ic', d).innerHTML = w.parts[i][0] ? pic(w.parts[i][0], 30, 44) : ''; q1('.cn small', d).textContent = w.parts[i][0] ? packs(w.parts[i][0], w.parts[i][1]) : ''; } else if (e.target.dataset.id) w.id = e.target.dataset.id; warn(); });
    p.addEventListener('input', function (e) { var d = e.target.closest('.cn'); if (d) { var i = +d.parentNode.dataset.i; w.parts[i][1] = parseInt(e.target.value, 10) || 0; q1('small', d).textContent = w.parts[i][0] ? packs(w.parts[i][0], w.parts[i][1]) : ''; } });
    p.addEventListener('change', function (e) { if (e.target.id === 'oe-rs') { labs(); warn(); } });
    p.addEventListener('click', function (e) {
      var a = (e.target.closest('[data-a]') || {}).dataset; if (!a) return;
      if (a.a === 'padd') { w.parts.push(['', 1]); parts(); var x = qa('.oe-pr .oe-pk input', p); x[x.length - 1].focus(); }
      if (a.a === 'pdel') { w.parts.splice(+e.target.closest('.oe-pr').dataset.i, 1); parts(); warn(); }
      if (a.a === 'rsave') {
        var id = q1('.oe-res input', p).dataset.id, pr = w.parts.filter(function (x) { return x[0]; }), dup = {};
        if (!id) return err(RZ_T('Vyber z nabídky, co se má vyrobit.'));
        if (qa('.oe-pr .oe-pk input', p).some(function (x) { return x.value.trim() && !x.dataset.id; })) return err(RZ_T('Jedna ze surovin není vybraná z nabídky.'));
        if (!pr.length) return err(RZ_T('Recept potřebuje aspoň jednu surovinu.'));
        if (pr.some(function (x) { return !(x[1] >= 1); })) return err(RZ_T('Počet u suroviny musí být aspoň 1.'));
        if (pr.some(function (x) { if (dup[x[0]]) return true; dup[x[0]] = 1; return false; })) return err(RZ_T('Stejná surovina je tam dvakrát – sečti ji do jednoho řádku.'));
        var t = q1('#oe-rs', p).value, book = q1('#oe-rb', p).value, n = { tool: +q1('#oe-rt', p).value, book: book, parts: pr };
        if (ed && book === 'recipe_basic_0' && /_0$/.test(r.book)) n.book = r.book;
        var key = ed && r.id === id && r.s === t ? r.k : freeKey(t, id, ed && r.s === t ? r.k : null), f = craftHome(t);
        change(function () {
          if (ed && (key !== r.k || t !== r.s)) delRecipe(r);
          if (ed && key === r.k && t === r.s && r.f) f = r.f;
          if (keyIn(S.docs[f], t, '!' + key)) put(f, t, '!' + key, null);
          put(f, t, key, recVal(n), q1('#oe-rl', p).value);
        });
        S.ctab = t; closeDlg(); if (!S.cq) location.hash = '#editor/vyroba/' + t; render(true); flash('.rcard[data-k="' + key + '"]');
        toast(ed ? RZ_T('Recept je upravený.') : RZ_T('Recept je přidaný.'));
      }
    });
    if (!ed) q1('.oe-res input', p).focus();
  }

  function idView() {
    var l = find(S.idq, S.idc || null, S.idn);
    return RZ_T('<p class="oe-sub">Všechny předměty, které editor zná: ze hry, z Core i z Boomsticks (i varianty s namontovaným zaměřovačem). Klikni na ID a zkopíruje se.</p><div class="toolbar"><label class="tb-filter"><span aria-hidden="true">⌕</span><input id="oe-iq" type="search" placeholder="Název nebo ID…" value="') + h(S.idq) + RZ_T('"></label><select class="oe-mob" data-a="idc" aria-label="Druh"><option value="">Všechno</option>') + Object.keys(CATN).map(function (k) { return '<option value="' + k + '"' + (S.idc === k ? ' selected' : '') + '>' + h(CATN[k]) + '</option>'; }).join('') + '</select><span class="tb-count">' + pl(l.total, RZ_T('předmět'), RZ_T('předměty'), RZ_T('předmětů')) + RZ_T('</span><button class="oe-b" data-a="idadd">+ Přidat předměty z modu</button></div>') +
      l.map(function (e) {
        var n = where(e.id).filter(function (r) { return val(r.v).c; }).length, rc = recUse(e.id), pr = price(e.id);
        return '<div class="oe-idr" data-k="' + h(e.id) + '"><div class="ic">' + pic(e.id, 34, 56) + '</div><div style="min-width:0"><b>' + h(e.n) + '</b>' + (OWN[e.id] ? RZ_T('<span class="oe-tag g">vlastní</span>') : '') + RZ_T('<code data-a="copy" title="Zkopírovat ID">') + h(e.id) + '</code></div><span class="s">' + h(CATN[e.c] || '') + '</span><span class="s">' + (pr ? Math.round(pr).toLocaleString(RZ_LOC) + ' RU' : '') + '</span><button class="oe-b sm" data-a="info">' + (n ? n + RZ_T('× v obchodě') : rc ? rc + RZ_T('× ve výrobě') : RZ_T('Nikde')) + '</button></div>';
      }).join('') + (l.total > l.length ? RZ_T('<p style="text-align:center;margin:16px 0"><button class="oe-b" data-a="more">Zobrazit další</button></p>') : '') + (l.length ? '' : RZ_T('<p class="empty">Nic nenalezeno. Věc z nového modu si můžeš přidat tlačítkem nahoře.</p>'));
  }
  function recUse(id) { if (!C.ru) { C.ru = {}; recipes().forEach(function (r) { var s = {}; s[r.id] = 1; r.parts.forEach(function (p) { s[p[0]] = 1; }); Object.keys(s).forEach(function (k) { C.ru[k] = (C.ru[k] || 0) + 1; }); }); } return C.ru[id] || 0; }

  // ---- karta předmětu: kde všude je, nahradit a odebrat všude
  function infoDlg(id) {
    var w = where(id), rc = recipes().filter(function (r) { return r.id === id; }), ru = recipes().filter(function (r) { return r.parts.some(function (p) { return p[0] === id; }); }), pr = price(id);
    var tn = {}; ctabs().forEach(function (t) { tn[t[0]] = t[1]; });
    var p = openDlg('<div style="display:flex;gap:14px;align-items:center;margin-bottom:8px">' + pic(id, 60, 130) + '<div style="min-width:0"><h3 style="margin:0">' + h(name(id)) + '</h3><code style="user-select:all">' + h(id) + '</code>' + (pr ? ' · ' + Math.round(pr).toLocaleString(RZ_LOC) + ' RU' : '') + '</div></div>' +
      RZ_T('<h4>V obchodě (') + w.length + ')</h4>' + (w.map(function (r) { var v = val(r.v); return '<div class="oe-r ' + state(r.f, r.s, r.k) + '" data-f="' + h(r.f) + '" data-s="' + h(r.s) + '" data-k="' + h(r.k) + '"><span class="t"><a href="' + h(secHash(r.f, r.s)) + '" data-a="goto">' + h(secTitle(r.f, r.s)) + '</a>' + (v.c ? '' : RZ_T('<span class="oe-tag r">neprodává</span>')) + '</span><input class="oe-in" type="number" min="0" max="99" value="' + v.c + RZ_T('" data-e="c" title="Počet kusů"><span class="pc"><input class="oe-in" type="number" min="0" max="100" step="5" value="') + pct(v.p) + RZ_T('" data-e="p" title="Šance">%</span><button class="oe-x" data-a="rm" title="Odebrat odtud">×</button></div>'); }).join('') || RZ_T('<p>Nikdo to neprodává.</p>')) +
      RZ_T('<h4>Ve výrobě (') + (rc.length + ru.length) + ')</h4>' + (rc.concat(ru).slice(0, 14).map(function (r) { return '<p style="margin:0 0 4px">' + (r.id === id ? RZ_T('Vyrobí se v záložce ') : RZ_T('Surovina na ')) + '<a href="#editor/vyroba/' + r.s + '" data-a="gorec" data-k="' + h(r.k) + '">' + h(r.id === id ? tn[r.s] : name(r.id)) + '</a></p>'; }).join('') || RZ_T('<p>V žádném receptu není.</p>')) + (rc.length + ru.length > 14 ? RZ_T('<p>…a dalších ') + (rc.length + ru.length - 14) + '</p>' : '') +
      (w.length || rc.length || ru.length ? RZ_T('<h4>Vyměnit všude za jiný předmět</h4><div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:start">') + pickHtml('', RZ_T('Čím ho nahradit – název nebo ID'), 'oe-rep') + RZ_T('<button class="oe-b" data-a="repl">Vyměnit</button></div><p style="font-size:13.5px;color:var(--muted);margin-top:6px"><label><input type="checkbox" id="oe-rt1" checked> v obchodě</label> &nbsp; <label><input type="checkbox" id="oe-rt2" checked> v receptech</label></p>') : '') +
      RZ_T('<p style="font-size:13.5px;color:var(--muted)">Mění se jen obchod a výroba. Výzbroj NPC, skrýše a věci na mapě zůstanou.</p><div class="ft">') + (w.length ? RZ_T('<button class="oe-b del" data-a="rmall">Odebrat od všech obchodníků</button>') : '') + RZ_T('<button class="oe-b" data-a="close">Zavřít</button></div>'));
    p.addEventListener('click', function (e) {
      var a = e.target.closest('[data-a]'); if (!a) return; var k = a.dataset.a;
      if (k === 'goto' || k === 'gorec') { e.preventDefault(); S.q = ''; S.cq = ''; var sel = k === 'goto' ? '#oe-main .oe-r[data-k="' + id + '"][data-s="' + a.closest('.oe-r').dataset.s + '"]' : '.rcard[data-k="' + a.dataset.k + '"]', to0 = a.getAttribute('href'); closeDlg(); if (location.hash === to0) render(); else location.hash = to0; setTimeout(function () { flash(sel); }, 120); }
      if (k === 'rm') { var d = a.closest('.oe-r').dataset; change(function () { drop(d.f, d.s, d.k); }); infoDlg(id); }
      if (k === 'rmall') { change(function () { w.forEach(function (r) { drop(r.f, r.s, r.k); }); }); closeDlg(); toast(name(id) + RZ_T(' už nikdo neprodává (') + pl(w.length, RZ_T('místo'), RZ_T('místa'), RZ_T('míst')) + ').'); }
      if (k === 'repl') {
        var to = q1('.oe-rep input', p).dataset.id; if (!to) { q1('.oe-rep input', p).focus(); return; } if (to === id) return;
        var nt = 0, nr = 0, sk = [];
        change(function () {
          if (q1('#oe-rt1', p).checked) w.forEach(function (r) { drop(r.f, r.s, id); allow(r.f, to); if (!keyIn(S.docs[r.f], r.s, to)) put(r.f, r.s, to, r.v, r.lab); nt++; });
          if (q1('#oe-rt2', p).checked) {
            ru.concat(rc.filter(function (r) { return ru.indexOf(r) < 0; })).forEach(function (r) {
              var n = { tool: r.tool, book: r.book, parts: r.parts.map(function (x) { return [x[0] === id ? to : x[0], x[1]]; }) }, c = {};
              if (n.parts.some(function (x) { if (c[x[0]]) return true; c[x[0]] = 1; return false; })) { sk.push(name(r.id)); return; }
              var f = r.f || craftHome(r.s), key = r.k; if (r.id === id) { key = freeKey(r.s, to, null); delRecipe(r); }
              put(f, r.s, key, recVal(n), r.lab); nr++;
            });
          }
        });
        closeDlg(); toast(RZ_T('Vyměněno: ') + pl(nt, RZ_T('místo v obchodě'), RZ_T('místa v obchodě'), RZ_T('míst v obchodě')) + ', ' + pl(nr, RZ_T('recept'), RZ_T('recepty'), RZ_T('receptů')) + '.' + (sk.length ? RZ_T(' Vynechal jsem ') + sk.join(', ') + RZ_T(' – nová věc už v receptu je.') : ''));
      }
    });
    p.addEventListener('change', function (e) { var r = e.target.closest('.oe-r'); if (r && e.target.dataset.e) { S.stale = 1; editRow(r, false); } });
  }

  // ---- vlastní předměty
  function idDlg() {
    var p = openDlg(RZ_T('<h3>Přidat předměty z modu</h3><p>Editor pak nové věci našeptává stejně jako ostatní. Ukládá se jen ve tvém prohlížeči.</p><h4>Ze souborů modu</h4><p>Vyber složku modu (nebo jeho <code>gamedata\\configs</code>). Najdu v ní nové zbraně a předměty i s názvy z textů.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="oe-b am" data-a="scan">Vybrat složku modu</button><button class="oe-b" data-a="scanf">Vybrat soubory</button></div><p id="oe-sc" style="margin-top:8px;color:#9bd28a"></p><h4>Ručně</h4><div class="oe-g2"><label class="oe-f"><span>ID ze hry</span><input class="oe-in" id="oe-ni" placeholder="wpn_nova_zbran" spellcheck="false"></label><label class="oe-f"><span>Název</span><input class="oe-in" id="oe-nn" placeholder="Nová zbraň"></label></div><p style="margin-top:8px"><button class="oe-b" data-a="one">Přidat</button></p>') + (Object.keys(OWN).length ? RZ_T('<h4>Přidané (') + Object.keys(OWN).length + RZ_T(')</h4><button class="oe-b sm del" data-a="wipe">Zapomenout všechny přidané</button>') : '') + RZ_T('<div class="ft"><button class="oe-b" data-a="close">Hotovo</button></div>'));
    var keep = function () { try { localStorage.setItem(KEYID, JSON.stringify(OWN)); } catch (e) { toast(RZ_T('Prohlížeč to nedovolil uložit natrvalo, platí to do zavření stránky.')); } IDX = null; render(true); };
    p.addEventListener('click', function (e) {
      var a = (e.target.closest('[data-a]') || {}).dataset; if (!a) return;
      if (a.a === 'one') { var id = q1('#oe-ni', p).value.trim().toLowerCase(); if (!/^[a-z0-9_.\-+]+$/.test(id)) { q1('#oe-ni', p).classList.add('bad'); return; } OWN[id] = [q1('#oe-nn', p).value.trim()]; keep(); q1('#oe-sc', p).textContent = RZ_T('Přidáno: ') + name(id); q1('#oe-ni', p).value = q1('#oe-nn', p).value = ''; }
      if (a.a === 'wipe') { OWN = {}; keep(); idDlg(); }
      if (a.a === 'scan' || a.a === 'scanf') { var i = document.createElement('input'); i.type = 'file'; i.multiple = true; if (a.a === 'scan') i.webkitdirectory = true; else i.accept = '.ltx,.xml'; i.onchange = function () { scan([].slice.call(i.files)).then(function (r) { keep(); q1('#oe-sc', p).textContent = r.n ? RZ_T('Přidáno ') + pl(r.n, RZ_T('předmět'), RZ_T('předměty'), RZ_T('předmětů')) + (r.no ? ' (' + r.no + RZ_T(' bez českého názvu)') : '') + '.' : RZ_T('Nic nového jsem nenašel (') + pl(r.f, RZ_T('soubor'), RZ_T('soubory'), RZ_T('souborů')) + ').'; }); }; i.click(); }
    });
  }
  function scan(files) {
    var secs = {}, str = {}, nf = 0;
    return Promise.all(files.map(function (f) {
      var p = (f.webkitRelativePath || f.name).toLowerCase();
      if (/\.ltx$/.test(p) && f.size < 4e6) { nf++; return f.arrayBuffer().then(function (b) { var c = null; dec(b).split('\n').forEach(function (l) { l = l.split(';')[0].trim(); var m = /^([!@]*)\[([^\]]+)\]\s*:?\s*(.*)$/.exec(l); if (m) { c = m[2].trim().toLowerCase(); if (!secs[c]) secs[c] = { p: [], k: {}, n: !m[1] }; if (!m[1]) { secs[c].n = true; secs[c].p = m[3].split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean); } return; } var e = l.indexOf('='); if (c && e > 0) secs[c].k[l.slice(0, e).trim().toLowerCase()] = l.slice(e + 1).trim(); }); }); }
      if (/\.xml$/.test(p) && f.size < 4e6) {
        nf++; var pr = /[\/\\]cze[\/\\]/.test(p) ? 3 : /[\/\\]eng[\/\\]/.test(p) ? 2 : 1;
        return f.arrayBuffer().then(function (b) { var hd = dec(b.slice(0, 200)), m = /encoding\s*=\s*["']([^"']+)/i.exec(hd), cs = pr === 3 ? 'windows-1250' : (m && m[1]) || 'windows-1251', t; try { t = new TextDecoder(cs).decode(b); } catch (e) { t = new TextDecoder('windows-1251').decode(b); } t.replace(/<string\s+id\s*=\s*"([^"]+)"[^>]*>\s*<text[^>]*>([\s\S]*?)<\/text>/g, function (x, id, v) { if (!str[id] || str[id][0] < pr) str[id] = [pr, v.replace(/%c\[[^\]]*\]|\\n/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()]; }); });
      }
      return null;
    })).then(function () {
      var n = 0, no = 0, g = function (s, k, d) { var x = secs[s]; if (!x || d > 10) return null; if (k in x.k) return x.k[k]; for (var i = x.p.length - 1; i >= 0; i--) { var v = g(x.p[i], k, d + 1); if (v != null) return v; } return null; };
      Object.keys(secs).forEach(function (s) {
        if (!secs[s].n || BYID[s] || DB.names[s] || /_hud$|^up(gr)?_|^sil_|^scope_/.test(s)) return;
        var iv = g(s, 'inv_name', 0); if (!iv && !(g(s, 'inv_grid_x', 0) != null && /^(wpn|ammo|helm|itm|mag|prt|equ)_/.test(s))) return;
        var nm = iv && str[iv] ? str[iv][1] : ''; if (EXT[s] && !nm) return; if (!nm) no++; if (!OWN[s]) n++; OWN[s] = [nm];
      });
      return { n: n, no: no, f: nf };
    });
  }

  // ================================================================ změny a uložení
  function describe(e) {
    var b = keyIn(S.bdoc[e.f], e.s, e.k), cr = e.f.indexOf(CD) === 0, tn = {}; ctabs().forEach(function (t) { tn[t[0]] = t[1]; });
    var sh = function (v) { var x = val(v); return x.c ? x.c + RZ_T('×, šance ') + pct(x.p).replace('.', RZ_DEC) + RZ_T(' %') : RZ_T('neprodává'); };
    if (cr) {
      var id = e.k.replace(/^!/, '').slice(2), hide = e.k[0] === '!';
      var rs = function (v) { var r = rcp(e.s, e.k, v, '', ''); return toolName(r.tool) + ', ' + bookName(r.book) + ': ' + r.parts.map(function (p) { return p[1] + '× ' + name(p[0]); }).join(', '); };
      return { t: RZ_T('Výroba · ') + (tn[e.s] || e.s), n: name(id), id: id, d: hide ? (e.d ? RZ_T('recept z původní hry je zpátky') : RZ_T('recept z původní hry schovaný')) : e.d ? RZ_T('recept odebraný') : (b ? RZ_T('recept změněný – ') : RZ_T('nový recept – ')) + rs(e.v) };
    }
    if (e.s === 'trade_generic_sell') return { t: (ownerOf(e.f) || { name: bn(e.f) }).name + RZ_T(' · povolený prodej'), n: name(e.k), id: e.k, d: e.d ? RZ_T('povolení odebrané') : RZ_T('smí ji prodávat') };
    return { t: secTitle(e.f, e.s), n: name(e.k), id: e.k, d: e.d ? RZ_T('odebráno (bylo ') + sh(b && b.v) + ')' : !b && !val(e.v).c ? RZ_T('tady se nebude prodávat') : b ? sh(b.v) + ' → ' + sh(e.v) : RZ_T('přidáno: ') + sh(e.v) };
  }
  function bar() {
    var n = S.ed.length, on = document.body.dataset.view === 'edit' && S.docs && (n || S.hist.length || S.redo.length);
    barEl.hidden = !on; if (!on) return;
    barEl.innerHTML = '<div class="in"><span>' + (n ? '<b>' + pl(n, RZ_T('změna'), RZ_T('změny'), RZ_T('změn')) + RZ_T('</b> v ') + pl(changed().length, RZ_T('souboru'), RZ_T('souborech'), RZ_T('souborech')) : RZ_T('Beze změn')) + '</span><button class="oe-b" data-a="undo"' + (S.hist.length ? '' : ' disabled') + RZ_T('>Zpět</button><button class="oe-b" data-a="redo"') + (S.redo.length ? '' : ' disabled') + RZ_T('>Vpřed</button><button class="oe-b') + (n ? ' pri' : '') + '" data-a="review"' + (n ? '' : ' disabled') + RZ_T('>Zkontrolovat a uložit</button></div>');
  }
  function review() {
    var by = {}, ord = [], ws = [];
    S.ed.forEach(function (e, i) {
      var d = describe(e); if (!by[d.t]) { by[d.t] = []; ord.push(d.t); } by[d.t].push([d, i, e]);
      if (e.err) ws.push(d.n + ' (' + d.t + '): ' + e.err);
      if (!e.d && e.f.indexOf(TD) === 0 && e.s !== 'trade_generic_sell' && val(e.v).c) warns(e.f, e.s, e.k).filter(function (x) { return !/^(Už je v|Already in)/.test(x); }).forEach(function (x) { ws.push('<b>' + h(d.n) + '</b> (' + h(d.t) + '): ' + x); });
      if (!e.d && e.v && e.f.indexOf(CD) === 0) { var r = rcp(e.s, e.k, e.v, '', ''); [r.id].concat(r.parts.map(function (p) { return p[0]; })).forEach(function (x) { if (!known(x)) ws.push(RZ_T('Recept <b>') + h(name(r.id)) + '</b>: ID ' + h(x) + RZ_T(' neznám.')); }); }
    });
    var ch = changed(), git = S.src.kind === 'git' && TOKEN;
    var p = openDlg(RZ_T('<h3>Zkontrolovat a uložit</h3>') + (ws.length ? RZ_T('<h4>Pozor na</h4><div class="oe-w">') + ws.slice(0, 12).map(function (x) { return '<div>' + x + '</div>'; }).join('') + (ws.length > 12 ? RZ_T('<div>…a dalších ') + (ws.length - 12) + '</div>' : '') + '</div>' : '') +
      ord.map(function (t) { return '<h4>' + h(t) + '</h4><ul class="oe-ov">' + by[t].map(function (x) { return '<li><span><b>' + h(x[0].n) + '</b> – ' + h(x[0].d) + '<small>' + h(x[0].id) + '</small></span><button class="oe-b sm" data-a="undo1" data-i="' + x[1] + RZ_T('">Vrátit</button></li>'); }).join('') + '</ul>'; }).join('') +
      RZ_T('<h4>Soubory (') + ch.length + ')</h4><p style="font:12.5px/1.6 var(--mono);color:var(--muted);overflow-wrap:anywhere">' + ch.map(function (f) { return 'gamedata/' + h(f); }).join('<br>') + '</p><p id="oe-sm" style="color:#9bd28a;min-height:1.3em"></p>' +
      '<div class="ft">' + (S.src.kind === 'dir' ? RZ_T('<button class="oe-b pri" data-a="savedir">Uložit do složky ') + h(S.src.label) + '</button>' : '') + '<button class="oe-b' + (S.src.kind === 'dir' ? '' : ' pri') + RZ_T('" data-a="zip">Stáhnout ZIP</button>') + (git ? RZ_T('<button class="oe-b am" data-a="commit">Uložit na GitHub…</button>') : '') + RZ_T('<button class="oe-b" data-a="txt">Kopírovat přehled</button><button class="oe-b del" data-a="wipeall">Zahodit vše</button><button class="oe-b" data-a="close">Zavřít</button></div>') +
      RZ_T('<p style="font-size:13.5px;color:var(--muted);margin-top:10px">ZIP má uvnitř <code>gamedata</code>. Rozbal ho přes složku modu [ReZone] Core, nebo ho v Mod Organizeru nainstaluj jako samostatný mod hned pod Core.</p>'));
    var say = function (t, bad) { var m = q1('#oe-sm', p); if (m) { m.style.color = bad ? '#ef8b78' : '#9bd28a'; m.textContent = t; } };
    p.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-a]'); if (!b) return; var a = b.dataset.a;
      if (a === 'undo1') { var i = +b.dataset.i; change(function () { S.ed = S.ed.filter(function (x, j) { return j !== i; }); }); if (S.ed.length) review(); else closeDlg(); }
      if (a === 'wipeall') { if (b.dataset.sure) { change(function () { S.ed = []; }); closeDlg(); toast(RZ_T('Zahozeno. Tlačítko Zpět to ještě vrátí.')); } else { b.dataset.sure = 1; b.textContent = RZ_T('Opravdu zahodit?'); } }
      if (a === 'zip') { save(zip(ch.map(function (f) { return ['gamedata/' + f, enc(S.docs[f].text)]; })), 'ReZone_Core_obchod_a_vyroba.zip'); say(RZ_T('ZIP se stahuje. Změny tu zůstanou rozdělané, dokud je nezahodíš.')); }
      if (a === 'txt') { var t = ord.map(function (k) { return k + '\n' + by[k].map(function (x) { return '- ' + x[0].n + ' (' + x[0].id + '): ' + x[0].d; }).join('\n'); }).join('\n\n'); copy(t).then(function () { say(RZ_T('Přehled je ve schránce.')); }, function () { say(RZ_T('Schránka není dostupná.'), 1); }); }
      if (a === 'savedir') { b.disabled = true; saveDir(ch).then(function () { closeDlg(); done(); toast(RZ_T('Uloženo do složky ') + S.src.label + ' (' + pl(ch.length, RZ_T('soubor'), RZ_T('soubory'), RZ_T('souborů')) + ').'); }, function (e) { b.disabled = false; say(RZ_T('Neuloženo: ') + e.message, 1); }); }
      if (a === 'commit') commitDlg(ch, ord, by);
    });
  }
  function done() { changed().forEach(function (f) { S.base[f] = S.docs[f].text; S.bdoc[f] = parse(S.base[f]); }); S.ed = []; S.hist = []; S.redo = []; rebuild(); saveDraft(); render(true); }
  function saveDir(ch) {
    var g = S.src.gd, fh = {};
    var perm = g.requestPermission ? g.requestPermission({ mode: 'readwrite' }) : Promise.resolve('granted');
    return perm.then(function (r) {
      if (r !== 'granted') throw new Error(RZ_T('prohlížeč nemá povolený zápis do složky'));
      return Promise.all(ch.map(function (f) {
        var p = f.split('/'), n = p.pop();
        return p.reduce(function (pr, x) { return pr.then(function (d) { return d.getDirectoryHandle(x); }); }, Promise.resolve(g)).then(function (d) { return d.getFileHandle(n); })
          .then(function (x) { fh[f] = x; return x.getFile(); }).then(function (x) { return x.arrayBuffer(); }).then(function (b) { if (dec(b) !== S.base[f]) throw new Error(RZ_T('soubor ') + bn(f) + RZ_T(' se mezitím na disku změnil. Klikni na Otevřít složku Core a načti ho znovu, rozdělané změny se zachovají')); });
      }));
    }).then(function () { return ch.reduce(function (pr, f) { return pr.then(function () { return fh[f].createWritable(); }).then(function (w) { return w.write(enc(S.docs[f].text)).then(function () { return w.close(); }); }); }, Promise.resolve()); });
  }
  function b64(u) { var s = ''; for (var i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }
  function commitDlg(ch) {
    var p = openDlg(RZ_T('<h3>Uložit na GitHub</h3><p>Do repozitáře <b>') + h(REPO) + RZ_T('</b> (větev ') + h(BRANCH) + RZ_T(') se zapíše ') + pl(ch.length, RZ_T('soubor'), RZ_T('soubory'), RZ_T('souborů')) + RZ_T(' ve složce <b>') + h(S.src.dir) + RZ_T('</b>.</p><p style="color:#e6c98f">Hráčům se změny dostanou při příští aktualizaci přes launcher. Ve hře si je nejdřív vyzkoušej ze ZIPu.</p><label class="oe-f"><span>Popis změny</span><input class="oe-in" id="oe-cm" value="Editor: úprava obchodu a výroby"></label><p id="oe-sm" style="min-height:1.3em;margin-top:8px"></p><div class="ft"><button class="oe-b pri" data-a="go">Zapsat na GitHub</button><button class="oe-b" data-a="rev">Zpět</button></div>'));
    var say = function (t, bad) { var m = q1('#oe-sm', p); m.style.color = bad ? '#ef8b78' : '#9bd28a'; m.textContent = t; };
    p.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'rev') { review(); return; } if (b.dataset.a !== 'go') return;
      b.disabled = true; say(RZ_T('Kontroluju, že soubory mezitím nikdo nezměnil…'));
      var full = function (f) { return 'ReZone/mods/' + S.src.dir + '/gamedata/' + f; }, hd, tree0;
      api('/git/ref/heads/' + encodeURIComponent(BRANCH)).then(function (r) { hd = r.object.sha; return api('/git/commits/' + hd); }).then(function (c) {
        tree0 = c.tree.sha;
        return Promise.all(ch.map(function (f) { return api('/contents/' + full(f).split('/').map(encodeURIComponent).join('/') + '?ref=' + hd).then(function (j) { if (atob(String(j.content || '').replace(/\s/g, '')) !== S.base[f]) throw new Error(RZ_T('soubor ') + bn(f) + RZ_T(' mezitím někdo změnil. Dej Načíst znovu, rozdělané změny se zachovají')); }); }));
      }).then(function () { say(RZ_T('Zapisuju…')); return Promise.all(ch.map(function (f) { return api('/git/blobs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: b64(enc(S.docs[f].text)), encoding: 'base64' }) }).then(function (x) { return { path: full(f), mode: '100644', type: 'blob', sha: x.sha }; }); })); })
        .then(function (t) { return api('/git/trees', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base_tree: tree0, tree: t }) }); })
        .then(function (t) { return api('/git/commits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: q1('#oe-cm', p).value.trim() || 'Editor: úprava obchodu a výroby', tree: t.sha, parents: [hd] }) }); })
        .then(function (c) { return api('/git/refs/heads/' + encodeURIComponent(BRANCH), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sha: c.sha }) }).then(function () { S.src.ref = c.sha; S.src.date = new Date().toISOString(); }); })
        .then(function () { closeDlg(); done(); toast(RZ_T('Uloženo na GitHub.')); }, function (e) { b.disabled = false; say(RZ_T('Neuloženo: ') + (e.status === 401 || e.status === 403 || e.status === 404 ? RZ_T('tvůj přístup do repozitáře to nedovoluje') : e.message) + '.', 1); });
    });
  }
  var CRC = null;
  function crc(b) { if (!CRC) { CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } } var x = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) x = CRC[(x ^ b[i]) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var out = [], cd = [], off = 0, d = new Date(), tm = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, dt = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate();
    var w = function (a) { var u = new Uint8Array(a.reduce(function (s, x) { return s + x[1]; }, 0)), v = new DataView(u.buffer), p = 0; a.forEach(function (x) { if (x[1] === 2) v.setUint16(p, x[0], true); else v.setUint32(p, x[0], true); p += x[1]; }); return u; };
    files.forEach(function (f) {
      var n = new TextEncoder().encode(f[0]), c = crc(f[1]), l = f[1].length, h0 = [[20, 2], [0x800, 2], [0, 2], [tm, 2], [dt, 2], [c, 4], [l, 4], [l, 4], [n.length, 2], [0, 2]];
      out.push(w([[0x04034b50, 4]].concat(h0)), n, f[1]);
      cd.push(w([[0x02014b50, 4], [20, 2]].concat(h0, [[0, 2], [0, 2], [0, 2], [0, 4], [off, 4]])), n);
      off += 30 + n.length + l;
    });
    var cl = cd.reduce(function (s, x) { return s + x.length; }, 0);
    return new Blob(out.concat(cd, [w([[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [cl, 4], [off, 4], [0, 2]])]), { type: 'application/zip' });
  }
  function save(blob, n) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 20000); }
  function copy(t) { return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject(new Error(RZ_T('bez schránky'))); }
  function flash(sel) { var e = document.querySelector(sel); if (!e) return; var r = e.getBoundingClientRect(); if (r.top < 190 || r.bottom > innerHeight - 90) e.scrollIntoView({ block: 'center' }); e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); }

  // ================================================================ ovládání
  function editRow(r, full) {
    var d = r.dataset, c = q1('[data-e=c]', r), p = q1('[data-e=p]', r), cv = Math.round(Number(c.value)), pv = Number(p.value);
    if (!isFinite(cv) || cv < 0 || c.value === '') cv = 0; if (!isFinite(pv) || pv < 0) pv = 0; if (pv > 100) pv = 100; if (cv > 99) cv = 99;
    c.value = cv; p.value = pv;
    change(function () { var b = keyIn(S.docs[d.f], d.s, d.k); put(d.f, d.s, d.k, cv && pv ? mk(cv, pv / 100) : '0, 0', b && b.lab); }, true);
    if (full) { var y = document.activeElement && document.activeElement.dataset.e; var v = keyIn(S.docs[d.f], d.s, d.k), t = null; if (v) { var tv = q1('select.tr', r), ts = tv ? [].map.call(tv.options, function (o) { var x = o.value.split('|'); return { f: x[0], n: x[1], short: o.textContent }; }) : null; t = document.createElement('div'); t.innerHTML = rowHtml({ f: d.f, s: d.s, k: d.k, v: v.v }, ts); var nr = t.firstChild, had = r.contains(document.activeElement); r.replaceWith(nr); if (had && y) { var f2 = q1('[data-e=' + y + ']', nr); if (f2) f2.focus(); } } }
  }
  function act(e) {
    var b = e.target.closest('[data-a]'); if (!b || b.tagName === 'SELECT') return;
    var a = b.dataset.a, r = b.closest('.oe-r'), d = r ? r.dataset : (b.closest('.oe-idr') || b).dataset;
    if (a === 'close') { closeDlg(); return; }
    if (dlg.contains(b)) return;                   // okna si řeší svoje tlačítka
    if (a === 'git') loadGit(); else if (a === 'dir') loadDir();
    else if (a === 'undo') jump(S.hist, S.redo); else if (a === 'redo') jump(S.redo, S.hist); else if (a === 'review') review();
    else if (a === 'info') infoDlg(d.k);
    else if (a === 'rm') change(function () { drop(d.f, d.s, d.k); });
    else if (a === 'back') { change(function () { S.ed = S.ed.filter(function (x) { return !(x.f === d.f && x.s === d.s && x.k === d.k); }); }); flash('#oe-main .oe-r[data-k="' + d.k + '"]'); }
    else if (a === 'ban') { change(function () { put(d.f, d.s, d.k, '0, 0'); }); toast(name(d.k) + RZ_T(': tenhle obchodník ho nebude prodávat.')); }
    else if (a === 'own') { var v = val(b.dataset.v); change(function () { put(d.f, d.s, d.k, mk(v.c, v.p >= 1 ? 0.5 : 1)); }); flash('#oe-main .oe-r.new[data-k="' + d.k + '"]'); toast(RZ_T('Teď uprav počet a šanci, platí jen tady.')); }
    else if (a === 'add') doAdd();
    else if (a === 'more') { S.idn += 300; render(true); }
    else if (a === 'copy') copy(d.k).then(function () { toast(RZ_T('Zkopírováno: ') + d.k); }, function () { toast(d.k); });
    else if (a === 'idadd') idDlg();
    else if (a === 'rnew') recDlg(null);
    else if (a === 'rback') { e.preventDefault(); change(function () { S.ed = S.ed.filter(function (x) { return !(x.f === d.f && x.s === d.s && x.k === d.k); }); }); }
    else if (a === 'runhide') { change(function () { put(d.f, d.s, d.k, null); }); toast(RZ_T('Recept je zpátky v dílně.')); }
    else if (/^r(edit|copy|del|info)$/.test(a)) {
      var c = b.closest('.rcard').dataset, rc = recipes().filter(function (x) { return x.s === c.s && x.k === c.k; })[0]; if (!rc) return;
      if (a === 'redit') recDlg(rc); else if (a === 'rcopy') recDlg(rc, true); else if (a === 'rinfo') infoDlg(rc.id);
      else { change(function () { delRecipe(rc); }); toast(RZ_T('Recept na ') + name(rc.id) + RZ_T(' je odebraný.')); }
    }
  }
  function doAdd() {
    var el = q1('#oe-add'), id = q1('.oe-pk input', el).dataset.id, t = q1('#oe-at', el).value.split('|'), c = Math.round(+q1('#oe-ac', el).value), p = +q1('#oe-ap', el).value, al = q1('#oe-al', el), lab = al.disabled ? '' : al.value;
    var say = function (x) { q1('#oe-aw', el).innerHTML = '<div style="color:#ef8b78">' + h(x) + '</div>'; };
    if (!id) { q1('.oe-pk input', el).focus(); return say(RZ_T('Vyber předmět z nabídky.')); }
    if (!(c >= 1 && c <= 99)) return say(RZ_T('Počet kusů musí být 1 až 99.')); if (!(p > 0 && p <= 100)) return say(RZ_T('Šance musí být 1 až 100 %.'));
    var ex = keyIn(S.docs[t[0]], t[1], id);
    change(function () { allow(t[0], id); put(t[0], t[1], id, mk(c, p / 100), lab, isPreset(t[0])); });
    S.add = { c: 1, p: 50 }; S.q = ''; render(true);
    flash('#oe-s-' + t[1] + ' .oe-r[data-k="' + id + '"]'); toast(ex ? name(id) + RZ_T(' už tam byl, změnil jsem počet a šanci.') : RZ_T('Přidáno: ') + name(id));
    var i2 = q1('#oe-add .oe-pk input'); if (i2 && innerWidth > 900) { i2.focus({ preventScroll: true }); popClose(); }
  }
  root.addEventListener('click', act); barEl.addEventListener('click', act); dlg.addEventListener('click', act);
  root.addEventListener('pick', function (e) { if (e.target.closest('#oe-add')) { S.add.keepL = false; addSync(true); } });
  root.addEventListener('change', function (e) {
    var t = e.target, r = t.closest('.oe-r');
    if (t.dataset.a === 'grp') { location.hash = '#editor/obchod/' + t.value; return; } if (t.dataset.a === 'ctab') { location.hash = '#editor/vyroba/' + t.value; return; } if (t.dataset.a === 'idc') { location.hash = '#editor/id' + (t.value ? '/' + t.value : ''); return; }
    if (t.id === 'oe-at') { S.addT = t.value; addSync(); return; } if (t.id === 'oe-al') { S.add.keepL = true; return; } if (t.id === 'oe-ac') { S.add.c = t.value; return; } if (t.id === 'oe-ap') { S.add.p = t.value; return; }
    if (r && t.dataset.e === 't') { var to = t.value.split('|'), d = r.dataset, k = keyIn(S.docs[d.f], d.s, d.k), ex = keyIn(S.docs[to[0]], to[1], d.k); if (ex) { t.value = d.f + '|' + d.s; toast(RZ_T('V tom tieru už ') + name(d.k) + RZ_T(' je.')); return; } change(function () { put(d.f, d.s, d.k, null); put(to[0], to[1], d.k, k.v, k.lab, isPreset(to[0])); }); toast(name(d.k) + RZ_T(' přesunuto: ') + secTitle(to[0], to[1]) + '.'); return; }
    if (r && t.dataset.e) editRow(r, true);
  });
  var qt = 0;
  root.addEventListener('input', function (e) {
    var id = e.target.id, f = { 'oe-q': 'q', 'oe-cq': 'cq', 'oe-iq': 'idq' }[id]; if (!f) return;
    clearTimeout(qt); qt = setTimeout(function () { S[f] = e.target.value; if (f === 'idq') S.idn = 150; var at = e.target.selectionStart; render(true); var n = document.getElementById(id); if (n) { n.focus(); try { n.setSelectionRange(at, at); } catch (x) { /* typ search */ } } }, 160);
  });
  root.addEventListener('toggle', function (e) { var d = e.target.dataset && e.target.dataset.d; if (!d) return; var was = !!S.open[d]; S.open[d] = e.target.open; if (e.target.open && !was && !S.q) render(true); }, true);

  // ================================================================ vstup ze stránky
  window.RZ_EDITOR = {
    show: function (hash) {
      var p = hash.split('/'), t = p[1] || 'obchod'; closeDlg();
      S.tab = t === 'vyroba' || t === 'id' ? t : 'obchod';
      if (S.tab === 'obchod' && p[2] && p[2] !== S.grp) { S.grp = p[2]; S.addT = null; S.q = ''; }
      if (S.tab === 'vyroba' && p[2]) { if (p[2] !== S.ctab) S.cq = ''; S.ctab = p[2]; }
      if (S.tab === 'id') { S.idc = p[2] || ''; S.idn = 150; }
      if (!S.docs && !S.busy) loadGit(); else render();
    },
    hide: function () { barEl.hidden = true; popClose(); closeDlg(); },
    _: { S: S, start: start, useFiles: useFiles, parse: parse, applyEdit: applyEdit, recipes: recipes, changed: changed, scan: scan, stock: stock, levels: levels, traders: traders, groups: groups, find: find, put: put, change: change }
  };
  var _r = render; render = function (k) { _r(k); if (q1('#oe-add')) addSync(); };
})();
