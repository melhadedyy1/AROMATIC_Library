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
  function track(node, prop, points, total) {
    var T = total || CYCLE;
    if (points[0][0] > 0) points.unshift([0, points[0][1]]);
    var last = points[points.length - 1]; if (last[0] < T) points.push([T, last[1]]);
    return node.animate(points.map(function (p) { var f = { offset: p[0] / T, easing: p[2] || 'linear' }; f[prop] = p[1]; return f; }), { duration: T, fill: 'both' });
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

  /* البودكاست: مايك تخرج منه الذبذبات، قوية عنده وتهدأ كلما ابتعدت، ثم أسماء البرامج.
     المايك رسم خاص بالمنصة. الذبذبات مرتبة من المايك إلى الخارج، وتأخير كل واحدة أكبر من التي قبلها فتبدو الموجة خارجة منه */
  var MIC = '<svg viewBox="44 30 112 168"><defs><linearGradient id="mic-ms" x1="0" x2="1"><stop offset="0" stop-color="#8fa0bf"/><stop offset=".22" stop-color="#f4f7fd"/><stop offset=".5" stop-color="#cfd9ea"/><stop offset=".78" stop-color="#ffffff"/><stop offset="1" stop-color="#7d8fb2"/></linearGradient>' +
    '<linearGradient id="mic-mn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3f6fc9"/><stop offset=".45" stop-color="#1A428A"/><stop offset="1" stop-color="#0B2352"/></linearGradient>' +
    '<linearGradient id="mic-mg" x1="0" x2="1"><stop offset="0" stop-color="#a87a14"/><stop offset=".45" stop-color="#f1cf73"/><stop offset="1" stop-color="#b98718"/></linearGradient>' +
    '<radialGradient id="mic-mh"><stop offset="0" stop-color="#0B2352" stop-opacity=".32"/><stop offset="1" stop-color="#0B2352" stop-opacity="0"/></radialGradient><clipPath id="mic-mc"><rect x="69" y="38" width="62" height="86" rx="31"/></clipPath></defs><ellipse cx="100" cy="189" rx="58" ry="8" fill="url(#mic-mh)"/>' +
    '<rect x="95.5" y="140" width="9" height="40" fill="url(#mic-ms)"/><path d="M66 184q4-12 34-12t34 12v3H66z" fill="url(#mic-ms)"/><rect x="66" y="184" width="68" height="4" rx="2" fill="url(#mic-mg)"/>' +
    '<path d="M60 82v12a40 40 0 0 0 80 0V82" fill="none" stroke="url(#mic-ms)" stroke-width="7" stroke-linecap="round"/><circle cx="60" cy="84" r="6.5" fill="url(#mic-mg)"/><circle cx="140" cy="84" r="6.5" fill="url(#mic-mg)"/>' +
    '<rect x="69" y="38" width="62" height="86" rx="31" fill="url(#mic-ms)"/><g clip-path="url(#mic-mc)" stroke="#1b2f59" stroke-width="4.4" stroke-linecap="round"><path d="M86 46v13M95.3 42v17M104.7 42v17M114 46v13"/><path d="M66 68h27M107 68h27M66 100h27M107 100h27M66 110h27M107 110h27"/></g>' +
    '<rect x="69" y="77" width="62" height="14" fill="url(#mic-mn)"/><path d="M69 77h62M69 91h62" stroke="url(#mic-mg)" stroke-width="2.4"/><rect x="97" y="62" width="6" height="12" rx="3" fill="url(#mic-ms)"/><path d="M80 52q-5 8-5 20v24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".75"/></svg>';
  function sound() {
    var out = [];
    for (var i = 0; i < 40; i++) {
      var far = i / 39, size = Math.max(5, 48 * (1 - .82 * far) * (.46 + .54 * Math.abs(Math.sin(i * 1.37 + 1.2) * Math.cos(i * .61 + .3))));
      out.push(h('i', { class: i % 7 === 3 ? 'is-hi' : '', style: 'height:' + size.toFixed(1) + 'px;opacity:' + (1 - .55 * far).toFixed(2) + ';animation-delay:' + (i * .075 - 4.5).toFixed(3) + 's' }));
    }
    return h('span', { class: 'mic-wave' }, out);
  }
  function podcast(M) {
    var shows = M.filter(function (p) { return ((p.podcast || {}).items || []).length; }).slice(0, 2);
    var chips = shows.map(function (p) {
      var t = (p.podcast || {}).title || p.title;
      return h('span', { class: 'dchip' }, AR.ico('play'), h('span', {}, t), h('span', { class: 'dchip-on' }, AR.ico('play'), t));
    });
    var mic = h('span', { class: 'mic' }); mic.innerHTML = MIC;
    return h('span', { class: 'art art--audio', 'aria-hidden': 'true' }, sound(), mic, h('span', { class: 'dchips' }, chips));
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

  /* مكتبة المعرفة: مشهد واحد من كروت ومنتجات. الكرت الأوسط حقيبة، وتحته على المنصة منتجات مذكورة فيها،
     والإضاءة من لون المنتجات نفسها. كل 5 ثوانٍ (3.4 على اللمس) يدور المشهد كله في الاتجاه نفسه.
     المنتج: [الملف، العرض، الارتفاع، الحجم من ارتفاع المشهد، 1 أمامي أو 0 خلفي]. gap: المسافة بينها بالنسبة نفسها. */
  var SHOTS = 'assets/img/products/', SCENE = 5000;
  var SCENES = [
    { kit: 'kit-10', tint: '197,174,84', gap: -.05, items: [['blush', 134, 406, .9, 0], ['box', 413, 406, .74, 1], ['lume', 147, 446, .9, 0]] },
    { kit: 'kit-12', tint: '92,134,255', gap: .015, items: [['g500', 96, 256, .47, 1], ['dgray', 137, 446, 1, 0], ['kg', 120, 336, .64, 1], ['dblack', 167, 306, .5, 1], ['g100', 78, 196, .3, 1]] },
    { kit: 'kit-05', tint: '179,150,47', gap: .1, items: [['leader', 145, 446, .9, 0], ['lume', 147, 446, 1, 1]] },
    { kit: 'kit-02', tint: '176,190,206', gap: -.04, items: [['obsyd', 243, 406, .66, 0], ['silur', 263, 446, .78, 1], ['lumix', 244, 406, .66, 0]] }
  ];
  function fan(K) {
    var touch = window.matchMedia('(pointer: coarse)').matches, still = window.matchMedia('(prefers-reduced-motion: reduce)'), wide = window.matchMedia('(min-width:1181px)');
    /* على اللمس إيقاع أسرع: مدة المشهد أقصر والانتقال نفسه أسرع بالخُمس */
    var LONG = touch ? 3400 : SCENE, FAST = touch ? .8 : 1;
    function move(node, prop, points) { return track(node, prop, points.map(function (p) { return [p[0] * FAST].concat(p.slice(1)); }), LONG); }
    var list = SCENES.map(function (s) {
      var k = K.filter(function (x) { return x.id === s.kit; })[0];
      return k && { s: s, k: k };
    }).filter(Boolean), n = list.length;

    var glow = h('span', { class: 'st-tints' }), room = h('span', { class: 'st-in' }, h('span', { class: 'st-glow' }), glow, h('span', { class: 'st-base' }));
    var stage = h('span', { class: 'pstage', 'aria-hidden': 'true' }, room);
    list.forEach(function (o, i) {
      /* الكرت الرابع مخفي في البداية، فيُحمَّل غلافه بعد الخمول */
      o.halo = h('i', { class: 'fan-halo' }); o.lit = h('i', { class: 'fan-lit' });
      o.card = h('span', { class: 'fan-slot' }, o.halo, i < 2 || i === n - 1 ? cover(o) : null, o.lit);
      o.tint = h('i', { style: '--c:' + o.s.tint }); glow.append(o.tint);
      o.group = h('span', { class: 'st-group', style: '--g:' + o.s.gap }); room.append(o.group);
    });
    function cover(o) { return h('img', { src: o.k.cover, alt: '', width: 320, height: 240, decoding: 'async' }); }
    var el = h('span', { class: 'fan', 'aria-hidden': 'true' }, list.map(function (o) { return o.card; }));
    el.stage = stage;

    var now = 0, live = false, busy = false, begun = false, bound = false, left = n * 2;
    /* موضع الكرت: 0 في الوسط، 1 التالي يسارًا، 2 السابق يمينًا، 3 مخفي */
    function place(i) { var d = (i - now + n) % n; return d === 0 ? 0 : d === 1 ? 1 : d === n - 1 ? 2 : 3; }
    function spot(p) {
      var x = wide.matches ? '59.76%' : '105.17%', y = wide.matches ? 'calc(100% - 32px)' : '22px';
      return p === 0 ? 'translate(0%,0px) scale(1)' : p === 3 ? 'translate(0%,' + y + ') scale(.84)' : 'translate(' + (p === 1 ? '-' : '') + x + ',' + y + ') scale(1)';
    }
    function rest() {
      list.forEach(function (o, i) {
        o.card.setAttribute('data-p', place(i)); o.card.style.zIndex = '';
        o.tint.style.opacity = i === now ? 1 : 0; o.group.classList.toggle('is-on', i === now);
      });
    }
    rest();

    /* صور كل مجموعة تُطلب قبل دورها، وتُفك قبل أن تظهر */
    function load(o) {
      if (o.ready) return o.ready;
      if (!o.card.querySelector('img')) o.lit.before(cover(o));
      o.parts = o.s.items.map(function (t) {
        var src = SHOTS + t[0] + '.webp', size = { alt: '', width: t[1], height: t[2], decoding: 'async' };
        function img(cls) { return h('img', Object.assign({ class: cls, src: src }, size)); }
        var body = h('span', { class: 'st-body' }, h('span', { class: 'st-shade' }), img('st-echo'), img('st-shot'));
        var item = h('span', { class: 'st-item' + (t[4] ? ' is-front' : ''), style: '--k:' + t[3] + ';aspect-ratio:' + t[1] + '/' + t[2] }, body);
        o.group.append(item);
        return { item: item, body: body, front: t[4], src: src };
      });
      return (o.ready = Promise.all(Array.from(o.group.querySelectorAll('img')).concat(o.card.querySelector('img')).map(function (im) {
        return im.decode ? im.decode().catch(function () {}) : null;
      })));
    }

    function can() { return live && el.isConnected && !!el.animate && !still.matches; }
    function at(x, y, s, r) { return (touch ? '' : 'perspective(44em) ') + 'translate(' + x + 'em,' + y + 'em) scale(' + s + ')' + (touch ? '' : ' rotateY(' + r + 'deg)'); }
    var HERE = at(0, 0, 1, 0), LAND = 'cubic-bezier(.16,.84,.3,1)', AWAY = 'cubic-bezier(.5,0,.85,.5)';

    function enter(o, t0) {
      var run = [], last = o.parts.length - 1;
      o.parts.forEach(function (p, i) {
        var t = t0 + (last - i) * 85;
        run.push(move(p.body, 'transform', [[t, at(-4.2, -.5, .74, -34), LAND], [t + 860, HERE]]),
          move(p.body, 'opacity', [[t, 0], [t + 300, 1]]));
        /* انجراف كاميرا بطيء: القريب يتحرك أكثر من البعيد، فيظهر العمق */
        if (!touch) {
          var d = p.front ? .16 : .06;
          run.push(move(p.item, 'transform', [[0, 'translateX(' + -d + 'em)'], [SCENE, 'translateX(' + d + 'em)']]));
          p.item.style.transform = 'translateX(' + d + 'em)';
        }
      });
      /* لمعة واحدة على المنتج الأمامي الأكبر */
      if (!touch) {
        var hero = o.parts[o.s.items.reduce(function (m, t, i, a) { return t[4] && (!a[m][4] || t[3] * t[1] / t[2] > a[m][3] * a[m][1] / a[m][2]) ? i : m; }, 0)];
        if (!hero.gleam) {
          hero.gleam = h('i'); var url = 'url("' + hero.src + '")';
          var mask = h('span', { class: 'st-gleam' }, hero.gleam); mask.style.webkitMaskImage = url; mask.style.maskImage = url; hero.body.append(mask);
        }
        run.push(move(hero.gleam, 'transform', [[t0 + 1150, 'translateX(-130%)', 'cubic-bezier(.4,0,.3,1)'], [t0 + 2150, 'translateX(230%)']]));
      }
      return run;
    }
    /* إضاءة الكروت: الأوسط عند وصوله، ثم التالي، ثم السابق */
    function light() {
      return [0, 1, 2].map(function (p) {
        var o = list.filter(function (_, i) { return place(i) === p; })[0], t = p === 0 ? 900 * FAST : LONG * (p === 1 ? .5 : .74), e = 'ease-out';
        return track(o.lit, 'opacity', [[t, 0, e], [t + 180, .58, 'cubic-bezier(.3,0,.4,1)'], [t + 800, 0]], LONG);
      });
    }
    function leave(o) {
      var run = [], last = o.parts.length - 1;
      o.parts.forEach(function (p, i) {
        var t = (last - i) * 45;
        run.push(move(p.body, 'transform', [[t, HERE, AWAY], [t + 460, at(3.2, -.5, .76, 30)]]),
          move(p.body, 'opacity', [[t + 140, 1], [t + 440, 0]]));
      });
      return run;
    }
    function play(run, done) {
      Promise.all(run.map(function (a) { return a.finished; })).catch(function () {}).then(function () {
        done(); run.forEach(function (a) { a.cancel(); }); busy = false; next();
      });
    }
    /* أول ظهور للمنتجات */
    function begin() {
      if (begun) return; begun = true; busy = true;
      load(list[0]).then(function () {
        stage.classList.add('is-ready');
        if (can()) play(enter(list[0], 0).concat(light()), function () {}); else { busy = false; }
      });
    }
    function turn() {
      if (busy || !can() || n < 4) return;
      busy = true;
      var a = list[now], to = (now + 1) % n, b = list[to];
      Promise.all([load(b), load(list[(to + 1) % n])]).then(function () {
        if (!can()) { busy = false; return; }
        left--;
        var from = list.map(function (o, i) { return place(i); }), run = leave(a).concat(enter(b, 380));
        now = to; b.group.classList.add('is-on');
        list.forEach(function (o, i) {
          var p = from[i], q = place(i);
          if (p === 0) run.push(move(o.card, 'transform', [[0, spot(0), OUT], [660, spot(2)]]));
          else if (q === 0) run.push(move(o.card, 'transform', [[380, spot(1), 'cubic-bezier(.3,.1,.2,1)'], [1120, spot(0)]]));
          else if (q === 3) run.push(move(o.card, 'transform', [[0, spot(2)], [330, spot(3)]]), move(o.card, 'opacity', [[0, 1], [260, 0]]));
          else run.push(move(o.card, 'transform', [[620, spot(3), OUT], [1240, spot(1)]]), move(o.card, 'opacity', [[620, 0], [960, 1]]));
        });
        run = run.concat(light());
        run.push(move(a.halo, 'opacity', [[0, 1], [500, 0]]), move(b.halo, 'opacity', [[600, 0], [1150, 1]]));
        run.push(move(a.tint, 'opacity', [[0, 1], [800, 0]]), move(b.tint, 'opacity', [[300, 0], [1200, 1]]));
        /* الكرتان لا يتلامسان في هذه اللحظة، فيتبدل ترتيبهما دون أن يُلاحظ */
        setTimeout(function () { a.card.style.zIndex = 2; b.card.style.zIndex = 3; }, 430 * FAST);
        play(run, rest);
      });
    }
    function next() { if (left > 0 && can()) turn(); }
    /* عمق خفيف يتبع المؤشر على الكمبيوتر */
    function bind(door) {
      var f = 0;
      door.addEventListener('pointermove', function (e) {
        if (still.matches || f) return;
        f = requestAnimationFrame(function () {
          f = 0; var r = door.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
          room.style.transform = 'perspective(900px) rotateX(' + (-y * 4).toFixed(2) + 'deg) rotateY(' + (x * 9).toFixed(2) + 'deg)';
          el.style.transform = 'translate(' + (-x * 8).toFixed(1) + 'px,' + (-y * 5).toFixed(1) + 'px)';
        });
      });
      door.addEventListener('pointerleave', function () { cancelAnimationFrame(f); f = 0; room.style.transform = el.style.transform = ''; });
      door.addEventListener('mouseenter', function () { if (!left) { left = n; if (!busy) next(); } });
    }
    el.setLive = function (on) {
      live = on; stage.classList.toggle('is-live', on);
      if (!on) return;
      if (!bound && !touch && el.parentNode) { bound = true; bind(el.parentNode); }
      if (!left) left = n;
      if (begun && !busy) next();
    };
    var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 1200); };
    if (document.readyState === 'complete') idle(begin, { timeout: 3000 });
    else window.addEventListener('load', function () { idle(begin, { timeout: 3000 }); }, { once: true });
    return el;
  }

  /* تشغيل الحركة وهي ظاهرة فقط، وبحد أقصى لعدد الأبواب المتحركة معًا على الأجهزة الضعيفة أو اللمسية:
     الأكثر ظهورًا في الشاشة أولًا، والباقي يبقى تكوينًا ثابتًا. على الأجهزة القوية تتحرك كلها.
     اليد تبدأ حين يظهر معظمها، وعلى الأجهزة الضعيفة تنتظر بقية الرسوم حتى تنتهي حركتها، إلا مشهد المكتبة فيعمل معها. */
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
      if (cap < 4) live.forEach(function (n) { if (n.pending && n.pending(!n.classList.contains('is-live'))) live = new Set(Array.from(live).filter(function (x) { return x === n || x.classList.contains('fan'); })); });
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
    return function () { root.querySelectorAll('.fan,.art--pages').forEach(function (n) { if (n.setLive) n.setLive(false); }); io.disconnect(); document.removeEventListener('visibilitychange', apply); };
  }

  AR.homeArt = { pages: pages, podcast: podcast, quiz: quiz, fan: fan, watch: watch };
})();
