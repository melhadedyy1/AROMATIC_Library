/* الصفحة الرئيسية: رسوم متحركة خفيفة داخل أبواب الأقسام، وبطاقات «تابع من حيث توقفت» للفيديو والبودكاست.
   الحركة كلها transform وopacity، وتعمل فقط حين يكون الباب ظاهرًا في الشاشة والتبويب نشطًا.
   لا يُطلب هنا فيديو ولا صوت: بوسترات مصغّرة موجودة أصلًا، وأغلفة إضافية صغيرة تُحمَّل بعد الخمول. */
(function () {
  'use strict';
  var AR = window.AR, h = AR.h;

  /* الدروس المرئية: يد حقيقية تمسك غلاف الدرس وتسحبه فيظهر التالي (الصورة: assets/img/hand.webp).
     الغلاف الأمامي يظهر كفيديو: زر تشغيل وشريط تقدم. الشريط رسم توضيحي وليس تقدّم المتدرب.
     تعمل مرتين ثم تتوقف، وتعود مرة عند مرور المؤشر، أو عند العودة إليها بالتمرير على شاشات اللمس. مع تقليل الحركة تبقى ثابتة.
     الدورة كلها خط زمني واحد يبدأ دفعة واحدة، فلا تنتظر مرحلةٌ مرحلةً ولا يعمل أي كود في منتصفها. */
  var CYCLE = 3900, TILT = -11.46;
  var OUT = 'cubic-bezier(.2,.8,.2,1)', SOFT = 'cubic-bezier(.4,0,.2,1)';
  var POSE = [pose(0, 0, 0), 'translate(-2.6%,10%) rotate(0deg) scale(.92)', 'translate(-6%,17%) rotate(0deg) scale(.84)', 'translate(-9%,23%) rotate(0deg) scale(.78)'];
  /* اليد والغلاف جسم واحد: الموضع نفسه بنسبة من عرض اليد، ومحوّلًا إلى نسبة من عرض الغلاف */
  function grip(x, y, r) { return 'translate(' + x + '%,' + y + '%) rotate(' + r + 'deg)'; }
  function pose(x, y, r) { return 'translate(' + (x * 1.6557).toFixed(2) + '%,' + (y * 2.237).toFixed(2) + '%) rotate(' + (r + TILT).toFixed(2) + 'deg) scale(1)'; }
  /* نقاط [الزمن بالمللي ثانية، القيمة، التسارع حتى النقطة التالية] */
  function track(node, prop, points) {
    if (points[0][0] > 0) points.unshift([0, points[0][1]]);
    var last = points[points.length - 1]; if (last[0] < CYCLE) points.push([CYCLE, last[1]]);
    return node.animate(points.map(function (p) { var f = { offset: p[0] / CYCLE, easing: p[2] || 'linear' }; f[prop] = p[1]; return f; }), { duration: CYCLE, fill: 'both' });
  }

  function pages(M) {
    var posters = [];
    M.forEach(function (p) { (p.lessons || []).forEach(function (l) { if (l.poster) posters.push(l.poster); }); });
    if (!posters.length) return null;
    /* ثلاثة أغلفة ظاهرة، ورابع مخفي جاهز خلفها */
    var cards = [0, 1, 2, 3].map(function (i) {
      return h('span', { class: 'pg' },
        h('img', { src: posters[i % posters.length], alt: '', width: 320, height: 180, decoding: 'async' }),
        h('span', { class: 'pg-back' }),
        h('span', { class: 'vid' },
          h('span', { class: 'vid-play' }, AR.ico('play')),
          h('span', { class: 'vid-bar' }, h('i'), h('b'))));
    });
    var shade = h('img', { class: 'hand-shade', src: 'assets/img/hand-shadow.webp', alt: '', width: 144, height: 164, decoding: 'async' });
    var hand = h('span', { class: 'hand' }, shade, h('img', { src: 'assets/img/hand.webp', alt: '', width: 1000, height: 760, decoding: 'async' }));
    var el = h('span', { class: 'art art--pages', 'aria-hidden': 'true' }, cards, hand);
    var live = false, busy = false, ready = null, left = 2, touch = window.matchMedia('(pointer: coarse)').matches, timer = 0, bound = false, top = 3;

    function part(card, cls) { return card.querySelector(cls); }
    function rest() {
      cards.forEach(function (c, i) {
        c.style.transform = POSE[i]; c.style.zIndex = 4 - i; c.style.opacity = i === 3 ? 0 : 1;
        part(c, '.pg-back').style.opacity = i ? 1 : 0; part(c, '.vid').style.opacity = i ? 0 : 1;
      });
    }
    rest();

    function can() {
      return live && el.isConnected && !!el.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    /* تجهيز الصور كلها قبل أول حركة حتى لا تُفك أثناءها */
    function prepare() {
      return ready || (ready = Promise.all(Array.from(el.querySelectorAll('img')).map(function (im) {
        return im.decode ? im.decode().catch(function () {}) : null;
      })));
    }
    function cycle() {
      if (busy || !can()) return;
      busy = true;
      prepare().then(function () {
        if (!can()) { busy = false; return; }
        var a = cards[0], b = cards[1], c = cards[2], d = cards[3], vid = part(b, '.vid');
        var PULL = 'cubic-bezier(.5,0,.8,.55)', LAND = 'cubic-bezier(.16,.8,.3,1)';
        var run = [
          /* 1) شدّة خفيفة ثم سحب الغلاف خارج البطاقة. 2) اليد تعود وتمسك التالي. 3) ترفعه */
          track(hand, 'transform', [[0, grip(0, 0, 0), SOFT], [180, grip(-1.2, -.6, -1.6), PULL], [820, grip(145, -6, 7)],
            [820, grip(145, 4, 6.46), LAND], [1560, grip(0, 0, 6.46)], [1620, grip(0, 0, 6.46), SOFT], [2000, grip(0, 0, -.9), SOFT], [2220, grip(0, 0, 0)]]),
          track(a, 'transform', [[0, pose(0, 0, 0), SOFT], [180, pose(-1.2, -.6, -1.6), PULL], [820, pose(145, -6, 7)]]),
          track(shade, 'opacity', [[820, 1], [820, 0], [1470, 0], [1620, 1]]),
          track(b, 'transform', [[330, POSE[1], OUT], [900, pose(0, 0, 6.46)], [1620, pose(0, 0, 6.46), SOFT], [2000, pose(0, 0, -.9), SOFT], [2220, POSE[0]]]),
          track(part(b, '.pg-back'), 'opacity', [[330, 1], [760, 0]]),
          track(c, 'transform', [[410, POSE[2], OUT], [980, POSE[1]]]),
          track(d, 'transform', [[490, POSE[3], OUT], [1060, POSE[2]]]),
          track(d, 'opacity', [[490, 0], [800, 1]]),
          /* 4) الغلاف يصير فيديو: زر التشغيل ثم الشريط */
          track(vid, 'opacity', [[2060, 0], [2320, 1]]),
          track(part(b, '.vid-play'), 'transform', [[2060, 'translate(-50%,-50%) scale(.6)', OUT], [2340, 'translate(-50%,-50%) scale(1.06)', SOFT], [2500, 'translate(-50%,-50%) scale(1)']]),
          track(part(b, 'i'), 'transform', [[2480, 'scaleX(0)', SOFT], [CYCLE, 'scaleX(.42)']]),
          track(part(b, 'b'), 'transform', [[2480, 'translateX(0%)', SOFT], [CYCLE, 'translateX(-42%)']])
        ];
        Promise.all(run.map(function (x) { return x.finished; })).catch(function () {}).then(function () {
          cards.push(cards.shift());
          rest();
          run.forEach(function (x) { x.cancel(); });
          /* الغلاف المخفي يأخذ الدرس التالي إن زادت الدروس على أربعة */
          top = (top + 1) % posters.length;
          var im = a.firstChild; if (im.getAttribute('src') !== posters[top]) { im.src = posters[top]; ready = null; }
          busy = false; next();
          if (!el.pending() && el.onrest) el.onrest();
        });
      });
    }
    /* تبدأ بعد أن يهدأ التمرير، حتى لا تتزاحم الحركة معه */
    function wait(ms) {
      clearTimeout(timer);
      var y = window.scrollY;
      timer = setTimeout(function () {
        if (Math.abs(window.scrollY - y) > 2) return wait(300);
        if (left > 0 && !busy && can()) { left--; cycle(); }
      }, ms);
    }
    function next() { if (left > 0 && can()) wait(touch ? 900 : 1500); }
    /* هل بقيت حركة لليد؟ تستعملها watch لتهدئة بقية الرسوم على الأجهزة الضعيفة */
    el.pending = function (entering) { return busy || ((left > 0 || (entering && touch)) && !!el.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches); };
    el.setLive = function (on) {
      live = on;
      if (!bound && !touch && el.parentNode) { bound = true; el.parentNode.addEventListener('mouseenter', function () { if (!busy) { clearTimeout(timer); cycle(); } }); }
      if (on) { prepare(); if (touch && !left) left = 1; if (!busy) next(); } else clearTimeout(timer);
    };
    return el;
  }

  /* البودكاست: تذبذبات صوتية وخيارات (أسماء البرامج) يُبرز أحدها بالتناوب */
  function podcast(M) {
    var shows = M.filter(function (p) { return ((p.podcast || {}).items || []).length; }).slice(0, 2);
    var chips = shows.map(function (p) {
      var t = (p.podcast || {}).title || p.title;
      return h('span', { class: 'dchip' }, h('span', {}, t), h('span', { class: 'dchip-on' }, AR.ico('play'), t));
    });
    return h('span', { class: 'art art--audio', 'aria-hidden': 'true' }, AR.wave('door-podcast', 30, 'wave--door'), h('span', { class: 'dchips' }, chips));
  }

  /* اختبر معلوماتك: بطاقتا سؤال بخيارات، يُختار خيار فتظهر علامة صح ثم ينتقل لسؤال آخر */
  function quiz(total) {
    var letters = ['أ', 'ب', 'ج', 'د'];
    function card(no, sel) {
      return h('span', { class: 'qc' },
        h('span', { class: 'qc-top' }, h('span', { class: 'qc-no nums', dir: 'ltr' }, no + '/' + total), h('span', { class: 'qc-bar' }, h('i', { style: 'transform:scaleX(' + (no / 5).toFixed(2) + ')' }))),
        h('span', { class: 'qc-q' }, h('b'), h('b')),
        h('span', { class: 'qc-opts' }, letters.map(function (l, i) {
          return h('span', { class: 'opt' + (i === sel ? ' is-sel' : '') }, h('span', { class: 'opt-l' }, l), h('b'), i === sel ? h('span', { class: 'opt-ok' }, AR.ico('check')) : null);
        })));
    }
    return h('span', { class: 'art art--quiz', 'aria-hidden': 'true' }, card(1, 1), card(2, 2));
  }

  /* مكتبة المعرفة: نفس الكروت الثلاثة، وكل كرت يتبدّل بين غلافين. الغلاف الثاني يُحمَّل بعد الخمول */
  var FAN = [['kit-08', 'kit-01'], ['kit-05', 'kit-12'], ['kit-03', 'kit-10']];
  function fan(K) {
    function kit(id) { return K.filter(function (x) { return x.id === id; })[0]; }
    var slots = FAN.map(function (pair, s) {
      var k = kit(pair[0]); if (!k) return null;
      return { el: h('span', { class: 'fan-slot', style: '--s:' + (s * 1.7) + 's' }, h('img', { src: k.cover, alt: '', width: 320, height: 240 })), next: kit(pair[1]) };
    }).filter(Boolean);
    var el = h('span', { class: 'fan', 'aria-hidden': 'true' }, slots.map(function (s) { return s.el; }));
    function more() {
      var loads = slots.map(function (s) {
        if (!s.next) return Promise.resolve();
        var img = h('img', { src: s.next.cover, alt: '', width: 320, height: 240, style: '--k:1' });
        s.el.append(img);
        return (img.decode ? img.decode() : Promise.resolve()).catch(function () {});
      });
      Promise.all(loads).then(function () { el.classList.add('is-cycling'); });
    }
    var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 1200); };
    window.addEventListener('load', function () { idle(more, { timeout: 3000 }); }, { once: true });
    if (document.readyState === 'complete') idle(more, { timeout: 3000 });
    return el;
  }

  /* تشغيل الحركة وهي ظاهرة فقط، وبحد أقصى لعدد الأبواب المتحركة معًا على الأجهزة الضعيفة أو اللمسية:
     الأكثر ظهورًا في الشاشة أولًا، والباقي يبقى تكوينًا ثابتًا. على الأجهزة القوية تتحرك كلها.
     اليد تبدأ حين يظهر معظمها، وعلى الأجهزة الضعيفة تنتظر بقية الرسوم حتى تنتهي حركتها. */
  function limit() {
    var weak = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || (navigator.deviceMemory && navigator.deviceMemory <= 4) ||
      (window.matchMedia && window.matchMedia('(pointer:coarse)').matches);
    return weak ? 2 : 4;
  }
  function watch(root) {
    if (!('IntersectionObserver' in window)) return function () {};
    var ratio = new Map(), cap = limit();
    function apply() {
      var live = new Set();
      if (!document.hidden) Array.from(ratio.keys()).filter(function (n) { return ratio.get(n) > (n.setLive ? .55 : 0); })
        .sort(function (a, b) { return ratio.get(b) - ratio.get(a); }).slice(0, cap).forEach(function (n) { live.add(n); });
      if (cap < 4) live.forEach(function (n) { if (n.pending && n.pending(!n.classList.contains('is-live'))) live = new Set([n]); });
      root.querySelectorAll('.fan,.art').forEach(function (n) {
        var on = live.has(n); if (on === n.classList.contains('is-live')) return;
        n.classList.toggle('is-live', on); if (n.setLive) n.setLive(on);
      });
    }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) ratio.set(e.target, e.intersectionRatio); else ratio.delete(e.target); });
      apply();
    }, { threshold: [0.1, 0.35, 0.6, 0.9] });
    root.querySelectorAll('.fan,.art').forEach(function (n) { io.observe(n); if (n.setLive) n.onrest = apply; });
    document.addEventListener('visibilitychange', apply);
    return function () { root.querySelectorAll('.art--pages').forEach(function (n) { if (n.setLive) n.setLive(false); }); io.disconnect(); document.removeEventListener('visibilitychange', apply); };
  }

  AR.homeArt = { pages: pages, podcast: podcast, quiz: quiz, fan: fan, watch: watch };
})();
