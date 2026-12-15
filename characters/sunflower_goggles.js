// Sunflower Mage — hand-built procedural three.js character (v2, round 2)
export default function create(ctx) {
  const T = ctx.THREE;
  const mat = ctx.mat, outline = ctx.outline;

  const C = {
    petalBack: 0xe88a18, petalMid: 0xf5ab26, petalFront: 0xfdc33c,
    face: 0xb04a1c, faceRim: 0x8e3a15, mouthIn: 0x5a1a10, lip: 0x8c2f1a, teeth: 0xfff8e6, toothLine: 0xcdb88e,
    rim: 0xd9b680, rimDark: 0x7a5230, lens: 0xc4522c, pupil: 0x2a1a0f,
    coat: 0x1f5636, coatDark: 0x17432a, collar: 0x2f7544, collarIn: 0x3d8750, cuff: 0xefe6d2, glove: 0x2a6a40,
    shirt: 0xf3ead6, button: 0xe9b538, buttonDark: 0xb07f1e,
    boot: 0x6b3f22, bootCuff: 0x7d4c2a, sole: 0x3d2212,
    wood: 0x6a4126, gold: 0xf0b530, goldDark: 0xc78a1c, leaf: 0x3f8a3a,
  };

  const group = new T.Group();
  const root = new T.Group();
  group.add(root);

  const V = (x, y, z) => new T.Vector3(x, y, z);
  function mesh(geo, color, opts) { const m = new T.Mesh(geo, mat(color, opts)); m.castShadow = true; m.receiveShadow = true; return m; }
  function sph(r, color, sx = 1, sy = 1, sz = 1, seg = 20) { const m = mesh(new T.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))), color); m.scale.set(sx, sy, sz); return m; }
  function joint(parent, x = 0, y = 0, z = 0) { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; }

  // head ellipsoid (used to conform facial features to the surface)
  const HR = [0.19 * 1.08, 0.19 * 1.0, 0.19 * 0.86];
  function surfZ(x, y) {
    const k = 1 - (x / HR[0]) ** 2 - (y / HR[1]) ** 2;
    return HR[2] * Math.sqrt(Math.max(0.02, k));
  }
  // bend a flat (XY-extruded) geometry so it hugs the head surface; offset = how far in front of the surface the back sits
  function conform(g, cx, cy, offset) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + cx, y = p.getY(i) + cy;
      p.setZ(i, p.getZ(i) + surfZ(x, y) + offset);
    }
    g.computeVertexNormals();
    return g;
  }

  function petalGeo(len, wid, thick, bend = 0.12) {
    const s = new T.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(wid * 0.95, len * 0.18, wid * 1.02, len * 0.62, 0, len);
    s.bezierCurveTo(-wid * 1.02, len * 0.62, -wid * 0.95, len * 0.18, 0, 0);
    const g = new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.8, bevelSize: wid * 0.12, bevelSegments: 3, curveSegments: 10 });
    g.translate(0, 0, -thick / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const xn = x / wid, yn = y / len;
      p.setZ(i, p.getZ(i) - bend * xn * xn * (0.4 + 0.6 * yn) + 0.06 * yn * yn);
    }
    g.computeVertexNormals();
    return g;
  }

  // ---------- skeleton ----------
  const hips = joint(root, 0, 0.2, 0);
  const spine = joint(hips, 0, 0.02, 0);
  const chest = joint(spine, 0, 0.07, 0);
  const neck = joint(chest, 0, 0.06, 0);
  const head = joint(neck, 0, 0.19, 0);

  // ---------- legs & boots (peek out under the hem) ----------
  const legs = [], feet = [];
  for (const sx of [-1, 1]) {
    const leg = joint(hips, sx * 0.062, -0.02, 0);
    const foot = joint(leg, 0, -0.14, 0.005);
    const boot = sph(0.05, C.boot, 1.0, 0.8, 1.4, 16); boot.position.set(0, -0.012, 0.02); foot.add(boot); outline(boot, 0.007);
    const cuffB = mesh(new T.CylinderGeometry(0.044, 0.04, 0.05, 14), C.bootCuff); cuffB.position.set(0, 0.025, 0.0); foot.add(cuffB); outline(cuffB, 0.005);
    const sole = sph(0.046, C.sole, 1.05, 0.25, 1.45, 12); sole.position.set(0, -0.044, 0.02); foot.add(sole);
    legs.push(leg); feet.push(foot);
  }

  // ---------- coat ----------
  const prof = [
    [0.0, -0.145], [0.19, -0.145], [0.196, -0.12], [0.185, -0.06], [0.165, 0.0], [0.15, 0.06], [0.15, 0.1], [0.125, 0.13], [0.06, 0.145], [0.0, 0.145],
  ].map(([x, y]) => new T.Vector2(x, y));
  const coatGeo = new T.LatheGeometry(prof, 40);
  {
    const p = coatGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = Math.hypot(x, z); if (r < 1e-4) continue;
      const a = Math.atan2(x, z);
      const nr = r * (1 - 0.08 * Math.abs(Math.cos(a))) * (1 + 0.06 * Math.abs(Math.sin(a)));
      let ny = y;
      if (y < -0.1) ny += 0.012 * (0.5 + 0.5 * Math.cos(a * 8));
      p.setX(i, Math.sin(a) * nr); p.setZ(i, Math.cos(a) * nr); p.setY(i, ny);
    }
    coatGeo.computeVertexNormals();
  }
  const coat = mesh(coatGeo, C.coat); coat.material = mat(C.coat, { side: T.DoubleSide });
  hips.add(coat); outline(coat, 0.01);
  // front surface radius of the coat around its middle (for placing shirt/flaps)
  const shirt = sph(0.1, C.shirt, 0.7, 1.15, 0.4, 18); shirt.position.set(0, -0.06, 0.14); hips.add(shirt);
  for (const sx of [-1, 1]) {
    const flap = sph(0.1, C.coat, 0.4, 1.3, 0.26, 14);
    flap.position.set(sx * 0.08, -0.055, 0.15); flap.rotation.z = sx * 0.12; hips.add(flap);
  }
  const button = sph(0.026, C.button, 1, 1, 0.55, 14); button.position.set(0, 0.012, 0.15); hips.add(button); outline(button, 0.005);
  const buttonIn = sph(0.012, C.buttonDark, 1, 1, 0.5, 10); buttonIn.position.set(0, 0.012, 0.164); hips.add(buttonIn);

  // collar: leaf-like scalloped collar lying on the shoulders
  const collarGrp = joint(chest, 0, 0.05, 0.0);
  const collarRing = mesh(new T.TorusGeometry(0.1, 0.028, 8, 24), C.collar); collarRing.rotation.x = Math.PI / 2; collarRing.scale.set(1, 1, 0.8); collarGrp.add(collarRing);
  const collarPetals = [];
  const NC = 9;
  for (let i = 0; i < NC; i++) {
    const a = -Math.PI * 0.85 + (i / (NC - 1)) * Math.PI * 1.7;
    const pj = joint(collarGrp, Math.sin(a) * 0.085, -0.005, Math.cos(a) * 0.08);
    const pm = mesh(petalGeo(0.06, 0.036, 0.012, 0.25), i % 2 ? C.collar : C.collarIn);
    pm.rotation.x = Math.PI * 0.36;
    pj.rotation.y = a;
    pj.add(pm);
    collarPetals.push({ j: pj, base: pm.rotation.x, ph: i * 0.9 });
  }

  // ---------- arms ----------
  const arms = {};
  function buildArm(sx) {
    const sh = joint(chest, sx * 0.125, 0.03, 0);
    const shoulder = sph(0.05, C.coat, 1, 1, 1, 14); sh.add(shoulder); // connects sleeve to torso
    const ua = joint(sh, 0, 0, 0);
    const upper = mesh(new T.CapsuleGeometry(0.04, 0.06, 4, 12), C.coat); upper.position.y = -0.045; ua.add(upper); outline(upper, 0.007);
    const fa = joint(ua, 0, -0.09, 0);
    const fore = mesh(new T.CapsuleGeometry(0.038, 0.045, 4, 12), C.coat); fore.position.y = -0.03; fa.add(fore); outline(fore, 0.006);
    const cuff = mesh(new T.CylinderGeometry(0.048, 0.044, 0.034, 14), C.cuff); cuff.position.y = -0.062; fa.add(cuff); outline(cuff, 0.005);
    const hand = joint(fa, 0, -0.09, 0);
    arms[sx < 0 ? 'R' : 'L'] = { sh, ua, fa, hand, sx };
  }
  buildArm(-1); buildArm(1);
  const armR = arms.R, armL = arms.L;
  // left glove (open, relaxed)
  const gloveL = sph(0.046, C.glove, 1, 1.05, 0.95, 14); armL.hand.add(gloveL); outline(gloveL, 0.007);
  const thumbL = sph(0.02, C.glove, 1, 1.3, 1, 10); thumbL.position.set(-0.028, 0.012, 0.028); armL.hand.add(thumbL);

  // ---------- staff (lives in root space; right hand is solved onto it every frame) ----------
  const staff = joint(root, -0.27, 0.0, 0.07);
  const SHAFT_R = 0.017;
  const shaft = mesh(new T.CylinderGeometry(SHAFT_R, SHAFT_R * 1.1, 0.8, 12), C.wood); shaft.position.y = 0.4; staff.add(shaft); outline(shaft, 0.004);
  const butt = sph(SHAFT_R * 1.1, C.wood, 1, 0.7, 1, 10); staff.add(butt);
  for (const [yy, rr] of [[0.05, 0.023], [0.62, 0.024], [0.7, 0.023]]) {
    const band = mesh(new T.CylinderGeometry(rr, rr, 0.028, 12), C.gold); band.position.y = yy; staff.add(band);
  }
  const leafJ = joint(staff, 0.014, 0.2, 0.0);
  const leaf = mesh(petalGeo(0.075, 0.032, 0.008, 0.3), C.leaf); leaf.rotation.z = -1.15; leaf.rotation.y = 0.5; leafJ.add(leaf); outline(leaf, 0.004);
  const sunJ = joint(staff, 0, 0.79, 0);
  const sunSpin = joint(sunJ, 0, 0, 0);
  const sunCore = mesh(new T.CylinderGeometry(0.075, 0.075, 0.026, 28), C.gold, { emissive: 0x000000 }); sunCore.rotation.x = Math.PI / 2; sunSpin.add(sunCore); outline(sunCore, 0.006);
  {
    const pts = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40; const a = t * Math.PI * 3.2; const r = 0.009 + t * 0.048; pts.push(V(Math.cos(a) * r, Math.sin(a) * r, 0)); }
    const swirl = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, 0.006, 5, false), C.goldDark, { emissive: 0x000000 });
    swirl.position.z = 0.015; sunSpin.add(swirl);
    const swirl2 = swirl.clone(); swirl2.position.z = -0.015; sunSpin.add(swirl2);
  }
  const sunRays = [];
  const NR = 10;
  for (let i = 0; i < NR; i++) {
    const a = (i / NR) * Math.PI * 2;
    const rj = joint(sunSpin, 0, 0, 0); rj.rotation.z = a;
    const ray = mesh(petalGeo(0.055, 0.026, 0.014, 0.05), C.gold, { emissive: 0x000000 }); ray.position.y = 0.066; rj.add(ray);
    sunRays.push(ray);
  }
  const glow = new T.Mesh(new T.SphereGeometry(0.14, 16, 12), new T.MeshBasicMaterial({ color: 0xffd766, transparent: true, opacity: 0.0, depthWrite: false, blending: T.AdditiveBlending }));
  sunJ.add(glow);
  const GRIP_Y = 0.33; // grip height on the staff (staff local)

  // right glove: palm + curled fingers wrapping the shaft + thumb
  const handR = armR.hand;
  const palmR = sph(0.044, C.glove, 1.0, 1.05, 0.9, 14); handR.add(palmR); outline(palmR, 0.007);
  const fingerGrp = joint(staff, 0, GRIP_Y, 0); // fingers wrap the shaft; staff & hand move together
  // fingers: three curled bands wrapping the shaft, tips ending on the front (+Z) where the camera sees them
  const FR = SHAFT_R + 0.011;
  for (let i = 0; i < 3; i++) {
    const pts = [];
    const a0 = -Math.PI * 0.15, a1 = Math.PI * 1.2; // from the palm side (body side, +X) around the back/outside to the front
    for (let k = 0; k <= 16; k++) { const a = a0 + (a1 - a0) * k / 16; pts.push(V(Math.cos(a) * FR, 0, Math.sin(a) * FR)); }
    const f = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, 0.0115, 6, false), C.glove);
    f.position.y = (i - 1) * 0.025;
    fingerGrp.add(f);
    const tip = sph(0.0125, C.glove, 1, 1, 1, 8); tip.position.copy(pts[pts.length - 1]); tip.position.y = f.position.y; fingerGrp.add(tip);
  }
  const thumbR = sph(0.017, C.glove, 1.0, 1.6, 1.0, 10); thumbR.position.set(0.02, 0.045, FR + 0.004); thumbR.rotation.z = -0.6; fingerGrp.add(thumbR);

  // ---------- head ----------
  const headBall = sph(0.19, C.face, 1.08, 1.0, 0.86, 28); head.add(headBall); outline(headBall, 0.01);

  // petals: pivot ring that can spin (petal-spin move), each petal in its own joint for secondary motion
  const petalPivot = joint(head, 0, 0, 0);
  const petals = [];
  function petalLayer(n, len, wid, thick, color, z, tiltBack, offset, radius, layer) {
    for (let i = 0; i < n; i++) {
      const a = offset + (i / n) * Math.PI * 2;
      const pj = joint(petalPivot, Math.sin(a) * radius, Math.cos(a) * radius, z);
      pj.rotation.z = -a;
      pj.rotation.x = tiltBack;
      const pm = mesh(petalGeo(len, wid, thick, 0.14), color);
      pj.add(pm); outline(pm, 0.006);
      petals.push({ j: pj, a, layer, rx: tiltBack, rz: -a, ph: i * 1.7 + layer * 2.1 });
    }
  }
  petalLayer(12, 0.19, 0.072, 0.018, C.petalBack, -0.08, -0.22, 0.13, 0.13, 0);
  petalLayer(12, 0.165, 0.066, 0.018, C.petalMid, -0.035, -0.06, 0.13 + Math.PI / 12, 0.14, 1);
  petalLayer(10, 0.125, 0.06, 0.016, C.petalFront, 0.005, 0.18, 0.0, 0.15, 2);

  // mouth: conformed to the head surface
  const MY = -0.078;
  const mouthGrp = joint(head, 0, MY, 0);
  {
    const s = new T.Shape();
    s.moveTo(-0.13, 0.03);
    s.quadraticCurveTo(0, 0.055, 0.13, 0.03);
    s.quadraticCurveTo(0.11, -0.075, 0, -0.085);
    s.quadraticCurveTo(-0.11, -0.075, -0.13, 0.03);
    const cg = new T.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.005, bevelSegments: 2, curveSegments: 16 });
    conform(cg, 0, MY, -0.005);
    const cav = mesh(cg, C.mouthIn); mouthGrp.add(cav);
    const ts = new T.Shape();
    ts.moveTo(-0.122, 0.03);
    ts.quadraticCurveTo(0, 0.052, 0.122, 0.03);
    ts.quadraticCurveTo(0.11, -0.012, 0, -0.016);
    ts.quadraticCurveTo(-0.11, -0.012, -0.122, 0.03);
    const tg = new T.ExtrudeGeometry(ts, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.003, bevelSegments: 1, curveSegments: 16 });
    conform(tg, 0, MY, -0.001);
    const teeth = mesh(tg, C.teeth); mouthGrp.add(teeth);
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.04;
      const ln = mesh(new T.BoxGeometry(0.003, 0.03, 0.002), C.toothLine);
      ln.position.set(x, 0.019 - Math.abs(i) * 0.002, surfZ(x, MY + 0.019) + 0.0045);
      mouthGrp.add(ln);
    }
  }

  // goggles: octagonal rims, conformed, sitting on the face
  const GY = 0.045;
  const goggles = joint(head, 0, GY, 0);
  const lids = [];
  function octPath(r, corner = 0.3) {
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const a0 = Math.PI / 8 + i * Math.PI / 4;
      const a1 = Math.PI / 8 + (i + 1) * Math.PI / 4;
      const p0 = [Math.cos(a0) * r, Math.sin(a0) * r], p1 = [Math.cos(a1) * r, Math.sin(a1) * r];
      pts.push([p0[0] + (p1[0] - p0[0]) * corner * 0.5, p0[1] + (p1[1] - p0[1]) * corner * 0.5]);
      pts.push([p1[0] - (p1[0] - p0[0]) * corner * 0.5, p1[1] - (p1[1] - p0[1]) * corner * 0.5]);
    }
    return pts;
  }
  function octShape(r) { const s = new T.Shape(); octPath(r).forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; }
  function octRing(ro, ri) { const s = octShape(ro); const h = new T.Path(); octPath(ri).reverse().forEach(([x, y], i) => i ? h.lineTo(x, y) : h.moveTo(x, y)); h.closePath(); s.holes.push(h); return s; }
  const glints = [];
  for (const sx of [-1, 1]) {
    const gx = sx * 0.074;
    const gj = joint(goggles, gx, 0.0, 0);
    gj.rotation.z = sx * 0.08;
    const rimG = new T.ExtrudeGeometry(octRing(0.078, 0.059), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 });
    conform(rimG, gx, GY, -0.004);
    const rim = mesh(rimG, C.rim); gj.add(rim); outline(rim, 0.005);
    const lensG = new T.ExtrudeGeometry(octShape(0.063), { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 });
    conform(lensG, gx, GY, -0.001);
    gj.add(mesh(lensG, C.lens));
    const eye = sph(0.03, C.pupil, 1.25, 0.4, 0.25, 14); eye.position.set(sx * 0.004, -0.004, surfZ(gx, GY) + 0.008); eye.rotation.z = sx * -0.12; gj.add(eye);
    const lidG = new T.ExtrudeGeometry(octShape(0.061), { depth: 0.003, bevelEnabled: false });
    conform(lidG, gx, GY, 0.009);
    const lid = mesh(lidG, C.lens); lid.scale.y = 0.001; gj.add(lid); lids.push(lid);
    const gl = new T.Mesh(new T.SphereGeometry(0.011, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
    gl.scale.set(1.6, 0.7, 0.3); gl.position.set(-0.02, -0.03, surfZ(gx - 0.02, GY - 0.03) + 0.011); gj.add(gl); glints.push(gl);
  }
  const bridgeG = new T.BoxGeometry(0.03, 0.018, 0.012); conform(bridgeG, 0, GY, -0.002);
  goggles.add(mesh(bridgeG, C.rim));
  // strap: curved band around the sides/back of the head
  {
    const pts = [];
    for (let i = 0; i <= 24; i++) { const a = -Math.PI * 0.55 + (i / 24) * Math.PI * 1.1 + Math.PI * 0.5; pts.push(V(Math.cos(a) * HR[0] * 1.02 * -1, GY, Math.sin(a) * HR[2] * 1.02)); }
    // simpler: parametric around head in XZ plane from left to right via back
    const sp = [];
    for (let i = 0; i <= 30; i++) { const a = Math.PI * 0.5 + (i / 30) * Math.PI; sp.push(V(Math.cos(a) * (HR[0] + 0.004) * 1.0 , GY + 0.0, Math.sin(a) * (HR[2] + 0.004))); }
    // a from 90deg (front) ... build explicitly
    const pts2 = [];
    for (let i = 0; i <= 30; i++) { const a = Math.PI * (0.42 + 1.16 * i / 30); pts2.push(V(-Math.cos(a) * (HR[0] + 0.003), GY, -Math.sin(a) * (HR[2] + 0.003))); }
    const strap = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts2), 30, 0.011, 6, false), C.rimDark);
    // strap removed: it crossed the face
  }

  // ---------- animation state ----------
  let moveT = -1;
  const MOVE_LEN = 1.6;
  let blinkT = -1, nextBlink = 1.5 + Math.random() * 2;
  let fidgetT = -1, nextFidget = 3 + Math.random() * 3, fidgetKind = 0;
  const spr = petals.map(() => ({ x: 0, v: 0, z: 0, vz: 0 }));
  const colSpr = collarPetals.map(() => ({ x: 0, v: 0 }));
  const coatSpr = { x: 0, v: 0 };
  const staffSpr = { x: 0, v: 0 };
  let prevHeadYaw = 0, prevHeadPitch = 0, prevBodyY = 0;

  const ease = (x) => x * x * (3 - 2 * x);
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const pulse = (t, a, b) => { if (t <= a || t >= b) return 0; return Math.sin(Math.PI * (t - a) / (b - a)); };
  const ramp = (t, a, b) => ease(clamp01((t - a) / (b - a)));
  function spring(s, target, k, d, dt, key = 'x', vk = 'v') { const a = -k * (s[key] - target) - d * s[vk]; s[vk] += a * dt; s[key] += s[vk] * dt; }

  // arm IK (2 bones) in chest space
  const L1 = 0.09, L2 = 0.09;
  const _a = new T.Vector3(), _b = new T.Vector3(), _t = new T.Vector3(), _p = new T.Vector3();
  const _q = new T.Quaternion(), _m = new T.Matrix4(), _tgt = new T.Vector3();
  function solveArm(arm, targetChest, poleChest) {
    const sh = arm.sh.position;
    _t.copy(targetChest).sub(sh);
    let d = _t.length();
    d = Math.min(d, (L1 + L2) * 0.999); d = Math.max(d, 0.02);
    _t.normalize();
    const cosA = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d);
    const ang = Math.acos(Math.max(-1, Math.min(1, cosA)));
    // bend direction: pole projected perpendicular to _t
    _p.copy(poleChest).addScaledVector(_t, -poleChest.dot(_t));
    if (_p.lengthSq() < 1e-8) _p.set(0, -1, 0);
    _p.normalize();
    _b.copy(_t).multiplyScalar(Math.cos(ang) * L1).addScaledVector(_p, Math.sin(ang) * L1); // elbow offset
    // orient upper arm (local -Y) to elbow dir
    _a.copy(_b).normalize().negate(); // direction from elbow to shoulder = -elbow dir
    _q.setFromUnitVectors(V(0, 1, 0), _a);
    arm.ua.quaternion.copy(_q);
    // forearm: from elbow to target
    _tgt.copy(_t).multiplyScalar(d);
    const fd = _tgt.sub(_b).normalize().negate();
    _q.setFromUnitVectors(V(0, 1, 0), fd);
    // express in upper-arm local space
    arm.fa.quaternion.copy(arm.ua.quaternion).invert().multiply(_q);
  }

  function update(t, dt) {
    dt = Math.min(dt || 0.016, 0.05);
    let m = -1;
    if (moveT >= 0) { moveT += dt; m = moveT; if (moveT >= MOVE_LEN) { moveT = -1; m = -1; } }
    const active = m >= 0;
    const raise = active ? ramp(m, 0.0, 0.35) * (1 - ramp(m, 1.05, 1.5)) : 0;
    const hop = active ? (m > 0.35 && m < 0.95 ? Math.sin(Math.PI * (m - 0.35) / 0.6) : 0) : 0;
    const crouch = active ? pulse(m, 0.15, 0.4) * 0.5 + pulse(m, 0.9, 1.2) * 0.6 : 0;
    const spin = active ? ramp(m, 0.3, 1.1) : 0;
    const glowAmt = active ? pulse(m, 0.25, 1.35) : 0;
    const sunSpinAmt = active ? ramp(m, 0.25, 1.3) * Math.PI * 4 : 0;
    const settle = active ? pulse(m, 1.0, 1.55) : 0;

    nextBlink -= dt;
    if (blinkT < 0 && nextBlink <= 0) { blinkT = 0; nextBlink = 2.2 + Math.random() * 3.0; }
    let blink = 0;
    if (blinkT >= 0) { blinkT += dt; blink = blinkT < 0.18 ? Math.sin(Math.PI * blinkT / 0.18) : 0; if (blinkT >= 0.18) blinkT = -1; }
    nextFidget -= dt;
    if (fidgetT < 0 && nextFidget <= 0 && !active) { fidgetT = 0; fidgetKind = Math.floor(Math.random() * 3); nextFidget = 4 + Math.random() * 4; }
    let fid = 0;
    if (fidgetT >= 0) { fidgetT += dt; fid = fidgetT < 1.2 ? Math.sin(Math.PI * fidgetT / 1.2) : 0; if (fidgetT >= 1.2) fidgetT = -1; }

    const br = Math.sin(t * 2.1);
    const br2 = Math.sin(t * 2.1 - 0.6);
    chest.scale.set(1 + 0.025 * br, 1 + 0.035 * br - 0.08 * crouch, 1 + 0.03 * br);
    hips.scale.set(1 + 0.012 * br2, 1, 1 + 0.012 * br2);

    const sway = Math.sin(t * 0.7);
    root.position.y = 0.012 * br - 0.035 * crouch + 0.16 * hop + 0.012 * settle * Math.abs(Math.sin(m * 22));
    root.rotation.z = 0.025 * sway;
    root.rotation.y = 0.06 * Math.sin(t * 0.45);
    root.rotation.x = 0.03 * crouch;

    for (let i = 0; i < 2; i++) { legs[i].rotation.x = -0.6 * hop; feet[i].rotation.x = 0.5 * hop; }

    const headYaw = 0.08 * Math.sin(t * 0.5 + 1.0) + (fidgetKind === 0 ? 0.25 * fid : 0);
    const headPitch = 0.03 * Math.sin(t * 2.1 - 1.0) - 0.05 * raise + (fidgetKind === 1 ? -0.12 * fid : 0);
    const headTilt = 0.04 * Math.sin(t * 0.8) + (fidgetKind === 2 ? 0.18 * fid : 0) + 0.12 * raise;
    head.rotation.y = headYaw;
    head.rotation.x = headPitch;
    head.rotation.z = headTilt;
    head.position.y = 0.19 + 0.006 * br2 - 0.01 * crouch + 0.015 * raise;
    neck.rotation.x = 0.02 * br;
    petalPivot.rotation.z = spin * Math.PI * 2;

    const dYaw = headYaw - prevHeadYaw, dPitch = headPitch - prevHeadPitch; prevHeadYaw = headYaw; prevHeadPitch = headPitch;
    const bodyVel = (root.position.y - prevBodyY) / Math.max(dt, 1e-3); prevBodyY = root.position.y;
    const spinVel = active ? pulse(m, 0.3, 1.1) : 0;
    for (let i = 0; i < petals.length; i++) {
      const P = petals[i], S = spr[i];
      const drive = Math.sin(t * 1.6 + P.ph) * 0.6 + Math.sin(t * 2.1 + P.ph * 0.5) * 0.3;
      const tgt = drive * 0.6 - dYaw * 6 * Math.cos(P.a) - dPitch * 6 * Math.sin(P.a) - spinVel * 3 - bodyVel * 0.25;
      spring(S, tgt * 0.03, 60, 6.5, dt);
      spring(S, Math.sin(t * 1.3 + P.ph) * 0.03 - spinVel * 0.12, 40, 5, dt, 'z', 'vz');
      P.j.rotation.x = P.rx + S.x + 0.02 * Math.sin(t * 1.6 + P.ph);
      P.j.rotation.z = P.rz + S.z + 0.015 * Math.sin(t * 1.1 + P.ph * 1.3);
    }
    for (let i = 0; i < collarPetals.length; i++) {
      const cp = collarPetals[i], S = colSpr[i];
      spring(S, Math.sin(t * 2.1 + cp.ph) * 0.05 - bodyVel * 0.02, 50, 6, dt);
      cp.j.children[0].rotation.x = cp.base + S.x + 0.03 * br;
    }

    spring(coatSpr, Math.sin(t * 1.4) * 0.03 + bodyVel * 0.03, 30, 4.5, dt);
    coat.rotation.x = coatSpr.x * 0.6;
    coat.rotation.z = Math.sin(t * 0.9) * 0.02 - coatSpr.x * 0.3;
    coat.scale.set(1 + 0.03 * hop, 1, 1 + 0.03 * hop);

    // ---- staff: planted beside body, raised overhead-ish during move ----
    spring(staffSpr, Math.sin(t * 2.1 - 0.9) * 0.012, 45, 6, dt);
    staff.position.set(-0.275, staffSpr.x + 0.1 * raise, 0.075 + 0.05 * raise);
    staff.rotation.set(0.04 * Math.sin(t * 1.1) - 0.25 * raise, 0, 0.03 + 0.35 * raise);

    // ---- arms ----
    root.updateMatrixWorld(true);
    // right hand target = grip point on staff, palm just outside (to the right/front)
    const grip = V(0, GRIP_Y, 0); staff.localToWorld(grip);
    // palm offset: toward the body (staff is on character's right, body is +x from staff)
    const off = V(0.036, 0, 0.012).applyQuaternion(staff.getWorldQuaternion(_q));
    grip.add(off);
    chest.worldToLocal(grip);
    solveArm(armR, grip, V(-1, -0.6, -0.5));
    // align finger group so its Y axis follows staff axis, and fingers wrap from the palm side
    palmR.position.set(0, 0, 0);

    // left arm: relaxed, slight sway, lifts on hop
    const lt = V(0.2 + 0.01 * Math.sin(t * 1.3), -0.13 + 0.006 * br + 0.05 * hop + 0.03 * raise, 0.05 + 0.03 * hop);
    solveArm(armL, lt, V(1, -0.5, -0.6));

    // ---- sun on staff ----
    sunSpin.rotation.z = t * 0.25 + sunSpinAmt;
    const pulseGlow = glowAmt * (0.75 + 0.25 * Math.sin(m * 24));
    sunCore.material.emissive.setRGB(pulseGlow, 0.75 * pulseGlow, 0.2 * pulseGlow);
    for (const r of sunRays) r.material.emissive.setRGB(pulseGlow, 0.7 * pulseGlow, 0.15 * pulseGlow);
    glow.material.opacity = 0.45 * pulseGlow;
    glow.scale.setScalar(1 + 0.3 * pulseGlow);
    sunJ.scale.setScalar(1 + 0.18 * glowAmt);
    leafJ.rotation.z = 0.1 * Math.sin(t * 2.3);

    // ---- goggles glint & blink ----
    for (let i = 0; i < glints.length; i++) {
      const g = glints[i];
      const sweep = ((t * 0.35 + i * 0.1) % 1);
      g.position.x = -0.035 + 0.07 * sweep;
      g.material.opacity = 0.35 + 0.6 * Math.sin(Math.PI * sweep) + 0.3 * glowAmt;
      lids[i].scale.y = Math.max(0.001, blink);
    }
    goggles.position.y = GY + 0.003 * br + 0.006 * raise;
    mouthGrp.scale.set(1 + 0.03 * raise, 1 + 0.05 * raise, 1);
  }

  function trigger() { if (moveT < 0) moveT = 0; }

  group.updateMatrixWorld(true);
  update(0, 0.016);
  group.updateMatrixWorld(true);
  const bb = new T.Box3().setFromObject(group);
  const h = bb.max.y - bb.min.y;
  const s = 1.0 / h;
  root.scale.setScalar(s);
  const baseRootY = -bb.min.y * s;
  root.position.y = baseRootY;
  const cx = (bb.max.x + bb.min.x) / 2 * s, cz = (bb.max.z + bb.min.z) / 2 * s;
  root.position.x -= cx; root.position.z -= cz;

  const inner = update;
  return {
    group,
    update(t, dt) { inner(t, dt); root.position.y += baseRootY; },
    trigger,
    name: "Sunflower Mage",
    accent: "#fdc23a",
  };
}
