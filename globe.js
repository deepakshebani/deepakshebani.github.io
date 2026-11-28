/* Globe: a sphere of points, raw WebGL, reacts to the mouse, lit from Dublin.
   window.Globe = { setAccent(hex), setPointer(x,y), pause(), resume() } */
(function () {
  const canvas = document.getElementById("globe");
  if (!canvas) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || /motion=off/.test(location.search);
  const fallback = () => { canvas.hidden = true; };

  let gl;
  try {
    gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "low-power" });
  } catch (e) { gl = null; }
  if (!gl) { fallback(); window.Globe = { setAccent() {}, setPointer() {}, pause() {}, resume() {} }; return; }

  const vsrc = `
    attribute vec3 aPos;
    attribute float aSeed;
    uniform mat4 uRot;
    uniform float uTime;
    uniform vec2 uPointer;   /* -1..1 in canvas space */
    uniform float uPointerOn;
    uniform float uPx;       /* pixel ratio */
    uniform float uSize;
    varying float vLight;
    varying float vFront;
    varying float vHot;
    void main() {
      vec3 p = aPos;
      /* liquid breathing */
      float w = sin(uTime * 0.6 + aSeed * 6.2831) * 0.012;
      p *= 1.0 + w;
      vec4 r = uRot * vec4(p, 1.0);
      /* mouse pull: points near the pointer (in view space) lift toward the camera */
      vec2 d = r.xy - uPointer * 1.15;
      float dist = length(d);
      float hot = uPointerOn * smoothstep(0.7, 0.0, dist) * step(0.0, r.z);
      r.xyz += normalize(r.xyz) * hot * 0.16;
      r.xy += normalize(d + 0.0001) * hot * 0.06;
      vHot = hot;
      /* light from the upper left (Dublin sits top-left of the visible disc) */
      vec3 n = normalize(r.xyz);
      vLight = clamp(dot(n, normalize(vec3(-0.55, 0.65, 0.55))), 0.0, 1.0);
      vFront = smoothstep(-0.35, 0.6, r.z);
      gl_Position = vec4(r.xy * 0.86, r.z * 0.5, 1.0);
      gl_PointSize = (uSize + hot * 2.2 + vLight * 0.8) * uPx * (0.65 + vFront * 0.6);
    }`;
  const fsrc = `
    precision mediump float;
    uniform vec3 uColor;
    uniform vec3 uBone;
    varying float vLight;
    varying float vFront;
    varying float vHot;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float a = smoothstep(0.5, 0.18, length(c));
      vec3 col = mix(uBone * 0.55, uColor, clamp(vLight * 1.2 + vHot, 0.0, 1.0));
      float alpha = a * (0.18 + vFront * 0.72) * (0.55 + vLight * 0.6 + vHot);
      gl_FragColor = vec4(col * alpha, alpha);
    }`;

  function shader(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, vsrc));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fsrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.warn("globe shader failed", e); fallback(); window.Globe = { setAccent() {}, setPointer() {}, pause() {}, resume() {} }; return; }
  gl.useProgram(prog);

  /* Fibonacci sphere, denser where "land" would be is not needed: even field reads cleaner */
  const small = window.innerWidth < 760;
  const N = small ? 2600 : 5200;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rr = Math.sqrt(1 - y * y);
    const th = golden * i;
    pos[i * 3] = Math.cos(th) * rr; pos[i * 3 + 1] = y; pos[i * 3 + 2] = Math.sin(th) * rr;
    seed[i] = Math.random();
  }
  function buf(data, loc, size) {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, loc); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, size, gl.FLOAT, false, 0, 0);
  }
  buf(pos, "aPos", 3); buf(seed, "aSeed", 1);

  const U = (n) => gl.getUniformLocation(prog, n);
  const uRot = U("uRot"), uTime = U("uTime"), uPointer = U("uPointer"), uPointerOn = U("uPointerOn"), uPx = U("uPx"), uSize = U("uSize"), uColor = U("uColor"), uBone = U("uBone");
  gl.uniform3f(uBone, 0.925, 0.906, 0.863);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  let color = hex("#37d6c3"), target = color.slice();
  let pointer = [0, 0], pointerS = [0, 0], pointerOn = 0, pointerOnS = 0;
  let paused = false, visible = true, raf = 0, last = 0;
  let rotY = 0, rotX = -0.35, velY = 0.0022;

  function resize() {
    const r = canvas.getBoundingClientRect();
    const px = Math.min(window.devicePixelRatio || 1, 1.6);
    const w = Math.max(2, Math.round(r.width * px)), h = Math.max(2, Math.round(r.height * px));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform1f(uPx, px);
    gl.uniform1f(uSize, small ? 1.9 : 2.1);
  }
  resize();
  window.addEventListener("resize", resize);

  function mat(rx, ry) {
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
    /* R = Rx * Ry, column-major */
    return new Float32Array([
      cy, sx * sy, -cx * sy, 0,
      0, cx, sx, 0,
      sy, -sx * cy, cx * cy, 0,
      0, 0, 0, 1,
    ]);
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (paused || !visible) return;
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    rotY += velY * (reduce ? 0.4 : 1) * (dt * 60);
    for (let i = 0; i < 3; i++) color[i] += (target[i] - color[i]) * 0.04;
    pointerS[0] += (pointer[0] - pointerS[0]) * 0.07; pointerS[1] += (pointer[1] - pointerS[1]) * 0.07;
    pointerOnS += (pointerOn - pointerOnS) * 0.06;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniformMatrix4fv(uRot, false, mat(rotX + pointerS[1] * 0.12, rotY + pointerS[0] * 0.18));
    gl.uniform1f(uTime, t / 1000);
    gl.uniform2f(uPointer, pointerS[0], pointerS[1]);
    gl.uniform1f(uPointerOn, reduce ? 0 : pointerOnS);
    gl.uniform3f(uColor, color[0], color[1], color[2]);
    gl.drawArrays(gl.POINTS, 0, N);
  }
  raf = requestAnimationFrame(frame);

  const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; }, { threshold: 0.02 });
  io.observe(canvas);
  document.addEventListener("visibilitychange", () => { paused = document.hidden; last = performance.now(); });

  window.Globe = {
    setAccent(h) { target = hex(h); },
    /* x,y in client px */
    setPointer(x, y, on) {
      const r = canvas.getBoundingClientRect();
      pointer[0] = ((x - r.left) / r.width) * 2 - 1;
      pointer[1] = -(((y - r.top) / r.height) * 2 - 1);
      pointerOn = on ? 1 : 0;
    },
    pause() { paused = true; }, resume() { paused = false; last = performance.now(); },
  };
})();
