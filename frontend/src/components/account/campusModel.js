// The 404 page's 3D model: a red-stone campus whose buildings spell 404 from
// above. Plain WebGL2, so it needs no 3D library and stays inside the CSP.
// Units are arbitrary; x is right, y is up, z comes towards the viewer.

/** Floats per vertex: position 3, normal 3, colour 3, uv 2, kind 1, delay 1. */
export const STRIDE = 13;
const MATT = 0;
const STONE = 1; // walls: louvres and windows
const TABLE = 2; // soft shadow the model casts on the page
const PIN = 3; // moves with the pointer

const TOKENS = ["wine-950", "burgundy-700", "garnet-500", "rose-300", "blush-100", "blush-200", "cream-50", "champagne-400", "champagne-200"];

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const ellipse = (cx, cz, rx, rz, n) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * rx, cz + Math.sin(a) * rz];
  });

/** The whole scene as one triangle list. `c` maps token names to linear RGB. */
export function buildMesh(c) {
  const out = [];
  const vertex = (p, n, color, uv, kind, delay) => out.push(...p, ...n, ...color, ...uv, kind, delay);

  function quad(a, b, d, e, n, color, uvs, kind, delay) {
    for (const i of [0, 1, 2, 0, 2, 3]) vertex([a, b, d, e][i], n, color, uvs[i], kind, delay);
  }
  const FLAT = [[0, 0], [0, 0], [0, 0], [0, 0]];

  /** Upright wall from (x0,z0) to (x1,z1); solid ground is on its left. */
  function wall([x0, z0], [x1, z1], y0, y1, color, kind, delay, u = 0) {
    const length = Math.hypot(x1 - x0, z1 - z0);
    const n = [(z1 - z0) / length, 0, -(x1 - x0) / length];
    quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], n, color, [[u, y0], [u + length, y0], [u + length, y1], [u, y1]], kind, delay);
    return u + length;
  }

  /** Convex outline (x,z pairs, turning from +x towards +z) extruded from y0 to y1. */
  function prism(outline, y0, y1, side, top = side, kind = MATT, delay = -1) {
    let u = 0;
    outline.forEach((p, i) => {
      u = wall(p, outline[(i + 1) % outline.length], y0, y1, side, kind, delay, u);
      if (i > 1) for (const [x, z] of [outline[0], outline[i - 1], p]) vertex([x, y1, z], [0, 1, 0], top, [0, 0], MATT, delay);
    });
  }

  /** Surface of revolution: `profile` is [radius, y] pairs from bottom to top. */
  function lathe([cx, cy, cz], profile, color, kind = MATT, delay = -1, n = 24) {
    for (let j = 0; j < profile.length - 1; j++) {
      const slope = (k) => {
        const [r0, y0] = profile[Math.max(0, k - 1)];
        const [r1, y1] = profile[Math.min(profile.length - 1, k + 1)];
        const l = Math.hypot(r1 - r0, y1 - y0) || 1;
        return [(y1 - y0) / l, -(r1 - r0) / l];
      };
      for (let i = 0; i < n; i++) {
        const corner = (di, dj) => {
          const a = ((i + di) / n) * Math.PI * 2;
          const [r, y] = profile[j + dj];
          const [out2, up] = slope(j + dj);
          return [[cx + Math.cos(a) * r, cy + y, cz + Math.sin(a) * r], [Math.cos(a) * out2, up, Math.sin(a) * out2]];
        };
        const [a, b, d, e] = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)];
        for (const [p, normal] of [a, b, d, a, d, e]) vertex(p, normal, color, [0, 0], kind, delay);
      }
    }
  }
  const ball = (center, r, color, kind, delay) =>
    lathe(center, Array.from({ length: 11 }, (_, i) => [Math.sin((i / 10) * Math.PI) * r, -Math.cos((i / 10) * Math.PI) * r]), color, kind, delay);

  const stone = mix(c["burgundy-700"], c["garnet-500"], 0.35);
  const roof = mix(c["burgundy-700"], c["garnet-500"], 0.72);
  const marble = c["cream-50"];

  /** A red block with a marble coping and a roof set just inside it. */
  function block(outline, height, delay) {
    prism(outline, 0, height, stone, marble, STONE, delay);
    const cx = outline.reduce((s, p) => s + p[0], 0) / outline.length;
    const cz = outline.reduce((s, p) => s + p[1], 0) / outline.length;
    const inset = outline.map(([x, z]) => {
      const l = Math.hypot(x - cx, z - cz);
      return [x + ((cx - x) / l) * 0.085, z + ((cz - z) / l) * 0.085];
    });
    prism(inset, height, height + 0.012, roof, roof, MATT, delay);
  }

  // Page shadow first: it is the only see-through part.
  quad([-10, -0.52, -7], [10, -0.52, -7], [10, -0.52, 8], [-10, -0.52, 8], [0, 1, 0], c["wine-950"], [[-1, -1], [1, -1], [1, 1], [-1, 1]], TABLE, -1);

  // Base board with rounded corners, then lawns and paths a hair above it.
  const board = [];
  for (const [sx, sz, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]])
    for (let i = 0; i <= 8; i++) {
      const a = ((from + i / 8) * Math.PI) / 2;
      board.push([sx * 5.7 + Math.cos(a) * 0.8, sz * 2.75 + Math.sin(a) * 0.8]);
    }
  prism(board, -0.5, 0, c["blush-200"], mix(c["blush-100"], c["blush-200"], 0.45));
  prism(rect(-6.1, 2.45, 6.1, 3.0), 0, 0.02, marble);
  prism(rect(-6.1, -2.85, 6.1, -2.5), 0, 0.02, marble);
  prism(rect(-1.98, -2.5, -1.68, 2.45), 0, 0.02, marble);
  prism(rect(1.68, -2.5, 1.98, 2.45), 0, 0.02, marble);
  prism(ellipse(0, 0, 0.85, 1.3, 40), 0, 0.02, marble);

  // The two 4s: a slanted wing, a long hall and a tower. Heights differ so roofs never share a plane.
  for (const [x, delay] of [[-5.65, 0.1], [2.1, 0.5]]) {
    const at = (outline) => outline.map(([px, pz]) => [px + x, pz - 2]);
    block(at([[1.75, 0], [2.5, 0], [0.8, 2.5], [0, 2.5]]), 0.72, delay);
    block(at(rect(0, 2.3, 3.55, 3.05)), 0.6, delay + 0.12);
    block(at(rect(2.0, 0, 2.8, 4)), 0.94, delay + 0.24);
  }

  // The 0: a ring around an open courtyard.
  const [N, H, D] = [56, 0.82, 0.36];
  const outer = ellipse(0, 0, 1.5, 2.05, N);
  const inner = ellipse(0, 0, 0.75, 1.25, N);
  let [uo, ui] = [0, 0];
  for (let i = 0; i < N; i++) {
    const k = (i + 1) % N;
    uo = wall(outer[i], outer[k], 0, H, stone, STONE, D, uo);
    ui = wall(inner[k], inner[i], 0, H, stone, STONE, D, ui);
    const ring = (from, to, y, color) => {
      const p = (j, t) => [inner[j][0] + (outer[j][0] - inner[j][0]) * t, y, inner[j][1] + (outer[j][1] - inner[j][1]) * t];
      quad(p(i, from), p(i, to), p(k, to), p(k, from), [0, 1, 0], color, FLAT, MATT, D);
    };
    ring(0, 1, H, marble);
    ring(0.08, 0.92, H + 0.012, roof);
  }

  // Trees in blossom.
  const blossoms = [mix(c["rose-300"], c["garnet-500"], 0.3), mix(c["champagne-200"], c["champagne-400"], 0.35)];
  for (const [x, z, r] of [[-5.75, -1.5, 0.34], [-5.2, -0.75, 0.24], [-4.9, -2.05, 0.22], [-5.5, 1.75, 0.3], [-4.6, 1.6, 0.22], [-2.35, -1.6, 0.2], [-2.3, 1.65, 0.24], [2.35, -1.55, 0.3], [2.7, -0.85, 0.2], [2.4, 1.75, 0.27], [3.35, 1.65, 0.2], [5.7, -1.7, 0.3], [5.65, -0.8, 0.22], [5.75, 1.7, 0.32]]) {
    prism(ellipse(x, z, 0.035, 0.035, 6), 0, r * 1.6, c["wine-950"], c["wine-950"], MATT, 0.9);
    ball([x, r * 1.9, z], r, blossoms[r > 0.26 ? 0 : 1], MATT, 0.9);
  }

  // The map pin, modelled with its tip at the origin and leaning back so it shows its side to the camera.
  const pinStart = out.length;
  const head = Array.from({ length: 15 }, (_, i) => {
    const a = -0.6 + (i / 14) * (Math.PI / 2 + 0.6);
    return [Math.cos(a) * 0.46, 1.12 + Math.sin(a) * 0.46];
  });
  lathe([0, 0, 0], [[0.001, 0], ...head], c["champagne-400"], PIN, -1, 40);
  ball([0, 1.16, 0.28], 0.24, marble, PIN, -1);
  const [cos, sin] = [Math.cos(0.7), Math.sin(0.7)];
  for (let i = pinStart; i < out.length; i += STRIDE)
    for (const at of [i, i + 3]) [out[at + 1], out[at + 2]] = [out[at + 1] * cos + out[at + 2] * sin, out[at + 2] * cos - out[at + 1] * sin];

  return new Float32Array(out);
}

// --- Rendering ---

const VERTEX = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec3 aColor;
layout(location=3) in vec2 aUv; layout(location=4) in float aKind; layout(location=5) in float aDelay;
uniform mat4 uView, uSun; uniform vec3 uPin; uniform float uTime;
out vec3 vPos, vNormal, vColor, vSun; out vec2 vUv; flat out float vKind;
void main() {
  vec3 p = aPos;
  if (aKind > 2.5) p += uPin;
  if (aDelay >= 0.) { // buildings rise out of the board one after another
    float t = clamp((uTime - aDelay) / .9, 0., 1.);
    p.y *= 1. - pow(1. - t, 4.);
  }
  vPos = p; vNormal = aNormal; vColor = aColor; vUv = aUv; vKind = aKind;
  vSun = (uSun * vec4(p, 1.)).xyz * .5 + .5;
  gl_Position = uView * vec4(p, 1.);
}`;

const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vPos, vNormal, vColor, vSun; in vec2 vUv; flat in float vKind;
uniform vec3 uPin, uLight, uGlow, uEye; uniform sampler2DShadow uShadow; uniform bool uDepthOnly;
out vec4 color;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); }
float band(float x, float half_) { float w = fwidth(x) + 1e-4; return 1. - smoothstep(half_ - w, half_ + w, abs(x)); }
void main() {
  if (uDepthOnly) { if (vKind == 2.) discard; color = vec4(1); return; }
  if (vKind == 2.) { // soft shadow under the board
    vec2 d = max(abs(vPos.xz - vec2(.15, .5)) - vec2(5.4, 2.3), 0.);
    float a = .3 * pow(1. - smoothstep(0., 1.9, length(d)), 2.);
    color = vec4(pow(vColor, vec3(1. / 2.2)) * a, a); return;
  }
  vec3 n = normalize(vNormal), base = vColor;
  float reach = distance(vPos.xz, uPin.xz), near = exp(-reach * reach * .42);
  float lit = 0.;
  if (vKind == 1.) {
    float fin = band(fract(vUv.x / .055) - .5, .3); // louvred stone screen
    vec2 cell = vec2(vUv.x / .22, (vUv.y - .1) / .27), id = floor(cell), f = fract(cell) - .5;
    float glass = band(f.x, .24) * band(f.y, .33) * step(0., id.y);
    base = mix(base * mix(.72, 1.06, fin), vColor * .2, glass);
    lit = glass * smoothstep(.1, .5, near + hash(id) * .22);
    base *= .7 + .3 * smoothstep(0., .5, vPos.y); // darker where it meets the ground
  }
  float shade = 0.;
  float turn = hash(gl_FragCoord.xy) * 6.283;
  for (int i = 0; i < 12; i++) { // soft shadow edge
    float a = turn + float(i) * 2.4, r = sqrt((float(i) + .5) / 12.) * .0042;
    shade += texture(uShadow, vec3(vSun.xy + vec2(cos(a), sin(a)) * r, vSun.z - .0022));
  }
  float sun = max(dot(n, uLight), 0.) * shade / 12.;
  vec3 sky = mix(vec3(.36, .27, .29), vec3(.50, .46, .47), n.y * .5 + .5);
  vec3 c = base * (sky + sun * vec3(.62, .56, .48));
  if (vKind == 3.) {
    vec3 h = normalize(uLight + normalize(uEye - vPos));
    c += pow(max(dot(n, h), 0.), 60.) * .5;
  } else c += base * uGlow * near * .55; // the pin's warm pool of light
  c = mix(c, uGlow * 1.25, lit);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)) + (hash(gl_FragCoord.xy + 7.) - .5) * .022; // fine grain
  color = vec4(c, 1.);
}`;

const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((v) => v / Math.hypot(...a));

/** Column-major `projection * lookAt(eye, target)`, plus the camera's axes. */
function camera(eye, target, project) {
  const back = unit(sub(eye, target));
  const right = unit(cross([0, 1, 0], back));
  const up = cross(back, right);
  const view = [right, up, back].map((axis) => [...axis, -dot(axis, eye)]);
  const [px, py, pz, pw, w1, w0] = project; // clip = (px*x, py*y, pz*z + pw, w1*z + w0)
  const rows = [
    view[0].map((v) => v * px),
    view[1].map((v) => v * py),
    view[2].map((v, i) => v * pz + (i === 3 ? pw : 0)),
    view[2].map((v, i) => v * w1 + (i === 3 ? w0 : 0)),
  ];
  return { matrix: new Float32Array([0, 1, 2, 3].flatMap((col) => rows.map((row) => row[col]))), right, up, back };
}

function readTokens(element) {
  const style = getComputedStyle(element);
  const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  return Object.fromEntries(
    TOKENS.map((name) => {
      probe.fillStyle = style.getPropertyValue(`--color-${name}`).trim();
      probe.fillRect(0, 0, 1, 1);
      return [name, [...probe.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => (v / 255) ** 2.2)];
    })
  );
}

const LENS = Math.tan((9 * Math.PI) / 180);
const LIGHT = unit([-0.55, 1, 0.42]);
const REST = [0, 0.3, 0.45]; // the pin waits in the 0's courtyard
const HOVER = 1.2; // clears the tallest roof
const INTRO_SECONDS = 1.9;
const SHADOW_SIZE = 2048;

/**
 * Draws the model on `canvas` and follows the pointer. Returns a cleanup
 * function, or null when WebGL2 isn't available. It only draws while something moves.
 */
export function mountCampusModel(canvas, { still = false } = {}) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const uniform = (name) => gl.getUniformLocation(program, name);
  const u = Object.fromEntries(["uView", "uSun", "uPin", "uTime", "uLight", "uGlow", "uEye", "uDepthOnly"].map((n) => [n, uniform(n)]));

  const colors = readTokens(canvas);
  const mesh = buildMesh(colors);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  [3, 3, 3, 2, 1, 1].reduce((offset, size, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
    return offset + size;
  }, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
  for (const [key, value] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
    gl.texParameteri(gl.TEXTURE_2D, key, value);
  const shadowTexture = gl.getParameter(gl.TEXTURE_BINDING_2D);
  const shadowBuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTexture, 0);

  const sun = camera(LIGHT.map((v) => v * 12), [0, 0, 0], [1 / 7.4, 1 / 7.4, -2 / 22, -13 / 11, 0, 1]);
  gl.uniformMatrix4fv(u.uSun, false, sun.matrix);
  gl.uniform3fv(u.uLight, LIGHT);
  gl.uniform3fv(u.uGlow, colors["champagne-200"]);
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const pin = [...REST];
  let goal = REST;
  const tilt = { x: 0, y: 0, goalX: 0, goalY: 0 };
  let view;
  let frame = 0;
  let last = 0;
  let time = still ? 99 : 0;

  function placeCamera() {
    const aspect = canvas.width / canvas.height;
    const distance = Math.max(7.35 / (LENS * aspect), 4.7 / LENS);
    const yaw = -0.13 + tilt.x * 0.16;
    const pitch = 0.98 - tilt.y * 0.07;
    const eye = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)].map((v) => v * distance);
    const [near, far] = [distance - 12, distance + 14];
    view = { eye, aspect, ...camera(eye, [0, 0, 0.1], [1 / (LENS * aspect), 1 / LENS, (far + near) / (near - far), (2 * far * near) / (near - far), -1, 0]) };
  }

  function draw() {
    placeCamera();
    gl.uniform3fv(u.uPin, pin);
    gl.uniform1f(u.uTime, time);
    gl.uniform3fv(u.uEye, view.eye);
    for (const depthOnly of [true, false]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, depthOnly ? shadowBuffer : null);
      // The shadow map can't be read while it is being written.
      gl.bindTexture(gl.TEXTURE_2D, depthOnly ? null : shadowTexture);
      if (depthOnly) gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
      else gl.viewport(0, 0, canvas.width, canvas.height);
      gl[depthOnly ? "disable" : "enable"](gl.BLEND);
      gl.uniform1i(u.uDepthOnly, depthOnly ? 1 : 0);
      gl.uniformMatrix4fv(u.uView, false, depthOnly ? sun.matrix : view.matrix);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.length / STRIDE);
    }
  }

  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    time += dt;
    const ease = still ? 1 : 1 - Math.exp(-dt * 6);
    let moving = time < INTRO_SECONDS;
    goal.forEach((value, i) => {
      pin[i] += (value - pin[i]) * ease;
      if (Math.abs(value - pin[i]) > 0.002) moving = true;
    });
    for (const axis of ["x", "y"]) {
      const end = tilt[`goal${axis.toUpperCase()}`];
      tilt[axis] += (end - tilt[axis]) * ease * 0.6;
      if (Math.abs(end - tilt[axis]) > 0.002) moving = true;
    }
    draw();
    frame = moving ? requestAnimationFrame(tick) : 0;
  }
  function wake() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  /** Sends the pin to the spot under the pointer, kept on the board. */
  function onPointer(event) {
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = 1 - ((event.clientY - box.top) / box.height) * 2;
    if (!still) [tilt.goalX, tilt.goalY] = [x, y];
    const ray = view.back.map((b, i) => -b + view.right[i] * x * LENS * view.aspect + view.up[i] * y * LENS);
    const steps = (HOVER - view.eye[1]) / ray[1];
    const clamp = (v, max) => Math.min(max, Math.max(-max, v));
    goal = [clamp(view.eye[0] + ray[0] * steps, 6), HOVER, clamp(view.eye[2] + ray[2] * steps, 3)];
    wake();
  }
  function onLeave() {
    goal = REST;
    [tilt.goalX, tilt.goalY] = [0, 0];
    wake();
  }

  const resizer = new ResizeObserver(() => {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const [width, height] = [Math.round(canvas.clientWidth * scale), Math.round(canvas.clientHeight * scale)];
    if (!width || !height) return;
    canvas.width = width;
    canvas.height = height;
    draw(); // at once: resizing clears the canvas
  });
  resizer.observe(canvas);
  placeCamera();
  wake();
  canvas.addEventListener("pointermove", onPointer);
  canvas.addEventListener("pointerdown", onPointer);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("pointercancel", onLeave);

  return () => {
    cancelAnimationFrame(frame);
    resizer.disconnect();
    canvas.removeEventListener("pointermove", onPointer);
    canvas.removeEventListener("pointerdown", onPointer);
    canvas.removeEventListener("pointerleave", onLeave);
    canvas.removeEventListener("pointercancel", onLeave);
  };
}
