(() => {
  const root = document.documentElement;
  root.classList.remove("no-js"); root.classList.add("js");
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const q = location.search;
  const shot = /[?&]shot\b/.test(q);
  if (shot) root.classList.add("shot");
  if (/[?&]notes\b/.test(q)) document.body.classList.add("show-notes");
  const money = n => "$" + n.toLocaleString("en-US");

  // nav hairline once scrolled; phone action bar after the opening screen
  const nav = $(".nav"), mbar = $(".mbar");
  const onScroll = () => { nav.classList.toggle("solid", scrollY > 8); if (mbar) mbar.classList.toggle("show", scrollY > 640); };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // phone menu: everything else goes inert while it is open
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
  $$(".links a").forEach(a => a.addEventListener("click", () => { if (nav.classList.contains("open")) setMenu(false); }));
  addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); burger.focus(); } });
  addEventListener("resize", () => { if (innerWidth > 1100 && nav.classList.contains("open")) setMenu(false); });
  if (/[?&]menu\b/.test(q)) setMenu(true);

  // before / after: a native range input drives the split
  const ba = $(".ba"), range = $(".ba-range");
  if (ba && range) {
    const set = v => {
      v = Math.max(0, Math.min(100, +v));
      range.value = v;
      ba.style.setProperty("--pos", v + "%");
      range.setAttribute("aria-valuetext", v >= 100 ? "Before photo only" : v <= 0 ? "After photo only" : `${v}% before, ${100 - v}% after`);
    };
    range.addEventListener("input", () => set(range.value));
    $$(".ba-jump button").forEach(b => b.addEventListener("click", () => set(b.dataset.to)));
    set(range.value);
  }

  // selections board
  const SEL = {
    door: {
      shaker: ["Shaker door", "7/8 in. frame around a flat recessed panel. 8-week lead time.", 24800],
      slab: ["Slab door", "Flat panel, edged in solid wood. 7-week lead time.", 21500],
      inset: ["Beaded inset door", "The door sits inside a beaded face frame, like old cabinetry. 10-week lead time.", 31200],
      fluted: ["Fluted door", "Reeds cut in the shop at 3/4 in. spacing. 11-week lead time.", 33900]
    },
    finish: {
      bone: ["Bone, painted", "Catalysed satin, sprayed in the shop. P&R 01.", 0, "Bone", "P&R 01 · satin"],
      moss: ["Moss, painted", "Catalysed satin, sprayed in the shop. P&R 07.", 0, "Moss", "P&R 07 · satin"],
      ink: ["Lamp black, painted", "Catalysed satin, sprayed in the shop. P&R 12.", 0, "Lamp black", "P&R 12 · satin"],
      oak: ["Rift white oak", "Rift-sawn for a straight grain, finished in hardwax oil.", 4600, "Rift oak", "Wood 03 · oiled"]
    },
    counter: {
      marble: ["Honed white marble", "45 sq ft, 3 cm, eased edge. Will etch, and many owners like that.", 7700],
      quartzite: ["Quartzite, leathered", "45 sq ft, 3 cm. Harder than marble, with warm gold-grey veins.", 8900],
      soap: ["Soapstone", "45 sq ft, 3 cm. Oiled dark. Scratches sand out by hand.", 6800],
      walnut: ["Walnut block", "Edge-grain walnut, 1¾ in., oiled. Best on an island.", 4900]
    },
    tile: {
      zellige: ["Zellige 4 × 4, white", "40 sq ft of handmade glazed tile, no two alike.", 3400],
      sage: ["Stacked 2 × 8, sage", "40 sq ft of glazed ceramic, laid in vertical stacks.", 2800],
      bond: ["Running bond 3 × 6, bone", "40 sq ft of handmade tile, set the traditional way.", 2400],
      checker: ["Checker 6 × 6, oxblood and bone", "40 sq ft of unglazed tile, sealed. Bold, so best used on one wall.", 2600]
    },
    hw: {
      brass: ["Knurled bar pull, brass", "28 pulls, unlacquered, so they darken with use.", 1680],
      nickel: ["Round knob, polished nickel", "28 knobs in solid brass, plated nickel.", 1260],
      iron: ["Cupboard latch, blackened iron", "28 latches, hand-forged, with a waxed finish.", 1540],
      leather: ["Leather tab, saddle tan", "28 tabs of vegetable-tanned leather on brass screws.", 1120]
    }
  };
  const board = $(".board"), picker = $("#picker");
  if (board && picker) {
    const sum = $("#selSummary");
    const update = announce => {
      let total = 0;
      Object.keys(SEL).forEach(k => {
        const v = picker.elements[k].value, d = SEL[k][v];
        board.dataset[k] = v;
        $("#sp-" + k).textContent = d[0];
        $("#sd-" + k).textContent = d[1];
        $("#pr-" + k).textContent = k === "finish" ? (d[2] ? "+" + money(d[2]) : "Included") : money(d[2]);
        total += d[2];
      });
      const f = SEL.finish[picker.elements.finish.value];
      $("#chipName").textContent = f[3]; $("#chipCode").textContent = f[4];
      $("#sp-total").textContent = money(total);
      if (announce) {
        clearTimeout(update.t);
        update.t = setTimeout(() => { sum.textContent = `Selections total ${money(total)}, sample pricing.`; }, 400);
      }
    };
    picker.addEventListener("change", () => update(true));
    picker.addEventListener("submit", e => e.preventDefault());
    update(false);
  }

  // budget guide tabs
  const tabs = $$(".bu-tabs [role=tab]");
  const pick = (t, focus) => {
    tabs.forEach(x => {
      const on = x === t;
      x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1;
      $("#" + x.getAttribute("aria-controls")).hidden = !on;
    });
    if (focus) t.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => pick(t));
    t.addEventListener("keydown", e => {
      const k = e.key; let n = null;
      if (k === "ArrowRight") n = tabs[(i + 1) % tabs.length];
      if (k === "ArrowLeft") n = tabs[(i - 1 + tabs.length) % tabs.length];
      if (k === "Home") n = tabs[0];
      if (k === "End") n = tabs[tabs.length - 1];
      if (n) { e.preventDefault(); pick(n, true); }
    });
  });
  if (tabs.length) pick(tabs[0]);

  // consultation form (demo only: validates, sends nothing)
  const form = $("#consultForm");
  if (form) {
    const checks = {
      name: v => v.trim().length > 1,
      phone: v => v.replace(/\D/g, "").length >= 10,
      email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
      zip: v => /^\d{5}$/.test(v.trim()),
      budget: v => v !== ""
    };
    const err = $("#cfErr");
    const mark = (n, bad) => {
      const el = form.elements[n], msg = $("#e-" + n);
      el.classList.toggle("bad", bad);
      if (bad) { el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", "e-" + n); }
      else { el.removeAttribute("aria-invalid"); el.removeAttribute("aria-describedby"); }
      if (msg) msg.hidden = !bad;
    };
    form.addEventListener("submit", e => {
      e.preventDefault();
      let first = null;
      Object.keys(checks).forEach(n => {
        const el = form.elements[n], bad = !checks[n](el.value);
        mark(n, bad);
        if (bad && !first) first = el;
      });
      err.hidden = !first;
      if (first) { first.focus(); return; }
      $$("input,select,textarea,button", form).forEach(x => { x.disabled = true; });
      const done = $(".cf-done", form); done.hidden = false; done.focus();
    });
    Object.keys(checks).forEach(n => {
      const el = form.elements[n];
      const recheck = () => {
        if (!el.classList.contains("bad")) return;
        if (checks[n](el.value)) mark(n, false);
        if (!$(".bad", form)) err.hidden = true;
      };
      el.addEventListener("input", recheck); el.addEventListener("change", recheck);
    });
  }

  // design notes
  const notesBtn = $(".notes-toggle");
  const syncNotes = on => { notesBtn.setAttribute("aria-pressed", on); notesBtn.textContent = on ? "Hide design notes" : "Show design notes"; };
  notesBtn.addEventListener("click", () => syncNotes(document.body.classList.toggle("show-notes")));
  syncNotes(document.body.classList.contains("show-notes"));
})();
