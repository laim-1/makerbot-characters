// Red Ninja — hand-built procedural three.js character (v2). No textures, no image projection.
export default function create(ctx) {
  const THREE = ctx.THREE;
  const mat = ctx.mat;
  const outline = ctx.outline || (() => {});

  // ---------- palette ----------
  const C = {
    green: 0xb2cf4e, greenHi: 0xd8ee7c,
    red: 0xdc3a3a, redDark: 0xa3262a,
    yellow: 0xf5c83c, yellowDark: 0xd29f26,
    maroon: 0x5e1c28, maroonLite: 0x7a2632,
    sash: 0x2b2229, sashLite: 0x3e323b,
    bow: 0xc9303a, bowDark: 0x9c222c,
    vmark: 0x3b3937,
    eye: 0xfbf6e4,
    teeth: 0xf6f2e2, mouthDark: 0x2e1014, teethLine: 0x4a3a3a,
    skin: 0xf0b83a, skinDark: 0xcf9426,
    sleeve: 0x6b3a34, armband: 0xb52c30,
    wrap: 0xeee6d2, strap: 0xcdb98f,
    sole: 0x272022,
    blade: 0x55585f, bladeEdge: 0xa4a9b3, handle: 0x3a2a2c, handleWrap: 0xa82a30,
    ring: 0x9a9da6,
    emblem: 0x8a3140,
  };

  const group = new THREE.Group();
  const M = {};
  const m = (k, hex, o) => (M[k] ||= mat(hex, o));

  // ---------- helpers ----------
  const add = (parent, geo, material, outlineT = 0) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh);
    if (outlineT > 0) outline(mesh, outlineT);
    return mesh;
  };
  const pivot = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  const R = 0.37;     // body radius
  const CY = 0.49;    // body centre height

  // Spherical band between polar angles t0..t1 (0 = top)
  function bandGeo(Rb, t0, t1, seg = 64, rows = 8) {
    const pts = [];
    for (let i = 0; i <= rows; i++) {
      const t = lerp(t0, t1, i / rows);
      pts.push(new THREE.Vector2(Math.max(1e-4, Rb * Math.sin(t)), Rb * Math.cos(t)));
    }
    const g = new THREE.LatheGeometry(pts, seg);
    // profile runs top->bottom, which winds Lathe faces inward: flip so bands face outward
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    g.index.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }
  function ringOnSphere(parent, Rb, t, tube, color, key) {
    const r = Rb * Math.sin(t);
    const mesh = add(parent, new THREE.TorusGeometry(r, tube, 10, 72), m(key, color));
    mesh.rotation.x = Math.PI / 2;
    mesh.position.y = Rb * Math.cos(t);
    return mesh;
  }
  // surface radius of body at local height y (ball local coords)
  const surfR = (y, off = 0) => Math.sqrt(Math.max(1e-6, (R + off) * (R + off) - y * y));
  function onSphere(x, y, off = 0) {
    const rr = R + off;
    return Math.sqrt(Math.max(1e-6, rr * rr - x * x - y * y));
  }
  // conform a geometry authored in XY (front view) onto the front of the body sphere.
  // zOffset shifts along local z (thickness). depthScale squashes thickness.
  function conform(geo, off, depthScale = 1, yShift = 0) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i) + yShift, z = p.getZ(i);
      p.setY(i, y);
      p.setZ(i, onSphere(x, y, off) + z * depthScale);
    }
    geo.computeVertexNormals();
    return geo;
  }
  // place a child group on the front surface, oriented along surface normal
  function surfaceAnchor(parent, x, y, off = 0) {
    const z = onSphere(x, y, off);
    const g = pivot(parent, x, y, z);
    g.lookAt(x + x, y + y, z + z); // normal = radial direction from ball centre
    return g;
  }

  // Clamp meshes (and their outline children) into a thin shell above the body surface so facial
  // features never poke past the silhouette. Works in ball-local space (ball centre = origin).
  const _v = new THREE.Vector3();
  function clampShell(meshes, rMax, rMin) {
    ball.updateWorldMatrix(true, true);
    const invBall = ball.matrixWorld.clone().invert();
    for (const root of meshes) {
      root.traverse(o => {
        if (!o.isMesh) return;
        const toBall = invBall.clone().multiply(o.matrixWorld);
        const fromBall = toBall.clone().invert();
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          _v.fromBufferAttribute(pos, i).applyMatrix4(toBall);
          const r = _v.length();
          if (r > rMax) _v.multiplyScalar(rMax / r);
          else if (rMin && r < rMin) _v.multiplyScalar(rMin / r);
          _v.applyMatrix4(fromBall);
          pos.setXYZ(i, _v.x, _v.y, _v.z);
        }
        pos.needsUpdate = true;
        o.geometry.computeVertexNormals();
        o.geometry.computeBoundingSphere();
      });
    }
  }

  // =====================================================================
  // RIG:  root > flipPivot(body centre) > body0 > hips > ball
  // =====================================================================
  const root = pivot(group, 0, 0, 0);
  const flipPivot = pivot(root, 0, CY, 0);
  const body0 = pivot(flipPivot, 0, -CY, 0);
  const hips = pivot(body0, 0, 0.30, 0);
  const body = pivot(hips, 0, CY - 0.30, 0); // local origin = ball centre
  const ball = pivot(body, 0, 0, 0);         // scanning yaw lives here

  // ---- legs ----
  function makeLeg(side) {
    const hipJ = pivot(body0, side * 0.14, 0.21, 0.01);
    // stubby leg: dark maroon, top buried in the ball
    const shin = add(hipJ, new THREE.CapsuleGeometry(0.055, 0.08, 6, 18), m('maroonLite', C.maroonLite), 0.010);
    shin.position.y = -0.03;
    // cream ankle wrap
    const wrap = add(hipJ, new THREE.CylinderGeometry(0.062, 0.066, 0.045, 20), m('wrap', C.wrap), 0.007);
    wrap.position.y = -0.105;
    // foot
    const foot = pivot(hipJ, 0, -0.135, 0.015);
    const sole = add(foot, new THREE.CylinderGeometry(0.098, 0.104, 0.038, 28), m('sole', C.sole), 0.009);
    sole.scale.set(1.0, 1, 1.3);
    sole.position.y = -0.046;
    // golden top of foot
    const top = add(foot, new THREE.SphereGeometry(0.08, 24, 16), m('skin', C.skin), 0.007);
    top.scale.set(1.02, 0.5, 1.28);
    top.position.set(0, -0.016, 0.02);
    // toes (3 bumps at front)
    for (let i = -1; i <= 1; i++) {
      const toe = add(foot, new THREE.SphereGeometry(0.027, 14, 10), m('skin', C.skin));
      toe.scale.set(1, 0.75, 1.0);
      toe.position.set(i * 0.046, -0.014, 0.105);
    }
    // sandal strap across the foot
    const strap = add(foot, new THREE.TorusGeometry(0.072, 0.009, 8, 24, Math.PI), m('strap', C.strap));
    strap.rotation.y = Math.PI / 2;
    strap.position.set(0, -0.02, 0.0);
    strap.scale.set(1.25, 0.9, 1.0);
    return { hipJ, foot, shin };
  }
  const legL = makeLeg(-1), legR = makeLeg(1);

  // ---- body ball + bands ----
  add(ball, new THREE.SphereGeometry(R, 64, 40), m('maroon', C.maroon), 0.014);

  // polar bands (theta from top)
  const T = { redTop0: 0.62, redTop1: 1.22, yel1: 1.70, redLow1: 2.02, sash0: 2.04, sash1: 2.40 };
  const RB = R + 0.005;
  add(ball, bandGeo(RB, T.redTop0, T.redTop1), m('red', C.red));
  add(ball, bandGeo(RB + 0.003, T.redTop1, T.yel1), m('yellow', C.yellow));
  add(ball, bandGeo(RB, T.yel1, T.redLow1), m('red', C.red));
  // seam ridges
  ringOnSphere(ball, R + 0.004, T.redTop1, 0.009, C.redDark, 'redDark');
  ringOnSphere(ball, R + 0.005, T.yel1, 0.009, C.yellowDark, 'yellowDark');
  ringOnSphere(ball, R + 0.004, T.redLow1, 0.008, C.redDark, 'redDark');

  // small circular emblem on lower-right belly
  {
    const y = R * Math.cos(2.62), a = 0.55;
    const rr = surfR(y, 0.0);
    const x = rr * Math.sin(a), z = rr * Math.cos(a);
    const emb = pivot(ball, x, y, z);
    emb.lookAt(x * 2, y * 2, z * 2);
    add(emb, new THREE.TorusGeometry(0.032, 0.0075, 8, 28), m('emblem', C.emblem));
    const dot = add(emb, new THREE.SphereGeometry(0.010, 10, 8), m('emblem', C.emblem));
    dot.scale.z = 0.4;
  }

  // ---- sash ----
  const sash = pivot(ball, 0, 0, 0);
  add(sash, bandGeo(R + 0.016, T.sash0, T.sash1, 72, 6), m('sash', C.sash), 0.010);
  ringOnSphere(sash, R + 0.014, T.sash0, 0.008, C.sashLite, 'sashLite');
  ringOnSphere(sash, R + 0.014, T.sash1, 0.008, C.sashLite, 'sashLite');

  // bow at front of sash
  const sashMidT = (T.sash0 + T.sash1) / 2;
  const bow = pivot(sash, 0, R * Math.cos(sashMidT) - 0.005, (R + 0.02) * Math.sin(sashMidT) + 0.012);
  {
    for (const s of [-1, 1]) {
      const loop = add(bow, new THREE.SphereGeometry(0.058, 22, 14), m('bow', C.bow), 0.008);
      loop.scale.set(1.35, 0.62, 0.5);
      loop.position.set(s * 0.072, 0.006, 0.0);
      loop.rotation.z = s * 0.22;
      const tail = add(bow, new THREE.BoxGeometry(0.042, 0.085, 0.016), m('bow', C.bow), 0.006);
      tail.position.set(s * 0.028, -0.058, 0.004);
      tail.rotation.z = s * 0.28;
    }
    const knot = add(bow, new THREE.SphereGeometry(0.036, 18, 12), m('bowDark', C.bowDark), 0.007);
    knot.scale.set(1, 0.9, 0.8);
    knot.position.z = 0.012;
  }

  // sash tails at the back: chains of ribbon segments driven by springs
  function makeTail(side) {
    const y = R * Math.cos(sashMidT);
    const a = Math.PI + side * 0.42; // back
    const rr = surfR(y, 0.012);
    const x = rr * Math.sin(a), z = rr * Math.cos(a);
    const base = pivot(sash, x, y, z);
    base.rotation.y = a + Math.PI; // local +Z faces inward? we want ribbon to trail outward-back
    // Orient so local -Z points outward horizontally: rotation.y = a means local +Z -> (sin a, 0, cos a) outward.
    base.rotation.y = a;
    const segs = [];
    const lens = [0.10, 0.095, 0.085];
    const widths = [0.085, 0.072, 0.05];
    let parent = base;
    for (let i = 0; i < 3; i++) {
      const j = pivot(parent, 0, 0, i === 0 ? 0 : lens[i - 1] * 0 + 0);
      if (i > 0) j.position.z = lens[i - 1];
      // ribbon extends along local -Z
      const geo = new THREE.BoxGeometry(widths[i], 0.014, lens[i], 1, 1, 3);
      geo.translate(0, 0, lens[i] / 2);
      add(j, geo, m('sash', C.sash), 0.006);
      segs.push(j);
      parent = j;
    }
    // tip: pointed end
    const tipGeo = new THREE.ConeGeometry(widths[2] * 0.55, 0.05, 4);
    tipGeo.rotateY(Math.PI / 4); tipGeo.rotateX(Math.PI / 2);
    tipGeo.translate(0, 0, lens[2] + 0.022);
    add(segs[2], tipGeo, m('sash', C.sash), 0.005);
    base.rotation.x = 0.30; // droop slightly downward (local -Z goes down when rotated +x? check)
    return { base, segs, side };
  }
  const tailL = makeTail(-1), tailR = makeTail(1);

  // ---- top dome ----
  const top = pivot(ball, 0, 0, 0);
  const dome = pivot(top, 0, 0, 0);
  {
    const g = new THREE.SphereGeometry(0.24, 56, 36);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y < 0) y *= 0.45;
      // subtle lumpy top
      const k = 1 + 0.035 * Math.sin(x * 11.0 + 1.0) * Math.cos(z * 9.0) * Math.max(0, y / 0.24);
      p.setXYZ(i, x * 1.06 * k, y, z * 0.98 * k);
    }
    g.computeVertexNormals();
    const d = add(dome, g, m('green', C.green), 0.014);
    d.position.set(0.012, R - 0.075, -0.005);
    d.rotation.z = -0.12;
    // highlight spots
    for (const [hx, hz, s] of [[0.075, 0.10, 0.034], [0.135, 0.045, 0.02]]) {
      const h = add(dome, new THREE.SphereGeometry(s, 14, 10), m('greenHi', C.greenHi));
      const yy = Math.sqrt(Math.max(0, 0.24 * 0.24 - hx * hx - hz * hz));
      h.position.set(hx * 1.06 + 0.012, R - 0.075 + yy * 0.95, hz * 0.98 - 0.005);
      h.scale.set(1, 0.3, 1);
      h.lookAt(h.position.x * 2, (h.position.y - (R - 0.075)) * 2 + (R - 0.075), h.position.z * 2);
    }
  }

  // ---- dark V / chevron mark ----
  let vMesh = null;
  {
    const s = new THREE.Shape();
    const P = [
      [-0.155, 0.052], [-0.118, 0.090], [-0.000, 0.018], [0.118, 0.090], [0.155, 0.052],
      [0.036, -0.070], [0.000, -0.090], [-0.036, -0.070],
    ];
    s.moveTo(P[0][0], P[0][1]);
    for (let i = 1; i < P.length; i++) s.lineTo(P[i][0], P[i][1]);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -0.006);
    conform(g, 0.012, 0.5, 0.240);
    vMesh = add(top, g, m('vmark', C.vmark));
    // lift the V in front of the dome where the dome overlaps it (dome is a child mesh of 'dome')
    {
      ball.updateWorldMatrix(true, true);
      const invBall = ball.matrixWorld.clone().invert();
      const dm = dome.children.find(c => c.isMesh && c.material.color.getHexString() === 'b2cf4e');
      const rc = new THREE.Raycaster();
      const toBall = invBall.clone().multiply(vMesh.matrixWorld);
      const fromBall = toBall.clone().invert();
      const pos = g.attributes.position;
      const o = new THREE.Vector3(), d = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        _v.fromBufferAttribute(pos, i).applyMatrix4(toBall);
        const r = _v.length();
        d.copy(_v).normalize();
        // cast from outside inward in world space
        o.copy(d).multiplyScalar(1.2).applyMatrix4(ball.matrixWorld);
        const dw = d.clone().transformDirection(ball.matrixWorld).negate();
        rc.set(o, dw);
        const hits = rc.intersectObject(dm, false);
        if (hits.length) {
          const hp = hits[0].point.clone().applyMatrix4(invBall);
          const rd = hp.length() + 0.008 + Math.max(0, r - R - 0.012) * 0.5;
          if (rd > r) { _v.copy(d).multiplyScalar(rd); _v.applyMatrix4(fromBall); pos.setXYZ(i, _v.x, _v.y, _v.z); }
        }
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
    }
  }

  // ---- eyes ----
  const face = pivot(ball, 0, 0, 0);
  const eyes = [];
  function makeEye(side) {
    const ex = side * 0.100, ey = 0.172;
    const e = surfaceAnchor(face, ex, ey, 0.0);
    const white = add(e, new THREE.SphereGeometry(0.066, 28, 18), m('eye', C.eye));
    white.scale.set(1.12, 0.80, 0.12);
    white.position.z = -0.002;
    white.rotation.z = side * 0.45; // inner corner down = angry
    eyes.push({ e, white, side });
    return e;
  }
  makeEye(-1); makeEye(1);

  // ---- mouth ----
  const mouth = pivot(face, 0, 0, 0);
  let inner = null, teeth = null;
  {
    const my = -0.005;
    const anc = surfaceAnchor(mouth, 0, my, 0.0);
    inner = add(anc, new THREE.SphereGeometry(0.088, 32, 20), m('mouthDark', C.mouthDark));
    inner.scale.set(1.25, 0.66, 0.12);
    teeth = add(anc, new THREE.SphereGeometry(0.081, 32, 20), m('teeth', C.teeth));
    teeth.scale.set(1.2, 0.62, 0.10);
    teeth.position.z = 0.008;
  }

  // ---- arms ----
  // Each arm: shoulder joint (buried in ball) > upper > elbow > forearm > hand.
  // Limb directions are aimed in body space so the arms clearly leave the ball and the hands sit in front.
  const YDOWN = new THREE.Vector3(0, -1, 0);
  function aimInto(parent, obj, dirBody) {
    // orient obj so its local -Y follows dirBody (given in ball space)
    const pq = parent.getWorldQuaternion(new THREE.Quaternion());
    const bq = ball.getWorldQuaternion(new THREE.Quaternion());
    const d = dirBody.clone().normalize().applyQuaternion(bq);
    const q = new THREE.Quaternion().setFromUnitVectors(YDOWN, d);
    obj.quaternion.copy(pq.invert().multiply(q));
  }
  function makeArm(side) {
    const shoulder = pivot(ball, side * (R - 0.05), -0.05, 0.04);
    const upper = pivot(shoulder, 0, 0, 0);
    add(upper, new THREE.SphereGeometry(0.064, 20, 14), m('sleeve', C.sleeve));
    const L1 = 0.12, L2 = 0.10;
    const ua = add(upper, new THREE.CapsuleGeometry(0.052, L1 - 0.03, 6, 18), m('sleeve', C.sleeve), 0.009);
    ua.position.y = -L1 / 2;
    const fore = pivot(upper, 0, -L1, 0);
    add(fore, new THREE.SphereGeometry(0.05, 18, 12), m('sleeve', C.sleeve));
    const fa = add(fore, new THREE.CapsuleGeometry(0.046, L2 - 0.04, 6, 18), m('sleeve', C.sleeve), 0.008);
    fa.position.y = -L2 / 2 + 0.005;
    const ab = add(fore, new THREE.CylinderGeometry(0.052, 0.052, 0.03, 20), m('armband', C.armband));
    ab.position.y = -0.025;
    const ww = add(fore, new THREE.CylinderGeometry(0.05, 0.05, 0.026, 20), m('wrap', C.wrap));
    ww.position.y = -L2 + 0.028;
    const hand = pivot(fore, 0, -L2, 0);
    const fist = add(hand, new THREE.SphereGeometry(0.062, 24, 16), m('skin', C.skin), 0.009);
    fist.scale.set(1.0, 0.95, 1.0);
    const thumb = add(hand, new THREE.SphereGeometry(0.024, 14, 10), m('skin', C.skin));
    thumb.position.set(-side * 0.035, 0.025, 0.035);
    for (let i = -1; i <= 1; i++) {
      const k = add(hand, new THREE.SphereGeometry(0.017, 12, 8), m('skin', C.skin));
      k.position.set(i * 0.026, -0.012, 0.052);
      k.scale.set(1, 1.2, 0.8);
    }
    return { shoulder, upper, fore, hand };
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // ---- kunai: child of right hand, handle passes through the fist ----
  const kunai = pivot(armR.hand, 0, 0, 0.012);
  {
    const handle = add(kunai, new THREE.CylinderGeometry(0.012, 0.013, 0.11, 12), m('handle', C.handle), 0.004);
    handle.position.y = -0.005;
    for (let i = 0; i < 3; i++) {
      const w = add(kunai, new THREE.TorusGeometry(0.014, 0.0038, 6, 12), m('handleWrap', C.handleWrap));
      w.rotation.x = Math.PI / 2;
      w.position.y = -0.04 + i * 0.03;
    }
    const ring = add(kunai, new THREE.TorusGeometry(0.019, 0.005, 6, 18), m('ring', C.ring), 0.003);
    ring.position.y = -0.078;
    const s = new THREE.Shape();
    s.moveTo(0, 0.215); s.lineTo(0.032, 0.14); s.lineTo(0.021, 0.075); s.lineTo(0.012, 0.05); s.lineTo(-0.012, 0.05); s.lineTo(-0.021, 0.075); s.lineTo(-0.032, 0.14); s.closePath();
    const bg = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0025, bevelSegments: 1 });
    bg.translate(0, 0, -0.0035);
    add(kunai, bg, m('blade', C.blade), 0.004);
    const ridge = add(kunai, new THREE.BoxGeometry(0.005, 0.12, 0.012), m('bladeEdge', C.bladeEdge));
    ridge.position.y = 0.14;
  }
  const kunaiSpinG = pivot(kunai, 0, 0, 0);
  for (const c of [...kunai.children]) kunaiSpinG.add(c);


  clampShell([eyes[0].e, eyes[1].e], R + 0.016, 0);
  clampShell([inner], R + 0.008, 0);
  clampShell([teeth], R + 0.012, 0);
  // V is conformed to the surface at build time

  // =====================================================================
  // REST POSE (ready stance)
  // =====================================================================
  // ready stance directions (body space): left arm bent, elbow out, fist forward; right arm raised out holding kunai
  const restDir = {
    LU: new THREE.Vector3(-0.95, -0.25, 0.18),
    LF: new THREE.Vector3(-0.30, -0.35, 0.89),
    RU: new THREE.Vector3(0.95, 0.05, 0.25),
    RF: new THREE.Vector3(0.45, 0.35, 0.82),
  };
  const rest = { LU: {}, LF: {}, RU: {}, RF: {} };
  function applyRest() {
    ball.updateMatrixWorld(true);
    aimInto(armL.shoulder, armL.upper, restDir.LU);
    armL.upper.updateMatrixWorld(true);
    aimInto(armL.upper, armL.fore, restDir.LF);
    aimInto(armR.shoulder, armR.upper, restDir.RU);
    armR.upper.updateMatrixWorld(true);
    aimInto(armR.upper, armR.fore, restDir.RF);
    rest.LU.x = armL.upper.rotation.x; rest.LU.z = armL.upper.rotation.z; rest.LU.y = armL.upper.rotation.y;
    rest.LF.x = armL.fore.rotation.x; rest.LF.z = armL.fore.rotation.z; rest.LF.y = armL.fore.rotation.y;
    rest.RU.x = armR.upper.rotation.x; rest.RU.z = armR.upper.rotation.z; rest.RU.y = armR.upper.rotation.y;
    rest.RF.x = armR.fore.rotation.x; rest.RF.z = armR.fore.rotation.z; rest.RF.y = armR.fore.rotation.y;
  }
  applyRest();
  {
    group.updateMatrixWorld(true);
    const qh = armR.hand.getWorldQuaternion(new THREE.Quaternion());
    const up = new THREE.Vector3(0.22, 1, 0.18).normalize();
    const qd = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    kunai.quaternion.copy(qh.invert().multiply(qd));
  }

  // =====================================================================
  // ANIMATION STATE
  // =====================================================================
  let moveT = -1;
  const MOVE_DUR = 1.3;
  const spr = {
    L: [{ x: 0, vx: 0, z: 0, vz: 0 }, { x: 0, vx: 0, z: 0, vz: 0 }, { x: 0, vx: 0, z: 0, vz: 0 }],
    R: [{ x: 0, vx: 0, z: 0, vz: 0 }, { x: 0, vx: 0, z: 0, vz: 0 }, { x: 0, vx: 0, z: 0, vz: 0 }],
  };
  let prevY = 0, prevYaw = 0, velY = 0, velYaw = 0;
  let scanTarget = 0, scanCur = 0, scanVel = 0, nextScan = 1.2;
  let twirlT = -1, nextTwirl = 2.5;
  let blinkT = -1, nextBlink = 2.0;
  let hopT = -1, nextHop = 3.5;
  let rngState = 12345;
  const rand = () => { rngState = (rngState * 1664525 + 1013904223) >>> 0; return rngState / 4294967296; };

  function springStep(s, tx, tz, dt, k, d) {
    s.vx += ((tx - s.x) * k - s.vx * d) * dt; s.x += s.vx * dt;
    s.vz += ((tz - s.z) * k - s.vz * d) * dt; s.z += s.vz * dt;
  }

  function update(t, dt) {
    dt = clamp(dt || 0.016, 0.001, 0.05);

    // ---------- idle ----------
    const breath = Math.sin(t * 5.2);
    const bounce = Math.abs(Math.sin(t * 4.0));

    if (t > nextScan) {
      scanTarget = (rand() < 0.25) ? 0 : (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.3);
      nextScan = t + 0.9 + rand() * 1.6;
    }
    scanVel += ((scanTarget - scanCur) * 40 - scanVel * 9) * dt;
    scanCur += scanVel * dt;

    if (twirlT < 0 && t > nextTwirl) { twirlT = 0; nextTwirl = t + 3.0 + rand() * 3.0; }
    let twirl = 0;
    if (twirlT >= 0) { twirlT += dt; const u = twirlT / 0.55; twirl = Math.PI * 4 * smooth(0, 1, u); if (u >= 1) twirlT = -1; }

    if (blinkT < 0 && t > nextBlink) { blinkT = 0; nextBlink = t + 2.2 + rand() * 2.5; }
    let blink = 0;
    if (blinkT >= 0) { blinkT += dt; const u = blinkT / 0.16; blink = Math.sin(Math.PI * clamp(u, 0, 1)); if (u >= 1) blinkT = -1; }

    if (hopT < 0 && t > nextHop) { hopT = 0; nextHop = t + 4 + rand() * 3; }
    let hop = 0;
    if (hopT >= 0) { hopT += dt; const u = hopT / 0.45; hop = Math.sin(Math.PI * clamp(u, 0, 1)) * 0.05; if (u >= 1) hopT = -1; }

    let hipsY = 0.30 + bounce * 0.022 + hop;
    let bodySX = 1 + breath * 0.018, bodySY = 1 + breath * 0.010, bodySZ = 1 + breath * 0.018;
    let bodyYaw = scanCur;
    let bodyTilt = Math.sin(t * 1.3) * 0.025 - scanCur * 0.08;
    let bodyPitch = -bounce * 0.03;
    let rootY = 0, rootRotX = 0, rootSX = 1, rootSY = 1, rootSZ = 1;
    let aLU_x = rest.LU.x, aLU_z = rest.LU.z - Math.sin(t * 5.2 + 0.5) * 0.05 - bounce * 0.05;
    let aLF_x = rest.LF.x + Math.sin(t * 5.2) * 0.05, aLF_z = rest.LF.z;
    let aRU_x = rest.RU.x + Math.sin(t * 5.2 + 1.0) * 0.04, aRU_z = rest.RU.z + bounce * 0.05;
    let aRF_x = rest.RF.x, aRF_z = rest.RF.z;
    let kunaiSpin = twirl;
    let kunaiTilt = Math.sin(t * 3.1) * 0.08;
    let legCrouch = 0;
    let tailDrive = 0;
    let domeLag = Math.sin(t * 5.2 - 0.8) * 0.012;

    // ---------- click move ----------
    if (moveT >= 0) {
      moveT += dt;
      if (moveT > MOVE_DUR + 0.25) moveT = -1;
    }
    if (moveT >= 0) {
      const s = moveT;
      const crouch = smooth(0.0, 0.20, s) * (1 - smooth(0.20, 0.30, s));
      const flipU = clamp((s - 0.22) / 0.66, 0, 1);
      const air = Math.sin(Math.PI * flipU);
      const flipAng = -Math.PI * 2 * (flipU * flipU * (3 - 2 * flipU));
      const slash = smooth(0.88, 0.98, s) * (1 - smooth(1.02, 1.14, s));
      const land = smooth(0.86, 0.92, s) * (1 - smooth(1.05, 1.35, s));
      const landBounce = (s > 0.90) ? Math.exp(-(s - 0.90) * 6) * Math.sin((s - 0.90) * 22) : 0;
      const w = 1 - smooth(1.30, 1.55, s);

      rootY = lerp(rootY, air * 0.50, w);
      rootRotX = lerp(rootRotX, flipAng, w);
      const sq = crouch * 0.20 + land * 0.24 - air * 0.05;
      rootSY = lerp(rootSY, 1 - sq + landBounce * 0.05, w);
      rootSX = lerp(rootSX, 1 + sq * 0.6, w);
      rootSZ = lerp(rootSZ, 1 + sq * 0.6, w);
      hipsY = lerp(hipsY, 0.30 - crouch * 0.06 - land * 0.03, w);
      legCrouch = lerp(legCrouch, crouch + land * 0.8, w);
      bodyYaw = lerp(bodyYaw, 0, w);
      bodyTilt = lerp(bodyTilt, 0, w);

      // arms tuck in crouch/flip, right arm slashes across after landing
      aLU_z = lerp(aLU_z, rest.LU.z + crouch * 0.3 + air * 0.55, w);
      aLU_x = lerp(aLU_x, rest.LU.x - air * 0.6 - slash * 0.3, w);
      aRU_z = lerp(aRU_z, rest.RU.z - crouch * 0.3 - air * 0.7 + slash * 0.3, w);
      aRU_x = lerp(aRU_x, rest.RU.x - crouch * 0.4 - air * 0.4 - slash * 1.3, w);
      aRF_x = lerp(aRF_x, rest.RF.x - slash * 0.4, w);
      kunaiSpin = lerp(kunaiSpin, air * Math.PI * 2, w);
      kunaiTilt = lerp(kunaiTilt, -slash * 0.8, w);
      tailDrive = air * 0.9 + land * 0.6;
      bodySY = lerp(bodySY, 1 + air * 0.04, w);
    }

    // ---------- apply ----------
    root.position.y = rootY;
    flipPivot.rotation.x = rootRotX;
    root.scale.set(rootSX, rootSY, rootSZ);

    hips.position.y = hipsY;
    ball.scale.set(bodySX, bodySY, bodySZ);
    ball.rotation.y = bodyYaw;
    ball.rotation.z = bodyTilt;
    ball.rotation.x = bodyPitch;
    dome.position.y = domeLag;
    dome.rotation.z = Math.sin(t * 5.2 - 1.2) * 0.015;

    const hipDelta = hipsY - 0.30;
    for (const L of [legL, legR]) {
      // stretch legs so feet stay planted when hips rise; compress on crouch
      L.hipJ.scale.y = 1 + hipDelta * 3.0 - legCrouch * 0.35;
      L.foot.rotation.x = -legCrouch * 0.15;
    }

    armL.upper.rotation.set(aLU_x, rest.LU.y, aLU_z);
    armL.fore.rotation.set(aLF_x, rest.LF.y, aLF_z);
    armR.upper.rotation.set(aRU_x, rest.RU.y, aRU_z);
    armR.fore.rotation.set(aRF_x, rest.RF.y, aRF_z);
    kunaiSpinG.rotation.y = kunaiSpin;
    kunaiSpinG.rotation.x = kunaiTilt;

    for (const E of eyes) {
      E.white.scale.y = 0.80 * (1 - blink * 0.9);
    }

    // ---------- sash tail springs ----------
    const vy = (rootY + hipsY - prevY) / dt; prevY = rootY + hipsY;
    const vyaw = (bodyYaw - prevYaw) / dt; prevYaw = bodyYaw;
    velY = lerp(velY, vy, 0.5); velYaw = lerp(velYaw, vyaw, 0.5);
    const flutter = Math.sin(t * 7.0) * 0.10 + Math.sin(t * 11.3) * 0.05;
    for (const [Tl, S] of [[tailL, spr.L], [tailR, spr.R]]) {
      for (let i = 0; i < 3; i++) {
        // rotation.x positive lifts -Z end? we'll tune visually
        const tx = flutter * (0.6 + i * 0.4) + clamp(velY * 0.05, -0.6, 0.6) + tailDrive * (0.25 + i * 0.2) + Math.sin(t * 4.0 - i) * 0.04;
        const tz = Tl.side * (0.08 + Math.sin(t * 5.5 + i * 0.9) * 0.10) + clamp(-velYaw * 0.05, -0.5, 0.5);
        springStep(S[i], tx, tz, dt, 90 - i * 15, 7.5);
        Tl.segs[i].rotation.x = S[i].x;
        Tl.segs[i].rotation.y = S[i].z;
      }
    }
  }

  function trigger() {
    if (moveT >= 0) return;
    moveT = 0;
  }

  group.scale.setScalar(0.955); // ~1.0 unit tall

  let tris = 0;
  group.traverse(o => { if (o.isMesh) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });

  return { group, update, trigger, name: "Red Ninja", accent: "#dc3a3a", triangles: tris };
}
