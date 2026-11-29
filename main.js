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
    html.classList.add("no-motion", "loaded");
    window.addEventListener("scroll", () => document.querySelector(".topbar").classList.toggle("is-scrolled", window.scrollY > 80), { passive: true });
    document.querySelectorAll(".card").forEach((c) => c.classList.add("is-in"));
    try { const b = buildNet(); if (b) { const w = b.net.clientWidth, h = b.net.clientHeight; b.nodes.forEach((n) => { n.el.style.left = (n.x / 800 * w) + "px"; n.el.style.top = (n.y / 800 * h) + "px"; }); } } catch (e) {}
    document.querySelectorAll("[data-term] [data-line]").forEach((l) => l.classList.add("is-on"));
    initWall();
    initTabs();
    initGallery();
    initHqVideo();
    initApprove();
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
    const loader = document.querySelector("[data-preloader]");
    const bar = document.querySelector("[data-preloader-bar]");
    const word = document.querySelector("[data-preloader-word]");
    const heroLetters = Array.from(document.querySelectorAll(".hero__word")).flatMap(splitLetters);
    const heroWords = heroLetters;
    const rollWords = document.querySelectorAll("[data-roll] span");
    gsap.set(heroWords, { yPercent: 110, rotateZ: 6, filter: "blur(6px)" });
    gsap.set(rollWords, { yPercent: 110 });
    if (lenis) lenis.stop();

    const tl = gsap.timeline({
      onComplete: () => { loader.remove(); html.classList.add("loaded"); if (lenis) lenis.start(); ScrollTrigger.refresh(); },
    });
    tl.to(word, { opacity: 1, duration: 0.5 }, 0)
      .fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: "power2.inOut" }, 0.1)
      .to(word, { opacity: 0, y: -12, duration: 0.35 }, 0.95)
      .to(loader, { yPercent: -100, duration: 0.85, ease: "power4.inOut" }, 1.1)
      .to(heroWords, { yPercent: 0, rotateZ: 0, filter: "blur(0px)", duration: 1.1, ease: "power4.out", stagger: 0.035 }, 1.3)
      .add(() => { startRoll(); }, 1.9);

    /* Hard stop: whatever happens, the page is visible after 4 s */
    setTimeout(() => { if (!html.classList.contains("loaded")) { tl.progress(1); } }, 4000);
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
      html.style.setProperty("--accent", ACCENT[key]);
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
        gsap.to(items(cur), { y: -16, autoAlpha: 0, duration: 0.3, ease: "power3.in", stagger: 0.03, overwrite: true, onComplete: swap });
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
  function initPillarAccent() {
    gsap.utils.toArray("[data-pillar-section]").forEach((sec) => {
      ScrollTrigger.create({
        trigger: sec, start: "top 60%", end: "bottom 60%",
        onEnter: () => html.style.setProperty("--accent", ACCENT[sec.dataset.pillarSection]),
        onEnterBack: () => html.style.setProperty("--accent", ACCENT[sec.dataset.pillarSection]),
      });
    });
  }

  /* ---------- hero parallax on scroll ---------- */
  function initHeroScroll() {
    gsap.to(".hero__content", { yPercent: -12, autoAlpha: 0.15, ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 1 } });
    gsap.to("#globe, .hero__glow", { yPercent: 18, ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 1.2 } });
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

  /* ---------- HQ video: play only while on screen ---------- */
  function initHqVideo() {
    const v = document.querySelector("[data-hq-video]");
    if (!v) return;
    const io = new IntersectionObserver((e) => { e.forEach((x) => { if (x.isIntersecting) { v.play().catch(() => {}); } else { v.pause(); } }); }, { threshold: 0.25 });
    io.observe(v);
  }

  /* ---------- marquee ---------- */
  function initMarquee() {
    const track = document.querySelector("[data-marquee]");
    if (!track) return;
    track.innerHTML += track.innerHTML;
    const half = () => track.scrollWidth / 2;
    const tween = gsap.to(track, { x: () => -half(), duration: 28, ease: "none", repeat: -1, modifiers: { x: (x) => (parseFloat(x) % half()) + "px" } });
    ScrollTrigger.create({ onUpdate: (self) => { const v = Math.min(Math.abs(self.getVelocity()) / 600, 4); gsap.to(tween, { timeScale: 1 + v, duration: 0.4, overwrite: true }); gsap.to(tween, { timeScale: 1, duration: 1.4, delay: 0.4, overwrite: false }); } });
  }

  /* ---------- top bar: glass once scrolled ---------- */
  function initTopbar() {
    const bar = document.querySelector(".topbar");
    if (!bar) return;
    ScrollTrigger.create({ start: 80, onEnter: () => bar.classList.add("is-scrolled"), onLeaveBack: () => bar.classList.remove("is-scrolled") });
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

  /* ---------- hero name: per-letter ---------- */
  function splitLetters(el) {
    const text = el.textContent; el.textContent = ""; el.setAttribute("aria-label", text);
    return Array.from(text).map((ch) => { const s = document.createElement("span"); s.className = "hero__ch"; s.textContent = ch; s.setAttribute("aria-hidden", "true"); el.appendChild(s); return s; });
  }

  /* ---------- kinetic chapter headings ---------- */
  function initKinetic() {
    if (window.innerWidth <= 760) return;
    gsap.utils.toArray(".work__head h2, .gallery__head h2, .agents__head h2, .more__head h2").forEach((h) => {
      gsap.fromTo(h, { x: 40, letterSpacing: "-0.03em" }, { x: -24, letterSpacing: "-0.055em", ease: "none",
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
      t.addEventListener("pointerenter", () => gsap.to(cursor, { scale: 2.2, duration: 0.35 }));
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
  initApprove();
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

  window.addEventListener("load", () => ScrollTrigger.refresh());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
