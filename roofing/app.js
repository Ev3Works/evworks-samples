(() => {
  const root = document.documentElement;
  root.classList.remove("no-js"); root.classList.add("js");
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const q = location.search;
  const shot = /[?&]shot\b/.test(q);
  if (shot) root.classList.add("shot");
  if (/[?&]notes\b/.test(q)) document.body.classList.add("show-notes");
  const fmt = n => n.toLocaleString("en-US");

  // nav: hairline once scrolled, mobile call bar after the hero
  const nav = $(".nav"), mbar = $(".mbar");
  const onScroll = () => { nav.classList.toggle("solid", scrollY > 8); mbar && mbar.classList.toggle("show", scrollY > 560); };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // mobile menu
  const burger = $(".burger");
  const setMenu = open => {
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", open);
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.style.overflow = open ? "hidden" : "";
    ["main", ".foot", ".mbar", ".sample-bar"].forEach(s => { const el = $(s); if (el) el.inert = open; });
    if (open) $("#menu a").focus();
  };
  burger.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  $$(".links a").forEach(a => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); burger.focus(); } });
  addEventListener("resize", () => { if (innerWidth > 1100 && nav.classList.contains("open")) setMenu(false); });
  if (/[?&]menu\b/.test(q)) setMenu(true);

  // the one bit of motion: the chalk line snaps on when it comes into view
  const chalk = $(".chalked");
  if (chalk) {
    if (shot || !("IntersectionObserver" in window)) chalk.classList.add("drawn");
    else { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { chalk.classList.add("drawn"); io.disconnect(); } }), { threshold: 0.6 }); io.observe(chalk); }
  }

  // services: the preview plate follows the row you're on
  const plate = $(".svc-preview img");
  $$(".svc-row").forEach(row => {
    const show = () => { $$(".svc-row").forEach(r => r.classList.toggle("on", r === row)); if (plate) plate.src = row.dataset.img; };
    row.addEventListener("mouseenter", show); row.addEventListener("focus", show);
  });
  const first = $(".svc-row"); if (first) first.classList.add("on");

  // inspection form (demo only)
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
    if (ok) { $$("input,button", form).forEach(e => { e.disabled = true; }); const done = $(".wo-done", form); done.hidden = false; done.focus(); }
  });
  $$("input", form).forEach(i => i.addEventListener("input", () => { i.classList.remove("bad"); i.removeAttribute("aria-invalid"); }));

  // estimate
  const size = $("#size"), state = { stories: 2, pitch: 1.18 };
  let mat = $(".mats .on");
  const money = n => "$" + fmt(Math.round(n / 100) * 100);
  const calc = () => {
    const sqft = +size.value;
    size.style.setProperty("--p", ((sqft - size.min) / (size.max - size.min) * 100) + "%");
    $("#sizeOut").textContent = fmt(sqft) + " sq ft";
    const squares = Math.max(10, Math.round(sqft / state.stories * state.pitch * 1.12 / 100));
    const lo = squares * +mat.dataset.lo + 1500, hi = squares * +mat.dataset.hi + 2500;
    $("#lo").textContent = money(lo); $("#hi").textContent = money(hi);
    $("#sq").textContent = squares + " squares";
    const days = Math.ceil(squares / (+mat.dataset.lo >= 900 ? 9 : 22));
    $("#days").textContent = days + (days === 1 ? " day" : " days");
    $("#life").textContent = mat.dataset.life;
    const r = 0.0999 / 12, n = 120, mid = (lo + hi) / 2;
    const mo = "$" + fmt(Math.round(mid * r / (1 - Math.pow(1 + r, -n))));
    $("#monthly").textContent = mo + "*";
    clearTimeout(calc.t);
    calc.t = setTimeout(() => { $("#estSummary").textContent = `Estimated ${money(lo)} to ${money(hi)}, about ${squares} squares, ${days} day${days === 1 ? "" : "s"} to install, from ${mo} a month.`; }, 600);
  };
  const press = (group, on) => $$("button", group).forEach(x => { x.classList.toggle("on", x === on); x.setAttribute("aria-pressed", x === on); });
  $$(".pills, .mats").forEach(g => $$("button", g).forEach(x => x.setAttribute("aria-pressed", x.classList.contains("on"))));
  size.addEventListener("input", calc);
  $$(".pills").forEach(g => g.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; press(g, b); state[g.dataset.name] = +b.dataset.v; calc(); }));
  $(".mats").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; press($(".mats"), b); mat = b; calc(); });
  calc();

  // project lightbox
  const lb = $(".lightbox"), lbImg = document.createElement("img");
  lb.insertBefore(lbImg, $("p", lb));
  const openLb = f => {
    const img = $("img", f); lbImg.src = img.currentSrc || img.src; lbImg.alt = img.alt;
    $("p", lb).textContent = $("b", f).textContent + " — " + $("figcaption span", f).textContent;
    lb.showModal(); lb.opener = f;
  };
  $$(".courses figure").forEach(f => {
    f.tabIndex = 0; f.setAttribute("role", "button"); f.setAttribute("aria-label", "View " + $("b", f).textContent + " full size");
    f.addEventListener("click", () => openLb(f));
    f.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLb(f); } });
  });
  lb.addEventListener("close", () => lb.opener && lb.opener.focus());
  lb.addEventListener("click", e => { if (e.target === lb || e.target.classList.contains("lb-close")) lb.close(); });

  // design notes
  const notesBtn = $(".notes-toggle");
  const syncNotes = on => { notesBtn.setAttribute("aria-pressed", on); notesBtn.textContent = on ? "Hide design notes" : "Show design notes"; };
  notesBtn.addEventListener("click", () => syncNotes(document.body.classList.toggle("show-notes")));
  syncNotes(document.body.classList.contains("show-notes"));
})();
