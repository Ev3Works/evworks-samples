/* Tierwell sample site: all motion is drawn from code, no libraries.
   1. hero: two-bay crane simulation on canvas
   2. problem: 100 crane moves filling with scroll (CSS scroll timeline, JS fallback)
   3. how it works: pinned SVG stage, every frame a pure function of scroll
   4. product: scripted planner console
   5. integrations: SVG wiring with SMIL pulses
   Static states for ?shot and prefers-reduced-motion. */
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
  const NS = "http://www.w3.org/2000/svg";
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeS = t => -(Math.cos(Math.PI * t) - 1) / 2;
  const css = getComputedStyle(root);
  const C = n => css.getPropertyValue("--" + n).trim();
  const PAL = { b: [C("b0"), C("b1"), C("b2"), C("b3")], ink: C("ink"), ink2: C("ink2"), mute: C("mute"), faint: C("faint"), blue: C("blue"), card: C("card"), night: C("night"), ground: C("ground") };
  const TXT = ["#121618", "#121618", "#ffffff", "#ffffff"];
  const svg = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const mulberry = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const inView = (el, cb, margin = "0px") => { if (!("IntersectionObserver" in window)) { cb(true); return; } new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), { rootMargin: margin }).observe(el); };

  /* ---------------- nav ---------------- */
  const nav = $(".nav");
  const onScrollNav = () => nav.classList.toggle("solid", scrollY > 8);
  addEventListener("scroll", onScrollNav, { passive: true }); onScrollNav();
  const burger = $(".burger");
  const setMenu = open => {
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", open);
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.style.overflow = open ? "hidden" : "";
    ["main", ".foot", ".sample-bar", ".skip"].forEach(s => { const el = $(s); if (el) el.inert = open; });
    if (open) $("#menu a").focus();
  };
  burger.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  $$(".links a").forEach(a => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); burger.focus(); } });
  addEventListener("resize", () => { if (innerWidth > 1100 && nav.classList.contains("open")) setMenu(false); });
  if (/[?&]menu\b/.test(q)) setMenu(true);
  // current section underline
  if ("IntersectionObserver" in window) {
    const map = new Map($$(".links a[href^='#']").map(a => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver(es => es.forEach(e => { const a = map.get(e.target.id); if (!a) return; a.classList.toggle("cur", e.isIntersecting); if (e.isIntersecting) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); }), { rootMargin: "-45% 0px -50% 0px" });
    map.forEach((a, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ================= 1. HERO SIMULATION ================= */
  const ROWS = 6, MAXT = 5, START = 14, LEADT = 8, SPREAD = 24, NOISE = 2, LANE = ROWS + .3, BED = .42, CLEAR = MAXT + .3;
  const spec = k => { const r = mulberry(9001 + k * 7919); return [r(), r()]; };
  const makeBox = k => { const [a, b] = spec(k); const dep = k < START ? a * (LEADT + SPREAD) : (k - START) + LEADT + a * SPREAD; return { k, dep, pred: dep + (b - .5) * NOISE }; };

  class Bay {
    constructor(fig) {
      this.fig = fig; this.mode = fig.dataset.mode; this.cv = $("canvas", fig); this.ctx = this.cv.getContext("2d");
      this.out = Object.fromEntries($$("dd[data-k]", fig).map(d => [d.dataset.k, d]));
      this.rand = mulberry(this.mode === "naive" ? 41 : 42);
      this.stacks = Array.from({ length: ROWS }, () => []);
      this.k = 0; this.cur = 0; this.served = 0; this.digs = 0; this.bars = []; this.allBars = []; this.pickLifts = 0;
      for (; this.k < START; this.k++) { const b = makeBox(this.k); this.stacks[this.choose(b, -1)].push(b); }
      this.crane = { x: 2, h: CLEAR, box: null, dig: false };
      this.veh = { off: 2.6, box: null, kind: "truck", q: [] };
      this.phase = "pick"; this.target = null; this.act = null; this.newBox = null;
      this.stats();
    }
    choose(box, ex) {
      const cand = []; for (let c = 0; c < ROWS; c++) if (c !== ex && this.stacks[c].length < MAXT) cand.push(c);
      if (this.mode === "naive") {
        // the usual rule of thumb: keep the block level (lowest stack first), dig-outs go to the lowest stack nearby
        if (ex < 0) return cand.reduce((a, c) => this.stacks[c].length < this.stacks[a].length ? c : a);
        return cand.reduce((a, c) => (this.stacks[c].length < this.stacks[a].length || (this.stacks[c].length === this.stacks[a].length && Math.abs(c - ex) < Math.abs(a - ex))) ? c : a);
      }
      // Tierwell: a stack is only as good as its soonest leaver. Go on the tightest stack that still leaves after this box,
      // else an empty one, else the stack that will bury the least.
      let best = -1, bf = Infinity;
      for (const c of cand) { const m = this.minP(c); if (this.stacks[c].length && m >= box.pred && m - box.pred < bf) { bf = m - box.pred; best = c; } }
      if (best >= 0) return best;
      const empty = cand.find(c => !this.stacks[c].length); if (empty !== undefined) return empty;
      return cand.reduce((a, c) => this.minP(c) > this.minP(a) ? c : a);
    }
    minP(c, skipTop) { const S = this.stacks[c]; let m = Infinity; for (let i = 0; i < S.length - (skipTop ? 1 : 0); i++) m = Math.min(m, S[i].pred); return m; }
    // housekeeping: in idle crane time, move one box that sits on an earlier leaver to a stack where it buries nothing
    houseMove() {
      if (this.mode !== "smart") return null;
      let mv = null, gain = 0;
      for (let c = 0; c < ROWS; c++) {
        const S = this.stacks[c]; if (S.length < 2) continue; const t = S[S.length - 1], under = this.minP(c, true); if (under >= t.pred) continue;
        for (let d = 0; d < ROWS; d++) { if (d === c || this.stacks[d].length >= MAXT || this.minP(d) < t.pred) continue; const g = (t.pred - under) - (this.stacks[d].length ? 0 : 3); if (g > gain) { gain = g; mv = [c, d]; } }
      }
      return mv;
    }
    find(box) { for (let c = 0; c < ROWS; c++) { const i = this.stacks[c].indexOf(box); if (i >= 0) return [c, i]; } return null; }
    earliest() { let m = null; this.stacks.forEach(S => S.forEach(b => { if (!m || b.dep < m.dep) m = b; })); return m; }
    stats() {
      const set = (k, v) => { if (this.out[k] && this.out[k].textContent !== v) this.out[k].textContent = v; };
      // trucks is the running total; digs and lifts per truck cover the last 24 trucks, like the strip under the bay
      const n = this.bars.length, lifts = this.bars.reduce((a, b) => a + b, 0);
      set("served", String(this.served)); set("digs", String(lifts - n));
      set("ratio", n ? (lifts / n).toFixed(2) : "–");
      const m = this.allBars.length; set("all", m ? (this.allBars.reduce((a, b) => a + b, 0) / m).toFixed(2) : "–");
    }
    served1() { this.served++; this.cur = this.served; this.bars.push(this.pickLifts); this.allBars.push(this.pickLifts); if (this.bars.length > 24) this.bars.shift(); if (this.allBars.length > 24) this.allBars.shift(); this.pickLifts = 0; this.stats(); }
    // a lift after the truck has left (stowing the new box, a tidy move) still costs crane time: count it against that truck
    extraLift() { if (this.allBars.length) this.allBars[this.allBars.length - 1]++; this.stats(); }
    // instant version of one truck cycle, for static frames
    fastCycle() {
      const t = this.earliest(); const [r] = this.find(t); const S = this.stacks[r];
      this.pickLifts = 0;
      while (S[S.length - 1] !== t) { const top = S.pop(); this.stacks[this.choose(top, r)].push(top); this.digs++; this.pickLifts++; }
      S.pop(); this.pickLifts++; this.served1(t);
      const nb = makeBox(this.k++); this.stacks[this.choose(nb, -1)].push(nb); this.extraLift();
      const hm = this.houseMove(); if (hm) { this.stacks[hm[1]].push(this.stacks[hm[0]].pop()); this.extraLift(); }
    }
    // ---- animated version ----
    drive(dir, box, kind) { this.veh.q.push({ to: dir === "in" ? 0 : 2.6, box, kind, t: 0, from: null }); }
    vehReady() { return !this.veh.q.length && this.veh.off === 0; }
    planMove(box, from, to, dig) {
      const c = this.crane, segs = [];
      const tr = d => (150 + 115 * Math.abs(d)) / SPEED, ho = d => (120 + 60 * Math.abs(d)) / SPEED;
      segs.push({ x: from.c, h: CLEAR, d: tr(from.c - c.x) });
      segs.push({ x: from.c, h: from.t, d: ho(CLEAR - from.t) });
      segs.push({ grab: true, d: 110 / SPEED });
      segs.push({ x: from.c, h: CLEAR, d: ho(CLEAR - from.t) });
      segs.push({ x: to.c, h: CLEAR, d: tr(to.c - from.c) });
      segs.push({ x: to.c, h: to.t, d: ho(CLEAR - to.t) });
      segs.push({ release: true, d: 90 / SPEED });
      segs.push({ x: to.c, h: CLEAR, d: ho(CLEAR - to.t) * .8 });
      return { box, from, to, dig, segs, i: 0, t: 0, sx: c.x, sh: c.h };
    }
    next() {
      if (this.phase === "pick") {
        if (!this.target) { this.target = this.earliest(); this.pickLifts = 0; if (this.veh.off !== 0 || this.veh.q.length) this.drive("in", null, "truck"); }
        const [r, i] = this.find(this.target), S = this.stacks[r];
        if (S.length - 1 > i) { const top = S[S.length - 1], d = this.choose(top, r); return this.planMove(top, { c: r, t: S.length - 1 }, { c: d, t: this.stacks[d].length }, true); }
        return this.planMove(this.target, { c: r, t: i }, { c: LANE, t: BED, lane: true }, false);
      }
      if (this.phase === "stow") {
        const nb = this.newBox, d = this.choose(nb, -1);
        return this.planMove(nb, { c: LANE, t: BED, lane: true }, { c: d, t: this.stacks[d].length }, false);
      }
      if (this.phase === "house") {
        const hm = this.houseMove(); if (!hm) { this.phase = "pick"; return this.next(); }
        const [c, d] = hm, m = this.planMove(this.stacks[c][this.stacks[c].length - 1], { c, t: this.stacks[c].length - 1 }, { c: d, t: this.stacks[d].length }, false);
        m.hk = true; return m;
      }
    }
    update(dt) {
      // vehicle in the lane
      const v = this.veh;
      if (v.q.length) {
        const j = v.q[0];
        if (j.from === null) { j.from = v.off; if (j.to === 0) { v.box = j.box; v.kind = j.kind; } }
        j.t += dt; const u = clamp(j.t / (430 / SPEED));
        v.off = lerp(j.from, j.to, easeS(u));
        if (u >= 1) { v.off = j.to; v.q.shift(); if (j.to !== 0) v.box = null; }
      }
      // crane
      if (!this.act) this.act = this.next();
      const a = this.act; if (!a) return;
      const c = this.crane; let left = dt;
      while (left > 0 && a.i < a.segs.length) {
        const s = a.segs[a.i];
        if (a.t === 0) {
          if (s.grab) {
            if (a.from.lane && !(this.vehReady() && v.box)) return;
            if (a.from.lane) v.box = null; else this.stacks[a.from.c].pop();
            c.box = a.box; c.dig = a.dig; c.hk = !!a.hk;
          } else if (s.release) {
            if (a.to.lane && !(this.vehReady() && !v.box)) return;
            if (a.to.lane) v.box = a.box; else this.stacks[a.to.c].push(a.box);
            c.box = null; c.dig = false; c.hk = false;
            if (this.phase === "pick") this.pickLifts++; else this.extraLift();
            if (a.dig) { this.digs++; this.stats(); }
          }
          a.sx = c.x; a.sh = c.h;
        }
        const step = Math.min(left, s.d - a.t); a.t += step; left -= step;
        const u = s.d ? clamp(a.t / s.d) : 1;
        if (s.x !== undefined) { c.x = lerp(a.sx, s.x, ease(u)); c.h = lerp(a.sh, s.h, ease(u)); }
        if (a.t >= s.d) { a.i++; a.t = 0; }
      }
      if (a.i >= a.segs.length) {
        this.act = null;
        if (this.phase === "pick" && !a.dig) {
          const t = this.target; this.target = null; this.served1(t);
          this.drive("out", null, "truck");
          this.newBox = makeBox(this.k++); this.drive("in", this.newBox, "tractor");
          this.phase = "stow";
        } else if (this.phase === "stow") {
          this.drive("out", null, "tractor"); this.phase = this.mode === "smart" ? "house" : "pick";
        } else if (this.phase === "house") this.phase = "pick";
      }
    }
    size() {
      const r = this.cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      if (!r.width) return;
      this.W = r.width; this.H = r.height;
      this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const W = this.W, H = this.H;
      this.strip = W < 420 ? 40 : 48;
      this.pad = Math.max(16, W * .035);
      this.colW = (W - this.pad * 2 - 18) / (ROWS + 1.75);
      this.ground = H - this.strip - 26;
      this.top = 26;
      this.tierH = Math.min(this.colW * .56, (this.ground - this.top - 12) / (CLEAR + 1.25));
      this.x0 = this.pad + 9;
      this.draw();
    }
    bx(c) { return this.x0 + c * this.colW; }
    by(h) { return this.ground - (h + 1) * this.tierH; }
    drawBox(b, x, y, w, h, wanted) {
      const g = this.ctx, r = this.rank.get(b) || 0, bk = r < DAY[0] ? 0 : r < DAY[1] ? 1 : r < DAY[2] ? 2 : 3;
      g.fillStyle = PAL.b[bk]; g.fillRect(x, y, w, h);
      g.strokeStyle = "rgba(0,0,0,.24)"; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, w - 1, h - 1);
      g.strokeStyle = "rgba(0,0,0,.08)"; g.beginPath();
      for (let lx = x + 5; lx < x + w - 3; lx += 5) { g.moveTo(Math.round(lx) + .5, y + 2); g.lineTo(Math.round(lx) + .5, y + h - 2); }
      g.stroke();
      if (w > 34) { g.fillStyle = TXT[bk]; g.font = `500 ${w > 60 ? 10.5 : 10}px "Martian Mono", monospace`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(DAYS[bk], x + w / 2, y + h / 2 + .5); }
      if (wanted) { g.strokeStyle = PAL.blue; g.lineWidth = 2.5; g.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3); g.fillStyle = PAL.blue; g.fillRect(x - 7, y + h / 2 - 3, 4, 6); }
    }
    draw() {
      const g = this.ctx, W = this.W, H = this.H; if (!W) return;
      const cw = this.colW, bw = cw - 4, th = this.tierH, bh = th - 3;
      g.clearRect(0, 0, W, H);
      // pickup day comes from the box's place in the truck queue, so a box moves up the scale as the day rolls on
      const all = []; this.stacks.forEach(S => all.push(...S)); if (this.crane.box) all.push(this.crane.box); if (this.veh.box) all.push(this.veh.box);
      all.sort((a, z) => a.dep - z.dep); this.rank = new Map(all.map((b, i) => [b, i]));
      // ground, slot marks, lane
      const gx0 = this.bx(0) - 6, gx1 = this.bx(LANE) + cw * 1.25;
      g.fillStyle = PAL.ink; g.fillRect(gx0, this.ground, this.bx(ROWS) - gx0 - 4, 2);
      g.strokeStyle = PAL.faint; g.lineWidth = 1; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(this.bx(LANE) - 4, this.ground + 1); g.lineTo(gx1, this.ground + 1); g.stroke(); g.setLineDash([]);
      g.fillStyle = PAL.mute; g.font = `500 10px "Martian Mono", monospace`; g.textAlign = "center"; g.textBaseline = "top";
      for (let c = 0; c < ROWS; c++) g.fillText(String(c + 1), this.bx(c) + cw / 2 - 2, this.ground + 7);
      g.fillText("LANE", this.bx(LANE) + bw / 2, this.ground + 7);
      // stacks
      const tgt = this.target;
      this.stacks.forEach((S, c) => S.forEach((b, t) => this.drawBox(b, this.bx(c), this.by(t) + 3, bw, bh, b === tgt)));
      // vehicle
      const v = this.veh, vx = this.bx(LANE) + v.off * cw;
      if (v.off < 2.5) {
        const bedY = this.ground - BED * th;
        g.fillStyle = PAL.ink; g.fillRect(vx - 2, bedY, bw + 4, 3);
        g.fillStyle = v.kind === "tractor" ? PAL.faint : PAL.ink2; g.fillRect(vx + bw + 3, bedY - th * .62, cw * .26, th * .62 + 3);
        g.fillStyle = PAL.ink; g.beginPath(); g.arc(vx + bw * .18, this.ground - 3.5, 3.5, 0, 7); g.arc(vx + bw * .82, this.ground - 3.5, 3.5, 0, 7); g.arc(vx + bw + 3 + cw * .13, this.ground - 3.5, 3.5, 0, 7); g.fill();
        if (v.box) this.drawBox(v.box, vx, this.by(BED) + 3, bw, bh, v.box === tgt);
      }
      // gantry
      const legL = this.bx(0) - 9, legR = this.bx(LANE) + cw * 1.3;
      g.fillStyle = PAL.ink;
      g.fillRect(legL - 3, this.top, 3, this.ground - this.top); g.fillRect(legR, this.top, 3, this.ground - this.top);
      g.fillRect(legL - 7, this.top - 7, legR - legL + 14, 7);
      const c = this.crane, cx = this.bx(c.x) + bw / 2, sy = this.by(c.h) + 3;
      g.fillRect(cx - bw * .28, this.top, bw * .56, 7);
      g.strokeStyle = PAL.ink; g.lineWidth = 1; g.beginPath();
      g.moveTo(cx - bw * .22 + .5, this.top + 7); g.lineTo(cx - bw * .3 + .5, sy - 4);
      g.moveTo(cx + bw * .22 + .5, this.top + 7); g.lineTo(cx + bw * .3 + .5, sy - 4); g.stroke();
      g.fillRect(cx - bw / 2 - 2, sy - 4, bw + 4, 4);
      if (c.box) {
        this.drawBox(c.box, cx - bw / 2, sy, bw, bh, c.box === tgt);
        if (c.dig || c.hk) { const tag = c.dig ? "DIG" : "TIDY"; g.font = `600 10px "Martian Mono", monospace`; g.textAlign = "left"; g.textBaseline = "middle"; const tw = g.measureText(tag).width, tx = cx + bw / 2 + 6; g.fillStyle = c.dig ? PAL.b[2] : PAL.blue; g.fillText(tag, tx + tw > legR - 4 ? cx - bw / 2 - tw - 6 : tx, sy + bh / 2); }
      }
      // lifts-per-truck strip
      const sy0 = H - this.strip + 6, n = 24, sw = (W - this.pad * 2) / n, unit = (this.strip - 24) / 4;
      g.fillStyle = PAL.mute; g.font = `500 10px "Martian Mono", monospace`; g.textAlign = "left"; g.textBaseline = "top";
      g.fillText("LIFTS PER TRUCK, LAST 24 TRUCKS", this.pad, sy0);
      for (let i = 0; i < n; i++) {
        const L = this.bars[i - (n - this.bars.length)], x = this.pad + i * sw;
        if (L === undefined) { g.fillStyle = "rgba(18,22,24,.14)"; g.fillRect(x, H - 9, sw - 3, 1); continue; }
        const hh = Math.min(4, L) * unit;
        g.fillStyle = PAL.ink2; g.fillRect(x, H - 8 - unit, sw - 3, unit);
        if (L > 1) { g.fillStyle = PAL.b[2]; g.fillRect(x, H - 8 - hh, sw - 3, hh - unit - 1); }
      }
    }
  }
  const SPEED = 1.25, DAY = [3, 7, 11], DAYS = ["WED", "THU", "FRI", "SAT+"];
  const simEl = $("#sim");
  if (simEl) {
    const bays = $$(".bay", simEl).map(f => new Bay(f));
    const btn = $(".sim-toggle", simEl); btn.hidden = false;
    let playing = !still, visible = false, last = 0, raf = 0;
    const setBtn = () => { btn.dataset.paused = !playing; $(".st-txt", btn).textContent = playing ? "Pause" : (reduced ? "Play simulation" : "Play"); btn.setAttribute("aria-label", playing ? "Pause simulation" : "Play simulation"); };
    const loop = now => {
      const dt = Math.min(50, now - (last || now)); last = now;
      bays.forEach(b => { b.update(dt); b.draw(); });
      raf = (playing && visible && !document.hidden) ? requestAnimationFrame(loop) : 0;
      if (!raf) last = 0;
    };
    const kick = () => { if (!raf && playing && visible && !document.hidden) raf = requestAnimationFrame(loop); };
    // start in a lived-in state: a few trucks already served, so the counters mean something at first glance
    bays.forEach(b => { for (let i = 0; i < 48; i++) b.fastCycle(); });
    if (still) {
      if (shot) bays.forEach(b => { for (let t = 0; t < 1500; t += 16) b.update(16); });
    }
    const sizeAll = () => bays.forEach(b => b.size());
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(sizeAll);
    sizeAll();
    if ("ResizeObserver" in window) new ResizeObserver(sizeAll).observe(simEl);
    btn.addEventListener("click", () => { playing = !playing; setBtn(); kick(); });
    document.addEventListener("visibilitychange", kick);
    inView(simEl, v => { visible = v; kick(); });
    setBtn();
  }

  /* ================= 2. PROBLEM GRID ================= */
  const mg = $(".moves-grid");
  if (mg) {
    const r = mulberry(5), digs = new Set();
    while (digs.size < 41) digs.add(Math.floor(r() * 100));
    let html = ""; for (let i = 0; i < 100; i++) html += `<i class="mv${digs.has(i) ? " d" : ""}" style="--i:${i}"></i>`;
    mg.innerHTML = html;
    const prob = $(".problem");
    if (!still && !(window.CSS && CSS.supports("animation-timeline: view()"))) {
      let tick = false;
      const upd = () => { tick = false; const b = prob.getBoundingClientRect(), vh = innerHeight; const cover = (vh - b.top) / (vh + b.height); prob.style.setProperty("--p", clamp((cover - .16) / .34).toFixed(3)); };
      addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true }); upd();
    }
  }

  /* ================= 3. HOW IT WORKS STAGE ================= */
  function buildStage(el, cmp) {
    // cmp = compact phone layout: same scene, larger type, chips in a 2x2 grid
    // compact: the chips sit above the gantry beam, so the crane needs less headroom and the frame wastes less sky
    el.setAttribute("viewBox", cmp ? "0 0 600 556" : "0 40 600 520"); el.classList.toggle("cmp", !!cmp);
    const G = 500, TH = 36, BW = 70, LX = 470, LIFT = G - 4.4 * TH - TH / 2, BY = cmp ? 156 : 62;
    const IP = cmp ? [300, 224] : [300, 150], S1 = cmp ? 1.45 : 1.6;
    const rowL = c => c === 5 ? LX : 50 + c * 78;
    const slot = (c, t) => [rowL(c) + BW / 2, G - (t + 1) * TH + TH / 2];
    const DAYS = ["WED", "THU", "FRI", "SAT+"];
    const bg = svg("rect", { class: "st-bg", x: 0, y: 0, width: 600, height: 600 }, el);
    // ground
    const ground = svg("line", { class: "st-ground", x1: 40, x2: 552, y1: G + 1, y2: G + 1 }, el);
    const ticks = svg("g", {}, el);
    for (let c = 0; c < 5; c++) { svg("line", { class: "st-tick", x1: rowL(c), x2: rowL(c), y1: G + 4, y2: G + 12 }, ticks); svg("line", { class: "st-tick", x1: rowL(c) + BW, x2: rowL(c) + BW, y1: G + 4, y2: G + 12 }, ticks); }
    const laneLbl = svg("text", { class: "st-cap2", x: cmp ? 552 : LX + BW / 2, y: G + 24, "text-anchor": cmp ? "end" : "middle" }, el); laneLbl.textContent = "TRUCK LANE";
    // legend
    const leg = svg("g", { transform: `translate(40 ${G + 38})` }, el), lgap = cmp ? 92 : 74;
    DAYS.forEach((d, i) => { svg("rect", { x: i * lgap, y: cmp ? -11 : -8, width: cmp ? 20 : 16, height: cmp ? 13 : 10, fill: PAL.b[i], stroke: "rgba(0,0,0,.25)" }, leg); const t = svg("text", { class: "st-cap2", x: i * lgap + (cmp ? 28 : 22), y: 1 }, leg); t.textContent = i === 3 ? "Sat+" : d[0] + d.slice(1).toLowerCase(); });
    if (!cmp) { const legT = svg("text", { class: "st-cap2", x: 300, y: 1 }, leg); legT.textContent = "= pickup day"; }
    // curve (step 1)
    const cg = svg("g", {}, el);
    const X0 = cmp ? 90 : 130, X1 = cmp ? 510 : 470, BASE = cmp ? 334 : 300, CH = cmp ? 52 : 74, day = (X1 - X0) / 3;
    svg("line", { class: "curve-axis", x1: X0, x2: X1, y1: BASE, y2: BASE }, cg);
    ["Wed", "Thu", "Fri"].forEach((d, i) => { const t = svg("text", { class: "curve-lbl", x: X0 + day * i + day / 2, y: BASE + (cmp ? 22 : 16), "text-anchor": "middle" }, cg); t.textContent = d; if (i) svg("line", { class: "curve-axis", x1: X0 + day * i, x2: X0 + day * i, y1: BASE - 4, y2: BASE + 4 }, cg); });
    const bandX = X0 + day + day * 6 / 24, bandW = day * 4 / 24;
    const band = svg("rect", { class: "curve-band", x: bandX, y: BASE - CH - 8, width: bandW, height: CH + 8 }, cg);
    let pts = []; for (let x = X0; x <= X1; x += 2) { const y = .85 * Math.exp(-((x - (bandX + bandW / 2)) ** 2) / (2 * 11 ** 2)) + .16 * Math.exp(-((x - (X0 + day * 2.45)) ** 2) / (2 * 24 ** 2)); pts.push([x, BASE - y * CH]); }
    const dLine = "M" + pts.map(p => p[0] + " " + p[1].toFixed(1)).join(" L");
    const area = svg("path", { class: "curve-area", d: dLine + ` L${X1} ${BASE} L${X0} ${BASE} Z` }, cg);
    const line = svg("path", { class: "curve-line", d: dLine, pathLength: 1, "stroke-dasharray": 1 }, cg);
    const ccap = cmp ? svg("text", { class: "curve-cap", x: 300, y: BASE + 48, "text-anchor": "middle" }, cg) : svg("text", { class: "curve-cap", x: bandX + bandW / 2 + 14, y: BASE - 64 }, cg); ccap.textContent = "Thu 06:00–10:00 · 71%";
    // chips (step 1)
    const chipData = cmp
      ? [[18, 8, "CUSTOMS", "Releases Wed 16:00"], [306, 8, "CONSIGNEE", "Collects in 1–2 days"], [18, 78, "APPOINTMENT", "None booked yet"], [306, 78, "FREE TIME", "Ends Thu 23:59"]]
      : [[48, 92, "CUSTOMS", "Releases Wed 16:00", 244, 140], [376, 92, "CONSIGNEE", "Collects in 1–2 days", 356, 140], [48, 152, "APPOINTMENT", "None booked yet", 244, 164], [376, 152, "FREE TIME", "Ends Thu 23:59", 356, 164]];
    const chips = chipData.map(([x, y, k, v, lx, ly]) => {
      const gg = svg("g", { class: "chip" }, el), w = cmp ? 276 : 176, h = cmp ? 62 : 44;
      if (!cmp) svg("line", { x1: x < 300 ? x + w : x, y1: y + 22, x2: lx, y2: ly }, gg);
      svg("rect", { x, y, width: w, height: h }, gg);
      const kt = svg("text", { class: "k", x: x + (cmp ? 14 : 10), y: y + (cmp ? 24 : 16) }, gg); kt.textContent = k;
      const vt = svg("text", { class: "v", x: x + (cmp ? 14 : 10), y: y + (cmp ? 50 : 34) }, gg); vt.textContent = v;
      return gg;
    });
    // slot scores (step 2)
    const scoreData = [[0, 3, ".71"], [1, 3, ".08", "bad"], [2, 2, ".93", "best"], [3, 3, ".69"], [4, 1, ".62"]];
    const scores = scoreData.map(([c, t, s, k]) => {
      const [x, y] = slot(c, t), gg = svg("g", { class: "score" + (k ? " " + k : "") }, el);
      svg("rect", { x: x - BW / 2 + 2, y: y - TH / 2 + 2, width: BW - 4, height: TH - 4, "stroke-dasharray": k === "best" ? "0" : "3 3" }, gg);
      const tt = svg("text", { x, y }, gg); tt.textContent = s; return gg;
    });
    // gantry
    const gantry = svg("g", {}, el);
    svg("line", { class: "st-leg", x1: 36, x2: 36, y1: BY + 8, y2: G }, gantry);
    svg("line", { class: "st-leg", x1: 556, x2: 556, y1: BY + 8, y2: G }, gantry);
    svg("rect", { class: "st-beam", x: 28, y: BY, width: 536, height: 9 }, gantry);
    const cables = svg("path", { class: "st-cable", fill: "none" }, gantry);
    const trolley = svg("rect", { class: "st-trolley", x: -20, y: BY + 9, width: 40, height: 9 }, gantry);
    const spreader = svg("rect", { class: "st-spreader", x: -BW / 2 - 2, y: 0, width: BW + 4, height: 4 }, gantry);
    // truck (step 4)
    const truck = svg("g", { class: "st-truck" }, el);
    svg("rect", { class: "chassis", x: -38, y: G - .45 * TH, width: 76, height: 6 }, truck);
    svg("rect", { class: "cab", x: 38, y: G - 36, width: 22, height: 32 }, truck);
    [-24, 22, 50].forEach(x => svg("circle", { class: "wheel", cx: x, cy: G - 5, r: 5 }, truck));
    // boxes
    const init = [[3, 1, 2], [3, 3, 0], [2, 1], [3, 0, 2], [3]];
    const boxes = [];
    const mk = (bk, label) => {
      const gg = svg("g", { class: "bx" }, el);
      svg("rect", { class: "body", x: -BW / 2, y: -TH / 2 + 1.5, width: BW, height: TH - 3, fill: PAL.b[bk] }, gg);
      for (let lx = -BW / 2 + 6; lx < BW / 2 - 3; lx += 6) svg("line", { x1: lx, x2: lx, y1: -TH / 2 + 4, y2: TH / 2 - 4 }, gg);
      const tt = svg("text", { x: 0, y: 0, fill: TXT[bk] }, gg); tt.textContent = label || DAYS[bk];
      const b = { g: gg, bk, track: [] }; boxes.push(b); return b;
    };
    const byPos = {};
    init.forEach((S, c) => S.forEach((bk, t) => { const b = mk(bk); b.track.push({ p: 0, at: slot(c, t) }); byPos[c + "," + t] = b; }));
    const N = mk(1, "THU");
    const hl = svg("rect", { class: "hl", x: -BW / 2 - 3, y: -TH / 2 - 1.5, width: BW + 6, height: TH + 3 }, N.g);
    const nCode = svg("text", { x: 0, y: TH / 2 + 12, fill: PAL.ink, style: `font-size:${cmp ? 13 : 9}px` }, N.g); nCode.textContent = "QQZU 481207 3";
    N.track.push({ p: 0, at: [-90, IP[1]], s: S1 }, { p: .3, at: IP, s: S1, lin: true }, { p: 1.45, at: IP, s: S1 }, { p: 1.95, at: slot(2, 2), s: 1 });
    // housekeeping
    byPos["3,2"].track.push({ p: 2.2, at: slot(3, 2) }, { p: 2.55, at: slot(4, 1) });
    byPos["0,2"].track.push({ p: 2.6, at: slot(0, 2) }, { p: 2.95, at: slot(4, 2) });
    // morning trucks
    const T0 = 3.12, TW = .205, LANEC = LX + BW / 2, OFF = 690, bedY = G - .45 * TH - TH / 2;
    const pickups = [[byPos["1,2"], slot(1, 2)], [byPos["3,1"], slot(3, 1)], [N, slot(2, 2)], [byPos["2,1"], slot(2, 1)]];
    pickups.forEach(([b, at], k) => { const s = T0 + k * TW; b.track.push({ p: s + .05, at }, { p: s + .14, at: [LANEC, bedY] }, { p: s + .2, at: [OFF, bedY], lin: true }); });
    boxes.forEach(b => { b.track.sort((a, z) => a.p - z.p); });
    // crane segments for the trolley
    const segs = [];
    boxes.forEach(b => { for (let i = 1; i < b.track.length; i++) { const a = b.track[i - 1], z = b.track[i]; if (!z.lin && (a.at[0] !== z.at[0] || a.at[1] !== z.at[1])) segs.push({ p0: a.p, p1: z.p, ax: a.at[0], bx: z.at[0], b }); } });
    segs.sort((a, z) => a.p0 - z.p0);
    const posAt = (b, p) => {
      const T = b.track; if (p <= T[0].p) return [T[0].at[0], T[0].at[1], T[0].s || 1, false];
      for (let i = 1; i < T.length; i++) {
        const a = T[i - 1], z = T[i];
        if (p < z.p) {
          const u = (p - a.p) / (z.p - a.p), sa = a.s || 1, sz = z.s || 1;
          if (z.lin || (a.at[0] === z.at[0] && a.at[1] === z.at[1])) { const e = z.lin ? easeS(u) : 0; return [lerp(a.at[0], z.at[0], e), lerp(a.at[1], z.at[1], e), lerp(sa, sz, e), false]; }
          const L = Math.min(a.at[1], z.at[1], LIFT); let x, y;
          if (u < .28) { x = a.at[0]; y = lerp(a.at[1], L, ease(u / .28)); }
          else if (u < .72) { x = lerp(a.at[0], z.at[0], ease((u - .28) / .44)); y = L; }
          else { x = z.at[0]; y = lerp(L, z.at[1], ease((u - .72) / .28)); }
          return [x, y, lerp(sa, sz, ease(u)), true];
        }
      }
      const z = T[T.length - 1]; return [z.at[0], z.at[1], z.s || 1, false];
    };
    const mixHex = (a, b, t) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const ch = s => Math.round(lerp(pa >> s & 255, pb >> s & 255, t)); return `rgb(${ch(16)},${ch(8)},${ch(0)})`; };
    const fmt = m => String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(Math.floor(m % 60)).padStart(2, "0");
    return function render(p) {
      // night amount
      const night = clamp((p - 2.0) / .15) * (1 - clamp((p - 2.97) / .13));
      bg.style.fill = mixHex(PAL.card, PAL.night, night);
      const fg = night > .5 ? "#cfd5d6" : PAL.ink;
      ground.style.stroke = fg; gantry.style.color = fg;
      gantry.querySelectorAll(".st-leg").forEach(e => e.style.stroke = fg);
      gantry.querySelectorAll(".st-beam,.st-trolley,.st-spreader").forEach(e => e.style.fill = fg);
      cables.style.stroke = fg;
      const nm = night > .5 ? "#a9b1b3" : "";
      laneLbl.style.fill = nm; leg.querySelectorAll("text").forEach(t => t.style.fill = nm);
      gantry.setAttribute("opacity", (.16 + .84 * clamp((p - .95) / .25)).toFixed(3));
      // status line
      let s1 = "", s2 = "";
      if (p < 1) { s1 = "QQZU 481207 3 off the quay"; s2 = "Wed 09:12 · 4 signals"; }
      else if (p < 2) { s1 = "5 legal slots scored"; s2 = "Higher = less chance of a dig"; }
      else if (p < 3) { s1 = "Housekeeping · " + fmt(130 + clamp((p - 2.1) / .85) * 150); s2 = "Cranes are idle anyway"; }
      else { const n = pickups.filter((_, k) => p > T0 + k * TW + .14).length; s1 = "Gate open · " + fmt(360 + clamp((p - 3.1) / .85) * 55); s2 = `Trucks ${n} · lifts ${n} · digs 0`; }
      // step 1: chips + curve
      chips.forEach((c, i) => { const a = clamp((p - .32 - i * .1) / .12) * (1 - clamp((p - 1.02) / .14)); c.setAttribute("opacity", a.toFixed(3)); c.setAttribute("transform", `translate(0 ${((1 - a) * 6).toFixed(2)})`); });
      const cu = clamp((p - .6) / .3), cf = 1 - clamp((p - 1.05) / .14);
      line.setAttribute("stroke-dashoffset", (1 - cu).toFixed(4));
      area.setAttribute("opacity", (clamp((p - .8) / .15) * cf).toFixed(3));
      band.setAttribute("opacity", (clamp((p - .85) / .1) * cf).toFixed(3));
      ccap.setAttribute("opacity", (clamp((p - .88) / .08) * cf).toFixed(3));
      cg.setAttribute("opacity", cf.toFixed(3));
      hl.setAttribute("opacity", (1 - clamp((p - 2.0) / .1)).toFixed(3));
      nCode.setAttribute("opacity", (1 - clamp((p - 1.5) / .15)).toFixed(3));
      // step 2: scores
      scores.forEach((s, i) => { const a = clamp((p - 1.12 - i * .045) / .1) * (1 - clamp((p - 1.96) / .08)); s.setAttribute("opacity", a.toFixed(3)); });
      // boxes
      let moving = null;
      boxes.forEach(b => {
        const [x, y, sc, mv] = posAt(b, p);
        b.g.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${sc.toFixed(3)})`);
        b.g.style.display = x > 640 || x < -150 ? "none" : "";
        if (mv) moving = [x, y, sc];
      });
      // truck
      let tx = OFF;
      pickups.forEach((_, k) => { const s = T0 + k * TW; if (p >= s && p <= s + TW) { if (p < s + .05) tx = lerp(OFF, LANEC, easeS((p - s) / .05)); else if (p < s + .14) tx = LANEC; else tx = lerp(LANEC, OFF, easeS((p - s - .14) / .06)); } });
      truck.setAttribute("transform", `translate(${tx.toFixed(2)} 0)`);
      truck.style.display = tx >= OFF - 1 ? "none" : "";
      // trolley
      let x;
      if (moving) x = moving[0];
      else {
        let prev = null, next = null; for (const s of segs) { if (s.p1 <= p) prev = s; else if (s.p0 > p && !next) next = s; }
        if (prev && next) x = lerp(prev.bx, next.ax, ease(clamp((p - prev.p1) / (next.p0 - prev.p1))));
        else if (next) x = next.ax; else if (prev) x = prev.bx; else x = 300;
      }
      let sy;
      if (moving) sy = moving[1] - TH * moving[2] / 2 - 2;
      else {
        // parked: hoist rides up between jobs, and waits just above the first box it will take
        let prev = null, next = null; for (const s of segs) { if (s.p1 <= p) prev = s; else if (s.p0 > p && !next) next = s; }
        const low = LIFT - TH / 2 - 2, high = BY + 42;
        if (!prev && next) { const [, y0, s0] = posAt(next.b, next.p0); sy = Math.min(low, y0 - TH * s0 / 2 - 2); }
        else if (prev && next) sy = lerp(low, high, Math.sin(Math.PI * clamp((p - prev.p1) / (next.p0 - prev.p1))));
        else sy = lerp(low, high, clamp((p - (prev ? prev.p1 : 0)) / .08));
      }
      trolley.setAttribute("x", (x - 20).toFixed(2));
      spreader.setAttribute("x", (x - BW / 2 - 2).toFixed(2)); spreader.setAttribute("y", (sy - 2).toFixed(2));
      cables.setAttribute("d", `M${(x - 12).toFixed(1)} ${BY + 18} L${(x - 22).toFixed(1)} ${sy.toFixed(1)} M${(x + 12).toFixed(1)} ${BY + 18} L${(x + 22).toFixed(1)} ${sy.toFixed(1)}`);
      return { s1, s2, night, bg: bg.style.fill };
    };
  }
  const how = $("#how");
  if (how) {
    const stageSvg = $(".stage", how), steps = $$(".step", how), stepIdx = $$(".stage-steps li", how);
    const frameEl = $(".stage-frame", how), capB = $(".stage-cap b", how), capS = $(".stage-cap span", how);
    const phone = matchMedia("(max-width: 640px)");
    const caption = (r, b, sp) => { if (b.textContent !== r.s1) b.textContent = r.s1; if (sp.textContent !== r.s2) sp.textContent = r.s2; };
    if (still) {
      const at = [.98, 1.9, 2.97, 3.6];
      steps.forEach((st, i) => {
        const f = document.createElement("figure"); f.className = "step-fig"; f.setAttribute("aria-hidden", "true");
        const s = svg("svg", { class: "stage" }); f.appendChild(s);
        const cap = document.createElement("figcaption"); cap.className = "stage-cap"; cap.innerHTML = "<b></b><span></span>"; f.appendChild(cap);
        st.prepend(f);
        const r = buildStage(s, phone.matches)(at[i]); caption(r, $("b", cap), $("span", cap)); s.style.backgroundColor = r.bg;
        // after step 1 the chips are gone, so the phone frames crop the empty band above the gantry
        if (phone.matches && i > 0) { s.setAttribute("viewBox", "0 140 600 416"); s.style.aspectRatio = "600 / 416"; }
      });
      steps.forEach(s => s.classList.add("on"));
    } else {
      let render = buildStage(stageSvg, phone.matches);
      const body = $(".how-body", how), stage = $(".how-stage", how);
      let target = 0, shown = -1, drawn = -1, active = -1, near = false, raf = 0, last = 0;
      const measure = () => {
        const mobile = innerWidth <= 860, navh = mobile ? 64 : 72;
        // progress follows the step text: a step is current while it crosses an anchor line, so the stage and the words never disagree
        const anchor = mobile ? navh + stage.offsetHeight + (innerHeight - navh - stage.offsetHeight) * .35 : innerHeight * .55;
        let p = 0; steps.forEach((s, i) => { const r = s.getBoundingClientRect(); if (r.top <= anchor) p = i + clamp((anchor - r.top) / r.height); });
        target = p;
        target = clamp(target, 0, 3.999);
      };
      const paint = () => {
        if (shown === drawn) return; drawn = shown;
        const r = render(shown); caption(r, capB, capS); frameEl.classList.toggle("is-night", r.night > .5); frameEl.style.backgroundColor = r.bg;
        const a = Math.min(3, Math.floor(shown + .02));
        if (a !== active) { active = a; steps.forEach((s, i) => s.classList.toggle("on", i === a)); stepIdx.forEach((s, i) => s.classList.toggle("on", i === a)); }
      };
      // scroll sets the target; a short rAF loop eases toward it and stops once it arrives
      const frame = now => {
        const dt = Math.min(64, now - (last || now)); last = now;
        shown += (target - shown) * (1 - Math.exp(-dt / 70));
        if (Math.abs(target - shown) < .0008) shown = target;
        paint();
        raf = shown !== target ? requestAnimationFrame(frame) : 0; if (!raf) last = 0;
      };
      const onScroll = () => { if (!near) return; measure(); if (!raf && shown !== target) raf = requestAnimationFrame(frame); };
      addEventListener("scroll", onScroll, { passive: true });
      addEventListener("resize", () => { measure(); shown = target; drawn = -1; paint(); });
      phone.addEventListener("change", () => { stageSvg.textContent = ""; render = buildStage(stageSvg, phone.matches); drawn = -1; paint(); });
      inView(how, v => { near = v; if (v) onScroll(); }, "200px 0px");
      measure(); shown = target; paint();
    }
  }

  /* ================= 4. PRODUCT CONSOLE ================= */
  const con = $(".console");
  if (con) {
    const grid = $(".c-grid", con), card = $(".c-card", con), cursor = $(".c-cursor", con), toast = $(".c-toast", con);
    const callouts = $$(".callouts li"), risk = $(".c-risk", con), accept = $(".c-accept", con), tl = $(".c-tl", con);
    const startStacks = [[3, 2, 1], [3, 3], [2, 1, 0], [3, 1], [2, 2, 1, 0], [3]];
    const incoming = [
      { code: "QQZU 481207 3", size: "40′ HC", wt: "26.4 t", bk: 1, when: "Thu 07:40", pm: "±3 h", conf: .71, why: [["Customs release expected", .8], ["Consignee collects in 1–2 days", .62], ["No appointment yet", .28]], scores: [.74, .66, .09, .91, .11, .58], risk: "0.27", moves: "47 moves" },
      { code: "QQZU 552019 8", size: "20′ GP", wt: "18.1 t", bk: 0, when: "Wed 15:10", pm: "±2 h", conf: .84, why: [["Appointment booked 15:00", .9], ["Customs released", .7], ["Consignee collects same day", .55]], scores: [.78, .71, .93, .79, .88, .64], risk: "0.25", moves: "47 moves" },
      { code: "QQZU 609344 1", size: "40′ HC", wt: "29.8 t", bk: 2, when: "Fri 11:20", pm: "±6 h", conf: .58, why: [["Customs hold, not yet released", .74], ["Consignee collects in 2–4 days", .5], ["No appointment yet", .3]], scores: [.14, .89, .05, .12, .08, .84], risk: "0.24", moves: "51 moves" },
    ];
    let stacks, extra = [];
    const boxEl = (c, t, bk, cls) => { const e = document.createElement("i"); e.className = "cb" + (cls ? " " + cls : ""); e.style.cssText = `--c:${c};--t:${t};--bc:${PAL.b[bk]};--tc:${TXT[bk]}`; e.innerHTML = `<span>${["WED", "THU", "FRI", "SAT+"][bk]}</span>`; grid.appendChild(e); return e; };
    const resetBay = () => {
      grid.innerHTML = ""; stacks = startStacks.map(s => s.slice());
      stacks.forEach((S, c) => S.forEach((bk, t) => boxEl(c, t, bk)));
      risk.textContent = "0.31"; risk.classList.remove("down"); $(".c-moves", con).textContent = "46 moves";
    };
    const scoreEls = [];
    const showScores = (d, on) => {
      scoreEls.forEach(e => e.remove()); scoreEls.length = 0; if (!on) return;
      const best = d.scores.indexOf(Math.max(...d.scores));
      d.scores.forEach((s, c) => {
        if (stacks[c].length >= 5) return;
        const e = document.createElement("span"); e.className = "c-score" + (c === best ? " best" : s < .3 ? " bad" : "");
        e.style.cssText = `--c:${c};--t:${stacks[c].length}`; e.innerHTML = `<b>${s.toFixed(2).slice(1)}</b>`;
        grid.appendChild(e); scoreEls.push(e);
      });
      if (still && !playing) scoreEls.forEach(e => e.classList.add("show"));
      else scoreEls.forEach((e, i) => setTimeout(() => e.classList.add("show"), 30 + i * 70));
    };
    const fill = (d, partial) => {
      $(".c-code", con).textContent = d.code; $(".c-size", con).textContent = d.size; $(".c-wt", con).textContent = d.wt;
      $(".c-box", con).style.background = PAL.b[d.bk];
      $(".c-when", con).textContent = partial ? "–" : d.when; $(".c-pm", con).textContent = partial ? "" : d.pm;
      $(".c-conf-n", con).textContent = partial ? "" : Math.round(d.conf * 100) + "%";
      card.style.setProperty("--cf", partial ? 0 : d.conf);
      $$(".c-why li", con).forEach((li, i) => { $("span", li).textContent = d.why[i][0]; $("i", li).style.setProperty("--w", partial ? 0 : d.why[i][1]); });
      const best = d.scores.indexOf(Math.max(...d.scores));
      $(".c-slot", con).textContent = `17·${String(best + 1).padStart(2, "0")}·${String(stacks[best].length + 1).padStart(2, "0")}`;
    };
    const callout = n => callouts.forEach(li => li.classList.toggle("on", +li.dataset.c === n));
    const point = (el, dx = .5, dy = .5) => { const a = con.getBoundingClientRect(), r = el.getBoundingClientRect(); cursor.style.setProperty("--cx", (r.left - a.left + r.width * dx - 3).toFixed(1) + "px"); cursor.style.setProperty("--cy", (r.top - a.top + r.height * dy - 2).toFixed(1) + "px"); };
    const rest = () => { const a = con.getBoundingClientRect(); cursor.style.setProperty("--cx", (a.width * .52) + "px"); cursor.style.setProperty("--cy", (a.height * .86) + "px"); };
    let idx = 0;
    const script = [];
    const at = (t, fn) => script.push([t, fn]);
    const D = () => incoming[idx];
    at(0, () => { fill(D(), true); card.classList.remove("out"); callout(1); rest(); });
    at(700, () => fill(D(), false));
    at(2000, () => { callout(2); showScores(D(), true); });
    at(2700, () => { const b = scoreEls.find(e => e.classList.contains("best")); if (b) point(b); });
    at(3900, () => { point(accept, .16, .6); callout(3); });
    at(4700, () => accept.classList.add("hover"));
    at(5000, () => { cursor.classList.add("down"); accept.classList.add("press"); });
    at(5160, () => { cursor.classList.remove("down"); accept.classList.remove("press", "hover"); });
    at(5300, () => {
      const d = D(), c = d.scores.indexOf(Math.max(...d.scores)), t = stacks[c].length;
      showScores(d, false); card.classList.add("out");
      const e = boxEl(6.6, 5.3, d.bk, "new lift"); extra.push(e); stacks[c].push(d.bk);
      requestAnimationFrame(() => requestAnimationFrame(() => { e.style.setProperty("--c", c); setTimeout(() => { e.style.setProperty("--t", t); }, 520); }));
      risk.textContent = d.risk; risk.classList.add("down"); rest();
    });
    at(6500, () => { $(".c-toast-t", con).textContent = `Sent to RTG 14 · queue position ${idx + 2}`; toast.classList.add("show"); });
    at(7600, () => { toast.classList.remove("show"); callout(4); tl.style.setProperty("--tx", "0px"); requestAnimationFrame(() => { tl.style.setProperty("--tx", (tl.clientWidth - 2) + "px"); }); $(".c-moves", con).textContent = D().moves; });
    at(9600, () => { extra.forEach(e => e.classList.remove("new")); tl.style.transition = "none"; tl.style.setProperty("--tx", "0px"); requestAnimationFrame(() => { tl.style.transition = ""; }); });
    const LOOP = 9800;
    let playing = !still, vis = false, clock = 0, si = 0, raf = 0, last = 0;
    resetBay(); callout(1);
    const btn = $(".c-toggle"); btn.hidden = false;
    if (still) {
      // a readable frozen frame: prediction shown, slots scored, cursor on Accept
      fill(D(), false); showScores(D(), true); callout(2); callouts[2].classList.add("on");
      accept.classList.add("hover"); requestAnimationFrame(() => point(accept, .16, .6));
      addEventListener("resize", () => point(accept, .16, .6));
    }
    const tick = now => {
      const dt = Math.min(100, now - (last || now)); last = now; clock += dt;
      while (si < script.length && clock >= script[si][0]) { script[si][1](); si++; }
      if (clock >= LOOP) { clock = 0; si = 0; idx++; if (idx >= incoming.length) { idx = 0; extra = []; resetBay(); } }
      raf = (playing && vis && !document.hidden) ? requestAnimationFrame(tick) : 0; if (!raf) last = 0;
    };
    const kick = () => { if (!raf && playing && vis && !document.hidden) raf = requestAnimationFrame(tick); };
    const setBtn = () => { btn.textContent = playing ? "Pause demo" : "Play demo"; btn.setAttribute("aria-label", playing ? "Pause console demo" : "Play console demo"); };
    btn.addEventListener("click", () => {
      if (still && !playing && clock === 0) { accept.classList.remove("hover"); showScores(D(), false); }
      playing = !playing; setBtn(); kick();
    });
    document.addEventListener("visibilitychange", kick);
    inView(con, v => { vis = v; kick(); });
    setBtn();
  }

  /* ================= 5. WIRING ================= */
  function wiring(el, tall) {
    const src = tall
      ? [["Terminal OS", "BAPLIE · COARRI"], ["Gate OCR", "CODECO"], ["Customs feed", "Holds, releases"], ["Truck appointments", "Slots, no-shows"], ["Berth schedule", "Vessel ETAs"], ["Crane telemetry", "OPC UA"]]
      : [["Terminal operating system", "BAPLIE · COARRI"], ["Gate OCR and kiosks", "CODECO"], ["Customs release feed", "Holds and releases"], ["Truck appointment system", "Slots and no-shows"], ["Berth schedule", "Vessel arrival times"], ["Crane telemetry", "OPC UA"]];
    const outs = [["Crane work queues", "Move orders"], ["Planner console", "Suggestions + reasons"], ["Gate and appointments", "Box-ready times"]];
    const wires = svg("g", {}, el), pg = svg("g", {}, el), nodes = svg("g", {}, el), pulses = [];
    const node = (x, y, w, h, n, m) => { const g = svg("g", { class: "w-node" }, nodes); svg("rect", { x, y, width: w, height: h }, g); const a = svg("text", { class: "n", x: x + 12, y: y + 21 }, g); a.textContent = n; const b = svg("text", { class: "m", x: x + 12, y: y + 39 }, g); b.textContent = m; };
    const path = (d, i, out, n = 2) => {
      const pe = svg("path", { class: "w-path", d }, wires), dur = ((out ? 2.6 : 3.4) + (i % 3) * .45) * 1000;
      for (let k = 0; k < n; k++) pulses.push({ pe, dur, off: k / n + i * .11, r: svg("rect", { class: "w-pulse" + (out ? " out" : ""), x: -4, y: -4, width: 8, height: 8 }, pg) });
    };
    const eng = (x, y, w, h) => {
      const g = svg("g", { class: "w-eng" }, nodes);
      svg("rect", { class: "o", x, y, width: w, height: h }, g);
      const t = svg("text", { class: "t", x: x + 18, y: y + 30 }, g); t.textContent = "TIERWELL ENGINE";
      ["Pickup model", "Slot scorer", "Night planner"].forEach((s, i) => { svg("rect", { class: "tick", x: x + 18, y: y + 52 + i * 30, width: 8, height: 8 }, g); const l = svg("text", { class: "l", x: x + 36, y: y + 60 + i * 30 }, g); l.textContent = s; });
    };
    const lab = (x, y, s, anchor = "start") => { const t = svg("text", { class: "w-col", x, y, "text-anchor": anchor }, nodes); t.textContent = s; };
    if (!tall) {
      // the top-right of this diagram is left empty on purpose: the section headline sits there
      lab(0, 20, "READS"); lab(600, 406, "DECIDES", "middle"); lab(1200, 392, "WRITES", "end");
      src.forEach(([n, m], i) => { const y = 40 + i * 96, ey = 442 + i * 20; node(0, y, 250, 54, n, m); path(`M250 ${y + 27} C 380 ${y + 27}, 340 ${ey}, 470 ${ey}`, i, false); });
      eng(470, 420, 260, 150);
      outs.forEach(([n, m], k) => { const y = 410 + k * 76, sy = 460 + k * 40; node(950, y, 250, 54, n, m); path(`M730 ${sy} C 850 ${sy}, 830 ${y + 27}, 950 ${y + 27}`, k, true); });
    } else {
      lab(0, 14, "READS");
      src.forEach(([n, m], i) => { const x = (i % 2) * 190, y = 26 + Math.floor(i / 2) * 76; node(x, y, 170, 56, n, m); const ex = 50 + i * 52; path(`M${x + 85} ${y + 56} C ${x + 85} ${y + 110}, ${ex} ${300 - 60}, ${ex} 300`, i, false); });
      eng(30, 300, 300, 140);
      lab(30, 478, "WRITES");
      outs.forEach(([n, m], k) => { const y = 492 + k * 70, xx = 18 - k * 6, sy = 352 + k * 26; node(30, y, 300, 52, n, m); path(`M30 ${sy} H${xx + 8} Q${xx} ${sy} ${xx} ${sy + 8} V${y + 18} Q${xx} ${y + 26} ${xx + 8} ${y + 26} H30`, k, true, 1); });
    }
    pulses.forEach(q => { q.len = q.pe.getTotalLength(); });
    return { el, pulses };
  }
  const wwrap = $(".wiring");
  if (wwrap) {
    const sets = [wiring($(".wire-wide", wwrap), false), wiring($(".wire-tall", wwrap), true)];
    const maxDur = Math.max(...sets.flatMap(s => s.pulses.map(q => q.dur))), PASSES = 2;
    const place = t => sets.forEach(s => {
      if (!s.el.getBoundingClientRect().width) return;
      s.pulses.forEach(q => { const pt = q.pe.getPointAtLength((((t / q.dur + q.off) % 1) + 1) % 1 * q.len); q.r.setAttribute("transform", `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`); });
    });
    // pulses run two passes each time the diagram comes into view, then rest; the button pauses or replays them
    const btn = $(".w-toggle", wwrap); btn.hidden = false;
    let t = 1300, left = 0, want = false, userPaused = still, vis = false, raf = 0, last = 0;
    const setBtn = () => { btn.dataset.paused = !want; $(".st-txt", btn).textContent = want ? "Pause data flow" : "Play data flow"; };
    const tick = now => {
      const dt = Math.min(64, now - (last || now)); last = now; t += dt; left -= dt; place(t);
      if (left <= 0) { want = false; setBtn(); }
      raf = (want && vis && !document.hidden) ? requestAnimationFrame(tick) : 0; if (!raf) last = 0;
    };
    const kick = () => { if (!raf && want && vis && !document.hidden) raf = requestAnimationFrame(tick); };
    btn.addEventListener("click", () => { if (want) { want = false; userPaused = true; } else { want = true; userPaused = false; left = PASSES * maxDur; } setBtn(); kick(); });
    document.addEventListener("visibilitychange", kick);
    inView(wwrap, v => { vis = v; if (v && !userPaused && !want) { want = true; left = PASSES * maxDur; setBtn(); } kick(); });
    addEventListener("resize", () => place(t));
    place(t); setBtn();
  }

  /* ================= demo form ================= */
  const form = $("#demo");
  if (form) {
    const err = $("#formErr");
    form.addEventListener("submit", e => {
      e.preventDefault();
      let ok = true;
      $$("input[required]", form).forEach(i => {
        const v = i.value.trim();
        const bad = !v || (i.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) || (i.name === "cranes" && !/^\d{1,3}$/.test(v));
        i.classList.toggle("bad", bad); i.setAttribute("aria-invalid", bad);
        if (bad) i.setAttribute("aria-describedby", "formErr"); else i.removeAttribute("aria-describedby");
        if (bad && ok) { i.focus(); ok = false; }
      });
      err.hidden = ok;
      if (ok) { $$("input,button", form).forEach(x => { x.disabled = true; }); const d = $(".demo-done", form); d.hidden = false; d.focus(); }
    });
    $$("input", form).forEach(i => i.addEventListener("input", () => { i.classList.remove("bad"); i.removeAttribute("aria-invalid"); i.removeAttribute("aria-describedby"); if (!$(".bad", form)) err.hidden = true; }));
  }

  /* ================= design notes ================= */
  const notesBtn = $(".notes-toggle");
  const syncNotes = on => { notesBtn.setAttribute("aria-pressed", on); notesBtn.textContent = on ? "Hide design notes" : "Show design notes"; };
  notesBtn.addEventListener("click", () => syncNotes(document.body.classList.toggle("show-notes")));
  syncNotes(document.body.classList.contains("show-notes"));
})();
