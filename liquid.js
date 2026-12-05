/* Liquid drag on the portrait: the pointer pushes the picture like a liquid surface, which wobbles and settles.
   Starts only on the first touch of the photo; draws only while something is moving. Still photo without WebGL or motion. */
(function () {
  const fig = document.querySelector(".about__photo"), img = fig && fig.querySelector("img");
  if (!fig || !img) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || /motion=off/.test(location.search)) return;

  const N = 10;
  const VS = "attribute vec2 p; varying vec2 vUv; void main(){ vUv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }";
  const FS = `
    precision mediump float;
    varying vec2 vUv;
    uniform sampler2D uImg;
    uniform vec4 uPts[${N}];    /* where the pointer was (xy) and how it was moving (zw) */
    uniform float uAge[${N}];   /* seconds since that push */
    void main() {
      vec2 d = vec2(0.0);
      for (int i = 0; i < ${N}; i++) {
        vec2 q = vUv - uPts[i].xy;
        float a = uAge[i];
        float r = 0.11 + a * 0.10;                               /* each push spreads as it ages */
        float w = exp(-dot(q, q) / (r * r)) * exp(-a * 2.3) * cos(a * 6.5);   /* and wobbles back to rest */
        d += uPts[i].zw * w;
        d += normalize(q + 0.0001) * sin(length(q) * 38.0 - a * 11.0) * 0.006 * exp(-a * 3.0) * exp(-dot(q, q) / 0.05);   /* a small ring of ripples */
      }
      vec2 uv = clamp(vUv - d, 0.0, 1.0);
      vec3 c = texture2D(uImg, uv).rgb;
      c += vec3(1.0) * clamp(length(d) * 2.2, 0.0, 0.16);        /* a little light on the swell */
      gl_FragColor = vec4(c, 1.0);
    }`;

  let gl = null, cv = null, uPts, uAge, raf = 0, ready = false;
  const pts = new Float32Array(N * 4), born = new Float64Array(N).fill(-1e9), ages = new Float32Array(N);
  let head = 0, lx = -1, ly = -1, lastPush = 0;

  function init() {
    if (ready || !img.complete || !img.naturalWidth) return false;
    cv = document.createElement("canvas"); cv.className = "about__liquid"; cv.setAttribute("aria-hidden", "true");
    try { gl = cv.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" }); } catch (e) { gl = null; }
    if (!gl) return false;
    try {
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(prog, "uImg"), 0);
      uPts = gl.getUniformLocation(prog, "uPts"); uAge = gl.getUniformLocation(prog, "uAge");
    } catch (e) { console.warn("liquid photo failed", e); gl = null; return false; }
    const r = fig.getBoundingClientRect(), s = Math.round(Math.min(640, Math.max(r.width, r.height) * Math.min(window.devicePixelRatio || 1, 1.5)));
    cv.width = cv.height = Math.max(64, s); gl.viewport(0, 0, cv.width, cv.height);
    fig.appendChild(cv);
    ready = true;
    return true;
  }

  function frame(t) {
    raf = 0;
    let live = false;
    for (let i = 0; i < N; i++) { const a = (t - born[i]) / 1000; ages[i] = a > 0 ? Math.min(a, 30) : 30; if (a < 2.6) live = true; }
    gl.uniform4fv(uPts, pts); gl.uniform1fv(uAge, ages);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    fig.classList.add("is-liquid");
    if (live) raf = requestAnimationFrame(frame);
  }

  function push(e) {
    if (!ready && !init()) return;
    const r = fig.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, now = performance.now();
    if (lx < 0 || now - lastPush > 400) { lx = x; ly = y; lastPush = now; return; }
    const dx = x - lx, dy = y - ly, d = Math.hypot(dx, dy);
    if (d < 0.018) return;
    const k = Math.min(1, 0.07 / d) * 1.5;   /* cap a fast flick so the face never tears */
    pts[head * 4] = x; pts[head * 4 + 1] = y; pts[head * 4 + 2] = dx * k; pts[head * 4 + 3] = dy * k;
    born[head] = now; head = (head + 1) % N;
    lx = x; ly = y; lastPush = now;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  fig.addEventListener("pointermove", push, { passive: true });
  fig.addEventListener("pointerleave", () => { lx = -1; }, { passive: true });
})();
