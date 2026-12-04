/**
 * Tayo / Eko Street Run — original authored character, 2026.
 *
 * Provenance: every silhouette, vertex profile, textile mark and animation curve
 * in this module was authored for Eko Run. No downloaded mesh, scanned likeness,
 * stock texture, commercial character or third-party animation is incorporated.
 * The existing Tayo identity and four original outfit IDs are preserved.
 *
 * Metres, Y up, facing -Z. The caller owns root.position and root.rotation.
 * This adapter reads snapshots only. Its IK, cloth and expression never enter
 * collision or simulation. time and dt are seconds. No timers or DOM are owned.
 */
export function createTayo(THREE) {
  const TAU = Math.PI * 2;
  const CONTACT_DISTANCE = .72;
  const cadenceFor = speed => Math.max(1.65, Math.min(2.35, 1.65 + (speed - 8) * .045));
  const strideFor = speed => Math.max(4.4, speed / cadenceFor(speed));
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = v => { const t = clamp(v); return t * t * (3 - 2 * t); };
  const number = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
  const root = new THREE.Group();
  root.name = 'Tayo / original tailored runner';
  const motion = new THREE.Group(); motion.name = 'cosmetic motion'; root.add(motion);
  const geometries = new Set(), materials = new Set(), meshes = [];
  const bones = [], joints = {}, rest = {}, indices = {};
  let disposed = false;

  function bone(name, parent, x, y, z) {
    const b = new THREE.Bone(); b.name = name;
    const p = parent ? rest[parent.name] : [0, 0, 0];
    b.position.set(x - p[0], y - p[1], z - p[2]);
    (parent || motion).add(b);
    indices[name] = bones.length; bones.push(b); joints[name] = b; rest[name] = [x, y, z];
    return b;
  }
  const pelvis = bone('pelvis', null, 0, .94, 0);
  const spine = bone('spine', pelvis, 0, 1.10, 0);
  const chest = bone('chest', spine, 0, 1.345, 0);
  const neck = bone('neck', chest, 0, 1.48, 0);
  const head = bone('head', neck, 0, 1.545, -.005);
  const arms = [], legs = [];
  for (const [side, s] of [['left', -1], ['right', 1]]) {
    const clavicle = bone(`${side}-clavicle`, chest, s * .145, 1.365, 0);
    const upper = bone(`${side}-shoulder`, clavicle, s * .243, 1.39, 0);
    const elbow = bone(`${side}-elbow`, upper, s * .243, 1.14, 0);
    const wrist = bone(`${side}-wrist`, elbow, s * .243, .92, 0);
    arms.push({ side, s, clavicle, upper, elbow, wrist });
    const hip = bone(`${side}-hip`, pelvis, s * .118, .94, 0);
    const knee = bone(`${side}-knee`, hip, s * .118, .52, 0);
    const ankle = bone(`${side}-ankle`, knee, s * .118, .10, 0);
    const toe = bone(`${side}-toe`, ankle, s * .118, .055, -.13);
    legs.push({ side, s, hip, knee, ankle, toe });
  }
  const bag = bone('satchel spring', pelvis, .232, 1.105, .155);
  const drape = bone('tailored garment hem', pelvis, 0, .94, 0);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  skeleton.calculateInverses();

  const outfitIds = Object.freeze([
    'lagos-streetwear', 'yoruba-agbada-fila', 'igbo-isi-agu-red-cap', 'hausa-baban-riga-cap'
  ]);
  const aliases = { street: outfitIds[0], adire: outfitIds[1], sunset: outfitIds[2], heritage: outfitIds[3] };
  const palettes = {
    [outfitIds[0]]: { jacket: 0x009b9a, shadow: 0x096c72, pants: 0x23374b, accent: 0xffc65a, thread: 0x88d8cc, shirt: 0xf9edcd },
    [outfitIds[1]]: { jacket: 0x214d94, shadow: 0x17396d, pants: 0xd5d1c1, accent: 0xf0cf83, thread: 0x87bad1, shirt: 0xe7dcb8 },
    [outfitIds[2]]: { jacket: 0x4a292e, shadow: 0x2e2029, pants: 0x312a36, accent: 0xd7b77b, thread: 0xc2a978, shirt: 0xcbb681 },
    [outfitIds[3]]: { jacket: 0x167e79, shadow: 0x0e585a, pants: 0xd8c8a6, accent: 0xe9d4a4, thread: 0xb2d8c6, shirt: 0xf0ddb3 }
  };
  let activeOutfit = outfitIds[0];
  const fixed = {
    skin: 0x8d583c, skinLight: 0x9c6648, skinShadow: 0x754330,
    hair: 0x171c24, hairLight: 0x252b33, lip: 0x6b3934,
    shoe: 0xf5e5c2, sole: 0xeee3cf, rubber: 0x233746, bag: 0x16383f,
    white: 0xfff4e0, iris: 0x281f25, buckle: 0xe5ba66
  };
  const colorCache = new Map();
  function colorFor(role) {
    const hex = typeof role === 'number' ? role : (palettes[activeOutfit][role] ?? fixed[role] ?? 0xffffff);
    if (!colorCache.has(hex)) colorCache.set(hex, new THREE.Color(hex));
    return colorCache.get(hex);
  }
  function weighted(a, b, t) {
    const u = clamp(t);
    return u <= .0001 ? [[a, 1]] : u >= .9999 ? [[b, 1]] : [[a, 1 - u], [b, u]];
  }
  const one = name => [[name, 1]];
  const torsoWeight = y => y < 1.11
    ? weighted('pelvis', 'spine', (y - .96) / .15)
    : weighted('spine', 'chest', (y - 1.12) / .25);
  const limbWeight = (side, y, arm = false) => {
    if (arm) return y > 1.35 ? weighted(`${side}-shoulder`, 'chest', smooth((y - 1.35) / .08) * .78)
      : y > 1.20 ? one(`${side}-shoulder`)
      : y > 1.08 ? weighted(`${side}-shoulder`, `${side}-elbow`, (1.20 - y) / .12)
      : y > .96 ? one(`${side}-elbow`)
      : weighted(`${side}-elbow`, `${side}-wrist`, (.96 - y) / .055);
    if (y > .90) return weighted('pelvis', `${side}-hip`, (1.01 - y) / .11);
    if (y > .59) return one(`${side}-hip`);
    if (y > .45) return weighted(`${side}-hip`, `${side}-knee`, (.59 - y) / .14);
    if (y > .18) return one(`${side}-knee`);
    return weighted(`${side}-knee`, `${side}-ankle`, (.18 - y) / .08);
  };

  // Each builder is a single vertex-colour draw. Broad surfaces are lofted from
  // original garment/anatomy profiles; elbow and knee rings blend real bones.
  function builder() { return { p: [], c: [], i: [], si: [], sw: [], roles: [], surfaces: 0 }; }
  function vertex(b, x, y, z, role, weights) {
    const n = b.p.length / 3, col = colorFor(role);
    b.p.push(x, y, z); b.c.push(col.r, col.g, col.b); b.roles.push(role);
    const w = weights || one('pelvis');
    for (let k = 0; k < 4; k++) { b.si.push(w[k] ? indices[w[k][0]] : 0); b.sw.push(w[k] ? w[k][1] : 0); }
    return n;
  }
  function triangle(b, a, c, d) { b.i.push(a, c, d); }
  function loft(b, rings, sides, role, weight = torsoWeight, deform) {
    const start = b.p.length / 3;
    rings.forEach((r, k) => {
      for (let j = 0; j < sides; j++) {
        const a = j / sides * TAU, sin = Math.sin(a), cos = Math.cos(a), power = r.power ?? 1;
        let p = [r.x + Math.sign(sin) * Math.pow(Math.abs(sin), power) * r.rx,
          r.y, r.z + Math.sign(cos) * Math.pow(Math.abs(cos), power) * r.rz];
        if (deform) p = deform(p, a, k, r);
        vertex(b, ...p, typeof role === 'function' ? role(p, a, k) : role,
          typeof weight === 'function' ? weight(p[1], p, k) : weight);
      }
    });
    for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < sides; j++) {
      const a = start + k * sides + j, c = start + k * sides + (j + 1) % sides;
      triangle(b, a, c, a + sides); triangle(b, c, c + sides, a + sides);
    }
    for (const [k, reverse] of [[0, true], [rings.length - 1, false]]) {
      const r = rings[k], p = [r.x, r.y, r.z];
      const center = vertex(b, ...p, typeof role === 'function' ? role(p, 0, k) : role,
        typeof weight === 'function' ? weight(r.y, p, k) : weight);
      for (let j = 0; j < sides; j++) {
        const a = start + k * sides + j, c = start + k * sides + (j + 1) % sides;
        reverse ? triangle(b, center, c, a) : triangle(b, center, a, c);
      }
    }
    b.surfaces++;
  }
  function ellipsoid(b, center, scale, role, weights, sides = 14, rows = 7) {
    const rings = [];
    for (let k = 0; k <= rows; k++) {
      const t = k / rows * Math.PI;
      rings.push({ x: center[0], y: center[1] - Math.cos(t) * scale[1], z: center[2],
        rx: Math.max(.0003, Math.sin(t) * scale[0]), rz: Math.max(.0003, Math.sin(t) * scale[2]) });
    }
    loft(b, rings, sides, role, weights);
  }
  function tube(b, points, radius, role, weights, segments = 9, sides = 6) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const start = b.p.length / 3, up = new THREE.Vector3(), cross = new THREE.Vector3(), bin = new THREE.Vector3();
    for (let k = 0; k <= segments; k++) {
      const t = k / segments, p = curve.getPoint(t), tangent = curve.getTangent(t);
      up.set(0, Math.abs(tangent.y) > .85 ? 0 : 1, Math.abs(tangent.y) > .85 ? 1 : 0);
      cross.crossVectors(tangent, up).normalize(); bin.crossVectors(tangent, cross).normalize();
      const r = typeof radius === 'function' ? radius(t) : radius;
      for (let j = 0; j < sides; j++) {
        const a = j / sides * TAU, q = p.clone().addScaledVector(cross, Math.cos(a) * r).addScaledVector(bin, Math.sin(a) * r);
        vertex(b, q.x, q.y, q.z, role, typeof weights === 'function' ? weights(p.y, p.toArray(), t) : weights);
      }
    }
    for (let k = 0; k < segments; k++) for (let j = 0; j < sides; j++) {
      const a = start + k * sides + j, c = start + k * sides + (j + 1) % sides;
      triangle(b, a, c, a + sides); triangle(b, c, c + sides, a + sides);
    }
    b.surfaces++;
  }
  function patch(b, points, role, weights, reverse = false) {
    const start = b.p.length / 3;
    points.forEach(p => vertex(b, ...p, role, typeof weights === 'function' ? weights(p[1], p) : weights));
    for (let i = 1; i < points.length - 1; i++) {
      reverse ? triangle(b, start, start + i + 1, start + i) : triangle(b, start, start + i, start + i + 1);
    }
    b.surfaces++;
  }
  function pillow(b, x, y, z, w, h, d, role, weights) {
    loft(b, [
      { x, y: y - h / 2, z, rx: w * .41, rz: d * .39, power: .48 },
      { x, y: y - h / 2 + Math.min(.025, h / 5), z, rx: w / 2, rz: d / 2, power: .48 },
      { x, y: y + h / 2 - Math.min(.025, h / 5), z, rx: w / 2, rz: d / 2, power: .48 },
      { x, y: y + h / 2, z, rx: w * .41, rz: d * .39, power: .48 }
    ], 16, role, weights);
  }
  function makeMesh(b, name, material, parent = motion, skinned = true) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    if (skinned) {
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(b.si, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(b.sw, 4));
    }
    geo.setIndex(b.i); geo.computeVertexNormals();
    geo.userData.colorRoles = b.roles;
    geo.userData.authoredSurfaces = b.surfaces;
    geometries.add(geo);
    const mesh = skinned ? new THREE.SkinnedMesh(geo, material) : new THREE.Mesh(geo, material);
    mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true;
    // This sole protagonist is always near the camera. A bind-pose bounding
    // sphere must not cull an extended jump or menu pose.
    mesh.frustumCulled = false;
    parent.add(mesh); meshes.push(mesh);
    if (skinned) mesh.bind(skeleton);
    return mesh;
  }
  function material(roughness, metalness = 0) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness }); materials.add(m); return m;
  }
  const clothMaterial = material(.81), skinMaterial = material(.65), hairMaterial = material(.91);
  const trimMaterial = material(.64, .05), eyeMaterial = material(.36);
  const cloth = builder(), jacket = builder(), jacketTrim = builder(), skin = builder(), hair = builder(), crown = builder(), trim = builder(), carry = builder();

  // Athletic, tailored bomber: chest volume, armholes, fitted rib hem, collar.
  const torsoProfile = [
    [.917, .173, .112], [.932, .184, .125], [.962, .184, .128], [1.00, .181, .126], [1.07, .184, .130],
    [1.17, .198, .136], [1.29, .213, .137], [1.37, .215, .126],
    [1.405, .218, .113], [1.432, .193, .098], [1.452, .120, .079], [1.466, .077, .066]
  ];
  loft(jacket, torsoProfile.map(([y, rx, rz]) => ({ x: 0, y, z: 0, rx, rz, power: .97 })), 28,
    p => p[1] < .955 || (p[1] >= 1.29 && p[1] <= 1.405 && p[2] > .04) ? 'shadow' : 'jacket');
  function surfaceOn(profile, x, y, facing = -1, lift = .0045, power = .97, centerZ = 0) {
    let lo = profile[0], hi = profile[1];
    for (let i = 1; i < profile.length; i++) {
      hi = profile[i]; lo = profile[i - 1]; if (hi[0] >= y) break;
    }
    const t = clamp((y - lo[0]) / (hi[0] - lo[0]));
    const rx = mix(lo[1], hi[1], t), rz = mix(lo[2], hi[2], t);
    const z = rz * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x / rx), 2 / power)), power / 2);
    return [x, y, centerZ + facing * (z + lift)];
  }
  const torsoSurface = (x, y, facing = -1, lift = .005) => surfaceOn(torsoProfile, x, y, facing, lift);
  function onSurfaceTube(b, profile, path, radius, role, weights, { facing = -1, power = .97, z = 0, segments = 16, sides = 5 } = {}) {
    const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(p[0], p[1], 0)));
    const points = [];
    for (let i = 0; i <= segments; i++) {
      const p = curve.getPoint(i / segments);
      points.push(surfaceOn(profile, p.x, p.y, facing, radius + .003, power, z));
    }
    tube(b, points, radius, role, weights, segments, sides);
  }
  function torsoPanel(b, rows, role, facing) {
    const start = b.p.length / 3, columns = 9;
    for (const [y, halfWidth] of rows) for (let j = 0; j < columns; j++) {
      const p = torsoSurface((j / (columns - 1) * 2 - 1) * halfWidth, y, facing);
      vertex(b, ...p, role, torsoWeight(y));
    }
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < columns - 1; j++) {
      const a = start + i * columns + j;
      facing < 0 ? b.i.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1)
        : b.i.push(a, a + 1, a + columns, a + 1, a + columns + 1, a + columns);
    }
    b.surfaces++;
  }
  loft(cloth, [
    [.843, .022, .023], [.868, .080, .044], [.895, .135, .073], [.929, .174, .112], [.951, .177, .116], [.976, .161, .108]
  ].map(([y, rx, rz]) => ({ x: 0, y, z: .008, rx, rz, power: .94 })), 20, 'pants', one('pelvis'));
  // Collar is an open, sculpted band; the cream inset is cut to the front surface.
  loft(jacketTrim, [
    { x: 0, y: 1.448, z: .004, rx: .081, rz: .067 },
    { x: 0, y: 1.470, z: .006, rx: .075, rz: .063 },
    { x: 0, y: 1.476, z: .006, rx: .068, rz: .059 }
  ], 20, 'shadow', one('chest'));
  const insetRows = [[.960, .024], [1.00, .026], [1.07, .030], [1.17, .037], [1.29, .042], [1.37, .045], [1.41, .054], [1.45, .059]];
  torsoPanel(jacketTrim, insetRows, 'shirt', -1);
  for (const s of [-1, 1]) {
    onSurfaceTube(jacketTrim, torsoProfile, insetRows.map(([y, w]) => [s * w, y]), .0035, 'accent', torsoWeight, { segments: 18 });
    onSurfaceTube(jacketTrim, torsoProfile, [[s * .153, 1.13], [s * .128, 1.085], [s * .107, 1.062]],
      .0026, 'shadow', torsoWeight, { segments: 6, sides: 4 });
  }
  // One broad yoke and a small original chevron remain readable from behind.
  // The back yoke is colour on the jacket's own vertices, so twisting cannot
  // separate an overlaid panel from its underlying cloth.
  onSurfaceTube(jacketTrim, torsoProfile, [[-.155, 1.335], [0, 1.31], [.155, 1.335]], .005, 'accent', torsoWeight, { facing: 1, segments: 12 });

  for (const arm of arms) {
    const { side, s } = arm, x = s * .243;
    loft(jacket, [
      [.958, .047, .045, .243], [.972, .051, .049, .243], [.995, .054, .052, .243], [1.04, .061, .060, .243],
      [1.10, .067, .067, .243], [1.145, .072, .072, .243], [1.19, .075, .074, .243], [1.28, .080, .079, .243],
      [1.372, .082, .081, .242], [1.397, .078, .075, .235], [1.418, .052, .060, .211], [1.431, .023, .035, .160]
    ].map(([y, rx, rz, centerX]) => ({ x: s * centerX, y, z: 0, rx, rz })), 18,
      p => p[1] < .989 ? 'shadow' : 'jacket', y => limbWeight(side, y, true));
    tube(jacketTrim, [[s * .283, 1.398, -.059], [s * .305, 1.37, -.062], [s * .305, 1.32, -.062], [s * .303, 1.26, -.062]],
      .0038, 'accent', y => limbWeight(side, y, true), 12, 5);
    loft(skin, [
      [.905, .041, .038], [.925, .044, .041], [.948, .046, .043], [.975, .048, .046]
    ].map(([y, rx, rz]) => ({ x, y, z: 0, rx, rz })), 14, 'skin', y => limbWeight(side, y, true));
    // Relaxed sculpted fists with a continuous palm, distinct thumb and knuckles.
    loft(skin, [
      [.812, .026, .028], [.824, .045, .042], [.851, .055, .045], [.881, .052, .039],
      [.902, .039, .033], [.925, .041, .035]
    ].map(([y, rx, rz]) => ({ x, y, z: -.006, rx, rz, power: .82 })), 14, 'skin', one(`${side}-wrist`));
    tube(skin, [[x - s * .031, .896, -.028], [x - s * .052, .870, -.043], [x - s * .039, .848, -.051]],
      t => .023 * (1 - t * .36), 'skinLight', one(`${side}-wrist`), 5, 8);
    for (let j = 0; j < 3; j++) tube(trim,
      [[x - .027 + j * .025, .839, -.047], [x - .024 + j * .025, .824, -.040]],
      .0015, 'skinShadow', one(`${side}-wrist`), 1, 4);
    if (s > 0) {
      loft(trim, [.935, .95].map(y => ({ x, y, z: 0, rx: .051, rz: .047 })), 14, 'bag', one(`${side}-wrist`));
      pillow(trim, x, .943, -.049, .048, .026, .009, 'accent', one(`${side}-wrist`));
    }
  }

  for (const leg of legs) {
    const { side, s } = leg, x = s * .118;
    loft(cloth, [
      [.13, .057, .062], [.18, .067, .070], [.26, .073, .080], [.38, .077, .087],
      [.455, .078, .086], [.52, .083, .091], [.59, .091, .101], [.70, .103, .113],
      [.82, .112, .117], [.91, .100, .108], [.965, .080, .088], [.995, .056, .067]
    ].map(([y, rx, rz]) => ({ x: y >= .965 ? s * .078 : y >= .91 ? s * .103 : x, y, z: .005, rx, rz, power: .93 })), 16, 'pants', y => limbWeight(side, y));
    loft(trim, [.174, .19, .212].map((y, i) => ({ x, y, z: .004, rx: .073 + i * .003, rz: .081 + i * .003 })),
      16, 'shadow', y => limbWeight(side, y));
    const shoeWeight = (y, p) => p[2] < -.115
      ? weighted(`${side}-ankle`, `${side}-toe`, clamp((-.115 - p[2]) / .18) * .70)
      : one(`${side}-ankle`);
    // Sneaker outsole uses a shaped footprint, bevelled toe, rolled heel, and
    // separate upper. All surfaces share the ankle/toe rig, not rigid boxes.
    const footDeform = (p, a) => {
      const front = Math.max(0, -Math.cos(a));
      p[0] = x + (p[0] - x) * (1 - .11 * Math.max(0, Math.cos(a)));
      p[2] += -.028 - front * .012;
      return p;
    };
    loft(cloth, [
      [.006, .068, .151], [.018, .078, .166], [.043, .080, .169], [.056, .071, .154]
    ].map(([y, rx, rz]) => ({ x, y, z: -.043, rx, rz, power: .65 })), 20, 'sole', shoeWeight, footDeform);
    loft(trim, [
      [.007, .070, .154], [.018, .079, .167], [.024, .079, .168]
    ].map(([y, rx, rz]) => ({ x, y, z: -.043, rx, rz, power: .65 })), 20, 'rubber', shoeWeight, footDeform);
    // A sloping upper is a vertical loft with its top shifted toward the heel.
    loft(cloth, [
      [.049, .073, .153, -.067], [.067, .077, .151, -.068], [.100, .070, .121, -.045],
      [.143, .058, .084, -.003], [.172, .052, .060, .008], [.179, .047, .052, .008]
    ].map(([y, rx, rz, z]) => ({ x, y, z, rx, rz, power: .87 })), 20, 'shoe', shoeWeight);
    pillow(trim, x, .113, .082, .11, .072, .016, 'jacket', one(`${side}-ankle`));
    for (const outer of [-1, 1]) {
      tube(trim, [[x + outer * .072, .077, -.155], [x + outer * .079, .083, -.067], [x + outer * .062, .130, .043]],
        .008, 'accent', shoeWeight, 7, 5);
    }
    for (let k = 0; k < 3; k++) tube(trim,
      [[x - .034, .145 - k * .014, -.046 - k * .026], [x, .153 - k * .014, -.051 - k * .026],
        [x + .034, .145 - k * .014, -.046 - k * .026]], .004, 'white', one(`${side}-ankle`), 4, 5);
    tube(trim, [[x - .020, .174, .042], [x - .019, .202, .044], [x + .020, .202, .044], [x + .020, .174, .042]],
      .0045, 'accent', one(`${side}-ankle`), 5, 5);
  }

  // Neck and face are anatomical profiles with a defined jaw, cheeks and brow.
  loft(skin, [
    [1.435, .063, .057], [1.47, .063, .057], [1.51, .061, .057], [1.55, .069, .061]
  ].map(([y, rx, rz]) => ({ x: 0, y, z: .005, rx, rz })), 16, 'skin', y => weighted('neck', 'head', (y - 1.48) / .07));
  const faceProfile = [
    [1.505, .046, .054, -.015], [1.525, .078, .079, -.012], [1.56, .111, .100, -.004],
    [1.605, .131, .114, 0], [1.65, .140, .119, .002], [1.70, .139, .121, .003],
    [1.755, .135, .119, .008], [1.79, .112, .102, .013], [1.812, .060, .065, .015],
    [1.82, .008, .008, .015]
  ];
  const faceSurface = (x, y, lift = 0) => {
    let lo = faceProfile[0], hi = faceProfile[1];
    for (let i = 1; i < faceProfile.length; i++) { lo = faceProfile[i - 1]; hi = faceProfile[i]; if (hi[0] >= y) break; }
    const z = mix(lo[3], hi[3], clamp((y - lo[0]) / (hi[0] - lo[0])));
    return surfaceOn(faceProfile, x, y, -1, lift, .92, z);
  };
  loft(skin, faceProfile.map(([y, rx, rz, z]) => ({ x: 0, y, z, rx, rz, power: .92 })), 28,
    (p, a) => Math.cos(a) < -.2 && p[1] < 1.63 ? 'skinLight' : 'skin', one('head'));
  for (const s of [-1, 1]) {
    ellipsoid(skin, [s * .137, 1.645, .003], [.034, .051, .029], 'skin', one('head'), 12, 6);
    ellipsoid(trim, [s * .158, 1.647, -.009], [.009, .026, .018], 'skinShadow', one('head'), 8, 5);
  }
  // Bridge, tip and alae form one sculpted nose; no spherical facial add-ons.
  loft(skin, [
    [1.607, .021, .009, -.125], [1.618, .030, .013, -.135], [1.633, .028, .023, -.143],
    [1.653, .018, .022, -.135], [1.682, .013, .010, -.125], [1.701, .011, .007, -.120]
  ].map(([y, rx, rz, z]) => ({ x: 0, y, z, rx, rz })), 12, 'skinLight', one('head'));
  tube(trim, [[-.042, 1.585, -.116], [-.019, 1.588, -.126], [0, 1.583, -.130],
    [.020, 1.588, -.126], [.042, 1.591, -.114]], .004, 'lip', one('head'), 10, 5);
  tube(skin, [[-.030, 1.578, -.121], [0, 1.573, -.127], [.030, 1.580, -.119]], .005, 'skinLight', one('head'), 6, 5);
  for (const s of [-1, 1]) {
    tube(hair, [[s * .030, 1.700], [s * .055, 1.706], [s * .081, 1.700]].map(([x, y]) => faceSurface(x, y, .004)),
      t => .0065 * (1 - .36 * t), 'hair', one('head'), 6, 6);
    tube(hair, [[s * .121, 1.708, .009], [s * .128, 1.675, .010], [s * .120, 1.652, .008]],
      t => .015 * (1 - .56 * t), 'hair', one('head'), 5, 6);
  }
  // A tapered natural high-top with an asymmetric swept crest. The surface is
  // continuous; small integrated ridges suggest twists at gameplay distance.
  const hairRings = [];
  for (let k = 0; k <= 10; k++) {
    const t = k / 10, width = Math.sin((.22 + t * .78) * Math.PI);
    hairRings.push({ x: .012 * t, y: 1.708 + t * .175, z: .015 + t * .008,
      rx: Math.max(.003, .153 * width), rz: Math.max(.003, .131 * width), power: .92 });
  }
  loft(crown, hairRings, 28, (p, a, k) => k > 4 && Math.sin(a * 7) > .2 ? 'hairLight' : 'hair', one('head'),
    (p, a, k) => {
      const t = k / 10, wave = Math.sin(a * 9 + t * 4) * .0045 * Math.sin(t * Math.PI);
      p[0] += Math.sin(a) * wave; p[2] += Math.cos(a) * wave;
      p[1] += (1 - t) * Math.max(0, -Math.cos(a)) * .065;
      return p;
    });
  for (let i = 0; i < 5; i++) {
    const x = -.09 + i * .039;
    tube(crown, [[x, 1.794, -.072], [x + .009, 1.854 + (i % 2) * .007, -.043],
      [x + .026, 1.866 + (i % 2) * .007, .014], [x + .034, 1.835, .071]],
      t => .018 * Math.sin(.25 + t * 2.65), i % 2 ? 'hair' : 'hairLight', one('head'), 7, 7);
  }
  // A single subtle brass ear stud, an authored personal detail rather than a logo.
  ellipsoid(trim, [-.164, 1.621, -.015], [.007, .008, .007], 'buckle', one('head'), 8, 5);

  // Wide woven crossbody strap on front and back; the pouch has a real bevel,
  // a curved flap, inset seam and one brass clasp. Bag motion has its own bone.
  for (const back of [false, true]) {
    const z = back ? 1 : -1;
    const path = [[-.18, 1.416, z * .105], [-.096, 1.33, z * .150],
      [.052, 1.19, z * .153], [.195, 1.055, z * .115]];
    const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)));
    const start = carry.p.length / 3;
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, p = curve.getPoint(t), tangent = curve.getTangent(t);
      const nx = -tangent.y, ny = tangent.x;
      for (const side of [-1, 1]) vertex(carry, p.x + nx * .021 * side, p.y + ny * .021 * side,
        p.z + z * .003, 'bag', torsoWeight(p.y));
    }
    for (let k = 0; k < 12; k++) {
      const a = start + k * 2;
      back ? carry.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
        : carry.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    tube(carry, path.map(p => [p[0] - .011, p[1] + .010, p[2] + z * .004]),
      .0023, 'accent', torsoWeight, 12, 4);
  }
  pillow(carry, .241, 1.105, .175, .226, .260, .120, 'bag', one('satchel spring'));
  pillow(carry, .241, 1.174, .242, .224, .100, .018, 'shadow', one('satchel spring'));
  tube(carry, [[.143, 1.192, .254], [.144, 1.137, .254], [.241, 1.124, .254],
    [.338, 1.137, .254], [.339, 1.192, .254]], .003, 'accent', one('satchel spring'), 10, 5);
  pillow(carry, .241, 1.131, .259, .033, .041, .012, 'buckle', one('satchel spring'));

  makeMesh(cloth, 'continuous tailored trousers / sculpted sneakers', clothMaterial);
  const jacketMesh = makeMesh(jacket, 'raglan jacket / rounded shoulder and sleeve surface', clothMaterial);
  const jacketTrimMesh = makeMesh(jacketTrim, 'street jacket inset / fitted seams', trimMaterial);
  makeMesh(skin, 'Tayo / sculpted skin and face', skinMaterial);
  makeMesh(hair, 'Tayo / brows and natural fade', hairMaterial);
  const hairMesh = makeMesh(crown, 'Tayo / original swept natural twists', hairMaterial);
  makeMesh(trim, 'tailored piping / sneaker details', trimMaterial);
  const carryMesh = makeMesh(carry, 'woven strap / satchel', trimMaterial);

  // Shallow almond lenses are conformed to the face, with a skin-coloured lid
  // rim. They sit within the facial surface rather than protruding eyeballs.
  const eyes = new THREE.Group(); eyes.name = 'eye expression';
  const eyeY = 1.668;
  eyes.position.set(0, eyeY - rest.head[1], 0); head.add(eyes);
  const whites = builder(), irises = builder(), eyelids = builder();
  function eyePoint(x, y, lift) {
    const p = faceSurface(x, y, lift);
    return [p[0], p[1] - eyeY, p[2] - rest.head[2]];
  }
  function lens(b, cx, cy, rx, ry, role, lift, sides = 16) {
    const center = vertex(b, ...eyePoint(cx, cy, lift), role, one('head'));
    const start = b.p.length / 3;
    for (let k = 1; k <= 3; k++) for (let j = 0; j < sides; j++) {
      const a = j / sides * TAU, r = k / 3;
      const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r * (1 - .20 * Math.abs(Math.cos(a)));
      vertex(b, ...eyePoint(x, y, lift - .001 * r * r), role, one('head'));
    }
    for (let j = 0; j < sides; j++) triangle(b, center, start + (j + 1) % sides, start + j);
    for (let k = 0; k < 2; k++) for (let j = 0; j < sides; j++) {
      const a = start + k * sides + j, c = start + k * sides + (j + 1) % sides;
      triangle(b, a, c, a + sides); triangle(b, c, c + sides, a + sides);
    }
    b.surfaces++;
  }
  for (const s of [-1, 1]) {
    const cx = s * .057;
    lens(whites, cx, eyeY, .0235, .0105, 'white', .004);
    lens(irises, cx - .001, eyeY, .008, .0091, 'iris', .0054, 12);
    lens(irises, cx - .003, eyeY + .003, .0016, .0018, 'white', .0065, 6);
    for (const upper of [-1, 1]) {
      const points = [];
      for (let j = 0; j <= 8; j++) {
        const a = j / 8 * Math.PI;
        const x = cx + Math.cos(a) * .024, y = eyeY + upper * Math.sin(a) * .0105 * (1 - .20 * Math.abs(Math.cos(a)));
        points.push(eyePoint(x, y, .004));
      }
      tube(eyelids, points, upper > 0 ? .0032 : .0024, upper > 0 ? 'skinShadow' : 'skin', one('head'), 8, 5);
    }
  }
  makeMesh(whites, 'batched almond eye whites', eyeMaterial, eyes, false).castShadow = false;
  makeMesh(irises, 'batched warm irises', eyeMaterial, eyes, false).castShadow = false;
  makeMesh(eyelids, 'sculpted eyelid rims', skinMaterial, eyes, false).castShadow = false;

  const costumes = new Map();
  function cap(b, type) {
    const base = type === 'igbo' ? 0xa8273c : type === 'hausa' ? 0xe4d5b3 : 'jacket';
    const rings = type === 'yoruba'
      ? [[1.745, .142, .128, 0], [1.80, .146, .128, 0], [1.85, .123, .112, .022], [1.889, .068, .083, .069]]
      : type === 'igbo'
        ? [[1.744, .145, .127, 0], [1.79, .147, .129, 0], [1.86, .120, .109, 0], [1.905, .052, .054, 0]]
        : [[1.745, .145, .129, 0], [1.81, .146, .127, 0], [1.865, .137, .121, 0], [1.88, .113, .103, 0]];
    loft(b, rings.map(([y, rx, rz, x]) => ({ x, y, z: .012, rx, rz, power: .8 })), 20, base, one('head'));
    for (let row = 0; row < (type === 'hausa' ? 3 : 2); row++) {
      const points = [], y = 1.759 + row * .023;
      let lo = rings[0], hi = rings[1];
      for (let k = 1; k < rings.length; k++) { lo = rings[k - 1]; hi = rings[k]; if (hi[0] >= y) break; }
      const f = clamp((y - lo[0]) / (hi[0] - lo[0])), rx = mix(lo[1], hi[1], f) + .0038, rz = mix(lo[2], hi[2], f) + .0038;
      for (let j = 0; j <= 28; j++) {
        const a = j / 28 * TAU, sn = Math.sin(a), cs = Math.cos(a);
        points.push([Math.sign(sn) * Math.pow(Math.abs(sn), .8) * rx, y, .012 + Math.sign(cs) * Math.pow(Math.abs(cs), .8) * rz]);
      }
      tube(b, points, .0025, type === 'igbo' ? 0xd5956b : 'accent', one('head'), 28, 4);
    }
  }
  function garmentWeights(y, p) {
    return y < 1.03 ? weighted('tailored garment hem', 'spine', (y - .84) / .26) : torsoWeight(y);
  }
  for (const [id, type] of [[outfitIds[1], 'yoruba'], [outfitIds[2], 'igbo'], [outfitIds[3], 'hausa']]) {
    const b = builder();
    const power = type === 'yoruba' ? .88 : .94;
    const profile = type === 'yoruba'
      ? [[.73, .253, .153], [.77, .266, .158], [.94, .262, .159], [1.15, .268, .157],
        [1.32, .284, .150], [1.38, .278, .137], [1.415, .213, .116], [1.445, .122, .090], [1.464, .076, .067]]
      : type === 'igbo'
        ? [[.87, .198, .132], [.92, .204, .139], [1.10, .204, .142], [1.28, .222, .141],
          [1.37, .224, .128], [1.415, .196, .107], [1.445, .119, .087], [1.464, .076, .067]]
        : [[.63, .267, .144], [.68, .270, .149], [.89, .255, .146], [1.09, .230, .145],
          [1.30, .237, .140], [1.38, .244, .127], [1.415, .197, .110], [1.445, .121, .089], [1.464, .076, .067]];
    loft(b, profile.map(([y, rx, rz]) => ({ x: 0, y, z: 0, rx, rz, power })), 28, 'jacket', garmentWeights);
    loft(b, [[1.447, .080, .066], [1.47, .074, .062], [1.476, .068, .058]]
      .map(([y, rx, rz]) => ({ x: 0, y, z: 0, rx, rz })), 20, type === 'igbo' ? 'accent' : 'shadow', one('chest'));
    for (const arm of arms) {
      const s = arm.s, wide = type === 'yoruba';
      const sleeve = wide
        ? [[1.105, .134, .116, .243], [1.13, .143, .126, .243], [1.24, .139, .124, .243],
          [1.34, .121, .111, .243], [1.385, .103, .093, .229], [1.414, .063, .063, .195], [1.432, .020, .030, .154]]
        : [[.957, .052, .049, .243], [.978, .057, .055, .243], [1.06, .065, .064, .243],
          [1.14, .077, .076, .243], [1.24, .082, .080, .243], [1.35, .086, .083, .243],
          [1.395, .077, .074, .231], [1.418, .050, .056, .202], [1.432, .020, .030, .154]];
      loft(b, sleeve.map(([y, rx, rz, x]) => ({ x: s * x, y, z: 0, rx, rz })), 18, 'jacket', y => limbWeight(arm.side, y, true));
      // Broad agbada cuffs use a quiet woven edge, without an exposed streetwear sleeve.
      if (wide) loft(b, [1.105, 1.12].map(y => ({ x: s * .243, y, z: 0, rx: .138, rz: .120 })),
        18, 'shadow', y => limbWeight(arm.side, y, true));
    }
    if (type === 'yoruba') {
      for (const s of [-1, 1]) onSurfaceTube(b, profile, [[s * .038, 1.45], [s * .062, 1.36],
        [s * .072, 1.20], [s * .063, 1.02], [s * .051, .88]], .007, 'accent', garmentWeights, { power, segments: 22 });
      for (let i = 0; i < 5; i++) {
        const y = .88 + i * .09;
        onSurfaceTube(b, profile, [[-.034, y], [0, y + .025], [.034, y]], .0028, 'thread', garmentWeights, { power, segments: 6, sides: 4 });
      }
    } else if (type === 'igbo') {
      // Original, abstract rosettes refer to isi-agu textile rhythm. They do not
      // reproduce a photographed lion print or a commercial textile pattern.
      for (const z of [-1, 1]) for (let row = 0; row < 4; row++) for (const s of [-1, 1]) {
        const x = s * (.104 + (row % 2) * .020), y = .97 + row * .105;
        const points = [];
        for (let k = 0; k <= 8; k++) { const a = k / 8 * TAU, r = k % 2 ? .019 : .026; points.push(surfaceOn(profile, x + Math.sin(a) * r, y + Math.cos(a) * r, z, .005, power)); }
        tube(b, points, .0028, 'accent', garmentWeights, 8, 3);
      }
      onSurfaceTube(b, profile, [[0, 1.45], [0, 1.35], [0, 1.16]], .008, 'accent', garmentWeights, { power, segments: 14 });
    } else {
      for (const s of [-1, 1]) {
        onSurfaceTube(b, profile, [[s * .033, 1.45], [s * .048, 1.34], [s * .049, 1.16], [s * .043, .98], [s * .038, .82]],
          .0058, 'accent', garmentWeights, { power, segments: 24 });
        onSurfaceTube(b, profile, [[s * .072, 1.405], [s * .086, 1.32], [s * .084, 1.19]],
          .0028, 'thread', garmentWeights, { power, segments: 12, sides: 4 });
      }
      for (let j = 0; j < 4; j++) onSurfaceTube(b, profile, [[-.029, 1.08 + j * .075], [0, 1.10 + j * .075],
        [.029, 1.08 + j * .075]], .0026, 'thread', garmentWeights, { power, segments: 6, sides: 4 });
    }
    cap(b, type);
    const mesh = makeMesh(b, `costume-${id}`, clothMaterial); mesh.visible = false; costumes.set(id, mesh);
  }

  function setOutfit(id) {
    const resolved = aliases[id] || id;
    if (!palettes[resolved]) return false;
    activeOutfit = resolved;
    for (const [name, mesh] of costumes) mesh.visible = name === resolved;
    // Caps replace only the raised hair crown; brows, face and close fade stay.
    // Traditional outer garments have their own uninterrupted embroidered face.
    hairMesh.visible = resolved === outfitIds[0];
    carryMesh.visible = resolved === outfitIds[0];
    jacketMesh.visible = resolved === outfitIds[0];
    jacketTrimMesh.visible = resolved === outfitIds[0];
    for (const geometry of geometries) {
      const roles = geometry.userData.colorRoles, attr = geometry.attributes.color;
      for (let i = 0; i < roles.length; i++) {
        const c = colorFor(roles[i]); attr.setXYZ(i, c.r, c.g, c.b);
      }
      attr.needsUpdate = true;
    }
    return true;
  }

  // Allocation-free two-bone IK. Goals are in actor-local space and therefore
  // preserve the caller's world x/y/yaw. A front-facing knee pole protects the
  // authored silhouette while the contact foot remains fixed against the road.
  const down = new THREE.Vector3(0, -1, 0), hipPos = new THREE.Vector3(), target = new THREE.Vector3();
  const direction = new THREE.Vector3(), pole = new THREE.Vector3(), bend = new THREE.Vector3(), kneePos = new THREE.Vector3();
  const upperDir = new THREE.Vector3(), lowerDir = new THREE.Vector3();
  const parentQ = new THREE.Quaternion(), worldQ = new THREE.Quaternion(), lowerQ = new THREE.Quaternion(), rootQ = new THREE.Quaternion();
  const axisX = new THREE.Vector3(1, 0, 0);
  function solveLeg(leg, x, y, z, footPitch = 0, folded = 0) {
    motion.updateWorldMatrix(true, false);
    leg.hip.parent.updateWorldMatrix(true, false);
    hipPos.copy(leg.hip.position).applyMatrix4(leg.hip.parent.matrixWorld);
    target.set(x, y, z).applyMatrix4(motion.matrixWorld);
    direction.subVectors(target, hipPos);
    const d = clamp(direction.length(), .05, .8398); direction.normalize();
    motion.getWorldQuaternion(rootQ);
    pole.set(leg.s * .45 * folded, .52 * folded, -1).applyQuaternion(rootQ);
    bend.copy(pole).addScaledVector(direction, -pole.dot(direction)).normalize();
    const along = d * .5, height = Math.sqrt(Math.max(0, .42 * .42 - along * along));
    kneePos.copy(hipPos).addScaledVector(direction, along).addScaledVector(bend, height);
    upperDir.subVectors(kneePos, hipPos).normalize(); lowerDir.subVectors(target, kneePos).normalize();
    worldQ.setFromUnitVectors(down, upperDir);
    leg.hip.parent.getWorldQuaternion(parentQ);
    leg.hip.quaternion.copy(parentQ.invert()).multiply(worldQ);
    lowerQ.setFromUnitVectors(down, lowerDir);
    leg.knee.quaternion.copy(worldQ).invert().multiply(lowerQ);
    worldQ.setFromAxisAngle(axisX, footPitch).premultiply(rootQ);
    leg.ankle.quaternion.copy(lowerQ).invert().multiply(worldQ);
  }

  let wasGrounded = true, wasSlide = false, wasAirborne = false, landing = 0, lastTick = -1;
  let lastDistance = 0, gaitReady = false, gaitCycle = 0, gaitStride = strideFor(10), previousStride = gaitStride;
  let gaitCadence = cadenceFor(10), slideBlend = 0, slideAge = 0, exitAge = 1, exitDistance = 0, slideJumpBlend = 0;
  let airAge = 0, airLead = 0;
  const plantStart = [0, 0], plantCycle = [-1, -1];
  const lastPose = { state: 'idle', footContacts: [true, true], stridePhase: 0 };
  function resetPlants(distance) {
    for (let i = 0; i < 2; i++) {
      const cycle = gaitCycle + i * .5;
      plantCycle[i] = Math.floor(cycle);
      plantStart[i] = distance - (cycle - plantCycle[i]) * gaitStride;
    }
  }
  function update(snapshot = {}, time = 0, dt = 1 / 60, { menu = false, reducedMotion = false } = {}) {
    if (disposed) return;
    const p = snapshot.player || {}, t = number(time), step = clamp(number(dt, 1 / 60), 0, .08);
    const tick = number(snapshot.tick), speed = number(snapshot.speed, 10), distance = number(snapshot.distance);
    const running = !menu && !['ready', 'menu', 'title'].includes(snapshot.phase);
    const failed = !menu && ['over', 'gameover', 'game-over', 'failed', 'dead', 'crashed'].includes(snapshot.phase);
    const grounded = p.grounded !== false;
    // The simulation clears slideTicks when a legal slide-to-jump is accepted.
    // Airborne truth wins over a stale action label; the renderer never delays it.
    const slide = !menu && grounded && (p.slideTicks == null ? p.action === 'slide' : number(p.slideTicks) > 0);
    const airborne = !menu && !grounded && !slide;
    const vy = number(p.vy), height = number(p.y), hit = !menu && number(p.hitTicks) > 0;
    if (tick < lastTick || distance < lastDistance - .01 || menu) {
      landing = 0; gaitReady = false; wasGrounded = grounded; wasSlide = false; wasAirborne = false;
      slideBlend = 0; slideJumpBlend = 0; exitAge = 1; airAge = 0;
    }
    const justLanded = grounded && !wasGrounded && !menu && !slide;
    gaitCadence = cadenceFor(speed); gaitStride = strideFor(speed);
    if (running && !failed) {
      if (!gaitReady) {
        gaitCycle = distance / gaitStride; gaitReady = true; resetPlants(distance);
      } else {
        // Only authoritative travelled distance advances the gait. Trapezoidal
        // stride integration changes cadence continuously as speed increases.
        gaitCycle += Math.max(0, distance - lastDistance) / ((previousStride + gaitStride) * .5);
      }
    }
    if (airborne && !wasAirborne) {
      airAge = 0; airLead = wasSlide ? 0 : (gaitCycle % 1 < .5 ? 0 : 1);
      if (wasSlide) slideJumpBlend = 1;
    }
    if (airborne) airAge += step;
    if (justLanded) {
      landing = 1;
      gaitCycle = Math.ceil(gaitCycle) + (airLead ? .5 : 0) + .14 / gaitStride;
      resetPlants(distance);
    }
    if (!slide && wasSlide && !airborne && !failed) {
      exitAge = 0; exitDistance = distance;
      // Recovery begins on the extended slide foot, with a fresh planted step.
      gaitCycle = Math.ceil(gaitCycle); resetPlants(distance);
    }
    if (slide) {
      slideAge = wasSlide ? slideAge + step : 0;
      slideBlend = 1; exitAge = 0;
    } else if (airborne) {
      slideJumpBlend *= Math.exp(-step / .025);
      slideBlend = height > .25 ? 0 : slideJumpBlend;
      exitAge = 1;
    } else {
      slideJumpBlend = 0; exitAge += step;
      slideBlend = 1 - smooth(exitAge / .10);
    }
    if (menu || failed) slideBlend = 0;
    for (let i = 0; i < 2; i++) {
      const cycle = gaitCycle + i * .5, k = Math.floor(cycle);
      if (k !== plantCycle[i]) {
        plantCycle[i] = k;
        plantStart[i] = distance - (cycle - k) * gaitStride;
      }
    }
    const phase = ((gaitCycle % 1) + 1) % 1, angle = phase * TAU;
    const lean = (reducedMotion ? 0 : clamp(number(p.vx) / 13 + (number(p.targetLane, 1) - number(p.lane, 1)) * .075, -.25, .25)) * (1 - slideBlend * .84);
    const cycle = running && !failed ? 1 : 0;
    const bob = reducedMotion ? -.082 : -.075 - .020 * Math.cos(angle * 2);
    const breath = reducedMotion ? 0 : Math.sin(t * 1.7) * .004;
    const airBlend = airborne ? clamp(Math.max(height / .30, 1 - Math.exp(-airAge / .04))) : 0;
    const airPrepare = airborne ? smooth((-vy + .5) / 7) : 0;
    const apex = airborne ? 1 - clamp(Math.abs(vy) / 5) : 0;
    const airYaw = (airLead ? -1 : 1) * (.12 - airPrepare * .10);
    const hitCurve = hit ? Math.sin(number(p.hitTicks) * .31) * .10 : 0;

    const bodyY = mix(.94 + bob * cycle - landing * .058 - Math.abs(lean) * .12, .94, airBlend);
    pelvis.position.set(0, menu ? .94 + breath : failed ? .64 : mix(bodyY, .31, slideBlend), 0);
    pelvis.rotation.set(0, menu ? Math.sin(t * .6) * (reducedMotion ? 0 : .025) : mix(.018 * Math.sin(angle) * cycle, -airYaw * .35, airBlend), -lean);
    spine.rotation.set(menu ? -.018 : failed ? -.64 : mix(mix(-.11 - speed * .0015 - landing * .10,
      mix(-.19, .035, apex) - airPrepare * .12, airBlend), -1.12, slideBlend),
      menu ? .045 : mix(reducedMotion ? 0 : .065 * Math.sin(angle), airYaw, airBlend) * (1 - slideBlend), hitCurve);
    chest.rotation.set(failed ? -.28 : mix(mix(.015, -.06 + airPrepare * .11, airBlend), -.12, slideBlend),
      menu ? -.02 : mix(reducedMotion ? 0 : -.032 * Math.sin(angle), -airYaw * .35, airBlend) * (1 - slideBlend), 0);
    neck.rotation.set(failed ? .23 : mix(.055 + airBlend * .025, .50, slideBlend),
      menu && !reducedMotion ? Math.sin(t * .53) * .07 : -lean * .16, 0);
    head.rotation.set(menu ? -.025 + breath : failed ? .28 : mix(mix(.015 - landing * .05, .10 - airPrepare * .16, airBlend), .16, slideBlend),
      menu ? -.11 : -lean * .25 - airYaw * airBlend * .45, menu && !reducedMotion ? .023 * Math.sin(t * .9) : -hitCurve * .5);

    for (let i = 0; i < arms.length; i++) {
      const arm = arms[i], swing = Math.cos(angle + i * Math.PI), s = arm.s;
      arm.clavicle.rotation.set(0, 0, menu ? s * .012 : s * (.018 + airBlend * .025));
      let shoulder = -.14 - swing * .60, elbow = 1.08 + swing * .12, spread = .062 + Math.max(0, swing) * .026;
      if (menu) { shoulder = i ? -.12 : .08; elbow = i ? .82 : .16; }
      if (airborne) {
        const driving = i !== airLead;
        const takeoffShoulder = driving ? .86 : -.68;
        const floatingShoulder = driving ? .50 : -.34;
        const airShoulder = mix(mix(takeoffShoulder, floatingShoulder, apex), driving ? .38 : -.20, airPrepare);
        shoulder = mix(shoulder, airShoulder, airBlend);
        elbow = mix(elbow, mix(driving ? .67 : 1.28, driving ? .66 : .83, airPrepare), airBlend);
        spread = mix(spread, driving ? .11 + airPrepare * .10 : .19 + airPrepare * .06, airBlend);
      }
      if (grounded && landing > 0 && !slide) {
        shoulder = mix(shoulder, i === airLead ? -.25 : .28, landing * .55);
        elbow = mix(elbow, .80, landing * .55); spread += landing * .10;
      }
      const armFold = slide ? smooth((slideAge + step) / .045) : slideBlend;
      shoulder = mix(shoulder, -.84 + i * .16, armFold);
      elbow = mix(elbow, .61 + i * .13, armFold);
      spread = mix(spread, .18, armFold);
      if (failed) { shoulder = .37 + i * .38; elbow = .62; }
      arm.upper.rotation.set(shoulder, airborne ? -airYaw * .25 : 0, s * (menu ? .075 : spread));
      arm.elbow.rotation.set(elbow, s * .07, s * .035);
      arm.wrist.rotation.set(menu && i ? -.19 : -.12, 0, -s * .04);
    }

    root.updateMatrixWorld(true);
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i], q = (phase + i * .5) % 1;
      let x = leg.s * .118, y = .10, z = 0, pitch = 0;
      const travelled = distance - plantStart[i];
      const contactPhase = CONTACT_DISTANCE / gaitStride;
      const stance = travelled >= -.0001 && travelled < CONTACT_DISTANCE;
      if (running && !failed) {
        if (stance) {
          z = -.36 + travelled;
          // Exact dz/ddistance = 1 while planted. No sinusoidal skating.
          y = .10;
        } else {
          const u = clamp((q - contactPhase) / (1 - contactPhase));
          z = mix(.36, -.36, smooth(u));
          y = .10 + .30 * Math.pow(Math.sin(Math.PI * u), 1.22);
          pitch = -.34 * Math.sin(Math.PI * u) + .10 * Math.sin(Math.PI * u * 2);
        }
      }
      if (menu) { x = leg.s * (i ? .135 : .115); z = i ? .025 : -.018; y = .10; }
      if (airborne) {
        const leading = i === airLead;
        const airY = mix(mix(leading ? .45 : .19, leading ? .36 : .27, apex), leading ? .105 : .13, airPrepare);
        const airZ = mix(mix(leading ? -.40 : .23, leading ? -.28 : .08, apex), leading ? -.22 : .10, airPrepare);
        y = mix(y, airY, airBlend); z = mix(z, airZ, airBlend);
        x = mix(x, leg.s * (leading ? .135 : .16), airBlend);
        pitch = mix(pitch, leading ? .04 - airPrepare * .04 : -.26 * (1 - airPrepare), airBlend);
      }
      if (justLanded || (grounded && landing > 0 && i !== airLead)) {
        y = mix(y, .115, landing); z = mix(z, .10, landing); pitch = mix(pitch, 0, landing);
      }
      y = mix(y, i ? .14 : .115, slideBlend); z = mix(z, i ? .28 : -.48, slideBlend);
      x = mix(x, leg.s * .16, slideBlend); pitch = mix(pitch, i ? -.17 : .17, slideBlend);
      const recoveryPlant = !menu && !airborne && !slide && !failed && i === 0 && exitAge < .12 && distance - exitDistance < .84;
      if (recoveryPlant) {
        x = -.16; z = -.48 + distance - exitDistance;
        pitch = .17 * slideBlend; y = .10 + Math.sin(pitch) * .085;
      }
      if (failed) { y = i ? .22 : .10; z = i ? .27 : -.24; x = leg.s * .14; pitch = i ? -.4 : 0; }
      solveLeg(leg, x, y, z, pitch, i === 1 ? slideBlend : 0);
      leg.toe.rotation.x = !menu && !airborne && !slide && stance ? Math.max(0, travelled / CONTACT_DISTANCE - .7) * .16 : 0;
      lastPose.footContacts[i] = menu || (!airborne && !slide && (recoveryPlant || (slideBlend < .05 && stance)));
    }
    bag.rotation.set(reducedMotion ? 0 : Math.sin(angle - .5) * .055 * cycle,
      reducedMotion ? 0 : Math.sin(angle) * .07 * cycle, reducedMotion ? 0 : -lean * .16 + Math.cos(angle) * .03 * cycle);
    drape.rotation.set(mix(airborne ? .08 : reducedMotion ? 0 : .035 * Math.sin(angle - .6), -.20, slideBlend),
      0, reducedMotion ? 0 : Math.sin(angle) * .025);
    drape.position.y = .065 * slideBlend;
    // One brief blink every ~4.6 seconds. Reduced-motion keeps a steady gaze.
    const blinkPhase = ((t + 1.27) % 4.6 + 4.6) % 4.6;
    const blink = !reducedMotion && blinkPhase < .16 ? Math.sin(blinkPhase / .16 * Math.PI) : 0;
    eyes.scale.y = Math.max(.08, 1 - blink * .94);
    lastPose.state = menu ? 'idle' : failed ? 'failure' : slide ? 'slide' : airborne ? (vy > 1 ? 'ascent' : vy < -1 ? 'descent' : 'apex') : hit ? 'stumble' : slideBlend > .01 ? 'slide-recovery' : landing > .1 ? 'landing' : 'run';
    lastPose.stridePhase = phase;
    landing *= Math.exp(-step * 15);
    wasGrounded = grounded; wasSlide = slide; wasAirborne = airborne;
    lastTick = tick; lastDistance = distance; previousStride = gaitStride;
    root.updateMatrixWorld(true);
    skeleton.update();
  }

  const metrics = Object.freeze({
    rig: '23-bone smooth weighted surfaces with two-bone leg IK',
    provenance: 'Eko Run original authored geometry, textile marks and motion; no external asset or likeness.',
    outfitIds,
    get strideDistance() { return gaitStride; },
    get cycleRate() { return gaitCadence; },
    get slideBlend() { return slideBlend; },
    contactDistance: .72,
    get bones() { return bones.length; },
    get activeOutfit() { return activeOutfit; },
    get drawCalls() { let n = 0; root.traverseVisible(o => { if (o.isMesh) n++; }); return n; },
    get triangles() { let n = 0; root.traverseVisible(o => { if (o.isMesh) n += o.geometry.index.count / 3; }); return n; },
    get allocatedTriangles() { let n = 0; for (const g of geometries) n += g.index.count / 3; return n; },
    get authoredSurfaces() { let n = 0; for (const g of geometries) n += g.userData.authoredSurfaces; return n; },
    get state() { return lastPose.state; },
    get stridePhase() { return lastPose.stridePhase; },
    get footContacts() { return [...lastPose.footContacts]; }
  });
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const geo of geometries) geo.dispose();
    for (const mat of materials) mat.dispose();
    skeleton.dispose();
    root.removeFromParent();
  }
  setOutfit(activeOutfit);
  update({ player: { grounded: true }, phase: 'menu' }, 0, 0, { menu: true, reducedMotion: true });
  return Object.freeze({ root, update, setOutfit, dispose, metrics });
}
