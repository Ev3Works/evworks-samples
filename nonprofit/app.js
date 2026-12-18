/* Almond House sample site. Vanilla JS, no libraries.
   1. hero load sequence (CSS, triggered here)
   2. the growing almond branch, tied to scroll through "How it grew"
   3. events filter with FLIP layout transitions
   4. giving widget with drawn illustrations and a demo checkout
   5. newsletter + contact demo forms
   ?shot and prefers-reduced-motion get finished, static states. */
(() => {
  "use strict";
  const root = document.documentElement;
  root.classList.remove("no-js"); root.classList.add("js");
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const q = location.search;
  const shot = /[?&]shot\b/.test(q);
  const rmq = matchMedia("(prefers-reduced-motion: reduce)");
  let still = shot || rmq.matches;
  if (shot) root.classList.add("shot");
  if (still) root.classList.add("rm");
  if (/[?&]notes\b/.test(q)) document.body.classList.add("show-notes");
  const EASE = "cubic-bezier(.2,.7,.1,1)";
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const canAnimate = () => !still && typeof Element.prototype.animate === "function";
  const money = n => "$" + (Math.round(n * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });

  /* ---------------- nav ---------------- */
  const nav = $(".nav"), burger = $(".burger");
  const onScrollNav = () => nav.classList.toggle("solid", scrollY > 8);
  addEventListener("scroll", onScrollNav, { passive: true }); onScrollNav();
  const setMenu = open => {
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", open);
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.style.overflow = open ? "hidden" : "";
    ["main", ".foot", ".sample-bar", ".skip"].forEach(s => { const e = $(s); if (e) e.inert = open; });
    if (open) $("#menu a").focus();
  };
  burger.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  $$(".links a").forEach(a => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); burger.focus(); } });
  addEventListener("resize", () => { if (innerWidth > 1100 && nav.classList.contains("open")) setMenu(false); });
  if (/[?&]menu\b/.test(q)) setMenu(true);
  if ("IntersectionObserver" in window) {
    const map = new Map($$(".links a[href^='#']").map(a => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver(es => es.forEach(e => {
      const a = map.get(e.target.id); if (!a) return;
      if (e.isIntersecting) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
    }), { rootMargin: "-45% 0px -50% 0px" });
    map.forEach((a, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------------- 1. hero ---------------- */
  const hero = $(".hero");
  if (still) hero.classList.add("in");
  else {
    const img = $(".hero-photo img");
    let fired = false;
    const go = () => { if (fired) return; fired = true; requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add("in"))); };
    const ready = img.decode ? img.decode().catch(() => {}) : Promise.resolve();
    Promise.race([Promise.all([ready, document.fonts ? document.fonts.ready : 0]), new Promise(r => setTimeout(r, 700))]).then(go);
  }

  /* ---------------- 2. growing almond branch ---------------- */
  const vineWrap = $(".vine-wrap"), vine = $(".vine");
  const msItems = $$(".ms");
  const phoneQ = matchMedia("(max-width: 700px)");
  let V = null, cur = 0, target = 0, raf = 0, vineVisible = false, lastT = 0, built = "";

  const buildVine = () => {
    const W = vineWrap.clientWidth, H = vineWrap.clientHeight;
    if (!W || !H) return;
    vine.setAttribute("viewBox", `0 0 ${W} ${H}`);
    vine.textContent = "";
    const phone = phoneQ.matches;
    const cx = phone ? 18 : W / 2, amp = phone ? 7 : 34;
    // one node per milestone, level with the middle of its year
    const nodes = msItems.map((ms, i) => {
      const yr = $(".yr", ms);
      const side = phone ? 1 : (i % 2 ? 1 : -1); // which side the text sits on
      return { ms, side, x: cx - side * amp, y: yr.offsetTop + yr.offsetHeight * 0.5 };
    });
    const pts = [{ x: cx + amp * 0.5, y: Math.max(0, nodes[0].y - 160) }, ...nodes];
    const last = nodes[nodes.length - 1];
    const end = { x: phone ? cx + 2 : cx, y: last.y + (phone ? 70 : 96) };
    let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    // between milestones the branch leans the other way, so it meanders instead of hanging straight
    const f = v => v.toFixed(1);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dy = b.y - a.y;
      const mx = cx + (cx - (a.x + b.x) / 2) * 1.6 + (phone ? 0 : (i % 2 ? 10 : -10)), my = a.y + dy * 0.5;
      d += ` C${f(a.x)} ${f(a.y + dy * 0.22)} ${f(mx)} ${f(my - dy * 0.2)} ${f(mx)} ${f(my)}`;
      d += ` C${f(mx)} ${f(my + dy * 0.2)} ${f(b.x)} ${f(b.y - dy * 0.22)} ${f(b.x)} ${f(b.y)}`;
    }
    d += ` C${f(last.x)} ${f(last.y + (end.y - last.y) * 0.5)} ${f(end.x)} ${f(end.y - (end.y - last.y) * 0.4)} ${f(end.x)} ${f(end.y)}`;
    const stem = el("path", { class: "stem", d }, vine);
    const total = stem.getTotalLength();
    // y -> length lookup (the stem only ever travels downward)
    const lut = [];
    for (let l = 0; l <= total; l += 5) lut.push([stem.getPointAtLength(l).y, l]);
    lut.push([stem.getPointAtLength(total).y, total]);
    const lenAtY = y => {
      if (y <= lut[0][0]) return 0;
      let lo = 0, hi = lut.length - 1;
      if (y >= lut[hi][0]) return total;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (lut[m][0] < y) lo = m; else hi = m; }
      const [y0, l0] = lut[lo], [y1, l1] = lut[hi];
      return l0 + (l1 - l0) * ((y - y0) / ((y1 - y0) || 1));
    };
    const parts = [];
    const sprout = (x, y, rot, scale, sym, at, ms) => {
      const g = el("g", { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot}) scale(${scale})` }, vine);
      const u = sym === "leaf" ? el("use", { class: "grow", href: "#leaf", x: 0, y: -8, width: 40, height: 16 }, g)
                               : el("use", { class: "grow", href: "#blossom", x: -12, y: -12, width: 24, height: 24 }, g);
      parts.push({ node: u, at, ms });
    };
    const s = phone ? 0.8 : (W < 1200 ? 1.25 : 1.6);
    nodes.forEach((n, i) => {
      const at = lenAtY(n.y);
      // a leaf reaching toward the text, a smaller one the other way, and a flower every other year
      sprout(n.x, n.y, n.side < 0 ? 205 : (phone ? -62 : -25), s * 1.2, "leaf", at, n.ms);
      sprout(n.x, n.y + 4, n.side < 0 ? 40 : 140, s * 0.75, "leaf", at + 8);
      if (i % 2 === 0 && i < nodes.length - 1) sprout(n.x - n.side * 14 * s, n.y - 16 * s, 0, s * 0.95, "blossom", at + 4);
    });
    // a small twig and leaf between each pair of milestones
    for (let i = 0; i < nodes.length - 1; i++) {
      const at = lenAtY((nodes[i].y + nodes[i + 1].y) / 2), p = stem.getPointAtLength(at);
      const dir = phone ? -1 : (p.x > cx ? 1 : -1), len = phone ? 10 : (W < 1200 ? 24 : 34);
      const tw = el("path", { class: "stem thin twig", pathLength: 1, d: `M${p.x.toFixed(1)} ${p.y.toFixed(1)} q${dir * len * 0.5} ${-len * 0.2} ${dir * len} ${-len * 0.75}` }, vine);
      parts.push({ node: tw, at, twig: true });
      sprout(p.x + dir * len, p.y - len * 0.75, dir > 0 ? -50 : 230, s * 0.7, "leaf", at + 8);
      if (!phone && i % 2) sprout(p.x + dir * len, p.y - len * 0.75, 0, s * 0.6, "blossom", at + 14);
    }
    // the end of the branch flowers
    const tip = stem.getPointAtLength(total);
    sprout(tip.x - 2, tip.y - 6, -140, s * 0.95, "leaf", total - 14);
    sprout(tip.x + 4, tip.y - 2, -30, s * 0.8, "leaf", total - 10);
    sprout(tip.x, tip.y, 0, s * 1.7, "blossom", total - 4);
    V = { stem, total, lenAtY, parts, nodes };
    stem.style.strokeDasharray = total;
    parts.forEach(p => { if (p.twig) p.node.style.strokeDasharray = 1; });
  };

  const paintVine = () => {
    if (!V) return;
    V.stem.style.strokeDashoffset = V.total - cur;
    V.parts.forEach(p => {
      const open = cur >= p.at - 1;
      if (p.twig) p.node.style.strokeDashoffset = open ? 0 : 1;
      else p.node.classList.toggle("open", open);
      if (p.ms) p.ms.classList.toggle("reached", open);
    });
  };
  const measure = () => {
    if (!V) return;
    const top = vineWrap.getBoundingClientRect().top;
    target = clamp(V.lenAtY(innerHeight * 0.62 - top), 0, V.total);
  };
  // frame-rate independent easing: the same 0.16-per-frame feel at 60, 120 or 144 Hz
  const tick = now => {
    raf = 0;
    const dt = Math.min(64, lastT ? now - lastT : 16.7); lastT = now;
    const diff = target - cur, k = 1 - Math.pow(1 - 0.16, dt / 16.7);
    cur = Math.abs(diff) < 0.6 ? target : cur + diff * k;
    paintVine();
    if (cur !== target && vineVisible && !document.hidden) raf = requestAnimationFrame(tick); else lastT = 0;
  };
  const kick = () => {
    if (!vineVisible || document.hidden) return;
    measure(); if (!raf) raf = requestAnimationFrame(tick);
  };
  const setupVine = force => {
    // rebuild only when the layout actually changed (fonts, load and resize can all ask)
    const key = vineWrap.clientWidth + "x" + vineWrap.clientHeight;
    if (!force && V && key === built) return;
    built = key;
    buildVine();
    if (!V) return;
    vineWrap.classList.add("vine-ready");
    if (still) { cur = target = V.total; paintVine(); return; }
    measure(); cur = target; paintVine();
  };
  if (vineWrap && "SVGPathElement" in window) {
    setupVine();
    if (document.fonts) document.fonts.ready.then(() => setupVine());
    addEventListener("load", () => setupVine());
    let rt = 0;
    if ("ResizeObserver" in window) new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => setupVine(), 120); }).observe(vineWrap);
    if (!still) {
      addEventListener("scroll", kick, { passive: true });
      document.addEventListener("visibilitychange", kick);
      if ("IntersectionObserver" in window) new IntersectionObserver(es => { vineVisible = es[0].isIntersecting; kick(); }, { rootMargin: "200px 0px" }).observe(vineWrap);
      else { vineVisible = true; kick(); }
    }
  }
  rmq.addEventListener && rmq.addEventListener("change", e => { if (e.matches && !still) { still = true; root.classList.add("rm"); hero.classList.add("in"); if (V) { cur = target = V.total; paintVine(); } } });

  /* ---------------- 3. events filter (FLIP) ---------------- */
  const grid = $(".ev-grid"), cards = $$(".ev"), fbtns = $$(".filters button"), evStatus = $("#evStatus");
  const NAMES = { all: "", gathering: "gathering", study: "Bible study", mentorship: "mentorship", retreat: "retreat" };
  let filterNow = "all", expanded = false;
  const more = $("#evMore");
  const show = c => filterNow === "all" || c.dataset.type === filterNow;
  const vis = c => c.getClientRects().length > 0 && !c.classList.contains("leaving");
  // phones see six dates, then a "More dates" button
  const applyMore = () => {
    const list = cards.filter(show), clip = phoneQ.matches && !expanded && list.length > 6;
    cards.forEach(c => c.classList.toggle("extra", clip && list.indexOf(c) >= 6));
    grid.classList.toggle("clip", clip);
    more.hidden = !clip;
  };
  // finish anything mid-flight, without letting a stale onfinish touch the new state
  const settle = () => {
    [grid, ...cards].forEach(c => c.getAnimations && c.getAnimations().forEach(an => { an.onfinish = null; an.finish(); an.cancel(); }));
    cards.forEach(c => { if (c.classList.contains("leaving")) { c.classList.remove("leaving"); c.style.left = c.style.top = c.style.width = ""; c.hidden = !show(c); } });
    clearTimeout(settle.t); grid.classList.remove("moving");
  };
  const setFilter = (f, instant) => {
    if (f === filterNow && !instant) return;
    settle();
    const g = grid.getBoundingClientRect();
    const before = cards.filter(vis), first = new Map(before.map(c => [c, c.getBoundingClientRect()]));
    filterNow = f;
    fbtns.forEach(b => b.setAttribute("aria-pressed", b.dataset.f === f));
    const n = cards.filter(show).length;
    evStatus.textContent = f === "all" ? `Showing all ${n} events.` : `Showing ${n} ${NAMES[f]} event${n === 1 ? "" : "s"}.`;
    cards.forEach(c => { c.hidden = !show(c); });
    applyMore();
    if (instant || !canAnimate()) return;
    const after = new Set(cards.filter(vis));
    const h1 = grid.getBoundingClientRect().height;
    const leaving = before.filter(c => !after.has(c)), staying = before.filter(c => after.has(c)), entering = [...after].filter(c => !first.has(c));
    leaving.forEach(c => { const r = first.get(c); c.hidden = false; c.classList.add("leaving"); c.style.left = (r.left - g.left) + "px"; c.style.top = (r.top - g.top) + "px"; c.style.width = r.width + "px"; });
    // leavers fade first (150 ms); the rest start moving at 120 ms. Only a shrinking grid is
    // clipped and eased down; a growing one takes its new height at once so nothing is cut off.
    if (h1 < g.height - 1) {
      grid.classList.add("moving");
      settle.t = setTimeout(() => grid.classList.remove("moving"), 720);
      grid.animate([{ height: g.height + "px" }, { height: h1 + "px" }], { duration: 560, delay: 120, easing: EASE, fill: "backwards" });
    }
    staying.forEach(c => {
      const a = first.get(c), b = c.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if (dx || dy) c.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 560, delay: 120, easing: EASE, fill: "backwards" });
    });
    leaving.forEach(c => {
      const an = c.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.97)" }], { duration: 150, easing: "ease-in", fill: "forwards" });
      an.onfinish = () => { an.onfinish = null; c.classList.remove("leaving"); c.style.left = c.style.top = c.style.width = ""; c.hidden = !show(c); an.cancel(); };
    });
    // one shared delay, no stagger
    entering.forEach(c => c.animate([{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 460, delay: 180, easing: EASE, fill: "backwards" }));
  };
  more.addEventListener("click", () => {
    const next = cards.filter(show)[6];
    expanded = true; applyMore();
    if (next) $(".seat", next).focus();
  });
  phoneQ.addEventListener && phoneQ.addEventListener("change", applyMore);
  applyMore();
  fbtns.forEach(b => b.addEventListener("click", () => setFilter(b.dataset.f)));
  $$(".see").forEach(a => a.addEventListener("click", () => setFilter(a.dataset.filter, true)));
  // save-a-seat (marks the card on this page only)
  $$(".seat").forEach(b => b.addEventListener("click", () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", on);
  }));

  /* ---------------- 4. giving widget ---------------- */
  const TIERS = {
    once: [
      [25, "mugs", "puts supper and coffee on the Tuesday Table for four women, with childcare in the next room."],
      [40, "journal", "provides a mentorship journal and a year of small-group materials for one woman."],
      [100, "blocks", "keeps the childcare team staffed through a six-week Thursday study, so one mom can actually sit down."],
      [250, "cabin", "is one retreat scholarship: a bed at the farm, five meals and a ride out to Leiper's Fork."]
    ],
    monthly: [
      [10, "books", "keeps one woman's circle in books and coffee all year."],
      [25, "chairs", "covers a full nine-month mentorship pairing, from the first coffee to the send-off supper."],
      [50, "circle", "underwrites a whole circle of eight women for a year: books, childcare and a host stipend."],
      [100, "house", "keeps the House open one evening a week, all year."]
    ]
  };
  const pick = $("#givePick"), check = $("#giveCheck"), done = $("#giveDone");
  const amtInputs = $$("input[name=amt]", pick), other = $("#otherAmt"), otherWrap = $(".other", pick);
  const sentence = $("#gSentence"), yearEl = $("#gYear"), goBtn = $("#toCheckout"), gErr = $("#gErr");
  const ill = $(".g-ill");
  // every drawable stroke measures 1, so one dash rule draws them all
  $$("g > *:not(.acc)", ill).forEach(s => { s.setAttribute("pathLength", 1); s.style.strokeDasharray = 1; });
  let shownIll = "", primed = !("IntersectionObserver" in window);
  const freqNow = () => $("input[name=freq]:checked", pick).value;
  // "Other" accepts 40, $40, 1,000 or 40.50. Anything else (1e3, 4.0.1, -5) counts as no amount.
  const amountNow = () => {
    const raw = other.value.trim().replace(/^\$/, "").replace(/,/g, "");
    if (raw) return /^\d{1,6}(\.\d{0,2})?$/.test(raw) ? Math.round(parseFloat(raw) * 100) / 100 : 0;
    const c = $("input[name=amt]:checked", pick); return c ? +c.value : 0;
  };
  const describe = (freq, a) => {
    const t = TIERS[freq];
    if (freq === "once") {
      if (a >= 500) { const n = Math.floor(a / 250); return ["cabin", `sends ${n} women on a retreat weekend, bed, meals and the ride all covered.`]; }
      if (a < 25) return ["mugs", "helps put supper on a Tuesday Table, one bowl of soup at a time."];
    } else {
      if (a >= 200) { const n = Math.floor(a * 12 / 300); return ["chairs", `pays for ${n} full mentorship pairings over a year.`]; }
      if (a < 10) return ["books", `adds up to ${money(a * 12)} a year toward books and coffee for the circles.`];
    }
    let tier = t[0]; t.forEach(x => { if (a >= x[0]) tier = x; });
    const extra = a > tier[0] ? " Anything above that goes where it's needed most." : "";
    return [tier[1], tier[2] + extra];
  };
  const drawIll = name => {
    $$("g", ill).forEach(g => g.classList.toggle("on", g.dataset.ill === name));
    if (name === shownIll) return; shownIll = name;
    const g = $(`g[data-ill="${name}"]`, ill);
    if (!canAnimate() || !primed) return;
    $$(":scope > *:not(.acc)", g).forEach((s, i) => s.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 620, delay: i * 55, easing: EASE, fill: "backwards" }));
    $$(".acc", g).forEach(s => s.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 380, easing: "ease-out", fill: "backwards" }));
  };
  // one polite live region, written only once the visitor pauses
  const gLive = $("#gLive");
  const announce = () => { clearTimeout(announce.t); announce.t = setTimeout(() => { gLive.textContent = sentence.textContent + (yearEl.textContent ? " " + yearEl.textContent : ""); }, 700); };
  const update = (animateText = true) => {
    const freq = freqNow(), a = amountNow();
    otherWrap.classList.toggle("on", !!other.value.trim());
    const ok = a >= 5;
    gErr.hidden = true; other.removeAttribute("aria-invalid"); other.removeAttribute("aria-describedby");
    if (!ok) {
      $$("g", ill).forEach(g => g.classList.remove("on")); shownIll = "";
      sentence.innerHTML = other.value.trim() ? "Enter a dollar amount of $5 or more, like 40 or 40.50." : "Pick an amount to see where it goes.";
      yearEl.textContent = "";
      goBtn.firstChild.nodeValue = "Give";
      if (animateText) announce();
      return;
    }
    const [name, text] = describe(freq, a);
    drawIll(name);
    sentence.innerHTML = `<b>${money(a)}${freq === "monthly" ? " a month" : ""}</b> ${text}`;
    yearEl.textContent = freq === "monthly" ? `That's ${money(a * 12)} over a year.` : "";
    goBtn.firstChild.nodeValue = `Give ${money(a)}${freq === "monthly" ? " monthly" : ""}`;
    if (animateText) announce();
    if (animateText && canAnimate()) sentence.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 260, easing: EASE });
  };
  // frequency swaps the preset amounts but keeps your position in the row
  $$("input[name=freq]", pick).forEach(r => r.addEventListener("change", () => {
    const vals = TIERS[freqNow()].map(t => t[0]);
    amtInputs.forEach((inp, i) => { inp.value = vals[i]; inp.nextElementSibling.textContent = "$" + vals[i]; });
    update();
  }));
  amtInputs.forEach(r => r.addEventListener("change", () => { other.value = ""; update(); }));
  other.addEventListener("input", () => {
    if (other.value.trim()) amtInputs.forEach(r => { r.checked = false; });
    else amtInputs[1].checked = true;
    clearTimeout(update.t); update.t = setTimeout(update, 160);
  });
  pick.addEventListener("submit", e => e.preventDefault());
  goBtn.addEventListener("click", () => {
    const a = amountNow();
    if (a < 5) { gErr.hidden = false; other.setAttribute("aria-invalid", "true"); other.setAttribute("aria-describedby", "gErr"); other.focus(); return; }
    const freq = freqNow();
    $("#sumAmt").textContent = money(a);
    $("#sumFreq").textContent = freq === "monthly" ? "Monthly" : "One time";
    $("#feeAmt").textContent = money(Math.round((a * 0.029 + 0.3) * 100) / 100);
    $("#ckGo").textContent = `Complete demo gift of ${money(a)}${freq === "monthly" ? " a month" : ""}`;
    pick.hidden = true; check.hidden = false; $("h3", check).focus();
  });
  $("#ckBack").addEventListener("click", () => { check.hidden = true; pick.hidden = false; goBtn.focus(); });
  check.addEventListener("submit", e => {
    e.preventDefault();
    const em = $("input[name=email]", check), bad = !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim());
    em.classList.toggle("bad", bad); em.setAttribute("aria-invalid", bad); $("#ckErr").hidden = !bad;
    if (bad) em.setAttribute("aria-describedby", "ckErr"); else em.removeAttribute("aria-describedby");
    if (bad) { em.focus(); return; }
    const a = amountNow(), freq = freqNow();
    $("#doneTxt").textContent = `This is a sample site, so your ${money(a)}${freq === "monthly" ? " monthly" : ""} gift wasn't charged. On a live site, a receipt would be on its way to ${em.value.trim()}.`;
    check.hidden = true; done.hidden = false;
    done.classList.remove("play"); void done.offsetWidth; if (!still) done.classList.add("play");
    done.focus();
  });
  $("input[name=email]", check).addEventListener("input", e => { e.target.classList.remove("bad"); e.target.removeAttribute("aria-invalid"); e.target.removeAttribute("aria-describedby"); $("#ckErr").hidden = true; });
  $("#doneAgain").addEventListener("click", () => { done.hidden = true; pick.hidden = false; goBtn.focus(); });
  update(false);
  if (!still && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); primed = true; shownIll = ""; const on = $("g.on", ill); if (on) drawIll(on.dataset.ill); } }, { threshold: 0.45 });
    io.observe(ill);
  }

  /* ---------------- 5. forms ---------------- */
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  // newsletter
  const nl = $("#nl"), nlDone = $(".nl-done", nl);
  nl.addEventListener("submit", e => {
    e.preventDefault();
    const em = $("input", nl), bad = !emailOk(em.value);
    em.classList.toggle("bad", bad); em.setAttribute("aria-invalid", bad); $("#nlErr").hidden = !bad;
    if (bad) em.setAttribute("aria-describedby", "nlErr"); else em.removeAttribute("aria-describedby");
    if (bad) { em.focus(); return; }
    nl.classList.add("done"); nlDone.hidden = false;
    if (!still) nlDone.classList.add("play");
    nlDone.focus();
  });
  $("input", nl).addEventListener("input", e => { e.target.classList.remove("bad"); e.target.removeAttribute("aria-invalid"); e.target.removeAttribute("aria-describedby"); $("#nlErr").hidden = true; });

  // contact
  const ct = $("#ctForm"), topic = $("#ctTopic");
  $$("[data-topic]").forEach(a => a.addEventListener("click", () => { topic.value = a.dataset.topic; }));
  ct.addEventListener("submit", e => {
    e.preventDefault();
    let first = null;
    $$("input[required]", ct).forEach(i => {
      const bad = !i.value.trim() || (i.type === "email" && !emailOk(i.value));
      i.classList.toggle("bad", bad); i.setAttribute("aria-invalid", bad);
      if (bad) i.setAttribute("aria-describedby", "ctErr"); else i.removeAttribute("aria-describedby");
      if (bad && !first) first = i;
    });
    $("#ctErr").hidden = !first;
    if (first) { first.focus(); return; }
    ct.classList.add("done"); const d = $(".ct-done", ct); d.hidden = false; d.focus();
  });
  $$("input", ct).forEach(i => i.addEventListener("input", () => {
    i.classList.remove("bad"); i.removeAttribute("aria-invalid"); i.removeAttribute("aria-describedby");
    if (!$("[aria-invalid=true]", ct)) $("#ctErr").hidden = true;
  }));

  /* ---------------- design notes ---------------- */
  const notesBtn = $(".notes-toggle");
  const syncNotes = on => { notesBtn.setAttribute("aria-pressed", on); notesBtn.textContent = on ? "Hide design notes" : "Show design notes"; };
  notesBtn.addEventListener("click", () => { syncNotes(document.body.classList.toggle("show-notes")); setTimeout(() => setupVine(true), 50); });
  syncNotes(document.body.classList.contains("show-notes"));
})();
