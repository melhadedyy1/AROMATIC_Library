/* القارئ: معاينات جاهزة تظهر فورًا + pdf.js يُحمَّل عند الحاجة فقط (تكبير أو شاشة عالية الكثافة)
   - المقاسات والمعاينات من data/pages.js وملف .pages لكل حقيبة (يولّدها tools/build_pages.py)، فلا يُفتح الـPDF لمعرفة المقاسات.
   - المعاينات تُجلب بطلبات Range صغيرة (4 صفحات للطلب)، ولا يُفتح الـPDF الكامل إلا حين تحتاج صفحة ظاهرة دقة أعلى.
   - رسم pdf.js: صفحة واحدة في الوقت، للصفحات الظاهرة فقط وبعد توقف التمرير، وبحد أقصى 3 canvas حية. */
(function () {
  'use strict';
  var AR = window.AR, h = AR.h;
  var MAX_CANVAS = 3, CHUNK = 4, ZOOMS = [0.75, 1, 1.25, 1.5, 2];
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var R = null;            /* الجلسة الحالية */
  var PV = {};             /* ذاكرة المعاينات لكل حقيبة طوال الجلسة: لا تُجلب مرتين */

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  function savePage(k, n) {
    var pages = AR.store.get('pages', {});
    if (n > (pages[k.id] || 0)) { pages[k.id] = n; AR.store.set('pages', pages); }
    AR.store.set('last', { id: k.id, page: n });
    if (n >= k.pageCount) {
      var done = AR.store.get('done', {});
      if (!done[k.id]) { done[k.id] = true; AR.store.set('done', done); AR.toast('أنهيت «' + k.title + '»'); }
    }
  }

  /* ---------- المعاينات ---------- */
  function previews(k) {
    var info = (AR.pages || {})[k.id];
    if (!info) return null;
    if (PV[k.id]) return PV[k.id];
    var o = info.o, n = o.length - 1, urls = [], pend = {};
    function slice(buf, base, from, to) {
      for (var i = from; i < to; i++) if (!urls[i]) urls[i] = URL.createObjectURL(new Blob([buf.slice(o[i] - base, o[i + 1] - base)], { type: 'image/webp' }));
    }
    function fetchRange(from, to) {
      return fetch(AR.url(info.f), { headers: { Range: 'bytes=' + o[from] + '-' + (o[to] - 1) } }).then(function (r) {
        if (!r.ok) throw new Error('pages ' + r.status);
        return r.arrayBuffer().then(function (buf) { if (r.status === 206) slice(buf, o[from], from, to); else slice(buf, 0, 0, n); });
      });
    }
    function chunk(a) {
      var b = Math.min(n, a + CHUNK), key = a;
      if (pend[key]) return pend[key];
      var p;
      if (AR.packBytes) {
        p = Promise.resolve().then(function () { var u = AR.packBytes(k); slice(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength), 0, 0, n); });
      } else {
        p = headDone().then(function () {
          var from = a; while (from < b && urls[from]) from++;
          if (from >= b) return;
          return fetchRange(from, b);
        });
      }
      p.catch(function () { delete pend[key]; });
      return pend[key] = p;
    }
    /* رأس الملف الذي بدأ جلبه مع تحميل القارئ: يغطي عادةً الصفحة الأولى (وربما الثانية) فتظهر فوراً */
    var headP = null;
    function headDone() {
      if (headP) return headP;
      var hp = AR.head && AR.head[k.id];
      return headP = (hp ? hp.then(function (buf) {
        if (!buf) return;
        for (var i = 0; i < n && o[i + 1] <= buf.byteLength; i++) slice(buf, 0, i, i + 1);
      }) : Promise.resolve()).catch(function () {});
    }
    function getPage(i) {
      if (urls[i]) return Promise.resolve(urls[i]);
      if (i < CHUNK && !AR.packBytes && AR.head && AR.head[k.id]) {
        return headDone().then(function () {
          if (urls[i]) { chunk(0).catch(function () {}); return urls[i]; }
          /* الرأس لم يغطِّ الصفحة: نجلبها وحدها أولاً ثم نكمل بقية الدفعة في الخلفية */
          return fetchRange(i, i + 1).then(function () { chunk(i - (i % CHUNK)).catch(function () {}); return urls[i]; });
        });
      }
      return chunk(i - (i % CHUNK)).then(function () { return urls[i]; });
    }
    var api = {
      info: info, n: n,
      get: getPage,
      has: function (i) { return !!urls[i]; }
    };
    return PV[k.id] = api;
  }

  /* من ملف محلي (file://) لا يمكن جلب المعاينات؛ النسخة المضمَّنة تقدّم AR.packBytes */
  function direct() { return location.protocol === 'file:' && !AR.packBytes; }

  function build(k) {
    var s = { k: k, zoom: 1, page: 1, pages: [], rendered: [], doc: null, docP: null, token: 0, io: null, vis: null, raf: 0, settleT: 0, queue: [], pumping: false, lastFocus: document.activeElement };
    var el = s.el = {};
    el.close = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'أغلق القارئ', onclick: function () { location.hash = '#/library'; } }, AR.ico('close'));
    el.input = h('input', { type: 'number', min: 1, max: k.pageCount, value: 1, inputmode: 'numeric', 'aria-label': 'رقم الصفحة',
      onchange: function (e) { go(parseInt(e.target.value, 10) || s.page); } });
    el.zoomLabel = h('span', { class: 'rd-zoom nums', 'aria-live': 'polite' }, '100%');
    el.fit = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'ملاءمة العرض', title: 'ملاءمة العرض', onclick: function () { setZoom(1); } }, AR.ico('fit'));
    el.zin = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'تكبير', title: 'تكبير', onclick: function () { stepZoom(1); } }, AR.ico('plus'));
    el.zout = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'تصغير', title: 'تصغير', onclick: function () { stepZoom(-1); } }, AR.ico('minus'));
    el.prog = h('i');
    el.view = h('div', { class: 'rd-view', tabindex: '-1', role: 'document', 'aria-label': k.title });
    el.pages = h('div', { class: 'rd-pages' });
    el.view.append(el.pages);
    el.statusText = h('p', {}, 'نجهّز الحقيبة…');
    el.meter = h('i');
    el.status = h('div', { class: 'rd-status', role: 'status' }, el.statusText, h('div', { class: 'rd-meter' }, el.meter));
    el.status.hidden = true;
    el.view.append(el.status);
    el.prev = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'الصفحة السابقة', onclick: function () { go(s.page - 1); } }, AR.ico('prev'));
    el.next = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'الصفحة التالية', onclick: function () { go(s.page + 1); } }, AR.ico('next'));
    el.dprev = h('button', { class: 'icon-btn rd-nav', type: 'button', 'aria-label': 'الصفحة السابقة', title: 'السابقة', onclick: function () { go(s.page - 1); } }, AR.ico('prev'));
    el.dnext = h('button', { class: 'icon-btn rd-nav', type: 'button', 'aria-label': 'الصفحة التالية', title: 'التالية', onclick: function () { go(s.page + 1); } }, AR.ico('next'));
    el.footCount = h('span', { class: 'nums' }, 'صفحة 1 من ' + k.pageCount);
    el.bar = h('header', { class: 'rd-bar' },
      el.close,
      h('h2', { class: 'rd-title' }, k.title),
      h('div', { class: 'rd-group' },
        el.dprev, el.dnext,
        h('label', { class: 'rd-page-field' }, 'صفحة', el.input, h('span', { class: 'nums' }, 'من ' + k.pageCount)),
        h('span', { class: 'rd-sep' }),
        h('span', { class: 'rd-group rd-zoomset' }, el.zout, el.zoomLabel, el.zin, el.fit),
        h('span', { class: 'rd-sep' }),
        h('a', { class: 'icon-btn', href: k.pdf, onclick: function (e) { e.currentTarget.href = AR.pdfBlobUrl(k); }, download: k.downloadName || '', 'aria-label': 'نزّل PDF', title: 'نزّل PDF' }, AR.ico('download'))),
      h('div', { class: 'rd-prog' }, el.prog));
    el.foot = h('footer', { class: 'rd-foot' }, el.prev, el.footCount, el.next);
    el.root = h('div', { class: 'rd', role: 'dialog', 'aria-modal': 'true', 'aria-label': k.title }, el.bar, el.view, el.foot);
    return s;
  }

  function setStatus(s, text, pct) {
    s.el.status.hidden = false;
    s.el.statusText.textContent = text;
    if (pct != null) s.el.meter.style.width = pct + '%';
  }

  function updateNav(s) {
    var k = s.k;
    s.el.input.value = s.page;
    s.el.footCount.textContent = 'صفحة ' + s.page + ' من ' + k.pageCount;
    s.el.prev.disabled = s.el.dprev.disabled = s.page <= 1; s.el.next.disabled = s.el.dnext.disabled = s.page >= k.pageCount;
    s.el.prog.style.width = Math.round(100 * s.page / k.pageCount) + '%';
  }

  function go(n) {
    if (!R) return;
    n = clamp(n, 1, R.k.pageCount);
    var p = R.pages[n - 1];
    if (p) {
      var top = p.node.offsetTop - 24, far = Math.abs(top - R.el.view.scrollTop) > R.el.view.clientHeight * 3;
      R.el.view.scrollTo({ top: top, behavior: reduce.matches || far ? 'auto' : 'smooth' });
    }
    if (R.frame) return;
    setPage(R, n);
  }

  function setPage(s, n) {
    if (n === s.page) return;
    s.page = n; updateNav(s); savePage(s.k, n);
  }

  function onScroll(s) {
    clearTimeout(s.settleT); s.settleT = setTimeout(function () { settle(s); }, 170);
    if (s.raf) return;
    s.raf = requestAnimationFrame(function () {
      s.raf = 0;
      var v = s.el.view, mid = v.scrollTop + v.clientHeight * 0.35, best = 1;
      for (var i = 0; i < s.pages.length; i++) { if (s.pages[i].node.offsetTop <= mid) best = i + 1; else break; }
      setPage(s, best);
    });
  }

  function baseWidth(s) {
    var w = s.el.view.clientWidth - (window.innerWidth <= 959 ? 16 : 32);
    return clamp(w, 280, 980);
  }

  function layout(s) {
    var w = Math.round(baseWidth(s) * s.zoom);
    s.pages.forEach(function (p) {
      p.node.style.width = w + 'px';
      p.node.style.height = Math.round(w * p.h / p.w) + 'px';
    });
  }

  /* ---------- pdf.js: يُفتح عند أول حاجة فقط ---------- */
  function ensureDoc(s) {
    if (s.docP) return s.docP;
    var k = s.k;
    s.docP = AR.load('pdfjs').then(function () {
      var lib = window.pdfjsLib;
      lib.GlobalWorkerOptions.workerSrc = (window.AR_INLINE && window.AR_INLINE['assets/js/vendor/pdf.worker.min.js']) ? URL.createObjectURL(new Blob([window.AR_INLINE['assets/js/vendor/pdf.worker.min.js']], { type: 'text/javascript' })) : AR.url('assets/js/vendor/pdf.worker.min.js');
      var task = lib.getDocument(AR.pdfBytes ? { data: AR.pdfBytes(k) } : { url: AR.url(k.pdf) });
      s.task = task;
      return task.promise;
    }).then(function (doc) {
      if (R !== s) { doc.destroy(); throw new Error('closed'); }
      return s.doc = doc;
    });
    return s.docP;
  }

  function dpr() { return Math.min(window.devicePixelRatio || 1, 2); }
  function cssWidth(s, p) { return parseFloat(p.node.style.width) || baseWidth(s); }

  /* هل تحتاج الصفحة رسمًا عالي الدقة؟ فقط إن كانت المعاينة أقل من المطلوب للشاشة، أو لا توجد معاينة */
  function needHi(s, p) {
    if (!s.pv || p.previewFailed) return true;
    return cssWidth(s, p) * dpr() > s.pv.info.w * 1.08;
  }

  function scaleFor(s, p) {
    var want = dpr() * cssWidth(s, p) / p.w;
    return Math.min(want, 2400 / p.w, Math.sqrt(4.5e6 / (p.w * p.h)));
  }

  function evict(s, keep) {
    while (s.rendered.length > MAX_CANVAS) {
      var p = s.rendered.shift();
      if (p === keep) { s.rendered.push(p); if (s.rendered.length <= 1) break; continue; }
      p.dropHi();
    }
  }

  function makePage(s, i, size) {
    var node = h('div', { class: 'rd-page', 'data-n': i + 1 });
    var p = { i: i, node: node, w: size.w, h: size.h, canvas: null, busy: false, task: null, scale: 0, img: null, near: false, previewTried: false, previewFailed: false };

    p.showPreview = function () {
      if (!s.pv || p.img) return;
      p.previewTried = true;
      s.pv.get(i).then(function (url) {
        if (R !== s || !p.near || p.img || !url) return;
        var old = node.querySelector('img');
        var img = h('img', { class: 'rd-prev', src: url, alt: '', decoding: 'async' });
        var done = function () { img.classList.add('is-on'); if (old && old !== img) setTimeout(function () { old.remove(); }, 200); };
        if (img.decode) img.decode().then(done, done); else img.onload = done;
        node.prepend(img); p.img = img;
      }).catch(function () {
        p.previewFailed = true;
        if (location.protocol === 'file:' && !s.frame && !AR.packBytes) fallback(s, 'تعمل الحقيبة هنا بقارئ المتصفح لأنك تفتح الملف مباشرة. على الاستضافة ستظهر بقارئ المنصة.');
        else settle(s);
      });
    };
    p.hidePreview = function () { if (p.img) { p.img.remove(); p.img = null; } };

    p.drawHi = function () {
      if (p.busy) return Promise.resolve();
      var scale = scaleFor(s, p);
      if (p.canvas && Math.abs(p.scale - scale) < 0.02) { touch(); return Promise.resolve(); }
      p.busy = true;
      var token = s.token;
      return ensureDoc(s).then(function (doc) {
        if (token !== s.token || R !== s || !s.vis.has(p)) { p.busy = false; return; }
        return doc.getPage(i + 1).then(function (page) {
          if (token !== s.token || R !== s) { p.busy = false; return; }
          var vp1 = page.getViewport({ scale: 1 });
          if (Math.abs(vp1.width / vp1.height - p.w / p.h) > 0.01) { p.w = vp1.width; p.h = vp1.height; layout(s); scale = scaleFor(s, p); }
          var vp = page.getViewport({ scale: scale });
          var c = document.createElement('canvas');
          c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
          p.task = page.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp });
          return p.task.promise.then(function () {
            p.busy = false; p.task = null;
            if (token !== s.token || R !== s || !p.near) { c.width = 0; return; }
            if (p.canvas) { p.canvas.width = 0; p.canvas.remove(); }
            p.canvas = c; p.scale = scale; node.append(c);
            requestAnimationFrame(function () { c.classList.add('is-on'); });
            touch();
            if (!s.pv) { var im = node.querySelector('img'); if (im) setTimeout(function () { im.remove(); }, 250); s.el.status.hidden = true; }
            page.cleanup();
          });
        });
      }).catch(function (e) {
        p.busy = false;
        if (e && (e.name === 'RenderingCancelledException' || e.message === 'closed')) return;
        console.warn(e);
        if (!s.pv && !s.frame) fallback(s, 'تعذّر تشغيل قارئ المنصة، فنعرض الحقيبة بقارئ المتصفح.');
      });
    };
    function touch() {
      var ix = s.rendered.indexOf(p); if (ix > -1) s.rendered.splice(ix, 1);
      s.rendered.push(p); evict(s, p);
    }
    p.dropHi = function () {
      if (p.task) { try { p.task.cancel(); } catch (e) { /* انتهى */ } p.task = null; }
      p.busy = false;
      var ix = s.rendered.indexOf(p); if (ix > -1) s.rendered.splice(ix, 1);
      if (p.canvas) { p.canvas.width = 0; p.canvas.remove(); p.canvas = null; p.scale = 0; }
    };
    return p;
  }

  /* طابور رسم pdf.js: صفحة واحدة في الوقت، الأقرب إلى منتصف الشاشة أولًا */
  function settle(s) {
    if (R !== s || s.frame) return;
    var v = s.el.view, mid = v.scrollTop + v.clientHeight / 2;
    var list = [];
    s.vis.forEach(function (p) {
      if (!needHi(s, p)) return;
      if (p.canvas && Math.abs(p.scale - scaleFor(s, p)) < 0.02) return;
      list.push(p);
    });
    list.sort(function (a, b) { return Math.abs(a.node.offsetTop + a.node.offsetHeight / 2 - mid) - Math.abs(b.node.offsetTop + b.node.offsetHeight / 2 - mid); });
    s.queue = list;
    pump(s);
  }
  function pump(s) {
    if (s.pumping || R !== s) return;
    var p = s.queue.shift();
    if (!p) return;
    if (!s.vis.has(p)) { pump(s); return; }
    s.pumping = true;
    p.drawHi().then(function () { s.pumping = false; pump(s); });
  }

  function observe(s) {
    s.vis = new Set();
    /* قريبة: تُعرض معاينتها. بعيدة: تُفرَّغ من الذاكرة */
    s.io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var p = s.pages[+en.target.dataset.n - 1];
        p.near = en.isIntersecting;
        if (p.near) p.showPreview(); else { p.hidePreview(); p.dropHi(); }
      });
    }, { root: s.el.view, rootMargin: '150% 0px' });
    s.io2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var p = s.pages[+en.target.dataset.n - 1];
        if (en.isIntersecting) s.vis.add(p); else s.vis.delete(p);
      });
      clearTimeout(s.settleT); s.settleT = setTimeout(function () { settle(s); }, s.firstSettle ? 170 : 0);
      s.firstSettle = true;
    }, { root: s.el.view, rootMargin: '0px' });
    s.pages.forEach(function (p) { s.io.observe(p.node); s.io2.observe(p.node); });
  }

  function setZoom(z) {
    var s = R; if (!s || s.frame) return;
    z = clamp(z, ZOOMS[0], ZOOMS[ZOOMS.length - 1]);
    if (z === s.zoom) return;
    var keep = s.page;
    s.zoom = z; s.token++;
    s.rendered.slice().forEach(function (p) { p.dropHi(); }); s.rendered = [];
    layout(s);
    s.el.zoomLabel.textContent = Math.round(z * 100) + '%';
    s.el.zout.disabled = z <= ZOOMS[0]; s.el.zin.disabled = z >= ZOOMS[ZOOMS.length - 1];
    s.el.view.scrollTop = s.pages[keep - 1].node.offsetTop - 24;
    /* أعد المراقبة لتُحسب الصفحات الظاهرة بالمقاس الجديد */
    s.io.disconnect(); s.io2.disconnect(); s.vis.clear();
    s.pages.forEach(function (p) { s.io.observe(p.node); s.io2.observe(p.node); });
  }
  function stepZoom(d) {
    var i = ZOOMS.indexOf(R.zoom); if (i < 0) i = 1;
    setZoom(ZOOMS[clamp(i + d, 0, ZOOMS.length - 1)]);
  }

  function fallback(s, why) {
    if (s.frame) return;
    s.frame = true;
    s.el.view.replaceChildren();
    s.el.view.style.padding = '0';
    s.el.view.style.overflow = 'hidden';
    var note = h('div', { class: 'rd-note' }, why);
    s.el.view.style.display = 'grid'; s.el.view.style.gridTemplateRows = 'auto minmax(0,1fr)';
    s.el.view.append(note, h('iframe', { class: 'rd-frame', src: AR.pdfBlobUrl(s.k), title: s.k.title }));
    s.el.input.disabled = true;
    s.el.root.querySelectorAll('.rd-zoomset button,.rd-nav,.rd-foot .icon-btn').forEach(function (b) { b.disabled = true; });
  }

  function mountPages(s, sizes, startPage, fromLink) {
    var k = s.k, first = s.origin && s.origin.src;
    k.pageCount = sizes.length;
    s.pages = sizes.map(function (z, i) {
      var p = makePage(s, i, z);
      if (i === 0 && first) p.node.append(h('img', { src: first, alt: '' }));
      return p;
    });
    s.el.pages.replaceChildren.apply(s.el.pages, s.pages.map(function (p) { return p.node; }));
    layout(s); observe(s);
    s.el.status.hidden = true;
    s.el.input.max = sizes.length;
    var saved = AR.store.get('last', null);
    var start = startPage || (saved && saved.id === k.id && saved.page > 1 && saved.page < sizes.length ? saved.page : 1);
    start = clamp(start, 1, sizes.length);
    s.page = 0; updateNav(s);
    if (start > 1) { s.el.view.scrollTop = s.pages[start - 1].node.offsetTop - 24; setPage(s, start); if (fromLink) AR.toast('فتحنا صفحة ' + start + ' من نتائج بحثك'); }
    else { s.page = 1; updateNav(s); savePage(k, 1); }
    s.el.view.addEventListener('scroll', function () { onScroll(s); }, { passive: true });
    s.el.zout.disabled = false;
  }

  function start(s, startPage) {
    var k = s.k, pv = s.pv = direct() ? null : previews(k);
    if (pv) {
      /* مقاسات المعاينات معروفة: ابنِ الصفحات فورًا بلا فتح PDF */
      mountPages(s, pv.info.s.map(function (z) { return { w: z[0], h: z[1] }; }), startPage, !!startPage);
      return;
    }
    if (location.protocol === 'file:' && !AR.pdfBytes) {
      fallback(s, 'تعمل الحقيبة هنا بقارئ المتصفح لأنك تفتح الملف مباشرة. على الاستضافة ستظهر بقارئ المنصة.');
      return;
    }
    /* بلا معاينات (حقيبة جديدة لم تُولَّد لها): نفتح الـPDF لقراءة مقاس الصفحة الأولى ونفترض تساوي المقاسات */
    setStatus(s, 'نجهّز «' + k.title + '»…', 0);
    ensureDoc(s).then(function (doc) {
      if (R !== s) return;
      return doc.getPage(1).then(function (pg) {
        var v = pg.getViewport({ scale: 1 }), sizes = [];
        for (var i = 0; i < doc.numPages; i++) sizes.push({ w: v.width, h: v.height });
        mountPages(s, sizes, startPage, !!startPage);
      });
    }).catch(function (e) {
      if (R !== s || (e && e.message === 'closed')) return;
      console.warn(e);
      fallback(s, 'تعذّر تشغيل قارئ المنصة، فنعرض الحقيبة بقارئ المتصفح.');
    });
  }

  function onKey(e) {
    if (!R) return;
    var t = e.target;
    if (e.key === 'Escape') { e.preventDefault(); location.hash = '#/library'; return; }
    if (e.key === 'Tab') {
      var f = [].filter.call(R.el.root.querySelectorAll('a[href],button:not(:disabled),input:not(:disabled),[tabindex="-1"].rd-view'), function (n) { return n.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (t === first || t === R.el.view)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && t === last) { e.preventDefault(); first.focus(); }
      return;
    }
    if (R.frame || (t && t.tagName === 'INPUT')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(R.page + 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(R.page - 1); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); stepZoom(1); }
    else if (e.key === '-') { e.preventDefault(); stepZoom(-1); }
    else if (e.key === '0') { e.preventDefault(); setZoom(1); }
    else if (e.key === 'Home') { e.preventDefault(); go(1); }
    else if (e.key === 'End') { e.preventDefault(); go(R.k.pageCount); }
  }

  function reveal(s, origin) {
    var root = s.el.root;
    if (reduce.matches || !root.animate) return;
    if (origin && origin.rect && origin.rect.width) {
      var r = origin.rect, W = window.innerWidth, H = window.innerHeight;
      var from = 'inset(' + Math.max(0, r.top) + 'px ' + Math.max(0, W - r.right) + 'px ' + Math.max(0, H - r.bottom) + 'px ' + Math.max(0, r.left) + 'px round 12px)';
      root.animate([{ clipPath: from }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
    } else {
      root.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  }

  function teardown(s) {
    s.token++;
    clearTimeout(s.settleT); s.queue = [];
    if (s.io) s.io.disconnect();
    if (s.io2) s.io2.disconnect();
    s.pages.forEach(function (p) { p.dropHi(); p.hidePreview(); });
    if (s.task) { try { s.task.destroy(); } catch (e) { /* انتهى */ } }
    if (s.doc) { try { s.doc.destroy(); } catch (e) { /* انتهى */ } }
    s.el.root.remove();
    document.documentElement.classList.remove('rd-lock');
    document.removeEventListener('keydown', onKey);
  }

  function restoreFocus(s) {
    var a = document.querySelector('.kit-open[data-id="' + s.k.id + '"]') || s.lastFocus;
    if (a && a.focus) a.focus({ preventScroll: true });
  }

  AR.reader = {
    /* opts: { origin: مستطيل الغلاف للحركة, page: صفحة البدء (من نتيجة بحث) } */
    open: function (k, opts) {
      opts = opts || {};
      if (R && R.k.id === k.id) { if (opts.page && !R.frame) { go(opts.page); AR.toast('فتحنا صفحة ' + clamp(opts.page, 1, k.pageCount) + ' من نتائج بحثك'); } return; }
      if (R) { teardown(R); R = null; }
      var s = build(k); R = s;
      s.origin = opts.origin;
      document.body.append(s.el.root);
      document.documentElement.classList.add('rd-lock');
      document.addEventListener('keydown', onKey);
      s.el.view.focus({ preventScroll: true });
      start(s, opts.page);
      reveal(s, s.origin);
    },
    /* تسخين: عند تمرير المؤشر أو لمس الكرت نجلب أول معاينات الحقيبة قبل الضغط */
    prefetch: function (k) { var pv = direct() ? null : previews(k); if (pv && !pv.has(0)) pv.get(0).catch(function () {}); },
    close: function (instant) {
      var s = R; if (!s) return;
      R = null;
      var done = function () { teardown(s); if (AR.libraryRefresh) AR.libraryRefresh(); if (!instant) restoreFocus(s); };
      var a = document.querySelector('.kit-open[data-id="' + s.k.id + '"] .kit-cover');
      var root = s.el.root;
      if (instant || reduce.matches || !root.animate) { done(); return; }
      var to;
      if (a) {
        var r = a.getBoundingClientRect();
        if (r.bottom > 0 && r.top < window.innerHeight) {
          var W = window.innerWidth, H = window.innerHeight;
          to = 'inset(' + r.top + 'px ' + Math.max(0, W - r.right) + 'px ' + Math.max(0, H - r.bottom) + 'px ' + r.left + 'px round 12px)';
        }
      }
      var kf = to ? [{ clipPath: 'inset(0px round 0px)' }, { clipPath: to }] : [{ opacity: 1 }, { opacity: 0 }];
      var anim = root.animate(kf, { duration: 260, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' });
      anim.onfinish = done; anim.oncancel = done;
    }
  };
})();
