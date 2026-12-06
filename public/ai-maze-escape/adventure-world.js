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
  landing: ['#a5a28e', '#a6a38f', '#a09f8c'],
  orrery: ['#8c9e9b', '#91a29e', '#8b9d99'],
  archive: ['#aa9475', '#ac9879', '#a99478'],
  conservatory: ['#99a48c', '#9da78f', '#97a18a'],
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
  // Paving joins at a construction seam. Large clipped corners used to make
  // every public floor allocation read as a separate board-game platform.
  const outline=[[-.5,-.488],[-.489,-.5],[.486,-.5],[.5,-.485],[.5,.489],[.488,.5],[-.487,.5],[-.5,.486]];
  outline.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,steps:1});
  g.rotateX(-Math.PI/2);g.center();g.computeBoundingBox();
  const p=g.getAttribute('position'),uv=[];
  for(let i=0;i<p.count;i++)uv.push(p.getX(i)+.5,p.getZ(i)+.5);
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return g;
}

function windowGeometry() {
  // Closed, recessed fanlights: the sill is always above head height or a
  // continuous solid dado. They never suggest another navigable doorway.
  const s=new THREE.Shape();s.moveTo(-.5,0);s.lineTo(.5,0);s.lineTo(.5,.68);
  s.bezierCurveTo(.5,.86,.26,1,0,1);s.bezierCurveTo(-.26,1,-.5,.86,-.5,.68);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:.10,bevelEnabled:false,curveSegments:10,steps:1});g.translate(0,0,-.05);return g;
}

function bellGeometry() {
  return new THREE.LatheGeometry([[.12,0],[.43,0],[.45,.07],[.35,.13],[.30,.28],[.25,.55],[.12,.65],[0,.67]]
    .map(([x,y])=>new THREE.Vector2(x,y)),18);
}

function batteredFootingGeometry() {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([
    -.5,.5,-.5,.5,.5,-.5,.5,.5,.5,-.5,.5,.5,
    -.62,-.5,-.62,.62,-.5,-.62,.62,-.5,.62,-.62,-.5,.62,
  ],3));
  g.setIndex([0,3,2,0,2,1,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7]);
  const result=g.toNonIndexed();g.dispose();result.computeVertexNormals();
  const p=result.getAttribute('position'),uv=[];for(let i=0;i<p.count;i++)uv.push(p.getX(i)+.5,p.getY(i)+.5);
  result.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return result;
}

function architecturalSurface(material,kind,density=.36) {
  // Texture density belongs to metres, not to a cell or instance. A wall run
  // can grow on disclosure without stretching the stone grain across it.
  // This reuses the material's standard texture sample; no triplanar pass.
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vTideWorld;\n'+shader.vertexShader;
    shader.fragmentShader='varying vec3 vTideWorld;\n'+shader.fragmentShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 tidePosition=vec4(transformed,1.0);
      vec3 tideNormal=objectNormal;
      #ifdef USE_INSTANCING
        tidePosition=instanceMatrix*tidePosition;
        tideNormal=mat3(instanceMatrix)*tideNormal;
      #endif
      vTideWorld=(modelMatrix*tidePosition).xyz;
      tideNormal=abs(normalize(mat3(modelMatrix)*tideNormal));
      vec2 tideUv=tideNormal.y>.65?vTideWorld.xz:(tideNormal.x>tideNormal.z?vTideWorld.zy:vTideWorld.xy);
      #ifdef USE_MAP
        vMapUv=tideUv*${density.toFixed(4)};
      #endif
      #ifdef USE_BUMPMAP
        vBumpMapUv=tideUv*${density.toFixed(4)};
      #endif`);
    const surface=kind==='boards'?`
      float board=fract(vTideWorld.x*4.0);
      float join=smoothstep(.0,.018,board)*(1.0-smoothstep(.982,1.0,board));
      float end=fract(vTideWorld.z*.29+floor(vTideWorld.x*4.0)*.37);
      join*=mix(.67,1.0,smoothstep(.0,.012,end));
      diffuseColor.rgb*=mix(.48,1.0,join);`:
      kind==='floor'?`
      // Bonded courses and staggered long stones share the same world
      // scale across every disclosed floor patch, including newly joined ones.
      vec2 course=vec2(vTideWorld.x/1.52,vTideWorld.z/.76);
      course.x+=mod(floor(course.y),2.0)*.5;
      vec2 edge=min(fract(course),1.0-fract(course))*vec2(1.52,.76);
      float joint=smoothstep(.003,.022,min(edge.x,edge.y));
      float stone=.93+.07*fract(sin(dot(floor(course),vec2(17.31,39.73)))*4375.13);
      float wash=.96+.04*sin(vTideWorld.x*.58+sin(vTideWorld.z*.42));
      diffuseColor.rgb*=mix(.48,stone,joint)*wash;`:`
      float tideStain=sin((vTideWorld.x+vTideWorld.z)*2.13)*.09+sin((vTideWorld.x-vTideWorld.z)*.63)*.06;
      float dry=smoothstep(-.85,.72+tideStain,vTideWorld.y);
      diffuseColor.rgb*=mix(vec3(.43,.54,.50),vec3(1.0),dry);
      ${kind==='foundation'?`
      float course=vTideWorld.y/.52;
      vec2 block=vec2((vTideWorld.x+vTideWorld.z)/1.45+mod(floor(course),2.0)*.5,course);
      vec2 seam=min(fract(block),1.0-fract(block));
      float mortar=smoothstep(.006,.028,min(seam.x,seam.y));
      diffuseColor.rgb*=mix(.59,1.0,mortar);`:''}`;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+surface);
  };
  material.customProgramCacheKey=()=>`tideglass-architecture-v5:${kind}:${density}`;
  return material;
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

function shelterRushGeometry() {
  const vertices=[],colors=[],base=new THREE.Color('#66744d'),tip=new THREE.Color('#abb884'),color=new THREE.Color();
  const triangle=(a,b,c)=>{for(const p of [a,b,c]){vertices.push(...p);color.copy(base).lerp(tip,clamp(p[1]/2,0,1));colors.push(color.r,color.g,color.b);}};
  // Overlapping, folded rush blades make a protected bank, with air above its
  // crown and between its rooted bases. There is no opaque sphere inside it.
  for(let row=0;row<2;row++)for(let leaf=0;leaf<7;leaf++){
    const x=(leaf-3)*.155+(row?.055:0),z=(row-.5)*.23,height=1.92+noise(leaf+row*17)*.11;
    const at=t=>{const width=.14*Math.pow(Math.max(0,1-t*t),.36),cx=x+Math.sin(t*Math.PI)*.025*(leaf%2?1:-1),cz=z+.20*t*t;
      return[[cx-width,height*t,cz],[cx,height*t,cz+.045],[cx+width,height*t,cz]];};
    for(let step=0;step<6;step++){
      const a=at(step/6),b=at((step+1)/6);
      for(let side=0;side<2;side++){triangle(a[side],a[side+1],b[side+1]);triangle(a[side],b[side+1],b[side]);}
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}

function makeTexture(kind) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const n = noise(x + y * 256), grain = noise(Math.floor(x / 8) + Math.floor(y / 8) * 37);
    const wave = Math.sin(x * .087 + Math.sin(y * .045) * 3) * Math.cos(y * .065);
    const cloud=Math.sin(x*.026+Math.sin(y*.021)*2)+Math.cos(y*.031+x*.008);
    const flake=Math.sin(x*.071+Math.sin(y*.044)*3)+Math.cos(y*.091+Math.sin(x*.038)*2);
    const wash=Math.max(0,Math.sin(x*.094+Math.sin(y*.012)*.45))*(.35+y/390);
    const value = kind === 'water' ? 125 + wave * 28 + n * 7 : kind==='floor'?188+cloud*13+(n-.5)*15+(grain-.5)*12:
      kind==='plaster'?211+cloud*8+(n-.5)*12-wash*24-(flake>1.36?(flake-1.36)*45:0):
      kind==='wood'?157+Math.sin((x+Math.sin(y*.04)*3)*.65)*16+(n-.5)*18:217+(n-.5)*24+(grain-.5)*15;
    const at = (x + y * 256) * 4;
    img.data[at]=value;img.data[at+1]=kind==='wood'?value*.86:value;img.data[at+2]=kind==='wood'?value*.63:value;
    img.data[at+3]=kind==='contact'?Math.round(255*Math.pow(1-y/255,2.2)):255;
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
  texture.colorSpace = ['stone','floor','wood','plaster'].includes(kind) ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.repeat.set(kind === 'water' ? 16 : 1, kind === 'water' ? 16 : 1);
  return texture;
}

/** Fixed GPU pools; updates alter matrices only when public topology changes. */
export function createAdventureWorld({ balanced = false } = {}) {
  const group = new THREE.Group(); group.name = 'Tideglass — discovered waterworks';
  const architecture = new THREE.Group(), scenery = new THREE.Group(), fixtures = new THREE.Group();
  group.add(architecture, scenery, fixtures);
  const stoneTexture = makeTexture('stone'), reliefTexture = makeTexture('relief'), waterTexture = makeTexture('water');
  const floorTexture=makeTexture('floor'),woodTexture=makeTexture('wood'),plasterTexture=makeTexture('plaster'),contactTexture=makeTexture('contact');
  const textures = [stoneTexture, reliefTexture, waterTexture,floorTexture,woodTexture,plasterTexture,contactTexture];
  const materials = {
    stone: architecturalSurface(new THREE.MeshStandardMaterial({color: '#e7e8dd', map: stoneTexture, bumpMap: reliefTexture, bumpScale: .025, roughness: .94, metalness: .01}),'stone',.65),
    trim: new THREE.MeshStandardMaterial({color: '#a6b4a4', map: stoneTexture, bumpMap: reliefTexture, bumpScale: .025, roughness: .89}),
    rock: architecturalSurface(new THREE.MeshStandardMaterial({color: '#acb4a1', map: stoneTexture, roughness: 1, bumpMap: reliefTexture, bumpScale: .045}),'foundation',.60),
    floor: architecturalSurface(new THREE.MeshStandardMaterial({color:'#eee8d8',map:floorTexture,bumpMap:floorTexture,bumpScale:.025,roughness:.93}),'floor',.31),
    plaster: architecturalSurface(new THREE.MeshStandardMaterial({color:'#e6e2cd',map:plasterTexture,bumpMap:reliefTexture,bumpScale:.02,roughness:.97}),'plaster',.31),
    bronze: new THREE.MeshStandardMaterial({color: '#927a4c', roughness: .55, metalness: .62, bumpMap: reliefTexture, bumpScale: .018}),
    timber: new THREE.MeshStandardMaterial({color: '#d6bd8a', map: woodTexture, roughness: .94}),
    boards: architecturalSurface(new THREE.MeshStandardMaterial({color:'#d6bd99',map:woodTexture,bumpMap:reliefTexture,bumpScale:.015,roughness:.85}),'boards',.30),
    iron: new THREE.MeshStandardMaterial({color:'#617879',roughness:.72,metalness:.46}),
    window: new THREE.MeshStandardMaterial({color:'#91bab9',emissive:'#3c747b',emissiveIntensity:.24,roughness:.43,metalness:.15}),
    recess: new THREE.MeshStandardMaterial({color:'#263e3e',roughness:1}),
    contact:new THREE.MeshBasicMaterial({color:'#0c211f',map:contactTexture,transparent:true,opacity:.28,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),
    foliage: new THREE.MeshStandardMaterial({color: '#567d5b', roughness: 1, side: THREE.DoubleSide}),
    reed: new THREE.MeshStandardMaterial({color: '#ece7c9', vertexColors: true, roughness: 1, side: THREE.DoubleSide}),
    amber: new THREE.MeshStandardMaterial({color: '#ffd494', emissive: '#ffb34d', emissiveIntensity: 2.1, roughness: .36}),
    glass: new THREE.MeshStandardMaterial({color: '#6fa99d', emissive: '#70d5bc', emissiveIntensity: .55, roughness: .32, metalness: .2}),
    ink: new THREE.MeshStandardMaterial({color: '#283d3c', roughness: 1}),
    water: new THREE.MeshStandardMaterial({color: '#122e30', roughness: .72, metalness: .08, bumpMap: waterTexture, bumpScale: .065}),
    mist: new THREE.MeshBasicMaterial({color: '#91bdb2', transparent: true, opacity: .055, depthWrite: false, side: THREE.DoubleSide}),
  };
  const geometries = {
    box: bevelBox(), cube: new THREE.BoxGeometry(1, 1, 1), arch: archGeometry(),slab:slabGeometry(),broadleaf:broadLeafGeometry(),footing:batteredFootingGeometry(),shelter:shelterRushGeometry(),
    window:windowGeometry(),bell:bellGeometry(),dome:new THREE.SphereGeometry(.5,24,10,0,TAU,0,Math.PI/2),
    cylinder: new THREE.CylinderGeometry(.5, .5, 1, balanced ? 10 : 16),
    cone: new THREE.CylinderGeometry(.34, .5, 1, balanced ? 8 : 12),
    sphere: new THREE.IcosahedronGeometry(.5, 1), rock: new THREE.DodecahedronGeometry(.5, 0),
    ring: new THREE.TorusGeometry(.5, .055, 6, balanced ? 18 : 28),
    fern: fernGeometry(), reed: reedGeometry(), plane: new THREE.PlaneGeometry(1, 1),
  };
  const pools = new Map(), scratch = new THREE.Object3D(), colour = new THREE.Color();
  const stats = {rebuilds: 0, knownCells: 0, renderedWalls: 0, arches: 0, capacityDrops: 0, dynamicFixtures: 0,
    disclosedCoverCells:0,renderedCoverCells:0,structuralBoundaryRuns:0,architecturalBays:0};
  const fixtureMap = new Map();
  const landmarkAnchors = new Map();
  const coverPlants=[],coverCenters=new Map(),coverPoseMemory=new Map();
  const coverRay=new THREE.Raycaster(),coverRayDirection=new THREE.Vector3(),coverHits=[];
  const coverOrient=new THREE.Quaternion(),coverBend=new THREE.Quaternion(),coverEuler=new THREE.Euler();
  let occupiedCover=null;
  // Only already disclosed solid construction participates in spectator
  // sightlines. Cover plants and undiscovered rooms cannot steer the camera.
  const cameraSolids=[],cameraDoorSolids=[],cameraRefugeSolids=[];
  const doorSolid=new THREE.Box3();
  const floorPatches=new Map(),floorAssignments=new Map();
  let renderedCells=[];
  const lampPositions = [];
  const lanternLights = Array.from({length:3},()=>{
    const light=new THREE.PointLight('#ffcc8b',0,8.8,2);
    light.castShadow=false;group.add(light);return light;
  });
  let topology = '', backdrop = '', runToken = '', latest = null, disposed = false;
  let animationTime = 0;

  function makePool(key, geo, mat, capacity, parent = architecture, shadow = true) {
    const mesh = new THREE.InstancedMesh(geometries[geo], materials[mat], capacity);
    mesh.name = key; mesh.count = 0; mesh.castShadow = shadow; mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false;
    parent.add(mesh); pools.set(key, {mesh, capacity, parent}); return mesh;
  }
  makePool('flagstones', 'slab', 'floor', MAX_CELLS * 5);
  makePool('floorboards','slab','boards',MAX_CELLS);
  makePool('foundations', 'footing', 'rock', MAX_CELLS * 4);
  makePool('masonry', 'box', 'stone', MAX_CELLS * 30);
  makePool('cornices', 'box', 'trim', MAX_CELLS * 14);
  makePool('plaster','box','plaster',MAX_CELLS*5);
  makePool('recesses','box','recess',MAX_CELLS*3);
  makePool('glazing','window','window',MAX_CELLS*2,architecture,false);
  makePool('ironwork','cube','iron',MAX_CELLS*20);
  makePool('wall-contact','plane','contact',MAX_CELLS*3,architecture,false);
  makePool('arches', 'arch', 'stone', MAX_CELLS * 2);
  makePool('bedrock', 'rock', 'rock', MAX_CELLS * 7);
  makePool('ferns', 'fern', 'foliage', MAX_CELLS * 4, architecture, false);
  makePool('reeds', 'reed', 'reed', MAX_CELLS * 3, architecture, false);
  makePool('cover-masses','shelter','reed',MAX_CELLS*8,architecture,false);
  makePool('broad-leaves','broadleaf','foliage',MAX_CELLS*5,architecture,false);
  makePool('metalwork', 'cylinder', 'bronze', MAX_CELLS * 5);
  makePool('woodwork', 'box', 'timber', MAX_CELLS * 8);
  makePool('lanterns', 'sphere', 'amber', MAX_CELLS, architecture, false);
  makePool('patina', 'box', 'glass', MAX_CELLS * 3, architecture, false);
  makePool('landmark-rings', 'ring', 'bronze', 48);
  makePool('tidal-bells','bell','bronze',8);
  makePool('horizon-windows', 'cube', 'recess', 100, scenery, false);
  makePool('horizon-columns', 'box', 'stone', 80, scenery, false);
  makePool('horizon-arches', 'arch', 'stone', 30, scenery, false);
  makePool('horizon-towers','cylinder','stone',12,scenery,false);
  makePool('horizon-domes','dome','iron',8,scenery,false);
  makePool('basin-banks','footing','rock',4,scenery,false);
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
      // Rebuild writes the complete active prefix. Unused fixed capacity does
      // not need another upload; zero-length ranges have special WebGL meaning.
      if(mesh.count===0)continue;
      for(const attribute of [mesh.instanceMatrix,mesh.instanceColor])if(attribute){
        attribute.clearUpdateRanges();attribute.addUpdateRange(0,mesh.count*attribute.itemSize);attribute.needsUpdate=true;
      }
      mesh.boundingSphere=null;mesh.boundingBox=null;
    }
  }
  function mesh(geometry, material, parent, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(geometries[geometry], materials[material]);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz);
    m.castShadow = material !== 'amber' && material !== 'glass'; m.receiveShadow = true; parent.add(m); return m;
  }

  function fixtureBatch(parent,geometry,material,parts,name) {
    const batch=new THREE.InstancedMesh(geometries[geometry],materials[material],parts.length);
    batch.name=name;batch.castShadow=true;batch.receiveShadow=true;
    for(let i=0;i<parts.length;i++){
      const [x,y,z,sx,sy,sz,rx=0,ry=0,rz=0]=parts[i];
      scratch.position.set(x,y,z);scratch.scale.set(sx,sy,sz);scratch.rotation.set(rx,ry,rz);scratch.updateMatrix();
      batch.setMatrixAt(i,scratch.matrix);
    }
    batch.instanceMatrix.needsUpdate=true;parent.add(batch);return batch;
  }
  const linkDirection=new THREE.Vector3(),linkUp=new THREE.Vector3(0,1,0);
  function fitLink(part,ax,ay,az,bx,by,bz,width) {
    linkDirection.set(bx-ax,by-ay,bz-az);const length=linkDirection.length();
    part.position.set((ax+bx)*.5,(ay+by)*.5,(az+bz)*.5);part.scale.set(width,length,width);
    part.quaternion.setFromUnitVectors(linkUp,linkDirection.multiplyScalar(1/Math.max(.00001,length)));
  }

  function buildBackdrop(width, height) {
    const signature = `${width}:${height}`; if (backdrop === signature) return;
    backdrop = signature;
    for (const {mesh, parent} of pools.values()) if (parent === scenery) mesh.count = 0;
    const hx = width * CELL_SIZE / 2, hz = height * CELL_SIZE / 2;
    // Substantial sloped retaining masonry encloses the reservoir. It is a
    // lower civil structure, not a thin line suggesting a hidden upper route.
    for(const side of [-1,1]){
      put('basin-banks',side*(hx+4.3),-2.25,0,3.4,3.0,height*CELL_SIZE+12.0,0,'#8c9c8d');
      put('basin-banks',0,-2.25,side*(hz+4.3),width*CELL_SIZE+12.0,3.0,3.4,0,'#87998c');
    }
    // Enclosed buildings have a consistent scale and a legible roof line.
    // They occupy only the region beyond the ENTIRE possible public grid.
    // Their dimensions depend on bounds, never on seed, rooms or hidden cells.
    const tx=-hx-10,tz=-hz-8;
    put('horizon-columns',tx,-1.3,tz,11,7.2,11,0,'#738882');
    put('horizon-towers',tx,6.4,tz,7.9,12.8,7.9,0,'#91a59d');
    put('horizon-towers',tx,12.7,tz,8.7,.55,8.7,0,'#a3b4a7');
    put('horizon-domes',tx,13,tz,8.4,7.3,8.4,0,'#829f9a');
    put('horizon-towers',tx,17,tz,1.3,2,1.3,0,'#9eb3a8');
    put('horizon-domes',tx,18,tz,1.9,1.9,1.9,0,'#a6bab0');
    for(let i=0;i<10;i++) {
      const a=i*TAU/10;
      put('horizon-windows',tx+Math.sin(a)*3.96,9.7,tz+Math.cos(a)*3.96,.72,2.1,.12,a,'#7c9995');
    }
    const px=tx+16,pz=-hz-13;
    put('horizon-columns',px,2.1,pz,17,9.8,9,0,'#8da098');
    put('horizon-columns',px,7,pz,18,.5,10,0,'#a5b4a5');
    for(const side of [-1,1])put('horizon-columns',px,8.1,pz+side*2.3,18,.45,5.2,0,'#526e72',side*.39);
    for(let i=-2;i<=2;i++) {
      put('horizon-windows',px+i*2.8,4.2,pz+4.56,1.15,2.8,.15,0,'#638786');
      put('horizon-columns',px+i*2.8,1.25,pz+4.65,1.5,.22,.46,0,'#a1b0a3');
    }
    // A few real aqueduct spans belong to the remote waterworks. The previous
    // wall of enormous repeated pillars and polygonal rocks is removed.
    const az=-hz-20;
    put('horizon-columns',5,-2.5,az,42,4.4,4.8,0,'#6b827e');
    for(let i=0;i<5;i++) {
      const x=-8+i*7;
      put('horizon-columns',x,1.65,az,1.3,7.3,2.1,0,'#849c94');
      if(i<4)put('horizon-arches',x+3.5,1.7,az,2.3,1.15,2.5,0,'#95a79a');
    }
    put('horizon-columns',6,5.6,az,30,.6,2.5,0,'#a4b3a3');
    const cx=hx+9,cz=-hz*.4;
    put('horizon-columns',cx,.8,cz,6.5,6.8,7,0,'#7d928c');
    put('horizon-towers',cx,7.4,cz,3.1,11.8,3.1,0,'#7e9692');
    put('horizon-towers',cx,13.3,cz,3.9,.7,3.9,0,'#a6b9ac');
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
      const colors=floorPalette[style]||floorPalette.landing;
      let sx=w*CELL_SIZE-.018,sz=h*CELL_SIZE-.018,x=p.x+(w-1)*CELL_SIZE*.5,z=p.z+(h-1)*CELL_SIZE*.5;
      if(bridgeCells.has(cell)&&w*h===1) {
        const other=cellPosition(bridge.a===cell?bridge.b:bridge.a,s.width,s.height);
        if(Math.abs(other.x-p.x)>.1){sx-=.8;x-=Math.sign(other.x-p.x)*.4;}
        else{sz-=.8;z-=Math.sign(other.z-p.z)*.4;}
      }
      // Connected disclosed patches never span an unknown tile. Singleton
      // frontier slabs can join newly disclosed neighbours on topology updates;
      // existing multi-cell patches retain their allocation and uneven seams.
      put('foundations',x,-2.10,z,sx,4.0,sz,0,'#a1aaa0');
      put(style==='archive'?'floorboards':'flagstones',x,-.065,z,sx,.13,sz,0,colors[cell%3]);
      renderedCells.push(...patch.cells);
    }
    renderedCells.sort((a,b)=>a-b);
  }
  function wallRun(edges) {
    const first=edges[0],last=edges.at(-1),{dx,dz,style}=first;
    const x=(first.x+last.x)*.5,z=(first.z+last.z)*.5,length=edges.length*CELL_SIZE;
    const front=dx>0||dz>0,rot=dx?Math.PI/2:0;
    const place=(key,u,y,v,sx,sy,sz,tint,rx=0,rz=0)=>
      put(key,x+(dx?0:u)+dx*v,y,z+(dx?u:0)+dz*v,sx,sy,sz,rot,tint,rx,rz);
    const plasterTint={landing:'#c1bda6',orrery:'#a6b8b0',archive:'#c7b797',conservatory:'#a1b5a4'}[style]||'#b6b8a5';
    const height={landing:3.42,orrery:3.92,archive:3.88,conservatory:4.26}[style]||3.42;
    stats.renderedWalls+=edges.length;stats.structuralBoundaryRuns++;

    // Shallow ambient contact grounds the wall where the software tier has
    // no shadow map. It occupies only the already disclosed inside floor.
    const contactTurn=dx?(dx<0?Math.PI/2:-Math.PI/2):(dz<0?0:Math.PI);
    put('wall-contact',x-dx*.68,.006,z-dz*.68,length-.10,1.12,1,0,'#ffffff',-Math.PI/2,contactTurn);

    // Continuous quay construction reaches the water. No repeated black rock
    // caps stand above the walls and no exterior rock projects into a passage.
    place('foundations',0,-1.91,.025,length,3.62,.76,'#a5afa0');
    place('masonry',0,-.21,.045,length,.23,.83,'#acb4a4');
    place('cornices',0,-2.35,.06,length,.10,.81,'#879f90');
    if(style==='orrery'||style==='conservatory'){
      // A continuous wet service strip belongs to the wall construction. Its
      // cast covers are flush, and never imply an open trench across a route.
      place('recesses',0,.008,-.73,length-.36,.016,.56,'#9eafa0');
      place('ironwork',0,.021,-.99,length-.36,.026,.036,'#b6b49a');
      for(let bay=0;bay<edges.length;bay++){
        const u=-length*.5+(bay+.5)*CELL_SIZE;
        place('ironwork',u,.022,-.72,1.19,.027,.43,'#9ea998');
        for(const side of [-1,1])place('cornices',u+side*.49,.039,-.72,.045,.016,.29,'#c0b990');
      }
    }
    for(let bay=0;bay<edges.length;bay+=2) {
      const count=Math.min(2,edges.length-bay),u=-length*.5+(bay+count*.5)*CELL_SIZE;
      place('foundations',u,-1.34,.28,1.04,2.38,.98,'#acb4a0');
    }
    if(front) {
      // These are physically low quay/parapet walls, not camera-dependent
      // cutaways. The continuous coping remains a clear closed boundary.
      place('masonry',0,.245,0,length,.49,.46,'#a7b1a0');
      place('cornices',0,.535,0,length+.025,.095,.59,'#bdc1a7');
      for(const side of [-1,1]) {
        place('masonry',side*(length*.5-.14),.30,0,.29,.60,.52,'#a8b3a0');
        place('cornices',side*(length*.5-.14),.63,0,.40,.09,.63,'#c0c5ac');
      }
      return;
    }

    cameraSolids.push({minX:x-(dx ? .62 : length*.5+.32),maxX:x+(dx ? .62 : length*.5+.32),
      minZ:z-(dz ? .62 : length*.5+.32),maxZ:z+(dz ? .62 : length*.5+.32),minY:0,maxY:height+.18});

    place('masonry',0,height*.5,0,length,height,.56,'#b8beab');
    place('plaster',0,(height+.68)*.5,-.302,length-.06,height-.68,.075,plasterTint);
    place('masonry',0,.34,-.026,length,.68,.62,'#98a69a');
    place('cornices',0,.75,-.04,length,.10,.66,'#aebba8');
    place('cornices',0,height+.025,0,length+.035,.17,.73,'#c5ccb4');
    place('masonry',0,height-.16,-.08,length,.13,.63,'#98a79b');

    const pier=u=>{
      place('masonry',u,height*.5,-.075,.32,height,.69,'#bac5ae');
      place('cornices',u,.12,-.075,.57,.24,.78,'#a5b2a0');
      place('cornices',u,height-.10,-.075,.62,.24,.80,'#c9ccb2');
    };
    pier(-length*.5+.13);pier(length*.5-.13);
    const fanlight=(u,bottom,width,rise,tint='#a8c3ba')=>{
      place('recesses',u,bottom+rise*.48,-.348,width+.18,rise+.12,.055,'#8eaaa5');
      place('glazing',u,bottom,-.399,width,rise,.30,tint);
      place('cornices',u,bottom-.055,-.42,width+.30,.14,.32,'#bac6ae');
      for(const side of [-1,1])place('ironwork',u+side*width*.49,bottom+rise*.34,-.43,.065,rise*.70,.095,'#a0b3a5');
      place('ironwork',u,bottom+rise*.43,-.45,.055,rise*.84,.095,'#abc0af');
      place('ironwork',u,bottom+rise*.48,-.45,width,.06,.095,'#a9bba9');
      place('ironwork',u,bottom+rise*.70,-.45,width*.91,.055,.095,'#acbeae');
    };

    for(let bay=0;bay<edges.length;bay+=2) {
      const count=Math.min(2,edges.length-bay),span=count*CELL_SIZE;
      const u=-length*.5+(bay+count*.5)*CELL_SIZE,variant=edges[bay].cell;
      if(bay>0)pier(-length*.5+bay*CELL_SIZE);
      stats.architecturalBays++;
      // Architecture still encloses every disclosed wall beyond the detail
      // budget. No important cover, mechanism or glyph shares this budget.
      if(stats.architecturalBays>96)continue;
      if(style==='orrery'||style==='conservatory') {
        // Flush covered drains explain the worn floor of a waterworks. Their
        // small ribs are surface hardware, never another path or climb.
        place('recesses',u,.005,-.91,span-.62,.012,.22,'#8c9e92');
        for(let rib=0;rib<Math.floor((span-.62)/.22);rib++)
          place('ironwork',u-(span-.62)*.5+(rib+.5)*.22,.017,-.91,.055,.024,.23,'#a9b4a0');
      }
      const landmarkBay=[...landmarkAnchors.values()].some(a=>a.dx===dx&&a.dz===dz&&edges.slice(bay,bay+count).some(e=>e.cell===a.cell));
      if(landmarkBay) {
        // The reserved bay remains a quiet plaster backing for its one
        // room-defining instrument, bell, survey sheet or greenhouse window.
      } else if(style==='archive') {
        const width=span-.85,bottom=.24,top=2.55;
        place('recesses',u,1.39,-.36,width,2.37,.11,'#a6a08a');
        place('woodwork',u,1.39,-.405,width,2.34,.10,'#777365');
        for(const side of [-1,1])place('woodwork',u+side*(width*.5+.015),1.40,-.52,.14,2.38,.38,'#aea081');
        place('woodwork',u,top,-.51,width+.23,.15,.39,'#b1a082');
        place('woodwork',u,bottom,-.51,width+.23,.16,.40,'#a89679');
        const drawers=variant%3===0;
        if(drawers) {
          // Flat chart drawers and their small brass pulls distinguish the
          // record room from generic repeated rows of book-shaped blocks.
          for(let row=0;row<6;row++) {
            const y=.46+row*.33;
            place('woodwork',u,y,-.548,width-.10,.29,.25,row%2?'#b1a084':'#a4967c');
            for(const side of [-1,1])place('ironwork',u+side*width*.27,y,-.695,.25,.045,.035,'#c8ba92');
          }
        } else {
          const books=Math.min(11,Math.floor(width/.34));
          for(let shelf=0;shelf<3;shelf++) {
            const y=.30+shelf*.73;
            place('woodwork',u,y,-.53,width,.11,.43,'#b4a181');
            for(let book=0;book<books;book++) {
              if((book+variant+shelf*2)%7===0)continue;
              const bx=u-width*.5+.22+(book+.2)*(width-.36)/books;
              const h=.39+noise(variant*11+book+shelf*51)*.21;
              const colour=['#80928a','#a08b72','#8a7161','#b1a18a'][(book+shelf+variant)%4];
              place('woodwork',bx,y+.07+h*.5,-.54,.21+noise(book+variant)*.09,h,.29,colour,0,(noise(book+57)-.5)*.10);
              place('ironwork',bx,y+.17,-.698,.16,.024,.012,'#c0af8f');
            }
          }
        }
        fanlight(u,2.89,Math.min(2.85,width-.25),.64,'#a6b6aa');
      } else if(style==='orrery') {
        const width=Math.min(2.8,span-1.2);
        if(bay===0)fanlight(u,1.54,width,1.91,'#9dc3be');
        else{
          // The pump hall alternates light with solid service masonry. These
          // bolted inspection covers contain no puzzle signs or false handles.
          place('recesses',u,2.05,-.35,width*.69,1.35,.06,'#94aaa0');
          place('ironwork',u,2.05,-.40,width*.62,1.20,.10,'#9cae9d');
          for(const side of [-1,1])for(const y of [1.55,2.55])
            place('cornices',u+side*width*.26,y,-.47,.06,.06,.04,'#c4bea0');
        }
        // Service pipes have flange joints, saddles and a clear vertical feed.
        // They remain on the solid wall strip; the actual wheels stay separate.
        const pipeX=x+dx*(-.50),pipeZ=z+dz*(-.50);
        put('metalwork',pipeX+(dx?0:u),.95,pipeZ+(dx?u:0),.23,span-.28,.23,0,'#b0b19a',dx?Math.PI/2:0,dx?0:Math.PI/2);
        for(const side of [-1,1]) {
          const at=u+side*(span*.5-.50);
          place('metalwork',at,1.74,-.47,.29,2.90,.29,'#9cab9f');
          for(const y of [.45,1.92,3.03])place('cornices',at,y,-.44,.42,.10,.41,'#a9b4a0');
          place('ironwork',at,2.53,-.57,.50,.18,.13,'#81968e');
        }
      } else if(style==='conservatory') {
        fanlight(u,1.06,Math.min(4.8,span-.88),2.85,'#bfd0b5');
        place('ironwork',u,.96,-.43,span-.40,.09,.14,'#a2b69b');
        if(count===2)for(const side of [-1,1])place('ironwork',u+side*1.2,2.14,-.44,.052,2.10,.09,'#b0bfa3');
        // A rooted vine grows at a structural pier, never as floor confetti.
        if(variant%2===0)place('broad-leaves',u-span*.5+.38,.72,-.43,.57,.78,.36,'#a1b486');
      } else {
        if(bay===0||count===1)fanlight(u,1.26,Math.min(2.55,span-1.12),1.65,'#bcc5b1');
        else{
          place('woodwork',u,1.67,-.40,span-.92,.68,.12,'#a8a085');
          for(const side of [-1,1])place('ironwork',u+side*(span*.23),1.67,-.50,.10,.82,.10,'#adb69f');
        }
        // Landing walls retain a timber rubbing rail from their working quay.
        place('woodwork',u,.99,-.43,span-.64,.20,.16,'#a9a58b');
        for(const side of [-1,1])place('ironwork',u+side*(span*.5-.53),.98,-.55,.12,.32,.065,'#9cac9c');
      }
      // One bracketed lamp per structural bay is enough to locate a room.
      // Its housings share fixed pools; the nearest three light sources remain
      // the same bounded, shadowless lights used before this reconstruction.
      if(bay%4===0) {
        const lu=u-span*.5+.47;
        place('ironwork',lu,2.35,-.45,.09,.46,.13,'#bac3ad');
        place('ironwork',lu,2.49,-.56,.24,.065,.36,'#bec8b0');
        place('lanterns',lu,2.20,-.58,.15,.26,.15);
        place('cornices',lu,2.04,-.58,.27,.075,.26,'#aebba5');
        lampPositions.push({x:x+(dx?0:lu)-dx*.72,y:2.2,z:z+(dx?lu:0)-dz*.72});
      }
    }
  }

  function addWalls(s,known) {
    const rows=new Map();
    for(const c of s.cells) {
      if(c.blocked)continue;
      const p=cellPosition(c.cell,s.width,s.height),cx=c.cell%s.width,cy=Math.floor(c.cell/s.width);
      for(const [dx,dz] of [[0,-1],[1,0],[0,1],[-1,0]]) {
        const nx=cx+dx,ny=cy+dz,neighbor=ny*s.width+nx,exists=nx>=0&&nx<s.width&&ny>=0&&ny<s.height;
        if(exists&&c.neighbors?.includes(neighbor))continue;
        if(exists&&known.has(neighbor)&&neighbor<c.cell)continue;
        const style=districtFor(c.cell,s.adventure),line=dx?cx*2+dx:cy*2+dz;
        const key=`${dx}:${dz}:${line}:${style}`,along=dx?cy:cx;
        const edge={cell:c.cell,dx,dz,along,style,x:p.x+dx*CELL_SIZE*.5,z:p.z+dz*CELL_SIZE*.5};
        if(!rows.has(key))rows.set(key,[]);rows.get(key).push(edge);
      }
    }
    for(const edges of rows.values()) {
      edges.sort((a,b)=>a.along-b.along);let run=[];
      for(const edge of edges) {
        if(run.length&&edge.along!==run.at(-1).along+1){wallRun(run);run=[];}
        run.push(edge);
      }
      if(run.length)wallRun(run);
    }
  }

  function addCover(c,s) {
    const p=cellPosition(c.cell,s.width,s.height),style=districtFor(c.cell,s.adventure),n=noise(c.cell+22);
    put('bedrock',p.x-.04,.014,p.z+.02,2.75,.028,2.60,n*TAU,'#b7a57d');
    coverCenters.set(c.cell,{x:p.x,z:p.z});
    // An open-topped ring of overlapping rush screens encloses a real body-
    // sized interior. The marked northern tread meets a flexible entry curtain;
    // it is not a rigid collider or a hole facing the searching creature.
    put('recesses',p.x,.019,p.z-.91,.58,.016,1.20,0,'#b0a587');
    for(let clump=0;clump<8;clump++){
      const angle=clump*TAU/8,x=p.x+Math.sin(angle)*1.03,z=p.z+Math.cos(angle)*1.03;
      const index=pools.get('cover-masses').mesh.count;
      put('cover-masses',x,.015,z,1,.96,1,angle,'#d1d5ad');
      const prior=coverPoseMemory.get(`${c.cell}:${clump}`),plant={cell:c.cell,clump,index,x,z,angle,
        bendX:prior?.bendX??0,bendZ:prior?.bendZ??0,compression:prior?.compression??1};
      coverPlants.push(plant);if(prior)writeCoverPose(plant);
    }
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

  function writeCoverPose(plant) {
    scratch.position.set(plant.x,.015,plant.z);scratch.scale.set(1,.96*plant.compression,1);
    if(Math.abs(plant.bendX)+Math.abs(plant.bendZ)<1e-8)scratch.rotation.set(0,plant.angle,0);
    else{
      coverBend.setFromEuler(coverEuler.set(plant.bendX,0,plant.bendZ));coverOrient.setFromEuler(coverEuler.set(0,plant.angle,0));
      scratch.quaternion.copy(coverBend).multiply(coverOrient);
    }
    scratch.updateMatrix();pools.get('cover-masses').mesh.setMatrixAt(plant.index,scratch.matrix);
  }

  function anchorLandmarks(s,known) {
    for(const [id,anchor] of landmarkAnchors)if(!known.has(anchor.cell))landmarkAnchors.delete(id);
    for(const landmark of s.adventure?.landmarks||[]) {
      if(landmarkAnchors.has(landmark.id))continue;
      let anchor=null;
      for(const cell of [...landmark.cells].sort((a,b)=>a-b)) {
        const c=known.get(cell);if(!c||c.blocked)continue;
        for(const [dx,dz] of [[0,-1],[-1,0]]) {
          const nx=cell%s.width+dx,ny=Math.floor(cell/s.width)+dz;
          if(nx<0||ny<0||!c.neighbors.includes(ny*s.width+nx)){anchor={cell,dx,dz};break;}
        }
        if(anchor)break;
      }
      if(anchor)landmarkAnchors.set(landmark.id,anchor);
    }
  }

  function addLandmarks(s,known) {
    anchorLandmarks(s,known);
    for(const landmark of s.adventure?.landmarks||[]) {
      const a=landmarkAnchors.get(landmark.id);if(!a)continue;
      const p=cellPosition(a.cell,s.width,s.height),x=p.x+a.dx*1.60,z=p.z+a.dz*1.60;
      const nx=a.cell%s.width+a.dx,nz=Math.floor(a.cell/s.width)+a.dz,neighbor=a.cell+a.dx+a.dz*s.width;
      const tallBacking=nx<0||nx>=s.width||nz<0||nz>=s.height||!known.has(neighbor)||neighbor>a.cell;
      const rot=a.dx?Math.PI/2:0;
      const place=(key,u,y,v,sx,sy,sz,tint,rx=0,rz=0)=>{
        // Every grounded element fits the disclosed boundary strip. Its centre
        // never migrates when another part of the room becomes observable.
        const offset=clamp(v,-.60,.12),depth=Math.min(sz,.56);
        put(key,x+(a.dx?0:u)+a.dx*offset,y,z+(a.dx?-u:0)+a.dz*offset,sx,sy,depth,rot,tint,rx,rz);
      };
      if(landmark.style==='orrery') {
        if(!tallBacking){
          // A shared boundary is a low quay parapet. Its recorder is a squat
          // horizontal inspection console, never an unsupported tall screen.
          place('ironwork',0,.68,-.28,1.84,.18,.52,'#aab7a1');
          place('recesses',0,.785,-.29,1.52,.025,.41,'#c2c5aa');
          for(const side of [-1,1])place('cornices',side*.88,.72,-.26,.12,.23,.56,'#c3c7a9');
          place('landmark-rings',-.43,.82,-.30,.49,.49,.20,'#c6b98f',-Math.PI/2);
          for(let mark=0;mark<5;mark++)place('ironwork',.10+mark*.14,.81,-.30,.035,.018,.25,'#bfc6a6');
          continue;
        }
        // A human-scale tide recorder is built into the pump-hall wall. The
        // enormous free-floating armillary rings no longer mask other rooms.
        place('recesses',0,1.86,-.35,1.97,2.78,.08,'#a4b1a4');
        place('ironwork',0,1.83,-.40,1.74,2.62,.18,'#a8b8a6');
        place('recesses',0,1.86,-.50,1.45,2.30,.035,'#c1c6ae');
        for(const side of [-1,1])place('cornices',side*.96,1.85,-.15,.16,2.87,.53,'#c3cbb1');
        place('cornices',0,3.30,-.15,2.14,.20,.55,'#c7c8aa');
        place('glazing',-.31,.83,-.56,.29,1.91,.18,'#a1c5b7');
        for(const y of [.82,2.73])place('ironwork',-.31,y,-.50,.46,.11,.16,'#b5ba9c');
        for(let mark=0;mark<10;mark++)place('ironwork',.16,1.02+mark*.17,-.555,mark%2?.20:.33,.026,.035,'#c5c2a1');
        place('landmark-rings',.39,2.87,-.55,.56,.56,.34,'#c6b98f');
        place('ironwork',.39,2.87,-.59,.025,.33,.055,'#b6c0a6',0,.47);
        place('metalwork',-.84,.43,-.28,.19,.78,.19,'#b1ad8c');
        place('metalwork',.84,.43,-.28,.19,.78,.19,'#b1ad8c');
      } else if(landmark.style==='landing') {
        // The arrival signal is a cast bell, with a crown, lip and suspension.
        // Its load is visibly carried by one fixed timber frame at the quay.
        place('recesses',0,2.36,-.35,1.82,2.15,.055,'#a2afa0');
        for(const side of [-1,1]) {
          place('woodwork',side*.77,2.12,-.40,.17,2.56,.29,'#aaa58b');
          place('ironwork',side*.77,1.19,-.50,.23,.20,.12,'#b6c0a7');
        }
        place('woodwork',0,3.39,-.40,1.96,.24,.36,'#b0a68c');
        place('metalwork',0,3.08,-.40,.075,.38,.075,'#c9b78f');
        place('tidal-bells',0,2.17,-.39,1.25,1.28,.56,'#c2b087');
        place('metalwork',0,2.12,-.40,.075,.26,.075,'#baa581');
        place('woodwork',0,1.25,-.35,1.28,.12,.24,'#a79f85');
      } else if(landmark.style==='archive') {
        // An aged celestial survey sheet, framed over a shallow chart chest.
        // These static decorative lines contain no numbers or puzzle equation.
        place('woodwork',0,2.21,-.40,2.08,2.03,.18,'#aea084');
        place('plaster',0,2.21,-.50,1.86,1.81,.035,'#d5c9a6');
        for(const side of [-1,1])place('woodwork',side*1.03,2.20,-.50,.065,2.11,.07,'#807b68');
        const stars=[[-.59,2.63],[-.23,2.80],[.26,2.50],[.61,2.68],[.42,1.94],[-.21,1.67],[-.58,1.98]];
        for(let i=0;i<stars.length;i++) {
          const [u,y]=stars[i];place('ironwork',u,y,-.535,.045,.045,.025,'#7c8d7b');
          if(i>0) {
            const [pu,py]=stars[i-1],du=u-pu,dy=y-py;
            place('ironwork',(u+pu)*.5,(y+py)*.5,-.535,Math.hypot(du,dy),.013,.022,'#a4ae92',0,Math.atan2(dy,du));
          }
        }
        for(let row=0;row<3;row++) {
          place('woodwork',0,.42+row*.23,-.42,1.98,.20,.36,'#b1a083');
          place('ironwork',0,.42+row*.23,-.50,.25,.034,.10,'#c5b791');
        }
      } else if(landmark.style==='conservatory') {
        place('recesses',0,2.52,-.35,2.63,2.94,.06,'#a8baac');
        place('glazing',0,1.08,-.40,2.42,2.80,.22,'#cbd7b9');
        for(const side of [-1,1])place('ironwork',side*1.26,2.22,-.46,.10,2.83,.15,'#a9bca3');
        for(let pane=-2;pane<=2;pane++)place('ironwork',pane*.42,2.22,-.48,.04,2.26,.10,'#b5c4a8');
        for(const y of [1.91,2.82])place('ironwork',0,y,-.48,2.42,.045,.10,'#b2c1a4');
        place('cornices',0,1.03,-.29,2.76,.15,.54,'#c0cbb0');
        place('broad-leaves',-.96,.60,-.38,.55,1.23,.48,'#a7bd93');
      }
    }
  }

  function rebuild(s) {
    cameraSolids.length=0;
    coverPoseMemory.clear();for(const plant of coverPlants)coverPoseMemory.set(`${plant.cell}:${plant.clump}`,plant);
    coverPlants.length=0;coverCenters.clear();occupiedCover=null;
    for (const {mesh, parent} of pools.values()) if (parent === architecture) mesh.count = 0;
    stats.renderedWalls=0;stats.arches=0;stats.capacityDrops=0;stats.structuralBoundaryRuns=0;stats.architecturalBays=0;lampPositions.length=0;
    const known = new Map(s.cells.map(c => [c.cell, c]));
    const coverCells=[...new Set(s.adventure?.coverCells||[])].map(id=>known.get(id)).filter(c=>c&&!c.blocked);
    stats.disclosedCoverCells=coverCells.length;stats.renderedCoverCells=0;
    for (const c of s.cells) {
      const p = cellPosition(c.cell, s.width, s.height), style = districtFor(c.cell, s.adventure);
      const colors=palette[style]||palette.landing,n=noise(c.cell+22);
      if (c.blocked) {
        cameraSolids.push({minX:p.x-1.48,maxX:p.x+1.48,minZ:p.z-1.48,maxZ:p.z+1.48,minY:0,maxY:2.10});
        put('bedrock',p.x,.8,p.z,2.7,2.4,2.7,n*TAU,'#a0a893');
        put('ferns',p.x+.7,1.55,p.z-.35,1.2,1.1,1.2,n*TAU); continue;
      }
      const directions = [[0,-1],[1,0],[0,1],[-1,0]];
      for (const d of directions) {
        const nx=c.cell%s.width+d[0], ny=Math.floor(c.cell/s.width)+d[1];
        const neighbor=ny*s.width+nx;
        const exists=nx>=0&&nx<s.width&&ny>=0&&ny<s.height;
        const connected=exists&&c.neighbors?.includes(neighbor);
        if (connected && known.has(neighbor) && c.cell<neighbor && !s.doors?.some(door=>(door.a===c.cell&&door.b===neighbor)||(door.b===c.cell&&door.a===neighbor))) {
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
    anchorLandmarks(s,known);
    addWalls(s,known);
    for(const c of coverCells)addCover(c,s);
    addLandmarks(s,known);
    finishPools(architecture);coverPoseMemory.clear();stats.knownCells=s.cells.length; stats.rebuilds++;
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
    // A bolted sluice stand carries the wheel, its shaft and the pump below.
    // All construction stays at the existing interaction corner of the cell.
    mesh('box','stone',root,0,.075,-.11,1.19,.15,1.08);
    const frame=fixtureBatch(root,'box','iron',[
      [-.40,.78,-.23,.13,1.28,.20],[.40,.78,-.23,.13,1.28,.20],
      [0,1.42,-.23,.96,.15,.22],[0,.25,-.23,.96,.16,.24],
      [0,.98,-.25,.32,.33,.27],[-.40,.16,-.17,.25,.12,.55],[.40,.16,-.17,.25,.12,.55],
    ],'Sluice bearing frame');
    const pipes=fixtureBatch(root,'cylinder','bronze',[
      [-.49,.47,-.37,.18,.74,.18],[-.49,.17,-.37,.29,.10,.29],[-.49,.77,-.37,.29,.10,.29],
      [.54,.15,-.11,.29,.30,.29],[.54,.30,-.11,.35,.07,.35],
      [0,.98,-.12,.18,.50,.18,Math.PI/2],
    ],'Sluice pipe flanges and shaft');
    const wheel=new THREE.Group(); wheel.position.set(0,.98,.1); root.add(wheel);
    wheel.name='Sluice hand wheel';
    mesh('cylinder','bronze',wheel,0,0,.015,.34,.13,.34,Math.PI/2);
    mesh('ring','bronze',wheel,0,0,.055,.84,.84,.84);
    const spokes=fixtureBatch(wheel,'box','bronze',Array.from({length:3},(_,i)=>{
      const a=i*TAU/3;return[Math.cos(a)*.23,Math.sin(a)*.23,.035,.38,.052,.065,0,0,a];
    }),'Sluice wheel spokes');
    const glyphs=glyphBatch(wheel,'trim');glyphs.position.z=.055;
    drawGlyphs(glyphs,({roman,wave,sun})=>{
      for(let i=0;i<3;i++){const a=i*TAU/3;roman(-Math.sin(a)*.29,Math.cos(a)*.29,i+1,.14,a);}
      if(symbol==='sun')sun(0,0,.26);else wave(0,0,.30);
    });
    mesh('box','amber',root,0,1.46,.15,.10,.16,.07);
    const grip=mesh('cylinder','bronze',wheel,.23,0,.22,.085,.22,.085,Math.PI/2);
    grip.name='sluice wheel grip';
    const anchor=new THREE.Object3D();anchor.position.set(.23,0,.31);anchor.name='sluice wheel hand contact';wheel.add(anchor);
    const pin=mesh('cylinder','bronze',wheel,.27,0,-.21,.10,.12,.10,Math.PI/2);pin.name='Sluice crank pin';
    const rod=mesh('cylinder','iron',root,0,0,0,.065,1,.065);rod.name='Sluice connecting rod';
    const crosshead=new THREE.Group();crosshead.name='Sluice piston crosshead';root.add(crosshead);
    mesh('box','bronze',crosshead,0,0,0,.18,.13,.19);
    const stem=mesh('cylinder','bronze',root,.54,.2,-.11,.10,.30,.10);
    const record={kind:'dial',wheel,anchor,pin,rod,crosshead,stem,target:0,turnFrom:0,turnDelta:0,ownedInstances:[glyphs,frame,pipes,spokes]};
    poseDialTransmission(record);return record;
  }
  function poseDialTransmission(r) {
    // A fixed-length connecting rod constrains the sliding crosshead. It is
    // derived from the rendered hand wheel, never a hidden correct setting.
    const a=r.wheel.rotation.z,x=Math.cos(a)*.27,y=.98+Math.sin(a)*.27;
    const crossY=y-Math.sqrt(.84*.84-(.54-x)**2);
    r.crosshead.position.set(.54,crossY,-.11);
    fitLink(r.rod,.54,crossY,-.11,x,y,-.11,.065);
    fitLink(r.stem,.54,.035,-.11,.54,crossY,-.11,.10);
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
    const cameraStructure=[];
    for(const z of [-1.2,1.2]) {
      cameraStructure.push(mesh('box','stone',root,0,1.5,z,.65,3,.65));
      cameraStructure.push(mesh('box','trim',root,0,3.04,z,.91,.22,.91));
      mesh('sphere','amber',root,.08,2.7,z,.13,.23,.13);
    }
    cameraStructure.push(mesh('box','stone',root,0,3.23,0,.69,.35,3.1));
    if(isBridge) {
      const span=new THREE.Group();span.position.x=-.82;root.add(span);
      const deck=mesh('box','timber',span,.82,-.07,0,1.64,.15,2.15);deck.name='Bridge deck';
      const straps=fixtureBatch(span,'box','bronze',[
        ...[-.98,.98].map(z=>[.82,.014,z,1.64,.026,.09]),
        ...Array.from({length:6},(_,i)=>[.15+i*.27,.015,0,.045,.026,2.1]),
      ],'Bridge deck fastenings');
      mesh('cylinder','bronze',root,-.82,-.055,0,.20,2.32,.20,Math.PI/2);
      mesh('cylinder','bronze',root,.18,2.82,0,.15,2.72,.15,Math.PI/2);
      const loads=[];
      for(const side of [-1,1]){
        const z=side*.97,attachment=new THREE.Object3D();attachment.position.set(1.55,.025,z);
        attachment.name=`Bridge deck attachment ${side}`;span.add(attachment);
        const cable=mesh('cylinder','iron',root,0,0,0,.045,1,.045);cable.name=`Bridge suspension cable ${side}`;
        const pulley=mesh('ring','bronze',root,.18,2.82,side*1.12,.62,.62,.62);
        const weight=mesh('box','iron',root,-.30,.85,side*1.34,.29,.56,.31);weight.name=`Bridge counterweight ${side}`;
        const returnCable=mesh('cylinder','iron',root,0,0,0,.035,1,.035);
        returnCable.name=`Bridge return cable ${side}`;
        mesh('box','iron',root,-.30,1.52,side*1.34,.08,2.42,.08);
        loads.push({side,attachment,cable,pulley,weight,returnCable});
      }
      const receiverBase=mesh('box','iron',root,-.72,.075,1.34,.40,.15,.38);
      receiverBase.name='Bridge pressure receiver foot';
      const receiverHousing=mesh('cylinder','bronze',root,0,0,0,.27,1.5,.27),receiverRod=mesh('cylinder','iron',root,0,0,0,.095,1,.095);
      receiverHousing.name='Bridge hydraulic cylinder';receiverRod.name='Bridge hydraulic piston';
      const receiverLever=mesh('box','bronze',root,0,0,0,.33,.085,.12);
      const record={kind:'bridge',moving:span,loads,cameraStructure,receiverHousing,receiverRod,receiverLever,target:Math.PI*.46,ownedInstances:[straps]};
      poseBridgeTransmission(record);return record;
    }
    const gate=new THREE.Group();root.add(gate);
    for(let i=-3;i<=3;i++)mesh('box','bronze',gate,0,1.23,i*.33,.15,2.46,.12);
    for(const y of [.35,1.95])mesh('box','bronze',gate,0,y,0,.18,.12,2.3);
    return{kind:'gate',moving:gate,cameraStructure,target:0};
  }

  function poseBridgeTransmission(r) {
    const angle=r.moving.rotation.z,cs=Math.cos(angle),sn=Math.sin(angle);
    const raised=Math.PI*.46,raisedX=-.82+1.55*Math.cos(raised)-.025*Math.sin(raised),
      raisedY=1.55*Math.sin(raised)+.025*Math.cos(raised);
    const raisedLength=Math.hypot(.18-raisedX,2.82-raisedY,.15),ropeLength=raisedLength+Math.hypot(.48,2.12,.22);
    for(const load of r.loads){
      const {side,attachment,cable,pulley,weight,returnCable}=load,p=attachment.position;
      const x=-.82+p.x*cs-p.y*sn,y=p.x*sn+p.y*cs;
      fitLink(cable,x,y,p.z,.18,2.82,side*1.12,.045);
      // The counterweight consumes exactly the rope released by the moving
      // span. Its motion is not a second, merely coincident animation curve.
      const hangingLength=ropeLength-cable.scale.y;
      weight.position.y=2.82-Math.sqrt(Math.max(0,hangingLength**2-.48**2-.22**2))-.28;
      fitLink(returnCable,weight.position.x,weight.position.y+.28,weight.position.z,.18,2.82,side*1.12,.035);
      pulley.rotation.z=(raisedLength-cable.scale.y)/.31;
    }
    const turn=r.loads[0].pulley.rotation.z,tx=.18-.32*Math.cos(turn),ty=2.82-.32*Math.sin(turn);
    const length=Math.hypot(tx+.72,ty-.12),ux=(tx+.72)/length,uy=(ty-.12)/length;
    fitLink(r.receiverHousing,-.72,.12,1.34,-.72+ux*1.50,.12+uy*1.50,1.34,.27);
    fitLink(r.receiverRod,-.72+ux*1.48,.12+uy*1.48,1.34,tx,ty,1.34,.095);
    r.receiverLever.position.set((tx+.18)*.5,(ty+2.82)*.5,1.34);r.receiverLever.rotation.z=turn;
  }

  function createExit(root) {
    const plaque=new THREE.Group();plaque.name='Tideglass exit landing plaque';root.add(plaque);
    mesh('slab','stone',plaque,0,-.015,0,1.92,.08,1.76);
    const inlays=fixtureBatch(plaque,'box','bronze',[
      [-.84,.032,0,.035,.014,1.50],[.84,.032,0,.035,.014,1.50],
      [0,.032,-.75,1.70,.014,.035],[0,.032,.75,1.70,.014,.035],
      ...[-.38,0,.38].map(x=>[x,.032,0,.038,.014,.82]),
    ],'Harbour landing brass inlays');
    const frame=fixtureBatch(root,'box','timber',[
      [-1.18,1.13,-1.18,.17,2.26,.17],[1.18,1.13,-1.18,.17,2.26,.17],
      [0,2.29,-1.18,2.58,.18,.22],[0,2.42,-.98,2.60,.10,.72,.08],
      [-1.18,.09,-1.18,.34,.18,.34],[1.18,.09,-1.18,.34,.18,.34],
    ],'Refuge shelter frame');
    const shutters=[],ownedInstances=[inlays,frame];
    for(const side of [-1,1]){
      const pivot=new THREE.Group();pivot.name=`Refuge storm shutter ${side}`;pivot.position.set(side*1.12,0,-1.12);root.add(pivot);
      const shield=mesh('box','timber',pivot,0,.77,.55,.085,1.36,1.10);shield.name=`Refuge rear shield ${side}`;
      const straps=fixtureBatch(pivot,'box','iron',[[0,.20,.55,.12,.09,1.10],[0,1.34,.55,.12,.075,1.10]],'Refuge shutter straps');
      ownedInstances.push(straps);shutters.push({side,pivot,shield});
    }
    const beacon=new THREE.Group();beacon.name='Exit harbour beacon';beacon.position.set(-1.11,0,-1.12);root.add(beacon);
    mesh('box','stone',beacon,0,.09,0,.43,.18,.43);
    const mast=fixtureBatch(beacon,'cylinder','bronze',[
      [0,.99,0,.13,1.70,.13],[0,.22,0,.25,.10,.25],[0,1.73,0,.44,.08,.44],
      ...[-1,1].flatMap(x=>[-1,1].map(z=>[x*.15,1.95,z*.15,.035,.47,.035])),
    ],'Harbour beacon mast and cage');
    mesh('sphere','amber',beacon,0,1.95,0,.27,.40,.27);
    mesh('cone','bronze',beacon,0,2.23,0,.54,.22,.54);
    const hood=new THREE.Group();hood.name='Refuge beacon hood';hood.position.set(0,2.18,.19);beacon.add(hood);
    mesh('box','bronze',hood,0,-.18,0,.36,.36,.035);
    const beaconLight=new THREE.Object3D();beaconLight.position.set(0,1.95,0);beacon.add(beaconLight);
    ownedInstances.push(mast);
    return{kind:'exit',shutters,hood,beaconLight,arrivalProgress:0,ownedInstances};
  }

  function disclosedPressureRoute(s,dial) {
    const bridge=s.adventure?.bridge,known=new Map(s.cells.map(c=>[c.cell,c]));
    if(!bridge||!known.has(dial.cell)||!known.has(bridge.a)||known.get(dial.cell).blocked||known.get(bridge.a).blocked)return null;
    const doors=new Set((s.doors||[]).map(d=>[d.a,d.b].sort((a,b)=>a-b).join(':'))),cover=new Set(s.adventure.coverCells||[]);
    const from=new Map([[dial.cell,null]]),cost=new Map([[dial.cell,0]]),queue=[{cell:dial.cell,cost:0}];
    // Route installed service channels through exposed public floor where
    // possible. This uses no private map or answer and never plans an AI move.
    while(queue.length){
      queue.sort((a,b)=>a.cost-b.cost||a.cell-b.cell);const current=queue.shift();
      if(current.cost!==cost.get(current.cell))continue;if(current.cell===bridge.a)break;
      for(const next of known.get(current.cell).neighbors||[]){
        if(!known.has(next)||known.get(next).blocked||!known.get(next).neighbors?.includes(current.cell)
          ||doors.has([current.cell,next].sort((a,b)=>a-b).join(':')))continue;
        const nextCost=current.cost+1+(cover.has(next)?6:0);if(nextCost>=(cost.get(next)??Infinity))continue;
        cost.set(next,nextCost);from.set(next,current.cell);queue.push({cell:next,cost:nextCost});
      }
    }
    if(!from.has(bridge.a))return null;
    const route=[];for(let at=bridge.a;at!==null;at=from.get(at))route.push(at);return route.reverse();
  }
  function createPressureLine(root,s,dial,route,channel) {
    const p=cellPosition(dial.cell,s.width,s.height),bridge=fixtureMap.get(`door:${s.adventure.bridge.id}`);
    bridge.root.updateWorldMatrix(true,false);
    const inlet=new THREE.Vector3(-.72,.026,1.34+channel).applyMatrix4(bridge.root.matrixWorld),points=[];
    const add=(x,z)=>{const last=points.at(-1);if(!last||Math.hypot(x-last.x,z-last.z)>.01)points.push({x,y:.026,z});};
    add(p.x+.39,p.z-1.17);add(p.x+channel,p.z-1.17);
    for(const cell of route){const at=cellPosition(cell,s.width,s.height);add(at.x+channel,at.z+channel);}
    add(inlet.x,points.at(-1).z);add(inlet.x,inlet.z);
    const segments=[],covers=[],lengths=[0];let total=0;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],length=Math.hypot(b.x-a.x,b.z-a.z),angle=-Math.atan2(b.z-a.z,b.x-a.x);
      segments.push({a,b,length});total+=length;lengths.push(total);
      covers.push([(a.x+b.x)*.5,.012,(a.z+b.z)*.5,length,.018,.30,0,angle]);
    }
    const channelCover=fixtureBatch(root,'box','iron',covers,'Sluice pressure inspection channel');
    const pipes=new THREE.InstancedMesh(geometries.cylinder,materials.bronze,segments.length+points.length);
    pipes.name='Sluice pressure conduit';pipes.castShadow=false;pipes.receiveShadow=true;
    segments.forEach(({a,b},i)=>{fitLink(scratch,a.x,a.y,a.z,b.x,b.y,b.z,.065);scratch.updateMatrix();pipes.setMatrixAt(i,scratch.matrix);});
    points.forEach((p,i)=>{scratch.position.set(p.x,.025,p.z);scratch.rotation.set(0,0,0);scratch.scale.set(.14,.024,.14);scratch.updateMatrix();pipes.setMatrixAt(segments.length+i,scratch.matrix);});
    pipes.instanceMatrix.needsUpdate=true;root.add(pipes);
    const marker=mesh('box','glass',root,points[0].x,.050,points[0].z,.22,.023,.15);marker.name='Pressure inspection shuttle';marker.visible=false;
    return{kind:'pressure',cell:dial.cell,route:[...route],points,segments,lengths,total,marker,lastSetting:dial.setting,pendingPulse:false,ownedInstances:[channelCover,pipes]};
  }
  function syncPressureLines(s) {
    if(!s.adventure?.bridge||!fixtureMap.get(`door:${s.adventure.bridge.id}`)?.root.visible)return;
    const known=new Map(s.cells.map(c=>[c.cell,c])),doors=new Set((s.doors||[]).map(d=>[d.a,d.b].sort((a,b)=>a-b).join(':')));
    for(const [index,dial]of(s.adventure?.dials||[]).entries()){
      const key=`pressure:${dial.id}`;let r=fixtureMap.get(key);
      if(!r){const route=disclosedPressureRoute(s,dial);if(!route)continue;
        r=newFixture(key,root=>createPressureLine(root,s,dial,route,(index%2?1:-1)*.13));}
      r.root.visible=r.route.every((cell,i)=>{
        const current=known.get(cell),previous=i?known.get(r.route[i-1]):null;
        return current&&!current.blocked&&(!i||previous?.neighbors.includes(cell)&&current.neighbors.includes(previous.cell)
          &&!doors.has([cell,previous.cell].sort((a,b)=>a-b).join(':')));
      });
      if(dial.setting!==r.lastSetting){r.lastSetting=dial.setting;r.pendingPulse=true;}
    }
  }
  function posePressureShuttle(r,fraction) {
    const distance=clamp(fraction,0,1)*r.total;let i=0;
    while(i<r.segments.length-1&&r.lengths[i+1]<distance)i++;
    const {a,b,length}=r.segments[i],t=clamp((distance-r.lengths[i])/length,0,1);
    r.marker.position.set(a.x+(b.x-a.x)*t,.050,a.z+(b.z-a.z)*t);r.marker.rotation.y=-Math.atan2(b.z-a.z,b.x-a.x);
  }

  function syncFixtures(s) {
    cameraDoorSolids.length=0;
    for(const r of fixtureMap.values())r.root.visible=false;
    for(const d of s.adventure?.dials||[]) {
      const r=newFixture(`dial:${d.id}`,root=>createDial(root,d.symbol));
      const p=cellPosition(d.cell,s.width,s.height);r.root.position.set(p.x+.88,0,p.z-.8);
      r.root.visible=true;r.cell=d.cell;
      const target=-d.setting*TAU/3;
      if(target!==r.target){r.turnFrom=r.wheel.rotation.z;r.turnDelta=((target-r.turnFrom+Math.PI)%TAU+TAU)%TAU-Math.PI;r.target=target;}
      if(!r.initialized){r.wheel.rotation.z=r.target;r.turnFrom=r.target;r.turnDelta=0;r.initialized=true;}
      poseDialTransmission(r);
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
      r.root.position.set((a.x+b.x)/2,0,(a.z+b.z)/2);r.root.rotation.y=Math.atan2(-(b.z-a.z),b.x-a.x);
      r.root.visible=true;r.target=isBridge?(d.open?0:Math.PI*.46):(d.open?2.7:0);
      if(!r.initialized){
        if(isBridge)r.moving.rotation.z=r.target;else r.moving.position.y=r.target;
        r.initialized=true;
      }
      if(isBridge)poseBridgeTransmission(r);
      r.root.updateWorldMatrix(true,true);
      for(const child of r.cameraStructure){
        if(!child.geometry.boundingBox)child.geometry.computeBoundingBox();
        doorSolid.copy(child.geometry.boundingBox).applyMatrix4(child.matrixWorld);
        cameraDoorSolids.push({minX:doorSolid.min.x,maxX:doorSolid.max.x,minY:doorSolid.min.y,maxY:doorSolid.max.y,minZ:doorSolid.min.z,maxZ:doorSolid.max.z});
      }
    }
    if(Number.isInteger(s.exitCell)) {
      const r=newFixture('exit',createExit),p=cellPosition(s.exitCell,s.width,s.height);
      r.root.position.set(p.x,0,p.z);r.root.visible=true;
      if(!r.oriented){
        const cell=s.cells.find(c=>c.cell===s.exitCell),known=new Set(s.cells.map(c=>c.cell));
        const visited=[...(s.travelledRoute||[])].reverse().find(id=>cell?.neighbors.includes(id));
        const candidates=(cell?.neighbors||[]).filter(id=>known.has(id));
        const here=cellPosition(s.currentCell,s.width,s.height);
        candidates.sort((a,b)=>{const p=cellPosition(a,s.width,s.height),q=cellPosition(b,s.width,s.height);
          return Math.hypot(p.x-here.x,p.z-here.z)-Math.hypot(q.x-here.x,q.z-here.z);});
        const approach=Number.isInteger(visited)?visited:candidates[0];
        if(Number.isInteger(approach)){const a=cellPosition(approach,s.width,s.height);r.root.rotation.y=Math.atan2(p.x-a.x,p.z-a.z);}
        r.oriented=true;
      }
    }
    syncPressureLines(s);
  }

  function update(snapshot) {
    if(disposed)throw new Error('Cannot update a disposed Tideglass world');
    if(!snapshot||!Array.isArray(snapshot.cells))return;
    if(snapshot.cells.length>MAX_CELLS)throw new RangeError(`Tideglass supports at most ${MAX_CELLS} public cells`);
    if(snapshot.runToken!==runToken) {
      runToken=snapshot.runToken;topology='';
      for(const r of fixtureMap.values()){for(const instance of r.ownedInstances||[])instance.dispose();fixtures.remove(r.root);}
      fixtureMap.clear();landmarkAnchors.clear();floorPatches.clear();floorAssignments.clear();coverPlants.length=0;coverCenters.clear();coverPoseMemory.clear();occupiedCover=null;cameraRefugeSolids.length=0;renderedCells=[];stats.dynamicFixtures=0;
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
    const sources=[...lampPositions];
    const exit=fixtureMap.get('exit');
    if(exit?.root.visible){
      const p=exit.beaconLight.getWorldPosition(new THREE.Vector3());sources.push({x:p.x,y:p.y,z:p.z});
    }
    const nearest=sources.map(p=>({...p,d:(p.x-here.x)**2+(p.z-here.z)**2})).sort((a,b)=>a.d-b.d).slice(0,3);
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
        if(active&&!reduced){if(phase>=.4)r.wheel.rotation.z=r.turnFrom+r.turnDelta*eased;}
        else{
          let difference=r.target-r.wheel.rotation.z;
          difference=((difference+Math.PI)%TAU+TAU)%TAU-Math.PI;
          r.wheel.rotation.z+=difference*blend;
        }
        poseDialTransmission(r);
      } else if(r.kind==='inscription') {
        if(active&&!reduced){if(phase>=.4)r.shutter.rotation.x=r.revealFrom+(r.target-r.revealFrom)*eased;continue;}
        r.shutter.rotation.x+=(r.target-r.shutter.rotation.x)*blend;
      } else if(r.kind==='bridge'){
        // A newly observed opening follows the completed wheel contact. The
        // authority may already permit traversal; this only stages its image.
        if(!(settings.holdBridge===true&&r.target===0))r.moving.rotation.z+=(r.target-r.moving.rotation.z)*blend;
        poseBridgeTransmission(r);
      }
      else if(r.kind==='gate')r.moving.position.y+=(r.target-r.moving.position.y)*blend;
      else if(r.kind==='pressure'){
        r.marker.visible=!!(r.root.visible&&r.pendingPulse&&active&&phase>=.4);
        if(r.marker.visible){posePressureShuttle(r,eased);if(contact>=1)r.pendingPulse=false;}
      }
    }
  }

  const refugeInstanceMatrix=new THREE.Matrix4(),refugeWorldMatrix=new THREE.Matrix4();
  function presentActors(delta,{explorer,guardians=[],arrival,reducedMotion=false}={}) {
    if(disposed||!latest)return;
    const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);
    const occupants=guardians.slice(0,16).filter(a=>finite(a.position)).map(a=>({x:a.position.x,z:a.position.z,radius:clamp(a.radius||1.16,.3,1.65)}));
    if(explorer?.moving&&finite(explorer.position))occupants.push({x:explorer.position.x,z:explorer.position.z,radius:.38});
    occupiedCover=null;
    if(explorer?.hidden&&!explorer.moving&&finite(explorer.position))for(const [cell,p]of coverCenters)
      if(Math.hypot(p.x-explorer.position.x,p.z-explorer.position.z)<.75){occupiedCover={cell,...p};break;}
    const blend=reducedMotion?1:1-Math.exp(-Math.max(0,Math.min(1,delta||0))*11),plants=pools.get('cover-masses').mesh;
    let changed=false;
    for(const plant of coverPlants){
      let pushX=0,pushZ=0,strength=0;
      for(const actor of occupants){
        const dx=plant.x-actor.x,dz=plant.z-actor.z,distance=Math.hypot(dx,dz),amount=clamp((actor.radius+.70-distance)/.90,0,1);
        if(amount>strength){const length=Math.max(.001,distance);pushX=dx/length*amount;pushZ=dz/length*amount;strength=amount;}
      }
      const bx=plant.bendX+(pushZ*.68-plant.bendX)*blend,bz=plant.bendZ+(-pushX*.68-plant.bendZ)*blend,
        compression=plant.compression+(1-strength*.22-plant.compression)*blend;
      if(Math.abs(bx-plant.bendX)+Math.abs(bz-plant.bendZ)+Math.abs(compression-plant.compression)<1e-7)continue;
      plant.bendX=bx;plant.bendZ=bz;plant.compression=compression;
      writeCoverPose(plant);changed=true;
    }
    if(changed&&plants.count){
      plants.instanceMatrix.clearUpdateRanges();plants.instanceMatrix.addUpdateRange(0,plants.count*16);plants.instanceMatrix.needsUpdate=true;
      plants.boundingSphere=null;plants.boundingBox=null;
    }
    cameraRefugeSolids.length=0;
    const exit=fixtureMap.get('exit');
    if(exit?.root.visible){
      const p=exit.root.position,arrived=latest.result?.reason==='escape'&&arrival?.result?.reason==='escape'
        &&finite(explorer?.position)&&!explorer.moving&&Math.hypot(explorer.position.x-p.x,explorer.position.z-p.z)<.25;
      const t=arrived?(reducedMotion?1:clamp((arrival.elapsedSeconds||0)/1.4,0,1)):0,phase=t*t*(3-2*t);
      exit.arrivalProgress=phase;
      for(const shutter of exit.shutters)shutter.pivot.rotation.y=-shutter.side*Math.PI*.5*phase;
      exit.hood.rotation.x=-1.12*phase;exit.root.updateWorldMatrix(true,true);
      // Only real opaque refuge components take part in camera clearance.
      for(const shutter of exit.shutters){
        const part=shutter.shield;if(!part.geometry.boundingBox)part.geometry.computeBoundingBox();
        doorSolid.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld);
        cameraRefugeSolids.push({minX:doorSolid.min.x,maxX:doorSolid.max.x,minY:doorSolid.min.y,maxY:doorSolid.max.y,minZ:doorSolid.min.z,maxZ:doorSolid.max.z});
      }
      const frame=exit.root.getObjectByName('Refuge shelter frame');
      if(!frame.geometry.boundingBox)frame.geometry.computeBoundingBox();
      for(let i=0;i<frame.count;i++){
        frame.getMatrixAt(i,refugeInstanceMatrix);refugeWorldMatrix.multiplyMatrices(frame.matrixWorld,refugeInstanceMatrix);
        doorSolid.copy(frame.geometry.boundingBox).applyMatrix4(refugeWorldMatrix);
        cameraRefugeSolids.push({minX:doorSolid.min.x,maxX:doorSolid.max.x,minY:doorSolid.min.y,maxY:doorSolid.max.y,minZ:doorSolid.min.z,maxZ:doorSolid.max.z});
      }
    }
  }
  function arrivalObject(){const exit=fixtureMap.get('exit');return exit?.root.visible?exit.root:null;}
  function diagnostics() {
    let instances=0;for(const {mesh} of pools.values())instances+=mesh.count;
    return{...stats,instances,geometryResources:Object.keys(geometries).length,
      materialResources:Object.keys(materials).length,textureResources:textures.length,
      instancePools:pools.size,activeInstancePools:[...pools.values()].filter(p=>p.mesh.count>0).length,maxPublicCells:MAX_CELLS,maxFixtures:MAX_FIXTURES,
      activeFixtures:[...fixtureMap.values()].filter(r=>r.root.visible).length,
      publicLandmarks:landmarkAnchors.size,shadowlessLanternLights:lanternLights.length,
      renderedCells:[...renderedCells],floorPatches:floorPatches.size,
      disclosedInscriptionFacts:[...fixtureMap.values()].filter(r=>r.kind==='inscription'&&r.root.visible&&r.publicFact).map(r=>({cell:r.cell,...r.publicFact})),
      glyphInstanceBatches:[...fixtureMap.values()].reduce((sum,r)=>sum+(r.ownedInstances?.filter(b=>b.name==='Physical public inscription strokes').length||0),0),
      fixtureInstanceBatches:[...fixtureMap.values()].reduce((sum,r)=>sum+(r.ownedInstances?.length||0),0),
      fixtureInstances:[...fixtureMap.values()].reduce((sum,r)=>sum+(r.ownedInstances?.reduce((n,b)=>n+b.count,0)||0),0),
      coverRushClumps:coverPlants.length,bentRushClumps:coverPlants.filter(p=>Math.abs(p.bendX)+Math.abs(p.bendZ)>.02).length,
      pressureLines:[...fixtureMap.values()].filter(r=>r.kind==='pressure'&&r.root.visible).map(r=>({cell:r.cell,route:[...r.route],pulseVisible:r.marker.visible})),
      refugeArrivalProgress:fixtureMap.get('exit')?.arrivalProgress??null,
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
  function viewBlocked(eye,subject){
    // Segment/slab intersection avoids raycasting every decorative triangle.
    // Individual gate posts and lintels preserve the real opening between them.
    const intersects=box=>{
      let near=0,far=1;
      for(const axis of ['X','Y','Z']){
        const key=axis.toLowerCase(),start=subject[key],delta=eye[key]-start;
        if(Math.abs(delta)<1e-8){if(start<box['min'+axis]||start>box['max'+axis])return false;continue;}
        let a=(box['min'+axis]-start)/delta,b=(box['max'+axis]-start)/delta;
        if(a>b){const swap=a;a=b;b=swap;}
        near=Math.max(near,a);far=Math.min(far,b);if(near>far)return false;
      }
      return far>.015&&near<.985;
    };
    for(const box of cameraSolids)if(intersects(box))return true;
    for(const box of cameraDoorSolids)if(intersects(box))return true;
    for(const box of cameraRefugeSolids)if(intersects(box))return true;
    if(occupiedCover&&Math.hypot(subject.x-occupiedCover.x,subject.z-occupiedCover.z)<.85){
      // A hidden explorer can be framed through the genuine open crown. Test
      // the same opaque triangles seen in the image, not a camera-only wall.
      coverRayDirection.subVectors(eye,subject);const distance=coverRayDirection.length();
      coverRay.set(subject,coverRayDirection.normalize());coverRay.near=.025;coverRay.far=distance-.025;coverHits.length=0;
      const rushes=pools.get('cover-masses').mesh;rushes.updateWorldMatrix(true,false);coverRay.intersectObject(rushes,false,coverHits);
      if(coverHits.length)return true;
    }
    return false;
  }
  function dispose() {
    if(disposed)return;disposed=true;
    for(const {mesh} of pools.values())mesh.dispose();
    for(const r of fixtureMap.values())for(const instance of r.ownedInstances||[])instance.dispose();
    for(const g of Object.values(geometries))g.dispose();
    for(const m of Object.values(materials))m.dispose();
    for(const t of textures)t.dispose();
    fixtureMap.clear();landmarkAnchors.clear();coverPlants.length=0;coverCenters.clear();coverPoseMemory.clear();occupiedCover=null;cameraSolids.length=0;cameraDoorSolids.length=0;cameraRefugeSolids.length=0;floorPatches.clear();floorAssignments.clear();renderedCells=[];pools.clear();group.clear();latest=null;
  }
  return{group,update,animate,presentActors,arrivalObject,dispose,diagnostics,interactionObject,interactionAnchor,bridgePending,viewBlocked};
}
