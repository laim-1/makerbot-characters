// Watermelon Brute — hand-built procedural three.js character (v2 interface)
// Real geometry only: no textures, no images, no external models.
export default function create(ctx) {
  const THREE = ctx.THREE;
  const mat = ctx.mat;
  const outline = ctx.outline || (() => null);

  const group = new THREE.Group();

  // ---------------------------------------------------------------- helpers
  const V3 = THREE.Vector3;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeIn = (t) => t * t * t;
  const easeInOut = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  // Body (watermelon) radii; chest-local origin = body centre
  const RX = 0.385, RY = 0.305, RZ = 0.335;
  const BODY_Y = 0.475;           // world height of body centre
  const HIPS_Y = 0.19;
  const INF_O = 1.022;            // overalls shell inflation

  // direction (unit) -> point on inflated ellipsoid
  function ell(nx, ny, nz, inf, out) {
    const l = Math.hypot(nx, ny, nz) || 1;
    return out.set(nx / l * RX * inf, ny / l * RY * inf, nz / l * RZ * inf);
  }
  // surface frame at direction: returns {p, n, lon, lat}
  function surf(nx, ny, nz, inf) {
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const p = new V3(nx * RX * inf, ny * RY * inf, nz * RZ * inf);
    const n = new V3(nx / RX, ny / RY, nz / RZ).normalize();
    return { p, n, lon: Math.atan2(nx, nz), ny };
  }

  function mesh(geo, color, opts, doOutline, thick) {
    const m = new THREE.Mesh(geo, color && color.isMaterial ? color : mat(color, opts || {}));
    m.castShadow = true; m.receiveShadow = true;
    if (doOutline) outline(m, thick ?? 0.010);
    return m;
  }

  // ------------------------------------------------------------- watermelon
  // Vertex-coloured rind with wavy HORIZONTAL dark stripes.
  function makeRind() {
    const g = new THREE.SphereGeometry(1, 80, 56);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    const light = new THREE.Color('#62cf3a');
    const dark = new THREE.Color('#2b8f2a');
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const lon = Math.atan2(x, z);
      const lat = Math.asin(clamp(y, -1, 1));
      const w = 0.10 * Math.sin(lon * 5.0 + 0.7) + 0.05 * Math.sin(lon * 9.0 + lat * 2.0);
      const s = Math.sin((lat + w) * 15.0);
      const stripe = smooth(0.25, 0.75, s);
      c.copy(light).lerp(dark, stripe * 0.9);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      p.setXYZ(i, x * RX, y * RY, z * RZ);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }

  // ------------------------------------------------------------- hierarchy
  const hips = new THREE.Group(); hips.position.y = HIPS_Y; group.add(hips);
  const spine = new THREE.Group(); hips.add(spine);
  const chest = new THREE.Group(); chest.position.y = BODY_Y - HIPS_Y; spine.add(chest);
  const head = chest; // the watermelon body is the head

  const rindMat = mat('#ffffff'); rindMat.vertexColors = true;
  const rind = mesh(makeRind(), rindMat, null, true, 0.012);
  head.add(rind);

  // -------------------------------------------------------------- overalls
  // Dark shell covering sides/back and lower body; big green bib window in front.
  // Grid mesh whose boundary vertices are snapped exactly onto the coverage curve.
  const bibEdge = (lon) => {
    const a = Math.abs(lon);
    const front = -0.47 + 1.32 * smooth(0.50, 1.40, a);
    return lerp(front, 0.36, smooth(1.75, 2.75, a));
  };
  function makeOveralls() {
    const NL = 128, NT = 40;
    const latMin = -Math.PI / 2 + 0.02, latMax = 1.05;
    const pos = [], idx = [];
    const V = [];
    for (let j = 0; j <= NT; j++) {
      for (let i = 0; i <= NL; i++) {
        const lon = -Math.PI + (i / NL) * Math.PI * 2;
        let lat = latMin + (j / NT) * (latMax - latMin);
        const e = bibEdge(lon);
        const eLat = Math.asin(clamp(e, -1, 1));
        // snap rows adjacent to the edge exactly onto it (done below via neighbour test)
        V.push({ lon, lat, eLat });
      }
    }
    // each column spans from the bottom up to exactly the bib edge
    for (let k = 0; k < V.length; k++) {
      const v = V[k];
      const j = Math.floor(k / (NL + 1));
      v.lat = latMin + (j / NT) * (v.eLat - latMin);
    }
    for (const v of V) {
      const cl = Math.cos(v.lat);
      pos.push(Math.sin(v.lon) * cl * RX * INF_O, Math.sin(v.lat) * RY * INF_O, Math.cos(v.lon) * cl * RZ * INF_O);
    }
    for (let j = 0; j < NT; j++) for (let i = 0; i < NL; i++) {
      const a = j * (NL + 1) + i, b = a + 1, c = a + NL + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  const OVERALL = '#3d4050';
  const overalls = mesh(makeOveralls(), OVERALL, { side: THREE.DoubleSide }, false);
  head.add(overalls);
  // rim along the bib edge (rounded hem)
  {
    const pts = [];
    for (let i = 0; i <= 96; i++) {
      const lon = -Math.PI + (i / 96) * Math.PI * 2;
      const e = bibEdge(lon);
      const r = Math.sqrt(Math.max(0, 1 - e * e));
      pts.push(ell(Math.sin(lon) * r, e, Math.cos(lon) * r, INF_O + 0.004, new V3()));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    head.add(mesh(new THREE.TubeGeometry(curve, 160, 0.011, 6, true), OVERALL));
  }

  // straps: flattened bands running on the surface from bib top, over the shoulders, down the back
  function strap(s) {
    const dirs = [
      [s * 0.50, -0.44, 0.86],
      [s * 0.52, -0.25, 0.88],
      [s * 0.55, 0.26, 0.80],
      [s * 0.60, 0.58, 0.55],
      [s * 0.58, 0.86, 0.12],
      [s * 0.55, 0.80, -0.42],
      [s * 0.50, 0.48, -0.84],
      [s * 0.46, 0.22, -0.94],
    ];
    const curve = new THREE.CatmullRomCurve3(dirs.map(d => new V3(...d)), false, 'centripetal');
    const N = 40, W = 0.027, TH = 0.010;
    const pos = [], idx = [];
    const up = new V3(), side = new V3(), tg = new V3(), c = new V3();
    for (let i = 0; i <= N; i++) {
      const d = curve.getPoint(i / N);
      curve.getTangent(i / N, tg);
      const f = surf(d.x, d.y, d.z, INF_O);
      up.copy(f.n);
      side.crossVectors(tg, up).normalize();
      // 4 verts per ring: outer-left, outer-right, inner-right, inner-left
      const base = f.p;
      for (const [sw, sn] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
        c.copy(base).addScaledVector(side, sw * W).addScaledVector(up, sn * TH - TH * 0.35);
        pos.push(c.x, c.y, c.z);
      }
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) {
      const a = i * 4 + k, b = i * 4 + (k + 1) % 4, c2 = a + 4, d = b + 4;
      idx.push(a, c2, b, b, c2, d);
    }
    // caps
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return mesh(g, '#454960', { side: THREE.DoubleSide }, false);
  }
  head.add(strap(-1)); head.add(strap(1));

  // -------------------------------------------------------------- face (conformed to surface)
  const face = new THREE.Group(); head.add(face);
  // Build a flat shape as a patch that follows the ellipsoid: shape XY -> surface + offset
  function conform(geo, cx, cy, lift, scaleZ) {
    const p = geo.attributes.position;
    const n = new V3();
    for (let i = 0; i < p.count; i++) {
      const x = cx + p.getX(i), y = cy + p.getY(i);
      const q = 1 - (x / RX) ** 2 - (y / RY) ** 2;
      const zs = RZ * Math.sqrt(Math.max(0.02, q));
      const off = lift + p.getZ(i) * (scaleZ ?? 1);
      n.set(x / (RX * RX), y / (RY * RY), zs / (RZ * RZ)).normalize();
      p.setXYZ(i, x + n.x * off, y + n.y * off, zs + n.z * off);
    }
    geo.computeVertexNormals();
    return geo;
  }
  function facePatch(shape, cx, cy, lift, color, thick) {
    let geo;
    if (thick) geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 18 });
    else { geo = new THREE.ShapeGeometry(shape, 20); }
    geo = geo.toNonIndexed();
    conform(geo, cx, cy, lift, thick ? 0.5 : 1);
    const m = mesh(geo, color, { side: THREE.DoubleSide });
    face.add(m);
    return m;
  }

  // mouth
  const MY = -0.045;
  const lipShape = new THREE.Shape();
  lipShape.moveTo(-0.108, 0.028);
  lipShape.quadraticCurveTo(-0.075, 0.064, 0, 0.050);
  lipShape.quadraticCurveTo(0.075, 0.064, 0.108, 0.028);
  lipShape.quadraticCurveTo(0.120, -0.022, 0.072, -0.060);
  lipShape.quadraticCurveTo(0, -0.090, -0.072, -0.060);
  lipShape.quadraticCurveTo(-0.120, -0.022, -0.108, 0.028);
  const mouthGrp = new THREE.Group(); mouthGrp.position.set(0, MY, 0); face.add(mouthGrp);
  const lips = facePatch(lipShape, 0, MY, 0.0022, '#c3202b');
  mouthGrp.add(lips); lips.position.y -= MY; face.remove(lips);
  const innerShape = new THREE.Shape();
  innerShape.moveTo(-0.090, 0.024);
  innerShape.quadraticCurveTo(-0.062, 0.050, 0, 0.040);
  innerShape.quadraticCurveTo(0.062, 0.050, 0.090, 0.024);
  innerShape.quadraticCurveTo(0.098, -0.016, 0.060, -0.048);
  innerShape.quadraticCurveTo(0, -0.072, -0.060, -0.048);
  innerShape.quadraticCurveTo(-0.098, -0.016, -0.090, 0.024);
  const inner = facePatch(innerShape, 0, MY, 0.0036, '#5c0b14'); mouthGrp.add(inner); inner.position.y -= MY; face.remove(inner);
  const upTeethShape = new THREE.Shape();
  upTeethShape.moveTo(-0.088, 0.025);
  upTeethShape.quadraticCurveTo(0, 0.047, 0.088, 0.025);
  upTeethShape.lineTo(0.074, 0.012);
  upTeethShape.quadraticCurveTo(0, 0.000, -0.074, 0.012);
  upTeethShape.closePath();
  const upTeeth = facePatch(upTeethShape, 0, MY, 0.0046, '#fbf6e6'); mouthGrp.add(upTeeth); upTeeth.position.y -= MY; face.remove(upTeeth);
  const loTeethShape = new THREE.Shape();
  loTeethShape.moveTo(-0.066, -0.046);
  loTeethShape.quadraticCurveTo(0, -0.072, 0.066, -0.046);
  loTeethShape.quadraticCurveTo(0.05, -0.030, 0, -0.028);
  loTeethShape.quadraticCurveTo(-0.05, -0.030, -0.066, -0.046);
  const loTeeth = facePatch(loTeethShape, 0, MY, 0.0046, '#fbf6e6'); mouthGrp.add(loTeeth); loTeeth.position.y -= MY; face.remove(loTeeth);

  // eyes: angry dark slanted ovals, conformed
  const eyes = [];
  for (const s of [-1, 1]) {
    const es = new THREE.Shape();
    es.absellipse(0, 0, 0.024, 0.038, 0, Math.PI * 2, false, s * 0.22);
    const e = facePatch(es, s * 0.060, 0.062, 0.004, '#13210e');
    eyes.push(e);
  }
  // heavy brows angled down toward the middle
  for (const s of [-1, 1]) {
    const bs = new THREE.Shape();
    const L = 0.040, T = 0.015;
    bs.moveTo(-L, -T * 0.6); bs.lineTo(L, -T); bs.lineTo(L, T); bs.lineTo(-L, T * 0.8); bs.closePath();
    // rotate: inner end (toward centre) lower
    const pts = bs.getPoints();
    const ang = -s * 0.40;
    const rp = pts.map(p => new THREE.Vector2(p.x * Math.cos(ang) - p.y * Math.sin(ang), p.x * Math.sin(ang) + p.y * Math.cos(ang)));
    const rs = new THREE.Shape(rp);
    facePatch(rs, s * 0.070, 0.128, 0.004, '#1a3311', 0.010);
  }

  // -------------------------------------------------------------- belt & buckle
  const beltY = -0.165;
  const beltGrp = new THREE.Group(); beltGrp.position.y = beltY; head.add(beltGrp);
  const bk = Math.sqrt(Math.max(0, 1 - (beltY / RY) ** 2));
  {
    const belt = mesh(new THREE.CylinderGeometry(1, 1, 0.092, 64, 1, true), '#7a4a2a', { side: THREE.DoubleSide }, true, 0.008);
    belt.scale.set(RX * bk * 1.065, 1, RZ * bk * 1.065);
    beltGrp.add(belt);
    for (const yy of [-0.046, 0.046]) {
      const rim = mesh(new THREE.TorusGeometry(1, 0.011, 6, 64), '#5e3620');
      rim.rotation.x = Math.PI / 2;
      rim.scale.set(RX * bk * 1.065, RZ * bk * 1.065, 1);
      rim.position.y = yy;
      beltGrp.add(rim);
    }
    for (let i = 0; i < 2; i++) {
      const h = mesh(new THREE.CircleGeometry(0.010, 12), '#3e2414');
      const a = -0.80 - i * 0.26;
      h.position.set(Math.sin(a) * RX * bk * 1.07, 0, Math.cos(a) * RZ * bk * 1.07);
      h.lookAt(new V3(h.position.x * 2, 0, h.position.z * 2));
      beltGrp.add(h);
    }
    const zf = RZ * bk * 1.065;
    const buckle = new THREE.Group(); buckle.position.set(0, 0, zf - 0.002); beltGrp.add(buckle);
    const plate = mesh(new THREE.CylinderGeometry(0.074, 0.078, 0.014, 8), '#f2b82c', null, true, 0.005);
    plate.rotation.x = Math.PI / 2; plate.rotation.z = Math.PI / 8;
    buckle.add(plate);
    const ring1 = mesh(new THREE.TorusGeometry(0.051, 0.006, 6, 32), '#c98a14'); ring1.position.z = 0.012; buckle.add(ring1);
    const ring2 = mesh(new THREE.TorusGeometry(0.028, 0.006, 6, 24), '#c98a14'); ring2.position.z = 0.012; buckle.add(ring2);
    const dot = mesh(new THREE.SphereGeometry(0.012, 12, 8), '#ffd766'); dot.position.z = 0.013; dot.scale.z = 0.5; buckle.add(dot);
  }

  // -------------------------------------------------------------- arms
  const SKIN = '#e07a3a';
  const arms = {};
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'R' : 'L'; // character's right is -X (holds the mace)
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.345, -0.045, 0.0);
    head.add(shoulder);
    // shoulder ball blended into body
    const sb = mesh(new THREE.SphereGeometry(0.062, 16, 12), '#5cc936', null, true, 0.006);
    shoulder.add(sb);
    const upperArm = new THREE.Group(); shoulder.add(upperArm);
    const ua = mesh(new THREE.CapsuleGeometry(0.050, 0.075, 4, 14), '#5cc936', null, true, 0.007);
    ua.position.y = -0.055; upperArm.add(ua);
    const forearm = new THREE.Group(); forearm.position.y = -0.11; upperArm.add(forearm);
    const br = mesh(new THREE.CylinderGeometry(0.056, 0.050, 0.058, 16), '#4b3b2f', null, true, 0.006);
    br.position.y = -0.018; forearm.add(br);
    const brRim = mesh(new THREE.TorusGeometry(0.054, 0.008, 6, 16), '#d9a441');
    brRim.rotation.x = Math.PI / 2; brRim.position.y = 0.010; forearm.add(brRim);
    const hand = new THREE.Group(); hand.position.y = -0.066; forearm.add(hand);
    arms[side] = { shoulder, upperArm, forearm, hand, s };
  }
  // Left hand (character's left, +X): open palm with stubby fingers
  {
    const hand = arms.L.hand;
    const palm = mesh(new THREE.SphereGeometry(1, 18, 14), SKIN, null, true, 0.006);
    palm.scale.set(0.056, 0.050, 0.036); hand.add(palm);
    for (let f = 0; f < 3; f++) {
      const fg = mesh(new THREE.CapsuleGeometry(0.016, 0.024, 3, 8), SKIN);
      fg.position.set((f - 1) * 0.031, -0.046, 0.010);
      fg.rotation.x = -0.25;
      hand.add(fg);
    }
    const th = mesh(new THREE.CapsuleGeometry(0.017, 0.022, 3, 8), SKIN);
    th.position.set(-0.050, -0.010, 0.018);
    th.rotation.z = 0.9;
    hand.add(th);
  }
  // Right hand: closed fist gripping the mace handle (handle passes through the fist along Y)
  {
    const hand = arms.R.hand;
    const fist = mesh(new THREE.SphereGeometry(1, 18, 14), SKIN, null, true, 0.006);
    fist.scale.set(0.056, 0.052, 0.056); hand.add(fist);
    // knuckle ridges on the outer side
    for (let f = 0; f < 3; f++) {
      const kn = mesh(new THREE.SphereGeometry(0.019, 10, 8), SKIN);
      kn.position.set(-0.040, 0.022 - f * 0.024, 0.030);
      hand.add(kn);
    }
    const th = mesh(new THREE.CapsuleGeometry(0.017, 0.030, 3, 8), SKIN);
    th.position.set(0.0, 0.012, 0.050);
    th.rotation.z = Math.PI / 2;
    hand.add(th);
  }
  // rest pose
  arms.R.shoulder.rotation.z = -0.50;
  arms.R.shoulder.rotation.x = -0.10;
  arms.L.shoulder.rotation.z = 0.62;
  arms.L.shoulder.rotation.x = -0.05;
  arms.L.forearm.rotation.z = 0.25;
  arms.L.forearm.rotation.x = -0.35;

  // -------------------------------------------------------------- mace
  // Held in the right fist: handle runs through the fist, heads hang below.
  const mace = new THREE.Group();
  arms.R.hand.add(mace);
  {
    const handle = mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.21, 12), '#6e4628', null, true, 0.005);
    handle.position.y = -0.03; mace.add(handle);
    const pommel = mesh(new THREE.SphereGeometry(0.027, 12, 8), '#d9a441');
    pommel.position.y = 0.072; mace.add(pommel);
    const IRON = '#3c3c44', SPIKE = '#d9a441';
    function spikedBall(r, nSpikes, seed, skipDir) {
      const g = new THREE.Group();
      g.add(mesh(new THREE.SphereGeometry(r, 24, 16), IRON, null, true, 0.008));
      const ga = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < nSpikes; i++) {
        const y = 1 - (i / (nSpikes - 1)) * 2;
        const rr = Math.sqrt(1 - y * y);
        const th = ga * (i + seed);
        const d = new V3(Math.cos(th) * rr, y, Math.sin(th) * rr);
        if (skipDir && d.dot(skipDir) > 0.72) continue;
        const sp = mesh(new THREE.ConeGeometry(r * 0.30, r * 0.60, 7), SPIKE, null, true, 0.004);
        sp.position.copy(d).multiplyScalar(r * 1.12);
        sp.quaternion.setFromUnitVectors(new V3(0, 1, 0), d);
        g.add(sp);
      }
      return g;
    }
    const headA = spikedBall(0.092, 14, 0, new V3(0, -0.6, 0.8));
    headA.position.y = -0.155; mace.add(headA);
    const headB = spikedBall(0.104, 18, 3, new V3(0, 0.55, -0.83));
    headB.position.set(0, -0.255, 0.075); mace.add(headB);
    const capZ = 0.075 + 0.099;
    const cap = mesh(new THREE.CylinderGeometry(0.066, 0.074, 0.018, 24), '#4a4a52');
    cap.rotation.x = Math.PI / 2; cap.position.set(0, -0.255, capZ); mace.add(cap);
    const capRing = mesh(new THREE.TorusGeometry(0.044, 0.007, 6, 24), '#2a2a30');
    capRing.position.set(0, -0.255, capZ + 0.010); mace.add(capRing);
    const csp = mesh(new THREE.ConeGeometry(0.026, 0.055, 8), SPIKE, null, true, 0.004);
    csp.rotation.x = Math.PI / 2; csp.position.set(0, -0.255, capZ + 0.036); mace.add(csp);
    // collar where handle meets head
    const collar = mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.03, 12), '#2e2e34');
    collar.position.y = -0.085; mace.add(collar);
  }

  // -------------------------------------------------------------- legs
  const legs = {};
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'R' : 'L';
    const hip = new THREE.Group(); hip.position.set(s * 0.135, -0.015, 0.0); hips.add(hip);
    const cuff = mesh(new THREE.CylinderGeometry(0.074, 0.070, 0.075, 16), OVERALL, null, true, 0.006);
    cuff.position.y = -0.035; hip.add(cuff);
    const shin = mesh(new THREE.CylinderGeometry(0.046, 0.045, 0.07, 14), '#b9653a');
    shin.position.y = -0.085; hip.add(shin);
    const foot = new THREE.Group(); foot.position.y = -0.10; hip.add(foot);
    const boot = mesh(new THREE.SphereGeometry(1, 20, 14), '#8a4a2c', null, true, 0.007);
    boot.scale.set(0.064, 0.052, 0.086); boot.position.set(0, -0.022, 0.020); foot.add(boot);
    const sole = mesh(new THREE.CylinderGeometry(1, 1, 0.018, 20), '#5e301c');
    sole.scale.set(0.066, 1, 0.088); sole.position.set(0, -0.058, 0.020); foot.add(sole);
    legs[side] = { hip, foot };
  }

  // -------------------------------------------------------------- vine + flower
  const vineRoot = new THREE.Group();
  vineRoot.position.set(-0.20, 0.235, -0.03);
  head.add(vineRoot);
  const vineSegs = [];
  {
    let parent = vineRoot;
    const segDefs = [
      [[0, 0, 0], [-0.03, 0.07, 0.0], [-0.02, 0.13, 0.0]],
      [[-0.02, 0.13, 0.0], [0.04, 0.17, 0.0], [0.10, 0.15, 0.0]],
      [[0.10, 0.15, 0.0], [0.15, 0.19, 0.0], [0.13, 0.25, 0.0]],
      [[0.13, 0.25, 0.0], [0.09, 0.27, 0.0], [0.07, 0.23, 0.0]],
    ];
    let prevOrigin = new V3(0, 0, 0);
    segDefs.forEach((pts, idx) => {
      const origin = new V3(...pts[0]);
      const seg = new THREE.Group();
      seg.position.copy(origin).sub(prevOrigin);
      parent.add(seg);
      const local = pts.map(p => new V3(...p).sub(origin));
      const curve = new THREE.CatmullRomCurve3(local, false, 'centripetal');
      const r = 0.021 - idx * 0.0035;
      seg.add(mesh(new THREE.TubeGeometry(curve, 14, r, 7, false), '#5fcf3a', null, true, 0.004));
      seg.add(mesh(new THREE.SphereGeometry(r * 1.05, 10, 8), '#5fcf3a'));
      vineSegs.push(seg);
      parent = seg; prevOrigin = origin;
    });
    // leaves around the vine base / stem
    for (const [x, y, rz] of [[-0.065, 0.045, 1.0], [0.055, 0.03, -0.9], [-0.03, 0.10, 2.5], [0.03, -0.01, -2.2]]) {
      const leaf = mesh(new THREE.SphereGeometry(1, 12, 8), '#49b32f', null, true, 0.004);
      leaf.scale.set(0.022, 0.052, 0.010);
      leaf.position.set(x, y, 0.02);
      leaf.rotation.set(0.2, 0, rz);
      vineRoot.add(leaf);
    }
    const flower = new THREE.Group();
    flower.position.set(-0.085, 0.115, 0.03);
    vineRoot.add(flower);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const petal = mesh(new THREE.SphereGeometry(1, 12, 8), '#f6cf2e', null, true, 0.004);
      petal.scale.set(0.028, 0.044, 0.011);
      petal.position.set(Math.cos(a) * 0.040, Math.sin(a) * 0.040, 0);
      petal.rotation.z = a - Math.PI / 2;
      flower.add(petal);
    }
    const fc = mesh(new THREE.SphereGeometry(0.020, 12, 8), '#e8a81c');
    fc.position.z = 0.008; fc.scale.z = 0.6; flower.add(fc);
    vineSegs.flower = flower;
  }

  // -------------------------------------------------------------- animation state
  let moveT = -1;
  const MOVE_LEN = 1.5;
  let queued = false;
  const mk = () => ({ x: 0, v: 0 });
  const spr = { maceX: mk(), maceZ: mk(), vine: [mk(), mk(), mk(), mk()], vineZ: [mk(), mk(), mk(), mk()], belly: mk() };
  function step(s, target, k, d, dt) { s.v += ((target - s.x) * k - s.v * d) * dt; s.x += s.v * dt; }
  let nextBlink = 2.0, blinkT = -1;

  // impact FX pool
  const fx = new THREE.Group(); group.add(fx);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 40), new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.006; ring.visible = false; fx.add(ring);
  const dust = [];
  for (let i = 0; i < 7; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), mat('#cdbfa0', { transparent: true, opacity: 0.0 }));
    d.visible = false; fx.add(d); dust.push(d);
  }

  const R0 = { z: arms.R.shoulder.rotation.z, x: arms.R.shoulder.rotation.x };
  const L0 = { z: arms.L.shoulder.rotation.z, x: arms.L.shoulder.rotation.x };
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qWant = new THREE.Quaternion();
  const maceMeshes = []; mace.traverse(o => { if (o.isMesh && o.material.side !== THREE.BackSide) maceMeshes.push(o); });
  const _gv = new V3(), _gd = new V3(), _gaxis = new V3(), _upY = new V3(0, 1, 0), _gq = new THREE.Quaternion(), _grot = new THREE.Quaternion(), _pq2 = new THREE.Quaternion(), _qt = new THREE.Quaternion(), _gsave = new THREE.Quaternion();
  const _sp = new V3(), _hp = new V3(), _armDir = new V3(), _dIdle = new V3(), _dSwing = new V3(), _dWant = new V3(), _down = new V3(0, -1, 0), _aimDir = new V3(), _aimLocal = new V3(), _pq = new THREE.Quaternion(), _aimQ = new THREE.Quaternion();
  const _wp = new V3();

  let prevArmAngle = null, prevHipsX = 0, prevChestRX = 0, prevHipsY = HIPS_Y;
  let impactLatch = false;

  function update(t, dt) {
    dt = clamp(dt || 0.016, 0.0001, 0.05);

    if (moveT < 0 && queued) { queued = false; moveT = 0; }
    let m = -1;
    if (moveT >= 0) { moveT += dt; m = moveT / MOVE_LEN; if (moveT >= MOVE_LEN) { moveT = -1; impactLatch = false; } }

    // phases (fraction of 1.5 s): wind-up 0..0.36, hold ..0.44, slam 0.44..0.57, impact .., recover 0.74..1
    let raise = 0, down = 0, recover = 0, impact = false;
    if (m >= 0) {
      raise = m < 0.36 ? easeInOut(m / 0.36) : 1;
      if (m >= 0.44) down = m < 0.57 ? easeIn((m - 0.44) / 0.13) : 1;
      if (m >= 0.57) impact = true;
      if (m >= 0.74) recover = easeInOut(clamp((m - 0.74) / 0.26, 0, 1));
    }
    const w = m >= 0 ? 1 - recover : 0;
    const up = raise * (1 - down);   // overhead amount

    // ---------------- idle ----------------
    const breath = Math.sin(t * 1.9);
    const shift = Math.sin(t * 0.75);

    let hipsX = shift * 0.022;
    let hipsY = HIPS_Y - 0.004 * Math.abs(Math.cos(t * 0.75));
    let hipsRZ = -shift * 0.035;
    let hipsRX = 0;
    let belly = 1 + breath * 0.030;
    let chestRX = -breath * 0.018;
    let chestRZ = shift * 0.02;
    let chestRY = Math.sin(t * 0.5) * 0.04;

    // right arm idle: slight sway, mace held out to the side
    let rArmX = R0.x + Math.sin(t * 1.9 + 0.8) * 0.04;
    let rArmZ = R0.z - 0.10 + Math.sin(t * 1.9) * 0.025;
    let lArmX = L0.x + Math.sin(t * 1.9 + 1.2) * 0.06;
    let lArmZ = L0.z + Math.sin(t * 1.9 + 0.4) * 0.035 + shift * 0.04;

    // ---------------- move overlays ----------------
    let squashY = 1, squashXZ = 1;
    let fxT = -1;
    if (m >= 0) {
      // wind-up: crouch a touch then rise, lean back; slam: drop down & lean forward
      hipsRX += (-0.14 * up + 0.15 * down) * w;
      hipsY += (0.025 * up + 0.012 * down) * w;
      chestRX += (-0.16 * up + 0.26 * down) * w;
      // right arm: overhead (rotate back/up ~ +3.0 around X? we'll use negative for forward) 
      // rotation.x negative swings the hanging arm toward +Z (forward) and up.
      const target = lerp(2.75 * up, -1.0, down);
      rArmX = lerp(rArmX, target, w);
      rArmZ = lerp(rArmZ, lerp(-0.22, -0.62, down), w * Math.max(up, down));
      lArmZ = lerp(lArmZ, L0.z + 0.35 * up - 0.05 * down, w);
      lArmX = lerp(lArmX, L0.x - 0.3 * up + 0.3 * down, w);
      if (impact) {
        const it = (m - 0.57) / 0.43;
        fxT = (m - 0.57) * MOVE_LEN;
        const sq = Math.exp(-it * 5.0) * Math.cos(it * 22.0);
        squashY = 1 - 0.15 * sq * (1 - recover);
        squashXZ = 1 + 0.10 * sq * (1 - recover);
        if (!impactLatch) { impactLatch = true; spr.belly.v -= 3.2; spr.vine.forEach((s, i) => s.v += 2.5 + i); }
      }
    }
    step(spr.belly, 0, 140, 7.5, dt);

    // ---------------- apply body ----------------
    hips.position.set(hipsX, hipsY, 0);
    hips.rotation.set(hipsRX, 0, hipsRZ);
    chest.rotation.set(chestRX, chestRY, chestRZ);
    const jig = spr.belly.x;
    chest.scale.set(belly * squashXZ * (1 - jig * 0.5), belly * squashY * (1 + jig), belly * squashXZ * (1 - jig * 0.5));

    arms.R.shoulder.rotation.set(rArmX, 0, rArmZ);
    if (m >= 0 && w > 0) {
      // aim the right arm explicitly: overhead (up, slightly back & out) -> slam (forward & down)
      _aimDir.set(lerp(-0.30, -0.28, down), lerp(0.93, -0.62, down), lerp(-0.22, 0.72, down)).normalize();
      arms.R.shoulder.parent.getWorldQuaternion(_pq);
      _aimLocal.copy(_aimDir).applyQuaternion(_pq.invert());
      _aimQ.setFromUnitVectors(_down, _aimLocal);
      arms.R.shoulder.quaternion.slerp(_aimQ, w);
    }
    arms.L.shoulder.rotation.set(lArmX, 0, lArmZ);

    const legRz = shift * 0.03;
    legs.L.hip.rotation.z = legRz; legs.R.hip.rotation.z = legRz;
    legs.L.foot.rotation.z = -legRz - hipsRZ; legs.R.foot.rotation.z = -legRz - hipsRZ;

    // ---------------- mace: gripped in the fist; hangs with weight in idle, follows the arm in the swing ----------------
    const handW = arms.R.hand;
    handW.updateWorldMatrix(true, false);
    handW.getWorldQuaternion(_q);
    arms.R.shoulder.getWorldPosition(_sp);
    handW.getWorldPosition(_hp);
    _armDir.copy(_hp).sub(_sp).normalize();          // shoulder -> hand
    const armAngle = rArmX + chestRX + hipsRX;
    const dArm = prevArmAngle === null ? 0 : armAngle - prevArmAngle;
    prevArmAngle = armAngle;
    spr.maceX.v += dArm * 6.0;
    spr.maceZ.v += -(hipsX - prevHipsX) * 25.0; prevHipsX = hipsX;
    step(spr.maceX, 0, 45, 4.5, dt);
    step(spr.maceZ, 0, 40, 4.2, dt);

    // idle: hanging down, tilted outward to the character's right
    _dIdle.set(-0.42, -1, 0.10).normalize();
    // swing: mace continues the arm (handle in fist, heads beyond the hand)
    _dSwing.copy(_armDir);
    const swingAlign = m >= 0 ? Math.max(down, up) * w : 0;
    _dWant.copy(_dIdle).lerp(_dSwing, swingAlign).normalize();
    // world orientation: local -Y (toward heads) maps to _dWant
    _qWant.setFromUnitVectors(_down, _dWant);
    // express in hand-local space
    _q2.copy(_q).invert();
    mace.quaternion.copy(_q2).multiply(_qWant);
    const dg = 1 - swingAlign;
    mace.rotateX((Math.sin(t * 1.5) * 0.05 + spr.maceX.x) * dg);
    mace.rotateZ((Math.sin(t * 1.1 + 1.0) * 0.06 + spr.maceZ.x) * dg);

    // ground guard: if any mace part dips under the floor, swing the mace up about the grip (stays gripped)
    {
      const lowest = () => {
        mace.updateWorldMatrix(true, true);
        let lo = 1e9;
        for (let k = 0; k < maceMeshes.length; k++) {
          const mm = maceMeshes[k];
          const pos = mm.geometry.attributes.position;
          for (let i = 0; i < pos.count; i += 2) {
            _gv.fromBufferAttribute(pos, i).applyMatrix4(mm.matrixWorld);
            if (_gv.y < lo) lo = _gv.y;
          }
        }
        return lo;
      };
      let low = lowest();
      for (let iter = 0; iter < 14 && low < 0.003; iter++) {
        mace.getWorldQuaternion(_gq);
        _gd.set(0, -1, 0).applyQuaternion(_gq);            // grip -> heads (world)
        _gaxis.crossVectors(_gd, _upY);
        if (_gaxis.lengthSq() < 1e-6) _gaxis.set(1, 0, 0); else _gaxis.normalize();
        // world rotation that lifts the heads: choose sign by testing
        mace.parent.getWorldQuaternion(_pq2);
        const q0 = _gsave.copy(mace.quaternion);
        let bestSign = 0, bestLow = low;
        for (const sgn of [1, -1]) {
          _grot.setFromAxisAngle(_gaxis, sgn * 0.08);
          // local = parentInv * R * parent * local0
          _qt.copy(_pq2).invert().multiply(_grot).multiply(_pq2).multiply(q0);
          mace.quaternion.copy(_qt);
          const l2 = lowest();
          if (l2 > bestLow) { bestLow = l2; bestSign = sgn; }
        }
        mace.quaternion.copy(q0);
        if (bestSign === 0) break;
        _grot.setFromAxisAngle(_gaxis, bestSign * 0.08);
        _qt.copy(_pq2).invert().multiply(_grot).multiply(_pq2).multiply(q0);
        mace.quaternion.copy(_qt);
        low = lowest();
      }
    }

    // ---------------- vine springs ----------------
    const dChest = chestRX - prevChestRX; prevChestRX = chestRX;
    const dHy = hipsY - prevHipsY; prevHipsY = hipsY;
    for (let i = 0; i < 4; i++) {
      spr.vine[i].v += -dChest * (10 + i * 6) - dHy * (20 + i * 10);
      step(spr.vine[i], Math.sin(t * 1.9 - i * 0.7) * 0.05, 60 - i * 6, 4.0 - i * 0.4, dt);
      step(spr.vineZ[i], Math.sin(t * 1.3 - i * 0.6) * 0.04 + shift * 0.05, 55 - i * 6, 4.0, dt);
      vineSegs[i].rotation.x = spr.vine[i].x * (i === 0 ? 0.6 : 1);
      vineSegs[i].rotation.z = spr.vineZ[i].x;
    }
    vineSegs.flower.rotation.z = Math.sin(t * 2.1) * 0.08 + spr.vine[2].x;

    // ---------------- blink ----------------
    if (blinkT < 0 && t > nextBlink) { blinkT = 0; nextBlink = t + 2.2 + Math.random() * 2.5; }
    let lid = 1;
    if (blinkT >= 0) {
      blinkT += dt;
      lid = Math.max(0.08, 1 - Math.sin(Math.PI * clamp(blinkT / 0.16, 0, 1)));
      if (blinkT > 0.16) blinkT = -1;
    }
    eyes[0].scale.y = lid; eyes[1].scale.y = lid;

    // mouth roar during slam
    let roar = 1;
    if (m >= 0) roar = 1 + 0.22 * down * w + 0.08 * up * w;
    mouthGrp.scale.setScalar(roar);

    // ---------------- impact FX at the mace head ----------------
    if (fxT >= 0 && fxT < 0.6) {
      const k = fxT / 0.6;
      mace.getWorldPosition(_wp);
      const ix = -0.36 + hipsX, iz = 0.36;
      ring.visible = true;
      const rs = 0.08 + easeOut(k) * 0.40;
      ring.scale.set(rs, rs, rs);
      ring.material.opacity = 0.85 * (1 - k);
      ring.position.set(ix, 0.006, iz);
      for (let i = 0; i < dust.length; i++) {
        const d = dust[i]; d.visible = true;
        const a = (i / dust.length) * Math.PI * 2 + 0.4;
        const rr = 0.06 + easeOut(k) * 0.25;
        d.position.set(ix + Math.cos(a) * rr, 0.02 + Math.sin(k * Math.PI) * 0.08, iz + Math.sin(a) * rr * 0.7);
        d.scale.setScalar(0.035 * (1 - k * 0.6) * (0.7 + 0.3 * (i % 3)));
        d.material.opacity = 0.8 * (1 - k);
      }
    } else {
      ring.visible = false;
      for (let i = 0; i < dust.length; i++) dust[i].visible = false;
    }
  }

  function trigger() {
    if (moveT >= 0) { queued = true; return; }
    moveT = 0;
  }

  update(0, 0.016);
  return { group, update, trigger, name: 'Watermelon Brute', accent: '#5fcf3a' };
}
