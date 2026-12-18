/* Ikazkin sample site. Vanilla JS, no libraries.
   1. menu: course tabs, dish plate with ingredient call-outs that draw in
   2. fire log: the heat line follows the scroll
   3. tonight at the pass: a ticket rail that runs a sample service (pausable)
   4. reservations: party, night and time with live availability, tent-card confirmation
   5. gift card preview, enquiry form, today's hours
   ?shot = settled static states for screenshots, ?notes = design notes on, ?menu = phone menu open.
   prefers-reduced-motion = static states; the rail only runs if asked to. */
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
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const restart = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
  const inView = (node, cb, margin = "0px") => { if (!("IntersectionObserver" in window)) { cb(true); return; } new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), { rootMargin: margin }).observe(node); };

  /* ---------------- nav ---------------- */
  const nav = $(".nav"), mbar = $(".mbar"), hero = $(".hero");
  // phone quick bar: appears after the hero, steps aside while the booking form itself is on screen
  let bookInView = false;
  let heroH = hero.offsetHeight;
  addEventListener("resize", () => { heroH = hero.offsetHeight; }, { passive: true });
  const onScroll = () => { nav.classList.toggle("solid", scrollY > 8); if (mbar) mbar.classList.toggle("show", scrollY > heroH * .7 && !bookInView); };
  if ("IntersectionObserver" in window) inView($("#booker"), v => { bookInView = v; onScroll(); }, "-30% 0px -30% 0px");
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const burger = $(".burger");
  const setMenu = open => {
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", open);
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.style.overflow = open ? "hidden" : "";
    ["main", ".foot", ".mbar", ".sample-bar", ".skip"].forEach(s => { const n = $(s); if (n) n.inert = open; });
    if (open) $("#menu-nav a").focus();
  };
  burger.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  $$(".links a").forEach(a => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); burger.focus(); } });
  addEventListener("resize", () => { if (innerWidth > 1260 && nav.classList.contains("open")) setMenu(false); });
  if (/[?&]menu\b/.test(q)) setMenu(true);
  if ("IntersectionObserver" in window) {
    const map = new Map($$(".links a[href^='#']").map(a => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver(es => es.forEach(e => { const a = map.get(e.target.id); if (!a) return; a.classList.toggle("cur", e.isIntersecting); if (e.isIntersecting) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); }), { rootMargin: "-45% 0px -50% 0px" });
    map.forEach((a, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ================= 1. MENU ================= */
  const menu = $(".menu");
  if (menu) {
    // dishes are plain text in the HTML; with JavaScript they become buttons that show the plate
    $$("div.dish", menu).forEach(d => {
      const b = document.createElement("button"); b.type = "button"; b.className = "dish";
      for (const a of d.attributes) if (a.name !== "class") b.setAttribute(a.name, a.value);
      b.append(...d.childNodes); d.replaceWith(b);
    });
    const tabs = $$(".course", menu), panels = $$(".cpanel", menu), tablist = $(".courses", menu);
    const stage = $(".stage", menu), plate = $(".plate", stage), svg = $(".leaders", stage), calls = $(".calls", stage);
    const capN = $(".pc-n", stage), capT = $(".pc-t", stage), cap = $(".plate-cap", stage);
    const allBtn = $(".menu-all", menu), dishLive = $("#live");
    const phone = matchMedia("(max-width: 860px)");
    let current = null, curTab = 0;
    menu.classList.add("tabbed"); tablist.hidden = false; allBtn.hidden = false;

    const layout = () => {
      // ingredient call-outs: dot on the dish, leader across to a label beside the plate
      if (!current) return;
      const pts = JSON.parse(current.dataset.call || "[]").sort((a, b) => a[1] - b[1]);
      const wide = innerWidth > 1100;
      const pw = plate.offsetWidth, ph = plate.offsetHeight, sw = stage.offsetWidth;
      svg.setAttribute("viewBox", `0 0 ${sw} ${stage.offsetHeight}`);
      svg.textContent = ""; calls.textContent = "";
      const lx = pw + 56;
      // label y positions: start at the dot, then push apart so labels never collide
      const order = pts.map((p, i) => ({ i, y: p[1] / 100 * ph })).sort((a, b) => a.y - b.y);
      const gap = 52; let prev = -Infinity;
      order.forEach(o => { o.ly = Math.max(o.y, prev + gap); prev = o.ly; });
      const over = prev - (ph - 16); if (over > 0) order.forEach(o => { o.ly -= over; });
      const ly = []; order.forEach(o => { ly[o.i] = Math.max(16, o.ly); });
      pts.forEach((p, i) => {
        const x = p[0] / 100 * pw, y = p[1] / 100 * ph, d = "0s"; // all call-outs draw together, no stagger
        if (wide) {
          const dpath = `M${x.toFixed(1)} ${y.toFixed(1)} H${(pw + 22).toFixed(1)} L${(lx - 12).toFixed(1)} ${ly[i].toFixed(1)}`;
          el("path", { d: dpath, pathLength: 1, style: `--d:${d};stroke:rgba(10,8,6,.55);stroke-width:3.4` }, svg);
          el("path", { d: dpath, pathLength: 1, style: `--d:${d}` }, svg);
        }
        el("circle", { class: "dot", cx: x, cy: y, r: wide ? 7 : 11, style: `--d:${d}` }, svg);
        if (!wide) { const t = el("text", { class: "dn", x, y: y + .5, style: `--d:${d}` }, svg); t.textContent = i + 1; }
        const li = document.createElement("li");
        li.style.setProperty("--d", d);
        if (wide) { li.style.top = ly[i] + "px"; li.style.left = lx + "px"; }
        li.innerHTML = `<b aria-hidden="true">${String(i + 1).padStart(2, "0")}</b>`; li.append(p[2]);
        calls.appendChild(li);
      });
    };
    const draw = () => {
      layout();
      if (still) { svg.classList.add("on"); calls.classList.add("on"); return; }
      svg.classList.remove("on"); calls.classList.remove("on"); void svg.getBoundingClientRect();
      requestAnimationFrame(() => { svg.classList.add("on"); calls.classList.add("on"); });
    };
    // read the call-outs in the order they're numbered on screen (top to bottom)
    const announce = btn => { if (dishLive) dishLive.textContent = `${$(".d-name", btn).textContent}. In the photo: ${JSON.parse(btn.dataset.call || "[]").sort((a, b) => a[1] - b[1]).map(p => p[2]).join("; ")}.`; };
    // pressed marks the dish someone chose (click, Enter, or a new tab); hover and focus only preview it
    const press = btn => $$(".dish", menu).forEach(b => b.setAttribute("aria-pressed", b === btn));
    const setDish = (btn, animate = true) => {
      if (!btn || btn === current) return;
      current = btn;
      const src = btn.dataset.img, alt = btn.dataset.alt || "";
      const old = $$("img", plate);
      const panel = btn.closest(".cpanel"), idx = $$(".dish", panel).indexOf(btn);
      capN.textContent = $(".cn", panel).textContent + "." + (idx + 1);
      capT.textContent = $(".d-name", btn).textContent;
      if (still || !animate) { old.forEach((o, i) => { if (i) o.remove(); }); old[0].src = src; old[0].alt = alt; draw(); }
      else {
        const img = new Image(); img.alt = alt; img.width = 900; img.height = 600; img.decoding = "async";
        img.className = "plate-img in"; img.src = src;
        // call-outs draw only once the new photo is decoded and wiping in, so dots never land on the old dish.
        // Any wipe still running is finished first; when this one ends it only clears the photos underneath it.
        const go = () => {
          if (current !== btn) return;
          $$("img", plate).forEach(o => { o.alt = ""; if (o.getAnimations) o.getAnimations().forEach(a => a.finish()); });
          plate.appendChild(img); draw();
          img.addEventListener("animationend", () => { while (img.previousElementSibling) img.previousElementSibling.remove(); img.className = "plate-img"; }, { once: true });
        };
        (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(go);
        svg.classList.remove("on"); calls.classList.remove("on");
      }
    };
    const showTab = (i, focus = false, animate = true) => {
      curTab = i;
      tabs.forEach((t, j) => { const on = j === i; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; panels[j].hidden = !on; });
      if (focus) tabs[i].focus();
      if (!still && animate) restart(panels[i], "enter");
      const first = $(".dish", panels[i]); press(first); setDish(first, animate);
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => { if (i !== curTab) showTab(i); });
      t.addEventListener("keydown", e => {
        const k = e.key; let n = null;
        if (k === "ArrowRight" || k === "ArrowDown") n = (i + 1) % tabs.length;
        else if (k === "ArrowLeft" || k === "ArrowUp") n = (i - 1 + tabs.length) % tabs.length;
        else if (k === "Home") n = 0; else if (k === "End") n = tabs.length - 1;
        if (n !== null) { e.preventDefault(); showTab(n, true); }
      });
    });
    const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
    $$(".dish", menu).forEach(b => {
      b.setAttribute("aria-controls", "stage");
      b.addEventListener("click", () => {
        press(b); setDish(b, true); announce(b);
        // on a phone the plate sits above the list: bring it back into view so the tap visibly does something
        if (phone.matches && !menu.classList.contains("as-text")) { const r = stage.getBoundingClientRect(); if (r.bottom < 120 || r.top > innerHeight) stage.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" }); }
      });
      b.addEventListener("focus", () => { if (!menu.classList.contains("as-text")) setDish(b); });
      if (fine) b.addEventListener("mouseenter", () => { clearTimeout(b._t); b._t = setTimeout(() => setDish(b), 180); });
      if (fine) b.addEventListener("mouseleave", () => clearTimeout(b._t));
    });
    // when the pointer leaves the list, the plate goes back to the dish that was chosen
    if (fine) $$(".dishes", menu).forEach(l => l.addEventListener("mouseleave", () => { const p = $('.dish[aria-pressed="true"]', menu); if (p && !menu.classList.contains("as-text")) setDish(p); }));
    // text mode: the dish buttons are swapped for plain blocks, so nothing pretends to be a toggle
    const dishBtns = $$(".dish", menu), plainCopies = dishBtns.map(b => { const d = document.createElement("div"); d.className = "dish dish-txt"; d.innerHTML = b.innerHTML; return d; });
    allBtn.addEventListener("click", () => {
      const on = !menu.classList.contains("as-text");
      menu.classList.toggle("as-text", on);
      allBtn.textContent = on ? "Back to the course tabs" : "Show the whole menu as text";
      tablist.hidden = on;
      dishBtns.forEach((b, i) => { if (on) b.replaceWith(plainCopies[i]); else plainCopies[i].replaceWith(b); });
      if (on) panels.forEach(p => { p.hidden = false; p.removeAttribute("role"); });
      else { panels.forEach(p => p.setAttribute("role", "tabpanel")); showTab(curTab, false, false); }
    });
    showTab(0, false, false);
    // re-lay the call-outs only when the stage width really changes (the first callback is skipped: showTab just did it)
    if ("ResizeObserver" in window) { let w = stage.offsetWidth; new ResizeObserver(() => { if (stage.offsetWidth !== w) { w = stage.offsetWidth; layout(); } }).observe(stage); }
  }

  /* ================= 2. FIRE LOG ================= */
  const log = $(".log");
  if (log) {
    const line = $(".log-line", log), marks = $$(".lm", log).map(m => ({ m, at: +m.style.getPropertyValue("--at") }));
    if (!still) {
      log.classList.add("scrub");
      let raf = 0, near = false;
      const upd = () => {
        raf = 0;
        const r = $(".log-plot", log).getBoundingClientRect(), vh = innerHeight;
        // starts when the chart's top reaches 88% of the screen, complete by 34%
        const p = clamp((vh * .88 - r.top) / (vh * .54));
        line.style.setProperty("--p", p.toFixed(4));
        marks.forEach(o => o.m.classList.toggle("on", p >= o.at));
      };
      const onS = () => { if (near && !raf) raf = requestAnimationFrame(upd); };
      addEventListener("scroll", onS, { passive: true });
      addEventListener("resize", onS);
      inView(log, v => { near = v; if (v) onS(); }, "200px 0px");
      upd();
    }
  }

  /* ================= 3. TONIGHT AT THE PASS ================= */
  const railWrap = $("#rail");
  if (railWrap) {
    const box = $(".tickets", railWrap), btn = $(".rail-toggle", railWrap);
    const clockEl = $(".rc-t", railWrap), countEl = $(".rc-n", railWrap);
    const POOL = ["2 GILDA", "1 GILDA", "1 GUINDILLAS", "2 TXISTORRA", "1 CHIPIRONES", "2 CROQUETAS", "1 SARDINAS", "1 PULPO", "2 PULPO", "1 TRUCHA", "1 PUERROS", "1 TXULETA <i>MR</i>", "1 TXULETA <i>R</i>", "1 CORDERO", "2 CORDERO", "1 PIMIENTOS", "1 PATATAS", "2 PATATAS"];
    const SWEET = ["2 CHEESECAKE", "1 CHEESECAKE", "1 PANTXINETA", "1 CUAJADA", "2 CAFE SOLO"];
    const NOTES = ["NO DAIRY SEAT 2", "BDAY CANDLE", "SHELLFISH ALLERGY", "SLOW DOWN MAINS", "SPLIT TXULETA"];
    const SERV = ["AN", "LS", "JR", "MI"];
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const pick = a => a[Math.floor(rnd() * a.length)];
    let mins = 19 * 60 + 42, tickets = [];
    const fmtT = m => { const h = Math.floor(m / 60), mm = m % 60; return (h > 12 ? h - 12 : h) + ":" + String(mm).padStart(2, "0"); };
    const sync = () => { clockEl.textContent = fmtT(mins) + " pm"; countEl.textContent = tickets.filter(t => !t.gone).length; };
    // read the static tickets already in the HTML
    $$(".ticket", box).forEach((t, i) => tickets.push({ el: t, x: i, items: $$("li", t).filter(l => !l.classList.contains("red")) }));
    const place = () => tickets.forEach((t, i) => { t.x = i; t.el.style.setProperty("--x", i); });
    const newTicket = () => {
      const sweet = rnd() < .2, n = sweet ? 1 + Math.floor(rnd() * 2) : 2 + Math.floor(rnd() * 4);
      const used = new Set(), rows = [];
      while (rows.length < n) { const s = pick(sweet ? SWEET : POOL); const k = s.replace(/^\d /, "").replace(/<.*$/, ""); if (!used.has(k)) { used.add(k); rows.push(s); } }
      if (!sweet) rows.sort((a, b) => POOL.indexOf(a) - POOL.indexOf(b));
      const note = rnd() < .28 ? pick(NOTES) : null;
      const tbl = rnd() < .25 ? "B" + (1 + Math.floor(rnd() * 12)) : "T" + (1 + Math.floor(rnd() * 22));
      const cv = tbl[0] === "B" ? 1 + Math.floor(rnd() * 2) : 2 + Math.floor(rnd() * 5);
      const t = document.createElement("div"); t.className = "ticket enter";
      t.innerHTML = `<p class="tk-h"><b>${tbl}</b><span>${cv} cvr</span></p><p class="tk-m">${pick(SERV)} · ${fmtT(mins)}</p><ol>${rows.map(r => `<li>${r}</li>`).join("")}${note ? `<li class="red">${note}</li>` : ""}</ol>`;
      const x = tickets.length;
      t.style.setProperty("--x", x + 4);
      box.appendChild(t);
      const obj = { el: t, x, items: $$("li", t).filter(l => !l.classList.contains("red")) };
      tickets.push(obj);
      requestAnimationFrame(() => requestAnimationFrame(() => { t.classList.remove("enter"); t.style.setProperty("--x", x); }));
      sync();
    };
    const pull = t => {
      t.gone = true; t.el.classList.add("pulled");
      setTimeout(() => { t.el.remove(); tickets = tickets.filter(o => o !== t); place(); sync(); }, 520);
    };
    const strike = () => {
      const live = tickets.filter(t => !t.gone && t.items.some(i => !i.classList.contains("out")));
      if (!live.length) return;
      // mostly the oldest ticket, sometimes the next one, the way a real pass works
      const t = (live.length > 1 && rnd() < .28) ? live[1] : live[0];
      const it = t.items.find(i => !i.classList.contains("out"));
      it.classList.add("out");
      if (t.items.every(i => i.classList.contains("out"))) { t.el.classList.add("done"); t.wait = 900; }
    };
    // a plain timer, not requestAnimationFrame: the rail only changes a few times a second, CSS does the motion
    const TICK = 120;
    let playing = !still, visible = false, timer = 0, last = 0;
    let tStrike = 900, tArrive = 2600, tClock = 2400;
    const step = dt => {
      tickets.forEach(t => { if (t.wait != null && !t.gone) { t.wait -= dt; if (t.wait <= 0) pull(t); } });
      tStrike -= dt; if (tStrike <= 0) { strike(); tStrike = 850 + rnd() * 700; }
      tArrive -= dt;
      const open = tickets.filter(t => !t.gone).length;
      if (tArrive <= 0 && open < 6) { newTicket(); tArrive = open < 3 ? 1400 : 3000 + rnd() * 1800; }
      tClock -= dt; if (tClock <= 0) { mins = mins >= 22 * 60 + 50 ? 19 * 60 + 30 : mins + 1; tClock = 2400; sync(); }
    };
    const running = () => playing && visible && !document.hidden;
    const loop = () => {
      const now = performance.now(), dt = Math.min(400, now - (last || now)); last = now;
      step(dt);
      timer = running() ? setTimeout(loop, TICK) : 0;
      if (!timer) last = 0;
    };
    const kick = () => { if (!timer && running()) { last = performance.now(); timer = setTimeout(loop, TICK); } };
    const setBtn = () => {
      btn.dataset.paused = !playing;
      $(".rt-txt", btn).textContent = playing ? "Pause service" : "Play service";
    };
    btn.hidden = false;
    btn.addEventListener("click", () => { playing = !playing; railWrap.dataset.state = playing ? "running" : "paused"; setBtn(); kick(); });
    document.addEventListener("visibilitychange", kick);
    inView(railWrap, v => { visible = v; kick(); }, "80px 0px");
    railWrap.dataset.state = playing ? "running" : "static";
    place(); sync(); setBtn();
  }

  /* shared demo-form validation: required fields, phone needs 10 digits */
  const check = (f, errEl) => {
    let ok = true;
    $$("input[required]", f).forEach(i => {
      const bad = !i.value.trim() || (i.type === "tel" && i.value.replace(/\D/g, "").length < 10);
      i.classList.toggle("bad", bad); i.setAttribute("aria-invalid", bad);
      if (bad) i.setAttribute("aria-describedby", errEl.id); else i.removeAttribute("aria-describedby");
      if (bad && ok) { i.focus(); ok = false; }
    });
    errEl.hidden = ok; return ok;
  };
  /* ================= 4. RESERVATIONS ================= */
  const booker = $("#booker");
  if (booker) {
    const form = $(".bk-form", booker), datesEl = $("#dates"), slotsEl = $("#slots"), hold = $(".bk-hold", booker);
    const live = $("#live"), done = $(".bk-done", booker), err = $("#bk-err");
    const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const TIMES = [[17, 0], [17, 30], [18, 0], [18, 30], [19, 0], [19, 30], [20, 0], [20, 30], [21, 0], [21, 30]];
    const today = new Date(); today.setHours(12, 0, 0, 0);
    const days = [];
    for (let i = 0; i < 14; i++) { const d = new Date(today); d.setDate(today.getDate() + i); days.push(d); }
    const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    // Sunday closes at 9, so its last seating is 8:30; tonight's times need at least 30 minutes' notice
    let soonest = 0;
    const tick = () => { const n = new Date(); soonest = n.getHours() * 60 + n.getMinutes() + 30; };
    tick();
    const slotIdx = di => TIMES.map((t, i) => i).filter(i => days[di].getDay() !== 0 || TIMES[i][0] < 21);
    const passed = (di, ti) => di === 0 && TIMES[ti][0] * 60 + TIMES[ti][1] < soonest;
    let firstOpen = null;
    datesEl.innerHTML = days.map((d, i) => {
      const closed = d.getDay() === 1 || (d.getMonth() === 11 && d.getDate() === 25) || (d.getMonth() === 0 && d.getDate() === 1);
      if (!closed && firstOpen === null && slotIdx(i).some(t => !passed(i, t))) firstOpen = i;
      return `<label><input type="radio" name="date" value="${i}"${closed ? " disabled" : ""} aria-label="${DAYS[d.getDay()]} ${MON[d.getMonth()]} ${d.getDate()}${closed ? ", closed" : ""}"><span aria-hidden="true"><span class="dw">${i === 0 ? "Today" : DAYS[d.getDay()]}</span><span class="dd">${d.getDate()}</span><span class="dm">${closed ? "Closed" : MON[d.getMonth()]}</span></span></label>`;
    }).join("");
    // ?shot: start on the next Friday so the screenshot shows a busy night
    let startIdx = firstOpen;
    if (shot) { const f = days.findIndex((d, i) => i > 0 && d.getDay() === 5); if (f > -1) startIdx = f; }
    $$("input[name=date]", datesEl)[startIdx].checked = true;
    const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
    const avail = (di, party, ti) => {
      const d = days[di], dow = d.getDay(), r = (hash(iso(d) + "|" + party + "|" + ti) % 1000) / 1000;
      const [h, m] = TIMES[ti], t = h + m / 60;
      let base = 3.6 - Math.max(0, 2.6 - Math.abs(t - 19.5) * 2.2);      // prime time books first
      if (dow === 5 || dow === 6) base -= 1.1;                           // Fridays and Saturdays
      if (di < 2) base -= .8;                                            // tonight and tomorrow are tight
      if (party >= 5) base -= 1; if (party >= 7) base -= .8;
      return clamp(Math.round(base + r * 1.6 - .5), 0, 4);
    };
    const state = () => ({ party: +$("input[name=party]:checked", form).value, di: +$("input[name=date]:checked", form).value, ti: ($("input[name=time]:checked", form) || {}).value });
    const fmtTime = ([h, m]) => (h - 12) + ":" + String(m).padStart(2, "0") + " pm";
    const when = s => { const d = days[s.di]; return `${DAYS[d.getDay()]}, ${MON[d.getMonth()]} ${d.getDate()}`; };
    const renderSlots = (animate, quiet = false) => {
      tick(); // a page left open past a seating time shouldn't still offer it
      const s = state(), prev = s.ti;
      const idx = slotIdx(s.di);
      slotsEl.innerHTML = idx.map(i => {
        const t = TIMES[i], gone = passed(s.di, i), a = gone ? 0 : avail(s.di, s.party, i), full = a === 0;
        const lab = gone ? "Passed" : full ? "Bar only" : a === 1 ? "Last table" : a + " tables";
        return `<label><input type="radio" name="time" value="${i}"${full ? " disabled" : ""} aria-label="${fmtTime(t)}, ${gone ? "already passed" : full ? "fully booked, bar seats only" : lab + " left"}"><span aria-hidden="true"><span class="tm">${fmtTime(t)}</span><span class="bars">${[0, 1, 2, 3].map(b => `<i${b < a ? ` class="f" style="--b:${b}"` : ""}></i>`).join("")}</span><span class="tl">${lab}</span></span></label>`;
      }).join("");
      if (prev != null) { const p = $(`input[name=time][value="${prev}"]`, slotsEl); if (p && !p.disabled) p.checked = true; }
      if (animate && !still) restart(slotsEl, "redraw");
      const open = idx.filter(i => !passed(s.di, i) && avail(s.di, s.party, i) > 0).length;
      if (!quiet) live.textContent = `${when(s)}, ${s.party} ${s.party === 1 ? "guest" : "guests"}: ${open} of ${idx.length} times have tables.`;
      updHold();
    };
    const updHold = () => {
      const s = state();
      if (s.ti == null) { hold.hidden = true; return; }
      $(".bk-sum", hold).innerHTML = `<b>${when(s)}</b> at ${fmtTime(TIMES[s.ti])}, ${s.party} ${s.party === 1 ? "guest" : "guests"}`;
      hold.hidden = false;
    };
    form.addEventListener("change", e => {
      const n = e.target.name;
      if (n === "party" || n === "date") renderSlots(true);
      else if (n === "time") { updHold(); const s = state(); live.textContent = `${fmtTime(TIMES[s.ti])} selected. Add a name and phone to hold it.`; }
    });
    form.addEventListener("submit", e => {
      e.preventDefault();
      const s = state(); if (s.ti == null) return;
      if (!check(form, err)) return;
      const name = form.elements.name.value.trim();
      $(".tent-name", done).textContent = name;
      $(".tent-when", done).innerHTML = `${when(s)} · ${fmtTime(TIMES[s.ti])}<br>${s.party} ${s.party === 1 ? "guest" : "guests"}`;
      $(".tent-table", done).textContent = s.party <= 2 ? "Counter, facing the grill" : s.party <= 4 ? "Table 9, by the window" : "Table 14, the corner booth";
      form.hidden = true; done.hidden = false; restart(done, "show"); done.focus();
    });
    $(".bk-again", done).addEventListener("click", () => {
      form.reset(); $$("input[name=date]", datesEl)[startIdx].checked = true;
      done.hidden = true; done.classList.remove("show"); form.hidden = false; err.hidden = true;
      renderSlots(true); $("input[name=party]:checked", form).focus();
    });
    $$("input", hold).forEach(i => i.addEventListener("input", () => { i.classList.remove("bad"); i.removeAttribute("aria-invalid"); i.removeAttribute("aria-describedby"); if (!$(".bad", hold)) err.hidden = true; }));
    renderSlots(false, true); // first render at page load: nothing to announce yet
    if (shot) { const free = $$("input[name=time]:not(:disabled)", slotsEl); const pick = free.find(i => +i.value >= 5) || free[0]; if (pick) { pick.checked = true; updHold(); } }
  }

  /* ---------------- simple demo forms ---------------- */
  const demoForm = (f, errId) => {
    if (!f) return;
    const errEl = document.getElementById(errId);
    const btn = $("button[type=submit]", f);
    f.addEventListener("submit", e => {
      e.preventDefault();
      if (btn.getAttribute("aria-disabled") === "true") return;
      if (!check(f, errEl)) return;
      btn.setAttribute("aria-disabled", "true");
      const d = $(".form-done", f); d.hidden = false; d.focus();
      // focus has moved to the confirmation, so the fields can lock without stranding anyone
      $$("input,select", f).forEach(x => { x.readOnly = true; if (x.type === "radio" || x.tagName === "SELECT") x.disabled = true; });
    });
    $$("input", f).forEach(i => i.addEventListener("input", () => { i.classList.remove("bad"); i.removeAttribute("aria-invalid"); i.removeAttribute("aria-describedby"); if (!$(".bad", f)) errEl.hidden = true; }));
  };
  demoForm($(".tx-form"), "tx-err");
  demoForm($(".gift-form"), "gift-err");

  /* gift card preview follows the form */
  const gf = $(".gift-form");
  if (gf) {
    const n = $(".gc-n"), to = $(".gc-name"), fr = $(".gc-fname"), msg = $(".gc-msg");
    gf.addEventListener("change", e => { if (e.target.name === "amt") { n.textContent = e.target.value; if (!still) restart(n, "tick"); } });
    // the sample note shows only until someone starts filling the card in
    let touched = false;
    const txt = () => { to.textContent = gf.elements.to.value.trim() || "someone hungry"; fr.textContent = gf.elements.from.value.trim() || "a friend"; msg.textContent = gf.elements.msg.value.trim() || (touched ? "" : "Happy birthday. Order the peppers."); };
    gf.addEventListener("input", () => { touched = true; txt(); });
  }

  /* today's hours */
  const tr = $(`.hours tr[data-d="${new Date().getDay()}"]`);
  if (tr) { tr.classList.add("today"); $("th", tr).setAttribute("aria-label", $("th", tr).textContent + ", today"); }

  /* design notes */
  const notesBtn = $(".notes-toggle");
  const syncNotes = on => { notesBtn.textContent = on ? "Hide design notes" : "Show design notes"; };
  notesBtn.addEventListener("click", () => syncNotes(document.body.classList.toggle("show-notes")));
  syncNotes(document.body.classList.contains("show-notes"));
})();
