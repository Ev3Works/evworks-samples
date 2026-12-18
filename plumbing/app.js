/* Haldane & Vik sample site. Vanilla JS, no libraries.
   1. troubleshooter: isometric cutaway, symptom picks a run, flow + fault marker
   2. dispatch strip: booking window, on-the-way text, arrival bracket narrowing
   3. maintenance dial: four seasons, needle + checklist
   Scroll-linked moments use CSS view() timelines, with a rAF fallback here.
   ?shot and prefers-reduced-motion give every piece a finished, still state. */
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
  if (still()) root.classList.add("rm");
  if (/[?&]notes\b/.test(q)) document.body.classList.add("show-notes");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const inView = (el, cb, opts = {}) => {
    if (!("IntersectionObserver" in window)) { cb(true); return; }
    new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), opts).observe(el);
  };

  /* ---------------- nav ---------------- */
  const nav = $(".nav"), mbar = $(".mbar");
  const onScroll = () => { nav.classList.toggle("solid", scrollY > 8); if (mbar) mbar.classList.toggle("show", scrollY > 600); };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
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
  addEventListener("resize", () => { if (innerWidth > 1240 && nav.classList.contains("open")) setMenu(false); });
  if (/[?&]menu\b/.test(q)) setMenu(true);
  if ("IntersectionObserver" in window) {
    const map = new Map($$(".links a[href^='#']").map(a => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver(es => es.forEach(e => {
      const a = map.get(e.target.id); if (!a) return;
      a.classList.toggle("cur", e.isIntersecting);
      if (e.isIntersecting) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
    }), { rootMargin: "-45% 0px -50% 0px" });
    map.forEach((a, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------------- booking form (demo) ---------------- */
  const form = $("#bookForm");
  const prefill = (sys, msg, win) => {
    if (sys) { const r = $(`input[name=sys][value="${sys}"]`, form); if (r) r.checked = true; }
    if (msg) { const t = $("textarea", form); if (!t.value.trim() || t.dataset.auto === "1") { t.value = msg + ". "; t.dataset.auto = "1"; } }
    if (win !== undefined) $("select", form).value = win;
  };
  let sent = false;
  form.addEventListener("submit", e => {
    e.preventDefault();
    if (sent) return;
    let ok = true;
    $$("input[required]", form).forEach(i => {
      const v = i.value.trim();
      const bad = !v || (i.name === "phone" && v.replace(/\D/g, "").length < 10) || (i.name === "town" && v.length < 3);
      i.classList.toggle("bad", bad); i.setAttribute("aria-invalid", bad);
      if (bad) i.setAttribute("aria-describedby", "bookErr"); else i.removeAttribute("aria-describedby");
      if (bad && ok) { i.focus(); ok = false; }
    });
    $("#bookErr").hidden = ok;
    if (ok) {
      sent = true;
      const d = $(".tag-done", form); d.hidden = false; d.focus();
      $("button[type=submit]", form).setAttribute("aria-disabled", "true");
      [...form.children].forEach(x => { if (x !== d) x.inert = true; });
    }
  });
  $$("input,textarea", form).forEach(i => i.addEventListener("input", () => {
    i.classList.remove("bad"); i.removeAttribute("aria-invalid"); i.removeAttribute("aria-describedby");
    if (i.tagName === "TEXTAREA") i.dataset.auto = "0";
    if (!$(".bad", form)) $("#bookErr").hidden = true;
  }));

  /* ================= 1. TROUBLESHOOTER ================= */
  const fig = $(".ts-fig");
  if (fig) {
    const panels = $$(".tp"), radios = $$("input[name=sym]");
    const pause = $(".ts-pause");
    let seen = false, paused = false;
    const show = (key, animate) => {
      fig.dataset.run = key;
      panels.forEach(p => p.classList.toggle("on", p.dataset.panel === key));
      if (!still() && animate) { fig.classList.remove("go"); void fig.getBoundingClientRect(); fig.classList.add("go"); }
    };
    radios.forEach(r => r.addEventListener("change", () => { if (r.checked) show(r.value, seen); }));
    show((radios.find(r => r.checked) || radios[0]).value, false);
    if (!still()) {
      pause.hidden = false;
      pause.addEventListener("click", () => {
        paused = !paused; fig.classList.toggle("paused", paused);
        pause.textContent = paused ? "Play flow" : "Pause flow";
      });
      // draw the first run the first time the drawing is actually on screen; pause flow offscreen
      inView(fig, v => {
        fig.classList.toggle("off", !v);
        if (v && !seen) { seen = true; show(fig.dataset.run, true); }
      }, { threshold: 0.25 });
      document.addEventListener("visibilitychange", () => fig.classList.toggle("off", document.hidden));
    } else seen = true;
    $$(".tp-book").forEach(a => a.addEventListener("click", () => prefill(a.dataset.sys, a.dataset.msg)));
  }

  /* ================= 2. DISPATCH STRIP ================= */
  const track = $(".dsp-track");
  if (track) {
    const T0 = 7, SPAN = 17; // 7 am to midnight
    const fx = h => (h - T0) / SPAN;
    const clock = h => {
      let hh = Math.floor(h + 1e-6), mm = Math.round((h - hh) * 60);
      if (mm === 60) { hh++; mm = 0; }
      const ap = hh >= 12 && hh < 24 ? "pm" : "am", h12 = ((hh + 11) % 12) + 1;
      if (hh === 12 && mm === 0) return "noon";
      return h12 + (mm ? ":" + String(mm).padStart(2, "0") : ":00") + " " + ap;
    };
    // ticks
    const ticks = $(".dsp-ticks");
    for (let h = T0; h <= T0 + SPAN; h++) {
      const s = document.createElement("span");
      const lab = (h - T0) % 2 === 0 || h === 24;
      if (lab) {
        s.className = "major" + ((h - T0) % 4 === 0 ? " lab4" : "");
        const b = document.createElement("b"); const h12 = ((h + 11) % 12) + 1;
        b.textContent = h === 24 ? "12a" : h12 + (h < 12 ? "a" : "p"); s.appendChild(b);
      }
      ticks.appendChild(s);
    }
    const OFF = { 8: 50 / 60, 10: 50 / 60, 12: 25 / 60, 14: 65 / 60, 16: 40 / 60 };
    const plan = v => {
      if (v === "em") {
        const call = 20 + 40 / 60, arrive = call + 75 / 60;
        return {
          a: call, w: 1.5, arrive, ew: 20 / 60,
          sum: [`You call at ${clock(call)}.`, `At the door around ${clock(arrive)}, within 90 minutes.`],
          steps: [
            [clock(call), "A person on our crew answers, asks what's happening, and tells you the after-hours fee before anyone drives."],
            [clock(call + 10 / 60), "The tech on call phones you back, talks you through the shut-off if water is running."],
            [clock(call + 35 / 60), "On-the-way text with the tech's name, photo and arrival time."],
            [clock(arrive), "Tech at the door. Boots off, floor runners down."],
            [clock(arrive + 20 / 60), "Diagnosis, then a written price. You say yes or no."],
            [clock(arrive + 80 / 60), "Heat or water back on. Test run while you watch, then the bill."]
          ]
        };
      }
      const s = +v, arrive = s + OFF[s];
      return {
        a: s, w: 2, arrive, ew: 20 / 60,
        sum: [`Your window: ${clock(s)} to ${clock(s + 2)}.`, `At the door ${clock(arrive)}, give or take 10 minutes.`],
        steps: [
          ["Night before", "Confirmation text with your tech's name and photo."],
          [clock(arrive - 30 / 60), "On-the-way text as they leave the last job, with a real arrival time."],
          [clock(arrive), "Tech at the door. Boots off, floor runners down."],
          [clock(arrive + 15 / 60), "Diagnosis, then a written price from the book. You say yes or no."],
          [clock(arrive + 25 / 60), "The repair. Most visits take under two hours."],
          [clock(arrive + 105 / 60), "Clean-up, a test run while you watch, then the bill."]
        ]
      };
    };
    const set = (k, v) => track.style.setProperty("--" + k, v);
    const list = $(".dsp-steps"), sumA = $(".ds-a"), sumB = $(".ds-b");
    let first = true, staggered = false;
    const apply = (v, animate) => {
      const p = plan(v);
      const go = () => {
        set("a", fx(p.a)); set("w", p.w / SPAN);
        set("e", fx(p.arrive - p.ew / 2)); set("ew", p.ew / SPAN);
        set("t", fx(p.arrive));
      };
      if (animate && !still()) {
        // start state: truck where the on-the-way text goes out, arrival bracket as wide as the window
        track.classList.add("reset");
        $$(".dsp-truck, .dl-fill, .dsp-eta i", track).forEach(el => { el.style.transition = "none"; });
        set("t", fx(p.arrive - 30 / 60)); set("e", fx(p.a)); set("ew", p.w / SPAN);
        if (first) { set("a", fx(p.a)); set("w", p.w / SPAN); }
        void track.offsetWidth;
        $$(".dsp-truck, .dl-fill, .dsp-eta i", track).forEach(el => { el.style.transition = ""; });
        requestAnimationFrame(go);
      } else go();
      first = false;
      if (sumA.textContent !== p.sum[0]) sumA.textContent = p.sum[0]; if (sumB.textContent !== p.sum[1]) sumB.textContent = p.sum[1];
      const stagger = animate && !still() && !staggered; if (animate) staggered = true;
      list.innerHTML = p.steps.map((s, i) => `<li class="${stagger ? "in" : ""}" style="--k:${i}"><time>${s[0]}</time><span>${s[1]}</span></li>`).join("");
      $(".dsp").classList.toggle("is-em", v === "em");
    };
    const radios = $$("input[name=win]");
    const cur = () => (radios.find(r => r.checked) || radios[1]).value;
    radios.forEach(r => r.addEventListener("change", () => {
      if (!r.checked) return;
      apply(r.value, true);
      if (r.value !== "em") prefill(null, null, r.value);
    }));
    if (still()) apply(cur(), false);
    else {
      // park everything at the start; run it the first time the strip is seen
      const p = plan(cur());
      set("a", fx(p.a)); set("w", p.w / SPAN); set("e", fx(p.a)); set("ew", p.w / SPAN); set("t", fx(p.arrive - 30 / 60));
      if (sumA.textContent !== p.sum[0]) sumA.textContent = p.sum[0]; if (sumB.textContent !== p.sum[1]) sumB.textContent = p.sum[1];
      list.innerHTML = p.steps.map((s, i) => `<li style="--k:${i}"><time>${s[0]}</time><span>${s[1]}</span></li>`).join("");
      let done = false;
      inView(track, v => { if (v && !done) { done = true; first = false; apply(cur(), true); } }, { threshold: 0.6 });
    }
  }

  /* ================= 3. MAINTENANCE DIAL ================= */
  const dial = $(".dial");
  if (dial) {
    const NS = "http://www.w3.org/2000/svg";
    const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
    const pt = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return [200 + r * Math.cos(a), 200 + r * Math.sin(a)]; };
    const SEASONS = {
      winter: [-45, 45, "−4°", "Winter", "December to February"],
      spring: [45, 135, "31°", "Spring", "March to May"],
      summer: [135, 225, "58°", "Summer", "June to August"],
      fall: [225, 315, "35°", "Fall", "September to November"]
    };
    const arcs = $(".d-arcs", dial), tks = $(".d-ticks", dial), mon = $(".d-months", dial);
    arcs.setAttribute("role", "radiogroup"); arcs.setAttribute("aria-label", "Season");
    const arc = (a0, a1, r, rev) => {
      const [x0, y0] = pt(rev ? a1 : a0, r), [x1, y1] = pt(rev ? a0 : a1, r);
      return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 ${rev ? 0 : 1} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    };
    const segs = [];
    for (const k in SEASONS) {
      const [a0, a1, low, name, months] = SEASONS[k], d = arc(a0 + 1.5, a1 - 1.5, 168, k === "summer");
      const g = mk("g", { class: "d-seg", role: "radio", tabindex: "-1", "aria-checked": "false", "aria-label": `${name}, ${months}, typical low ${low}F`, "data-s": k }, arcs);
      mk("path", { class: "d-focus", d }, g);
      mk("path", { class: "d-arc", d, id: "d-arc-" + k }, g);
      const t = mk("text", { class: "d-lab", "aria-hidden": "true" }, g);
      const tp = mk("textPath", { href: "#d-arc-" + k, startOffset: "50%" }, t); tp.textContent = name;
      segs.push(g);
    }
    "JFMAMJJASOND".split("").forEach((m, i) => {
      const deg = i * 30, [x, y] = pt(deg, 136), [xa, ya] = pt(deg + 15, 122), [xb, yb] = pt(deg + 15, 150);
      const t = mk("text", { x: x.toFixed(1), y: (y + 5).toFixed(1) }, mon); t.textContent = m;
      mk("line", { x1: xa.toFixed(1), y1: ya.toFixed(1), x2: xb.toFixed(1), y2: yb.toFixed(1) }, tks);
    });
    const needle = $(".d-needle", dial), lo = $(".d-lo", dial);
    const panels = $$(".sp");
    let rot = null;
    const pick = (key, focus) => {
      const [a0, a1, low] = SEASONS[key], target = (a0 + a1) / 2;
      if (rot === null) rot = target;
      else { let d = ((target - rot) % 360 + 540) % 360 - 180; rot += d; }
      needle.style.setProperty("--rot", rot + "deg");
      lo.textContent = low;
      segs.forEach(g => { const on = g.dataset.s === key; g.setAttribute("aria-checked", on); g.setAttribute("tabindex", on ? "0" : "-1"); if (on && focus) g.focus(); });
      panels.forEach(p => { const on = p.dataset.s === key; p.hidden = !on; p.classList.toggle("on", on); });
    };
    segs.forEach((g, i) => {
      g.addEventListener("click", () => pick(g.dataset.s, true));
      g.addEventListener("keydown", e => {
        let n = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % segs.length;
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i + segs.length - 1) % segs.length;
        if (e.key === "Home") n = 0;
        if (e.key === "End") n = segs.length - 1;
        if (e.key === " " || e.key === "Enter") { e.preventDefault(); pick(g.dataset.s, true); return; }
        if (n !== null) { e.preventDefault(); pick(segs[n].dataset.s, true); }
      });
    });
    const m = new Date().getMonth();
    const nowKey = shot ? "winter" : (m === 11 || m < 2) ? "winter" : m < 5 ? "spring" : m < 8 ? "summer" : "fall";
    pick(nowKey);
  }

  /* ---------------- scroll-linked fallback (browsers without view timelines) ---------------- */
  if (!still() && !(window.CSS && CSS.supports("animation-timeline: view()"))) {
    const items = [
      { el: $(".th-fill"), a: .3, b: .75, f: (el, p) => { el.style.transform = `scaleY(${.9 - .65 * p})`; } }
    ].filter(i => i.el);
    let tick = false;
    const upd = () => {
      tick = false;
      const vh = innerHeight;
      items.forEach(i => {
        const r = i.el.getBoundingClientRect();
        const cover = (vh - r.top) / (vh + r.height);
        i.f(i.el, clamp((cover - i.a) / (i.b - i.a)));
      });
    };
    addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
    upd();
  }

  /* ---------------- design notes ---------------- */
  const notesBtn = $(".notes-toggle");
  const syncNotes = on => { notesBtn.textContent = on ? "Hide design notes" : "Show design notes"; };
  notesBtn.addEventListener("click", () => syncNotes(document.body.classList.toggle("show-notes")));
  syncNotes(document.body.classList.contains("show-notes"));

  rmq.addEventListener && rmq.addEventListener("change", e => { reduced = e.matches; root.classList.toggle("rm", still()); });
})();
