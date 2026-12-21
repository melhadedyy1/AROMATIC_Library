/* اختبر معلوماتك: مراجعة ذاتية لأسئلة العميل */
(function () {
  'use strict';
  var AR = window.AR, h = AR.h;
  var topics = AR.quiz.topics, kits = AR.kits.kits;
  var all = [];
  topics.forEach(function (t) { t.questions.forEach(function (q) { all.push({ id: q.id, q: q.q, answer: q.answer, topic: t }); }); });
  var kitById = {}; kits.forEach(function (k) { kitById[k.id] = k; });

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var st = AR.store.get('quiz', {});
  var S = { topic: 'all', only: false, mode: AR.store.get('rxMode', 'drill'), shuffle: false, i: 0, queue: [], reveal: false };
  var el = {}, mounted = false;

  function save() { AR.store.set('quiz', st); }
  function pool() {
    return all.filter(function (x) { return (S.topic === 'all' || x.topic.id === S.topic) && (!S.only || st[x.id] !== 'known'); });
  }
  function shuffled(a) {
    a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a;
  }
  function buildQueue() { S.queue = S.shuffle ? shuffled(pool()) : pool(); S.i = 0; S.reveal = false; }

  function summary() {
    var known = 0, review = 0;
    all.forEach(function (x) { if (st[x.id] === 'known') known++; else if (st[x.id] === 'review') review++; });
    var left = all.length - known - review;
    var text;
    if (!known && !review) text = h('p', {}, 'عندك ', h('b', {}, AR.n(all.length, 'q')), ' للمراجعة. ابدأ بأي محور.');
    else text = h('p', {}, 'عرفت ', h('b', {}, AR.n(known, 'q')), ' من ' + all.length + (review ? '، وتحتاج مراجعة ' + review : '') + (left ? '، وبقي ' + left + ' لم تبدأها.' : '.'));
    el.sum.replaceChildren(text,
      h('div', { class: 'rd-meter2', role: 'img', 'aria-label': 'تقدمك في المراجعة' },
        h('i', { class: 'm-known', style: 'width:' + (100 * known / all.length) + '%' }),
        h('i', { class: 'm-review', style: 'width:' + (100 * review / all.length) + '%' })));
  }

  function mark(x, v) {
    if (st[x.id] === v) delete st[x.id]; else st[x.id] = v;
    save(); summary();
  }

  function relatedFor(x) {
    var ids = (x.topic.relatedKits || []).filter(function (id) { return kitById[id]; });
    if (!ids.length) return null;
    return h('div', { class: 'related' }, h('h3', {}, 'راجع الحقيبة'),
      h('div', { class: 'chips' }, ids.map(function (id) {
        return h('a', { class: 'chip', href: '#/library/' + id }, kitById[id].title);
      })));
  }

  function drill() {
    var q = S.queue[S.i];
    if (!S.queue.length) {
      return h('div', { class: 'empty' }, AR.ico('check'), h('strong', {}, S.only ? 'لا شيء يحتاج مراجعة هنا' : 'لا توجد أسئلة في هذا المحور'),
        h('p', {}, S.only ? 'عرفت كل أسئلة هذا المحور. اعرض الكل إن أردت إعادتها.' : 'اختر محورًا آخر.'),
        h('button', { class: 'btn', type: 'button', onclick: function () { S.only = false; el.onlyBtn.setAttribute('aria-pressed', 'false'); refresh(); } }, 'اعرض كل الأسئلة'));
    }
    if (!q) {
      var known = S.queue.filter(function (x) { return st[x.id] === 'known'; }).length, rev = S.queue.length - known;
      return h('div', { class: 'done-card' },
        h('h2', {}, rev ? 'أنهيت الجولة، وبقي ' + rev + ' للمراجعة' : 'أنهيت الجولة وعرفت كل الأسئلة'),
        h('p', {}, 'عرفت ' + known + ' من ' + S.queue.length + '. ' + (rev ? 'ارجع إلى الحقائب المرتبطة ثم أعد ما لم تعرفه.' : 'أحسنت. أعد الجولة متى أردت تثبيت المعلومة.')),
        h('div', { class: 'card-actions' },
          rev ? h('button', { class: 'btn btn--solid', type: 'button', onclick: function () { S.only = true; el.onlyBtn.setAttribute('aria-pressed', 'true'); refresh(); } }, 'راجع ما لم أعرفه') : null,
          h('button', { class: rev ? 'btn' : 'btn btn--solid', type: 'button', onclick: function () { buildQueue(); render(); } }, 'ابدأ من جديد')));
    }
    function next(v) {
      if (v) { st[q.id] = v; save(); summary(); }
      advance(1);
    }
    var card = h('article', { class: 'card-q', 'aria-live': 'polite' },
      h('div', {}, h('span', { class: 'topic' }, q.topic.title), h('h2', { tabindex: '-1', id: 'q-now' }, q.q),
        S.reveal && q.answer ? h('div', { class: 'ans' }, q.answer) : null),
      h('div', { class: 'card-actions' },
        q.answer && !S.reveal ? h('button', { class: 'btn', type: 'button', onclick: function () { S.reveal = true; render(); } }, 'أظهر الإجابة') : null,
        h('button', { class: 'btn btn--solid', type: 'button', onclick: function () { next('known'); } }, AR.ico('check'), 'عرفتها'),
        h('button', { class: 'btn', type: 'button', onclick: function () { next('review'); } }, AR.ico('redo'), 'أحتاج مراجعة')));
    return h('div', { class: 'drill' },
      h('div', { class: 'drill-meta' }, h('span', { class: 'nums' }, 'سؤال ' + (S.i + 1) + ' من ' + S.queue.length),
        st[q.id] ? h('span', { class: 'tag' }, st[q.id] === 'known' ? 'عرفتها سابقًا' : 'تحتاج مراجعة') : null),
      card,
      h('div', { class: 'card-nav' },
        h('button', { class: 'btn btn--quiet', type: 'button', disabled: S.i === 0, onclick: function () { advance(-1); } }, AR.ico('prev'), 'السابق'),
        h('button', { class: 'btn btn--quiet', type: 'button', onclick: function () { advance(1); } }, 'تخطَّ', AR.ico('next'))),
      relatedFor(q));
  }

  function advance(d) {
    var n = S.i + d; if (n < 0) return;
    var stage = el.body.firstChild;
    function go() { S.i = n; S.reveal = false; render(); var t = document.getElementById('q-now'); if (t) t.focus({ preventScroll: true });
      if (!reduce.matches && el.body.animate) el.body.animate([{ opacity: 0, transform: 'translateX(' + (d > 0 ? -24 : 24) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    if (!reduce.matches && stage && stage.animate) { var a = stage.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(' + (d > 0 ? 24 : -24) + 'px)' }], { duration: 120, easing: 'ease-in', fill: 'forwards' }); a.onfinish = go; }
    else go();
  }

  function list() {
    var items = pool();
    if (!items.length) return h('div', { class: 'empty' }, AR.ico('check'), h('strong', {}, 'لا توجد أسئلة هنا'), h('p', {}, 'غيّر المحور أو أزل «ما لم أعرفه فقط».'));
    var wrap = h('div', {}), cur = null, ul = null;
    items.forEach(function (x) {
      if (S.topic === 'all' && x.topic !== cur) { cur = x.topic; wrap.append(h('h2', { class: 'q-grp' }, cur.title)); ul = h('div', { class: 'qlist' }); wrap.append(ul); }
      if (S.topic !== 'all' && !ul) { ul = h('div', { class: 'qlist' }); wrap.append(ul); }
      var known = h('button', { class: 'icon-btn is-known', type: 'button', 'aria-label': 'عرفتها', title: 'عرفتها', 'aria-pressed': st[x.id] === 'known' }, AR.ico('check'));
      var rev = h('button', { class: 'icon-btn is-review', type: 'button', 'aria-label': 'أحتاج مراجعة', title: 'أحتاج مراجعة', 'aria-pressed': st[x.id] === 'review' }, AR.ico('redo'));
      function sync() { known.setAttribute('aria-pressed', st[x.id] === 'known'); rev.setAttribute('aria-pressed', st[x.id] === 'review'); }
      known.addEventListener('click', function () { mark(x, 'known'); sync(); });
      rev.addEventListener('click', function () { mark(x, 'review'); sync(); });
      ul.append(h('div', { class: 'q' }, h('p', {}, x.q), h('div', { class: 'q-state' }, known, rev)));
    });
    return wrap;
  }

  function render() {
    el.body.replaceChildren(S.mode === 'drill' ? drill() : list());
  }
  function refresh() { buildQueue(); render(); }

  function setTopic(id) {
    S.topic = id;
    el.topics.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', c.dataset.t === id); });
    refresh();
  }

  AR.views.readiness = {
    mount: function (root) {
      el.sum = h('div', { class: 'rd-sum' });
      var head = h('header', { class: 'page-head' }, h('h1', {}, 'اختبر معلوماتك'), h('p', {}, 'تجهّز لأسئلة العميل: راجع كل سؤال وحدّد ما تعرفه وما تحتاج مراجعته'));
      el.seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'طريقة المراجعة' },
        ['drill', 'list'].map(function (m) {
          return h('button', { type: 'button', 'aria-pressed': S.mode === m, onclick: function (e) {
            S.mode = m; AR.store.set('rxMode', m);
            el.seg.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b === e.currentTarget); });
            refresh();
          } }, AR.ico(m === 'drill' ? 'readiness' : 'list'), m === 'drill' ? 'بطاقات' : 'قائمة');
        }));
      el.onlyBtn = h('button', { class: 'chip', type: 'button', 'aria-pressed': S.only, onclick: function (e) { S.only = !S.only; e.currentTarget.setAttribute('aria-pressed', S.only); refresh(); } }, 'ما لم أعرفه فقط');
      el.shufBtn = h('button', { class: 'chip', type: 'button', 'aria-pressed': S.shuffle, onclick: function (e) { S.shuffle = !S.shuffle; e.currentTarget.setAttribute('aria-pressed', S.shuffle); refresh(); } }, AR.ico('shuffle'), 'ترتيب عشوائي');
      var tools = h('div', { class: 'rx-tools' }, el.seg, h('span', { class: 'spacer' }), el.onlyBtn, el.shufBtn);
      el.topics = h('div', { class: 'chips rx-topics', role: 'group', 'aria-label': 'المحاور' },
        [{ id: 'all', title: 'كل المحاور', n: all.length }].concat(topics.map(function (t) { return { id: t.id, title: t.title, n: t.questions.length }; })).map(function (t) {
          return h('button', { class: 'chip', type: 'button', 'data-t': t.id, 'aria-pressed': t.id === S.topic, onclick: function () { setTopic(t.id); } }, t.title, h('small', { class: 'nums' }, t.n));
        }));
      el.body = h('div', {});
      root.append(head, el.sum, tools, el.topics, el.body);
      summary(); buildQueue(); render(); mounted = true;
    },
    update: function () {},
    unmount: function () { mounted = false; el = {}; }
  };
})();
