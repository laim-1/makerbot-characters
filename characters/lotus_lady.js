// Lotus Lady — hand-built procedural 3D (v2). No textures, geometry + ctx.mat only.
export default function create(ctx) {
  const THREE = ctx.THREE;
  const mat = ctx.mat;
  const outline = ctx.outline || (() => {});
  const D = Math.PI / 180;

  const C = {
    budCore: '#f39bb1', budPink: '#f28cab', budLight: '#f8b2c3', budPale: '#fcd2da', budDeep: '#e6789b',
    budRed: '#ea3f5b', budRedDeep: '#d12f4d', budRedLight: '#f0556c',
    face: '#fdf0e3', gold: '#f6c93c', goldDeep: '#cf9818',
    eyeOrange: '#f8a51a', eyeDeep: '#e06a08', eyeGold: '#ffc94a', lash: '#2b1420',
    lidPink: '#ef78b8', lidPurple: '#c955a6', brow: '#9c2a64', lips: '#8c1440', blush: '#f9a9b8',
    robePink: '#e64d8e', robeRed: '#c8284e', teal: '#35cfa8',
    white: '#f6f1ea', glove: '#f3c63c',
    fanA: '#c9ef88', fanB: '#b2e474', fanRib: '#93cf5a', fanHandle: '#8fc856',
    blade: '#4ea63b', bladeEdge: '#a6e068',
  };
  const M = {};
  const m = (k, o) => (o ? mat(C[k], o) : (M[k] ||= mat(C[k])));
  const DS = { side: THREE.DoubleSide };
  const group = new THREE.Group();

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  function mesh(geo, material, parent, o = {}) {
    const me = new THREE.Mesh(geo, material);
    if (o.p) me.position.set(...o.p);
    if (o.r) me.rotation.set(...o.r);
    if (o.s) me.scale.set(...o.s);
    me.castShadow = true; me.receiveShadow = true;
    parent.add(me);
    if (o.ol) outline(me, typeof o.ol === 'number' ? o.ol : 0.01);
    return me;
  }
  function joint(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
  const sph = (r, w = 24, h = 18) => new THREE.SphereGeometry(r, w, h);
  function tube(points, r, seg = 24, radial = 6) {
    const c = new THREE.CatmullRomCurve3(points.map(p => V(...p)));
    return new THREE.TubeGeometry(c, seg, r, radial, false);
  }
  // capsule-like limb between two points (in parent space)
  function limb(parent, a, b, r, material, ol) {
    const A = V(...a), B = V(...b);
    const len = A.distanceTo(B);
    const g = new THREE.CapsuleGeometry(r, len, 4, 14);
    const me = mesh(g, material, parent, { ol });
    me.position.copy(A).add(B).multiplyScalar(0.5);
    me.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize());
    return me;
  }
  function geoFrom(pos, idx) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // ================= RIG =================
  const root = joint(group, 0, 0, 0);
  const hips = joint(root, 0, 0.25, 0);
  const spine = joint(hips, 0, 0.04, 0);
  const chest = joint(spine, 0, 0.08, 0);
  const neck = joint(chest, 0, 0.07, 0);
  const head = joint(neck, 0, 0.02, 0);   // head origin world y ≈ 0.46

  // ---------- robe ----------
  const prof = [
    [0.001, 0.012], [0.15, 0.012], [0.19, 0.02], [0.195, 0.04], [0.185, 0.07],
    [0.162, 0.12], [0.138, 0.18], [0.118, 0.24], [0.106, 0.29], [0.1, 0.33], [0.001, 0.34],
  ].map(p => new THREE.Vector2(p[0], p[1]));
  mesh(new THREE.LatheGeometry(prof, 40), m('robePink'), hips, { p: [0, -0.25, 0], s: [1, 1, 0.88], ol: 0.01 });
  mesh(new THREE.TorusGeometry(0.186, 0.011, 8, 44), m('gold'), hips, { p: [0, -0.226, 0], r: [Math.PI / 2, 0, 0], s: [1.02, 0.9, 1] });
  function shellPanel(thetaStart, thetaLen, scale, color) {
    const g = new THREE.LatheGeometry(prof.slice(0, 10), 12, thetaStart, thetaLen);
    return mesh(g, m(color), hips, { p: [0, -0.25, 0], s: scale });
  }
  shellPanel(-0.62, 0.62, [1.035, 1.0, 0.915], 'teal');
  shellPanel(0.0, 0.42, [1.045, 0.985, 0.925], 'white');
  shellPanel(1.7, 1.0, [1.02, 1, 0.9], 'robeRed');
  shellPanel(-2.7, 1.0, [1.02, 1, 0.9], 'robeRed');
  function trimLine(theta) {
    const pts = [];
    for (let i = 1; i < prof.length - 1; i++) {
      const rr = prof[i].x * 1.045, y = prof[i].y - 0.25;
      pts.push([Math.sin(theta) * rr, y + 0.005, Math.cos(theta) * rr * 0.9]);
    }
    return mesh(tube(pts, 0.007, 16, 5), m('gold'), hips);
  }
  trimLine(-0.64); trimLine(0.02); trimLine(0.44);

  // torso + neck (connected)
  mesh(sph(0.112, 24, 18), m('robePink'), chest, { p: [0, -0.015, 0], s: [1.0, 0.95, 0.86], ol: 0.01 });
  mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.09, 16), m('face'), neck, { p: [0, 0.005, 0] });
  const sash = mesh(tube([[-0.1, -0.1, 0.07], [-0.05, -0.03, 0.098], [0.02, 0.035, 0.093], [0.085, 0.075, 0.06]], 0.026, 20, 8), m('robeRed'), chest);
  sash.scale.set(1, 1, 0.6);
  mesh(new THREE.TorusGeometry(0.066, 0.011, 8, 24), m('gold'), chest, { p: [0, 0.07, 0.0], r: [Math.PI / 2, 0, 0], s: [1, 0.85, 1] });
  mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.012, 18), m('gold'), hips, { p: [0.098, 0.03, 0.068], r: [Math.PI / 2 - 0.2, 0.5, 0] });
  mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.012, 18), m('gold'), chest, { p: [-0.082, -0.065, 0.064], r: [Math.PI / 2, 0, -0.6] });

  // ---------- arms ----------
  // Built from shoulder/elbow/hand positions in chest space so limbs are continuous and connected.
  // Fan hand: viewer's left (-X). Blade hand: viewer's right (+X).
  function buildArm(side, E, Hh) {
    const S = V(side * 0.088, 0.035, 0.0);
    const sh = joint(chest, S.x, S.y, S.z);
    mesh(sph(0.052, 16, 12), m('robePink'), sh, { s: [1, 0.95, 0.95] });
    const ua = joint(sh, 0, 0, 0);
    limb(ua, [0, 0, 0], [E.x - S.x, E.y - S.y, E.z - S.z], 0.037, m('robePink'));
    const fa = joint(ua, E.x - S.x, E.y - S.y, E.z - S.z);
    mesh(sph(0.04, 14, 10), m('robePink'), fa);
    limb(fa, [0, 0, 0], [Hh.x - E.x, Hh.y - E.y, Hh.z - E.z], 0.04, m('robePink'));
    // gold cuff near wrist
    const cuff = mesh(new THREE.TorusGeometry(0.041, 0.008, 6, 16), m('gold'), fa);
    const dir = Hh.clone().sub(E).normalize();
    cuff.position.copy(Hh).sub(E).addScaledVector(dir, -0.028);
    cuff.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
    const hand = joint(fa, Hh.x - E.x, Hh.y - E.y, Hh.z - E.z);
    return { sh, ua, fa, hand, S, E, H: Hh };
  }
  const armF = buildArm(-1, V(-0.15, -0.075, 0.035), V(-0.105, -0.005, 0.135));
  const armB = buildArm(1, V(0.15, -0.08, 0.02), V(0.112, -0.035, 0.12));

  // hands: palm + curled fingers wrapping the prop
  function makeHand(arm, mirror) {
    const h = arm.hand;
    mesh(sph(0.04, 18, 14), m('glove'), h, { s: [1, 0.95, 0.95], ol: 0.006 });
    // fingers curled over the front of the grip (short, no loops)
    const f = joint(h, 0, 0, 0);
    for (let i = 0; i < 3; i++) {
      const y = 0.02 - i * 0.017;
      mesh(sph(0.012, 10, 8), m('glove'), f, { p: [0, y, 0.035], s: [1.5, 0.75, 0.8] });
    }
    // thumb
    mesh(new THREE.CapsuleGeometry(0.011, 0.024, 3, 8), m('glove'), f, { p: [mirror * 0.026, 0.022, 0.02], r: [0.6, 0, mirror * 0.6] });
    return h;
  }
  makeHand(armF, -1);
  makeHand(armB, 1);

  // ---------- fan (held in armF hand) ----------
  const fan = joint(armF.hand, 0.0, 0.0, 0.03);
  const fanBlades = [];
  {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const pivot = joint(fan, 0, 0, (i - (n - 1) / 2) * 0.0018);
      // fan leaf: rounded petal shape
      const blade = mesh(fanLeafGeo(0.2, 0.064), m(i % 2 ? 'fanB' : 'fanA'), pivot, { p: [0, 0.0, 0] });
      if (i === 0 || i === n - 1) outline(blade, 0.005);
      mesh(new THREE.BoxGeometry(0.0035, 0.17, 0.0025), m('fanRib'), pivot, { p: [0, 0.1, 0.0042] });
      fanBlades.push(pivot);
    }
    mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.06, 10), m('fanHandle'), fan, { p: [0, -0.005, 0] });
    mesh(sph(0.017, 12, 8), m('gold'), fan, { p: [0, 0.0, 0.012] });
  }
  function fanLeafGeo(L, W) {
    // rounded-tip leaf
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(-W * 0.55, L * 0.35, -W * 0.5, L * 0.78);
    s.quadraticCurveTo(-W * 0.45, L * 1.02, 0, L);
    s.quadraticCurveTo(W * 0.45, L * 1.02, W * 0.5, L * 0.78);
    s.quadraticCurveTo(W * 0.55, L * 0.35, 0, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: false, curveSegments: 8 });
    g.translate(0, 0, -0.0025);
    return g;
  }

  // ---------- blade (held in armB hand) ----------
  // short straight hilt through the fist; curved leaf rises up and outward beside the head
  const blade = joint(armB.hand, 0, 0, 0);
  const bladeSway = joint(blade, 0, 0, 0);
  const bladeLeaf = joint(bladeSway, 0, 0, 0);
  {
    bladeLeaf.rotation.set(0, 1.0, -1.0); // tilt outward (+X) and turn so the face is visible from front and side
    mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.11, 10), m('goldDeep'), bladeLeaf, { p: [0, -0.03, 0] });
    mesh(sph(0.017, 10, 8), m('gold'), bladeLeaf, { p: [0, -0.088, 0] });
    mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.01, 14), m('gold'), bladeLeaf, { p: [0, 0.024, 0] });
    const s = new THREE.Shape();
    s.moveTo(-0.026, 0.028);
    s.quadraticCurveTo(0.0, 0.12, 0.05, 0.24);
    s.quadraticCurveTo(0.11, 0.37, 0.13, 0.52);
    s.quadraticCurveTo(0.06, 0.42, 0.005, 0.32);
    s.quadraticCurveTo(-0.045, 0.18, -0.04, 0.04);
    s.quadraticCurveTo(-0.034, 0.028, -0.026, 0.028);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2, curveSegments: 16 });
    g.translate(0, 0, -0.009);
    mesh(g, m('blade'), bladeLeaf, { ol: 0.007 });
    mesh(tube([[-0.034, 0.07, 0.01], [-0.03, 0.19, 0.01], [0.0, 0.33, 0.01], [0.08, 0.46, 0.01]], 0.005, 20, 5), m('bladeEdge'), bladeLeaf);
  }

  // ---------- head: lotus bud ----------
  const HX = 0.205, HY = 0.225, HZ = 0.195;
  const HC = 0.215;   // head center in head-local y
  mesh(sph(1, 36, 26), m('budCore'), head, { p: [0, HC, 0], s: [HX, HY, HZ], ol: 0.01 });

  function ellip(th, ph, r) {
    return V(Math.sin(th) * Math.sin(ph) * HX * r, Math.cos(th) * HY * r, Math.sin(th) * Math.cos(ph) * HZ * r);
  }

  // Petal shell lying on the bud surface. Base at th0, tip at th1 (th from top).
  // Built in head space, then re-based to a pivot at the petal base so it can spring outward.
  const petals = [];
  function budPetal(o) {
    const nu = 12, nv = 8;
    const ph = o.ph, hw = o.hw * D;
    const th0 = o.th0 * D, th1 = o.th1 * D;
    const off = o.off ?? 0.012, T = o.T ?? 0.014;
    const tipRound = o.tipRound ?? 0.55, baseW = o.baseW ?? 0.45;
    const lift = o.lift ?? 0.0; // extra outward lift toward tip
    const base = ellip(th0, ph, 1 + off / HX);
    const pos = [], idx = [];
    const ring = (nu + 1) * (nv + 1);
    const outer = [], inner = [];
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const th = th0 + (th1 - th0) * u;
      let wp = Math.pow(Math.sin(Math.PI * Math.pow(Math.min(u, 0.999), 0.8)), tipRound);
      wp = baseW + (1 - baseW) * wp;
      if (o.pointTip && u > 0.6) wp *= 1 - 0.8 * Math.pow((u - 0.6) / 0.4, 1.5);
      const lobe = o.lobe ? 1 + o.lobe * Math.cos(u * Math.PI * 2) * 0 : 1;
      for (let j = 0; j <= nv; j++) {
        const v = (j / nv) * 2 - 1;
        const p = ph + v * hw * wp * lobe;
        const ridge = 1 + (o.ridge ?? 0.0) * (1 - v * v) * Math.sin(Math.PI * u);
        const rOut = 1.0 + (off + T * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.1))) * (1 - 0.5 * v * v)) / HX * ridge + lift * u * u / HX;
        const rIn = 1.0 + (off - 0.006) / HX;
        const a = ellip(th, p, rOut), b = ellip(th, p, rIn);
        outer.push(a.x - base.x, a.y - base.y, a.z - base.z);
        inner.push(b.x - base.x, b.y - base.y, b.z - base.z);
      }
    }
    pos.push(...outer, ...inner);
    const id = (s, i, j) => s * ring + i * (nv + 1) + j;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = id(0, i, j), b = id(0, i + 1, j), c = id(0, i + 1, j + 1), d = id(0, i, j + 1);
      idx.push(a, b, c, a, c, d);
      const a2 = id(1, i, j), b2 = id(1, i + 1, j), c2 = id(1, i + 1, j + 1), d2 = id(1, i, j + 1);
      idx.push(a2, c2, b2, a2, d2, c2);
    }
    const stitch = (p0, p1, q0, q1) => { idx.push(p0, q0, q1, p0, q1, p1); };
    for (let i = 0; i < nu; i++) {
      stitch(id(0, i, 0), id(0, i + 1, 0), id(1, i, 0), id(1, i + 1, 0));
      stitch(id(1, i, nv), id(1, i + 1, nv), id(0, i, nv), id(0, i + 1, nv));
    }
    for (let j = 0; j < nv; j++) {
      stitch(id(1, 0, j), id(1, 0, j + 1), id(0, 0, j), id(0, 0, j + 1));
      stitch(id(0, nu, j), id(0, nu, j + 1), id(1, nu, j), id(1, nu, j + 1));
    }
    if (th1 < th0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
    const g = geoFrom(pos, idx);
    // orient pivot so that local +X axis? Use hinge axis: horizontal tangent perpendicular to meridian.
    const pivot = joint(head, base.x, HC + base.y, base.z);
    const radial = base.clone().normalize();
    const meridian = V(Math.cos(th0) * Math.sin(ph), -Math.sin(th0), Math.cos(th0) * Math.cos(ph)).normalize();
    const hinge = meridian.clone().cross(radial).normalize();
    const basis = new THREE.Matrix4().makeBasis(hinge, meridian, radial);
    pivot.quaternion.setFromRotationMatrix(basis);
    // geometry is in head space; convert into pivot local space
    const inv = new THREE.Matrix4().makeRotationFromQuaternion(pivot.quaternion).invert();
    g.applyMatrix4(inv);
    const me = mesh(g, m(o.color), pivot, { ol: 0 });
    petals.push({ pivot, phase: o.phase ?? 0, amp: o.amp ?? 1, x: 0, v: 0, fx: o.flare ?? 1, sign: o.springSign ?? 1 });
    return pivot;
  }

  // petals wrap tightly on the bud: small offsets, thin shells, tips rounded
  for (let i = 0; i < 7; i++) {
    const ph = (180 + (i - 3) * 34) * D;
    budPetal({ ph, th0: 66, th1: 160, hw: 24, color: i % 2 ? 'budPink' : 'budPink', off: 0.003, T: 0.009, phase: i * 0.8, baseW: 0.5 });
  }
  // side petals framing the face
  budPetal({ ph: 112 * D, th0: 66, th1: 152, hw: 24, color: 'budPink', off: 0.005, T: 0.006, phase: 1.1, baseW: 0.45 });
  budPetal({ ph: -112 * D, th0: 66, th1: 152, hw: 24, color: 'budPink', off: 0.005, T: 0.006, phase: 2.3, baseW: 0.45 });
      budPetal({ ph: 146 * D, th0: 66, th1: 158, hw: 23, color: 'budPink', off: 0.006, T: 0.008, phase: 1.7 });
  budPetal({ ph: -146 * D, th0: 66, th1: 158, hw: 23, color: 'budPink', off: 0.006, T: 0.008, phase: 2.7 });

  // crown: red petals from under the tiara up over the top
  for (let i = 0; i < 6; i++) {
    const ph = (i * 60 + 30) * D;
    budPetal({ ph, th0: 55, th1: 4, hw: 44, color: i % 2 ? 'budRed' : 'budRedDeep', off: 0.006, T: 0.014, phase: i * 1.1, flare: 1.3, baseW: 0.8, tipRound: 0.45, ridge: 0.25 });
  }
  for (let i = 0; i < 5; i++) {
    const ph = (i * 72 + 36) * D;
    budPetal({ ph, th0: 46, th1: 2, hw: 24, color: i % 2 ? 'budRedLight' : 'budRed', off: 0.016, T: 0.016, phase: i * 1.3, flare: 1.1, baseW: 0.45, tipRound: 0.4, ridge: 0.5 });
  }

  // tiara: torus hugging the head surface, sitting above the brow
  const tiara = joint(head, 0, HC, 0);
  {
    const thB = 60.5 * D;
    const y = Math.cos(thB) * HY;
    const s = Math.sin(thB);
    // tube radius; centreline just outside the petal layer
    const tr = 0.013;
    const rx = s * HX + 0.012, rz = s * HZ + 0.012;
    const band = mesh(new THREE.TorusGeometry(1, tr, 10, 64), m('gold'), tiara, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
    band.scale.set(rx, rz, 1.15);
    // diamond gem, flattened against the band
    mesh(new THREE.OctahedronGeometry(0.03, 0), m('gold'), tiara, { p: [0, y, rz + tr * 0.6], s: [0.75, 1.25, 0.3], ol: 0.004 });
  }

  // ---------- face ----------
  const RF = 0.142;
  const faceG = joint(head, 0, HC - 0.04, HZ - RF * 0.55 + 0.004);
  mesh(sph(RF, 36, 26), m('face'), faceG, { s: [1.0, 1.0, 0.55] });
  const FZ = 0.55;
  function surfZ(x, y, off) {
    const q = 1 - (x * x + y * y) / (RF * RF);
    return RF * FZ * Math.sqrt(Math.max(0.0, q)) + off;
  }
  function facePatch(cx, cy, w, top, bot, off, nu = 14, nv = 4) {
    const pos = [], idx = [];
    for (let i = 0; i <= nu; i++) {
      const u = (i / nu) * 2 - 1;
      const x = cx + u * w * 0.5;
      const yt = cy + top(u), yb = cy + bot(u);
      for (let j = 0; j <= nv; j++) {
        const y = yb + (yt - yb) * (j / nv);
        pos.push(x, y, surfZ(x, y, off));
      }
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j, b = (i + 1) * (nv + 1) + j;
      idx.push(a, b, b + 1, a, b + 1, a + 1);
    }
    return geoFrom(pos, idx);
  }
  function faceStrip(pts, width, off) {
    const pos = [], idx = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1];
      const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const nx = -ty, ny = tx;
      const w = typeof width === 'function' ? width(i / (n - 1)) : width;
      for (const s of [-1, 1]) {
        const x = p[0] + nx * w * 0.5 * s, y = p[1] + ny * w * 0.5 * s;
        pos.push(x, y, surfZ(x, y, off));
      }
    }
    for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    return geoFrom(pos, idx);
  }

  const eyes = [];
  for (const s of [1, -1]) {
    const cx = s * 0.054, cy = -0.004;
    // eyeshadow: purple outer, pink inner
    mesh(facePatch(cx, cy + 0.004, 0.078, u => 0.05 - 0.014 * u * u, u => -0.006 + 0.004 * u * u, 0.0015), m('lidPink', DS), faceG);
    mesh(facePatch(cx + s * 0.012, cy + 0.02, 0.06, u => 0.026 - 0.012 * u * u, u => 0.0, 0.002), m('lidPurple', DS), faceG);
    // eye
    const eye = joint(faceG, 0, 0, 0);
    mesh(facePatch(cx, cy, 0.06, u => 0.012 - 0.006 * u * u, u => -0.032 + 0.022 * u * u, 0.003), m('eyeOrange', DS), eye);
    mesh(facePatch(cx, cy - 0.006, 0.034, u => -0.012, u => -0.026 + 0.012 * u * u, 0.0038), m('eyeDeep', DS), eye);
    const hx = cx - s * 0.01, hy = cy - 0.003;
    mesh(sph(0.006, 8, 6), m('white'), eye, { p: [hx, hy, surfZ(hx, hy, 0.004)], s: [1, 1, 0.25] });
    // lash line (half-lidded): thick dark line, dips at outer corner
    const lashPts = [];
    for (let k = 0; k <= 10; k++) {
      const u = (k / 10) * 2 - 1;
      const outer = u * s;
      lashPts.push([cx + u * 0.036, cy + 0.012 - 0.003 * u * u - 0.007 * Math.max(0, outer) + 0.002 * Math.max(0, -outer)]);
    }
    mesh(faceStrip(lashPts, f => 0.0085 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * f)) + 0.003, 0.0045), m('lash', DS), faceG);
    // blink lid
    const blink = joint(faceG, cx, cy + 0.014, 0);
    mesh(facePatch(0, -0.014, 0.068, u => 0.016, u => -0.038 + 0.012 * u * u, 0.0055), m('face', DS), blink);
    blink.scale.y = 0.0001;
    eyes.push({ blink });
    // brow: arch, outer end lower
    const browPts = [];
    for (let k = 0; k <= 8; k++) {
      const u = (k / 8) * 2 - 1;
      browPts.push([cx + u * 0.032, cy + 0.056 + 0.007 * (1 - u * u) - s * u * 0.009]);
    }
    mesh(faceStrip(browPts, f => 0.012 * Math.sin(Math.PI * (0.15 + 0.85 * f)) + 0.002, 0.0025), m('brow', DS), faceG);
    // blush
    mesh(facePatch(s * 0.088, cy - 0.042, 0.034, u => 0.008 * (1 - u * u) + 0.002, u => -0.008 * (1 - u * u) - 0.002, 0.0015), m('blush', DS), faceG);
  }
  // small smile / lips
  mesh(facePatch(0, -0.066, 0.03, u => 0.004 * (1 - u * u), u => -0.013 * (1 - u * u) - 0.001, 0.0025), m('lips', DS), faceG);

  // ================= ANIMATION =================
  const st = { move: -1, blinkT: -1, nextBlink: 2.2, dbl: false, fidgetT: -1, nextFidget: 4.5, fidgetKind: 0 };
  const MOVE_LEN = 1.5;
  const easeOut = x => 1 - Math.pow(1 - x, 3);
  const easeInOut = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const outBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const seg = (t, a, b) => clamp01((t - a) / (b - a));
  function bump(t, a, p, b) { if (t <= a || t >= b) return 0; return t < p ? easeInOut(seg(t, a, p)) : 1 - easeInOut(seg(t, p, b)); }
  const FAN_SPREAD = 2.4;

  function update(t, dt) {
    dt = Math.min(dt || 0.016, 0.05);
    let mv = -1;
    if (st.move >= 0) { st.move += dt; mv = st.move; if (st.move > MOVE_LEN + 0.6) st.move = -1; }

    // blinks
    let blinkAmt = 0;
    if (t > st.nextBlink) { st.blinkT = t; st.nextBlink = t + 2.4 + Math.abs(Math.sin(t * 12.9898)) * 2.6; st.dbl = Math.sin(t * 7.13) > 0.55; }
    if (st.blinkT >= 0) {
      const b = t - st.blinkT;
      const one = x => x < 0 ? 0 : x < 0.07 ? x / 0.07 : x < 0.16 ? 1 - (x - 0.07) / 0.09 : 0;
      blinkAmt = one(b);
      if (st.dbl) blinkAmt = Math.max(blinkAmt, one(b - 0.2));
    }
    for (let i = 0; i < eyes.length; i++) eyes[i].blink.scale.y = Math.max(0.0001, blinkAmt);

    // fidgets
    if (t > st.nextFidget) { st.fidgetT = t; st.nextFidget = t + 5 + Math.abs(Math.sin(t * 3.7)) * 4; st.fidgetKind = (st.fidgetKind + 1) % 3; }
    const fz = st.fidgetT >= 0 ? bump(t, st.fidgetT, st.fidgetT + 0.6, st.fidgetT + 1.8) : 0;

    const br = Math.sin(t * 1.9);
    const sway = Math.sin(t * 0.7);
    const sway2 = Math.sin(t * 0.7 + 1.3);

    root.position.y = br * 0.004;
    root.rotation.z = sway * 0.035;
    root.rotation.y = sway2 * 0.08;
    hips.rotation.z = -sway * 0.02;
    hips.position.x = sway * 0.006;
    chest.scale.set(1 + br * 0.025, 1 + br * 0.035, 1 + br * 0.03);
    spine.rotation.x = br * 0.012;

    head.rotation.x = Math.sin(t * 1.9 - 0.6) * 0.035 + 0.02;
    head.rotation.z = Math.sin(t * 0.7 - 0.5) * 0.05 + (st.fidgetKind === 0 ? fz * 0.12 : 0);
    head.rotation.y = Math.sin(t * 0.45) * 0.08 + (st.fidgetKind === 1 ? fz * 0.25 : 0);
    head.position.y = 0.02 + Math.sin(t * 1.9 - 0.9) * 0.004;

    // arms: subtle idle motion on top of the built pose
    armF.sh.rotation.set(0, 0, 0);
    armF.ua.rotation.set(br * 0.02, 0, -sway * 0.03);
    armF.fa.rotation.set(0, 0, 0);
    armB.sh.rotation.set(0, 0, 0);
    armB.ua.rotation.set(br * 0.02, 0, sway * 0.03);
    armB.fa.rotation.set(0, 0, 0);

    let fanWave = Math.sin(t * 2.3) * 0.1 + (st.fidgetKind === 2 ? fz * 0.3 : 0);
    fan.rotation.set(0, 0.7, -0.35 + fanWave);
    let fanOpen = 1 + Math.sin(t * 2.3 - 0.5) * 0.03;

    blade.rotation.set(0, 0, 0);
    bladeSway.rotation.set(Math.sin(t * 1.3 - 1.0) * 0.025, 0, Math.sin(t * 0.9 - 0.6) * 0.035);

    let flare = 0;
    if (mv >= 0) {
      const antic = bump(mv, 0, 0.18, 0.32);
      const sp = seg(mv, 0.22, 1.05);
      const spin = sp < 1 ? Math.PI * 2 * outBack(sp) : Math.PI * 2;
      const w = bump(mv, 0, 0.6, MOVE_LEN + 0.6);
      root.rotation.y = sway2 * 0.08 * (1 - w) + spin;
      root.position.y += -antic * 0.02 + bump(mv, 0.25, 0.55, 1.0) * 0.045;

      // fan flourish: raise arm, twirl fan
      const fl = bump(mv, 0.1, 0.55, 1.35);
      armF.ua.rotation.x += -fl * 0.5 + antic * 0.2;
      armF.ua.rotation.z += -fl * 0.45;
      armF.fa.rotation.x += -fl * 0.3;
      const twirl = seg(mv, 0.25, 1.1);
      fan.rotation.z += -fl * 0.6 + Math.sin(twirl * Math.PI * 4) * fl * 0.5;
      fan.rotation.y += Math.sin(twirl * Math.PI * 2) * fl * 0.35;
      fanOpen = 1 + fl * 0.12;

      // blade sweep
      const bs = bump(mv, 0.15, 0.6, 1.4);
      armB.ua.rotation.z += bs * 0.35 - antic * 0.15;
      armB.ua.rotation.x += -bs * 0.25;
      blade.rotation.z -= bs * 0.25;
      blade.rotation.x += -bs * 0.1;

      if (mv < 0.5) flare = easeOut(seg(mv, 0.2, 0.5));
      else { const d = mv - 0.5; flare = Math.exp(-d * 3.2) * Math.cos(d * 9.0); }
      head.rotation.x += -bump(mv, 0.2, 0.55, 1.3) * 0.12;
    }

    for (let i = 0; i < fanBlades.length; i++) {
      const n = fanBlades.length, spread = FAN_SPREAD * fanOpen;
      fanBlades[i].rotation.z = -(-spread / 2 + (spread * i) / (n - 1));
    }

    // petals spring secondary motion (hinge around local X)
    const drive = head.rotation.z * 1.0 + root.rotation.z * 0.6 + br * 0.015;
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      const flutter = Math.sin(t * 2.6 + p.phase) * 0.02 * p.amp + Math.sin(t * 4.1 + p.phase * 1.7) * 0.01;
      const target = flutter - drive * 0.4 * p.amp + flare * 0.2 * p.fx;
      p.v += ((target - p.x) * 90 - p.v * 9) * dt;
      p.x += p.v * dt;
      p.pivot.rotation.x += 0; // keep basis
      p.spring = p.x;
    }
    // apply spring as extra rotation: compose with base quaternion
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      if (!p.q0) p.q0 = p.pivot.quaternion.clone();
      _qx.setFromAxisAngle(_ax, p.spring * p.sign);
      p.pivot.quaternion.copy(p.q0).multiply(_qx);
    }
  }
  const _qx = new THREE.Quaternion();
  const _ax = new THREE.Vector3(1, 0, 0);

  function trigger() {
    if (st.move >= 0 && st.move < MOVE_LEN) return;
    st.move = 0;
  }

  update(0, 0.016);
  return { group, update, trigger, name: 'Lotus Lady', accent: '#f06aa0' };
}
