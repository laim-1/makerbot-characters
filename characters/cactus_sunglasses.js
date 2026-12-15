// Cool Cactus — hand-built procedural three.js character (v2)
export default function create(ctx) {
  const T = ctx.THREE;
  const mat = ctx.mat, outline = ctx.outline;
  const PI = Math.PI;

  // ---------- palette ----------
  const C = {
    green: 0x6cc447, greenDark: 0x3c8530, greenMid: 0x4f9c39,
    spike: 0x243f22, spikeLight: 0xcfe39a,
    lens: 0x17242c, lensHi: 0xa9cfe0, frame: 0x0b0b0e,
    muzzle: 0xdcdfa4, tooth: 0xf7f7ee, mouthIn: 0x3b1c22, tongue: 0xb8435a,
    suit: 0x2a2340, purple: 0x9b45d6, purpleDark: 0x7d31b8,
    shirt: 0x8d3fc9, gold: 0xf4bb36, goldDark: 0xc98a1c, silver: 0xc2c7d0,
    pants: 0x2e2c3c, shoe: 0x1f1b2c, belt: 0xedbd3c,
    headset: 0x2a2238,
  };
  const M = {};
  for (const k in C) M[k] = mat(C[k]);
  M.suitDS = mat(C.suit, { side: T.DoubleSide });
  const lensMat = mat(C.lens, { emissive: 0x000000 });
  const glintMat = mat(0xffffff, { emissive: 0xffffff, transparent: true, opacity: 0 });

  const group = new T.Group();

  // ---------- helpers ----------
  function mesh(geo, m, parent, o = {}) {
    const me = new T.Mesh(geo, m);
    if (o.p) me.position.set(...o.p);
    if (o.r) me.rotation.set(...o.r);
    if (o.s) me.scale.set(...o.s);
    parent.add(me);
    if (o.ol) outline(me, typeof o.ol === 'number' ? o.ol : 0.010);
    return me;
  }
  function joint(parent, p) { const g = new T.Group(); if (p) g.position.set(...p); parent.add(g); return g; }
  function ribbedLathe(profile, seg = 64, ribs = 8, amp = 0.05, phase = 0) {
    const pts = profile.map(([r, y]) => new T.Vector2(Math.max(r, 0.0005), y));
    const g = new T.LatheGeometry(pts, seg);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const k = 1 + amp * Math.cos(ribs * a + phase);
      pos.setX(i, x * k); pos.setZ(i, z * k);
    }
    g.computeVertexNormals();
    return g;
  }
  function profR(profile, y) {
    for (let i = 0; i < profile.length - 1; i++) {
      const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
      if (y >= y0 && y <= y1) { const t = (y - y0) / ((y1 - y0) || 1); return r0 + (r1 - r0) * t; }
    }
    return y < profile[0][1] ? profile[0][0] : profile[profile.length - 1][0];
  }
  // surface point on ribbed lathe at angle a (0 = front +Z), height y
  function surf(profile, a, y, ribs = 8, amp = 0.045, inset = 0) {
    const r = profR(profile, y) * (1 + amp * Math.cos(ribs * a)) - inset;
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  }
  function extrude(shape, depth, bevel = 0.004) {
    return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 12 });
  }
  function star(outer, inner, depth, points = 5) {
    const s = new T.Shape();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = PI / 2 + i * PI / points;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
    s.closePath();
    const g = extrude(s, depth, depth * 0.3);
    g.center();
    return g;
  }

  // ---------- hierarchy ----------
  const root = joint(group);
  group.scale.setScalar(0.915); // ~1.0 unit tall
  const hips = joint(root, [0, 0.30, 0]);
  const spine = joint(hips, [0, 0.03, 0]);
  const chest = joint(spine, [0, 0.06, 0]);   // y ~0.39
  const neck = joint(chest, [0, 0.12, 0]);    // y ~0.51
  const head = joint(neck, [0, 0.0, 0]);

  // ---------- legs ----------
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = joint(hips, [s * 0.085, -0.03, 0]);
    hip.rotation.z = s * 0.06;
    mesh(new T.CapsuleGeometry(0.058, 0.07, 6, 16), M.pants, hip, { p: [0, -0.065, 0], ol: 0.010 });
    const knee = joint(hip, [0, -0.13, 0]);
    mesh(new T.CapsuleGeometry(0.054, 0.05, 6, 16), M.pants, knee, { p: [0, -0.045, 0], ol: 0.010 });
    const foot = joint(knee, [0, -0.095, 0]);
    mesh(new T.SphereGeometry(0.058, 20, 14), M.shoe, foot, { p: [s * 0.008, -0.012, 0.025], s: [1.0, 0.62, 1.5], ol: 0.010 });
    // shoe sole / cuff
    mesh(new T.CylinderGeometry(0.06, 0.058, 0.03, 18), M.suit, knee, { p: [0, -0.075, 0], s: [1, 1, 0.95] });
    legs.push({ s, hip, knee, foot });
  }
  mesh(new T.SphereGeometry(0.13, 24, 16), M.pants, hips, { p: [0, -0.03, 0], s: [1.15, 0.7, 0.9] });

  // ---------- torso / suit ----------
  mesh(new T.SphereGeometry(0.19, 32, 24), M.suit, chest, { p: [0, -0.03, 0], s: [1.12, 0.95, 0.82], ol: 0.012 });
  // jacket hem
  const hem = mesh(new T.CylinderGeometry(0.20, 0.205, 0.11, 32, 1, true), M.suitDS, hips, { p: [0, 0.035, 0], s: [1.02, 1, 0.8] });
  outline(hem, 0.010);
  // purple shirt points peeking below the hem
  mesh(new T.CylinderGeometry(0.19, 0.17, 0.05, 32, 1, true), mat(C.purple, { side: T.DoubleSide }), hips, { p: [0, -0.035, 0], s: [1.0, 1, 0.78] });
  // yellow belt loop on character's left hip
  mesh(new T.TorusGeometry(0.042, 0.010, 10, 28, PI * 1.3), M.belt, hips, { p: [0.13, -0.005, 0.11], r: [0.3, -0.6, -0.5] });

  // shirt in the V
  mesh(new T.SphereGeometry(0.10, 20, 14), M.shirt, chest, { p: [0, 0.06, 0.10], s: [0.9, 0.95, 0.55] });

  // lapels: purple collar — two wide lapels meeting in a V at the chest, pointed wings out at the shoulders
  function collarSide(s) {
    const sh = new T.Shape();
    sh.moveTo(s * 0.010, -0.080);                 // bottom of the V
    sh.quadraticCurveTo(s * 0.075, -0.030, s * 0.118, 0.030);
    sh.lineTo(s * 0.215, 0.092);                  // outer wing tip at the shoulder
    sh.lineTo(s * 0.150, 0.104);
    sh.lineTo(s * 0.118, 0.088);                  // notch
    sh.quadraticCurveTo(s * 0.112, 0.125, s * 0.092, 0.140); // collar rising beside the neck
    sh.lineTo(s * 0.052, 0.128);
    sh.quadraticCurveTo(s * 0.060, 0.020, s * 0.010, -0.080); // inner edge down to the V
    sh.closePath();
    return extrude(sh, 0.016, 0.005);
  }
  for (const s of [-1, 1]) {
    const l = mesh(collarSide(s), M.purple, chest, { p: [0, 0.035, 0.14], ol: 0.006 });
    l.rotation.x = -0.10;
  }
  // collar back (purple band behind neck)
  mesh(new T.TorusGeometry(0.12, 0.025, 8, 24, PI), M.purple, chest, { p: [0, 0.12, -0.02], r: [PI / 2, 0, 0], s: [1, 0.8, 1] });

  // buttons
  const badge = joint(chest, [0.06, -0.005, 0.158]);
  mesh(new T.CylinderGeometry(0.047, 0.047, 0.014, 32), M.gold, badge, { r: [PI / 2, 0, 0], ol: 0.006 });
  mesh(new T.TorusGeometry(0.036, 0.005, 8, 32), M.goldDark, badge, { p: [0, 0, 0.009] });
  mesh(star(0.025, 0.011, 0.006), M.goldDark, badge, { p: [0, 0, 0.010] });
  mesh(new T.CylinderGeometry(0.017, 0.017, 0.008, 20), M.silver, chest, { p: [-0.075, -0.01, 0.156], r: [PI / 2, 0, 0] });

  // ---------- head: ribbed cactus ----------
  const HP = [
    [0.001, -0.05], [0.10, -0.045], [0.15, -0.01], [0.178, 0.05], [0.190, 0.13],
    [0.190, 0.21], [0.180, 0.29], [0.156, 0.36], [0.118, 0.415], [0.065, 0.45], [0.001, 0.465],
  ];
  const HD = 0.92; // depth scale
  const headG = joint(head);
  headG.scale.z = HD;
  const headMesh = mesh(ribbedLathe(HP, 72, 8, 0.045), M.green, headG, { ol: 0.012 });
  // top sprout
  const sprout = joint(head, [0, 0.455, 0]);
  const spr = mesh(new T.ConeGeometry(0.04, 0.13, 16), M.greenMid, sprout, { p: [0, 0.055, 0], ol: 0.008 });
  spr.scale.z = 0.8;

  // darker camo blotches: irregular flat shapes laid on the surface
  function blobShape(r, lobes, seed) {
    const sh = new T.Shape();
    const n = 28;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * PI * 2;
      const rr = r * (1 + 0.22 * Math.sin(a * lobes + seed) + 0.12 * Math.sin(a * (lobes + 2) + seed * 2));
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.7;
      if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
    }
    return new T.ShapeGeometry(sh, 4);
  }
  function placeOnHead(obj, a, y, lift = 0.002) {
    const p = surf(HP, a, y, 8, 0.045, -lift);
    obj.position.set(p[0], p[1], p[2]);
    const n = new T.Vector3(Math.sin(a), 0.0, Math.cos(a));
    obj.lookAt(obj.position.clone().add(n));
    headG.add(obj);
  }
  const blotches = [
    [-0.42, 0.385, 0.050, 3, 0.2, 0.2], [0.40, 0.39, 0.048, 3, 1.1, -0.2],
    [-0.15, 0.02, 0.055, 4, 0.5, 0.1], [0.32, -0.005, 0.040, 3, 2.0, -0.4],
    [-0.62, 0.07, 0.035, 3, 0.9, 0.5], [2.6, 0.2, 0.06, 4, 0.3, 0], [-2.4, 0.12, 0.05, 3, 1.7, 0],
    [PI, 0.33, 0.05, 3, 0.4, 0],
  ];
  for (const [a, y, r, l, sd, rz] of blotches) {
    const b = new T.Mesh(blobShape(r, l, sd), M.greenDark);
    placeOnHead(b, a, y, 0.0015);
    b.rotateZ(rz);
  }

  // spikes around sides/back
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * PI * 2 + 0.17;
    if (Math.cos(a) > 0.45) continue;
    const y = 0.05 + ((i * 7) % 6) * 0.06;
    const sp = new T.Mesh(new T.ConeGeometry(0.006, 0.03, 6), M.spikeLight);
    const p = surf(HP, a, y);
    sp.position.set(p[0], p[1], p[2]);
    const dir = new T.Vector3(Math.sin(a), 0.25, Math.cos(a)).normalize();
    sp.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
    headG.add(sp);
  }

  // wrap a face mesh (built flat in XY, placed in face) onto the curved head surface.
  function wrapToHead(me, base, thick = 1) {
    me.updateMatrix();
    const g = me.geometry, pos = g.attributes.position;
    const v = new T.Vector3();
    const inv = me.matrix.clone().invert();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(me.matrix);
      const a = Math.atan2(v.x, Math.max(v.z, 1e-4));
      const r = profR(HP, v.y) * (1 + 0.045 * Math.cos(8 * a));
      const sz = Math.sqrt(Math.max(1e-6, r * r - v.x * v.x));
      const h = base + (v.z - me.position.z) * thick;
      const rad = Math.sqrt(v.x * v.x + sz * sz);
      const k = (rad + h) / Math.max(1e-6, rad);
      v.x *= k; v.z = sz * k;
      v.applyMatrix4(inv);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    return me;
  }
  function densify(geo, step = 0.016) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (let pass = 0; pass < 3; pass++) {
      const p = g.attributes.position;
      let maxEdge = 0;
      const V = (i) => new T.Vector3().fromBufferAttribute(p, i);
      for (let i = 0; i < p.count; i += 3) {
        const a = V(i), b = V(i + 1), c = V(i + 2);
        maxEdge = Math.max(maxEdge, a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
      }
      if (maxEdge < step) break;
      const out = [];
      for (let i = 0; i < p.count; i += 3) {
        const a = V(i), b = V(i + 1), c = V(i + 2);
        const ab = a.clone().lerp(b, 0.5), bc = b.clone().lerp(c, 0.5), ca = c.clone().lerp(a, 0.5);
        for (const q of [a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca]) out.push(q.x, q.y, q.z);
      }
      g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(out, 3));
    }
    g.computeVertexNormals();
    return g;
  }

  // muzzle + grin (front features live in headG so they follow depth scale)
  const face = joint(headG);
  const front = (y) => profR(HP, y) * (1 + 0.045); // front rib peak at a=0
  const mY = 0.125;
  const mZ = front(mY);
  const muzzleMesh = mesh(densify(new T.CircleGeometry(1, 48), 0.06), M.muzzle, face, { p: [0, mY, mZ], s: [0.125, 0.075, 1] });
  wrapToHead(muzzleMesh, 0.0015);
  const noseMesh = mesh(new T.SphereGeometry(1, 16, 12), M.greenMid, face, { p: [0, 0.20, front(0.20)], s: [0.024, 0.04, 0.02] });
  wrapToHead(noseMesh, 0.0, 0.3);

  // grin: mouth interior as a smile shape, teeth row
  const mouthShape = new T.Shape();
  mouthShape.moveTo(-0.088, 0.022);
  mouthShape.quadraticCurveTo(-0.07, 0.034, -0.03, 0.028);
  mouthShape.quadraticCurveTo(0.02, 0.022, 0.092, 0.036);   // right corner kicks up (cocky)
  mouthShape.quadraticCurveTo(0.07, -0.03, 0.0, -0.042);
  mouthShape.quadraticCurveTo(-0.07, -0.035, -0.088, 0.022);
  const mouthG = new T.ShapeGeometry(mouthShape, 16);
  wrapToHead(mesh(densify(mouthG), mat(C.mouthIn, { side: T.DoubleSide }), face, { p: [0, mY - 0.002, mZ] }), 0.0030);
  // tongue
  wrapToHead(mesh(densify(new T.CircleGeometry(0.03, 16)), M.tongue, face, { p: [0.005, mY - 0.03, mZ], s: [1.3, 0.6, 1] }), 0.0034);
  // upper teeth: band following the smile top
  const teethShape = new T.Shape();
  teethShape.moveTo(-0.08, 0.024);
  teethShape.quadraticCurveTo(-0.03, 0.03, 0.085, 0.037);
  teethShape.lineTo(0.078, 0.012);
  teethShape.quadraticCurveTo(0.0, 0.004, -0.074, 0.006);
  teethShape.closePath();
  wrapToHead(mesh(densify(new T.ShapeGeometry(teethShape, 16)), mat(C.tooth, { side: T.DoubleSide }), face, { p: [0, mY - 0.002, mZ] }), 0.0038);
  // tooth gaps
  for (let i = 0; i < 5; i++) {
    const x = -0.058 + i * 0.03;
    const top = 0.027 + 0.006 * (x / 0.085) + 0.004 * (x / 0.085) ** 2;
    wrapToHead(mesh(densify(new T.PlaneGeometry(0.0035, 0.026)), M.muzzle, face, { p: [x, mY - 0.002 + top - 0.012, mZ] }), 0.0044);
  }
  // lower teeth hint
  const lowShape = new T.Shape();
  lowShape.moveTo(-0.05, -0.03);
  lowShape.quadraticCurveTo(0, -0.04, 0.05, -0.028);
  lowShape.lineTo(0.045, -0.02);
  lowShape.quadraticCurveTo(0, -0.028, -0.045, -0.02);
  lowShape.closePath();
  wrapToHead(mesh(densify(new T.ShapeGeometry(lowShape, 12)), mat(C.tooth, { side: T.DoubleSide }), face, { p: [0, mY - 0.002, mZ] }), 0.0038);

  // sunglasses
  const glasses = joint(face, [0, 0.265, 0]);
  const glintStreaks = [];
  function lensShape() {
    const sh = new T.Shape();
    const w = 0.080, h = 0.064;
    sh.moveTo(-w, h * 0.85);
    sh.lineTo(w, h * 1.0);
    sh.lineTo(w * 0.95, -h * 0.45);
    sh.quadraticCurveTo(w * 0.85, -h * 1.0, w * 0.25, -h * 1.02);
    sh.lineTo(-w * 0.5, -h * 0.98);
    sh.quadraticCurveTo(-w * 1.02, -h * 0.85, -w, -h * 0.15);
    sh.closePath();
    return sh;
  }
  const gZ = front(0.265);
  for (const s of [-1, 1]) {
    const lp = joint(glasses, [s * 0.088, 0, gZ - 0.012]);
    lp.rotation.y = s * 0.22;
    lp.scale.x = s; // mirror
    mesh(extrude(lensShape(), 0.012, 0.004), M.frame, lp, { s: [1.12, 1.12, 1], p: [0, 0, -0.006], ol: 0.005 });
    mesh(extrude(lensShape(), 0.012, 0.003), lensMat, lp, { p: [0, 0, 0.003] });
    // highlight stripes
    mesh(new T.PlaneGeometry(0.016, 0.075), mat(C.lensHi, { transparent: true, opacity: 0.5 }), lp, { p: [-0.03 * s, -0.004, 0.019], r: [0, 0, -0.55] });
    mesh(new T.PlaneGeometry(0.007, 0.05), mat(C.lensHi, { transparent: true, opacity: 0.35 }), lp, { p: [-0.012 * s, -0.012, 0.019], r: [0, 0, -0.55] });
    const gstreak = mesh(new T.PlaneGeometry(0.022, 0.16), glintMat, lp, { p: [0.0, 0.0, 0.0205], r: [0, 0, -0.55] });
    glintStreaks.push({ mesh: gstreak, s });
  }
  mesh(new T.BoxGeometry(0.03, 0.016, 0.014), M.frame, glasses, { p: [0, 0.04, gZ + 0.006] });
  for (const s of [-1, 1]) {
    mesh(new T.BoxGeometry(0.012, 0.012, 0.17), M.frame, glasses, { p: [s * 0.172, 0.04, gZ - 0.10] });
  }
  // headset on character's left
  {
    const cupP = surf(HP, PI / 2, 0.21);
    mesh(new T.CylinderGeometry(0.032, 0.032, 0.03, 20), M.headset, headG, { p: [cupP[0] + 0.008, 0.21, 0.0], r: [0, 0, PI / 2], ol: 0.006 });
    mesh(new T.CylinderGeometry(0.026, 0.026, 0.024, 20), M.headset, headG, { p: [-cupP[0] - 0.006, 0.21, 0.0], r: [0, 0, PI / 2], ol: 0.006 });
    const bandPts = [];
    // band over the crown, left ear cup to right ear cup (behind the sprout)
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const a = PI / 2 + u * PI;
      const y = 0.225 + 0.205 * Math.sin(PI * u);
      const p = surf(HP, a, Math.min(y, 0.43), 8, 0.045, -0.004);
      bandPts.push(new T.Vector3(p[0], p[1], p[2] - 0.03 * Math.sin(PI * u)));
    }
    mesh(new T.TubeGeometry(new T.CatmullRomCurve3(bandPts), 24, 0.008, 6), M.headset, headG, {});
  }

  // ---------- arms ----------
  const arms = [];
  const PP = [
    [0.001, -0.06], [0.05, -0.056], [0.085, -0.03], [0.10, 0.01], [0.098, 0.05], [0.08, 0.085], [0.05, 0.11], [0.022, 0.125], [0.001, 0.132],
  ];
  for (const s of [-1, 1]) {
    const shoulder = joint(chest, [s * 0.19, 0.06, 0]);
    const upper = joint(shoulder);
    mesh(new T.SphereGeometry(0.066, 18, 12), M.suit, shoulder, { ol: 0.010 });
    mesh(new T.CapsuleGeometry(0.056, 0.09, 6, 16), M.suit, upper, { p: [s * 0.065, 0.0, 0], r: [0, 0, -s * PI / 2], ol: 0.010 });
    const elbow = joint(upper, [s * 0.13, 0.0, 0]);
    mesh(new T.SphereGeometry(0.054, 16, 12), M.suit, elbow, {});
    mesh(new T.CapsuleGeometry(0.05, 0.06, 6, 16), M.suit, elbow, { p: [s * 0.005, 0.05, 0], ol: 0.010 });
    mesh(new T.CylinderGeometry(0.068, 0.058, 0.055, 20), M.purple, elbow, { p: [s * 0.006, 0.095, 0], ol: 0.008 });
    const hand = joint(elbow, [s * 0.006, 0.115, 0]);
    mesh(ribbedLathe(PP, 40, 6, 0.05), M.green, hand, { p: [0, 0.06, 0], s: [1, 1, 0.48], ol: 0.010 });
    const spikeDirs = [[-1.0, 0.25], [-0.85, 0.7], [-0.35, 0.97], [0.3, 0.98], [0.82, 0.72], [1.0, 0.2]];
    for (const [dx, dy] of spikeDirs) {
      const px = dx * 0.094, py = 0.06 + dy * 0.09;
      const ang = -Math.atan2(dx, dy);
      const base = mesh(new T.ConeGeometry(0.013, 0.03, 6), M.greenDark, hand, { p: [px, py, 0] });
      base.rotation.z = ang;
      const tipc = mesh(new T.ConeGeometry(0.008, 0.045, 6), M.spikeLight, hand, { p: [px + dx * 0.022, py + dy * 0.022, 0] });
      tipc.rotation.z = ang;
    }
    mesh(new T.SphereGeometry(1, 12, 8), M.greenDark, hand, { p: [s * 0.015, 0.05, 0.046], s: [0.036, 0.024, 0.004] });
    mesh(new T.SphereGeometry(1, 12, 8), M.greenDark, hand, { p: [-s * 0.015, 0.05, -0.046], s: [0.036, 0.024, 0.004] });
    arms.push({ s, shoulder, upper, elbow, hand });
  }

  // ---------- animation state ----------
  let moveT = -1;
  const MOVE_LEN = 1.6;
  let queued = false;
  let nextGlint = 2.5;
  let glintT = -1;
  let fidgetT = -1, nextFidget = 4.0, fidgetKind = 0;
  const padSpring = [{ x: 0, v: 0 }, { x: 0, v: 0 }];
  let prevArm = [0, 0];
  const sprSpring = { x: 0, v: 0 };
  let prevHeadX = 0;

  const ease = (x) => x * x * (3 - 2 * x);
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const seg = (t, a, b) => ease(clamp01((t - a) / (b - a)));
  const pulse = (t, a, b) => Math.sin(clamp01((t - a) / (b - a)) * PI);

  function trigger() {
    if (moveT >= 0) { queued = true; return; }
    moveT = 0;
  }

  function update(t, dt) {
    dt = Math.min(dt || 0.016, 0.05);
    let m = -1;
    if (moveT >= 0) {
      m = moveT / MOVE_LEN;
      moveT += dt;
      if (moveT >= MOVE_LEN) { moveT = -1; if (queued) { queued = false; moveT = 0; } }
    }
    const mv = m >= 0;
    const env = mv ? Math.min(seg(m, 0, 0.12), 1 - seg(m, 0.85, 1.0)) : 0;

    const breath = Math.sin(t * 1.8);
    const beat = t * 2.3;
    const nod = Math.sin(beat);
    const nodSharp = Math.sign(nod) * Math.pow(Math.abs(nod), 0.6);

    if (fidgetT < 0 && t > nextFidget) { fidgetT = 0; fidgetKind = (fidgetKind + 1) % 3; }
    let fid = 0;
    if (fidgetT >= 0) { fidgetT += dt; fid = pulse(fidgetT, 0, 1.3); if (fidgetT > 1.3) { fidgetT = -1; nextFidget = t + 3.5 + ((t * 7.3) % 3); } }

    const groove = mv ? Math.sin(m * PI * 6) : 0;
    const bounce = mv ? Math.abs(Math.sin(m * PI * 6)) : 0;

    // root
    root.position.y = Math.max(0, nodSharp) * 0.005 + env * bounce * 0.03;
    root.position.x = Math.sin(t * 0.55) * 0.008 + env * groove * 0.035;
    root.rotation.z = Math.sin(t * 0.55) * 0.02 + env * groove * 0.07;
    root.rotation.y = Math.sin(t * 0.37) * 0.05 + env * Math.sin(m * PI * 3) * 0.3;

    hips.rotation.y = -Math.sin(t * 0.55) * 0.03 - env * groove * 0.15;
    hips.rotation.z = -env * groove * 0.06;

    const bs = 1 + breath * 0.025 + env * 0.02;
    chest.scale.set(bs, 1 + breath * 0.012, bs);
    spine.rotation.x = -breath * 0.015 + env * 0.05 * Math.sin(m * PI * 12);
    chest.rotation.z = Math.sin(t * 1.1 + 1) * 0.015 + env * groove * 0.05;
    chest.rotation.y = env * Math.sin(m * PI * 12) * 0.08; // shimmy twist

    // head
    head.rotation.x = nodSharp * 0.11 + breath * 0.01 + env * Math.sin(m * PI * 6) * 0.06;
    head.rotation.z = Math.sin(beat * 0.5 + 0.6) * 0.04 + (fidgetKind === 0 ? fid * 0.14 : 0) - env * groove * 0.06;
    head.rotation.y = Math.sin(t * 0.43) * 0.06 + (fidgetKind === 1 ? fid * 0.3 : 0);
    head.position.y = -Math.max(0, -nodSharp) * 0.004;

    // sprout secondary spring
    const hv = (head.rotation.x - prevHeadX) / dt; prevHeadX = head.rotation.x;
    sprSpring.v += ((-hv * 0.05 - sprSpring.x) * 50 - sprSpring.v * 6) * dt;
    sprSpring.x += sprSpring.v * dt;
    sprout.rotation.x = sprSpring.x + Math.sin(beat - 0.5) * 0.03;
    sprout.rotation.z = Math.sin(beat - 0.8) * 0.05;

    for (const L of legs) {
      L.knee.rotation.x = -Math.max(0, nodSharp) * 0.03 - env * bounce * 0.18;
      L.hip.rotation.x = Math.max(0, nodSharp) * 0.02 + env * bounce * 0.12;
    }

    // sunglasses tip down and back up
    const tip = mv ? pulse(m, 0.25, 0.62) : 0;
    const shim = mv ? Math.sin(m * PI * 14) * env : 0;
    const pose = mv ? Math.min(seg(m, 0.64, 0.78), 1 - seg(m, 0.86, 1.0)) : 0;

    hips.rotation.z = -env * groove * 0.06 + pose * 0.07;
    spine.rotation.x = -breath * 0.015 + env * 0.05 * Math.sin(m * PI * 12) - pose * 0.10;
    head.rotation.x = nodSharp * 0.11 + breath * 0.01 + env * Math.sin(m * PI * 6) * 0.06 - pose * 0.12;
    head.rotation.z += pose * 0.10;
    glasses.rotation.x = -tip * 0.35;
    glasses.position.y = 0.265 - tip * 0.075;
    glasses.position.z = tip * 0.012;
    glasses.rotation.z = tip * 0.05;

    if (glintT < 0 && t > nextGlint) glintT = 0;
    let gl = 0;
    if (glintT >= 0) { glintT += dt; gl = pulse(glintT, 0, 0.45); if (glintT > 0.45) { glintT = -1; nextGlint = t + 3 + ((t * 3.1) % 3); } }
    gl = Math.max(gl, tip * 0.8, pose * 0.5);
    for (const g of glintStreaks) { g.mesh.position.x = (-0.06 + gl * 0.12) * g.s; }
    glintMat.opacity = gl * 0.9;
    lensMat.emissive.setRGB(gl * 0.08, gl * 0.12, gl * 0.16);

    arms.forEach((A, i) => {
      const s = A.s;
      const sway = Math.sin(t * 1.6 + i * 1.3) * 0.10 + Math.sin(beat * 0.5 + i) * 0.05;
      let shZ = s * (0.12 + sway);
      let shX = -0.12 + Math.sin(t * 1.3 + i) * 0.05;
      let elZ = -s * (0.12 + Math.sin(t * 1.7 + i * 2) * 0.08);
      let elX = -0.15;
      if (fidgetKind === 2) shZ += s * fid * 0.15;

      // dance groove
      const ph = m * PI * 6 + i * PI;
      shZ += env * s * 0.18 * Math.sin(ph);
      shX += env * 0.12 * Math.sin(ph + 0.8) - env * 0.05;
      elZ += env * s * 0.25 * Math.sin(ph + 1);
      A.shoulder.position.y = 0.06 + shim * s * 0.02 + Math.max(0, nodSharp) * 0.003;

      // cool pose
      if (s > 0) { // pad raised high, pointing up (cool)
        shZ = shZ * (1 - pose) + 0.9 * pose;
        shX = shX * (1 - pose) + (-0.2) * pose;
        elZ = elZ * (1 - pose) + (-0.1) * pose;
      } else { // hand on hip
        shZ = shZ * (1 - pose) + 0.8 * pose;
        shX = shX * (1 - pose) + 0.5 * pose;
        elZ = elZ * (1 - pose) + 2.1 * pose;
      }

      A.upper.rotation.z = shZ;
      A.upper.rotation.x = shX;
      A.elbow.rotation.z = elZ;
      A.elbow.rotation.x = elX;

      const sp = padSpring[i];
      const cur = shZ + elZ;
      const vel = (cur - prevArm[i]) / dt;
      prevArm[i] = cur;
      const target = -vel * 0.015 + Math.sin(t * 1.6 + i) * 0.04;
      sp.v += ((target - sp.x) * 55 - sp.v * 6.5) * dt;
      sp.x += sp.v * dt;
      A.hand.rotation.z = Math.max(-0.5, Math.min(0.5, sp.x));
      A.hand.rotation.x = Math.sin(t * 1.5 + i * 1.7) * 0.06 + env * Math.sin(m * PI * 12 + i) * 0.15;
      A.hand.rotation.y = s * 0.25;
    });

    badge.rotation.z = Math.sin(beat - 1.0) * 0.04 + env * Math.sin(m * PI * 12) * 0.08;
  }

  return { group, update, trigger, name: "Cool Cactus", accent: "#6cc447" };
}
