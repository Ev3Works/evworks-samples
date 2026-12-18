/* Mordant sample site. Vanilla JS, no libraries.
   1. shade finder: a canvas lock of hair that re-tints root to tip
   2. menu: leaders draw and prices print in when the card arrives
   3. stylist cards (CSS) hand their slot to the booking form
   4. consultation strand: scroll-linked, each step fills as the colour reaches it
   5. gallery filter with FLIP moves
   ?shot and prefers-reduced-motion get finished, still states. */
(() => {
  "use strict";
  const root = document.documentElement;
  root.classList.remove("no-js"); root.classList.add("js");
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const q = location.search;
  const shot = /[?&]shot\b/.test(q);
  const rmq = matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = rmq.matches;
  const still = () => shot || reduced;
  if (shot) root.classList.add("shot");
  if (shot || reduced) root.classList.add("rm");
  if (/[?&]notes\b/.test(q)) document.body.classList.add("show-notes");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  // one polite live region for the whole page, debounced so fast arrow-keying reads only the last result
  const statusEl = $("#announcer"); let statusT = 0;
  const announce = msg => { if (!statusEl) return; clearTimeout(statusT); statusT = setTimeout(() => { statusEl.textContent = msg; }, 320); };
  const inView = (el, cb, opts = {}) => { if (!("IntersectionObserver" in window)) { cb(true); return null; } const io = new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting, e)), opts); io.observe(el); return io; };

  /* ---------------- masthead fit: the wordmark spans the measure exactly ---------------- */
  const fitEls = $$(".masthead");
  const fit = () => fitEls.forEach(el => {
    const inner = el.firstElementChild || el, cs = getComputedStyle(el);
    const avail = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    el.style.fontSize = ""; const base = parseFloat(getComputedStyle(el).fontSize);
    const w = inner.getBoundingClientRect().width;
    if (w > 0 && avail > 0) el.style.fontSize = Math.min(base * avail * .985 / w, 420) + "px";
  });
  fit(); (document.fonts ? document.fonts.ready : Promise.resolve()).then(fit);
  addEventListener("resize", fit);

  /* ---------------- nav ---------------- */
  const nav = $(".nav"), mbar = $(".mbar"), masthead = $(".masthead");
  const onScroll = () => { nav.classList.toggle("solid", scrollY > 8); if (mbar) mbar.classList.toggle("show", scrollY > 640); };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  // the small logo stays hidden while the big masthead is on screen
  if (masthead) { nav.classList.toggle("on-cover", scrollY < masthead.offsetTop + masthead.offsetHeight - 60); inView(masthead, v => nav.classList.toggle("on-cover", v), { rootMargin: "-60px 0px 0px 0px" }); }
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
  $$(".links a").forEach(a => a.addEventListener("click", () => {
    if (!nav.classList.contains("open")) return;
    setMenu(false);
    const href = a.getAttribute("href"), t = href && href[0] === "#" ? document.getElementById(href.slice(1)) : null;
    if (t) { if (!t.hasAttribute("tabindex")) t.setAttribute("tabindex", "-1"); t.focus({ preventScroll: true }); }
  }));
  addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); burger.focus(); } });
  addEventListener("resize", () => { if (innerWidth > 1100 && nav.classList.contains("open")) setMenu(false); });
  if (/[?&]menu\b/.test(q)) setMenu(true);
  if ("IntersectionObserver" in window) {
    const map = new Map($$(".links a[href^='#']").map(a => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver(es => es.forEach(e => { const a = map.get(e.target.id); if (!a) return; a.classList.toggle("cur", e.isIntersecting); if (e.isIntersecting) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); }), { rootMargin: "-45% 0px -50% 0px" });
    map.forEach((a, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ================= 1. SHADE EXPLORER ================= */
  // each tone: four colours (shadow, base, light, shine), how dark the roots stay, how far the ends lift
  const SHADES = {
    champagne: { name: "Champagne", fam: "blonde", pal: ["#7d6a52", "#c4aa86", "#e6d3b2", "#f8eedb"], root: .35, tip: .55, svc: "Full-head foils, then a toner", time: "4 hr 15", price: "from $290", note: "A cool, pale blonde. Toner wears off first, so a gloss every six to eight weeks keeps it from turning yellow." },
    honey: { name: "Honey", fam: "blonde", pal: ["#5e3b1c", "#ad7838", "#d8a965", "#f2d39c"], root: .62, tip: .6, svc: "Hand-painted balayage", time: "3 hr", price: "from $240", note: "Darker roots on purpose, so it grows out softly. Most people come back at twelve weeks, not six." },
    ash: { name: "Ash", fam: "blonde", pal: ["#57534f", "#958e84", "#c5beb2", "#e6e1d7"], root: .3, tip: .45, svc: "Half-head foils + ash toner", time: "3 hr 15", price: "from $235", note: "A smoky, cool blonde. It needs the most toner of any blonde, so plan a gloss between visits." },
    strawberry: { name: "Strawberry", fam: "copper", pal: ["#7c3a28", "#c06a4b", "#e3977a", "#f7c4aa"], root: .2, tip: .4, svc: "Copper gloss over a light base", time: "45 min", price: "from $60", note: "Somewhere between blonde and copper. Soft enough to fade without a hard line." },
    penny: { name: "Copper penny", fam: "copper", pal: ["#6a2810", "#b24f1c", "#df7836", "#f6aa6a"], root: .15, tip: .3, svc: "All-over copper, then a gloss", time: "2 hr 30", price: "from $185", note: "Copper fades faster than any other shade, so we book a gloss at six weeks to keep it bright." },
    auburn: { name: "Auburn", fam: "copper", pal: ["#3f160f", "#7a2c1c", "#a6472b", "#cf7550"], root: .1, tip: .22, svc: "Single process + gloss", time: "2 hr 30", price: "from $185", note: "Deep red-brown. Easier to live with than bright copper and kind to grey." },
    mocha: { name: "Mocha", fam: "brunette", pal: ["#2d1d15", "#5d3e2c", "#8a6248", "#b58a69"], root: .45, tip: .5, svc: "Face-frame foils + gloss", time: "2 hr 15", price: "from $180", note: "A soft brunette with a little light round the face. Low upkeep." },
    chestnut: { name: "Chestnut", fam: "brunette", pal: ["#391c0f", "#6e3619", "#9a562d", "#c4824e"], root: .1, tip: .25, svc: "Single process, all over", time: "1 hr 45", price: "from $125", note: "Warm, even brown. Roots usually show at six to eight weeks." },
    espresso: { name: "Espresso", fam: "brunette", pal: ["#120b09", "#2c1b15", "#4c3329", "#7a5a4b"], root: .05, tip: .2, svc: "Root touch-up + gloss", time: "2 hr", price: "from $155", note: "Near black with a warm shine. The gloss is what stops it looking flat." },
    violet: { name: "Violet", fam: "vivid", pal: ["#2a1350", "#5a2d9c", "#8b5cd2", "#bea0f3"], root: .3, tip: .35, svc: "Pre-lighten + vivid violet", time: "4 hr", price: "from $310", note: "Vivids need a light base first. Expect it to soften every wash; that's part of the look." },
    rose: { name: "Rose", fam: "vivid", pal: ["#561731", "#a33862", "#d86d97", "#f6aac6"], root: .45, tip: .4, svc: "Lighten + rose, with a shadow root", time: "4 hr", price: "from $310", note: "The darker root means you can go longer between visits as it grows." },
    teal: { name: "Teal", fam: "vivid", pal: ["#0b3335", "#155f5d", "#2b958e", "#73cbc0"], root: .25, tip: .35, svc: "Pre-lighten + vivid teal", time: "4 hr", price: "from $310", note: "Teal fades toward green, so we send you home with a colour-depositing conditioner." }
  };
  Object.values(SHADES).forEach(s => { s.time = s.time.replace(/ /g, "\u00a0"); });
  const hexRGB = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const rgb = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const STOPS = [0, .14, .3, .46, .62, .8, 1];
  // colour of strand group g at position s (0 root .. 1 tip)
  const colourAt = (sh, g, s) => {
    const P = sh.pal.map(hexRGB), base = P[g];
    const rootC = mix(base, mix(P[0], [20, 12, 10], .35), sh.root);
    const tipC = mix(base, P[Math.min(3, g + 1)], sh.tip);
    return s < .32 ? mix(rootC, base, s / .32) : mix(base, tipC, (s - .32) / .68);
  };
  const ramp = sh => [0, 1, 2, 3].map(g => STOPS.map(s => colourAt(sh, g, s)));

  const lock = $("#lock");
  if (lock && lock.getContext) {
    const ctx = lock.getContext("2d");
    const wrap = lock.parentElement, pauseBtn = $(".pause", wrap);
    const rnd = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(1406);
    const N = 170, SEG = 54;
    // strands: offset across the lock, length, wobble, colour group, width class
    const strands = Array.from({ length: N }, (_, i) => {
      const u = (rnd() + rnd() + rnd()) / 3 * 2 - 1; // bunched toward the middle
      const r = rnd();
      return { o: u, len: .78 + rnd() * .26, ph: rnd() * 6.28, wa: .4 + rnd() * 1.2, fly: rnd() < .08 ? 1 + rnd() * 2 : 0,
        g: r < .2 ? 0 : r < .62 ? 1 : r < .9 ? 2 : 3, w: rnd() < .7 ? 0 : 1 };
    });
    let W = 0, H = 0, dpr = 1, gradCache = null;
    const size = () => {
      const b = lock.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
      if (b.width === W && b.height === H && d === dpr) return;
      dpr = d; W = b.width; H = b.height; gradCache = null; lock.width = Math.round(W * dpr); lock.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
    };
    let cur = SHADES.penny, from = ramp(cur), to = from, tStart = -1, TDUR = 1250;
    let time = 2.4, pointer = { x: 0, y: 0, k: 0, on: false };
    const draw = (now = 0) => {
      if (!W) return;
      ctx.clearRect(0, 0, W, H);
      // transition front sweeps root -> tip
      let prog = 1;
      if (tStart >= 0) { prog = clamp((now - tStart) / TDUR); if (prog >= 1) { from = to; tStart = -1; } }
      const e = 1 - Math.pow(1 - prog, 3), front = e * 1.35 - .2;
      const x0 = -W * .04, span = W * 1.06, cy = H * .5, A = Math.min(H * .2, W * .09);
      const grads = (tStart < 0 && gradCache) || [0, 1, 2, 3].map(g => {
        const gr = ctx.createLinearGradient(x0, 0, x0 + span, 0);
        STOPS.forEach((s, k) => { const m = tStart < 0 ? 1 : clamp((front - s) / .16 + .5); gr.addColorStop(s, rgb(mix(from[g][k], to[g][k], m))); });
        return gr;
      });
      gradCache = tStart < 0 ? grads : null;
      const t = time;
      for (let pass = 0; pass < 8; pass++) {
        const g = pass >> 1, wc = pass & 1;
        ctx.beginPath();
        for (const s of strands) {
          if (s.g !== g || s.w !== wc) continue;
          for (let j = 0; j <= SEG; j++) {
            const f = j / SEG * s.len, x = x0 + f * span;
            const env = .18 + .82 * Math.pow(f, 1.25);
            let y = cy + A * env * (Math.sin(f * 6.9 - t * .62) + .38 * Math.sin(f * 13.1 - t * .97 + 1.3));
            const th = H * (.035 + .3 * Math.pow(f, 1.35));
            y += s.o * th + Math.sin(f * 17 + s.ph - t * 1.3) * s.wa * env * 3.2;
            if (s.fly) y += Math.sin(f * 9 + s.ph - t * .8) * s.fly * 9 * f * f;
            if (pointer.k > .01) { const dx = x - pointer.x, dy = y - pointer.y, d2 = dx * dx + dy * dy; y += Math.sign(dy || 1) * pointer.k * 34 * Math.exp(-d2 / 5200); }
            if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
        }
        ctx.strokeStyle = grads[g];
        ctx.lineWidth = wc ? (g === 3 ? 1.1 : 1.9) : (g === 3 ? .6 : 1);
        ctx.globalAlpha = g === 3 ? .85 : .95;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    // play loop: runs only while visible, tab shown, and either playing or finishing a re-tint
    let playing = !still(), visible = false, raf = 0, last = 0;
    const needs = () => visible && !document.hidden && (playing || tStart >= 0 || (pointer.k > .01 && !still()));
    const loop = now => {
      const dt = Math.min(50, now - (last || now)); last = now;
      if (playing) time += dt / 1000;
      const kt = pointer.on && !still() ? 1 : 0; pointer.k += (kt - pointer.k) * Math.min(1, dt / 160);
      draw(now);
      raf = needs() ? requestAnimationFrame(loop) : 0; if (!raf) last = 0;
    };
    const kick = () => { if (!raf && needs()) raf = requestAnimationFrame(loop); };
    const setPause = () => {
      const p = playing || shot; // screenshots show the normal, moving state of the control
      if (pauseBtn) { pauseBtn.classList.toggle("is-paused", !p); $(".pz-t", pauseBtn).textContent = p ? "Pause motion" : "Play motion"; }
      lock.setAttribute("aria-label", `Illustration of a long lock of hair in ${cur.name}${playing ? ", moving gently" : ", standing still"}.`);
    };
    if (pauseBtn) {
      pauseBtn.hidden = false;
      pauseBtn.addEventListener("click", () => { playing = !playing; setPause(); kick(); });
    }
    setPause();
    lock.addEventListener("pointermove", e => { const b = lock.getBoundingClientRect(); pointer.x = e.clientX - b.left; pointer.y = e.clientY - b.top; pointer.on = e.pointerType === "mouse"; kick(); });
    lock.addEventListener("pointerleave", () => { pointer.on = false; kick(); });
    document.addEventListener("visibilitychange", kick);
    inView(wrap, v => { visible = v; kick(); });
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(size);
    size();
    if ("ResizeObserver" in window) new ResizeObserver(size).observe(lock);
    rmq.addEventListener && rmq.addEventListener("change", e => { reduced = e.matches; root.classList.toggle("rm", reduced || shot); if (reduced) { playing = false; setPause(); } });

    // controls
    const sets = $$(".tone-set"), card = $(".shade-card");
    const fill = (id, txt) => { const el = $("#" + id); el.textContent = txt; };
    const pick = (key, animate = true) => {
      const sh = SHADES[key]; if (!sh || sh === cur) return;
      cur = sh;
      to = ramp(sh);
      gradCache = null;
      if (still() || !animate) { from = to; tStart = -1; draw(); }
      else { tStart = performance.now(); kick(); }
      fill("scName", sh.name); fill("scSvc", sh.svc); fill("scTime", sh.time); fill("scPrice", sh.price); fill("scNote", sh.note);
      announce(`${sh.name}: ${sh.svc}, about ${sh.time}, ${sh.price}. Sample pricing.`);
      setPause();
      if (!still()) { const n = $("#scName"); n.classList.remove("swap"); void n.offsetWidth; n.classList.add("swap"); }
    };
    // mid-transition re-picks start from whatever is on screen now
    const snapshot = () => { if (tStart < 0) return; const p = clamp((performance.now() - tStart) / TDUR), e = 1 - Math.pow(1 - p, 3), front = e * 1.35 - .2; from = from.map((row, g) => row.map((c, k) => mix(c, to[g][k], clamp((front - STOPS[k]) / .16 + .5)))); };
    const showFam = fam => {
      sets.forEach(s => { s.hidden = s.dataset.fam !== fam; });
      const set = sets.find(s => s.dataset.fam === fam);
      let r = $("input:checked", set);
      if (!r) { r = $("input", set); r.checked = true; }
      snapshot(); pick(r.value);
    };
    $$("input[name=fam]").forEach(r => r.addEventListener("change", () => showFam(r.value)));
    $$(".tone-set input").forEach(r => r.addEventListener("change", () => { snapshot(); pick(r.value); }));
    // initial state: copper family, penny tone
    sets.forEach(s => { s.hidden = s.dataset.fam !== "copper"; });

    $(".sc-book").addEventListener("click", e => {
      e.preventDefault();
      const svc = cur.fam === "vivid" ? "vivid" : /foils|balayage/i.test(cur.svc) ? "foils" : "colour";
      // the shade's own length goes with it, so the form only offers times it can finish in
      const m = cur.time.replace(/\u00a0/g, " "), hrs = (+(m.match(/(\d+) hr/) || [0, 0])[1]) + (+(m.match(/hr (\d+)/) || [0, 0])[1] + +(m.match(/^(\d+) min/) || [0, 0])[1]) / 60;
      prefill({ service: svc, len: hrs, note: `Shade from the finder: ${cur.name} (${cur.svc}).`, tag: `Added from the shade finder: ${cur.name}` });
    });
  }

  /* ================= 2. MENU PRINT-IN ================= */
  const groups = $$(".cs-group");
  if (groups.length && !still() && "IntersectionObserver" in window) {
    groups.forEach(g => g.classList.add("ink-ready"));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("inked"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -18% 0px" });
    groups.forEach(g => io.observe(g));
  }

  /* ================= 3. STYLISTS -> BOOKING ================= */
  $$(".chair").forEach(c => {
    $(".ch-book", c).addEventListener("click", () => {
      const name = $(".ch-name", c).firstChild.textContent.trim();
      const slot = $(".ch-slot b", c).textContent;
      prefill({ service: c.dataset.service, stylist: c.dataset.stylist, day: c.dataset.day, time: c.dataset.time, tag: `Holding ${name}'s next slot: ${slot}` });
    });
  });

  /* ================= 4. CONSULTATION STRAND ================= */
  // colour runs along the strand as the steps scroll up; each step number fills when the colour passes it.
  // wide screens only: below 1100px the steps stack and the strand is hidden, so every number shows filled.
  const strandWrap = $(".strand-wrap");
  if (strandWrap && !still()) {
    const bs = $$(".steps b", strandWrap), wide = matchMedia("(min-width: 1101px)");
    let near = false, tick = false, centres = [];
    const measure = () => { const w = strandWrap.getBoundingClientRect(); centres = bs.map(b => { const r = b.getBoundingClientRect(); return (r.left + r.width / 2 - w.left) / w.width; }); };
    const upd = () => {
      tick = false; if (!wide.matches) return;
      const b = strandWrap.getBoundingClientRect(), vh = innerHeight;
      const p = clamp((vh * .85 - b.top) / (vh * .5));
      strandWrap.style.setProperty("--p", p.toFixed(3));
      bs.forEach((el, i) => el.classList.toggle("lit", p >= centres[i]));
    };
    const mode = () => { strandWrap.classList.toggle("strand-on", wide.matches); if (wide.matches) { measure(); upd(); } else strandWrap.style.removeProperty("--p"); };
    inView(strandWrap, v => { near = v; if (v) upd(); }, { rootMargin: "200px 0px" });
    addEventListener("scroll", () => { if (near && !tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
    wide.addEventListener && wide.addEventListener("change", mode);
    addEventListener("resize", () => { if (wide.matches) measure(); });
    mode();
  }

  /* ================= 5. GALLERY FILTER (FLIP) ================= */
  const gal = $(".gallery");
  if (gal) {
    const figs = $$(".g", gal), btns = $$(".filters button");
    btns.forEach(b => b.addEventListener("click", () => {
      const f = b.dataset.f;
      // a second click mid-move: land the running moves first, so the next measure is from where things really are
      figs.forEach(x => x.getAnimations && x.getAnimations({ subtree: true }).forEach(a => { a.onfinish = null; a.finish(); }));
      btns.forEach(x => x.setAttribute("aria-pressed", x === b));
      const first = new Map(figs.filter(x => !x.hidden).map(x => [x, x.getBoundingClientRect()]));
      figs.forEach(x => { x.hidden = !(f === "all" || x.dataset.fam === f); });
      gal.dataset.f = f;
      const shown = figs.filter(x => !x.hidden);
      announce(`Showing ${shown.length} ${f === "all" ? "photos" : f + " photos"}.`);
      if (still() || !gal.animate) return;
      shown.forEach((x, i) => {
        const a = first.get(x), z = x.getBoundingClientRect();
        if (a) {
          // slide only: the photo re-crops to its new cell at once, so nothing stretches
          const dx = a.left - z.left, dy = a.top - z.top;
          if (dx || dy) x.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.75,.15,1)" });
          const cap = $("figcaption", x);
          if (cap) cap.animate([{ opacity: 0 }, { opacity: 0, offset: .55 }, { opacity: 1 }], { duration: 420, easing: "linear" });
        } else {
          x.animate([{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 360, delay: 60, easing: "cubic-bezier(.2,.75,.15,1)", fill: "backwards" });
        }
      });
    }));
  }

  /* ================= hours: mark today ================= */
  const d = new Date().getDay(), row = $(`.hours tr[data-d="${d === 1 ? 0 : d}"]`);
  const HOURS = { 2: [10, 19], 3: [10, 20], 4: [10, 20], 5: [9, 18], 6: [8, 16] }; // same as the table and the footer
  const nowH = () => { const n = new Date(); return n.getHours() + n.getMinutes() / 60; };
  if (row) {
    row.classList.add("is-today"); const t = $("#today"), h = HOURS[d];
    const hol = ["12-25", "1-1"].includes(`${new Date().getMonth() + 1}-${new Date().getDate()}`);
    if (t) t.textContent = !h || hol ? "· closed today" : nowH() >= h[0] && nowH() < h[1] ? "· open now" : "· closed now";
  }

  /* ================= booking: prefill + demo form ================= */
  const form = $("#bookForm"), err = $("#bfErr"), tag = $("#fromTag");
  // some slots are taken, the same way every time for a given day
  const TAKEN = { tue: ["1:00", "5:30"], wed: ["10:30", "2:30"], thu: ["1:00", "4:15"], fri: ["11:30", "2:30"], sat: ["10:30", "1:00"] };
  const DIDX = { tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  const toH = v => { let [h, m] = v.split(":").map(Number); if (h < 8) h += 12; return h + m / 60; }; // 1:00-5:30 are afternoon
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const CLOSED = ["12-25", "1-1"]; // Christmas Day, New Year's Day
  const isClosed = dt => CLOSED.includes(`${dt.getMonth() + 1}-${dt.getDate()}`);
  const dates = {};
  // a slot needs an hour before closing, and today's slots need to be at least an hour away
  // the chosen service has to finish before closing (at least an hour is always kept)
  const LEN = { cut: 1.5, colour: 1.75, foils: 3.5, vivid: 4, consult: .5 }; // each group's longest menu line (curl cut 1 hr 30, single process 1 hr 45, full-head foils 3 hr 30)
  const svcNow = () => { const s = $("#bfService"); return s ? s.value : null; };
  let shadeLen = 0; // set by "Book this shade", cleared when the service is changed by hand
  const open = (day, t, svc = svcNow(), extra = shadeLen) => {
    const [o, c] = HOURS[DIDX[day]], h = toH(t), dt = dates[day], len = Math.max(1, LEN[svc] || 1, extra || 0);
    if (h < o || h + len > c || (TAKEN[day] || []).includes(t)) return false;
    return !(dt && dt.getTime() === today.getTime() && h < nowH() + 1);
  };
  const TIMES = $$("#bfTimes input").map(i => i.value);
  const firstFree = (day, from, svc, extra) => { const k = from ? TIMES.indexOf(from) : 0; return TIMES.slice(Math.max(0, k)).find(t => open(day, t, svc, extra)) || null; };
  const setTaken = day => {
    $$("#bfTimes input").forEach(i => {
      const off = !!day && !open(day, i.value);
      i.disabled = off; if (off && i.checked) i.checked = false;
    });
  };
  // the day chips run in date order from today; today only counts if a slot is still free
  const dayBox = $("#bfDays"), dayErr = $("#dayErr"), timeErr = $("#timeErr");
  $$("#bfDays input").map(i => {
    const off = (DIDX[i.value] - today.getDay() + 7) % 7;
    const dt = new Date(today); dt.setDate(today.getDate() + off); dates[i.value] = dt;
    if (off === 0 && firstFree(i.value) === null) { dt.setDate(dt.getDate() + 7); }
    while (isClosed(dt)) dt.setDate(dt.getDate() + 7);
    const s = i.nextElementSibling; s.insertAdjacentHTML("beforeend", `<small>${dt.getTime() === today.getTime() ? "Today" : dt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</small>`);
    i.addEventListener("change", () => { setTaken(i.value); setChipErr(dayBox, dayErr, false); setChipErr($("#bfTimes"), timeErr, false); });
    return [dt, i.parentElement];
  }).sort((a, b) => a[0] - b[0]).forEach(([, l]) => dayBox.insertBefore(l, dayErr));
  $$("#bfTimes input").forEach(i => i.addEventListener("change", () => setChipErr($("#bfTimes"), timeErr, false)));
  // a longer service can rule out late slots, so the times are checked again when it changes
  $("#bfService").addEventListener("change", () => { shadeLen = 0; const d = $("#bfDays input:checked"); setTaken(d ? d.value : null); });
  // the message is described from the control it's about: the first chip, or the day chip when that day has no times left
  function setChipErr(box, msg, on, target = $("input", box), text) {
    box.classList.toggle("bad", on); msg.hidden = !on;
    if (text) msg.textContent = text; else if (!on && msg.dataset.base) msg.textContent = msg.dataset.base;
    $$(`[aria-describedby="${msg.id}"]`).forEach(e => e.removeAttribute("aria-describedby"));
    if (on) target.setAttribute("aria-describedby", msg.id);
  }
  timeErr.dataset.base = timeErr.textContent;
  // the stylists' "next open" lines come from the same rules as the form
  // more than six days out, the label carries the date so it's clear which week
  const dayName = day => {
    const dt = dates[day], name = day[0].toUpperCase() + day.slice(1);
    if (dt.getTime() === today.getTime()) return "Today";
    return (dt - today) / 864e5 > 6 ? `${name} ${dt.toLocaleDateString("en-US", { month: "short", day: "numeric" })},` : name;
  };
  // if a stylist's usual day has nothing left, the card rolls on to their next day with a free slot
  const ORDER = Object.keys(dates).sort((a, b) => dates[a] - dates[b]);
  $$(".chair").forEach(c => {
    const k = ORDER.indexOf(c.dataset.day);
    let day = c.dataset.day, t = null;
    for (let n = 0; n < ORDER.length && !t; n++) {
      day = ORDER[(k + n) % ORDER.length];
      t = firstFree(day, n ? null : c.dataset.time, c.dataset.service, 0);
    }
    if (t) { c.dataset.day = day; c.dataset.time = t; }
    const b = $(".ch-slot b", c); if (b) b.textContent = t ? `${dayName(day)} ${t}` : "Call the studio";
  });
  const firstDay = () => $$("#bfDays input").find(i => firstFree(i.value) !== null) || null;
  const setDefaultDay = () => { const i = firstDay(); if (i === null) { setTaken(null); return; } i.checked = true; setTaken(i.value); };
  setDefaultDay();
  let sent = false;
  const resetDone = () => {
    if (!sent) return;
    sent = false; shadeLen = 0; form.reset(); $(".bf-done", form).hidden = true; form.classList.remove("is-sent");
    [...form.children].forEach(c => { c.inert = false; });
    $("button[type=submit]", form).removeAttribute("aria-disabled");
    setDefaultDay();
  };
  function prefill(o) {
    resetDone();
    shadeLen = o.len || 0;
    if (o.service) {
      $("#bfService").value = o.service;
      // if the picked day can't fit this service any more, move to the first day that can
      const d = $("#bfDays input:checked");
      if (!o.day && (!d || firstFree(d.value) === null)) setDefaultDay(); else setTaken(d ? d.value : null);
    }
    if (o.stylist) $("#bfStylist").value = o.stylist;
    if (o.day) { const r = $(`#bfDays input[value="${o.day}"]`); r.checked = true; setTaken(o.day); }
    if (o.time) { const r = $(`#bfTimes input[value="${o.time}"]`); if (r && !r.disabled) r.checked = true; }
    // a shade note only belongs to a shade booking: any other prefill takes it out
    { const n = $("#bfNotes"), rest = n.value.startsWith("Shade from") ? n.value.split("\n").slice(1).join("\n") : n.value;
      n.value = o.note ? o.note + (rest ? "\n" + rest : "") : rest; }
    if (o.tag) { tag.textContent = o.tag; tag.hidden = false; tag.style.animation = "none"; void tag.offsetWidth; tag.style.animation = ""; }
    const h = $("#book-h");
    $("#book").scrollIntoView({ behavior: still() ? "auto" : "smooth", block: "start" });
    h.focus({ preventScroll: true });
  }
  $("#quick").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target, day = f.day.value;
    prefill({ service: f.service.value, day, time: null, tag: `From the cover: ${f.service.options[f.service.selectedIndex].text}, ${f.day.options[f.day.selectedIndex].text}` });
  });
  form.addEventListener("submit", e => {
    e.preventDefault();
    if (sent) return;
    let ok = true; const bad = [];
    const day = $("#bfDays input:checked"), time = $("#bfTimes input:checked");
    // a checked day can have every time struck out (late in the day, or a long service): send them back to the day chips
    const anyTime = !!$("#bfTimes input:not(:disabled)"), noneLeft = !!day && !time && !anyTime;
    setChipErr(dayBox, dayErr, !day);
    if (noneLeft) setChipErr($("#bfTimes"), timeErr, true, day, "No times left that day for this service. Pick another day.");
    else setChipErr($("#bfTimes"), timeErr, !time, $("#bfTimes input:not(:disabled)") || undefined);
    if (!day) bad.push($("#bfDays input"));
    if (noneLeft) bad.push(day); else if (!time) bad.push($("#bfTimes input:not(:disabled)") || $("#bfDays input"));
    $$("input[required]", form).forEach(i => {
      const v = i.value.trim();
      const b = !v || (i.name === "phone" && v.replace(/\D/g, "").length < 10) || (i.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v));
      i.classList.toggle("bad", b); i.setAttribute("aria-invalid", b);
      if (b) { i.setAttribute("aria-describedby", "bfErr"); bad.push(i); } else i.removeAttribute("aria-describedby");
    });
    ok = !bad.length; err.hidden = ok;
    if (!ok) { bad[0].focus(); return; }
    const st = $("#bfStylist"), sv = $("#bfService");
    const dl = day.nextElementSibling, ds = dl.querySelector("small"), dWhen = ds && ds.textContent === "Today" ? "Today" : `${dl.firstChild.textContent.trim()}${ds ? " " + ds.textContent : ""}`;
    $("#bfdWhat").textContent = `${dWhen}, ${time.value} · ${sv.options[sv.selectedIndex].text.replace(/ \(free\)/, "")}${st.value === "any" ? "" : " with " + st.options[st.selectedIndex].text.split(" · ")[0]}`;
    // nothing is disabled under the focus: the note takes focus, then the fields behind it go inert
    sent = true;
    // the form folds down to the note, then the note takes focus (and scrolls into view if the fold moved it)
    const done = $(".bf-done", form); form.classList.add("is-sent"); done.hidden = false; done.focus();
    $("button[type=submit]", form).setAttribute("aria-disabled", "true");
    [...form.children].forEach(c => { if (c !== done) c.inert = true; });
  });
  $(".bf-again", form).addEventListener("click", () => { resetDone(); tag.hidden = true; $("#bfService").focus(); });
  // the error line goes away as soon as nothing is marked any more
  const clearErr = () => { if (!$(".bad", form)) err.hidden = true; };
  $$("input,textarea", form).forEach(i => i.addEventListener("input", () => { i.classList.remove("bad"); i.removeAttribute("aria-invalid"); i.removeAttribute("aria-describedby"); clearErr(); }));
  $$("#bfDays input, #bfTimes input").forEach(i => i.addEventListener("change", clearErr));

  /* ================= phone bar: the orange button turns lilac while the orange section is behind it ================= */
  { const bar = $(".mbar"), sec = $("#consult");
    if (bar && sec && "IntersectionObserver" in window)
      new IntersectionObserver(([e]) => bar.classList.toggle("on-flame", e.isIntersecting), { rootMargin: "-90% 0px 0px 0px" }).observe(sec); }

  /* ================= design notes ================= */
  const notesBtn = $(".notes-toggle");
  const syncNotes = on => { notesBtn.textContent = on ? "Hide design notes" : "Show design notes"; };
  notesBtn.addEventListener("click", () => syncNotes(document.body.classList.toggle("show-notes")));
  syncNotes(document.body.classList.contains("show-notes"));
})();
