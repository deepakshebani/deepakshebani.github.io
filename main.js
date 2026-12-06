/* Motion system: Lenis + GSAP ScrollTrigger. Content stays visible if any library fails. */
(function () {
  const html = document.documentElement;
  const motionOff = /motion=off/.test(location.search);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || motionOff;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const hasGsap = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";

  const AGENTS = [
    ["Topic picker", "ranks proven topics, picks one"],
    ["Scriptwriter", "hooks, script, titles"],
    ["Clip producer", "plates and AI shots; quotes cost first"],
    ["Editor", "cuts, captions, renders"],
    ["QA reviewer", "facts, frames, loudness"],
    ["Publisher", "uploads private, waits for my OK"],
  ];
  const ACCENT = { automation: "#37d6c3", ads: "#f2b544", web: "#b79cff", dash: "#ff8f6b", agents: "#9ef0a8" };

  /* Safety: if GSAP never arrived, show everything and drop the preloader. */
  if (!hasGsap || reduce) {
    html.classList.remove("intro", "intro-film"); html.classList.add("no-motion", "loaded");
    window.addEventListener("scroll", () => document.querySelector(".topbar").classList.toggle("is-scrolled", window.scrollY > 80), { passive: true });
    document.querySelectorAll(".card").forEach((c) => c.classList.add("is-in"));
    try { const b = buildNet(); if (b) { const put = () => { const w = b.net.clientWidth, h = b.net.clientHeight; b.nodes.forEach((n) => { n.el.style.left = (n.x / 800 * w) + "px"; n.el.style.top = (n.y / 800 * h) + "px"; }); }; put(); window.addEventListener("resize", put); } } catch (e) {}
    document.querySelectorAll("[data-term] [data-line]").forEach((l) => l.classList.add("is-on"));
    initWall();
    initTabs();
    initGallery();
    initHqVideo();
    initApprove();
    initLogo();
    initAdgen();
    initDemos();
    initMenu();
    initGlobePointer();
    if (reduce && hasGsap) initCounters(true);
    else document.querySelectorAll("[data-count]").forEach((el) => (el.textContent = el.dataset.count));
    return;
  }

  html.classList.add("has-motion");
  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: "power3.out", duration: 0.85 });

  /* Lenis smooth scroll driven by the GSAP ticker */
  let lenis = null;
  if (typeof window.Lenis !== "undefined") {
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.92, anchors: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* ---------- helpers ---------- */
  function splitWords(el) {
    if (el.dataset.motionSplit) return;
    const text = el.textContent || "";
    el.textContent = ""; el.setAttribute("aria-label", text.trim());
    text.split(/(\s+)/).forEach((part) => {
      if (!part.trim()) { el.appendChild(document.createTextNode(part)); return; }
      const mask = document.createElement("span"), w = document.createElement("span");
      mask.className = "motion-word-mask"; mask.setAttribute("aria-hidden", "true");
      w.className = "motion-word"; w.textContent = part;
      mask.appendChild(w); el.appendChild(mask);
    });
    el.dataset.motionSplit = "1";
  }
  function splitLines(el) {
    if (el.dataset.motionLineSplit) return;
    const text = (el.textContent || "").trim();
    const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    el.textContent = ""; el.setAttribute("aria-label", text);
    lines.forEach((line) => {
      const mask = document.createElement("span"), inner = document.createElement("span");
      mask.className = "motion-line-mask"; mask.setAttribute("aria-hidden", "true");
      inner.className = "motion-line"; inner.textContent = line;
      mask.appendChild(inner); el.appendChild(mask); el.appendChild(document.createTextNode(" "));
    });
    el.dataset.motionLineSplit = "1";
  }

  /* ---------- preloader + hero ---------- */
  function preloader() {
    const heroLetters = Array.from(document.querySelectorAll(".hero__word")).flatMap(splitLetters);
    const heroWords = heroLetters;
    const rollWords = document.querySelectorAll("[data-roll] span");
    gsap.set(heroWords, { opacity: 0 });
    gsap.set(rollWords, { yPercent: 110 });
    if (lenis) lenis.stop();

    /* The big DS is written by CSS from the first paint; here it flies to its corner spot and hands over to the small logo. */
    const plogo = document.querySelector("[data-plogo]"), corner = document.querySelector("[data-dslogo]");
    const handoff = () => { if (corner) corner.classList.add("is-ready"); if (plogo && plogo.isConnected) plogo.remove(); };
    const fly = () => {
      if (!plogo || !corner) return handoff();
      const a = plogo.getBoundingClientRect(), b = corner.getBoundingClientRect();
      plogo.classList.add("is-flying");
      /* a straight, confident glide: x and y on slightly different curves give a soft arc */
      const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
      gsap.timeline({ onComplete: handoff })
        .to(plogo, { x: dx, duration: 0.8, ease: "power3.inOut" }, 0)
        .to(plogo, { y: dy, scale: b.width / a.width, duration: 0.8, ease: "power2.inOut" }, 0);
    };
    /* First visit in a session gets the full signature scene; later loads in the same session skip the writing to stay quick. */
    let seen = false;
    try { seen = sessionStorage.getItem("dsIntro") === "1"; sessionStorage.setItem("dsIntro", "1"); } catch (e) {}
    const TURN = 0;   /* the 3D turn clip is retired: the signature intro is about 3 s */
    /* Q = how much of the writing scene to skip: a repeat visit in the same session shows the finished logo and goes straight to the gleam and glide */
    const Q = seen ? 0.85 : 0;
    if (seen) html.classList.add("intro-quick"); else html.classList.remove("intro-quick");
    const endTurn = () => {};
    /* the page counts as loaded the moment the loading screen has left, not when the last hero letter settles */
    let finished = false;
    const finish = () => { if (finished) return; finished = true; html.classList.remove("intro", "intro-film"); html.classList.add("loaded"); gsap.set([...emerge, ...below], { clearProps: "opacity,visibility,transition" }); gsap.set(emerge.filter((e) => e.closest(".topbar") || e.classList.contains("hero__content")), { clearProps: "transform" }); if (lenis) lenis.start(); setTimeout(handoff, 900);
      /* re-measuring the whole page is heavy: wait until the name has finished and the browser is idle */
      setTimeout(() => (window.requestIdleCallback || setTimeout)(() => ScrollTrigger.refresh(), { timeout: 1500 }), 2200); };
    /* One scene, one smoke: the hero's own smoke plays from the first frame and never changes.
       The logo is written over it, then everything else rises out of the dark around it. */
    const emerge = [
      ...document.querySelectorAll(".topbar__nav a, .topbar__cta, .topbar__menu"),
      ...document.querySelectorAll(".hero__glow, .hero__globe-fallback, .hero__content"),
    ];
    /* only what is on screen at the start fades in; the rest of the page is untouched (fading the whole long page is heavy work) */
    const below = Array.from(document.querySelectorAll("main > :not(.hero)")).filter((e) => e.getBoundingClientRect().top < window.innerHeight);
    /* opacity and a small lift only: blur on big layers made the graphics card stall on slower machines */
    /* 1 % instead of 0 / hidden: the browser draws each layer once now, while only smoke is showing,
       so its first draw never costs a frame when it fades in (the hero glow alone cost 0.25 s) */
    gsap.set(emerge, { opacity: 0.01, transition: "none" });
    gsap.set(emerge.filter((e) => e.closest(".topbar") || e.classList.contains("hero__content")), { y: 14 });   /* the glow keeps its own CSS centring transform */   /* the top-bar links have a CSS opacity transition that would fight the fade */
    gsap.set(below, { opacity: 0.01 });
    html.classList.remove("intro");   /* inline styles hold the dark now; the CSS guard was only for the first paint */
    const tl = gsap.timeline({ paused: true, onComplete: finish });
    tl.add(() => { endTurn(); fly(); }, 1.45 - Q)
      /* the smoke eases down to its resting strength as the page arrives; the globe's dots gather out of it */
      .add(() => { html.classList.remove("intro-film"); if (window.Globe && window.Globe.assemble) window.Globe.assemble(2.6); }, 1.5 - Q)
      .to(".hero__glow", { autoAlpha: 1, duration: 1.4, ease: "sine.inOut" }, 1.6 - Q)
      .to(".hero__globe-fallback", { autoAlpha: 1, duration: 1.4, ease: "sine.inOut" }, 1.6 - Q)
      .to(emerge.filter((e) => e.closest(".topbar")), { autoAlpha: (i, e) => (e.classList.contains("topbar__menu") ? 1 : 0.78),   /* land on the links' resting 78 %, so nothing pops when the inline style is cleared */ y: 0, duration: 0.8, ease: "sine.out", stagger: 0.07 }, 1.75 - Q)
      .to(".hero__content", { autoAlpha: 1, y: 0, duration: 0.9, ease: "sine.out" }, 1.85 - Q)
      .add(writeName(), 2.05 - Q)   /* the name writes itself as the dark lifts */
      .to(below, { opacity: 1, duration: 0.8, ease: "sine.out" }, 2.1 - Q)
      .add(finish, 3.05 - Q)   /* after the last fade has fully landed */
      .add(() => { startRoll(); }, 4.05 - Q);   /* after the last letter of the name has landed */

    /* Start the scene only once the browser has finished its start-up work (scripts, first paint, globe set-up),
       so the writing never stutters. The smoke is already playing while we wait. One start signal: the CSS writing and this timeline begin together. */
    const go = () => { if (html.classList.contains("intro-go")) return; html.classList.add("intro-go"); tl.play(0); };
    let smooth = 0, prev = 0; const waitT0 = performance.now();
    const watch = (t) => {
      if (prev) smooth = t - prev < 24 ? smooth + 1 : 0;
      prev = t;
      if (smooth >= 5 || t - waitT0 > 900) go(); else requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
    /* fast wake-up: a scroll, tap or key during the intro plays the rest at triple speed, so the site is usable at once */
    const hurry = () => { if (finished) return; go(); tl.timeScale(3); };
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach((ev) => window.addEventListener(ev, hurry, { once: true, passive: true }));
    /* Hard stop: whatever happens, the page is visible soon after */
    setTimeout(() => { if (!html.classList.contains("loaded")) { tl.progress(1); handoff(); } }, 8500 + TURN * 1000);
  }

  function startRoll() {
    const words = Array.from(document.querySelectorAll("[data-roll] span"));
    const wrap = document.querySelector(".hero__roll-word");
    const glow = document.querySelector(".hero__glow");
    let i = 0;
    const show = (idx) => {
      const el = words[idx], key = el.dataset.pillar;
      gsap.fromTo(el, { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: "power4.out" });
      wrap.style.color = ACCENT[key];
      heroAccent = ACCENT[key];
      /* only while the hero is on screen: further down, the section owns the accent */
      if (window.scrollY < window.innerHeight * 0.55) setAccent(ACCENT[key]);
      if (glow) glow.style.background = `radial-gradient(circle, color-mix(in srgb, ${ACCENT[key]} 28%, transparent) 0%, transparent 62%)`;
      if (window.Globe) window.Globe.setAccent(ACCENT[key]);
    };
    const hide = (idx) => gsap.to(words[idx], { yPercent: -110, duration: 0.7, ease: "power4.in" });
    show(0);
    setInterval(() => { hide(i); i = (i + 1) % words.length; setTimeout(() => show(i), 350); }, 2600);
  }

  /* ---------- text reveals ---------- */
  function initText() {
    gsap.utils.toArray("[data-motion-text='words']").forEach((el) => {
      splitWords(el);
      gsap.set(el, { autoAlpha: 1 });
      gsap.fromTo(el.querySelectorAll(".motion-word"), { yPercent: 110, autoAlpha: 0 },
        { yPercent: 0, autoAlpha: 1, duration: 0.9, ease: "power4.out", stagger: 0.04,
          scrollTrigger: { trigger: el, start: "top 88%", once: true } });
    });
    gsap.utils.toArray("[data-motion-text='lines']").forEach((el) => {
      splitLines(el);
      gsap.set(el, { autoAlpha: 1 });
      gsap.fromTo(el.querySelectorAll(".motion-line"), { yPercent: 105, autoAlpha: 0 },
        { yPercent: 0, autoAlpha: 1, duration: 1, ease: "power4.out", stagger: 0.1,
          scrollTrigger: { trigger: el, start: "top 86%", once: true } });
    });
  }

  /* ---------- scroll reveals ---------- */
  const presets = {
    "fade-up": { from: { y: 28, autoAlpha: 0 }, to: { y: 0, autoAlpha: 1 } },
    "scale": { from: { scale: 0.96, autoAlpha: 0 }, to: { scale: 1, autoAlpha: 1 } },
  };
  function initReveals() {
    gsap.utils.toArray("[data-reveal-group]").forEach((group) => {
      if (group.closest("[data-panel][hidden]")) { gsap.set(group, { autoAlpha: 1 }); gsap.set(group.querySelectorAll("[data-reveal-item]"), { autoAlpha: 1 }); return; }
      const items = group.querySelectorAll("[data-reveal-item]");
      gsap.set(group, { autoAlpha: 1 });
      const inFooter = !!group.closest(".contact");
      gsap.fromTo(items, { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.95, ease: "power4.out", stagger: 0.08,
        scrollTrigger: { trigger: inFooter ? ".contact" : group, start: inFooter ? "top 80%" : "top 86%", once: true } });
    });
    gsap.utils.toArray("[data-reveal]:not([data-reveal-item])").forEach((el) => {
      const p = presets[el.dataset.reveal] || presets["fade-up"];
      gsap.set(el, { autoAlpha: 1 });
      gsap.fromTo(el, p.from, { ...p.to, duration: 0.9, ease: "power4.out", delay: Number(el.dataset.revealDelay || 0),
        scrollTrigger: { trigger: el, start: "top 90%", once: true } });
    });
    gsap.utils.toArray("[data-image-reveal]").forEach((fig) => {
      const img = fig.querySelector("img");
      gsap.set(fig, { autoAlpha: 1 });
      gsap.timeline({ scrollTrigger: { trigger: fig, start: "top 85%", once: true } })
        .fromTo(fig, { clipPath: "inset(50% round 50%)" }, { clipPath: "inset(0% round 50%)", duration: 1.2, ease: "power4.out" })
        .fromTo(img, { scale: 1.15 }, { scale: 1, duration: 1.4, ease: "power4.out" }, 0);
    });
  }

  /* ---------- counters ---------- */
  function initCounters(instant) {
    document.querySelectorAll("[data-count]").forEach((el) => {
      const end = Number(el.dataset.count);
      if (instant) { el.textContent = end; return; }
      const obj = { v: 0 };
      gsap.to(obj, { v: end, duration: 1.6, ease: "power3.out", onUpdate: () => (el.textContent = Math.round(obj.v)),
        scrollTrigger: { trigger: el, start: "top 88%", once: true } });
    });
  }

  /* ---------- work tabs ---------- */
  function initTabs() {
    const tabs = document.querySelectorAll("[data-tab]");
    const panels = Array.from(document.querySelectorAll("[data-panel]"));
    const lead = document.querySelector("[data-work-lead]");
    const section = document.querySelector(".work");
    if (!tabs.length) return;
    const items = (p) => p.querySelectorAll(".card, .minis li");
    const show = (key) => {
      const cur = document.querySelector(".work__panel.is-active");
      const next = document.querySelector(`[data-panel="${key}"]`);
      if (!next || cur === next) return;
      tabs.forEach((b) => { const on = b.dataset.tab === key; b.classList.toggle("is-active", on); b.setAttribute("aria-selected", String(on)); });
      section.dataset.pillarSection = key;
      const swap = () => {
        panels.forEach((p) => { if (p !== next) { p.classList.remove("is-active"); p.hidden = true; } });
        next.hidden = false; next.classList.add("is-active");
        if (lead) lead.textContent = next.dataset.lead || "";
        next.querySelectorAll(".card").forEach((c) => c.classList.add("is-in"));
        if (hasGsap && !reduce) {
          gsap.killTweensOf(items(next));
          gsap.fromTo(items(next), { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.8, ease: "power4.out", stagger: 0.06, overwrite: true, clearProps: "transform" });
          gsap.fromTo(lead, { y: 8, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, overwrite: true });
          ScrollTrigger.refresh();
        } else {
          gsap && gsap.set && gsap.set(items(next), { clearProps: "all" });
        }
      };
      if (hasGsap && !reduce && cur) {
        gsap.killTweensOf(items(cur));
        gsap.to(items(cur), { y: -16, autoAlpha: 0, duration: 0.24, ease: "power3.in", overwrite: true });
        /* pixel blocks close over the old panel, then a jagged rift opens on the new one */
        rift(cur, ACCENT[key], swap);
        const tb = document.querySelector(`[data-tab="${key}"]`);
        if (tb && section.fxPulse) { const r = tb.getBoundingClientRect(); section.fxPulse(r.left + r.width / 2, r.top + r.height / 2); }
      } else swap();
    };
    tabs.forEach((b) => b.addEventListener("click", () => show(b.dataset.tab)));
    tabs.forEach((b, i) => b.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); show(n.dataset.tab); }
    }));
  }

  /* ---------- cards: drawn charts start when the card is in view ---------- */
  function initCardsInView() {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
    }, { threshold: 0.25 });
    document.querySelectorAll(".card").forEach((c) => io.observe(c));
  }

  /* ---------- pillar accent follows the chapter in view ---------- */
  /* Accent colour goes on the few elements that read it, never on <html>: a root change restyles the whole page and drops frames. */
  let accentEls = null, heroAccent = null;
  const LOGO_HUE = { "#37d6c3": 0, "#f2b544": -128, "#b79cff": 86, "#ff8f6b": -152, "#9ef0a8": -44 };
  function setAccent(color) {
    if (!accentEls) accentEls = Array.from(document.querySelectorAll(".hero, .topbar, .progress, .cursor, .menu, .dslogo"));
    accentEls.forEach((el) => el.style.setProperty("--accent", color));
    /* the glass logo is teal in the source image: turn its hue to the accent */
    const logo = document.querySelector("[data-dslogo]");
    if (logo) logo.style.setProperty("--hue", (LOGO_HUE[color] || 0) + "deg");
  }
  function initPillarAccent() {
    gsap.utils.toArray("[data-pillar-section]").forEach((sec) => {
      ScrollTrigger.create({
        trigger: sec, start: "top 60%", end: "bottom 60%",
        onEnter: () => setAccent(ACCENT[sec.dataset.pillarSection]),
        onEnterBack: () => setAccent(ACCENT[sec.dataset.pillarSection]),
      });
    });
  }

  /* ---------- hero parallax on scroll ---------- */
  function initHeroScroll() {
    gsap.to("#globe, .hero__glow", { yPercent: 18, ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 1.2 } });
    initNameTravel();
  }
  /* The big hero name shrinks into the top bar as the page scrolls; the top-bar name stays hidden until it lands. */
  function initNameTravel() {
    const h = document.querySelector(".hero__name"), top = document.querySelector(".topbar__name"), content = document.querySelector(".hero__content");
    if (!h || !top) return;
    const lines = h.querySelectorAll(".hero__line"), l2 = lines[1], w1 = h.querySelector(".hero__word");
    h.style.transformOrigin = "0 0";
    let m = null, last = -1;
    const clamp01 = (x) => Math.max(0, Math.min(1, x));
    const measure = () => {
      h.style.transform = ""; if (l2) l2.style.transform = "";
      const sy = window.scrollY, hr = h.getBoundingClientRect(), tr = top.getBoundingClientRect(); scrollNow = sy;
      const fs = parseFloat(getComputedStyle(h).fontSize), s = parseFloat(getComputedStyle(top).fontSize) / fs;
      const lineH = l2 ? l2.getBoundingClientRect().top - lines[0].getBoundingClientRect().top : hr.height;
      m = { s, D: Math.max(60, hr.top + sy - tr.top), dx: tr.left - hr.left, dy: (tr.height - lineH * s) / 2,
        l2x: w1 ? w1.getBoundingClientRect().width + fs * 0.22 : 0, l2y: -lineH, heroH: document.querySelector(".hero").offsetHeight };
      last = -1;
    };
    /* the scroll position is kept from scroll events: reading it on every frame forced the browser to restyle the page mid-frame while the name was being written */
    let scrollNow = window.scrollY;
    window.addEventListener("scroll", () => { scrollNow = window.scrollY; }, { passive: true });
    const update = () => {
      const sy = scrollNow; if (sy === last || !m) return; last = sy;
      const p = clamp01(sy / m.D), e = p * p * (3 - 2 * p), swap = clamp01((p - 0.9) / 0.1);
      h.style.transform = `translate3d(${m.dx * e}px, ${m.dy * e}px, 0) scale(${1 + (m.s - 1) * e})`;
      const ex = clamp01(e / 0.5), ey = clamp01((e - 0.5) / 0.5);
      if (l2) l2.style.transform = `translate3d(${m.l2x * ex * (2 - ex)}px, ${m.l2y * ey * ey * (3 - 2 * ey)}px, 0)`;
      h.style.opacity = String(1 - swap);
      top.style.opacity = String(swap); top.style.visibility = swap > 0 ? "visible" : "hidden";
      content.style.setProperty("--hf", String(1 - 0.9 * clamp01(sy / (m.heroH * 0.7))));
    };
    measure(); update();
    window.addEventListener("resize", () => { measure(); update(); });
    window.addEventListener("load", () => { measure(); update(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); update(); });
    gsap.ticker.add(update);
  }

  /* ---------- dashboards: horizontal strip with arrows + drag ---------- */
  function initGallery() {
    const track = document.querySelector("[data-horizontal-track]");
    if (!track) return;
    const step = () => (track.querySelector(".shot")?.getBoundingClientRect().width || 600) + 32;
    document.querySelectorAll("[data-gal]").forEach((b) => b.addEventListener("click", () => track.scrollBy({ left: step() * Number(b.dataset.gal), behavior: "smooth" })));
    if (coarse) return;
    let down = false, startX = 0, startL = 0, moved = 0;
    track.addEventListener("pointerdown", (e) => { down = true; moved = 0; startX = e.clientX; startL = track.scrollLeft; track.classList.add("is-dragging"); });
    window.addEventListener("pointermove", (e) => { if (!down) return; const dx = e.clientX - startX; moved += Math.abs(dx); track.scrollLeft = startL - dx; });
    window.addEventListener("pointerup", () => { down = false; track.classList.remove("is-dragging"); });
    track.querySelectorAll("img").forEach((img) => img.setAttribute("draggable", "false"));
  }

  /* ---------- agents network ---------- */
  function buildNet() {
    const net = document.querySelector("[data-net]");
    if (!net) return null;
    const svg = net.querySelector("svg");
    const wrap = net.querySelector(".net__nodes");
    const NS = "http://www.w3.org/2000/svg";
    const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); Object.keys(attrs).forEach((k) => e.setAttribute(k, attrs[k])); svg.appendChild(e); return e; };
    const cx = 400, cy = 400, r = 290;
    mk("circle", { cx, cy, r, class: "ring" });
    mk("circle", { cx, cy, r: 150, class: "ring ring--spin" });
    mk("circle", { cx, cy, r: 218, class: "ring ring--spin ring--rev" });
    const nodes = AGENTS.map(([name, hint], i) => {
      const a = -Math.PI / 2 + (i / AGENTS.length) * Math.PI * 2;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      const line = mk("line", { x1: cx, y1: cy, x2: x, y2: y, class: "spoke" });
      const el = document.createElement("div");
      el.className = "node";
      el.style.setProperty("--d", (i * 0.3) + "s");
      el.innerHTML = `<span class="node__dot"></span><span class="node__label">${name}</span><span class="node__hint">${hint}</span>`;
      wrap.appendChild(el);
      return { x, y, el, line, a, i };
    });
    const trail = [0, 1, 2, 3].map((k) => { const c = mk("circle", { r: 5.5 - k, cx, cy, class: "packet" }); c.style.opacity = "0"; return c; });
    const core = document.createElement("div");
    core.className = "node node--core";
    core.innerHTML = `<span class="node__dot"></span><span class="node__label">Orchestrator</span>`;
    core.style.left = "50%"; core.style.top = "50%";
    wrap.appendChild(core);
    return { net, nodes, cx, cy, core, trail };
  }
  function initAgents() {
    const built = buildNet();
    if (!built) return;
    const { net, nodes, cx, cy, core, trail } = built;
    const place = () => {
      const w = net.clientWidth, h = net.clientHeight;
      nodes.forEach((n) => { n.el.style.left = (n.x / 800 * w) + "px"; n.el.style.top = (n.y / 800 * h) + "px"; });
    };
    place();
    window.addEventListener("resize", place);
    const term = document.querySelector("[data-term]");
    const lines = term ? Array.from(term.querySelectorAll("[data-line]")) : [];
    const prog = term ? term.querySelector("[data-term-prog]") : null;
    const GATE = nodes.length;
    const C = { x: cx, y: cy };
    const t0 = performance.now();
    let on = false, step = -1, stepT = 0, timer = null;
    const io = new IntersectionObserver((e) => { on = e[0].isIntersecting; }, { threshold: 0.1 });
    io.observe(net.closest(".agents__stage") || net);
    const lerp = (a, b, p) => ({ x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p });
    /* The packet relays: last agent hands back to the orchestrator, which hands to the next one. */
    function at(p) {
      if (step < 0) return C;
      p = Math.max(0, Math.min(1, p));
      const from = step === 0 ? C : nodes[step - 1];
      const to = step === GATE ? C : nodes[step];
      if (step === 0 || step === GATE) return lerp(from, to, p);
      return p < 0.5 ? lerp(from, C, p * 2) : lerp(C, to, (p - 0.5) * 2);
    }
    gsap.ticker.add(() => {
      if (!on) return;
      const now = performance.now(), t = (now - t0) / 1000;
      nodes.forEach((n, i) => {
        const fx = Math.sin(t * 0.6 + i) * 5, fy = Math.cos(t * 0.5 + i * 1.3) * 5;
        n.el.style.transform = `translate(calc(-50% + ${fx}px), calc(-50% + ${fy}px))`;
      });
      const p = (now - stepT) / 950;
      const fade = p > 1 ? Math.max(0, 1 - (p - 1) * 4) : 1;
      trail.forEach((c, k) => {
        const q = p - k * 0.05, pt = at(q);
        c.setAttribute("cx", pt.x); c.setAttribute("cy", pt.y);
        c.style.opacity = (step < 0 || q < 0) ? "0" : String((1 - k * 0.24) * fade);
      });
    });
    function setStep(s) {
      step = s; stepT = performance.now();
      nodes.forEach((n, i) => {
        n.el.classList.toggle("is-active", i === s);
        n.el.classList.toggle("is-done", i < s);
        n.line.classList.toggle("is-live", s >= 0 && (i === s || i === s - 1));
      });
      core.classList.toggle("is-wait", s === GATE);
      core.classList.remove("is-ok");
      lines.forEach((l, i) => l.classList.toggle("is-on", i <= s));
      if (prog) prog.style.transform = `scaleX(${(s + 1) / (GATE + 1)})`;
    }
    function next() {
      if (!on) { timer = setTimeout(next, 500); return; }
      if (step >= GATE) { if (term) term.classList.remove("is-approved"); setStep(-1); timer = setTimeout(next, 700); return; }
      setStep(step + 1);
      timer = setTimeout(next, step === GATE ? 5200 : 1500);
    }
    timer = setTimeout(next, 600);
    if (term) term.addEventListener("approved", () => {
      clearTimeout(timer);
      core.classList.remove("is-wait"); core.classList.add("is-ok");
      timer = setTimeout(next, 2600);
    });
    if (!coarse) {
      const stage = net.closest(".agents__stage") || net;
      const svg = net.querySelector("svg"), wrap = net.querySelector(".net__nodes");
      const sx = gsap.quickTo(svg, "x", { duration: 0.9, ease: "power3.out" }), sy = gsap.quickTo(svg, "y", { duration: 0.9, ease: "power3.out" });
      const wx = gsap.quickTo(wrap, "x", { duration: 0.9, ease: "power3.out" }), wy = gsap.quickTo(wrap, "y", { duration: 0.9, ease: "power3.out" });
      stage.addEventListener("pointermove", (e) => {
        const r = stage.getBoundingClientRect();
        const mx = (e.clientX - r.left) / r.width - 0.5, my = (e.clientY - r.top) / r.height - 0.5;
        sx(mx * 12); sy(my * 12); wx(mx * 26); wy(my * 26);
      });
      stage.addEventListener("pointerleave", () => { sx(0); sy(0); wx(0); wy(0); });
      document.querySelectorAll(".crew").forEach((c) => c.addEventListener("pointermove", (e) => {
        const r = c.getBoundingClientRect();
        c.style.setProperty("--mx", (e.clientX - r.left) + "px"); c.style.setProperty("--my", (e.clientY - r.top) + "px");
      }));
    }
  }
  /* The Approve button on the run log. Bound on both the motion and the no-motion path. */
  /* Ads card, cinema cut: a brand title card, then the ads pull into focus over a blurred backdrop of themselves and turn through each format. */
  function initAdgen() {
    const root = document.querySelector("[data-adgen]");
    if (!root) return;
    const ticks = Array.from(root.querySelectorAll(".cine__ticks li")), label = root.querySelector("[data-adgen-label]");
    const brand = root.querySelector("[data-cine-brand]"), goal = root.querySelector("[data-cine-goal]");
    const NAMES = ["Brief", "Brand kit", "Concepts", "Copy per placement", "AI images", "Every size", "QA + export"];
    const SETS = [
      ["Barking Dog Media", "Meta ads. Goal: more booked jobs.", "ad-story", "ad-35", "ad-hero"],
      ["Slateline Roofing", "Demo brand. Goal: free roof checks booked.", "roof-story", "roof-offer", "roof-hero"],
      ["Brightwall Painters", "Demo brand. Goal: fixed-price quotes.", "paint-story", "paint-offer", "paint-hero"],
    ];
    const ads = Array.from(root.querySelectorAll(".cine__ad")), imgs = ads.map((a) => a.querySelector("img"));
    const reel = Array.from(root.querySelectorAll(".cine__reel li")), bgs = Array.from(root.querySelectorAll("[data-cine-bg]"));
    /* ads are [story, offer, hero]; reel is [feed (hero), offer, story] */
    const REEL = [2, 1, 0];
    let pos = ["r", "l", "c"], bgIx = 0, seen = 0;
    const place = () => {
      ads.forEach((a, i) => { a.dataset.pos = pos[i]; });
      const c = pos.indexOf("c");
      reel.forEach((li, k) => { li.classList.toggle("is-cur", k === REEL[c]); });
      bgIx = 1 - bgIx; bgs[bgIx].style.backgroundImage = `url("${imgs[c].getAttribute("src")}")`;
      bgs[bgIx].classList.add("is-on"); bgs[1 - bgIx].classList.remove("is-on");
    };
    const turn = () => { pos = pos.map((p) => (p === "c" ? "l" : p === "l" ? "r" : "c")); place(); reel[REEL[pos.indexOf("c")]].classList.add("is-seen"); };
    const show = (s) => {
      ticks.forEach((li, i) => { li.classList.toggle("is-on", i <= s); li.classList.toggle("is-now", i === s); });
      root.classList.toggle("is-title", s >= 0 && s < 4); root.classList.toggle("is-gen", s >= 4); root.classList.toggle("is-sized", s >= 5); root.classList.toggle("is-done", s >= 6);
      label.textContent = s < 0 ? "Waiting for a brief" : `Step ${s + 1} of 7: ${NAMES[s]}`;
    };
    place();
    if (html.classList.contains("no-motion")) { show(6); reel.forEach((li) => li.classList.add("is-seen")); return; }
    let on = false, run = 0, setIx = 0;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    async function loop() {
      const id = ++run;
      while (id === run) {
        show(-1); reel.forEach((li) => li.classList.remove("is-seen"));
        await wait(260);
        const set = SETS[setIx % SETS.length]; setIx += 1;
        brand.textContent = set[0]; goal.textContent = set[1];
        imgs.forEach((im, i) => { const src = "assets/ads/" + set[i + 2] + ".jpg"; if (im.getAttribute("src") !== src) { im.loading = "eager"; im.src = src; } });
        pos = ["r", "l", "c"]; place();
        while (!on && id === run) await wait(300);
        for (const s of [0, 1, 2, 3]) { if (id !== run) return; show(s); await wait(s === 0 ? 420 : 250); }
        await Promise.all(imgs.map((im) => (im.decode ? im.decode().catch(() => {}) : null)));
        if (id !== run) return;
        show(4); reel[REEL[pos.indexOf("c")]].classList.add("is-seen"); await wait(900);
        show(5); turn(); await wait(850); turn(); await wait(850); turn(); await wait(500);
        show(6); await wait(1600);
      }
    }
    new IntersectionObserver((e) => { on = e[0].isIntersecting; }, { threshold: 0.3 }).observe(root);
    loop();
    afterIntro(() => SETS.slice(1).forEach((set) => set.slice(2).forEach((n) => { const im = new Image(); im.src = "assets/ads/" + n + ".jpg"; })), 2500);
    ads.forEach((a, i) => a.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); while (pos[i] !== "c") turn(); }));
    if (!coarse) {
      const box = root.querySelector("[data-adgen-ads]");
      root.addEventListener("pointermove", (e) => { const r = root.getBoundingClientRect(); box.style.setProperty("--tx", ((e.clientX - r.left) / r.width - 0.5).toFixed(3)); box.style.setProperty("--ty", ((e.clientY - r.top) / r.height - 0.5).toFixed(3)); });
      root.addEventListener("pointerleave", () => { box.style.setProperty("--tx", "0"); box.style.setProperty("--ty", "0"); });
    }
  }
  /* DS logo in 3D: the mark is stacked in layers to give it thickness, tilts toward the cursor, spins on load and on hover. Colour follows the page accent. */
  function initLogo() {
    const el = document.querySelector("[data-dslogo]");
    if (!el) return;
    const box = el.querySelector(".dslogo__3d");
    if (html.classList.contains("no-motion")) return;
    /* hover: the live metal fades out and arrives again from its top left corner (logo3d.js) */
    const play = () => { if (window.LogoPlay) window.LogoPlay(); };
    el.addEventListener("pointerenter", play);
    if (coarse) { el.classList.add("is-idle"); return; }
    let raf = 0, tx = 0, ty = 0;
    window.addEventListener("pointermove", (e) => {
      tx = e.clientX / window.innerWidth - 0.5; ty = e.clientY / window.innerHeight - 0.5;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; box.style.setProperty("--tx", tx.toFixed(3)); box.style.setProperty("--ty", ty.toFixed(3)); });
    }, { passive: true });
    window.addEventListener("scroll", () => { if (window.scrollY < window.innerHeight * 0.55 && heroAccent) setAccent(heroAccent); }, { passive: true });
  }
  /* Polish: skill chips pop in one after another when their group scrolls into view */
  function initChips() {
    const groups = document.querySelectorAll(".group");
    if (!groups.length || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }), { threshold: 0.2 });
    groups.forEach((g) => { g.querySelectorAll("li").forEach((li, i) => li.style.setProperty("--i", i)); io.observe(g); });
  }
  function initApprove() {
    const term = document.querySelector("[data-term]");
    const btn = term && term.querySelector("[data-approve]");
    if (!btn) return;
    btn.addEventListener("click", () => {
      if (term.classList.contains("is-approved")) return;
      term.classList.add("is-approved");
      term.dispatchEvent(new CustomEvent("approved"));
    });
  }
  /* Live examples: tab switcher, WhatsApp reply demo, voice call demo. Bound on both paths. */
  function initDemos() {
    const tabs = Array.from(document.querySelectorAll("[data-demo-tab]"));
    const panels = Array.from(document.querySelectorAll("[data-demo]"));
    if (!tabs.length) return;
    const audio = document.querySelector("[data-call-audio]");
    let chatStarted = false;
    tabs.forEach((tab) => tab.addEventListener("click", () => {
      const key = tab.dataset.demoTab;
      tabs.forEach((t) => { const onTab = t === tab; t.classList.toggle("is-active", onTab); t.setAttribute("aria-selected", String(onTab)); });
      panels.forEach((p) => { p.hidden = p.dataset.demo !== key; });
      if (audio && key !== "voice") audio.pause();
      window.dispatchEvent(new Event("resize"));
      if (key === "chat" && !chatStarted) { chatStarted = true; chatIntro(); }
    }));

    /* WhatsApp-style reply agent */
    const body = document.querySelector("[data-chat-body]");
    const trace = document.querySelector("[data-chat-trace]");
    const chips = Array.from(document.querySelectorAll("[data-chip]"));
    const reset = document.querySelector("[data-chat-reset]");
    const status = document.querySelector("[data-chat-status]");
    const phone = document.querySelector("[data-chat]");
    let run = 0, inView = false;
    /* Plays by itself like a live chat until the visitor taps something. Off when motion is reduced. */
    let auto = !html.classList.contains("no-motion");
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const clock = () => { const d = new Date(); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
    function bubble(side, text) {
      const d = document.createElement("div");
      d.className = "msg msg--" + side;
      if (text === null) { d.classList.add("msg--typing"); d.innerHTML = "<i></i><i></i><i></i>"; }
      else {
        d.textContent = text;
        const meta = document.createElement("span"); meta.className = "msg__meta"; meta.textContent = clock();
        if (side === "me") { const tick = document.createElement("b"); tick.textContent = "\u2713\u2713"; meta.appendChild(tick); setTimeout(() => d.classList.add("is-read"), 700); }
        d.appendChild(meta);
      }
      body.appendChild(d); body.scrollTop = body.scrollHeight;
      return d;
    }
    function log(tool, text, warn) {
      const li = document.createElement("li");
      li.className = "is-on" + (warn ? " is-warn" : "");
      const b = document.createElement("b"); b.textContent = String(trace.children.length + 1).padStart(2, "0");
      const em = document.createElement("em"); em.textContent = tool;
      li.appendChild(b); li.appendChild(em); li.appendChild(document.createTextNode(text));
      trace.appendChild(li);
      trace.scrollTop = trace.scrollHeight;
    }
    async function agentSays(id, steps, text) {
      await wait(450); if (id !== run) return false;
      const typing = bubble("them", null);
      if (status) { status.textContent = "typing\u2026"; status.classList.add("is-typing"); }
      for (const st of steps) { await wait(620); if (id !== run) return false; log(st[0], st[1], st[2]); }
      await wait(850); if (id !== run) return false;
      typing.remove(); bubble("them", text); log("reply", "sent on WhatsApp");
      if (status) { status.textContent = "online"; status.classList.remove("is-typing"); }
      return true;
    }
    const REPLIES = {
      book: ["Book me in for 2 pm please", [["calendar", "Saturday 2:00 pm is free, booked"], ["reminder", "set for Friday"]], "Done. Saturday at 2:00 pm is yours. I'll send a reminder the day before."],
      price: ["How much is a cut?", [["price list", "read from the shop's own list"]], "A cut is €25. Cut and beard is €35."],
      human: ["Can I talk to a person?", [["handover", "chat passed to Sam, agent stops here", true]], "No problem. I've passed this chat to Sam. He'll reply here shortly."],
    };
    async function chatIntro() {
      if (!body) return;
      const id = ++run;
      body.innerHTML = ""; trace.innerHTML = "";
      chips.forEach((c) => { c.disabled = true; c.classList.remove("is-used"); });
      await wait(500); if (id !== run) return;
      bubble("me", "Hi, are you open Saturday?"); log("inbox", "new WhatsApp message read");
      const done = await agentSays(id, [["knowledge", "opening hours looked up"]], "Hi! Yes, Saturday 9 to 5. Want me to book you in?");
      if (done) { chips.forEach((c) => { c.disabled = false; }); if (auto) autoplay(id); }
    }
    async function ask(chip) {
      const r = REPLIES[chip.dataset.chip]; if (!r || chip.classList.contains("is-used")) return;
      const id = run;
      chips.forEach((c) => { c.disabled = true; });
      chip.classList.add("is-used");
      bubble("me", r[0]); log("inbox", "new WhatsApp message read");
      const done = await agentSays(id, r[1], r[2]);
      if (done) chips.forEach((c) => { c.disabled = c.classList.contains("is-used"); });
    }
    async function autoplay(id) {
      while (auto && id === run) {
        const nextChip = chips.find((c) => !c.classList.contains("is-used"));
        if (!nextChip) { await wait(7000); if (auto && id === run) chatIntro(); return; }
        await wait(1900);
        while (!inView && auto && id === run) await wait(500);
        if (!auto || id !== run) return;
        nextChip.classList.add("is-tap"); await wait(380); nextChip.classList.remove("is-tap");
        if (!auto || id !== run) return;
        await ask(nextChip);
      }
    }
    chips.forEach((chip) => chip.addEventListener("click", () => { auto = false; ask(chip); }));
    if (reset) reset.addEventListener("click", () => { auto = false; chatIntro(); });
    if (phone) new IntersectionObserver((e) => {
      inView = e[0].isIntersecting;
      if (inView && !chatStarted) { chatStarted = true; chatIntro(); }
    }, { threshold: 0.35 }).observe(phone);

    /* Voice agent call */
    const call = document.querySelector("[data-call]");
    const play = document.querySelector("[data-call-play]");
    const bars = document.querySelector("[data-call-bars]");
    const script = Array.from(document.querySelectorAll("[data-call-lines] li"));
    if (bars) for (let i = 0; i < 28; i += 1) { const b = document.createElement("i"); b.style.setProperty("--h", (0.25 + Math.abs(Math.sin(i * 1.7)) * 0.75).toFixed(2)); b.style.setProperty("--dl", (-(i % 7) * 0.13).toFixed(2) + "s"); bars.appendChild(b); }
    if (audio && play && call) {
      const sync = () => {
        const t = audio.currentTime; let who = "";
        script.forEach((li, i) => {
          const start = Number(li.dataset.t), end = i + 1 < script.length ? Number(script[i + 1].dataset.t) : 1e9;
          const now = !audio.paused && t >= start && t < end;
          li.classList.toggle("is-on", t >= start && (t > 0 || !audio.paused));
          li.classList.toggle("is-now", now);
          if (now) who = li.dataset.who;
        });
        call.dataset.who = who;
      };
      const state = () => { const on = !audio.paused && !audio.ended; call.classList.toggle("is-playing", on); play.setAttribute("aria-pressed", String(on)); play.textContent = on ? "Pause" : (audio.currentTime > 0 && !audio.ended ? "Resume" : "Play the call"); sync(); };
      play.addEventListener("click", () => { if (audio.paused) { if (audio.ended) audio.currentTime = 0; audio.play().catch(() => {}); } else audio.pause(); });
      ["play", "pause", "ended"].forEach((ev) => audio.addEventListener(ev, state));
      audio.addEventListener("timeupdate", sync);
      new IntersectionObserver((e) => { if (!e[0].isIntersecting) audio.pause(); }, { threshold: 0.05 }).observe(call);
    }
  }

  /* ---------- HQ video: play only while on screen ---------- */
  function initHqVideo() {
    const vids = Array.from(document.querySelectorAll("[data-hq-video]"));
    if (!vids.length) return;
    const seen = new Map();
    const sync = () => vids.forEach((v) => { if (!v.hidden && seen.get(v)) v.play().catch(() => {}); else v.pause(); });
    const io = new IntersectionObserver((e) => { e.forEach((x) => seen.set(x.target, x.isIntersecting)); sync(); }, { threshold: 0.25 });
    vids.forEach((v) => io.observe(v));
    const tabs = Array.from(document.querySelectorAll("[data-hq-tab]"));
    tabs.forEach((tab) => tab.addEventListener("click", () => {
      const key = tab.dataset.hqTab;
      tabs.forEach((t) => { const on = t === tab; t.classList.toggle("is-active", on); t.setAttribute("aria-selected", String(on)); });
      document.querySelectorAll("[data-hq] [data-hq-view]").forEach((el) => { el.hidden = el.dataset.hqView !== key; });
      vids.forEach((v) => { if (!v.hidden) seen.set(v, true); });
      sync();
    }));
  }
  /* Hero film: a smoke loop behind the globe. Fetched after the page has loaded, so it never slows first paint. */
  /* Decode below-the-fold images one by one after the page has loaded, so scrolling never waits on a decode. */
  function initWarmImages() {
    if (navigator.connection && navigator.connection.saveData) return;
    const go = async () => {
      for (const img of Array.from(document.querySelectorAll("img[loading='lazy']"))) {
        img.loading = "eager";
        try { await img.decode(); } catch (e) {}
        await new Promise((r) => setTimeout(r, 60));
      }
    };
    const start = () => afterIntro(go, 2500);
    if (document.readyState === "complete") start(); else window.addEventListener("load", start, { once: true });
  }
  /* Background fetching and decoding wait until the intro has landed and the name is written: doing it during the name made the writing stutter. */
  function afterIntro(fn, extra) {
    const t0 = performance.now();
    const check = () => { if (html.classList.contains("loaded") || html.classList.contains("no-motion") || performance.now() - t0 > 12000) setTimeout(fn, extra || 0); else setTimeout(check, 250); };
    check();
  }
  function initHeroFilm() {
    const film = document.querySelector("[data-hero-film]");
    const v = film && film.querySelector("video");
    if (!v) return;
    if (navigator.connection && navigator.connection.saveData) return;
    /* The smoke is started by a tiny inline script right after the film tag, so it is there from the first frame. */
    if (!v.getAttribute("src")) {
      v.src = v.dataset.src;
      v.addEventListener("playing", () => film.classList.add("is-on"), { once: true });
    }
    v.play().catch(() => {});
    new IntersectionObserver((e) => { if (e[0].isIntersecting) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.05 }).observe(film);
  }

  /* ---------- marquee ---------- */
  function initMarquee() {
    const track = document.querySelector("[data-marquee]");
    if (!track) return;
    track.innerHTML += track.innerHTML;
    /* the width is measured once and kept: reading it on every frame forced a full page layout each time, which made the hero name lag while it was written */
    let w = 0;
    const size = () => { w = track.scrollWidth / 2; };
    const half = () => w || 1;
    size();
    const tween = gsap.to(track, { x: () => -half(), duration: 28, ease: "none", repeat: -1, paused: true, modifiers: { x: (x) => (parseFloat(x) % half()) + "px" } });
    let rz = 0; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { size(); tween.invalidate(); }, 200); });
    window.addEventListener("load", size);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { size(); tween.invalidate(); });
    /* it only runs while it is on screen */
    new IntersectionObserver((e) => { if (e[0].isIntersecting) tween.play(); else tween.pause(); }, { rootMargin: "200px 0px" }).observe(track);
    ScrollTrigger.create({ onUpdate: (self) => { const v = Math.min(Math.abs(self.getVelocity()) / 600, 4); gsap.to(tween, { timeScale: 1 + v, duration: 0.4, overwrite: true }); gsap.to(tween, { timeScale: 1, duration: 1.4, delay: 0.4, overwrite: false }); } });
  }

  /* ---------- top bar: glass once scrolled ---------- */
  function initTopbar() {
    const bar = document.querySelector(".topbar");
    if (!bar) return;
    /* the page root carries the same flag for the corner logo: a ":has()" rule on the root made the browser restyle the whole page whenever any element was added or removed */
    ScrollTrigger.create({ start: 80, onEnter: () => { bar.classList.add("is-scrolled"); html.classList.add("is-scrolled"); }, onLeaveBack: () => { bar.classList.remove("is-scrolled"); html.classList.remove("is-scrolled"); } });
  }

  /* ---------- scroll progress ---------- */
  function initProgress() {
    const bar = document.querySelector("[data-progress]");
    if (!bar) return;
    gsap.to(bar, { scaleX: 1, ease: "none", scrollTrigger: { trigger: document.body, start: "top top", end: "bottom bottom", scrub: 0.3 } });
  }

  /* ---------- card tilt (max 4deg) ---------- */
  function initTilt() {
    if (coarse) return;
    gsap.utils.toArray(".card").forEach((card) => {
      const rx = gsap.quickTo(card, "rotateX", { duration: 0.6, ease: "power3.out" });
      const ry = gsap.quickTo(card, "rotateY", { duration: 0.6, ease: "power3.out" });
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        rx(-py * 4); ry(px * 4);
      });
      card.addEventListener("pointerleave", () => { rx(0); ry(0); });
      gsap.set(card, { transformPerspective: 1400 });
    });
  }

  /* ---------- hero name: written word by word by a pen of light ----------
     Each word gets its own pass: a glowing pen runs along it, every letter ignites (teal glow, blur, lift)
     just behind the pen and cools to white; after the second word one shimmer runs over the whole name. */
  function writeName() {
    const tl = gsap.timeline();
    const h = document.querySelector(".hero__name");
    const words = Array.from(document.querySelectorAll(".hero__word"));
    if (!h || !words.length) return tl;
    /* the pen floats on its own fixed layer: inside the 3D-tilted letters it forced a big layer rebuild (a 0.25 s freeze) */
    const pen = document.createElement("i"); pen.className = "hero__pen"; pen.setAttribute("aria-hidden", "true"); pen.style.position = "fixed"; pen.style.zIndex = "60"; document.body.appendChild(pen);
    /* warm-up: draw the pen once, almost invisible and off to the side, while the smoke opens, so its first draw never costs a frame mid-name */
    gsap.set(pen, { x: -40, y: 40, height: 160, opacity: 0.01 });
    const STEP = 0.085, GAP = 0.22;   /* seconds per letter, pause between the two words */
    const all = words.flatMap((w) => Array.from(w.querySelectorAll(".hero__ch")));
    all.forEach((l) => { l.dataset.ch = l.textContent; });
    /* outline first (the ::before ghost), then liquid light fills each glyph from the bottom (see .is-writing in styles.css) */
    tl.add(() => { measure(); h.classList.add("is-writing"); }, 0);
    all.forEach((l) => { l.style.setProperty("--f", "-8%"); l.style.setProperty("--ol", "0"); });
    gsap.set(all, { transformPerspective: 700, transformOrigin: "50% 100%" });
    /* Measure every letter and word ONCE, and build all the sparks up front.
       (Measuring and adding elements letter by letter forced 13 full-page layouts and made the name lag.) */
    let geo = null;
    const measure = () => {
      if (geo) return geo;
      const hr = h.getBoundingClientRect();
      geo = { hr, letters: new Map(), words: new Map(), sparks: new Map() };
      all.forEach((l) => geo.letters.set(l, l.getBoundingClientRect()));
      words.forEach((w) => geo.words.set(w, w.getBoundingClientRect()));
      const frag = document.createDocumentFragment();
      all.forEach((l) => { const list = []; for (let i = 0; i < 4; i++) { const sp = document.createElement("i"); sp.className = "hero__spark";   /* 4 a letter: each spark is its own moving layer, and 7 a letter was heavy on slow graphics cards */ sp.style.opacity = "0"; frag.appendChild(sp); list.push(sp); } geo.sparks.set(l, list); });
      h.appendChild(frag);
      return geo;
    };
    const sparks = (l) => {   /* a small burst where the pen touches the letter */
      const g = measure(), hr = g.hr, r = g.letters.get(l);
      g.sparks.get(l).forEach((sp) => {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 40 + Math.random() * 70;
        gsap.set(sp, { x: r.right - hr.left, y: r.top - hr.top + r.height * (0.3 + Math.random() * 0.4), scale: 0.6 + Math.random() * 0.8, opacity: 1 });
        gsap.to(sp, { x: `+=${Math.cos(a) * v}`, y: `+=${Math.sin(a) * v + 30}`, opacity: 0, scale: 0.1, duration: 0.55 + Math.random() * 0.4, ease: "power2.out", onComplete: () => sp.remove() });
      });
    };
    let at = 0;
    words.forEach((w) => {
      const letters = Array.from(w.querySelectorAll(".hero__ch"));
      const run = letters.length * STEP + 0.12;
      tl.add(() => {   /* measured once at play time, so fonts and layout are final */
        const g = measure(), hr = g.hr, wr = g.words.get(w);
        const ph = wr.height * 0.74;
        gsap.set(pen, { x: wr.left - 6, y: wr.top + (wr.height - ph) / 2, height: ph, opacity: 0 });   /* viewport spots: the page cannot scroll during the intro */
        gsap.timeline()
          .to(pen, { opacity: 1, duration: 0.08 })
          .to(pen, { x: wr.right + 4, duration: run, ease: "none" }, 0)
          .to(pen, { opacity: 0, duration: 0.25, ease: "power2.out" }, run - 0.05);
      }, at);
      letters.forEach((l, i) => tl.add(() => sparks(l), at + 0.06 + i * STEP));
      /* 1. the glowing outline flips up into place */
      tl.fromTo(letters,
        { opacity: 0, yPercent: 18, rotateX: -80 },   /* no blur: a blur on each big letter made the end of the name lag */
        { opacity: 1, yPercent: 0, rotateX: 0, duration: 0.55, ease: "back.out(1.6)", stagger: STEP, onStart: function () { this.targets().forEach((l) => l.style.setProperty("--ol", "1")); } }, at + 0.02);
      /* 2. light pours in from the bottom */
      /* (the two custom properties are written straight to each letter from a plain number: letting GSAP tween them made it read the computed style of every letter mid-name, a forced restyle each time) */
      letters.forEach((l, i) => {
        const f = { v: -8 }, o = { v: 1 };
        tl.to(f, { v: 115, duration: 0.6, ease: "power2.inOut", onUpdate: () => l.style.setProperty("--f", f.v.toFixed(1) + "%") }, at + 0.24 + i * STEP);
        /* 3. the outline melts away */
        tl.to(o, { v: 0, duration: 0.6, ease: "power1.out", onUpdate: () => l.style.setProperty("--ol", o.v.toFixed(3)) }, at + 0.75 + i * STEP);
      });
      at += run + GAP;
    });
    /* finished: the filled letters already look like plain text, so the swap back is invisible.
       (The old glow wave repainted every letter for a second and made the ending lag.) */
    tl.add(() => { h.classList.remove("is-writing"); gsap.set(all, { clearProps: "transform" }); all.forEach((l) => { l.style.removeProperty("--f"); l.style.removeProperty("--ol"); }); pen.remove(); }, at + 0.75);
    return tl;
  }

  /* ---------- hero name: per-letter ---------- */
  function splitLetters(el) {
    const text = el.textContent; el.textContent = ""; el.setAttribute("aria-label", text);
    return Array.from(text).map((ch) => { const s = document.createElement("span"); s.className = "hero__ch"; s.textContent = ch; s.setAttribute("aria-hidden", "true"); el.appendChild(s); return s; });
  }

  /* ---------- kinetic chapter headings ---------- */
  function initKinetic() {
    if (window.innerWidth <= 760) return;
    gsap.utils.toArray(".work__head h2, .gallery__head h2, .agents__head h2, .more__head h2").forEach((h) => {
      gsap.fromTo(h, { x: 40 }, { x: -24, ease: "none", force3D: true,
        scrollTrigger: { trigger: h, start: "top bottom", end: "bottom top", scrub: 1.2 } });
    });
  }

  /* ---------- footer letters wave on hover ---------- */
  function initFooterLetters() {
    const line = document.querySelector(".contact__mail-line span");
    if (!line) return;
    const letters = Array.from(line.textContent).map((ch) => { const s = document.createElement("span"); s.textContent = ch === " " ? " " : ch; s.style.display = "inline-block"; s.style.willChange = "transform"; return s; });
    line.textContent = ""; letters.forEach((l) => line.appendChild(l));
    const a = document.querySelector(".contact__mail");
    a.addEventListener("pointerenter", () => gsap.fromTo(letters, { y: 0 }, { y: -18, duration: 0.45, ease: "power3.out", stagger: { each: 0.03, yoyo: true, repeat: 1 } }));
  }

  /* ---------- footer takeover ---------- */
  function initFooter() {
    const line = document.querySelector(".contact__mail-line span");
    gsap.set(line, { yPercent: 100 });
    gsap.to(line, { yPercent: 0, duration: 1.2, ease: "power4.out",
      scrollTrigger: { trigger: ".contact", start: "top 70%", once: true } });
    gsap.fromTo(".contact", { borderRadius: "48px 48px 0 0" }, { borderRadius: "0px 0px 0 0", ease: "none",
      scrollTrigger: { trigger: ".contact", start: "top bottom", end: "top 30%", scrub: 1 } });
  }

  /* ---------- magnetic + cursor + mouse parallax ---------- */
  function initMagnetic() {
    if (coarse) return;
    gsap.utils.toArray("[data-magnetic]").forEach((el) => {
      const strength = Number(el.dataset.magnetic || 0.22);
      const xTo = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
      const yTo = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * strength);
        yTo((e.clientY - r.top - r.height / 2) * strength);
      });
      el.addEventListener("pointerleave", () => { xTo(0); yTo(0); });
    });
  }
  function initCursor() {
    if (coarse) return;
    const cursor = document.querySelector("[data-cursor]");
    if (!cursor) return;
    html.classList.add("has-cursor");
    const label = cursor.querySelector("[data-cursor-label]");
    const xTo = gsap.quickTo(cursor, "x", { duration: 0.32, ease: "power3.out" });
    const yTo = gsap.quickTo(cursor, "y", { duration: 0.32, ease: "power3.out" });
    document.addEventListener("pointermove", (e) => { xTo(e.clientX); yTo(e.clientY); });
    document.querySelectorAll("[data-cursor-label]").forEach((t) => {
      if (cursor.contains(t)) return;
      t.addEventListener("pointerenter", () => { label.textContent = t.dataset.cursorLabel || ""; cursor.classList.add("is-label"); });
      t.addEventListener("pointerleave", () => { cursor.classList.remove("is-label"); });
    });
    document.querySelectorAll("a, button").forEach((t) => {
      if (t.hasAttribute("data-cursor-label")) return;
      /* the cursor disc steps aside on the logo: it used to cover the whole mark */
      const big = t.hasAttribute("data-dslogo") ? 0 : 2.2;
      t.addEventListener("pointerenter", () => gsap.to(cursor, { scale: big, duration: big ? 0.35 : 0.18 }));
      t.addEventListener("pointerleave", () => gsap.to(cursor, { scale: 1, duration: 0.35 }));
    });
    document.addEventListener("pointerdown", () => gsap.to(cursor, { scale: 0.7, duration: 0.15 }));
    document.addEventListener("pointerup", () => gsap.to(cursor, { scale: 1, duration: 0.35 }));
  }
  function initMouseParallax() {
    if (coarse) return;
    gsap.utils.toArray("[data-mouse-parallax]").forEach((sec) => {
      const layers = Array.from(sec.querySelectorAll("[data-mouse-depth]")).map((l) => ({
        d: Number(l.dataset.mouseDepth || 0.04),
        x: gsap.quickTo(l, "x", { duration: 0.9, ease: "power3.out" }),
        y: gsap.quickTo(l, "y", { duration: 0.9, ease: "power3.out" }),
      }));
      sec.addEventListener("pointermove", (e) => {
        const r = sec.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        layers.forEach((l) => { l.x(x * l.d); l.y(y * l.d); });
      });
      sec.addEventListener("pointerleave", () => layers.forEach((l) => { l.x(0); l.y(0); }));
    });
  }

  /* ---------- globe follows the pointer anywhere over the hero ---------- */
  function initGlobePointer() {
    if (coarse || !window.Globe) return;
    const hero = document.querySelector(".hero");
    hero.addEventListener("pointermove", (e) => window.Globe.setPointer(e.clientX, e.clientY, true));
    hero.addEventListener("pointerleave", (e) => window.Globe.setPointer(e.clientX, e.clientY, false));
  }

  /* ---------- dot matrix reveal: screenshots and the photo grow out of dots, like the globe ---------- */
  function initDots() {
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const im = e.target; io.unobserve(im);
      const run = () => { im.classList.add("is-dots"); im.addEventListener("animationend", () => im.classList.remove("is-dots"), { once: true }); setTimeout(() => im.classList.remove("is-dots"), 1600); };
      if (im.complete && im.naturalWidth) run(); else im.addEventListener("load", run, { once: true });
    }), { threshold: 0.15 });
    /* panels behind a tab get the rift instead */
    document.querySelectorAll(".device img, .about__photo img").forEach((im) => { if (!im.closest("[data-panel][hidden]")) io.observe(im); });
  }

  /* ---------- warped grid: a faint grid behind a section that bends around the cursor and ripples on a click ---------- */
  function initGrid() {
    document.querySelectorAll(".work, .skills").forEach((sec) => {
      const wrap = document.createElement("div"), cv = document.createElement("canvas");
      wrap.className = "fxgrid"; wrap.setAttribute("aria-hidden", "true"); wrap.appendChild(cv); sec.prepend(wrap);
      const ctx = cv.getContext("2d"); if (!ctx) return;
      const G = 56, STEP = 14;
      let W = 0, H = 0, mx = 0, my = 0, sx = 0, sy = 0, amp = 0, inside = false, raf = 0, seen = false, pulses = [], lastT = 0;
      const warp = (x, y, out) => {
        let dx = 0, dy = 0;
        if (amp > 0.01) { const ax = x - sx, ay = y - sy, d2 = ax * ax + ay * ay; if (d2 < 90000) { const k = amp * 24 * Math.exp(-d2 / 15000) / (Math.sqrt(d2) + 1); dx += ax * k; dy += ay * k; } }
        for (let i = 0; i < pulses.length; i++) { const p = pulses[i], ax = x - p.x, ay = y - p.y, d = Math.sqrt(ax * ax + ay * ay) + 1, q = (d - p.r) / 44; if (q > -3 && q < 3) { const k = p.a * 15 * Math.exp(-q * q) / d; dx += ax * k; dy += ay * k; } }
        out[0] = x + dx; out[1] = y + dy;
      };
      const pt = [0, 0];
      const path = () => {
        ctx.beginPath();
        const x0 = ((W % G) / 2), y0 = ((H % G) / 2);
        for (let x = x0; x <= W; x += G) { warp(x, 0, pt); ctx.moveTo(pt[0], pt[1]); for (let y = STEP; y <= H + STEP; y += STEP) { warp(x, y, pt); ctx.lineTo(pt[0], pt[1]); } }
        for (let y = y0; y <= H; y += G) { warp(0, y, pt); ctx.moveTo(pt[0], pt[1]); for (let x = STEP; x <= W + STEP; x += STEP) { warp(x, y, pt); ctx.lineTo(pt[0], pt[1]); } }
      };
      const draw = () => {
        ctx.clearRect(0, 0, W, H);
        path();
        ctx.lineWidth = 1; ctx.strokeStyle = "rgba(236,231,220,0.05)"; ctx.stroke();
        if (amp > 0.01 || pulses.length) {
          const col = ACCENT[sec.dataset.pillarSection] || "#ece7dc";
          const lit = (x, y, r, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.globalAlpha = a; ctx.strokeStyle = g; ctx.stroke(); };
          if (amp > 0.01) lit(sx, sy, 240, 0.42 * amp);
          pulses.forEach((p) => lit(p.x, p.y, p.r + 90, 0.3 * p.a));
          ctx.globalAlpha = 1;
        }
      };
      const size = () => {
        W = cv.width = Math.max(2, wrap.clientWidth); H = cv.height = Math.max(2, Math.min(window.innerHeight, wrap.clientHeight)); cv.style.height = H + "px";
        /* warm-up: one nearly invisible lit pass now, while the section is still off screen, so the first real one costs nothing */
        sx = W / 2; sy = H / 2; amp = 0.02; draw(); amp = 0; draw();
      };
      const tick = (t) => {
        raf = 0;
        const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
        sx += (mx - sx) * 0.2; sy += (my - sy) * 0.2;
        amp += ((inside ? 1 : 0) - amp) * 0.12;
        pulses = pulses.filter((p) => { p.r += 560 * dt; p.a -= dt / 1.25; return p.a > 0; });
        if (!inside && amp < 0.012) amp = 0;
        draw();
        if (seen && (pulses.length || Math.abs(mx - sx) + Math.abs(my - sy) > 0.4 || Math.abs((inside ? 1 : 0) - amp) > 0.01)) kick();
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
      const local = (cx, cy) => { const r = cv.getBoundingClientRect(); return [cx - r.left, cy - r.top]; };
      if (!coarse) {
        sec.addEventListener("pointermove", (e) => { const p = local(e.clientX, e.clientY); mx = p[0]; my = p[1]; if (!inside) { inside = true; sx = mx; sy = my; } kick(); }, { passive: true });
        sec.addEventListener("pointerleave", () => { inside = false; kick(); }, { passive: true });
      }
      sec.fxPulse = (cx, cy) => { if (!seen || !W) return; const p = local(cx, cy); if (pulses.length < 3) pulses.push({ x: p[0], y: p[1], r: 0, a: 1 }); lastT = performance.now(); kick(); };
      sec.addEventListener("pointerdown", (e) => sec.fxPulse(e.clientX, e.clientY), { passive: true });
      new IntersectionObserver((en) => { seen = en[0].isIntersecting; if (seen && !W) size(); }, { rootMargin: "200px" }).observe(sec);
      let rz = 0; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (W) size(); }, 200); });
    });
  }

  /* ---------- rift: pixel blocks close over the old panel, the content swaps, a jagged rift opens on the new one ---------- */
  let riftStop = null;
  function rift(panel, color, swap) {
    if (riftStop) riftStop();
    const pr = panel.getBoundingClientRect(), y0 = Math.max(pr.top, 0), W = Math.round(window.innerWidth), H = Math.round(window.innerHeight - y0);
    if (H < 60) { swap(); return; }
    const cv = document.createElement("canvas"); cv.className = "fxrift"; cv.setAttribute("aria-hidden", "true");
    cv.width = W; cv.height = H; cv.style.top = y0 + "px"; cv.style.height = H + "px";
    const ctx = cv.getContext("2d"); if (!ctx) { swap(); return; }
    document.body.appendChild(cv);
    const C = W < 760 ? 18 : 24, cols = Math.ceil(W / C), rows = Math.ceil(H / C), dist = new Float32Array(cols * rows), spark = new Uint8Array(cols * rows);
    const p1 = Math.random() * 6, p2 = Math.random() * 6;
    for (let r = 0; r < rows; r++) {
      const cx = W / 2 + Math.sin(r * 0.33 + p1) * W * 0.05 + Math.sin(r * 0.12 + p2) * W * 0.07 + (Math.random() - 0.5) * C * 2;
      for (let c = 0; c < cols; c++) { const i = r * cols + c; dist[i] = Math.min(1, Math.abs(c * C + C / 2 - cx) / (W * 0.62)) + Math.random() * 0.07; spark[i] = Math.random() < 0.3 ? 1 : 0; }
    }
    const o = { a: 0, b: 0 }, INK = "#06080b";
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const closeAt = 1.07 - o.a * 1.14, openAt = o.b * 1.14;   /* covered: dist >= closeAt (closing) and dist > openAt (opening) */
      for (let i = 0; i < dist.length; i++) {
        const d = dist[i];
        if (d < closeAt || d <= openAt) continue;
        const edge = Math.min(d - closeAt, o.b > 0 ? d - openAt : 9);
        ctx.fillStyle = edge < 0.05 ? (spark[i] ? "#ece7dc" : color) : edge < 0.1 && spark[i] ? color : INK;
        ctx.fillRect((i % cols) * C, ((i / cols) | 0) * C, C + 0.5, C + 0.5);
      }
    };
    let dead = false, swapped = false;
    const doSwap = () => { if (swapped) return; swapped = true; swap(); };
    const end = () => { if (dead) return; dead = true; gsap.killTweensOf(o); cv.remove(); if (riftStop === end) riftStop = null; };
    riftStop = end;
    gsap.to(o, { a: 1, duration: 0.28, ease: "power2.in", onUpdate: draw, onComplete: () => {
      if (dead) return;
      doSwap(); draw();
      gsap.to(o, { b: 1, duration: 0.6, ease: "power2.out", delay: 0.05, onUpdate: draw, onComplete: end });
    } });
    setTimeout(end, 1800);
  }

  /* ---------- scramble: short section titles settle out of shuffled letters ---------- */
  function initScramble() {
    const U = "ABCDEFGHKNOPRSTUVXYZ", L = "abcdeghknopqrstuvxyz";
    const run = (el, txt) => {
      const o = { p: 0 }; let last = -1;
      gsap.to(o, { p: 1, duration: 0.85, ease: "none", delay: 0.1,
        onUpdate() {
          const step = Math.floor(o.p * 20); if (step === last) return; last = step;
          const done = Math.floor(o.p * (txt.length + 1)); let s = "";
          for (let i = 0; i < txt.length; i++) { const c = txt[i]; s += i < done ? c : /[A-Z]/.test(c) ? U[(Math.random() * U.length) | 0] : /[a-z]/.test(c) ? L[(Math.random() * L.length) | 0] : c; }
          el.textContent = s;
        },
        onComplete() { el.textContent = txt; } });
    };
    document.querySelectorAll("h2[data-motion-text='lines'] .motion-line, .pillar__index").forEach((el) => {
      const txt = el.textContent;
      if (el.children.length || txt.length < 3 || txt.length > 18) return;
      ScrollTrigger.create({ trigger: el.closest("h2") || el, start: "top 88%", once: true, onEnter: () => run(el, txt) });
    });
  }

  /* ---------- skills wall filter ---------- */
  function initWall() {
    const wall = document.querySelector("[data-wall]");
    const buttons = document.querySelectorAll("[data-filter]");
    if (!wall) return;
    buttons.forEach((b) => b.addEventListener("click", () => {
      buttons.forEach((x) => x.classList.toggle("is-active", x === b));
      const f = b.dataset.filter;
      wall.classList.toggle("is-filtered", f !== "all");
      wall.querySelectorAll("li").forEach((li) => li.classList.toggle("is-on", f === "all" || li.dataset.group === f));
    }));
    if (hasGsap && !reduce) {
      gsap.set(wall, { autoAlpha: 1 });
      gsap.fromTo(wall.querySelectorAll("li"), { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, ease: "power3.out", stagger: 0.012,
        scrollTrigger: { trigger: wall, start: "top 88%", once: true } });
    }
  }

  /* ---------- phone menu ---------- */
  function initMenu() {
    const btn = document.querySelector("[data-menu-toggle]");
    const menu = document.querySelector("[data-menu]");
    if (!btn || !menu) return;
    const links = menu.querySelectorAll("[data-menu-link]");
    let open = false;
    const set = (o) => {
      open = o;
      btn.setAttribute("aria-expanded", String(o));
      menu.setAttribute("aria-hidden", String(!o));
      html.classList.toggle("menu-open", o);
      btn.lastChild.textContent = o ? "Close" : "Menu";
      if (hasGsap && !reduce) {
        if (o) { menu.classList.add("is-open"); if (lenis) lenis.stop();
          gsap.timeline().to(menu, { yPercent: 100, duration: 0.7, ease: "power4.out" }, 0)
            .fromTo(links, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: "power4.out", stagger: 0.06 }, 0.2);
        } else {
          gsap.to(menu, { yPercent: 0, duration: 0.5, ease: "power4.in", onComplete: () => { menu.classList.remove("is-open"); if (lenis) lenis.start(); } });
        }
      } else {
        menu.classList.toggle("is-open", o); menu.style.transform = o ? "none" : "";
      }
    };
    btn.addEventListener("click", () => set(!open));
    links.forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      const target = document.querySelector(a.getAttribute("href"));
      set(false);
      setTimeout(() => {
        if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.4 });
        else target.scrollIntoView({ behavior: "smooth" });
      }, hasGsap && !reduce ? 600 : 0);
    }));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && open) set(false); });
  }

  /* ---------- nav: smooth anchors through Lenis ---------- */
  function initAnchors() {
    document.querySelectorAll('a[href^="#"]:not([data-menu-link])').forEach((a) => {
      a.addEventListener("click", (e) => {
        const id = a.getAttribute("href");
        const target = id === "#top" ? 0 : document.querySelector(id);
        if (target === null) return;
        e.preventDefault();
        if (lenis) setTimeout(() => lenis.scrollTo(target, { offset: 0, duration: 1.4 }), html.classList.contains("menu-open") ? 0 : 0);
        else (target === 0 ? window : target).scrollIntoView?.({ behavior: "smooth" });
      });
    });
  }

  /* ---------- run ---------- */
  preloader();
  initText();
  initReveals();
  initCounters(false);
  initTabs();
  initCardsInView();
  initPillarAccent();
  initHeroScroll();
  initGallery();
  initAgents();
  initHqVideo();
  initHeroFilm();
  initWarmImages();
  initApprove();
  initChips();
  initLogo();
  initAdgen();
  initDemos();
  initMarquee();
  initProgress();
  initTopbar();
  initTilt();
  initKinetic();
  initFooterLetters();
  initFooter();
  initMagnetic();
  initCursor();
  initMouseParallax();
  initGlobePointer();
  initWall();
  initMenu();
  initAnchors();
  initDots();
  initGrid();
  initScramble();

  window.addEventListener("load", () => ScrollTrigger.refresh());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
