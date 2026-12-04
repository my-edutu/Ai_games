/**
 * Original Eko city scenery, version 2. Presentation only; no colliders or rules.
 * Units are metres. Forward is -Z; segment Z = distance - absolute start.
 * Seven 32m segments are the entire streaming set. No history/cache grows with a run.
 * Static colour geometry and one original sign atlas use two draws per segment.
 * All decorative street activity stays outside the eight-metre running corridor.
 */
const SEGMENT = 32;
const SEGMENTS = 7;
const DISTRICT_LENGTH = 350;
const TAU = Math.PI * 2;
const DISTRICTS = ['yaba', 'balogun', 'marina', 'oshodi', 'victoria', 'bridge'];
const PALETTE = {
  road: 0x525c65, marking: 0xe1d8b8, pavement: 0xcfc5ae, curb: 0xede7d7,
  darkCurb: 0x4c5253, drain: 0x566268, plaster: 0xe2d5b7, cream: 0xeee1c3,
  teal: 0x357a76, deepTeal: 0x285653, sage: 0xa4b5a0, clay: 0xc98464,
  rose: 0xc49a87, coral: 0xcc7256, yellow: 0xf2b638, busBlue: 0x357c98,
  glass: 0x355c68, glassLight: 0x89b0ae, frame: 0xd5ddcb, shade: 0x2e494b,
  steel: 0x61777e, trunk: 0x967657, leaf: 0x44795b, leafLight: 0x6e9c6a,
  water: 0x4a8a92, waterLight: 0x82b1b2, soil: 0x89856a, rubber: 0x283039,
};
const SHOPS = [
  ['OYA BOOKS', 'READ. CREATE.', '#245d58', '#f3e7c6'],
  ['FRESH DAILY', 'FRUIT & PRODUCE', '#e8bb58', '#254343'],
  ['EKO THREADS', 'TAILORING & FABRICS', '#eee1c3', '#285653'],
  ['STUDIO 17', 'DESIGN & PRINT', '#bf6c52', '#fff2d9'],
  ['CORNER CAFE', 'GOOD FOOD. GOOD DAY.', '#694c49', '#f4dfb5'],
  ['MARKET WALK', 'LAGOS ISLAND', '#3c6f59', '#f4e9ca'],
  ['CITY TRANSIT', 'WELCOME ABOARD', '#336a83', '#f1edda'],
  ['MARINA', 'WATERFRONT WALK', '#315f6a', '#f4e8c9'],
  ['OSHODI', 'TRANSPORT INTERCHANGE', '#35495a', '#f6d888'],
  ['WATERFRONT', 'COASTAL AVENUE', '#366776', '#f2e5c4'],
  ['YABA STUDIOS', 'MADE IN LAGOS', '#e4cc93', '#304e4b'],
  ['PALM COURT', 'TAKE A BREATHER', '#44745d', '#f3e7c6'],
  ['VICTORIA', 'CITY BOULEVARD', '#e6ddc7', '#355961'],
  ['LAGOS ISLAND', 'MARKET QUARTER', '#ad7356', '#fff0d4'],
  ['SOFT GOODS', 'FINE CLOTH. FRESH IDEAS.', '#536f79', '#f4e7cd'],
  ['DESIGN HOUSE', 'LOCAL CREATIVITY', '#c3cbaa', '#304f49'],
  ['BRIDGE WALK', 'THE CITY OPENS UP', '#385d71', '#f5dfb7'],
  ['TERMINAL 03', 'CITY CONNECTIONS', '#d5ad57', '#304653'],
  ['PALM GARDENS', 'NEIGHBOURHOOD GREEN', '#5b7d65', '#f1e6c8'],
  ['COASTAL AVENUE', 'LAGOS', '#336275', '#f4e5c5'],
];

function mod(n, d) { return ((n % d) + d) % d; }
function noise(index, salt = 0) {
  let n = (Math.imul(index | 0, 374761393) + Math.imul(salt | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function tier(value) { return value === 'low' ? 'low' : value === 'high' ? 'high' : 'balanced'; }
function districtAt(distance) { return mod(Math.floor(Math.max(0, distance) / DISTRICT_LENGTH), 6); }

export function createCity(THREE, { scene, quality = 'balanced' } = {}) {
  if (!scene || typeof scene.add !== 'function') throw new TypeError('createCity requires a Three.js scene');
  let level = tier(quality);
  let disposed = false;
  let distance = 0;
  let currentDistrict = 0;
  let districtOrigin = 0;
  let visualCondition = 'morning';
  let latestBuildMs = 0;
  let maxBuildMs = 0;
  let currentTime = 0;
  const root = new THREE.Group();
  root.name = 'eko-city';
  scene.add(root);
  const colourCache = new Map();
  const slots = new Map();
  const resources = [];
  const now = () => globalThis.performance?.now?.() ?? 0;
  const observedDistrictAt = (value) => mod(districtAt(value) + districtOrigin, DISTRICTS.length);

  function rgb(hex) {
    let value = colourCache.get(hex);
    if (!value) {
      const c = new THREE.Color(hex);
      value = [c.r, c.g, c.b];
      colourCache.set(hex, value);
    }
    return value;
  }

  class Batch {
    constructor(textured = false) {
      this.p = []; this.n = []; this.c = []; this.s = []; this.indices = [];
      this.uv = textured ? [] : null; this.surface = 0;
    }
    face(points, colour, uvs, shade = 1) {
      const [a, b, c] = points;
      const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
      const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
      let nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
      const length = Math.hypot(nx, ny, nz) || 1;
      nx /= length; ny /= length; nz /= length;
      const col = rgb(colour);
      const start = this.p.length / 3;
      for (let i = 0; i < points.length; i++) {
        const v = points[i];
        this.p.push(v[0], v[1], v[2]);
        this.n.push(nx, ny, nz);
        this.c.push(col[0] * shade, col[1] * shade, col[2] * shade);
        this.s.push(this.surface);
        if (this.uv) this.uv.push(uvs?.[i * 2] ?? 0.99, uvs?.[i * 2 + 1] ?? 0.01);
      }
      this.indices.push(start, start + 1, start + 2);
      if (points.length === 4) this.indices.push(start, start + 2, start + 3);
      return start;
    }
    tri(a, b, c, colour, uvs, shade = 1) { return this.face([a, b, c], colour, uvs, shade); }
    quad(a, b, c, d, colour, uv, shade = 1) {
      return this.face([a, b, c, d], colour, uv, shade);
    }
    box(x, y, z, w, h, d, colour, yaw = 0) {
      const points = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
        [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map((p) => {
        const a = p[0] * w / 2, b = p[2] * d / 2;
        return [x + a * Math.cos(yaw) + b * Math.sin(yaw), y + p[1] * h / 2,
          z - a * Math.sin(yaw) + b * Math.cos(yaw)];
      });
      const faces = [[4, 5, 6, 7], [1, 0, 3, 2], [0, 4, 7, 3], [5, 1, 2, 6], [3, 7, 6, 2], [0, 1, 5, 4]];
      const shade = [0.97, 0.91, 0.94, 0.98, 1, 0.77];
      faces.forEach((f, i) => this.quad(points[f[0]], points[f[1]], points[f[2]], points[f[3]], colour, null, shade[i]));
    }
    plane(x, y, z, width, depth, colour) {
      this.quad([x - width / 2, y, z + depth / 2], [x + width / 2, y, z + depth / 2],
        [x + width / 2, y, z - depth / 2], [x - width / 2, y, z - depth / 2], colour);
    }
    tube(a, b, r0, r1, colour, sides = 6) {
      const axis = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const ref = Math.abs(axis.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
      const u = new THREE.Vector3().crossVectors(axis, ref).normalize();
      const v = new THREE.Vector3().crossVectors(axis, u).normalize();
      const ring = (point, radius, i) => {
        const co = Math.cos(i * TAU / sides), si = Math.sin(i * TAU / sides);
        return [point[0] + (u.x * co + v.x * si) * radius,
          point[1] + (u.y * co + v.y * si) * radius,
          point[2] + (u.z * co + v.z * si) * radius];
      };
      for (let i = 0; i < sides; i++) {
        const aa = ring(a, r0, i), ab = ring(a, r0, i + 1), ba = ring(b, r1, i), bb = ring(b, r1, i + 1);
        this.quad(aa, ab, bb, ba, colour);
        this.tri(a, ab, aa, colour);
        this.tri(b, ba, bb, colour);
      }
    }
    ellipsoid(x, y, z, rx, ry, rz, colour, sides = 7, rings = 4) {
      const point = (a, b) => [x + Math.sin(a) * Math.cos(b) * rx, y + Math.cos(a) * ry,
        z + Math.sin(a) * Math.sin(b) * rz];
      for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
        const a = j * Math.PI / rings, b = (j + 1) * Math.PI / rings;
        const t = i * TAU / sides, t1 = (i + 1) * TAU / sides;
        const points = [point(a, t), point(b, t), point(b, t1), point(a, t1)];
        const vertex = this.quad(...points, colour);
        // Smooth curved normals give a soft sculpted canopy/head without adding triangles.
        points.forEach((p, k) => {
          const normal = [(p[0] - x) / (rx * rx), (p[1] - y) / (ry * ry), (p[2] - z) / (rz * rz)];
          const length = Math.hypot(...normal) || 1;
          for (let j = 0; j < 3; j++) this.n[(vertex + k) * 3 + j] = normal[j] / length;
        });
      }
    }
    contact(x, z, rx, rz, base = PALETTE.pavement, strength = 0.4, y = 0.126) {
      const colour = rgb(base);
      const old = this.surface; this.surface = 7;
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12, b = (i + 1) * TAU / 12;
        const vertex = this.tri([x, y, z], [x + Math.cos(b) * rx, y, z + Math.sin(b) * rz],
          [x + Math.cos(a) * rx, y, z + Math.sin(a) * rz], base);
        for (let j = 0; j < 3; j++) this.c[vertex * 3 + j] = colour[j] * (1 - strength);
      }
      this.surface = old;
    }
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      g.setAttribute('citySurface', new THREE.Float32BufferAttribute(this.s, 1));
      if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      g.setIndex(this.indices);
      g.computeBoundingSphere();
      g.computeBoundingBox();
      return g;
    }
  }

  function makeAtlas() {
    const canvas = typeof document !== 'undefined' ? document.createElement('canvas') :
      typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1024, 1024) : null;
    if (!canvas) return null;
    canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 1024, 1024);
    SHOPS.forEach(([title, sub, bg, fg], i) => {
      const x = (i % 4) * 256, y = Math.floor(i / 4) * 128;
      ctx.fillStyle = bg; ctx.fillRect(x, y, 256, 128);
      ctx.fillStyle = fg; ctx.fillRect(x + 13, y + 13, 230, 2);
      ctx.font = `700 ${title.length > 13 ? 25 : title.length > 10 ? 29 : 34}px Eko`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(title, x + 128, y + 55, 230);
      ctx.font = '700 11px Eko';
      ctx.fillText(sub, x + 128, y + 91, 226);
      ctx.fillRect(x + 13, y + 111, 230, 2);
    });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = level === 'high' ? 4 : level === 'low' ? 1 : 2;
    texture.name = 'original-eko-shop-sign-atlas';
    return texture;
  }
  const atlas = makeAtlas();
  const solidMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  solidMaterial.name = 'city-mineral-plaster-and-street';
  // The root renderer stamps only actual drain openings before city rendering.
  // This shared stencil exclusion keeps the street and distant closure out of those pixels.
  solidMaterial.stencilWrite = true;
  solidMaterial.stencilRef = 1;
  solidMaterial.stencilFunc = THREE.NotEqualStencilFunc;
  solidMaterial.stencilFail = solidMaterial.stencilZFail = solidMaterial.stencilZPass = THREE.KeepStencilOp;
  const cityUniforms = {
    cityNight: { value: 0 }, cityWet: { value: 0 }, cityTime: { value: 0 },
    cityDetail: { value: level === 'low' ? 0 : 1 },
  };
  solidMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, cityUniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      attribute float citySurface;
      varying float vCitySurface;
      varying vec3 vCityPosition;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vCitySurface = citySurface;
      vCityPosition = position;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform float cityNight;
      uniform float cityWet;
      uniform float cityTime;
      uniform float cityDetail;
      varying float vCitySurface;
      varying vec3 vCityPosition;
      float cityHash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (vCitySurface > 0.5 && vCitySurface < 1.5) {
        if (cityDetail > 0.5) {
          float grit = cityHash(floor(vCityPosition.xz * 23.0));
          diffuseColor.rgb *= 0.975 + grit * 0.05;
        }
        // A restrained original asphalt grain; wet values and broad sky streaks are
        // material response, not transparent full-screen overlays or mirror claims.
        if (cityWet > 0.01) {
          float streak = pow(max(0.0, sin(vCityPosition.x * 2.4 + vCityPosition.z * 0.055)), 8.0);
          float puddle = smoothstep(0.48, 0.76, cityHash(floor(vCityPosition.xz * 0.39)));
          vec2 rippleCell = fract(vCityPosition.xz * 0.39) - 0.5;
          float ripple = cityDetail * max(0.0, sin(length(rippleCell) * 57.0 - cityTime * 5.0));
          diffuseColor.rgb *= 0.63;
          totalEmissiveRadiance += vec3(0.19, 0.25, 0.27) * (streak * 0.45 + puddle * (0.12 + ripple * 0.12));
        }
      } else if (vCitySurface > 1.5 && vCitySurface < 2.5) {
        // Frequencies close over a 32m segment; no value seam when segments recycle.
        float wave = sin(vCityPosition.z * 0.58904862 + vCityPosition.x * 0.18 + cityTime * 0.55);
        float fine = sin(vCityPosition.z * 1.76714587 - vCityPosition.x * 0.22 - cityTime * 0.4);
        float shore = smoothstep(7.0, 38.0, abs(vCityPosition.x));
        diffuseColor.rgb *= 0.86 + shore * 0.12 + wave * 0.015 + fine * 0.008;
        totalEmissiveRadiance += vec3(0.016, 0.03, 0.033) * pow(max(0.0, wave * fine), 6.0) * (1.0 - cityNight * 0.7);
      } else if (vCitySurface > 2.5 && vCitySurface < 4.5) {
        float heightTone = clamp(vCityPosition.y * 0.035, 0.0, 0.45);
        float highlight = smoothstep(0.88, 0.98, sin(vCityPosition.z * 0.3 + vCityPosition.y * 0.12));
        diffuseColor.rgb *= 0.68 + heightTone;
        totalEmissiveRadiance += vec3(0.10, 0.18, 0.19) * (heightTone + highlight * 0.38) * (1.0 - cityNight);
        if (vCitySurface > 3.5) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.31, 0.17, 0.055), cityNight * 0.7);
          totalEmissiveRadiance += cityNight * vec3(0.72, 0.35, 0.085);
        }
      }
      if (cityNight > 0.01 && ((vCitySurface > 0.5 && vCitySurface < 1.5) || vCitySurface > 6.5)) {
        float poolA = max(0.0, 1.0 - length((vCityPosition.xz - vec2(4.7, -7.0)) * vec2(0.24, 0.17)));
        float poolB = max(0.0, 1.0 - length((vCityPosition.xz - vec2(-4.7, -24.0)) * vec2(0.24, 0.17)));
        totalEmissiveRadiance += cityNight * vec3(0.42, 0.20, 0.045) * (poolA * poolA + poolB * poolB);
      }`);
  };
  solidMaterial.customProgramCacheKey = () => 'eko-city-surface-v2';
  const signMaterial = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, emissive: 0x29251c });
  signMaterial.name = 'city-original-signage';
  resources.push(solidMaterial, signMaterial);
  if (atlas) resources.push(atlas);

  function sign(batch, x, y, z, width, height, label, side) {
    const u0 = (label % 4) / 4 + 0.002, u1 = (label % 4 + 1) / 4 - 0.002;
    const v0 = 1 - (Math.floor(label / 4) + 1) / 8 + 0.003, v1 = 1 - Math.floor(label / 4) / 8 - 0.003;
    const a = side * width / 2;
    batch.quad([x, y - height / 2, z - a], [x, y - height / 2, z + a],
      [x, y + height / 2, z + a], [x, y + height / 2, z - a], atlas ? 0xffffff : PALETTE.teal,
      [u0, v0, u1, v0, u1, v1, u0, v1]);
  }
  function frontPanel(batch, side, x, y, z, width, height, colour, surface = 0) {
    const a = side * width / 2;
    const old = batch.surface; batch.surface = surface;
    batch.quad([side * x, y - height / 2, z - a], [side * x, y - height / 2, z + a],
      [side * x, y + height / 2, z + a], [side * x, y + height / 2, z - a], colour);
    batch.surface = old;
  }
  function roof(batch, x, z, depth, width, h, colour) {
    const top = h + 1.25;
    const left = x - depth / 2 - 0.28, right = x + depth / 2 + 0.28;
    const near = z + width / 2 + 0.25, far = z - width / 2 - 0.25;
    batch.quad([left, h, near], [x, top, near], [x, top, far], [left, h, far], colour);
    batch.quad([x, top, near], [right, h, near], [right, h, far], [x, top, far], colour);
    batch.tri([left, h, near], [right, h, near], [x, top, near], PALETTE.cream);
    batch.tri([right, h, far], [left, h, far], [x, top, far], PALETTE.cream);
  }
  function palm(batch, x, z, height, seed) {
    const bend = 0.4 + noise(seed, 4) * 0.4;
    const crown = [x + bend, height, z + 0.16];
    let previous = [x, 0.13, z];
    for (let j = 1; j <= 4; j++) {
      const t = j / 4;
      const next = [x + bend * t * t, height * t, z + 0.16 * t];
      batch.tube(previous, next, 0.2 - t * 0.035, 0.19 - t * 0.035, PALETTE.trunk, 6);
      previous = next;
    }
    const count = level === 'low' ? 6 : 8;
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count + noise(seed, 9) * 2;
      const l = 2.4 + noise(seed + i, 5) * 0.8;
      const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
      const p0 = crown;
      const p1 = [crown[0] + dx * l * 0.48, height + 0.55, crown[2] + dz * l * 0.48];
      const p2 = [crown[0] + dx * l, height - 0.9, crown[2] + dz * l];
      const l1 = [p1[0] + px * 0.58, p1[1] - 0.25, p1[2] + pz * 0.58];
      const r1 = [p1[0] - px * 0.58, p1[1] - 0.25, p1[2] - pz * 0.58];
      for (const [a0, b0, c0, colour] of [[p0, p1, l1, PALETTE.leafLight], [p0, r1, p1, PALETTE.leaf],
        [p1, p2, l1, PALETTE.leafLight], [p1, r1, p2, PALETTE.leaf]]) {
        batch.tri(a0, b0, c0, colour); batch.tri(c0, b0, a0, colour);
      }
    }
    batch.ellipsoid(crown[0], height - 0.05, crown[2], 0.35, 0.38, 0.35, PALETTE.trunk, 5, 3);
    batch.contact(x, z, 0.75, 0.9, PALETTE.pavement, 0.46);
    batch.contact(x - Math.sign(x) * 0.4, z - 0.8, 1.15, 2.0, PALETTE.pavement, 0.2, 0.125);
  }
  function shadeTree(batch, x, z, seed, height = 4.7) {
    batch.tube([x, 0.12, z], [x + 0.1, height - 1, z], 0.2, 0.13, PALETTE.trunk, 6);
    batch.tube([x, 2.2, z], [x - 0.7, height - 0.55, z + 0.25], 0.09, 0.04, PALETTE.trunk, 5);
    batch.tube([x, 2.9, z], [x + 0.85, height - 0.35, z - 0.65], 0.1, 0.045, PALETTE.trunk, 5);
    // Overlapping, asymmetric, broad crowns read as a shade canopy rather than a ball on a stick.
    const count = level === 'low' ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const angle = i * 2.2 + noise(seed, 85);
      batch.ellipsoid(x + Math.cos(angle) * 0.62, height + (i % 2) * 0.43,
        z + Math.sin(angle) * 0.8, 1.35 + noise(seed + i, 83) * 0.35,
        0.64 + noise(seed + i, 82) * 0.3, 1.5 + noise(seed + i, 84) * 0.4,
        [0x397253, 0x578b5f, 0x70975f, 0x4f8459][i], level === 'low' ? 6 : 8, 3);
    }
    batch.contact(x, z, 1.3, 2.1, PALETTE.pavement, 0.47);
    batch.contact(x - Math.sign(x) * 0.48, z - 1, 1.7, 2.8, PALETTE.pavement, 0.19, 0.125);
    batch.box(x, 0.25, z, 1.35, 0.28, 1.65, PALETTE.cream);
    batch.plane(x, 0.4, z, 1.12, 1.35, PALETTE.soil);
  }
  function streetLamp(batch, side, z, district) {
    const x = side * (district === 5 ? 5.45 : 5.7);
    const h = district === 5 ? 8 : 7.2;
    batch.tube([x, 0.13, z], [x, h - 0.65, z], 0.075, 0.055, PALETTE.steel, 5);
    batch.tube([x, h - 0.65, z], [x - side * 0.9, h, z - 0.08], 0.055, 0.035, PALETTE.steel, 5);
    batch.box(x - side * 1.0, h, z - 0.08, 0.48, 0.15, 0.28, PALETTE.steel);
    batch.surface = 4;
    batch.box(x - side * 1.0, h - 0.085, z - 0.08, 0.38, 0.025, 0.23, PALETTE.cream);
    batch.surface = 0;
    if (district === 0 || district === 4) {
      batch.tube([x, h - 0.65, z], [x + side * 0.65, h - 0.1, z], 0.05, 0.03, PALETTE.steel, 5);
      batch.box(x + side * 0.7, h - 0.12, z, 0.35, 0.13, 0.25, PALETTE.cream);
    }
    batch.contact(x, z, 0.5, 0.7, PALETTE.pavement, 0.45);
  }
  function street(batch, district, start) {
    if (district === 2) {
      // The quay is the land-water boundary. No water beneath buildings on the landward side.
      batch.plane(26.4, -0.08, -16, 67.2, 32, 0xb6b49b);
      batch.surface = 2;
      batch.plane(-43.7, -0.2, -16, 72.8, 32, PALETTE.water);
      batch.surface = 0;
      batch.box(-7.18, -0.38, -16, 0.45, 1.0, 32, 0x8a9d98);
      batch.box(-7.05, 0.06, -16, 0.36, 0.16, 32, PALETTE.cream);
    } else if (district === 5) {
      batch.surface = 2;
      batch.plane(0, -0.2, -16, 160, 32, PALETTE.water);
      batch.surface = 0;
    } else batch.plane(0, -0.08, -16, 120, 32, 0xb6b49b);
    batch.surface = 1;
    batch.plane(0, 0, -16, 8.06, 32, PALETTE.road);
    for (const x of [-1.2, 1.2]) for (let z = -2; z > -32; z -= 8) batch.plane(x, 0.011, z, 0.085, 3.35, PALETTE.marking);
    for (const side of [-1, 1]) {
      batch.plane(side * 3.79, 0.012, -16, 0.07, 32, 0xcbb77f);
      const width = district === 5 ? 1.7 : 2.85;
      batch.surface = 7;
      batch.box(side * (4.14 + width / 2), 0.045, -16, width, 0.15, 32, PALETTE.pavement);
      if (district !== 5 && !(district === 2 && side < 0))
        batch.plane(side * 9.5, 0.115, -16, 5.0, 32, PALETTE.pavement);
      for (let i = 0; i < 16; i++) {
        const c = i % 2 ? PALETTE.curb : PALETTE.darkCurb;
        batch.plane(side * 4.115, 0.15, -1 - i * 2, 0.16, 2, c);
        frontPanel(batch, side, 4.035, 0.075, -1 - i * 2, 2, 0.15, c);
      }
      for (let i = 0; i < 8; i++) {
        const z = -2 - i * 4;
        batch.plane(side * 5.45, 0.122, z, district === 5 ? 1.2 : 2.4, 0.025, 0xb5ae9c);
        if (i % 2 === 0) {
          batch.plane(side * 4.36, 0.13, z, 0.27, 0.62, PALETTE.drain);
          for (let k = 0; k < 4; k++) batch.plane(side * 4.36, 0.134, z - 0.23 + k * 0.15, 0.23, 0.045, PALETTE.darkCurb);
        }
      }
      batch.surface = 0;
      streetLamp(batch, side, side > 0 ? -7 : -24, district);
      if (district !== 5) {
        batch.box(side * 4.65, 0.47, -15, 0.14, 0.7, 0.14, PALETTE.steel);
        batch.box(side * 4.65, 0.74, -15, 0.16, 0.07, 0.16, PALETTE.marking);
      }
    }
    if (district === 2 || district === 5) {
      for (const side of district === 2 ? [-1] : [-1, 1]) {
        const x = side * (district === 5 ? 5.84 : 6.93);
        batch.box(x, 0.68, -16, 0.075, 0.055, 32, PALETTE.steel);
        batch.box(x, 1.17, -16, 0.09, 0.08, 32, PALETTE.frame);
        for (let z = -1; z > -32; z -= 4) batch.box(x, 0.67, z, 0.11, 1.1, 0.11, PALETTE.steel);
        for (let i = 0; i < 8; i++) {
          const xw = side * (11 + noise(start + i, 20) * 32);
          batch.surface = 2;
          batch.plane(xw, -0.19, -noise(start + i, 21) * 32, 2 + noise(start + i, 22) * 4, 0.07, 0x75a4a5);
          batch.surface = 0;
        }
      }
    }
  }
  function awning(batch, side, front, y, z, width, colour, poles = false) {
    const outer = front - 1.2;
    const stripes = 8;
    for (let i = 0; i < stripes; i++) {
      const z0 = z - width / 2 + i * width / stripes, z1 = z0 + width / stripes;
      const col = i % 2 ? PALETTE.cream : colour;
      const a = [side * front, y + 0.3, z0], b = [side * outer, y, z0];
      const c = [side * outer, y, z1], d = [side * front, y + 0.3, z1];
      if (side > 0) batch.quad(a, b, c, d, col); else batch.quad(d, c, b, a, col);
      frontPanel(batch, side, outer, y - 0.12, (z0 + z1) / 2, width / stripes, 0.24, col);
    }
    if (poles) for (const dz of [-width / 2 + 0.1, width / 2 - 0.1])
      batch.tube([side * outer, 0.13, z + dz], [side * outer, y, z + dz], 0.045, 0.045, PALETTE.steel, 4);
    batch.contact(side * (front - 0.7), z - 0.3, 1.25, width * 0.54, PALETTE.pavement, 0.32, 0.125);
  }
  function shopBuilding(batch, signs, side, z, width, seed, { front = 7.4, floors = 2, arcade = false } = {}) {
    const colours = [PALETTE.plaster, PALETTE.cream, PALETTE.sage, PALETTE.rose, 0xc0cec4];
    const col = colours[Math.floor(noise(seed, 1) * colours.length)];
    const h = 3 + floors * 2.65, depth = 5.5 + noise(seed, 6) * 2.1;
    const x = side * (front + depth / 2);
    if (arcade) {
      // Actual open ground-floor volume: rear wall, returns, ceiling and occupied display floor.
      batch.box(x, (h + 3.1) / 2 + 0.12, z, depth, h - 3.1, width, col);
      batch.box(side * (front + depth - 0.12), 1.65, z, 0.24, 3.0, width, 0x66766d);
      for (const dz of [-width / 2 + 0.14, width / 2 - 0.14])
        batch.box(x, 1.65, z + dz, depth, 3.0, 0.28, col);
      batch.surface = 7;
      batch.plane(x, 0.124, z, depth, width - 0.2, 0x7d8d83);
      batch.surface = 0;
      batch.box(x, 3.08, z, depth, 0.13, width, 0x66766d);
    } else batch.box(x, h / 2 + 0.12, z, depth, h, width, col);
    if (!arcade) batch.box(side * (front - 0.045), 0.48, z, 0.12, 0.7, width, 0x9eab9f);
    batch.box(side * (front - 0.08), 3.05, z, 0.22, 0.2, width + 0.12, PALETTE.cream);
    batch.box(x, h + 0.22, z, depth + 0.3, 0.28, width + 0.35, PALETTE.frame);
    if (noise(seed, 7) > 0.45) roof(batch, x, z, depth, width, h + 0.38, noise(seed, 9) > 0.5 ? PALETTE.clay : PALETTE.deepTeal);
    else {
      batch.box(side * (front + 0.1), h + 0.65, z, 0.23, 0.75, width + 0.2, col);
      batch.box(x, h + 0.65, z + width / 2 - 0.1, depth, 0.75, 0.22, col);
      if (noise(seed, 12) > 0.55) batch.tube([x, h + 0.4, z - 1.4], [x, h + 1.6, z - 1.4], 0.7, 0.65, PALETTE.shade, 8);
    }
    const bays = width > 8 ? 3 : 2;
    for (let i = 0; i < bays; i++) {
      const wz = z + (i - (bays - 1) / 2) * (width / bays);
      if (arcade) {
        frontPanel(batch, side, front + depth - 0.26, 1.65, wz, width / bays - 0.55, 2.25, PALETTE.glassLight, 4);
        batch.box(side * (front + 1.55), 0.75, wz, 0.85, 1.12, width / bays - 0.7, PALETTE.clay);
        batch.box(side * (front + 1.45), 1.34, wz, 1.0, 0.09, width / bays - 0.55, PALETTE.cream);
      } else {
        frontPanel(batch, side, front - 0.012, 1.25, wz, width / bays - 0.38, 2.25, PALETTE.shade);
        batch.box(side * (front - 0.06), 1.25, wz - width / bays / 2 + 0.17, 0.15, 2.5, 0.15, PALETTE.frame);
        if (i === 0) {
        frontPanel(batch, side, front - 0.024, 1.28, wz, width / bays - 0.8, 1.95, PALETTE.glassLight, 4);
        batch.box(side * (front - 0.07), 1.24, wz, 0.05, 2.05, 0.06, PALETTE.frame);
        } else {
          for (let j = 0; j < 5; j++) frontPanel(batch, side, front - 0.05,
            0.45 + j * 0.33, wz, width / bays - 0.5, 0.045, PALETTE.steel);
        }
      }
      for (let floor = 0; floor < floors; floor++) {
        const y = 4.3 + floor * 2.65;
        if (level === 'low') frontPanel(batch, side, front - 0.05, y, wz, 1.45, 1.55, PALETTE.cream);
        else batch.box(side * (front - 0.035), y, wz, 0.12, 1.55, 1.45, PALETTE.cream);
        frontPanel(batch, side, front - 0.102, y + 0.03, wz, 1.18, 1.27,
          noise(seed + i + floor, 31) > 0.6 ? PALETTE.glassLight : PALETTE.glass,
          noise(seed + i, floor + 94) > 0.58 ? 4 : 3);
        frontPanel(batch, side, front - 0.12, y + 0.03, wz, 0.06, 1.28, PALETTE.frame);
        batch.box(side * (front - 0.13), y - 0.78, wz, 0.27, 0.12, 1.65, PALETTE.cream);
        if (level !== 'low' && floor === 0 && i === 1) {
          batch.box(side * (front - 0.5), y - 0.72, wz, 1.1, 0.14, 1.9, PALETTE.cream);
          batch.box(side * (front - 1.0), y - 0.15, wz, 0.06, 0.06, 1.85, PALETTE.steel);
          for (let r = 0; r < 6; r++) batch.box(side * (front - 1.0), y - 0.42, wz - 0.83 + r * 0.33, 0.04, 0.57, 0.035, PALETTE.steel);
        }
      }
    }
    // A side return and a narrow recessed vertical bay break the repeated flat facade silhouette.
    const end = z + width / 2 - 0.38;
    if (noise(seed, 53) > 0.35) {
      batch.box(side * (front - 0.14), h * 0.62, end, 0.36, h * 0.65, 0.7, seed % 2 ? PALETTE.teal : PALETTE.clay);
      batch.box(side * (front + 0.75), h * 0.62, z + width / 2 - 0.05, 1.9, h * 0.65, 0.12, seed % 2 ? PALETTE.teal : PALETTE.clay);
    }
    batch.contact(side * (front - 0.12), z, 0.9, width * 0.59, PALETTE.pavement, 0.38, 0.125);
    const label = arcade ? (seed % 2 ? 2 : 14) : mod(seed, 5);
    sign(signs, side * (front - 0.17), 2.68, z, Math.min(width - 0.5, 5.2), 0.65, label, side);
    if (!arcade) awning(batch, side, front - 0.12, 2.27, z, width - 0.5, seed % 2 ? PALETTE.teal : PALETTE.coral);
  }
  function marketArch(batch, side, x, z, width) {
    const y = 2.45, radius = width / 2;
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI / 7, b = (i + 1) * Math.PI / 7;
      const p = (t, r, dx) => [side * (x + dx), y + Math.sin(t) * r * 0.6, z + Math.cos(t) * r];
      batch.quad(p(a, radius, -0.11), p(a, radius - 0.2, -0.11), p(b, radius - 0.2, -0.11), p(b, radius, -0.11), PALETTE.cream);
      batch.quad(p(b, radius, 0.11), p(b, radius - 0.2, 0.11), p(a, radius - 0.2, 0.11), p(a, radius, 0.11), PALETTE.cream);
      batch.quad(p(a, radius - 0.2, -0.11), p(a, radius - 0.2, 0.11), p(b, radius - 0.2, 0.11), p(b, radius - 0.2, -0.11), PALETTE.plaster);
    }
    for (const offset of [-radius + 0.1, radius - 0.1]) {
      batch.box(side * x, 1.25, z + offset, 0.32, 2.5, 0.25, PALETTE.cream);
      batch.box(side * x, 0.3, z + offset, 0.48, 0.35, 0.4, PALETTE.plaster);
    }
  }
  function marketStall(batch, side, z, seed, front = 7.24) {
    const x = side * (front - 0.64);
    batch.box(x, 0.62, z, 0.8, 0.95, 2.5, PALETTE.clay);
    batch.box(x, 1.13, z, 0.98, 0.09, 2.7, PALETTE.cream);
    const colours = [0xd9ac45, 0x729b55, 0xc77c4a];
    for (let i = 0; i < 3; i++) {
      batch.box(x, 1.23, z - 0.82 + i * 0.82, 0.7, 0.2, 0.7, PALETTE.trunk);
      batch.ellipsoid(x - side * 0.06, 1.44, z - 0.82 + i * 0.82,
        0.34, 0.23, 0.3, colours[mod(seed + i, colours.length)], 6, 2);
    }
    awning(batch, side, front, 2.5, z, 3.1, seed % 2 ? PALETTE.coral : PALETTE.teal, true);
    batch.contact(x, z, 0.9, 1.7, PALETTE.pavement, 0.42);
  }
  function tower(batch, signs, side, z, width, height, seed, front = 8.5) {
    const depth = 7.5, cx = side * (front + depth / 2);
    batch.surface = 3;
    batch.box(cx, height / 2 + 0.12, z, depth, height, width, PALETTE.glass);
    batch.surface = 0;
    batch.box(cx, 1.6, z, depth + 0.4, 3.05, width + 0.3, PALETTE.plaster);
    frontPanel(batch, side, front - 0.22, 1.62, z, width - 1.1, 2.6, PALETTE.glassLight, 4);
    const floors = Math.floor((height - 3) / 2.4);
    for (let j = 0; j < floors; j++) {
      const y = 3.6 + j * 2.4;
      batch.box(side * (front - 0.07), y, z, 0.18, 0.16, width + 0.16, PALETTE.frame);
      const bays = level === 'low' ? 3 : 4;
      for (let i = 0; i < bays; i++) {
        frontPanel(batch, side, front - 0.026, y + 1.1, z + (i - (bays - 1) / 2) * width / bays,
          width / bays - 0.11, 2.1, noise(seed + i, j) > 0.6 ? PALETTE.glassLight : 0x527d85,
          noise(seed + j, i + 67) > 0.72 ? 4 : 3);
      }
    }
    for (let i = 0; i < 5; i++) batch.box(side * (front - 0.16), height / 2 + 1.4,
      z + (i - 2) * width / 4, 0.28, height - 2.4, 0.12, PALETTE.frame);
    batch.box(cx, height + 0.26, z, depth + 0.65, 0.38, width + 0.45, PALETTE.cream);
    batch.box(cx + side * 0.8, height + 0.95, z, depth * 0.55, 1.2, width * 0.65, PALETTE.steel);
    sign(signs, side * (front - 0.24), 2.56, z, Math.min(width - 0.8, 4.9), 0.6, 15, side);
    batch.box(side * (front - 0.6), 0.4, z + width / 2 - 0.7, 1.1, 0.6, 1.3, PALETTE.cream);
    batch.ellipsoid(side * (front - 0.6), 0.9, z + width / 2 - 0.7, 0.6, 0.55, 0.65, PALETTE.leaf, 6, 3);
    batch.contact(side * (front - 0.4), z, 1.6, width * 0.6, PALETTE.pavement, 0.35, 0.125);
  }
  function danfo(batch, x, y, z, scale = 1, blue = false, shadowBase = PALETTE.pavement) {
    const B = (dx, dy, dz, w, h, d, c) => batch.box(x + dx * scale, y + dy * scale, z + dz * scale, w * scale, h * scale, d * scale, c);
    const col = blue ? PALETTE.busBlue : PALETTE.yellow;
    B(0, 0.96, 0, 1.95, 1.23, 4.4, col);
    B(0, 1.65, -0.05, 1.88, 0.7, 4.05, col);
    B(0, 2.03, -0.05, 1.92, 0.17, 4.12, PALETTE.cream);
    B(0, 1.12, 0.04, 1.97, 0.15, 4.36, PALETTE.rubber);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) B(side * 0.95, 1.65, -1.5 + i * 0.92, 0.035, 0.5, 0.76, PALETTE.glass);
      B(side * 1.04, 1.59, -1.48, 0.18, 0.16, 0.25, PALETTE.rubber);
      for (const dz of [-1.42, 1.36]) {
        batch.tube([x + side * 0.83 * scale, y + 0.44 * scale, z + dz * scale],
          [x + side * 1.03 * scale, y + 0.44 * scale, z + dz * scale], 0.43 * scale, 0.43 * scale, PALETTE.rubber, 8);
        batch.tube([x + side * 1.035 * scale, y + 0.44 * scale, z + dz * scale],
          [x + side * 1.045 * scale, y + 0.44 * scale, z + dz * scale], 0.21 * scale, 0.21 * scale, PALETTE.steel, 8);
      }
    }
    B(0, 1.6, -2.08, 1.65, 0.57, 0.045, PALETTE.glassLight);
    B(0, 0.65, -2.23, 1.9, 0.17, 0.15, PALETTE.rubber);
    for (const side of [-1, 1]) B(side * 0.7, 0.91, -2.22, 0.3, 0.22, 0.06, PALETTE.cream);
    batch.contact(x, z, 1.18 * scale, 2.6 * scale, shadowBase, 0.42, y + 0.001);
  }
  function keke(batch, x, z) {
    batch.box(x, 0.63, z, 1.3, 0.75, 1.7, PALETTE.yellow);
    batch.box(x, 1.28, z + 0.12, 1.35, 0.2, 1.5, PALETTE.rubber);
    batch.box(x, 1.55, z + 0.08, 1.45, 0.18, 1.65, PALETTE.deepTeal);
    for (const dx of [-0.62, 0.62]) {
      batch.tube([x + dx, 0.85, z + 0.65], [x + dx, 1.5, z + 0.65], 0.045, 0.04, PALETTE.steel, 4);
      batch.tube([x + dx - 0.1, 0.32, z + 0.5], [x + dx + 0.1, 0.32, z + 0.5], 0.3, 0.3, PALETTE.rubber, 6);
    }
    batch.tube([x - 0.12, 0.32, z - 0.98], [x + 0.12, 0.32, z - 0.98], 0.32, 0.32, PALETTE.rubber, 6);
    batch.box(x, 0.9, z - 0.73, 0.65, 0.8, 0.45, PALETTE.yellow);
    batch.box(x, 1.25, z - 0.9, 0.76, 0.5, 0.045, PALETTE.glassLight);
    batch.contact(x, z, 1.0, 1.7, PALETTE.pavement, 0.45);
  }
  function bench(batch, side, x, z) {
    batch.box(side * x, 0.58, z, 0.72, 0.13, 2.3, PALETTE.trunk);
    batch.box(side * (x + 0.3), 0.89, z, 0.12, 0.61, 2.3, PALETTE.trunk);
    for (const dz of [-0.78, 0.78]) batch.box(side * x, 0.33, z + dz, 0.56, 0.4, 0.1, PALETTE.steel);
    batch.contact(side * x, z, 0.8, 1.7, PALETTE.pavement, 0.35);
  }
  function vendor(batch, side, x, z, seed) {
    const skin = [0x87543d, 0x654532, 0xab704c][mod(seed, 3)];
    const shirt = [PALETTE.coral, PALETTE.teal, 0xdbc085][mod(seed, 3)];
    const px = side * x;
    batch.box(px, 1.18, z, 0.39, 0.55, 0.32, shirt);
    batch.ellipsoid(px, 1.64, z, 0.17, 0.21, 0.17, skin, 6, 3);
    batch.ellipsoid(px, 1.8, z + 0.02, 0.17, 0.08, 0.17, 0x292b2b, 6, 2);
    for (const dz of [-0.11, 0.11]) {
      batch.tube([px, 0.94, z + dz], [px, 0.17, z + dz], 0.1, 0.065, PALETTE.deepTeal, 4);
      batch.box(px - side * 0.05, 0.16, z + dz, 0.27, 0.12, 0.17, PALETTE.cream);
      batch.tube([px, 1.38, z + dz * 2.1], [px - side * 0.3, 1.12, z + dz * 2.5], 0.07, 0.06, shirt, 4);
    }
    batch.contact(px, z, 0.42, 0.55, PALETTE.pavement, 0.48);
  }
  function districtScenery(batch, signs, index, start, seed) {
    if (index === 0) {
      // Four authored neighbourhood compositions. Each places a public pocket opposite a
      // stronger corner mass; the two sides deliberately have different frontage rhythms.
      const variant = mod(seed, 4), mainSide = variant % 2 ? -1 : 1;
      shopBuilding(batch, signs, mainSide, -10.0, 16.0, seed + 9,
        { floors: variant === 2 ? 2 : 3, front: 7.5 + (variant === 1 ? 0.8 : 0) });
      shopBuilding(batch, signs, mainSide, -26.2, 9.0, seed + 15,
        { floors: 1, front: 9.4, arcade: variant === 3 });
      shopBuilding(batch, signs, -mainSide, -6.3, 10.2, seed + 21,
        { floors: variant === 0 ? 1 : 2, front: 8.7 });
      shopBuilding(batch, signs, -mainSide, -26.1, 9.8, seed + 27,
        { floors: variant === 3 ? 3 : 2, front: 7.6 });
      // A small courtyard gives the eye a pause between storefronts and a view into the city.
      batch.box(-mainSide * 13.8, 1.15, -16.4, 0.34, 2.1, 9.2, PALETTE.sage);
      batch.box(-mainSide * 10.5, 0.29, -16.4, 7.0, 0.31, 0.45, PALETTE.cream);
      shadeTree(batch, -mainSide * 7.0, -16.2, seed, 4.7 + variant * 0.25);
      bench(batch, -mainSide, 9.2, -17.9);
      batch.box(-mainSide * 12.9, 0.57, -15.6, 1.4, 0.8, 5.7, PALETTE.leaf);
      if (variant === 0) danfo(batch, mainSide * 8.15, 0.13, -20.4, 0.75);
      else if (variant === 2) keke(batch, -mainSide * 10.9, -12.4);
      if (variant % 2 === 0) sign(signs, mainSide * 7.3, 5.25, -10, 4, 0.85, 10, mainSide);
    } else if (index === 1) {
      const arcadeSide = mod(seed, 3) === 1 ? 1 : -1;
      shopBuilding(batch, signs, arcadeSide, -10.4, 18.4, seed + 10,
        { floors: 2, front: 9.1, arcade: true });
      batch.box(arcadeSide * 8.0, 3.3, -10.4, 2.5, 0.24, 18.8, PALETTE.plaster);
      for (const z of [-4.4, -10.4, -16.4]) marketArch(batch, arcadeSide, 6.92, z, 5.75);
      for (const z of [-6.5, -15.0]) marketStall(batch, arcadeSide, z, seed + z, 7.65);
      // An open trading courtyard occupies the rest of this frontage instead of a closed wall.
      shopBuilding(batch, signs, arcadeSide, -26.4, 8.5, seed + 37,
        { floors: 1, front: 13.5, arcade: true });
      marketStall(batch, arcadeSide, -25.6, seed + 2, 9.3);
      shadeTree(batch, arcadeSide * 7.4, -21.9, seed + 41, 5.4);
      bench(batch, arcadeSide, 11.0, -21.7);
      shopBuilding(batch, signs, -arcadeSide, -7.5, 12.7, seed + 5,
        { floors: 3, front: 8.6, arcade: true });
      shopBuilding(batch, signs, -arcadeSide, -26.5, 8.7, seed + 13,
        { floors: 1, front: 10.7, arcade: true });
      marketStall(batch, -arcadeSide, -18.2, seed + 8, 7.8);
      awning(batch, -arcadeSide, 11.4, 3.1, -18.3, 7.5, PALETTE.clay, true);
      for (let i = 0; i < 5; i++) {
        const z = -16.7 - i * 0.55;
        batch.tube([-arcadeSide * 9.2, 0.25, z], [-arcadeSide * 9.2, 2.05, z],
          0.22, 0.22, [PALETTE.teal, PALETTE.clay, PALETTE.sage, PALETTE.cream, 0x9b6682][i], 5);
        frontPanel(batch, -arcadeSide, 10.6, 1.75, z, 0.43, 2.4,
          [PALETTE.teal, PALETTE.clay, PALETTE.sage, PALETTE.cream, 0x9b6682][i]);
      }
      vendor(batch, arcadeSide, 8.0, -6.5, seed);
      if (level !== 'low') vendor(batch, -arcadeSide, 8.15, -18.2, seed + 2);
      sign(signs, arcadeSide * 6.76, 3.4, -10.4, 4.8, 0.7, 5, arcadeSide);
    } else if (index === 2) {
      // An open waterfront on the left; the elevated transit line runs parallel, never across the safe path.
      for (let z = -8; z > -32; z -= 16) {
        batch.box(-16.5, 3.6, z, 1.3, 7.2, 1.8, PALETTE.plaster);
        batch.box(-16.5, 7.13, z, 5.3, 0.45, 2.1, PALETTE.cream);
      }
      batch.box(-16.5, 7.65, -16, 4.9, 0.6, 32, PALETTE.plaster);
      batch.box(-16.5, 8.0, -16, 5.1, 0.16, 32, PALETTE.frame);
      batch.box(-16.5, 8.11, -16, 4.4, 0.12, 32, 0x647875);
      for (const x of [-18.86, -14.14]) batch.box(x, 8.3, -16, 0.16, 0.55, 32, PALETTE.cream);
      for (const x of [-17.45, -15.55]) batch.box(x, 8.22, -16, 0.09, 0.12, 32, PALETTE.steel);
      tower(batch, signs, 1, -8.4, 10.4, 20 + noise(seed, 22) * 8, seed, 9.5);
      shopBuilding(batch, signs, 1, -25.6, 10.4, seed + 3, { floors: 2, front: 8.0, arcade: true });
      palm(batch, -5.9, -18, 5.3, seed);
      palm(batch, 6.35, -18, 5.6, seed + 2);
      bench(batch, -1, 5.9, -4.5);
      if (mod(seed, 3) === 1) {
        batch.box(-19, 0.3, -20, 3, 0.7, 7.5, PALETTE.cream);
        batch.box(-19, 1.1, -20.2, 2.4, 1.15, 4.4, PALETTE.teal);
        batch.box(-19, 1.75, -20.1, 2.7, 0.18, 5, PALETTE.frame);
        batch.tube([-19, 1.8, -20], [-19, 4, -20], 0.05, 0.04, PALETTE.steel, 5);
      }
      sign(signs, 7.83, 3.2, -25, 4, 0.8, 7, 1);
    } else if (index === 3) {
      for (const side of [-1, 1]) {
        const x = side * 14.8;
        batch.box(x, 0.24, -16, 14.1, 0.35, 31.6, PALETTE.pavement);
        batch.box(side * 17.5, 5.25, -16, 6, 8.6, 29.5, PALETTE.glass);
        for (let j = 0; j < 7; j++) {
          const z = -2.1 - j * 4.5;
          frontPanel(batch, side, 14.47, 6.2, z, 4.3, 5.8, j % 3 === 0 ? 0xd9b87e : PALETTE.glassLight);
          batch.box(side * 14.36, 6.1, z - 2.18, 0.16, 6.2, 0.12, PALETTE.steel);
        }
        for (const z of [-1.5, -16, -30.5]) {
          batch.tube([side * 7.7, 0.16, z], [side * 9.1, 12.0, z - 0.4], 0.23, 0.19, PALETTE.steel, 5);
          batch.tube([side * 9.1, 12.0, z - 0.4], [side * 23, 10.1, z], 0.19, 0.16, PALETTE.steel, 5);
        }
        batch.quad([side * 8.8, 12.1, 0], [side * 23, 10.2, 0], [side * 23, 10.2, -32], [side * 8.8, 12.1, -32], PALETTE.steel);
        batch.quad([side * 8.8, 11.94, -32], [side * 23, 10.04, -32], [side * 23, 10.04, 0], [side * 8.8, 11.94, 0], PALETTE.frame);
        for (let j = 0; j < 6; j++) {
          const z = -j * 5.33;
          batch.tube([side * 8.85, 11.7, z], [side * 8.85, 8.3, z - 5.33], 0.07, 0.07, PALETTE.cream, 4);
          batch.tube([side * 8.85, 8.3, z], [side * 8.85, 11.7, z - 5.33], 0.07, 0.07, PALETTE.cream, 4);
        }
        batch.box(side * 7.55, 6.3, -16, 2.25, 0.38, 31.8, PALETTE.steel);
        batch.box(side * 6.46, 6.95, -16, 0.06, 0.06, 31.8, PALETTE.frame);
        for (let z = -1; z > -32; z -= 2.5) batch.box(side * 6.46, 6.61, z, 0.045, 0.65, 0.045, PALETTE.frame);
        danfo(batch, side * 11.4, 0.42, -8, 1.07, true);
        danfo(batch, side * 11.4, 0.42, -23, 0.92, side > 0);
        sign(signs, side * 7.42, 7.55, -17, 6.1, 1.15, side > 0 ? 17 : 8, side);
      }
      if (mod(seed, 2) === 0) {
        // Cross-city skywalk clearance is 9.1m, well above camera/runner decision space.
        batch.box(0, 9.3, -26.5, 17, 0.38, 2.4, PALETTE.steel);
        for (const z of [-25.35, -27.65]) {
          batch.box(0, 10.25, z, 17, 0.08, 0.08, PALETTE.frame);
          for (let x = -8; x <= 8; x += 1.5) batch.box(x, 9.83, z, 0.05, 0.84, 0.05, PALETTE.frame);
        }
      }
    } else if (index === 4) {
      const tallSide = mod(seed, 2) ? -1 : 1;
      tower(batch, signs, tallSide, -10.8, 17.8, 27 + noise(seed, 3) * 11, seed, 11.2);
      tower(batch, signs, -tallSide, -8.2, 11.1, 23 + noise(seed, 6) * 7, seed + 7, 9.2);
      tower(batch, signs, tallSide, -27.5, 7.3, 14 + noise(seed, 8) * 6, seed + 15, 9.6);
      shopBuilding(batch, signs, -tallSide, -26.0, 10.8, seed + 22, { front: 11.4, floors: 1, arcade: true });
      shadeTree(batch, -tallSide * 8.4, -18.9, seed + 33, 5.1);
      bench(batch, -tallSide, 10.7, -18.7);
      for (const side of [-1, 1]) {
        palm(batch, side * 6.35, -14.5, 6.4, seed + side);
        batch.box(side * 7.55, 0.5, -19, 1.1, 0.75, 4, PALETTE.cream);
        batch.box(side * 7.55, 1.03, -19, 1.05, 0.55, 3.9, PALETTE.leaf);
        batch.box(side * 8.6, 2.0, -15.9, 1.7, 3.75, 0.23, PALETTE.plaster);
        sign(signs, side * 7.73, 2.45, -15.9, 2.5, 0.9, 12, side);
      }
    } else {
      const districtStart = Math.floor(Math.max(0, start) / DISTRICT_LENGTH) * DISTRICT_LENGTH;
      for (let p = districtStart + 64; p <= districtStart + 352; p += 96) {
        if (p >= start && p < start + SEGMENT) {
          const z = start - p;
          for (const side of [-1, 1]) {
            batch.tube([side * 7.3, 0.05, z], [side * 5.5, 23.5, z], 0.62, 0.48, PALETTE.cream, 4);
            batch.box(side * 5.5, 24.2, z, 0.95, 1.7, 1.0, PALETTE.plaster);
          }
          batch.box(0, 21.2, z, 11.5, 0.7, 1.0, PALETTE.cream);
        }
        for (const side of [-1, 1]) for (const offset of [-40, -32, -24, -16, -8, 8, 16, 24, 32, 40]) {
          const end = p + offset, lo = Math.max(start, Math.min(p, end)), hi = Math.min(start + SEGMENT, Math.max(p, end));
          if (hi <= lo) continue;
          const y = (abs) => 23 - Math.abs((abs - p) / offset) * 21.7;
          batch.tube([side * 6.3, y(lo), start - lo], [side * 6.3, y(hi), start - hi], 0.043, 0.043, PALETTE.frame, 4);
        }
      }
      for (const side of [-1, 1]) {
        batch.box(side * 6.2, 0.25, -16, 0.6, 0.5, 32, PALETTE.cream);
        if (mod(seed, 3) === 0) {
          batch.box(side * 6.55, 2, -14, 0.08, 3.6, 0.1, PALETTE.steel);
          sign(signs, side * 6.49, 3.2, -14, 1.7, 0.7, 16, side);
        }
      }
    }
  }

  function buildSegment(index) {
    const t0 = now();
    const start = index * SEGMENT;
    const district = observedDistrictAt(start + 0.01);
    const batch = new Batch(), signs = new Batch(true);
    street(batch, district, start);
    districtScenery(batch, signs, district, start, index);
    const group = new THREE.Group();
    group.name = `city-segment:${index}:${DISTRICTS[district]}`;
    const solid = new THREE.Mesh(batch.geometry(), solidMaterial);
    solid.name = `city-solid:${index}:${DISTRICTS[district]}`;
    solid.receiveShadow = true;
    solid.castShadow = level === 'high' || (level === 'balanced' && start - distance < 40);
    group.add(solid);
    if (signs.p.length) {
      const mesh = new THREE.Mesh(signs.geometry(), signMaterial);
      mesh.name = `city-signs:${index}`;
      group.add(mesh);
    }
    group.position.z = distance - start;
    root.add(group);
    const slot = { index, start, district, group };
    slots.set(index, slot);
    latestBuildMs = now() - t0;
    maxBuildMs = Math.max(maxBuildMs, latestBuildMs);
    return slot;
  }
  function retire(slot) {
    root.remove(slot.group);
    for (const mesh of slot.group.children) mesh.geometry.dispose();
    slots.delete(slot.index);
  }

  // Distant geometry closes every sightline behind the streaming set. It has no gameplay role.
  const horizonBatch = new Batch();
  horizonBatch.plane(0, -0.6, -520, 420, 1000, 0xaab7ac);
  horizonBatch.plane(0, -0.02, -520, 8.02, 1000, PALETTE.road);
  for (const side of [-1, 1]) {
    horizonBatch.plane(side * 5.55, -0.3, -520, 3.0, 1000, PALETTE.pavement);
    for (let i = 0; i < 15; i++) {
      const x = side * (32 + noise(i, 400) * 75), z = -155 - noise(i, 401) * 115;
      const h = 8 + noise(i, 402) * 23;
      horizonBatch.box(x, h / 2 - 0.08, z, 5 + noise(i, 403) * 8, h, 6 + noise(i, 404) * 9,
        i % 3 ? 0x9cb2b1 : 0xc0c7b7);
      horizonBatch.box(x + side * 0.5, h + 0.6, z, 3.4, 1.5, 4.0, PALETTE.steel);
    }
  }
  const horizon = new THREE.Mesh(horizonBatch.geometry(), solidMaterial);
  horizon.name = 'city-horizon';
  horizon.renderOrder = -1;
  root.add(horizon);

  const bodyBatch = new Batch();
  bodyBatch.ellipsoid(0, 1.17, 0, 0.23, 0.34, 0.16, 0xd7d9ca, 7, 4);
  bodyBatch.box(0, 0.85, 0, 0.35, 0.17, 0.26, 0x364b57);
  bodyBatch.ellipsoid(0, 1.62, 0, 0.17, 0.22, 0.17, 0x945f42, 7, 4);
  bodyBatch.ellipsoid(0, 1.77, 0.01, 0.18, 0.09, 0.17, 0x2b2928, 7, 3);
  for (const side of [-1, 1]) {
    bodyBatch.tube([side * 0.22, 1.36, 0], [side * 0.29, 0.95, -0.05], 0.075, 0.06, 0xd7d9ca, 5);
    bodyBatch.ellipsoid(side * 0.29, 0.91, -0.05, 0.06, 0.08, 0.065, 0x945f42, 5, 3);
  }
  const legBatch = new Batch();
  legBatch.tube([0, 0, 0], [0, -0.7, 0.03], 0.095, 0.065, 0x364b57, 5);
  legBatch.box(0, -0.73, -0.065, 0.16, 0.13, 0.31, PALETTE.cream);
  const bodyGeometry = bodyBatch.geometry(), legGeometry = legBatch.geometry();
  const shadowBatch = new Batch();
  shadowBatch.contact(0, 0, 0.39, 0.5, PALETTE.pavement, 0.5, 0.001);
  const shadowGeometry = shadowBatch.geometry();
  const peopleShadow = new THREE.InstancedMesh(shadowGeometry, solidMaterial, 24);
  const peopleBody = new THREE.InstancedMesh(bodyGeometry, solidMaterial, 24);
  const peopleLeft = new THREE.InstancedMesh(legGeometry, solidMaterial, 24);
  const peopleRight = new THREE.InstancedMesh(legGeometry, solidMaterial, 24);
  const people = [peopleBody, peopleLeft, peopleRight];
  people.forEach((mesh, i) => {
    mesh.name = `city-ambient-pedestrians:${i}`;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(mesh);
  });
  peopleShadow.name = 'city-ambient-contact-shadows';
  peopleShadow.frustumCulled = false;
  peopleShadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(peopleShadow);
  const tint = new THREE.Color();
  for (let i = 0; i < 24; i++) {
    tint.set([0xe6dcc3, 0xc2d6d1, 0xd5bca9, 0xcfc6d6, 0xe0c292][i % 5]);
    peopleBody.setColorAt(i, tint);
  }
  peopleBody.instanceColor.needsUpdate = true;
  const vehicleBatch = new Batch();
  danfo(vehicleBatch, 0, 0, 0, 1, false, 0xb6b49b);
  const vehicleGeometry = vehicleBatch.geometry();
  const traffic = new THREE.InstancedMesh(vehicleGeometry, solidMaterial, 6);
  traffic.name = 'city-ambient-traffic';
  traffic.frustumCulled = false;
  traffic.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(traffic);
  const object = new THREE.Object3D();
  const localMatrix = new THREE.Matrix4();
  const actorMatrix = new THREE.Matrix4();
  const legRotation = new THREE.Quaternion();
  const legAxis = new THREE.Vector3(1, 0, 0);
  const legScale = new THREE.Vector3(1, 1, 1);
  const legPosition = new THREE.Vector3();

  function updateAmbient(time) {
    const count = level === 'low' ? 8 : level === 'high' ? 24 : 16;
    people.forEach((mesh) => { mesh.count = count; });
    peopleShadow.count = count;
    for (let i = 0; i < count; i++) {
      const pair = Math.floor(i / 2), partner = i % 2;
      const speed = pair % 3 === 0 ? 0 : pair % 2 ? 0.68 : -0.56;
      const travel = pair * 41.7 + partner * 0.42 + time * speed;
      const absolute = travel + Math.ceil((distance - 38 - travel) / 224) * 224;
      const di = observedDistrictAt(absolute);
      const side = pair % 2 ? 1 : -1;
      const visible = !(di === 2 && side < 0 && pair % 3 === 0);
      const gait = speed ? Math.sin(time * 4.2 + i * 1.7) * 0.29 : 0;
      const scale = 0.9 + noise(i, 55) * 0.18;
      object.position.set(side * (di === 5 ? 4.75 + partner * 0.45 : speed === 0 ? 6.05 + partner * 0.5 : 5.05 + partner * 0.55),
        0.125, distance - absolute);
      object.rotation.set(0, speed < 0 ? Math.PI : speed === 0 ? -side * Math.PI / 2 : 0, 0);
      object.scale.setScalar(visible ? scale : 0.00001);
      object.updateMatrix(); peopleShadow.setMatrixAt(i, object.matrix);
      object.position.y -= 0.795 * (1 - Math.cos(gait)) * scale;
      object.updateMatrix(); actorMatrix.copy(object.matrix);
      peopleBody.setMatrixAt(i, actorMatrix);
      for (const [mesh, dx, phase] of [[peopleLeft, -0.105, gait], [peopleRight, 0.105, -gait]]) {
        legPosition.set(dx, 0.795, 0); legRotation.setFromAxisAngle(legAxis, phase);
        localMatrix.compose(legPosition, legRotation, legScale);
        localMatrix.premultiply(actorMatrix);
        mesh.setMatrixAt(i, localMatrix);
      }
    }
    people.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; });
    peopleShadow.instanceMatrix.needsUpdate = true;
    traffic.count = level === 'low' ? 2 : level === 'high' ? 6 : 4;
    for (let i = 0; i < traffic.count; i++) {
      const speed = i % 2 ? 3.2 : -3.8;
      const travel = i * 47.7 + time * speed;
      const absolute = travel + Math.ceil((distance - 38 - travel) / 224) * 224;
      const di = observedDistrictAt(absolute), side = i % 2 ? 1 : -1;
      const visible = di === 0 || di === 3 || di === 4;
      // Secondary streets/bus forecourts, well behind the protected sidewalks.
      object.position.set(side * (di === 3 ? 24.5 : 21), -0.075, distance - absolute);
      object.rotation.set(0, speed < 0 ? Math.PI : 0, 0);
      object.scale.setScalar(visible ? 0.95 : 0.00001);
      object.updateMatrix(); traffic.setMatrixAt(i, object.matrix);
    }
    traffic.instanceMatrix.needsUpdate = true;
  }

  function update(snapshot, time = 0, dt = 0) {
    if (disposed) return;
    distance = Number.isFinite(snapshot?.distance) ? Math.max(0, snapshot.distance) : 0;
    currentTime = Number.isFinite(time) ? time : currentTime;
    if (Number.isInteger(snapshot?.district?.index)) {
      const origin = mod(snapshot.district.index - districtAt(distance), DISTRICTS.length);
      if (origin !== districtOrigin) {
        districtOrigin = origin;
        for (const slot of [...slots.values()]) retire(slot);
      }
    }
    currentDistrict = observedDistrictAt(distance);
    const first = Math.floor((distance - 16) / SEGMENT);
    for (const [index, slot] of slots) if (index < first || index >= first + SEGMENTS) retire(slot);
    for (let i = first; i < first + SEGMENTS; i++) {
      const slot = slots.get(i) ?? buildSegment(i);
      slot.group.position.z = distance - slot.start;
      slot.group.children[0].castShadow = level === 'high' || (level === 'balanced' && slot.start - distance < 40);
    }
    const suppliedCondition = snapshot?.visualCondition;
    if (suppliedCondition) visualCondition = suppliedCondition.id ?? suppliedCondition.name ?? suppliedCondition;
    const night = visualCondition === 'night';
    signMaterial.emissive.setHex(night ? 0x6a604b : 0x29251c);
    cityUniforms.cityNight.value = night ? 1 : 0;
    cityUniforms.cityWet.value = visualCondition === 'rain' ? 1 : 0;
    cityUniforms.cityTime.value = currentTime;
    updateAmbient(currentTime);
  }
  function setQuality(next) {
    if (disposed) return;
    const selected = tier(next);
    if (selected === level) return;
    level = selected;
    cityUniforms.cityDetail.value = level === 'low' ? 0 : 1;
    if (atlas) atlas.anisotropy = level === 'high' ? 4 : level === 'low' ? 1 : 2;
    for (const slot of [...slots.values()]) retire(slot);
    update({ distance }, currentTime, 0);
  }
  function metrics() {
    let triangles = 0, geometryBytes = 0, drawCallsEstimate = 0;
    const geometries = new Set();
    root.traverse((o) => {
      if (!o.isMesh || !o.visible || !o.geometry) return;
      const g = o.geometry;
      const count = o.isInstancedMesh ? o.count : 1;
      triangles += (g.index ? g.index.count : g.attributes.position.count) / 3 * count;
      if (count) drawCallsEstimate++;
      if (!geometries.has(g)) {
        geometries.add(g);
        for (const attr of Object.values(g.attributes)) geometryBytes += attr.array.byteLength;
        if (g.index) geometryBytes += g.index.array.byteLength;
      }
    });
    const ends = [...slots.values()].map((s) => s.start + SEGMENT);
    const starts = [...slots.values()].map((s) => s.start);
    return {
      version: 'eko-city-2', quality: level, disposed, district: DISTRICTS[currentDistrict], districtOrigin, condition: visualCondition,
      segments: slots.size, segmentLength: SEGMENT,
      frontDistance: ends.length ? Math.max(...ends) - distance : 0,
      backDistance: starts.length ? distance - Math.min(...starts) : 0,
      triangles, geometryBytes, geometries: geometries.size, drawCallsEstimate,
      shadowCastingSegments: [...slots.values()].filter((s) => s.group.children[0].castShadow).length,
      drawEstimateExcludesShadowPasses: true,
      textureBytes: atlas ? 1024 * 1024 * 4 * 4 / 3 : 0,
      ambientPedestrians: disposed ? 0 : peopleBody.count,
      ambientTraffic: disposed ? 0 : traffic.count,
      buildMsLatest: latestBuildMs, buildMsMax: maxBuildMs,
    };
  }
  function dispose() {
    if (disposed) return;
    for (const slot of [...slots.values()]) retire(slot);
    horizon.geometry.dispose();
    bodyGeometry.dispose(); legGeometry.dispose(); shadowGeometry.dispose(); vehicleGeometry.dispose();
    for (const resource of resources) resource.dispose();
    root.clear(); scene.remove(root); colourCache.clear();
    disposed = true;
  }
  update({ distance: 0 }, 0, 0);
  return { update, setQuality, metrics, dispose };
}
