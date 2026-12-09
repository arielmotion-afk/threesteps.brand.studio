// qbiq floor 12 as live line art. One instance per canvas.
// const f = await floorLines(host, { ink: true, accent: 0x0040FF, bg: 0xEFEFEB });
// f.set({ t, gap })  t = draw time in seconds (0..f.duration), gap = layer spacing (0 assembled, 20 exploded)
// f.anchor(i)        screen point (px inside host) of layer i's left edge, for callouts
import * as THREE from 'three';
const FLOOR = await (await fetch(new URL('./floor.json', import.meta.url))).json();

export async function floorLines(host, o = {}) {
  const ink = o.ink ?? true, col = o.color ?? (ink ? 0x0A1230 : 0xE6ECFF), bg = o.bg ?? (ink ? 0xEFEFEB : 0x0040FF);
  const accent = o.accent ?? null, yaw = o.yaw ?? -.5, el = o.el ?? .42, fitGap = o.fitGap ?? 20, pad = o.pad ?? 1.06;
  const DPR = Math.min(2, devicePixelRatio || 1);
  const R = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  R.setPixelRatio(DPR); R.setClearColor(0, 0);
  R.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  host.appendChild(R.domElement);
  const S = new THREE.Scene();
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---------- segments ----------
  const pos = [], aP = [], aT = [], aD = [], aO = [], aL = [];
  const P = (x, y) => [x - 35, y - 18.75], V = (x, y, z) => new THREE.Vector3(x, y, z);
  let L = 0;
  const seg = (a, b, t0, dur, op = 1, over = 0) => {
    a = a.clone(); b = b.clone();
    if (over) { const d = b.clone().sub(a).normalize(); a.addScaledVector(d, -over * (.4 + rnd())); b.addScaledVector(d, over * (.4 + rnd())); }
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z); aP.push(0, 1); aT.push(t0, t0); aD.push(dur, dur); aO.push(op, op); aL.push(L, L);
  };
  const dashed = (a, b, t0, dur, op, on = .5, off = .45) => {
    const len = a.distanceTo(b), d = b.clone().sub(a).normalize(); let s = 0;
    while (s < len) { const e = Math.min(len, s + on); seg(a.clone().addScaledVector(d, s), a.clone().addScaledVector(d, e), t0 + dur * s / len, dur * (e - s) / len + .01, op); s = e + off; }
  };
  const ring = (c, r, t0, dur, op = 1, n = 40) => { for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
    seg(V(c.x + Math.cos(a0) * r, c.y, c.z + Math.sin(a0) * r), V(c.x + Math.cos(a1) * r, c.y, c.z + Math.sin(a1) * r), t0 + dur * i / n, dur / n + .005, op); } };
  const box = (x0, z0, x1, z1, y0, y1, t0, dur, op = 1, over = 0) => {
    const c = [V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1)], u = c.map(p => V(p.x, y1, p.z));
    for (let i = 0; i < 4; i++) seg(c[i], c[(i + 1) % 4], t0, dur * .45, op, over);
    for (let i = 0; i < 4; i++) seg(c[i], u[i], t0 + dur * .3, dur * .4, op, over);
    for (let i = 0; i < 4; i++) seg(u[i], u[(i + 1) % 4], t0 + dur * .55, dur * .45, op, over);
  };

  const OUT = FLOOR.OUT.map(([x, y]) => P(x, y)), FH = 4.2, SLAB = .45;
  const cx = [...new Set(FLOOR.COLS.map(c => c[0]))].sort((a, b) => a - b), cy = [...new Set(FLOOR.COLS.map(c => c[1]))].sort((a, b) => a - b);
  const lag = (x, z) => Math.min(1, Math.hypot(x + 35, z + 18) / 75);           // draw from the far left corner outwards

  const slab = (y, t0, dur, op = 1, over = .4) => { for (let i = 0; i < OUT.length; i++) { const [ax, az] = OUT[i], [bx, bz] = OUT[(i + 1) % OUT.length];
    seg(V(ax, y, az), V(bx, y, bz), t0, dur, op, over); seg(V(ax, y - SLAB, az), V(bx, y - SLAB, bz), t0 + dur * .3, dur, op * .7, over * .5); seg(V(ax, y - SLAB, az), V(ax, y, az), t0 + dur * .5, dur * .3, op * .7); } };
  const grid = (y, t0, dur, op, ext = 4) => {
    for (const x of cx) { const [wx] = P(x, 0); dashed(V(wx, y, -18.75 - ext), V(wx, y, 18.75 + ext), t0, dur, op); }
    for (const yy of cy) { const [, wz] = P(0, yy); dashed(V(-35 - ext, y, wz), V(35 + ext, y, wz), t0, dur, op); }
  };
  const ghost = t0 => { for (let i = 0; i < OUT.length; i++) { const [ax, az] = OUT[i], [bx, bz] = OUT[(i + 1) % OUT.length]; dashed(V(ax, 0, az), V(bx, 0, bz), t0, .8, .55, .6, .4); } };

  // ---------- fills: give the drawing real depth ----------
  const fills = [];
  const shape = () => { const sh = new THREE.Shape(); OUT.forEach(([x, z], i) => i ? sh.lineTo(x, -z) : sh.moveTo(x, -z)); return sh; };
  const fill = (geo, color, layer, y, t0, op = 1) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }));
    m.renderOrder = 0; S.add(m); fills.push({ m, layer, y, t0, op }); return m;
  };
  const flat = (geo) => { geo.rotateX(-Math.PI / 2); return geo; };
  const rect = (x0, z0, x1, z1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); return g; };

  const T = i => .2 + i * 1.0;
  // layer 0: slab and structural grid
  L = 0; slab(0, T(0), 1.2, 1); grid(0, T(0) + .3, 1.4, .5);
  fill(flat(new THREE.ShapeGeometry(shape())), bg, 0, -.01, T(0) + .9);
  // layer 1: columns and core
  L = 1; ghost(T(1));
  for (const [x, y] of FLOOR.COLS) { const [wx, wz] = P(x, y), s = .32, d = T(1) + .2 + .9 * lag(wx, wz);
    for (const [ox, oz] of [[-s, -s], [s, -s], [s, s], [-s, s]]) seg(V(wx + ox, 0, wz + oz), V(wx + ox, FH, wz + oz), d, .8, 1); }
  { const [x0, z0] = P(FLOOR.CORE[0], FLOOR.CORE[1]), [x1, z1] = P(FLOOR.CORE[2], FLOOR.CORE[3]);
    box(x0, z0, x1, z1, 0, FH, T(1) + .5, 1.2, 1, .4);
    for (let i = 1; i < 6; i++) { const x = x0 + (x1 - x0) * i / 6; seg(V(x, 0, z1), V(x, FH, z1), T(1) + 1 + i * .06, .6, .45); }
    const g = new THREE.BoxGeometry(x1 - x0, FH, z1 - z0); g.translate((x0 + x1) / 2, FH / 2, (z0 + z1) / 2);
    fill(g, bg, 1, 0, T(1) + 1.2); }
  // layer 2: rooms, desks, chairs, screens, plants
  L = 2; ghost(T(2));
  FLOOR.ROOMS.forEach((r, k) => { const [a, b] = P(r[0], r[1]), [c, d] = P(r[2], r[3]), t = T(2) + .2 + k * .2;
    box(a, b, c, d, 0, 2.9, t, 1.1, .9, .2);
    for (let x = a + 1.2; x < c - .2; x += 1.2) seg(V(x, 0, d), V(x, 2.9, d), t + .5, .5, .4);
    const mx = (a + c) / 2, mz = (b + d) / 2, w = (c - a) * .3, h = (d - b) * .17;
    box(mx - w, mz - h, mx + w, mz + h, .7, .76, t + .6, .6, .9);
    if (accent != null) fill(rect(mx - w, mz - h, mx + w, mz + h), accent, 2, .77, t + 1, .9);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = mx - w + (i + .5) * w / 2; box(x - .22, mz + s * (h + .55) - .22, x + .22, mz + s * (h + .55) + .22, 0, .46, t + .8, .4, .6); }
  });
  for (const dk of FLOOR.DESKS) {
    const [a, b] = P(dk[0], dk[1]), [c, d] = P(dk[2], dk[3]), t = T(2) + .4 + 1.1 * lag((a + c) / 2, (b + d) / 2);
    box(a, b, c, d, .72, .76, t, .6, 1);
    if (accent != null) fill(rect(a, b, c, d), accent, 2, .77, t + .5, .95);
    for (const k of [.28, .72]) {
      const x = a + (c - a) * k, mz = (b + d) / 2;
      seg(V(x - .3, .78, mz), V(x + .3, .78, mz), t + .4, .3, .7); seg(V(x - .3, 1.18, mz), V(x + .3, 1.18, mz), t + .45, .3, .7);   // screens
      seg(V(x - .3, .78, mz), V(x - .3, 1.18, mz), t + .4, .3, .7); seg(V(x + .3, .78, mz), V(x + .3, 1.18, mz), t + .4, .3, .7);
      for (const [z0, z1, zb] of [[b - .75, b - .25, b - .78], [d + .25, d + .75, d + .78]]) {                                  // chairs with backs
        box(x - .25, z0, x + .25, z1, .38, .46, t + .5, .4, .65);
        seg(V(x - .25, .46, zb), V(x - .25, .95, zb), t + .6, .3, .55); seg(V(x + .25, .46, zb), V(x + .25, .95, zb), t + .6, .3, .55); seg(V(x - .25, .95, zb), V(x + .25, .95, zb), t + .65, .3, .55);
        seg(V(x, 0, (z0 + z1) / 2), V(x, .38, (z0 + z1) / 2), t + .55, .25, .4);
      }
    }
  }
  for (const [px, py] of [[3, 3], [26, 35], [44, 35], [67, 22], [3, 24]]) { const [x, z] = P(px, py), t = T(2) + 1.5;        // plants
    box(x - .3, z - .3, x + .3, z + .3, 0, .5, t, .4, .7); ring(V(x, 1.1, z), .55, t + .3, .5, .6, 24); ring(V(x, 1.5, z), .35, t + .4, .4, .45, 18); }
  // layer 3: ceiling, beams, lights
  L = 3; slab(FH + SLAB, T(3), 1.2, .85, .2);
  for (const x of cx) { const [wx] = P(x, 0); seg(V(wx, FH, -18.6), V(wx, FH, 18.6), T(3) + .3, 1, .45, .6); }
  for (const yy of cy) { const [, wz] = P(0, yy); seg(V(-34.8, FH, wz), V(34.8, FH, wz), T(3) + .45, 1, .45, .6); }
  for (let i = 0; i < cx.length - 1; i++) for (let j = 0; j < cy.length - 1; j++) { const [x, z] = P((cx[i] + cx[i + 1]) / 2, (cy[j] + cy[j + 1]) / 2); ring(V(x, FH - .02, z), .55, T(3) + .5 + .8 * lag(x, z), .5, .6); }
  const ceil = fill(flat(new THREE.ShapeGeometry(shape())), bg, 3, FH - .08, T(3) + 1, .94);
  L = 0;
  const duration = T(3) + 2;

  // ---------- line material: draw-on with a bright pen tip, layers move apart in the shader ----------
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  for (const [n, a] of [['aP', aP], ['aT', aT], ['aD', aD], ['aO', aO], ['aL', aL]]) geo.setAttribute(n, new THREE.Float32BufferAttribute(a, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 40, 0), 200);
  const uT = { value: 0 }, uGap = { value: 20 }, uRes = { value: new THREE.Vector2(1, 1) };
  const mat = off => new THREE.ShaderMaterial({
    transparent: true, depthTest: true, depthWrite: false, blending: ink ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uT, uGap, uRes, uOff: { value: new THREE.Vector2(...off) }, uCol: { value: new THREE.Color(col) }, uGain: { value: DPR >= 2 ? (ink ? .75 : .62) : 1 } },
    vertexShader: `attribute float aP,aT,aD,aO,aL; varying float vP,vT,vD,vO; uniform vec2 uOff,uRes; uniform float uGap;
      void main(){ vP=aP; vT=aT; vD=aD; vO=aO; vec3 p=position; p.y+=aL*uGap; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); gl_Position.xy+=uOff*2./uRes*gl_Position.w; }`,
    fragmentShader: `uniform float uT,uGain; uniform vec3 uCol; varying float vP,vT,vD,vO;
      void main(){ float p=clamp((uT-vT)/vD,0.,1.); p=1.-(1.-p)*(1.-p); if(p<=0.||vP>p) discard;
        float tip=(1.-step(.999,p))*smoothstep(p-.06,p,vP); float a=clamp(vO*uGain*(.9+tip*1.4),0.,1.); gl_FragColor=${ink ? 'vec4(uCol,a)' : 'vec4(uCol*a,a)'}; }`
  });
  for (const off of (DPR >= 2 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]])) { const l = new THREE.LineSegments(geo, mat(off)); l.renderOrder = 1; l.frustumCulled = false; S.add(l); }
  // alignment lines between layers, drawn as a separate set so they can stretch with the gap
  const aGeo = new THREE.BufferGeometry(), aPos = [];
  for (const [x, z] of [OUT[0], OUT[2], OUT[4]]) aPos.push(x, -SLAB, z, x, 1, z);
  aGeo.setAttribute('position', new THREE.Float32BufferAttribute(aPos, 3));
  const aMat = new THREE.LineDashedMaterial({ color: col, dashSize: .5, gapSize: .45, transparent: true, opacity: 0 });
  const align = new THREE.LineSegments(aGeo, aMat); align.renderOrder = 1; S.add(align);

  // ---------- camera: orthographic axonometric, fitted to the host ----------
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -500, 500);
  const dir = V(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
  let W = 1, H = 1, view = null;
  const fit = () => {
    W = host.clientWidth || 1; H = host.clientHeight || 1;
    R.setSize(W, H, false); uRes.value.set(W * DPR, H * DPR);
    const top = 3 * fitGap + FH + SLAB, mid = top / 2;
    cam.position.copy(dir).multiplyScalar(150).add(V(0, mid, 0)); cam.lookAt(0, mid, 0); cam.updateMatrixWorld();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, z] of OUT) for (const y of [-SLAB, top]) { const p = V(x, y, z).applyMatrix4(cam.matrixWorldInverse); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const cxv = (x0 + x1) / 2, cyv = (y0 + y1) / 2; let hw = (x1 - x0) / 2 * pad, hh = (y1 - y0) / 2 * pad;
    if (hw / hh > W / H) hh = hw * H / W; else hw = hh * W / H;
    const sx = (o.shiftX || 0) * 2 * hw, sy = (o.shiftY || 0) * 2 * hh;
    view = { cxv, cyv, hw, hh, sx, sy, mid };
    place(st ? st.gap : fitGap);
  };
  const place = gap => {                                          // keep the stack centred as it opens and closes
    const v = view, dy = o.fixed ? 0 : ((3 * gap + FH + SLAB) / 2 - v.mid) * Math.cos(el);
    Object.assign(cam, { left: v.cxv - v.hw - v.sx, right: v.cxv + v.hw - v.sx, top: v.cyv + v.hh - v.sy + dy, bottom: v.cyv - v.hh - v.sy + dy }); cam.updateProjectionMatrix();
  };
  let st = { t: 0, gap: 20 };
  fit();
  const render = () => {
    uT.value = st.t; uGap.value = st.gap; place(st.gap);
    for (const f of fills) {
      const k = Math.min(1, Math.max(0, (st.t - f.t0) / .8));
      f.m.position.y = f.y + f.layer * st.gap; f.m.material.opacity = f.op * k; f.m.visible = k > 0;
    }
    ceil.visible = ceil.visible && st.gap > 6;                       // the ceiling only covers the room once the layers have opened
    align.scale.y = Math.max(.001, 3 * st.gap + FH + SLAB * 2); align.computeLineDistances?.();
    aMat.opacity = .5 * Math.min(1, Math.max(0, (st.gap - 4) / 8)) * Math.min(1, st.t / 1.5);
    R.render(S, cam);
  };
  align.computeLineDistances();
  new ResizeObserver(() => { fit(); render(); }).observe(host);

  return {
    duration, canvas: R.domElement,
    set(s) { Object.assign(st, s); render(); },
    anchor(i) {                                                       // left-most point of layer i, in host pixels
      let best = null;
      for (const [x, z] of OUT) { const p = V(x, i * st.gap + (i === 3 ? FH : 0), z).project(cam); const sx = (p.x + 1) / 2 * W, sy = (1 - p.y) / 2 * H; if (!best || sx < best.x) best = { x: sx, y: sy }; }
      return best;
    },
  };
}
