import * as THREE from './vendor/three.module.js';

/** Original Tideglass art. Geometry is driven exclusively by public snapshots. */
export const CELL_SIZE = 3.2;
export function cellPosition(cell, width, height) {
  return { x: (cell % width - (width - 1) / 2) * CELL_SIZE,
    z: (Math.floor(cell / width) - (height - 1) / 2) * CELL_SIZE };
}
export function groundHeight() { return 0; }

const TAU = Math.PI * 2;
const MAX_CELLS = 512;
const MAX_FIXTURES = 32;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Coordinate noise is cosmetic and never participates in game rules.
const noise = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const palette = {
  landing: ['#9c9f8c', '#8c998e', '#a5af9a'],
  orrery: ['#879f9c', '#9fb1a8', '#7f999a'],
  archive: ['#b1a38a', '#9e9684', '#bcb29a'],
  conservatory: ['#8ca68c', '#a3b69b', '#829985'],
};
const floorPalette = {
  landing: ['#b5b49b', '#b0b3a0', '#abb29f'],
  orrery: ['#a5b8b3', '#b2c0b8', '#aab9b4'],
  archive: ['#c0b497', '#c3bba5', '#b8b09b'],
  conservatory: ['#a6b39d', '#b3bda6', '#a5b39c'],
};

function bevelBox() {
  const s = new THREE.Shape(); const r = .055;
  s.moveTo(-.5 + r, -.5); s.lineTo(.5 - r, -.5); s.quadraticCurveTo(.5, -.5, .5, -.5 + r);
  s.lineTo(.5, .5 - r); s.quadraticCurveTo(.5, .5, .5 - r, .5);
  s.lineTo(-.5 + r, .5); s.quadraticCurveTo(-.5, .5, -.5, .5 - r);
  s.lineTo(-.5, -.5 + r); s.quadraticCurveTo(-.5, -.5, -.5 + r, -.5);
  const g = new THREE.ExtrudeGeometry(s, {depth: .9, bevelEnabled: true, bevelSize: .025, bevelThickness: .05, bevelSegments: 1, steps: 1, curveSegments: 2});
  // Extrusion bevel extends beyond the shape bounds. Exact unit dimensions
  // keep slab tops at ground zero and foundations below them, avoiding the
  // black checkerboard/z-fighting seen in the first rendered candidate.
  g.center(); g.computeBoundingBox();
  const size = new THREE.Vector3(); g.boundingBox.getSize(size);
  g.scale(1/size.x,1/size.y,1/size.z); g.computeBoundingBox(); return g;
}

function archGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-1.53, 0); s.lineTo(-1.53, 1.8);
  s.absarc(0, 1.8, 1.53, Math.PI, 0, true); s.lineTo(1.53, 0);
  s.lineTo(1.10, 0); s.lineTo(1.10, 1.8);
  s.absarc(0, 1.8, 1.10, 0, Math.PI, false); s.lineTo(-1.10, 0);
  const g = new THREE.ExtrudeGeometry(s, {depth: .47, bevelEnabled: true, bevelSize: .055, bevelThickness: .05, bevelSegments: 1, steps: 1, curveSegments: 10});
  g.translate(0, 0, -.235); return g;
}

function slabGeometry() {
  const shape=new THREE.Shape();
  const outline=[[-.5,-.40],[-.41,-.5],[.35,-.5],[.5,-.39],[.5,.37],[.39,.5],[-.34,.5],[-.5,.38]];
  outline.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,steps:1});
  g.rotateX(-Math.PI/2);g.center();g.computeBoundingBox();
  const p=g.getAttribute('position'),uv=[];
  for(let i=0;i<p.count;i++)uv.push(p.getX(i)+.5,p.getZ(i)+.5);
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return g;
}

function broadLeafGeometry() {
  const vertices=[];
  for(let leaf=0;leaf<7;leaf++) {
    const angle=leaf*2.399,dx=Math.cos(angle),dz=Math.sin(angle),px=-dz,pz=dx;
    const length=.86+noise(leaf+3)*.35,height=.85+noise(leaf+70)*.55;
    for(let step=0;step<4;step++) {
      const at=t=>{
        const d=length*t,h=height*Math.sin(t*Math.PI*.66),w=Math.sin(t*Math.PI)*.30;
        return[[dx*d-px*w,h-.05*w,dz*d-pz*w],[dx*d,h+.06,dz*d],[dx*d+px*w,h-.05*w,dz*d+pz*w]];
      };
      const a=at(step/4),b=at((step+1)/4);
      for(let side=0;side<2;side++)vertices.push(...a[side],...a[side+1],...b[side+1],...a[side],...b[side+1],...b[side]);
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.computeVertexNormals();return g;
}

function fernGeometry() {
  const vertices = [], normals = [], uvs = [];
  function triangle(a, b, c) {
    for (const p of [a, b, c]) { vertices.push(...p); normals.push(0, 1, 0); uvs.push(p[0] + .5, p[2] + .5); }
  }
  for (let f = 0; f < 7; f++) {
    const angle = f * TAU / 7, dx = Math.cos(angle), dz = Math.sin(angle), px = -dz, pz = dx;
    for (let j = 1; j < 6; j++) {
      const t = j / 6, distance = t * .67, h = Math.sin(t * Math.PI * .8) * .48;
      const leaf = .19 * (1 - t * .65), x = dx * distance, z = dz * distance;
      for (const side of [-1, 1]) triangle([x - dx * .10, h - .035, z - dz * .10],
        [x + px * leaf * side - dx * .07, h + .025, z + pz * leaf * side - dz * .07],
        [x + dx * .14, h + .025, z + dz * .14]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); return g;
}

function reedGeometry() {
  const vertices = [], colors = [];
  const root = new THREE.Color('#698154'), blade = new THREE.Color('#a4b477'), tip = new THREE.Color('#d2bd86');
  const pointColor = new THREE.Color();
  function triangle(a,b,c,seedHead=false) {
    for(const p of [a,b,c]) {
      vertices.push(...p);
      if(seedHead)pointColor.set('#aa8e5d');
      else pointColor.copy(root).lerp(blade,clamp(p[1]/.8,0,1)).lerp(tip,clamp((p[1]-.8)/1.0,0,1));
      colors.push(pointColor.r,pointColor.g,pointColor.b);
    }
  }
  // Wide, curved rush leaves form a real thicket from any bearing. The former
  // seven thin parallel blades read as incidental grass, even on a cover cell.
  for (let i = 0; i < 16; i++) {
    const angle = i * 2.39, radius=.13+noise(i+51)*.28;
    const dx=Math.cos(angle),dz=Math.sin(angle),px=-dz,pz=dx;
    const x=dx*radius,z=dz*radius,height=1.08+noise(i+103)*.62,bend=.24+noise(i+37)*.23;
    const width=.065+noise(i+90)*.035;
    for (let j = 0; j < 4; j++) {
      const t=j/4,u=(j+1)/4,w=width*(1-t),v=width*(1-u);
      const a=[x+dx*bend*t*t-px*w,height*t,z+dz*bend*t*t-pz*w];
      const b=[x+dx*bend*t*t+px*w,height*t,z+dz*bend*t*t+pz*w];
      const c=[x+dx*bend*u*u+px*v,height*u,z+dz*bend*u*u+pz*v];
      const d=[x+dx*bend*u*u-px*v,height*u,z+dz*bend*u*u-pz*v];
      triangle(a,b,c);triangle(a,c,d);
    }
    if(i%4===0) {
      const cx=x+dx*bend*.75,cz=z+dz*bend*.75,cy=height*.91;
      for(let side=0;side<4;side++) {
        const a=side*TAU/4,b=(side+1)*TAU/4;
        const p=[cx+Math.cos(a)*.045,cy,cz+Math.sin(a)*.045];
        const q=[cx+Math.cos(b)*.045,cy,cz+Math.sin(b)*.045];
        triangle([cx,cy+.22,cz],p,q,true);triangle([cx,cy-.12,cz],q,p,true);
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.computeVertexNormals(); return g;
}

function makeTexture(kind) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const n = noise(x + y * 256), grain = noise(Math.floor(x / 8) + Math.floor(y / 8) * 37);
    const wave = Math.sin(x * .087 + Math.sin(y * .045) * 3) * Math.cos(y * .065);
    const cloud=Math.sin(x*.026+Math.sin(y*.021)*2)+Math.cos(y*.031+x*.008);
    const value = kind === 'water' ? 125 + wave * 28 + n * 7 : kind==='floor'?188+cloud*13+(n-.5)*15+(grain-.5)*12:
      kind==='wood'?157+Math.sin((x+Math.sin(y*.04)*3)*.65)*16+(n-.5)*18:217+(n-.5)*24+(grain-.5)*15;
    const at = (x + y * 256) * 4;
    img.data[at]=value;img.data[at+1]=kind==='wood'?value*.86:value;img.data[at+2]=kind==='wood'?value*.63:value;img.data[at+3]=255;
  }
  ctx.putImageData(img, 0, 0);
  if (kind === 'stone'||kind==='floor') {
    ctx.strokeStyle = 'rgba(54,66,62,.26)'; ctx.lineWidth = .8;
    for (let i = 0; i < 17; i++) {
      const x = noise(i + 78) * 256, y = noise(i + 18) * 256;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + noise(i + 60)*25 - 12, y + 10);
      ctx.lineTo(x + noise(i + 93)*30 - 15, y + 26); ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = ['stone','floor','wood'].includes(kind) ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.repeat.set(kind === 'water' ? 16 : 1, kind === 'water' ? 16 : 1);
  return texture;
}

/** Fixed GPU pools; updates alter matrices only when public topology changes. */
export function createAdventureWorld({ balanced = false } = {}) {
  const group = new THREE.Group(); group.name = 'Tideglass — discovered waterworks';
  const architecture = new THREE.Group(), scenery = new THREE.Group(), fixtures = new THREE.Group();
  group.add(architecture, scenery, fixtures);
  const stoneTexture = makeTexture('stone'), reliefTexture = makeTexture('relief'), waterTexture = makeTexture('water');
  const floorTexture=makeTexture('floor'),woodTexture=makeTexture('wood');
  const textures = [stoneTexture, reliefTexture, waterTexture,floorTexture,woodTexture];
  const materials = {
    stone: new THREE.MeshStandardMaterial({color: '#faf9f0', map: stoneTexture, bumpMap: reliefTexture, bumpScale: .045, roughness: .94, metalness: .01}),
    trim: new THREE.MeshStandardMaterial({color: '#a6b4a4', map: stoneTexture, bumpMap: reliefTexture, bumpScale: .025, roughness: .89}),
    rock: new THREE.MeshStandardMaterial({color: '#5d7166', map: stoneTexture, roughness: 1, bumpMap: reliefTexture, bumpScale: .09}),
    floor: new THREE.MeshStandardMaterial({color:'#e5e4d4',map:floorTexture,bumpMap:floorTexture,bumpScale:.07,roughness:.98}),
    bronze: new THREE.MeshStandardMaterial({color: '#927a4c', roughness: .55, metalness: .62, bumpMap: reliefTexture, bumpScale: .018}),
    timber: new THREE.MeshStandardMaterial({color: '#d6bd8a', map: woodTexture, roughness: .94}),
    foliage: new THREE.MeshStandardMaterial({color: '#567d5b', roughness: 1, side: THREE.DoubleSide}),
    reed: new THREE.MeshStandardMaterial({color: '#ece7c9', vertexColors: true, roughness: 1, side: THREE.DoubleSide}),
    amber: new THREE.MeshStandardMaterial({color: '#ffd494', emissive: '#ffb34d', emissiveIntensity: 2.1, roughness: .36}),
    glass: new THREE.MeshStandardMaterial({color: '#6fa99d', emissive: '#70d5bc', emissiveIntensity: .55, roughness: .32, metalness: .2}),
    ink: new THREE.MeshStandardMaterial({color: '#283d3c', roughness: 1}),
    water: new THREE.MeshStandardMaterial({color: '#183f47', roughness: .26, metalness: .40, bumpMap: waterTexture, bumpScale: .09}),
    mist: new THREE.MeshBasicMaterial({color: '#91bdb2', transparent: true, opacity: .055, depthWrite: false, side: THREE.DoubleSide}),
  };
  const geometries = {
    box: bevelBox(), cube: new THREE.BoxGeometry(1, 1, 1), arch: archGeometry(),slab:slabGeometry(),broadleaf:broadLeafGeometry(),
    cylinder: new THREE.CylinderGeometry(.5, .5, 1, balanced ? 10 : 16),
    cone: new THREE.CylinderGeometry(.34, .5, 1, balanced ? 8 : 12),
    sphere: new THREE.IcosahedronGeometry(.5, 1), rock: new THREE.DodecahedronGeometry(.5, 0),
    ring: new THREE.TorusGeometry(.5, .055, 6, balanced ? 18 : 28),
    fern: fernGeometry(), reed: reedGeometry(), plane: new THREE.PlaneGeometry(1, 1),
  };
  const pools = new Map(), scratch = new THREE.Object3D(), colour = new THREE.Color();
  const stats = {rebuilds: 0, knownCells: 0, renderedWalls: 0, arches: 0, capacityDrops: 0, dynamicFixtures: 0,
    disclosedCoverCells:0,renderedCoverCells:0,structuralBoundaryRuns:0};
  const fixtureMap = new Map();
  const landmarkAnchors = new Map();
  const floorPatches=new Map(),floorAssignments=new Map();
  let renderedCells=[];
  const lampPositions = [];
  const lanternLights = Array.from({length:3},()=>{
    const light=new THREE.PointLight('#ffcc8b',0,8.8,2);
    light.castShadow=false;group.add(light);return light;
  });
  let topology = '', backdrop = '', runToken = '', latest = null, disposed = false;
  let animationTime = 0;
  let coverReedReserve = 0;

  function makePool(key, geo, mat, capacity, parent = architecture, shadow = true) {
    const mesh = new THREE.InstancedMesh(geometries[geo], materials[mat], capacity);
    mesh.name = key; mesh.count = 0; mesh.castShadow = shadow; mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false;
    parent.add(mesh); pools.set(key, {mesh, capacity, parent}); return mesh;
  }
  makePool('flagstones', 'slab', 'floor', MAX_CELLS * 5);
  makePool('foundations', 'box', 'rock', MAX_CELLS * 4);
  makePool('masonry', 'box', 'stone', MAX_CELLS * 30);
  makePool('cornices', 'box', 'trim', MAX_CELLS * 14);
  makePool('columns', 'cylinder', 'stone', MAX_CELLS * 5);
  makePool('arches', 'arch', 'stone', MAX_CELLS * 2);
  makePool('bedrock', 'rock', 'rock', MAX_CELLS * 7);
  makePool('ferns', 'fern', 'foliage', MAX_CELLS * 4, architecture, false);
  makePool('reeds', 'reed', 'reed', MAX_CELLS * 3, architecture, false);
  makePool('cover-masses','sphere','foliage',MAX_CELLS*4,architecture,false);
  makePool('broad-leaves','broadleaf','foliage',MAX_CELLS*5,architecture,false);
  makePool('pipe-joints','ring','bronze',MAX_CELLS*5);
  makePool('metalwork', 'cylinder', 'bronze', MAX_CELLS * 5);
  makePool('woodwork', 'box', 'timber', MAX_CELLS * 8);
  makePool('lanterns', 'sphere', 'amber', MAX_CELLS, architecture, false);
  makePool('patina', 'box', 'glass', MAX_CELLS * 3, architecture, false);
  makePool('landmark-rings', 'ring', 'bronze', 48);
  makePool('landmark-lenses', 'sphere', 'glass', 24, architecture, false);
  makePool('horizon-rocks', 'rock', 'rock', 130, scenery, false);
  makePool('horizon-columns', 'box', 'stone', 80, scenery, false);
  makePool('horizon-arches', 'arch', 'stone', 30, scenery, false);
  const water = new THREE.Mesh(geometries.plane, materials.water);
  water.name = 'Inaccessible lower cistern water'; water.rotation.x = -Math.PI / 2;
  water.position.y = -2.65; water.scale.set(260, 260, 1); scenery.add(water);

  function put(key, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, tint, rx = 0, rz = 0) {
    const p = pools.get(key), index = p.mesh.count;
    if (index >= p.capacity) { stats.capacityDrops++; return; }
    scratch.position.set(x, y, z); scratch.rotation.set(rx, ry, rz); scratch.scale.set(sx, sy, sz); scratch.updateMatrix();
    p.mesh.setMatrixAt(index, scratch.matrix);
    colour.set(tint || '#ffffff'); p.mesh.setColorAt(index, colour); p.mesh.count++;
  }
  function finishPools(parent) {
    for (const {mesh, parent: owner} of pools.values()) if (owner === parent) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  function mesh(geometry, material, parent, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(geometries[geometry], materials[material]);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz);
    m.castShadow = material !== 'amber' && material !== 'glass'; m.receiveShadow = true; parent.add(m); return m;
  }

  function buildBackdrop(width, height) {
    const signature = `${width}:${height}`; if (backdrop === signature) return;
    backdrop = signature;
    for (const {mesh, parent} of pools.values()) if (parent === scenery) mesh.count = 0;
    const hx = width * CELL_SIZE / 2, hz = height * CELL_SIZE / 2;
    // All silhouettes are outside the playable rectangle and reveal no maze layout.
    for (let i = 0; i < 56; i++) {
      const a = i * TAU / 56, radius = Math.max(hx, hz) + 14 + noise(i) * 12;
      const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
      const h = 4 + noise(i + 43) * 11;
      put('horizon-rocks', x, h*.25 - 2, z, 8 + noise(i + 5)*8, h, 7 + noise(i + 8)*8, a, '#3a5356');
    }
    // A broken, distant aqueduct gives the waterworks a coherent industrial history.
    for (let i = -4; i <= 4; i++) {
      const x = i * 7, z = -hz - 11;
      put('horizon-columns', x, 3.5, z, 1.9, 12, 2.4, 0, '#7c908b');
      put('horizon-columns', x, 8.9, z, 3.3, .8, 3, 0, '#8b9a8c');
      if (i < 4 && i !== 1) put('horizon-arches', x + 3.5, 4.2, z, 2.35, 1.8, 3.7, 0, '#6c817e');
    }
    // Connected, inaccessible observatory masses: stronger shape than water
    // and fog alone, but outside the grid so no unexplored route is invented.
    const tx=-hx-11,tz=-hz*.5;
    put('horizon-columns',tx,3.2,tz,9,10,9,0,'#647c79');
    put('horizon-columns',tx,9.4,tz,7,3.5,7,0,'#7f9389');
    put('horizon-columns',tx,12.2,tz,4.3,2,4.3,Math.PI/4,'#94a18d');
    put('horizon-columns',tx+6,5.1,tz,9,1.6,3.2,0,'#798c82');
    put('horizon-columns',tx+11,2.4,tz,4.5,7.2,6,0,'#687e79');
    finishPools(scenery);
  }

  function districtFor(cell, adventure) {
    return adventure?.landmarks?.find(l => l.cells?.includes(cell))?.style || 'landing';
  }

  function addFloors(s,known) {
    const bridge=s.adventure?.bridge,bridgeCells=new Set(bridge?[bridge.a,bridge.b]:[]);
    for(const [id,patch] of floorPatches)if(patch.cells.some(cell=>!known.has(cell))||patch.cells.length>1&&patch.cells.some(cell=>bridgeCells.has(cell))||
      patch.cells.length===1&&!bridgeCells.has(patch.cell)&&!known.get(patch.cell)?.blocked) {
      floorPatches.delete(id);for(const cell of patch.cells)floorAssignments.delete(cell);
    }
    const doorEdges=new Set((s.doors||[]).map(d=>[d.a,d.b].sort((a,b)=>a-b).join(':')));
    const connected=(a,b)=>known.get(a)?.neighbors.includes(b)&&!doorEdges.has([a,b].sort((a,b)=>a-b).join(':'));
    for(const c of s.cells)if(!floorAssignments.has(c.cell)) {
      const style=districtFor(c.cell,s.adventure),cx=c.cell%s.width,cy=Math.floor(c.cell/s.width);
      const candidates=c.blocked||bridgeCells.has(c.cell)?[[1,1]]:
        noise(c.cell+92)>.5?[[2,2],[3,1],[2,1],[1,2],[1,1]]:[[1,3],[2,2],[1,2],[2,1],[1,1]];
      for(const [w,h] of candidates) {
        if(cx+w>s.width||cy+h>s.height)continue;
        const cells=[];let valid=true;
        for(let z=0;z<h;z++)for(let x=0;x<w;x++) {
          const id=c.cell+z*s.width+x,cell=known.get(id);
          if(!cell||floorAssignments.has(id)||districtFor(id,s.adventure)!==style||
            (w*h>1&&(cell.blocked||bridgeCells.has(id)))||x>0&&!connected(id-1,id)||z>0&&!connected(id-s.width,id))valid=false;
          cells.push(id);
        }
        if(!valid)continue;
        floorPatches.set(c.cell,{cell:c.cell,w,h,cells});for(const id of cells)floorAssignments.set(id,c.cell);break;
      }
    }
    renderedCells=[];
    for(const patch of floorPatches.values()) {
      const {cell,w,h}=patch,p=cellPosition(cell,s.width,s.height),style=districtFor(cell,s.adventure);
      const colors=floorPalette[style]||floorPalette.landing,n=noise(cell+76);
      let sx=w*CELL_SIZE-.018,sz=h*CELL_SIZE-.018,x=p.x+(w-1)*CELL_SIZE*.5,z=p.z+(h-1)*CELL_SIZE*.5;
      if(bridgeCells.has(cell)&&w*h===1) {
        const other=cellPosition(bridge.a===cell?bridge.b:bridge.a,s.width,s.height);
        if(Math.abs(other.x-p.x)>.1){sx-=.8;x-=Math.sign(other.x-p.x)*.4;}
        else{sz-=.8;z-=Math.sign(other.z-p.z)*.4;}
      }
      // Connected disclosed patches never span an unknown tile. Singleton
      // frontier slabs can join newly disclosed neighbours on topology updates;
      // existing multi-cell patches retain their allocation and uneven seams.
      put('masonry',x,-.055,z,sx,.07,sz,0,style==='conservatory'?'#79876d':'#a3a58e');
      if(style==='archive') {
        for(let plank=0;plank<5;plank++)put('woodwork',x-sx*.5+(plank+.5)*sx/5,-.035,z,sx/5-.009,.07,sz,0,
          ['#b8a785','#c7b58f','#b8ad8e'][plank%3]);
      } else {
        const split=.34+n*.29;
        if(sx>sz||style==='orrery') {
          put('flagstones',x-sx*(1-split)*.5,-.065,z,sx*split-.01,.13,sz,0,colors[0]);
          put('flagstones',x+sx*split*.5,-.065,z,sx*(1-split)-.01,.13,sz,0,colors[1]);
        } else {
          put('flagstones',x,-.065,z-sz*(1-split)*.5,sx,.13,sz*split-.01,0,colors[0]);
          put('flagstones',x,-.065,z+sz*split*.5,sx,.13,sz*(1-split)-.01,0,colors[2]);
        }
      }
      renderedCells.push(...patch.cells);
    }
    renderedCells.sort((a,b)=>a-b);
  }
  function wall(cell, direction, position, style) {
    const [dx, dz] = direction, x = position.x + dx*CELL_SIZE*.5, z = position.z + dz*CELL_SIZE*.5;
    const n = noise(cell * 13 + dx * 3 + dz * 7), rot = dx ? Math.PI/2 : 0;
    // The south/east embankment is ruined low masonry by design, never a camera cutaway.
    const front=dz>0||dx>0;
    const height = front ? .66+n*.25 : (style==='archive'?3.3:2.25)+n*.85;
    const courses = Math.ceil(height/.6), colors = palette[style] || palette.landing;
    for (let course = 0; course < courses; course++) for (let part = 0; part < 2; part++) {
      const split=course%2?.36:.62;
      const length=(part?1-split:split)*3.15;
      const along=part?split*3.15*.5:-(1-split)*3.15*.5;
      put('masonry', x + (dx ? 0 : along), .28 + course*.56, z + (dx ? along : 0),
        length-.025,.53,.52,rot,colors[(course+part+cell)%colors.length]);
    }
    put('cornices', x, courses*.56 + .04, z, 3.17, .16, .58, rot, '#b4c2ad');
    put('foundations',x,-1.61,z,3.20,3.1,.88,rot,'#71827d');
    // Continuous load-bearing mass sits in the true boundary strip. Its normal
    // thickness is under a metre; all traversable cell centres remain clear.
    if(!front) {
      const rise=style==='conservatory'?3.7+n:4.6+n*1.6;
      put('bedrock',x+dx*.09,rise*.48-.15,z+dz*.09,3.18,rise,.78,rot,'#7f8a75');
      if(style==='archive'||style==='orrery')put('cornices',x,3.5,z,3.18,.30,.88,rot,'#9caa8d');
      stats.structuralBoundaryRuns++;
    }
    stats.renderedWalls++;
    if (n > .68 && dz <= 0 && dx <= 0) {
      const along = (n-.5)*1.4;
      put('columns', x + (dx ? .0 : along), 1.72, z + (dx ? along : 0), .57, 3.45, .57, 0, '#8d9e90');
      put('cornices', x + (dx ? 0 : along), 3.48, z + (dx ? along : 0), .88, .23, .88, 0, '#afb9a3');
    }
    const innerX = x - dx*.32, innerZ = z - dz*.32;
    if (n > .72 && dz <= 0 && dx <= 0) {
      put('woodwork', innerX, 1.7, innerZ, .31, .58, .25, rot, '#b2a27d');
      put('lanterns', innerX-dx*.18, 1.72, innerZ-dz*.18, .18, .3, .18, 0);
      put('metalwork', innerX, 2.05, innerZ, .35, .08, .35, 0);
      lampPositions.push({x:innerX-dx*.48,y:1.75,z:innerZ-dz*.48});
    }
    if (style === 'archive' && !front) {
      put('woodwork',innerX+dx*.14,1.45,innerZ+dz*.14,2.65,2.7,.13,rot,'#6d6b53');
      for (let shelf = 0; shelf < 3; shelf++) {
        put('woodwork',innerX-dx*.10,.4+shelf*.72,innerZ-dz*.10,2.65,.15,.45,rot,'#b0a28a');
        for (let b = 0; b < 5; b++) {
          const along=(b-2)*.46;
          put('woodwork',innerX-dx*.10+(dx?0:along),.72+shelf*.72,innerZ-dz*.10+(dx?along:0),.33,.48+noise(b+cell)*.13,.34,rot,
            ['#a48b63','#708d80','#8c6851'][(b+shelf)%3]);
        }
      }
      for(const side of [-1,1])put('woodwork',innerX+(dx?0:side*1.35),1.40,innerZ+(dx?side*1.35:0),.18,2.8,.50,rot,'#a49270');
    }
    if (style === 'orrery') {
      const y=front?.48:1.8,tx=-dz,tz=dx;
      put('metalwork',innerX,y,innerZ,.43,3.18,.43,0,'#b8a17b',dx?Math.PI/2:0,dx?0:Math.PI/2);
      for(const side of [-1,1])put('pipe-joints',innerX+tx*side*1.31,y,innerZ+tz*side*1.31,.62,.62,.62,rot+Math.PI/2,'#c7ab78');
      if(n>.45) {
        put('metalwork',innerX,.65,innerZ,.34,2.45,.34,0,'#9f9675');
        put('pipe-joints',innerX-dx*.23,y,innerZ-dz*.23,.76,.76,.76,rot,'#cdb17a');
      }
    } else if(style==='landing'&&!front&&n>.35) {
      // Timber bulkheads and angled braces belong to the working landing.
      for(const side of [-1,1])put('woodwork',innerX+(dx?0:side*1.15),1.15,innerZ+(dx?side*1.15:0),.24,2.5,.30,rot,'#b9ac82');
      put('woodwork',innerX,1.3,innerZ,2.7,.22,.28,rot,'#bbad85',0,.34);
    } else if(style==='conservatory'&&!front) {
      put('broad-leaves',innerX,1.1,innerZ,1.4,1.2,1.0,n*TAU,'#9cb488');
    }
    if (style === 'conservatory' || n > .42) {
      put('ferns', innerX - dx*.22, .015, innerZ - dz*.22, .75+n, .8+n*.3, .75+n, n*TAU, '#a4b59a');
    }
    // Rooted retaining cliffs occupy only the exterior of an actual wall.
    if (n > .2) {
      put('bedrock',x+dx*.46,-1.64,z+dz*.46,3.4,3.15,2.0+n,n*TAU,'#8b9177');
      // Decorative shoreline growth yields its fixed pool budget to actual
      // disclosed hiding places. Cover art is never silently dropped first.
      if(pools.get('reeds').mesh.count<pools.get('reeds').capacity-coverReedReserve)
        put('reeds',x+dx*.9,-2.6,z+dz*.9,.62,.52+n*.25,.62,n*TAU);
    }
  }

  function addCover(c,s) {
    const p=cellPosition(c.cell,s.width,s.height),style=districtFor(c.cell,s.adventure),n=noise(c.cell+22);
    // Opaque foliage cores provide shelter-sized visual mass. Broad leaves
    // break their outlines; reeds are the edge detail, not the concealment.
    // Vegetation is passable, so no new solid obstruction crosses a graph edge.
    put('bedrock',p.x-.04,.014,p.z+.02,2.75,.028,2.60,n*TAU,'#b7a57d');
    put('cover-masses',p.x-.67,.81,p.z-.44,1.52,1.78,1.55,.2,'#9eae85');
    put('cover-masses',p.x+.62,.84,p.z-.55,1.42,1.87,1.34,1.2,'#aeb590');
    put('cover-masses',p.x-.55,.73,p.z+.68,1.32,1.56,1.20,2.0,'#a5b48b');
    put('cover-masses',p.x+.94,.65,p.z+.25,.88,1.35,1.12,0,'#9bad82');
    for(const [dx,dz,scale,turn] of [[-.68,-.42,1.0,.4],[.60,-.58,.98,2.5],[-.52,.61,.93,4.3],[.83,.18,.8,1.8]])
      put('broad-leaves',p.x+dx,.12,p.z+dz,scale,1.22,scale,turn,'#c2c99f');
    put('reeds',p.x-.60,.015,p.z-.53,1.28,1.00,1.20,.21,'#ebdfb7');
    put('reeds',p.x+.62,.015,p.z-.44,1.16,.94,1.28,2.1,'#d9d5a8');
    put('reeds',p.x-.22,.015,p.z+.66,1.30,.91,1.02,4.3,'#e3d4a4');
    put('ferns',p.x-.87,.015,p.z+.88,.85,.88,.85,n*TAU,'#c8d4ac');

    // A screen belongs to a disclosed solid boundary. Full four-way cells use
    // only the traversable thicket, keeping every 2 m cardinal passage clear.
    const wallDirection=[[0,-1],[-1,0],[1,0],[0,1]].find(([dx,dz])=>{
      const x=c.cell%s.width+dx,y=Math.floor(c.cell/s.width)+dz;
      return x<0||x>=s.width||y<0||y>=s.height||!c.neighbors.includes(y*s.width+x);
    });
    if(wallDirection) {
      const [dx,dz]=wallDirection,tx=-dz,tz=dx,rot=dx?Math.PI/2:0;
      const x=p.x+dx*1.46,z=p.z+dz*1.46,front=dx>0||dz>0;
      if(style==='archive') {
        const height=front?1.43:1.88;
        for(const side of [-1,1])put('woodwork',x+tx*side*1.04,height*.5,z+tz*side*1.04,.17,height,.18,rot,'#e2c597');
        for(let slat=0;slat<5;slat++)put('woodwork',x,.31+slat*(height-.4)/4,z,2.20,.13,.13,rot,'#d2be91');
        put('cornices',x,.11,z,2.48,.20,.37,rot,'#d5c7a0');
      } else {
        // Broken retaining stones and the raised soil edge explain why the
        // water-loving growth has collected here, instead of in every cell.
        for(const side of [-1,1]) {
          put('masonry',x+tx*side*.97,.41,z+tz*side*.97,.46,.80,.38,rot,'#acb695');
          put('cornices',x+tx*side*.97,.83,z+tz*side*.97,.56,.16,.49,rot,'#c5c8a6');
        }
        put('woodwork',x,.54,z,1.70,.18,.19,rot,'#d0bb8f');
      }
    }
    stats.renderedCoverCells++;
  }

  function addLandmarks(s, known) {
    for (const landmark of s.adventure?.landmarks||[]) {
      if (!landmarkAnchors.has(landmark.id)) {
        // An actual already disclosed north/west boundary carries the focal
        // structure. Freeze its anchor on discovery so art never slides around
        // as the rest of the room enters the public observation.
        let anchor=null;
        for(const cell of [...landmark.cells].sort((a,b)=>a-b)) {
          const c=known.get(cell);if(!c||c.blocked)continue;
          for(const [dx,dz] of [[0,-1],[-1,0]]) {
            const nx=cell%s.width+dx,ny=Math.floor(cell/s.width)+dz;
            const neighbor=ny*s.width+nx;
            if(nx<0||ny<0||!c.neighbors.includes(neighbor)){anchor={cell,dx,dz};break;}
          }
          if(anchor)break;
        }
        if(anchor)landmarkAnchors.set(landmark.id,anchor);
      }
      const a=landmarkAnchors.get(landmark.id);if(!a)continue;
      const p=cellPosition(a.cell,s.width,s.height),x=p.x+a.dx*1.55,z=p.z+a.dz*1.55;
      const tx=-a.dz,tz=a.dx,rot=a.dx?Math.PI/2:0;
      const place=(key,u,y,v,sx,sy,sz,tint,rx=0,rz=0)=>{
        const offset=clamp(v,-.16,.12);
        // Heavy landmark feet remain in the wall strip. Their old plinth depth
        // could project into a later-disclosed room on the other side.
        const depth=['landmark-rings','landmark-lenses','ferns','lanterns'].includes(key)?sz:Math.min(sz,.64);
        put(key,x+tx*u+a.dx*offset,y,z+tz*u+a.dz*offset,sx,sy,depth,rot,tint,rx,rz);
      };
      if(landmark.style==='orrery') {
        // Original armillary tide engine: a sculptural room identity, rooted
        // behind a true wall, leaving all authoritative walkable centres clear.
        place('foundations',0,.35,.22,2.4,.7,1.65,'#98a499');
        place('columns',0,1.7,.32,.82,3.1,.82,'#bac1a3');
        place('cornices',0,2.6,.3,1.45,.26,1.3,'#d0c8a0');
        place('landmark-rings',0,4.15,.3,3.8,3.8,3.8,'#dbc18c');
        place('landmark-rings',0,4.15,.3,3.2,3.2,3.2,'#e0cd9b',.72,.22);
        place('landmark-rings',0,4.15,.3,2.5,2.5,2.5,'#a6ba9c',-.63,-.60);
        place('landmark-lenses',0,4.15,.3,.64,.64,.64,'#e2f3d4');
        for(const side of [-1,1]) {
          place('columns',side*1.45,1.65,.45,.42,3.3,.42,'#9ba999');
          place('cornices',side*1.45,3.33,.45,.8,.22,.8,'#c1bf9d');
        }
        place('metalwork',0,4.15,.3,.1,4.7,.1,'#d3b779',0,.32);
        place('lanterns',-1.45,3.63,.42,.18,.28,.18);
        place('lanterns',1.45,3.63,.42,.18,.28,.18);
        lampPositions.push({x:x-a.dx*.8,y:3.0,z:z-a.dz*.8});
      } else if(landmark.style==='landing') {
        // A weathered tidal bell marks the arrival pier and repeats the wave
        // motif found on the real tide wheel, without asserting a puzzle fact.
        for(const side of [-1,1]) {
          place('columns',side*.9,2.1,.05,.6,4.2,.6,'#adb7a0');
          place('cornices',side*.9,4.25,.05,.95,.22,.95,'#d4d1ad');
        }
        place('woodwork',0,4.05,.08,2.9,.32,.4,'#b0a381');
        place('metalwork',0,3.5,.08,.08,.8,.08,'#cbb781');
        place('landmark-rings',0,2.8,.12,1.4,1.4,1.4,'#c6ae76',Math.PI/2);
        place('metalwork',0,3.05,.12,1.1,.65,1.1,'#c8b079');
        place('lanterns',-.9,2.1,-.33,.22,.34,.22);
        lampPositions.push({x:x-a.dx*.7,y:2.4,z:z-a.dz*.7});
      } else if(landmark.style==='archive') {
        // A tall circular star chart set into the archive's rear structure.
        place('masonry',0,2.0,.1,3.0,4,1.1,'#b5a789');
        place('cornices',0,4.1,.1,3.5,.28,1.45,'#d5c7a3');
        place('landmark-rings',0,3.05,-.50,2.3,2.3,2.3,'#dbbd78');
        place('landmark-rings',0,3.05,-.52,1.4,1.4,1.4,'#9eb7a5',0,.5);
        for(let star=0;star<5;star++) {
          const angle=star*TAU/5;
          place('lanterns',Math.cos(angle)*.8,3.05+Math.sin(angle)*.8,-.56,.065,.065,.065);
        }
        place('woodwork',0,1.1,-.55,2.25,.12,.65,'#c0a27d');
        lampPositions.push({x:x-a.dx*.9,y:2.4,z:z-a.dz*.9});
      } else if(landmark.style==='conservatory') {
        // Broken copper rose-window and rooted growth create a different roof
        // silhouette from the machinery and archive rooms.
        for(const side of [-1,1])place('columns',side*1.45,2.4,.15,.46,4.8,.46,'#a9b99b');
        place('landmark-rings',0,3.8,.2,3.7,3.7,3.7,'#b7c19b');
        place('landmark-rings',0,3.8,.2,2.4,2.4,2.4,'#a8bca5',0,.3);
        for(let spoke=0;spoke<6;spoke++)place('woodwork',0,3.8,.2,.07,3.6,.10,'#adbe9a',0,spoke*Math.PI/3);
        place('landmark-lenses',0,3.8,.21,1.4,1.4,.10,'#c4dec9');
        for(let f=0;f<3;f++)place('ferns',(f-1)*1.05,1.25,.1,2.4,2.2,2.4,'#b2c99c');
        place('bedrock',-1.35,.5,.2,2.1,2.0,1.8,'#93a389');
      }
    }
  }

  function rebuild(s) {
    for (const {mesh, parent} of pools.values()) if (parent === architecture) mesh.count = 0;
    stats.renderedWalls=0;stats.arches=0;stats.capacityDrops=0;stats.structuralBoundaryRuns=0;lampPositions.length=0;
    const known = new Map(s.cells.map(c => [c.cell, c]));
    const coverCells=[...new Set(s.adventure?.coverCells||[])].map(id=>known.get(id)).filter(c=>c&&!c.blocked);
    stats.disclosedCoverCells=coverCells.length;stats.renderedCoverCells=0;
    coverReedReserve=coverCells.length*3;
    const bridge = s.adventure?.bridge;
    for (const c of s.cells) {
      const p = cellPosition(c.cell, s.width, s.height), style = districtFor(c.cell, s.adventure);
      const colors=palette[style]||palette.landing,n=noise(c.cell+22);
      let sx = CELL_SIZE-.025, sz = CELL_SIZE-.025, ox = 0, oz = 0;
      if (bridge && (bridge.a === c.cell || bridge.b === c.cell)) {
        const other = cellPosition(bridge.a === c.cell ? bridge.b : bridge.a,s.width,s.height);
        if (Math.abs(other.x-p.x) > .1) {sx -= .8; ox = -Math.sign(other.x-p.x)*.4;}
        else {sz -= .8; oz = -Math.sign(other.z-p.z)*.4;}
      }
      put('foundations',p.x+ox,-2.10,p.z+oz,sx,4.0,sz,0,'#7c8370');
      if (c.blocked) {
        put('bedrock',p.x,.8,p.z,2.7,2.4,2.7,n*TAU,'#a0a893');
        put('ferns',p.x+.7,1.55,p.z-.35,1.2,1.1,1.2,n*TAU); continue;
      }
      const directions = [[0,-1],[1,0],[0,1],[-1,0]];
      for (const d of directions) {
        const nx=c.cell%s.width+d[0], ny=Math.floor(c.cell/s.width)+d[1];
        const neighbor=ny*s.width+nx;
        const exists=nx>=0&&nx<s.width&&ny>=0&&ny<s.height;
        const connected=exists&&c.neighbors?.includes(neighbor);
        if (!connected) {
          // A shared wall is emitted once; its absence is from public data, never a private grid.
          if (known.has(neighbor) && neighbor<c.cell && exists) continue;
          wall(c.cell,d,p,style);
        } else if (known.has(neighbor) && c.cell<neighbor && !s.doors?.some(door=>(door.a===c.cell&&door.b===neighbor)||(door.b===c.cell&&door.a===neighbor))) {
          const neighborStyle=districtFor(neighbor,s.adventure);
          // One structural threshold in a narrow corridor, never an arbitrary
          // arch in an open room or over a character's normal walking lane.
          const narrow=c.neighbors.length<=2&&known.get(neighbor).neighbors.length<=2;
          if (style!==neighborStyle && narrow && stats.arches<3) {
            const px=p.x+d[0]*CELL_SIZE*.5,pz=p.z+d[1]*CELL_SIZE*.5,rot=d[0]?Math.PI/2:0;
            put('arches',px,-.03,pz,.93,1.03,1,rot,colors[0]); stats.arches++;
            for(const sign of [-1,1]) {
              put('cornices',px+(d[0]?0:sign*1.34),.1,pz+(d[0]?sign*1.34:0),.55,.22,.63,0,'#b2c1ab');
            }
          }
        }
      }
      if (c.checkpoint) {
        put('metalwork',p.x,.035,p.z,1.3,.055,1.3,0,'#adc3ad');
        put('patina',p.x,.07,p.z,.14,.04,.8,0,'#d3e6c5');
        // A physical refuge lantern makes a return recognizable from another
        // approach. It occupies a cell corner, leaving the walking centre open.
        const lx=p.x+.98,lz=p.z+.75;
        put('cornices',lx,.10,lz,.48,.20,.48,0,'#b9b394');
        put('metalwork',lx,.68,lz,.12,1.15,.12,0,'#c3a36b');
        put('lanterns',lx,1.34,lz,.26,.40,.26,0);
        for(const side of [-1,1])put('metalwork',lx+side*.18,1.34,lz,.04,.52,.04,0,'#e0bb7c');
        put('cornices',lx,1.64,lz,.49,.13,.43,0,'#d7be87');
        lampPositions.push({x:lx,y:1.38,z:lz});
      }
      if (c.trap) {
        for(let i=0;i<5;i++)put('woodwork',p.x+(i-2)*.3,.025,p.z,.075,.06,1.8,0,'#617877');
        for(const z of [-.9,.9])put('metalwork',p.x,.07,p.z+z,.18,1.65,.18,0,'#bda46d',0,Math.PI/2);
      }
    }
    addFloors(s,known);
    for(const c of coverCells)addCover(c,s);
    addLandmarks(s,known);
    finishPools(architecture); stats.knownCells=s.cells.length; stats.rebuilds++;
  }

  function newFixture(key, create) {
    if (fixtureMap.has(key)) return fixtureMap.get(key);
    if (fixtureMap.size>=MAX_FIXTURES) throw new RangeError('Tideglass fixture budget exceeded');
    const root=new THREE.Group(); root.name=key; fixtures.add(root);
    const record={root,...create(root)}; fixtureMap.set(key,record); stats.dynamicFixtures=fixtureMap.size; return record;
  }

  function glyphBatch(parent,material='ink') {
    const batch=new THREE.InstancedMesh(geometries.cube,materials[material],64);
    batch.name='Physical public inscription strokes';batch.count=0;batch.frustumCulled=false;
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);parent.add(batch);return batch;
  }
  function drawGlyphs(batch,draw) {
    batch.count=0;
    const line=(ax,ay,bx,by,width=.026)=>{
      if(batch.count>=64)throw new RangeError('Tideglass glyph stroke budget exceeded');
      scratch.position.set((ax+bx)*.5,(ay+by)*.5,.074);scratch.rotation.set(0,0,Math.atan2(by-ay,bx-ax));
      scratch.scale.set(Math.hypot(bx-ax,by-ay),width,.015);scratch.updateMatrix();batch.setMatrixAt(batch.count++,scratch.matrix);
    };
    const roman=(x,y,value,size=.2,angle=0)=>{
      const stroke=(ax,ay,bx,by)=>{
        const cs=Math.cos(angle),sn=Math.sin(angle);
        line(x+ax*cs-ay*sn,y+ax*sn+ay*cs,x+bx*cs-by*sn,y+bx*sn+by*cs,size*.13);
      };
      if(value===0)for(let i=0;i<8;i++) {
        const a=i*TAU/8,b=(i+1)*TAU/8;stroke(Math.cos(a)*size*.25,Math.sin(a)*size*.5,Math.cos(b)*size*.25,Math.sin(b)*size*.5);
      } else for(let i=0;i<value;i++){const u=(i-(value-1)*.5)*size*.30;stroke(u,-size*.5,u,size*.5);}
    };
    const wave=(x,y,size=.2)=>{
      for(const row of [-1,1])for(let j=0;j<4;j++)line(x+(j/4-.5)*size,y+row*size*.15+(j%2?1:-1)*size*.09,
        x+((j+1)/4-.5)*size,y+row*size*.15+((j+1)%2?1:-1)*size*.09,size*.09);
    };
    const sun=(x,y,size=.2)=>{
      for(let i=0;i<8;i++){const a=i*TAU/8,b=(i+1)*TAU/8;line(x+Math.cos(a)*size*.30,y+Math.sin(a)*size*.30,x+Math.cos(b)*size*.30,y+Math.sin(b)*size*.30,size*.08);}
      for(let i=0;i<4;i++){const a=i*TAU/4;line(x+Math.cos(a)*size*.38,y+Math.sin(a)*size*.38,x+Math.cos(a)*size*.55,y+Math.sin(a)*size*.55,size*.08);}
    };
    const equals=(x,y,size=.12)=>{for(const side of [-1,1])line(x-size*.5,y+side*.028,x+size*.5,y+side*.028,.023);};
    draw({line,roman,wave,sun,equals});batch.instanceMatrix.needsUpdate=true;
  }
  function inscriptionFactGlyphs(record,fact) {
    drawGlyphs(record.glyphs,({line,roman,wave,sun,equals})=>{
      if(fact.kind==='tide') {wave(-.31,.15,.30);equals(-.02,.15,.13);roman(.28,.15,fact.value+1,.27);}
      else {
        sun(-.43,.15,.19);equals(-.25,.15,.10);wave(-.055,.15,.20);
        line(.12,.15,.23,.15,.024);line(.175,.095,.175,.205,.024);roman(.36,.15,fact.value,.23);
      }
      // Three stations on a closed cycle communicate the public modulus.
      for(let i=0;i<9;i++){const a=i*TAU/9,b=(i+1)*TAU/9;line(Math.cos(a)*.17,-.22+Math.sin(a)*.14,Math.cos(b)*.17,-.22+Math.sin(b)*.14,.018);}
      for(let i=0;i<3;i++){const a=i*TAU/3;roman(Math.cos(a)*.26,-.22+Math.sin(a)*.20,i+1,.07);}
      line(.17,-.22,.20,-.15,.018);line(.17,-.22,.105,-.19,.018);
    });
  }
  function createDial(root, symbol) {
    mesh('box','stone',root,0,.22,0,.84,.45,.72);
    mesh('cone','bronze',root,0,.58,0,.44,.4,.44);
    mesh('ring','bronze',root,0,.008,0,1.72,1.72,.16,-Math.PI/2);
    const wheel=new THREE.Group(); wheel.position.set(0,.98,.1); root.add(wheel);
    mesh('cylinder','bronze',wheel,0,0,0,.83,.16,.83,Math.PI/2);
    mesh('ring','glass',wheel,0,0,.1,.76,.76,.76);
    const glyphs=glyphBatch(wheel,'trim');glyphs.position.z=.055;
    drawGlyphs(glyphs,({roman,wave,sun})=>{
      for(let i=0;i<3;i++){const a=i*TAU/3;roman(-Math.sin(a)*.29,Math.cos(a)*.29,i+1,.14,a);}
      if(symbol==='sun')sun(0,0,.26);else wave(0,0,.30);
    });
    mesh('box','amber',root,0,1.46,.15,.10,.16,.07);
    const grip=mesh('cylinder','bronze',wheel,.23,0,.22,.085,.22,.085,Math.PI/2);
    grip.name='sluice wheel grip';
    const anchor=new THREE.Object3D();anchor.position.set(.23,0,.31);anchor.name='sluice wheel hand contact';wheel.add(anchor);
    return{kind:'dial',wheel,anchor,target:0,turnFrom:0,turnDelta:0,ownedInstances:[glyphs]};
  }
  function createInscription(root) {
    mesh('box','stone',root,0,.35,0,.85,.7,.30);
    const face=new THREE.Group();face.position.set(0,.76,.05);face.rotation.x=-.42;root.add(face);
    mesh('box','trim',face,0,0,0,1.15,.86,.10);
    const glyphs=glyphBatch(face),shutter=new THREE.Group();shutter.position.set(0,-.44,.12);face.add(shutter);
    mesh('box','timber',shutter,0,.44,0,1.17,.88,.07);
    mesh('box','bronze',shutter,0,.70,.055,.32,.075,.07);
    const anchor=new THREE.Object3D();anchor.position.set(0,.70,.10);anchor.name='inscription latch contact';shutter.add(anchor);
    const readMark=mesh('sphere','glass',face,.47,.34,.08,.065,.065,.02);readMark.visible=false;
    return{kind:'inscription',anchor,readMark,glyphs,shutter,target:0,revealFrom:0,factSignature:'',publicFact:null,ownedInstances:[glyphs]};
  }
  function createDoor(root, isBridge) {
    for(const z of [-1.2,1.2]) {
      mesh('box','stone',root,0,1.5,z,.65,3,.65);
      mesh('box','trim',root,0,3.04,z,.91,.22,.91);
      mesh('sphere','amber',root,.08,2.7,z,.13,.23,.13);
    }
    mesh('box','stone',root,0,3.23,0,.69,.35,3.1);
    if(isBridge) {
      const span=new THREE.Group();span.position.x=-.82;root.add(span);
      mesh('box','timber',span,.82,-.07,0,1.64,.15,2.15);
      for(const z of [-.98,.98])mesh('box','bronze',span,.82,.035,z,1.64,.07,.09);
      for(let i=0;i<6;i++)mesh('box','bronze',span,.15+i*.27,.02,0,.045,.045,2.1);
      for(const z of [-1.17,1.17])mesh('ring','bronze',root,0,1.2,z,.55,.55,.55,0,Math.PI/2);
      return{kind:'bridge',moving:span,target:Math.PI*.46};
    }
    const gate=new THREE.Group();root.add(gate);
    for(let i=-3;i<=3;i++)mesh('box','bronze',gate,0,1.23,i*.33,.15,2.46,.12);
    for(const y of [.35,1.95])mesh('box','bronze',gate,0,y,0,.18,.12,2.3);
    return{kind:'gate',moving:gate,target:0};
  }

  function syncFixtures(s) {
    for(const r of fixtureMap.values())r.root.visible=false;
    for(const d of s.adventure?.dials||[]) {
      const r=newFixture(`dial:${d.id}`,root=>createDial(root,d.symbol));
      const p=cellPosition(d.cell,s.width,s.height);r.root.position.set(p.x+.88,0,p.z-.8);
      r.root.visible=true;r.cell=d.cell;
      const target=-d.setting*TAU/3;
      if(target!==r.target){r.turnFrom=r.wheel.rotation.z;r.turnDelta=((target-r.turnFrom+Math.PI)%TAU+TAU)%TAU-Math.PI;r.target=target;}
      if(!r.initialized){r.wheel.rotation.z=r.target;r.turnFrom=r.target;r.turnDelta=0;r.initialized=true;}
    }
    for(const i of s.adventure?.inscriptions||[]) {
      const r=newFixture(`inscription:${i.id}`,createInscription),p=cellPosition(i.cell,s.width,s.height);
      r.root.position.set(p.x-.87,0,p.z-.72);r.root.visible=true;r.cell=i.cell;
      const fact=i.read===true&&i.fact&&['tide','sun-offset'].includes(i.fact.kind)&&Number.isInteger(i.fact.value)&&i.fact.value>=0&&i.fact.value<3?i.fact:null;
      const signature=fact?JSON.stringify([fact.kind,fact.value,fact.modulus]):'';
      if(signature!==r.factSignature) {
        r.factSignature=signature;r.publicFact=fact?{kind:fact.kind,value:fact.value,modulus:fact.modulus}:null;
        if(fact)inscriptionFactGlyphs(r,fact);else{r.glyphs.count=0;r.glyphs.instanceMatrix.needsUpdate=true;}
      }
      const target=fact?2.65:0;if(target!==r.target){r.revealFrom=r.shutter.rotation.x;r.target=target;}
      r.readMark.visible=Boolean(fact);
      if(!r.initialized){r.shutter.rotation.x=r.target;r.initialized=true;}
    }
    const doors=s.doors||[], bridge=s.adventure?.bridge;
    for(const d of doors) {
      const isBridge=d.id===bridge?.id;
      const r=newFixture(`door:${d.id}`,root=>createDoor(root,isBridge));
      const a=cellPosition(d.a,s.width,s.height),b=cellPosition(d.b,s.width,s.height);
      r.root.position.set((a.x+b.x)/2,0,(a.z+b.z)/2);r.root.rotation.y=Math.abs(b.z-a.z)>.1?Math.PI/2:0;
      r.root.visible=true;r.target=isBridge?(d.open?0:Math.PI*.46):(d.open?2.7:0);
      if(!r.initialized){
        if(isBridge)r.moving.rotation.z=r.target;else r.moving.position.y=r.target;
        r.initialized=true;
      }
    }
    if(Number.isInteger(s.exitCell)) {
      const r=newFixture('exit',root=>{
        mesh('ring','bronze',root,0,.025,0,1.8,1.8,1.8,-Math.PI/2);
        for(let i=0;i<4;i++)mesh('box','glass',root,Math.cos(i*TAU/4)*.7,.03,Math.sin(i*TAU/4)*.7,.13,.03,.13);
        return{kind:'exit'};
      }); const p=cellPosition(s.exitCell,s.width,s.height);r.root.position.set(p.x,0,p.z);r.root.visible=true;
    }
  }

  function update(snapshot) {
    if(disposed)throw new Error('Cannot update a disposed Tideglass world');
    if(!snapshot||!Array.isArray(snapshot.cells))return;
    if(snapshot.cells.length>MAX_CELLS)throw new RangeError(`Tideglass supports at most ${MAX_CELLS} public cells`);
    if(snapshot.runToken!==runToken) {
      runToken=snapshot.runToken;topology='';
      for(const r of fixtureMap.values()){for(const instance of r.ownedInstances||[])instance.dispose();fixtures.remove(r.root);}
      fixtureMap.clear();landmarkAnchors.clear();floorPatches.clear();floorAssignments.clear();renderedCells=[];stats.dynamicFixtures=0;
    }
    latest=snapshot;buildBackdrop(snapshot.width,snapshot.height);
    const a=snapshot.adventure;
    const signature=JSON.stringify([snapshot.width,snapshot.height,
      snapshot.cells.map(c=>[c.cell,c.neighbors,c.blocked,c.trap,c.checkpoint]),
      snapshot.doors?.map(d=>[d.id,d.a,d.b]),
      a?.landmarks?.map(l=>[l.id,l.style,l.cells]),a?.coverCells,a?.bridge?[a.bridge.id,a.bridge.a,a.bridge.b]:null]);
    if(signature!==topology){topology=signature;rebuild(snapshot);}
    syncFixtures(snapshot);
    const here=cellPosition(snapshot.currentCell,snapshot.width,snapshot.height);
    const nearest=lampPositions.map(p=>({...p,d:(p.x-here.x)**2+(p.z-here.z)**2})).sort((a,b)=>a.d-b.d).slice(0,3);
    lanternLights.forEach((light,i)=>{
      const p=nearest[i];light.intensity=p?13:0;
      if(p)light.position.set(p.x,p.y,p.z);
    });
  }
  function animate(time, delta, settings = {}) {
    if(disposed)return;
    animationTime=Number.isFinite(time)?time:animationTime;
    const reduced=settings.reducedMotion===true,blend=reduced?1:1-Math.exp(-Math.max(0,delta||0)*5);
    if(!reduced){waterTexture.offset.x=animationTime*.0012;waterTexture.offset.y=animationTime*.0007;}
    for(const r of fixtureMap.values()) {
      const active=settings.activeMechanism?.cell===r.cell&&Number.isFinite(settings.activeMechanism?.phase);
      const phase=active?clamp(settings.activeMechanism.phase,0,1):null;
      const contact=active?clamp((phase-.4)/.46,0,1):null;
      const eased=contact===null?null:contact*contact*(3-2*contact);
      if(r.kind==='dial') {
        // The state is already public. Its visual response waits for the
        // actor's actual interaction contact phase; no tune action is invented.
        if(active&&!reduced){if(phase>=.4)r.wheel.rotation.z=r.turnFrom+r.turnDelta*eased;continue;}
        let difference=r.target-r.wheel.rotation.z;
        difference=((difference+Math.PI)%TAU+TAU)%TAU-Math.PI;
        r.wheel.rotation.z+=difference*blend;
      } else if(r.kind==='inscription') {
        if(active&&!reduced){if(phase>=.4)r.shutter.rotation.x=r.revealFrom+(r.target-r.revealFrom)*eased;continue;}
        r.shutter.rotation.x+=(r.target-r.shutter.rotation.x)*blend;
      } else if(r.kind==='bridge'){
        // A newly observed opening follows the completed wheel contact. The
        // authority may already permit traversal; this only stages its image.
        if(!(settings.holdBridge===true&&r.target===0))r.moving.rotation.z+=(r.target-r.moving.rotation.z)*blend;
      }
      else if(r.kind==='gate')r.moving.position.y+=(r.target-r.moving.position.y)*blend;
    }
  }
  function diagnostics() {
    let instances=0;for(const {mesh} of pools.values())instances+=mesh.count;
    return{...stats,instances,geometryResources:Object.keys(geometries).length,
      materialResources:Object.keys(materials).length,textureResources:textures.length,
      instancePools:pools.size,maxPublicCells:MAX_CELLS,maxFixtures:MAX_FIXTURES,
      activeFixtures:[...fixtureMap.values()].filter(r=>r.root.visible).length,
      publicLandmarks:landmarkAnchors.size,shadowlessLanternLights:lanternLights.length,
      renderedCells:[...renderedCells],floorPatches:floorPatches.size,
      disclosedInscriptionFacts:[...fixtureMap.values()].filter(r=>r.kind==='inscription'&&r.root.visible&&r.publicFact).map(r=>({cell:r.cell,...r.publicFact})),
      glyphInstanceBatches:[...fixtureMap.values()].reduce((sum,r)=>sum+(r.ownedInstances?.length||0),0),
      publicOnly:true,runToken,disposed};
  }
  function interactionObject(cell){
    for(const r of fixtureMap.values())if(r.cell===cell&&r.root.visible&&r.anchor)return r.root;
    return null;
  }
  function interactionAnchor(cell,target){
    for(const r of fixtureMap.values())if(r.cell===cell&&r.root.visible&&r.anchor){
      r.root.updateWorldMatrix(true,true);r.anchor.getWorldPosition(target);return true;
    }
    return false;
  }
  function bridgePending(){
    if(latest?.adventure?.bridge?.open!==true)return false;
    for(const r of fixtureMap.values())if(r.kind==='bridge'&&r.root.visible)
      return r.target===0&&Math.abs(r.moving.rotation.z)>.035;
    return false;
  }
  function dispose() {
    if(disposed)return;disposed=true;
    for(const {mesh} of pools.values())mesh.dispose();
    for(const r of fixtureMap.values())for(const instance of r.ownedInstances||[])instance.dispose();
    for(const g of Object.values(geometries))g.dispose();
    for(const m of Object.values(materials))m.dispose();
    for(const t of textures)t.dispose();
    fixtureMap.clear();landmarkAnchors.clear();floorPatches.clear();floorAssignments.clear();renderedCells=[];pools.clear();group.clear();latest=null;
  }
  return{group,update,animate,dispose,diagnostics,interactionObject,interactionAnchor,bridgePending};
}
