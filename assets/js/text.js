/* أدوات نصية مشتركة للبحث (عربي): تطبيع حرفًا بحرف، تقسيم الكلمات، العدّ، ومسافة التحرير للاقتراحات.
   يستعملها بحث الحقائب وبحث الدروس، فلا تتكرر المنطق. */
(function () {
  'use strict';
  var AR = window.AR;
  var MAP = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ة': 'ه', 'ؤ': 'و', 'ئ': 'ي' };
  var NORM_RE = /[أإآٱىةؤئ٠-٩۰-۹]/g;
  function nch(c) {
    if (MAP[c]) return MAP[c];
    var n = c.charCodeAt(0);
    if (n >= 0x660 && n <= 0x669) return String(n - 0x660);
    if (n >= 0x6f0 && n <= 0x6f9) return String(n - 0x6f0);
    return c;
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/[ً-ٰٟـ]/g, '').replace(NORM_RE, nch); }

  function tokens(q) {
    var t = norm(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(function (w) { return w.length >= 5 && w.indexOf('ال') === 0 ? w.slice(2) : w; });
    return t.filter(function (w, i) { return t.indexOf(w) === i; });
  }

  function count(hay, tok, cap) {
    var n = 0, i = -1, bonus = 0;
    while (n < cap && (i = hay.indexOf(tok, i + 1)) > -1) {
      n++;
      var prev = i ? hay.charAt(i - 1) : ' ';
      if (prev === ' ' || /[^\p{L}\p{N}]/u.test(prev) || hay.substr(i - 2, 2) === 'ال') bonus++;
    }
    return { n: n, w: bonus };
  }

  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], cur = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i]; var rowMin = i;
      for (j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1)); if (cur[j] < rowMin) rowMin = cur[j]; }
      if (rowMin > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  AR.text = { norm: norm, tokens: tokens, count: count, lev: lev };
})();
