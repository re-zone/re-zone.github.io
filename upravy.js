/* Re:Zone – upravy textu primo na webu (jen pro moderatory prihlasene v editoru). */
(function () {
  function load(k) { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch (e) { return null; } }
  var S = { token: load('rzed_token'), siteToken: load('rzed_site_token'), repo: load('rzed_site') || 're-zone/re-zone.github.io', data: load('rzed_repo') || 'AlzHighMr/ReZone', branch: load('rzed_branch') || 'main' };
  if (!S.token) return;
  var PATH = 'index.html', EPATH = 'en-text.js', EN = window.RZ_LANG === 'en';

  var INLINE = { a: 1, b: 1, strong: 1, em: 1, i: 1, code: 1, kbd: 1, span: 1, small: 1, br: 1, sup: 1, sub: 1, mark: 1, u: 1, abbr: 1, img: 1, s: 1, wbr: 1, q: 1, cite: 1, 'var': 1, time: 1 };
  var SKIP = { script: 1, style: 1, svg: 1, noscript: 1, template: 1, iframe: 1, video: 1, canvas: 1, textarea: 1, select: 1 };
  var VOID = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, source: 1, track: 1, wbr: 1 };
  var RAW = { script: 1, style: 1, textarea: 1, title: 1 };
  var KEEP = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', A: 'a', CODE: 'code', KBD: 'kbd', SPAN: 'span', BR: 'br', SMALL: 'small' };
  var LETTERS = /[A-Za-z\u00C0-\u017E]{2}/;

  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var tpl = document.createElement('template');
  function htmlText(h) { tpl.innerHTML = h; return norm(tpl.content.textContent); }

  // ---------- GitHub ----------
  function tokenFor(path) { return S.siteToken && path.indexOf('/repos/' + S.repo + '/') === 0 ? S.siteToken : S.token; }
  function api(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ 'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + tokenFor(path), 'X-GitHub-Api-Version': '2022-11-28' }, opts.headers || {});
    return fetch('https://api.github.com' + path, opts).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        if (!r.ok) { var err = new Error((j && j.message) || ('HTTP ' + r.status)); err.status = r.status; throw err; }
        return j;
      });
    });
  }
  function getBig(path) {
    var R = '/repos/' + S.repo, sha;
    return api(R + '/contents/' + path + '?ref=' + encodeURIComponent(S.branch) + '&t=' + Date.now(), { headers: { 'Accept': 'application/vnd.github.object' } })
      .then(function (j) {
        sha = j.sha;
        return fetch('https://api.github.com' + R + '/git/blobs/' + j.sha, { headers: { 'Accept': 'application/vnd.github.raw', 'Authorization': 'Bearer ' + tokenFor(R + '/'), 'X-GitHub-Api-Version': '2022-11-28' } });
      })
      .then(function (r) { if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } return r.text(); })
      .then(function (t) { return { sha: sha, text: t }; });
  }
  function shaOf(path) {
    return api('/repos/' + S.repo + '/contents/' + path + '?ref=' + encodeURIComponent(S.branch) + '&t=' + Date.now(), { headers: { 'Accept': 'application/vnd.github.object' } })
      .then(function (j) { return j.sha; });
  }
  function commit(files, message) {
    var R = '/repos/' + S.repo, head;
    return api(R + '/git/ref/heads/' + encodeURIComponent(S.branch))
      .then(function (ref) { head = ref.object.sha; return api(R + '/git/commits/' + head); })
      .then(function (c) {
        return Promise.all(files.map(function (f) {
          if (f.text === null) return { path: f.path, mode: '100644', type: 'blob', sha: null };
          return api(R + '/git/blobs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: f.text, encoding: 'utf-8' }) })
            .then(function (b) { return { path: f.path, mode: '100644', type: 'blob', sha: b.sha }; });
        })).then(function (tree) {
          return api(R + '/git/trees', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base_tree: c.tree.sha, tree: tree }) });
        });
      })
      .then(function (t) { return api(R + '/git/commits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: message, tree: t.sha, parents: [head] }) }); })
      .then(function (c) { return api(R + '/git/refs/heads/' + encodeURIComponent(S.branch), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sha: c.sha }) }); });
  }
  function friendly(e) {
    if (e.status === 401) return 'Přihlášení v editoru vypršelo. Otevři editor a přihlas se znovu.';
    if (e.status === 403) return 'GitHub odmítl zápis (token nemá právo zapisovat, nebo je překročen limit dotazů).';
    if (e.status === 404) return 'Repozitář nebo soubor nebyl nalezen.';
    if (e.status === 409 || e.status === 422) return 'Web mezitím změnil někdo jiný. Obnov stránku a uprav to znovu.';
    return (e && e.message) || String(e);
  }

  // ---------- skener zdroje (stejne jako editor: presne pozice ve zdroji) ----------
  function scan(src) {
    var root = { tag: '#root', kids: [], leaf: true, parent: null, attrs: '' };
    var top = root, i = 0, n = src.length, lower = null;
    function text(s, e) { if (e > s) top.kids.push({ t: 1, s: s, e: e }); }
    function nonInline(node) { for (var a = node; a && a.leaf; a = a.parent) a.leaf = false; }
    while (i < n) {
      var lt = src.indexOf('<', i);
      if (lt < 0) { text(i, n); break; }
      text(i, lt);
      if (src.substr(lt, 4) === '<!--') { var ce = src.indexOf('-->', lt + 4); i = ce < 0 ? n : ce + 3; continue; }
      var c1 = src.charAt(lt + 1);
      if (c1 === '!' || c1 === '?') { var g = src.indexOf('>', lt); i = g < 0 ? n : g + 1; continue; }
      if (c1 === '/') {
        var m = /^<\/([a-zA-Z][a-zA-Z0-9-]*)\s*>/.exec(src.substr(lt, 80));
        if (!m) { text(lt, lt + 1); i = lt + 1; continue; }
        var name = m[1].toLowerCase(), j;
        for (j = top; j && j.tag !== name; j = j.parent) { /* hledam */ }
        if (j && j !== root) {
          while (top !== j) { top.ce = lt; top.oe = lt; top = top.parent; }
          j.ce = lt; j.oe = lt + m[0].length; top = j.parent;
        }
        i = lt + m[0].length; continue;
      }
      var mt = /^<([a-zA-Z][a-zA-Z0-9-]*)/.exec(src.substr(lt, 64));
      if (!mt) { text(lt, lt + 1); i = lt + 1; continue; }
      var k = lt + mt[0].length, q = null;
      for (; k < n; k++) { var ch = src.charAt(k); if (q) { if (ch === q) q = null; } else if (ch === '"' || ch === "'") q = ch; else if (ch === '>') break; }
      var tag = mt[1].toLowerCase();
      var node = { tag: tag, os: lt, cs: k + 1, kids: [], leaf: true, parent: top, attrs: src.slice(lt + mt[0].length, k) };
      top.kids.push(node);
      if (!INLINE[tag] || tag === 'img') nonInline(top);
      if (VOID[tag] || src.charAt(k - 1) === '/') { node.ce = node.oe = k + 1; i = k + 1; continue; }
      if (RAW[tag]) {
        lower = lower || src.toLowerCase();
        var endIdx = lower.indexOf('</' + tag, k + 1);
        if (endIdx < 0) endIdx = n;
        var gt = src.indexOf('>', endIdx);
        node.ce = endIdx; node.oe = gt < 0 ? n : gt + 1; i = node.oe; continue;
      }
      top = node; i = k + 1;
    }
    while (top !== root) { top.ce = top.oe = n; top = top.parent; }
    return root;
  }
  function attr(attrs, name) {
    var m = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i').exec(attrs || '');
    return m ? (m[2] != null ? m[2] : m[3] != null ? m[3] : m[4]) : null;
  }
  // listove prvky sekce ve zdroji
  function srcUnits(src, root, id) {
    var sec = null;
    (function find(nd) { if (sec) return; if (nd.tag === 'section' && attr(nd.attrs, 'id') === id) { sec = nd; return; } (nd.kids || []).forEach(function (c) { if (!c.t) find(c); }); })(root);
    var out = [];
    (function walk(nd) {
      nd.kids.forEach(function (c) {
        if (c.t || SKIP[c.tag]) return;
        if (INLINE[c.tag] && !c.leaf) { walk(c); return; }
        if (c.leaf && c.tag !== 'br' && c.tag !== 'img') {
          var inner = src.slice(c.cs, c.ce);
          if (LETTERS.test(inner.replace(/<[^>]*>/g, ''))) out.push({ tag: c.tag, s: c.cs, e: c.ce, os: c.os, oe: c.oe, node: c, text: htmlText(inner) });
        } else walk(c);
      });
    })(sec || { kids: [] });
    return { sec: sec, units: out };
  }
  // stejne prvky na strance
  function leafish(el) {
    var all = el.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) { var n = all[i].tagName.toLowerCase(); if (!INLINE[n] || n === 'img') return false; }
    return true;
  }
  function domUnits(sec) {
    var out = [];
    (function walk(el) {
      for (var c = el.firstElementChild; c; c = c.nextElementSibling) {
        var t = c.tagName.toLowerCase();
        if (SKIP[t] || c.hasAttribute('data-rzed')) continue;
        if (t !== 'br' && t !== 'img' && leafish(c)) { if (LETTERS.test(c.textContent)) out.push(c); }
        else walk(c);
      }
    })(sec);
    return out;
  }

  // ---------- cisteni HTML z contenteditable ----------
  function clean(el) {
    var box = document.createElement('div');
    box.innerHTML = el.innerHTML;
    (function fix(n) {
      var kids = [].slice.call(n.childNodes);
      kids.forEach(function (c) {
        if (c.nodeType === 3) { c.data = c.data.replace(/\u00a0/g, ' '); return; }
        if (c.nodeType !== 1) { c.remove(); return; }
        fix(c);
        var t = KEEP[c.tagName];
        if (!t || (t === 'span' && !c.className)) {
          while (c.firstChild) n.insertBefore(c.firstChild, c);
          c.remove();
          return;
        }
        var repl = c;
        if (c.tagName.toLowerCase() !== t) { repl = document.createElement(t); while (c.firstChild) repl.appendChild(c.firstChild); n.replaceChild(repl, c); }
        [].slice.call(c.attributes).forEach(function (a) {
          var ok = (t === 'a' && /^(href|target|rel|class|download)$/.test(a.name)) || (a.name === 'class' && t !== 'b' && t !== 'i');
          if (repl !== c) { if (ok) repl.setAttribute(a.name, a.value); } else if (!ok) c.removeAttribute(a.name);
        });
        if (t === 'a' && /^https?:/i.test(repl.getAttribute('href') || '') && !repl.getAttribute('target')) { repl.setAttribute('target', '_blank'); repl.setAttribute('rel', 'noopener'); }
      });
    })(box);
    var h = box.innerHTML.replace(/\s+/g, ' ').replace(/(<br>\s*)+$/, '').trim();
    return h;
  }

  // ---------- anglicke texty kapitol (en-text.js: cesky usek -> anglicky) ----------
  function eParse(t) { var a = t.indexOf('{'), b = t.lastIndexOf('}'); return { head: t.slice(0, a), map: JSON.parse(t.slice(a, b + 1)), tail: t.slice(b + 1) }; }
  function eText(e) { return e.head + JSON.stringify(e.map, null, 1) + e.tail; }
  function eKeys(sec) {
    var c = sec.cloneNode(true);
    [].slice.call(c.querySelectorAll('[data-rzed]')).forEach(function (x) { x.remove(); });
    return window.RZ_UNITS ? window.RZ_UNITS(c).map(function (u) { return u.key; }) : [];
  }
  function eWords(s) { var o = {}; htmlText(s).toLowerCase().split(/[^0-9a-z\u00c0-\u017e]+/).forEach(function (w) { if (w) o[w] = 1; }); return o; }
  function eLike(a, b) {
    var x = eWords(a), y = eWords(b), n = 0, all = 0, k;
    for (k in x) { all++; if (y[k]) n++; } for (k in y) if (!x[k]) all++;
    return all ? n / all : 0;
  }
  // po uprave ceskeho textu: preklad zustane u upraveneho odstavce, kdyz je porad podobny; jinak se v anglictine ukaze cesky
  function eMove(map, was, now) {
    var old = was.filter(function (k) { return now.indexOf(k) < 0 && map.hasOwnProperty(k); }), add = now.filter(function (k) { return was.indexOf(k) < 0 && !map.hasOwnProperty(k); }), r = { kept: 0, miss: 0 };
    add.forEach(function (k) {
      var best = -1, at = -1;
      old.forEach(function (o, i) { var l = eLike(o, k); if (l > best) { best = l; at = i; } });
      if (at >= 0 && best >= 0.5) { map[k] = map[old[at]]; old.splice(at, 1); r.kept++; } else r.miss++;
    });
    return r;
  }

  // ---------- UI ----------
  var css = document.createElement('style');
  css.textContent =
    '.rzed-pen{position:absolute;right:0;top:4px;font:600 13px/1 var(--mono,monospace);background:#2a2418;color:var(--amber,#e0a43a);border:1px solid #5a4a26;border-radius:4px;padding:6px 10px;cursor:pointer;text-transform:none;letter-spacing:0}' +
    '.rzed-pen:hover{background:#3a3020}' +
    'section.rzed-host{position:relative}' +
    'section.rzed-on [data-rzu]{outline:1px dashed #5a4a26;outline-offset:3px;border-radius:2px;cursor:text}' +
    'section.rzed-on [data-rzu]:focus{outline:2px solid var(--amber,#e0a43a);background:#1f1b12}' +
    'section.rzed-on [data-rzu].rzed-ch{outline-color:var(--green,#7fb069)}' +
    'section.rzed-on [data-rzu].rzed-miss{outline-color:#c8563c}' +
    'section.rzed-on [data-rzu].rzed-del{opacity:.35;text-decoration:line-through}' +
    'section.rzed-on .rzed-delblk{opacity:.35}' +
    '.rzed-bar{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9999;display:flex;flex-wrap:wrap;gap:6px;align-items:center;max-width:calc(100% - 32px);background:#101314;border:1px solid var(--amber,#e0a43a);border-radius:8px;padding:8px 10px;box-shadow:0 8px 30px #000a}' +
    '.rzed-bar button{font:600 14px/1 var(--body,sans-serif);background:#232829;color:#d9dcd6;border:1px solid #2f3539;border-radius:5px;padding:8px 11px;cursor:pointer}' +
    '.rzed-bar button:hover{border-color:var(--amber,#e0a43a)}' +
    '.rzed-bar button.pri{background:var(--amber,#e0a43a);color:#1a1a1a;border-color:var(--amber,#e0a43a)}' +
    '.rzed-bar .msg{font-size:13px;color:#9aa29c;margin:0 4px}' +
    '.rzed-bar .sep{width:1px;height:24px;background:#2f3539}' +
    '.rzed-dlg{position:fixed;inset:0;z-index:10000;background:#000b;display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.rzed-dlg>div{background:#1d2124;border:1px solid #2f3539;border-radius:8px;max-width:820px;width:100%;max-height:86vh;overflow:auto;padding:18px 20px}' +
    '.rzed-dlg h3{margin:0 0 8px}.rzed-dlg .it{border-top:1px solid #2f3539;padding:10px 0}.rzed-dlg .cz{font-size:15px;margin-bottom:6px}' +
    '.rzed-dlg textarea,.rzed-dlg input{width:100%;background:#15181a;color:#d9dcd6;border:1px solid #2f3539;border-radius:4px;padding:8px;font:14px/1.4 var(--body,sans-serif)}' +
    '.rzed-dlg .row{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}' +
    '.rzed-dlg .row button{font:600 14px/1 var(--body,sans-serif);background:#232829;color:#d9dcd6;border:1px solid #2f3539;border-radius:5px;padding:9px 14px;cursor:pointer}' +
    '.rzed-dlg .row button.pri{background:var(--amber,#e0a43a);color:#1a1a1a}' +
    '.rzed-tag{font:600 11px/1 var(--mono,monospace);color:#9aa29c;text-transform:uppercase;letter-spacing:.08em}';
  document.head.appendChild(css);

  var ED = null; // { sec, id, src, sha, pairs: [{el, u}], added: [{el, after}], del }

  function btn(label, cls, fn, title) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = label; if (cls) b.className = cls; if (title) b.title = title;
    b.setAttribute('data-rzed', '1');
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });
    b.addEventListener('click', fn);
    return b;
  }
  function dialog(html, buttons) {
    return new Promise(function (res) {
      var d = document.createElement('div'); d.className = 'rzed-dlg'; d.setAttribute('data-rzed', '1');
      var box = document.createElement('div'); box.innerHTML = html; d.appendChild(box);
      var row = document.createElement('div'); row.className = 'row';
      buttons.forEach(function (b) {
        var x = document.createElement('button'); x.textContent = b.label; if (b.pri) x.className = 'pri';
        x.onclick = function () { var v = typeof b.value === 'function' ? b.value(box) : b.value; d.remove(); res(v); };
        row.appendChild(x);
      });
      box.appendChild(row);
      document.body.appendChild(d);
    });
  }

  function addPens() {
    document.querySelectorAll('main section[id]').forEach(function (sec) {
      var h = sec.querySelector('h2');
      if (!h || sec.querySelector(':scope > .rzed-pen')) return;
      sec.classList.add('rzed-host');
      var b = btn('✎ Upravit', 'rzed-pen', function () { start(sec); }, 'Upravit text této kapitoly přímo na webu');
      sec.insertBefore(b, sec.firstChild);
    });
  }

  function start(sec) {
    if (ED) { alert('Nejdřív ulož nebo zruš rozdělanou úpravu.'); return; }
    var id = sec.id;
    var bar = showBar('Načítám text z GitHubu…');
    if (EN) { startEn(sec, bar); return; }
    var keys = eKeys(sec);
    getBig(PATH).then(function (f) {
      var src = f.text, found = srcUnits(src, scan(src), id);
      if (!found.sec) throw new Error('Kapitola #' + id + ' ve zdroji webu není.');
      var dom = domUnits(sec), pairs = [], di = 0;
      found.units.forEach(function (u) {
        for (var k = di; k < dom.length; k++) {
          if (dom[k].tagName.toLowerCase() === u.tag && norm(dom[k].textContent) === u.text) { pairs.push({ el: dom[k], u: u, orig: dom[k].innerHTML }); di = k + 1; return; }
        }
      });
      ED = { sec: sec, id: id, src: src, sha: f.sha, pairs: pairs, added: [], bar: bar, keys: keys };
      sec.classList.add('rzed-on');
      sec.querySelectorAll('details').forEach(function (d) { d.open = true; });
      pairs.forEach(function (p) {
        p.el.setAttribute('data-rzu', '1');
        p.el.contentEditable = 'true';
        p.el.spellcheck = true;
        p.el.addEventListener('input', onInput);
        p.el.addEventListener('keydown', onKey);
        p.el.addEventListener('paste', onPaste);
      });
      fillBar();
    }).catch(function (e) { bar.remove(); alert('Úprava nejde spustit: ' + friendly(e)); });
  }
  // anglicka verze: upravuji se jen texty v en-text.js, cesky zdroj se nemeni
  function startEn(sec, bar) {
    getBig(EPATH).then(function (f) {
      var e = eParse(f.text), pairs = [];
      (window.RZ_DONE || []).forEach(function (u) {
        if (!sec.contains(u.el) || (u.el.closest && u.el.closest('[data-rzed],button'))) return;
        var rest = [].some.call(u.el.childNodes, function (n) { return u.nodes.indexOf(n) < 0 && (n.nodeType === 1 || (n.nodeType === 3 && n.data.trim())); }), el = u.el;
        if (rest || el === sec) {      // jen cast prvku: docasny obal
          el = document.createElement('span'); u.el.insertBefore(el, u.nodes[0]);
          u.nodes.forEach(function (n) { el.appendChild(n); }); u.wrap = el;
        }
        pairs.push({ el: el, orig: el.innerHTML, unit: u, u: { text: u.key } });
        if (!e.map.hasOwnProperty(u.key)) el.classList.add('rzed-miss');
      });
      ED = { sec: sec, id: sec.id, en: e, sha: f.sha, pairs: pairs, added: [], bar: bar };
      sec.classList.add('rzed-on');
      sec.querySelectorAll('details').forEach(function (d) { d.open = true; });
      pairs.forEach(function (p) {
        p.el.setAttribute('data-rzu', '1'); p.el.contentEditable = 'true'; p.el.spellcheck = false;
        p.el.addEventListener('input', onInput); p.el.addEventListener('keydown', onKey); p.el.addEventListener('paste', onPaste);
      });
      fillBar();
    }).catch(function (e) { bar.remove(); alert('Úprava nejde spustit: ' + friendly(e)); });
  }
  function saveEn() {
    var ch = ED.pairs.filter(function (p) { return p.el.classList.contains('rzed-ch'); }), bad = ch.filter(function (p) { return !htmlText(clean(p.el)); })[0];
    if (!ch.length) { alert('Nic se nezměnilo.'); return; }
    if (bad) { alert('Anglický text nesmí být prázdný. Odstavec smaž v české verzi, zmizí i v angličtině.'); bad.el.focus(); return; }
    dialog('<h3>Uložit anglický text</h3><p class="rzed-tag">Kapitola #' + esc(ED.id) + ' · ' + ch.length + ' změn</p>' + ch.map(function (p) { return '<div class="it"><div class="cz">' + clean(p.el) + '</div></div>'; }).join(''),
      [{ label: 'Zpět', value: null }, { label: 'Uložit', pri: true, value: true }]).then(function (r) {
      if (!r) return;
      ch.forEach(function (p) { ED.en.map[p.unit.key] = clean(p.el); });
      var m = document.getElementById('rzedMsg'); if (m) m.textContent = 'Ukládám…';
      return shaOf(EPATH).then(function (sha) {
        if (sha !== ED.sha) { var e = new Error('x'); e.status = 409; throw e; }
        return api('/user').then(function (u) { return u.login; }, function () { return 'web'; }).then(function (who) { return commit([{ path: EPATH, text: eText(ED.en) }], 'Web EN: úprava kapitoly ' + ED.id + ' (web, ' + who + ')'); });
      }).then(function () {
        ch.forEach(function (p) { if (window.RZ_EN_TEXT) window.RZ_EN_TEXT[p.unit.key] = ED.en.map[p.unit.key]; p.el.classList.remove('rzed-miss'); });
        stop();
        dialog('<h3>Uloženo</h3><p>Anglický text je na GitHubu. Web se pro ostatní obnoví za pár minut.</p>', [{ label: 'OK', pri: true, value: true }]);
      });
    }).catch(function (e) { var m = document.getElementById('rzedMsg'); if (m) m.textContent = ''; alert('Uložení selhalo: ' + friendly(e)); });
  }
  function showBar(msg) {
    var bar = document.createElement('div'); bar.className = 'rzed-bar'; bar.setAttribute('data-rzed', '1');
    var m = document.createElement('span'); m.className = 'msg'; m.textContent = msg; bar.appendChild(m);
    document.body.appendChild(bar);
    return bar;
  }
  function fillBar() {
    var bar = ED.bar; bar.innerHTML = '';
    var cmd = function (c, v) { return function () { document.execCommand(c, false, v); markAll(); }; };
    bar.appendChild(btn('B', '', cmd('bold'), 'Tučně (Ctrl+B)'));
    bar.appendChild(btn('I', '', cmd('italic'), 'Kurzíva (Ctrl+I)'));
    bar.appendChild(btn('Odkaz', '', function () { var u = prompt('Adresa odkazu (https://… nebo #kapitola):'); if (u) { document.execCommand('createLink', false, u); markAll(); } }));
    bar.appendChild(btn('Bez formátu', '', cmd('removeFormat'), 'Zruší tučné a kurzívu ve výběru'));
    var s1 = document.createElement('span'); s1.className = 'sep'; bar.appendChild(s1);
    if (!EN) {
      bar.appendChild(btn('+ Pod tím', '', function () { var el = current(); if (el) addAfter(el); }, 'Přidá nový odstavec / bod pod ten, ve kterém je kurzor (nebo Enter)'));
      bar.appendChild(btn('Smazat', '', function () { var el = current(); if (el) toggleDel(el); }, 'Smaže odstavec / bod, ve kterém je kurzor (znovu = vrátit)'));
      var s2 = document.createElement('span'); s2.className = 'sep'; bar.appendChild(s2);
    }
    var m = document.createElement('span'); m.className = 'msg'; m.id = 'rzedMsg';
    m.textContent = barText();
    bar.appendChild(m);
    bar.appendChild(btn('Zrušit', '', cancel));
    bar.appendChild(btn('Uložit na GitHub', 'pri', EN ? saveEn : save));
  }
  function barText() {
    var n = EN ? ED.pairs.filter(function (p) { return p.el.classList.contains('rzed-miss'); }).length : 0;
    return (EN ? 'Anglický text · ' : '') + ED.pairs.length + ' textů k úpravě · čárkované rámečky' + (n ? ' · ' + n + ' ještě nepřeložených (červeně)' : '');
  }
  var lastEl = null;
  function current() {
    var s = window.getSelection(), n = s && s.anchorNode;
    while (n && !(n.nodeType === 1 && n.hasAttribute && n.hasAttribute('data-rzu'))) n = n.parentNode;
    return n || lastEl;
  }
  document.addEventListener('selectionchange', function () { if (!ED) return; var s = window.getSelection(), n = s && s.anchorNode; while (n && !(n.nodeType === 1 && n.hasAttribute && n.hasAttribute('data-rzu'))) n = n.parentNode; if (n) lastEl = n; });
  function pairOf(el) { for (var i = 0; i < ED.pairs.length; i++) if (ED.pairs[i].el === el) return ED.pairs[i]; return null; }
  function markAll() { ED.pairs.forEach(function (p) { p.el.classList.toggle('rzed-ch', clean(p.el) !== clean({ innerHTML: p.orig })); }); count(); }
  function onInput() { markAll(); }
  function count() {
    var n = ED.pairs.filter(function (p) { return p.el.classList.contains('rzed-ch') || p.el.classList.contains('rzed-del'); }).length + ED.added.length;
    var m = document.getElementById('rzedMsg');
    if (m) m.textContent = n ? n + ' změn' : barText();
  }
  function onKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      var el = e.currentTarget;
      if (EN) return;
      if (/^(p|li|dd|h3|h4)$/i.test(el.tagName)) addAfter(el);
    } else if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault(); document.execCommand('insertLineBreak');
    }
  }
  function onPaste(e) {
    e.preventDefault();
    var t = (e.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertText', false, t.replace(/\s*\n\s*/g, ' '));
  }
  // novy prvek stejneho druhu pod tento (u nadpisu odstavec)
  function addAfter(el) {
    var tag = /^h[2-4]$/i.test(el.tagName) ? 'p' : el.tagName.toLowerCase();
    var n = document.createElement(tag);
    n.setAttribute('data-rzu', '1'); n.contentEditable = 'true'; n.innerHTML = '<br>';
    var anchor = el;
    // dalsi nove prvky za stejnym puvodnim zustanou v poradi
    while (anchor.nextElementSibling && anchor.nextElementSibling.getAttribute('data-rznew') === '1') anchor = anchor.nextElementSibling;
    anchor.parentNode.insertBefore(n, anchor.nextSibling);
    n.setAttribute('data-rznew', '1');
    var base = el.getAttribute('data-rznew') === '1' ? ED.added.filter(function (a) { return a.el === el; })[0].after : pairOf(el);
    ED.added.push({ el: n, after: base, tag: tag });
    n.addEventListener('input', onInput); n.addEventListener('keydown', onKey); n.addEventListener('paste', onPaste);
    n.focus();
    count();
  }
  function toggleDel(el) {
    if (el.getAttribute('data-rznew') === '1') { ED.added = ED.added.filter(function (a) { return a.el !== el; }); el.remove(); count(); return; }
    el.classList.toggle('rzed-del');
    var blk = domDelTarget(el); if (blk !== el) blk.classList.toggle('rzed-delblk', el.classList.contains('rzed-del'));
    count();
  }
  function stop() {
    ED.pairs.forEach(function (p) {
      p.el.removeAttribute('contenteditable'); p.el.removeAttribute('data-rzu');
      p.el.classList.remove('rzed-ch', 'rzed-del', 'rzed-miss'); if (!p.el.className) p.el.removeAttribute('class');
      var blk = domDelTarget(p.el); if (blk !== p.el) blk.classList.remove('rzed-delblk');
      p.el.removeEventListener('input', onInput); p.el.removeEventListener('keydown', onKey); p.el.removeEventListener('paste', onPaste);
    });
    if (EN) ED.pairs.forEach(function (p) {
      var u = p.unit; u.nodes = [].slice.call(p.el.childNodes);
      if (u.wrap) { u.nodes.forEach(function (n) { u.el.insertBefore(n, u.wrap); }); u.wrap.remove(); u.wrap = null; }
    });
    ED.added.forEach(function (a) { a.el.remove(); });
    ED.sec.classList.remove('rzed-on');
    ED.bar.remove();
    ED = null;
  }
  function cancel() {
    var dirty = ED.added.length || ED.pairs.some(function (p) { return p.el.classList.contains('rzed-ch') || p.el.classList.contains('rzed-del'); });
    if (dirty && !confirm('Zahodit změny v této kapitole?')) return;
    ED.pairs.forEach(function (p) { p.el.innerHTML = p.orig; });
    stop();
  }
  function indentOf(src, pos) {
    var ls = src.lastIndexOf('\n', pos - 1) + 1, ind = '';
    for (var i = ls; i < pos && (src.charAt(i) === ' ' || src.charAt(i) === '\t'); i++) ind += src.charAt(i);
    return ind;
  }
  function lineRange(src, a, b) {
    var s = a, e = b, n = src.length;
    while (s > 0 && (src.charAt(s - 1) === ' ' || src.charAt(s - 1) === '\t')) s--;
    if (s === 0 || src.charAt(s - 1) === '\n') {
      while (e < n && (src.charAt(e) === ' ' || src.charAt(e) === '\t')) e++;
      if (src.charAt(e) === '\r') e++;
      if (src.charAt(e) === '\n') return [s, e + 1];
    }
    return [a, b];
  }
  // co se smaze: nadpis rozbalovaciho bloku -> cely blok, bunka -> cely radek tabulky
  function delTarget(u) {
    var nd = u.node, t = nd;
    if (nd && nd.tag === 'summary' && nd.parent && nd.parent.tag === 'details') t = nd.parent;
    else if (nd && (nd.tag === 'td' || nd.tag === 'th')) { for (var a = nd.parent; a; a = a.parent) if (a.tag === 'tr') { t = a; break; } }
    return t ? lineRange(ED.src, t.os, t.oe) : lineRange(ED.src, u.os, u.oe);
  }
  function domDelTarget(el) {
    var t = el.tagName.toLowerCase();
    if (t === 'summary' && el.parentElement && el.parentElement.tagName === 'DETAILS') return el.parentElement;
    if ((t === 'td' || t === 'th') && el.closest('tr')) return el.closest('tr');
    return el;
  }
  // prazdne seznamy a rozbalovaci bloky po smazani vsech polozek pryc
  function tidy(html, id) {
    var a = html.indexOf('<section id="' + id + '"');
    if (a < 0) return html;
    var b = html.indexOf('</section>', a);
    if (b < 0) return html;
    var part = html.slice(a, b), prev = null;
    var res = [
      /\n?[ \t]*<(ul|ol)\b[^>]*>\s*<\/\1>/g,
      /\n?[ \t]*<div class="(?:more-in|qa-list|qa-a)">\s*<\/div>/g,
      /\n?[ \t]*<details\b[^>]*>\s*(?:<summary>(?:(?!<\/?summary)[\s\S])*<\/summary>)?\s*<\/details>/g,
      /\n?[ \t]*<details\b[^>]*>(?:(?!<summary)[\s\S])*?<\/details>/g
    ];
    while (part !== prev) { prev = part; res.forEach(function (re) { part = part.replace(re, ''); }); }
    return html.slice(0, a) + part + html.slice(b);
  }
  function save() {
    var ops = [], tr = [];
    ED.pairs.forEach(function (p) {
      if (p.el.classList.contains('rzed-del')) { var r = delTarget(p.u); ops.push({ a: r[0], b: r[1], t: '' }); tr.push({ old: p.u.text, gone: true }); return; }
      var h = clean(p.el);
      if (h === clean({ innerHTML: p.orig })) return;
      if (!htmlText(h)) { var r2 = delTarget(p.u); ops.push({ a: r2[0], b: r2[1], t: '' }); tr.push({ old: p.u.text, gone: true }); return; }
      ops.push({ a: p.u.s, b: p.u.e, t: h });
      tr.push({ old: p.u.text, cz: h, text: htmlText(h) });
    });
    // nove prvky: za puvodni prvek (u nadpisu za nej), ve stejnem poradi
    var groups = {};
    ED.added.forEach(function (a) {
      var h = clean(a.el);
      if (!htmlText(h) || !a.after) return;
      var at = a.after.u.oe, k = String(at);
      (groups[k] = groups[k] || { at: at, ind: indentOf(ED.src, a.after.u.os), items: [] }).items.push('<' + a.tag + '>' + h + '</' + a.tag + '>');
      tr.push({ cz: h, text: htmlText(h) });
    });
    Object.keys(groups).forEach(function (k) { var g = groups[k]; ops.push({ a: g.at, b: g.at, t: g.items.map(function (x) { return '\n' + g.ind + x; }).join('') }); });
    if (!ops.length) { alert('Nic se nezměnilo.'); return; }
    // dialog: shrnuti zmen
    var items = tr.filter(function (x) { return !x.gone; });
    var html = '<h3>Uložit změny na web</h3><p class="rzed-tag">Kapitola #' + esc(ED.id) + ' · ' + ops.length + ' změn</p>' +
      items.map(function (x) { return '<div class="it"><div class="cz">' + x.cz + '</div></div>'; }).join('') +
      '<div class="it"><input id="rzedCm" placeholder="Popis změny (nepovinné)"></div>';
    dialog(html, [{ label: 'Zpět', value: null }, { label: 'Uložit', pri: true, value: function (box) {
      return { msg: (box.querySelector('#rzedCm').value || '').trim() };
    } }]).then(function (r) {
      if (!r) return;
      ops.sort(function (x, y) { return x.a - y.a || (y.b - y.a) - (x.b - x.a); });
      var parts = [], pos = 0;
      ops.forEach(function (o) { if (o.a < pos) return; parts.push(ED.src.slice(pos, o.a), o.t); pos = o.b; });
      parts.push(ED.src.slice(pos));
      var files = [{ path: PATH, text: tidy(parts.join(''), ED.id) }];
      var m = document.getElementById('rzedMsg'); if (m) m.textContent = 'Ukládám…';
      var now = eAfter(), en = null, est = { kept: 0, miss: 0 };
      return shaOf(PATH).then(function (sha) {
        if (sha !== ED.sha) { var e = new Error('x'); e.status = 409; throw e; }
        return getBig(EPATH).then(function (f) {
          en = eParse(f.text); est = eMove(en.map, ED.keys, now);
          if (est.kept) files.push({ path: EPATH, text: eText(en) });
        }, function () { /* anglicke texty na webu nejsou */ });
      }).then(function () {
        return api('/user').then(function (u) { return u.login; }, function () { return 'web'; }).then(function (who) {
          return commit(files, (r.msg || 'Web: úprava kapitoly ' + ED.id) + ' (web, ' + who + ')');
        });
      }).then(function () {
        ED.pairs.forEach(function (p) { if (p.el.classList.contains('rzed-del') || !htmlText(clean(p.el))) { var t = domDelTarget(p.el); if (t.isConnected) t.remove(); } });
        ED.added.forEach(function (a) { a.el.removeAttribute('contenteditable'); a.el.removeAttribute('data-rzu'); a.el.removeAttribute('data-rznew'); });
        ED.added = [];
        ED.pairs = ED.pairs.filter(function (p) { return p.el.isConnected; });
        stop();
        dialog('<h3>Uloženo</h3><p>Změny jsou na GitHubu. Web se pro ostatní obnoví za pár minut.</p>' +
          (est.kept ? '<p>Anglický překlad upravených odstavců zůstal původní (' + est.kept + '). Pokud se změnil význam, přepni web na EN a uprav ho i tam.</p>' : '') +
          (est.miss ? '<p>Nové odstavce (' + est.miss + ') jsou v angličtině zatím česky. Přeložíš je po přepnutí na EN tlačítkem ✎ Upravit.</p>' : ''), [{ label: 'OK', pri: true, value: true }]);
      });
    }).catch(function (e) { var m = document.getElementById('rzedMsg'); if (m) m.textContent = ''; alert('Uložení selhalo: ' + friendly(e)); });
  }

  // useky kapitoly tak, jak budou vypadat po ulozeni
  function eAfter() {
    var mark = [];
    ED.pairs.forEach(function (p, i) { p.el.setAttribute('data-rzk', i); });
    var c = ED.sec.cloneNode(true);
    ED.pairs.forEach(function (p, i) {
      p.el.removeAttribute('data-rzk');
      var x = c.querySelector('[data-rzk="' + i + '"]'); if (!x) return;
      var h = clean(p.el);
      if (p.el.classList.contains('rzed-del') || !htmlText(h)) { mark.push(domDelTarget(x)); return; }
      x.innerHTML = p.el.classList.contains('rzed-ch') ? h : p.orig;
      ['data-rzk', 'data-rzu', 'contenteditable', 'spellcheck'].forEach(function (a) { x.removeAttribute(a); });
      x.classList.remove('rzed-ch', 'rzed-del'); if (!x.className) x.removeAttribute('class');
    });
    mark.forEach(function (x) { x.remove(); });
    [].slice.call(c.querySelectorAll('[data-rznew]')).forEach(function (x) { var h = clean(x); if (!htmlText(h)) { x.remove(); return; } x.innerHTML = h; ['data-rznew', 'data-rzu', 'contenteditable'].forEach(function (a) { x.removeAttribute(a); }); });
    return eKeys(c);
  }

  // odkazy v upravovanem textu se behem upravy neotviraji
  document.addEventListener('click', function (e) {
    if (ED && e.target.closest && e.target.closest('[data-rzu] a')) e.preventDefault();
  }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addPens); else addPens();

  // ---------- NOVINKY (ReZone/novinky.md v repozitari launcheru; stejny format cte launcher, web i editor) ----------
  // anglicka zneni jsou zvlast v ReZone/novinky.en.md: radek Id: je adresa ceske novinky; datum a obrazek se berou z ceske
  var NPATH = 'ReZone/novinky.md', NPATHEN = 'ReZone/novinky.en.md', NBASE = '/repos/' + S.data + '/contents/';
  var NW = { fresh: false, form: null };

  function b64enc(t) { var u = new TextEncoder().encode(t), s = ''; for (var i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }
  function b64dec(b) { var s = atob(String(b || '').replace(/\s+/g, '')), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new TextDecoder('utf-8').decode(u); }
  function nGet(path) {
    return api(NBASE + path + '?ref=' + encodeURIComponent(S.branch) + '&t=' + Date.now()).then(function (j) { return { sha: j.sha, text: b64dec(j.content) }; });
  }
  // soubor jeste neni: vezme se obsah, ktery hraci vidi ted; prvni ulozeni soubor vytvori
  function nLoad() {
    return nGet(NPATH).catch(function (e) {
      if (e.status !== 404) throw e;
      return nGet('novinky.md').catch(function () { return nGet('ReZone/changelog.md'); }).then(function (f) { return { sha: null, text: f.text }; }, function () { return { sha: null, text: '' }; });
    });
  }
  function nLoadEn() { return nGet(NPATHEN).catch(function (e) { if (e.status !== 404) throw e; return { sha: null, text: '' }; }); }
  function nParse(text) {
    var out = [], meta = false;
    String(text).replace(/^\uFEFF/, '').split(/\r?\n/).forEach(function (line) {
      var t = line.replace(/\s+$/, ''), m;
      if ((m = /^# (.*)$/.exec(t))) { out.push({ title: m[1].trim(), date: '', image: '', links: [], body: [] }); meta = true; return; }
      var it = out[out.length - 1]; if (!it) return;
      if (meta) {
        if (!t.trim()) return;
        var kv = /^([^:]+):\s*(.*)$/.exec(t), k = kv ? kv[1].trim().toLowerCase() : '';
        if (k === 'id') { it.id = kv[2].trim(); return; }
        if (k === 'datum' || k === 'date') { it.date = kv[2].trim(); return; }
        if (k === 'obrázek' || k === 'obrazek' || k === 'image') { it.image = kv[2].trim(); return; }
        if (k === 'odkazy' || k === 'links') {
          it.links = kv[2].split(',').map(function (p) { var i = p.indexOf('|'); return i < 0 ? null : { name: p.slice(0, i).trim(), url: p.slice(i + 1).trim() }; }).filter(function (l) { return l && /^https?:/.test(l.url); });
          return;
        }
        meta = false;
      }
      it.body.push(t);
    });
    out.forEach(function (it) { while (it.body.length && !it.body[it.body.length - 1].trim()) it.body.pop(); it.body = it.body.join('\n'); });
    return out;
  }
  var NIMG = /^!\[([^\]]*)\]\(\s*([^()\s]+)\s*\)$/;
  function nYt(u) { return window.RZNEWS && window.RZNEWS.yt ? window.RZNEWS.yt(u) : null; }
  function nLine(v) { return String(v || '').replace(/[\r\n]+/g, ' ').trim(); }
  function nBody(b) { return String(b || '').replace(/\r\n/g, '\n').replace(/^# /gm, '## ').replace(/\s+$/, ''); }
  function nText(items) {
    return items.map(function (it) {
      var h = ['# ' + nLine(it.title)];
      if (nLine(it.id)) h.push('Id: ' + nLine(it.id));
      if (nLine(it.date)) h.push('Datum: ' + nLine(it.date));
      if (nLine(it.image)) h.push('Obrázek: ' + nLine(it.image));
      var ln = it.links.filter(function (l) { return nLine(l.url); }).map(function (l) { return (nLine(l.name) || nLine(l.url).replace(/^https?:\/\//, '')).replace(/[|,]/g, ' ') + ' | ' + nLine(l.url).replace(/,/g, '%2C'); });
      if (ln.length) h.push('Odkazy: ' + ln.join(', '));
      var b = nBody(it.body);
      return h.join('\n') + (b ? '\n\n' + b : '') + '\n';
    }).join('\n');
  }
  function nKey(it) { return nText([it]); }
  function nSummary(body) {
    var s = [];
    String(body || '').split('\n').some(function (l) {
      l = l.trim();
      if (!l || /^#/.test(l) || /^!\[/.test(l) || (/^\S+$/.test(l) && nYt(l))) return s.length > 0;
      if (/^[-*]$/.test(l)) return false;
      s.push(l.replace(/^[-*]\s+/, '• ').replace(/\*\*/g, ''));
      return s.length >= 4;
    });
    return s.join('\n');
  }
  function nToday() { var d = new Date(); return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear(); }
  function nErrors(it) {
    if (!nLine(it.title)) return 'Chybí nadpis.';
    if (!nBody(it.body).trim()) return 'Chybí text.';
    if (/!\[Nahrávám/.test(it.body)) return 'Obrázek se ještě nahrává.';
    var bad = it.body.split('\n').filter(function (l) { l = l.trim(); return /^!\[/.test(l) && !NIMG.test(l); })[0];
    if (bad) return 'Řádek s obrázkem nebo videem není celý: ' + bad.trim().slice(0, 60);
    if (it.image && !/^https?:\/\//.test(it.image) && !/\.(jpe?g|png|webp)$/i.test(it.image)) return 'Obrázek musí být .jpg, .png nebo .webp.';
    for (var i = 0; i < it.links.length; i++) {
      var l = it.links[i];
      if (l.url && !/^https?:\/\/\S+$/.test(l.url)) return 'Odkaz „' + (l.name || l.url) + '“ musí začínat https://.';
      if (!l.url && nLine(l.name)) return 'Odkazu „' + l.name + '“ chybí adresa.';
    }
    return '';
  }
  function nPut(items, sha, message, path) {
    var text = nText(items);
    return api('/user').then(function (u) { return u.login; }, function () { return 'web'; }).then(function (who) {
      var body = { message: message + ' (web, ' + who + ')', content: b64enc(text), branch: S.branch };
      if (sha) body.sha = sha;
      return api(NBASE + (path || NPATH), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    }).then(function () { return text; });
  }
  // ---------- stranky novinek pro nahled odkazu na Discordu (novinky/<adresa>.html v repozitari webu) ----------
  var WEB = 'https://re-zone.github.io/', PIC0 = 'https://raw.githubusercontent.com/AlzHighMr/ReZone/main/ReZone/background.jpg';
  function sCut(s, n) { s = norm(s); return s.length <= n ? s : s.slice(0, n + 1).replace(/\s+\S*$/, '').replace(/[,;:–-]+$/, '') + '…'; }
  function sImage(it) {
    var i = nLine(it.image);
    if (!i) (it.body || []).some(function (l) { var m = NIMG.exec(String(l).trim()); if (m && !nYt(m[2])) i = m[2]; return i; });
    if (!i) return PIC0;
    return encodeURI(/^https?:\/\//.test(i) ? i : 'https://raw.githubusercontent.com/' + S.data + '/' + S.branch + '/' + i.replace(/^\/+/, '')).replace(/%25/g, '%');
  }
  function sPage(it, slug, en) {
    var t = esc(nLine(it.title)), d = esc(sCut(it.summary, 280)), im = esc(sImage(it)), dir = en ? 'news/' : 'novinky/', u = '#' + dir + slug;
    return '<!doctype html>\n<html lang="' + (en ? 'en' : 'cs') + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + t + '</title>\n<meta name="description" content="' + d + '">\n<meta name="theme-color" content="#e0a43a">\n' +
      '<meta property="og:type" content="article">\n<meta property="og:site_name" content="Re:Zone">\n<meta property="og:locale" content="' + (en ? 'en_GB' : 'cs_CZ') + '">\n' +
      '<meta property="og:title" content="' + t + '">\n<meta property="og:description" content="' + d + '">\n' +
      '<meta property="og:url" content="' + WEB + dir + slug + '">\n<meta property="og:image" content="' + im + '">\n<meta name="twitter:card" content="summary_large_image">\n' +
      '<script>location.replace("../' + u + '");</script>\n' +
      '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#101010;color:#d9dcd6;font:18px/1.5 "Segoe UI",Arial,sans-serif}a{color:#e0a43a}</style>\n' +
      '</head>\n<body><a href="../' + u + '">' + t + '</a></body>\n</html>\n';
  }
  function sSha(text) {
    var b = new TextEncoder().encode(text), h = new TextEncoder().encode('blob ' + b.length + '\0'), a = new Uint8Array(h.length + b.length);
    a.set(h); a.set(b, h.length);
    return crypto.subtle.digest('SHA-1', a).then(function (d) { return [].map.call(new Uint8Array(d), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); });
  }
  // old = adresa upravene nebo smazane novinky pred zmenou, at = jeji nove misto (-1 = smazana)
  // en = text novinky.en.md, eold = dosavadni anglicka adresa teto novinky
  function sSync(text, old, at, en, eold) {
    var N = window.RZNEWS;
    if (!N || !N.slugs || !N.parse) return Promise.resolve(0);
    var items = N.parse(text), sl = N.slugs(items), want = {};
    items.forEach(function (it, i) { want['novinky/' + sl[i]] = sPage(it, sl[i]); });
    old = old ? 'novinky/' + old : ''; if (old && at >= 0 && !want[old]) want[old] = sPage(items[at], sl[at]);
    var mix = N.pair ? N.pair(items, N.parse(en || '')) : [], es = N.slugs(mix);
    mix.forEach(function (it, i) { if (it.en) want['news/' + es[i]] = sPage(it, es[i], true); });
    eold = eold ? 'news/' + eold : ''; if (eold && at >= 0 && mix[at] && mix[at].en && !want[eold]) want[eold] = sPage(mix[at], es[at], true);
    var list1 = function (dir) { return api('/repos/' + S.repo + '/contents/' + dir + '?ref=' + encodeURIComponent(S.branch) + '&t=' + Date.now()).catch(function (e) { if (e.status === 404) return []; throw e; }); };
    var once = function () {
      return Promise.all([list1('novinky'), list1('news')]).then(function (ls) {
        var have = {}, files = [];
        ls.forEach(function (list) { (Array.isArray(list) ? list : []).forEach(function (f) { have[f.path] = f.sha; }); });
        return Promise.all(Object.keys(want).map(function (k) {
          return sSha(want[k]).then(function (sha) { var p = k + '.html'; if (have[p] !== sha) files.push({ path: p, text: want[k] }); });
        })).then(function () {
          [at < 0 ? old : '', eold].forEach(function (o) { if (o && !want[o] && have[o + '.html']) files.push({ path: o + '.html', text: null }); });
          return files.length ? commit(files, 'Web: náhled novinek pro Discord').then(function () { return files.length; }) : 0;
        });
      });
    };
    return once().catch(function (e) { if (e.status === 409 || e.status === 422) return once(); throw e; });
  }
  function sAfter(r) {
    nPairId(r).then(function (x) { return sSync(r.text, r.old, r.at, x.en, x.eold); }).catch(function (e) { nToast('Náhled pro Discord se nevytvořil', 'Novinka je uložená, jen odkaz bude bez obrázku. ' + friendly(e)); });
  }
  // anglicke zneni patri k ceske novince pres jeji adresu: pri prejmenovani se Id opravi, pri smazani zmizi i anglicke
  function nPairId(r) {
    var once = function () {
      return nLoadEn().then(function (f) {
        var N = window.RZNEWS, cs = N.parse(r.was || r.text), mix = N.pair(cs, N.parse(f.text)), k = r.old ? N.slugs(cs).indexOf(r.old) : -1, eold = k >= 0 && mix[k].en ? N.slugs(mix)[k] : '';
        var now = r.at >= 0 ? N.slugs(N.parse(r.text))[r.at] : '', list = nParse(f.text), hit = list.filter(function (x) { return r.old && x.id === r.old; })[0];
        if (!hit || now === r.old) return { en: f.text, eold: eold };
        if (now) hit.id = now; else list.splice(list.indexOf(hit), 1);
        return nPut(list, f.sha, now ? 'Novinky EN: nová adresa ' + now : 'Smazaná anglická novinka: ' + hit.title, NPATHEN).then(function (t) { N.setEn(t); return { en: t, eold: eold }; });
      });
    };
    return once().catch(function (e) { if (e.status === 409 || e.status === 422) return once(); throw e; });
  }
  // ulozeni anglickeho zneni jedne ceske novinky (it = null: smazat)
  function nCommitEn(slug, it, message) {
    var once = function () {
      return Promise.all([nLoad(), nLoadEn()]).then(function (z) {
        var N = window.RZNEWS, cs = N.parse(z[0].text), at = N.slugs(cs).indexOf(slug), list = nParse(z[1].text), mix, eold = '', k = -1;
        if (at < 0) throw new Error('Českou novinku mezitím někdo smazal nebo přejmenoval. Text si zkopíruj a obnov stránku.');
        mix = N.pair(cs, N.parse(z[1].text)); if (mix[at].en) eold = N.slugs(mix)[at];
        list.forEach(function (x, i) { if (x.id === slug) k = i; });
        if (!it) { if (k >= 0) list.splice(k, 1); } else if (k >= 0) list[k] = it; else list.push(it);
        return nPut(list, z[1].sha, message, NPATHEN).then(function (t) { return { cs: z[0].text, en: t, at: at, eold: eold }; });
      });
    };
    return once().catch(function (e) { if (e.status === 409 || e.status === 422) return once(); throw e; });
  }
  // change(items) upravi seznam a vrati index novinky (nebo -1), pri rozporu vyhodi chybu
  function nCommit(change, message, key) {
    var once = function () {
      return nLoad().then(function (f) {
        var items = nParse(f.text), old = key && window.RZNEWS.slugs ? window.RZNEWS.slugs(items)[nFind(items, key)] : '', at = change(items);
        return nPut(items, f.sha, message).then(function (text) { return { text: text, at: at, old: old, was: f.text }; });
      });
    };
    return once().catch(function (e) { if (e.status === 409 || e.status === 422) return once(); throw e; });
  }
  function nFind(items, key) {
    for (var i = 0; i < items.length; i++) if (nKey(items[i]) === key) return i;
    throw new Error('Tuhle novinku mezitím změnil nebo smazal někdo jiný. Text si zkopíruj, obnov stránku a uprav ji znovu.');
  }
  function nShow(r) {
    window.RZNEWS.set(r.text);
    var sl = window.RZNEWS.slugs ? window.RZNEWS.slugs(window.RZNEWS.items()) : [], dir = EN ? '#news' : '#novinky', h = r.at >= 0 ? dir + '/' + (sl[r.at] || r.at + 1) : dir;
    if (location.hash !== h) location.hash = h;
  }
  function nToast(title, text) {
    document.querySelectorAll('.nw-toast').forEach(function (x) { x.remove(); });
    var t = nel('div', 'nw-toast', [nel('b', '', [title]), nel('span', '', [text])]);
    t.setAttribute('data-rzed', '1'); t.setAttribute('role', 'status'); t.addEventListener('click', function () { t.remove(); });
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 8000);
  }

  var ncss = document.createElement('style');
  ncss.textContent =
    '.nw-ed{font:600 14px/1 var(--body,sans-serif);background:#2a2418;color:var(--amber,#e0a43a);border:1px solid #5a4a26;border-radius:4px;padding:8px 12px;cursor:pointer}' +
    '.nw-ed:hover{background:#3a3020}' +
    '.nw-head .nw-edbar{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap}.nw-head .nw-share+.nw-edbar{margin-left:0}' +
    '.nw-toast{position:fixed;right:20px;bottom:20px;z-index:10001;max-width:380px;background:#1d2124;border:1px solid #2f3539;border-left:4px solid var(--amber,#e0a43a);border-radius:6px;padding:12px 16px;color:#d9dcd6;font:15px/1.45 var(--body,sans-serif);box-shadow:0 10px 30px #000a;cursor:pointer}.nw-toast b{display:block;color:#fff}' +
    '.nw-card,.nw-hero{position:relative}.nw-card>.nw-ed,.nw-hero>.nw-ed{position:absolute;right:10px;top:10px;z-index:2}' +
    '.rzed-nw{align-items:stretch;padding:0}.rzed-nw>div{max-width:none;max-height:none;border:0;border-radius:0;padding:0;display:flex;flex-direction:column;overflow:hidden}' +
    '.rzed-nw .fm{display:flex;flex-direction:column}.rzed-nw .fm>*{flex:none}.rzed-nw .hint{font-size:13.5px;line-height:1.45;color:#9aa29c;margin:0 0 6px}.rzed-nw .hint code{color:var(--amber,#e0a43a);font:13px var(--mono,monospace)}.rzed-nw textarea.drop{border-color:var(--amber,#e0a43a)}' +
    '.rzed-nw .hd,.rzed-nw .ft{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:14px 20px;border-bottom:1px solid #2f3539}.rzed-nw .hd h3{margin:0;flex:1}' +
    '.rzed-nw .ft{border-bottom:0;border-top:1px solid #2f3539}.rzed-nw .ft .msg{flex:1;min-width:160px;font-size:14px;color:#9aa29c}.rzed-nw .ft .msg.err{color:#ff8a70}.rzed-nw .ft{justify-content:flex-end}.rzed-nw .ft .msg:empty{display:none}' +
    '.rzed-nw .md{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.rzed-nw .md>*{overflow:auto;padding:16px 20px;min-width:0}.rzed-nw .md>.pv{background:#101010;border-left:1px solid #2f3539}' +
    '.rzed-nw label{display:block;margin:0 0 12px}.rzed-nw label>span,.rzed-nw .lb{display:block;font-size:14px;color:#b9bdb7;margin:0 0 4px}' +
    '.rzed-nw select{background:#15181a;color:#d9dcd6;border:1px solid #2f3539;border-radius:4px;padding:8px;font:14px/1.4 var(--body,sans-serif);width:100%}' +
    '.rzed-nw .two{display:grid;grid-template-columns:1fr 1fr;gap:12px}.rzed-nw .up{display:flex;gap:8px}.rzed-nw .vd{margin:0 0 8px;flex-wrap:wrap}.rzed-nw .vd[hidden]{display:none}.rzed-nw .vd input{flex:1 1 200px;min-width:0}.rzed-nw .pv button.tr-play{padding:0;border-radius:0;background:#000;white-space:normal}.rzed-nw .lk{display:grid;grid-template-columns:150px minmax(0,1fr) auto;gap:6px;margin:0 0 6px}' +
    '.rzed-nw .fm textarea{flex:1 0 320px;resize:none;font:15px/1.5 var(--mono,monospace)}.rzed-nw .tb{display:flex;gap:6px;margin:0 0 6px;flex-wrap:wrap}' +
    '.rzed-nw button{font:600 14px/1 var(--body,sans-serif);background:#232829;color:#d9dcd6;border:1px solid #2f3539;border-radius:5px;padding:9px 13px;cursor:pointer;white-space:nowrap}.rzed-nw button:hover{border-color:var(--amber,#e0a43a)}.rzed-nw button:disabled{opacity:.5;cursor:default}' +
    '.rzed-nw button.pri{background:var(--amber,#e0a43a);color:#1a1a1a;border-color:var(--amber,#e0a43a)}.rzed-nw button.del{color:#ff8a70}' +
    '.rzed-nw .nw-hero .in{padding:20px 22px}.rzed-nw .nw-hero h3{font-size:26px}.rzed-nw .nw-hero p{font-size:15px;margin:10px 0 0}.rzed-nw .nw-title h3{font-size:26px}' +
    '@media(max-width:900px){.rzed-nw .md{display:block;overflow:auto}.rzed-nw .md>*{overflow:visible}.rzed-nw .md>.pv{border-left:0;border-top:1px solid #2f3539}.rzed-nw .lk{grid-template-columns:1fr auto}.rzed-nw .lk input:nth-child(2){grid-column:1/-1;grid-row:2}}';
  document.head.appendChild(ncss);

  function nel(tag, cls, kids) {
    var n = document.createElement(tag); if (cls) n.className = cls;
    (kids || []).forEach(function (k) { if (k) n.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
    return n;
  }
  function nBtn(label, cls, fn, title) { var b = nel('button', cls, [label]); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', fn); return b; }
  function nInput(v, ph, fn) { var i = nel('input'); i.type = 'text'; i.value = v || ''; i.placeholder = ph || ''; i.addEventListener('input', function () { fn(i.value); }); return i; }
  function nField(label, node) { return nel('label', '', [nel('span', '', [label]), node]); }
  // prekresli nahled a necha v nem uz nactene obrazky, aby pri psani neblikaly
  function nSet(box, html) {
    var t = document.createElement('template'), old = {}; t.innerHTML = html;
    var key = function (i) { return i.getAttribute('data-k') || i.getAttribute('src'); };
    box.querySelectorAll('img').forEach(function (i) { var s = key(i); (old[s] = old[s] || []).push(i); });
    t.content.querySelectorAll('img').forEach(function (i) { var l = old[key(i)]; if (l && l.length) { l[0].alt = i.alt; i.replaceWith(l.shift()); } });
    box.replaceChildren(t.content);
  }
  // velke snimky obrazovky se pred nahranim zmensi, at je hraci nestahuji zbytecne
  function nShrink(f) {
    if (f.type === 'image/gif' || f.size <= 2 * 1048576 || !window.createImageBitmap) return Promise.resolve(f);
    return createImageBitmap(f).then(function (b) {
      var k = Math.min(1, 1920 / b.width), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
      var x = c.getContext('2d'); x.fillStyle = '#101010'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height);
      return new Promise(function (res) { c.toBlob(function (o) { res(o && o.size < f.size ? new File([o], (f.name || 'obrazek').replace(/\.[^.]*$/, '') + '.jpg', { type: 'image/jpeg' }) : f); }, 'image/jpeg', 0.9); });
    }).catch(function () { return f; });
  }
  var nCount = 0;
  function nUpload(file, inText) {
    var gif = file.type === 'image/gif', max = gif ? 10 : 5;
    if (gif && !inText) return Promise.reject(new Error('Hlavní obrázek musí být .jpg, .png nebo .webp. GIF jde vložit jen do textu.'));
    if (!gif && !/^image\/(png|jpeg|webp)$/.test(file.type)) return Promise.reject(new Error(inText ? 'Obrázek musí být .jpg, .png, .webp nebo .gif.' : 'Obrázek musí být .jpg, .png nebo .webp.'));
    return nShrink(file).then(function (f) {
      if (f.size > max * 1048576) throw new Error(gif ? 'GIF je větší než ' + max + ' MB – zkrať ho, nebo ho dej na YouTube a vlož přes + Video.' : 'Obrázek je větší než ' + max + ' MB – zmenši ho, hráči ho stahují.');
      var d = new Date(), p = function (x) { return (x < 10 ? '0' : '') + x; }, ext = gif ? '.gif' : f.type === 'image/png' ? '.png' : f.type === 'image/webp' ? '.webp' : '.jpg';
      var name = (f.name || 'obrazek').toLowerCase().replace(/\.[^.]*$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'obrazek';
      var path = 'ReZone/novinky/' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + (nCount++ ? '-' + nCount : '') + '-' + name + ext;
      return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1]); }; r.onerror = function () { rej(new Error('Obrázek nejde přečíst.')); }; r.readAsDataURL(f); })
        .then(function (b) { return api(NBASE + path, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Web: obrázek novinky ' + name + ext, content: b, branch: S.branch }) }); })
        .then(function () { window.RZNEWS.local[path] = URL.createObjectURL(f); return path; });
    });
  }

  // idx: -1 = nova novinka
  function nOpen(idx) {
    if (ED) { alert('Nejdřív ulož nebo zruš rozdělanou úpravu.'); return; }
    if (NW.form) return;
    var shown = idx >= 0 ? (window.RZNEWS.items() || [])[idx] : null;
    var bar = showBar('Načítám novinky z GitHubu…'); NW.form = bar;
    nLoad().then(function (f) {
      bar.remove(); NW.form = null;
      var items = nParse(f.text), at = -1;
      if (shown) {
        if (items[idx] && items[idx].title === shown.title) at = idx;
        else items.forEach(function (it, i) { if (at < 0 && it.title === shown.title && it.date === shown.date) at = i; });
        if (at < 0) { window.RZNEWS.set(f.text); alert('Seznam novinek se mezitím změnil, stránka je teď obnovená. Vyber novinku znovu.'); return; }
      }
      nForm(items, at);
    }).catch(function (e) { bar.remove(); NW.form = null; alert('Novinky nejdou načíst: ' + nFriendly(e)); });
  }
  function nFriendly(e) {
    if (e.status === 403) return 'GitHub odmítl zápis do ' + S.data + ' (token tam nemá právo zapisovat, nebo je překročen limit dotazů).';
    if (e.status === 409 || e.status === 422) return 'Soubor s novinkami právě změnil někdo jiný. Zkus Uložit ještě jednou.';
    return friendly(e);
  }
  // anglicke zneni ceske novinky na miste idx
  function nOpenEn(idx) {
    if (ED) { alert('Nejdřív ulož nebo zruš rozdělanou úpravu.'); return; }
    if (NW.form) return;
    var N = window.RZNEWS, sl = N.slugs(N.cs() || []), slug = sl[idx]; if (!slug) return;
    var bar = showBar('Načítám novinky z GitHubu…'); NW.form = bar;
    Promise.all([nLoad(), nLoadEn()]).then(function (z) {
      bar.remove(); NW.form = null;
      var cs = nParse(z[0].text), at = N.slugs(N.parse(z[0].text)).indexOf(slug), have = nParse(z[1].text).filter(function (x) { return x.id === slug; })[0];
      if (at < 0) { N.set(z[0].text); alert('Seznam novinek se mezitím změnil, stránka je teď obnovená. Vyber novinku znovu.'); return; }
      nForm(null, -1, { slug: slug, cs: cs[at], have: have });
    }).catch(function (e) { bar.remove(); NW.form = null; alert('Novinky nejdou načíst: ' + nFriendly(e)); });
  }
  function nForm(items, at, en) {
    var isNew = en ? !en.have : at < 0, key = isNew || en ? '' : nKey(items[at]);
    var it = en ? JSON.parse(JSON.stringify(en.have || { id: en.slug, title: en.cs.title, date: '', image: '', links: en.cs.links, body: en.cs.body })) : isNew ? { title: '', date: nToday(), image: '', links: [], body: '' } : JSON.parse(JSON.stringify(items[at]));
    var start = JSON.stringify(it), pos = isNew ? 0 : at, pos0 = pos, busy = 0;
    var dirty = function () { return JSON.stringify(it) !== start || pos !== pos0; };

    var hero = nel('div', 'nw-hero'), art = nel('div', 'nw-art');
    var draw = function () {
      var image = it.image || (en ? en.cs.image : ''), date = en ? window.RZNEWS.date(it.date || en.cs.date) : it.date;
      hero.className = 'nw-hero' + (image ? '' : ' noimg');
      nSet(hero, (image ? '<div class="im">' + window.RZNEWS.pic(window.RZNEWS.img(image)) + '</div>' : '') + '<div class="in"><h3>' + esc(it.title || 'Bez nadpisu') + '</h3><span class="nw-date">' + esc(date) + '</span><p>' + esc(nSummary(it.body)) + '</p></div>');
      nSet(art, (image ? '<div class="nw-banner">' + window.RZNEWS.pic(window.RZNEWS.img(image)) + '</div>' : '') + '<div class="nw-title"><h3>' + esc(it.title || 'Bez nadpisu') + '</h3><span class="nw-date">' + esc(date) + '</span></div>' +
        '<div class="nw-links">' + it.links.filter(function (l) { return /^https?:\/\//.test(l.url); }).map(function (l) { return '<a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.name || l.url) + ' ↗</a>'; }).join('') + '</div>' +
        '<div class="nw-body">' + window.RZNEWS.body(nBody(it.body).split('\n')) + '</div>');
    };

    var msg = nel('span', 'msg');
    var say = function (t, err) { msg.className = 'msg' + (err ? ' err' : ''); msg.textContent = t; };

    var img = nInput(it.image, 'ReZone/novinky/obrazek.jpg nebo https://…', function (v) { it.image = v.trim(); draw(); });
    var file = nel('input'); file.type = 'file'; file.accept = 'image/png,image/jpeg,image/webp'; file.hidden = true;
    var up = nBtn('Nahrát…', '', function () { file.click(); }, 'Nahraje obrázek z počítače na GitHub');
    file.addEventListener('change', function () {
      var f = file.files && file.files[0]; file.value = ''; if (!f) return;
      busy++; sync(); say('Nahrávám obrázek…');
      nUpload(f).then(function (path) { it.image = path; img.value = path; draw(); say('Obrázek je nahraný. Ulož novinku, ať se použije.'); }, function (e) { say(nFriendly(e), true); })
        .then(function () { busy--; sync(); });
    });

    var links = nel('div');
    var drawLinks = function () {
      links.innerHTML = '';
      it.links.forEach(function (l, k) {
        links.appendChild(nel('div', 'lk', [
          nInput(l.name, 'Název', function (v) { l.name = v; draw(); }), nInput(l.url, 'https://…', function (v) { l.url = v.trim(); draw(); }),
          nBtn('✕', 'del', function () { it.links.splice(k, 1); drawLinks(); draw(); }, 'Odebrat odkaz')]));
      });
      links.appendChild(nBtn('+ Odkaz', '', function () { it.links.push({ name: '', url: '' }); drawLinks(); links.querySelector('.lk:last-of-type input').focus(); }));
    };
    drawLinks();

    var ta = nel('textarea'); ta.value = it.body; ta.spellcheck = true;
    ta.addEventListener('input', function () { it.body = ta.value; if (/\berr\b/.test(msg.className)) say(''); draw(); });
    var put = function (a, b, t, s, e) { ta.focus(); ta.setSelectionRange(a, b); if (!(t ? document.execCommand('insertText', false, t) : document.execCommand('delete'))) ta.setRangeText(t, a, b, 'end'); ta.setSelectionRange(s, e); it.body = ta.value; draw(); };
    var bold = function () {
      var a = ta.selectionStart, b = ta.selectionEnd, v = ta.value, x = v.slice(a, b);
      if (v.slice(a - 2, a) === '**' && v.slice(b, b + 2) === '**') { put(a - 2, b + 2, x, a - 2, b - 2); return; }
      x = x || 'text'; put(a, b, '**' + x + '**', a + 2, a + 2 + x.length);
    };
    var lines = function (mark) {
      var v = ta.value, a = v.lastIndexOf('\n', ta.selectionStart - 1) + 1, b = v.indexOf('\n', ta.selectionEnd); if (b < 0) b = v.length;
      var ls = v.slice(a, b).split('\n'), all = ls.every(function (l) { return !l.trim() || l.indexOf(mark + ' ') === 0; }) && ls.some(function (l) { return l.trim(); });
      var t = ls.map(function (l) { if (!l.trim() && ls.length > 1) return l; var c = l.replace(/^\s*(#{2,3}|[-*])\s+/, ''); return all ? c : mark + ' ' + c; }).join('\n');
      put(a, b, t, a + (ls.length > 1 ? 0 : t.length), a + t.length);
    };
    ta.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'b') { e.preventDefault(); bold(); return; }
      if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || ta.selectionStart !== ta.selectionEnd) return;
      var c = ta.selectionStart, s = ta.value.lastIndexOf('\n', c - 1) + 1, m = /^([-*] )(.*)$/.exec(ta.value.slice(s, c)); if (!m) return;
      e.preventDefault();
      if (!m[2].trim()) put(s, c, '', s, s); else put(c, c, '\n' + m[1], c + 3, c + 3);
    });

    // obrazek do textu: na misto kurzoru se vlozi radek ![popisek](cesta)
    var swap = function (from, to) {
      var k = ta.value.indexOf(from); if (k < 0) return false;
      var a = ta.selectionStart, b = ta.selectionEnd, d = to.length - from.length, mv = function (x) { return x <= k ? x : x >= k + from.length ? x + d : k + to.length; };
      ta.setRangeText(to, k, k + from.length, 'preserve'); ta.setSelectionRange(mv(a), mv(b)); it.body = ta.value; draw(); return true;
    };
    var insert = function (row) {
      var v = ta.value, a = ta.selectionEnd, e = v.indexOf('\n', a); if (e < 0) e = v.length;
      var s = v.lastIndexOf('\n', a - 1) + 1, empty = !v.slice(s, e).trim(), pre = empty ? '' : '\n\n', x = empty ? s : e;
      if (empty && s > 0 && v.slice(0, s).replace(/\n$/, '').split('\n').pop().trim()) pre = '\n';
      var post = v.slice(e, e + 2) === '\n\n' || !v.slice(e).trim() ? (v.slice(e).trim() ? '' : '\n\n') : '\n';
      put(x, e, pre + row + post, x + (pre + row + post).length, x + (pre + row + post).length);
    };
    var addPics = function (files) {
      files = [].slice.call(files || []).filter(function (f) { return /^image\//.test(f.type); });
      files.reduce(function (p, f) {
        var tag = '![Nahrávám obrázek ' + (++NW.n) + '…]()'; insert(tag); busy++; sync(); say('Nahrávám obrázek…');
        return p.then(function () { return nUpload(f, true); }).then(function (path) {
          if (swap(tag, '![](' + path + ')')) {
            say('Obrázek je v textu. Mezi [ ] můžeš napsat popisek.');
            var im = [].filter.call(art.querySelectorAll('.nw-fig img'), function (x) { return x.getAttribute('src') === window.RZNEWS.img(path); })[0], see = function () { im.scrollIntoView({ block: 'center' }); };
            if (im) { if (im.complete) see(); else im.addEventListener('load', see, { once: true }); }
          }
          else say('Obrázek je nahraný, ale řádek pro něj v textu už není: ' + path);
        }, function (e) { if (!swap(tag + '\n\n', '')) swap(tag, ''); say(nFriendly(e), true); }).then(function () { busy--; sync(); });
      }, Promise.resolve());
      return files.length;
    };
    // video z YouTube: radek ![popisek](odkaz), web z nej udela prehravac jako na uvodni strance
    var vUrl = nInput('', 'Odkaz na YouTube, např. https://youtu.be/…', function () { if (/\berr\b/.test(msg.className)) say(''); }), vCap = nInput('', 'Popisek pod videem (nepovinný)', function () {});
    var addVid = function () {
      var y = nYt(vUrl.value);
      if (!y) { say(vUrl.value.trim() ? 'Tohle není odkaz na video z YouTube.' : 'Vlož odkaz na video z YouTube.', true); vUrl.focus(); return; }
      var link = 'https://www.youtube.com/watch?v=' + y.id + (y.t ? '&t=' + y.t + 's' : '');
      insert('![' + nLine(vCap.value).replace(/[\[\]]/g, '') + '](' + link + ')');
      vUrl.value = vCap.value = ''; vid.hidden = true; say('Video je v textu. Popisek můžeš změnit mezi [ ].');
      var v = [].filter.call(art.querySelectorAll('.nw-vid .tr-play'), function (x) { return x.dataset.yt === y.id; })[0]; if (v) v.scrollIntoView({ block: 'center' });
    };
    var vid = nel('div', 'up vd', [vUrl, vCap, nBtn('Vložit video', '', addVid)]); vid.hidden = true;
    vid.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target !== vid.lastChild) { e.preventDefault(); addVid(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); vid.hidden = true; ta.focus(); }
    });
    NW.n = NW.n || 0;
    var tfile = nel('input'); tfile.type = 'file'; tfile.accept = 'image/png,image/jpeg,image/webp,image/gif'; tfile.multiple = true; tfile.hidden = true;
    tfile.addEventListener('change', function () { var l = [].slice.call(tfile.files); tfile.value = ''; addPics(l); });
    ta.addEventListener('paste', function (e) { var d = e.clipboardData; if (d && d.files && d.files.length && !d.getData('text/plain') && addPics(d.files)) e.preventDefault(); });
    ta.addEventListener('dragover', function (e) { if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types, 'Files') >= 0) { e.preventDefault(); ta.classList.add('drop'); } });
    ta.addEventListener('dragleave', function () { ta.classList.remove('drop'); });
    ta.addEventListener('drop', function (e) { ta.classList.remove('drop'); if (e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); addPics(e.dataTransfer.files); } });

    var total = en ? 0 : items.length + (isNew ? 1 : 0), sel = nel('select');
    for (var i = 0; i < total; i++) { var o = nel('option', '', [(i + 1) + '.' + (i === 0 ? ' – nahoře (hlavní novinka)' : '')]); o.value = i; sel.appendChild(o); }
    sel.value = pos; sel.addEventListener('change', function () { pos = +sel.value; });

    var title = nInput(it.title, en ? 'např. Re:Zone 1.2 – December news' : 'např. Re:Zone 1.2 – novinky z prosince', function (v) { it.title = v; draw(); });
    var saveB = nBtn('Uložit na GitHub', 'pri', save), delB = isNew ? null : nBtn(en ? 'Smazat anglickou verzi' : 'Smazat novinku', 'del', del), backB = nBtn('Zrušit', '', close, 'Esc');
    var sync = function () { [saveB, delB, up].forEach(function (b) { if (b) b.disabled = busy > 0; }); };
    var help = nel('div', 'hint'); help.innerHTML = 'Obrázek nebo GIF do článku: klikni do textu, kam má přijít, a dej + Obrázek / GIF nebo ho sem přetáhni, obrázek jde i přes Ctrl+V. Video: + Video a odkaz z YouTube, nebo ho vlož do textu na samostatný řádek. V textu je z toho řádek <code>![popisek](odkaz)</code>, ten můžeš přesunout i smazat.';
    var form = nel('div', 'fm', [
      en ? nel('div', 'hint', ['Anglické znění novinky „' + en.cs.title + '“. Datum a hlavní obrázek se berou z české verze. ' + (isNew ? 'V polích je zatím český text, přepiš ho do angličtiny; řádky ![…](…) nech.' : '')]) : null,
      nField(en ? 'Nadpis anglicky' : 'Nadpis', title),
      en ? null : nel('div', 'two', [nField('Datum', nInput(it.date, 'např. ' + nToday(), function (v) { it.date = v; draw(); })), nField('Pořadí v seznamu', sel)]),
      en ? null : nel('div', 'lb', ['Hlavní obrázek (nahoře v článku a na kartě, ukáže se celý; nejlíp na šířku 16:9)']), en ? null : nel('div', 'up', [img, up, file]), en ? null : nel('div', 'lb'),
      nel('div', 'lb', ['Odkazy (nepovinné)']), links, nel('div', 'lb'),
      nel('div', 'lb', ['Text – první odstavec se ukáže jako shrnutí na kartě']),
      nel('div', 'tb', [nBtn('Tučně', '', bold, 'Ctrl+B'), nBtn('Podnadpis', '', function () { lines('##'); }), nBtn('• Odrážky', '', function () { lines('-'); }),
        nBtn('+ Obrázek / GIF', '', function () { tfile.click(); }, 'Nahraje obrázek nebo GIF a vloží ho na místo kurzoru'), tfile,
        nBtn('+ Video', '', function () { vid.hidden = !vid.hidden; (vid.hidden ? ta : vUrl).focus(); }, 'Vloží video z YouTube na místo kurzoru')]), vid,
      help, ta]);
    var ov = nel('div', 'rzed-dlg rzed-nw', [nel('div', '', [
      nel('div', 'hd', [nel('h3', '', [en ? 'Anglická verze novinky' : isNew ? 'Nová novinka' : 'Upravit novinku']), delB]),
      nel('div', 'md', [form, nel('div', 'pv', [nel('div', 'rzed-tag', ['Náhled']), nel('div', 'lb'), hero, art])]),
      nel('div', 'ft', [msg, backB, saveB])])]);
    ov.setAttribute('data-rzed', '1');
    NW.form = ov; NW.dirty = dirty;
    document.body.appendChild(ov); var ovf = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    draw(); title.focus();

    function finish() { ov.remove(); document.documentElement.style.overflow = ovf; document.removeEventListener('keydown', esck); NW.form = null; NW.dirty = null; }
    function close() { if (busy || (dirty() && !confirm('Zahodit neuložené změny?'))) return; finish(); }
    function esck(e) { if (e.key === 'Escape') { e.preventDefault(); close(); } }
    document.addEventListener('keydown', esck);

    function runEn(put, message, title, text) {
      busy++; sync(); say('Ukládám…');
      nCommitEn(en.slug, put, message).then(function (r) {
        finish(); window.RZNEWS.setEn(r.en); if (EN) nShow({ text: r.cs, at: r.at }); nToast(title, text);
        sSync(r.cs, '', r.at, r.en, r.eold).catch(function (e) { nToast('Náhled pro Discord se nevytvořil', 'Novinka je uložená, jen odkaz bude bez obrázku. ' + friendly(e)); });
      }, function (e) { busy--; sync(); say(nFriendly(e), true); });
    }
    function run(change, message, text) {
      busy++; sync(); say('Ukládám…');
      nCommit(change, message, key).then(function (r) { finish(); nShow(r); sAfter(r); nToast('Uloženo', text + ' Na webu ji ostatní uvidí do několika minut, v launcheru při další kontrole aktualizací.'); }, function (e) { busy--; sync(); say(nFriendly(e), true); });
    }
    function save() {
      if (busy) return;
      var er = nErrors(it); if (er) { say(er, true); return; }
      if ((!isNew || en) && !dirty()) { say(en && isNew ? 'Text je pořád český – nejdřív ho přelož.' : 'Nic se nezměnilo.'); return; }
      if (en) { runEn(it, 'Novinka EN: ' + nLine(it.title), 'Uloženo', 'Anglická verze je uložená. Na webu ji ostatní uvidí do několika minut.'); return; }
      run(function (list) {
        if (!isNew) list.splice(nFind(list, key), 1);
        var p = Math.min(pos, list.length); list.splice(p, 0, it); return p;
      }, (isNew ? 'Nová novinka: ' : 'Novinka: ') + nLine(it.title), isNew ? 'Novinka je přidaná.' : 'Novinka je upravená.');
    }
    function del() {
      if (busy) return;
      if (en) { if (confirm('Smazat anglickou verzi? Česká novinka zůstane a v angličtině se ukáže česky.')) runEn(null, 'Smazaná anglická novinka: ' + nLine(it.title), 'Smazáno', 'V angličtině se teď ukazuje česká verze.'); return; }
      if (items.length < 2) { say('Poslední novinku smazat nejde – přidej nejdřív jinou.', true); return; }
      if (!confirm('Smazat novinku „' + nLine(items[at].title) + '“ z webu i launcheru?')) return;
      busy++; sync(); say('Mažu…');
      nCommit(function (list) {
        var k = nFind(list, key); if (list.length < 2) throw new Error('Poslední novinku smazat nejde – přidej nejdřív jinou.');
        list.splice(k, 1); return -1;
      }, 'Smazaná novinka: ' + nLine(items[at].title), key).then(function (r) { finish(); nShow(r); sAfter(r); nToast('Smazáno', 'Novinka zmizí z webu do několika minut, z launcheru při další kontrole aktualizací.'); },
        function (e) { busy--; sync(); say(nFriendly(e), true); });
    }
  }
  window.addEventListener('beforeunload', function (e) { if (NW.dirty && NW.dirty()) { e.preventDefault(); e.returnValue = ''; } });

  // tlacitka na strance Novinky
  function nDecor() {
    var root = document.getElementById('news-root'), head = root && root.querySelector('.nw-head');
    if (!head || !window.RZNEWS) return;
    if (!NW.fresh) {      // moderator vidi stav z GitHubu hned, ne az po vyprseni mezipameti
      NW.fresh = true;
      (EN ? nLoadEn().then(function (f) { if (f.text && !NW.form) window.RZNEWS.setEn(f.text); }, function () { /* zustane verejna verze */ }) : Promise.resolve())
        .then(nLoad).then(function (f) { if (/^# /m.test(f.text) && !NW.form) window.RZNEWS.set(f.text); }, function () { /* zustane verejna verze */ });
    }
    if (!window.RZNEWS.items() || head.querySelector('.nw-edbar')) return;
    var art = root.querySelector('.nw-art'), np = (decodeURIComponent(location.hash.slice(1)).split('/'))[1], n = window.RZNEWS.at ? window.RZNEWS.at(np) : parseInt(np, 10) - 1;
    head.appendChild(nel('div', 'nw-edbar', [
      art && EN ? nBtn('✎ Upravit anglickou verzi', 'nw-ed', function () { nOpenEn(n); }, 'Upravit anglické znění téhle novinky') : null,
      art && !EN ? nBtn('✎ Upravit', 'nw-ed', function () { nOpen(n); }, 'Upravit tuhle novinku') : null,
      art && !EN ? nBtn('Anglická verze', 'nw-ed', function () { nOpenEn(n); }, 'Napsat nebo upravit anglické znění téhle novinky') : null,
      EN ? null : nBtn('+ Nová novinka', 'nw-ed', function () { nOpen(-1); }, 'Přidat novinku na web a do launcheru')]));
    if (!art) root.querySelectorAll('.nw-hero, .nw-card').forEach(function (a, i) {
      a.appendChild(nBtn('✎ Upravit', 'nw-ed', function (e) { e.preventDefault(); e.stopPropagation(); (EN ? nOpenEn : nOpen)(i); }, EN ? 'Upravit anglické znění téhle novinky' : 'Upravit tuhle novinku'));
    });
  }
  document.addEventListener('rz:news', nDecor);
  nDecor();
})();
