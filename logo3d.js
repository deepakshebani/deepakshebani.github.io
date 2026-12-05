/* Live 3D metal for the corner DS logo.
   The steel picture gives the body; a height map of the letters gives real bevel normals, and a studio
   environment is reflected off them, so glints travel over the metal and follow the pointer.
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
    uniform sampler2D uEdge;   /* white outside the letters, darker the deeper inside */
    uniform float uTime;
    uniform vec2 uTilt;        /* pointer, -1..1 */
    uniform vec2 uPx;
    uniform float uHover;      /* 0..1 while the pointer is on the logo: a stronger metal glow */
    uniform float uGlint;      /* 0..1 once: a bar of light crossing the metal; below 0 = none */
    uniform vec3 uTint;        /* the page accent: colours the glow and the rim light */
    float height(vec2 uv) { float raw = sqrt(max(0.0, 1.0 - texture2D(uEdge, uv).r)); return 1.0 - exp(-raw * 5.0); }
    vec3 env(vec3 r) {
      float y = r.y;
      vec3 c = mix(vec3(0.02, 0.03, 0.04), vec3(0.62, 0.70, 0.80), smoothstep(-0.15, 0.9, y));
      c += vec3(1.0, 0.98, 0.94) * smoothstep(0.62, 0.9, y) * 0.55;        /* soft box overhead */
      c += vec3(0.95, 0.78, 0.55) * smoothstep(-0.3, -0.62, y) * 0.32;    /* warm bounce from the floor */
      c += vec3(1.0) * smoothstep(0.84, 1.0, sin(r.x * 8.0 + y * 2.5)) * 0.6;   /* strip lights that travel */
      c *= 0.55 + 0.45 * smoothstep(0.0, 0.25, abs(y + 0.08));            /* dark horizon line, the mark of chrome */
      return c;
    }
    void main() {
      vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
      vec3 base = texture2D(uBase, uv).rgb;
      float h = height(uv);
      float hx = height(uv + vec2(uPx.x, 0.0)) - height(uv - vec2(uPx.x, 0.0));
      float hy = height(uv + vec2(0.0, uPx.y)) - height(uv - vec2(0.0, uPx.y));
      vec3 n = normalize(vec3(-hx * 7.0, hy * 7.0, 1.0));
      n.xy += uTilt * 0.38 + 0.04 * vec2(sin(uTime * 0.7 + uv.y * 9.0), cos(uTime * 0.6 + uv.x * 8.0));
      n = normalize(n);
      vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
      r.x += uTime * 0.13;
      float m = smoothstep(0.02, 0.14, h);
      float lum = dot(base, vec3(0.3, 0.55, 0.15));
      vec3 glow = mix(uTint, vec3(0.82, 0.9, 1.0), 0.55 * uHover) * lum * (0.9 + 1.5 * uHover) * (1.0 - m);                          /* the halo around the letters takes the accent */
      float slope = clamp(length(vec2(hx, hy)) * 9.0, 0.0, 1.0);          /* bevels mirror the room; flat faces keep the brushed steel and catch only the passing lights */
      vec3 col = glow + (base * 0.92 + env(r) * (0.06 + 0.8 * slope)) * m;
      float rim = pow(1.0 - n.z, 2.0) * m;
      col += (vec3(1.0) * 0.18 + uTint * 0.3) * rim;                       /* bright, accent-tinted rim on steep bevels */
      col += (vec3(1.0) * 0.12 + uTint * 0.2) * rim * uHover;
      if (uGlint >= 0.0) { float gb = (uv.x + uv.y * 0.45 - mix(-0.35, 1.75, uGlint)) / 0.085; col += vec3(0.9, 0.95, 1.0) * exp(-gb * gb) * m * 0.75; }
      col = col / (1.0 + max(col - 0.7, 0.0) * 0.9);                       /* soft ceiling: bright glints, never a white blob */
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
    gl.uniform1i(U("uBase"), 0); gl.uniform1i(U("uEdge"), 1);
    gl.uniform2f(U("uPx"), 2 / imgs[1].naturalWidth, 2 / imgs[1].naturalHeight);
    const uTime = U("uTime"), uTilt = U("uTilt"), uTint = U("uTint"), uHover = U("uHover"), uGlint = U("uGlint");
    let hover = 0, hoverTo = 0, glintT0 = -1e9;
    logo.addEventListener("pointerenter", () => { hoverTo = 1; }); logo.addEventListener("pointerleave", () => { hoverTo = 0; });
    window.LogoGlint = () => { glintT0 = performance.now(); };
    const tint = [0.22, 0.84, 0.76], tintTo = tint.slice();
    const readTint = () => { const h = (logo.style.getPropertyValue("--accent") || "#37d6c3").trim(); if (/^#[0-9a-f]{6}$/i.test(h)) for (let i = 0; i < 3; i++) tintTo[i] = parseInt(h.slice(1 + i * 2, 3 + i * 2), 16) / 255; };
    setInterval(readTint, 400);

    const size = () => { const r = host.getBoundingClientRect(), px = Math.min(window.devicePixelRatio || 1, 2), s = Math.max(48, Math.round(Math.max(r.width, r.height) * px * 1.25)); if (cv.width !== s) { cv.width = cv.height = s; gl.viewport(0, 0, s, s); } };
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
      gl.uniform1f(uTime, t / 1000); gl.uniform2f(uTilt, sx, sy); gl.uniform3f(uTint, tint[0], tint[1], tint[2]);
      hover += (hoverTo - hover) * 0.14; gl.uniform1f(uHover, hover);
      const g = (t - glintT0) / 750; gl.uniform1f(uGlint, g >= 0 && g <= 1 ? g : -1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!shown) { shown = true; logo.classList.add("is-live"); }
    };
    requestAnimationFrame(frame);
  }

  /* wait until the intro has landed, so the logo's own writing is never disturbed and start-up stays quick */
  const go = () => Promise.all([load("assets/logo-ds-metal.jpg"), load("assets/logo-ds-edge.png")]).then(start).catch(() => {});
  const wait = () => { if (document.documentElement.classList.contains("loaded")) setTimeout(go, 2600); else setTimeout(wait, 300); };
  wait();
})();
