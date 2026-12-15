(() => {
  const root = document.documentElement;
  root.classList.remove("no-js"); root.classList.add("js");
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const q = location.search;
  const shot = /[?&]shot\b/.test(q);
  if (shot) root.classList.add("shot");
  if (/[?&]notes\b/.test(q)) document.body.classList.add("show-notes");

  // phone quick bar appears once the hero is behind you
  const mbar = $(".mbar"), hero = $(".hero");
  const onScroll = () => { if (mbar) mbar.classList.toggle("show", scrollY > hero.offsetHeight * 0.8); };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // phone menu: everything else goes inert, Escape closes
  const nav = $(".nav"), burger = $(".burger");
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
  addEventListener("resize", () => { if (innerWidth > 1000 && nav.classList.contains("open")) setMenu(false); });
  if (/[?&]menu\b/.test(q)) setMenu(true);

  // site plan layers
  const plan = $(".plan"), panels = $$(".ps"), live = $("#layerLive"), strip = $(".pl-strip-t");
  const layers = {
    all: ["whole plan", "L-02 · Hollis garden · Planting & hardscape · Rev B"],
    hard: ["hardscape layer", "L-01 · Hollis garden · Hardscape · Rev B"],
    plant: ["planting layer", "L-03 · Hollis garden · Planting · Rev B"],
    light: ["lighting layer", "L-04 · Hollis garden · Lighting · Rev B"]
  };
  const setLayer = (layer, announce) => {
    if (!layers[layer]) layer = "all";
    plan.dataset.layer = layer;
    $$(".layers button").forEach(b => b.setAttribute("aria-pressed", b.dataset.layer === layer));
    panels.forEach(p => { p.hidden = !p.dataset.for.split(" ").includes(layer); });
    if (strip) strip.textContent = layers[layer][1];
    if (announce && live) live.textContent = "Showing " + layers[layer][0];
  };
  $$(".layers button").forEach(b => b.addEventListener("click", () => setLayer(b.dataset.layer, true)));
  const lq = q.match(/[?&]layer=(\w+)/);
  setLayer(lq ? lq[1] : "all");
  // the drawing only scrolls (and needs keyboard focus) on narrow screens
  const narrow = matchMedia("(max-width: 860px)");
  const syncPlanFocus = () => { if (narrow.matches) plan.setAttribute("tabindex", "0"); else plan.removeAttribute("tabindex"); };
  syncPlanFocus();
  if (narrow.addEventListener) narrow.addEventListener("change", syncPlanFocus);

  // sheet index follows the phase you're reading
  const phaseLinks = $$(".phase-nav a");
  if ("IntersectionObserver" in window && phaseLinks.length) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      phaseLinks.forEach(a => a.getAttribute("href") === "#" + e.target.id ? a.setAttribute("aria-current", "step") : a.removeAttribute("aria-current"));
    }), { rootMargin: "-45% 0px -50% 0px" });
    $$(".phase").forEach(p => io.observe(p));
  }

  // care calendar: draw the month cells from each row's data-span
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const rows = $$(".cal li[data-span]");
  const visits = [1, 3, 5, 7, 9, 11];
  const monthsOf = span => {
    const on = new Set();
    span.split(" ").forEach(r => {
      const [a, b] = r.split("-").map(Number);
      if (!(a >= 0 && a < 12 && b >= 0 && b < 12)) return;
      for (let m = a, n = 0; n < 12; m = (m + 1) % 12, n++) { on.add(m); if (m === b) break; }
    });
    return on;
  };
  const addCells = (row, on) => {
    for (let m = 0; m < 12; m++) {
      const c = document.createElement("span");
      c.className = "c" + (on.has(m) ? " on" : ""); c.dataset.m = m; c.setAttribute("aria-hidden", "true");
      row.appendChild(c);
    }
  };
  rows.forEach(r => { r._on = monthsOf(r.dataset.span); addCells(r, r._on); });
  const vrow = $(".cal-visits"); if (vrow) addCells(vrow, new Set(visits));
  const calNow = $("#calNow");
  const pickMonth = m => {
    $$(".cal-months button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.m === m));
    $$(".cal .c").forEach(c => c.classList.toggle("sel", +c.dataset.m === m));
    const tasks = rows.filter(r => r._on.has(m)).map(r => r.querySelector(".t").firstChild.textContent.trim());
    const visit = visits.includes(m) ? " A standard-plan visit is booked this month." : "";
    calNow.innerHTML = "<b>" + months[m] + "</b>" + (tasks.length ? tasks.join(". ") + "." : "A quiet month.") + visit;
    calNow.hidden = false;
  };
  $$(".cal-months button").forEach(b => b.addEventListener("click", () => pickMonth(+b.dataset.m)));
  if (rows.length) pickMonth(new Date().getMonth());

  // site visit form (demo only: validates, sends nothing)
  const form = $("#visitForm");
  $("button[type=submit]", form).disabled = false;
  const checks = {
    name: v => v.trim().length > 1,
    email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),
    town: v => v !== ""
  };
  const mark = (el, bad) => {
    el.setAttribute("aria-invalid", bad ? "true" : "false");
    const err = $("#err-" + el.name); if (err) err.hidden = !bad;
    if (bad && err) el.setAttribute("aria-describedby", err.id); else el.removeAttribute("aria-describedby");
  };
  form.addEventListener("submit", e => {
    e.preventDefault();
    let first = null;
    Object.keys(checks).forEach(n => {
      const el = form.elements[n], bad = !checks[n](el.value);
      mark(el, bad); if (bad && !first) first = el;
    });
    $("#formErr").hidden = !first;
    if (first) { first.focus(); return; }
    $$("input,select,textarea,button", form).forEach(x => { x.disabled = true; });
    const done = $(".req-done", form); done.hidden = false; done.focus();
  });
  Object.keys(checks).forEach(n => {
    const el = form.elements[n];
    el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { if (el.getAttribute("aria-invalid") === "true" && checks[n](el.value)) mark(el, false); });
  });

  // design notes
  const notesBtn = $(".notes-toggle");
  const syncNotes = on => notesBtn.setAttribute("aria-pressed", on);
  notesBtn.addEventListener("click", () => syncNotes(document.body.classList.toggle("show-notes")));
  syncNotes(document.body.classList.contains("show-notes"));
})();
