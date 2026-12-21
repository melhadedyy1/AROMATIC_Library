/* استوديو التعلّم: الدروس المرئية + أدوات مشتركة مع البودكاست (AR.mediaUI) */
(function () {
  'use strict';
  var AR = window.AR, h = AR.h;
  var paths = AR.media.paths;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- أدوات مشتركة ---------- */
  /* معامل الرابط: «<دورة>/<عنصر>» حيث العنصر (اختياري) هو الدرس أو الحلقة المحفوظة */
  function split(param) { var a = String(param || '').split('/'); return { id: a[0] || '', item: a[1] || '' }; }
  function ytId(s) { var m = String(s).match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/); return m ? m[1] : String(s); }
  function vimeoId(s) { var m = String(s).match(/(\d{6,})/); return m ? m[1] : String(s); }
  function embedUrl(it) {
    if (it.type === 'youtube') return 'https://www.youtube-nocookie.com/embed/' + ytId(it.src) + '?autoplay=1&rel=0&modestbranding=1';
    if (it.type === 'vimeo') return 'https://player.vimeo.com/video/' + vimeoId(it.src) + '?autoplay=1';
    return it.src;
  }
  function fmt(t) { if (!isFinite(t)) return '0:00'; t = Math.floor(t); var m = Math.floor(t / 60), s = t % 60; return m + ':' + (s < 10 ? '0' : '') + s; }
  function isAudio(it) { return it.type === 'file' && /\.(mp3|m4a|ogg|wav|aac)(\?|$)/i.test(it.src); }
  function ready(it) { return it && it.status !== 'soon' && it.src; }

  /* حفظ موضع المشاهدة: كل عنصر بموضعه، وآخر عنصر للمتابعة من الرئيسية */
  var savers = [];
  function flush() { savers.forEach(function (f) { f(true); }); savers = []; }
  window.addEventListener('pagehide', function () { savers.forEach(function (f) { f(true); }); });

  /* شاشة التشغيل: لا يُحمَّل شيء من الخارج قبل الضغط. ctx = { p: معرّف الدورة } لتسجيل موضع المشاهدة */
  function screen(it, ctx) {
    var soon = !ready(it);
    var box = h('div', { class: 'screen' + (soon ? ' screen--soon' : '') });
    if (it.poster) box.append(h('img', { class: 'screen-poster', src: it.poster, alt: '', loading: 'lazy' }));
    var go = h('button', { class: 'screen-go', type: 'button', 'aria-label': soon ? it.title + ': قريبًا' : 'شغّل: ' + it.title },
      h('span', { class: 'play' }, AR.ico('play')), h('b', {}, soon ? 'قريبًا: ' + it.title : it.title));
    if (soon) go.disabled = true;
    go.addEventListener('click', function () {
      var node;
      if (it.type === 'file') {
        node = h('video', { src: AR.mediaUrl(it.src), controls: true, autoplay: true, playsinline: true, preload: 'metadata', poster: it.poster || '' });
        if (ctx && ctx.p) { AR.store.set('lastv', { p: ctx.p, id: it.id, at: Date.now() }); track(node, it, ctx.p); }
      } else { if (ctx && ctx.p) AR.store.set('lastv', { p: ctx.p, id: it.id, at: Date.now() }); node = h('iframe', { src: embedUrl(it), title: it.title, allow: 'autoplay; fullscreen; picture-in-picture', referrerpolicy: 'strict-origin-when-cross-origin' }); }
      box.replaceChildren(node);
      if (node.focus) node.focus();
    });
    box.append(go);
    return box;
  }

  function track(v, it, pid) {
    var pos = AR.store.get('vpos', {});
    v.addEventListener('loadedmetadata', function () {
      var t = pos[it.id] || 0;
      if (t > 2 && t < v.duration - 2) v.currentTime = t;
    });
    function save(force) {
      if (!v.currentTime) return;
      pos[it.id] = Math.floor(v.currentTime);
      AR.store.set('vpos', pos);
      AR.track('video', { p: pid, id: it.id, t: Math.floor(v.currentTime), d: Math.floor(v.duration || 0) }, force);
    }
    v.addEventListener('timeupdate', function () { save(false); });
    v.addEventListener('pause', function () { save(true); });
    v.addEventListener('ended', function () { delete pos[it.id]; AR.store.set('vpos', pos); AR.store.set('lastv', { p: pid, id: it.id, at: Date.now(), done: true }); AR.track('video', null, true); });
    savers.push(function () { if (!v.ended) save(true); });
  }

  function voidBox(icon, title, text) {
    return h('div', { class: 'void' }, AR.ico(icon), h('strong', {}, title), h('p', {}, text));
  }

  function row(it, i, active, iconName, onpick) {
    var soon = !ready(it);
    return h('button', { class: 'item' + (soon ? ' is-soon' : ''), type: 'button', 'aria-current': active ? 'true' : 'false', onclick: function () { onpick(i); } },
      h('span', { class: 'item-ico' }, AR.ico(iconName)),
      h('span', {}, h('span', { class: 'item-title' }, it.title), it.description ? h('span', { class: 'item-desc' }, it.description) : null),
      soon ? h('span', { class: 'tag' }, 'قريبًا') : h('span', { class: 'item-time nums' }, it.duration || ''));
  }

  /* تبويبات المسارات/البرامج: items = [{id,title,count}] */
  function tabs(o) {
    var btns = o.items.map(function (it, i) {
      return h('button', { class: 'path', type: 'button', role: 'tab', id: 'tab-' + o.prefix + it.id, 'aria-selected': i === o.idx, tabindex: i === o.idx ? '0' : '-1',
        onclick: function () { location.hash = o.hrefOf(it.id); } }, h('strong', {}, it.title), h('small', {}, it.count));
    });
    var el = h('div', { class: 'paths', role: 'tablist', 'aria-label': o.label }, btns);
    var cur = o.idx;
    el.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0; if (!d) return;
      var n = (cur + d + o.items.length) % o.items.length;
      e.preventDefault(); btns[n].focus(); location.hash = o.hrefOf(o.items[n].id);
    });
    return { el: el, select: function (i) { cur = i; btns.forEach(function (b, n) { b.setAttribute('aria-selected', n === i); b.tabIndex = n === i ? 0 : -1; }); } };
  }

  /* مفتاح الجوال «الدروس | البودكاست»: روابط حقيقية. «الدروس» تفتح الفهرس إلا إذا كنا داخل دورة،
     و«البودكاست» تحمل معها الدورة الحالية */
  function modeSwitch(active) {
    var a1 = h('a', { href: '#/studio' }, AR.ico('video'), 'الدروس');
    var a2 = h('a', { href: '#/studio/podcast' }, AR.ico('headphones'), 'البودكاست');
    (active === 'podcast' ? a2 : a1).setAttribute('aria-current', 'page');
    return { el: h('div', { class: 'seg studio-switch', role: 'group', 'aria-label': 'أقسام استوديو التعلّم' }, a1, a2),
      setPath: function (id) { a1.href = '#/studio' + (active === 'lessons' && id ? '/' + id : ''); a2.href = '#/studio/podcast' + (id ? '/' + id : ''); } };
  }

  function slide(node, dir) {
    if (dir && !reduce.matches && node.animate) {
      /* في الاتجاه العربي: العنصر التالي يدخل من اليسار */
      node.animate([{ opacity: 0, transform: 'translateX(' + (dir > 0 ? -28 : 28) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  }

  AR.mediaUI = { searchBox: function () { return searchBox.apply(null, arguments); }, flush: flush, secs: secs, totalText: totalText, split: split, screen: screen, row: row, voidBox: voidBox, tabs: tabs, modeSwitch: modeSwitch, slide: slide, isAudio: isAudio, ready: ready, fmt: fmt };

  /* ---------- الدروس المرئية: فهرس الدورات ثم صفحة الدورة ---------- */
  var S = null;

  function secs(it) { var m = String(it.duration || '').split(':'); return m.length === 2 ? (+m[0]) * 60 + (+m[1]) : 0; }
  function totalText(list) {
    var sec = list.reduce(function (n, it) { return n + secs(it); }, 0);
    if (!sec) return '';
    var min = Math.ceil(sec / 60);
    if (min < 60) return AR.n(min, 'min');
    var hr = Math.floor(min / 60), m = min % 60;
    return AR.n(hr, 'hour') + (m ? ' و' + AR.n(m, 'min') : '');
  }
  function meta(p) {
    var list = p.lessons || [];
    if (!list.length) return [h('span', {}, 'قريبًا')];
    var t = totalText(list);
    return [h('span', {}, AR.n(list.length, 'lesson'))].concat(t ? [h('span', {}, t)] : []);
  }

  function lessonsPanel(p, startId) {
    var list = p.lessons || [], cur = 0;
    list.forEach(function (it, i) { if (it.id === startId) cur = i; });
    var wrap = h('div', { class: 'lesson-layout' });
    function draw() {
      wrap.replaceChildren();
      if (!list.length) { wrap.append(voidBox('video', 'أول درس قريبًا', 'سنضيف دروس هذه الدورة تباعًا، وستجدها هنا بترتيب المشاهدة.')); return; }
      wrap.append(screen(list[cur], { p: p.id }),
        h('div', { class: 'items', role: 'list', 'aria-label': 'دروس الدورة' }, list.map(function (it, i) { return row(it, i, i === cur, 'video', function (n) { flush(); cur = n; draw(); }); })));
    }
    draw();
    return wrap;
  }

  /* ---------- بحث الدروس (أعلى الفهرس) ---------- */
  var searchP = null;
  function loadSearch() { return searchP || (searchP = AR.load('studiosearch').catch(function (e) { searchP = null; throw e; })); }

  function resultRow(r) {
    var audio = r.kind === 'audio', p = r.p, it = r.it, from = audio ? ((p.podcast || {}).title || p.title) : p.title;
    return h('a', { class: 'sres-row', href: (audio ? '#/studio/podcast/' : '#/studio/') + p.id + '/' + it.id },
      h('span', { class: 'item-ico' }, AR.ico(audio ? 'headphones' : 'video')),
      h('span', { class: 'sres-body' },
        h('span', { class: 'item-title', dir: 'auto' }, r.title),
        r.desc ? h('span', { class: 'item-desc', dir: 'auto' }, r.desc) : null,
        h('span', { class: 'sres-from' }, (audio ? 'البودكاست: ' : 'الدورة: ') + from)),
      !ready(it) ? h('span', { class: 'tag' }, 'قريبًا') : h('span', { class: 'item-time nums' }, it.duration || ''));
  }

  function paintResults(box, res, q, input, onclear, o) {
    o = o || {};
    box.replaceChildren();
    if (!res.total) {
      box.append(h('div', { class: 'sres-empty' }, AR.ico('search'),
        h('strong', {}, 'لا توجد نتيجة لـ «' + q + '»'),
        h('p', {}, res.suggest.length ? 'هل تقصد:' : (o.hint || 'جرّب كلمة أقصر أو اسم الدرس فقط.')),
        res.suggest.length ? h('div', { class: 'ssug' }, res.suggest.map(function (w) {
          return h('button', { type: 'button', onclick: function () { input.value = w; input.dispatchEvent(new Event('input')); input.focus(); } }, w);
        })) : null,
        h('button', { class: 'btn', type: 'button', onclick: onclear }, o.all || 'عرض كل الدورات')));
      return;
    }
    box.append(h('p', { class: 'sres-count', role: 'status' }, (res.partial ? 'لا يوجد عنصر فيه كل الكلمات، وهذه أقرب النتائج: ' : '') + AR.n(res.total, 'hit')));
    res.groups.forEach(function (g) {
      box.append(h('section', { class: 'sres-group', 'aria-label': g.kind === 'video' ? 'الدروس المرئية' : 'حلقات البودكاست' },
        h('h2', {}, g.kind === 'video' ? 'الدروس المرئية' : 'البودكاست'),
        h('div', { class: 'items' }, g.items.map(resultRow))));
    });
  }

  /* o: { kinds, placeholder, label, all, hint } لاستعماله في البودكاست بنفس السلوك */
  function searchBox(onstate, o) {
    o = o || {};
    var results = h('div', { class: 'sres', hidden: true }), timer, token = 0;
    var input = h('input', { type: 'search', placeholder: o.placeholder || 'ابحث عن أي درس أو موضوع', autocomplete: 'off', enterkeyhint: 'search', 'aria-label': o.label || 'ابحث في الدروس والحلقات',
      onfocus: function () { loadSearch().catch(function () {}); },
      oninput: function () { clearTimeout(timer); timer = setTimeout(run, 140); } });
    function clear() { input.value = ''; run(); input.focus(); }
    function run() {
      var q = input.value.trim(), my = ++token;
      if (q.length < 2) { results.hidden = true; results.replaceChildren(); onstate(false); return; }
      loadSearch().then(function () {
        if (my !== token) return;
        var res = AR.findMedia(q, paths, o.kinds ? { kinds: o.kinds } : null);
        paintResults(results, res, q, input, clear, o);
        results.hidden = false; onstate(true, res.total > 0);
      }).catch(function () { results.hidden = true; onstate(false); });
    }
    var field = h('label', { class: 'field field--search studio-search' }, AR.ico('search'), input);
    return { field: field, results: results };
  }

  /* الفهرس: صور فقط، ولا يُطلب فيديو ولا iframe */
  function indexPage(root) {
    var head = h('header', { class: 'page-head' }, h('h1', { tabindex: '-1' }, 'الدروس المرئية'), h('p', {}, 'ابحث عن أي درس، أو ابدأ بالدورة الأولى وتابع بالتسلسل'));
    var sw = modeSwitch('lessons'); sw.setPath('');
    var list = h('ol', { class: 'courses' }, paths.map(function (p, i) {
      var first = (p.lessons || [])[0];
      var media = h('span', { class: 'course-media' }, first && first.poster
        ? h('img', { src: first.poster, alt: '', loading: 'lazy', decoding: 'async', width: 960, height: 540 })
        : h('span', { class: 'course-ph' }, AR.ico('video')));
      return h('li', {}, h('a', { class: 'course', href: '#/studio/' + p.id },
        media,
        h('span', { class: 'course-no nums' }, 'الدورة ' + (i + 1)),
        h('h2', { class: 'course-title' }, p.title),
        h('span', { class: 'course-meta' }, meta(p))));
    }));
    /* المتابعة: بطاقة واحدة هي آخر فيديو فُتح (بموضع المشاهدة). لا شيء إن لم يُفتح فيديو بعد */
    var cards = AR.resume.video(paths);
    var resumes = cards.length ? h('div', { class: 'resumes', role: 'region', 'aria-label': 'تابع من حيث توقفت' }, cards) : null;
    /* نتائج موجودة: نخفي المتابعة والدورات لتتصدّر النتائج؛ لا نتائج: تبقى الدورات تحت رسالة الاقتراح */
    var sb = searchBox(function (on, found) { if (resumes) resumes.hidden = !!(on && found); list.hidden = !!(on && found); });
    root.append(head, sw.el, sb.field, sb.results);
    if (resumes) root.append(resumes);
    root.append(list);
    return head.firstChild;
  }

  function coursePage(root, p, startId) {
    var back = h('a', { class: 'back', href: '#/studio' }, AR.ico('prev'), 'كل الدورات');
    var h1 = h('h1', { tabindex: '-1' }, p.title);
    var head = h('header', { class: 'page-head' }, back, h1, h('p', { class: 'course-meta' }, meta(p)));
    var sw = modeSwitch('lessons'); sw.setPath(p.id);
    root.append(head, sw.el, h('div', { class: 'studio-body' }, lessonsPanel(p, startId)));
    return h1;
  }

  function build(param) {
    var sp = split(param), idx = paths.map(function (p) { return p.id; }).indexOf(sp.id);
    S.id = idx < 0 ? '' : paths[idx].id;
    return idx < 0 ? indexPage(S.root) : coursePage(S.root, paths[idx], sp.item);
  }

  AR.views.studio = {
    mount: function (root, param) { S = { root: root, id: '' }; build(param); },
    /* يخبر الموجّه أن التغيير بين صفحتين (الفهرس/دورة) فيستعمل حركة الانتقال العامة */
    pageChange: function (param) {
      if (!S) return false;
      var idx = paths.map(function (p) { return p.id; }).indexOf(split(param).id);
      var nid = idx < 0 ? '' : paths[idx].id;
      if (nid === S.id) return false;
      /* انتقال مشترك: يُسمّى العنصر القديم قبل لقطة الانتقال، والجديد بعد بناء الصفحة (hero) */
      var old = S.id ? S.root.querySelector('.screen') : S.root.querySelector('.course[href="#/studio/' + nid + '"] .course-media');
      S.hero = !!old && !reduce.matches && !!document.startViewTransition;
      S.leaving = S.id;
      if (S.hero) old.style.viewTransitionName = 'course-hero';
      return true;
    },
    update: function (param) {
      if (!S) return;
      flush();
      var hero = S.hero, leaving = S.leaving; S.hero = false;
      S.root.replaceChildren();
      var h1 = build(param);
      if (hero) {
        var target = S.id ? S.root.querySelector('.screen') : S.root.querySelector('.course[href="#/studio/' + leaving + '"] .course-media');
        if (target) { target.style.viewTransitionName = 'course-hero'; setTimeout(function () { target.style.viewTransitionName = ''; }, 800); }
      }
      if (h1 && h1.focus) h1.focus({ preventScroll: true });
    },
    unmount: function () { flush(); S = null; }
  };
})();
