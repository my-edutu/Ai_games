/** Original procedural art. The authoritative surfaces and contacts define all play geometry. */
import * as THREE from '/vendor/three.module.js';

export const SCALE = .001;
export const COLORS = {aurora:'#32ae93',coral:'#ed765f',cyan:'#299fc4',gold:'#d3a646',lime:'#8da83b',magenta:'#be427d',orchid:'#8e68c4',ruby:'#bb3550',sky:'#5689bc',violet:'#6159ae',amber:'#dc8639',mint:'#59bfa7'};
const box = new THREE.BoxGeometry(1,1,1);
const cylinder = new THREE.CylinderGeometry(1,1,1,24);
const sphere = new THREE.SphereGeometry(1,32,20);
const sphereMicro = new THREE.SphereGeometry(1,12,8);
const sphereNear = new THREE.SphereGeometry(1,16,12);
const sphereLow = new THREE.SphereGeometry(1,24,16);
const sphereHigh = new THREE.SphereGeometry(1,48,32);
const sphereUltra = new THREE.SphereGeometry(1,64,40);
const crystalCore = new THREE.TorusKnotGeometry(.54,.095,56,6,2,3);
const rock = new THREE.IcosahedronGeometry(1,1);
const sharedGeometry = new Set([box,cylinder,sphere,sphereMicro,sphereNear,sphereLow,sphereHigh,sphereUltra,crystalCore,rock]);
const tmp = new THREE.Object3D();

export function world(arena,x,y,elevation=0) {return new THREE.Vector3((x-arena.width/2)*SCALE,elevation*SCALE,(y-arena.height/2)*SCALE);}
export function surfaceHeight(surface,x,y) {
  return surface.baseElevation+(x-surface.x)*(surface.slopeXPermille||0)/1000+(y-surface.y)*(surface.slopeYPermille||0)/1000;
}
export function supportHeight(arena,x,y) {
  const supports=(arena.surfaces||[]).filter(s=>s.active!==false&&x>=s.x&&x<=s.x+s.width&&y>=s.y&&y<=s.y+s.height);
  return supports.length?Math.max(...supports.map(s=>surfaceHeight(s,x,y))):0;
}
function random(seed) {let x=seed|0;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296;};}
function texture(canvas) {const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
function canvas(w,h) {const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')];}

export function makeEnvironment(renderer) {
  const w=512,h=256,data=new Float32Array(w*h*4),sun=new THREE.Vector3(-.45,.72,.43).normalize();
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const theta=x/w*Math.PI*2,phi=y/h*Math.PI;
    const d=new THREE.Vector3(Math.sin(phi)*Math.cos(theta),Math.cos(phi),Math.sin(phi)*Math.sin(theta));
    const upper=Math.max(0,d.y),lower=Math.max(0,-d.y),horizon=Math.exp(-Math.abs(d.y)*18);
    const glow=Math.pow(Math.max(0,d.dot(sun)),440)*5+Math.pow(Math.max(0,d.dot(sun)),2600)*45;
    const i=(y*w+x)*4;
    // Original HDR radiance: dark sea/stone below, cool sky, a warm horizon,
    // and narrow architectural highlights. The dark zones are essential to
    // seeing polished metal and the clear coat instead of a diffuse painted ball.
    data[i]=.035+upper*.24+lower*.018+horizon*.72+glow;
    data[i+1]=.060+upper*.39+lower*.035+horizon*.65+glow*.87;
    data[i+2]=.074+upper*.64+lower*.042+horizon*.49+glow*.70;
    const key=Math.abs(d.x+.43)<.038&&d.y>.12&&d.y<.86&&d.z>.12?5.8:0;
    const rim=Math.abs(d.z-.58)<.033&&d.y>.06&&d.y<.62&&d.x>-.5&&d.x<.6?2.7:0;
    data[i]+=key+rim*.79;data[i+1]+=key*.95+rim*.92;data[i+2]+=key*.82+rim;data[i+3]=1;
  }
  const hdr=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.FloatType);hdr.mapping=THREE.EquirectangularReflectionMapping;hdr.needsUpdate=true;
  const generator=new THREE.PMREMGenerator(renderer);const target=generator.fromEquirectangular(hdr);hdr.dispose();generator.dispose();return target;
}

function stoneTexture() {
  const[c,g]=canvas(512,512),rng=random(81733);
  // Fine expansion joints, not heavy black square outlines.
  g.fillStyle='#8a9692';g.fillRect(0,0,512,512);
  const face=g.createLinearGradient(0,0,512,512);face.addColorStop(0,'#d9dcd2');face.addColorStop(.54,'#cfd5cd');face.addColorStop(1,'#c2c9c1');
  g.fillStyle=face;g.fillRect(2,2,508,508);
  g.strokeStyle='rgba(247,244,222,.44)';g.lineWidth=1;g.strokeRect(3,3,506,506);
  for(let i=0;i<10000;i++){const v=140+rng()*78;g.fillStyle=`rgba(${v},${v},${v},.095)`;g.fillRect(31+rng()*450,31+rng()*450,.5+rng()*1.8,.5+rng()*1.8);}
  for(const x of [18,494])for(const y of [18,494]){g.fillStyle='#697b78';g.beginPath();g.arc(x,y,2.1,0,Math.PI*2);g.fill();}
  const t=texture(c);t.name='persistent-track-enamel';t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
}
function machineTexture(ramp=false){
  const[c,g]=canvas(512,512);g.fillStyle=ramp?'#546267':'#d07e40';g.fillRect(0,0,512,512);
  for(let y=0;y<512;y+=64){g.fillStyle=ramp?'#263c46':'#bd6d35';g.fillRect(0,y,512,ramp?6:2);g.fillStyle='rgba(237,225,184,.35)';g.fillRect(0,y+6,512,1);}
  if(ramp){
    g.strokeStyle='#e7c57e';g.lineWidth=18;g.lineJoin='miter';
    for(const y of [76,276]){g.beginPath();g.moveTo(100,y);g.lineTo(256,y+108);g.lineTo(412,y);g.stroke();}
    g.fillStyle='#a7b9b7';g.fillRect(7,0,5,512);g.fillRect(500,0,5,512);
  }else{
    g.fillStyle='#233e42';for(let x=-256;x<768;x+=180){g.beginPath();g.moveTo(x,0);g.lineTo(x+74,0);g.lineTo(x+330,512);g.lineTo(x+256,512);g.closePath();g.fill();}
  }
  const t=texture(c);t.name=ramp?'persistent-ramp-tread':'persistent-mechanism-stripes';t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
}
function waterNormal() {
  const size=128,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=Math.cos(x/size*Math.PI*12+y/size*Math.PI*4)*.27+Math.cos(x/size*Math.PI*26-y/size*Math.PI*10)*.1;
    const dy=Math.sin(y/size*Math.PI*14+x/size*Math.PI*4)*.18;
    const n=new THREE.Vector3(dx,dy,1).normalize(),i=(y*size+x)*4;
    data[i]=(n.x*.5+.5)*255;data[i+1]=(n.y*.5+.5)*255;data[i+2]=(n.z*.5+.5)*255;data[i+3]=255;
  }
  const t=new THREE.DataTexture(data,size,size);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(130,130);t.needsUpdate=true;return t;
}
function railTexture(){
  const [c,g]=canvas(512,256),rng=random(33421);
  const face=g.createLinearGradient(0,0,0,256);
  face.addColorStop(0,'#d6ddd1');face.addColorStop(.10,'#9eafa8');face.addColorStop(.18,'#d3d8cd');
  face.addColorStop(.67,'#aebdb3');face.addColorStop(1,'#7b918d');
  g.fillStyle=face;g.fillRect(0,0,512,256);
  g.fillStyle='#738983';g.fillRect(0,0,2,256);g.fillRect(510,0,2,256);
  g.strokeStyle='#859b94';g.lineWidth=2;g.strokeRect(13,25,486,206);
  g.fillStyle='#64817d';g.fillRect(14,192,484,22);
  g.fillStyle='#d7b66d';g.fillRect(14,187,484,4);
  for(const x of [27,485])for(const y of [40,222]){
    g.fillStyle='#637a73';g.beginPath();g.arc(x,y,4,0,Math.PI*2);g.fill();
    g.fillStyle='#dde2d6';g.fillRect(x-1,y-1,2,2);
  }
  for(let i=0;i<1200;i++){g.fillStyle='rgba(33,58,55,.07)';g.fillRect(rng()*512,rng()*256,1+rng()*2,1);}
  const t=texture(c);t.name='persistent-ceramic-rail';t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
}
function bumperCapTexture(launch=false){
  const [c,g]=canvas(256,256);
  g.fillStyle=launch?'#c9773c':'#b3a479';g.fillRect(0,0,256,256);
  const ring=(radius,color,width)=>{g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.arc(128,128,radius,0,Math.PI*2);g.stroke();};
  ring(111,'#243e42',12);ring(96,'#e5d8ac',3);ring(74,'#667e7d',4);
  g.fillStyle=launch?'#f3d7a0':'#e0e1d2';
  for(let i=0;i<6;i++){const a=i*Math.PI/3;g.save();g.translate(128+Math.cos(a)*91,128+Math.sin(a)*91);g.rotate(a);g.fillRect(-8,-2,16,4);g.restore();}
  if(launch){g.fillStyle='#263f43';for(const y of [105,131]){g.beginPath();g.moveTo(98,y+14);g.lineTo(128,y-12);g.lineTo(158,y+14);g.lineTo(128,y+4);g.closePath();g.fill();}}
  else {ring(28,'#334b4d',5);ring(10,'#536b68',4);}
  const t=texture(c);t.name=launch?'persistent-launch-cap':'persistent-deflection-cap';return t;
}

export function materials() {
  return {
    stone:new THREE.MeshStandardMaterial({color:0x547d88,map:stoneTexture(),roughness:.43,metalness:.24,vertexColors:true}),
    edge:new THREE.MeshStandardMaterial({color:0x779496,map:railTexture(),roughness:.55,metalness:.22,vertexColors:true}),
    bronze:new THREE.MeshStandardMaterial({color:0xb49358,roughness:.29,metalness:.8,vertexColors:true}),
    dark:new THREE.MeshStandardMaterial({color:0x132e35,roughness:.49,metalness:.24}),
    white:new THREE.MeshStandardMaterial({color:0xe0ded1,roughness:.42,metalness:.12}),
    paving:new THREE.MeshStandardMaterial({color:0xc8c6b0,roughness:.64,metalness:.08,vertexColors:true}),
    rubber:new THREE.MeshStandardMaterial({color:0x4b7976,roughness:.58,metalness:.10}),
    deflectionCap:new THREE.MeshStandardMaterial({color:0xffffff,map:bumperCapTexture(),roughness:.42,metalness:.30}),
    launchCap:new THREE.MeshStandardMaterial({color:0xffffff,map:bumperCapTexture(true),roughness:.40,metalness:.25}),
    sweeper:new THREE.MeshStandardMaterial({color:0xe1ac76,map:machineTexture(false),roughness:.5,metalness:.18}),
    inlay:new THREE.MeshStandardMaterial({color:0xdac89d,roughness:.7,metalness:.06,vertexColors:true}),
    ramp:new THREE.MeshStandardMaterial({color:0xffffff,map:machineTexture(true),roughness:.38,metalness:.48,vertexColors:true}),
    warning:new THREE.MeshStandardMaterial({color:0xffffff,map:machineTexture(false),roughness:.51,metalness:.08,vertexColors:true}),
    coral:new THREE.MeshStandardMaterial({color:0xd76e42,roughness:.34,metalness:.28}),
    foliage:new THREE.MeshStandardMaterial({color:0x46634e,roughness:.95}),
    cliff:new THREE.MeshStandardMaterial({color:0x8e9b86,roughness:1}),
    glow:new THREE.MeshStandardMaterial({color:0xf2ddaf,emissive:0xf2d49b,emissiveIntensity:.55,roughness:.3}),
    water:new THREE.MeshStandardMaterial({color:0x247e88,roughness:.25,metalness:.48,normalMap:waterNormal(),normalScale:new THREE.Vector2(.65,.65)}),
  };
}

class Batches {
  constructor(group,castShadow=true){this.group=group;this.castShadow=castShadow;this.batches=new Map();}
  add(geometry,material,pos,scale,rotation=[0,0,0],color=null){
    const key=geometry.uuid+material.uuid;let b=this.batches.get(key);if(!b){b={geometry,material,items:[]};this.batches.set(key,b);}
    tmp.position.set(...pos);tmp.scale.set(...scale);tmp.rotation.set(...rotation);tmp.updateMatrix();b.items.push({matrix:tmp.matrix.clone(),color});
  }
  finish(){for(const b of this.batches.values()){
    const mesh=new THREE.InstancedMesh(b.geometry,b.material,b.items.length);
    b.items.forEach((item,i)=>{mesh.setMatrixAt(i,item.matrix);if(item.color)mesh.setColorAt(i,new THREE.Color(item.color));});
    mesh.castShadow=this.castShadow;mesh.receiveShadow=true;mesh.computeBoundingSphere();mesh.frustumCulled=true;this.group.add(mesh);
  }}
}
function slab(arena,s,material,thickness=.38) {
  const {x,y,width:w,height:h}=s;
  const verts=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([px,py])=>world(arena,px,py,surfaceHeight(s,px,py)));
  const positions=[],indices=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
  for(const p of verts)positions.push(p.x,p.y,p.z);for(const p of verts)positions.push(p.x,p.y-thickness,p.z);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);
  // World anchored 2.4m modules remain continuous across published slabs and
  // cut-outs; a 560mm marble now has a readable scale against its racing surface.
  const u=x/2400,v=y/2400,du=w/2400,dv=h/2400;
  geo.setAttribute('uv',new THREE.Float32BufferAttribute([u,v,u+du,v,u+du,v+dv,u,v+dv,u,v,u+du,v,u+du,v+dv,u,v+dv],2));
  const flat=geo.toNonIndexed();geo.dispose();flat.computeVertexNormals();
  const uv=flat.attributes.uv;
  for(let i=12;i<indices.length;i++){
    const side=Math.floor((i-12)/6),corner=indices[i],point=verts[corner%4];
    // Side face coordinates repeat horizontally over 2.4m and vertically
    // over one panel height. Previously both endpoints used identical UVs.
    uv.setXY(i,(side%2===0?point.x:point.z)/2.4,corner<4?1:1-thickness/.9);
  }
  const colors=[];for(let i=0;i<flat.attributes.position.count;i++){const shade=i<6?1:i<12?.57:.88;colors.push(shade,shade,shade);}
  flat.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const mesh=new THREE.Mesh(flat,material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.surfaceId=s.id;return mesh;
}
function supportedSlab(arena,s,material) {
  const parts=window.MarbleArenaGeometry.surfaceLayout(arena,s).map(piece=>slab(arena,piece,material));
  const attributes={position:[],normal:[],uv:[],color:[]};
  for(const mesh of parts){for(const name of Object.keys(attributes))attributes[name].push(...mesh.geometry.attributes[name].array);mesh.geometry.dispose();}
  const geo=new THREE.BufferGeometry();for(const [name,values] of Object.entries(attributes))geo.setAttribute(name,new THREE.Float32BufferAttribute(values,name==='uv'?2:3));
  const mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.surfaceId=s.id;return mesh;
}
function tubeBetween(group,a,b,r,material){const delta=b.clone().sub(a);const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,delta.length(),12),material);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());m.castShadow=true;group.add(m);return m;}
function ringGeometry(radius=1,tube=.045,arc=Math.PI*2){return new THREE.TorusGeometry(radius,tube,8,64,arc);}
function sign(text,sub,color='#f0dfb6') {
  const[c,g]=canvas(1024,256);g.fillStyle='#203b40';g.fillRect(0,0,1024,256);g.fillStyle=color;g.fillRect(0,0,10,256);g.font='600 82px sans-serif';g.fillText(text,44,112);g.font='400 28px sans-serif';g.fillStyle='#a7c8c1';g.fillText(sub,46,177);
  return new THREE.MeshBasicMaterial({map:texture(c),side:THREE.DoubleSide});
}

function mergeStaticCourse(group,dynamic){
  const dynamicMeshes=new Set(dynamic.values()),bins=new Map();
  for(const mesh of [...group.children]){
    if(!mesh.isMesh||mesh.isInstancedMesh||mesh.userData.authoritativeSurface||dynamicMeshes.has(mesh))continue;
    let b=bins.get(mesh.material.uuid);if(!b){b={material:mesh.material,position:[],normal:[],uv:[],color:[]};bins.set(mesh.material.uuid,b);}
    mesh.updateMatrix();const normalMatrix=new THREE.Matrix3().getNormalMatrix(mesh.matrix),p=new THREE.Vector3(),n=new THREE.Vector3();
    const g=mesh.geometry,a=g.attributes,index=g.index,count=index?index.count:a.position.count;
    for(let k=0;k<count;k++){const i=index?index.getX(k):k;p.fromBufferAttribute(a.position,i).applyMatrix4(mesh.matrix);n.fromBufferAttribute(a.normal,i).applyNormalMatrix(normalMatrix);
      b.position.push(p.x,p.y,p.z);b.normal.push(n.x,n.y,n.z);b.uv.push(a.uv?.getX(i)||0,a.uv?.getY(i)||0);b.color.push(a.color?.getX(i)??1,a.color?.getY(i)??1,a.color?.getZ(i)??1);}
    group.remove(mesh);if(!sharedGeometry.has(g))g.dispose();
  }
  for(const b of bins.values()){const g=new THREE.BufferGeometry();for(const name of ['position','normal','uv','color'])g.setAttribute(name,new THREE.Float32BufferAttribute(b[name],name==='uv'?2:3));g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,b.material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.name='published-course-detail';group.add(mesh);}
}

function paintSurfaceRect(group,arena,s,rect,material){
  const pieces=window.MarbleArenaGeometry.surfaceLayout(arena,s);
  for(const piece of pieces){const x=Math.max(rect.x,piece.x),y=Math.max(rect.y,piece.y),w=Math.min(rect.x+rect.width,piece.x+piece.width)-x,h=Math.min(rect.y+rect.height,piece.y+piece.height)-y;
    if(w<=0||h<=0)continue;
    const paint={...s,x,y,width:w,height:h,baseElevation:surfaceHeight(s,x,y)+2};group.add(slab(arena,paint,material,.002));
  }
}

export function buildCourse(arena,m) {
  const group=new THREE.Group(),dynamic=new Map(),surfaces=new Map(),batch=new Batches(group);
  const published=arena.surfaces?.length?arena.surfaces:null;
  const tiles=published||window.MarbleArenaGeometry.deckLayout(arena).tiles.map((t,i)=>({...t,id:`legacy-${i}`,baseElevation:0,slopeXPermille:0,slopeYPermille:0}));
  const floor=m.stone.clone();floor.userData.ownedByCourse=true;
  const stage=Math.max(0,Math.min(4,arena.roundIndex??Number(String(arena.id).split('-')[1])??0));
  // Readable event-specific substrate on the unchanged authoritative topology.
  floor.color.setHex(arena.course?.mode==='survival'?0x4e8a91:[0x9caeb1,0x7b8986,0x4e8a91,0xc0beb1,0x576c81][stage]||0x9caeb1);
  floor.roughness=stage===1?.55:stage===4?.48:.68;floor.metalness=stage===1?.22:.06;
  for(const s of tiles){const surfaceMaterial=s.deactivatesAtRoundTick!==undefined?floor.clone():floor;
    surfaceMaterial.userData.ownedByCourse=true;
    const mesh=published?supportedSlab(arena,s,surfaceMaterial):slab(arena,s,surfaceMaterial);mesh.visible=s.active!==false;mesh.userData.authoritativeSurface=true;group.add(mesh);surfaces.set(s.id,mesh);
    // Shoulder paint is flush and clipped against the exact solid topology.
    // Disappearing survival tiles use their own material; no decoration remains
    // suspended after a support has gone.
    if(arena.course?.mode!=='survival'){
      paintSurfaceRect(group,arena,s,{x:180,y:0,width:430,height:arena.height},m.paving);
      paintSurfaceRect(group,arena,s,{x:arena.width-610,y:0,width:430,height:arena.height},m.paving);
      for(const x of [660,arena.width-750])paintSurfaceRect(group,arena,s,{x,y:0,width:90,height:arena.height},m.inlay);
      for(const hole of arena.hazards||[])if(hole.kind==='pit'){
        for(const r of [{x:hole.x-130,y:hole.y-130,width:hole.width+260,height:130},
          {x:hole.x-130,y:hole.y+hole.height,width:hole.width+260,height:130},
          {x:hole.x-130,y:hole.y,width:130,height:hole.height},{x:hole.x+hole.width,y:hole.y,width:130,height:hole.height}])paintSurfaceRect(group,arena,s,r,m.warning);
      }
    }
  }
  for(const ramp of arena.ramps||[]){
    const length=ramp.axis==='x'?ramp.width:ramp.height;
    const slope=(ramp.endElevation-ramp.startElevation)*1000/length;
    const s={...ramp,baseElevation:ramp.startElevation,slopeXPermille:ramp.axis==='x'?slope:0,slopeYPermille:ramp.axis==='y'?slope:0};
    // The authority publishes a support plane with lower-floor clearance.
    // A 12mm visual plate preserves that space; there is no invented solid wedge.
    group.add(slab(arena,s,m.ramp,.012));
    const lip={...s,height:ramp.axis==='y'?90:s.height,width:ramp.axis==='x'?90:s.width,baseElevation:s.baseElevation+2};
    group.add(slab(arena,lip,m.bronze,.002));
  }
  for(const o of arena.obstacles||[]){
    if(o.slopeYPermille){
      const top={...o,baseElevation:(o.baseElevation??0)+(o.collisionHeight??900),slopeXPermille:0};
      group.add(slab(arena,top,m.edge,(o.collisionHeight??900)*SCALE));
      const trim={...top,baseElevation:top.baseElevation};group.add(slab(arena,trim,m.bronze,.025));
      continue;
    }
    const h=(o.collisionHeight??900)*SCALE,pos=world(arena,o.x+o.width/2,o.y+o.height/2,(o.baseElevation??supportHeight(arena,o.x,o.y))+h/SCALE/2);
    batch.add(box,m.edge,pos.toArray(),[o.width*SCALE,h,o.height*SCALE]);
    batch.add(box,m.bronze,[pos.x,pos.y+h*.5-.013,pos.z],[o.width*SCALE,.025,o.height*SCALE]);
    // Decorative caps are contained inside the actual collider bounds.
  }
  for(const b of arena.bumpers||[]){
    const h=(b.collisionHeight??750)*SCALE,p=world(arena,b.x,b.y,b.baseElevation??supportHeight(arena,b.x,b.y));
    batch.add(cylinder,m.rubber,[p.x,p.y+h/2,p.z],[b.radius*SCALE,h,b.radius*SCALE]);
    batch.add(cylinder,b.launchSpeed?m.launchCap:m.deflectionCap,[p.x,p.y+h-.013,p.z],[b.radius*SCALE,.025,b.radius*SCALE]);
  }
  for(const s of arena.sweepers||[]){
    const h=(s.collisionHeight??800)*SCALE,mesh=new THREE.Mesh(box,m.sweeper);mesh.scale.set(s.width*SCALE,h,s.height*SCALE);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);dynamic.set(s.id,mesh);
  }
  for(const r of arena.rotors||[]){
    const assembly=new THREE.Group();const mesh=new THREE.Mesh(cylinder,m.coral);mesh.castShadow=true;mesh.name='capsule-bar';assembly.add(mesh);
    for(const name of ['cap-a','cap-b']){const cap=new THREE.Mesh(sphere,m.coral);cap.name=name;cap.castShadow=true;assembly.add(cap);}
    group.add(assembly);dynamic.set(r.id,assembly);
    // No fake solid pivot: the published collider is the exact capsule above.
    const p=world(arena,r.x,r.y,supportHeight(arena,r.x,r.y)+2);batch.add(cylinder,m.bronze,p.toArray(),[.48,.003,.48]);
  }
  // The official finish is a floor marking, not a collider or a wall.
  if(arena.course?.mode!=='survival'){
    const y=arena.finishY;
    const squares=Math.max(10,Math.round(arena.width/700)),size=arena.width/squares;
    for(const s of tiles)for(let i=0;i<squares;i++)for(let row=0;row<2;row++){
      // Start each checker at the actual published finish plane. Every painted
      // cell follows the local banking and stops at open topology.
      paintSurfaceRect(group,arena,s,{x:i*size,y:y-340+row*340,width:size,height:340},(i+row)%2?m.dark:m.white);
    }
  }
  batch.finish();mergeStaticCourse(group,dynamic);return{group,dynamic,surfaces};
}

const DESIGN_NAMES=['Tidal spiral','Twin rally bands','Scalloped enamel','Orbital belt','Copper lattice','Split pearl','Five-ribbon swirl','Star compass'];
const FINISH_NAMES=['Glazed enamel','Brushed alloy','Pearl ceramic','Polished lacquer'];
// Surface families have distinct substrates and coatings. In particular a
// brushed conductor must not receive the same perfectly polished clear coat as
// lacquer: that coating erased the visible finish difference in candidate04.
const MARBLE_FINISHES=Object.freeze([
  Object.freeze({metal:.025,rough:.245,coat:.82,coatRough:.075,grain:.035,anisotropy:0,iridescence:0}),
  Object.freeze({metal:.93,rough:.355,coat:0,coatRough:.28,grain:.16,anisotropy:.58,iridescence:0}),
  Object.freeze({metal:.015,rough:.335,coat:.18,coatRough:.21,grain:.075,anisotropy:0,iridescence:.18}),
  Object.freeze({metal:.015,rough:.16,coat:1,coatRough:.035,grain:.025,anisotropy:0,iridescence:0}),
]);
/** Deterministic visible identity; the same palette does not repeat its design
 * after 12 racers. The 8-motif cycle is offset on every 12-racer palette block. */
export function marbleDesign(marble){
  const id=Math.max(0,Math.floor(marble.id??0)),block=Math.floor(id/12),motif=(id%12+block*3)%8;
  const finish=block%4,accent=['#d7bd76','#e5e6d5','#bf7953','#8ac2b6','#c4b9d4','#dbc6a4'][(block+Math.floor(id/4))%6];
  return {motif,finish,base:COLORS[marble.palette]||'#519c9c',accent,patternName:DESIGN_NAMES[motif],finishName:FINISH_NAMES[finish],
    crystal:id%8===7,signature:`${marble.palette}:${motif}:${finish}:${accent}`};
}

function marbleMaps(marble){
  const[c,g]=canvas(512,256),[packed,pg]=canvas(512,256),design=marbleDesign(marble),rng=random(marble.id*1973+233);
  const base=design.base,ivory='#e5e6d8',ink='#102e3a',gold=design.accent;
  const finish=MARBLE_FINISHES[design.finish],finishMetal=finish.metal,finishRough=finish.rough;
  const property=(metal,rough,height=.50)=>`rgb(${Math.round(height*255)},${Math.round(rough*255)},${Math.round(metal*255)})`;
  g.fillStyle=base;g.fillRect(0,0,512,256);pg.fillStyle=property(finishMetal,finishRough);pg.fillRect(0,0,512,256);
  const substrate=(color,metal,rough)=>{
    if(color===ivory)return design.finish===1?[.92,.34]:[.015,Math.max(.22,finishRough)];
    if(color===ink)return design.finish===1?[.88,.38]:[.025,Math.max(.22,finishRough)];
    return [metal,rough];
  };
  const fill=(path,color,metal=finishMetal,rough=finishRough,height=.5)=>{[metal,rough]=substrate(color,metal,rough);for(const [ctx,style] of [[g,color],[pg,property(metal,rough,height)]]){ctx.beginPath();path(ctx);ctx.fillStyle=style;ctx.fill();}};
  const stroke=(path,width,color,metal=finishMetal,rough=finishRough,height=.5)=>{[metal,rough]=substrate(color,metal,rough);for(const [ctx,style] of [[g,color],[pg,property(metal,rough,height)]]){ctx.beginPath();path(ctx);ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle=style;ctx.stroke();}};
  const rect=(x,y,w,h,color,metal=finishMetal,rough=finishRough)=>fill(ctx=>ctx.rect(x,y,w,h),color,metal,rough);
  const wave=(offset,amplitude=23,cycles=2)=>ctx=>{for(let x=-20;x<=532;x+=3){const y=offset+Math.sin(x/512*Math.PI*2*cycles+.4)*amplitude;x===-20?ctx.moveTo(x,y):ctx.lineTo(x,y);}};
  if(design.motif===0){
    // Three broad spiral channels, visibly inset metal edges, and enamel fields.
    for(const y of [-30,60,150,240]){const p=wave(y,25,2);stroke(p,27,ink,.55,.2,.46);stroke(p,22,gold,.9,.20,.48);stroke(p,14,ivory,.04,.20,.51);}
  }else if(design.motif===1){
    rect(0,0,512,256,ivory,.06,.22);
    for(const y of [70,172]){const p=wave(y,18,1);stroke(p,66,ink,.75,.20,.46);stroke(p,59,gold,.92,.20,.48);stroke(p,49,base,finishMetal,finishRough,.51);}
  }else if(design.motif===2){
    rect(0,0,512,256,ink,.58,.25);
    for(let row=-1;row<4;row++)for(let col=-1;col<7;col++){
      const x=col*86+(row%2)*43,y=row*90;
      const p=ctx=>{ctx.moveTo(x-37,y+25);ctx.quadraticCurveTo(x,y-42,x+37,y+25);ctx.lineTo(x+30,y+68);ctx.quadraticCurveTo(x,y+48,x-30,y+68);ctx.closePath();};
      fill(p,col%3===0?ivory:base,finishMetal,finishRough,.51);stroke(p,3.5,gold,.91,.19,.48);
    }
  }else if(design.motif===3){
    rect(0,0,512,62,ivory,.05,.22);rect(0,194,512,62,ivory,.05,.22);
    rect(0,68,512,120,ink,.66,.23);rect(0,68,512,4,gold,.91,.2);rect(0,184,512,4,gold,.91,.2);
    for(let x=-64;x<600;x+=128){const p=ctx=>{ctx.moveTo(x,81);ctx.lineTo(x+45,128);ctx.lineTo(x,175);ctx.lineTo(x-45,128);ctx.closePath();};fill(p,base,finishMetal,finishRough);stroke(p,5,gold,.92,.2,.47);}
  }else if(design.motif===4){
    rect(0,0,512,256,gold,.93,.21);
    for(let row=-1;row<5;row++)for(let col=-1;col<8;col++){
      const x=col*76+(row%2)*38,y=row*64;
      const p=ctx=>{for(let i=0;i<6;i++){const a=i*Math.PI/3,px=x+Math.cos(a)*35,py=y+Math.sin(a)*35;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();};
      fill(p,(row+col)%4===0?ink:base,(row+col)%4===0?.58:finishMetal,finishRough,.51);stroke(p,2,'#193b43',.5,.25,.47);
    }
  }else if(design.motif===5){
    const split=ctx=>{ctx.moveTo(-5,-5);ctx.lineTo(517,-5);for(let x=517;x>=-5;x-=3)ctx.lineTo(x,128+Math.sin(x/512*Math.PI*2)*57);ctx.closePath();};
    fill(split,ivory,.03,.18,.51);
    const p=ctx=>{for(let x=-5;x<518;x+=3){const y=128+Math.sin(x/512*Math.PI*2)*57;x===-5?ctx.moveTo(x,y):ctx.lineTo(x,y);}};
    stroke(p,16,ink,.55,.22,.46);stroke(p,8,gold,.91,.19,.48);
    for(const y of [28,228])stroke(wave(y,7,2),3,gold,.91,.20);
  }else if(design.motif===6){
    rect(0,0,512,256,ink,.69,.20);
    for(let k=-2;k<8;k++){
      const p=ctx=>{for(let y=-10;y<=266;y+=3){const x=k*103+Math.sin(y/256*Math.PI*2+.3)*34+y*.32;y===-10?ctx.moveTo(x,y):ctx.lineTo(x,y);}};
      stroke(p,61,gold,.93,.19,.47);stroke(p,53,k%2?base:ivory,k%2?finishMetal:.05,k%2?finishRough:.2,.51);
    }
  }else{
    rect(0,0,512,256,ink,.72,.16);
    for(let y=-40;y<320;y+=128)for(let x=-64;x<600;x+=128){
      const p=ctx=>{for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?18:52,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();};
      fill(p,base,finishMetal,finishRough,.52);stroke(p,5,gold,.94,.18,.47);
      fill(ctx=>ctx.arc(x,y,8,0,Math.PI*2),ivory,.06,.16,.52);
    }
  }
  // Fine finish grain is subordinate to the large identifying motif.
  for(let i=0;i<1800;i++){g.fillStyle=`rgba(230,241,234,${.02+rng()*.025})`;g.fillRect(rng()*512,rng()*256,.6,.6);}
  const wins=marble.career?.championships||0;
  for(const x of [128,384]){
    fill(ctx=>ctx.ellipse(x,128,28,27,0,0,Math.PI*2),ink,.68,.22,.45);
    fill(ctx=>ctx.ellipse(x,128,26,25,0,0,Math.PI*2),gold,.95,.18,.48);
    fill(ctx=>ctx.ellipse(x,128,23,22,0,0,Math.PI*2),ivory,.04,.18,.52);
    g.fillStyle='#15313c';g.font='700 29px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(String(marble.number??marble.id+1),x,129);
    if(wins){const star=ctx=>{for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?4:10,px=x+Math.cos(a)*r,py=88+Math.sin(a)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();};fill(star,'#e2c275',.95,.18,.53);}
  }
  // Detail lives in the linear property map, not painted white highlights.
  // Overlay's neutral red/blue preserve the height/metal channels while fine
  // green variation breaks up roughness. The alloy grain follows its tangent.
  pg.save();pg.globalCompositeOperation='overlay';
  if(design.finish===1){
    for(let y=0;y<256;y++){
      pg.fillStyle=`rgba(128,${Math.round(68+rng()*120)},128,${finish.grain})`;
      pg.fillRect(0,y,512,.55);
    }
  }else{
    for(let i=0;i<1600;i++){
      pg.fillStyle=`rgba(128,${Math.round(64+rng()*128)},128,${finish.grain})`;
      pg.fillRect(rng()*512,rng()*256,.7,.7);
    }
  }
  pg.restore();
  const map=texture(c),properties=texture(packed);properties.colorSpace=THREE.NoColorSpace;
  map.wrapS=properties.wrapS=THREE.RepeatWrapping;
  map.name=`racer-${marble.id}-${design.patternName}`;properties.name=`racer-${marble.id}-surface-properties`;
  return {map,properties,design};
}

export function configureMarbleQuality(group,quality='balanced',options={}){
  const body=group.userData.body;if(!body)return;
  const hardware=options.software===false,high=quality==='high'||quality==='ultra',design=group.userData.design;
  const key=`${quality}:${hardware}`;if(group.userData.qualityKey===key)return;
  body.geometry=quality==='low'?sphereLow:high&&hardware?(quality==='ultra'?sphereUltra:sphereHigh):sphere;
  group.userData.fullGeometry=body.geometry;
  group.userData.silhouetteTier='full';
  const m=body.material,glass=Boolean(design.crystal&&high&&hardware),finish=MARBLE_FINISHES[design.finish];
  m.clearcoat=glass?1:finish.coat*(quality==='low'?.55:1);m.clearcoatRoughness=glass?.035:finish.coatRough;
  m.anisotropy=hardware&&quality!=='low'&&!glass?finish.anisotropy:0;m.anisotropyRotation=0;
  m.iridescence=high&&hardware&&!glass?finish.iridescence:0;m.iridescenceIOR=1.32;m.iridescenceThicknessRange=[180,320];
  // A transmitting shell is a dielectric even when its opaque quality fallback
  // uses an alloy identity. Restore map multipliers when leaving glass mode.
  m.metalness=glass?0:1;m.roughness=glass?.32:1;
  m.transmission=glass?.56:0;m.thickness=glass?.65:0;m.ior=1.46;
  m.attenuationColor.set(design.base).lerp(new THREE.Color(0xffffff),.66);m.attenuationDistance=1.4;
  m.bumpMap=high&&hardware?group.userData.properties:null;m.bumpScale=.004;
  m.envMapIntensity=high?1.65:1.45;m.needsUpdate=true;
  let core=group.userData.core;
  if(glass&&!core){core=new THREE.Mesh(crystalCore,new THREE.MeshStandardMaterial({color:design.accent,metalness:.26,roughness:.19}));core.material.userData.ownedByMarble=true;core.rotation.set(.6,.3,.4);core.name='subsurface-ribbon';group.add(core);group.userData.core=core;}
  if(core)core.visible=glass;
  group.userData.qualityKey=key;group.userData.quality=quality;group.userData.software=!hardware;group.userData.glassActive=glass;
}

export function sphereDetailTier(diameter,prior='full',hero=false){
 if(hero||!Number.isFinite(diameter)||diameter<0)return 'full';
 if(prior==='micro'&&diameter<=19)return 'micro';
 if(diameter<15)return 'micro';
 if(prior==='near'&&diameter<=32)return 'near';
 if(diameter<26)return 'near';
 return 'full';
}
export function setProjectedMarbleDetail(group,diameter,hero=false){
 const body=group.userData.body;
 if(!body||!group.userData.fullGeometry)return 'full';
 const tier=sphereDetailTier(diameter,group.userData.silhouetteTier,hero||group.userData.glassActive);
 body.geometry=tier==='micro'?sphereMicro:tier==='near'?sphereNear:group.userData.fullGeometry;
 group.userData.silhouetteTier=tier;return tier;
}

export function makeMarble(marble,quality='balanced',options={}) {
  const group=new THREE.Group(),maps=marbleMaps(marble);
  const material=new THREE.MeshPhysicalMaterial({map:maps.map,roughnessMap:maps.properties,metalnessMap:maps.properties,
    color:0xffffff,roughness:1,metalness:1,clearcoat:1,clearcoatRoughness:.035,envMapIntensity:1.45});
  material.userData.ownedByMarble=true;
  const mesh=new THREE.Mesh(sphere,material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.name='rolling-body';group.add(mesh);
  group.scale.setScalar((marble.radius??280)*SCALE);
  group.userData={id:marble.id,previous:null,angularVelocity:new THREE.Vector3(),body:mesh,design:maps.design,properties:maps.properties,
    appearanceKey:`${marble.id}:${marble.palette}:${marble.number}:${marble.career?.championships||0}`};
  configureMarbleQuality(group,quality,options);return group;
}
export function refreshMarbleAppearance(group,marble){
  const key=`${marble.id}:${marble.palette}:${marble.number}:${marble.career?.championships||0}`;
  if(key===group.userData.appearanceKey)return;
  const maps=marbleMaps(marble),material=group.userData.body.material;
  material.map.dispose();group.userData.properties.dispose();material.map=maps.map;material.roughnessMap=material.metalnessMap=maps.properties;
  group.userData.properties=maps.properties;group.userData.design=maps.design;group.userData.appearanceKey=key;
  group.userData.qualityKey='';configureMarbleQuality(group,group.userData.quality,{software:group.userData.software});
}
/** Tier-specific static-world shading; does not change geometry or authority.
 * Hardware balanced/high/ultra retain the authored PBR materials. Low uses a
 * diffuse lit shader; software balanced uses a cheaper specular shader on venue.
 * Both use the actual lights, vertex colors and authored color textures.
 */
export function createWorldLighting(group){
 const originals=new Map(),variants=new Map();let mode='pbr';
 group.traverse(mesh=>{if(mesh.isMesh&&mesh.material?.isMeshStandardMaterial&&!Array.isArray(mesh.material))originals.set(mesh,mesh.material);});
 function apply(next){
  if(next===mode)return;
  if(!['pbr','diffuse','specular'].includes(next))throw new RangeError('world shading tier');
  for(const [mesh,source] of originals){
   if(next==='pbr'){mesh.material=source;continue;}
   const key=source.uuid+':'+next;
   if(!variants.has(key)){
    const common={color:source.color.clone(),map:source.map,vertexColors:source.vertexColors,side:source.side,fog:source.fog,emissive:source.emissive.clone(),emissiveIntensity:source.emissiveIntensity};
    const variant=next==='diffuse'?new THREE.MeshLambertMaterial(common):new THREE.MeshPhongMaterial({...common,shininess:Math.max(4,Math.round(64*(1-source.roughness))),specular:new THREE.Color(0xffffff).lerp(source.color,source.metalness).multiplyScalar(.14+.38*source.metalness)});
    variant.name=source.name+'-'+next;variants.set(key,variant);
   }
   mesh.material=variants.get(key);
  }
  mode=next;
 }
 return {apply,get mode(){return mode;},dispose(){apply('pbr');for(const m of variants.values())m.dispose();variants.clear();originals.clear();}};
}

export function disposeGroup(group) {
  const geometry=new Set(),material=new Set(),textures=new Set();group.traverse(o=>{
    if(o.isInstancedMesh)o.dispose();
    if(o.geometry&&!sharedGeometry.has(o.geometry))geometry.add(o.geometry);
    for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)material.add(m);
  });
  for(const g of geometry)g.dispose();
  // Materials shared by course and venue are owned by the renderer and disposed there.
  for(const m of material)for(const key of ['map','roughnessMap','metalnessMap','bumpMap','normalMap'])if(m[key]?.isTexture)textures.add(m[key]);
  for(const t of textures)if(!t.name?.startsWith('persistent'))t.dispose();
  for(const m of material)if(m.userData.ownedByCourse||m.userData.ownedByMarble||(m.map?.isCanvasTexture&&!m.map.name?.startsWith('persistent')))m.dispose();
}
