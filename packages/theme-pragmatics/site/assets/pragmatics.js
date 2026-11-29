/* Pragmatics runtime. Behaviour only: no copy, no colours, no brand. Colours are read from the theme tokens
   (CSS custom properties) at paint time, so changing a token changes every scene and frame. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || doc).querySelectorAll(s)); };

  /* ---------- palette from tokens ---------- */
  function hx(h) { h = String(h).trim().replace('#', ''); if (h.length === 3) h = h.replace(/(.)/g, '$1$1'); return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0]; }
  function mix(a, b, t) { return 'rgb(' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join(',') + ')'; }
  function palette(el) {
    var cs = getComputedStyle(el), v = function (n) { return cs.getPropertyValue(n).trim(); };
    var a = [v('--scene-1'), v('--scene-2'), v('--scene-3'), v('--scene-4')].filter(Boolean);
    var bg = v('--scene-bg') || v('--page-alt') || '#eeeeee';
    return { bg: bg, a: a.length ? a : [bg] };
  }
  function rng(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- 2D fallback painter ---------- */
  function shape2d(ctx, x, y, r, col, type) {
    var c = hx(col), W = [255, 255, 255], K = [10, 10, 20];
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.filter = 'blur(' + r * .18 + 'px)'; ctx.beginPath(); ctx.ellipse(x + r * .12, y + r * 1.05, r * .9, r * .16, 0, 0, 7); ctx.fill(); ctx.filter = 'none';
    var g = ctx.createRadialGradient(x - r * .38, y - r * .42, r * .08, x, y, r * 1.15);
    g.addColorStop(0, mix(c, W, .7)); g.addColorStop(.35, mix(c, W, .12)); g.addColorStop(.8, mix(c, K, .28)); g.addColorStop(1, mix(c, K, .5));
    ctx.fillStyle = g; ctx.beginPath();
    if (type === 'pill') { var w = r * 1.9, h = r * .95; if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h / 2, w, h, h); else ctx.rect(x - w / 2, y - h / 2, w, h); }
    else if (type === 'ring') { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); ctx.moveTo(x + r * .46, y); ctx.arc(x, y, r * .46, 0, 7, true); }
    else ctx.arc(x, y, r, 0, 7);
    ctx.fill('evenodd'); ctx.restore();
  }
  function paint2d(cv, spec, p, time) {
    var d = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth || cv.width / d, h = cv.clientHeight || cv.height / d;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    var ctx = cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h);
    var bg = hx(p.bg), dark = (bg[0] + bg[1] + bg[2]) / 3 < 110;
    if (spec.m !== 'hero') {
      var g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, mix(bg, [255, 255, 255], dark ? .06 : .35)); g.addColorStop(1, mix(bg, [0, 0, 0], dark ? .35 : .07));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    var R = rng(spec.s || 1), n = spec.m === 'hero' ? 7 : spec.m === 'orbs' ? 5 : spec.m === 'ring' ? 3 : 4, m = Math.min(w, h);
    for (var i = 0; i < n; i++) {
      var type = spec.m === 'pills' ? 'pill' : spec.m === 'ring' ? (i % 2 ? 'orb' : 'ring') : (i % 4 === 3 ? 'ring' : 'orb');
      var r = m * (.14 + R() * .2) * (spec.m === 'hero' ? .8 : 1), fx = .12 + R() * .76, fy = .2 + R() * .6, wob = time ? Math.sin(time / 1400 + i * 1.7) * m * .025 : 0;
      shape2d(ctx, w * fx, h * fy + wob, r, p.a[i % p.a.length], type);
    }
  }

  /* ---------- 3D: one shared WebGL renderer drawn into 2D canvases; the 2D painter is the fallback ---------- */
  var GL = null;
  function gl() {
    if (GL !== null) return GL;
    try {
      if (!window.THREE) throw 0;
      var r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.outputEncoding = THREE.sRGBEncoding; GL = r;
    } catch (e) { GL = false; }
    return GL;
  }
  function clay(c) { return new THREE.MeshStandardMaterial({ color: c, roughness: .58, metalness: 0 }); }
  function build(spec, p) {
    var sc = new THREE.Scene(), g = new THREE.Group(), R = rng(spec.s || 1), col = function (i) { return p.a[i % p.a.length]; }, FL = -1;
    sc.add(new THREE.HemisphereLight(0xffffff, 0x777777, .62));
    var d = new THREE.DirectionalLight(0xffffff, .95); d.position.set(-5, 8, 6); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); d.shadow.radius = 7; d.shadow.bias = -.0004;
    var sh = d.shadow.camera; sh.left = -9; sh.right = 9; sh.top = 9; sh.bottom = -9; sh.near = 1; sh.far = 30; sc.add(d);
    var fl = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: .2 })); fl.rotation.x = -Math.PI / 2; fl.position.y = FL; fl.receiveShadow = true; sc.add(fl);
    function add(geo, c, x, y, z, rx, ry, rz) { var m = new THREE.Mesh(geo, clay(c)); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; }
    function ball(r, c, x, z) { return add(new THREE.SphereGeometry(r, 48, 32), c, x, FL + r, z || 0); }
    function pill(r, len, c, x, y, rz, z) { return add(new THREE.CapsuleGeometry(r, len, 12, 32), c, x, y, z || 0, 0, 0, rz); }
    function ring(Rr, t, c, x, y, ry, z) { return add(new THREE.TorusGeometry(Rr, t, 32, 72), c, x, y, z || 0, 0, ry || 0, 0); }
    var j = function (a) { return (R() - .5) * a; };
    if (spec.m === 'hero') {
      ring(1.5, .55, col(0), 3.0, FL + 1.55, .35, -.4); ball(1.25, col(1), 5.4 + j(.2), .6); ball(.7, col(2), 1.9, 2);
      pill(.5, 1.6, col(3), 4.1, FL + .5, Math.PI / 2 + .05, 2); ball(.42, col(0), 6.2, 1.6); ball(.95, col(2), 7, -.8);
      pill(.45, 1.1, col(1), 2.5, FL + 1.2, .5, -1.2);
    } else if (spec.m === 'ring') {
      ring(1.35, .52, col(0), -.4, FL + 1.6, .25); ball(.62, col(1), 1.8 + j(.3), 1.2); ring(.8, .3, col(2), -2.4, FL + .3, 0, .8).rotation.x = Math.PI / 2;
    } else if (spec.m === 'pills') {
      pill(.5, 1.8, col(0), -.3, FL + .5, Math.PI / 2); pill(.5, 1.4, col(1), .5, FL + 1.5, Math.PI / 2 + .12); pill(.5, .9, col(2), -.7, FL + 2.5, Math.PI / 2 - .08); ball(.5, col(2), 2, 1.1);
    } else {
      ball(1.15, col(0), -1.3, 0); ball(.72, col(1), .4 + j(.2), .8); ball(.46, col(2), 1.3, 1.5); pill(.4, 1, col(3), 2.1, FL + .4, Math.PI / 2 + .2, -.5);
    }
    if (spec.m === 'hero') g.scale.setScalar(.74);
    sc.add(g); sc.userData.g = g; return sc;
  }
  function paint3d(cv, spec, p, time) {
    var r = gl(); if (!r) return false;
    var d = Math.min(devicePixelRatio || 1, 2), w = Math.round((cv.clientWidth || 300) * d), h = Math.round((cv.clientHeight || 300) * d); if (w < 2 || h < 2) return true;
    var key = JSON.stringify(spec) + p.bg + p.a.join(), o = cv._sc;
    if (!o || o.key !== key) { o = { key: key, sc: build(spec, p), cam: new THREE.PerspectiveCamera(spec.m === 'hero' ? 24 : 28, 1, .1, 100) }; cv._sc = o; }
    var hero = spec.m === 'hero', asp = w / h, t = Math.tan(o.cam.fov * Math.PI / 360), cx = hero ? -.55 : 0;
    o.cam.aspect = asp;
    var dist = hero ? 12 / (2 * t * asp) : 4.9 / (2 * t * Math.min(1, asp));
    o.cam.position.set(cx, hero ? 2.4 : 1.7, dist); o.cam.lookAt(cx, hero ? .1 : .15, 0); o.cam.updateProjectionMatrix();
    if (hero && time) o.sc.userData.g.rotation.y = Math.sin(time / 3200) * .08;
    r.setSize(w, h, false); r.render(o.sc, o.cam);
    var ctx = cv.getContext('2d'); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    var bg = hx(p.bg), dark = (bg[0] + bg[1] + bg[2]) / 3 < 110, gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, mix(bg, [255, 255, 255], dark ? .06 : .35)); gr.addColorStop(1, mix(bg, [0, 0, 0], dark ? .35 : .07));
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
    if (!hero) { ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(r.domElement, 0, 0, w, h); return true;
  }
  function paint(cv, time) {
    var spec = { m: cv.dataset.shape || 'orbs', s: parseInt(cv.dataset.seed, 10) || 1 };
    var p = cv._p || (cv._p = palette(cv));
    if (!paint3d(cv, spec, p, time)) paint2d(cv, spec, p, time);
  }
  function paintAll() { $$('canvas[data-scene]').forEach(function (cv) { cv._p = null; cv._sc = null; paint(cv, 0); }); }

  /* hero field: soft shapes that drift; pauses off screen and under reduced motion */
  var heroRaf = 0;
  function initHero() {
    var cv = $('.hero-field canvas'); if (!cv || reduced) return;
    var vis = true; new IntersectionObserver(function (e) { vis = e[0].isIntersecting; }).observe(cv);
    (function loop(t) { if (vis) paint(cv, t); heroRaf = requestAnimationFrame(loop); })(0);
  }

  /* ---------- header, menu ---------- */
  var hdr = $('#hdr'), ov = $('#overlay'), mb = $('#menuBtn');
  function closeMenu() { if (!ov) return; ov.classList.remove('open'); hdr.classList.remove('menu-open'); mb.setAttribute('aria-expanded', 'false'); mb.textContent = mb.dataset.open; ov.setAttribute('aria-hidden', 'true'); }
  if (mb) mb.addEventListener('click', function () { var o = !ov.classList.contains('open'); ov.classList.toggle('open', o); hdr.classList.toggle('menu-open', o); mb.setAttribute('aria-expanded', o); mb.textContent = o ? mb.dataset.close : mb.dataset.open; ov.setAttribute('aria-hidden', !o); });
  var file = (location.pathname.split('/').pop() || 'index.html');
  $$('[data-nav]').forEach(function (a) { var t = a.dataset.nav; if (t === file || (file.indexOf('case-') === 0 && t === 'work.html')) a.setAttribute('aria-current', 'page'); });
  var lastY = 0;
  if (hdr) addEventListener('scroll', function () { var y = scrollY; hdr.classList.toggle('is-scrolled', y > 40); hdr.classList.toggle('is-hidden', y > lastY && y > 600 && !(ov && ov.classList.contains('open'))); lastY = y; }, { passive: true });
  function initHeaderTheme() {
    if (!hdr) return;
    var secs = $$('[data-header-theme]');
    var hio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) hdr.classList.toggle('is-dark', e.target.dataset.headerTheme === 'dark'); }); }, { rootMargin: '0px 0px -94% 0px' });
    secs.forEach(function (s) { hio.observe(s); });
    var first = secs.filter(function (s) { var r = s.getBoundingClientRect(); return r.top <= 72 && r.bottom > 72; })[0];
    if (first) { hdr.style.transition = 'none'; hdr.classList.toggle('is-dark', first.dataset.headerTheme === 'dark'); void hdr.offsetWidth; requestAnimationFrame(function () { requestAnimationFrame(function () { hdr.style.transition = ''; }); }); }
  }

  /* ---------- reveal: visible at rest, hidden only once this script runs, with a fallback timer ---------- */
  function initReveal() {
    var items = $$('[data-reveal]'); if (!items.length) return;
    if (!('IntersectionObserver' in window) || reduced) { items.forEach(function (e) { e.classList.add('is-visible'); }); return; }
    root.classList.add('reveal-ready');
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); } }); }, { threshold: .15, rootMargin: '0px 0px -5% 0px' });
    items.forEach(function (e) { var r = e.getBoundingClientRect(); if (r.top < innerHeight) e.classList.add('is-visible'); else io.observe(e); });
    setTimeout(function () { items.forEach(function (e) { e.classList.add('is-visible'); }); }, 2500);
  }

  /* ---------- work rows: tag filter built from the rows, cursor-following preview ---------- */
  function initRows() {
    var rows = $$('#rows .row'); if (!rows.length) return;
    var tabs = $('[data-tabs]');
    if (tabs) {
      var tags = [];
      rows.forEach(function (r) { r.dataset.tags.split(',').forEach(function (t) { t = t.trim(); if (t && tags.indexOf(t) < 0) tags.push(t); }); });
      var all = tabs.dataset.all || '';
      var list = [all].concat(tags);
      tabs.innerHTML = list.map(function (t, i) { return '<button type="button" data-tag="' + (i ? t.replace(/"/g, '&quot;') : '') + '" aria-pressed="' + (i === 0) + '">' + t.replace(/</g, '&lt;') + '</button>'; }).join('');
      $$('button', tabs).forEach(function (b) { b.addEventListener('click', function () {
        $$('button', tabs).forEach(function (o) { o.setAttribute('aria-pressed', o === b); });
        rows.forEach(function (r) { var has = !b.dataset.tag || r.dataset.tags.split(',').map(function (t) { return t.trim(); }).indexOf(b.dataset.tag) > -1; r.hidden = !has; });
      }); });
    }
    if (!matchMedia('(hover:hover)').matches) return;
    var pv = doc.createElement('div'); pv.className = 'preview'; pv.innerHTML = '<canvas></canvas>'; doc.body.appendChild(pv);
    var pc = $('canvas', pv), tx = 0, ty = 0, x = 0, y = 0, on = false, raf = 0;
    function tick() { x += (tx - x) * .12; y += (ty - y) * .12; pv.style.transform = 'translate3d(' + (x + 36) + 'px,' + Math.max(96, y - 145) + 'px,0) scale(' + (on ? 1 : .92) + ')'; raf = on ? requestAnimationFrame(tick) : 0; }
    rows.forEach(function (r) {
      r.addEventListener('mouseenter', function (e) {
        pv.className = 'preview tone-' + r.dataset.tone; pc._p = null; pc._sc = null;
        pc.dataset.shape = r.dataset.shape; pc.dataset.seed = r.dataset.seed; paint(pc, 0);
        tx = x = e.clientX; ty = y = e.clientY; on = true; pv.classList.add('on'); if (!raf) tick();
      });
      r.addEventListener('mousemove', function (e) { tx = e.clientX; ty = e.clientY; });
      r.addEventListener('mouseleave', function () { on = false; pv.classList.remove('on'); });
    });
  }

  /* ---------- faq, slider, form, year ---------- */
  function initFaq() { $$('.faq button').forEach(function (b) { b.addEventListener('click', function () { var o = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', o); doc.getElementById(b.getAttribute('aria-controls')).classList.toggle('open', o); }); }); }
  function initSlider() {
    $$('.blk').forEach(function (sec) {
      var s = $('.slider', sec); if (!s) return;
      $$('[data-slide]', sec).forEach(function (b) { b.addEventListener('click', function () { s.scrollBy({ left: (+b.dataset.slide) * (s.firstElementChild.getBoundingClientRect().width + 20), behavior: 'smooth' }); }); });
      s.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') s.scrollBy({ left: 400, behavior: 'smooth' }); if (e.key === 'ArrowLeft') s.scrollBy({ left: -400, behavior: 'smooth' }); });
    });
  }
  function initForm() {
    var f = $('#brief'); if (!f) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var st = $('#f-status'), t = f.name.value + '\n' + f.need.value + '\n\n' + f.msg.value;
      if (!f.msg.value.trim()) { st.textContent = f.dataset.empty; f.msg.focus(); return; }
      if (f.dataset.mailto) { location.href = 'mailto:' + f.dataset.mailto + '?subject=' + encodeURIComponent(f.need.value) + '&body=' + encodeURIComponent(t); return; }
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { st.textContent = f.dataset.ok; }, function () { st.textContent = f.dataset.blocked; });
    });
  }
  $$('[data-year]').forEach(function (e) { e.textContent = new Date().getFullYear(); });

  addEventListener('resize', function () { paintAll(); });
  paintAll(); initHero(); initReveal(); initHeaderTheme(); initRows(); initFaq(); initSlider(); initForm();
})();
