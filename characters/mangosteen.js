// Mangosteen — hand-built procedural three.js character (v2)
// Geometry + ctx.mat colors only. No textures, no external models.
export default function create(ctx) {
  const THREE = ctx.THREE;
  const mat = (c, o) => ctx.mat(c, o);
  const outline = (m, t) => (ctx.outline ? ctx.outline(m, t) : null);

  const C = {
    rind: 0xb52f4c, rindDark: 0x8c2239,
    face: 0xf0ead9, faceShade: 0xdcd3bf,
    brow: 0x7a3884,
    eyeLine: 0x6e4034, iris: 0x8c2c64, pupil: 0x3a1028, white: 0xffffff,
    blush: 0xeba79b, mouth: 0x4a2a2e,
    leaf: 0x55b431, leafLight: 0x6cc93e, leafDark: 0x3d8a22, stem: 0x7a4a2e,
    shirt: 0xb06a3a, shirtDark: 0x7e4828, strap: 0xc47a4e,
    sleeve: 0x6e452c, cuff: 0x4e3020,
    glove: 0xe2407c, gloveDark: 0xb82a60,
    pants: 0x5e3a72,
    belt: 0x6b4024, pouch: 0x728c46, pouchDark: 0x546a32, buckle: 0xeab63e, buckleDark: 0x9c6c1a,
    boot: 0x8a5530, sole: 0xb89a74,
    tool: 0xe83c7c, toolDark: 0xb0245a, toolKnob: 0xf2c23a,
  };

  const M = {};
  const m = (key) => (M[key] ||= mat(C[key]));
  function mesh(geo, key, parent, opt) {
    const o = new THREE.Mesh(geo, typeof key === "string" ? m(key) : key);
    o.castShadow = true; o.receiveShadow = true;
    if (parent) parent.add(o);
    if (opt) {
      if (opt.p) o.position.set(opt.p[0], opt.p[1], opt.p[2]);
      if (opt.r) o.rotation.set(opt.r[0], opt.r[1], opt.r[2]);
      if (opt.s) o.scale.set(opt.s[0], opt.s[1], opt.s[2]);
      if (opt.outline) outline(o, opt.outline === true ? 0.012 : opt.outline);
    }
    return o;
  }
  const sph = (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h);
  const joint = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };

  // capsule-like limb between two points (in parent space)
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
  function limb(parent, key, a, b, r0, r1 = r0, opt = {}) {
    _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]);
    _d.subVectors(_b, _a);
    const len = _d.length();
    const geo = new THREE.CylinderGeometry(r1, r0, len, 16, 1);
    const o = mesh(geo, key, parent, opt);
    o.position.copy(_a).addScaledVector(_d, 0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _d.clone().normalize());
    return o;
  }

  // ---------- root ----------
  const group = new THREE.Group();
  const root = joint(group);
  const hips = joint(root, 0, 0.19, 0);

  // ---------- legs & boots ----------
  function makeLeg(side) {
    const hip = joint(hips, side * 0.075, -0.01, 0);
    mesh(new THREE.CapsuleGeometry(0.046, 0.05, 6, 16), "pants", hip, { p: [0, -0.04, 0] });
    const knee = joint(hip, 0, -0.07, 0);
    const boot = joint(knee, 0, -0.02, 0);
    mesh(new THREE.CapsuleGeometry(0.052, 0.035, 6, 18), "boot", boot, { p: [0, -0.005, 0], outline: 0.009 });
    mesh(new THREE.CylinderGeometry(0.06, 0.056, 0.03, 18), "cuff", boot, { p: [0, 0.028, 0] });
    mesh(sph(0.056, 20, 14), "boot", boot, { p: [0, -0.035, 0.03], s: [1.0, 0.66, 1.35], outline: 0.009 });
    mesh(sph(0.058, 20, 12), "sole", boot, { p: [0, -0.062, 0.028], s: [1.05, 0.22, 1.38] });
    return { hip, knee, boot };
  }
  const legL = makeLeg(1);
  const legR = makeLeg(-1);
  mesh(sph(0.12, 24, 16), "pants", hips, { p: [0, -0.015, 0], s: [1.15, 0.8, 0.95], outline: 0.011 });

  // ---------- spine / chest ----------
  const spine = joint(hips, 0, 0.025, 0);
  const chest = joint(spine, 0, 0.05, 0);
  mesh(sph(0.14, 28, 20), "shirt", chest, { p: [0, 0.0, 0], s: [1.1, 1.0, 0.95], outline: 0.011 });
  // diagonal strap across chest
  {
    const s = mesh(new THREE.BoxGeometry(0.04, 0.26, 0.018), "strap", chest, { p: [-0.01, 0.0, 0.128], r: [0.12, 0, -0.6] });
  }
  // collar / lapel under the head
  mesh(sph(0.06, 18, 12), "shirtDark", chest, { p: [-0.07, 0.1, 0.07], s: [1.1, 0.8, 0.7], r: [0.2, 0, 0.6] });
  mesh(sph(0.06, 18, 12), "shirtDark", chest, { p: [0.07, 0.1, 0.07], s: [1.1, 0.8, 0.7], r: [0.2, 0, -0.6] });

  // belt
  const belt = joint(hips, 0, 0.03, 0);
  mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.048, 32, 1, true), mat(C.belt, { side: THREE.DoubleSide }), belt, { s: [1.04, 1, 0.95] });
  mesh(new THREE.TorusGeometry(0.151, 0.011, 8, 32), "belt", belt, { p: [0, 0.024, 0], r: [Math.PI / 2, 0, 0], s: [1.03, 0.95, 1] });
  mesh(new THREE.TorusGeometry(0.151, 0.011, 8, 32), "belt", belt, { p: [0, -0.024, 0], r: [Math.PI / 2, 0, 0], s: [1.03, 0.95, 1] });
  // buckle
  const buckle = joint(belt, 0.07, 0, 0.135);
  buckle.rotation.y = 0.45;
  mesh(new THREE.BoxGeometry(0.066, 0.06, 0.02), "buckle", buckle, { outline: 0.006 });
  mesh(new THREE.BoxGeometry(0.038, 0.034, 0.012), "buckleDark", buckle, { p: [0, 0, 0.008] });
  mesh(new THREE.BoxGeometry(0.011, 0.038, 0.012), "buckle", buckle, { p: [0, 0, 0.014] });
  // pouches
  const pouches = [];
  function makePouch(x, z, ry, s = 1) {
    const pg = joint(belt, x, -0.004, z);
    pg.rotation.y = ry;
    mesh(new THREE.BoxGeometry(0.066, 0.07, 0.038), "pouch", pg, { p: [0, -0.012, 0.012], outline: 0.006 });
    const flap = joint(pg, 0, 0.022, 0.028);
    mesh(new THREE.BoxGeometry(0.07, 0.038, 0.013), "pouchDark", flap, { p: [0, -0.017, 0.0] });
    mesh(sph(0.008, 10, 8), "buckle", flap, { p: [0, -0.028, 0.008] });
    pg.scale.setScalar(s);
    pouches.push(flap);
    return pg;
  }
  makePouch(-0.005, 0.142, 0.0, 1.0);
  makePouch(0.138, 0.07, 0.95, 0.95);

  // ---------- arms ----------
  // Arms built as connected chains: shoulder ball inside torso, upper arm, forearm, hand.
  function makeArm(side) {
    const shoulder = joint(chest, side * 0.12, 0.03, 0.0);
    mesh(sph(0.052, 18, 14), "shirt", shoulder, {});
    const upper = shoulder;
    const elbowPos = [side * 0.1, -0.045, 0.01];
    limb(upper, "sleeve", [0, 0, 0], elbowPos, 0.044, 0.04);
    const fore = joint(upper, elbowPos[0], elbowPos[1], elbowPos[2]);
    mesh(sph(0.04, 14, 10), "sleeve", fore, {});
    const wristPos = [side * 0.085, -0.03, 0.02];
    limb(fore, "sleeve", [0, 0, 0], wristPos, 0.04, 0.036);
    const hand = joint(fore, wristPos[0], wristPos[1], wristPos[2]);
    // cuff
    mesh(sph(0.043, 14, 10), "cuff", hand, { p: [-side * 0.012, 0.002, -0.002], s: [0.8, 1, 1] });
    return { shoulder, upper, fore, hand };
  }
  const armL = makeArm(1);    // +X : open hand
  const armR = makeArm(-1);   // -X : holds tool

  // open glove (left hand)
  {
    const h = armL.hand;
    mesh(sph(0.046, 20, 14), "glove", h, { p: [0.025, 0, 0], s: [1.15, 0.78, 0.95], outline: 0.007 });
    for (let i = 0; i < 3; i++) {
      const ang = (1 - i) * 0.22;
      limb(h, "glove", [0.05, 0.02 - i * 0.02, 0.01], [0.05 + Math.cos(ang) * 0.045, 0.02 - i * 0.02 + Math.sin(ang) * 0.045, 0.014], 0.014, 0.012);
      mesh(sph(0.012, 10, 8), "glove", h, { p: [0.05 + Math.cos(ang) * 0.045, 0.02 - i * 0.02 + Math.sin(ang) * 0.045, 0.014] });
    }
    limb(h, "glove", [0.02, 0.025, 0.025], [0.035, 0.055, 0.04], 0.015, 0.013);
    mesh(sph(0.013, 10, 8), "glove", h, { p: [0.035, 0.055, 0.04] });
  }

  // tool: pointy red carrot-like dagger. Built in tool-local space, axis along Y.
  // grip at origin; blade goes toward -Y (down), knob toward +Y.
  const tool = joint(armR.hand, -0.03, 0.0, 0.0);
  {
    mesh(sph(0.02, 14, 10), "toolKnob", tool, { p: [0, 0.075, 0], s: [1, 0.85, 1] });
    mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.07, 12), "cuff", tool, { p: [0, 0.038, 0] });
    mesh(new THREE.CylinderGeometry(0.03, 0.027, 0.014, 14), "toolDark", tool, { p: [0, 0.0, 0] });
    const pts = [];
    const L = 0.19;
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const r = 0.044 * Math.pow(1 - t, 0.8) * (1 + 0.12 * Math.sin(t * Math.PI));
      pts.push(new THREE.Vector2(Math.max(r, 0.0006), -0.007 - L * t));
    }
    pts.push(new THREE.Vector2(0, -0.007 - L - 0.003));
    const bladeGeo = new THREE.LatheGeometry(pts, 24);
    { const ix = bladeGeo.index; for (let i = 0; i < ix.count; i += 3) { const b = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, b); } }
    bladeGeo.computeVertexNormals();
    mesh(bladeGeo, "tool", tool, { outline: 0.007 });
    for (let k = 0; k < 3; k++) {
      const t = 0.22 + k * 0.22;
      const r = 0.044 * Math.pow(1 - t, 0.8) * (1 + 0.12 * Math.sin(t * Math.PI));
      mesh(new THREE.TorusGeometry(r * 0.97, 0.0035, 6, 20), "toolDark", tool, { p: [0, -0.007 - L * t, 0], r: [Math.PI / 2, 0, 0] });
    }
  }
  // gripping glove (right hand) wrapped around the tool grip
  {
    const h = armR.hand;
    // palm behind the grip
    mesh(sph(0.046, 20, 14), "glove", h, { p: [-0.02, 0.0, -0.028], s: [1.05, 1.0, 0.9], outline: 0.007 });
    // fingers curl around the handle (tool axis). Build as torus arcs around tool axis.
    for (let i = 0; i < 3; i++) {
      const f = mesh(new THREE.TorusGeometry(0.027, 0.0125, 8, 18, Math.PI * 1.45), "glove", h, { p: [-0.03, 0.052 - i * 0.019, 0.0] });
      f.rotation.set(Math.PI / 2, 0, Math.PI * 0.75);
    }
    // thumb across the front
    limb(h, "glove", [-0.005, 0.03, -0.03], [-0.02, 0.045, 0.022], 0.014, 0.012);
    mesh(sph(0.013, 10, 8), "glove", h, { p: [-0.02, 0.045, 0.022] });
  }

  // ---------- neck & head ----------
  const neck = joint(chest, 0, 0.1, 0);
  const head = joint(neck, 0, 0.2, 0.0);

  const HR = [0.33, 0.305, 0.31];
  const rind = mesh(sph(1, 56, 40), "rind", head, { s: HR, outline: 0.013 });

  // Face patch: cream ellipsoid that protrudes from the front of the rind.
  // Chosen so its front is clearly in front of the rind and the intersection curve
  // forms a large oval with a thick red rim (thickest at the bottom).
  const faceG = joint(head, 0, 0, 0);
  const FR = [0.272, 0.232, 0.215];
  const faceC = [0, 0.022, 0.135];
  const face = mesh(sph(1, 56, 40), "face", faceG, { p: faceC, s: FR });
  {
    // slightly flatten the front so features sit nicely
    const p = face.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z > 0.55) p.setZ(i, 0.55 + (z - 0.55) * 0.7); }
    face.geometry.computeVertexNormals();
  }
  const flatZ = (z) => (z > 0.55 ? 0.55 + (z - 0.55) * 0.7 : z);

  // u,v: normalized face coords (-1..1)
  function facePoint(u, v) {
    const x = u * FR[0], y = v * FR[1];
    const q = 1 - u * u - v * v;
    const z0 = Math.sqrt(Math.max(q, 0.02));
    const z = flatZ(z0);
    const n = new THREE.Vector3(x / (FR[0] * FR[0]), y / (FR[1] * FR[1]), (z * FR[2]) / (FR[2] * FR[2])).normalize();
    return { pos: new THREE.Vector3(faceC[0] + x, faceC[1] + y, faceC[2] + z * FR[2]), n };
  }
  function placeOnFace(obj, u, v, lift = 0.002) {
    const fp = facePoint(u, v);
    obj.position.copy(fp.pos).addScaledVector(fp.n, lift);
    obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), fp.n);
    return obj;
  }
  // curve lying on the face through (u,v) samples
  function faceCurve(samples, lift) {
    return samples.map(([u, v]) => { const fp = facePoint(u, v); return fp.pos.addScaledVector(fp.n, lift); });
  }

  // brows: connected furrowed purple brow, inner part dips, like the reference chevron
  const brows = joint(faceG);
  {
    const samples = [];
    const N = 28;
    for (let i = 0; i <= N; i++) {
      const s = -1 + (2 * i) / N;
      const u = s * 0.52;
      const a = Math.abs(s);
      // reference: brow is a shallow "check" — left end mid, rises, dips toward center, right end kicks up
      let v = 0.50 + 0.15 * s * s - 0.07 * (1 - a) + 0.07 * s;
      samples.push([u, v]);
    }
    const pts = faceCurve(samples, 0.006);
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.019, 10, false), "brow", brows);
    mesh(sph(0.019, 10, 8), "brow", brows, { p: pts[0].toArray() });
    mesh(sph(0.019, 10, 8), "brow", brows, { p: pts[N].toArray() });
  }

  // eyes
  function makeEye(side) {
    const e = joint(faceG);
    placeOnFace(e, side * 0.27, 0.12, -0.004);
    // sclera (cream-white) 
    mesh(sph(1, 28, 18), mat(0xf8f3e6), e, { s: [0.05, 0.046, 0.02] });
    mesh(new THREE.TorusGeometry(0.047, 0.005, 8, 30), "eyeLine", e, { p: [0, 0, 0.008], s: [1.06, 1.0, 1] });
    const irisG = joint(e, -side * 0.004, -0.008, 0.012);
    mesh(sph(1, 22, 14), "iris", irisG, { s: [0.028, 0.03, 0.012] });
    mesh(sph(1, 16, 12), "pupil", irisG, { p: [0, 0, 0.006], s: [0.015, 0.018, 0.008] });
    mesh(sph(1, 10, 8), mat(C.white, { emissive: 0x999999 }), irisG, { p: [-0.009, 0.011, 0.011], s: [0.0065, 0.0065, 0.004] });
    // eyelid: face-colored cap, pivots from top. scale.y controls coverage
    const lid = joint(e, 0, 0, 0.006);
    mesh(sph(1, 28, 18), "face", lid, { s: [0.055, 0.052, 0.02] });
    // lid edge line
    lid.scale.y = 0.001;
    return { e, irisG, lid };
  }
  const eyeL = makeEye(1);
  const eyeR = makeEye(-1);

  // blush
  for (const s of [1, -1]) {
    const b = mesh(sph(1, 16, 10), mat(C.blush), faceG, { s: [0.032, 0.016, 0.005] });
    placeOnFace(b, s * 0.47, -0.02, 0.001);
  }

  // mouth: small frown, slightly right of center like reference
  {
    const samples = [];
    for (let i = 0; i <= 10; i++) {
      const s = -1 + i / 5;
      const u = 0.07 + s * 0.095;
      const v = -0.2 - 0.03 * (1 - s * s) - 0.012 * s;
      samples.push([u, v]);
    }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(faceCurve(samples, 0.003)), 16, 0.006, 8, false), "mouth", faceG);
  }

  // ---------- leaf crown ----------
  // plump mangosteen sepals sitting on top of the head, bases embedded slightly into the rind
  const crown = joint(head, 0.0, 0.0, 0.0);
  const leaves = [];
  function makeLeaf(dir, size, key, squash = 0.62, name) {
    const d = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
    // pivot at the crown centre (near top of head), leaf extends outward along d
    const pivot = joint(crown, 0, 0.2, -0.01);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    pivot.quaternion.copy(q);
    // position leaf so its base is near the surface
    const surf = 0.215;
    const leaf = mesh(sph(1, 28, 18), key, pivot, { p: [0, surf + size * squash * 0.55, 0], s: [size * 0.95, size * 1.0, size * 0.9], outline: 0.01 });
    leaves.push({ pivot, leaf, baseQ: q.clone(), phase: leaves.length * 1.7, axis: new THREE.Vector3() });
    return leaves[leaves.length - 1];
  }
  // back sepal
  makeLeaf([0.05, 0.55, -0.84], 0.1, "leafDark", 0.6);
  // left & right sepals
  makeLeaf([0.86, 0.5, -0.15], 0.112, "leaf", 0.6);
  makeLeaf([-0.86, 0.5, -0.12], 0.112, "leaf", 0.6);
  // front sepals
  makeLeaf([0.42, 0.55, 0.72], 0.115, "leaf", 0.62);
  makeLeaf([-0.46, 0.53, 0.7], 0.112, "leaf", 0.62);
  // top centre sepal, sitting over the middle
  makeLeaf([0.02, 0.95, 0.3], 0.1, "leaf", 0.7);
  // stem + top bud
  const bud = joint(crown, 0.0, 0.2, -0.02);
  mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.16, 10), "stem", bud, { p: [0, 0.13, -0.005], r: [-0.15, 0, 0] });
  const budTop = joint(bud, 0, 0.2, -0.012);
  mesh(sph(1, 24, 16), "leafLight", budTop, { p: [0, 0.04, 0], s: [0.052, 0.05, 0.05], outline: 0.01 });

  // =====================================================================
  //  Animation
  // =====================================================================
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  function kf(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
        return lerp(v0, v1, smooth((t - t0) / (t1 - t0)));
      }
    }
    return keys[keys.length - 1][1];
  }
  function spring(k, d) { return { x: 0, v: 0, k, d, step(target, dt) { const a = -this.k * (this.x - target) - this.d * this.v; this.v += a * dt; this.x += this.v * dt; return this.x; }, kick(v) { this.v += v; } }; }
  const crownSpringX = spring(80, 6.5);
  const crownSpringZ = spring(80, 6.5);
  const crownSpringY = spring(70, 5.5);
  const leafSprings = leaves.map(() => spring(60, 5));
  const toolSpring = spring(40, 4.5);
  const budSpring = spring(70, 5);

  let time = 0;
  let nextBlink = 1.5, blinkT = -1, blinkDouble = false;
  let tapPhase = 0;
  let fidgetT = 0, nextFidget = 4;
  const MOVE_LEN = 1.5;
  let moveT = -1;
  let prevMoveU = 0;

  // rest arm pose: arms angled down/out
  const ARM_L_Z = -0.12, ARM_R_Z = 0.12;
  // tool orientation in hand: point down and outward
  const TOOL_BASE_Z = -0.75;
  tool.rotation.x = 0.0;

  const _q = new THREE.Quaternion();
  const _ax = new THREE.Vector3();

  function update(t, dt) {
    if (!(dt > 0)) dt = 1 / 60;
    dt = Math.min(dt, 1 / 20);
    time += dt;
    const T = time;

    let mv = 0;
    let mStomp = 0, mJab = 0, mAntic = 0, mHuff = 0, mCrouch = 0, mFoot = 0;
    if (moveT >= 0) {
      moveT += dt;
      const u = moveT;
      if (u >= MOVE_LEN) { moveT = -1; }
      else {
        mv = 1;
        mAntic = kf([[0, 0], [0.22, 1], [0.34, 0], [MOVE_LEN, 0]], u);
        mStomp = kf([[0.22, 0], [0.36, 1], [0.5, 0.2], [0.62, 0], [MOVE_LEN, 0]], u);
        mCrouch = kf([[0, 0], [0.22, 1], [0.36, 1.3], [0.55, 0.3], [0.8, 0], [MOVE_LEN, 0]], u);
        mJab = kf([[0.4, 0], [0.5, -0.35], [0.62, 1], [0.74, 0.85], [0.95, 0], [MOVE_LEN, 0]], u);
        mHuff = kf([[0.95, 0], [1.12, 1], [1.32, 0.2], [1.5, 0]], u);
        mFoot = kf([[0.2, 0], [0.29, 1], [0.37, 0], [MOVE_LEN, 0]], u);
        if (prevMoveU <= 0.35 && u > 0.35) {
          crownSpringY.kick(-0.7); leafSprings.forEach((s, i) => s.kick((i % 2 ? 1 : -1) * 1.6));
          toolSpring.kick(4); budSpring.kick(1.5);
        }
        if (prevMoveU <= 0.62 && u > 0.62) { leafSprings.forEach((s, i) => s.kick((i % 2 ? -1 : 1) * 1.3)); crownSpringX.kick(2.5); budSpring.kick(-1.2); }
        prevMoveU = u;
      }
    } else prevMoveU = 0;

    // ---- breathing: grumpy huffing ----
    const breathBase = Math.sin(T * 2.3);
    const huffCycle = (T * 0.45) % 1;
    const huff = huffCycle > 0.75 ? Math.sin(((huffCycle - 0.75) / 0.25) * Math.PI) : 0;
    const breath = breathBase * 0.6 - huff * 0.5;
    const breatheAmt = 1 - mv * 0.5;

    chest.scale.set(
      1 + breath * 0.025 * breatheAmt - mHuff * 0.04 + mAntic * 0.03,
      1 + breath * 0.035 * breatheAmt - mHuff * 0.05 + mAntic * 0.02,
      1 + breath * 0.03 * breatheAmt - mHuff * 0.04
    );
    rind.scale.set(
      HR[0] * (1 + breath * 0.008 * breatheAmt),
      HR[1] * (1 + breath * 0.012 * breatheAmt - mHuff * 0.02),
      HR[2] * (1 + breath * 0.008 * breatheAmt)
    );

    // ---- body ----
    const sway = Math.sin(T * 1.15);
    hips.position.y = 0.19 + breath * 0.005;
    hips.rotation.z = sway * 0.025 * (1 - mv);
    hips.rotation.y = Math.sin(T * 0.7) * 0.05 * (1 - mv);
    spine.rotation.x = 0.02 + breath * 0.01;

    root.position.y = -mCrouch * 0.04;
    root.rotation.x = mAntic * -0.08 + mJab * 0.1 + mHuff * 0.05;
    root.scale.set(1 + mStomp * 0.05, 1 - mStomp * 0.07, 1 + mStomp * 0.05);

    // ---- head ----
    const headBob = Math.sin(T * 2.3 + 0.6) * 0.02;
    head.position.y = 0.2 + headBob * 0.25 - huff * 0.006 - mHuff * 0.012;
    head.rotation.x = headBob + huff * 0.06 + mAntic * -0.12 + mStomp * 0.14 + mJab * 0.06 + mHuff * 0.1;
    head.rotation.z = Math.sin(T * 0.9) * 0.03 - sway * 0.02 + mStomp * 0.04;
    head.rotation.y = Math.sin(T * 0.55) * 0.06 * (1 - mv) + mJab * -0.1;
    fidgetT += dt;
    let shake = 0;
    if (fidgetT > nextFidget && mv === 0) {
      const f = fidgetT - nextFidget;
      if (f < 0.6) shake = Math.sin(f * 30) * 0.06 * Math.sin((f / 0.6) * Math.PI);
      else { fidgetT = 0; nextFidget = 4 + Math.random() * 3; }
    }
    head.rotation.y += shake;

    // ---- crown secondary motion ----
    const hx = head.rotation.x, hz = head.rotation.z;
    const lagX = crownSpringX.step(-hx * 0.9, dt);
    const lagZ = crownSpringZ.step(-hz * 0.9, dt);
    const bobY = crownSpringY.step(Math.sin(T * 2.3 + 0.8) * 0.004, dt);
    crown.rotation.x = lagX * 0.7;
    crown.rotation.z = lagZ * 0.7;
    crown.position.y = bobY;
    for (let i = 0; i < leaves.length; i++) {
      const L = leaves[i];
      const s = leafSprings[i];
      const target = Math.sin(T * 2.3 + L.phase) * 0.06 + lagX * 0.5 + huff * 0.04;
      const v = clamp(s.step(target, dt), -0.22, 0.22);
      // rotate leaf around an axis perpendicular to its outward direction (local X of pivot)
      L.pivot.quaternion.copy(L.baseQ);
      _q.setFromAxisAngle(_ax.set(1, 0, 0), v * 0.6);
      L.pivot.quaternion.multiply(_q);
      _q.setFromAxisAngle(_ax.set(0, 0, 1), clamp(Math.sin(T * 1.9 + L.phase) * 0.035 + lagZ * 0.4, -0.15, 0.15));
      L.pivot.quaternion.multiply(_q);
    }
    const budLag = budSpring.step(lagX * 0.8 + Math.sin(T * 2.3 + 1.5) * 0.03, dt);
    budTop.rotation.x = budLag;
    budTop.rotation.z = lagZ + Math.sin(T * 2.0) * 0.04;

    // ---- foot tap ----
    tapPhase = (T % 2.4) / 2.4;
    let tap = 0;
    if (mv === 0) {
      if (tapPhase < 0.12) tap = Math.sin((tapPhase / 0.12) * Math.PI);
      else if (tapPhase > 0.2 && tapPhase < 0.32) tap = Math.sin(((tapPhase - 0.2) / 0.12) * Math.PI);
    }
    legR.hip.rotation.x = -tap * 0.9 - mFoot * 0.75;
    legR.hip.position.y = -0.01 + tap * 0.055;
    legR.knee.rotation.x = tap * 0.45 + mFoot * 0.5;
    legR.boot.rotation.x = tap * 0.3 - mStomp * 0.1;
    legL.hip.rotation.x = Math.sin(T * 1.15 + 1) * 0.02 + mCrouch * 0.15;
    legL.knee.rotation.x = -mCrouch * 0.25;
    legR.knee.rotation.x -= mCrouch * 0.25;

    // ---- arms ----
    const armSway = Math.sin(T * 2.3 + 1.2) * 0.04;
    armL.shoulder.rotation.z = ARM_L_Z - armSway - breath * 0.03 - huff * 0.03;
    armL.shoulder.rotation.x = Math.sin(T * 1.3) * 0.05 - mAntic * 0.3 + mStomp * 0.2;
    armL.fore.rotation.z = -0.15 + Math.sin(T * 2.0) * 0.05;
    armL.hand.rotation.z = Math.sin(T * 2.3 + 2) * 0.06;

    armR.shoulder.rotation.z = ARM_R_Z + armSway + breath * 0.03;
    armR.shoulder.rotation.x = Math.sin(T * 1.3 + 0.5) * 0.05 + mAntic * 0.55 - mJab * 1.15;
    armR.shoulder.rotation.y = -mJab * 0.25;
    armR.fore.rotation.x = -mAntic * 0.35 + mJab * 0.15;
    armR.fore.rotation.z = 0.15 + Math.sin(T * 2.0 + 1) * 0.04;

    // tool stays gripped: it is a child of the hand, only sways a little within the grip
    const toolTarget = Math.sin(T * 2.3 + 1.8) * 0.06 + huff * 0.04;
    const toolLag = toolSpring.step(toolTarget, dt);
    tool.rotation.z = TOOL_BASE_Z + toolLag * 0.5;
    tool.rotation.x = -0.45 + Math.sin(T * 1.7) * 0.04 + mJab * -0.1;

    // ---- blinks ----
    let blink = 0;
    if (blinkT < 0 && T > nextBlink) { blinkT = 0; blinkDouble = Math.random() < 0.35; }
    if (blinkT >= 0) {
      blinkT += dt;
      const dur = 0.22;
      const b1 = blinkT < dur ? Math.sin((blinkT / dur) * Math.PI) : 0;
      let b2 = 0;
      if (blinkDouble && blinkT > dur + 0.08) { const qq = blinkT - dur - 0.08; b2 = qq < dur ? Math.sin((qq / dur) * Math.PI) : 0; }
      blink = Math.max(b1, b2);
      const end = blinkDouble ? dur * 2 + 0.08 : dur;
      if (blinkT > end) { blinkT = -1; nextBlink = T + 2.2 + Math.random() * 2.5; }
    }
    const squint = huff * 0.2 + mStomp * 0.45 + mHuff * 0.35;
    // grumpy resting half-lid
    const lidAmt = clamp(Math.max(blink, 0.3 + squint * 0.6), 0, 0.92);
    for (const E of [eyeL, eyeR]) {
      E.lid.scale.y = Math.max(lidAmt, 0.001);
      // lid grows downward from the top: keep its top edge fixed
      E.lid.position.y = 0.05 * (1 - lidAmt);
    }

    const look = Math.sin(T * 0.45) * 0.005;
    eyeL.irisG.position.x = -0.004 + look;
    eyeR.irisG.position.x = 0.004 + look;

    brows.position.y = -huff * 0.004 - mStomp * 0.008 - mHuff * 0.006;
    brows.rotation.z = shake * 0.5;
  }

  function trigger() {
    if (moveT >= 0) return;
    moveT = 0;
    prevMoveU = 0;
    crownSpringY.kick(0.6);
  }

  update(0, 1 / 60);

  // normalize height to ~1.0
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const h = box.max.y - Math.min(box.min.y, 0);
  const s = 1.0 / h;
  group.scale.setScalar(s);
  group.position.y = -Math.min(box.min.y, 0) * s;

  return { group, update, trigger, name: "Mangosteen", accent: "#b52f4c" };
}
