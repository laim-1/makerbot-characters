// Bok Choy Spearman — hand-built procedural three.js character (v2)
// Real geometry only: no textures, no image projection.

export default function create(ctx) {
  const T = ctx.THREE;
  const mat = ctx.mat;
  const outline = ctx.outline || (() => {});

  const C = {
    leaf: 0x7cc63a, leafLight: 0x96d64b, leafDark: 0x5aa62e, leafDeep: 0x3b7d22,
    stalk: 0xf1f1c2, stalkShade: 0xdfe0a4,
    brow: 0x4f9a2c, eye: 0x356b22, mouth: 0x4a6a2a,
    red: 0xc8322c, redDark: 0x9c2422, rope: 0xe9d58a,
    buckle: 0x4a3a30,
    wood: 0xa8743e, woodDark: 0x7c5226, metal: 0xd6dadc, metalDark: 0x8d9499,
    shoe: 0x5b3d28,
  };

  function mesh(geo, color, opts) {
    const m = new T.Mesh(geo, typeof color === 'object' ? color : mat(color, opts));
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function grp(parent, x = 0, y = 0, z = 0) { const g = new T.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; }

  // Closed leaf: base at origin, tip toward +Y. Rounded tip, ruffled edges, cupped, bent.
  function leafGeo(o = {}) {
    const L = o.len ?? 0.2, W = o.wid ?? 0.09, TH = o.thick ?? 0.011;
    const cup = o.cup ?? 0.35, ruf = o.ruffle ?? 0.012, rf = o.ruffleFreq ?? 3, phase = o.phase ?? 0;
    const bend = o.bend ?? 0.25, baseW = o.baseW ?? 0.45, wide = o.wide ?? 0.55;
    const NU = o.nu ?? 14, NV = o.nv ?? 12;
    const pos = [], idx = [];
    const center = (u) => [L * (u - bend * bend * u * u * u / 6), -L * bend * u * u * 0.5];
    const halfW = (u) => {
      const rise = Math.pow(Math.sin(Math.PI * 0.5 * Math.min(1, u / wide)), 0.8);
      const tip = u > 0.8 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.8) / 0.2, 2))) : 1;
      const scallop = 1 + 0.05 * Math.sin(u * Math.PI * rf + phase);
      return (W * (baseW + (1 - baseW) * rise) * (0.15 + 0.85 * tip)) * scallop + 0.0015;
    };
    const surf = (u, v, side) => {
      const [cy, cz] = center(u);
      const hw = halfW(u);
      const x = v * hw;
      const ruffle = ruf * Math.sin(u * Math.PI * rf + phase) * Math.pow(Math.abs(v), 3) * Math.min(1, u * 3);
      const cupZ = cup * hw * v * v * 0.9;
      const thick = TH * Math.sqrt(Math.max(0, 1 - v * v * 0.92)) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.05)));
      return [x, cy, cz + cupZ + ruffle + side * thick];
    };
    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? 1 : -1;
      for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
        const p = surf(i / NU, (j / NV) * 2 - 1, side);
        pos.push(p[0], p[1], p[2]);
      }
    }
    const stride = NV + 1, off = (NU + 1) * stride;
    for (let s = 0; s < 2; s++) for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
      const a = s * off + i * stride + j, b = a + stride, c = a + 1, d = b + 1;
      if (s === 0) idx.push(a, c, b, c, d, b); else idx.push(a, b, c, c, b, d);
    }
    const rim = [];
    for (let j = 0; j <= NV; j++) rim.push(j);
    for (let i = 1; i <= NU; i++) rim.push(i * stride + NV);
    for (let j = NV - 1; j >= 0; j--) rim.push(NU * stride + j);
    for (let i = NU - 1; i >= 1; i--) rim.push(i * stride);
    for (let k = 0; k < rim.length; k++) {
      const a = rim[k], b = rim[(k + 1) % rim.length];
      idx.push(a, b, a + off, b, b + off, a + off);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // ---------- hierarchy ----------
  // root > body > hips > spine > chest > neck > head ; chest > shoulders > upperArm > forearm > hand
  const root = new T.Group();
  const body = grp(root);
  const hips = grp(body, 0, 0.15, 0);
  const spine = grp(hips, 0, 0.0, 0);
  const chest = grp(spine, 0, 0.10, 0);
  const neck = grp(chest, 0, 0.12, 0);
  const head = grp(neck, 0, 0.0, 0);

  // ---------- legs & feet (hips at y=0.15; feet bottoms at y=0) ----------
  const legs = [], feet = [];
  for (const s of [-1, 1]) {
    const leg = grp(hips, s * 0.072, -0.01, 0);
    const lm = mesh(new T.CapsuleGeometry(0.04, 0.05, 4, 12), C.red);
    lm.position.y = -0.045; leg.add(lm);
    const foot = grp(leg, 0, -0.108, 0.012);
    const fm = mesh(new T.SphereGeometry(0.052, 16, 12), C.shoe);
    fm.scale.set(1.0, 0.6, 1.35); fm.position.set(s * 0.004, 0.0, 0.014); foot.add(fm); outline(fm, 0.007);
    legs.push(leg); feet.push(foot);
  }

  // ---------- torso: one continuous pale stalk (lathe), in spine space ----------
  const prof = [
    [0.0, -0.12], [0.11, -0.12], [0.15, -0.09], [0.168, -0.02], [0.172, 0.08],
    [0.17, 0.18], [0.172, 0.27], [0.168, 0.36], [0.15, 0.43], [0.11, 0.475], [0.0, 0.49],
  ].map(p => new T.Vector2(p[0], p[1]));
  const stalk = mesh(new T.LatheGeometry(prof, 36), C.stalk);
  stalk.scale.set(1.0, 1.0, 0.86);
  // stalk lives on the chest so breathing scale moves the surface and the face together
  // (otherwise the face patches sink into / pop out of the stalk as it breathes)
  chest.add(stalk); stalk.position.y = -0.10; outline(stalk, 0.012);

  // red wrap around the lower stalk
  const profR = [
    [0.0, -0.125], [0.112, -0.125], [0.153, -0.093], [0.171, -0.02], [0.175, 0.06], [0.1755, 0.10],
  ].map(p => new T.Vector2(p[0], p[1]));
  const wrapLow = mesh(new T.LatheGeometry(profR, 36), C.red);
  wrapLow.scale.set(1.012, 1.0, 0.872);
  spine.add(wrapLow);

  function band(tilt, y, color, r, tube) {
    const b = mesh(new T.TorusGeometry(r, tube, 10, 44), color);
    b.rotation.x = Math.PI / 2; b.scale.set(1.0, 0.865, 1);
    const holder = grp(spine, 0, y, 0);
    holder.rotation.z = tilt;
    holder.add(b);
    return holder;
  }
  band(0.0, 0.095, C.red, 0.172, 0.026);
  band(0.30, 0.0, C.redDark, 0.174, 0.017);
  band(-0.32, -0.045, C.redDark, 0.172, 0.015);
  const rope = mesh(new T.TorusGeometry(0.177, 0.0075, 8, 48), C.rope);
  rope.rotation.x = Math.PI / 2; rope.scale.set(1.0, 0.865, 1);
  const ropeH = grp(spine, 0, 0.035, 0); ropeH.rotation.z = 0.08; ropeH.add(rope);

  const buckle = mesh(new T.SphereGeometry(0.046, 20, 14), C.buckle);
  buckle.scale.set(1.2, 0.95, 0.5);
  buckle.position.set(-0.035, -0.005, 0.145);
  spine.add(buckle); outline(buckle, 0.007);
  const buckleHi = mesh(new T.SphereGeometry(0.012, 10, 8), 0x8a7566);
  buckleHi.scale.set(1, 1, 0.4); buckleHi.position.set(-0.05, 0.008, 0.166); spine.add(buckleHi);

  // sash tail at the back (secondary motion)
  const sashTail = grp(spine, 0.10, 0.06, -0.135);
  {
    const tail = mesh(leafGeo({ len: 0.15, wid: 0.032, thick: 0.007, cup: 0.2, ruffle: 0.005, bend: 0.5, baseW: 0.8 }), C.red);
    tail.rotation.x = Math.PI; tail.rotation.z = 0.25;
    sashTail.add(tail); outline(tail, 0.005);
    const tail2 = mesh(leafGeo({ len: 0.11, wid: 0.027, thick: 0.007, cup: 0.2, ruffle: 0.004, bend: -0.4, baseW: 0.8 }), C.redDark);
    tail2.rotation.x = Math.PI; tail2.rotation.z = -0.5; tail2.position.x = 0.02;
    sashTail.add(tail2);
  }

  // ---------- face ----------
  // head origin is at spine y 0.22. Features are thin patches whose vertices lie ON the stalk
  // surface (offset by a hair), so they can never poke past the silhouette in side view.
  function stalkRadius(y) {
    const P = prof;
    for (let i = 0; i < P.length - 1; i++) {
      if (y >= P[i].y && y <= P[i + 1].y) {
        const f = (y - P[i].y) / Math.max(1e-6, P[i + 1].y - P[i].y);
        return P[i].x + (P[i + 1].x - P[i].x) * f;
      }
    }
    return 0.1;
  }
  function surfaceZ(x, ySpine) {
    const r = stalkRadius(ySpine);
    const k = 1 - (x / r) * (x / r);
    return r * 0.86 * Math.sqrt(Math.max(0.02, k));
  }
  // pts: [x, yLocal] polygon around (0,0), star-shaped around the centre. Subdivided so the
  // flat triangles stay within ~0.0003 of the curved stalk surface.
  function conformPatch(cx, cy, pts, color, eps = 0.0015, rings = 4) {
    const pos = [];
    const zAt = (x, y) => surfaceZ(x, y + 0.22) + eps;
    const zc = zAt(cx, cy);
    const P = (x, y) => pos.push(x - cx, y - cy, zAt(x, y) - zc);
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      for (let r = 0; r < rings; r++) {
        const f0 = r / rings, f1 = (r + 1) / rings;
        const a0 = [a[0] * f0, a[1] * f0], a1 = [a[0] * f1, a[1] * f1];
        const b0 = [b[0] * f0, b[1] * f0], b1 = [b[0] * f1, b[1] * f1];
        if (r === 0) { P(cx, cy); P(cx + b1[0], cy + b1[1]); P(cx + a1[0], cy + a1[1]); continue; }
        P(cx + a0[0], cy + a0[1]); P(cx + b0[0], cy + b0[1]); P(cx + b1[0], cy + b1[1]);
        P(cx + a0[0], cy + a0[1]); P(cx + b1[0], cy + b1[1]); P(cx + a1[0], cy + a1[1]);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const m = mesh(g, mat(color, { side: T.DoubleSide }));
    m.castShadow = false; m.receiveShadow = false;
    m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2; m.material.polygonOffsetUnits = -2;
    return m;
  }
  // curved band between two polylines (same length), e.g. a mouth arc
  function conformBand(cx, cy, outer, inner, color, eps = 0.0015, sub = 3) {
    const pos = [];
    const zAt = (x, y) => surfaceZ(x, y + 0.22) + eps;
    const zc = zAt(cx, cy);
    const P = (p) => pos.push(p[0] - cx, p[1] - cy, zAt(p[0], p[1]) - zc);
    const lerp = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    for (let i = 0; i < outer.length - 1; i++) {
      for (let k = 0; k < sub; k++) {
        const f0 = k / sub, f1 = (k + 1) / sub;
        const o0 = lerp(outer[i], outer[i + 1], f0), o1 = lerp(outer[i], outer[i + 1], f1);
        const n0 = lerp(inner[i], inner[i + 1], f0), n1 = lerp(inner[i], inner[i + 1], f1);
        P(o0); P(n0); P(n1);
        P(o0); P(n1); P(o1);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const m = mesh(g, mat(color, { side: T.DoubleSide }));
    m.castShadow = false; m.receiveShadow = false;
    m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2; m.material.polygonOffsetUnits = -2;
    return m;
  }
  function ellipsePts(rx, ry, n = 24, rot = 0, ox = 0, oy = 0) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
      out.push([ox + x * Math.cos(rot) - y * Math.sin(rot), oy + x * Math.sin(rot) + y * Math.cos(rot)]);
    }
    return out;
  }
  const eyes = [];
  const eyeBaseY = 0.085;
  for (const s of [-1, 1]) {
    const ex = s * 0.056;
    const pivot = grp(head, ex, eyeBaseY, surfaceZ(ex, eyeBaseY + 0.22) + 0.0012);
    pivot.add(conformPatch(ex, eyeBaseY, ellipsePts(0.026, 0.032), C.eye));
    pivot.add(conformPatch(ex, eyeBaseY, ellipsePts(0.0075, 0.008, 12, 0, -0.008, 0.011), 0xe8f5c8, 0.0022));
    eyes.push(pivot);
  }
  const brows = [];
  for (const s of [-1, 1]) {
    const bx = s * 0.06, by = 0.138;
    const b = grp(head, bx, by, surfaceZ(bx, by + 0.22) + 0.0012);
    // stern brow: slanted, inner end lower
    b.add(conformPatch(bx, by, ellipsePts(0.05, 0.015, 24, -s * 0.42), C.brow));
    brows.push(b);
  }
  {
    // stern frown: arc whose ends dip lower than the middle
    const my = 0.028;
    const outer = [], inner = [];
    const N = 14, R = 0.026, w = 0.0055;
    const a0 = Math.PI * 0.12, a1 = Math.PI * 0.88;
    for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N; outer.push([Math.cos(a) * (R + w), Math.sin(a) * (R + w) + R]); }
    for (let i = N; i >= 0; i--) { const a = a0 + (a1 - a0) * i / N; inner.push([Math.cos(a) * (R - w), Math.sin(a) * (R - w) + R]); }
    const m = conformBand(0, my, outer, inner, C.mouth);
    m.position.set(0, my, surfaceZ(0, my + 0.22) + 0.0012);
    head.add(m);
  }

  // ---------- leafy crown ----------
  const leafJoints = [];
  function leafJoint(parent, x, y, z, opts = {}) {
    const j = grp(parent, x, y, z);
    leafJoints.push({ node: j, amp: opts.amp ?? 0.06, phase: opts.phase ?? 0,
      freq: opts.freq ?? 2.2, x: 0, v: 0, stiff: opts.stiff ?? 55, damp: opts.damp ?? 6.5, saved: false, rx: 0, rz: 0 });
    return j;
  }
  function addLeaf(joint, o, color, rot = [0, 0, 0], pos = [0, 0, 0], withVein = true) {
    const l = mesh(leafGeo(o), color);
    l.rotation.set(rot[0], rot[1], rot[2]);
    l.position.set(pos[0], pos[1], pos[2]);
    joint.add(l);
    outline(l, 0.007);
    if (withVein) {
      const v = mesh(new T.CapsuleGeometry(0.004, (o.len ?? 0.2) * 0.5, 3, 6), o.vein ?? C.leafLight);
      v.position.set(0, (o.len ?? 0.2) * 0.45, 0.007);
      l.add(v);
    }
    return l;
  }

  // crown sits on top of the stalk; leaf bases start inside the stalk top so nothing floats
  const crown = grp(head, 0, 0.19, -0.01);

  // inner dome of leaves to fill gaps (solid leafy mass, no holes)
  {
    const dome = mesh(new T.SphereGeometry(0.15, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), C.leafDark);
    dome.scale.set(1.05, 1.15, 0.95);
    dome.position.set(0, 0.0, -0.01);
    crown.add(dome);
  }

  // back leaves: fan, bases inside the crown
  const backDefs = [
    { a: 0.0, tilt: -0.28, len: 0.32, wid: 0.15, c: C.leaf },
    { a: 0.6, tilt: -0.34, len: 0.31, wid: 0.145, c: C.leafLight },
    { a: -0.6, tilt: -0.34, len: 0.31, wid: 0.145, c: C.leaf },
    { a: 1.2, tilt: -0.42, len: 0.29, wid: 0.14, c: C.leaf },
    { a: -1.2, tilt: -0.42, len: 0.29, wid: 0.14, c: C.leafLight },
    { a: 1.85, tilt: -0.55, len: 0.25, wid: 0.13, c: C.leafDark },
    { a: -1.85, tilt: -0.55, len: 0.25, wid: 0.13, c: C.leafDark },
  ];
  backDefs.forEach((d, i) => {
    const j = leafJoint(crown, Math.sin(d.a) * 0.05, -0.03, -0.04 - Math.cos(d.a) * 0.03, { amp: 0.045, phase: i * 1.3, freq: 2.0 });
    j.rotation.set(d.tilt, d.a, 0);
    addLeaf(j, { len: d.len, wid: d.wid, cup: 0.4, ruffle: 0.016, ruffleFreq: 3.2, phase: i, bend: 0.3, wide: 0.5, vein: d.c === C.leafLight ? C.leaf : C.leafLight }, d.c);
  });
  // side leaves wrapping beside the head, kept above the brow line
  for (const s of [-1, 1]) {
    const j = leafJoint(crown, s * 0.11, -0.05, -0.01, { amp: 0.06, phase: s * 2.1, freq: 2.4 });
    j.rotation.set(-0.1, s * 1.5, s * -0.3);
    addLeaf(j, { len: 0.26, wid: 0.12, cup: 0.5, ruffle: 0.018, ruffleFreq: 3.5, phase: s, bend: 0.45 }, s > 0 ? C.leafLight : C.leaf);
    const j2 = leafJoint(crown, s * 0.12, -0.06, 0.05, { amp: 0.06, phase: s * 0.7 + 1, freq: 2.6 });
    j2.rotation.set(0.05, s * 1.15, s * -0.45);
    addLeaf(j2, { len: 0.2, wid: 0.08, cup: 0.55, ruffle: 0.013, ruffleFreq: 3, phase: 2 + s, bend: 0.5 }, C.leaf);
  }
  // top leaves folding over the crown (backward enough not to cover the face)
  {
    const j = leafJoint(crown, 0.04, 0.0, -0.03, { amp: 0.045, phase: 0.4, freq: 1.9 });
    j.rotation.set(0.35, 0.3, 0.15);
    addLeaf(j, { len: 0.27, wid: 0.13, cup: 0.55, ruffle: 0.015, ruffleFreq: 3, bend: 0.7 }, C.leafLight);
    const j2 = leafJoint(crown, 0.0, 0.0, -0.02, { amp: 0.045, phase: 2.4, freq: 2.1 });
    j2.rotation.set(0.3, -0.25, -0.1);
    addLeaf(j2, { len: 0.25, wid: 0.12, cup: 0.55, ruffle: 0.014, ruffleFreq: 3.4, bend: 0.7 }, C.leaf);
  }

  // spiral curl: rolled leaf on upper-left front of the crown, sitting on the leaf mass
  const curlJoint = leafJoint(head, -0.072, 0.30, 0.105, { amp: 0.045, phase: 1.1, freq: 2.3 });
  {
    const disk = mesh(new T.SphereGeometry(0.09, 28, 18), C.leafLight);
    disk.scale.set(1, 1, 0.42); disk.position.z = -0.01;
    curlJoint.add(disk); outline(disk, 0.008);
    const pts = [];
    const turns = 1.6, N = 80;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const th = u * turns * Math.PI * 2 + Math.PI * 0.6;
      const r = 0.006 + 0.072 * u;
      pts.push(new T.Vector3(Math.cos(th) * r, Math.sin(th) * r, 0.026));
    }
    const curve = new T.CatmullRomCurve3(pts);
    const tube = mesh(new T.TubeGeometry(curve, 100, 0.0075, 7, false), C.leafDeep);
    curlJoint.add(tube);
    curlJoint.rotation.set(-0.2, -0.2, 0.15);
  }

  // ---------- arms ----------
  // shoulder joints embedded in the torso so arms are never detached
  function makeArm(side) {
    const shoulder = grp(chest, side * 0.15, 0.06, 0.0);
    const ball = mesh(new T.SphereGeometry(0.05, 16, 12), C.stalk);
    shoulder.add(ball);
    const upper = grp(shoulder);
    const um = mesh(new T.CapsuleGeometry(0.04, 0.06, 4, 12), C.stalk);
    um.position.y = -0.045; upper.add(um); outline(um, 0.006);
    const pad = leafJoint(upper, side * 0.012, 0.01, -0.02, { amp: 0.08, phase: side * 1.3, freq: 2.8 });
    for (let k = 0; k < 3; k++) {
      const lf = mesh(leafGeo({ len: 0.07, wid: 0.03, ruffle: 0.006, bend: 0.4, cup: 0.5 }), k === 1 ? C.leafLight : C.leaf);
      lf.rotation.set(-2.5 + k * 0.1, (k - 1) * 0.7, side * 0.5);
      lf.position.set(side * 0.012, 0.015, -0.005);
      pad.add(lf); outline(lf, 0.004);
    }
    const fore = grp(upper, 0, -0.095, 0);
    const elbow = mesh(new T.SphereGeometry(0.037, 14, 10), C.stalk);
    fore.add(elbow);
    const fm = mesh(new T.CapsuleGeometry(0.036, 0.05, 4, 12), C.stalk);
    fm.position.y = -0.04; fore.add(fm); outline(fm, 0.006);
    const hand = grp(fore, 0, -0.09, 0);
    return { shoulder, upper, fore, hand, pad };
  }
  const armR = makeArm(-1);
  const armL = makeArm(1);

  // left fist with leafy cuff
  {
    const fist = mesh(new T.SphereGeometry(0.056, 20, 16), C.stalk);
    fist.scale.set(1, 0.95, 1); armL.hand.add(fist); outline(fist, 0.007);
    const thumb = mesh(new T.SphereGeometry(0.021, 12, 10), C.stalkShade);
    thumb.position.set(-0.036, 0.012, 0.03); armL.hand.add(thumb);
    const cuff = leafJoint(armL.hand, 0, 0.04, -0.02, { amp: 0.09, phase: 4, freq: 3 });
    for (let k = 0; k < 4; k++) {
      const lf = mesh(leafGeo({ len: 0.065, wid: 0.028, ruffle: 0.006, bend: 0.5, cup: 0.5 }), k % 2 ? C.leafLight : C.leaf);
      lf.rotation.set(-0.1, (k - 1.5) * 0.55, 0);
      lf.position.set((k - 1.5) * 0.016, 0.0, -0.015);
      cuff.add(lf); outline(lf, 0.004);
    }
  }
  // right hand: fist wrapped around the shaft (shaft passes through its centre)
  {
    const fist = mesh(new T.SphereGeometry(0.05, 20, 16), C.stalk);
    fist.scale.set(1.05, 0.95, 1.05);
    armR.hand.add(fist); outline(fist, 0.007);
    const thumb = mesh(new T.SphereGeometry(0.02, 12, 10), C.stalkShade);
    thumb.position.set(0.02, 0.02, 0.035); armR.hand.add(thumb);
  }

  // ---------- spear (local +Y = tip direction), origin at grip centre = hand centre ----------
  const spear = grp(armR.hand, 0, 0, 0);
  const spearSpin = grp(spear); // twirl: rotates about an axis perpendicular to the shaft through the grip
  {
    const shaft = mesh(new T.CylinderGeometry(0.0135, 0.015, 0.40, 12), C.wood);
    shaft.position.y = 0.04; // butt end kept behind the grip, short enough not to reach the torso
    spearSpin.add(shaft); outline(shaft, 0.005);
    const grip = mesh(new T.CylinderGeometry(0.017, 0.017, 0.1, 12), C.woodDark);
    spearSpin.add(grip);
    const butt = mesh(new T.SphereGeometry(0.018, 10, 8), C.woodDark);
    butt.position.y = -0.16; spearSpin.add(butt);
    const tipBase = 0.24;
    const collar = mesh(new T.CylinderGeometry(0.018, 0.02, 0.03, 12), C.buckle);
    collar.position.y = tipBase - 0.005; spearSpin.add(collar);
    const blade = mesh(leafGeo({ len: 0.15, wid: 0.044, thick: 0.008, cup: 0.05, ruffle: 0, bend: 0, baseW: 0.3, wide: 0.45 }), C.metal, { metal: true });
    blade.position.y = tipBase + 0.005;
    spearSpin.add(blade); outline(blade, 0.006);
    const ridge = mesh(new T.CapsuleGeometry(0.0045, 0.1, 3, 6), C.metalDark);
    ridge.position.set(0, tipBase + 0.07, 0.007); spearSpin.add(ridge);
  }

  // ---------- guard pose ----------
  // Right arm out to the side, hand in front of the right shoulder area, spear diagonal:
  // tip pointing down-forward-left? Reference: tip lower left, shaft rising to the right behind the shoulder.
  const guard = {
    armRUpper: new T.Euler(-0.75, 0, -1.55),
    armRFore: new T.Euler(-0.55, 0, 0.15),
    armLUpper: new T.Euler(-0.35, 0, 0.45),
    armLFore: new T.Euler(-0.95, 0, -0.25),
  };
  armR.upper.rotation.copy(guard.armRUpper);
  armR.fore.rotation.copy(guard.armRFore);
  armL.upper.rotation.copy(guard.armLUpper);
  armL.fore.rotation.copy(guard.armLFore);

  // Aim the spear in root space: tip direction for guard = down-left-forward.
  const _v = new T.Vector3(), _q = new T.Quaternion(), _pq = new T.Quaternion();
  const Y_AXIS = new T.Vector3(0, 1, 0);
  const guardDir = new T.Vector3(-0.74, -0.58, 0.34).normalize();
  const thrustDir = new T.Vector3(-0.12, -0.02, 0.99).normalize();
  const twirlAxis = new T.Vector3(0.3, 0.1, 1).normalize();
  const aimDir = new T.Vector3();
  const twirlDir = new T.Vector3();
  function aimSpear(dirWorld, spin) {
    // convert desired world dir into spear's parent (hand) space
    spear.parent.getWorldQuaternion(_pq).invert();
    _v.copy(dirWorld).applyQuaternion(_pq);
    _q.setFromUnitVectors(Y_AXIS, _v);
    spear.quaternion.copy(_q);
    if (spin) spear.rotateOnAxis(twirlAxis, spin);
  }

  // ---------- animation state ----------
  let moveT = -1;
  const MOVE_LEN = 1.5;
  let blinkNext = 1.8, blinkT = -1;
  let prevDrive = 0;

  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
  const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
  function spring(j, target, dt) {
    const a = (target - j.x) * j.stiff - j.v * j.damp;
    j.v += a * dt; j.x += j.v * dt;
  }
  function trigger() { if (moveT < 0) moveT = 0; }

  root.updateMatrixWorld(true);

  function update(t, dt) {
    dt = Math.min(dt || 0.016, 0.05);
    const breath = Math.sin(t * 2.1);
    const sway = Math.sin(t * 0.8);
    const sway2 = Math.sin(t * 0.8 + 1.2);

    let twirl = 0, lunge = 0, flutter = 0, antic = 0, spinAngle = 0, active = 0, aimBlend = 0;
    if (moveT >= 0) {
      moveT += dt;
      const u = moveT / MOVE_LEN;
      if (u >= 1) { moveT = -1; }
      else {
        active = 1;
        antic = ease(u / 0.1) * (1 - ease((u - 0.1) / 0.08));
        twirl = ease((u - 0.06) / 0.08) * (1 - ease((u - 0.40) / 0.06));
        lunge = easeOut((u - 0.42) / 0.12) * (1 - ease((u - 0.70) / 0.28));
        aimBlend = ease((u - 0.38) / 0.1) * (1 - ease((u - 0.72) / 0.26));
        flutter = Math.sin(clamp01((u - 0.38) / 0.55) * Math.PI);
        spinAngle = ease((u - 0.06) / 0.36) * Math.PI * 4;
      }
    }

    // body
    body.position.z = lunge * 0.15 - antic * 0.03;
    body.position.y = Math.abs(breath) * 0.004 + lunge * 0.02; // keeps the feet on the ground during the forward lean
    hips.position.x = sway * 0.012 * (1 - lunge);
    hips.rotation.z = sway * 0.035 * (1 - lunge);
    hips.rotation.y = sway2 * 0.04 * (1 - active) - lunge * 0.25;
    spine.rotation.x = lunge * 0.22 - antic * 0.08;
    spine.rotation.z = -sway * 0.02;

    const bs = 1 + breath * 0.025 + lunge * 0.015;
    chest.scale.set(bs, 1 + breath * 0.012, bs);
    chest.rotation.x = -breath * 0.02;

    legs[0].rotation.x = -lunge * 0.5 + sway * 0.02;
    legs[1].rotation.x = lunge * 0.4 - sway * 0.02;
    legs[0].rotation.z = 0.05 + lunge * 0.1; legs[1].rotation.z = -0.05 - lunge * 0.1;
    feet[0].rotation.x = -legs[0].rotation.x * 0.6; feet[1].rotation.x = -legs[1].rotation.x * 0.6;

    // head
    head.rotation.x = -breath * 0.025 - lunge * 0.08 + Math.sin(t * 1.05) * 0.015;
    head.rotation.z = sway * 0.03 + twirl * 0.06;
    head.rotation.y = Math.sin(t * 0.45) * 0.05 * (1 - active) + lunge * 0.22;
    head.position.y = breath * 0.004;

    // blinks
    if (blinkT < 0 && t > blinkNext) blinkT = 0;
    let eyeOpen = 1;
    if (blinkT >= 0) {
      blinkT += dt;
      const p = blinkT / 0.15;
      if (p >= 1) { blinkT = -1; blinkNext = t + 2.2 + (Math.sin(t * 12.9898) * 0.5 + 0.5) * 2.5; }
      else eyeOpen = Math.abs(p * 2 - 1) * 0.9 + 0.1;
    }
    if (lunge > 0.3) eyeOpen = Math.min(eyeOpen, 0.78);
    for (let i = 0; i < 2; i++) { eyes[i].scale.y = eyeOpen; brows[i].position.y = 0.138 - lunge * 0.007; }

    // right arm + spear
    armR.upper.rotation.set(
      guard.armRUpper.x + breath * 0.02 - twirl * 0.2 - antic * 0.1 - lunge * 0.55,
      guard.armRUpper.y + twirl * 0.3 - lunge * 0.2,
      guard.armRUpper.z + Math.sin(t * 1.3) * 0.03 + twirl * 0.15 + lunge * 1.0);
    armR.fore.rotation.set(
      guard.armRFore.x + Math.sin(t * 1.1) * 0.03 - lunge * 0.0,
      0,
      guard.armRFore.z);
    armR.hand.rotation.x = Math.sin(t * 1.1 + 0.5) * 0.03;

    // left fist
    armL.upper.rotation.set(
      guard.armLUpper.x + breath * 0.03 - lunge * 0.5,
      0,
      guard.armLUpper.z + Math.sin(t * 1.3 + 1) * 0.04 + lunge * 0.2);
    armL.fore.rotation.set(guard.armLFore.x - lunge * 0.3 + Math.sin(t * 1.3) * 0.03, 0, guard.armLFore.z);
    armL.hand.rotation.z = Math.sin(t * 1.7) * 0.05;

    // spear aim (needs current world transforms of the hand)
    root.updateMatrixWorld(true);
    aimDir.copy(guardDir).lerp(thrustDir, aimBlend).normalize();
    if (twirl > 0) {
      // twirl in a plane in front of the body: tip circles, never swings up into the leaves or back through the torso
      twirlDir.set(-0.62 + 0.30 * Math.cos(spinAngle), 0.02 + 0.42 * Math.sin(spinAngle), 0.55).normalize();
      aimDir.lerp(twirlDir, twirl).normalize();
    }
    // slide the spear forward through the grip during the move so the butt stays in front of the body
    spearSpin.position.y = 0.08 * Math.max(twirl, aimBlend); // stays within the rear length (0.32)
    // gentle idle shift of the guard
    if (aimBlend < 1) {
      aimDir.x += Math.sin(t * 0.9) * 0.04 * (1 - aimBlend);
      aimDir.y += Math.sin(t * 1.1 + 1) * 0.035 * (1 - aimBlend);
      aimDir.normalize();
    }
    aimSpear(aimDir, 0);

    // secondary motion
    const drive = hips.rotation.y + head.rotation.y + body.position.z * 2;
    const driveAcc = (drive - prevDrive) / Math.max(dt, 1e-3);
    prevDrive = drive;
    for (let i = 0; i < leafJoints.length; i++) {
      const j = leafJoints[i];
      if (!j.saved) { j.rx = j.node.rotation.x; j.rz = j.node.rotation.z; j.saved = true; }
      const rustle = Math.sin(t * j.freq + j.phase) * j.amp + Math.sin(t * j.freq * 1.9 + j.phase * 2) * j.amp * 0.35;
      const target = rustle - driveAcc * 0.015 + flutter * Math.sin(t * 22 + j.phase) * 0.15 + lunge * 0.08 * Math.sin(j.phase);
      spring(j, target, dt);
      j.node.rotation.x = j.rx + j.x;
      j.node.rotation.z = j.rz + j.x * 0.6 * Math.cos(j.phase);
    }
    if (!sashTail.userData.s) sashTail.userData.s = { x: 0, v: 0, stiff: 40, damp: 6 };
    const ss = sashTail.userData.s;
    spring(ss, Math.sin(t * 1.6) * 0.08 - lunge * 0.5 - driveAcc * 0.03, dt);
    sashTail.rotation.x = ss.x;
    sashTail.rotation.z = Math.sin(t * 1.2) * 0.05;
  }

  let tris = 0;
  root.traverse(o => { if (o.isMesh && o.material && o.material.side !== T.BackSide) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });

  return { group: root, update, trigger, name: "Bok Choy Spearman", accent: "#7cc63a", triangles: tris };
}
