/* البحث في الدروس والحلقات (يُحمَّل عند أول تركيز على خانة البحث في فهرس الدروس).
   يبحث في الحقول الموجودة فقط في data/media.js: عنوان الدرس ووصفه واسم الدورة ووصفها، وكذلك الحلقات،
   وفي الحقل الاختياري transcript (نص ما يُقال) إن أُضيف لعنصر.
   نفس أدوات التطبيع والترتيب والاقتراح المستعملة في بحث الحقائب (AR.text). */
(function () {
  'use strict';
  var AR = window.AR, h = AR.h, T = AR.text, norm = T.norm;

  var cache = null, vocabs = {};

  /* كل عنصر قابل للبحث بحقوله مطبَّعة مسبقًا (مرة واحدة) */
  function corpus(M) {
    if (cache) return cache;
    cache = [];
    function add(kind, p, it, group) {
      /* x: نص الحلقة أو الدرس إن أُضيف في الحقل الاختياري transcript داخل data/media.js */
      var f = { t: it.title || '', d: it.description || '', c: (group || p.title) + ' ' + (kind === 'video' ? (p.subtitle || '') : ''), x: it.transcript || '' };
      cache.push({ kind: kind, p: p, it: it, f: f, n: { t: norm(f.t), d: norm(f.d), c: norm(f.c), x: f.x ? norm(f.x) : '' } });
    }
    M.forEach(function (p) {
      (p.lessons || []).forEach(function (it) { add('video', p, it, p.title); });
      ((p.podcast || {}).items || []).forEach(function (it) { add('audio', p, it, (p.podcast || {}).title || p.title); });
    });
    return cache;
  }

  function mark(text, toks) {
    var plain = String(text).replace(/[ً-ٰٟـ]/g, ''), hay = norm(plain), ranges = [];
    toks.forEach(function (t) { var j = -1; while ((j = hay.indexOf(t, j + 1)) > -1) ranges.push([j, j + t.length]); });
    if (!ranges.length) return [plain];
    ranges.sort(function (a, b) { return a[0] - b[0]; });
    var merged = [];
    ranges.forEach(function (r) { var l = merged[merged.length - 1]; if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else merged.push(r.slice()); });
    var out = [], pos = 0;
    merged.forEach(function (r) { out.push(plain.slice(pos, r[0])); out.push(h('mark', {}, plain.slice(r[0], r[1]))); pos = r[1]; });
    out.push(plain.slice(pos));
    return out;
  }

  /* مقتطف من النص الكامل حول أول كلمة مطابقة */
  function snippet(c, toks) {
    var plain = c.f.x.replace(/[ً-ٰٟـ]/g, ''), hay = norm(plain), at = -1;
    toks.forEach(function (t) { var j = hay.indexOf(t); if (j > -1 && (at < 0 || j < at)) at = j; });
    if (at < 0 || hay.length !== plain.length) return null; /* التطبيع غيّر الأطوال: لا نخمّن موضع المقتطف */
    var a = Math.max(0, at - 40), b = Math.min(plain.length, at + 90);
    return (a ? '… ' : '') + plain.slice(a, b).trim() + (b < plain.length ? ' …' : '');
  }

  function suggest(toks, C, key) {
    var vocab = vocabs[key];
    if (!vocab) {
      var freq = {};
      C.forEach(function (c) { (c.n.t + ' ' + c.n.d + ' ' + c.n.c + ' ' + c.n.x).split(/[^\p{L}\p{N}]+/u).forEach(function (w) { if (w.length >= 5 && w.indexOf('ال') === 0) w = w.slice(2); if (w.length > 2) freq[w] = (freq[w] || 0) + 1; }); });
      vocab = vocabs[key] = Object.keys(freq).map(function (w) { return [w, freq[w]]; });
    }
    var t = toks.slice().sort(function (a, b) { return b.length - a.length; })[0] || '', best = [];
    if (t.length < 3) return [];
    var max = t.length > 5 ? 2 : 1;
    vocab.forEach(function (v) { var d = T.lev(t, v[0], max); if (d <= max && d > 0) best.push([v[0], d, v[1]]); });
    best.sort(function (x, y) { return x[1] - y[1] || y[2] - x[2]; });
    return best.slice(0, 3).map(function (x) { return x[0]; });
  }

  /* المخرجات: { groups:[{kind, items:[{p,it,title,desc,score}]}], total, partial, suggest } */
  AR.findMedia = function (q, M, o) {
    var kinds = (o && o.kinds) || ['video', 'audio'];
    var C = corpus(M).filter(function (c) { return kinds.indexOf(c.kind) > -1; }), toks = T.tokens(q);
    if (!toks.length || toks.every(function (t) { return t.length < 2; })) return { groups: [], total: 0, toks: toks, suggest: [] };
    var phrase = toks.join(' '), full = [], part = [];
    C.forEach(function (c) {
      var matched = 0, score = 0;
      toks.forEach(function (t) {
        var s = 0;
        if (c.n.t.indexOf(t) > -1) s += 6 + (T.count(c.n.t, t, 3).w ? 2 : 0);
        if (c.n.d.indexOf(t) > -1) s += 3;
        if (c.n.c.indexOf(t) > -1) s += 2;
        if (c.n.x && c.n.x.indexOf(t) > -1) s += 3;
        if (s) { matched++; score += s; }
      });
      if (!matched) return;
      if (toks.length > 1 && (c.n.t + ' ' + c.n.d + ' ' + c.n.x).indexOf(phrase) > -1) score += 8;
      (matched === toks.length ? full : part).push({ c: c, score: matched * 100 + score });
    });
    var use = full.length ? full : part;
    use.sort(function (a, b) { return b.score - a.score; });
    var groups = [];
    kinds.forEach(function (kind) {
      var items = use.filter(function (x) { return x.c.kind === kind; }).map(function (x) {
        return { kind: kind, p: x.c.p, it: x.c.it, score: x.score, title: mark(x.c.f.t, toks), desc: x.c.f.d ? mark(x.c.f.d, toks) : (x.c.f.x && snippet(x.c, toks) ? mark(snippet(x.c, toks), toks) : null) };
      });
      if (items.length) groups.push({ kind: kind, items: items });
    });
    return { groups: groups, total: use.length, toks: toks, partial: !full.length && part.length > 0, suggest: use.length ? [] : suggest(toks, C, kinds.join()) };
  };
})();
