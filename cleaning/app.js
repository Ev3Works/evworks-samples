/* Baseboard Society sample site. Vanilla JS, no libraries.
   1. hero: a short load sequence (CSS only, see styles.css)
   2. price builder: rolling digits + a checklist that assembles itself
   3. room by room: scroll-linked squeegee wipes on the kitchen and bathroom; bedroom and living room tick their spots once on screen
   4. booking demo: calendar, arrival windows and a card that fills in
   ?shot freezes everything in a finished state, ?notes shows design notes, ?menu opens the phone menu. */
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
  const syncStill = () => root.classList.toggle("still", still());
  if (shot) root.classList.add("shot");
  syncStill();
  if (/[?&]notes\b/.test(q)) document.body.classList.add("show-notes");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const inView = (el, cb, margin = "0px") => { if (!("IntersectionObserver" in window)) { cb(true); return; } new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), { rootMargin: margin }).observe(el); };
  // one polite live region for the whole page, debounced so typing and fast clicks don't chatter
  const liveEl = $("#qLive"); let liveT = 0;
  const say = (txt, wait = 450) => { if (!liveEl) return; clearTimeout(liveT); liveT = setTimeout(() => { liveEl.textContent = txt; }, wait); };
  const TICK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path pathLength="1" d="M3 8.5 6.5 12 13 4.5"/></svg>';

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
  $$(".links a").forEach(a => a.addEventListener("click", e => {
    const t = document.getElementById(a.getAttribute("href").slice(1));
    const wasOpen = nav.classList.contains("open");
    setMenu(false);
    if (!t) return;
    e.preventDefault();
    if (!t.hasAttribute("tabindex")) t.setAttribute("tabindex", "-1");
    t.scrollIntoView({ behavior: still() || wasOpen ? "instant" : "smooth" });
    t.focus({ preventScroll: true });
    history.pushState(null, "", "#" + t.id);
  }));
  addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); burger.focus(); } });
  addEventListener("resize", () => { if (innerWidth > 1100 && nav.classList.contains("open")) setMenu(false); });
  if (/[?&]menu\b/.test(q)) setMenu(true);
  if ("IntersectionObserver" in window) {
    const map = new Map($$(".links a[href^='#']").map(a => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver(es => es.forEach(e => { const a = map.get(e.target.id); if (!a) return; a.classList.toggle("cur", e.isIntersecting); if (e.isIntersecting) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); }), { rootMargin: "-45% 0px -50% 0px" });
    map.forEach((a, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ================= 2. PRICE BUILDER ================= */
  const Q = { type: "standard", bed: 3, bath: 2, pets: 1, freq: "biweekly", add: new Set() };
  const TYPE = { standard: ["Standard", 1, 1], deep: ["Deep", 1.6, 1.55], move: ["Move-in/out", 1.8, 1.7] };
  const DISC = { once: 0, monthly: .1, biweekly: .15, weekly: .2 };
  const FREQ = { once: "just once", monthly: "monthly", biweekly: "every\u00a02\u00a0weeks", weekly: "weekly" };
  const ADD = { oven: [40, .5], fridge: [35, .4], windows: [50, .75], cabinets: [45, .6], laundry: [25, .3] };
  const MOVE_INC = ["oven", "fridge", "cabinets"];
  const r5 = n => Math.round(n / 5) * 5;
  const half = n => (n % 1 ? Math.floor(n) + "½" : String(n));
  const hm = h => { const m = Math.round(h * 12) * 5; return `about ${Math.floor(m / 60)} h${m % 60 ? " " + (m % 60) + " min" : ""}`; };
  const has = a => Q.add.has(a) || (Q.type === "move" && MOVE_INC.includes(a));
  const price = () => {
    const [, mult, tmult] = TYPE[Q.type];
    const base = 79 + 20 * Q.bed + 30 * Q.bath, pets = [0, 15, 30][Q.pets];
    const freq = Q.type === "move" ? "once" : Q.freq;
    let adds = 0, addT = 0;
    for (const k in ADD) if (has(k)) { if (!(Q.type === "move" && MOVE_INC.includes(k))) adds += ADD[k][0]; addT += ADD[k][1]; }
    const per = r5((base * mult + pets) * (1 - DISC[freq])) + adds;
    const first = freq !== "once" && Q.type === "standard" ? r5(base * 1.6 + pets) + adds : 0;
    const hours = (.9 + .3 * Q.bed + .4 * Q.bath) * tmult + [0, .25, .4][Q.pets] + addT;
    return { per, first, hours, freq, crew: hours > 5 ? 3 : 2 };
  };
  // the checklist: every line knows which group it belongs to and when it applies
  const deepish = () => Q.type !== "standard";
  const ITEMS = [
    ["k1", "kitchen", "Counters, backsplash and sink scrubbed", () => true],
    ["k2", "kitchen", "Outside of every appliance wiped", () => true],
    ["k3", "kitchen", "Stovetop degreased, knobs too", () => true],
    ["k4", "kitchen", "Cabinet fronts and handles hand-wiped", deepish],
    ["k5", "kitchen", "Inside the oven", () => has("oven")],
    ["k6", "kitchen", "Inside the fridge, shelves out", () => has("fridge")],
    ["k7", "kitchen", "Inside every cabinet and drawer", () => has("cabinets")],
    ["b1", "bath", "Toilets, inside, outside and behind", () => true],
    ["b2", "bath", "Shower and tub scrubbed, glass squeegeed", () => true],
    ["b3", "bath", "Mirrors, streak-free", () => true],
    ["b4", "bath", "Grout and caulk lines detailed", deepish],
    ["r1", "rooms", "Dusted top to bottom, ceiling fans too", () => true],
    ["r2", "rooms", "Beds made, linens changed if you leave them out", () => Q.type !== "move"],
    ["r3", "rooms", "Floors vacuumed and mopped, edges by hand", () => true],
    ["r4", "rooms", "Baseboards wiped by hand", () => true],
    ["r5", "rooms", "Doors, frames and switch plates", deepish],
    ["r6", "rooms", "Window sills and tracks", deepish],
    ["r7", "rooms", "Inside windows, both sides of the glass", () => has("windows")],
    ["r8", "rooms", "Closets emptied and wiped", () => Q.type === "move"],
    ["x1", "extra", "Pet hair lint-rolled off the furniture", () => Q.pets > 0],
    ["x2", "extra", "Extra vacuum pass where the pets sleep", () => Q.pets > 1],
    ["x3", "extra", "One load washed, dried and folded", () => has("laundry")],
  ];
  const qForm = $("#qForm");
  if (qForm) {
    const odo = $("#odo"), qList = $("#qList");
    // odometer: three digit columns, each a strip of 0–9 that rolls to its new digit
    odo.textContent = "";
    const cols = [0, 1, 2].map(i => {
      const d = document.createElement("span"); d.className = "d";
      d.style.setProperty("--dl", i * 45 + "ms"); const s = document.createElement("span"); s.className = "strip";
      s.innerHTML = "0123456789".split("").map(n => `<span>${n}</span>`).join("");
      d.appendChild(s); odo.appendChild(d); return { d, s };
    });
    // digit widths in em, measured from the rendered face: the display font's optical size changes them a little with the type size
    const DW = { 0: .41, 1: .24, 2: .4, 3: .39, 4: .43, 5: .41, 6: .43, 7: .35, 8: .41, 9: .42 };
    let odoN = null, odoFs = 0;
    const measureDW = () => {
      const fs = parseFloat(getComputedStyle(cols[0].s).fontSize);
      if (!fs || fs === odoFs) return false; odoFs = fs;
      const x = document.createElement("span");
      x.style.cssText = "display:inline-block;position:absolute;visibility:hidden;white-space:nowrap;height:auto;line-height:1";
      cols[0].s.appendChild(x);
      for (const k of "0123456789") { x.textContent = k; DW[k] = Math.ceil(x.getBoundingClientRect().width / fs * 1000) / 1000 + .004; }
      x.remove(); return true;
    };
    const setOdo = n => { odoN = n; const str = String(n).padStart(3, "0"), len = String(n).length; cols.forEach((c, i) => { c.s.style.setProperty("--n", str[i]); c.d.classList.toggle("off", i < 3 - len); c.d.style.width = DW[str[i]] + "em"; }); };
    const remeasure = () => { if (measureDW() && odoN !== null) setOdo(odoN); };
    measureDW();
    if (document.fonts) document.fonts.ready.then(() => { odoFs = 0; remeasure(); });
    addEventListener("resize", remeasure, { passive: true });
    // each column takes its digit's own width in the display face, so "$180" sets as tight as the hero price
    // checklist groups, rebuilt from the item list
    const groups = {};
    $$(".qg", qList).forEach(g => { const ul = $("ul", g); ul.textContent = ""; groups[g.dataset.g] = { g, h: $("h4", g), ul, els: new Map() }; });
    const mkLi = (k, txt) => { const li = document.createElement("li"); li.dataset.k = k; li.innerHTML = `<div><p>${txt}${TICK}</p></div>`; return li; };
    let firstRender = true;
    const renderList = () => {
      const heads = { kitchen: "Kitchen", bath: `Bathrooms <span>&times;${half(Q.bath)}</span>`, rooms: `Bedrooms <span>&times;${Q.bed}</span> and living areas`, extra: Q.type === "move" ? "Extras" : "Extras" };
      Object.entries(groups).forEach(([gk, G]) => {
        if (G.h.innerHTML !== heads[gk]) G.h.innerHTML = heads[gk];
        const want = ITEMS.filter(it => it[1] === gk && it[3]());
        const wantKeys = new Set(want.map(it => it[0]));
        G.els.forEach((li, k) => {
          if (wantKeys.has(k)) return;
          G.els.delete(k);
          if (still() || firstRender) { li.remove(); return; }
          li.classList.remove("in"); li.classList.add("out");
          setTimeout(() => li.remove(), 260);
        });
        let after = null;
        want.forEach(([k, , txt]) => {
          let li = G.els.get(k);
          if (!li) {
            li = mkLi(k, txt); G.els.set(k, li);
            const next = after ? after.nextSibling : G.ul.firstChild;
            G.ul.insertBefore(li, next);
            if (!still() && !firstRender) {
              li.classList.add("pre");
              requestAnimationFrame(() => requestAnimationFrame(() => { li.classList.remove("pre"); li.classList.add("in"); }));
            }
          }
          after = li;
        });
        G.g.classList.toggle("empty", want.length === 0);
      });
      firstRender = false;
    };
    // chips that the move-out clean already includes
    const chipEls = Object.fromEntries($$("input[name=add]", qForm).map(i => [i.value, i]));
    const syncChips = () => {
      MOVE_INC.forEach(k => {
        const inp = chipEls[k], lab = inp.closest("label"), sm = $("small", lab), inc = Q.type === "move";
        lab.classList.toggle("inc", inc); inp.disabled = inc;
        if (!lab.dataset.p) lab.dataset.p = sm.textContent;
        sm.textContent = inc ? "included" : lab.dataset.p;
      });
      const move = Q.type === "move";
      $$("input[name=freq]", qForm).forEach(i => { i.disabled = move; });
      $("#freqNote").hidden = !move;
    };
    const bookClean = $("#cdClean"), bookPrice = $("#cdPrice"), priceSr = $("#qPriceSr");
    let lastPer = null;
    const update = () => {
      const P = price(), [tn] = TYPE[Q.type];
      const pets = ["", ", one pet", ", two or more pets"][Q.pets];
      const sum = `${tn} clean, ${Q.bed} bed, ${half(Q.bath)} bath${pets}, ${FREQ[P.freq]}`;
      $("#qSum").textContent = sum;
      if (P.per !== lastPer) { setOdo(P.per); lastPer = P.per; }
      priceSr.textContent = `Sample price $${P.per} ${P.freq === "once" ? "for one visit" : "per visit"}`;
      $("#qPer").textContent = P.freq === "once" ? "one visit" : "per visit";
      const first = $("#qFirst");
      first.hidden = !P.first;
      if (P.first) first.textContent = `First visit $${P.first}. We start with a deep clean, so every visit after is a quick one.`;
      $("#qTime").textContent = hm(P.hours);
      $("#qCrew").textContent = P.crew === 3 ? "Crew of three" : "Crew of two";
      renderList();
      if (bookClean) bookClean.textContent = `${tn}, ${Q.bed} bed, ${half(Q.bath)} bath${Q.add.size ? ", " + Q.add.size + " add-on" + (Q.add.size > 1 ? "s" : "") : ""}`;
      if (bookPrice) bookPrice.innerHTML = `$${P.per} ${P.freq === "once" ? "for the visit" : "a visit, " + FREQ[P.freq]} <small>(sample)</small>`;
      if (mbPrice && mbOn) mbPrice.innerHTML = mbText(P);
      // announce changes, never the starting price
      if (!quiet) say(`Sample price $${P.per} ${P.freq === "once" ? "for one visit" : "per visit"}. ${sum}. ${hm(P.hours)} on site.`);
      quiet = false;
    };
    // phones: while the builder is on screen, the bottom bar carries the live price and links to the list
    const mbPrice = $(".mb-price"); let mbOn = false, quiet = true;
    const mbDefault = mbPrice ? mbPrice.innerHTML : "";
    const mbText = P => `<b>$${P.per}</b> ${P.freq === "once" ? "one visit" : "a visit"} · see the list`;
    if (mbPrice && "IntersectionObserver" in window) {
      new IntersectionObserver(es => es.forEach(e => {
        mbOn = e.isIntersecting;
        if (mbOn) { mbPrice.setAttribute("href", "#qTicket"); mbPrice.innerHTML = mbText(price()); }
        else { mbPrice.setAttribute("href", "#quote"); mbPrice.innerHTML = mbDefault; }
      }), { rootMargin: "-30% 0px -40% 0px" }).observe(qForm);
    }
    qForm.addEventListener("change", e => {
      const t = e.target;
      if (t.name === "type") Q.type = t.value;
      else if (t.name === "pets") Q.pets = +t.value;
      else if (t.name === "freq") Q.freq = t.value;
      else if (t.name === "add") { if (t.checked) Q.add.add(t.value); else Q.add.delete(t.value); }
      if (t.name === "type") syncChips();
      update();
    });
    $$(".step", qForm).forEach(st => {
      const k = st.dataset.key, min = +st.dataset.min, max = +st.dataset.max, step = +st.dataset.step;
      const out = $("output", st), dn = $(".st-dn", st), up = $(".st-up", st);
      // at a limit the button stays focusable (aria-disabled), so focus never drops to <body>
      const lim = () => { dn.setAttribute("aria-disabled", Q[k] <= min); up.setAttribute("aria-disabled", Q[k] >= max); };
      const set = v => { Q[k] = clamp(v, min, max); out.textContent = half(Q[k]); lim(); update(); };
      dn.addEventListener("click", () => { if (Q[k] <= min) return; set(Q[k] - step); });
      up.addEventListener("click", () => { if (Q[k] >= max) return; set(Q[k] + step); });
      lim();
    });
    syncChips(); update();
  }

  /* ---------------- services tabs ---------------- */
  const tabs = $(".svc-tabs");
  if (tabs) {
    tabs.hidden = false;
    const tb = $$("[role=tab]", tabs);
    const select = (t, focus) => {
      tb.forEach(x => {
        const on = x === t, p = document.getElementById(x.getAttribute("aria-controls"));
        x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; p.hidden = !on;
      });
      if (focus) t.focus();
    };
    tb.forEach((t, i) => {
      t.addEventListener("click", () => select(t));
      t.addEventListener("keydown", e => {
        const n = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tb.length - 1 }[e.key];
        if (n === undefined) return; e.preventDefault(); select(tb[(n + tb.length) % tb.length], true);
      });
    });
    tb.forEach((x, i) => { if (i) document.getElementById(x.getAttribute("aria-controls")).hidden = true; });
    $$(".facts").forEach(p => p.setAttribute("tabindex", "0"));
  }

  /* ================= 3. ROOM BY ROOM WIPES ================= */
  const roomEls = $$(".room[data-dir]");
  if (roomEls.length) {
    const rooms = roomEls.map(el => {
      const stage = $(".wipe-stage", el);
      const marks = $$(".w-marks li", el).map(li => ({ x: parseFloat(li.style.getPropertyValue("--x")) / 100, y: parseFloat(li.style.getPropertyValue("--y")) / 100 }));
      const markEls = $$(".w-marks li", el);
      markEls.forEach(li => li.insertAdjacentHTML("beforeend", TICK));
      // grime goes only where the marks are: smudges, water spots, crumbs, dust or streaks
      const grimeBox = $(".w-grime", el);
      const grime = markEls.map(li => { const g = document.createElement("span"); g.className = "g-" + (li.dataset.g || "smudge"); grimeBox.appendChild(g); return g; });
      const items = $$(".check li", el).map(li => { const tk = document.createElement("span"); tk.className = "tk"; tk.innerHTML = TICK; li.appendChild(tk); const m = +li.dataset.mark - 1; return { li, m, mark: markEls[m], at: 0, done: null }; });
      const pos = (el.dataset.pos || "50% 50%").split(" ").map(v => parseFloat(v) / 100);
      el.style.setProperty("--pos", el.dataset.pos || "50% 50%");
      const img = $(".w-after img", el);
      return { el, pos, iw: +img.getAttribute("width"), ih: +img.getAttribute("height"), markEls, grime, dir: el.dataset.dir, stage, wipe: $(".wipe", el), after: $(".w-after", el), blade: $(".w-blade span", el), toggle: $(".w-toggle", el), marks, items, shown: -1, target: 0, manual: false, near: false, W: 0, H: 0, S: 0, drawn: -2 };
    });
    const measure = r => {
      const b = r.stage.getBoundingClientRect(); r.W = b.width; r.H = b.height;
      r.S = r.dir === "y" ? r.W * .07 : r.H * .16;
      const { W, H, S } = r;
      // marks are placed on the photo, so follow its object-fit crop
      const sc = Math.max(W / r.iw, H / r.ih), dw = r.iw * sc, dh = r.ih * sc, ox = (W - dw) * r.pos[0], oy = (H - dh) * r.pos[1];
      // decals are drawn at 150px and scaled with the photo, so spots and crumbs keep their size relative to the room
      const k = (Math.min(W, H) * (W < 600 ? .28 : .34) / 150).toFixed(3);
      const sm = r.marks.map((m, i) => {
        const x = ox + m.x * dw, y = oy + m.y * dh, li = r.markEls[i], g = r.grime[i], off = x < 8 || x > W - 8 || y < 8 || y > H - 8 ? "hidden" : "";
        li.style.left = g.style.left = x + "px"; li.style.top = g.style.top = y + "px"; li.style.visibility = g.style.visibility = off;
        g.style.setProperty("--k", k);
        return { x: x / W, y: y / H };
      });
      r.L = r.dir === "y" ? W * 1.3 : H * 1.3; r.blade.style.height = r.L + "px";
      // the wipe passes a mark when its slanted edge crosses the mark's centre
      r.items.forEach(it => {
        const m = sm[it.m]; let at;
        if (r.dir === "x") at = (m.x * W + S * m.y) / (W + S);
        else if (r.dir === "-x") at = (W - m.x * W + S * m.y) / (W + S);
        else at = (m.y * H + S * m.x) / (H + S);
        it.at = clamp(at + .025, 0, .995);
      });
      r.drawn = -2;
    };
    const paint = r => {
      const p = r.shown; if (p === r.drawn) return; r.drawn = p;
      const { W, H, S, dir, L } = r; let poly, cx, cy, rot;
      if (dir === "x") { const xt = p * (W + S), xb = xt - S; poly = `polygon(0 0,${xt}px 0,${xb}px ${H}px,0 ${H}px)`; cx = (xt + xb) / 2; cy = H / 2; rot = Math.atan2(S, H) * 180 / Math.PI; }
      else if (dir === "-x") { const xt = W - p * (W + S), xb = xt + S; poly = `polygon(${xt}px 0,${W}px 0,${W}px ${H}px,${xb}px ${H}px)`; cx = (xt + xb) / 2; cy = H / 2; rot = 180 - Math.atan2(S, H) * 180 / Math.PI; }
      else { const yl = p * (H + S), yr = yl - S; poly = `polygon(0 0,${W}px 0,${W}px ${yr}px,0 ${yl}px)`; cx = W / 2; cy = (yl + yr) / 2; rot = 90 - Math.atan2(S, W) * 180 / Math.PI; }
      r.after.style.clipPath = p >= 1 ? "none" : poly;
      const b = r.blade;
      b.style.transform = `translate(${(cx - 6).toFixed(1)}px,${(cy - L / 2).toFixed(1)}px) rotate(${rot.toFixed(2)}deg)`;
      b.style.opacity = p > .002 && p < .998 && !still() ? 1 : (shot && p > .002 && p < .998 ? 1 : 0);
      r.wipe.classList.toggle("pre-a", p < .12); r.wipe.classList.toggle("post-b", p > .88);
      r.items.forEach(it => { const d = p >= it.at; if (d !== it.done) { it.done = d; it.li.classList.toggle("done", d); if (it.mark) it.mark.classList.toggle("done", d); } });
      if (r.toggle) r.toggle.setAttribute("aria-pressed", r.manual ? String(r.target < .5) : "false");
    };
    // scroll sets each room's target; a short loop eases toward it and stops when it arrives
    const fromScroll = r => { const t = r.stage.getBoundingClientRect().top, vh = innerHeight; return clamp((vh * .8 - t) / (vh * .55)); };
    let raf = 0, last = 0;
    const frame = now => {
      const dt = Math.min(64, now - (last || now)); last = now; let moving = false;
      rooms.forEach(r => {
        if (r.shown === r.target) return;
        const k = 1 - Math.exp(-dt / (r.manual ? 110 : 80));
        r.shown += (r.target - r.shown) * k;
        if (Math.abs(r.target - r.shown) < .0015) r.shown = r.target; else moving = true;
        paint(r);
      });
      raf = moving ? requestAnimationFrame(frame) : 0; if (!raf) last = 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const onScroll = () => { if (still()) return; let any = false; rooms.forEach(r => { if (!r.near || r.manual) return; const t = fromScroll(r); if (t !== r.target) { r.target = t; any = true; } }); if (any) kick(); };
    const setStatic = () => rooms.forEach(r => { r.target = r.shown = shot ? +(r.el.dataset.shot || 1) : (r.manual ? r.target : 1); paint(r); });
    rooms.forEach(r => {
      measure(r);
      if (r.toggle) {
        r.toggle.hidden = false;
        r.toggle.addEventListener("click", () => {
          r.manual = true; r.target = r.shown > .5 ? 0 : 1;
          if (still()) { r.shown = r.target; paint(r); } else kick();
          paint(r);
        });
      }
      inView(r.el, v => { r.near = v; if (v) onScroll(); }, "120px 0px");
    });
    if ("ResizeObserver" in window) { const ro = new ResizeObserver(es => es.forEach(e => { const r = rooms.find(x => x.stage === e.target); if (!r) return; const { width: w, height: h } = e.contentRect; if (Math.abs(w - r.W) < .5 && Math.abs(h - r.H) < .5) return; measure(r); paint(r); })); rooms.forEach(r => ro.observe(r.stage)); }
    addEventListener("scroll", onScroll, { passive: true });
    if (still()) setStatic();
    else rooms.forEach(r => { r.target = r.shown = fromScroll(r); paint(r); });
    rmq.addEventListener && rmq.addEventListener("change", e => { reduced = e.matches; syncStill(); if (still()) setStatic(); else onScroll(); });
  }

  /* ---------- bedroom and living room: no wipe, the spots tick once the photo is on screen ---------- */
  $$(".room-static").forEach(el => {
    const stage = $(".wipe-stage", el), img = $("img", stage), markEls = $$(".w-marks li", el);
    const pos = (el.dataset.pos || "50% 50%").split(" ").map(v => parseFloat(v) / 100);
    el.style.setProperty("--pos", el.dataset.pos || "50% 50%");
    const marks = markEls.map(li => { li.insertAdjacentHTML("beforeend", TICK); return { li, x: parseFloat(li.style.getPropertyValue("--x")) / 100, y: parseFloat(li.style.getPropertyValue("--y")) / 100 }; });
    const items = $$(".check li", el).map(li => { const tk = document.createElement("span"); tk.className = "tk"; tk.innerHTML = TICK; li.appendChild(tk); return { li, mark: markEls[+li.dataset.mark - 1] }; });
    const iw = +img.getAttribute("width"), ih = +img.getAttribute("height");
    let lw = 0, lh = 0;
    const place = () => {
      const b = stage.getBoundingClientRect(), W = b.width, H = b.height;
      if (Math.abs(W - lw) < .5 && Math.abs(H - lh) < .5) return; lw = W; lh = H;
      const sc = Math.max(W / iw, H / ih), dw = iw * sc, dh = ih * sc, ox = (W - dw) * pos[0], oy = (H - dh) * pos[1];
      marks.forEach(m => { const x = ox + m.x * dw, y = oy + m.y * dh; m.li.style.left = x + "px"; m.li.style.top = y + "px"; m.li.style.visibility = x < 8 || x > W - 8 || y < 8 || y > H - 8 ? "hidden" : ""; });
    };
    place();
    if ("ResizeObserver" in window) new ResizeObserver(place).observe(stage); else addEventListener("resize", place);
    const tickAll = () => items.forEach(it => { it.li.classList.add("done"); if (it.mark) it.mark.classList.add("done"); });
    if (still() || !("IntersectionObserver" in window)) { tickAll(); return; }
    rmq.addEventListener && rmq.addEventListener("change", e => { if (e.matches) { io.disconnect(); tickAll(); } });
    // one pass, in list order, the first time the photo is properly on screen
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; io.disconnect();
      if (still()) { tickAll(); return; }
      items.forEach((it, i) => setTimeout(() => { it.li.classList.add("done"); if (it.mark) it.mark.classList.add("done"); }, 200 + i * 220));
    }), { threshold: .55 });
    io.observe(stage);
  });

  /* ---------------- service area ZIP check ---------------- */
  const zipForm = $("#zipForm");
  if (zipForm) {
    const Z = { "28105": "matthews", "28104": "matthews", "28227": "minthill", "28078": "huntersville", "28031": "cornelius", "28036": "davidson", "28025": "concord", "28027": "concord", "28079": "indiantrail", "28173": "waxhaw", "28277": "ballantyne", "28134": "pineville", "29715": "fortmill", "29707": "fortmill", "29708": "fortmill", "28273": "steelecreek", "28278": "steelecreek" };
    const T = { charlotte: ["Charlotte", "every weekday"], matthews: ["Matthews", "Tuesday and Friday"], minthill: ["Mint Hill", "Tuesday and Friday"], huntersville: ["Huntersville", "Monday and Thursday"], cornelius: ["Cornelius", "Monday and Thursday"], davidson: ["Davidson", "Monday and Thursday"], concord: ["Concord", "Tuesday and Thursday"], indiantrail: ["Indian Trail", "Wednesday and Friday"], waxhaw: ["Waxhaw", "Wednesday and Friday"], ballantyne: ["Ballantyne", "Wednesday and Saturday"], pineville: ["Pineville", "Wednesday and Saturday"], fortmill: ["Fort Mill", "Wednesday and Saturday"], steelecreek: ["Steele Creek", "Tuesday and Thursday"] };
    const out = $("#zipOut"), inp = $("#zip");
    zipForm.addEventListener("submit", e => {
      e.preventDefault();
      const z = inp.value.replace(/\D/g, "");
      $$(".m-town").forEach(g => g.classList.remove("hit"));
      out.classList.remove("bad");
      if (!/^\d{5}$/.test(z)) { out.classList.add("bad"); out.textContent = "That doesn't look like a ZIP code. Five digits, please."; inp.setAttribute("aria-invalid", "true"); inp.setAttribute("aria-describedby", "zipOut"); }
      else {
        inp.removeAttribute("aria-invalid"); inp.removeAttribute("aria-describedby");
        const key = Z[z] || (/^282\d\d$/.test(z) ? "charlotte" : null);
        if (key) { const [name, days] = T[key]; out.innerHTML = `Yes. <b>${name}</b> is on our ${days} route.`; const g = $(`.m-town[data-t="${key}"]`); if (g) g.classList.add("hit"); }
        else out.textContent = `We don't reach ${z} yet. Call us anyway: if we can't come, we'll tell you who can.`;
      }
      say(out.textContent, 60);
    });
    inp.addEventListener("input", () => { inp.removeAttribute("aria-invalid"); inp.removeAttribute("aria-describedby"); });
  }

  /* ================= 4. BOOKING DEMO ================= */
  const grid = $("#calGrid"), bookForm = $("#bookForm");
  if (grid && bookForm) {
    const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const WK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const MO = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const clock = new Date(), now = new Date(clock); now.setHours(0, 0, 0, 0);
    const SLOT_H = [8, 10, 12, 14];
    // a window can still be booked today if it starts at least an hour from now
    const goneToday = SLOT_H.map((h, k) => (clock.getHours() + clock.getMinutes() / 60 + 1 > h ? k : -1)).filter(k => k >= 0);
    const start = new Date(now); start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const hash = d => { let h = d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); h = (h ^ 61) ^ (h >>> 16); h = Math.imul(h, 0x45d9f3b); h ^= h >>> 15; return h >>> 0; };
    const HOL = ["0-1", "6-4", "11-24", "11-25"];
    const days = [];
    DOW.forEach(d => { const e = document.createElement("span"); e.className = "cal-dow"; e.textContent = d; e.setAttribute("aria-hidden", "true"); grid.appendChild(e); });
    for (let i = 0; i < 35; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const isToday = d.getTime() === now.getTime(), gone = isToday ? goneToday : [];
      const past = d < now || gone.length === 4, sun = d.getDay() === 0, hol = HOL.includes(d.getMonth() + "-" + d.getDate());
      const h = hash(d), soon = (d - now) / 864e5;
      const full = !past && !sun && !hol && soon > 2 && h % 9 < 2;
      const taken = [0, 1, 2, 3].filter(k => (h >> (k * 3 + 4)) % 5 === 0).slice(0, 2);
      const b = document.createElement("button"); b.type = "button"; b.className = "day";
      const status = past ? "" : sun || hol ? "closed" : full ? "full" : (now.getTime() === d.getTime() ? "today" : "");
      if (sun || hol) b.classList.add("closed"); if (full) b.classList.add("full"); if (past) b.classList.add("past");
      if (d.getTime() === now.getTime()) b.classList.add("today");
      const isFirst = d.getDate() === 1;
      b.innerHTML = `${d.getDate()}${isFirst ? `<span class="mo">${MO[d.getMonth()].slice(0, 3)}</span>` : ""}<small>${status && status !== "today" ? status : "&nbsp;"}</small>`;
      const label = `${WK[d.getDay()]}, ${MO[d.getMonth()]} ${d.getDate()}`;
      const off = past || sun || hol || full;
      b.disabled = off; b.setAttribute("aria-pressed", "false"); b.tabIndex = -1;
      b.setAttribute("aria-label", label + (past ? ", past" : sun || hol ? ", closed" : full ? ", fully booked" : ", available"));
      grid.appendChild(b);
      days.push({ d, b, off, taken: isToday ? [] : taken, gone, label });
    }
    const last = days[days.length - 1].d;
    $("#calRange").textContent = start.getMonth() === last.getMonth() ? `${MO[start.getMonth()]} ${start.getFullYear()}` : `${MO[start.getMonth()].slice(0, 3)}${start.getFullYear() !== last.getFullYear() ? " " + start.getFullYear() : ""} – ${MO[last.getMonth()].slice(0, 3)} ${last.getFullYear()}`;
    const open = days.filter(x => !x.off);
    if (open.length) open[0].b.tabIndex = 0;
    const slots = $("#slots"), slotIns = $$("input[name=slot]", slots), hint = $("#slotHint");
    const csDay = $("#csDay"), csSlot = $("#csSlot"), csYou = $("#csYou");
    let sel = null, slot = null;
    const fields = $$(".card-fields input", bookForm), err = $("#bookErr");
    const NEED = { name: "your name", phone: "a 10-digit phone number", zip: "a 5-digit ZIP" };
    const fieldOk = i => { const v = i.value.trim(); return !!v && !(i.name === "phone" && v.replace(/\D/g, "").length < 10) && !(i.name === "zip" && !/^\d{5}$/.test(v)); };
    // the message always describes what is still missing right now
    const errMsg = () => {
      const probs = sel === null ? ["pick a day"] : slot === null ? ["pick an arrival window"] : [];
      const bad = fields.filter(i => i.classList.contains("bad")).map(i => NEED[i.name]);
      const all = probs.concat(bad.length ? ["add " + bad.join(", ").replace(/, ([^,]*)$/, " and $1")] : []);
      return all.length ? "Almost there: " + all.join(", then ") + "." : "";
    };
    const refreshErr = () => { if (err.hidden) return; const m = errMsg(); if (m) err.textContent = m; else err.hidden = true; };
    const flip = (id, txt) => { const el = document.getElementById(id); if (el.textContent !== txt) el.textContent = txt; };
    const pick = (x, quietPick) => {
      if (sel) { sel.b.setAttribute("aria-pressed", "false"); sel.b.tabIndex = -1; }
      sel = x; x.b.setAttribute("aria-pressed", "true"); x.b.tabIndex = 0;
      open.forEach(o => { if (o !== x) o.b.tabIndex = -1; });
      slots.disabled = false;
      slotIns.forEach((inp, k) => { const t = x.taken.includes(k), g = x.gone.includes(k); inp.disabled = t || g; inp.closest("label").title = g ? "Already past" : t ? "Taken" : ""; if ((t || g) && inp.checked) { inp.checked = false; slot = null; } });
      const left = 4 - x.taken.length - x.gone.length;
      const why = x.taken.length && x.gone.length ? "taken or already past" : x.gone.length ? "already past" : "taken";
      hint.textContent = `${left} of 4 windows open on ${WK[x.d.getDay()]}, ${MO[x.d.getMonth()].slice(0, 3)} ${x.d.getDate()}.${left < 4 ? ` Crossed-out ones are ${why}.` : ""}`;
      if (!quietPick) say(`${x.label} selected. ${hint.textContent}`, 200);
      flip("cdNum", String(x.d.getDate()));
      flip("cdWk", WK[x.d.getDay()]);
      flip("cdMo", `${MO[x.d.getMonth()]} ${x.d.getFullYear()}`);
      csDay.classList.add("ok");
      if (slot === null) { flip("cdSlot", "Pick a window"); csSlot.classList.remove("ok"); }
    };
    days.forEach(x => x.b.addEventListener("click", () => pick(x)));
    grid.addEventListener("keydown", e => {
      const i = days.findIndex(x => x.b === document.activeElement); if (i < 0) return;
      const col = i % 7;
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key];
      let j = -1;
      if (step) { j = i + step; while (j >= 0 && j < days.length && days[j].off) j += step; }
      else if (e.key === "Home") { j = i - col; while (j < i && days[j].off) j++; }
      else if (e.key === "End") { j = i - col + 6; while (j > i && days[j].off) j--; }
      else return;
      e.preventDefault();
      if (j >= 0 && j < days.length && !days[j].off) { days[i].b.tabIndex = -1; days[j].b.tabIndex = 0; days[j].b.focus(); }
    });
    slots.addEventListener("change", e => {
      slot = e.target.value; csSlot.classList.add("ok");
      refreshErr();
      flip("cdSlot", `${slot}, with a text when we're 15 minutes out`);
      say(`Arrival ${slot} on ${sel.label}.`, 200);
    });
    const syncYou = () => csYou.classList.toggle("ok", fields.every(i => i.value.trim()));
    // a field clears its error once what's typed would pass, and the message is rewritten from what's still missing
    fields.forEach(i => i.addEventListener("input", () => {
      if (i.classList.contains("bad") && fieldOk(i)) { i.classList.remove("bad"); i.removeAttribute("aria-invalid"); i.removeAttribute("aria-describedby"); }
      syncYou(); refreshErr();
    }));
    bookForm.addEventListener("submit", e => {
      e.preventDefault();
      const probs = []; let focusEl = null;
      if (sel === null) { probs.push("pick a day"); focusEl = focusEl || (open[0] && open[0].b); }
      else if (slot === null) { probs.push("pick an arrival window"); focusEl = focusEl || slotIns.find(i => !i.disabled); }
      fields.forEach(i => {
        const bad = !fieldOk(i);
        i.classList.toggle("bad", bad);
        if (bad) { i.setAttribute("aria-invalid", "true"); i.setAttribute("aria-describedby", "bookErr"); focusEl = focusEl || i; } else { i.removeAttribute("aria-invalid"); i.removeAttribute("aria-describedby"); }
      });
      const msg = errMsg();
      if (msg) { err.textContent = msg; err.hidden = false; if (focusEl) focusEl.focus(); return; }
      err.hidden = true;
      $$("input,button", bookForm).forEach(x => { x.disabled = true; });
      $("#doneWhen").textContent = `${WK[sel.d.getDay()]}, ${MO[sel.d.getMonth()].slice(0, 3)} ${sel.d.getDate()}, ${slot}`;
      const done = $(".card-done", bookForm); done.hidden = false; done.focus();
    });
    // the first open day, today included, starts selected
    if (shot) {
      const x = open.find(o => !o.taken.includes(1) && !o.gone.includes(1)) || open[0];
      if (x) { pick(x, true); const s = slotIns[1]; if (!s.disabled) { s.checked = true; slot = s.value; csSlot.classList.add("ok"); flip("cdSlot", `${slot}, with a text when we're 15 minutes out`); } }
    } else if (open.length) pick(open[0], true);
  }

  /* ---------------- design notes ---------------- */
  const notesBtn = $(".notes-toggle");
  const syncNotes = on => { notesBtn.setAttribute("aria-pressed", on); notesBtn.textContent = on ? "Hide design notes" : "Show design notes"; };
  notesBtn.addEventListener("click", () => syncNotes(document.body.classList.toggle("show-notes")));
  syncNotes(document.body.classList.contains("show-notes"));
})();
