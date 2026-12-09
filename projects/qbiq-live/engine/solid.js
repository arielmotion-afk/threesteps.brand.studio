// qbiq floor 12 as a solid 3D model that builds through the night.
// const f = await solidFloor(host); f.set(s)  s: 0 plan drawn on the slab, 1 structure up, 2 layouts placed, 3 finished, up to 4 for the camera to settle
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const FLOOR = await (await fetch(new URL('./floor.json', import.meta.url))).json();

export async function solidFloor(host, o = {}) {
  const DPR = Math.min(2, devicePixelRatio || 1);
  const R = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  R.setPixelRatio(DPR); R.setClearColor(0, 0);
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = .9; R.outputColorSpace = THREE.SRGBColorSpace;
  R.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  host.appendChild(R.domElement);
  const S = new THREE.Scene();
  S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .45;
  const W8 = o.theme === 'warm';
  if (W8) { S.environmentIntensity = .5; R.toneMappingExposure = .82; S.add(new THREE.HemisphereLight(0xFFFFFF, 0x8C7058, .35)); }
  const sun = new THREE.DirectionalLight(W8 ? 0xFFDDB5 : 0xfff6ea, W8 ? 2.8 : 2.6); W8 ? sun.position.set(-80, 30, 46) : sun.position.set(-70, 48, 28); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 260 }); sun.shadow.bias = -.0005; sun.shadow.radius = 5;
  S.add(sun);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: o.shadow ?? (W8 ? .3 : .35), color: W8 ? 0x4A2C14 : 0x050A1F }));
  catcher.rotation.x = -Math.PI / 2; catcher.position.y = -7; catcher.receiveShadow = true; S.add(catcher);

  const P = (x, y) => [x - 35, y - 18.75];
  const C = W8 ? { slab: 0xF4EFE7, clay: 0xFBF8F3, plan: 0xFBF8F3, oak: 0xB98556, chair: 0xE4D8C6, glass: 0xFFE7C2, core: 0xF1EAE0, coreEnd: 0x4A2F1E, line: 0x7A5C44, mull: 0x4A3626 }
    : { slab: 0xF2F4F8, clay: 0xFFFFFF, plan: 0xFFFFFF, oak: 0xC9A27A, chair: 0x2E3756, glass: 0xDCE6FF, core: 0xE6ECFF, coreEnd: 0xC7D2F2, line: 0x0A1230, mull: 0x2B3448 };
  const std = (c, r = .75) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const M = { slab: std(C.slab, .85), clay: std(C.clay, .8), core: std(C.core, .7), deskTop: std(C.plan, .6), deskLeg: std(C.clay, .6), chair: std(C.plan, .7), table: std(C.plan, .6),
    glass: new THREE.MeshStandardMaterial({ color: C.glass, roughness: .08, metalness: 0, transparent: true, opacity: 0, depthWrite: false }) };
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; };

  // slab
  const sh = new THREE.Shape(); FLOOR.OUT.forEach(([x, y], i) => { const [a, b] = P(x, y); i ? sh.lineTo(a, -b) : sh.moveTo(a, -b); });
  const sg = new THREE.ExtrudeGeometry(sh, { depth: .45, bevelEnabled: false }); sg.rotateX(-Math.PI / 2); sg.translate(0, -.45, 0);
  const slab = new THREE.Mesh(sg, M.slab); slab.receiveShadow = slab.castShadow = true; S.add(slab);

  // plan drawn on the slab: outlines of every room and desk, revealed by drawRange
  const lp = [], seg = (a, b, c, d) => lp.push(a, .015, b, c, .015, d);
  const rect = (x0, y0, x1, y1) => { const [a, b] = P(x0, y0), [c, d] = P(x1, y1); seg(a, b, c, b); seg(c, b, c, d); seg(c, d, a, d); seg(a, d, a, b); };
  for (const r of FLOOR.ROOMS) rect(...r);
  rect(...FLOOR.CORE);
  for (const d of FLOOR.DESKS) rect(...d);
  for (const [x, y] of FLOOR.COLS) rect(x - .3, y - .3, x + .3, y + .3);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  const planLines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: C.line, transparent: true, opacity: .55 })); S.add(planLines);
  const nSeg = lp.length / 6;

  // structure: columns and core grow up
  const H3 = 3.2, grow = [];
  for (const [x, y] of FLOOR.COLS) { const [a, b] = P(x, y); const g = new THREE.Group(); g.position.set(a, 0, b); g.add(box(.6, H3, .6, M.clay, 0, H3 / 2, 0)); S.add(g); grow.push({ g, k: (x + y * .5) / 90 }); }
  { const [x0, y0, x1, y1] = FLOOR.CORE, [a, b] = P((x0 + x1) / 2, (y0 + y1) / 2); const g = new THREE.Group(); g.position.set(a, 0, b); g.add(box(x1 - x0, H3, y1 - y0, M.core, 0, H3 / 2, 0)); S.add(g); grow.push({ g, k: .35 }); }

  // layouts: desks, chairs, rooms drop in
  const drop = [];
  for (const [dx0, dy0, dx1, dy1] of FLOOR.DESKS) {
    const [a, b] = P((dx0 + dx1) / 2, (dy0 + dy1) / 2), w = dx1 - dx0, d = dy1 - dy0, g = new THREE.Group(); g.position.set(a, 0, b);
    g.add(box(w, .05, d, M.deskTop, 0, .75, 0)); g.add(box(.06, .72, d * .8, M.deskLeg, -w / 2 + .1, .36, 0)); g.add(box(.06, .72, d * .8, M.deskLeg, w / 2 - .1, .36, 0));
    for (const s of [-1, 1]) for (const k of [-.28, .28]) { g.add(box(.5, .08, .5, M.chair, k * w, .46, s * (d / 2 + .45))); g.add(box(.5, .5, .07, M.chair, k * w, .75, s * (d / 2 + .7))); }
    S.add(g); drop.push({ g, k: (dx0 + dy0 * .6) / 95 });
  }
  const glassWalls = [];
  for (const [r0, s0, r1, s1] of FLOOR.ROOMS) {
    const w = r1 - r0, d = s1 - s0, [a, b] = P((r0 + r1) / 2, (s0 + s1) / 2), g = new THREE.Group(); g.position.set(a, 0, b);
    for (const [ww, dd, ox, oz] of [[w, .06, 0, -d / 2], [w, .06, 0, d / 2], [.06, d, -w / 2, 0], [.06, d, w / 2, 0]]) { const m = box(ww, 2.9, dd, M.glass, ox, 1.45, oz); m.castShadow = false; g.add(m); glassWalls.push(m); }
    g.add(box(w * .6, .06, d * .35, M.table, 0, .75, 0)); g.add(box(.3, .72, .3, M.deskLeg, 0, .36, 0));
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { g.add(box(.5, .08, .5, M.chair, (i - 1.5) * w * .15, .46, s * d * .26)); }
    S.add(g); drop.push({ g, k: (r0 + s0 * .6) / 95 });
  }

  // facade: mullions and glass panes along the outline, they rise last
  const facade = new THREE.Group(), mull = std(C.mull, .5), pts = FLOOR.OUT.map(([x, y]) => new THREE.Vector2(...P(x, y)));
  const fGlass = new THREE.MeshStandardMaterial({ color: C.glass, roughness: .05, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], L = a.distanceTo(b), n = Math.max(1, Math.round(L / 3));
    for (let j = 0; j < n; j++) { const p = a.clone().lerp(b, j / n); const m = box(.12, H3, .12, mull, p.x, H3 / 2, p.y); facade.add(m); }
    const mid = a.clone().add(b).multiplyScalar(.5), pane = new THREE.Mesh(new THREE.PlaneGeometry(L, H3), fGlass);
    pane.position.set(mid.x, H3 / 2, mid.y); pane.rotation.y = -Math.atan2(b.y - a.y, b.x - a.x); facade.add(pane);
    const top = box(L, .12, .12, mull, mid.x, H3, mid.y); top.rotation.y = pane.rotation.y; facade.add(top);
  }
  S.add(facade);

  let glow = null;
  if (W8) { const [x0, y0, x1, y1] = FLOOR.CORE, [a, b] = P((x0 + x1) / 2, (y0 + y1) / 2);
    glow = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + .04, .5, y1 - y0 + .04), new THREE.MeshBasicMaterial({ color: 0xFFB45C, transparent: true, opacity: 0 }));
    glow.position.set(a, 2.35, b); S.add(glow);
    const pl = new THREE.PointLight(0xFFA040, 0, 40, 1.6); pl.position.set(a, 2.4, b + (y1 - y0) / 2 + 2); S.add(pl); glow.userData.pl = pl; }
  // camera
  const cam = new THREE.PerspectiveCamera(28, 1, 1, 600);
  let W = 1, H = 1;
  const fit = () => { W = host.clientWidth || 1; H = host.clientHeight || 1; R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); };
  fit();

  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = x => (x = cl(x), x * x * (3 - 2 * x)), back = x => { x = cl(x); const c = 1.6; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const col = (m, a, b, k) => m.color.lerpColors(new THREE.Color(a), new THREE.Color(b), k);
  let s = 0;
  const render = () => {
    lg.setDrawRange(0, Math.floor(sm(s / .9) * nSeg) * 2);
    planLines.material.opacity = .55 * (1 - sm((s - 2.2) / .6));
    for (const { g, k } of grow) { const e = back((s - 1 - k * .6) / .45); g.scale.y = Math.max(.001, e); g.visible = e > .002; }
    for (const { g, k } of drop) { const e = cl((s - 2 - k * .6) / .4); g.visible = e > 0; g.position.y = (1 - sm(e)) * 6; g.scale.setScalar(.6 + .4 * back(e)); }
    const f = sm((s - 3) / .8);                                                     // finished materials
    col(M.deskTop, C.plan, C.oak, f); col(M.table, C.plan, C.oak, f); col(M.chair, C.plan, C.chair, f); col(M.core, C.core, C.coreEnd, f);
    M.glass.opacity = .32 * f;
    if (glow) { glow.material.opacity = f; glow.userData.pl.intensity = 60 * f; }
    const fz = sm((s - 3.3) / .6); facade.visible = fz > 0; facade.scale.y = Math.max(.001, fz); fGlass.opacity = .2 * fz;
    const yaw = -.95 + .6 * sm(s / 4), el = 1.2 - .62 * sm(s / 4), rad = (o.rad ?? 175) - 55 * sm(s / 4);
    cam.position.set(Math.sin(yaw) * Math.cos(el) * rad, Math.sin(el) * rad, Math.cos(yaw) * Math.cos(el) * rad); cam.lookAt(o.lookX ?? 0, -1, 0);
    R.render(S, cam);
  };
  new ResizeObserver(() => { fit(); render(); }).observe(host);
  render();
  return { set(v) { s = v; render(); } };
}
