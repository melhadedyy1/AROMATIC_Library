/* الصفحة الرئيسية: رسوم متحركة خفيفة داخل أبواب الأقسام، وبطاقات «تابع من حيث توقفت» للفيديو والبودكاست.
   الحركة كلها transform وopacity، وتعمل فقط حين يكون الباب ظاهرًا في الشاشة والتبويب نشطًا.
   لا يُطلب هنا فيديو ولا صوت: بوسترات مصغّرة موجودة أصلًا، وأغلفة إضافية صغيرة تُحمَّل بعد الخمول. */
(function () {
  'use strict';
  var AR = window.AR, h = AR.h;

  /* الدروس المرئية: يد حقيقية تمسك غلاف الدرس وتسحبه فيظهر التالي (الصورة: assets/img/hand.webp).
     الغلاف الأمامي يظهر كفيديو: زر تشغيل وشريط تقدم. الشريط رسم توضيحي وليس تقدّم المتدرب.
     تعمل مرتين ثم تتوقف، وتعود مرة عند مرور المؤشر، أو عند العودة إليها بالتمرير على شاشات اللمس. مع تقليل الحركة تبقى ثابتة. */
  var FRONT = 'translate(0%,0%) rotate(-11.46deg) scale(1)', LAID = 'translate(0%,0%) rotate(-5deg) scale(1)';
  var POSE = [FRONT, 'translate(-2.6%,10%) rotate(0deg) scale(.92)', 'translate(-6%,17%) rotate(0deg) scale(.84)'];
  var HELD = 'translate(0%,0%) rotate(0deg)', OPEN = 'translate(0%,0%) rotate(6.46deg)', AWAY = 'translate(145%,0%) rotate(6.46deg)';
  var SHOWN = 'translate(-50%,-50%) scale(1)', SMALL = 'translate(-50%,-50%) scale(.6)';

  function pages(M) {
    var posters = [];
    M.forEach(function (p) { (p.lessons || []).forEach(function (l) { if (l.poster) posters.push(l.poster); }); });
    if (!posters.length) return null;
    var cards = [0, 1, 2].map(function (i) {
      return h('span', { class: 'pg', style: 'transform:' + POSE[i] + ';z-index:' + (3 - i) },
        h('img', { src: posters[i % posters.length], alt: '', width: 320, height: 180, decoding: 'async' }),
        h('span', { class: 'vid', style: 'opacity:' + (i ? 0 : 1) },
          h('span', { class: 'vid-play', style: 'transform:' + SHOWN }, AR.ico('play')),
          h('span', { class: 'vid-bar' }, h('i', { style: 'transform:scaleX(.42)' }), h('b', { style: 'transform:translateX(-42%)' }))));
    });
    function part(card, cls) { return card.querySelector(cls); }
    var shade = h('img', { class: 'hand-shade', src: 'assets/img/hand-shadow.webp', alt: '', width: 144, height: 164, decoding: 'async' });
    var hand = h('span', { class: 'hand' }, shade, h('img', { src: 'assets/img/hand.webp', alt: '', width: 720, height: 547, decoding: 'async' }));
    var el = h('span', { class: 'art art--pages', 'aria-hidden': 'true' }, cards, hand);
    var live = false, busy = false, left = 2, touch = window.matchMedia('(pointer: coarse)').matches, timer = 0, bound = false, top = 2;

    function can() {
      return live && el.isConnected && !!el.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    function go(node, to, ms, ease) {
      var from = {}, k;
      for (k in to) from[k] = node.style[k] || (k === 'opacity' ? '1' : 'none');
      var a = node.animate([from, to], { duration: ms, easing: ease });
      for (k in to) node.style[k] = to[k];
      return a.finished.catch(function () {});
    }
    function cycle() {
      if (busy || !can()) return;
      busy = true;
      var first = cards[0], IN = 'cubic-bezier(.5,0,.85,.45)', OUT = 'cubic-bezier(.2,.8,.2,1)';
      /* 1) اليد تسحب الغلاف الأمامي خارج البطاقة، والتاليان يتقدمان */
      go(hand, { transform: 'translate(145%,0%) rotate(0deg)' }, 720, IN);
      go(first, { transform: 'translate(240.4%,0%) rotate(-11.46deg) scale(1)' }, 720, IN).then(function () {
        cards.push(cards.shift());
        cards.forEach(function (c, i) { c.style.zIndex = 3 - i; });
        first.style.opacity = '0'; first.style.transform = POSE[2];
        part(first, '.vid').style.opacity = '0';
        part(cards[0], '.vid-play').style.transform = SMALL;
        part(cards[0], 'i').style.transform = 'scaleX(0)'; part(cards[0], 'b').style.transform = 'translateX(0%)';
        shade.style.opacity = '0'; hand.style.transform = AWAY;
        /* الغلاف المنتظر يعرض الدرس التالي إن وُجدت دروس أكثر من البطاقات */
        top = (top + 1) % posters.length;
        var im = first.firstChild; if (im.getAttribute('src') !== posters[top]) im.src = posters[top];
        go(first, { opacity: '1' }, 420, OUT);
        go(cards[1], { transform: POSE[1] }, 420, OUT);
        go(cards[0], { transform: LAID }, 420, OUT);
        /* 2) اليد تعود، تمسك الغلاف الجديد، وترفعه */
        return go(hand, { transform: OPEN }, 700, OUT);
      }).then(function () {
        go(shade, { opacity: '1' }, 180, 'ease-out');
        go(cards[0], { transform: FRONT }, 420, OUT);
        /* 3) الغلاف يصير فيديو: يظهر زر التشغيل ثم يتقدم الشريط */
        go(part(cards[0], '.vid'), { opacity: '1' }, 320, 'ease-out');
        go(part(cards[0], '.vid-play'), { transform: SHOWN }, 420, OUT);
        return go(hand, { transform: HELD }, 420, OUT);
      }).then(function () {
        go(part(cards[0], 'i'), { transform: 'scaleX(.42)' }, 1600, 'linear');
        return go(part(cards[0], 'b'), { transform: 'translateX(-42%)' }, 1600, 'linear');
      }).then(function () { busy = false; next(); });
    }
    function next() {
      clearTimeout(timer);
      if (left > 0 && can()) timer = setTimeout(function () { if (!busy && can()) { left--; cycle(); } }, touch ? 1200 : 1900);
    }
    el.setLive = function (on) {
      live = on;
      if (!bound && el.parentNode) { bound = true; el.parentNode.addEventListener('mouseenter', function () { if (!busy) { clearTimeout(timer); cycle(); } }); }
      if (on) { if (touch && !left) left = 1; next(); } else clearTimeout(timer);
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
     الأكثر ظهورًا في الشاشة أولًا، والباقي يبقى تكوينًا ثابتًا. على الأجهزة القوية تتحرك كلها. */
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
      if (!document.hidden) Array.from(ratio.keys()).filter(function (n) { return ratio.get(n) > 0; })
        .sort(function (a, b) { return ratio.get(b) - ratio.get(a); }).slice(0, cap).forEach(function (n) { live.add(n); });
      root.querySelectorAll('.fan,.art').forEach(function (n) {
        var on = live.has(n); if (on === n.classList.contains('is-live')) return;
        n.classList.toggle('is-live', on); if (n.setLive) n.setLive(on);
      });
    }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) ratio.set(e.target, e.intersectionRatio); else ratio.delete(e.target); });
      apply();
    }, { threshold: [0.1, 0.35, 0.6, 0.9] });
    root.querySelectorAll('.fan,.art').forEach(function (n) { io.observe(n); });
    document.addEventListener('visibilitychange', apply);
    return function () { root.querySelectorAll('.art--pages').forEach(function (n) { if (n.setLive) n.setLive(false); }); io.disconnect(); document.removeEventListener('visibilitychange', apply); };
  }

  AR.homeArt = { pages: pages, podcast: podcast, quiz: quiz, fan: fan, watch: watch };
})();
