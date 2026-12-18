/* Datum Detail Co. sample site: all motion is drawn in code, no libraries.
   1. hero: paint-correction lab (canvas + slider)
   2. packages: spec sheet that re-sets its values per selection
   3. process: scroll-linked time cursor over a two-day job
   4. coating: cross-section that assembles with scroll (CSS scroll timeline, JS fallback)
   5. coating: water-beading test (canvas)
   ?shot gives static "after" states; prefers-reduced-motion gives still frames with opt-in play. */
(() => {
  "use strict";
  const root = document.documentElement;
  root.classList.remove("no-js"); root.classList.add("js");
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const q = location.search;
  const shot = /[?&]shot\b/.test(q);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const still = shot || reduced;
  if (shot) root.classList.add("shot");
  if (still) root.classList.add("rm");
  if (/[?&]notes\b/.test(q)) document.body.classList.add("show-notes");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const mulberry = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const inView = (el, cb, margin = "0px") => { if (!("IntersectionObserver" in window)) { cb(true); return; } new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), { rootMargin: margin }).observe(el); };
  const DPR = () => Math.min(2, window.devicePixelRatio || 1);

  /* ---------------- nav ---------------- */
  const nav = $(".nav"), mbar = $(".mbar");
  const onScrollNav = () => { nav.classList.toggle("solid", scrollY > 8); if (mbar) mbar.classList.toggle("show", scrollY > 640); };
  addEventListener("scroll", onScrollNav, { passive: true }); onScrollNav();
  const burger = $(".burger");
  const setMenu = open => {
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", open);
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.style.overflow = open ? "hidden" : "";
    ["main", ".foot", ".mbar", ".sample-bar", ".skip"].forEach(s => { const el = $(s); if (el) el.inert = open; });
    if (open) $("#menu a").focus();
  };
  burger.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  $$(".links a").forEach(a => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); burger.focus(); } });
  addEventListener("resize", () => { if (innerWidth > 1180 && nav.classList.contains("open")) setMenu(false); });
  if (/[?&]menu\b/.test(q)) setMenu(true);
  if ("IntersectionObserver" in window) {
    const map = new Map($$(".links a[href^='#']").map(a => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver(es => es.forEach(e => { const a = map.get(e.target.id); if (!a) return; a.classList.toggle("cur", e.isIntersecting); if (e.isIntersecting) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); }), { rootMargin: "-45% 0px -50% 0px" });
    map.forEach((a, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* play/pause button helper (shared by both canvases) */
  const toggleBtn = (btn, labels) => {
    btn.hidden = false;
    return playing => { btn.dataset.paused = !playing; $(".pb-txt", btn).textContent = playing ? labels[0] : labels[1]; };
  };

  /* ================= 1. PAINT-CORRECTION LAB ================= */
  const lab = $("#lab");
  if (lab) {
    const stage = $(".lab-stage", lab), cv = $(".lab-cv", lab), g = cv.getContext("2d");
    const handle = $(".lab-handle", lab), pctOut = $("#labPct"), btn = $("#labPlay"), tagL = $(".lab-tag-l", lab), tagR = $(".lab-tag-r", lab);
    const VW = 1000, VH = 688; // virtual space the scratches are generated in
    const rnd = mulberry(4417);
    // swirl field: buffer holograms (arcs around a pad centre) plus random wash marring
    const segs = [];
    for (let c = 0; c < 30; c++) {
      const cx = -80 + rnd() * (VW + 160), cy = -40 + rnd() * (VH + 80), n = 26 + (rnd() * 30 | 0);
      for (let k = 0; k < n; k++) {
        const r = 12 + rnd() * 150, a0 = rnd() * Math.PI * 2, span = .25 + rnd() * .9, w = .45 + rnd() * .55;
        const steps = Math.max(2, Math.round(r * span / 9));
        for (let s = 0; s < steps; s++) {
          const a = a0 + span * (s / steps), b = a0 + span * ((s + 1) / steps);
          const x1 = cx + Math.cos(a) * r, y1 = cy + Math.sin(a) * r, x2 = cx + Math.cos(b) * r, y2 = cy + Math.sin(b) * r;
          if ((x1 < -10 && x2 < -10) || (x1 > VW + 10 && x2 > VW + 10) || (y1 < -10 && y2 < -10) || (y1 > VH + 10 && y2 > VH + 10)) continue;
          segs.push(seg(x1, y1, x2, y2, w));
        }
      }
    }
    for (let k = 0; k < 900; k++) {
      const x = rnd() * VW, y = rnd() * VH, a = rnd() * Math.PI, L = 6 + rnd() * 26;
      segs.push(seg(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, .35 + rnd() * .5));
    }
    function seg(x1, y1, x2, y2, w) { const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1; return { x1, y1, x2, y2, mx: (x1 + x2) / 2, my: (y1 + y2) / 2, ux: dx / l, uy: dy / l, w }; }
    // two deep scratches that a safe correction leaves behind (honest)
    const deep = [[612, 420, 742, 392], [190, 520, 268, 548]];

    let W = 0, H = 0, dpr = 1, clean = null, dull = null;
    let pos = still ? (shot ? .5 : .46) : .08;
    const light = { x: shot ? .66 : .6, y: .38, tx: .6, ty: .38 }, follow = { on: false };
    let playing = !still, visible = false, raf = 0, last = 0, t0 = 0, dirty = true;

    // a palm silhouette for the reflection: tapered trunk, drooping filled fronds
    const palm = (c, x, y, s, H, lean) => {
      c.save(); c.translate(x, y); c.scale(s, s);
      c.beginPath(); c.moveTo(-4.5, 0); c.quadraticCurveTo(lean * .35 - 3.5, -H * .5, lean - 2.2, -H); c.lineTo(lean + 2.2, -H); c.quadraticCurveTo(lean * .35 + 3.5, -H * .5, 4.5, 0); c.fill();
      const cx = lean, cy = -H;
      for (let i = 0; i < 13; i++) {
        const a = -Math.PI * .97 + i * (Math.PI * 1.94 / 12), L = 40 + ((i * 37) % 3) * 9;
        const tx = cx + Math.cos(a) * L, ty = cy + Math.sin(a) * L * .42 + L * .38;
        const mx = cx + Math.cos(a) * L * .55, my = cy + Math.sin(a) * L * .42 - 9;
        const nx = -Math.sin(a) * 4.2, ny = Math.cos(a) * 4.2;
        c.beginPath(); c.moveTo(cx, cy); c.quadraticCurveTo(mx + nx, my + ny, tx, ty); c.quadraticCurveTo(mx - nx, my - ny, cx, cy); c.fill();
      }
      c.restore();
    };
    // a black front door reflecting a Scottsdale street: canopy edge, bright sky, palms on the horizon, dark ground
    function scene(c, w, h) {
      const s = w / VW, hz = x => h * (.35 + .4 * Math.pow(x / w - .46, 2));
      let gr = c.createLinearGradient(0, h * .3, 0, h);
      gr.addColorStop(0, "#0b0d0f"); gr.addColorStop(.5, "#060708"); gr.addColorStop(1, "#040506");
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      // sky down to the horizon
      c.save(); c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0);
      for (let i = 40; i >= 0; i--) { const x = w * i / 40; c.lineTo(x, hz(x)); }
      c.closePath(); c.clip();
      gr = c.createLinearGradient(0, 0, 0, h * .44);
      gr.addColorStop(0, "rgba(140,156,166,.33)"); gr.addColorStop(.65, "rgba(186,200,208,.48)"); gr.addColorStop(1, "rgba(228,235,239,.57)");
      c.fillStyle = gr; c.fillRect(0, 0, w, h * .5);
      // low rooflines and palms standing on the horizon
      c.fillStyle = "#090b0d";
      c.beginPath(); c.moveTo(0, h);
      const roof = [[0, 10], [.08, 10], [.08, 22], [.2, 22], [.24, 14], [.4, 14], [.4, 6], [.55, 6], [.58, 18], [.74, 18], [.74, 9], [.9, 9], [.93, 16], [1, 16]];
      roof.forEach(([fx, hh]) => c.lineTo(fx * w, hz(fx * w) - hh * s));
      c.lineTo(w, h); c.fill();
      palm(c, w * .16, hz(w * .16) - 8 * s, s, 150, -10); palm(c, w * .23, hz(w * .23) - 6 * s, s * .82, 128, 8);
      palm(c, w * .52, hz(w * .52) - 4 * s, s * .62, 120, 4); palm(c, w * .8, hz(w * .8) - 10 * s, s * .95, 160, 12); palm(c, w * .87, hz(w * .87) - 8 * s, s * .7, 110, -6);
      c.restore();
      // canopy hem across the top, with the light catching its edge
      const cy = x => h * (.075 + .12 * Math.pow(x / w - .46, 2));
      c.fillStyle = "#08090b"; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); for (let i = 30; i >= 0; i--) { const x = w * i / 30; c.lineTo(x, cy(x)); } c.fill();
      c.strokeStyle = "rgba(225,232,236,.42)"; c.lineWidth = 1.6 * s; c.beginPath(); for (let i = 0; i <= 30; i++) { const x = w * i / 30; i ? c.lineTo(x, cy(x) + s) : c.moveTo(x, cy(x) + s); } c.stroke();
      // an inspection light bar on its stand, reflected low on the door
      c.strokeStyle = "rgba(236,240,238,.5)"; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(w * .06, h * .63); c.quadraticCurveTo(w * .5, h * .6, w * .97, h * .66); c.stroke();
      // broad sheen showing the curve of the door skin
      gr = c.createRadialGradient(w * .32, h * .62, 0, w * .32, h * .62, w * .5); gr.addColorStop(0, "rgba(150,166,176,.07)"); gr.addColorStop(1, "rgba(150,166,176,0)");
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      // body crease with its shadow
      const cr = x => h * (.81 - .05 * Math.sin(Math.PI * x / w));
      c.strokeStyle = "rgba(220,228,230,.5)"; c.lineWidth = 1.4 * s; c.beginPath(); for (let i = 0; i <= 30; i++) { const x = w * i / 30; i ? c.lineTo(x, cr(x)) : c.moveTo(x, cr(x)); } c.stroke();
      gr = c.createLinearGradient(0, h * .76, 0, h * .95); gr.addColorStop(0, "rgba(0,0,0,.55)"); gr.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = gr; c.beginPath(); for (let i = 0; i <= 30; i++) { const x = w * i / 30; i ? c.lineTo(x, cr(x) + 2 * s) : c.moveTo(x, cr(x) + 2 * s); } c.lineTo(w, h); c.lineTo(0, h); c.fill();
      // metallic flake
      const fr = mulberry(77);
      for (let i = 0; i < w * h / 800; i++) { c.fillStyle = `rgba(200,215,225,${.03 + fr() * .08})`; c.fillRect(fr() * w, fr() * h, 1, 1); }
      // edge falloff
      gr = c.createRadialGradient(w * .5, h * .5, h * .3, w * .5, h * .5, w * .78); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.5)");
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    }
    const make = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
    const small0 = src => { const t = make(Math.max(2, src.width >> 4), Math.max(2, src.height >> 4)); t.getContext("2d").drawImage(src, 0, 0, t.width, t.height); return t; };
    function build() {
      const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
      clean = make(pw, ph); scene(clean.getContext("2d"), pw, ph);
      // as-found paint: the same scene seen through haze, so every reflection goes soft
      dull = make(pw, ph); const dc = dull.getContext("2d");
      if (typeof dc.filter === "string") { dc.drawImage(small0(clean), 0, 0, pw, ph); dc.filter = `blur(${Math.round(9 * pw / VW)}px)`; dc.drawImage(clean, 0, 0); dc.filter = "none"; }
      if (typeof dc.filter !== "string" || dc.getImageData(pw >> 1, 2, 1, 1).data[3] === 0) {
        // no canvas filters: blur by halving down and scaling back up
        let src = clean, w = pw, h = ph;
        const steps = [];
        for (let i = 0; i < 4; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); const t = make(w, h), tc = t.getContext("2d"); tc.imageSmoothingQuality = "high"; tc.drawImage(src, 0, 0, w, h); steps.push(t); src = t; }
        for (let i = steps.length - 2; i >= 0; i--) { const t = steps[i], tc = t.getContext("2d"); tc.clearRect(0, 0, t.width, t.height); tc.drawImage(src, 0, 0, t.width, t.height); src = t; }
        dc.imageSmoothingQuality = "high"; dc.drawImage(src, 0, 0, pw, ph);
      }
      dc.fillStyle = "rgba(118,130,138,.075)"; dc.fillRect(0, 0, pw, ph);
      // faint marring everywhere, visible even away from the lamp
      const k = pw / VW; dc.strokeStyle = "rgba(210,220,226,.05)"; dc.lineWidth = Math.max(1, k * .9); dc.beginPath();
      for (const s of segs) { dc.moveTo(s.x1 * k, s.y1 * k); dc.lineTo(s.x2 * k, s.y2 * k); } dc.stroke();
    }
    function size() {
      const r = stage.getBoundingClientRect(); if (!r.width) return;
      if (clean && r.width === W && r.height === H && DPR() === dpr) return;
      dpr = DPR(); W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      build(); dirty = true; draw();
    }
    const B = 9, paths = new Array(B);
    function draw() {
      if (!clean) return;
      const pw = cv.width, ph = cv.height, k = pw / VW, xl = Math.round(pos * pw);
      const lx = light.x * pw, ly = light.y * ph;
      g.globalCompositeOperation = "source-over";
      g.drawImage(clean, 0, 0);
      // right of the line: as found
      g.save(); g.beginPath(); g.rect(xl, 0, pw - xl, ph); g.clip();
      g.drawImage(dull, 0, 0);
      g.globalCompositeOperation = "lighter";
      let gr = g.createRadialGradient(lx, ly, 0, lx, ly, 150 * k); gr.addColorStop(0, "rgba(210,220,225,.32)"); gr.addColorStop(.4, "rgba(210,220,225,.14)"); gr.addColorStop(.7, "rgba(210,220,225,.04)"); gr.addColorStop(1, "rgba(210,220,225,0)");
      g.fillStyle = gr; g.fillRect(lx - 150 * k, ly - 150 * k, 300 * k, 300 * k);
      gr = g.createRadialGradient(lx, ly, 0, lx, ly, 24 * k); gr.addColorStop(0, "rgba(255,255,255,.75)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.fillRect(lx - 24 * k, ly - 24 * k, 48 * k, 48 * k);
      // swirls light up only where the scratch runs at right angles to the lamp
      const R = 330, R2 = R * R, vx0 = light.x * VW, vy0 = light.y * VH * (VW / VW), xlv = pos * VW - 12;
      for (let i = 0; i < B; i++) paths[i] = null;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i]; if (s.mx < xlv) continue;
        const dx = vx0 - s.mx, dy = light.y * VH - s.my, d2 = dx * dx + dy * dy; if (d2 > R2) continue;
        const d = Math.sqrt(d2) || 1, dot = (dx * s.ux + dy * s.uy) / d;
        const a = Math.exp(-(dot * dot) / .02) * Math.pow(1 - d / R, 1.5) * s.w * (d < 30 ? d / 30 : 1);
        if (a < .04) continue;
        const b = Math.min(B - 1, a * B | 0); (paths[b] || (paths[b] = [])).push(s);
      }
      g.lineWidth = Math.max(1, 1.1 * k); g.lineCap = "round";
      for (let b = 0; b < B; b++) {
        const list = paths[b]; if (!list) continue;
        g.strokeStyle = `rgba(235,240,242,${((b + 1) / B) * .95})`; g.beginPath();
        for (const s of list) { g.moveTo(s.x1 * k, s.y1 * k); g.lineTo(s.x2 * k, s.y2 * k); }
        g.stroke();
      }
      g.restore();
      // left of the line: corrected, the lamp is a crisp point
      g.save(); g.beginPath(); g.rect(0, 0, xl, ph); g.clip(); g.globalCompositeOperation = "lighter";
      gr = g.createRadialGradient(lx, ly, 0, lx, ly, 26 * k); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(.34, "rgba(255,255,255,.96)"); gr.addColorStop(.4, "rgba(255,255,255,.12)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.fillRect(lx - 26 * k, ly - 26 * k, 52 * k, 52 * k);
      g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.2 * k; g.beginPath(); g.arc(lx, ly, 14 * k, 0, 7); g.stroke();
      g.restore();
      // deep scratches stay, fainter once polished
      g.save(); g.lineCap = "round";
      for (const [x1, y1, x2, y2] of deep) {
        const near = clamp(1 - Math.hypot((x1 + x2) / 2 - light.x * VW, (y1 + y2) / 2 - light.y * VH) / 420);
        const corr = ((x1 + x2) / 2) < pos * VW;
        g.strokeStyle = `rgba(230,236,238,${(corr ? .1 : .18) + near * (corr ? .25 : .45)})`; g.lineWidth = (corr ? 1 : 1.5) * k;
        g.beginPath(); g.moveTo(x1 * k, y1 * k); g.lineTo(x2 * k, y2 * k); g.stroke();
      }
      g.restore();
      // the polisher line
      g.fillStyle = "#ff8a3d"; g.fillRect(xl - Math.max(1, dpr), 0, Math.max(2, 2 * dpr), ph);
      dirty = false;
    }
    const setPos = (p, announce) => {
      pos = clamp(p); const pc = Math.round(pos * 100);
      handle.style.setProperty("--x", (pos * 100) + "%");
      handle.setAttribute("aria-valuenow", pc);
      handle.setAttribute("aria-valuetext", pc + " percent of the panel corrected");
      pctOut.textContent = pc + "%";
      tagL.classList.toggle("off", pc === 0); tagR.classList.toggle("off", pc === 100);
      dirty = true; if (!raf) requestAnimationFrame(() => { if (dirty) draw(); });
    };
    setPos(pos);
    // interaction: drag anywhere on the panel, keyboard on the handle, hover steers the lamp
    let drag = null;
    const fromEvent = e => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
    stage.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      const x = fromEvent(e).x;
      // on touch, only a press on the line itself picks it up, so a tap or a scroll never jumps the polisher
      if (e.pointerType !== "mouse" && Math.abs(x - pos) * stage.clientWidth > 30) return;
      drag = e.pointerId; stage.setPointerCapture(e.pointerId); handle.classList.add("drag");
      if (e.pointerType === "mouse") setPos(x);
      e.preventDefault();
    });
    stage.addEventListener("pointermove", e => {
      const p = fromEvent(e);
      if (drag === e.pointerId) { setPos(p.x); return; }
      if (e.pointerType === "mouse") { follow.on = true; light.tx = clamp(p.x, .04, .96); light.ty = clamp(p.y, .06, .94); kick(); if (!playing) { light.x = light.tx; light.y = light.ty; setPos(pos); } }
    });
    const end = e => { if (drag === e.pointerId) { drag = null; handle.classList.remove("drag"); } };
    stage.addEventListener("pointerup", end); stage.addEventListener("pointercancel", end);
    stage.addEventListener("pointerleave", () => { follow.on = false; });
    handle.addEventListener("keydown", e => {
      const step = { ArrowRight: .02, ArrowUp: .02, ArrowLeft: -.02, ArrowDown: -.02, PageUp: .1, PageDown: -.1 }[e.key];
      if (step !== undefined) { setPos(pos + step); e.preventDefault(); }
      else if (e.key === "Home") { setPos(0); e.preventDefault(); }
      else if (e.key === "End") { setPos(1); e.preventDefault(); }
    });

    const setBtn = toggleBtn(btn, ["Pause lamp", "Move lamp"]);
    const loop = now => {
      const dt = Math.min(50, now - (last || now)); last = now;
      if (playing && !follow.on) { t0 += dt; light.tx = .5 + .36 * Math.sin(t0 / 2900); light.ty = .44 + .26 * Math.sin(t0 / 2100 + 1.2); }
      const f = Math.min(1, dt / (follow.on ? 90 : 220)); light.x += (light.tx - light.x) * f; light.y += (light.ty - light.y) * f;
      draw();
      raf = ((playing || follow.on) && visible && !document.hidden) ? requestAnimationFrame(loop) : 0;
      if (!raf) last = 0;
    };
    function kick() { if (!raf && (playing || follow.on) && visible && !document.hidden) raf = requestAnimationFrame(loop); }
    btn.addEventListener("click", () => { playing = !playing; setBtn(playing); kick(); });
    document.addEventListener("visibilitychange", kick);
    // load sequence: one demo pass of the polisher, started the first time the panel is on screen
    // (with the hero on a desktop; on a phone, when the visitor scrolls down to it)
    const t00 = performance.now();
    let passed = still;
    const runPass = () => {
      const a0 = Math.max(performance.now() + 120, t00 + 480), from = .08, to = .46, dur = 640;
      const pass = now => { const k = clamp((now - a0) / dur); if (!drag) setPos(lerp(from, to, easeOut(k))); if (k < 1 && !drag) requestAnimationFrame(pass); };
      requestAnimationFrame(pass);
    };
    inView(stage, v => { visible = v; kick(); });
    // the pass waits until most of the panel can be seen, so a sliver at the bottom of a phone screen doesn't use it up
    if (!passed) {
      if ("IntersectionObserver" in window) { const pio = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting) && !passed) { passed = true; pio.disconnect(); runPass(); } }, { threshold: .6 }); pio.observe(stage); }
      else { passed = true; runPass(); }
    }
    setBtn(playing);
    if (still) { light.x = light.tx = shot ? .66 : .6; light.y = light.ty = shot ? .44 : .5; } // ?shot: lamp over the as-found side, so the swirls show
    else { t0 = 2900 * Math.asin(.1 / .36); }
    size();
    // rebuilding the two panel images is the expensive part, so resizes settle for 80 ms first
    let rzT = 0; const sizeSoon = () => { clearTimeout(rzT); rzT = setTimeout(size, 80); };
    if ("ResizeObserver" in window) new ResizeObserver(sizeSoon).observe(stage); else addEventListener("resize", sizeSoon);
  }

  /* ================= hero slot finder ================= */
  const ZONES = {
    n: { name: "north zone", days: [1, 4], dayTxt: "Mondays and Thursdays", zips: "85254 85255 85259 85260 85262 85266 85268 85331 85377" },
    c: { name: "central zone", days: [2, 5], dayTxt: "Tuesdays and Fridays", zips: "85016 85018 85250 85251 85253 85257 85258" },
    s: { name: "south zone", days: [3, 6], dayTxt: "Wednesdays and Saturdays", zips: "85201 85202 85203 85204 85205 85206 85210 85213 85215 85224 85225 85226 85233 85234 85248 85249 85281 85282 85283 85284 85286 85295 85296 85297 85298" }
  };
  const zoneOf = zip => Object.keys(ZONES).find(k => ZONES[k].zips.split(" ").includes(zip));
  const finder = $("#finder");
  if (finder) {
    const out = $(".finder-out", finder), zip = $("#fzip"), sz = $("#fsize");
    const fmtDay = d => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    const hl = k => { $$(".z").forEach(z => z.classList.toggle("hl", z.dataset.zone === k)); $$(".zones tbody tr").forEach(r => r.classList.toggle("hl", r.dataset.zone === k)); };
    finder.addEventListener("submit", e => {
      e.preventDefault();
      const v = zip.value.trim();
      if (!/^\d{5}$/.test(v)) { zip.classList.add("bad"); zip.setAttribute("aria-invalid", "true"); zip.setAttribute("aria-describedby", "fzipErr"); out.innerHTML = '<p class="fo-bad" id="fzipErr">Enter a 5-digit ZIP code, like 85251.</p>'; zip.focus(); return; }
      zip.classList.remove("bad"); zip.removeAttribute("aria-invalid"); zip.removeAttribute("aria-describedby");
      const k = zoneOf(v);
      if (!k) { hl(null); out.innerHTML = `<div class="fo-res"><span class="fo-zone">?</span><p>ZIP ${v} is outside our three zones.</p><p>Call <a href="tel:+14805550162">(480) 555-0162</a>. For coating jobs we&rsquo;ll often make the trip.</p></div>`; return; }
      const Z = ZONES[k], d = new Date(); d.setHours(12); d.setDate(d.getDate() + 2);
      while (!Z.days.includes(d.getDay())) d.setDate(d.getDate() + 1);
      const time = { sedan: "6:30 am", suv: "6:30 am", truck: "5:30 am" }[sz.value];
      out.innerHTML = `<div class="fo-res"><span class="fo-zone">${k.toUpperCase()}</span><p>ZIP ${v} is in our <b>${Z.name}</b>. We&rsquo;re there ${Z.dayTxt}.</p><p>Next open slot: <b>${fmtDay(d)}, ${time}</b> (sample). <a href="#book" class="fo-hold">Hold it and finish booking</a></p></div>`;
      hl(k);
      $(".fo-hold", out).addEventListener("click", () => { $("#bzip").value = v; $("#bsize").value = sz.value; });
    });
    zip.addEventListener("input", () => { zip.value = zip.value.replace(/\D/g, "").slice(0, 5); zip.classList.remove("bad"); zip.removeAttribute("aria-invalid"); zip.removeAttribute("aria-describedby"); });
    // zones table and map highlight each other
    $$(".zones tbody tr").forEach(r => { r.addEventListener("mouseenter", () => hl(r.dataset.zone)); r.addEventListener("mouseleave", () => hl(null)); });
  }

  /* ================= 2. PACKAGE BUILDER ================= */
  const SIZES = {
    sedan: { m: 1, h: 1, len: "Length up to 4.9 m / 193 in", word: "a coupe or sedan" },
    suv: { m: 1.2, h: 1.15, len: "Length 4.5–5.1 m / 177–201 in", word: "an SUV or crossover" },
    truck: { m: 1.4, h: 1.3, len: "Length over 5.1 m / 201 in", word: "a truck or 3-row" }
  };
  const DECON = "Hand wash, iron remover, clay";
  const PKG = {
    wash: { code: "P0", name: "Maintenance wash", p: 95, h: 2, decon: "Two-bucket hand wash, wheels, glass", steps: "None", defect: "None. Safe washing stops new ones", clear: "0 µm", prot: "Spray sealant", life: "About 4–6 weeks", corr: 0, pr: .1 },
    enh: { code: "P1", name: "Enhancement polish", p: 425, h: 5, decon: DECON, steps: "1: one-step polish", defect: "50–60%", clear: "≈1–2 µm", prot: "Paint sealant", life: "4–6 months", corr: .5, pr: .3 },
    corr: { code: "P2", name: "Paint correction", p: 790, h: 8, decon: DECON, steps: "2: compound, then polish", defect: "80–90%", clear: "≈3–5 µm, measured first", prot: "Paint sealant", life: "4–6 months", corr: .9, pr: .3 },
    c1: { code: "C1", name: "Coating, single layer", p: 890, h: 7, decon: DECON, steps: "1: one-step polish", defect: "50–60%", clear: "≈1–2 µm", prot: "Ceramic coating, 1\u00a0layer", life: "1–2 years with upkeep", corr: .5, pr: .6 },
    // hours match the process chart: a C2 on an SUV is 9 h on day one plus 3 h on day two
    c2: { code: "C2", name: "Coating, two layers", p: 1490, h: 10.4, decon: DECON, steps: "2: compound, then polish", defect: "80–90%", clear: "≈3–5 µm, measured first", prot: "Ceramic coating, 2\u00a0layers", life: "3–4 years with upkeep", corr: .9, pr: .8 },
    c3: { code: "C3", name: "Coating, full vehicle", p: 1990, h: 13, decon: DECON, steps: "2: compound, then polish", defect: "80–90%", clear: "≈3–5 µm, measured first", prot: "2 layers on paint, plus wheels, glass, trim", life: "3–4 years on paint, with upkeep", corr: .9, pr: 1 }
  };
  const sheet = $(".sheet");
  if (sheet) {
    const money = n => "$" + n.toLocaleString("en-US");
    const half = h => String(Math.round(h * 2) / 2);
    const timeTxt = h => h <= 9.5 ? `One visit, about ${half(h)} h` : `2 days, about ${half(h)} h`;
    const priceEl = $("[data-k=price]", sheet);
    let prevPrice = "";
    // a changed value fades in over 150 ms; restarting the fade on a fast second click is harmless
    const swap = el => { if (still) return; el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap"); };
    const setPrice = str => { const old = prevPrice; prevPrice = str; priceEl.textContent = str; if (old) swap(priceEl); };
    let first = true, liveT = 0;
    const update = () => {
      const sk = $("input[name=vsize]:checked").value, pk = $("input[name=pkg]:checked").value, S = SIZES[sk], P = PKG[pk];
      const vals = { code: P.code, name: P.name, len: S.len, time: pk === "wash" ? `About ${Math.round(P.h * S.h * 2) / 2} h` : timeTxt(P.h * S.h), decon: P.decon, steps: P.steps, defect: P.defect, clear: P.clear, prot: P.prot, life: P.life };
      Object.keys(vals).forEach(k => { const el = $(`[data-k=${k}]`, sheet); if (el && el.textContent !== vals[k]) { el.textContent = vals[k]; if (!first && el.classList.contains("v")) swap(el); } });
      const price = money(Math.round(P.p * S.m / 5) * 5);
      if (price !== prevPrice) setPrice(price);
      $$(".sheet-car .car").forEach(c => c.classList.toggle("on", c.classList.contains("car-" + sk)));
      $("#pkBook").dataset.pkg = pk; $("#pkBook").dataset.size = sk;
      clearTimeout(liveT);
      if (!first) liveT = setTimeout(() => { $("#pkLive").textContent = `${P.code} ${P.name} for ${S.word}: sample price ${price}, ${vals.time.toLowerCase()}.`; }, 500);
      first = false;
    };
    $$("input[name=vsize], input[name=pkg]").forEach(r => r.addEventListener("change", update));
    $("#pkBook").addEventListener("click", e => { $("#bpkg").value = e.currentTarget.dataset.pkg; $("#bsize").value = e.currentTarget.dataset.size; });
    update();
  }

  /* ================= 3. PROCESS TIME CURSOR ================= */
  const gantt = $("#gantt");
  if (gantt) {
    const body = $(".g-body", gantt), cur = $(".g-cur", gantt), rows = $$(".g-rows li", gantt);
    const clock = $(".g-clock", gantt), temp = $(".g-temp", gantt), stepEl = $(".g-step", gantt);
    const spans = rows.map(r => ({ s: +r.style.getPropertyValue("--s"), e: +r.style.getPropertyValue("--e"), name: $("b", r).textContent }));
    // hourly air temperatures, same numbers the SVG curve is drawn from
    const D1 = [84, 86, 89, 92, 96, 99, 101, 103, 105, 106, 107], D2 = [84, 86, 89, 92, 96];
    const hourAt = t => t <= .5 ? { day: 1, h: 5 + t / .05 } : t >= .62 ? { day: 2, h: 5 + (t - .62) / .095 } : null;
    const tempAt = ({ day, h }) => { const a = day === 1 ? D1 : D2, x = clamp(h - 5, 0, a.length - 1), i = Math.min(a.length - 2, Math.floor(x)); return lerp(a[i], a[i + 1], x - i); };
    const fmtH = h => { const m = Math.round(h * 60 / 15) * 15, hh = Math.floor(m / 60), mm = m % 60, ap = hh >= 12 ? "pm" : "am", h12 = ((hh + 11) % 12) + 1; return `${h12}:${String(mm).padStart(2, "0")} ${ap}`; };
    let lastT = -1;
    const set = t => {
      t = clamp(t, .02, .97); if (Math.abs(t - lastT) < .0005) return; lastT = t;
      cur.style.setProperty("--t", t);
      const at = hourAt(t);
      let label = "Overnight. Car stays covered";
      rows.forEach((r, i) => { const sp = spans[i], on = t >= sp.s && t <= sp.e; r.classList.toggle("on", on); r.classList.toggle("done", t > sp.e); if (on) label = sp.name; });
      if (at && !rows.some(r => r.classList.contains("on"))) label = at.day === 1 && t > .475 ? "Done for the day" : at.day === 2 && t > .9525 ? "Job done" : "Between steps";
      if (at) { const T = Math.round(tempAt(at)); clock.textContent = (at.day === 2 ? "D2 " : "") + fmtH(at.h); temp.textContent = T + "\u2009°F air"; temp.classList.toggle("hot", T > 90); }
      else { clock.textContent = "Night"; temp.textContent = "No work"; temp.classList.remove("hot"); }
      stepEl.textContent = label;
    };
    if (shot) set(.72);
    else {
      let on = false, tick = false;
      const upd = () => { tick = false; const r = body.getBoundingClientRect(), vh = innerHeight; set((vh * .6 - r.top) / r.height); };
      inView(gantt, v => { on = v; if (v) upd(); }, "200px 0px");
      addEventListener("scroll", () => { if (on && !tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
      addEventListener("resize", () => { lastT = -1; upd(); });
      upd();
    }
  }

  /* ================= 4. CROSS-SECTION fallback ================= */
  const xsec = $("#xsec");
  if (xsec) {
    // in a narrow column, pull the labels in so they stay at least 12px; on phones the labels move to an HTML legend
    const xsvg = xsec.querySelector("svg"), mq = matchMedia("(max-width: 1180px) and (min-width: 981px)"), mqp = matchMedia("(max-width: 720px)");
    const fit = () => { xsvg.setAttribute("viewBox", mqp.matches ? "14 140 312 178" : mq.matches ? "0 112 400 244" : "0 112 560 244"); xsec.classList.toggle("narrow", mq.matches); };
    fit(); [mq, mqp].forEach(m => m.addEventListener ? m.addEventListener("change", fit) : m.addListener(fit));
  }
  if (xsec && !still && !(window.CSS && CSS.supports("animation-timeline: view()"))) {
    let tick = false;
    const upd = () => { tick = false; const r = xsec.getBoundingClientRect(), vh = innerHeight; const p = clamp((vh * .92 - r.top) / (vh * .55)); xsec.style.setProperty("--p", p.toFixed(3)); };
    addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true }); upd();
  }

  /* ================= 5. WATER-BEADING TEST ================= */
  const bead = $("#bead");
  if (bead) {
    const btn = $("#beadPlay"), rinse = $("#beadRinse");
    let playing = !still, visible = false, raf = 0, last = 0;
    const setBtn = toggleBtn(btn, ["Pause water test", "Play water test"]);
    rinse.hidden = false;
    function Pane(cv, mode, seed) {
      this.cv = cv; this.g = cv.getContext("2d"); this.mode = mode; this.seed = seed; this.reset();
    }
    Pane.prototype.reset = function () { this.rnd = mulberry(this.seed); this.drops = []; this.clock = 0; this.spray = 3400; this.wetC = null; };
    Pane.prototype.size = function () {
      const r = this.cv.getBoundingClientRect(); if (!r.width) return false;
      // the water test redraws every drop each frame, so it renders at no more than 1.5x
      const bdpr = Math.min(1.5, DPR());
      if (this.bg && r.width === this.W && r.height === this.H && bdpr === this.dpr) return false;
      const dpr = bdpr; this.dpr = dpr; this.W = r.width; this.H = r.height; this.s = r.width / 560;
      const pw = Math.round(r.width * dpr), ph = Math.round(r.height * dpr);
      this.cv.width = pw; this.cv.height = ph;
      const bg = document.createElement("canvas"); bg.width = pw; bg.height = ph; const c = bg.getContext("2d");
      let gr = c.createLinearGradient(0, 0, 0, ph); gr.addColorStop(0, "#1a1e22"); gr.addColorStop(.55, "#0b0d0f"); gr.addColorStop(1, "#0e1013"); c.fillStyle = gr; c.fillRect(0, 0, pw, ph);
      // one long reflection band, crisp on the coated panel, soft on the bare one
      const coat = this.mode === "coat";
      c.save(); c.translate(pw * .5, ph * .3); c.rotate(-.16);
      if (coat) {
        gr = c.createLinearGradient(0, -ph * .12, 0, ph * .12); gr.addColorStop(0, "rgba(190,205,212,0)"); gr.addColorStop(.5, "rgba(190,205,212,.07)"); gr.addColorStop(1, "rgba(190,205,212,0)");
        c.fillStyle = gr; c.fillRect(-pw, -ph * .12, pw * 2, ph * .24);
        c.fillStyle = "rgba(230,238,242,.36)"; c.fillRect(-pw, -1 * dpr, pw * 2, 2 * dpr);
        c.fillStyle = "rgba(230,238,242,.22)"; c.fillRect(-pw, 7 * dpr, pw * 2, 1.2 * dpr);
      } else {
        gr = c.createLinearGradient(0, -ph * .16, 0, ph * .16); gr.addColorStop(0, "rgba(170,185,192,0)"); gr.addColorStop(.5, "rgba(170,185,192,.15)"); gr.addColorStop(1, "rgba(170,185,192,0)");
        c.fillStyle = gr; c.fillRect(-pw, -ph * .16, pw * 2, ph * .32);
      }
      c.restore();
      if (!coat) { c.fillStyle = "rgba(120,128,134,.06)"; c.fillRect(0, 0, pw, ph); }
      this.bg = bg;
      const keep = this.wetC;
      this.wetC = document.createElement("canvas"); this.wetC.width = pw; this.wetC.height = ph;
      this.spotC = this.spotC && this.spotC.width === pw ? this.spotC : (() => { const s = document.createElement("canvas"); s.width = pw; s.height = ph; return s; })();
      if (keep && keep.width === pw) this.wetC.getContext("2d").drawImage(keep, 0, 0);
      return true;
    };
    // pre-rendered bead: a dark lens with a bright caustic underneath and a hard specular dot
    const sprite = (() => {
      const R = 48, c = document.createElement("canvas"); c.width = c.height = R * 2 + 8; const g = c.getContext("2d"), o = R + 4;
      g.fillStyle = "rgba(0,0,0,.55)"; g.beginPath(); g.ellipse(o + R * .06, o + R * .16, R * 1.02, R * .98, 0, 0, 7); g.fill();
      let gr = g.createRadialGradient(o - R * .3, o - R * .35, R * .05, o, o, R);
      gr.addColorStop(0, "rgba(160,174,182,.6)"); gr.addColorStop(.45, "rgba(44,50,56,.9)"); gr.addColorStop(.84, "rgba(12,14,17,.96)"); gr.addColorStop(1, "rgba(110,122,130,.95)");
      g.fillStyle = gr; g.beginPath(); g.arc(o, o, R, 0, 7); g.fill();
      g.strokeStyle = "rgba(225,236,240,.75)"; g.lineWidth = R * .17; g.lineCap = "round"; g.beginPath(); g.arc(o, o, R * .66, Math.PI * .18, Math.PI * .82); g.stroke();
      g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.ellipse(o - R * .36, o - R * .4, R * .2, R * .15, -.6, 0, 7); g.fill();
      g.strokeStyle = "rgba(200,215,222,.3)"; g.lineWidth = R * .05; g.beginPath(); g.arc(o, o, R * .97, Math.PI * 1.1, Math.PI * 1.7); g.stroke();
      return { c, R, o };
    })();
    Pane.prototype.spawn = function () {
      const r = this.rnd, s = this.s;
      this.drops.push({ x: (.04 + r() * .92) * this.W, y: (.03 + r() * .8) * this.H, r: (2 + r() * r() * 5.8) * s, vy: 0, vx: 0, mov: false, age: 0, life: 7000 + r() * 6000, seed: r() * 1000, spread: 0, alive: true });
    };
    Pane.prototype.step = function (dt) {
      const coat = this.mode === "coat", s = this.s, H = this.H, D = this.drops, r = this.rnd;
      this.clock += dt;
      if (this.spray > 0) { this.spray -= dt; const n = dt * .016; for (let i = 0; i < n || r() < n - i; i++) { if (D.length < 260) this.spawn(); if (i > 4) break; } }
      else if (this.clock > 9800) { this.clock = 0; this.spray = 3200; }
      const wg = this.wetC.getContext("2d"), dpr = this.dpr;
      for (const d of D) {
        d.age += dt;
        if (!coat && d.spread < 1) d.spread = Math.min(1, d.spread + dt / 420);
        const rr = coat ? d.r * 1.25 : d.r * (1 + .9 * d.spread);
        d.rr = rr;
        const crit = coat ? 10 * s : 16 * s;
        if (!d.mov && rr > crit) d.mov = true;
        if (d.mov) {
          if (coat) { d.vy = Math.min(.95 * s, d.vy + .0022 * s * dt); d.vx = Math.sin((d.y + d.seed) * .05) * .02 * s; }
          else { d.vy = Math.min(.045 * s, d.vy + .00006 * s * dt); d.vx = Math.sin((d.y + d.seed) * .02) * .008 * s; }
          d.y += d.vy * dt; d.x += d.vx * dt;
          if (!coat) {
            // a thin wet film is left behind: stamp it every half radius travelled, not every frame
            if (d.ty == null) d.ty = d.y;
            if (d.y - d.ty > rr * .18) { d.ty = d.y; wg.fillStyle = "rgba(160,176,186,.009)"; wg.beginPath(); wg.ellipse(d.x * dpr, (d.y - rr * .6) * dpr, rr * .8 * dpr, rr * .55 * dpr, 0, 0, 7); wg.fill(); }
          }
          if (d.y - rr > H) d.alive = false;
        } else if (d.age > d.life) {
          d.r -= dt * .0009 * s;
          if (d.r < .5 * s) {
            d.alive = false;
            const sg = this.spotC.getContext("2d");
            sg.strokeStyle = coat ? "rgba(214,220,210,.07)" : "rgba(214,220,210,.2)"; sg.lineWidth = dpr * (coat ? .6 : 1);
            sg.beginPath(); sg.arc(d.x * dpr, d.y * dpr, (coat ? 1.4 * s : (d.maxr || rr) * .8) * dpr, 0, 7); sg.stroke();
          }
        }
        d.maxr = Math.max(d.maxr || 0, rr);
      }
      // merge touching drops: area is conserved
      for (let i = 0; i < D.length; i++) {
        const a = D[i]; if (!a.alive) continue;
        for (let j = i + 1; j < D.length; j++) {
          const b = D[j]; if (!b.alive) continue;
          const dx = a.x - b.x, dy = a.y - b.y, lim = (a.rr + b.rr) * (coat ? .92 : 1.02);
          if (dx * dx + dy * dy < lim * lim) {
            const A = a.r * a.r, Bm = b.r * b.r, k = Bm / (A + Bm);
            a.x = lerp(a.x, b.x, a.mov ? k * .3 : k); a.y = a.mov ? Math.max(a.y, b.y) : lerp(a.y, b.y, k);
            a.r = Math.sqrt(A + Bm); a.age = Math.min(a.age, b.age); a.spread = Math.max(a.spread, b.spread); a.mov = a.mov || b.mov; a.vy = Math.max(a.vy, b.vy);
            a.rr = coat ? a.r * 1.25 : a.r * (1 + .9 * a.spread); b.alive = false;
          }
        }
      }
      this.drops = D.filter(d => d.alive);
      // wet trails dry off; spots stay a long while
      wg.globalCompositeOperation = "destination-out"; wg.fillStyle = `rgba(0,0,0,${Math.min(1, dt * .0006)})`; wg.fillRect(0, 0, this.wetC.width, this.wetC.height); wg.globalCompositeOperation = "source-over";
      const sg = this.spotC.getContext("2d"); sg.globalCompositeOperation = "destination-out"; sg.fillStyle = `rgba(0,0,0,${Math.min(1, dt * .00003)})`; sg.fillRect(0, 0, this.spotC.width, this.spotC.height); sg.globalCompositeOperation = "source-over";
    };
    Pane.prototype.draw = function () {
      if (!this.bg) return;
      const g = this.g, dpr = this.dpr, coat = this.mode === "coat";
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(this.bg, 0, 0); g.drawImage(this.spotC, 0, 0); g.drawImage(this.wetC, 0, 0);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const d of this.drops) {
        const rr = d.rr || d.r;
        if (coat) {
          const k = rr / sprite.R, sz = sprite.c.width * k;
          const st = d.mov ? Math.min(1.25, 1 + d.vy / (this.s * 2.5)) : 1;
          g.drawImage(sprite.c, d.x - sprite.o * k, d.y - sprite.o * k * st, sz, sz * st);
        } else {
          // flat water: an irregular film with a bright meniscus edge
          const n = 18, stretch = d.mov ? 1.4 : 1, pts = [];
          for (let i = 0; i < n; i++) {
            const a = i / n * Math.PI * 2, w = 1 + .26 * Math.sin(a * 2 + d.seed) + .12 * Math.sin(a * 3 + d.seed * 1.7) + .05 * Math.sin(a * 5 + d.seed * .6);
            pts.push([d.x + Math.cos(a) * rr * w, d.y + Math.sin(a) * rr * w * stretch - (stretch - 1) * rr]);
          }
          g.beginPath();
          for (let i = 0; i <= n; i++) { const p0 = pts[i % n], p1 = pts[(i + 1) % n], mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2; i ? g.quadraticCurveTo(p0[0], p0[1], mx, my) : g.moveTo(mx, my); }
          g.closePath();
          g.fillStyle = "rgba(150,170,182,.11)"; g.fill();
          g.strokeStyle = "rgba(215,228,234,.13)"; g.lineWidth = 1; g.stroke();
          if (rr > 3 * this.s) { g.strokeStyle = "rgba(255,255,255,.32)"; g.lineWidth = 1.1; g.beginPath(); g.ellipse(d.x, d.y - (stretch - 1) * rr, rr * .74, rr * .74 * stretch, 0, Math.PI * 1.1, Math.PI * 1.42); g.stroke(); }
        }
      }
    };
    const panes = $$(".bead-cv", bead).map((cv, i) => new Pane(cv, cv.dataset.mode, 900 + i * 31));
    const sizeAll = () => { panes.forEach(p => p.size()); panes.forEach(p => p.draw()); };
    const settle = () => { panes.forEach(p => { p.reset(); p.size(); for (let t = 0; t < 7400; t += 16) p.step(16); p.draw(); }); };
    const loop = now => {
      const dt = Math.min(40, now - (last || now)); last = now;
      panes.forEach(p => { p.step(dt); p.draw(); });
      raf = (playing && visible && !document.hidden) ? requestAnimationFrame(loop) : 0;
      if (!raf) last = 0;
    };
    const kick = () => { if (!raf && playing && visible && !document.hidden) raf = requestAnimationFrame(loop); };
    btn.addEventListener("click", () => { playing = !playing; setBtn(playing); kick(); });
    rinse.addEventListener("click", () => { panes.forEach(p => { p.spray = 3200; p.clock = 0; }); if (!playing) { panes.forEach(p => { for (let t = 0; t < 2600; t += 16) p.step(16); p.draw(); }); } });
    document.addEventListener("visibilitychange", kick);
    inView(bead, v => { visible = v; kick(); }, "100px 0px");
    setBtn(playing);
    const resized = () => panes.map(p => p.size()).some(Boolean);
    const init = () => { if (still) settle(); else sizeAll(); };
    init();
    // later resizes only rebuild when a pane's box really changed
    if ("ResizeObserver" in window) { let rt = 0, firstRO = true; new ResizeObserver(() => { if (firstRO) { firstRO = false; return; } clearTimeout(rt); rt = setTimeout(() => { if (!resized()) return; if (still && !playing) settle(); else panes.forEach(p => p.draw()); }, 60); }).observe($(".bead-stage", bead)); }
  }

  /* ================= lightbox ================= */
  const lb = $(".lightbox");
  if (lb && lb.showModal) {
    const lbImg = document.createElement("img"); lb.insertBefore(lbImg, $("p", lb));
    const open = f => { const img = $("img", f); lbImg.src = img.currentSrc || img.src; lbImg.alt = img.alt; $("p", lb).textContent = $("b", f).textContent + " / " + $("figcaption span", f).textContent; lb.showModal(); lb.opener = f; };
    $$(".gal figure").forEach(f => {
      f.tabIndex = 0; f.setAttribute("role", "button"); f.setAttribute("aria-label", "View " + $("b", f).textContent + " larger");
      f.addEventListener("click", () => open(f));
      f.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(f); } });
    });
    lb.addEventListener("close", () => lb.opener && lb.opener.focus());
    lb.addEventListener("click", e => { if (e.target === lb || e.target.classList.contains("lb-close")) lb.close(); });
  }

  /* ================= booking form (demo) ================= */
  const form = $("#bform");
  if (form) {
    const err = $("#bErr");
    // each field names its own problem; aria-describedby points at it only while the field is invalid
    const markField = (i, bad) => {
      i.classList.toggle("bad", bad);
      const fe = i.dataset.err && document.getElementById(i.dataset.err);
      if (fe) fe.hidden = !bad;
      if (bad) { i.setAttribute("aria-invalid", "true"); if (fe) i.setAttribute("aria-describedby", fe.id); }
      else { i.removeAttribute("aria-invalid"); i.removeAttribute("aria-describedby"); }
    };
    let sent = false;
    form.addEventListener("submit", e => {
      e.preventDefault();
      if (sent) return;
      let ok = true;
      $$("[required]", form).forEach(i => {
        const v = i.value.trim();
        const bad = !v || (i.name === "phone" && v.replace(/\D/g, "").length < 10) || (i.name === "zip" && !/^\d{5}$/.test(v));
        i.classList.toggle("bad", bad);
        markField(i, bad);
        if (bad && ok) { ok = false; i.focus(); }
      });
      err.hidden = ok;
      // never disable the focused button: mark it, move focus to the result, and ignore further submits
      if (ok) { sent = true; $("button[type=submit]", form).setAttribute("aria-disabled", "true"); const d = $(".bf-done", form); d.hidden = false; [...form.children].forEach(ch => { if (ch !== d) ch.inert = true; }); d.focus(); }
    });
    $$("input", form).forEach(i => i.addEventListener("input", () => { if (i.classList.contains("bad")) markField(i, false); if (!$(".bad", form)) err.hidden = true; }));
  }

  /* ================= design notes ================= */
  const notesBtn = $(".notes-toggle");
  const syncNotes = on => { notesBtn.textContent = on ? "Hide design notes" : "Show design notes"; };
  notesBtn.addEventListener("click", () => syncNotes(document.body.classList.toggle("show-notes")));
  syncNotes(document.body.classList.contains("show-notes"));
})();
