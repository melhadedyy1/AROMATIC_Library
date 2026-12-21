/* البحث داخل محتوى الحقائب (يُحمَّل عند أول تركيز على خانة البحث مع data/search.js)
   - تطبيع عربي حرفًا بحرف (طول النص لا يتغير) فتبقى مواضع المطابقة صالحة لقص المقتطفات من النص الأصلي.
   - كل الكلمات في الصفحة نفسها أعلى ترتيبًا، ثم عدد الظهور، وبداية الكلمة، والعبارة المتصلة.
   - لا نتائج: يقترح أقرب الكلمات الموجودة في الحقائب. */
(function () {
  'use strict';
  var AR = window.AR, h = AR.h;
  var T = AR.text, norm = T.norm, tokens = T.tokens, count = T.count, lev = T.lev;

  var corpus = null, vocab = null;
  function init() {
    if (corpus) return;
    corpus = {};
    var K = AR.search.k;
    Object.keys(K).forEach(function (id) { corpus[id] = K[id].map(norm); });
  }

  function snippet(id, pg, toks) {
    var orig = AR.search.k[id][pg], hay = corpus[id][pg], first = 1e9, i;
    toks.forEach(function (t) { i = hay.indexOf(t); if (i > -1 && i < first) first = i; });
    if (first === 1e9) first = 0;
    var a = Math.max(0, first - 55), b = Math.min(orig.length, first + 125);
    if (a > 0) { var sp = orig.indexOf(' ', a); if (sp > -1 && sp < first) a = sp + 1; }
    if (b < orig.length) { var sp2 = orig.lastIndexOf(' ', b); if (sp2 > first) b = sp2; }
    var seg = hay.slice(a, b), ranges = [];
    toks.forEach(function (t) { var j = -1; while ((j = seg.indexOf(t, j + 1)) > -1) ranges.push([j, j + t.length]); });
    ranges.sort(function (x, y) { return x[0] - y[0]; });
    var merged = [];
    ranges.forEach(function (r) { var l = merged[merged.length - 1]; if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else merged.push(r.slice()); });
    var out = [], pos = 0, text = orig.slice(a, b);
    if (a > 0) out.push('… ');
    merged.forEach(function (r) { out.push(text.slice(pos, r[0])); out.push(h('mark', {}, text.slice(r[0], r[1]))); pos = r[1]; });
    out.push(text.slice(pos));
    if (b < orig.length) out.push(' …');
    return out;
  }

  function suggest(toks) {
    if (!vocab) {
      var freq = {};
      Object.keys(corpus).forEach(function (id) { corpus[id].forEach(function (p) { p.split(/[^\p{L}\p{N}]+/u).forEach(function (w) { if (w.length > 2) freq[w] = (freq[w] || 0) + 1; }); }); });
      vocab = Object.keys(freq).map(function (w) { return [w, freq[w]]; });
    }
    var t = toks.slice().sort(function (a, b) { return b.length - a.length; })[0] || '', best = [];
    if (t.length < 3) return [];
    var max = t.length > 5 ? 2 : 1;
    vocab.forEach(function (v) { var d = lev(t, v[0], max); if (d <= max && d > 0) best.push([v[0], d, v[1]]); });
    best.sort(function (x, y) { return x[1] - y[1] || y[2] - x[2]; });
    return best.slice(0, 3).map(function (x) { return x[0]; });
  }

  /* kits: مصفوفة الحقائب من data/kits.js. المخرجات مجمّعة لكل حقيبة وبترتيب الأهم */
  AR.find = function (q, kits) {
    init();
    var toks = tokens(q);
    if (!toks.length || toks.every(function (t) { return t.length < 2; })) return { groups: [], total: 0, toks: toks, suggest: [] };
    var phrase = toks.join(' '), full = [], part = [], total = 0;
    kits.forEach(function (k) {
      var pages = corpus[k.id]; if (!pages) return;
      var tnorm = norm(k.title), tm = toks.every(function (t) { return tnorm.indexOf(t) > -1; }) ? 300 : 0;
      var f = [], p = [];
      pages.forEach(function (hay, i) {
        var matched = 0, occ = 0, ws = 0;
        toks.forEach(function (t) { var c = count(hay, t, 5); if (c.n) { matched++; occ += c.n; ws += c.w; } });
        if (!matched) return;
        var score = matched * 1000 + occ * 10 + ws * 3 + (toks.length > 1 && hay.indexOf(phrase) > -1 ? 500 : 0);
        (matched === toks.length ? f : p).push({ n: i + 1, i: i, score: score });
      });
      function pack(list, bucket) {
        if (!list.length) return;
        list.sort(function (a, b) { return b.score - a.score; });
        bucket.push({ k: k, pages: list, rank: list[0].score + tm });
      }
      pack(f, full); pack(p, part);
    });
    var use = full.length ? full : part;
    use.sort(function (a, b) { return b.rank - a.rank; });
    use.forEach(function (g) { total += g.pages.length; g.snip = function (page) { return snippet(g.k.id, page.i, toks); }; });
    return { groups: use, total: total, toks: toks, partial: !full.length && part.length > 0, suggest: use.length ? [] : suggest(toks) };
  };
})();
