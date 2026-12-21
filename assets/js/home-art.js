/* الصفحة الرئيسية: رسوم متحركة خفيفة داخل أبواب الأقسام، وبطاقات «تابع من حيث توقفت» للفيديو والبودكاست.
   الحركة كلها CSS (transform وopacity)، وتعمل فقط حين يكون الباب ظاهرًا في الشاشة والتبويب نشطًا.
   لا يُطلب هنا فيديو ولا صوت: بوسترات مصغّرة موجودة أصلًا، وأغلفة إضافية صغيرة تُحمَّل بعد الخمول. */
(function () {
  'use strict';
  var AR = window.AR, h = AR.h;

  /* اليد: SVG مضمّن (لا طلب شبكة، ولا يُحتسب كأكبر صورة مرسومة LCP). مصدره tools/hand.svg */
  var HAND = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 270" aria-hidden="true" focusable="false"><defs><linearGradient id="skinH" gradientUnits="userSpaceOnUse" x1="56" x2="146" y1="0" y2="0"><stop offset="0" stop-color="#E6AC84"/><stop offset=".28" stop-color="#F5C8A4"/><stop offset=".6" stop-color="#EAB48C"/><stop offset=".88" stop-color="#C98A63"/><stop offset="1" stop-color="#B27350"/></linearGradient><linearGradient id="skinV" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><linearGradient id="palm" gradientUnits="userSpaceOnUse" x1="56" x2="146" y1="0" y2="0"><stop offset="0" stop-color="#E6AC84"/><stop offset=".28" stop-color="#F5C8A4"/><stop offset=".6" stop-color="#EAB48C"/><stop offset=".88" stop-color="#C98A63"/><stop offset="1" stop-color="#B27350"/></linearGradient><linearGradient id="palmV" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#7A3F26" stop-opacity=".18"/></linearGradient><linearGradient id="nail" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#FBE4DA"/><stop offset="1" stop-color="#EDBFAE"/></linearGradient><linearGradient id="sleeve" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#1E4D9E"/><stop offset=".55" stop-color="#143A7F"/><stop offset="1" stop-color="#0B2352"/></linearGradient><linearGradient id="cuff" x1="0" x2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D6DFEF"/></linearGradient><radialGradient id="knuck" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><radialGradient id="shade" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#5A2A18" stop-opacity=".3"/><stop offset="1" stop-color="#5A2A18" stop-opacity="0"/></radialGradient><filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6"/></filter></defs><path d="M70,200 L130,200 L128,238 L72,238 Z" fill="url(#palm)"/><path d="M70,200 L130,200 L128,238 L72,238 Z" fill="url(#palmV)"/><g transform="rotate(-38 72 190)"><g transform="rotate(0 72 204)"><path d="M57.5,204 L59.5,124.5 C59.5,116.4 65.1,112.0 72.0,112.0 C78.9,112.0 84.5,116.4 84.5,124.5 L86.5,204 Z" fill="url(#skinH)"/><path d="M57.5,204 L59.5,124.5 C59.5,116.4 65.1,112.0 72.0,112.0 C78.9,112.0 84.5,116.4 84.5,124.5 L86.5,204 Z" fill="url(#skinV)"/><path d="M62.0,148.8 q10.0,3.2 19.9,0" fill="none" stroke="#7A3F26" stroke-opacity="0.3" stroke-width="1.1" stroke-linecap="round"/><path d="M63.5,151.2 q8.5,3.2 16.9,0" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2" stroke-linecap="round"/><path d="M61.0,176.4 q11.0,3.2 22.0,0" fill="none" stroke="#7A3F26" stroke-opacity="0.3" stroke-width="1.1" stroke-linecap="round"/><path d="M62.5,178.8 q9.5,3.2 19.0,0" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2" stroke-linecap="round"/><path d="M62.9,123.2 Q62.9,115.2 72.0,115.2 Q81.1,115.2 81.1,123.2 L79.9,134.2 Q72.0,136.2 64.1,134.2 Z" fill="url(#nail)" stroke="#9A5B43" stroke-opacity=".35" stroke-width=".7"/><path d="M65.9,120.2 Q66.4,117.8 71.0,117.6" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/><path d="M63.9,136.7 Q72.0,140.2 80.1,136.7" fill="none" stroke="#8C4F36" stroke-opacity=".28" stroke-width="1"/></g></g><g transform="rotate(-3 70 150)"><path d="M57.5,150 L59.2,50.8 C59.2,43.8 64.1,40.0 70.0,40.0 C75.9,40.0 80.8,43.8 80.8,50.8 L82.5,150 Z" fill="url(#skinH)"/><path d="M57.5,150 L59.2,50.8 C59.2,43.8 64.1,40.0 70.0,40.0 C75.9,40.0 80.8,43.8 80.8,50.8 L82.5,150 Z" fill="url(#skinV)"/><path d="M61.8,84.0 q8.2,3.2 16.5,0" fill="none" stroke="#7A3F26" stroke-opacity="0.3" stroke-width="1.1" stroke-linecap="round"/><path d="M63.2,86.4 q6.8,3.2 13.5,0" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2" stroke-linecap="round"/><path d="M60.9,117.0 q9.1,3.2 18.2,0" fill="none" stroke="#7A3F26" stroke-opacity="0.3" stroke-width="1.1" stroke-linecap="round"/><path d="M62.4,119.4 q7.6,3.2 15.2,0" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2" stroke-linecap="round"/><path d="M62.6,51.2 Q62.6,43.2 70.0,43.2 Q77.3,43.2 77.3,51.2 L76.1,62.2 Q70.0,64.2 63.9,62.2 Z" fill="url(#nail)" stroke="#9A5B43" stroke-opacity=".35" stroke-width=".7"/><path d="M65.7,48.2 Q66.2,45.8 69.0,45.6" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/><path d="M63.6,64.7 Q70.0,68.2 76.3,64.7" fill="none" stroke="#8C4F36" stroke-opacity=".28" stroke-width="1"/></g><g transform="rotate(-0.8 93 150)"><path d="M80.5,150 L82.2,36.8 C82.2,29.8 87.1,26.0 93.0,26.0 C98.9,26.0 103.8,29.8 103.8,36.8 L105.5,150 Z" fill="url(#skinH)"/><path d="M80.5,150 L82.2,36.8 C82.2,29.8 87.1,26.0 93.0,26.0 C98.9,26.0 103.8,29.8 103.8,36.8 L105.5,150 Z" fill="url(#skinV)"/><path d="M84.8,75.6 q8.2,3.2 16.5,0" fill="none" stroke="#7A3F26" stroke-opacity="0.3" stroke-width="1.1" stroke-linecap="round"/><path d="M86.2,78.0 q6.8,3.2 13.5,0" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2" stroke-linecap="round"/><path d="M83.9,112.8 q9.1,3.2 18.2,0" fill="none" stroke="#7A3F26" stroke-opacity="0.3" stroke-width="1.1" stroke-linecap="round"/><path d="M85.4,115.2 q7.6,3.2 15.2,0" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2" stroke-linecap="round"/><path d="M85.7,37.2 Q85.7,29.2 93.0,29.2 Q100.4,29.2 100.4,37.2 L99.2,48.2 Q93.0,50.2 86.9,48.2 Z" fill="url(#nail)" stroke="#9A5B43" stroke-opacity=".35" stroke-width=".7"/><path d="M88.7,34.2 Q89.2,31.8 92.0,31.6" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/><path d="M86.7,50.7 Q93.0,54.2 99.4,50.7" fill="none" stroke="#8C4F36" stroke-opacity=".28" stroke-width="1"/></g><g transform="rotate(1.4 115.5 150)"><path d="M103.5,150 L105.2,48.3 C105.2,41.6 109.8,38.0 115.5,38.0 C121.2,38.0 125.8,41.6 125.8,48.3 L127.5,150 Z" fill="url(#skinH)"/><path d="M103.5,150 L105.2,48.3 C105.2,41.6 109.8,38.0 115.5,38.0 C121.2,38.0 125.8,41.6 125.8,48.3 L127.5,150 Z" fill="url(#skinV)"/><path d="M107.7,82.8 q7.8,3.2 15.6,0" fill="none" stroke="#7A3F26" stroke-opacity="0.3" stroke-width="1.1" stroke-linecap="round"/><path d="M109.2,85.2 q6.3,3.2 12.6,0" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2" stroke-linecap="round"/><path d="M106.8,116.4 q8.7,3.2 17.3,0" fill="none" stroke="#7A3F26" stroke-opacity="0.3" stroke-width="1.1" stroke-linecap="round"/><path d="M108.3,118.8 q7.2,3.2 14.3,0" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2" stroke-linecap="round"/><path d="M108.6,49.2 Q108.6,41.2 115.5,41.2 Q122.4,41.2 122.4,49.2 L121.2,60.2 Q115.5,62.2 109.8,60.2 Z" fill="url(#nail)" stroke="#9A5B43" stroke-opacity=".35" stroke-width=".7"/><path d="M111.6,46.2 Q112.1,43.8 114.5,43.6" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/><path d="M109.6,62.7 Q115.5,66.2 121.4,62.7" fill="none" stroke="#8C4F36" stroke-opacity=".28" stroke-width="1"/></g><g transform="rotate(3.5 133 140)"><path d="M122.5,140 L124.0,79.0 C124.0,73.2 128.0,70.0 133.0,70.0 C138.0,70.0 142.0,73.2 142.0,79.0 L143.5,140 Z" fill="url(#skinH)"/><path d="M122.5,140 L124.0,79.0 C124.0,73.2 128.0,70.0 133.0,70.0 C138.0,70.0 142.0,73.2 142.0,79.0 L143.5,140 Z" fill="url(#skinV)"/><path d="M126.5,98.0 q6.5,3.2 13.1,0" fill="none" stroke="#7A3F26" stroke-opacity="0.3" stroke-width="1.1" stroke-linecap="round"/><path d="M128.0,100.4 q5.0,3.2 10.1,0" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2" stroke-linecap="round"/><path d="M125.7,119.0 q7.3,3.2 14.5,0" fill="none" stroke="#7A3F26" stroke-opacity="0.3" stroke-width="1.1" stroke-linecap="round"/><path d="M127.2,121.4 q5.8,3.2 11.5,0" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2" stroke-linecap="round"/><path d="M127.4,81.2 Q127.4,73.2 133.0,73.2 Q138.6,73.2 138.6,81.2 L137.4,92.2 Q133.0,94.2 128.6,92.2 Z" fill="url(#nail)" stroke="#9A5B43" stroke-opacity=".35" stroke-width=".7"/><path d="M130.4,78.2 Q130.9,75.8 132.0,75.6" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/><path d="M128.4,94.7 Q133.0,98.2 137.6,94.7" fill="none" stroke="#8C4F36" stroke-opacity=".28" stroke-width="1"/></g><path d="M58,140 C57,160 58,184 70,208 L130,208 C143,186 148,160 146,142 C144,132 140,126 134,125 L66,125 C61,128 59,134 58,140 Z" fill="url(#palm)"/><path d="M58,140 C57,160 58,184 70,208 L130,208 C143,186 148,160 146,142 C144,132 140,126 134,125 L66,125 C61,128 59,134 58,140 Z" fill="url(#palmV)"/><path d="M58,140 C57,160 58,184 70,208" fill="none" stroke="#7A3F26" stroke-opacity=".14" stroke-width="1.4" filter="url(#soft)"/><path d="M81.6,142 L80.7,70 " stroke="#6B3320" stroke-opacity=".28" stroke-width="1.4" filter="url(#soft)" fill="none"/><path d="M104.2,142 L104.0,70 " stroke="#6B3320" stroke-opacity=".28" stroke-width="1.4" filter="url(#soft)" fill="none"/><path d="M125.6,142 L126.6,70 " stroke="#6B3320" stroke-opacity=".28" stroke-width="1.4" filter="url(#soft)" fill="none"/><ellipse cx="70" cy="142" rx="10" ry="8" fill="url(#knuck)"/><ellipse cx="93" cy="138" rx="10" ry="8" fill="url(#knuck)"/><ellipse cx="115" cy="141" rx="10" ry="8" fill="url(#knuck)"/><ellipse cx="134" cy="148" rx="10" ry="8" fill="url(#knuck)"/><path d="M74,146 Q78.0,176 82,204" fill="none" stroke="#7A3F26" stroke-opacity=".10" stroke-width="2.4" stroke-linecap="round" filter="url(#soft)"/><path d="M76,147 Q80.0,176 84,204" fill="none" stroke="#fff" stroke-opacity=".10" stroke-width="1.6" stroke-linecap="round"/><path d="M95,146 Q96.5,176 98,204" fill="none" stroke="#7A3F26" stroke-opacity=".10" stroke-width="2.4" stroke-linecap="round" filter="url(#soft)"/><path d="M97,147 Q98.5,176 100,204" fill="none" stroke="#fff" stroke-opacity=".10" stroke-width="1.6" stroke-linecap="round"/><path d="M116,146 Q114.0,176 112,204" fill="none" stroke="#7A3F26" stroke-opacity=".10" stroke-width="2.4" stroke-linecap="round" filter="url(#soft)"/><path d="M118,147 Q116.0,176 114,204" fill="none" stroke="#fff" stroke-opacity=".10" stroke-width="1.6" stroke-linecap="round"/><path d="M74,222 Q100,228 126,222" fill="none" stroke="#7A3F26" stroke-opacity=".25" stroke-width="1.2" stroke-linecap="round"/><path d="M66,232 L134,232 L141,246 L59,246 Z" fill="url(#cuff)"/><path d="M59,246 L141,246 L146,270 L54,270 Z" fill="url(#sleeve)"/><path d="M66,232 L134,232" stroke="#9FB1D3" stroke-opacity=".8" stroke-width="1"/><path d="M59,246 L141,246" stroke="#0B2352" stroke-opacity=".22" stroke-width="1.5"/></svg>';

  /* الدروس المرئية: بوسترات كصفحات مكدّسة، يمرّر عليها إصبع فتصغر الحالية وتكبر التالية */
  function pages(M) {
    var posters = [];
    M.forEach(function (p) { (p.lessons || []).forEach(function (l) { if (l.poster) posters.push(l.poster); }); });
    if (!posters.length) return null;
    var n = 3, items = [];
    for (var i = 0; i < n; i++) items.push(h('span', { class: 'pg' }, h('img', { src: posters[i % posters.length], alt: '', width: 320, height: 180, decoding: 'async' })));
    return h('span', { class: 'art art--pages', 'aria-hidden': 'true' }, items, h('span', { class: 'hand', html: HAND }));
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
      root.querySelectorAll('.fan,.art').forEach(function (n) { n.classList.toggle('is-live', live.has(n)); });
    }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) ratio.set(e.target, e.intersectionRatio); else ratio.delete(e.target); });
      apply();
    }, { threshold: [0.1, 0.35, 0.6, 0.9] });
    root.querySelectorAll('.fan,.art').forEach(function (n) { io.observe(n); });
    document.addEventListener('visibilitychange', apply);
    return function () { io.disconnect(); document.removeEventListener('visibilitychange', apply); };
  }

  AR.homeArt = { pages: pages, podcast: podcast, quiz: quiz, fan: fan, watch: watch };
})();
