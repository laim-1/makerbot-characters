// Ginger Root — hand-built procedural cartoon character (three.js geometry only, no textures).
export default function create(ctx) {
  const THREE = ctx.THREE;
  const V3 = THREE.Vector3;

  const C = {
    skin: 0xe6b25c, skinLine: 0xc48a3c, knob: 0xefc47a, knobLine: 0xd2a257,
    band: 0xf8e88e, green: 0x66c843, greenDark: 0x3f9a36, red: 0xd8402f, swirl: 0x4fae3c,
    mouth: 0x45b23c, teeth: 0xfbf8ee, gap: 0x3b2a1c, fang: 0xf3e4b6,
    eye: 0x3a2416, white: 0xffffff,
    shorts: 0x2f8f45, belt: 0xd9622a, buckle: 0xc9a45a, buckleHole: 0x7a5a2a,
    cuff: 0x3a9a45, cuffBand: 0xd8622c, hand: 0xf0cc86,
    leg: 0x2b7a3a, legBand: 0xc9602c, foot: 0x23622f, toe: 0xd2b070,
    bottle: 0xf3cc3a, lid: 0xd3e6e8, lidTop: 0xe8f2f3, straw: 0xee8a2e, strap: 0x7a4a2c,
  };
  const M = {};
  for (const k in C) M[k] = ctx.mat(C[k]);
  M.bandD = ctx.mat(C.band, { side: THREE.DoubleSide });

  const group = new THREE.Group();
  group.name = 'ginger_root';

  // ---------- helpers ----------
  function deform(geo, fn) {
    const p = geo.attributes.position;
    const v = new V3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v, i); p.setXYZ(i, v.x, v.y, v.z); }
    geo.computeVertexNormals();
    return geo;
  }
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, y, z) {
    const f = 3.1; x *= f; y *= f; z *= f;
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
    let n = 0;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) {
      const wt = (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
      n += wt * hash(xi + a, yi + b, zi + c);
    }
    return n;
  }
  function mesh(geo, m, outlineT) {
    const me = new THREE.Mesh(geo, m);
    me.castShadow = true; me.receiveShadow = true;
    if (outlineT) ctx.outline(me, outlineT);
    return me;
  }
  const joint = (name, parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); if (parent) parent.add(g); return g; };

  function gingerSphere(r, sx, sy, sz, opts = {}) {
    const g = new THREE.SphereGeometry(1, opts.segW || 48, opts.segH || 36);
    const lump = opts.lump ?? 0.05;
    deform(g, (v) => {
      const n = v.clone().normalize();
      const k = 1 + lump * (noise(n.x + 3.7, n.y + 1.3, n.z + 9.1) - 0.5) * 2;
      v.multiplyScalar(k);
      v.x *= r * sx; v.y *= r * sy; v.z *= r * sz;
    });
    return g;
  }
  // ginger knob: chubby capsule-like lathe with growth-ring ridges and rounded tip
  function knobGeo(rBase, rMid, len, rings = 3) {
    const pts = [new THREE.Vector2(0.0001, -0.02)];
    const N = 48;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      let r;
      if (t < 0.15) r = rBase * (0.9 + 0.1 * t / 0.15);
      else r = rBase + (rMid - rBase) * ((t - 0.15) / 0.85);
      // rounded tip
      if (t > 0.7) { const u = (t - 0.7) / 0.3; r = r * Math.sqrt(Math.max(0, 1 - u * u)); }
      const ring = Math.sin(t * rings * Math.PI * 2 + 0.8);
      r *= 1 + 0.045 * Math.sign(ring) * Math.pow(Math.abs(ring), 0.4);
      pts.push(new THREE.Vector2(Math.max(0.0001, r), t * len));
    }
    pts.push(new THREE.Vector2(0.0001, len));
    return new THREE.LatheGeometry(pts, 32);
  }

  // body ellipsoid params
  const BR = 0.28, BX = 1.1, BY = 0.98, BZ = 0.95;
  const BC = new V3(0, 0.09, 0); // body center in head space
  // surface point on body ellipsoid for direction given by azimuth a (0 = front +Z) and height fraction h (y/ry)
  function surf(a, h, off = 1.0) {
    const rr = Math.sqrt(Math.max(0.001, 1 - h * h));
    return new V3(BC.x + Math.sin(a) * rr * BR * BX * off, BC.y + h * BR * BY * off, BC.z + Math.cos(a) * rr * BR * BZ * off);
  }
  function surfNormal(p) {
    return new V3((p.x - BC.x) / (BR * BX) ** 2, (p.y - BC.y) / (BR * BY) ** 2, (p.z - BC.z) / (BR * BZ) ** 2).normalize();
  }

  // Wrap meshes onto the body ellipsoid. For each mesh, its own local frame is used: local +Z must be
  // the outward direction (true for face features and for band decorations placed with +Z = surface normal).
  // The local (x, y) footprint is projected radially from the body centre onto the surface and the local z
  // (relative to zRef) becomes the offset along the surface normal.
  const _cm = new THREE.Matrix4(), _ci = new THREE.Matrix4(), _lv = new V3(), _fp = new V3();
  const _ax = new V3(), _ay = new V3(), _org = new V3(), _nn = new V3();
  function conform(me, zRef = 0, keep = 1, bias = 0) {
    head.updateMatrixWorld(true);
    const hinv = new THREE.Matrix4().copy(head.matrixWorld).invert();
    _cm.copy(hinv).multiply(me.matrixWorld);
    _ci.copy(_cm).invert();
    _org.setFromMatrixPosition(_cm);
    _ax.setFromMatrixColumn(_cm, 0); const sx = _ax.length(); _ax.normalize();
    _ay.setFromMatrixColumn(_cm, 1); const sy = _ay.length(); _ay.normalize();
    const sz = new V3().setFromMatrixColumn(_cm, 2).length();
    const rx = BR * BX, ry = BR * BY, rz = BR * BZ;
    const pos = me.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      _lv.fromBufferAttribute(pos, i);
      const d = (_lv.z * sz - zRef) * keep + bias;
      _fp.copy(_org).addScaledVector(_ax, _lv.x * sx).addScaledVector(_ay, _lv.y * sy);
      const dx = (_fp.x - BC.x) / rx, dy = (_fp.y - BC.y) / ry;
      let dz = (_fp.z - BC.z) / rz;
      if (dz < 0.05) dz = 0.05;
      const rho = Math.max(1e-6, Math.hypot(dx, dy, dz));
      const ux = dx / rho, uy = dy / rho, uz = dz / rho;
      _fp.set(BC.x + ux * rx, BC.y + uy * ry, BC.z + uz * rz);
      _nn.set(ux / rx, uy / ry, uz / rz).normalize();
      _fp.addScaledVector(_nn, d);
      _fp.applyMatrix4(_ci);
      pos.setXYZ(i, _fp.x, _fp.y, _fp.z);
    }
    pos.needsUpdate = true;
    me.geometry.computeVertexNormals();
  }
  const isOutline = (c) => c.material && c.material.isMeshBasicMaterial;

  // =====================================================================
  // RIG
  // =====================================================================
  const root = joint('root', group);
  const hips = joint('hips', root, 0, 0.27, 0);
  const spine = joint('spine', hips, 0, 0.03, 0);
  const chest = joint('chest', spine, 0, 0.08, 0);
  const head = joint('head', chest, 0, 0.06, 0);

  // ---------- body ----------
  const body = mesh(gingerSphere(BR, BX, BY, BZ, { lump: 0.05 }), M.skin, 0.012);
  body.position.copy(BC);
  head.add(body);
  // growth-ring grooves across the body (slightly diagonal like the reference)
  for (const h of [-0.62, -0.36, -0.08, 0.22, 0.5, 0.74]) {
    const rr = Math.sqrt(1 - h * h);
    const tor = new THREE.TorusGeometry(1.0, 0.0075 / (BR * rr), 6, 64);
    tor.rotateX(Math.PI / 2);
    const b = new THREE.Mesh(tor, M.skinLine);
    b.scale.set(BR * BX * rr * 1.004, 1, BR * BZ * rr * 1.004);
    b.position.set(BC.x, BC.y + h * BR * BY, BC.z);
    b.rotation.z = 0.08;
    head.add(b);
  }

  // ---------- top knob ----------
  const topKnob = joint('topKnob', head, 0.13, 0.27, -0.07);
  topKnob.rotation.z = -0.5;
  topKnob.rotation.x = -0.12;
  {
    const k = mesh(knobGeo(0.125, 0.135, 0.34, 2.5), M.knob, 0.011);
    deform(k.geometry, (v) => { const n = Math.hypot(v.x, v.z); if (n > 0.005) { const s = 1 + 0.035 * (noise(v.x * 7, v.y * 7, v.z * 7) - 0.5); v.x *= s; v.z *= s; } });
    topKnob.add(k);
    // darker ring grooves on the knob
    for (const t of [0.3, 0.58]) {
      const rr = 0.125 + (0.135 - 0.125) * t;
      const g = new THREE.Mesh(new THREE.TorusGeometry(rr * 1.0, 0.006, 6, 32), M.knobLine);
      g.rotation.x = Math.PI / 2; g.position.y = t * 0.34;
      topKnob.add(g);
    }
  }
  // side knobs
  const sideKnob = joint('sideKnob', head, 0.29, 0.13, -0.02);
  sideKnob.rotation.z = -Math.PI / 2 - 0.2;
  sideKnob.position.set(0.235, 0.11, -0.02); // base sunk into the body so it reads as a ginger bump
  sideKnob.add(mesh(knobGeo(0.06, 0.05, 0.085, 1.2), M.knob, 0.007));
  const sideKnobL = joint('sideKnobL', head, -0.28, 0.02, -0.07);
  sideKnobL.rotation.z = Math.PI / 2 + 0.35;
  sideKnobL.rotation.y = 0.5;
  sideKnobL.position.set(-0.19, 0.0, -0.07); // sunk into the body so it reads as a ginger bump, not a loose ball
  sideKnobL.add(mesh(knobGeo(0.058, 0.05, 0.075, 1.2), M.knob, 0.007));

  // ---------- headband / mask (tilted band frame: high on character's left, low on right) ----------
  const band = joint('headband', head);
  const TILT = 0.30; // band rises toward -X (character's right / viewer's left)
  const bandH = (a, v) => v - TILT * Math.sin(a) * Math.sqrt(Math.max(0.05, 1 - v * v));
  function surfB(a, v, off = 1.0) { return surf(a, Math.max(-0.98, Math.min(0.985, bandH(a, v))), off); }
  const bandBottomV = (a) => 0.27 + 0.03 * Math.pow(Math.abs(a) / 1.35, 2);
  const bandTopV = (a) => 0.50 + 0.10 * Math.pow(Math.abs(a) / 1.35, 1.5);
  {
    const mkStrip = (a0, a1, N, bot, top, off) => {
      const geo = new THREE.BufferGeometry();
      const pos = [], idx = [];
      const rows = 6;
      for (let j = 0; j < rows; j++) for (let i = 0; i <= N; i++) {
        const a = a0 + (a1 - a0) * i / N;
        const hb = bot(a), ht = top(a);
        const p = surfB(a, hb + (ht - hb) * (j / (rows - 1)), off);
        pos.push(p.x, p.y, p.z);
      }
      for (let j = 0; j < rows - 1; j++) for (let i = 0; i < N; i++) {
        const q0 = j * (N + 1) + i, q1 = q0 + 1, q2 = q0 + N + 1, q3 = q2 + 1;
        idx.push(q0, q1, q2, q1, q3, q2);
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx); geo.computeVertexNormals();
      return geo;
    };
    band.add(mesh(mkStrip(-1.5, 1.5, 64, bandBottomV, bandTopV, 1.025), M.bandD));
    band.add(mesh(mkStrip(1.5, Math.PI * 2 - 1.5, 48, () => 0.30, () => 0.56, 1.025), M.bandD));

    // stable frame on the band surface: +Z = outward normal, +Y = up the band
    const placeOnSurface = (obj, a, v, off, roll = 0) => {
      const p = surfB(a, v, off);
      const n = surfNormal(p);
      const p2 = surfB(a, v + 0.04, off);
      const up = p2.sub(p); up.addScaledVector(n, -up.dot(n)).normalize();
      const right = new V3().crossVectors(up, n).normalize();
      up.crossVectors(n, right).normalize();
      obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, n));
      obj.rotateZ(roll);
      obj.position.copy(p);
      return obj;
    };
    // red zigzag triangles pointing down from the lower edge, both sides of the swirl
    const triDown = (w, hgt) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, -hgt); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: false }); };
    for (const sgn of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const a = sgn * (0.40 + i * 0.26);
        const tri = mesh(triDown(0.066, 0.058), M.red);
        placeOnSurface(tri, a, bandBottomV(a) + 0.075, 1.036);
        band.add(tri);
      }
    }
    // green crown points rising from the top edge of the band
    for (const sgn of [-1, 1]) {
      const s = new THREE.Shape();
      s.moveTo(-0.085, 0);
      s.lineTo(sgn * -0.02, 0.20);
      s.quadraticCurveTo(sgn * 0.03, 0.10, 0.085, -0.03);
      s.closePath();
      const leaf = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 8 }), M.green, 0.006);
      const a = sgn * 1.02;
      placeOnSurface(leaf, a, bandTopV(a) - 0.06, 1.0, sgn * -0.45);
      band.add(leaf);
    }
    // green swirl emblem in the middle of the band
    {
      const pts = [];
      const turns = 1.75, N = 70;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const ang = t * turns * Math.PI * 2 + 1.2;
        const r = 0.006 + 0.052 * t;
        pts.push(new V3(Math.cos(ang) * r, Math.sin(ang) * r, 0));
      }
      const disc = mesh(new THREE.SphereGeometry(0.068, 28, 18), M.green, 0.005);
      disc.scale.z = 0.22;
      placeOnSurface(disc, 0, 0.385, 1.035);
      band.add(disc);
      const sw = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 70, 0.0085, 8, false), M.greenDark);
      placeOnSurface(sw, 0, 0.385, 1.062);
      band.add(sw);
    }
  }

  // ---------- face ----------
  const face = joint('face', head);
  const eyes = [];
  for (const s of [-1, 1]) {
    const eg = joint(s < 0 ? 'eyeL' : 'eyeR', face);
    const a = s * 0.36;
    const p = surf(a, 0.08, 0.985);
    eg.position.copy(p);
    eg.quaternion.setFromUnitVectors(new V3(0, 0, 1), surfNormal(p));
    const e = mesh(new THREE.SphereGeometry(0.046, 20, 16), M.eye);
    e.scale.set(1, 1.05, 0.5);
    eg.add(e);
    eyes.push({ g: eg });
  }

  // mouth
  const mouth = joint('mouth', face);
  {
    const p = surf(0, -0.30, 0.975);
    mouth.position.copy(p);
    const w = 0.15, h = 0.065;
    const mkShape = (w, h, inset) => {
      const s = new THREE.Shape();
      s.moveTo(-w, h * 0.6);
      s.quadraticCurveTo(-w * 0.55, -h * 1.35, 0, -h * 1.2);
      s.quadraticCurveTo(w * 0.55, -h * 1.35, w, h * 0.6);
      s.quadraticCurveTo(w * 0.5, h * 0.15, 0, h * 0.3);
      s.quadraticCurveTo(-w * 0.5, h * 0.15, -w, h * 0.6);
      return s;
    };
    const rim = mesh(new THREE.ExtrudeGeometry(mkShape(w, h), { depth: 0.016, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 16 }), M.mouth, 0.006);
    mouth.add(rim);
    const inside = new THREE.Mesh(new THREE.ShapeGeometry(mkShape(w * 0.86, h * 0.78), 16), M.teeth);
    inside.position.z = 0.024;
    mouth.add(inside);
    const pts = [[-0.12, 0.012], [-0.062, -0.03], [-0.004, 0.008], [0.055, -0.032], [0.12, 0.01]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = new V3(pts[i][0], pts[i][1], 0), b = new V3(pts[i + 1][0], pts[i + 1][1], 0);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(a.distanceTo(b), 0.008, 0.004), M.gap);
      seg.position.copy(a).add(b).multiplyScalar(0.5); seg.position.z = 0.026;
      seg.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
      mouth.add(seg);
    }
  }
  // fangs
  const fangs = [];
  for (const s of [-1, 1]) {
    const fj = joint(s < 0 ? 'fangL' : 'fangR', head);
    const p = surf(s * 0.47, -0.52, 0.99);
    fj.position.copy(p);
    const fg = new THREE.LatheGeometry([
      new THREE.Vector2(0.001, -0.17), new THREE.Vector2(0.016, -0.15), new THREE.Vector2(0.028, -0.10),
      new THREE.Vector2(0.037, -0.04), new THREE.Vector2(0.04, 0.0), new THREE.Vector2(0.036, 0.025)], 16);
    const f = mesh(fg, M.fang, 0.006);
    f.scale.z = 0.6;
    fj.add(f);
    fj.rotation.z = s * 0.08;
    fj.rotation.x = -0.1;
    fangs.push(fj);
  }

  // conform facial features & headband decorations to the body surface
  for (const E of eyes) for (const c of E.g.children) if (c.isMesh && !isOutline(c)) conform(c, 0, 1, 0.006);
  for (const c of mouth.children) if (c.isMesh && !isOutline(c)) {
    const front = c.geometry.type !== 'ExtrudeGeometry'; // teeth + zigzag sit in front of the lip rim
    conform(c, 0, 1, front ? 0.03 : 0.012);
  }
  for (const c of band.children) if (c.isMesh && !isOutline(c) && c.geometry.type !== 'BufferGeometry') conform(c, 0, 1, c.geometry.type === 'TubeGeometry' ? 0.03 : 0.012);

  // ---------- shorts, belt ----------
  const shortsJ = joint('shorts', hips, 0, 0, 0);
  {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      pts.push(new THREE.Vector2(0.19 + 0.06 * Math.sin(t * Math.PI * 0.8), -0.12 + t * 0.17));
    }
    const g = new THREE.LatheGeometry(pts, 40);
    deform(g, (v) => { if (v.y < -0.1) { const a = Math.atan2(v.x, v.z); v.y += 0.024 * Math.abs(Math.sin(a * 5)); } });
    const sh = mesh(g, ctx.mat(C.shorts, { side: THREE.DoubleSide }), 0.011);
    sh.scale.z = 0.9; sh.position.y = -0.02;
    shortsJ.add(sh);
    const belt = mesh(new THREE.TorusGeometry(0.215, 0.022, 10, 48), M.belt, 0.006);
    belt.rotation.x = Math.PI / 2; belt.scale.z = 0.9; belt.position.y = 0.075;
    shortsJ.add(belt);
    const bk = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.022, 24), M.buckle, 0.005);
    bk.rotation.x = Math.PI / 2; bk.position.set(0, 0.075, 0.2);
    shortsJ.add(bk);
    const bh = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.026, 16), M.buckleHole);
    bh.rotation.x = Math.PI / 2; bh.position.set(0, 0.075, 0.203);
    shortsJ.add(bh);
  }

  // ---------- legs & feet ----------
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = joint(s < 0 ? 'legL' : 'legR', hips, s * 0.085, -0.1, 0);
    const leg = mesh(new THREE.CapsuleGeometry(0.05, 0.07, 6, 16), M.leg, 0.008);
    leg.position.y = -0.05;
    hip.add(leg);
    const lb = new THREE.Mesh(new THREE.TorusGeometry(0.051, 0.012, 8, 20), M.legBand);
    lb.rotation.x = Math.PI / 2; lb.position.y = -0.035;
    hip.add(lb);
    const foot = joint(s < 0 ? 'footL' : 'footR', hip, 0, -0.12, 0.01);
    const fm = mesh(gingerSphere(0.062, 1.05, 0.7, 1.35, { lump: 0.03, segW: 24, segH: 18 }), M.foot, 0.008);
    fm.position.set(s * 0.005, -0.005, 0.02);
    foot.add(fm);
    for (const tx of [-0.025, 0.02]) {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), M.toe);
      toe.position.set(tx, -0.02, 0.095); toe.scale.set(1, 0.7, 0.8);
      foot.add(toe);
    }
    legs.push({ hip, foot, s });
  }

  // ---------- arms ----------
  function makeArm(side, name) {
    const sh = joint(name + 'Shoulder', chest, side * 0.26, 0.02, 0);
    const upper = joint(name + 'Upper', sh);
    upper.add(mesh(gingerSphere(0.058, 1.0, 1.1, 0.9, { lump: 0.06, segW: 20, segH: 14 }), M.cuff, 0.008));
    const fore = joint(name + 'Fore', upper, 0, -0.05, 0);
    const fa = mesh(new THREE.CapsuleGeometry(0.034, 0.05, 6, 14), M.hand, 0.007);
    fa.position.y = -0.04;
    fore.add(fa);
    const cb = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.011, 8, 18), M.cuffBand);
    cb.rotation.x = Math.PI / 2; cb.position.y = -0.03;
    fore.add(cb);
    const hand = joint(name + 'Hand', fore, 0, -0.085, 0);
    return { sh, upper, fore, hand, side };
  }
  const armR = makeArm(-1, 'armR');
  const armL = makeArm(1, 'armL');
  {
    const h = mesh(gingerSphere(0.05, 1.0, 1.15, 0.8, { lump: 0.04, segW: 20, segH: 14 }), M.hand, 0.007);
    armL.hand.add(h);
    const th = mesh(new THREE.CapsuleGeometry(0.016, 0.025, 4, 10), M.hand, 0.005);
    th.position.set(-0.035, 0.015, 0.02); th.rotation.z = 0.7;
    armL.hand.add(th);
    for (const fx of [-0.015, 0.012]) {
      const fi = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), M.hand);
      fi.position.set(fx, -0.04, 0.02);
      armL.hand.add(fi);
    }
  }

  // ---------- bottle prop ----------
  const bottle = joint('bottle', armR.hand, 0.0, 0.03, 0.03);
  const bottleInner = joint('bottleInner', bottle);
  let strawMesh = null;
  {
    const prof = [
      [0.0, -0.1], [0.06, -0.1], [0.088, -0.085], [0.10, -0.05], [0.104, 0.0], [0.10, 0.045],
      [0.086, 0.075], [0.068, 0.09], [0.066, 0.1],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    bottleInner.add(mesh(new THREE.LatheGeometry(prof, 32), M.bottle, 0.01));
    const lid = mesh(new THREE.CylinderGeometry(0.076, 0.078, 0.042, 28), M.lid, 0.007);
    lid.position.y = 0.116;
    bottleInner.add(lid);
    const curve = new THREE.CatmullRomCurve3([
      new V3(0.0, 0.0, 0.0), new V3(0.0, 0.12, 0.0), new V3(-0.004, 0.19, 0.0), new V3(-0.05, 0.215, 0.0), new V3(-0.07, 0.215, 0.0),
    ]);
    const straw = mesh(new THREE.TubeGeometry(curve, 20, 0.012, 8, false), M.straw, 0.004);
    straw.position.y = 0.1;
    straw.name = 'straw';
    bottleInner.add(straw);
    strawMesh = straw;
    const tip = new THREE.Object3D(); tip.name = 'strawTip'; tip.position.set(-0.075, 0.325, 0); straw.add(tip);
    for (const rz of [0.7, -0.7]) {
      const st = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.013, 6, 36), M.strap);
      st.rotation.y = rz; st.rotation.x = 0.5 * Math.sign(rz);
      st.position.z = 0.0;
      bottleInner.add(st);
    }
    // gripping hand: palm on the body-facing side, three fingers wrapping over the front, thumb on top
    const palm = mesh(gingerSphere(0.046, 0.8, 1.15, 0.95, { lump: 0.03, segW: 18, segH: 12 }), M.hand, 0.006);
    palm.position.set(0.098, -0.012, 0.012);
    bottleInner.add(palm);
    const wrist = mesh(new THREE.CapsuleGeometry(0.03, 0.05, 5, 12), M.hand, 0.006);
    wrist.position.set(0.125, 0.0, -0.012); wrist.rotation.z = Math.PI / 2 - 0.25;
    bottleInner.add(wrist);
    for (let i = 0; i < 3; i++) {
      const fy = -0.048 + i * 0.034;
      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const a = -0.15 + (k / 6) * 1.35; // from the palm side around toward the front
        const rr = 0.112;
        pts.push(new V3(Math.cos(a) * rr, fy, Math.sin(a) * rr));
      }
      const fg = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.0155, 8, false), M.hand, 0.004);
      bottleInner.add(fg);
      const tipP = pts[pts.length - 1];
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 10, 8), M.hand);
      tip.position.copy(tipP);
      bottleInner.add(tip);
    }
    {
      const pts = [new V3(0.085, 0.03, 0.045), new V3(0.06, 0.052, 0.088), new V3(0.02, 0.055, 0.108)];
      bottleInner.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.017, 8, false), M.hand, 0.004));
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), M.hand);
      tip.position.copy(pts[2]);
      bottleInner.add(tip);
    }
  }
  const SIP_TILT = 1.3;
  const SIP_DX = -0.08, SIP_DY = -0.06, SIP_DZ = 0.13;
  const _sipW = new V3(), _sipS = new V3(), _pq2 = new THREE.Quaternion();
  const bottleRest = new THREE.Euler();
  const _pq = new THREE.Quaternion();
  // rest pose
  armR.upper.rotation.z = -1.25;
  armR.upper.rotation.x = -0.55;
  armR.fore.rotation.z = -0.55;
  armR.fore.rotation.x = -0.2;
  armL.upper.rotation.z = 1.95;
  armL.upper.rotation.x = 0.9;
  armL.fore.rotation.z = 0.55;
  armL.fore.rotation.x = 0.4;
  // keep bottle upright in the rest pose (cancel parent rotations)
  group.updateMatrixWorld(true);
  { const pq = new THREE.Quaternion(); bottle.parent.getWorldQuaternion(pq); bottle.quaternion.copy(pq.invert()); bottleRest.copy(bottle.rotation); }

  // =====================================================================
  // ANIMATION
  // =====================================================================
  const rest = {
    armR: { uz: armR.upper.rotation.z, ux: armR.upper.rotation.x, fz: armR.fore.rotation.z, fx: armR.fore.rotation.x },
    armL: { uz: armL.upper.rotation.z, ux: armL.upper.rotation.x, fz: armL.fore.rotation.z, fx: armL.fore.rotation.x },
  };
  const mkSpring = () => ({ x: 0, y: 0, vx: 0, vy: 0 });
  const spKnob = mkSpring(), spSide = mkSpring(), spBottle = mkSpring(), spFang = mkSpring();
  function stepSpring(s, tx, ty, k, d, dt) {
    s.vx += (-k * (s.x - tx) - d * s.vx) * dt; s.vy += (-k * (s.y - ty) - d * s.vy) * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
  }
  const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const seg = (t, a, b) => ease((t - a) / (b - a));

  let moveT = -1;
  const MOVE_LEN = 1.6;
  let nextBlink = 1.5, blinkT = -1, doubleBlink = false;
  let nextTap = 1.0, tapT = -1, tapLeg = 0;
  let prevHeadX = 0, prevHeadZ = 0, prevBodyY = 0;

  function trigger() { if (moveT < 0) moveT = 0; }

  function update(t, dt) {
    dt = Math.min(dt || 1 / 60, 1 / 20);
    const br = Math.sin(t * 2.6);
    const bounce = 0.5 - 0.5 * Math.cos(t * 5.2);
    let bodyScaleY = 1 + 0.035 * br;
    let bodyScaleXZ = 1 - 0.02 * br;
    let rootY = 0.012 * bounce;
    let headBob = 0.035 * Math.sin(t * 2.6 - 0.6);
    let headTiltZ = 0.05 * Math.sin(t * 1.3);
    let headTiltX = 0.0;
    let headTurnY = 0.08 * Math.sin(t * 0.7);
    let swayZ = 0.03 * Math.sin(t * 1.3 + 0.5);
    let mouthOpen = 1;
    let gulp = 0, armSip = 0, wobble = 0, hopY = 0, hopSquash = 0, legTuck = 0;

    if (moveT >= 0) {
      moveT += dt;
      const m = moveT;
      armSip = seg(m, 0, 0.28) * (1 - seg(m, 0.95, 1.15));
      const sipPhase = seg(m, 0.25, 0.4) * (1 - seg(m, 0.85, 1.0));
      headTiltX = -0.38 * sipPhase;
      gulp = sipPhase * Math.max(0, Math.sin((m - 0.3) * 22));
      mouthOpen = 1 + 0.15 * gulp;
      bodyScaleY += 0.05 * gulp; bodyScaleXZ -= 0.025 * gulp;
      wobble = seg(m, 0.9, 1.0) * (1 - seg(m, 1.35, 1.6));
      headTiltZ += wobble * 0.18 * Math.sin((m - 0.9) * 24) * Math.max(0, 1 - (m - 0.9) / 0.7);
      if (m > 0.95 && m < 1.05) hopSquash = -0.12 * Math.sin(((m - 0.95) / 0.1) * Math.PI);
      const hp = (m - 1.0) / 0.45;
      if (hp >= 0 && hp <= 1) { hopY = 0.22 * Math.sin(hp * Math.PI); hopSquash = 0.14 * Math.sin(hp * Math.PI); legTuck = Math.sin(hp * Math.PI); }
      if (m > 1.45 && m < 1.6) hopSquash = -0.14 * Math.sin(((m - 1.45) / 0.15) * Math.PI);
      if (m >= MOVE_LEN) moveT = -1;
    }
    rootY += hopY;
    bodyScaleY += hopSquash; bodyScaleXZ -= hopSquash * 0.6;

    root.position.y = rootY;
    chest.scale.set(bodyScaleXZ, bodyScaleY, bodyScaleXZ);
    head.rotation.set(headTiltX + headBob * 0.5, headTurnY, headTiltZ);
    head.position.y = 0.06 + headBob * 0.2;
    spine.rotation.z = swayZ;
    hips.rotation.y = 0.05 * Math.sin(t * 1.3);
    mouth.scale.set(1, mouthOpen, 1);

    // blinks
    if (blinkT < 0 && t > nextBlink) { blinkT = 0; doubleBlink = Math.random() < 0.35; }
    let lid = 1;
    if (blinkT >= 0) {
      blinkT += dt;
      const bl = (x) => (x > 0 && x < 0.16 ? Math.abs(Math.cos((x / 0.16) * Math.PI)) : 1);
      lid = bl(blinkT) * (doubleBlink ? bl(blinkT - 0.2) : 1);
      if (blinkT > (doubleBlink ? 0.4 : 0.2)) { blinkT = -1; nextBlink = t + 1.6 + Math.random() * 2.5; }
    }
    if (moveT > 1.0) lid = Math.min(lid, 0.3 + 0.7 * (1 - seg(moveT, 1.0, 1.1) * (1 - seg(moveT, 1.4, 1.55))));
    for (const e of eyes) e.g.scale.y = Math.max(0.08, lid);

    // foot taps
    if (tapT < 0 && t > nextTap && moveT < 0) { tapT = 0; tapLeg = 1 - tapLeg; }
    const tap = [0, 0];
    if (tapT >= 0) {
      tapT += dt;
      const cyc = tapT % 0.22;
      tap[tapLeg] = Math.sin((cyc / 0.22) * Math.PI) * 0.5;
      if (tapT > 0.66) { tapT = -1; nextTap = t + 1.2 + Math.random() * 2.0; }
    }
    legs.forEach((L, i) => {
      L.foot.rotation.x = -tap[i] * 0.6;
      L.foot.position.y = -0.12 + tap[i] * 0.025;
      L.hip.rotation.x = -legTuck * 0.6;
      L.hip.rotation.z = L.s * legTuck * 0.25;
    });

    // arms
    const armSway = Math.sin(t * 2.6 - 1.0);
    // sip: swing the short bottle arm up & forward and tilt the bottle so the straw meets the mouth
    armR.upper.rotation.z = rest.armR.uz + 0.06 * armSway - armSip * 0.55;
    armR.upper.rotation.x = rest.armR.ux + armSip * 0.9;
    armR.fore.rotation.z = rest.armR.fz - armSip * 0.2;
    armR.fore.rotation.x = rest.armR.fx - armSip * 0.3;
    armR.sh.position.set(-0.26, 0.02, 0);
    armR.hand.rotation.set(0, 0, 0);
    // keep the bottle upright in world space regardless of arm swing, then apply a controlled sip tilt
    bottle.parent.updateWorldMatrix(true, false);
    bottle.parent.getWorldQuaternion(_pq);
    bottle.quaternion.copy(_pq.invert());
    bottle.rotateZ(-armSip * SIP_TILT);
    bottle.rotateX(armSip * 0.10 + gulp * 0.05);
    if (strawMesh) strawMesh.rotation.z = 0;
    // sip: carry bottle + gripping hand up/in/forward so the straw tip meets the mouth corner
    if (armSip > 0) {
      bottle.parent.updateWorldMatrix(true, false);
      _sipW.set(SIP_DX * armSip, SIP_DY * armSip, SIP_DZ * armSip);
      bottle.parent.getWorldQuaternion(_pq2).invert();
      _sipW.applyQuaternion(_pq2);
      const ps = bottle.parent.getWorldScale(_sipS);
      bottle.position.set(0.0 + _sipW.x / ps.x, 0.03 + _sipW.y / ps.y, 0.03 + _sipW.z / ps.z);
    } else bottle.position.set(0.0, 0.03, 0.03);
    armL.upper.rotation.z = rest.armL.uz + 0.12 * Math.sin(t * 2.6 - 1.2) + 0.4 * legTuck;
    armL.fore.rotation.z = rest.armL.fz + 0.15 * Math.sin(t * 3.2);
    armL.hand.rotation.z = 0.2 * Math.sin(t * 3.2 + 0.5);

    // secondary springs
    const hx = head.rotation.x, hz = head.rotation.z;
    const dhz = (hz - prevHeadZ) / dt;
    const dby = (rootY - prevBodyY) / dt;
    prevHeadX = hx; prevHeadZ = hz; prevBodyY = rootY;
    const idleKnob = 0.07 * Math.sin(t * 2.6 - 1.4);
    stepSpring(spKnob, idleKnob - dhz * 0.02, 0.03 * Math.sin(t * 2.6 - 1.8) - dby * 0.01, 70, 4.5, dt);
    topKnob.rotation.z = -0.5 + spKnob.x;
    topKnob.rotation.x = -0.12 + spKnob.y;
    stepSpring(spSide, -dhz * 0.02, 0.06 * Math.sin(t * 2.6 - 2.0) - dby * 0.01, 140, 7, dt);
    sideKnob.rotation.x = spSide.y; sideKnobL.rotation.x = -spSide.y;
    stepSpring(spBottle, 0.09 * Math.sin(t * 3.1) - dhz * 0.03, 0.04 * Math.sin(t * 2.3 + 1), 50, 4, dt);
    bottleInner.rotation.z = spBottle.x * (1 - armSip * 0.5);
    bottleInner.rotation.x = spBottle.y;
    stepSpring(spFang, -dhz * 0.03 + 0.05 * Math.sin(t * 2.6 - 2.2), 0, 120, 6, dt);
    fangs[0].rotation.z = 0.08 + spFang.x; fangs[1].rotation.z = -0.08 + spFang.x;
  }

  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = new V3(); box.getSize(size);
  const s = 1.0 / size.y;
  group.scale.setScalar(s);
  const c = new V3(); box.getCenter(c);
  group.position.set(-c.x * s, -box.min.y * s, -c.z * s);

  return { group, update, trigger, name: 'Ginger Root', accent: '#e6b25c', _rig: { root, hips, spine, chest, head, topKnob, bottle, mouth, armR, armL } };
}
