(() => {
  document.documentElement.classList.remove("no-js");
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const shot = /[?&]shot\b/.test(location.search);
  if (shot) document.documentElement.classList.add("shot");
  if (/[?&]notes\b/.test(location.search)) document.body.classList.add("show-notes");
  const reduce = shot || matchMedia("(prefers-reduced-motion: reduce)").matches;

  // nav sits under the sample bar until you scroll
  const bar = $(".sample-bar"), setBar = () => document.documentElement.style.setProperty("--bar", bar.offsetHeight + "px");
  setBar(); addEventListener("resize", setBar);

  // nav: solid on scroll, mobile menu
  const nav = $(".nav"), mbar = $(".mbar");
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle("solid", y > 40);
    mbar && mbar.classList.toggle("show", y > 600);
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const burger = $(".burger");
  const setMenu = open => {
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", open);
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.style.overflow = open ? "hidden" : "";
    ["main", "footer", ".mbar", ".sample-bar"].forEach(s => { const el = $(s); if (el) el.inert = open; });
    if (open) $("#menu a").focus();
  };
  burger.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  $$(".links a").forEach(a => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); burger.focus(); } });
  if (/[?&]menu\b/.test(location.search)) setMenu(true);
  addEventListener("resize", () => { if (innerWidth > 1100 && nav.classList.contains("open")) setMenu(false); });

  // reveal on scroll
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  $$(".reveal").forEach(el => io.observe(el));

  // count-up stats
  const fmt = n => n.toLocaleString("en-US");
  const cio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; cio.unobserve(e.target);
    const el = e.target, end = +el.dataset.count, suf = el.dataset.suffix || "";
    if (reduce) { el.textContent = fmt(end) + suf; return; }
    const t0 = performance.now(), dur = 1600;
    const tick = t => { const p = Math.min(1, (t - t0) / dur), v = Math.round(end * (1 - Math.pow(1 - p, 3))); el.textContent = fmt(v) + suf; if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }), { threshold: 0.4 });
  $$("[data-count]").forEach(el => shot ? (el.textContent = fmt(+el.dataset.count) + (el.dataset.suffix || "")) : cio.observe(el));

  // quote form (demo)
  const form = $("#inspect");
  form.addEventListener("submit", e => {
    e.preventDefault();
    let ok = true;
    $$("input[required]", form).forEach(i => {
      const bad = !i.value.trim() || (i.name === "phone" && i.value.replace(/\D/g, "").length < 10) || (i.name === "zip" && !/^\d{5}$/.test(i.value.trim()));
      i.classList.toggle("bad", bad); i.setAttribute("aria-invalid", bad);
      if (bad) i.setAttribute("aria-describedby", "qcErr"); else i.removeAttribute("aria-describedby");
      if (bad && ok) { i.focus(); ok = false; }
    });
    $("#qcErr").hidden = ok;
    if (ok) { const done = $(".qc-done", form); done.hidden = false; done.focus(); }
  });
  $$("input", form).forEach(i => i.addEventListener("input", () => { i.classList.remove("bad"); i.removeAttribute("aria-invalid"); }));

  // estimate calculator
  const size = $("#size"), state = { stories: 2, pitch: 1.18 };
  let mat = $(".mats .on");
  const money = n => "$" + fmt(Math.round(n / 100) * 100);
  const shown = { lo: 0, hi: 0 };
  const animateTo = (id, to) => {
    const el = $("#" + id), from = shown[id]; shown[id] = to;
    if (reduce) { el.textContent = money(to); return; }
    const t0 = performance.now();
    const tick = t => { const p = Math.min(1, (t - t0) / 500), v = from + (to - from) * (1 - Math.pow(1 - p, 3)); el.textContent = money(v); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  };
  const calc = () => {
    const sqft = +size.value;
    size.style.setProperty("--p", ((sqft - size.min) / (size.max - size.min) * 100) + "%");
    $("#sizeOut").textContent = fmt(sqft) + " sq ft";
    const footprint = sqft / state.stories;
    const squares = Math.max(10, Math.round(footprint * state.pitch * 1.12 / 100));
    const lo = squares * +mat.dataset.lo + 1500, hi = squares * +mat.dataset.hi + 2500;
    animateTo("lo", lo); animateTo("hi", hi);
    $("#sq").textContent = squares + " squares";
    const metalish = +mat.dataset.lo >= 900;
    const days = Math.ceil(squares / (metalish ? 9 : 22));
    $("#days").textContent = days + (days === 1 ? " day" : " days");
    $("#life").textContent = mat.dataset.life;
    const r = 0.0999 / 12, n = 120, mid = (lo + hi) / 2;
    const mo = "$" + fmt(Math.round(mid * r / (1 - Math.pow(1 + r, -n))));
    $("#monthly").textContent = mo + "/mo*";
    clearTimeout(calc.t);
    calc.t = setTimeout(() => { $("#estSummary").textContent = `Estimated ${money(lo)} to ${money(hi)}, about ${squares} squares, ${days} day${days === 1 ? "" : "s"} to install, from ${mo} a month.`; }, 600);
  };
  const press = (group, on) => $$("button", group).forEach(x => { x.classList.toggle("on", x === on); x.setAttribute("aria-pressed", x === on); });
  $$(".pills, .mats").forEach(g => $$("button", g).forEach(x => x.setAttribute("aria-pressed", x.classList.contains("on"))));
  size.addEventListener("input", calc);
  $$(".pills").forEach(g => g.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    press(g, b);
    state[g.dataset.name] = +b.dataset.v; calc();
  }));
  $(".mats").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    press($(".mats"), b); mat = b; calc();
  });
  calc();

  // lightbox
  const lb = $(".lightbox"), lbImg = document.createElement("img");
  lb.insertBefore(lbImg, $("p", lb));
  const openLb = f => {
    const img = $("img", f); lbImg.src = img.currentSrc || img.src; lbImg.alt = img.alt;
    $("p", lb).textContent = $("b", f).textContent + " · " + $("figcaption span", f).textContent;
    lb.showModal(); lb.opener = f;
  };
  $$(".gallery figure").forEach(f => {
    f.tabIndex = 0; f.setAttribute("role", "button"); f.setAttribute("aria-label", "View " + $("b", f).textContent + " full size");
    f.addEventListener("click", () => openLb(f));
    f.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLb(f); } });
  });
  lb.addEventListener("close", () => lb.opener && lb.opener.focus());
  lb.addEventListener("click", e => { if (e.target === lb || e.target.classList.contains("lb-close")) lb.close(); });

  // design notes toggle: why each section wins jobs
  const notesBtn = $(".notes-toggle");
  if (notesBtn) {
    notesBtn.addEventListener("click", () => {
      const on = document.body.classList.toggle("show-notes");
      notesBtn.setAttribute("aria-pressed", on);
      notesBtn.textContent = on ? "Hide design notes" : "See why this site wins jobs";
    });
  }
})();
