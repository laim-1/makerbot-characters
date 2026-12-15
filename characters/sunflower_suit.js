// Sunflower in Suit — hand-built procedural character (v2, rebuild for clean intersections)
// Joint hierarchy, no textures. Faces +Z, feet on y=0, ~1.0 tall.

export default function create(ctx) {
  const THREE = ctx.THREE;
  const mat = ctx.mat;
  const outline = ctx.outline;

  const C = {
    face: 0xf08a1e,
    petal: 0xf6d33a, petalBack: 0xe4b52a, backDisc: 0xd9a526, backDiscDark: 0xc08f1c,
    hair: 0xf8dc55,
    brow: 0x1b1a1f, eyeDark: 0x2a1408, eyePurple: 0x6a2fb0, eyeDeep: 0x4a1d86, eyeYellow: 0xf6e04a,
    blush: 0xee5a5a, nose: 0xc9651a, mouth: 0x7a3210,
    suit: 0x4a2a6e, lapel: 0x5a3584,
    shirt: 0xf4f1ea, tie: 0x17151c, gold: 0xf0b93a,
    green: 0x4fae3c, greenDark: 0x3d8f2e,
    sign: 0xd8322a, letter: 0xf7d43c, handle: 0xe8c24a,
  };

  const group = new THREE.Group();

  // ---------- helpers ----------
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  function add(parent, geo, color, pos, rot, scale, ol) {
    const m = new THREE.Mesh(geo, mat(color));
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    if (scale) m.scale.set(scale[0], scale[1], scale[2]);
    if (ol) outline(m, typeof ol === 'number' ? ol : 0.01);
    parent.add(m);
    return m;
  }
  const sphere = (r, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h);
  const capsule = (r, l, c = 6, rs = 16) => new THREE.CapsuleGeometry(r, l, c, rs);

  // Petal: pointed leaf, base at origin, tip toward +Y, flattened in Z, slightly cupped.
  function petalGeometry(len, wid, thick) {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(wid * 0.9, len * 0.25, wid * 0.75, len * 0.7, 0, len);
    s.bezierCurveTo(-wid * 0.75, len * 0.7, -wid * 0.9, len * 0.25, 0, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: thick * 0.5, bevelEnabled: true, bevelThickness: thick * 0.25, bevelSize: thick * 0.25, bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, -thick * 0.25);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      p.setZ(i, p.getZ(i) - (x * x) / (wid * wid) * thick * 0.6 * (y / len));
    }
    g.computeVertexNormals();
    return g;
  }

  // Swept tube along a curve with per-point elliptical cross-section.
  // frame: 'z' -> cross-section axes are (perp in XY plane, Z); 'y' -> (perp in XZ plane, Y)
  function sweepGeometry(pts, widths, segs = 28, radial = 14, frame = 'z', capStart = true) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => V3(p[0], p[1], p[2])));
    const pos = [], idx = [], uv = [];
    const up = frame === 'z' ? V3(0, 0, 1) : V3(0, 1, 0);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const c = curve.getPointAt(t);
      const T = curve.getTangentAt(t).normalize();
      let N = up.clone().sub(T.clone().multiplyScalar(up.dot(T)));
      if (N.lengthSq() < 1e-6) N = V3(1, 0, 0).sub(T.clone().multiplyScalar(T.x));
      N.normalize();
      const B = new THREE.Vector3().crossVectors(T, N).normalize();
      const f = t * (widths.length - 1);
      const k = Math.min(Math.floor(f), widths.length - 2);
      const u = f - k;
      const w = widths[k][0] * (1 - u) + widths[k + 1][0] * u;
      const h = widths[k][1] * (1 - u) + widths[k + 1][1] * u;
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * Math.PI * 2;
        const cn = Math.cos(a) * w, cb = Math.sin(a) * h;
        pos.push(c.x + N.x * cn + B.x * cb, c.y + N.y * cn + B.y * cb, c.z + N.z * cn + B.z * cb);
        uv.push(j / radial, t);
      }
    }
    for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const c0 = curve.getPointAt(0), c1 = curve.getPointAt(1);
    if (capStart) {
      const i0 = pos.length / 3; pos.push(c0.x, c0.y, c0.z); uv.push(0.5, 0);
      for (let j = 0; j < radial; j++) idx.push(i0, j, j + 1);
    }
    const i1 = pos.length / 3; pos.push(c1.x, c1.y, c1.z); uv.push(0.5, 1);
    const b = segs * (radial + 1);
    for (let j = 0; j < radial; j++) idx.push(i1, b + j + 1, b + j);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    fixWinding(g);
    return g;
  }
  function signedVolume(g) {
    const P = g.attributes.position, I = g.index;
    let vol = 0;
    const A = new THREE.Vector3(), B = new THREE.Vector3(), Cv = new THREE.Vector3();
    const n = I ? I.count : P.count;
    for (let k = 0; k < n; k += 3) {
      const a = I ? I.getX(k) : k, b = I ? I.getX(k + 1) : k + 1, c = I ? I.getX(k + 2) : k + 2;
      A.fromBufferAttribute(P, a); B.fromBufferAttribute(P, b); Cv.fromBufferAttribute(P, c);
      vol += A.dot(B.clone().cross(Cv));
    }
    return vol / 6;
  }
  function fixWinding(g) {
    if (signedVolume(g) < 0) {
      const I = g.index;
      for (let k = 0; k < I.count; k += 3) { const t = I.getX(k + 1); I.setX(k + 1, I.getX(k + 2)); I.setX(k + 2, t); }
      I.needsUpdate = true;
      g.computeVertexNormals();
    }
  }

  // ---------- rig ----------
  const root = new THREE.Group();
  root.position.y = 0.019;
  group.add(root);

  const hips = new THREE.Group(); hips.position.y = 0.2; root.add(hips);
  const spine = new THREE.Group(); hips.add(spine);
  const chest = new THREE.Group(); chest.position.y = 0.05; spine.add(chest);
  const neck = new THREE.Group(); neck.position.y = 0.12; chest.add(neck);
  const head = new THREE.Group(); head.position.y = 0.2; neck.add(head);

  // legs
  function makeLeg(side) {
    const hip = new THREE.Group(); hip.position.set(side * 0.055, 0, 0); hips.add(hip);
    add(hip, capsule(0.034, 0.07), C.green, [0, -0.06, 0], null, null, 0.008);
    const knee = new THREE.Group(); knee.position.y = -0.11; hip.add(knee);
    add(knee, capsule(0.03, 0.04), C.green, [0, -0.035, 0], null, null, 0.008);
    const foot = new THREE.Group(); foot.position.y = -0.07; knee.add(foot);
    add(foot, sphere(0.04, 18, 12), C.greenDark, [0, -0.004, 0.018], null, [1, 0.55, 1.45], 0.008);
    return { hip, knee, foot };
  }
  const legL = makeLeg(1), legR = makeLeg(-1);

  // torso / suit (ellipsoid rx 0.1365, ry 0.1235, rz 0.1105 centred at chest origin)
  const TX = 0.1365, TY = 0.1235, TZ = 0.1105;
  add(chest, sphere(0.13, 28, 20), C.suit, [0, -0.005, 0], null, [1.05, 0.95, 0.85], 0.01);
  add(chest, sphere(0.125, 24, 16), C.suit, [0, -0.06, 0], null, [1.12, 0.7, 0.9], 0.01);
  // green stem showing under jacket
  add(hips, capsule(0.07, 0.02, 4, 16), C.green, [0, -0.01, 0], null, [1.2, 1, 0.9], 0.008);

  // place a flat detail on the jacket front: compute z on the torso ellipsoid, orient to the surface normal
  const detailUp = V3(0, 0, 1);
  function placeOnTorso(obj, x, y, lift) {
    const q = 1 - (x * x) / (TX * TX) - (y * y) / (TY * TY);
    const z = TZ * Math.sqrt(Math.max(q, 0.01));
    const n = V3(x / (TX * TX), y / (TY * TY), z / (TZ * TZ)).normalize();
    obj.position.set(x + n.x * lift, y + n.y * lift, z + n.z * lift);
    obj.quaternion.setFromUnitVectors(detailUp, n);
    return obj;
  }

  // shirt V
  {
    const shirt = new THREE.Shape();
    shirt.moveTo(-0.045, 0.1); shirt.lineTo(0.045, 0.1); shirt.lineTo(0.0, 0.0); shirt.closePath();
    const g = new THREE.ShapeGeometry(shirt, 4);
    const m = add(chest, g, C.shirt, null, null, null, 0);
    placeOnTorso(m, 0, 0.0, 0.002);
  }
  // lapels: narrow flaps running along each side of the shirt V, lying on the jacket surface
  function lapel(side) {
    const s = new THREE.Shape();
    s.moveTo(side * 0.05, 0.1);
    s.lineTo(side * 0.078, 0.082);
    s.lineTo(side * 0.04, -0.012);
    s.lineTo(side * 0.014, 0.012);
    s.closePath();
    const g = new THREE.ShapeGeometry(s, 4);
    const m = add(chest, g, C.lapel, null, null, null, 0);
    placeOnTorso(m, 0, 0, 0.003);
    return m;
  }
  lapel(1); lapel(-1);
  // bow tie
  const bow = new THREE.Group(); chest.add(bow);
  for (const s of [1, -1]) {
    const wing = new THREE.Shape();
    wing.moveTo(0, 0); wing.lineTo(s * 0.05, 0.026); wing.quadraticCurveTo(s * 0.058, 0, s * 0.05, -0.026); wing.closePath();
    add(bow, new THREE.ExtrudeGeometry(wing, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2 }), C.tie, null, null, null, 0.004);
  }
  add(bow, sphere(0.011, 12, 8), C.tie, [0, 0, 0.008], null, [1, 1, 0.8]);
  placeOnTorso(bow, 0, 0.088, 0.0);
  // gold button
  {
    const b = add(chest, new THREE.CylinderGeometry(0.016, 0.016, 0.009, 18), C.gold, null, [Math.PI / 2, 0, 0], null, 0.004);
    const holder = new THREE.Group(); chest.add(holder); holder.add(b);
    placeOnTorso(holder, 0, -0.035, 0.001);
  }
  // collar back
  add(chest, new THREE.TorusGeometry(0.06, 0.014, 8, 20, Math.PI), C.shirt, [0, 0.1, -0.01], [Math.PI / 2, 0, Math.PI], null, 0.005);

  // arms: sleeve is one continuous tapered piece from inside the shoulder to the cuff
  function makeArm(side) {
    const shoulder = new THREE.Group(); shoulder.position.set(side * 0.118, 0.058, 0.0); chest.add(shoulder);
    const upper = new THREE.Group(); shoulder.add(upper);
    // sleeve: starts above the shoulder joint (buried in torso), runs down to elbow
    const sleeve = sweepGeometry([[0, 0.035, 0], [0, -0.02, 0], [0, -0.085, 0]], [[0.044, 0.042], [0.04, 0.038], [0.035, 0.034]], 10, 14, 'z', true);
    add(upper, sleeve, C.suit, null, null, null, 0);
    const elbow = new THREE.Group(); elbow.position.y = -0.085; upper.add(elbow);
    // cuff overlaps sleeve end
    add(elbow, new THREE.CylinderGeometry(0.038, 0.037, 0.03, 16), C.shirt, [0, -0.008, 0], null, null, 0.006);
    add(elbow, capsule(0.027, 0.03), C.green, [0, -0.035, 0], null, null, 0.007);
    const hand = new THREE.Group(); hand.position.y = -0.072; elbow.add(hand);
    add(hand, sphere(0.036, 16, 12), C.green, [0, -0.012, 0.004], null, [1, 1.1, 0.9], 0.007);
    add(hand, sphere(0.015, 10, 8), C.green, [-side * 0.026, -0.004, 0.02], null, [1, 1.3, 0.9]);
    return { shoulder, upper, elbow, hand };
  }
  const armL = makeArm(1);  // character's left, viewer's right — hand on hip
  const armR = makeArm(-1); // character's right, viewer's left — holds sign

  // ---------- head ----------
  const HX = 0.2444, HY = 0.2256, HZ = 0.2162; // head ellipsoid radii
  add(head, sphere(0.235, 40, 28), C.face, [0, 0, 0], null, [1.04, 0.96, 0.92], 0.012);
  function headZ(x, y) {
    const q = 1 - (x * x) / (HX * HX) - (y * y) / (HY * HY);
    return HZ * Math.sqrt(Math.max(q, 0));
  }

  // backing disc behind the head (back of the sunflower), then petal ring around the rim
  add(head, new THREE.CylinderGeometry(0.215, 0.215, 0.05, 40), C.backDisc, [0, 0, -0.1], [Math.PI / 2, 0, 0], null, 0.01);
  add(head, new THREE.CylinderGeometry(0.12, 0.12, 0.012, 32), C.backDiscDark, [0, 0, -0.128], [Math.PI / 2, 0, 0], null, 0);

  const petalsPivot = new THREE.Group(); petalsPivot.position.z = -0.085; head.add(petalsPivot);
  const petals = [];
  const NP = 16;
  const petalGeo = petalGeometry(0.165, 0.058, 0.028);
  for (let i = 0; i < NP; i++) {
    const ang = (i / NP) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(ang) * 0.17, Math.sin(ang) * 0.16, 0);
    pivot.rotation.z = ang - Math.PI / 2;
    pivot.rotation.x = -0.12;
    add(pivot, petalGeo, i % 2 ? C.petalBack : C.petal, [0, 0, i % 2 ? -0.012 : 0], null, null, 0.008);
    petalsPivot.add(pivot);
    petals.push({ pivot, base: { x: pivot.rotation.x, z: pivot.rotation.z }, phase: i * (Math.PI * 2 / NP) * 2, ang });
  }

  // ---------- hair: chunky pompadour sitting on top of the scalp ----------
  const hairRoot = new THREE.Group(); head.add(hairRoot);
  const hairLocks = [];
  function hairPart(geo, pos, rot) {
    const pivot = new THREE.Group();
    if (pos) pivot.position.set(pos[0], pos[1], pos[2]);
    if (rot) pivot.rotation.set(rot[0], rot[1], rot[2]);
    add(pivot, geo, C.hair, null, null, null, 0.01);
    hairRoot.add(pivot);
    hairLocks.push({ pivot, base: pivot.rotation.clone(), vx: 0, vz: 0, ax: 0, az: 0 });
    return pivot;
  }
  // main pompadour mass: rooted at the front-top of the scalp, sweeps up and back over the crown
  hairPart(sweepGeometry(
    [[-0.02, 0.12, 0.15], [-0.01, 0.2, 0.12], [0.0, 0.27, 0.04], [0.0, 0.27, -0.06], [-0.01, 0.22, -0.14]],
    [[0.07, 0.05], [0.115, 0.075], [0.13, 0.08], [0.115, 0.07], [0.05, 0.035]], 30, 16, 'y'), [0, 0, 0]);
  // front swoosh: from the crown front, sweeps across to the right and curls down at the temple (above the brows)
  hairPart(sweepGeometry(
    [[-0.1, 0.2, 0.11], [-0.04, 0.235, 0.14], [0.05, 0.225, 0.145], [0.12, 0.19, 0.13], [0.16, 0.14, 0.1], [0.14, 0.105, 0.1]],
    [[0.05, 0.04], [0.065, 0.05], [0.065, 0.05], [0.055, 0.042], [0.035, 0.03], [0.008, 0.008]], 30, 14, 'z'), [0, 0, 0]);
  // left tall tuft rising from the crown, leaning back/out
  hairPart(sweepGeometry(
    [[0, 0, 0], [-0.02, 0.07, -0.01], [-0.05, 0.13, -0.03], [-0.06, 0.17, -0.05]],
    [[0.06, 0.05], [0.055, 0.045], [0.035, 0.03], [0.004, 0.004]], 16, 12, 'z'), [-0.1, 0.17, -0.02]);
  // right tuft
  hairPart(sweepGeometry(
    [[0, 0, 0], [0.03, 0.07, -0.02], [0.07, 0.12, -0.04], [0.1, 0.15, -0.06]],
    [[0.055, 0.045], [0.05, 0.04], [0.032, 0.028], [0.004, 0.004]], 16, 12, 'z'), [0.1, 0.17, -0.04]);

  // ---------- face: features conformed to the head surface as thin shells ----------
  const face = new THREE.Group(); head.add(face);
  // Build a shell from a 2D shape: grid-subdivided ShapeGeometry, projected onto the head ellipsoid with a small lift.
  function shellFromShape(shape, lift, subdiv = 6) {
    // triangulate then subdivide
    let g = new THREE.ShapeGeometry(shape, 24);
    g = subdivide(g, Math.min(subdiv, 2));
    projectToHead(g, lift);
    return g;
  }
  function subdivide(g, levels) {
    let pos = Array.from(g.attributes.position.array);
    let idx = g.index ? Array.from(g.index.array) : pos.map((_, i) => i / 3).filter((_, i, a) => true);
    if (!g.index) { idx = []; for (let i = 0; i < pos.length / 3; i++) idx.push(i); }
    for (let l = 0; l < levels; l++) {
      const mid = new Map();
      const mp = (a, b) => {
        const key = a < b ? a + '_' + b : b + '_' + a;
        if (mid.has(key)) return mid.get(key);
        const i = pos.length / 3;
        pos.push((pos[a * 3] + pos[b * 3]) / 2, (pos[a * 3 + 1] + pos[b * 3 + 1]) / 2, 0);
        mid.set(key, i);
        return i;
      };
      const ni = [];
      for (let k = 0; k < idx.length; k += 3) {
        const a = idx[k], b = idx[k + 1], c = idx[k + 2];
        const ab = mp(a, b), bc = mp(b, c), ca = mp(c, a);
        ni.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      }
      idx = ni;
    }
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    ng.setIndex(idx);
    return ng;
  }
  function projectToHead(g, lift) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const z = headZ(x, y);
      const n = V3(x / (HX * HX), y / (HY * HY), Math.max(z, 1e-3) / (HZ * HZ)).normalize();
      p.setXYZ(i, x + n.x * lift, y + n.y * lift, z + n.z * lift);
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
    // ensure faces point outward (+z)
    const nrm = g.attributes.normal;
    let sum = 0; for (let i = 0; i < nrm.count; i++) sum += nrm.getZ(i);
    if (sum < 0) {
      const I = g.index;
      for (let k = 0; k < I.count; k += 3) { const t = I.getX(k + 1); I.setX(k + 1, I.getX(k + 2)); I.setX(k + 2, t); }
      I.needsUpdate = true; g.computeVertexNormals();
    }
    return g;
  }
  function ellipseShape(cx, cy, rx, ry, rot = 0) {
    const s = new THREE.Shape();
    s.absellipse(cx, cy, rx, ry, 0, Math.PI * 2, false, rot);
    return s;
  }
  function shell(parent, shape, color, lift, subdiv = 3) {
    const m = new THREE.Mesh(shellFromShape(shape, lift, subdiv), mat(color));
    parent.add(m);
    return m;
  }

  // eyes
  const eyes = [];
  function makeEye(side) {
    const cx = side * 0.085, cy = 0.0;
    // dark rim
    shell(face, ellipseShape(cx, cy, 0.062, 0.07), C.eyeDark, 0.003, 3);
    // yellow crescent base
    shell(face, ellipseShape(cx, cy, 0.056, 0.064), C.eyeYellow, 0.0045, 3);
    // purple iris shifted inward -> yellow crescent on outer edge
    shell(face, ellipseShape(cx - side * 0.014, cy, 0.043, 0.058), C.eyePurple, 0.006, 3);
    shell(face, ellipseShape(cx - side * 0.016, cy - 0.004, 0.024, 0.04), C.eyeDeep, 0.0075, 3);
    // smug lid: a group whose geometry gets rebuilt? Use a lid shape that slides down by scaling.
    const lid = new THREE.Group(); face.add(lid);
    // lid: orange cap covering the upper part + dark lid line, built as shapes in face XY, projected
    const lidShape = new THREE.Shape();
    lidShape.absellipse(cx, cy + 0.066, 0.07, 0.036, 0, Math.PI * 2, false, 0);
    const lidMesh = shell(lid, lidShape, C.face, 0.009, 3);
    const lineShape = new THREE.Shape();
    lineShape.absellipse(cx, cy + 0.034, 0.066, 0.006, 0, Math.PI * 2, false, side * -0.1);
    shell(lid, lineShape, C.brow, 0.0105, 3);
    eyes.push({ lid, side, cx, cy });
  }
  makeEye(1); makeEye(-1);

  // brows: thick tapered strips, angled, projected
  function brow(side) {
    const s = new THREE.Shape();
    // local brow from inner (near nose) to outer
    const inner = side * 0.035, outer = side * 0.135;
    const yIn = 0.088, yOut = 0.118;
    const th = 0.019;
    s.moveTo(inner, yIn + th * 0.6);
    s.lineTo(outer, yOut + th);
    s.quadraticCurveTo(outer + side * 0.012, yOut, outer, yOut - th);
    s.lineTo(inner, yIn - th * 0.6);
    s.quadraticCurveTo(inner - side * 0.01, yIn, inner, yIn + th * 0.6);
    shell(face, s, C.brow, 0.005, 3);
  }
  brow(1); brow(-1);

  // nose: small triangle
  {
    const s = new THREE.Shape();
    s.moveTo(0, -0.072); s.quadraticCurveTo(0.012, -0.06, 0.018, -0.04); s.lineTo(-0.018, -0.04); s.quadraticCurveTo(-0.012, -0.06, 0, -0.072);
    shell(face, s, C.nose, 0.005, 3);
  }
  // blush
  for (const s of [1, -1]) shell(face, ellipseShape(s * 0.15, -0.072, 0.034, 0.022), C.blush, 0.003, 3);
  // smirk: curved band
  {
    const top = [], bot = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const x = -0.045 + u * 0.095;
      const y = -0.105 - Math.sin(u * Math.PI) * 0.018 + u * u * 0.03;
      const th = 0.0065 * Math.sin(Math.PI * Math.min(1, 0.15 + u * 0.85));
      top.push([x, y + th + 0.002]); bot.push([x, y - th - 0.002]);
    }
    const s = new THREE.Shape();
    s.moveTo(top[0][0], top[0][1]);
    for (const p of top) s.lineTo(p[0], p[1]);
    for (let i = bot.length - 1; i >= 0; i--) s.lineTo(bot[i][0], bot[i][1]);
    s.closePath();
    shell(face, s, C.mouth, 0.0045, 3);
  }

  // ---------- sign ----------
  // sign group origin = grip point inside the right hand. Handle runs along +Y from the grip to the board.
  const sign = new THREE.Group();
  armR.hand.add(sign);
  sign.position.set(0.0, -0.012, 0.05);
  add(sign, new THREE.CylinderGeometry(0.013, 0.013, 0.44, 12), C.handle, [0, 0.19, 0], null, null, 0.005);
  const board = new THREE.Group(); board.position.set(0, 0.48, 0); sign.add(board);
  {
    const w = 0.25, h = 0.145, r = 0.032;
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, -0.0125);
    add(board, g, C.sign, null, null, null, 0.01);
  }
  function strokeLetter(strokes, thick) {
    const g = new THREE.Group();
    for (const st of strokes) {
      const curve = new THREE.CatmullRomCurve3(st.map(p => V3(p[0], p[1], 0)));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, st.length * 6), thick, 8, false), mat(C.letter)));
      for (const end of [st[0], st[st.length - 1]]) {
        const cap = new THREE.Mesh(sphere(thick, 10, 8), mat(C.letter));
        cap.position.set(end[0], end[1], 0);
        g.add(cap);
      }
    }
    return g;
  }
  const LT = 0.009;
  const sLetter = strokeLetter([[
    [0.022, 0.03], [0.008, 0.04], [-0.012, 0.038], [-0.022, 0.026], [-0.016, 0.012], [0.0, 0.004], [0.016, -0.006], [0.022, -0.02], [0.01, -0.036], [-0.01, -0.04], [-0.024, -0.03]
  ]], LT);
  const uLetter = strokeLetter([[
    [-0.022, 0.04], [-0.022, -0.018], [-0.014, -0.036], [0.0, -0.04], [0.014, -0.036], [0.022, -0.018], [0.022, 0.04]
  ]], LT);
  const nLetter = strokeLetter([
    [[-0.022, -0.04], [-0.022, 0.04]],
    [[-0.022, 0.04], [0.022, -0.04]],
    [[0.022, -0.04], [0.022, 0.04]],
  ], LT);
  sLetter.position.set(-0.07, 0, 0.024);
  uLetter.position.set(0.0, 0, 0.024);
  nLetter.position.set(0.07, 0, 0.024);
  board.add(sLetter, uLetter, nLetter);

  // ---------- rest pose ----------
  // left arm: hand on hip (elbow out)
  armL.shoulder.rotation.z = -0.55;
  armL.elbow.rotation.z = 1.35;
  // right arm: out to the side, holding sign away from body
  armR.shoulder.rotation.z = -0.85;
  armR.elbow.rotation.z = -0.15;
  legL.hip.rotation.z = -0.08;
  legR.hip.rotation.z = 0.08;

  const rest = {
    armLsh: armL.shoulder.rotation.clone(), armLel: armL.elbow.rotation.clone(),
    armRsh: armR.shoulder.rotation.clone(), armRel: armR.elbow.rotation.clone(),
  };

  // ---------- animation state ----------
  let moveT = -1;
  const MOVE_DUR = 1.5;
  const blink = { next: 2.2, t: -1 };
  let seed = 1.234;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const spring = (h, targetX, targetZ, dt, k = 120, d = 7) => {
    h.vx += ((targetX - h.ax) * k - h.vx * d) * dt;
    h.vz += ((targetZ - h.az) * k - h.vz * d) * dt;
    h.ax += h.vx * dt; h.az += h.vz * dt;
  };
  const ease = (x) => x * x * (3 - 2 * x);
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const seg = (t, a, b) => ease(clamp01((t - a) / (b - a)));
  let prevHeadX = 0, prevHeadZ = 0;

  const _hq = new THREE.Quaternion();
  const _pq = new THREE.Quaternion();
  const _want = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _hv = new THREE.Vector3();

  function update(t, dt) {
    dt = Math.min(dt || 1 / 60, 1 / 20);
    let mv = 0;
    let hop = 0, crouch = 0, raise = 0, spin = 0, flip = 0, land = 0, signUp = 0;
    if (moveT >= 0) {
      moveT += dt;
      const m = moveT;
      if (m >= MOVE_DUR) { moveT = -1; }
      else {
        crouch = seg(m, 0, 0.18) * (1 - seg(m, 0.18, 0.32));
        hop = Math.sin(clamp01((m - 0.18) / 0.62) * Math.PI) * (m > 0.18 && m < 0.8 ? 1 : 0);
        raise = seg(m, 0.15, 0.45) * (1 - seg(m, 0.85, 1.15));
        signUp = seg(m, 0.15, 0.45) * (1 - seg(m, 1.12, 1.42));
        flip = seg(m, 0.3, 0.55) * (1 - seg(m, 0.6, 0.85));
        spin = seg(m, 1.08, 1.5);
        land = seg(m, 0.72, 0.82) * (1 - seg(m, 0.82, 1.0));
        mv = 1;
      }
    }

    const br = Math.sin(t * 2.4);
    const sway = Math.sin(t * 1.1);
    chest.scale.set(1 + br * 0.025, 1 + br * 0.035, 1 + br * 0.03);
    spine.position.y = br * 0.004;
    hips.position.y = 0.2 + br * 0.003 - crouch * 0.05 + hop * 0.22 - land * 0.02;
    hips.rotation.z = sway * 0.025 * (1 - mv);
    hips.rotation.y = sway * 0.04 * (1 - mv) + spin * Math.PI * 2;
    legL.hip.rotation.x = -hop * 0.5 + crouch * 0.4;
    legR.hip.rotation.x = -hop * 0.5 + crouch * 0.4;
    legL.knee.rotation.x = hop * 0.9 - crouch * 0.7;
    legR.knee.rotation.x = hop * 0.9 - crouch * 0.7;

    const tilt = 0.1 + Math.sin(t * 0.9) * 0.05;
    head.rotation.z = tilt * (1 - raise) + Math.sin(t * 1.8) * 0.015 - flip * 0.25;
    head.rotation.x = Math.sin(t * 2.4 + 0.5) * 0.025 - raise * 0.12 + flip * 0.1;
    head.rotation.y = Math.sin(t * 0.7) * 0.08 * (1 - mv) + flip * 0.3;
    head.position.y = 0.2 + br * 0.004;

    // blink
    if (blink.t < 0 && t > blink.next) { blink.t = 0; }
    let close = 0;
    if (blink.t >= 0) {
      blink.t += dt;
      const bd = 0.22;
      close = blink.t < bd ? Math.sin((blink.t / bd) * Math.PI) : 0;
      if (blink.t >= bd) { blink.t = -1; blink.next = t + 2.5 + rnd() * 2.5; }
    }
    for (const e of eyes) {
      // slide lid down over the eye: move lid group down in face plane; shells are pre-projected so keep motion small
      e.lid.position.y = -close * 0.06;
      e.lid.scale.y = 1 + close * 0.6;
    }

    // arms
    const tap = Math.sin(t * 3.2);
    // right arm holds sign out to side; during move raises overhead
    armR.shoulder.rotation.z = rest.armRsh.z * (1 - raise) + tap * 0.05 * (1 - raise) - raise * 1.7;
    armR.shoulder.rotation.x = -raise * 0.05;
    armR.elbow.rotation.z = rest.armRel.z * (1 - raise) + tap * 0.03 * (1 - raise) - raise * 0.1;
    armR.elbow.rotation.x = 0;

    // left arm on hip; raises during move
    armL.shoulder.rotation.z = rest.armLsh.z * (1 - raise) + Math.sin(t * 1.3) * 0.03 * (1 - raise) + raise * 2.5;
    armL.shoulder.rotation.x = 0;
    armL.elbow.rotation.z = rest.armLel.z * (1 - raise) + raise * 0.3;

    // sign orientation: keep grip in hand; orient sign in parent space so it faces camera.
    // rest: board tilted, hanging down-out from the hand. overhead: board upright above the hand.
    armR.hand.updateWorldMatrix(true, false);
    armR.hand.getWorldQuaternion(_hq);
    // desired world orientation
    const restTilt = 0.55 + tap * 0.06 * (1 - signUp);
    _e.set(-0.05, 0, restTilt * (1 - signUp), 'XYZ');
    _want.setFromEuler(_e);
    // convert desired world -> hand local
    sign.quaternion.copy(_hq).invert().multiply(_want);
    // grip stays fixed in the hand
    sign.position.set(0.0, -0.012, 0.05);

    // petals ripple
    for (const p of petals) {
      const w = Math.sin(t * 3.0 - p.phase);
      p.pivot.rotation.x = p.base.x + w * 0.07 + hop * 0.08;
      p.pivot.rotation.y = Math.sin(t * 2.2 - p.phase * 0.7) * 0.05;
    }

    // hair springs
    const hx = head.rotation.x, hz = head.rotation.z;
    const dhx = (hx - prevHeadX) / Math.max(dt, 1e-4);
    const dhz = (hz - prevHeadZ) / Math.max(dt, 1e-4);
    prevHeadX = hx; prevHeadZ = hz;
    hairLocks.forEach((h, i) => {
      const idleX = Math.sin(t * 4.8 + i * 0.8) * 0.04;
      const idleZ = Math.sin(t * 4.8 + i * 0.8 + 1.3) * 0.05;
      const tx = idleX - dhx * 0.03 - hop * 0.2 + land * 0.15 + flip * -0.35;
      const tz = idleZ - dhz * 0.03 + flip * 0.15 * (i % 2 ? 1 : -1);
      spring(h, tx, tz, dt);
      h.pivot.rotation.x = h.base.x + h.ax;
      h.pivot.rotation.z = h.base.z + h.az;
    });
  }

  function trigger() {
    if (moveT < 0) moveT = 0;
  }

  update(0, 1 / 60);

  return { group, update, trigger, name: "Sunflower in Suit", accent: "#f0b93a" };
}
