/* البودكاست: قسم فرعي مستقل تحت استوديو التعلّم */
(function () {
  'use strict';
  var AR = window.AR, h = AR.h, U = AR.mediaUI;
  var paths = AR.media.paths;
  var S = null;

  function panel(p, startId, onStop) {
    var pod = p.podcast || {}, list = pod.items || [], cur = 0;
    list.forEach(function (it, i) { if (it.id === startId) cur = i; });
    var wrap = h('div', { class: 'pod-wrap lesson-layout' }), audio = null;
    var saved = AR.store.get('audio', {});
    var lastSave = 0;
    function savePos(force) {
      if (!audio || !list[cur] || !audio.currentTime) return;
      var now = Date.now();
      if (force !== true && now - lastSave < 4000) return;
      lastSave = now;
      saved[list[cur].id] = audio.currentTime; AR.store.set('audio', saved);
      AR.track('audio', { p: p.id, id: list[cur].id, t: Math.floor(audio.currentTime), d: Math.floor(audio.duration || 0) }, true);
    }

    function player(it) {
      audio = h('audio', { preload: 'none', src: AR.mediaUrl(it.src) });
      var seek = h('input', { class: 'pod-seek', type: 'range', min: 0, max: 100, value: 0, step: 0.1, 'aria-label': 'موضع التشغيل' });
      var tNow = h('span', { class: 'nums' }, '0:00'), tAll = h('span', { class: 'nums' }, it.duration || '0:00');
      var play = h('button', { class: 'pod-play', type: 'button', 'aria-label': 'شغّل' }, AR.ico('play'));
      var rates = [1, 1.25, 1.5, 2], ri = 0;
      var rate = h('button', { class: 'pod-rate nums', dir: 'ltr', type: 'button', 'aria-label': 'سرعة التشغيل' }, '1×');
      function skip(d, label, icon) {
        return h('button', { class: 'icon-btn pod-skip', type: 'button', 'aria-label': label, onclick: function () { audio.currentTime = Math.max(0, Math.min(audio.duration || 1e9, audio.currentTime + d)); } },
          AR.ico(icon), h('small', { class: 'nums' }, '15'));
      }
      var start = saved[it.id] || 0;
      audio.addEventListener('loadedmetadata', function () { seek.max = audio.duration; tAll.textContent = fmt(audio.duration); if (start && !audio.currentTime) audio.currentTime = start; });
      audio.addEventListener('timeupdate', function () { seek.value = audio.currentTime; tNow.textContent = fmt(audio.currentTime); savePos(); });
      function icon(name) { play.replaceChildren(AR.ico(name)); play.setAttribute('aria-label', name === 'pause' ? 'أوقف مؤقتًا' : 'شغّل'); }
      audio.addEventListener('play', function () { icon('pause'); });
      audio.addEventListener('pause', function () { icon('play'); savePos(true); });
      audio.addEventListener('ended', function () {
        saved[it.id] = 0; AR.store.set('audio', saved); AR.track('audio', null, true);
        var n = cur + 1; while (n < list.length && !U.isAudio(list[n])) n++;
        if (n < list.length) { cur = n; draw(true); }
      });
      audio.addEventListener('error', function () { AR.toast('تعذّر تشغيل الحلقة، تأكد من المسار في data/media.js'); icon('play'); });
      play.addEventListener('click', function () { if (audio.paused) audio.play().catch(function () {}); else audio.pause(); });
      rate.addEventListener('click', function () { ri = (ri + 1) % rates.length; audio.playbackRate = rates[ri]; rate.textContent = rates[ri] + '×'; });
      seek.addEventListener('input', function () { audio.currentTime = +seek.value; });
      return h('div', { class: 'pod' },
        h('p', { class: 'pod-now' }, pod.title || 'البودكاست'), h('h2', { class: 'pod-title' }, it.title),
        it.description ? h('p', { class: 'pod-sub' }, it.description) : null,
        seek, h('div', { class: 'pod-times' }, tNow, tAll),
        h('div', { class: 'pod-ctrl' }, rate, skip(15, 'تقدّم 15 ثانية', 'fwd'), play, skip(-15, 'ارجع 15 ثانية', 'back'), h('span', { class: 'pod-ctrl-pad' })),
        audio);
    }
    function fmt(t) { return U.fmt(t); }

    function draw(auto) {
      savePos(true); if (audio) audio.pause(); audio = null;
      wrap.replaceChildren();
      if (!list.length) { wrap.append(U.voidBox('headphones', 'أول حلقة قريبًا', 'سنضيف حلقات ' + (pod.title || 'البودكاست') + ' هنا، وستشغّلها دون مغادرة الصفحة.')); return; }
      var it = list[cur];
      if (!U.ready(it)) wrap.append(U.screen(it));
      else if (U.isAudio(it)) { var pl = player(it); wrap.append(pl); if (auto) audio.play().catch(function () {}); }
      else wrap.append(h('div', { class: 'pod' }, h('h2', { class: 'pod-title' }, it.title), U.screen(it)));
      wrap.append(h('div', { class: 'items', role: 'list', 'aria-label': 'حلقات ' + (pod.title || 'البودكاست') },
        list.map(function (x, i) { return U.row(x, i, i === cur, 'headphones', function (n) { cur = n; draw(); }); })));
    }
    draw();
    onStop(savePos);
    return wrap;
  }

  /* ---------- الفهرس: بطاقات البرامج بتذبذبات صوتية، بلا طلب صوت ---------- */
  function epsOf(p) { return (p.podcast || {}).items || []; }
  function meta(p) {
    var list = epsOf(p);
    if (!list.length) return [h('span', {}, 'قريبًا')];
    var t = U.totalText(list);
    return [h('span', {}, AR.n(list.length, 'ep'))].concat(t ? [h('span', {}, t)] : []);
  }
  function title(p) { return (p.podcast || {}).title || p.title; }

  function indexPage(root) {
    var head = h('header', { class: 'page-head' }, h('h1', { tabindex: '-1' }, 'البودكاست'), h('p', {}, 'اختر برنامجًا ثم استمع للحلقات بالتسلسل'));
    var sw = U.modeSwitch('podcast'); sw.setPath('');
    var list = h('ol', { class: 'courses' }, paths.map(function (p, i) {
      return h('li', {}, h('a', { class: 'course', href: '#/studio/podcast/' + p.id },
        h('span', { class: 'course-media course-media--wave' }, AR.wave(p.id), h('span', { class: 'course-badge' }, AR.ico('headphones'))),
        h('span', { class: 'course-no nums' }, 'البرنامج ' + (i + 1)),
        h('h2', { class: 'course-title' }, title(p)),
        h('span', { class: 'course-meta' }, meta(p))));
    }));
    /* البحث: عنوان الحلقة ووصفها واسم البرنامج (ونص الحلقة إن وُجد). النتائج تفتح الحلقة مباشرة */
    var sb = U.searchBox(function (on, found) { list.hidden = !!(on && found); }, {
      kinds: ['audio'], placeholder: 'ابحث عن أي حلقة أو موضوع', label: 'ابحث في حلقات البودكاست',
      all: 'عرض كل البرامج', hint: 'جرّب كلمة أقصر أو اسم الحلقة أو البرنامج.' });
    root.append(head, sw.el, sb.field, sb.results, list);
    live(list);
    return head.firstChild;
  }

  /* الأعمدة تتحرك فقط وهي ظاهرة في الشاشة والتبويب نشط */
  function live(root) {
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('is-live', e.isIntersecting && !document.hidden); }); });
    root.querySelectorAll('.course-media').forEach(function (n) { io.observe(n); });
    S.io = io;
  }

  function programPage(root, p, startId) {
    var back = h('a', { class: 'back', href: '#/studio/podcast' }, AR.ico('prev'), 'كل البرامج');
    var h1 = h('h1', { tabindex: '-1' }, title(p));
    var head = h('header', { class: 'page-head' }, back, h1, h('p', { class: 'course-meta' }, meta(p)));
    var sw = U.modeSwitch('podcast'); sw.setPath(p.id);
    root.append(head, sw.el, h('div', { class: 'studio-body studio-body--pod' }, panel(p, startId, function (fn) { S.stop = fn; })));
    return h1;
  }

  function build(param) {
    var sp = U.split(param), idx = paths.map(function (p) { return p.id; }).indexOf(sp.id);
    if (S.stop) { S.stop(true); S.stop = null; }
    if (S.io) { S.io.disconnect(); S.io = null; }
    S.id = idx < 0 ? '' : paths[idx].id;
    return idx < 0 ? indexPage(S.root) : programPage(S.root, paths[idx], sp.item);
  }

  AR.views.podcast = {
    mount: function (root, param) { S = { root: root, id: '' }; build(param); },
    pageChange: function (param) {
      if (!S) return false;
      var idx = paths.map(function (p) { return p.id; }).indexOf(U.split(param).id);
      return (idx < 0 ? '' : paths[idx].id) !== S.id;
    },
    update: function (param) {
      if (!S) return;
      S.root.replaceChildren();
      var h1 = build(param);
      if (h1 && h1.focus) h1.focus({ preventScroll: true });
    },
    unmount: function () { if (S) { if (S.stop) S.stop(true); if (S.io) S.io.disconnect(); } S = null; }
  };
})();
