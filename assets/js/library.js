/* مكتبة المعرفة: البحث (بالعنوان وداخل الحقائب) والتصفية وبطاقات الحقائب */
(function () {
  'use strict';
  var AR = window.AR, h = AR.h;
  var D = AR.kits, kits = D.kits, cats = D.categories;
  var catName = {};
  cats.forEach(function (c) { catName[c.id] = c.title; });
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  var S = { cat: 'all', q: '', sort: 'order', view: AR.store.get('libView', 'grid') };
  var el = {}, mounted = false, pendingOrigin = null, timer, cards = {}, lastSort = null, searchP = null, qToken = 0, warmed = {};

  /* تطبيع عربي للبحث: يتجاهل التشكيل ويوحّد الألف والياء والتاء المربوطة */
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[ً-ٰٟـ]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  }
  kits.forEach(function (k) {
    k._hay = norm([k.title, k.englishTitle, k.description, catName[k.categoryId], k.tags.join(' ')].join(' '));
  });

  function list() {
    var q = norm(S.q.trim());
    var out = kits.filter(function (k) {
      return (S.cat === 'all' || k.categoryId === S.cat) && (!q || k._hay.indexOf(q) > -1);
    });
    if (S.sort === 'title') out.sort(function (a, b) { return a.title.localeCompare(b.title, 'ar'); });
    return out;
  }

  function isContain(k) { return Math.abs(k.coverRatio / (4 / 3) - 1) > 0.15; }

  function card(k, pages, done) {
    var pg = pages[k.id], fin = done[k.id];
    var cover = h('span', { class: 'kit-cover' + (isContain(k) ? ' is-contain' : '') },
      h('img', { src: k.cover, alt: '', loading: 'lazy', decoding: 'async', width: 640, height: Math.round(640 / k.coverRatio) }));
    if (pg > 1 && !fin) cover.append(h('span', { class: 'kit-prog' }, h('i', { style: 'width:' + Math.min(100, Math.round(100 * pg / k.pageCount)) + '%' })));
    var state = fin ? h('span', { class: 'kit-state' }, AR.ico('check'), 'أنهيت الحقيبة')
      : pg > 1 ? h('span', { class: 'kit-state kit-state--page' }, 'وصلت إلى صفحة ' + pg) : null;
    return h('article', { class: 'kit', 'data-id': k.id },
      h('a', { class: 'kit-open', href: '#/library/' + k.id, 'data-id': k.id },
        cover,
        h('h3', { class: 'kit-title' }, k.title, k.tags.map(function (t) { return h('span', { class: 'tag' }, t); })),
        h('p', { class: 'kit-desc' }, k.description)),
      h('div', { class: 'kit-foot' },
        h('span', { class: 'kit-meta' }, h('span', {}, catName[k.categoryId]), state),
        h('a', { class: 'icon-btn', href: k.pdf, onclick: function (e) { e.currentTarget.href = AR.pdfBlobUrl(k); }, download: k.downloadName || '', 'aria-label': 'نزّل PDF: ' + k.title, title: 'نزّل PDF' }, AR.ico('download'))));
  }

  /* البطاقات تُبنى مرة واحدة، والبحث والتصفية يُظهران ويُخفيان فقط (بلا إعادة بناء DOM عند كل حرف) */
  function buildCards() {
    var pages = AR.store.get('pages', {}), done = AR.store.get('done', {});
    kits.forEach(function (k) {
      var n = card(k, pages, done);
      if (cards[k.id]) { cards[k.id].replaceWith(n); }
      cards[k.id] = n;
    });
    lastSort = null;
  }

  function render() {
    var items = list(), want = {};
    items.forEach(function (k) { want[k.id] = true; });
    el.count.textContent = AR.n(items.length, 'kit');
    el.shelf.className = 'shelf' + (S.view === 'list' ? ' is-list' : '');
    if (lastSort !== S.sort || !el.shelf.firstChild || !el.shelf.contains(cards[kits[0].id])) {
      var ordered = kits.slice();
      if (S.sort === 'title') ordered.sort(function (a, b) { return a.title.localeCompare(b.title, 'ar'); });
      el.shelf.replaceChildren.apply(el.shelf, ordered.map(function (k) { return cards[k.id]; }));
      lastSort = S.sort;
    }
    kits.forEach(function (k) { cards[k.id].hidden = !want[k.id]; });
    el.shelf.hidden = !items.length;
    el.count.hidden = !items.length && !!S.q.trim();
    content();
  }

  /* ---------- البحث داخل الحقائب ---------- */
  function loadSearch() { return searchP || (searchP = AR.load('search').catch(function (e) { searchP = null; throw e; })); }

  function content() {
    var q = S.q.trim(), my = ++qToken;
    if (q.length < 2) { el.hits.hidden = true; el.hits.replaceChildren(); el.empty.hidden = !!list().length || !q; return; }
    loadSearch().then(function () {
      if (my !== qToken || !mounted) return;
      var res = AR.find(q, kits);
      paint(res, q);
    }).catch(function () { el.hits.hidden = true; });
  }

  function hitRow(k, g, pg) {
    return h('a', { class: 'hit', href: '#/library/' + k.id + '/' + pg.n, 'data-id': k.id },
      h('span', { class: 'hit-pg nums' }, 'صفحة ' + pg.n),
      h('span', { class: 'hit-text', dir: 'auto' }, g.snip(pg)));
  }

  function paint(res, q) {
    var titleN = list().length;
    el.empty.hidden = !!(titleN || res.total);
    if (!res.total) {
      el.hits.replaceChildren(); el.hits.hidden = true;
      if (!titleN) {
        el.emptyBody.replaceChildren(
          h('strong', {}, 'لا توجد نتيجة لـ «' + q + '»'),
          h('p', {}, res.suggest.length ? 'هل تقصد: ' : 'جرّب كلمة أقصر أو اسم المنتج فقط.'),
          res.suggest.length ? h('div', { class: 'suggest' }, res.suggest.map(function (w) {
            return h('button', { class: 'chip', type: 'button', onclick: function () { el.input.value = w; S.q = w; render(); } }, w);
          })) : null,
          h('button', { class: 'btn', type: 'button', onclick: function () { S.q = ''; el.input.value = ''; setCat('all'); } }, 'كل الأقسام'));
      }
      return;
    }
    var shown = 6, groups = res.groups;
    var head = h('div', { class: 'hits-head' },
      h('h2', {}, 'من داخل الحقائب'),
      h('p', {}, (res.partial ? 'لا توجد صفحة فيها كل الكلمات، وهذه أقرب النتائج: ' : '') + AR.n(res.total, 'hit') + ' في ' + AR.n(groups.length, 'kit', true)));
    var wrap = h('div', { class: 'hits-list' });
    function more(from) {
      groups.slice(from, from + shown).forEach(function (g) {
        var k = g.k, rows = g.pages.slice(0, 3), rest = g.pages.slice(3), box = h('div', { class: 'hit-rows' }, rows.map(function (pg) { return hitRow(k, g, pg); }));
        var sec = h('section', { class: 'hitk' },
          h('header', {}, h('span', { class: 'hitk-cover' + (isContain(k) ? ' is-contain' : '') }, h('img', { src: k.cover, alt: '', loading: 'lazy', decoding: 'async', width: 96, height: 72 })),
            h('div', {}, h('h3', {}, k.title), h('p', {}, AR.n(g.pages.length, 'page')))),
          box);
        if (rest.length) sec.append(h('button', { class: 'hit-more', type: 'button', onclick: function (e) { rest.forEach(function (pg) { box.append(hitRow(k, g, pg)); }); e.currentTarget.remove(); } }, 'عرض ' + rest.length + ' من الصفحات الأخرى'));
        wrap.append(sec);
      });
      if (from + shown < groups.length) {
        var b = h('button', { class: 'btn', type: 'button', onclick: function () { b.remove(); more(from + shown); } }, 'عرض حقائب أخرى (' + (groups.length - from - shown) + ')');
        wrap.append(b);
      }
    }
    more(0);
    el.hits.replaceChildren(head, wrap); el.hits.hidden = false;
  }

  /* ---------- الأقسام: صف واحد قابل للتمرير ---------- */
  function edges() {
    var c = el.cats, max = c.scrollWidth - c.clientWidth, x = Math.abs(c.scrollLeft);
    c.classList.toggle('fade-start', max > 2 && x > 2);          /* مزيد في جهة البداية (يمين) */
    c.classList.toggle('fade-end', max > 2 && x < max - 2);       /* مزيد في جهة النهاية (يسار) */
  }
  function chipsBehavior() {
    var c = el.cats, drag = null;
    c.addEventListener('scroll', function () { requestAnimationFrame(edges); }, { passive: true });
    window.addEventListener('resize', edges);
    /* عجلة الفأرة العمودية تحرّك الصف أفقيًا */
    c.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || c.scrollWidth <= c.clientWidth) return;
      e.preventDefault(); c.scrollBy({ left: -e.deltaY });
    }, { passive: false });
    /* سحب بالفأرة */
    c.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { x: e.clientX, l: c.scrollLeft, moved: false };
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (Math.abs(dx) > 5) { drag.moved = true; c.classList.add('is-drag'); }
      if (drag.moved) c.scrollLeft = drag.l + dx;
    });
    window.addEventListener('pointerup', function () { if (!drag) return; var moved = drag.moved; drag = null; c.classList.remove('is-drag'); if (moved) c.dataset.dragged = '1'; setTimeout(function () { delete c.dataset.dragged; }, 0); });
    c.addEventListener('click', function (e) { if (c.dataset.dragged) { e.preventDefault(); e.stopPropagation(); } }, true);
    /* أسهم لوحة المفاتيح تتنقل بين الأقسام */
    c.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0; if (!d) return;
      var chips = [].slice.call(c.querySelectorAll('.chip')), i = chips.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      var n = chips[clampN(i + d, 0, chips.length - 1)]; n.focus({ preventScroll: true }); n.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
    });
  }
  function reduceMotion() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function clampN(n, a, b) { return Math.max(a, Math.min(b, n)); }

  function setCat(id) {
    S.cat = id;
    el.cats.querySelectorAll('.chip').forEach(function (c) {
      var on = c.dataset.cat === id; c.setAttribute('aria-pressed', on);
      if (on) c.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduce.matches ? 'auto' : 'smooth' });
    });
    render();
  }

  function setView(v) {
    S.view = v; AR.store.set('libView', v);
    el.seg.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.view === v); });
    render();
  }

  function parseParam(param) {
    var a = String(param || '').split('/');
    return { id: a[0], page: parseInt(a[1], 10) || 0 };
  }

  /* بدء جلب رأس ملف المعاينات (أول ~4 صفحات) بالتوازي مع تحميل القارئ، فلا ننتظر الأول لنبدأ الثاني */
  function headStart(k) {
    if (AR.packBytes || location.protocol === 'file:' || (AR.head && AR.head[k.id])) return;
    AR.head = AR.head || {};
    var f = 'content/kits/' + k.id.replace('kit-', '') + '.pages', END = 49151;
    AR.head[k.id] = fetch(AR.url(f), { headers: { Range: 'bytes=0-' + END } })
      .then(function (r) { if (r.status !== 206) throw 0; return r.arrayBuffer(); })
      .catch(function () { delete AR.head[k.id]; return null; });
  }

  function openReader(param) {
    var p = parseParam(param);
    var k = kits.filter(function (x) { return x.id === p.id; })[0];
    if (!k) { location.replace('#/library'); return; }
    if (!p.page) headStart(k);
    var origin = pendingOrigin; pendingOrigin = null;
    AR.load('reader').then(function () { AR.reader.open(k, { origin: origin, page: p.page }); })
      .catch(function () { AR.toast('تعذّر فتح القارئ، أعد المحاولة'); });
  }

  /* تسخين القارئ قبل الضغط: عند مرور المؤشر أو لمس الكرت نحمّل القارئ وأول معاينات الحقيبة */
  function warm(e) {
    var a = e.target.closest && e.target.closest('.kit-open,.hit'); if (!a) return;
    var id = a.dataset.id; if (!id || warmed[id]) return; warmed[id] = true;
    var k = kits.filter(function (x) { return x.id === id; })[0];
    headStart(k);
    AR.load('reader').then(function () { AR.reader.prefetch(k); }).catch(function () { warmed[id] = false; });
  }

  AR.views.library = {
    mount: function (root, param) {
      var head = h('header', { class: 'page-head' }, h('h1', {}, 'مكتبة المعرفة'), h('p', {}, 'الحقائب التدريبية لكل منتج'));
      el.input = h('input', { type: 'search', placeholder: 'ابحث باسم الحقيبة أو داخل محتواها', autocomplete: 'off', 'aria-label': 'ابحث في الحقائب وفي محتواها',
        onfocus: function () { loadSearch().catch(function () {}); },
        oninput: function (e) { clearTimeout(timer); timer = setTimeout(function () { S.q = e.target.value; render(); }, 150); } });
      el.input.value = S.q;
      var sort = h('select', { 'aria-label': 'الترتيب', onchange: function (e) { S.sort = e.target.value; render(); } },
        h('option', { value: 'order' }, 'الترتيب الافتراضي'), h('option', { value: 'title' }, 'الاسم'));
      sort.value = S.sort;
      el.seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'طريقة العرض' },
        h('button', { type: 'button', 'data-view': 'grid', 'aria-pressed': S.view === 'grid', onclick: function () { setView('grid'); } }, AR.ico('grid'), 'بطاقات'),
        h('button', { type: 'button', 'data-view': 'list', 'aria-pressed': S.view === 'list', onclick: function () { setView('list'); } }, AR.ico('list'), 'قائمة'));
      var tools = h('div', { class: 'lib-tools' },
        h('label', { class: 'field field--search' }, AR.ico('search'), el.input),
        h('label', { class: 'field field--sort' }, sort),
        el.seg);
      el.cats = h('div', { class: 'chips cats', role: 'group', 'aria-label': 'الأقسام' },
        [{ id: 'all', title: 'كل الأقسام', n: kits.length }].concat(cats.map(function (c) {
          return { id: c.id, title: c.title, n: kits.filter(function (k) { return k.categoryId === c.id; }).length };
        })).map(function (c) {
          return h('button', { class: 'chip', type: 'button', 'data-cat': c.id, 'aria-pressed': c.id === S.cat, onclick: function () { setCat(c.id); } },
            c.title, h('small', { class: 'nums' }, c.n));
        }));
      el.catsWrap = h('div', { class: 'cats-wrap' }, el.cats);
      el.count = h('p', { class: 'lib-count', 'aria-live': 'polite' });
      el.shelf = h('div', { class: 'shelf' });
      el.hits = h('section', { class: 'hits', 'aria-label': 'نتائج البحث داخل الحقائب', hidden: true });
      el.emptyBody = h('div', { class: 'empty-body' });
      el.empty = h('div', { class: 'empty', hidden: true }, AR.ico('search'), el.emptyBody);
      buildCards();
      root.append(head, tools, el.catsWrap, el.count, el.shelf, el.hits, el.empty);
      chipsBehavior();
      /* نحفظ مستطيل الغلاف لحظة الضغط ليتمدد منه القارئ */
      root.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('.kit-open');
        if (a) { var c = a.querySelector('.kit-cover').getBoundingClientRect(); pendingOrigin = { rect: c, contain: a.querySelector('.is-contain') != null, src: a.querySelector('img').currentSrc || a.querySelector('img').src }; }
      }, true);
      root.addEventListener('pointerover', warm, { passive: true });
      root.addEventListener('touchstart', warm, { passive: true });
      root.addEventListener('focusin', warm);
      mounted = true; render();
      /* عند أول لمسة أو حركة أو تمرير نجهّز ملفات القارئ (نحو 30KB)، فيفتح أول ضغط فورًا دون أن تثقل التحميل الأول */
      var intent = function () { ['pointermove', 'pointerdown', 'touchstart', 'scroll', 'keydown'].forEach(function (t) { window.removeEventListener(t, intent, true); }); if (mounted) AR.load('reader').catch(function () {}); };
      ['pointermove', 'pointerdown', 'touchstart', 'scroll', 'keydown'].forEach(function (t) { window.addEventListener(t, intent, { capture: true, passive: true, once: true }); });
      requestAnimationFrame(function () { edges(); var on = el.cats.querySelector('[aria-pressed=true]'); if (on && S.cat !== 'all') on.scrollIntoView({ inline: 'center', block: 'nearest' }); });
      if (param) openReader(param);
    },
    update: function (param) {
      if (!mounted) return;
      if (param) openReader(param);
      else if (AR.reader) AR.reader.close();
    },
    unmount: function () {
      mounted = false; qToken++;
      if (AR.reader) AR.reader.close(true);
    }
  };

  /* يستدعيها القارئ لتحديث تقدّم البطاقات عند الإغلاق */
  AR.libraryRefresh = function () { if (mounted) { buildCards(); render(); } };
})();
