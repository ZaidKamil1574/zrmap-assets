// Nori Robot section: an interactive 3D replay of the nori-sdk-py MOCK run.
// Data: grace-media/nori-mock-run.json, one row per video frame of the fall-follow program
// (t, state, distance, bearing, lying, commanded vx m/s, vyaw rad/s), i.e. the exact commands the
// mock robot received. The robot is a stylized A3 stand-in built from primitives, sized from the
// joint positions in Nori's published description (wheel track, axle height, caster, lift, shoulders).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const root = document.getElementById('nori-mock');
if (root) init().catch((e) => {
  const cv = document.getElementById('noriCv');
  if (cv) cv.innerHTML = '<p class="nogl">The 3D replay could not load: ' + String(e.message || e) + '</p>';
});

async function init() {
  const DATA = await (await fetch(new URL('grace-media/nori-mock-run.json', import.meta.url))).json();
  const STATES = DATA.states;
  const row = (r) => ({ t: r[0], s: STATES[r[1]], d: r[2], b: r[3] == null ? null : r[3] * Math.PI / 180, lying: !!r[4], vx: r[5], vyaw: r[6], why: DATA.whys[r[7]] || '' });
  const R = DATA.rows.map(row);    // run 1: the video as the camera (the camera never turns)
  const RS = DATA.sim.map(row);    // run 2: --sim-camera, people re-projected to the robot's moving camera
  const N = R.length, T0 = R[0].t, T1 = R[N - 1].t + (R[1].t - R[0].t);
  const fallOpen = (s) => s === 'FALL_GO' || s === 'WITH_PERSON';
  const FALL_T = (R.find((x) => fallOpen(x.s)) || { t: 1e9 }).t;

  // --- the person's world position: the video camera was FIXED, so measured (distance, bearing)
  // place the person in the frame of where the robot started. Missing frames hold the last value.
  let lastP = { x: 1.2, y: 0 };
  const P = R.map((r) => { if (r.d != null && r.b != null) lastP = { x: r.d * Math.cos(r.b), y: r.d * Math.sin(r.b) }; return lastP; });
  // smoothed "lying" (what the camera sees), held 0.3 s so one missed frame doesn't stand them up
  const LY = R.map((r, i) => { for (let j = i; j >= 0 && R[i].t - R[j].t <= 0.3; j--) if (R[j].lying) return true; return false; });

  // --- poses: both runs integrate the commands the mock robot actually received
  function integrate(rows) {
    const out = []; let x = 0, y = 0, th = 0;
    for (let i = 0; i < N; i++) {
      const dt = i ? rows[i].t - rows[i - 1].t : 0;
      th += rows[i].vyaw * dt; x += rows[i].vx * Math.cos(th) * dt; y += rows[i].vx * Math.sin(th) * dt;
      out.push({ x, y, th, vx: rows[i].vx, vyaw: rows[i].vyaw });
    }
    return out;
  }
  const replay = integrate(R), simrun = integrate(RS);
  const rowsOf = () => (mode === 'sim' ? RS : R), pathOf = () => (mode === 'sim' ? simrun : replay);
  const FALL_TS = (RS.find((x) => fallOpen(x.s)) || { t: 1e9 }).t;

  // ---------------------------------------------------------------- three.js scene
  const cvEl = document.getElementById('noriCv');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  cvEl.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(42, 1, 0.05, 80);
  cam.position.set(3.2, 2.6, 3.4);
  const orbit = new OrbitControls(cam, renderer.domElement);
  orbit.target.set(0.4, 0.5, -0.6); orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.495; orbit.minDistance = 1; orbit.maxDistance = 14;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 6, 2); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); scene.add(sun);

  const dark = matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: dark ? 0x10181e : 0xe4ebe7, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(20, 20, dark ? 0x3a4a55 : 0x9fb2aa, dark ? 0x22303a : 0xc8d4cf); grid.position.y = 0.002; scene.add(grid);

  // world (x forward, y left, metres) -> three.js (X right, Y up, Z toward the viewer)
  const W = (x, y, h = 0) => new THREE.Vector3(-y, h, -x);

  // ---- stylized Nori A3, built facing -Z (robot forward) with its origin at base_footprint
  const M = (c, r = 0.55, m = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const shell = M(0xcfd2d6, 0.45), chassis = M(0x1d2023, 0.7), tyre = M(0x111214, 0.9), metal = M(0x8d9196, 0.35, 0.6), plastic = M(0x2a2c2f, 0.6), screen = M(0x0b0e12, 0.25), eye = M(0xffffff, 0.2);
  const robot = new THREE.Group(); scene.add(robot);
  const add = (geo, mat, x, y, z, parent = robot) => { const m = new THREE.Mesh(geo, mat); m.position.copy(W(x, y, z)); m.castShadow = true; parent.add(m); return m; };
  add(new RoundedBoxGeometry(0.45, 0.13, 0.45, 4, 0.05), shell, -0.10, 0, 0.165);          // base shell (0.45 m square)
  add(new THREE.BoxGeometry(0.40, 0.035, 0.40), chassis, -0.10, 0, 0.09);                  // chassis skirt
  for (const s of [1, -1]) {                                                                 // drive wheels, track 0.30 m, axle 0.076 m
    const w = add(new THREE.CylinderGeometry(0.076, 0.076, 0.035, 28), tyre, 0, s * 0.15, 0.076); w.rotation.z = Math.PI / 2;
    const c = add(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 16), tyre, -0.302, s * 0.0875, 0.025); c.rotation.z = Math.PI / 2; // casters
  }
  add(new THREE.CylinderGeometry(0.042, 0.042, 0.035, 24), chassis, -0.005, 0, 0.245);      // lidar puck
  add(new THREE.BoxGeometry(0.15, 0.20, 0.17), chassis, -0.13, 0, 0.33);                    // lower column
  const lift = new THREE.Group(); robot.add(lift);                                           // moves with lift.pos
  const LIFT0 = 0.429, LIFT_EXT = 0.36;                                                      // bottom of travel, mock mid-travel (360 mm)
  add(new THREE.BoxGeometry(0.10, 1, 0.12), metal, -0.13, 0, 0, lift).name = 'mast';
  const top = new THREE.Group(); robot.add(top);
  const TZ = 0.0412;
  add(new RoundedBoxGeometry(0.26, 0.15, 0.17, 3, 0.03), shell, -0.13, 0, TZ + 0.075, top);  // torso shell
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 16), chassis, -0.13, 0, TZ + 0.19, top);  // neck
  const head = add(new RoundedBoxGeometry(0.20, 0.13, 0.13, 3, 0.03), shell, -0.12, 0, TZ + 0.29, top);
  add(new THREE.BoxGeometry(0.16, 0.085, 0.01), screen, -0.05, 0, TZ + 0.29, top);           // face screen
  for (const s of [1, -1]) add(new THREE.SphereGeometry(0.012, 12, 8), eye, -0.043, s * 0.035, TZ + 0.295, top);
  const fcam = add(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 12), plastic, -0.059, 0, 0.066, top); fcam.rotation.x = Math.PI / 2;
  for (const s of [1, -1]) {                                                                  // arms: shoulder at +-0.124 m, hanging forward
    const sh = new THREE.Group(); sh.position.copy(W(-0.13, s * 0.124, 0.091)); top.add(sh);
    add(new THREE.SphereGeometry(0.035, 16, 12), plastic, 0, 0, 0, sh);
    const up = new THREE.Group(); up.rotation.x = 0.35; sh.add(up);
    add(new THREE.CylinderGeometry(0.028, 0.028, 0.185, 14), plastic, 0, s * 0.02, -0.0925, up);
    const el = new THREE.Group(); el.position.copy(W(0, s * 0.02, -0.185)); el.rotation.x = 0.9; up.add(el);
    add(new THREE.SphereGeometry(0.03, 14, 10), plastic, 0, 0, 0, el);
    add(new THREE.CylinderGeometry(0.024, 0.024, 0.17, 14), plastic, 0, 0, -0.085, el);
    add(new THREE.BoxGeometry(0.05, 0.11, 0.04), chassis, 0, 0, -0.22, el);                  // wrist + gripper
  }
  function setLift(ext) {
    const m = lift.getObjectByName('mast'); m.scale.y = LIFT0 - 0.23 + ext; m.position.y = 0.23 + m.scale.y / 2;
    top.position.y = LIFT0 + ext;
  }
  setLift(LIFT_EXT);
  // follow ring (1.5 m), near ring (1.0 m), front camera cone, heading arrow
  const ring = (r, c, dash) => { const g = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 97 }, (_, i) => { const a = i / 96 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * r, 0.01, Math.sin(a) * r); })); const l = new THREE.Line(g, dash ? new THREE.LineDashedMaterial({ color: c, dashSize: 0.12, gapSize: 0.08 }) : new THREE.LineBasicMaterial({ color: c })); l.computeLineDistances(); return l; };
  const followRing = ring(1.5, 0xf2b705, true), nearRing = ring(1.0, 0xff4d3d, true); robot.add(followRing, nearRing);
  const cone = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32, Math.PI / 2 - Math.PI / 3, Math.PI * 2 / 3), new THREE.MeshBasicMaterial({ color: 0x3fd4a2, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  cone.rotation.x = -Math.PI / 2; cone.position.y = 0.006; robot.add(cone);
  const arrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0.02, -0.16), 0.3, 0xffd84a, 0.1, 0.07); robot.add(arrow);

  // ---- person: a simple figure, origin at the feet
  const skin = M(0xf1e6d8, 0.7), cloth = M(dark ? 0x8fa3b8 : 0x3c5266, 0.8), red = new THREE.MeshStandardMaterial({ color: 0xff3b30, roughness: 0.6, emissive: 0x551010 });
  const person = new THREE.Group(); person.rotation.order = 'YXZ'; scene.add(person);
  const pparts = [];
  const pm = (geo, mat, x, y, z, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = true; person.add(m); pparts.push([m, mat]); return m; };
  pm(new THREE.SphereGeometry(0.11, 20, 14), skin, 0, 1.59, 0);
  pm(new THREE.CapsuleGeometry(0.15, 0.42, 6, 12), cloth, 0, 1.18, 0);
  for (const s of [1, -1]) { pm(new THREE.CapsuleGeometry(0.05, 0.55, 4, 10), cloth, s * 0.22, 1.12, 0, s * 0.12); pm(new THREE.CapsuleGeometry(0.065, 0.72, 4, 10), cloth, s * 0.09, 0.42, 0); }
  const fallMark = new THREE.Group(); scene.add(fallMark); fallMark.visible = false;
  { const mat = new THREE.MeshBasicMaterial({ color: 0xff3b30 }); for (const a of [Math.PI / 4, -Math.PI / 4]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.05), mat); b.rotation.set(-Math.PI / 2, 0, a); b.position.y = 0.012; fallMark.add(b); } const rr = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.33, 40), mat); rr.rotation.x = -Math.PI / 2; rr.position.y = 0.012; fallMark.add(rr); }
  // trail
  const trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: 0x39b7ff })); scene.add(trail);

  // ---------------------------------------------------------------- UI
  const $ = (id) => document.getElementById(id);
  const vid = document.getElementById('nVid');   // the recorded video beside the replay, kept in step with t
  const syncVid = () => { if (!vid) return; try { if (Math.abs(vid.currentTime - t) > 0.15) vid.currentTime = Math.max(0, t); } catch (e) { /* not loaded yet */ } };
  const ui = { play: $('nPlay'), seek: $('nSeek'), state: $('nState'), t: $('nT'), cmd: $('nCmd'), why: $('nWhy'), mode: $('nMode'), note: $('nNote'), chart: $('nChart'), heading: $('nHead') };
  let mode = 'replay', view = 'orbit', playing = true, speed = 1, t = T0, lastFrame = performance.now(), visible = false;
  const qs = new URLSearchParams(location.search);   // deep links: ?nori_t=7.5&nori_mode=sim&nori_view=top
  if (qs.has('nori_t')) { t = clamp(+qs.get('nori_t') || T0, T0, T1); playing = false; }
  const btns = (sel, fn) => root.querySelectorAll(sel).forEach((b) => b.addEventListener('click', () => { root.querySelectorAll(sel).forEach((o) => o.setAttribute('aria-pressed', String(o === b))); fn(b.dataset.v); }));
  btns('[data-nmode]', (v) => { mode = v; drawChart(); });
  btns('[data-nview]', (v) => { view = v; if (v === 'orbit') { cam.position.set(3.2, 2.6, 3.4); orbit.target.set(0.4, 0.5, -0.6); } });
  btns('[data-nspeed]', (v) => { speed = +v; if (vid) vid.playbackRate = speed; });
  root.querySelectorAll('[data-ntog]').forEach((b) => b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); ({ ring: () => { followRing.visible = on; nearRing.visible = on && fallOpen(rowsOf()[idxAt(t)].s); }, trail: () => { trail.visible = on; }, cone: () => { cone.visible = on; } })[b.dataset.ntog](); }));
  for (const [k, sel] of [['nori_mode', '[data-nmode]'], ['nori_view', '[data-nview]']]) { let v = qs.get(k); if (v === 'closed') v = 'sim'; const b = v && root.querySelector(sel + '[data-v="' + v + '"]'); if (b) b.click(); }
  if (!playing) ui.play.textContent = 'Play';
  ui.play.addEventListener('click', () => { if (t >= T1 - 1e-3) t = T0; playing = !playing; ui.play.textContent = playing ? 'Pause' : 'Play'; if (vid) { syncVid(); if (playing) vid.play().catch(() => {}); else vid.pause(); } });
  ui.seek.min = T0; ui.seek.max = T1; ui.seek.step = 0.01;
  ui.seek.addEventListener('input', () => { t = +ui.seek.value; playing = false; ui.play.textContent = 'Play'; if (vid) { vid.pause(); syncVid(); } });
  if (vid) vid.addEventListener('canplay', () => { syncVid(); if (playing && visible) vid.play().catch(() => {}); }, { once: true });
  const idxAt = (tt) => { let lo = 0, hi = N - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (R[m].t <= tt) lo = m; else hi = m - 1; } return lo; };

  // speed chart: angular (amber) and linear (green) the mock received in the selected run (solid),
  // the other run dashed and faint; red band = confirmed fall in the selected run
  const cx = ui.chart.getContext('2d');
  function drawChart() {
    const c = ui.chart, dpr = Math.min(devicePixelRatio, 2), w = c.clientWidth, h = c.clientHeight;
    if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr; }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, w, h);
    const css = getComputedStyle(root), ink = css.getPropertyValue('--mute').trim() || '#888';
    const X = (tt) => 34 + (tt - T0) / (T1 - T0) * (w - 44), Y = (v) => h / 2 - v / 1.0 * (h / 2 - 14);
    cx.fillStyle = 'rgba(255,59,48,.14)';
    const rows = rowsOf(), other = mode === 'sim' ? R : RS;
    let s0 = null; rows.forEach((r, i) => { const f = fallOpen(r.s); if (f && s0 == null) s0 = r.t; if ((!f || i === N - 1) && s0 != null) { cx.fillRect(X(s0), 4, X(r.t) - X(s0), h - 8); s0 = null; } });
    cx.strokeStyle = ink; cx.globalAlpha = 0.35; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(34, Y(0)); cx.lineTo(w - 10, Y(0)); cx.stroke(); cx.globalAlpha = 1;
    cx.fillStyle = ink; cx.font = '11px Manrope,system-ui,sans-serif'; cx.fillText('+1', 6, Y(1) + 4); cx.fillText('0', 14, Y(0) + 4); cx.fillText('-1', 8, Y(-1) + 4);
    const line = (arr, key, col, dash) => { cx.strokeStyle = col; cx.lineWidth = 2; cx.setLineDash(dash ? [5, 4] : []); cx.beginPath(); arr.forEach((p, i) => { const fx = X(R[i].t), fy = Y(p[key]); i ? cx.lineTo(fx, fy) : cx.moveTo(fx, fy); }); cx.stroke(); cx.setLineDash([]); };
    cx.globalAlpha = 0.45; line(other, 'vyaw', '#f2a900', true); line(other, 'vx', '#2fbf8f', true); cx.globalAlpha = 1;
    line(rows, 'vyaw', '#f2a900'); line(rows, 'vx', '#2fbf8f');
    const px = X(t); cx.strokeStyle = css.getPropertyValue('--ink').trim() || '#000'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(px, 2); cx.lineTo(px, h - 2); cx.stroke();
  }
  const chartSeek = (e) => { const r = ui.chart.getBoundingClientRect(); t = clamp(T0 + (e.clientX - r.left - 34) / (r.width - 44) * (T1 - T0), T0, T1); playing = false; ui.play.textContent = 'Play'; if (vid) { vid.pause(); syncVid(); } };
  ui.chart.addEventListener('pointerdown', (e) => { chartSeek(e); ui.chart.setPointerCapture(e.pointerId); });
  ui.chart.addEventListener('pointermove', (e) => { if (e.buttons) chartSeek(e); });

  function resize() { const w = cvEl.clientWidth, h = cvEl.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / Math.max(h, 1); cam.updateProjectionMatrix(); drawChart(); }
  new ResizeObserver(resize).observe(cvEl); resize();
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) lastFrame = performance.now(); if (vid) { if (visible && playing) { syncVid(); vid.play().catch(() => {}); } else vid.pause(); } }, { threshold: 0.05 }).observe(cvEl);

  const lie = { a: 0 };
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    const dt = Math.min(0.1, (now - lastFrame) / 1000); lastFrame = now;
    if (playing) {
      if (vid && !vid.paused && vid.readyState >= 2) t = clamp(vid.currentTime, T0, T1);   // the video is the clock while it plays
      else t += dt * speed;
      if (t >= T1) { t = T1; playing = false; ui.play.textContent = 'Replay'; if (vid) vid.pause(); }
    }
    const i = idxAt(t), r = rowsOf()[i], path = pathOf(), p = path[i];
    // robot
    robot.position.copy(W(p.x, p.y)); robot.rotation.y = p.th;
    nearRing.visible = followRing.visible && fallOpen(r.s);
    { const a = trailGeo.attributes.position.array; for (let k = 0; k <= i; k++) { const v = W(path[k].x, path[k].y, 0.012); a[k * 3] = v.x; a[k * 3 + 1] = v.y; a[k * 3 + 2] = v.z; } trailGeo.setDrawRange(0, i + 1); trailGeo.attributes.position.needsUpdate = true; }
    // person: upright, or lying flat across the line of sight from the camera
    const q = P[i], target = LY[i] ? 1 : 0; lie.a += (target - lie.a) * Math.min(1, dt * 6);
    const bear = Math.atan2(q.y, q.x), yaw = bear + Math.PI / 2;
    const dir = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const centre = W(q.x, q.y); person.position.copy(centre).addScaledVector(dir, -0.85 * lie.a); person.position.y = 0.12 * lie.a;
    person.rotation.set(-Math.PI / 2 * lie.a, yaw, 0);
    const alarm = fallOpen(r.s); pparts.forEach(([m, mat]) => { m.material = alarm ? red : mat; });
    if (alarm && !fallMark.visible) { fallMark.visible = true; fallMark.position.copy(centre); }
    if (t < (mode === 'sim' ? FALL_TS : FALL_T)) fallMark.visible = false;
    // camera views
    if (view === 'top') { const c = W(p.x, p.y); cam.position.set(c.x, 7.5, c.z + 0.01); cam.lookAt(c.x, 0, c.z); }
    else if (view === 'robot') {   // front camera: 0.071 m ahead of the lift, 0.066 m up, pitched 20 deg down
      const ch = LIFT0 + LIFT_EXT + 0.066, cxr = -0.059 + 0.02;
      cam.position.copy(W(p.x + cxr * Math.cos(p.th), p.y + cxr * Math.sin(p.th), ch));
      cam.lookAt(W(p.x + 3 * Math.cos(p.th), p.y + 3 * Math.sin(p.th), ch - 3 * Math.tan(20 * Math.PI / 180)));
    }
    else orbit.update();
    // HUD
    const st = r.s === 'WITH_PERSON' || r.s === 'FALL_GO' ? 'FALL' : r.s;
    ui.state.textContent = st; ui.state.dataset.s = st;
    ui.t.textContent = 't = ' + t.toFixed(2) + ' s';
    const lin = p.vx, ang = p.vyaw;
    ui.cmd.textContent = 'sent to mock: jog base linear ' + sgn(lin) + ' angular ' + sgn(ang);
    ui.why.textContent = r.s + ': ' + r.why + (r.d != null ? '  ·  person ' + r.d.toFixed(2) + ' m, ' + (r.b * 180 / Math.PI).toFixed(0) + '°' : '');
    ui.heading.textContent = 'heading ' + (p.th * 180 / Math.PI).toFixed(0) + '°';
    if (document.activeElement !== ui.seek) ui.seek.value = t;
    drawChart();
    renderer.render(scene, cam);
  }
  window.__3d = window.__3d || true;
  requestAnimationFrame(frame);
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
function sgn(v) { return (v >= 0 ? '+' : '') + v.toFixed(2); }
