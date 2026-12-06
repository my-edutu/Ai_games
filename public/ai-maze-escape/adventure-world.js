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
const MAX_BALLAST_CABLE_POINTS = MAX_CELLS + 100;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Coordinate noise is cosmetic and never participates in game rules.
const noise = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const ADVENTURE_SURFACE_ASSETS=Object.freeze({
  plaster:'/maze/textures/tideglass-plaster-v1.webp',
  stone:'/maze/textures/tideglass-limestone-v1.webp',
  timber:'/maze/textures/tideglass-timber-v1.webp',
  paint:'/maze/textures/tideglass-enamel-v1.webp',
});
// A world chooses its four maps once, before its first draw; late loads never
// replace a visible material. The last world releases decoded image buffers.
const surfaceImages=new Map();
const surfaceCancels=new Set();
let surfacePreload=null,surfaceUsers=0;
export function releaseAdventureSurfaces() {
  if(surfaceUsers)return;
  for(const cancel of [...surfaceCancels])cancel();
  surfaceCancels.clear();
  for(const source of surfaceImages.values())if(source.image)source.image.src='';
  surfaceImages.clear();surfacePreload=null;
}
export function preloadAdventureSurfaces({timeoutMs=4000}={}) {
  if(surfacePreload)return surfacePreload;
  if(typeof Image==='undefined')return Promise.resolve();
  surfacePreload=Promise.all(Object.entries(ADVENTURE_SURFACE_ASSETS).map(([kind,url])=>new Promise(resolve=>{
    const image=new Image();let settled=false;
    const finish=(status)=>{
      if(settled)return;settled=true;clearTimeout(timer);image.onload=image.onerror=null;
      surfaceCancels.delete(cancel);
      surfaceImages.set(kind,{status,image:status==='ready'?image:null});resolve();
      if(status!=='ready')image.src='';
    };
    const cancel=()=>finish('fallback-cancelled');surfaceCancels.add(cancel);
    const timer=setTimeout(()=>finish('fallback-timeout'),clamp(timeoutMs,1,10000));
    image.decoding='async';image.onload=()=>{
      const decoded=typeof image.decode==='function'?image.decode():Promise.resolve();
      decoded.then(()=>finish('ready'),()=>finish('fallback-decode'));
    };
    image.onerror=()=>finish('fallback-load');image.src=url;
  })));
  return surfacePreload;
}
const palette = {
  landing: ['#9c9f8c', '#8c998e', '#a5af9a'],
  orrery: ['#879f9c', '#9fb1a8', '#7f999a'],
  archive: ['#b1a38a', '#9e9684', '#bcb29a'],
  conservatory: ['#8ca68c', '#a3b69b', '#829985'],
  ballast: ['#ad8060', '#b49a78', '#786b55'],
  winch: ['#a98b66', '#ab9c7c', '#89735a'],
};
const floorPalette = {
  landing: ['#a5a28e', '#a6a38f', '#a09f8c'],
  orrery: ['#8c9e9b', '#91a29e', '#8b9d99'],
  archive: ['#aa9475', '#ac9879', '#a99478'],
  conservatory: ['#99a48c', '#9da78f', '#97a18a'],
  ballast: ['#a7a18c', '#a9a08a', '#a59b86'],
  winch: ['#b5a789', '#b0a386', '#aaa18a'],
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

function pitchedRoofGeometry() {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([
    -.5,0,-.5,.5,0,-.5,-.5,.5,0,.5,.5,0,-.5,0,.5,.5,0,.5,
  ],3));
  g.setIndex([0,2,3,0,3,1,2,4,5,2,5,3,0,4,2,1,3,5,0,1,5,0,5,4]);
  const result=g.toNonIndexed();g.dispose();result.computeVertexNormals();
  const p=result.getAttribute('position'),uv=[];for(let i=0;i<p.count;i++)uv.push(p.getX(i)+.5,p.getZ(i)+.5);
  result.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return result;
}

function architecturalSurface(material,kind,density=.36) {
  // Texture density belongs to metres, not to a cell or instance. A wall run
  // can grow on disclosure without stretching the stone grain across it.
  // This reuses the material's standard texture sample; no triplanar pass.
  const local=kind==='timber'||kind==='paint'||kind==='load';
  const relief={stone:.13,trim:.10,foundation:.19,floor:.075,plaster:.11,boards:.12,timber:.12,brick:.16,paint:.045,load:.14}[kind]??.08;
  material.userData.surface={kind,density,coordinates:local?'component-metres':'world-metres',relief:'diffuse-derived, not measured'};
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
      ${local?`
      // Use metres within the component for translating/rotating hardware.
      // Parent transforms move the component and its grain together.
      vec3 tideScale=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
      #ifdef USE_INSTANCING
        tideScale*=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      #endif
      vec3 tideLocal=position*tideScale;
      vec3 tideFace=abs(objectNormal);
      tideUv=tideFace.y>.65?tideLocal.xz:(tideFace.x>tideFace.z?tideLocal.zy:tideLocal.xy);
      ${kind==='timber'?`
      // The long physical axis carries longitudinal grain, including diagonal
      // braces, rotating shutters, trolley grips and bridge members.
      if(tideScale.x>=tideScale.y&&tideScale.x>=tideScale.z)tideUv=vec2(tideFace.y>.65?tideLocal.z:tideLocal.y,tideLocal.x);
      else if(tideScale.y>=tideScale.z)tideUv=vec2(tideFace.x>tideFace.z?tideLocal.z:tideLocal.x,tideLocal.y);
      else tideUv=vec2(tideFace.y>.65?tideLocal.x:tideLocal.y,tideLocal.z);
      tideUv.x*=2.0;`:''}`:''}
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
      diffuseColor.rgb*=mix(.58,stone,joint)*wash;`:local?'':`
      float tideStain=sin((vTideWorld.x+vTideWorld.z)*2.13)*.09+sin((vTideWorld.x-vTideWorld.z)*.63)*.06;
      float dry=smoothstep(-.85,.72+tideStain,vTideWorld.y);
      diffuseColor.rgb*=mix(vec3(.43,.54,.50),vec3(1.0),dry);
      ${kind==='brick'?`
      float brickCourse=vTideWorld.y/.24;
      vec2 brick=vec2((vTideWorld.x+vTideWorld.z)/.55+mod(floor(brickCourse),2.0)*.5,brickCourse);
      vec2 seam=min(fract(brick),1.0-fract(brick));
      float mortar=smoothstep(.010,.035,min(seam.x,seam.y));
      float fired=.86+.14*fract(sin(dot(floor(brick),vec2(13.17,71.91)))*4171.27);
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.32,1.26,1.08),diffuseColor.rgb*fired,mortar);`:kind==='foundation'?`
      float course=vTideWorld.y/.52;
      vec2 block=vec2((vTideWorld.x+vTideWorld.z)/1.45+mod(floor(course),2.0)*.5,course);
      vec2 seam=min(fract(block),1.0-fract(block));
      float mortar=smoothstep(.006,.028,min(seam.x,seam.y));
      diffuseColor.rgb*=mix(.59,1.0,mortar);`:''}`;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      // One diffuse sample supplies a deliberately subtle artistic relief
      // derivative and wear response. These are not measured PBR maps.
      float tideLuma=dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722));
      float tideHeight=tideLuma*${relief.toFixed(4)};
      ${surface}`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      ${kind==='floor'?`roughnessFactor=clamp(roughness-.17*smoothstep(.30,.56,tideLuma),.60,.95);`:
        kind==='boards'||kind==='timber'?`roughnessFactor=clamp(roughness-.11*smoothstep(.10,.28,tideLuma),.60,.92);`:
        kind==='paint'?`float tideEnamel=smoothstep(.006,.036,sampledDiffuseColor.g-max(sampledDiffuseColor.r,sampledDiffuseColor.b));
      roughnessFactor=mix(.84,roughness,tideEnamel);`:
        `roughnessFactor=clamp(roughness+(tideLuma-.45)*.05,.84,1.0);`}`);
    if(kind==='paint')shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
      metalnessFactor=mix(.42,metalness,tideEnamel);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 tideSigmaX=normalize(dFdx(-vViewPosition));
      vec3 tideSigmaY=normalize(dFdy(-vViewPosition));
      vec3 tideR1=cross(tideSigmaY,normal),tideR2=cross(normal,tideSigmaX);
      float tideDet=dot(tideSigmaX,tideR1)*faceDirection;
      vec3 tideGrad=sign(tideDet)*(dFdx(tideHeight)*tideR1+dFdy(tideHeight)*tideR2);
      normal=normalize(abs(tideDet)*normal-tideGrad);`);
  };
  material.customProgramCacheKey=()=>`tideglass-authored-surfaces-v1:${kind}:${density}`;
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
  const vertices=[],colors=[],base=new THREE.Color('#455c3b'),tip=new THREE.Color('#99aa72'),color=new THREE.Color();
  const triangle=(a,b,c)=>{for(const p of [a,b,c]){vertices.push(...p);color.copy(base).lerp(tip,clamp((p[1]-.28)/2.2,0,1));colors.push(color.r,color.g,color.b);}};
  // A rooted fan spreads from a small rhizome into overlapping broad blades.
  // Staggered fans, not a row of equal-height panels, form the shelter. Each
  // blade has a different crown and a folded, curved surface; there is no
  // opaque filler inside the real crouching pocket. This replaces 336 with
  // 320 triangles per stand rather than adding a second dense foliage shell.
  for(let leaf=0;leaf<16;leaf++){
    const x=(leaf-7.5)*.045,z=(noise(leaf+53)-.5)*.19,height=2.10+noise(leaf+7)*.36;
    const at=t=>{const width=(.135+noise(leaf+41)*.035)*Math.pow(Math.max(0,1-t*t),.42),
      cx=x*(1+.67*Math.pow(t,1.6))+.035*Math.sin(t*Math.PI+leaf),cz=z+.22*t*t+.05*Math.sin(leaf*1.7)*t;
      return[[cx-width,height*t,cz],[cx,height*t+.025*Math.sin(t*Math.PI),cz+.050],[cx+width,height*t,cz]];};
    for(let step=0;step<5;step++){
      const a=at(step/5),b=at((step+1)/5);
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

function authoredTexture(kind) {
  const source=surfaceImages.get(kind);
  const fallback={plaster:'plaster',stone:'floor',timber:'wood',paint:'stone'}[kind];
  const texture=source?.image?new THREE.Texture(source.image):makeTexture(fallback);
  texture.name=`Tideglass authored ${kind}`;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;texture.needsUpdate=true;
  const width=texture.image.width,height=texture.image.height;
  texture.userData={surface:kind,source:ADVENTURE_SURFACE_ASSETS[kind],status:source?.status??'fallback-unavailable',
    dimensions:[width,height],decodedBytesEstimate:width*height*4,mipmappedGpuBytesEstimate:Math.ceil(width*height*4*4/3)};
  return texture;
}

/** Fixed GPU pools; updates alter matrices only when public topology changes. */
export function createAdventureWorld({ balanced = false } = {}) {
  const group = new THREE.Group(); group.name = 'Tideglass — discovered waterworks';
  const architecture = new THREE.Group(), scenery = new THREE.Group(), fixtures = new THREE.Group();
  group.add(architecture, scenery, fixtures);
  const stoneTexture=authoredTexture('stone'),reliefTexture=makeTexture('relief'),waterTexture=makeTexture('water');
  const floorTexture=stoneTexture,woodTexture=authoredTexture('timber'),plasterTexture=authoredTexture('plaster'),paintTexture=authoredTexture('paint'),contactTexture=makeTexture('contact');
  const textures=[stoneTexture,reliefTexture,waterTexture,woodTexture,plasterTexture,paintTexture,contactTexture];
  const materials = {
    stone: architecturalSurface(new THREE.MeshStandardMaterial({color:'#f1f0e6',map:stoneTexture,roughness:.94,metalness:.01}),'stone',.40),
    trim: architecturalSurface(new THREE.MeshStandardMaterial({color:'#c2ccbc',map:stoneTexture,roughness:.88}),'trim',.40),
    rock: architecturalSurface(new THREE.MeshStandardMaterial({color:'#c4c6b4',map:stoneTexture,roughness:1}),'foundation',.40),
    floor: architecturalSurface(new THREE.MeshStandardMaterial({color:'#ffffff',map:floorTexture,roughness:.83}),'floor',.31),
    plaster: architecturalSurface(new THREE.MeshStandardMaterial({color:'#efecdf',map:plasterTexture,roughness:.97}),'plaster',.31),
    bronze: new THREE.MeshStandardMaterial({color: '#927a4c', roughness: .55, metalness: .62, bumpMap: reliefTexture, bumpScale: .018}),
    timber: architecturalSurface(new THREE.MeshStandardMaterial({color:'#fff8e8',map:woodTexture,roughness:.79}),'timber',.43),
    boards: architecturalSurface(new THREE.MeshStandardMaterial({color:'#fff5e1',map:woodTexture,roughness:.81}),'boards',.38),
    iron: architecturalSurface(new THREE.MeshStandardMaterial({color:'#82958c',map:paintTexture,roughness:.62,metalness:.06}),'paint',.60),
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
    box: bevelBox(), cube: new THREE.BoxGeometry(1, 1, 1), arch: archGeometry(),slab:slabGeometry(),broadleaf:broadLeafGeometry(),footing:batteredFootingGeometry(),shelter:shelterRushGeometry(),roof:pitchedRoofGeometry(),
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
  const coverBeds=[],roomInstallations=[],roomAnchors=new Map();
  group.userData.coverBeds=coverBeds;group.userData.roomInstallations=roomInstallations;
  const coverRay=new THREE.Raycaster(),coverRayDirection=new THREE.Vector3(),coverHits=[];
  const coverOrient=new THREE.Quaternion(),coverBend=new THREE.Quaternion(),coverEuler=new THREE.Euler();
  let occupiedCover=null;
  // Disclosed solid construction and the occupied real cover participate in
  // spectator sightlines. Undiscovered rooms cannot steer the camera.
  const cameraSolids=[],cameraDoorSolids=[],cameraRefugeSolids=[];
  const wallRanges=new Map(),wallForEdge=new Map(),cameraCutaways=new Set();
  let recordingWall=null;
  const pooledBounds=new THREE.Box3(),pooledMatrix=new THREE.Matrix4(),cutMatrix=new THREE.Matrix4(),cutScale=new THREE.Vector3(0,0,0);
  const wallRay=new THREE.Raycaster(),wallRayDirection=new THREE.Vector3(),wallRayHits=[];
  const wallProbe=new THREE.Mesh(geometries.cube,materials.stone);wallProbe.matrixAutoUpdate=false;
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
  let ballast=null;
  const ballastPools=['ballast-pavers','ballast-brickwork','ballast-steelwork','ballast-rail-heads',
    'ballast-rail-beds','ballast-sleepers','ballast-junctions','ballast-wear','ballast-bolts'];
  const ballastMaterials=['harbourBrick','harbourStone','harbourSteel','harbourRail','harbourLoad','harbourPaint'];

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
  makePool('bedrock', 'rock', 'rock', MAX_CELLS * 10);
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
  makePool('horizon-roofs','roof','iron',6,scenery,false);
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
    if(recordingWall)recordFacadePart(recordingWall,key,index);
  }
  function instanceBounds(key,index,target=pooledBounds) {
    const object=pools.get(key).mesh;if(!object.geometry.boundingBox)object.geometry.computeBoundingBox();
    object.getMatrixAt(index,pooledMatrix);return target.copy(object.geometry.boundingBox).applyMatrix4(pooledMatrix);
  }
  function recordFacadePart(wall,key,index) {
    const object=pools.get(key).mesh;if(object.material.transparent)return;
    const box=instanceBounds(key,index);
    if(box.max.y<=.015)return;
    const matrix=new THREE.Matrix4();object.getMatrixAt(index,matrix);
    const part={pool:key,index,matrix,box:{minX:box.min.x,maxX:box.max.x,minY:box.min.y,maxY:box.max.y,minZ:box.min.z,maxZ:box.max.z}};
    (box.max.y>.82?wall.parts:wall.retainedParts).push(part);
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

  function configureBallast(enabled) {
    if(enabled===Boolean(ballast))return;
    if(!enabled){
      for(const key of ballastPools){const p=pools.get(key);if(p){p.mesh.dispose();p.mesh.removeFromParent();pools.delete(key);}}
      for(const key of ballastMaterials){materials[key]?.dispose();delete materials[key];}
      for(const [key,r]of fixtureMap)if(key.startsWith('ballast:')){
        for(const batch of r.ownedInstances||[])batch.dispose();r.root.removeFromParent();fixtureMap.delete(key);
      }
      ballast=null;topology='';return;
    }
    materials.harbourBrick=architecturalSurface(new THREE.MeshStandardMaterial({color:'#c28a6a',map:stoneTexture,roughness:.97}),'brick',.65);
    materials.harbourStone=architecturalSurface(new THREE.MeshStandardMaterial({color:'#e3d7bf',map:floorTexture,roughness:.87}),'floor',.31);
    materials.harbourSteel=architecturalSurface(new THREE.MeshStandardMaterial({color:'#596f67',map:paintTexture,roughness:.65,metalness:.07}),'paint',.60);
    materials.harbourRail=new THREE.MeshStandardMaterial({color:'#b0aaa0',roughness:.37,metalness:.76});
    materials.harbourLoad=architecturalSurface(new THREE.MeshStandardMaterial({color:'#d8ccb0',map:stoneTexture,roughness:1}),'load',.65);
    materials.harbourPaint=architecturalSurface(new THREE.MeshStandardMaterial({color:'#f1d7a3',map:paintTexture,roughness:.64,metalness:.04}),'paint',.60);
    makePool('ballast-pavers','slab','harbourStone',MAX_CELLS);
    makePool('ballast-brickwork','box','harbourBrick',MAX_CELLS*5);
    makePool('ballast-steelwork','box','harbourSteel',MAX_CELLS*8);
    makePool('ballast-rail-heads','cube','harbourRail',24*16);
    makePool('ballast-rail-beds','cube','harbourSteel',24*8);
    makePool('ballast-sleepers','box','timber',24*16);
    makePool('ballast-junctions','cylinder','harbourSteel',24*2);
    makePool('ballast-wear','cube','harbourPaint',24*16);
    makePool('ballast-bolts','cylinder','harbourRail',24*28);
    ballast={action:null,known:new Map(),railCells:new Set(),previous:null,stagedMoves:0,unmatchedMoves:0,cameraSolids:[]};topology='';
  }

  function ballastWallRun(edges) {
    const first=edges[0],last=edges.at(-1),{dx,dz}=first;
    const x=(first.x+last.x)*.5,z=(first.z+last.z)*.5,length=edges.length*CELL_SIZE,rot=dx?Math.PI/2:0,front=dx>0||dz>0;
    const place=(key,u,y,v,sx,sy,sz,tint,rx=0,rz=0)=>
      put(key,x+(dx?0:u)+dx*v,y,z+(dx?u:0)+dz*v,sx,sy,sz,rot,tint,rx,rz);
    stats.renderedWalls+=edges.length;stats.structuralBoundaryRuns++;
    place('foundations',0,-1.91,.04,length,3.62,.91,'#a3967e');
    place('cornices',0,-.20,.02,length,.24,.94,'#b7a383');
    const contactTurn=dx?(dx<0?Math.PI/2:-Math.PI/2):(dz<0?0:Math.PI);
    put('wall-contact',x-dx*.65,.007,z-dz*.65,length-.1,1.06,1,0,'#ffffff',-Math.PI/2,contactTurn);
    if(front){
      place('ballast-brickwork',0,.26,0,length,.52,.56,'#a99172');
      place('cornices',0,.56,0,length+.03,.13,.70,'#bdb398');
      place('woodwork',0,.31,-.34,length-.20,.24,.19,'#806b4f');
      for(let i=0;i<edges.length;i++){
        const u=-length*.5+(i+.5)*CELL_SIZE;
        place('ballast-steelwork',u,.31,-.45,.14,.45,.08,'#d6c6a4');
      }
      return;
    }
    const height=4.65;
    cameraSolids.push({minX:x-(dx?.60:length*.5+.20),maxX:x+(dx?.60:length*.5+.20),
      minZ:z-(dz?.60:length*.5+.20),maxZ:z+(dz?.60:length*.5+.20),minY:0,maxY:height+.15});
    place('ballast-brickwork',0,height*.5,0,length,height,.57,'#c2a481');
    place('masonry',0,.35,-.04,length,.70,.65,'#aba28a');
    place('cornices',0,.76,-.05,length,.13,.70,'#c9b997');
    place('woodwork',0,4.49,-.10,length+.03,.27,.76,'#8d7755');
    place('ballast-steelwork',0,4.68,-.08,length+.08,.12,.85,'#b6b6a4');
    for(let bay=0;bay<edges.length;bay+=2){
      const count=Math.min(2,edges.length-bay),span=count*CELL_SIZE,u=-length*.5+(bay+count*.5)*CELL_SIZE;
      stats.architecturalBays++;
      // Deep retaining piers and a timber lifting frame are structural bays,
      // not windows standing as a greenhouse wall around an empty floor.
      for(const side of [-1,1]){
        const at=u+side*(span*.5-.20);
        place('ballast-brickwork',at,2.25,-.10,.58,4.50,.83,'#af8d69');
        place('cornices',at,.20,-.14,.81,.40,.96,'#b4a688');
        place('woodwork',at,3.19,-.53,.23,2.67,.27,'#ab8d5e');
        place('ballast-steelwork',at,2.07,-.70,.34,.29,.07,'#c5bda2');
        place('ballast-steelwork',at,4.27,-.70,.34,.29,.07,'#c5bda2');
      }
      const width=span-1.18;
      if(bay===0){
        place('recesses',u,3.38,-.33,width,1.13,.09,'#9faaa3');
        place('ballast-steelwork',u,3.38,-.39,width-.12,1.02,.10,'#b1ada0');
        place('patina',u,3.42,-.456,width-.28,.78,.016,'#ddd3a8');
        for(let pane=1;pane<Math.ceil(width/.72);pane++)
          place('ballast-steelwork',u-width*.5+pane*width/Math.ceil(width/.72),3.40,-.48,.06,.96,.055,'#d2c9ad');
        place('cornices',u,2.81,-.42,width+.23,.17,.37,'#c7b698');
      }else{
        // One clerestory lights a loading wall. The adjoining shoulder is
        // solid weight-bearing masonry, not another identical luminous strip.
        place('ballast-brickwork',u,3.27,-.38,width,1.27,.14,'#a18e6d');
        for(const side of [-1,1])place('ballast-steelwork',u+side*width*.25,3.29,-.47,.16,1.05,.075,'#b5b49a');
      }
      place('woodwork',u,4.18,-.53,span-.18,.25,.29,'#b5a075');
      for(const side of [-1,1])place('woodwork',u+side*(span*.5-.66),3.83,-.53,1.31,.17,.25,'#a68d61',0,side*.72);
      place('woodwork',u,1.05,-.40,span-.70,.23,.19,'#9c8560');
      for(const side of [-1,1])place('ballast-steelwork',u+side*width*.32,1.05,-.52,.12,.35,.065,'#c9b992');
      // The lower closed loading-shutter recess carries rubbed vertical boards.
      // It remains backed by solid masonry and has no handle or false passage.
      place('recesses',u,1.82,-.34,Math.min(width,2.20),1.21,.07,'#817b65');
      for(let slat=0;slat<7;slat++)place('woodwork',u+(slat-3)*.27,1.82,-.40,.24,1.12,.11,slat%2?'#9d8b64':'#ad9870');
      for(const y of [1.40,2.23])place('ballast-steelwork',u,y,-.48,2.04,.075,.05,'#c1bba1');
      if(bay%4===0){
        const lu=u-width*.5-.24;
        place('ballast-steelwork',lu,2.36,-.51,.12,.52,.13,'#c8bfa5');
        place('ballast-steelwork',lu,2.61,-.68,.36,.10,.52,'#c1b69a');
        place('lanterns',lu,2.31,-.76,.23,.35,.23);
        for(const side of [-1,1])place('ballast-steelwork',lu+side*.17,2.31,-.76,.035,.42,.24,'#c0b797');
        place('cornices',lu,2.08,-.74,.43,.12,.43,'#b9a47b');
        lampPositions.push({x:x+(dx?0:lu)-dx*.83,y:2.32,z:z+(dx?lu:0)-dz*.83});
      }
    }
  }

  function addBallastRails(s,known) {
    if(!ballast)return;
    const rails=new Set((s.adventure.ballast.railCells||[]).filter(id=>known.has(id)&&!known.get(id).blocked));
    ballast.railCells=rails;
    const weighingCells=new Set((s.adventure.ballast.plates||[]).map(p=>p.cell));
    if(rails.size>24)throw new RangeError('Ballast public rail budget exceeded');
    for(const id of rails){
      const c=known.get(id),p=cellPosition(id,s.width,s.height),directions=[];
      for(const [dx,dz]of [[0,-1],[1,0],[0,1],[-1,0]]){
        const next=id+dx+dz*s.width;
        if(rails.has(next)&&c.neighbors.includes(next)&&known.get(next)?.neighbors.includes(id))directions.push([dx,dz]);
      }
      const junction=directions.some(d=>d[0])&&directions.some(d=>d[1]);
      // A single known terminus still has a real supporting inspection bed.
      if(!weighingCells.has(id))put('ballast-rail-beds',p.x,.009,p.z,1.62,.018,1.62);
      if(junction&&!weighingCells.has(id)){
        put('ballast-junctions',p.x,.020,p.z,2.34,.030,2.34,0,'#aaad9c');
        put('ballast-junctions',p.x,.038,p.z,.43,.014,.43,0,'#c6bfa5');
        for(let bolt=0;bolt<8;bolt++){const a=bolt*TAU/8;
          put('ballast-bolts',p.x+Math.sin(a)*1.04,.043,p.z+Math.cos(a)*1.04,.055,.025,.055);}
      }
      const axes=directions.length?directions:[[0,1],[0,-1]];
      for(const [dx,dz]of axes){
        const connected=directions.length>0,reach=connected?CELL_SIZE*.5:.72,rot=dx?Math.PI/2:0;
        const x=p.x+dx*reach*.5,z=p.z+dz*reach*.5;
        // The weighing platform owns its central rail contact. A second
        // fixed rail through it would intersect the wheels as the bed yields.
        const start=weighingCells.has(id)?1.02:0,run=Math.max(0,reach-start),middle=(reach+start)*.5;
        if(run>0)put('ballast-rail-beds',p.x+dx*middle,.010,p.z+dz*middle,1.38,.020,run,rot,'#a0a490');
        for(const side of [-1,1]){
          if(run>0)put('ballast-rail-heads',p.x+dx*middle+dz*side*.54,.032,p.z+dz*middle+dx*side*.54,.092,.024,run,rot);
          if(run>0)put('ballast-wear',p.x+dx*middle+dz*side*.66,.018,p.z+dz*middle+dx*side*.66,.025,.010,run*.93,rot,'#988f74');
        }
        for(let sleeper=0;sleeper<3;sleeper++){
          const d=(sleeper+.5)*reach/3;
          if(d<start)continue;
          put('ballast-sleepers',p.x+dx*d,.005,p.z+dz*d,1.66,.014,.16,rot,'#8f7853');
          for(const side of [-1,1])put('ballast-bolts',p.x+dx*d+dz*side*.66,.026,p.z+dz*d+dx*side*.66,.07,.022,.07,0,'#c1b99f');
        }
      }
    }
  }

  function buildBackdrop(width, height) {
    const signature = `${width}:${height}`; if (backdrop === signature) return;
    backdrop = signature;
    for (const {mesh, parent} of pools.values()) if (parent === scenery) mesh.count = 0;
    const hx = width * CELL_SIZE / 2, hz = height * CELL_SIZE / 2;
    // One working waterfront, not four thin rectangles around the map. Broad
    // northern/western quays carry the service buildings; two detached lower
    // breakwaters identify the waterline in the foreground. Every footprint
    // lies beyond the ENTIRE grid, and uses dimensions alone, never room data.
    put('basin-banks',0,-2.70,-hz-7.4,width*CELL_SIZE+16,4.60,8.0,0,'#8b9688');
    put('basin-banks',-hx-6.2,-2.70,0,5.7,4.60,height*CELL_SIZE+13,0,'#879383');
    put('basin-banks',hx+6.9,-3.38,-hz*.22,4.5,2.88,15.4,0,'#7a8b7e');
    put('basin-banks',-hx*.18,-3.38,hz+6.9,17.4,2.88,4.5,0,'#7a8b7e');
    // Vertical fenders and tide-washed courses meet actual water. Their
    // interrupted lengths read as a quay face rather than a future path.
    for(let i=0;i<7;i++){
      const x=(i-3)*Math.min(6.4,(width*CELL_SIZE+9)/7),z=-hz-3.32;
      put('horizon-columns',x,-1.59,z,.44,3.16,.46,0,'#627b6e');
      put('horizon-columns',x,-2.54,z+.08,.50,.10,.56,0,'#a9b9a5');
    }
    for(let i=0;i<5;i++){
      const z=(i-2)*Math.min(5.5,(height*CELL_SIZE+5)/5),x=-hx-3.30;
      put('horizon-columns',x,-1.55,z,.44,3.10,.45,0,'#627b6e');
      put('horizon-columns',x+.05,-2.54,z,.56,.10,.51,0,'#a3b59f');
    }
    // The high storage tank is carried by four masonry legs. Its outlet feeds
    // the nearby aqueduct, instead of being an unrelated palace silhouette.
    const tx=-hx-7.3,tz=-hz-7.1;
    put('horizon-columns',tx,-1.60,tz,7.3,3.8,7.3,0,'#819182');
    for(const x of [-2.4,2.4])for(const z of [-2.4,2.4])
      put('horizon-columns',tx+x,3.05,tz+z,1.03,6.90,1.03,0,'#a4ad97');
    put('horizon-towers',tx,6.69,tz,7.22,.46,7.22,0,'#b3b9a1');
    put('horizon-towers',tx,8.70,tz,6.76,3.66,6.76,0,'#78958b');
    for(const y of [7.15,10.17])put('horizon-towers',tx,y,tz,6.94,.14,6.94,0,'#b2bba4');
    put('horizon-domes',tx,10.57,tz,7.16,1.82,7.16,0,'#778f89');
    const az=-hz-7.1,step=6.4,spans=Math.min(5,Math.max(2,Math.floor(width*CELL_SIZE/step))),start=tx+3.0;
    for(let i=0;i<=spans;i++){
      const x=start+i*step;
      put('horizon-columns',x,1.55,az,1.03,4.70,1.92,0,'#a1ac97');
      if(i<spans)put('horizon-arches',x+step*.5,-.72,az,2.04,1.45,2.62,0,'#b0b6a0');
    }
    put('horizon-columns',start+spans*step*.5,4.24,az,spans*step+1.2,.36,2.12,0,'#b8bda5');
    put('horizon-towers',start+spans*step*.5,5.02,az,1.48,spans*step+1.8,1.48,0,'#8da393',0,Math.PI/2);
    // A closed pump house has a single heavy roof, deep loading shutters and
    // a chimney. Its unequal mass is legible behind the lower working rooms.
    const px=Math.min(hx*.28,5.8),pz=-hz-14.8,pw=Math.min(19,width*CELL_SIZE+1.5);
    put('horizon-columns',px,.34,pz,pw,6.1,7.6,0,'#959d87');
    put('horizon-roofs',px,3.39,pz,pw+1.0,4.0,8.5,0,'#526f6b');
    put('horizon-columns',px+pw*.30,5.75,pz-1.0,1.30,7.3,1.40,0,'#9da58e');
    put('horizon-columns',px+pw*.30,9.48,pz-1.0,1.62,.30,1.72,0,'#b4b7a1');
    put('horizon-windows',px-.6,.92,pz+3.84,4.12,3.71,.12,0,'#8b9180');
    for(const side of [-1,1])put('horizon-columns',px-.6+side*2.19,1.08,pz+3.95,.34,4.09,.45,0,'#bcc0a6');
    put('horizon-columns',px-.6,3.20,pz+3.95,4.73,.25,.46,0,'#b9bea6');
    for(const x of [-pw*.36,pw*.35])put('horizon-windows',px+x,2.05,pz+3.85,1.22,1.91,.13,0,'#748e83');
    // A parked loading derrick and two short breakwater beacons establish a
    // harbour scale. They stand on the lower closed quay, with no connecting
    // upper walkway and no simulated boat departure or onward journey.
    const cx=-hx-6.3,cz=hz*.36;
    put('horizon-columns',cx,.11,cz,2.12,1.0,2.35,0,'#a6ac94');
    put('horizon-columns',cx,4.19,cz,.46,7.16,.46,0,'#657e70');
    put('horizon-columns',cx,6.17,cz+1.72,.45,.46,6.36,0,'#708a78',-.19);
    put('horizon-columns',cx,5.83,cz-.42,.16,3.59,.16,0,'#8e9d86',-.56);
    put('horizon-columns',cx,3.70,cz+4.20,.073,3.75,.073,0,'#758879');
    for(const [x,z]of [[hx+6.9,-hz*.22-5.8],[-hx*.18+6.8,hz+6.9]]){
      put('horizon-towers',x,-.66,z,.69,2.66,.69,0,'#a7b19a');
      put('horizon-towers',x,.72,z,1.01,.14,1.01,0,'#b6bda5');
      put('horizon-windows',x,1.07,z,.49,.60,.49,0,'#b0bda4');
    }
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
      put(ballast&&['ballast','winch'].includes(style)?'ballast-pavers':style==='archive'?'floorboards':'flagstones',x,-.065,z,sx,.13,sz,0,colors[cell%3]);
      renderedCells.push(...patch.cells);
    }
    renderedCells.sort((a,b)=>a-b);
  }
  function wallRun(edges) {
    const first=edges[0],key=`wall:${first.dx}:${first.dz}:${first.cell}:${edges.at(-1).cell}`,
      wall={key,dx:first.dx,dz:first.dz,cells:edges.map(e=>e.cell),parts:[],retainedParts:[]};
    wallRanges.set(key,wall);for(const cell of wall.cells)wallForEdge.set(`${cell}:${first.dx}:${first.dz}`,key);
    const before=cameraSolids.length;recordingWall=wall;
    try{wallRunGeometry(edges);}finally{recordingWall=null;}
    // The old one-box approximation extended beyond the actual tall facade
    // and falsely blocked a visible boot ray. Keep it only as a broad phase;
    // clearance below tests the real individual pieces, including the sill.
    cameraSolids.splice(before);
    const parts=[...wall.parts,...wall.retainedParts];
    if(parts.length)cameraSolids.push({wallKey:key,wallRecord:wall,
      minX:Math.min(...parts.map(p=>p.box.minX)),maxX:Math.max(...parts.map(p=>p.box.maxX)),
      minY:Math.min(...parts.map(p=>p.box.minY)),maxY:Math.max(...parts.map(p=>p.box.maxY)),
      minZ:Math.min(...parts.map(p=>p.box.minZ)),maxZ:Math.max(...parts.map(p=>p.box.maxZ))});
  }
  function wallRunGeometry(edges) {
    if(ballast&&['ballast','winch'].includes(edges[0].style)){ballastWallRun(edges);return;}
    const first=edges[0],last=edges.at(-1),{dx,dz,style}=first;
    const x=(first.x+last.x)*.5,z=(first.z+last.z)*.5,length=edges.length*CELL_SIZE;
    const front=dx>0||dz>0||style==='harbour-refuge',rot=dx?Math.PI/2:0;
    const place=(key,u,y,v,sx,sy,sz,tint,rx=0,rz=0)=>
      put(key,x+(dx?0:u)+dx*v,y,z+(dx?u:0)+dz*v,sx,sy,sz,rot,tint,rx,rz);
    const plasterTint={landing:'#c1bda6',orrery:'#a6b8b0',archive:'#c7b797',conservatory:'#a1b5a4'}[style]||'#b6b8a5';
    const height={landing:3.32,orrery:5.15,archive:4.50,conservatory:3.72}[style]||3.42;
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
        if(bay===0)fanlight(u,1.08,Math.min(2.68,span-1.12),2.28,'#bfd0b5');
        else{
          place('recesses',u,2.06,-.35,span-1.02,2.06,.055,'#8f9d88');
          for(const side of [-1,1])place('woodwork',u+side*(span*.5-.75),2.06,-.42,.16,2.19,.13,'#a2ab8b');
          place('woodwork',u,1.08,-.42,span-1.15,.16,.13,'#b1ae8b');
        }
        place('ironwork',u,.96,-.43,span-.40,.09,.14,'#a2b69b');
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
        const style=c.cell===s.exitCell?'harbour-refuge':districtFor(c.cell,s.adventure),line=dx?cx*2+dx:cy*2+dz;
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
    const p=cellPosition(c.cell,s.width,s.height),n=noise(c.cell+22),bed={cell:c.cell,retaining:[]};coverBeds.push(bed);
    coverCenters.set(c.cell,{x:p.x,z:p.z});
    const retain=(key,...args)=>{const index=pools.get(key).mesh.count;put(key,...args);bed.retaining.push({pool:key,index});};
    // The bed was once a planted drain at the quay. Its broken retaining
    // corners leave real soft entries; a four-way cell never gains a stone
    // barrier across a legal walk. Discrete damp soil patches unite the
    // offset stands rather than drawing a circular game marker around Pip.
    for(const [x,z,sx,sz]of [[-1.34,-1.32,.34,.40],[1.31,-1.34,.42,.32],[-1.33,1.33,.38,.36],[1.35,1.31,.31,.42]])
      retain('masonry',p.x+x,.10,p.z+z,sx,.20,sz,0,'#a4ad8e');
    for(const [dx,dz]of [[0,-1],[-1,0],[1,0],[0,1]]){
      const x=c.cell%s.width+dx,z=Math.floor(c.cell/s.width)+dz;
      if(x>=0&&x<s.width&&z>=0&&z<s.height&&c.neighbors.includes(z*s.width+x))continue;
      retain('masonry',p.x+dx*1.43,.12,p.z+dz*1.43,dx?.27:2.64,.24,dx?2.64:.27,0,'#b1b59a');
      retain('cornices',p.x+dx*1.43,.25,p.z+dz*1.43,dx?.31:2.69,.05,dx?2.69:.31,0,'#c1c1a2');
    }
    // Root positions, crown heights and bearings are authored asymmetrically.
    // Taller growth backs the pocket; lower overlapping front stands reveal
    // a restrained helmet/eye view from above while blocking guardian eyes.
    const stands=[[-.35,-.91,Math.PI-.12,1.02,1.02],[.55,-1.08,Math.PI+.11,.96,1.09],
      [1.06,-.35,Math.PI*.5+.12,1.02,.91],[1.23,.59,Math.PI*.5-.10,1.05,.74],
      [.27,1.25,.05,1.18,.74],[-.63,.83,-.19,1.06,.86],
      [-1.13,-.35,-Math.PI*.5+.14,.98,1.05],[-.84,.46,-Math.PI*.5-.19,1.05,.94]];
    for(let clump=0;clump<stands.length;clump++){
      const [ox,oz,angle,sx,sy]=stands[clump],x=p.x+ox,z=p.z+oz;
      put('bedrock',x,.005,z,.85,.09,.67,angle,'#6f7352');
      const index=pools.get('cover-masses').mesh.count;
      put('cover-masses',x,.035,z,sx,sy,1,angle,clump%3?'#c5cfaa':'#aebd92');
      const prior=coverPoseMemory.get(`${c.cell}:${clump}`),plant={cell:c.cell,clump,index,x,z,angle,sx,sy,sz:1,baseY:.035,
        bendX:prior?.bendX??0,bendZ:prior?.bendZ??0,compression:prior?.compression??1};
      coverPlants.push(plant);if(prior)writeCoverPose(plant);
    }
    for(const [x,z,angle,scale]of [[-.98,-.62,-.6,.45],[.83,-.96,.8,.40],[-.90,.84,2.4,.47],[.80,.90,1.1,.39]])
      put('broad-leaves',p.x+x,.025,p.z+z,scale,scale*.82,scale,angle,'#a2b68a');
    put('ferns',p.x-.91,.018,p.z+.94,.66,.68,.66,n*TAU,'#becba3');
    stats.renderedCoverCells++;
  }

  function writeCoverPose(plant) {
    scratch.position.set(plant.x,plant.baseY,plant.z);scratch.scale.set(plant.sx,plant.sy*plant.compression,plant.sz);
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

  function addRoomInstallations(s,known) {
    const doors=new Set((s.doors||[]).map(d=>[d.a,d.b].sort((a,b)=>a-b).join(':')));
    const connected=(a,b)=>known.get(a)?.neighbors.includes(b)&&known.get(b)?.neighbors.includes(a)&&!doors.has([a,b].sort((a,b)=>a-b).join(':'));
    const reserved=new Set([...(s.adventure?.coverCells||[]),...(s.adventure?.dials||[]).map(d=>d.cell),
      ...(s.adventure?.inscriptions||[]).map(i=>i.cell),...(s.adventure?.ballast?.plates||[]).map(p=>p.cell),
      ...(s.adventure?.ballast?.winch?[s.adventure.ballast.winch.cell]:[])]);
    for(const landmark of (s.adventure?.landmarks||[]).slice(0,12)){
      let anchor=roomAnchors.get(landmark.id);
      if(anchor&&(!known.has(anchor.cell)||anchor.cell===s.exitCell)){roomAnchors.delete(landmark.id);anchor=null;}
      if(!anchor){
        const candidates=[...landmark.cells].filter(id=>known.has(id)&&!known.get(id).blocked&&id!==s.exitCell)
          .sort((a,b)=>Number(reserved.has(a))-Number(reserved.has(b))||a-b);
        for(const cell of candidates){
          for(const [dx,dz]of [[0,-1],[-1,0]]){
            const nx=cell%s.width+dx,nz=Math.floor(cell/s.width)+dz;
            if(nx<0||nz<0||!known.get(cell).neighbors.includes(nz*s.width+nx)){
              anchor={cell,dx,dz};break;
            }
          }
          if(anchor)break;
        }
        if(anchor)roomAnchors.set(landmark.id,anchor);
      }
      if(!anchor)continue;
      const {cell,dx,dz}=anchor,step=dx?s.width:1,cells=[cell],allowed=new Set(landmark.cells);
      for(let i=1;i<3;i++){
        const id=cell+i*step,c=known.get(id),previous=cells.at(-1);
        if(!c||c.blocked||id===s.exitCell||!allowed.has(id)||!connected(previous,id)||
          (!dx&&Math.floor(id/s.width)!==Math.floor(cell/s.width)))break;
        const nx=id%s.width+dx,nz=Math.floor(id/s.width)+dz;
        if(nx>=0&&nz>=0&&c.neighbors.includes(nz*s.width+nx))break;
        cells.push(id);
      }
      const p=cellPosition(cell,s.width,s.height),x=p.x+dx*1.60,z=p.z+dz*1.60,rot=dx?Math.PI/2:0,
        span=cells.length*CELL_SIZE-.26,centre=(cells.length-1)*CELL_SIZE*.5,style=landmark.style,
        installation={id:landmark.id,style,cells:[...cells],parts:[]};roomInstallations.push(installation);
      const neighbor=cell+dx+dz*s.width,wallKey=wallForEdge.get(`${cell}:${dx}:${dz}`)
        ??(known.has(neighbor)?wallForEdge.get(`${neighbor}:${-dx}:${-dz}`):null),wall=wallRanges.get(wallKey);
      const place=(key,u,y,v,sx,sy,sz,tint,rx=0,rz=0,supports=cells)=>{
        const index=pools.get(key).mesh.count;
        recordingWall=wall||null;put(key,x+(dx?0:u)+dx*v,y,z+(dx?u:0)+dz*v,sx,sy,sz,rot,tint,rx,rz);recordingWall=null;
        installation.parts.push({pool:key,index,cells:[...supports]});
        const box=instanceBounds(key,index);
        if(box.max.y>.10&&!pools.get(key).mesh.material.transparent)
          cameraSolids.push({minX:box.min.x,maxX:box.max.x,minY:box.min.y,maxY:box.max.y,minZ:box.min.z,maxZ:box.max.z,
            geometryPart:{pool:key,index,matrix:pooledMatrix.clone()},
            ...(wall&&box.max.y>.82?{wallKey:wall.key,cutawayPart:true}:{})});
      };
      // These are installed service bays with a continuous load path into the
      // disclosed retaining wall. Low furniture stays in its shallow strip;
      // projecting upper work starts above the tall actor envelope. No room
      // receives a new walkable floor, ladder, control or undisclosed span.
      if(style==='orrery'){
        for(let i=0;i<cells.length;i++){
          const u=i*CELL_SIZE;
          place('recesses',u,2.45,-.19,2.62,4.90,.14,'#819187',0,0,[cells[i]]);
          for(const side of [-1,1]){
            place('masonry',u+side*1.27,2.34,-.27,.32,4.68,.48,'#b3b9a2',0,0,[cells[i]]);
            if(!reserved.has(cells[i])){
              place('metalwork',u+side*.91,1.88,-.28,.44,3.46,.44,'#9ba997',0,0,[cells[i]]);
              place('cornices',u+side*.91,.16,-.28,.53,.30,.53,'#a5a88c',0,0,[cells[i]]);
            }
          }
          // Tall air receivers give the pump hall its own vertical silhouette.
          place('metalwork',u,4.82,-.35,.62,1.80,.62,'#b0a77f',0,0,[cells[i]]);
          place('cornices',u,5.73,-.35,.88,.14,.72,'#b3b598',0,0,[cells[i]]);
        }
        place('metalwork',centre,4.12,-.67,1.14,span,1.14,'#a2af99',0,Math.PI/2);
        place('ironwork',centre,3.45,-.61,span,.24,1.06,'#adb69e');
        for(const u of [-1.18,(cells.length-1)*CELL_SIZE+1.18])
          place('ironwork',u,3.82,-.65,.16,1.31,1.30,'#b4b9a0');
      }else if(style==='archive'){
        for(let i=0;i<cells.length;i++){
          const u=i*CELL_SIZE;
          place('woodwork',u,1.76,-.28,2.80,3.52,.51,'#a79371',0,0,[cells[i]]);
          place('recesses',u,2.12,-.55,2.48,2.47,.035,'#9a967f',0,0,[cells[i]]);
          for(const side of [-1,1])place('woodwork',u+side*1.30,2.05,-.31,.18,4.10,.55,'#c1a77b',0,0,[cells[i]]);
          if(!reserved.has(cells[i]))for(let drawer=0;drawer<5;drawer++){
            place('woodwork',u,.28+drawer*.27,-.45,2.41,.23,.26,drawer%2?'#b19a76':'#c3ac81',0,0,[cells[i]]);
            for(const side of [-1,1])place('ironwork',u+side*.69,.28+drawer*.27,-.59,.26,.036,.035,'#cdbb8b',0,0,[cells[i]]);
          }
          // Full-height rolled surveys are stored vertically above the chest;
          // their large lengths and deep shelf shadow carry the room identity.
          for(let roll=0;roll<5;roll++)place('metalwork',u+(roll-2)*.43,2.39,-.34,.29,1.67+roll%2*.31,.29,
            roll%2?'#d2c69f':'#aaa888',0,0,[cells[i]]);
        }
        place('woodwork',centre,3.70,-.70,span,.29,1.33,'#b99c6e');
        place('woodwork',centre,4.14,-.46,span,.20,.83,'#a38e6b');
        place('woodwork',centre,4.48,-.27,span,.34,.49,'#ad9672');
        for(const u of [-1.18,(cells.length-1)*CELL_SIZE+1.18])place('woodwork',u,3.76,-.83,.21,.86,1.27,'#c3a777',.47);
      }else if(style==='conservatory'){
        for(let i=0;i<cells.length;i++){
          const u=i*CELL_SIZE;
          place('masonry',u,.28,-.28,2.76,.56,.54,'#9eaa8b',0,0,[cells[i]]);
          place('recesses',u,.58,-.28,2.40,.045,.43,'#777e61',0,0,[cells[i]]);
          for(const side of [-1,1]){
            place('ironwork',u+side*1.25,2.35,-.28,.12,4.70,.34,'#a1b49c',0,0,[cells[i]]);
            place('metalwork',u+side*.89,2.11,-.27,.31,2.88,.31,'#aeb89d',0,0,[cells[i]]);
          }
          // Filter beds and a high header replace another wall of fanlights.
          // Low planting is confined to this solid-wall trough, not new cover.
          for(const bx of [-.73,.20,.89])place('broad-leaves',u+bx,.60,-.25,.24,.83,.22,'#a5bc8c',0,0,[cells[i]]);
          place('woodwork',u,1.08,-.29,2.54,.11,.45,'#bca47c',0,0,[cells[i]]);
          place('woodwork',u,2.77,-.29,2.54,.11,.45,'#b3a47d',0,0,[cells[i]]);
        }
        place('metalwork',centre,4.10,-.62,.88,span,.88,'#a5b99b',0,Math.PI/2);
        place('ironwork',centre,3.53,-.63,span,.14,1.15,'#b3c1a2');
        for(const u of [-1.13,(cells.length-1)*CELL_SIZE+1.13]){
          place('metalwork',u,4.72,-.27,.42,.84,.42,'#aeb89a');
          place('cornices',u,5.17,-.27,.59,.09,.48,'#c0c5a5');
        }
      }else if(ballast&&(style==='ballast'||style==='winch')){
        for(let i=0;i<cells.length;i++){
          const u=i*CELL_SIZE;
          place('ballast-brickwork',u,2.55,-.20,2.82,5.10,.33,'#b69b77',0,0,[cells[i]]);
          for(const side of [-1,1]){
            place('masonry',u+side*1.24,2.43,-.29,.39,4.86,.53,'#b7af94',0,0,[cells[i]]);
            place('ballast-steelwork',u+side*1.24,3.21,-.49,.49,.30,.13,'#c2bca1',0,0,[cells[i]]);
          }
          place('recesses',u,2.00,-.39,1.71,2.44,.08,'#858671',0,0,[cells[i]]);
          for(let slat=0;slat<6;slat++)place('woodwork',u+(slat-2.5)*.26,2.01,-.46,.22,2.33,.10,
            slat%2?'#ac9470':'#96866a',0,0,[cells[i]]);
        }
        place('woodwork',centre,4.30,-.69,span,.41,1.37,'#ae8b59');
        place('ballast-steelwork',centre,4.62,-.74,span,.16,1.48,'#bec0a7');
        // Closed hoist machinery is installed above the loading opening.
        // Its static drum is not a second usable winch or a puzzle handle.
        place('metalwork',centre,5.17,-.43,.84,Math.min(2.36,span-.5),.84,'#ada482',0,Math.PI/2);
        place('woodwork',centre,5.66,-.34,Math.min(2.83,span),.19,.65,'#bb9e71');
      }else{
        for(let i=0;i<cells.length;i++){
          const u=i*CELL_SIZE;
          for(const side of [-1,1])place('woodwork',u+side*1.27,1.94,-.27,.22,3.88,.43,'#b7a27d',0,0,[cells[i]]);
          if(!reserved.has(cells[i])){
            place('woodwork',u,.39,-.28,2.64,.19,.52,'#bca67f',0,0,[cells[i]]);
            place('masonry',u,.15,-.27,2.41,.30,.48,'#afb29a',0,0,[cells[i]]);
          }
        }
        place('woodwork',centre,3.77,-.65,span,.29,1.26,'#c5ad82');
        place('woodwork',centre,4.02,-.35,span,.18,.64,'#baa37f');
        place('metalwork',centre,3.34,-.27,.09,.56,.09,'#c5b187');
        place('tidal-bells',centre,2.35,-.27,1.36,1.36,.54,'#bda87f');
      }
    }
  }

  function rebuild(s) {
    const previousCuts=[...cameraCutaways];cameraCutaways.clear();wallRanges.clear();wallForEdge.clear();
    cameraSolids.length=0;
    coverPoseMemory.clear();for(const plant of coverPlants)coverPoseMemory.set(`${plant.cell}:${plant.clump}`,plant);
    coverPlants.length=0;coverCenters.clear();occupiedCover=null;
    coverBeds.length=0;roomInstallations.length=0;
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
    addBallastRails(s,known);
    for(const c of coverCells)addCover(c,s);
    addRoomInstallations(s,known);
    finishPools(architecture);setCameraCutaways(previousCuts);coverPoseMemory.clear();stats.knownCells=s.cells.length; stats.rebuilds++;
  }

  function newFixture(key, create) {
    if (fixtureMap.has(key)) return fixtureMap.get(key);
    if (fixtureMap.size>=MAX_FIXTURES) throw new RangeError('Tideglass fixture budget exceeded');
    const root=new THREE.Group(); root.name=key; fixtures.add(root);
    const record={root,...create(root)}; fixtureMap.set(key,record); stats.dynamicFixtures=fixtureMap.size; return record;
  }

  function createBallastTrolley(root,mass) {
    const frame=fixtureBatch(root,'box','harbourSteel',[
      ...[-1,1].flatMap(side=>[[side*.65,.45,0,.16,.27,1.54],[0,.45,side*.65,1.54,.27,.16]]),
      [0,.55,0,1.37,.14,1.37],[0,.39,0,1.15,.14,.25],
    ],'Ballast riveted load frame');
    const blocks=fixtureBatch(root,'footing','harbourLoad',Array.from({length:mass},(_,i)=>
      [0,mass===1?.925:.84+i*.455,0,1.06,mass===1?.57:.40,1.06,0,0,(i%2?.006:-.006)]),'Ballast cargo blocks');
    const straps=fixtureBatch(root,'box','bronze',[-1,1].flatMap(side=>[
      [side*.47,mass===1?.93:1.075,0,.055,mass===1?.70:1.0,1.17],
      [side*.59,.55,0,.16,.10,1.28],
    ]),'Ballast load retaining straps');
    const marks=[],plates=[];
    for(let direction=0;direction<4;direction++){
      const a=direction*Math.PI/2,cs=Math.cos(a),sn=Math.sin(a),y=mass===1?.93:1.08;
      plates.push([sn*.717,y,cs*.717,.73,.40,.055,0,a]);
      for(let mark=0;mark<mass;mark++){
        const u=(mark-(mass-1)*.5)*.21;
        marks.push([sn*.751+cs*u,y,cs*.751-sn*u,.079,.25,.022,0,a]);
      }
    }
    const plaques=fixtureBatch(root,'box','harbourPaint',plates,'Ballast load count plaques');
    const incisions=fixtureBatch(root,'cube','harbourSteel',marks,'Ballast load count incisions');
    const handles=[];
    for(let i=0;i<4;i++){
      const handle=new THREE.Group();handle.name=`Ballast push crossbar ${i}`;handle.rotation.y=i*Math.PI/2;root.add(handle);
      const bar=mesh('cylinder','timber',handle,0,.95,-1.20,.095,.94,.095,0,0,Math.PI/2);bar.name='Ballast push handrail';
      for(const side of [-1,1]){
        const strut=mesh('cylinder','harbourSteel',handle,0,0,0);fitLink(strut,side*.43,.43,-.62,side*.43,.95,-1.20,.065);
        const grip=new THREE.Object3D();grip.name=`Ballast push grip ${side}`;grip.position.set(side*.24,.95,-1.20);handle.add(grip);
        const collar=mesh('cylinder','bronze',handle,side*.44,.95,-1.20,.13,.055,.13,0,0,Math.PI/2);collar.name='Ballast handle collar';
      }
      handles.push(handle);
    }
    const wheels=[];
    for(const x of [-.54,.54])for(const z of [-.54,.54]){
      const carrier=new THREE.Group();carrier.position.set(x,.284,z);root.add(carrier);
      carrier.name='Ballast steering bogie';
      const fork=fixtureBatch(carrier,'box','harbourSteel',[
        [-.105,.065,0,.05,.30,.29],[.105,.065,0,.05,.30,.29],[0,.23,0,.29,.07,.30],
      ],'Ballast bogie fork');
      const spin=new THREE.Group();spin.name='Ballast wheel axle';carrier.add(spin);
      const tyre=mesh('cylinder','harbourSteel',spin,0,0,0,.48,.15,.48,0,0,Math.PI/2);tyre.name='Ballast wheel tyre';
      mesh('cylinder','harbourRail',spin,.085,0,0,.18,.055,.18,0,0,Math.PI/2);
      const spoke=mesh('box','harbourRail',spin,.12,0,0,.025,.33,.065);spoke.name='Ballast rolling wheel spoke';
      mesh('cylinder','bronze',carrier,0,.21,0,.17,.18,.17);
      wheels.push({carrier,spin,fork});
    }
    const towEyes=[];
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2,eye=mesh('ring','bronze',root,Math.sin(a)*.80,.32,Math.cos(a)*.80,.18,.18,.18,0,a);
      eye.name=`Ballast tow eye ${i}`;towEyes.push(eye);
    }
    return{kind:'ballastTrolley',mass,handles,wheels,towEyes,heading:0,wheelDistance:0,settlement:0,tetherRoute:null,
      ownedInstances:[frame,blocks,straps,plaques,incisions,...wheels.map(w=>w.fork)]};
  }

  function createBallastPlate(root,requiredMass) {
    const frame=fixtureBatch(root,'box','harbourSteel',[
      ...[-1,1].flatMap(side=>[[side*1.13,.035,0,.16,.07,2.42],[0,.035,side*1.13,2.42,.07,.16]]),
      [.99,.17,.84,.31,.34,.46],
    ],'Ballast weighing bed frame');
    const platen=new THREE.Group();platen.name='Ballast weighing platen';root.add(platen);
    const deck=mesh('box','harbourSteel',platen,0,.019,0,2.06,.038,2.06);deck.name='Ballast pressure deck';
    const tracks=fixtureBatch(platen,'cube','harbourRail',[-1,1].flatMap(side=>[
      [side*.54,.032,0,.092,.024,2.04],[0,.032,side*.54,2.04,.024,.092],
    ]),'Ballast weighing rails');
    const marks=[],backings=[];
    for(const side of [-1,1]){
      backings.push([0,.079,side*1.13,.80,.035,.29]);
      for(let i=0;i<requiredMass;i++)marks.push([(i-(requiredMass-1)*.5)*.22,.101,side*1.13,.075,.018,.22]);
    }
    const plaques=fixtureBatch(root,'box','harbourPaint',backings,'Ballast socket count plaques');
    const incisions=fixtureBatch(root,'cube','harbourSteel',marks,'Ballast socket count incisions');
    const springs=fixtureBatch(root,'ring','bronze',[-1,1].flatMap(x=>[-1,1].flatMap(z=>[0,1,2].map(i=>
      [x*.90,-.02-i*.045,z*.90,.22,.22,.22,Math.PI/2]))),'Ballast bed spring stacks');
    const lever=new THREE.Group();lever.name='Ballast scale lever';lever.position.set(1.0,.28,.80);root.add(lever);
    mesh('box','bronze',lever,0,0,-.27,.085,.09,.69);
    const follower=mesh('cylinder','harbourRail',root,0,0,0);follower.name='Ballast pressure follower';
    const piston=mesh('cylinder','bronze',root,1.0,.19,.29,.17,.38,.17);piston.name='Ballast pressure piston';
    const signal=new THREE.Group();signal.position.set(1.0,.39,.80);signal.name='Ballast observed pressure latch';root.add(signal);
    mesh('box','harbourPaint',signal,0,.15,0,.13,.32,.085);
    return{kind:'ballastPlate',requiredMass,platen,lever,follower,piston,signal,load:0,engaged:false,
      ownedInstances:[frame,tracks,plaques,incisions,springs]};
  }

  function poseBallastPlate(r,load,engaged) {
    r.load=load;r.platen.position.y=load>0?-.022*load:0;r.lever.rotation.x=load>0?-load*.27:0;
    const end=new THREE.Vector3(0,0,-.57).applyEuler(r.lever.rotation).add(r.lever.position);
    fitLink(r.follower,1.0,.035-.022*load,.23,end.x,end.y,end.z,.065);
    r.piston.scale.y=.38+load*.11;r.piston.position.y=.19+load*.055;
    r.signal.rotation.x=engaged?-.72:.12;
  }

  function createBallastWinch(root) {
    const frame=fixtureBatch(root,'box','harbourSteel',[
      [0,.09,0,1.16,.18,1.03],[-.43,.48,0,.19,.83,.71],[.43,.48,0,.19,.83,.71],
      [0,.81,-.18,1.06,.16,.38],[0,.33,-.40,1.03,.19,.18],
    ],'Ballast capstan bed and bearings');
    const drums=[];
    for(let i=0;i<2;i++){
      // Independent barrels pay out for their own load. A common crank and
      // enclosed selector wind the one publicly returned trolley, without
      // implying that the stationary second load also moves.
      const x=(i-.5)*.40,axle=new THREE.Group();axle.name=i?'Ballast return drum 2':'Ballast return drum';
      axle.position.set(x,.60,-.14);root.add(axle);
      const drum=mesh('cylinder','timber',axle,0,0,0,.45,.31,.45,0,0,Math.PI/2);drum.name='Ballast rope barrel';
      const cheeks=fixtureBatch(axle,'cylinder','harbourSteel',[-1,1].map(side=>[side*.17,0,0,.60,.035,.60,0,0,Math.PI/2]),'Ballast spool cheeks');
      for(let turn=0;turn<5;turn++)mesh('ring','bronze',axle,(turn-2)*.058,0,0,.475,.475,.475,0,Math.PI/2);
      const outlet=new THREE.Object3D();outlet.position.set(x,.39,.14);outlet.name=`Ballast cable fairlead outlet ${i+1}`;root.add(outlet);
      mesh('ring','bronze',root,x,.39,.14,.18,.18,.18,Math.PI/2);
      const lead=mesh('cylinder','bronze',root,0,0,0);fitLink(lead,x,.56,.09,x,.39,.14,.025);
      drums.push({axle,drum,cheeks,outlet});
    }
    const wheel=new THREE.Group();wheel.name='Ballast return hand crank';wheel.position.set(0,.91,.10);root.add(wheel);
    mesh('ring','harbourSteel',wheel,0,0,0,.64,.64,.64);
    mesh('box','bronze',wheel,0,0,.035,.51,.075,.075);
    const pin=mesh('cylinder','timber',wheel,.23,0,.23,.092,.20,.092,Math.PI/2);pin.name='Ballast crank grip';
    const anchor=new THREE.Object3D();anchor.name='Ballast winch hand anchor';anchor.position.set(.23,0,.31);wheel.add(anchor);
    mesh('cylinder','bronze',root,0,.91,-.03,.16,.30,.16,Math.PI/2);
    const gearbox=mesh('box','harbourSteel',root,0,.76,-.32,.38,.50,.38);gearbox.name='Ballast bevel gearbox';
    mesh('cylinder','bronze',root,0,.60,-.14,.12,.93,.12,0,0,Math.PI/2);
    const gear=mesh('ring','bronze',root,.46,.60,-.14,.66,.66,.66,0,Math.PI/2);gear.name='Ballast capstan transmission gear';
    const plaque=mesh('box','harbourPaint',root,0,.42,.525,.86,.33,.045);plaque.name='Ballast return instruction plate';
    const instructions=fixtureBatch(root,'cube','harbourSteel',[
      [0,.42,.553,.58,.036,.022],[-.22,.47,.553,.20,.036,.022,0,0,-.54],[-.22,.37,.553,.20,.036,.022,0,0,.54],
      [.24,.49,.553,.055,.17,.022],[.15,.565,.553,.23,.035,.022],
    ],'Ballast return instruction relief');
    return{kind:'ballastWinch',wheel,anchor,drums,gear,ownedInstances:[frame,...drums.map(d=>d.cheeks),instructions]};
  }

  function ballastRoute(s,from,to) {
    const known=new Map(s.cells.map(c=>[c.cell,c])),doors=new Set((s.doors||[]).map(d=>[d.a,d.b].sort((a,b)=>a-b).join(':')));
    if(!known.has(from)||!known.has(to)||known.get(from).blocked||known.get(to).blocked)return null;
    const queue=[from],parent=new Map([[from,null]]);
    for(let i=0;i<queue.length&&queue.length<=MAX_CELLS;i++){
      const cell=queue[i];if(cell===to){const result=[];for(let at=to;at!==null;at=parent.get(at))result.push(at);return result.reverse();}
      for(const next of [...known.get(cell).neighbors].sort((a,b)=>a-b))if(known.has(next)&&!known.get(next).blocked
        &&known.get(next).neighbors.includes(cell)&&!parent.has(next)&&!doors.has([cell,next].sort((a,b)=>a-b).join(':'))){parent.set(next,cell);queue.push(next);}
    }return null;
  }

  function createBallastCable(root,pressure=false) {
    const cable=new THREE.InstancedMesh(geometries.cylinder,materials[pressure?'bronze':'harbourSteel'],MAX_BALLAST_CABLE_POINTS);
    cable.name=pressure?'Ballast pressure pipe':'Ballast return tether';cable.count=0;cable.frustumCulled=false;
    cable.instanceMatrix.setUsage(THREE.DynamicDrawUsage);root.add(cable);
    const guides=new THREE.InstancedMesh(geometries.cylinder,materials[pressure?'harbourSteel':'bronze'],MAX_BALLAST_CABLE_POINTS);
    guides.name=pressure?'Ballast pipe saddles':'Ballast cable fairleads';guides.count=0;guides.frustumCulled=false;
    guides.instanceMatrix.setUsage(THREE.DynamicDrawUsage);root.add(guides);
    return{kind:pressure?'ballastPressure':'ballastTether',cable,guides,route:null,ownedInstances:[cable,guides]};
  }

  function poseBallastCable(r,points,pressure=false) {
    r.cable.count=0;r.guides.count=0;
    if(points.length>MAX_BALLAST_CABLE_POINTS)throw new RangeError('Ballast disclosed cable budget exceeded');
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];if(a.distanceToSquared(b)<1e-8)continue;
      fitLink(scratch,a.x,a.y,a.z,b.x,b.y,b.z,pressure?.065:.032);scratch.updateMatrix();r.cable.setMatrixAt(r.cable.count++,scratch.matrix);
      if(i<points.length-1){scratch.position.copy(b);scratch.rotation.set(0,0,0);scratch.scale.set(pressure?.15:.20,.045,pressure?.15:.20);scratch.updateMatrix();r.guides.setMatrixAt(r.guides.count++,scratch.matrix);}
    }
    for(const batch of [r.cable,r.guides])if(batch.count){batch.instanceMatrix.clearUpdateRanges();batch.instanceMatrix.addUpdateRange(0,batch.count*16);batch.instanceMatrix.needsUpdate=true;batch.boundingSphere=null;batch.boundingBox=null;}
  }

  function addBallastBridgeLatch(r) {
    if(r.ballastLatch)return;
    const bracket=new THREE.Group();bracket.name='Ballast bridge ratchet';bracket.position.set(.18,2.82,.81);r.root.add(bracket);
    mesh('ring','harbourSteel',bracket,0,0,0,.72,.72,.72);
    const teeth=fixtureBatch(bracket,'box','harbourRail',Array.from({length:16},(_,i)=>{
      const a=i*TAU/16;return[Math.sin(a)*.36,Math.cos(a)*.36,0,.13,.11,.10,0,0,-a-.34];
    }),'Ballast bridge ratchet teeth');
    const pawl=new THREE.Group();pawl.name='Ballast bridge retaining pawl';pawl.position.set(.34,-.43,.06);bracket.add(pawl);
    mesh('box','bronze',pawl,0,.20,0,.12,.49,.13,0,0,-.27);
    mesh('cylinder','harbourRail',pawl,0,0,0,.19,.14,.19,Math.PI/2);
    r.ballastLatch={bracket,pawl,latched:false};r.ownedInstances.push(teeth);
  }

  function createBallastGantry(root,span) {
    const structure=[],iron=[],width=span*CELL_SIZE-.12,postX=width*.5-.225;
    for(const x of [-postX,postX])for(const z of [-1.35,1.35]){
      const shoe=mesh('box','harbourSteel',root,x,.08,z,.45,.16,.45);shoe.name='Harbour gantry shoe';structure.push(shoe);
      structure.push(mesh('box','timber',root,x,2.18,z,.27,4.04,.27));
      iron.push([x,.46,z,.34,.18,.34],[x,3.98,z,.34,.17,.34]);
      const brace=mesh('box','timber',root,0,0,0),inside=x-Math.sign(x)*1.05;
      fitLink(brace,x,3.15,z,inside,4.12,z,.20);structure.push(brace);
    }
    for(const z of [-1.35,1.35])structure.push(mesh('box','timber',root,0,4.23,z,width,.30,.32));
    for(const x of [-postX,0,postX])structure.push(mesh('box','timber',root,x,4.24,0,.27,.25,2.98));
    const straps=fixtureBatch(root,'box','harbourSteel',iron,'Harbour gantry iron collars');
    // This fixed loading block belongs to the installed building. It never
    // raises a load or implies another action beyond the public push/winch.
    mesh('cylinder','bronze',root,0,4.02,0,.13,.34,.13);
    const pulley=mesh('ring','harbourSteel',root,0,3.81,0,.53,.53,.53);pulley.name='Harbour suspended loading block';
    for(const side of [-1,1])mesh('cylinder','harbourSteel',root,side*.11,3.42,0,.035,.64,.035);
    mesh('ring','bronze',root,0,3.07,0,.25,.25,.25);
    mesh('box','harbourSteel',root,-.58,3.90,.42,.43,.10,.39);
    const taskLight=mesh('sphere','amber',root,-.58,3.69,.42,.22,.33,.22);taskLight.name='Harbour rail task lantern';
    for(const side of [-1,1])mesh('box','harbourSteel',root,-.58+side*.16,3.70,.42,.035,.39,.25);
    return{kind:'ballastGantry',span,structure,taskLight,ownedInstances:[straps]};
  }

  function syncBallastGantry(s) {
    const bridgeCells=new Set(s.adventure.bridge?[s.adventure.bridge.a,s.adventure.bridge.b]:[]);
    const blockedSpan=new Set([...bridgeCells,...(s.adventure.coverCells||[])]);
    let r=fixtureMap.get('ballast:gantry');
    if(r){
      r.root.visible=r.cells.every((id,i)=>!blockedSpan.has(id)&&ballast.railCells.has(id)&&ballast.known.has(id)
        &&(!i||ballast.known.get(id).neighbors.includes(r.cells[i-1])&&ballast.known.get(r.cells[i-1]).neighbors.includes(id)));
      return;
    }
    let selected=null;
    for(const start of [...ballast.railCells].sort((a,b)=>a-b))for(const delta of [1,s.width]){
      if(blockedSpan.has(start))continue;
      const cells=[start];
      while(cells.length<3){const from=cells.at(-1),next=from+delta;
        if(blockedSpan.has(next)||!ballast.railCells.has(next)||!ballast.known.get(from)?.neighbors.includes(next)||!ballast.known.get(next)?.neighbors.includes(from)
          ||(s.doors||[]).some(d=>(d.a===from&&d.b===next)||(d.b===from&&d.a===next)))break;
        cells.push(next);
      }
      if(cells.length>1&&(!selected||cells.length>selected.cells.length))selected={cells,delta};
    }
    if(!selected)return;
    r=newFixture('ballast:gantry',root=>createBallastGantry(root,selected.cells.length));r.cells=selected.cells;r.root.visible=true;
    const a=cellPosition(r.cells[0],s.width,s.height),b=cellPosition(r.cells.at(-1),s.width,s.height);
    r.root.position.set((a.x+b.x)*.5,0,(a.z+b.z)*.5);r.root.rotation.y=selected.delta===1?0:Math.PI/2;
  }

  function syncBallastFixtures(s) {
    if(!ballast)return;
    const data=s.adventure.ballast,known=new Map(s.cells.map(c=>[c.cell,c])),visible=new Set(s.visibleCells||[]);
    ballast.known=known;
    if((data.trolleys?.length||0)>2||(data.plates?.length||0)>2)throw new RangeError('Ballast public fixture budget exceeded');
    const activity=s.adventure.activity,prior=ballast.previous;
    if(ballast.action&&ballast.action.phase>=1&&activity?.tick!==ballast.action.tick)ballast.action=null;
    for(const trolley of data.trolleys||[]){
      if(!known.has(trolley.cell)||known.get(trolley.cell).blocked||![1,2].includes(trolley.mass))continue;
      const r=newFixture(`ballast:trolley:${trolley.id}`,root=>createBallastTrolley(root,trolley.mass));
      const p=cellPosition(trolley.cell,s.width,s.height),oldCell=r.cell;
      if(r.initialized&&oldCell!==trolley.cell){
        const adjacent=Math.abs(oldCell%s.width-trolley.cell%s.width)+Math.abs(Math.floor(oldCell/s.width)-Math.floor(trolley.cell/s.width))===1;
        const legal=adjacent&&ballast.railCells.has(oldCell)&&ballast.railCells.has(trolley.cell)
          &&known.get(oldCell)?.neighbors.includes(trolley.cell)&&known.get(trolley.cell)?.neighbors.includes(oldCell);
        const kind=activity?.tick===trolley.lastMovedTick&&['push','return'].includes(activity.kind)?activity.kind:null;
        if(legal&&kind&&trolley.lastMovedTick>r.lastMovedTick&&(!ballast.action||ballast.action.phase>=1)){
          const from=cellPosition(oldCell,s.width,s.height);
          ballast.action={kind,id:trolley.id,tick:trolley.lastMovedTick,fromCell:oldCell,toCell:trolley.cell,mass:trolley.mass,
            heading:Math.atan2(p.x-from.x,p.z-from.z),from,to:p,progress:0,phase:0,winchCell:data.winch?.cell??null,
            currentlyVisible:visible.has(trolley.cell),lastSeenTick:trolley.lastSeenTick,fromHeading:r.heading,fromWheelDistance:r.wheelDistance,
            priorPendingReturns:prior?.pendingReturns??0};
          ballast.stagedMoves++;
          if(r.tetherRoute?.at(-1)===oldCell){
            if(r.tetherRoute.at(-2)===trolley.cell)r.tetherRoute.pop();
            else if(r.tetherRoute.length<MAX_BALLAST_CABLE_POINTS-4)r.tetherRoute.push(trolley.cell);
            else throw new RangeError('Ballast remembered cable trail budget exceeded');
          }
        }else{ballast.unmatchedMoves++;r.root.position.set(p.x,0,p.z);}
      }
      r.root.visible=true;r.cell=trolley.cell;r.id=trolley.id;r.lastMovedTick=trolley.lastMovedTick;
      r.root.userData.lastSeenTick=trolley.lastSeenTick;r.root.userData.currentlyVisible=visible.has(trolley.cell)&&trolley.lastSeenTick===s.tick;
      r.root.userData.publicCell=trolley.cell;r.root.userData.mass=trolley.mass;
      if(!r.initialized){r.root.position.set(p.x,0,p.z);r.initialized=true;}
    }
    for(const plate of data.plates||[]){
      if(!known.has(plate.cell)||known.get(plate.cell).blocked||![1,2].includes(plate.requiredMass))continue;
      const r=newFixture(`ballast:plate:${plate.id}`,root=>createBallastPlate(root,plate.requiredMass)),p=cellPosition(plate.cell,s.width,s.height);
      r.root.position.set(p.x,0,p.z);r.root.visible=true;r.cell=plate.cell;r.id=plate.id;r.observedEngaged=plate.engaged===true;
      r.root.userData.lastSeenTick=plate.lastSeenTick;
      r.root.userData.currentlyVisible=visible.has(plate.cell)&&plate.lastSeenTick===s.tick;
    }
    if(data.winch&&known.has(data.winch.cell)&&!known.get(data.winch.cell).blocked){
      const r=newFixture(`ballast:winch:${data.winch.id}`,createBallastWinch),p=cellPosition(data.winch.cell,s.width,s.height);
      r.root.position.set(p.x+.88,0,p.z-.8);r.root.visible=true;r.cell=data.winch.cell;r.id=data.winch.id;
      r.root.userData.instructionsRead=data.winch.instructionsRead===true;
    }
    syncBallastGantry(s);
    ballast.previous={pendingReturns:data.pendingReturns,tick:s.tick};
    poseBallastLoads();updateBallastSightlines();
  }

  function ballastKnownRoute(route) {
    return route?.length>0&&route.every((id,i)=>ballast.known.has(id)&&!ballast.known.get(id).blocked
      &&(!i||ballast.known.get(id).neighbors.includes(route[i-1])&&ballast.known.get(route[i-1]).neighbors.includes(id)
        &&!(latest.doors||[]).some(d=>(d.a===id&&d.b===route[i-1])||(d.b===id&&d.a===route[i-1]))));
  }

  function syncBallastCables(s) {
    if(!ballast)return;
    const data=s.adventure.ballast,winch=data.winch?fixtureMap.get(`ballast:winch:${data.winch.id}`):null;
    if(winch?.root.visible)for(const item of data.trolleys||[]){
      const trolley=fixtureMap.get(`ballast:trolley:${item.id}`);if(!trolley?.root.visible)continue;
      if(!trolley.tetherRoute||!ballastKnownRoute(trolley.tetherRoute))trolley.tetherRoute=ballastRoute(s,winch.cell,trolley.cell);
      if(!trolley.tetherRoute)continue;
      const cable=newFixture(`ballast:tether:${item.id}`,root=>createBallastCable(root));
      cable.root.visible=true;cable.trolley=trolley;cable.winch=winch;cable.spool=winch.drums[trolley.mass-1];cable.route=trolley.tetherRoute;
      poseBallastTether(cable);
    }
    const bridge=s.adventure.bridge,receiver=bridge?fixtureMap.get(`door:${bridge.id}`):null;
    if(receiver?.root.visible){
      addBallastBridgeLatch(receiver);
      for(const plate of data.plates||[]){
        const source=fixtureMap.get(`ballast:plate:${plate.id}`);if(!source?.root.visible)continue;
        let cable=fixtureMap.get(`ballast:pressure:${plate.id}`);
        const route=cable?.route||ballastRoute(s,plate.cell,bridge.a);if(!route||!ballastKnownRoute(route))continue;
        cable??=newFixture(`ballast:pressure:${plate.id}`,root=>createBallastCable(root,true));
        cable.root.visible=true;cable.route=route;cable.source=source;cable.receiver=receiver;
        const channel=plate.requiredMass===1?-.19:.19,points=[];
        points.push(source.root.localToWorld(new THREE.Vector3(1.0,.075,.29)));
        const first=cellPosition(route[0],s.width,s.height);points.push(new THREE.Vector3(first.x,.057,first.z+channel));
        for(const id of route.slice(1)){const p=cellPosition(id,s.width,s.height);points.push(new THREE.Vector3(p.x,.057,p.z+channel));}
        const inlet=receiver.root.localToWorld(new THREE.Vector3(-.72,.12,1.34));
        const last=points.at(-1);points.push(new THREE.Vector3(inlet.x,.057,last.z));points.push(inlet);
        poseBallastCable(cable,points,true);
      }
    }
  }

  function poseBallastTether(r) {
    if(!r.root.visible||!ballastKnownRoute(r.route))return;
    const points=[r.spool.outlet.getWorldPosition(new THREE.Vector3())];
    const returning=ballast.action?.id===r.trolley.id&&ballast.action.kind==='return';
    for(const id of returning?r.route:r.route.slice(0,-1)){
      const p=cellPosition(id,latest.width,latest.height);points.push(new THREE.Vector3(p.x,.052,p.z));
    }
    const trolley=r.trolley,pos=trolley.root.position,prior=points.at(-1),direction=Math.atan2(prior.x-pos.x,prior.z-pos.z);
    trolley.towIndex??=((Math.round(direction/(Math.PI/2))%4)+4)%4;
    const eye=trolley.towEyes[trolley.towIndex].getWorldPosition(new THREE.Vector3());
    if(points.length===1){const p=cellPosition(r.route[0],latest.width,latest.height);points.push(new THREE.Vector3(p.x,.052,p.z));}
    // The final real cable follows the observed cell edge to the attached eye.
    // No path point is derived from a private rail graph or an unseen load.
    points.push(new THREE.Vector3(eye.x,.052,eye.z));points.push(eye);poseBallastCable(r,points);
    let length=0;for(let i=1;i<points.length;i++)length+=points[i].distanceTo(points[i-1]);
    const action=ballast.action;
    if(action?.id===trolley.id){
      if(r.motionTick!==action.tick){r.motionTick=action.tick;r.motionLength=length;r.motionAngle=r.spool.axle.rotation.x;}
      r.spool.axle.rotation.x=r.motionAngle+(length-r.motionLength)/.225;
      if(action.kind==='return')r.winch.gear.rotation.x=r.spool.axle.rotation.x;
    }
  }

  function poseBallastLoads() {
    if(!ballast)return;
    const action=ballast.action,settle=action?clamp((action.phase-.86)/.14,0,1):1,settled=settle*settle*(3-2*settle);
    for(const r of fixtureMap.values())if(r.kind==='ballastPlate'&&r.root.visible){
      let load=0;
      for(const trolley of fixtureMap.values())if(trolley.kind==='ballastTrolley'&&trolley.root.visible){
        if(action?.id===trolley.id&&action.phase<1){
          if(r.cell===action.fromCell)load+=trolley.mass*(1-clamp(action.progress/.30,0,1));
          if(r.cell===action.toCell)load+=trolley.mass*settled;
        }else if(trolley.cell===r.cell)load+=trolley.mass;
      }
      const waits=action&&[action.fromCell,action.toCell].includes(r.cell)&&action.phase<1;
      poseBallastPlate(r,load,r.observedEngaged&&(!waits||settled>=1));
    }
    for(const trolley of fixtureMap.values())if(trolley.kind==='ballastTrolley'&&trolley.root.visible){
      const contacts=trolley.wheels.map(wheel=>{
        const x=trolley.root.position.x+wheel.carrier.position.x,z=trolley.root.position.z+wheel.carrier.position.z;
        for(const plate of fixtureMap.values())if(plate.kind==='ballastPlate'&&plate.root.visible
          &&Math.abs(x-plate.root.position.x)<1.02&&Math.abs(z-plate.root.position.z)<1.02)return plate.platen.position.y;
        return 0;
      });
      const sink=contacts.reduce((sum,h)=>sum+h,0)/contacts.length;trolley.root.position.y=sink;
      trolley.wheels.forEach((wheel,i)=>{wheel.carrier.position.y=.284+contacts[i]-sink;});
    }
  }

  function animateBallast(settings,reduced) {
    if(!ballast)return;
    const action=ballast.action,active=settings.activeBallast;
    if(action&&active?.tick===action.tick&&Number.isFinite(active.phase)){
      action.phase=Math.max(action.phase,clamp(active.phase,0,1));
      const t=clamp((action.phase-.40)/.46,0,1);action.progress=t*t*(3-2*t);
      const trolley=fixtureMap.get(`ballast:trolley:${action.id}`);
      if(trolley){
        trolley.root.position.x=THREE.MathUtils.lerp(action.from.x,action.to.x,action.progress);
        trolley.root.position.z=THREE.MathUtils.lerp(action.from.z,action.to.z,action.progress);
        const steer=clamp(action.phase/.32,0,1),turn=Math.atan2(Math.sin(action.heading-action.fromHeading),Math.cos(action.heading-action.fromHeading));
        const heading=action.fromHeading+turn*steer*steer*(3-2*steer);
        trolley.heading=heading;trolley.wheelDistance=action.fromWheelDistance+CELL_SIZE*action.progress;
        for(const wheel of trolley.wheels){wheel.carrier.rotation.y=heading;wheel.spin.rotation.x=trolley.wheelDistance/.24;}
      }
      if(action.kind==='return'){
        const winch=[...fixtureMap.values()].find(r=>r.kind==='ballastWinch'&&r.cell===action.winchCell&&r.root.visible);
        if(winch)winch.wheel.rotation.z=-TAU*action.progress;
      }
    }
    poseBallastLoads();
    for(const r of fixtureMap.values())if(r.kind==='ballastTether'&&r.root.visible)poseBallastTether(r);
    updateBallastSightlines();
  }

  function updateBallastSightlines() {
    if(!ballast)return;ballast.cameraSolids.length=0;
    for(const r of fixtureMap.values())if(r.root.visible&&['ballastTrolley','ballastWinch'].includes(r.kind)){
      const parts=r.kind==='ballastTrolley'?['Ballast cargo blocks','Ballast riveted load frame']:['Ballast capstan bed and bearings'];
      r.root.updateWorldMatrix(true,true);
      for(const name of parts){const part=r.root.getObjectByName(name);if(!part)continue;
        const box=new THREE.Box3().setFromObject(part);ballast.cameraSolids.push({minX:box.min.x,maxX:box.max.x,minY:box.min.y,maxY:box.max.y,minZ:box.min.z,maxZ:box.max.z});}
    }
    const gantry=fixtureMap.get('ballast:gantry');
    if(gantry?.root.visible){gantry.root.updateWorldMatrix(true,true);for(const part of gantry.structure){
      const box=new THREE.Box3().setFromObject(part);ballast.cameraSolids.push({minX:box.min.x,maxX:box.max.x,minY:box.min.y,maxY:box.max.y,minZ:box.min.z,maxZ:box.max.z});
    }}
  }

  function ballastAction() {
    const a=ballast?.action;if(!a)return null;
    const trolley=fixtureMap.get(`ballast:trolley:${a.id}`),p=trolley?.root.getWorldPosition(new THREE.Vector3());
    return{kind:a.kind,id:a.id,tick:a.tick,fromCell:a.fromCell,toCell:a.toCell,mass:a.mass,heading:a.heading,
      progress:a.progress,phase:a.phase,winchCell:a.winchCell,currentlyVisible:trolley?.root.userData.currentlyVisible===true,lastSeenTick:trolley?.root.userData.lastSeenTick??a.lastSeenTick,
      ...(p?{position:{x:p.x,y:p.y,z:p.z}}:{})};
  }
  function ballastPending(){return Boolean(ballast?.action&&ballast.action.phase<1);}
  function ballastObject() {
    const a=ballast?.action;if(!a)return null;
    if(a.kind==='push')return fixtureMap.get(`ballast:trolley:${a.id}`)?.root??null;
    for(const r of fixtureMap.values())if(r.kind==='ballastWinch'&&r.cell===a.winchCell&&r.root.visible)return r.root;
    return null;
  }
  function ballastAnchor(kind,target,side=-1) {
    const a=ballast?.action;if(!a||a.kind!==kind)return false;
    if(kind==='push'){
      const r=fixtureMap.get(`ballast:trolley:${a.id}`);if(!r?.root.visible)return false;
      const index=((Math.round(a.heading/(Math.PI/2))%4)+4)%4;
      const grip=r.handles[index].getObjectByName(`Ballast push grip ${side<0?-1:1}`);
      r.root.updateWorldMatrix(true,true);grip.getWorldPosition(target);return true;
    }
    for(const r of fixtureMap.values())if(r.kind==='ballastWinch'&&r.cell===a.winchCell&&r.root.visible){
      r.root.updateWorldMatrix(true,true);r.anchor.getWorldPosition(target);return true;
    }
    return false;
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
    mesh('slab','stone',plaque,0,-.015,0,2.92,.08,2.92);
    const inlays=fixtureBatch(plaque,'box','bronze',[
      [-1.26,.032,0,.025,.014,2.54],[1.26,.032,0,.025,.014,2.54],
      [0,.032,-1.27,2.54,.014,.035],[0,.032,1.27,2.54,.014,.035],
      ...[-.34,0,.34].map(x=>[x,.032,-1.08,.065,.014,.32]),
    ],'Harbour threshold wear strips');
    // The exit is a small harbour watch-room installed on the disclosed quay,
    // with a real entry behind Pip and a view over its lower seaward wall.
    // Its shell, bench and window have different masses from the service halls.
    // All parts fit the one exit cell; neither roof nor floor invents travel.
    const walls=fixtureBatch(root,'box','stone',[
      [-1.44,.64,0,.22,1.28,2.68],[1.44,.64,0,.22,1.28,2.68],
      [-1.28,1.48,-1.43,.34,2.96,.27],[1.28,1.48,-1.43,.34,2.96,.27],
      [0,3.04,-1.43,2.92,.27,.27],
      [-1.44,2.05,-1.12,.22,1.54,.42],[-1.44,2.05,1.12,.22,1.54,.42],
      [-1.44,2.89,0,.22,.20,2.68],
      [-1.44,.12,0,.31,.24,2.80],[1.44,.12,0,.31,.24,2.80],
      [1.15,.19,.67,.40,.38,.96],
    ],'Harbour watch-room masonry');
    const frame=fixtureBatch(root,'box','timber',[
      [-1.18,1.55,-1.23,.16,3.10,.18],[1.18,1.55,-1.23,.16,3.10,.18],
      [0,3.16,-1.24,2.61,.20,.31],
      [-1.37,1.32,0,.19,.15,2.75],[1.37,1.32,0,.19,.15,2.75],
      [-1.38,2.83,0,.18,.16,2.64],[-1.38,2.06,-.86,.18,1.48,.16],[-1.38,2.06,.86,.18,1.48,.16],
      [-1.15,3.17,.10,.57,.17,2.69,0,0,-.13],[1.15,3.17,.10,.57,.17,2.69,0,0,.13],
      [-1.35,2.10,1.22,.16,1.52,.16],[1.35,2.10,1.22,.16,1.52,.16],
      [1.13,.43,.67,.49,.15,1.13],[1.35,.78,.67,.12,.62,1.13],
      [-1.15,.97,.65,.45,.12,1.07],[-1.20,.48,.24,.15,.88,.17],[-1.20,.48,1.07,.15,.88,.17],
    ],'Refuge shelter frame');
    const plaster=fixtureBatch(root,'box','plaster',[
      [-1.315,.85,.03,.025,.78,2.43],[1.315,.85,.03,.025,.78,2.43],
      [-1.14,1.037,.66,.37,.018,.79],
    ],'Harbour interior limewash and survey table');
    const windowFrame=fixtureBatch(root,'box','iron',[
      [-1.37,2.06,0,.085,1.43,.065],[-1.37,2.06,0,.085,.065,1.72],
      [-1.37,1.41,0,.085,.10,1.72],[-1.37,2.74,0,.085,.10,1.72],
      [-1.37,2.06,-.83,.085,1.42,.075],[-1.37,2.06,.83,.085,1.42,.075],
      [1.13,.43,.18,.53,.075,.07],[1.13,.43,1.15,.53,.075,.07],
    ],'Harbour sea-window and bench fittings');
    const shutters=[],ownedInstances=[inlays,walls,frame,plaster,windowFrame];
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
    return{kind:'exit',shutters,hood,beaconLight,arrivalProgress:0,ownedInstances,solidBatches:[walls,frame,plaster,windowFrame]};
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
    syncBallastFixtures(s);
    const doors=s.doors||[], bridge=s.adventure?.bridge;
    for(const d of doors) {
      const isBridge=d.id===bridge?.id;
      const r=newFixture(`door:${d.id}`,root=>createDoor(root,isBridge));
      const a=cellPosition(d.a,s.width,s.height),b=cellPosition(d.b,s.width,s.height);
      r.root.position.set((a.x+b.x)/2,0,(a.z+b.z)/2);r.root.rotation.y=Math.atan2(-(b.z-a.z),b.x-a.x);
      r.root.visible=true;r.target=isBridge?(d.open?0:Math.PI*.46):(d.open?2.7:0);
      if(!r.initialized){
        if(isBridge)r.moving.rotation.z=ballastPending()&&r.target===0?Math.PI*.46:r.target;else r.moving.position.y=r.target;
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
    if(Number.isInteger(s.exitCell)&&s.cells.some(c=>c.cell===s.exitCell&&!c.blocked)) {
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
    syncBallastCables(s);
  }

  function update(snapshot) {
    if(disposed)throw new Error('Cannot update a disposed Tideglass world');
    if(!snapshot||!Array.isArray(snapshot.cells))return;
    if(snapshot.cells.length>MAX_CELLS)throw new RangeError(`Tideglass supports at most ${MAX_CELLS} public cells`);
    if(snapshot.runToken!==runToken) {
      runToken=snapshot.runToken;topology='';
      for(const r of fixtureMap.values()){for(const instance of r.ownedInstances||[])instance.dispose();fixtures.remove(r.root);}
      fixtureMap.clear();landmarkAnchors.clear();roomAnchors.clear();cameraCutaways.clear();floorPatches.clear();floorAssignments.clear();coverPlants.length=0;coverCenters.clear();coverPoseMemory.clear();occupiedCover=null;cameraRefugeSolids.length=0;renderedCells=[];stats.dynamicFixtures=0;
      if(ballast){ballast.action=null;ballast.previous=null;ballast.stagedMoves=0;ballast.unmatchedMoves=0;ballast.cameraSolids.length=0;}
    }
    configureBallast(Boolean(snapshot.adventure?.ballast));
    latest=snapshot;buildBackdrop(snapshot.width,snapshot.height);
    const a=snapshot.adventure;
    const signature=JSON.stringify([snapshot.width,snapshot.height,snapshot.exitCell,
      snapshot.cells.map(c=>[c.cell,c.neighbors,c.blocked,c.trap,c.checkpoint]),
      snapshot.doors?.map(d=>[d.id,d.a,d.b]),
      a?.landmarks?.map(l=>[l.id,l.style,l.cells]),a?.coverCells,a?.bridge?[a.bridge.id,a.bridge.a,a.bridge.b]:null,
      ...(a?.ballast?[[a.ballast.railCells,a.ballast.plates?.map(p=>[p.id,p.cell,p.requiredMass]),a.ballast.winch?[a.ballast.winch.id,a.ballast.winch.cell]:null]]:[])]);
    if(signature!==topology){topology=signature;rebuild(snapshot);}
    syncFixtures(snapshot);
    const here=cellPosition(snapshot.currentCell,snapshot.width,snapshot.height);
    const sources=[...lampPositions];
    const exit=fixtureMap.get('exit');
    if(exit?.root.visible){
      const p=exit.beaconLight.getWorldPosition(new THREE.Vector3());sources.push({x:p.x,y:p.y,z:p.z});
    }
    const gantry=ballast?fixtureMap.get('ballast:gantry'):null;
    if(gantry?.root.visible){const p=gantry.taskLight.getWorldPosition(new THREE.Vector3());sources.push({x:p.x,y:p.y,z:p.z});}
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
    animateBallast(settings,reduced);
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
        if(!((settings.holdBridge===true||ballastPending())&&r.target===0))r.moving.rotation.z+=(r.target-r.moving.rotation.z)*blend;
        poseBridgeTransmission(r);
        if(r.ballastLatch){
          if(r.target===0&&Math.abs(r.moving.rotation.z)<.035)r.ballastLatch.latched=true;
          if(r.target!==0)r.ballastLatch.latched=false;
          r.ballastLatch.pawl.rotation.z=r.ballastLatch.latched?-.12:-.68;
        }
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
      for(const batch of exit.solidBatches){
        if(!batch.geometry.boundingBox)batch.geometry.computeBoundingBox();
        for(let i=0;i<batch.count;i++){
          batch.getMatrixAt(i,refugeInstanceMatrix);refugeWorldMatrix.multiplyMatrices(batch.matrixWorld,refugeInstanceMatrix);
          doorSolid.copy(batch.geometry.boundingBox).applyMatrix4(refugeWorldMatrix);
          cameraRefugeSolids.push({minX:doorSolid.min.x,maxX:doorSolid.max.x,minY:doorSolid.min.y,maxY:doorSolid.max.y,minZ:doorSolid.min.z,maxZ:doorSolid.max.z});
        }
      }
    }
  }
  function arrivalObject(){const exit=fixtureMap.get('exit');return exit?.root.visible?exit.root:null;}
  function bridgeObject(){for(const r of fixtureMap.values())if(r.kind==='bridge'&&r.root.visible)return r.root;return null;}
  function ballastMovingObject(){const action=ballast?.action,r=action?fixtureMap.get(`ballast:trolley:${action.id}`):null;return r?.root.visible?r.root:null;}
  function diagnostics() {
    let instances=0;for(const {mesh} of pools.values())instances+=mesh.count;
    return{...stats,instances,geometryResources:Object.keys(geometries).length,
      materialResources:Object.keys(materials).length,textureResources:textures.length,
      surfaceAssets:textures.filter(t=>t.userData.surface).map(t=>({...t.userData})),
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
      ...(ballast?{ballast:{stagedMoves:ballast.stagedMoves,unmatchedMoves:ballast.unmatchedMoves,pending:ballastPending(),
        action:ballastAction(),railCells:[...ballast.railCells],
        trolleys:[...fixtureMap.values()].filter(r=>r.kind==='ballastTrolley'&&r.root.visible).map(r=>({id:r.id,cell:r.cell,
          lastSeenTick:r.root.userData.lastSeenTick,currentlyVisible:r.root.userData.currentlyVisible,position:r.root.position.toArray()})),
        cables:[...fixtureMap.values()].filter(r=>['ballastTether','ballastPressure'].includes(r.kind)&&r.root.visible).map(r=>({kind:r.kind,route:[...r.route],segments:r.cable.count}))}}:{}),
      publicOnly:true,runToken,disposed};
  }
  function interactionObject(cell){
    if(ballast)for(const r of fixtureMap.values())if(r.kind==='ballastWinch'&&r.cell===cell&&r.root.visible)return r.root;
    for(const r of fixtureMap.values())if(r.cell===cell&&r.root.visible&&r.anchor)return r.root;
    return null;
  }
  function interactionAnchor(cell,target){
    for(const r of fixtureMap.values())if(r.kind!=='ballastWinch'&&r.cell===cell&&r.root.visible&&r.anchor){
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
  function segmentHitsBox(eye,subject,box){
      let near=0,far=1;
      for(const axis of ['X','Y','Z']){
        const key=axis.toLowerCase(),start=subject[key],delta=eye[key]-start;
        if(Math.abs(delta)<1e-8){if(start<box['min'+axis]||start>box['max'+axis])return false;continue;}
        let a=(box['min'+axis]-start)/delta,b=(box['max'+axis]-start)/delta;
        if(a>b){const swap=a;a=b;b=swap;}
        near=Math.max(near,a);far=Math.min(far,b);if(near>far)return false;
      }
      return far>.015&&near<.985;
  }
  function cameraWallHits(eye,subjects=[]){
    const keys=[];
    for(const wall of wallRanges.values()){
      let hit=false;
      for(const subject of subjects){
        wallRayDirection.subVectors(subject,eye);const distance=wallRayDirection.length();
        if(distance<.05)continue;wallRay.set(eye,wallRayDirection.normalize());wallRay.near=.025;wallRay.far=distance-.025;
        for(const part of wall.parts){
          if(!segmentHitsBox(eye,subject,part.box))continue;
          // Probe the original actual triangles, including after a cutaway.
          // A hollow arch or a gap between pieces is not an enclosing wall box.
          const object=pools.get(part.pool).mesh;wallProbe.geometry=object.geometry;wallProbe.material=object.material;
          wallProbe.matrixWorld.copy(part.matrix);wallRayHits.length=0;wallRay.intersectObject(wallProbe,false,wallRayHits);
          if(wallRayHits.some(h=>h.point.y>.82)){hit=true;break;}
        }
        if(hit)break;
      }
      if(hit)keys.push(wall.key);
    }
    return keys;
  }
  function setCameraCutaways(keys=[]){
    const next=new Set([...keys].filter(key=>wallRanges.has(key))),changedPools=new Set();
    for(const wall of wallRanges.values()){
      const hide=next.has(wall.key);if(hide===cameraCutaways.has(wall.key))continue;
      for(const part of wall.parts){
        const object=pools.get(part.pool).mesh;
        object.setMatrixAt(part.index,hide?cutMatrix.copy(part.matrix).scale(cutScale):part.matrix);changedPools.add(object);
      }
    }
    cameraCutaways.clear();for(const key of next)cameraCutaways.add(key);
    for(const object of changedPools){
      object.instanceMatrix.clearUpdateRanges();object.instanceMatrix.addUpdateRange(0,object.count*16);object.instanceMatrix.needsUpdate=true;
      object.boundingBox=null;object.boundingSphere=null;
    }
  }
  function viewBlocked(eye,subject,{cutawayKeys}={}){
    // The public camera may score a prospective cut without mutating the
    // rendered matrices. Every other solid, mechanism and real cover remains.
    const cuts=cutawayKeys===undefined?cameraCutaways:new Set(cutawayKeys);
    const actualPartHit=part=>{
      const object=pools.get(part.pool).mesh;
      wallRayDirection.subVectors(subject,eye);const distance=wallRayDirection.length();
      if(distance<.05)return false;wallRay.set(eye,wallRayDirection.normalize());wallRay.near=.025;wallRay.far=distance-.025;
      wallProbe.geometry=object.geometry;wallProbe.material=object.material;wallProbe.matrixWorld.copy(part.matrix);
      wallRayHits.length=0;wallRay.intersectObject(wallProbe,false,wallRayHits);return wallRayHits.length>0;
    };
    const intersects=box=>{
      if(!segmentHitsBox(eye,subject,box))return false;
      if(!box.geometryPart)return true;
      return actualPartHit(box.geometryPart);
    };
    for(const box of cameraSolids){
      if(box.wallRecord){
        if(!segmentHitsBox(eye,subject,box))continue;
        const wall=box.wallRecord;
        for(const part of wall.retainedParts)if(segmentHitsBox(eye,subject,part.box)&&actualPartHit(part))return true;
        if(!cuts.has(wall.key))for(const part of wall.parts)if(segmentHitsBox(eye,subject,part.box)&&actualPartHit(part))return true;
        continue;
      }
      if(box.wallKey&&cuts.has(box.wallKey)){
        if(box.cutawayPart)continue;
        if(intersects({...box,maxY:Math.min(box.maxY,.70)}))return true;
      }else if(intersects(box))return true;
    }
    for(const box of cameraDoorSolids)if(intersects(box))return true;
    for(const box of cameraRefugeSolids)if(intersects(box))return true;
    for(const box of ballast?.cameraSolids||[])if(intersects(box))return true;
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
    for(const t of textures){t.dispose();if(t.userData.surface)t.image=null;}
    surfaceUsers--;releaseAdventureSurfaces();
    fixtureMap.clear();landmarkAnchors.clear();roomAnchors.clear();roomInstallations.length=0;coverBeds.length=0;wallRanges.clear();wallForEdge.clear();cameraCutaways.clear();coverPlants.length=0;coverCenters.clear();coverPoseMemory.clear();occupiedCover=null;cameraSolids.length=0;cameraDoorSolids.length=0;cameraRefugeSolids.length=0;floorPatches.clear();floorAssignments.clear();renderedCells=[];pools.clear();group.clear();latest=null;ballast=null;
  }
  // Ownership starts only after construction succeeds, so a failed graphics
  // initialization can still release preloaded image buffers.
  surfaceUsers++;
  return{group,update,animate,presentActors,arrivalObject,bridgeObject,dispose,diagnostics,interactionObject,interactionAnchor,bridgePending,viewBlocked,cameraWallHits,setCameraCutaways,
    ballastAction,ballastPending,ballastAnchor,ballastObject,ballastMovingObject};
}
