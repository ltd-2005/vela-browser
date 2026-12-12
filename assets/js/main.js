/* Vela landing page interactions.
   Libraries: GSAP + ScrollTrigger (scroll choreography), Lenis (smooth ease-out scrolling).
   Every effect is skipped or flattened when the visitor prefers reduced motion. */
(() => {
  "use strict";

  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const phone = window.matchMedia("(max-width: 767px)").matches;
  const hasGsap = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";
  root.classList.remove("no-js");
  root.classList.add(reduced || !hasGsap ? "reduced" : "js");

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  };

  /* ---------------- Theme ---------------- */
  const savedTheme = store.get("vela-theme");
  if (savedTheme === "dark" || savedTheme === "light") root.dataset.theme = savedTheme;
  const themeBtn = $("[data-theme-toggle]");
  const syncThemeLabel = () => themeBtn && themeBtn.setAttribute("aria-label", root.dataset.theme === "dark" ? "Switch to day theme" : "Switch to night theme");
  syncThemeLabel();
  themeBtn && themeBtn.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    store.set("vela-theme", root.dataset.theme);
    syncThemeLabel();
  });

  /* ---------------- Text splitting ---------------- */
  function splitWords(el) {
    if (el.dataset.splitDone) return $$(".w > span", el);
    const walk = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            const w = document.createElement("span"); w.className = "w";
            const inner = document.createElement("span"); inner.textContent = part;
            w.appendChild(inner); frag.appendChild(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1) walk(child);
      });
    };
    walk(el);
    el.dataset.splitDone = "1";
    return $$(".w > span", el);
  }


  /* ---------------- Image loading: near screens first, then the rest nearest-first ---------------- */
  const allImgs = $$("img[loading=lazy]");
  const markIn = (img) => img.classList.add("is-in");
  $$("img").forEach((img) => { if (img.complete && img.naturalWidth) markIn(img); else img.addEventListener("load", () => markIn(img), { once: true }); });
  setTimeout(() => $$("img").forEach(markIn), 6000); // never leave an image hidden
  const warm = (img) => {
    if (img.dataset.warm) return Promise.resolve();
    img.dataset.warm = "1"; img.loading = "eager";
    return (img.decode ? img.decode() : Promise.resolve()).catch(() => {});
  };
  if ("IntersectionObserver" in window) {
    const near = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { warm(e.target); near.unobserve(e.target); } }), { rootMargin: "200% 200% 200% 200%" });
    allImgs.forEach((img) => near.observe(img));
  }
  const saver = navigator.connection && (navigator.connection.saveData || /(^|-)2g$/.test(navigator.connection.effectiveType || ""));
  const backfill = () => {
    if (saver) return;
    const queue = allImgs.filter((i) => !i.dataset.warm);
    let active = 0;
    const pump = () => {
      while (active < 3 && queue.length) {
        const y = window.scrollY + window.innerHeight / 2;
        queue.sort((a, b) => Math.abs(a.getBoundingClientRect().top + window.scrollY - y) - Math.abs(b.getBoundingClientRect().top + window.scrollY - y));
        const img = queue.shift();
        if (img.dataset.warm) continue;
        active++; warm(img).then(() => { active--; pump(); });
      }
    };
    pump();
  };
  if (document.readyState === "complete") setTimeout(backfill, 300); else window.addEventListener("load", () => setTimeout(backfill, 300), { once: true });

  /* ---------------- Mobile menu ---------------- */
  const burger = $("[data-burger]");
  const mMenu = $("[data-mobile-menu]");
  if (burger && mMenu) {
    burger.addEventListener("click", () => {
      const open = burger.getAttribute("aria-expanded") !== "true";
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      mMenu.classList.toggle("is-open", open);
    });
    $$("a", mMenu).forEach((a) => a.addEventListener("click", () => { burger.setAttribute("aria-expanded", "false"); mMenu.classList.remove("is-open"); }));
  }

  /* ---------------- Smooth scrolling ---------------- */
  let lenis = null;
  if (!reduced && finePointer && hasGsap && typeof window.Lenis !== "undefined") {
    lenis = new Lenis({ duration: 1.25, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  /* ---------------- Custom scrollbar: always visible, takes no layout space ---------------- */
  (function customScrollbar() {
    const root = document.documentElement;
    const bar = document.createElement("div");
    bar.className = "vscroll";
    bar.setAttribute("aria-hidden", "true");
    bar.innerHTML = '<div class="vscroll__thumb"></div>';
    root.appendChild(bar);
    root.classList.add("has-vscroll");
    const thumb = bar.firstChild;
    let max = 0, travel = 0, raf = 0, dragging = false, grab = 0;
    const measure = () => {
      if (!bar.isConnected) root.appendChild(bar);
      const vh = window.innerHeight, total = Math.max(root.scrollHeight, document.body.scrollHeight);
      max = Math.max(0, total - vh);
      const th = Math.max(44, Math.round(vh * (vh / total)));
      thumb.style.height = th + "px";
      travel = Math.max(0, vh - th);
      bar.classList.toggle("is-idle", max <= 0);
      place();
    };
    const place = () => {
      const y = window.scrollY || root.scrollTop;
      const p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      thumb.style.transform = "translate3d(0," + (p * travel).toFixed(1) + "px,0)";
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; measure(); }); };
    const jump = (y) => { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); };
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", queue);
    window.addEventListener("load", queue);
    if (window.ResizeObserver) { const ro = new ResizeObserver(queue); ro.observe(document.body); ro.observe(root); }
    thumb.addEventListener("pointerdown", (e) => {
      dragging = true; grab = e.clientY - thumb.getBoundingClientRect().top;
      thumb.setPointerCapture(e.pointerId); bar.classList.add("is-drag"); e.preventDefault();
    });
    thumb.addEventListener("pointermove", (e) => {
      if (!dragging || !travel) return;
      jump(((e.clientY - grab) / travel) * max);
    });
    const end = (e) => { if (!dragging) return; dragging = false; bar.classList.remove("is-drag"); try { thumb.releasePointerCapture(e.pointerId); } catch (_) {} };
    thumb.addEventListener("pointerup", end);
    thumb.addEventListener("pointercancel", end);
    bar.addEventListener("pointerdown", (e) => {
      if (e.target !== bar || !travel) return;
      jump(((e.clientY - thumb.offsetHeight / 2) / travel) * max);
    });
    measure();
  })();
  if (hasGsap) { ScrollTrigger.config({ ignoreMobileResize: true }); gsap.config({ force3D: true }); }
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length < 2) return;
      const target = $(id);
      if (!target) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { offset: id === "#top" ? 0 : -90, duration: 1.6 });
      else target.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    });
  });

  /* ---------------- Hero: typed URL + Ari demo ---------------- */
  const urlEl = $("[data-typed-url]");
  const URL_TEXT = "fieldnotes.travel/lofoten-in-winter";
  function typeUrl() {
    if (!urlEl) return;
    if (reduced) { urlEl.textContent = URL_TEXT; return; }
    let i = 0;
    const tick = () => { urlEl.textContent = URL_TEXT.slice(0, ++i); if (i < URL_TEXT.length) setTimeout(tick, 28 + Math.random() * 40); };
    tick();
  }

  const ANSWERS = [
    { q: "Summarize this page", a: 'Late February is the sweet spot: the light is back and the crowds aren\'t. Ferries leave Bodø twice a day, Reine cabins sell out by January, and the aurora window closes mid-March.<span class="cite">¶2</span>' },
    { q: "Compare my open tabs", a: 'Of your four cabin tabs, the Reine rorbu is the best value: €148 a night, sea-facing, free cancellation until 10 Feb. Svolvær is closer to the ferry but €61 more.<span class="cite">4 tabs</span>' },
    { q: "Book the 7:40 ferry", a: 'I filled in Bodø to Moskenes, 21 Feb, 07:40, one adult and a car. Nothing is sent until you confirm.<br><span class="ari__confirm">Review and confirm</span>' }
  ];
  const log = $("[data-ari-log]");
  const ariState = $("[data-ari-state]");
  const chips = $$(".chip[data-ask]");
  let busy = false;
  function trimLog() { while (log.children.length > 3) log.removeChild(log.firstElementChild); }
  function ask(idx) {
    if (busy || !log) return;
    busy = true; chips.forEach((c) => (c.disabled = true));
    const item = ANSWERS[idx];
    const me = document.createElement("p"); me.className = "ari__msg ari__msg--me"; me.textContent = item.q;
    log.appendChild(me); trimLog();
    if (hasGsap && !reduced) gsap.from(me, { y: 16, opacity: 0, duration: .5, ease: "power3.out" });
    ariState.textContent = "Reading"; ariState.classList.add("is-thinking");
    const sk = document.createElement("div"); sk.className = "skeleton"; sk.innerHTML = "<i></i><i></i><i></i>";
    setTimeout(() => { log.appendChild(sk); trimLog(); }, 220);
    setTimeout(() => {
      sk.remove();
      const msg = document.createElement("p"); msg.className = "ari__msg ari__msg--ari";
      log.appendChild(msg); trimLog();
      const tmp = document.createElement("div"); tmp.innerHTML = item.a;
      const plain = tmp.textContent;
      if (reduced) { msg.innerHTML = item.a; finish(); return; }
      let i = 0;
      const step = () => {
        i += 3;
        msg.textContent = plain.slice(0, i);
        if (i < plain.length) requestAnimationFrame(step); else { msg.innerHTML = item.a; finish(); }
      };
      step();
    }, reduced ? 50 : 1100);
    function finish() {
      ariState.textContent = "On device"; ariState.classList.remove("is-thinking");
      busy = false; chips.forEach((c) => (c.disabled = false));
    }
  }
  chips.forEach((c) => c.addEventListener("click", () => { stopDemo(); ask(+c.dataset.ask); }));

  /* ---- Live loop inside the hero window: type, read, answer, book, repeat ---- */
  const typedEl = $("[data-ari-typed]");
  const sendBtn = $(".ari__send");
  const mark = $("[data-ari-mark]");
  const heroEl = $("[data-hero]");
  let demoRun = 0, heroVisible = true;
  if (heroEl && "IntersectionObserver" in window) new IntersectionObserver((e) => { heroVisible = e[0].isIntersecting; }).observe(heroEl);
  function stopDemo() {
    demoRun++;
    if (typedEl) typedEl.textContent = "";
    if (mark) mark.classList.remove("is-read");
  }
  const el = (cls, html) => { const n = document.createElement("p"); n.className = cls; if (html) n.innerHTML = html; return n; };
  const BOOK_STEPS = ["Found the route", "Filled in 4 fields", "Waiting for you"];
  const STEPS_HTML = `<span class="steps">${BOOK_STEPS.map((t) => `<span class="step">${t}</span>`).join("")}</span><span class="ari__confirm">Review and confirm</span>`;
  const ANS1 = 'Late February: the light is back and the crowds aren\'t. Ferries run twice a day from Bodø.<span class="cite">¶2</span>';
  function demoFinalState() {
    if (!log) return;
    log.replaceChildren(
      el("ari__msg ari__msg--me", "When is the best week to go?"),
      el("ari__msg ari__msg--ari", ANS1),
      el("ari__msg ari__msg--me", "Book the 7:40 ferry"),
      el("ari__msg ari__msg--ari", `Booked. Nothing left your device until you pressed confirm.<br><span class="ari__confirm is-pressed">Booked</span>`)
    );
    if (mark) mark.classList.add("is-read");
  }
  async function demoLoop() {
    if (!log || !typedEl) return;
    const token = ++demoRun;
    const wait = async (ms) => {
      await new Promise((r) => setTimeout(r, ms));
      while (!heroVisible && token === demoRun) await new Promise((r) => setTimeout(r, 250));
      if (token !== demoRun) throw 0;
    };
    const typeIn = async (text) => {
      for (let i = 1; i <= text.length; i++) { typedEl.textContent = text.slice(0, i); await wait(34 + Math.random() * 38); }
      await wait(420);
      sendBtn.classList.add("is-press"); await wait(140); sendBtn.classList.remove("is-press");
      typedEl.textContent = "";
    };
    const say = (node) => { log.appendChild(node); gsap.from(node, { y: 14, opacity: 0, duration: .45, ease: "power3.out" }); return node; };
    const stream = async (node, html) => {
      const tmp = document.createElement("div"); tmp.innerHTML = html;
      const plain = tmp.textContent;
      for (let i = 0; i < plain.length; i += 2) { node.textContent = plain.slice(0, i + 2); await wait(16); }
      node.innerHTML = html;
    };
    const thinking = (on) => { ariState.textContent = on ? "Reading" : "On device"; ariState.classList.toggle("is-thinking", on); };
    try {
      for (;;) {
        log.replaceChildren(el("ari__msg ari__msg--ari", "I'm reading along. What would you like to do with this page?"));
        if (mark) mark.classList.remove("is-read");
        await wait(1100);
        await typeIn("When is the best week to go?");
        say(el("ari__msg ari__msg--me", "When is the best week to go?"));
        thinking(true); if (mark) mark.classList.add("is-read");
        const sk = document.createElement("div"); sk.className = "skeleton"; sk.innerHTML = "<i></i><i></i><i></i>";
        await wait(350); log.appendChild(sk); await wait(1300); sk.remove();
        await stream(say(el("ari__msg ari__msg--ari")), ANS1);
        thinking(false);
        await wait(1700);
        await typeIn("Book the 7:40 ferry");
        say(el("ari__msg ari__msg--me", "Book the 7:40 ferry"));
        thinking(true);
        await wait(700);
        const steps = say(el("ari__msg ari__msg--ari", STEPS_HTML));
        const rows = $$(".step", steps);
        for (let i = 0; i < 2; i++) { await wait(850); rows[i].classList.add("is-done"); }
        await wait(900); thinking(false);
        rows[2].classList.add("is-done");
        await wait(1300);
        const btn = $(".ari__confirm", steps); btn.classList.add("is-pressed"); btn.textContent = "Booked";
        await wait(2800);
        gsap.to(log, { opacity: 0, duration: .5 }); await wait(600);
        log.replaceChildren(); gsap.set(log, { opacity: 1 });
      }
    } catch (e) { if (e !== 0) throw e; }
  }

  /* ---------------- Pointer-reactive helpers ---------------- */
  function spotlight(el) {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  }
  $$(".spot").forEach(spotlight);

  /* ---------------- Interactive widgets (work without GSAP too) ---------------- */

  // Spaces strips
  const strips = $$("[data-strips] .strip");
  const openStrip = (s) => strips.forEach((x) => { const on = x === s; x.classList.toggle("is-open", on); x.setAttribute("aria-expanded", String(on)); });
  strips.forEach((s) => {
    s.addEventListener("click", () => openStrip(s));
    s.addEventListener("focus", () => openStrip(s));
    if (finePointer) s.addEventListener("pointerenter", () => openStrip(s));
  });

  // Reader compare
  const compare = $("[data-compare]");
  const range = $("[data-compare-range]");
  const setPos = (v) => compare && compare.style.setProperty("--pos", `${v}%`);
  range && range.addEventListener("input", () => setPos(range.value));

  // Touch toggles for hover-only demos
  $$(".translate-demo, .select-demo").forEach((el) => el.addEventListener("click", () => el.classList.toggle("is-on")));

  // Keyboard shortcuts
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  if (isMac) $$('.key[data-key="mod"]').forEach((k) => (k.textContent = "⌘"));
  const keysOut = $("[data-keys-out]");
  const keysSection = $("#keys");
  const combos = $$("[data-combo]");
  let keysVisible = false;
  if ("IntersectionObserver" in window && keysSection) {
    new IntersectionObserver(([en]) => (keysVisible = en.isIntersecting), { threshold: .3 }).observe(keysSection);
  }
  function fireCombo(name) {
    const c = combos.find((x) => x.dataset.combo === name);
    if (!c) return;
    c.classList.add("is-active");
    keysOut.textContent = `${$(".combo__act", c).textContent}. In Vela, Ari would open right now.`;
    clearTimeout(c._t); c._t = setTimeout(() => c.classList.remove("is-active"), 650);
  }
  document.addEventListener("keydown", (e) => {
    if (!keysVisible) return;
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    const k = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && ["k", "j", "."].includes(k)) { e.preventDefault(); fireCombo(k); }
    else if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && k === "e") fireCombo("e");
  });
  combos.forEach((c) => c.addEventListener("click", () => fireCombo(c.dataset.combo)));

  // Privacy layers + rings
  const rings = $("[data-rings]");
  const layers = $$("[data-layer]");
  layers.forEach((l) => l.addEventListener("click", () => {
    layers.forEach((x) => { x.classList.toggle("is-active", x === l); x.setAttribute("aria-expanded", String(x === l)); });
    rings && (rings.dataset.active = l.dataset.layer);
  }));
  rings && (rings.dataset.active = "0");
  const privacySection = $("#privacy");
  if (rings && finePointer) {
    privacySection.addEventListener("pointermove", (e) => {
      const r = rings.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
      const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      rings.style.setProperty("--hx", `${Math.max(-1, Math.min(1, dx)) * 26}px`);
      rings.style.setProperty("--hy", `${Math.max(-1, Math.min(1, dy)) * 26}px`);
    });
    privacySection.addEventListener("pointerleave", () => { rings.style.setProperty("--hx", "0px"); rings.style.setProperty("--hy", "0px"); });
  }

  // Team tilt
  if (finePointer && !reduced) {
    $$(".tilt").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        el.style.setProperty("--ry", `${x * 12}deg`); el.style.setProperty("--rx", `${-y * 10}deg`);
      });
      el.addEventListener("pointerleave", () => { el.style.setProperty("--ry", "0deg"); el.style.setProperty("--rx", "0deg"); });
    });
  }

  // Constellation: tabs drift away from the pointer
  const constel = $("[data-constellation]");
  if (constel && finePointer && !reduced) {
    const tile = constel.closest(".tile");
    const dots = $$("span", constel);
    tile.addEventListener("pointermove", (e) => {
      dots.forEach((d) => {
        const r = d.getBoundingClientRect();
        const dx = r.left + r.width / 2 - e.clientX, dy = r.top + r.height / 2 - e.clientY;
        const dist = Math.hypot(dx, dy) || 1;
        const push = Math.max(0, 140 - dist) / 140 * 26;
        d.style.transform = `translate(calc(-50% + ${dx / dist * push}px), calc(-50% + ${dy / dist * push}px)) rotate(${dx / dist * push * .3}deg)`;
      });
    });
    tile.addEventListener("pointerleave", () => dots.forEach((d) => (d.style.transform = "")));
  }

  // Voice wave
  const wave = $("[data-wave]");
  if (wave) {
    const BARS = 34;
    for (let i = 0; i < BARS; i++) wave.appendChild(document.createElement("i"));
    const bars = $$("i", wave);
    let px = -1, t = 0, running = false;
    const tileEl = wave.closest(".tile");
    tileEl.addEventListener("pointermove", (e) => { const r = wave.getBoundingClientRect(); px = (e.clientX - r.left) / r.width; });
    tileEl.addEventListener("pointerleave", () => (px = -1));
    const loop = () => {
      if (!running) return;
      t += .06;
      bars.forEach((b, i) => {
        const p = i / (BARS - 1);
        let h = .14 + Math.abs(Math.sin(t + i * .45)) * .18;
        if (px >= 0) h += Math.max(0, 1 - Math.abs(p - px) * 4) * (.55 + Math.abs(Math.sin(t * 2.3 + i)) * .3);
        b.style.transform = `scaleY(${Math.min(1, h)})`;
      });
      requestAnimationFrame(loop);
    };
    if (!reduced && "IntersectionObserver" in window) {
      new IntersectionObserver(([en]) => { const was = running; running = en.isIntersecting; if (running && !was) loop(); }).observe(wave);
    }
  }

  // Pricing toggle
  const billingBtns = $$("[data-billing]");
  const pill = $(".billing__pill");
  const movePill = (btn) => { if (!pill) return; pill.style.width = `${btn.offsetWidth}px`; pill.style.transform = `translateX(${btn.offsetLeft - 5}px)`; };
  billingBtns.forEach((b) => b.addEventListener("click", () => {
    billingBtns.forEach((x) => { x.classList.toggle("is-active", x === b); x.setAttribute("aria-pressed", String(x === b)); });
    movePill(b);
    const period = b.dataset.billing;
    $$("[data-price-month]").forEach((n) => {
      const to = parseFloat(n.dataset[period === "year" ? "priceYear" : "priceMonth"]);
      const fmt = (v) => (Number.isInteger(to) ? Math.round(v) : v.toFixed(2));
      if (hasGsap && !reduced) {
        const obj = { v: parseFloat(n.textContent) };
        gsap.to(obj, { v: to, duration: .8, ease: "power3.out", onUpdate: () => (n.textContent = fmt(obj.v)) });
      } else n.textContent = fmt(to);
    });
  }));
  const activeBilling = $(".billing__opt.is-active");
  activeBilling && requestAnimationFrame(() => movePill(activeBilling));
  window.addEventListener("resize", () => { const a = $(".billing__opt.is-active"); a && movePill(a); });

  // OS tabs: every pane sits in the same grid cell, so the panel is always as tall as the tallest one
  const osTabs = $$("[data-os]");
  const osPanes = $$("[data-os-pane]");
  let panelTransition;
  const setPane = (pane, on) => {
    pane.classList.toggle("is-active", on);
    pane.toggleAttribute("inert", !on);
    pane.setAttribute("aria-hidden", String(!on));
    $$("a", pane).forEach((a) => on ? a.removeAttribute("tabindex") : a.setAttribute("tabindex", "-1"));
  };
  osTabs.forEach((t) => t.addEventListener("click", () => {
    osTabs.forEach((x) => { x.classList.toggle("is-active", x === t); x.setAttribute("aria-selected", String(x === t)); });
    const next = osPanes.find((p) => p.dataset.osPane === t.dataset.os);
    const cur = osPanes.find((p) => p.classList.contains("is-active"));
    if (!next || next === cur) return;
    if (panelTransition) panelTransition.kill();
    osPanes.forEach((p) => { if (p !== next) { setPane(p, false); if (hasGsap) gsap.set(p.children, { clearProps: "transform,opacity" }); } });
    setPane(next, true);
    if (hasGsap && !reduced) panelTransition = gsap.fromTo(next.children, { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: .45, stagger: .05, ease: "power3.out", clearProps: "transform,opacity" });
  }));

  // FAQ smooth expand / collapse
  $$("[data-faq] details, .role").forEach((d) => {
    const sum = $("summary", d), body = $(".faq__a, .role__body", d);
    let expanded = d.open;
    sum.addEventListener("click", (e) => {
      if (!hasGsap || reduced) return;
      e.preventDefault();
      expanded = !expanded;
      gsap.killTweensOf(body);
      if (!d.open) {
        d.open = true;
        gsap.set(body, { height: 0, opacity: 0 });
      }
      gsap.to(body, {
        height: expanded ? "auto" : 0, opacity: expanded ? 1 : 0,
        duration: .45, ease: "power2.inOut",
        onComplete: () => {
          d.open = expanded;
          gsap.set(body, { clearProps: "height,opacity" });
          ScrollTrigger.refresh();
        }
      });
    });
  });

  // Signup form states
  const form = $("[data-signup]");
  if (form) {
    const help = $("[data-signup-help]", form);
    const input = $("input", form);
    const btnLabel = $(".btn__label", form);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      form.classList.remove("is-error", "is-done");
      const v = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
        form.classList.add("is-error");
        input.setAttribute("aria-invalid", "true");
        help.textContent = v ? "That address is missing something. Check for a typo after the @." : "Enter your email address to subscribe.";
        input.focus();
        return;
      }
      input.removeAttribute("aria-invalid");
      form.classList.add("is-loading"); btnLabel.textContent = "Subscribing";
      setTimeout(() => {
        form.classList.remove("is-loading"); form.classList.add("is-done");
        btnLabel.textContent = "Subscribed";
        help.textContent = `Subscribed. The next letter goes to ${v}.`;
      }, 900);
    });
  }

  // Modals: film + gallery lightbox
  let lastFocus = null;
  /* Scroll lock without touching overflow: html/body keep their scroll mode, so the page
     width and the custom scrollbar never change while a modal is open. */
  const SCROLL_KEYS = new Set([" ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"]);
  const lockEvt = (e) => {
    if (e.target.closest && e.target.closest(".modal__panel")) return;
    if (e.type === "keydown" && !SCROLL_KEYS.has(e.key)) return;
    e.preventDefault();
  };
  const setScrollLock = (on) => {
    const f = on ? "addEventListener" : "removeEventListener";
    ["wheel", "touchmove", "keydown"].forEach((t) => document[f](t, lockEvt, { passive: false }));
  };
  function openModal(m, fromEl) {
    lastFocus = document.activeElement;
    m.hidden = false;
    setScrollLock(true);
    lenis && lenis.stop();
    const panel = $(".modal__panel", m);
    if (hasGsap && !reduced) {
      gsap.fromTo($(".modal__backdrop", m), { opacity: 0 }, { opacity: 1, duration: .4 });
      if (fromEl) {
        const a = fromEl.getBoundingClientRect(), b = panel.getBoundingClientRect();
        gsap.fromTo(panel, { x: a.left + a.width / 2 - (b.left + b.width / 2), y: a.top + a.height / 2 - (b.top + b.height / 2), scale: a.width / b.width, opacity: .4 },
          { x: 0, y: 0, scale: 1, opacity: 1, duration: .8, ease: "expo.out" });
      } else gsap.fromTo(panel, { y: 40, scale: .94, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: .7, ease: "expo.out" });
    }
    $(".modal__close", m).focus();
  }
  function closeModal(m) {
    const done = () => { m.hidden = true; setScrollLock(false); lenis && lenis.start(); lastFocus && lastFocus.focus(); };
    if (hasGsap && !reduced) {
      gsap.to($(".modal__panel", m), { y: 30, scale: .96, opacity: 0, duration: .35, ease: "power2.in" });
      gsap.to($(".modal__backdrop", m), { opacity: 0, duration: .35, onComplete: done });
    } else done();
  }
  $$(".modal").forEach((m) => $$("[data-close-modal]", m).forEach((b) => b.addEventListener("click", () => closeModal(m))));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") $$(".modal").forEach((m) => !m.hidden && closeModal(m)); });
  const film = $("[data-film-modal]");
  $$("[data-open-film]").forEach((b) => b.addEventListener("click", () => openModal(film)));
  const lightbox = $("[data-lightbox]");
  $$("[data-gallery] .shot").forEach((s) => s.addEventListener("click", () => {
    const ph = $(".ph", s), media = $("[data-lightbox-media]", lightbox);
    media.className = ph.className + " modal__media";
    const src = $("img", ph), dest = $("img", media);
    if (src && dest) { dest.src = src.src; dest.alt = src.alt; }
    $("[data-lightbox-caption]", lightbox).textContent = s.dataset.caption;
    openModal(lightbox, s);
  }));


  // Accessibility playground
  const sample = $("[data-sample]");
  if (sample) {
    const fillRange = (r) => r.style.setProperty("--fill", `${((r.value - r.min) / (r.max - r.min)) * 100}%`);
    $$("[data-a11y]").forEach((r) => {
      fillRange(r);
      r.addEventListener("input", () => {
        fillRange(r);
        if (r.dataset.a11y === "size") { sample.style.setProperty("--fs", `${r.value}px`); $('[data-out="size"]').textContent = `${r.value}px`; }
        else { const v = (r.value / 10).toFixed(1); sample.style.setProperty("--lh", v); $('[data-out="lh"]').textContent = v; }
      });
    });
    $$(".seg__opt[data-tone]").forEach((b) => {
      b.addEventListener("click", () => {
        $$(".seg__opt").forEach((x) => { x.classList.toggle("is-active", x === b); x.setAttribute("aria-pressed", String(x === b)); });
        if (b.dataset.tone === "paper") sample.removeAttribute("data-tone"); else sample.setAttribute("data-tone", b.dataset.tone);
      });
    });
    const readText = $("[data-read-text]");
    const readBtn = $("[data-read-aloud]");
    const words = [];
    const walkRead = (node, cls) => node.childNodes.forEach((ch) => {
      if (ch.nodeType === 3) ch.textContent.split(/\s+/).forEach((w) => w && words.push({ w, cls }));
      else if (ch.nodeType === 1) walkRead(ch, (cls + " " + (ch.tagName === "STRONG" ? "k" : "") + " " + (ch.classList.contains("hl") ? "hl" : "")).trim());
    });
    walkRead(readText, "");
    readText.innerHTML = words.map((t) => `<span class="rw${t.cls ? " " + t.cls : ""}">${t.w}</span>`).join(" ");
    const rws = $$(".rw", readText);
    let readTimer = null;
    const clearReading = () => rws.forEach((w) => w.classList.toggle("is-reading", false));
    const stopReading = () => { clearInterval(readTimer); readTimer = null; clearReading(); $(".btn__label", readBtn).textContent = "Read it aloud"; };
    readBtn.addEventListener("click", () => {
      if (readTimer) { stopReading(); return; }
      let i = 0; $(".btn__label", readBtn).textContent = "Stop reading";
      readTimer = setInterval(() => {
        clearReading();
        if (i >= rws.length) { stopReading(); return; }
        rws[i++].classList.add("is-reading");
      }, reduced ? 400 : 260);
    });
  }

  // Integrations orbit tilts toward the pointer
  const orbit = $("[data-orbit]");
  if (orbit && finePointer && !reduced) {
    const sec = orbit.closest("section");
    sec.addEventListener("pointermove", (e) => {
      const r = orbit.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) / r.width, y = (e.clientY - (r.top + r.height / 2)) / r.height;
      orbit.style.setProperty("--ty", `${Math.max(-1, Math.min(1, x)) * 14}deg`);
      orbit.style.setProperty("--tx", `${Math.max(-1, Math.min(1, -y)) * 14}deg`);
    });
    sec.addEventListener("pointerleave", () => { orbit.style.setProperty("--tx", "0deg"); orbit.style.setProperty("--ty", "0deg"); });
  }

  // Careers: a preview image follows the pointer over each role
  const peek = $("[data-role-peek]");
  if (peek && finePointer && !reduced) {
    let px = 0, py = 0, cx = 0, cy = 0, raf = null;
    const follow = () => { cx += (px - cx) * .14; cy += (py - cy) * .14; peek.style.transform = `translate(${cx + 24}px, ${cy - 110}px) rotate(${(px - cx) * .04}deg)`; raf = requestAnimationFrame(follow); };
    $$(".role summary").forEach((sum) => {
      const role = sum.parentElement;
      sum.addEventListener("pointerenter", (e) => {
        peek.className = `role-peek ph ph--art ${role.dataset.tone} is-on`;
        if (role.dataset.art) $("img", peek).src = role.dataset.art;
        if (!raf) { cx = px = e.clientX; cy = py = e.clientY; follow(); }
      });
      sum.addEventListener("pointermove", (e) => { px = e.clientX; py = e.clientY; });
      sum.addEventListener("pointerleave", () => { peek.classList.toggle("is-on", false); cancelAnimationFrame(raf); raf = null; });
    });
  }

  /* ---------------- Marquee (doubles its content, speeds up with scroll) ---------------- */
  const mTrack = $(".marquee__track");
  if (mTrack) mTrack.innerHTML += mTrack.innerHTML.replace(/<span class="logo/g, '<span aria-hidden="true" class="logo');

  /* ================= GSAP choreography ================= */
  if (!hasGsap) { typeUrl(); demoFinalState(); return; }
  gsap.registerPlugin(ScrollTrigger);

  if (reduced) {
    typeUrl(); demoFinalState();
    $$("[data-count]").forEach((n) => (n.textContent = Number(n.dataset.count).toLocaleString("en-US")));
    $$(".timeline li").forEach((li) => li.classList.add("is-lit"));
    $$("[data-scrub-words]").forEach((el) => splitWords(el));
    $$(".manifesto__text .w > span").forEach((s) => (s.style.opacity = 1));
    return;
  }

  const EASE = "expo.out";

  // Section titles: words rise from behind a mask
  $$("[data-split]").forEach((el) => {
    const words = splitWords(el);
    gsap.set(words, { yPercent: 130, rotate: 4 });
    ScrollTrigger.create({
      trigger: el, start: "top 86%", once: true,
      onEnter: () => gsap.to(words, { yPercent: 0, rotate: 0, duration: 1.1, ease: EASE, stagger: .045 })
    });
  });

  // Generic reveals, batched so siblings cascade
  const revealCfg = {
    rise: { opacity: 1, y: 0, scale: 1, duration: 1.1, ease: EASE },
    clip: { clipPath: (_, el) => `inset(0% 0% 0% 0% round ${getComputedStyle(el).borderTopLeftRadius})`, opacity: 1, duration: 1.4, ease: EASE }
  };
  const finishReveal = function () { this.targets().forEach((t) => { t.classList.add("is-revealed"); gsap.set(t, { clearProps: "transform,opacity,clipPath" }); }); };
  Object.keys(revealCfg).forEach((kind) => {
    ScrollTrigger.batch(`[data-reveal="${kind}"]`, {
      start: "top 88%", once: true,
      onEnter: (els) => els.forEach((el, i) => gsap.to(el, { ...revealCfg[kind], delay: i * .09, overwrite: true, onComplete: finishReveal }))
    });
  });

  /* ---- Text reveal: body copy rises line by line, key phrases settle to full ink ---- */
  const lineEls = $$("[data-line-reveal]");
  lineEls.forEach((el) => (el._src = el.innerHTML));
  function splitLines(el) {
    el.innerHTML = el._src;
    const tokens = [];
    const walk = (node, em, hl) => node.childNodes.forEach((ch) => {
      if (ch.nodeType === 3) ch.textContent.split(/\s+/).forEach((w) => w && tokens.push({ w, em, hl }));
      else if (ch.nodeType === 1) walk(ch, em || ch.tagName === "STRONG", hl || ch.classList.contains("hl"));
    });
    walk(el, false, false);
    const tcls = (t) => (t.em ? " em" : "") + (t.hl ? " hl" : "");
    el.innerHTML = tokens.map((t, i) => `<span class="tk${tcls(t)}" data-i="${i}"></span>`).join(" ");
    const spans = $$(".tk", el);
    spans.forEach((sp, i) => (sp.textContent = tokens[i].w));
    const lines = [];
    let top = null;
    spans.forEach((sp, i) => {
      const y = sp.offsetTop;
      if (top === null || Math.abs(y - top) > 4) { lines.push([]); top = y; }
      lines[lines.length - 1].push(i);
    });
    const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    el.innerHTML = lines.map((ln) => `<span class="ln"><span class="ln__in">${ln.map((i) => tokens[i].em ? `<span class="${tcls(tokens[i]).trim()}">${esc(tokens[i].w)}</span>` : esc(tokens[i].w)).join(" ")}</span></span>`).join("");
    el.classList.add("is-split");
  }
  function revealLines(el) {
    if (el.classList.contains("is-revealed")) return;
    const ins = $$(".ln__in", el);
    gsap.fromTo(ins, { yPercent: 125 }, { yPercent: 0, duration: 1.15, ease: EASE, stagger: .09,
      onComplete: () => { el.classList.add("is-revealed"); gsap.set(ins, { clearProps: "transform" }); } });
  }
  const fontsReady = (document.fonts && document.fonts.ready) ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]) : Promise.resolve();
  fontsReady.then(() => {
    lineEls.forEach((el) => {
      splitLines(el);
      ScrollTrigger.create({ trigger: el, start: "top 90%", once: true, onEnter: () => revealLines(el) });
    });
    let lastW = window.innerWidth;
    window.addEventListener("resize", () => {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      clearTimeout(splitLines._t);
      splitLines._t = setTimeout(() => lineEls.forEach((el) => {
        const done = el.classList.contains("is-revealed");
        splitLines(el);
        if (done) el.classList.add("is-revealed");
      }), 200);
    });
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  });

  /* ---- Intro: loader then hero ---- */
  const loader = $(".loader");
  const heroWords = splitWords($("[data-split-hero]"));
  gsap.set(heroWords, { yPercent: 135 });
  // Same pacing for everyone: about 1.5s from load until the site is open.
  const openAt = .4;
  const flight = 1.1;
  const aperture = $(".loader__aperture", loader);
  const light = $("#sail-dawn", loader);
  const aimLight = (event) => {
    const shift = (event.clientX / window.innerWidth - .5) * .65;
    light.setAttribute("gradientTransform", `translate(${shift} 0)`);
  };
  if (finePointer) loader.addEventListener("pointermove", aimLight);
  store.set("vela-sail-seen", "1");
  const intro = gsap.timeline({ defaults: { ease: "power3.out" }, paused: true });
  // Open once fonts are ready, with a hard cap so a slow network never holds the curtain.
  Promise.race([fontsReady, new Promise((r) => setTimeout(r, 2600))]).then(() => intro.play());
  // Pause the slow orbit spin while off screen.
  const orb = $(".orbit-sec");
  if (orb && "IntersectionObserver" in window) new IntersectionObserver(([en]) => orb.style.setProperty("--orbit-play", en.isIntersecting ? "running" : "paused")).observe(orb);
  // Grow the opening exponentially so the sail shape is seen widening, not snapping open.
  const open = { p: 0 };
  const lo = Math.log(.01), hi = Math.log(30);
  intro.to(open, { p: 1, duration: flight, ease: "power2.inOut",
    onUpdate: () => aperture.setAttribute("transform", `scale(${Math.exp(lo + (hi - lo) * open.p)})`) }, openAt)
    .set(loader, { display: "none", onComplete: () => loader.removeEventListener("pointermove", aimLight) })
    .to(heroWords, { yPercent: 0, duration: .95, stagger: .08, ease: "power4.out" }, openAt + .15)
    .to("[data-hero-fade]", { opacity: 1, y: 0, duration: .7, stagger: .06 }, openAt + .1)
    .fromTo(".hero__stage-in", { opacity: 0, y: 24, scale: .97 },
      { opacity: 1, y: 0, scale: 1, duration: .9, onStart: typeUrl }, openAt)
    .from(".hero__float", { opacity: 0, duration: .65, stagger: .08 }, openAt + .55)
    .add(() => demoLoop(), openAt + 1.1);

  /* ---- Hero pointer: sun follows, window tilts, floats parallax ---- */
  const hero = $("[data-hero]");
  const win = $("[data-window]");
  const sunX = gsap.quickTo(hero, "--mx", { duration: 1.2, ease: "power3.out" });
  const sunY = gsap.quickTo(hero, "--my", { duration: 1.2, ease: "power3.out" });
  const BASE_X = finePointer ? 7 : 0;
  gsap.set(win, { transformPerspective: 1800, rotationX: BASE_X });
  const tiltX = gsap.quickTo(win, "rotationX", { duration: 1, ease: "power3.out" });
  const tiltY = gsap.quickTo(win, "rotationY", { duration: 1, ease: "power3.out" });
  const depthEls = $$("[data-depth]", hero).map((el) => ({ d: parseFloat(el.dataset.depth), x: gsap.quickTo(el, "x", { duration: 1.4, ease: "power3.out" }), y: gsap.quickTo(el, "y", { duration: 1.4, ease: "power3.out" }) }));
  const ariLight = gsap.quickTo(win, "--ari-light", { duration: .42, ease: "sine.out" });
  gsap.set(win, { "--ari-light": 0 });
  let scrolled = false;
  if (finePointer) {
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      sunX(px); sunY(py);
      tiltY(scrolled ? 0 : (px - .5) * 10); tiltX(scrolled ? 0 : BASE_X - (py - .5) * 8);
      const wr = win.getBoundingClientRect();
      ariLight(gsap.utils.clamp(0, 1, ((e.clientX - wr.left) / wr.width - .45) * 2));
      win.style.setProperty("--gx", `${e.clientX - wr.left}px`);
      win.style.setProperty("--gy", `${e.clientY - wr.top}px`);
      depthEls.forEach((o) => { o.x((px - .5) * 40 * o.d); o.y((py - .5) * 30 * o.d); });
    });
    hero.addEventListener("pointerleave", () => { ariLight(0); tiltX(BASE_X); tiltY(0); sunX(.5); sunY(.4); depthEls.forEach((o) => { o.x(0); o.y(0); }); });
  }

  if (!finePointer) {
    const fadeReflection = gsap.delayedCall(1.2, () => ariLight(0)).pause();
    win.addEventListener("pointerup", (event) => {
      const rect = win.getBoundingClientRect();
      win.style.setProperty("--gx", `${event.clientX - rect.left}px`);
      win.style.setProperty("--gy", `${event.clientY - rect.top}px`);
      ariLight(1);
      fadeReflection.restart(true);
    });
  }

  // Settle the browser as the hero scrolls away.
  ScrollTrigger.create({
    trigger: hero, start: "top top", end: "bottom top",
    onUpdate: (self) => {
      scrolled = self.progress > .02;
      if (scrolled) { tiltX(0); tiltY(0); } else if (self.progress < .02) tiltX(BASE_X);
    }
  });

  /* ---- Scroll progress + nav behaviour ---- */
  gsap.to(".progress span", { scaleX: 1, ease: "none", scrollTrigger: { trigger: document.body, start: "top top", end: "bottom bottom", scrub: .3 } });
  const nav = $("[data-nav]");
  ScrollTrigger.create({
    start: 200, end: "max",
    onUpdate: (self) => nav.classList.toggle("is-hidden", self.direction === 1 && !(mMenu && mMenu.classList.contains("is-open"))),
    onLeaveBack: () => nav.classList.remove("is-hidden")
  });
  $$(".nav__links a").forEach((a) => {
    const sec = $(a.getAttribute("href"));
    sec && ScrollTrigger.create({ trigger: sec, start: "top 50%", end: "bottom 50%", onToggle: (s) => a.classList.toggle("is-current", s.isActive) });
  });

  /* ---- Marquee with scroll-velocity boost ---- */
  if (mTrack) {
    const loop = gsap.to(mTrack, { xPercent: -50, duration: 38, ease: "none", repeat: -1 });
    const speed = gsap.quickTo(loop, "timeScale", { duration: .45, ease: "sine.out" });
    const settle = gsap.delayedCall(.12, () => speed(1)).pause();
    ScrollTrigger.create({
      trigger: ".press", start: "top bottom", end: "bottom top",
      onToggle: (self) => (self.isActive ? loop.resume() : loop.pause()),
      onUpdate: (self) => {
        speed(1 + Math.min(1.5, Math.abs(self.getVelocity()) / 1200));
        settle.restart(true);
      }
    });
  }

  /* ---- Manifesto: words light up as you read ---- */
  const KEY_PHRASES = ["reads it with you:", "never lets what it learns leave your laptop."];
  $$("[data-scrub-words]").forEach((el) => {
    const words = splitWords(el);
    words.forEach((w) => w.classList.add("sw"));
    const flat = words.map((w) => w.textContent.toLowerCase());
    KEY_PHRASES.forEach((ph) => {
      const parts = ph.split(" ");
      for (let i = 0; i + parts.length <= flat.length; i++) if (parts.every((q, j) => flat[i + j] === q)) for (let j = 0; j < parts.length; j++) words[i + j].classList.add("is-key");
    });
    gsap.to(words, { opacity: 1, ease: "none", stagger: .1, scrollTrigger: { trigger: el, start: "top 78%", end: "bottom 45%", scrub: .6 } });
    gsap.from(".manifesto__sign", { opacity: 0, y: 20, duration: 1, ease: EASE, scrollTrigger: { trigger: ".manifesto__sign", start: "top 92%", once: true } });
    gsap.from(".manifesto .eyebrow", { opacity: 0, x: -20, duration: 1, ease: EASE, scrollTrigger: { trigger: el, start: "top 85%", once: true } });
  });

  /* ---- Ari sticky stack: earlier cards recede as the next one arrives ---- */
  const cards = $$(".stack__card");
  cards.forEach((card, i) => {
    gsap.from(card.querySelectorAll(".stack__text > *"), { y: 30, opacity: 0, duration: 1, stagger: .08, ease: EASE, scrollTrigger: { trigger: card, start: "top 75%", once: true } });
    gsap.fromTo($(".stack__img", card), { clipPath: "inset(10% 10% 10% 10% round 7px)", scale: 1.06 }, { clipPath: "inset(0% 0% 0% 0% round 7px)", scale: 1, duration: 1.4, ease: EASE, scrollTrigger: { trigger: card, start: "top 70%", once: true } });
    const next = cards[i + 1];
    if (!next || phone) return;
    gsap.fromTo(card, { scale: 1, "--dim": 0 }, { scale: .9 + i * .02, "--dim": 1, ease: "none", scrollTrigger: { trigger: next, start: "top 85%", end: "top 20%", scrub: true } });
  });

  /* ---- Bento counter ---- */
  $$("[data-count]").forEach((n) => {
    const obj = { v: 0 };
    ScrollTrigger.create({ trigger: n, start: "top 90%", once: true, onEnter: () => gsap.to(obj, { v: +n.dataset.count, duration: 2.2, ease: "power3.out", onUpdate: () => (n.textContent = Math.round(obj.v).toLocaleString("en-US")) }) });
  });
  const lines = $$(".constellation__lines polyline");
  lines.forEach((l) => { const len = 200; gsap.fromTo(l, { strokeDashoffset: len, strokeDasharray: "1.4 1.2" }, { strokeDashoffset: 0, duration: 3, ease: "power2.out", scrollTrigger: { trigger: l.closest(".tile"), start: "top 80%", once: true } }); });
  gsap.fromTo(".constellation span", { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 1, ease: "back.out(2)", stagger: { each: .06, from: "random" }, scrollTrigger: { trigger: ".constellation", start: "top 85%", once: true } });

  /* ---- Meet Ari: the words part and the image zooms in between them ---- */
  const sz = $("[data-splitzoom]");
  if (sz && !phone) {
    const L = $("[data-sz-l]", sz), R = $("[data-sz-r]", sz), img = $("[data-sz-img]", sz), sub = $("[data-sz-sub]", sz);
    const gap = () => parseFloat(getComputedStyle($(".splitzoom__title", sz)).columnGap) || 16;
    const shift = () => (img.offsetWidth + gap()) / 2 - gap() * .25;
    gsap.timeline({ scrollTrigger: { trigger: sz, start: "top top", end: "+=140%", pin: true, scrub: .8, anticipatePin: 1, invalidateOnRefresh: true } })
      .fromTo(L, { x: () => shift() }, { x: 0, ease: "power2.inOut", duration: 1 }, 0)
      .fromTo(R, { x: () => -shift() }, { x: 0, ease: "power2.inOut", duration: 1 }, 0)
      .fromTo(img, { scale: 0, rotate: -8 }, { scale: 1, rotate: 0, ease: "power2.inOut", duration: 1 }, 0)
      .fromTo(sub, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: .4 }, .75)
      .to({}, { duration: .35 });
  }

  /* ---- Day in Vela: vertical scroll pans the day horizontally ---- */
  const mm = gsap.matchMedia();
  mm.add("(min-width: 768px)", () => {
    const section = $("[data-pan]"), track = $("[data-pan-track]");
    const dist = () => track.scrollWidth - window.innerWidth;
    const pan = gsap.to(track, { x: () => -dist(), ease: "none", scrollTrigger: { trigger: section, start: "top top", end: () => `+=${dist()}`, pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1 } });
    $$(".moment", track).forEach((m) => {
      gsap.fromTo($(".moment__img", m), { rotate: 4, y: 50, scale: .92 }, { rotate: 0, y: 0, scale: 1, ease: "none", scrollTrigger: { trigger: m, containerAnimation: pan, start: "left 100%", end: "left 55%", scrub: true } });
      gsap.fromTo(m.querySelectorAll("time, h3, p"), { opacity: 0, x: 40 }, { opacity: 1, x: 0, stagger: .05, ease: "none", scrollTrigger: { trigger: m, containerAnimation: pan, start: "left 90%", end: "left 60%", scrub: true } });
    });
  });

  /* ---- Section cards: fast ease-out rise as each card enters ---- */
  $$("[data-card-rise]").forEach((el) => {
    ScrollTrigger.create({ trigger: el, start: "top 92%", once: true, onEnter: () => {
      gsap.to(el, { opacity: 1, y: 0, scale: 1, duration: .7, ease: "power4.out", onComplete: () => { el.classList.add("is-revealed"); gsap.set(el, { clearProps: "transform,opacity" }); } });
    } });
  });

  /* ---- Spaces strips: entrance stagger ---- */
  gsap.fromTo(".strip", { yPercent: 30, opacity: 0 }, { yPercent: 0, opacity: 1, clearProps: "transform", duration: 1.2, ease: EASE, stagger: .08, scrollTrigger: { trigger: ".strips", start: "top 85%", once: true } });

  /* ---- Reader compare: a nudge when it appears ---- */
  if (compare) {
    const p = { v: 50 };
    gsap.timeline({ scrollTrigger: { trigger: compare, start: "top 70%", once: true } })
      .from(compare.parentNode, { opacity: 0, duration: .8, ease: "power1.out", clearProps: "opacity" })
      .to(p, { v: 78, duration: .9, ease: "power2.inOut", onUpdate: () => setPos(p.v) }, "-=.4")
      .to(p, { v: 28, duration: 1.1, ease: "power2.inOut", onUpdate: () => setPos(p.v) })
      .to(p, { v: 50, duration: .9, ease: "power2.inOut", onUpdate: () => setPos(p.v), onComplete: () => (range.value = 50) });
  }

  /* ---- Keyboard keys drop in ---- */
  gsap.fromTo(".combo", { y: 40, opacity: 0, rotateX: -30, transformPerspective: 800 }, { y: 0, opacity: 1, rotateX: 0, duration: 1, clearProps: "transform",  ease: EASE, stagger: .08, scrollTrigger: { trigger: ".keyboard", start: "top 85%", once: true } });

  /* ---- Privacy rings expand from the core ---- */
  gsap.fromTo(".ring, .rings__core", { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, clearProps: "transform", duration: 1.6, ease: "expo.out", stagger: { each: .15, from: "end" }, scrollTrigger: { trigger: ".rings", start: "top 80%", once: true } });
  gsap.fromTo(".layer", { x: -30, opacity: 0 }, { x: 0, opacity: 1, clearProps: "transform", duration: 1, ease: EASE, stagger: .1, scrollTrigger: { trigger: ".layers", start: "top 85%", once: true } });

  /* ---- Story: the line draws itself and lights each year ---- */
  gsap.fromTo(".timeline__line", { scaleY: 0, transformOrigin: "50% 0%" }, { scaleY: 1, ease: "none", scrollTrigger: { trigger: ".timeline", start: "top 60%", end: "bottom 60%", scrub: .5 } });
  $$(".timeline li").forEach((li) => {
    ScrollTrigger.create({ trigger: li, start: "top 62%", onEnter: () => li.classList.add("is-lit"), onLeaveBack: () => li.classList.remove("is-lit") });
    gsap.from(li.querySelectorAll("h3, p"), { x: 30, opacity: 0, duration: 1, ease: EASE, stagger: .08, scrollTrigger: { trigger: li, start: "top 80%", once: true } });
  });

  /* ---- Team portraits: parallax drift ---- */

  /* ---- Voices: drag with inertia, buttons step ---- */
  const vp = $("[data-voices]"), vt = $("[data-voices-track]");
  if (vp && vt) {
    let x = 0, startX = 0, startPos = 0, vel = 0, lastX = 0, dragging = false;
    const setX = gsap.quickTo(vt, "x", { duration: .9, ease: "power3.out" });
    const bounds = () => Math.min(0, vp.clientWidth - vt.scrollWidth - parseFloat(getComputedStyle(vt).marginLeft) - 24);
    const clampX = (v) => gsap.utils.clamp(bounds(), 0, v);
    vp.addEventListener("pointerdown", (e) => { dragging = true; startX = lastX = e.clientX; startPos = x; vel = 0; vp.classList.add("is-drag"); vp.setPointerCapture(e.pointerId); });
    vp.addEventListener("pointermove", (e) => { if (!dragging) return; vel = e.clientX - lastX; lastX = e.clientX; x = clampX(startPos + (e.clientX - startX)); setX(x); });
    const end = () => { if (!dragging) return; dragging = false; vp.classList.remove("is-drag"); x = clampX(x + vel * 12); setX(x); };
    vp.addEventListener("pointerup", end); vp.addEventListener("pointercancel", end);
    const step = () => ($(".quote", vt).offsetWidth + 20);
    $("[data-voice-next]").addEventListener("click", () => { x = clampX(x - step()); setX(x); });
    $("[data-voice-prev]").addEventListener("click", () => { x = clampX(x + step()); setX(x); });
    gsap.fromTo(".quote", { x: 120, opacity: 0, rotate: 3 }, { x: 0, opacity: 1, rotate: 0, clearProps: "transform", duration: 1.2, ease: EASE, stagger: .08, scrollTrigger: { trigger: vp, start: "top 85%", once: true } });
  }

  /* ---- Orbit + careers entrances ---- */
  gsap.fromTo(".orbit", { scale: .6, opacity: 0, rotate: -40 }, { scale: 1, opacity: 1, rotate: 0, duration: 1.8, ease: EASE, clearProps: "transform", scrollTrigger: { trigger: ".orbit", start: "top 85%", once: true } });
  gsap.fromTo(".orbit__chip", { opacity: 0 }, { opacity: 1, duration: .8, stagger: .08, delay: .5, scrollTrigger: { trigger: ".orbit", start: "top 85%", once: true } });
  gsap.fromTo(".role", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: EASE, stagger: .08, clearProps: "transform", scrollTrigger: { trigger: ".roles", start: "top 85%", once: true } });

  /* ---- Pricing / download / faq entrances ---- */
  gsap.from(".billing", { y: 20, opacity: 0, duration: 1, ease: EASE, scrollTrigger: { trigger: ".billing", start: "top 90%", once: true } });
  gsap.fromTo(".os-tab", { y: 20, opacity: 0 }, { y: 0, opacity: 1, clearProps: "transform", duration: .9, ease: EASE, stagger: .06, scrollTrigger: { trigger: ".os-tabs", start: "top 90%", once: true } });
  gsap.from(".os-panel", { y: 30, opacity: 0, duration: 1.1, ease: EASE, scrollTrigger: { trigger: ".os-panel", start: "top 92%", once: true } });
  gsap.fromTo(".faq details", { y: 30, opacity: 0 }, { y: 0, opacity: 1, clearProps: "transform", duration: 1, ease: EASE, stagger: .07, scrollTrigger: { trigger: ".faq__list", start: "top 85%", once: true } });
  gsap.fromTo(".download__img", { rotate: -3, y: 40 }, { rotate: 2, y: -30, ease: "none", scrollTrigger: { trigger: ".download", start: "top bottom", end: "bottom top", scrub: true } });

  /* ---- CTA: the frame opens up as it arrives, light follows the pointer ---- */
  const cta = $("[data-cta]");
  gsap.to(cta, { clipPath: "inset(0% 0% 0% 0% round 18px)", ease: "none", scrollTrigger: { trigger: cta, start: "top 95%", end: "top 30%", scrub: true } });
  gsap.from(".signup", { y: 30, opacity: 0, duration: 1, ease: EASE, scrollTrigger: { trigger: ".signup", start: "top 92%", once: true } });
  if (finePointer) {
    const cx = gsap.quickTo(cta, "--mx", { duration: .8, ease: "power3.out" });
    const cy = gsap.quickTo(cta, "--my", { duration: .8, ease: "power3.out" });
    gsap.set(cta, { "--mx": "50%", "--my": "50%" });
    cta.addEventListener("pointermove", (e) => { const r = cta.getBoundingClientRect(); cx(`${e.clientX - r.left}px`); cy(`${e.clientY - r.top}px`); });
  }

  /* ---- Footer wordmark: letters rise from the floor ---- */
  const fw = $("[data-footer-word]");
  if (fw) {
    fw.innerHTML = fw.textContent.split("").map((c) => `<span style="display:inline-block">${c}</span>`).join("");
    gsap.from(fw.children, { yPercent: 100, rotate: 8, opacity: 0, duration: 1.4, ease: EASE, stagger: .08, scrollTrigger: { trigger: fw, start: "top 95%", once: true } });
  }

  /* ---- Magnetic buttons ---- */
  if (finePointer) {
    $$(".magnetic").forEach((el) => {
      const mx = gsap.quickTo(el, "x", { duration: .6, ease: "power3.out" });
      const my = gsap.quickTo(el, "y", { duration: .6, ease: "power3.out" });
      el.addEventListener("pointermove", (e) => { const r = el.getBoundingClientRect(); mx((e.clientX - r.left - r.width / 2) * .28); my((e.clientY - r.top - r.height / 2) * .35); });
      el.addEventListener("pointerleave", () => { mx(0); my(0); });
    });
  }

  /* ---- Skip rendering sections that are far off screen ----
     Each section keeps its exact measured height (contain-intrinsic-size), so layout and
     ScrollTrigger positions are unchanged. Pinned, sticky and scrub-driven scenes are left out. */
  (function cullSections() {
    if (!(window.CSS && CSS.supports && CSS.supports("content-visibility", "auto"))) return;
    const secs = $$("section").filter((s) => !s.matches("#top, .press, #meet, #ari, #day, #horizon, #cta, [data-pan]"));
    let t = 0;
    const off = () => secs.forEach((s) => { s.classList.toggle("is-cv", false); s.classList.toggle("is-cvm", false); });
    const measure = () => {
      off();
      // measure with the same containment the culled state has (margins stop collapsing through it), but not skipped
      secs.forEach((s) => s.classList.toggle("is-cvm", true));
      // contain-intrinsic-size sets the content box, so take padding and borders off the border-box height
      const hs = secs.map((s) => {
        const cs = getComputedStyle(s);
        return s.getBoundingClientRect().height - ["paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"].reduce((n, k) => n + (parseFloat(cs[k]) || 0), 0);
      });
      secs.forEach((s, i) => { s.style.containIntrinsicSize = "auto " + hs[i].toFixed(2) + "px"; s.classList.toggle("is-cvm", false); s.classList.toggle("is-cv", true); });
    };
    window.addEventListener("resize", () => { off(); clearTimeout(t); t = setTimeout(() => { measure(); ScrollTrigger.refresh(); }, 350); });
    window.addEventListener("load", () => setTimeout(measure, 0));
  })();
  window.addEventListener("load", () => ScrollTrigger.refresh());
  ScrollTrigger.sort();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { const a = $(".billing__opt.is-active"); a && movePill(a); ScrollTrigger.refresh(); });
})();
