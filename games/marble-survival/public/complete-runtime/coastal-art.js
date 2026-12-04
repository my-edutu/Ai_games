/** Original procedural art. The authoritative surfaces and contacts define all play geometry. */
import * as THREE from '/vendor/three.module.js';

export const SCALE = .001;
export const COLORS = {aurora:'#32ae93',coral:'#ed765f',cyan:'#299fc4',gold:'#d3a646',lime:'#8da83b',magenta:'#be427d',orchid:'#8e68c4',ruby:'#bb3550',sky:'#5689bc',violet:'#6159ae',amber:'#dc8639',mint:'#59bfa7'};
const box = new THREE.BoxGeometry(1,1,1);
const cylinder = new THREE.CylinderGeometry(1,1,1,24);
const sphere = new THREE.SphereGeometry(1,40,28);
const rock = new THREE.IcosahedronGeometry(1,1);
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
    const upper=Math.max(0,d.y),lower=Math.max(0,-d.y),horizon=Math.exp(-Math.abs(d.y)*8);
    const glow=Math.pow(Math.max(0,d.dot(sun)),160)*8+Math.pow(Math.max(0,d.dot(sun)),1600)*28;
    const i=(y*w+x)*4;
    data[i]=.3+upper*.24+lower*.19+horizon*.55+glow;
    data[i+1]=.43+upper*.39+lower*.08+horizon*.50+glow*.82;
    data[i+2]=.48+upper*.57+lower*.03+horizon*.36+glow*.59;
    // The bronze venue's long bright canopy reflections define a polished sphere.
    const strip=Math.abs(d.z+.28)<.065&&d.y>.1&&d.y<.62?2.2:0;
    data[i]+=strip;data[i+1]+=strip*.95;data[i+2]+=strip*.83;data[i+3]=1;
  }
  const hdr=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.FloatType);hdr.mapping=THREE.EquirectangularReflectionMapping;hdr.needsUpdate=true;
  const generator=new THREE.PMREMGenerator(renderer);const target=generator.fromEquirectangular(hdr);hdr.dispose();generator.dispose();return target;
}

function stoneTexture() {
  const[c,g]=canvas(512,512),rng=random(81733);g.fillStyle='#d9d2bd';g.fillRect(0,0,512,512);
  for(let i=0;i<28000;i++){const shade=Math.round(162+rng()*64);g.fillStyle=`rgba(${shade},${shade-4},${shade-11},.14)`;g.fillRect(rng()*512,rng()*512,1+rng()*3,.5+rng());}
  g.strokeStyle='rgba(83,90,80,.15)';g.lineWidth=1;g.strokeRect(1,1,510,510);
  const t=texture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1,1);return t;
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
export function materials() {
  return {
    stone:new THREE.MeshStandardMaterial({color:0xf0e6cc,map:stoneTexture(),roughness:.76,metalness:.04}),
    edge:new THREE.MeshStandardMaterial({color:0x264f55,roughness:.38,metalness:.5}),
    bronze:new THREE.MeshStandardMaterial({color:0xb59357,roughness:.27,metalness:.78}),
    dark:new THREE.MeshStandardMaterial({color:0x192e35,roughness:.47,metalness:.44}),
    white:new THREE.MeshStandardMaterial({color:0xf4edd7,roughness:.32,metalness:.17}),
    rubber:new THREE.MeshStandardMaterial({color:0x377a79,roughness:.63,metalness:.06}),
    coral:new THREE.MeshStandardMaterial({color:0xc96548,roughness:.48,metalness:.2}),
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
    mesh.castShadow=this.castShadow;mesh.receiveShadow=true;mesh.frustumCulled=false;this.group.add(mesh);
  }}
}
function slab(arena,s,material,thickness=.38) {
  const {x,y,width:w,height:h}=s;
  const verts=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([px,py])=>world(arena,px,py,surfaceHeight(s,px,py)));
  const positions=[],indices=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
  for(const p of verts)positions.push(p.x,p.y,p.z);for(const p of verts)positions.push(p.x,p.y-thickness,p.z);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);
  geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,w/3000,0,w/3000,h/3000,0,h/3000,0,0,1,0,1,1,0,1],2));geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.surfaceId=s.id;return mesh;
}
function supportedSlab(arena,s,material) {
  const parts=window.MarbleArenaGeometry.surfaceLayout(arena,s).map(piece=>slab(arena,piece,material));
  const attributes={position:[],normal:[],uv:[]};
  for(const mesh of parts){const unindexed=mesh.geometry.toNonIndexed();for(const name of Object.keys(attributes))attributes[name].push(...unindexed.attributes[name].array);mesh.geometry.dispose();unindexed.dispose();}
  const geo=new THREE.BufferGeometry();for(const [name,values] of Object.entries(attributes))geo.setAttribute(name,new THREE.Float32BufferAttribute(values,name==='uv'?2:3));
  const mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.surfaceId=s.id;return mesh;
}
function tubeBetween(group,a,b,r,material){const delta=b.clone().sub(a);const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,delta.length(),12),material);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());m.castShadow=true;group.add(m);return m;}
function ringGeometry(radius=1,tube=.045,arc=Math.PI*2){return new THREE.TorusGeometry(radius,tube,8,64,arc);}
function sign(text,sub,color='#f0dfb6') {
  const[c,g]=canvas(1024,256);g.fillStyle='#203b40';g.fillRect(0,0,1024,256);g.fillStyle=color;g.fillRect(0,0,10,256);g.font='600 82px sans-serif';g.fillText(text,44,112);g.font='400 28px sans-serif';g.fillStyle='#a7c8c1';g.fillText(sub,46,177);
  return new THREE.MeshBasicMaterial({map:texture(c),side:THREE.DoubleSide});
}

export function buildVenue(arena,m) {
  const group=new THREE.Group(),batch=new Batches(group,false),w=arena.width*SCALE,d=arena.height*SCALE;
  const race=arena.course?.mode!=='survival';const centerHeight=supportHeight(arena,arena.width/2,arena.height/2)*SCALE;
  const waterY=-10;
  // Quiet sea and distant land provide scale beyond the engineered course.
  batch.add(box,m.water,[0,waterY,-20],[420,.15,420]);
  const rng=random(4814+arena.archetype.length);
  for(let i=0;i<30;i++){
    const side=i%2?-1:1,x=side*(w*.65+35+rng()*65),z=(rng()-.5)*(d+160),height=5+rng()*17;
    batch.add(rock,m.cliff,[x,waterY+height*.25,z],[8+rng()*12,height,8+rng()*14],[rng()*.3,rng()*6,rng()*.3]);
  }
  // Terrace architecture is placed outside the collision volume and below the sight line.
  const segments=Math.max(3,Math.min(10,Math.ceil(d/14)));
  for(let j=0;j<=segments;j++){
    const py=arena.height*j/segments,h=supportHeight(arena,arena.width/2,py)*SCALE,z=(py-arena.height/2)*SCALE;
    for(const side of [-1,1]){
      const x=side*(w/2+2.0);
      batch.add(box,m.stone,[x,h-1.1,z],[2.7,.45,6.5]);
      batch.add(cylinder,m.stone,[x,(h+waterY)*.5,z],[.48,h-waterY, .48]);
      batch.add(box,m.bronze,[x,h-.85,z],[2.9,.09,6.7]);
      batch.add(cylinder,m.dark,[x,h-1.8,z],[.74,.13,.74]);
      // Tall narrow cypress shapes, deliberate sparse gardens.
      for(let k=0;k<2;k++){
        const tx=x+side*.7,tz=z-1.8+k*3.6;
        batch.add(cylinder,m.bronze,[tx,h-.1,tz],[.07,1.4,.07]);
        batch.add(sphere,m.foliage,[tx,h+1.35,tz],[.44,1.3,.44]);
      }
      // Tapered masonry buttress repeats an architectural rhythm, not course obstacles.
      batch.add(box,m.edge,[side*(w/2+.2),h-2,z],[.34,3.3,2.2],[0,0,side*.12]);
    }
  }
  // Recognizable observatory pavilion, offset beyond finish, never in the action sightline.
  const finishZ=-d/2-10,finishH=supportHeight(arena,arena.width/2,0)*SCALE;
  batch.add(cylinder,m.stone,[0,finishH-1.5,finishZ],[7,.9,7]);
  batch.add(cylinder,m.bronze,[0,finishH-.98,finishZ],[7.1,.12,7.1]);
  batch.add(cylinder,m.edge,[0,finishH-2.4,finishZ],[5.5,1.3,5.5]);
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6,x=Math.sin(angle)*6,z=finishZ+Math.cos(angle)*6;
    batch.add(cylinder,m.stone,[x,finishH+1.8,z],[.18,5.8,.18]);
  }
  const dome=new THREE.Mesh(new THREE.SphereGeometry(6.5,32,12,0,Math.PI*2,0,Math.PI/2),m.bronze);dome.position.set(0,finishH+4.5,finishZ);group.add(dome);
  const archGeo=ringGeometry(1,.027,Math.PI);
  for(let i=0;i<3;i++)batch.add(archGeo,m.stone,[0,finishH+4.1+i*.08,finishZ],[6.8,4.3,1],[Math.PI/2,0,i*Math.PI/3]);
  if(!race){
    // Amphitheatre tiers read as a venue; none is a false playable platform.
    for(let t=0;t<4;t++)for(const side of [-1,1])batch.add(box,m.stone,[side*(w/2+4+t*1.2),centerHeight-.2+t*.55,0],[.9,.4,d*.85]);
  }
  batch.finish();
  const banner=new THREE.Mesh(new THREE.PlaneGeometry(7,1.75),sign('MARBLE SURVIVAL','THE COASTAL CHAMPIONSHIP'));
  banner.position.set(-w/2-4,centerHeight+1,-d*.15);banner.rotation.y=.4;group.add(banner);
  group.userData.waterY=waterY;return group;
}

export function buildCourse(arena,m) {
  const group=new THREE.Group(),dynamic=new Map(),surfaces=new Map(),batch=new Batches(group);
  const published=arena.surfaces?.length?arena.surfaces:null;
  const tiles=published||window.MarbleArenaGeometry.deckLayout(arena).tiles.map((t,i)=>({...t,id:`legacy-${i}`,baseElevation:0,slopeXPermille:0,slopeYPermille:0}));
  for(const s of tiles){const surfaceMaterial=s.deactivatesAtRoundTick!==undefined?m.stone.clone():m.stone;
    if(surfaceMaterial!==m.stone)surfaceMaterial.userData.ownedByCourse=true;
    const mesh=published?supportedSlab(arena,s,surfaceMaterial):slab(arena,s,surfaceMaterial);mesh.visible=s.active!==false;group.add(mesh);surfaces.set(s.id,mesh);
    // Fine border inlay follows the same slope. No rail is drawn on an open edge.
    const bounds=[[s.x,s.y,s.x,s.y+s.height],[s.x+s.width,s.y,s.x+s.width,s.y+s.height]];
    for(const [x1,y1,x2,y2] of bounds){const a=world(arena,x1,y1,surfaceHeight(s,x1,y1)+9),b=world(arena,x2,y2,surfaceHeight(s,x2,y2)+9);const inlay=tubeBetween(group,a,b,.025,m.bronze);inlay.userData.surfaceId=s.id;}
  }
  for(const ramp of arena.ramps||[]){
    const length=ramp.axis==='x'?ramp.width:ramp.height;
    const slope=(ramp.endElevation-ramp.startElevation)*1000/length;
    const s={...ramp,baseElevation:ramp.startElevation,slopeXPermille:ramp.axis==='x'?slope:0,slopeYPermille:ramp.axis==='y'?slope:0};
    group.add(slab(arena,s,m.rubber,.22));
    const a=world(arena,ramp.x,ramp.y,ramp.startElevation+12),b=world(arena,ramp.x+ramp.width,ramp.y,ramp.startElevation+12);
    tubeBetween(group,a,b,.035,m.bronze);
  }
  for(const o of arena.obstacles||[]){
    if(o.slopeYPermille){
      const top={...o,baseElevation:(o.baseElevation??0)+(o.collisionHeight??900),slopeXPermille:0};
      group.add(slab(arena,top,m.edge,(o.collisionHeight??900)*SCALE));
      const trim={...top,baseElevation:top.baseElevation+15};group.add(slab(arena,trim,m.bronze,.03));
      continue;
    }
    const h=(o.collisionHeight??900)*SCALE,pos=world(arena,o.x+o.width/2,o.y+o.height/2,(o.baseElevation??supportHeight(arena,o.x,o.y))+h/SCALE/2);
    batch.add(box,m.edge,pos.toArray(),[o.width*SCALE,h,o.height*SCALE]);
    batch.add(box,m.bronze,[pos.x,pos.y+h*.5+.015,pos.z],[o.width*SCALE+.02,.03,o.height*SCALE+.02]);
    // Scale and contact edges remain exact; top trim is only 1.5cm high.
  }
  for(const b of arena.bumpers||[]){
    const h=(b.collisionHeight??750)*SCALE,p=world(arena,b.x,b.y,b.baseElevation??supportHeight(arena,b.x,b.y));
    batch.add(cylinder,m.rubber,[p.x,p.y+h/2,p.z],[b.radius*SCALE,h,b.radius*SCALE]);
    batch.add(cylinder,m.bronze,[p.x,p.y+h+.015,p.z],[b.radius*SCALE,.03,b.radius*SCALE]);
  }
  for(const s of arena.sweepers||[]){
    const h=(s.collisionHeight??800)*SCALE,mesh=new THREE.Mesh(box,m.coral);mesh.scale.set(s.width*SCALE,h,s.height*SCALE);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);dynamic.set(s.id,mesh);
  }
  for(const r of arena.rotors||[]){
    const assembly=new THREE.Group();const mesh=new THREE.Mesh(cylinder,m.coral);mesh.castShadow=true;mesh.name='capsule-bar';assembly.add(mesh);
    for(const name of ['cap-a','cap-b']){const cap=new THREE.Mesh(sphere,m.coral);cap.name=name;cap.castShadow=true;assembly.add(cap);}
    group.add(assembly);dynamic.set(r.id,assembly);
    const p=world(arena,r.x,r.y,r.centerElevation);batch.add(cylinder,m.bronze,[p.x,p.y-.4,p.z],[.19,.8,.19]);
    batch.add(cylinder,m.dark,[p.x,p.y-.78,p.z],[.7,.15,.7]);
  }
  // The official finish is a floor marking, not a collider or a wall.
  if(arena.course?.mode!=='survival'){
    const y=arena.finishY,h=supportHeight(arena,arena.width/2,y)+15;
    const squares=Math.max(10,Math.round(arena.width/700)),size=arena.width/squares;
    for(let i=0;i<squares;i++)for(let row=0;row<2;row++){
      const p=world(arena,(i+.5)*size,y+(row-.5)*340,h);batch.add(box,(i+row)%2?m.dark:m.white,p.toArray(),[size*SCALE,.018,.34]);
    }
    const postH=2.8;for(const side of [-1,1]){const x=(side<0?0:arena.width),p=world(arena,x,y,h);batch.add(cylinder,m.bronze,[p.x,p.y+postH/2,p.z],[.07,postH,.07]);}
  }
  batch.finish();return{group,dynamic,surfaces};
}

function marbleTexture(marble) {
  const[c,g]=canvas(1024,512),base=COLORS[marble.palette]||'#519c9c',rng=random(marble.id*1973+233),pattern=marble.id%4;
  g.fillStyle=base;g.fillRect(0,0,1024,512);
  if(pattern===0){ // Porcelain with flowing dark and gold veins.
    for(let j=0;j<11;j++){g.beginPath();for(let x=0;x<=1024;x+=5){const y=j*57+Math.sin(x*.014+j*1.1)*18+Math.sin(x*.034+j)*8;x?g.lineTo(x,y):g.moveTo(x,y);}g.strokeStyle=j%3?'rgba(252,244,219,.73)':'rgba(25,57,65,.7)';g.lineWidth=j%3?12:4;g.stroke();}
  } else if(pattern===1){
    g.fillStyle='#172f3a';g.fillRect(0,185,1024,142);g.fillStyle='#efdfab';g.fillRect(0,188,1024,7);g.fillRect(0,317,1024,7);
    for(let x=0;x<1024;x+=84){g.save();g.translate(x,257);g.rotate(-.5);g.fillStyle=base;g.fillRect(-13,-47,26,94);g.restore();}
  } else if(pattern===2){
    for(let j=0;j<8;j++){g.beginPath();for(let y=0;y<=512;y+=4){const x=j*146+Math.sin(y*.009+j*.7)*55;y?g.lineTo(x,y):g.moveTo(x,y);}g.strokeStyle=j%2?'#f6e9c9':'#213f4b';g.lineWidth=j%2?17:40;g.stroke();}
  } else {
    g.fillStyle='#e9e2cd';g.fillRect(0,0,1024,112);g.fillRect(0,400,1024,112);
    for(let i=0;i<22;i++){const x=rng()*1024,y=120+rng()*272;g.fillStyle='rgba(244,229,184,.55)';g.beginPath();g.ellipse(x,y,2+rng()*8,2+rng()*8,0,0,Math.PI*2);g.fill();}
    for(const y of [110,120,392,402]){g.fillStyle='#c3a463';g.fillRect(0,y,1024,3);}
  }
  // Opposed enamel number medallions stay part of the rolling surface.
  for(const x of [256,768]){
    g.beginPath();g.ellipse(x,256,52,52,0,0,Math.PI*2);g.fillStyle='#f4ecd9';g.fill();g.strokeStyle='#bb9d63';g.lineWidth=4;g.stroke();
    g.font='700 60px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#20383e';g.fillText(String(marble.number),x,258);
    if((marble.career?.championships||0)>0){g.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?10:22;const px=x+Math.cos(a)*r,py=171+Math.sin(a)*r;i?g.lineTo(px,py):g.moveTo(px,py);}g.closePath();g.fillStyle='#f1cf76';g.fill();g.strokeStyle='#795e2b';g.lineWidth=2;g.stroke();}
  }
  return texture(c);
}
export function makeMarble(marble,quality) {
  const group=new THREE.Group(),glass=marble.id%8===0&&['high','ultra'].includes(quality);
  const material=new THREE.MeshPhysicalMaterial({
    map:marbleTexture(marble),color:0xffffff,roughness:marble.id%4===2?.17:.24,
    metalness:marble.id%4===2?.72:.12,clearcoat:1,clearcoatRoughness:.075,
    transmission:glass?.48:0,thickness:glass?.45:0,ior:1.48,envMapIntensity:1.25,
  });
  const mesh=new THREE.Mesh(sphere,material);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
  if(glass){
    const core=new THREE.Mesh(new THREE.TorusKnotGeometry(.48,.1,64,8,2,3),new THREE.MeshStandardMaterial({color:COLORS[marble.palette],metalness:.35,roughness:.24,emissive:COLORS[marble.palette],emissiveIntensity:.16}));
    group.add(core);
  }
  const r=(marble.radius??280)*SCALE;group.scale.setScalar(r);group.userData={id:marble.id,previous:null,angularVelocity:new THREE.Vector3(),body:mesh,appearanceKey:`${marble.palette}:${(marble.career?.championships||0)>0}`};return group;
}
export function refreshMarbleAppearance(group,marble){
  const key=`${marble.palette}:${(marble.career?.championships||0)>0}`;
  if(key===group.userData.appearanceKey)return;
  const material=group.userData.body.material;material.map.dispose();material.map=marbleTexture(marble);material.needsUpdate=true;group.userData.appearanceKey=key;
}
export function disposeGroup(group) {
  const geometry=new Set(),material=new Set(),textures=new Set();group.traverse(o=>{
    if(o.geometry&&![box,cylinder,sphere,rock].includes(o.geometry))geometry.add(o.geometry);
    for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)material.add(m);
  });
  for(const g of geometry)g.dispose();
  // Materials shared by course and venue are owned by the renderer and disposed there.
  for(const m of material)if(m.map?.isCanvasTexture){textures.add(m.map);}
  for(const t of textures)if(!t.name?.startsWith('persistent'))t.dispose();
  for(const m of material)if(m.userData.ownedByCourse||(m.map?.isCanvasTexture&&!m.map.name?.startsWith('persistent')))m.dispose();
}
