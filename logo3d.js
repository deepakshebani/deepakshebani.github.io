/* Live liquid metal for the corner DS logo.
   A map of the letters blown up round, like a chrome tube, gives the shape; bands of white, black and silver are reflected in it,
   bend round the curves and split into faint colour fringes. They drift on their own and follow the pointer.
   Idea after "Liquid Logo" by Paper (github.com/paper-design/liquid-logo, PolyForm Shield 1.0.0); this shader is written for this site.
   Falls back to the still picture when WebGL, motion or the images are missing. */
(function () {
  const host = document.querySelector("[data-dslogo] .dslogo__3d");
  const logo = document.querySelector("[data-dslogo]");
  if (!host || !logo) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || /motion=off/.test(location.search)) return;

  const VS = "attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }";
  const FS = `
    precision mediump float;
    varying vec2 vUv;
    uniform sampler2D uBase;   /* the steel picture */
    uniform sampler2D uNorm;   /* the round shape of the letters: red and green = which way the surface faces, blue = inside the letters */
    uniform float uTime;
    uniform vec2 uTilt;        /* pointer, -1..1 */
    uniform float uHover;      /* 0..1 while the pointer is on the logo: a stronger metal glow */
    uniform float uGlint;      /* 0..1 once: a bar of light crossing the metal; below 0 = none */
    uniform float uFade;       /* 1 = shown; falls to 0 as the mark fades out before it arrives again */
    uniform float uReveal;     /* 0..1: the mark arrives from its top left corner; below 0 = fully shown */
    uniform float uPour;       /* extra band travel while it arrives, so the metal pours in */
    uniform vec2 uTurn;        /* how far the block is turned while it arrives: its side walls swing round */
    uniform vec3 uTint;        /* the page accent: colours the glow and the rim light */
    /* one liquid-metal band: a wide white pool, a sharp fall to black, then a slow silver rise */
    float band(float x) {
      x = fract(x);
      float up = smoothstep(0.0, 0.11, x);                 /* black snaps to white */
      float fall = 1.0 - smoothstep(0.30, 0.40, x);        /* white pool ends */
      float rise = smoothstep(0.44, 1.0, x);               /* dark steel climbs back to silver */
      return max(up * fall, rise * rise * 0.92) * 0.96 + 0.035;
    }
    float flow(vec2 p, float t) {                          /* slow liquid drift, cheap */
      return sin(p.x * 3.1 + t * 0.9 + sin(p.y * 2.3 - t * 0.6) * 1.4) * 0.5 + sin(p.y * 4.3 - t * 0.7 + sin(p.x * 2.9 + t * 0.5) * 1.2) * 0.35;
    }
    void main() {
      vec2 uv = (vec2(vUv.x, 1.0 - vUv.y) - vec2(0.47, 0.465)) * 1.2 + 0.5;   /* the mark sits a little smaller, up and left: room for its thickness */
      vec3 base = texture2D(uBase, uv).rgb;
      vec3 nt = texture2D(uNorm, uv).rgb;
      float m = smoothstep(0.35, 0.65, nt.b);
      /* the letters are round like a blown chrome tube. Turning with the pointer moves what the surface reflects */
      vec2 nxy = nt.rg * 2.0 - 1.0 + vec2(uTilt.x, -uTilt.y) * 0.16 + uTurn * 1.4;
      float nl = max(1.0, length(nxy) / 0.995); nxy /= nl;
      float nz = sqrt(max(0.0004, 1.0 - dot(nxy, nxy)));
      float lum = dot(base, vec3(0.3, 0.55, 0.15));
      vec3 glow = mix(uTint, vec3(0.82, 0.9, 1.0), 0.55 * uHover) * lum * (0.9 + 1.5 * uHover) * (1.0 - m);   /* the halo around the letters takes the accent */
      /* chrome: where the surface faces picks a band of white, black or silver. The bands drift like liquid and follow the pointer */
      float t = flow(uv * 2.2, uTime * 0.55) * 0.07 + uTime * 0.03 + uPour;
      float x = 0.5 + (nxy.x * 0.5 + nxy.y * 0.85) * 0.75 + t;
      float disp = 0.003 + 0.008 * (1.0 - nz) + 0.006 * uHover;   /* the colours split a little where the metal curves away */
      vec3 metal = vec3(band(x - disp), band(x - disp * 0.3), band(x + disp * 1.3));
      metal = mix(metal, metal * vec3(0.93, 0.96, 1.0), 0.6);   /* a cool silver cast */
      float spec = pow(max(dot(vec3(nxy, nz), vec3(-0.4505, -0.6007, 0.6607)), 0.0), 40.0);   /* one hard light from the top left */
      float rim = (1.0 - nz) * (1.0 - nz) * (1.0 - nz);
      metal += vec3(0.10) * nz + vec3(0.9) * spec + (vec3(0.2) + uTint * 0.2) * rim * (1.0 + 0.6 * uHover);
      /* thickness: the round letters stand on a solid block. Its side runs back to the lower right, swings with the pointer and turns with the block */
      vec2 o = vec2(0.070 - uTilt.x * 0.035 - uTurn.x, 0.095 + uTilt.y * 0.035 - uTurn.y);
      float side = 0.0, dep = 0.0; vec2 wn = vec2(0.0);
      for (int i = 1; i <= 12; i++) {
        vec3 s3 = texture2D(uNorm, uv - o * float(i) / 12.0).rgb;
        float s = smoothstep(0.35, 0.65, s3.b), gain = max(s - side, 0.0);   /* the first bit of letter met on the way back */
        wn += (s3.rg * 2.0 - 1.0) * gain;
        dep += (1.0 - side) / 12.0;                           /* how far back this bit of the side is */
        side = max(side, s);
      }
      dep = clamp(dep, 0.0, 1.0);
      side *= 1.0 - m;
      /* the side is smooth chrome: bright where it leaves the face, a soft bar of light half way back, dark at the far edge */
      float facing = clamp(-(wn.x * 0.45 + wn.y * 0.75) / (length(wn) + 0.0001), 0.0, 1.0);
      float bar = (dep - 0.55) / 0.17;
      float wv = 0.10 + 0.55 * pow(1.0 - dep, 1.5) + 0.42 * exp(-bar * bar) * (0.45 + 0.55 * facing);
      vec3 wall = wv * vec3(0.86, 0.92, 1.0) + vec3(0.5, 0.56, 0.62) * (1.0 - smoothstep(0.0, 0.16, dep)) * 0.3;
      vec3 col = glow * (1.0 - side) + wall * side + metal * m;
      if (uGlint >= 0.0) { float gb = (uv.x + uv.y * 0.45 - mix(-0.35, 1.75, uGlint)) / 0.085; col += vec3(0.9, 0.95, 1.0) * exp(-gb * gb) * m * 0.6; }
      if (uReveal >= 0.0) {                                 /* a diagonal front runs from the top left corner, with a line of light on its edge */
        float rv = (uv.x + uv.y) * 0.5, front = uReveal * 1.3 - 0.1;
        col *= 1.0 - smoothstep(front - 0.16, front, rv);
        float e = (rv - front + 0.07) / 0.05;
        col += vec3(0.85, 0.93, 1.0) * exp(-e * e) * m * 0.9 * (1.0 - uReveal);
      }
      col *= uFade;
      col = col / (1.0 + max(col - 0.82, 0.0) * 0.8);     /* soft ceiling: bright pools, never a white blob */
      gl_FragColor = vec4(col, 1.0);
    }`;

  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  function start(imgs) {
    const cv = document.createElement("canvas");
    cv.className = "dslogo__live"; cv.setAttribute("aria-hidden", "true");
    let gl;
    try { gl = cv.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" }); } catch (e) { gl = null; }
    if (!gl) return;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    let prog;
    try {
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) { console.warn("logo shader failed", e); return; }
    gl.useProgram(prog);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const tex = (img, unit) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    tex(imgs[0], 0); tex(imgs[1], 1);
    const U = (n) => gl.getUniformLocation(prog, n);
    gl.uniform1i(U("uBase"), 0); gl.uniform1i(U("uNorm"), 1);
    const uFade = U("uFade"), uReveal = U("uReveal"), uPour = U("uPour"), uTurn = U("uTurn");
    const uTime = U("uTime"), uTilt = U("uTilt"), uTint = U("uTint"), uHover = U("uHover"), uGlint = U("uGlint");
    let hover = 0, hoverTo = 0, glintT0 = -1e9;
    logo.addEventListener("pointerenter", () => { hoverTo = 1; }); logo.addEventListener("pointerleave", () => { hoverTo = 0; });
    window.LogoGlint = () => { glintT0 = performance.now(); };
    /* the written mark is a still of this shader at rest (time 0, no tilt, no hover). Each time the live metal takes over it starts from that same frame and eases into motion, so the two never jump */
    let clock0 = null, gain = 0, playT0 = -1e9;
    /* hover: the mark fades out, then arrives again from its top left corner, turning flat as it lands */
    const OUT = 280, IN = 1400;
    window.LogoPlay = () => { const n = performance.now(); if (n - playT0 > OUT + IN) playT0 = n; };
    cv.style.transformOrigin = "22% 22%";
    window.LogoSync = () => { clock0 = null; gain = 0; hover = 0; };
    const tint = [0.22, 0.84, 0.76], tintTo = tint.slice();
    const readTint = () => { const h = (logo.style.getPropertyValue("--accent") || "#37d6c3").trim(); if (/^#[0-9a-f]{6}$/i.test(h)) for (let i = 0; i < 3; i++) tintTo[i] = parseInt(h.slice(1 + i * 2, 3 + i * 2), 16) / 255; };
    setInterval(readTint, 400);

    const size = () => { const r = host.getBoundingClientRect(), px = 2 /* drawn at twice the size and scaled down: the sharp reflections stay clean on a small mark */, s = Math.max(48, Math.round(Math.max(r.width, r.height) * px * 1.25)); if (cv.width !== s) { cv.width = cv.height = s; gl.viewport(0, 0, s, s); } };
    host.appendChild(cv); size();
    window.addEventListener("resize", size);

    let tx = 0, ty = 0, sx = 0, sy = 0, last = 0, shown = false;
    window.addEventListener("pointermove", (e) => { tx = (e.clientX / window.innerWidth) * 2 - 1; ty = -((e.clientY / window.innerHeight) * 2 - 1); }, { passive: true });
    const frame = (t) => {
      requestAnimationFrame(frame);
      if (document.hidden || t - last < 30) return;   /* about 30 frames a second is plenty for a small mark */
      last = t;
      sx += (tx - sx) * 0.08; sy += (ty - sy) * 0.08;
      for (let i = 0; i < 3; i++) tint[i] += (tintTo[i] - tint[i]) * 0.06;
      if (clock0 === null) clock0 = t;
      const ct = (t - clock0) / 1000;
      if (ct > 0.5) gain += (1 - gain) * 0.02;
      gl.uniform1f(uTime, ct); gl.uniform2f(uTilt, (sx + 0.35 * Math.sin(ct * 0.7)) * gain, (sy + 0.3 * Math.cos(ct * 0.53)) * gain);   /* a slow sway keeps the block turning a little on its own */ gl.uniform3f(uTint, tint[0], tint[1], tint[2]);
      if (ct > 0.5) hover += (hoverTo - hover) * 0.06; gl.uniform1f(uHover, hover);
      const pe = t - playT0; let fade = 1, rev = -1, pour = 0, turn = 0, tf = "";
      if (pe < OUT) { const p = pe / OUT; fade = 1 - p; tf = "scale(" + (1 - 0.16 * p).toFixed(3) + ")"; }
      else if (pe < OUT + IN) { const r = (pe - OUT) / IN, k = Math.pow(1 - r, 3); rev = 1 - k; pour = k * 0.5; turn = k; tf = "perspective(240px) rotateX(" + (-48 * k).toFixed(2) + "deg) rotateY(" + (48 * k).toFixed(2) + "deg) scale(" + (1 - 0.26 * k).toFixed(3) + ")"; }
      gl.uniform1f(uFade, fade); gl.uniform1f(uReveal, rev); gl.uniform1f(uPour, pour); gl.uniform2f(uTurn, 0.14 * turn, 0.17 * turn);
      if (cv.style.transform !== tf) cv.style.transform = tf;
      const g = (t - glintT0) / 750; gl.uniform1f(uGlint, g >= 0 && g <= 1 ? g : -1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!shown) { shown = true; logo.classList.add("is-live"); }
    };
    requestAnimationFrame(frame);
  }

  /* wait until the intro has landed, so the logo's own writing is never disturbed and start-up stays quick */
  const go = () => Promise.all([load("assets/logo-ds-metal.jpg"), load("assets/logo-ds-normal.png")]).then(start).catch(() => {});
  const wait = () => { if (document.documentElement.classList.contains("loaded")) setTimeout(go, 2600); else setTimeout(wait, 300); };
  wait();
})();
