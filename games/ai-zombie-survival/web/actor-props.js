// Original retained objects; no authority, asset loading, timers, or outcomes.
import {ACTOR_BONES,ACTOR_BONE_COUNT,ACTOR_MATERIALS,buildActorWeaponMesh} from './actor-mesh.js';

export const ACTOR_RIFLE_BONE=ACTOR_BONE_COUNT;
export const ACTOR_PALETTE_BONES=ACTOR_BONE_COUNT+1;
// Measured skin-weighted palm centers of all five bundled near character meshes.
export const ACTOR_HAND_CENTERS=Object.freeze({left:Object.freeze([-.268,.869,.038]),right:Object.freeze([.268,.869,.038])});
export const ACTOR_ACTION_TICKS=Object.freeze({drink:36,eat:54,heal:60,assist:60});
export function actorActionProp(entity,isCivilian=false){
  if(isCivilian||entity.alive===false)return null;
  return entity.action==='drink'?'bottle':entity.action==='eat'?'ration':['heal','assist'].includes(entity.action)?'dressing':null;
}
export function actorIdentitySeed(id=''){
  let n=2166136261;for(const ch of String(id)){n^=ch.charCodeAt(0);n=Math.imul(n,16777619);}
  n=Math.imul(n^(n>>>16),0x85ebca6b);n=Math.imul(n^(n>>>13),0xc2b2ae35);return (n^(n>>>16))>>>0;
}
export function civilianCharacterLook(entity,looks){
  const eligible=looks.filter(look=>look.kind==='survivor').slice().sort((a,b)=>a.id.localeCompare(b.id));
  return eligible.length?eligible[actorIdentitySeed(entity.id)%eligible.length]:null;
}
function copyTriangles(mesh,keep){
  const stride=mesh.stride||13,vertices=[],indices=[],remap=new Map();
  for(let i=0;i<mesh.indices.length;i+=3){
    const ids=Array.from(mesh.indices.subarray(i,i+3));if(!keep(ids))continue;
    for(const id of ids){if(!remap.has(id)){remap.set(id,vertices.length/stride);vertices.push(...mesh.data.subarray(id*stride,(id+1)*stride));}indices.push(remap.get(id));}
  }
  return {...mesh,data:new Float32Array(vertices),indices:new Uint16Array(indices),vertexCount:vertices.length/stride,triangles:indices.length/3,stride};
}
export function withoutEmbeddedRifle(mesh){
  const stride=mesh.stride||13;
  return copyTriangles(mesh,ids=>!ids.every(id=>mesh.data[id*stride+9]===ACTOR_BONES.rightHand&&
    [ACTOR_MATERIALS.gear,ACTOR_MATERIALS.metal].includes(mesh.data[id*stride+12])));
}
export function buildRetainedRifle(){
  const mesh=buildActorWeaponMesh(),data=mesh.data.slice();
  for(let i=0;i<data.length;i+=13)data[i+9]=data[i+10]=ACTOR_RIFLE_BONE;
  return {...mesh,data};
}

export function buildActionPropMesh(kind){
  if(!['bottle','ration','dressing'].includes(kind))throw new Error('Unknown retained action prop');
  const vertices=[],indices=[],center=ACTOR_HAND_CENTERS.right;
  const vertex=(p,n,color)=>{const index=vertices.length/13;vertices.push(...p.map((v,i)=>v+center[i]),...n,...color,ACTOR_BONES.rightHand,ACTOR_BONES.rightHand,0,ACTOR_MATERIALS.gear);return index;};
  const normal=(a,b,c)=>{const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],d=Math.hypot(...n)||1;return n.map(x=>x/d);};
  const quad=(a,b,c,d,color)=>{const n=normal(a,b,c),i=[a,b,c,d].map(p=>vertex(p,n,color));indices.push(i[0],i[1],i[2],i[0],i[2],i[3]);};
  const box=(x,y,z,w,h,d,color)=>{
    const a=[x-w/2,y-h/2,z-d/2],b=[x+w/2,y+h/2,z+d/2];
    quad([a[0],a[1],b[2]],[b[0],a[1],b[2]],[b[0],b[1],b[2]],[a[0],b[1],b[2]],color);
    quad([b[0],a[1],a[2]],[a[0],a[1],a[2]],[a[0],b[1],a[2]],[b[0],b[1],a[2]],color);
    quad([a[0],a[1],a[2]],[a[0],a[1],b[2]],[a[0],b[1],b[2]],[a[0],b[1],a[2]],color);
    quad([b[0],a[1],b[2]],[b[0],a[1],a[2]],[b[0],b[1],a[2]],[b[0],b[1],b[2]],color);
    quad([a[0],b[1],b[2]],[b[0],b[1],b[2]],[b[0],b[1],a[2]],[a[0],b[1],a[2]],color);
    quad([a[0],a[1],a[2]],[b[0],a[1],a[2]],[b[0],a[1],b[2]],[a[0],a[1],b[2]],color);
  };
  const lathe=(rings,color,sides=12)=>{
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<sides;i++){
      const a=i/sides*Math.PI*2,b=(i+1)/sides*Math.PI*2;
      const point=(r,t)=>[Math.sin(t)*r[1],r[0],Math.cos(t)*r[1]];
      quad(point(rings[j],a),point(rings[j],b),point(rings[j+1],b),point(rings[j+1],a),color);
    }
  };
  if(kind==='bottle'){
    lathe([[-.112,0],[-.108,.026],[-.095,.032],[.055,.032],[.087,.015],[.12,.014],[.12,0]],[.20,.34,.36]);
    lathe([[-.052,.0324],[.029,.0324]],[.70,.72,.62]);
    lathe([[.12,0],[.12,.016],[.137,.016],[.137,0]],[.32,.36,.33]);
  }else if(kind==='ration'){
    box(0,.005,0,.071,.116,.035,[.47,.51,.32]);
    box(0,.057,0,.068,.045,.030,[.69,.48,.25]);
    box(0,-.006,.018,.058,.055,.002,[.74,.71,.59]);
    box(0,-.048,0,.075,.009,.037,[.39,.42,.29]);
  }else{
    lathe([[-.035,.013],[-.035,.040],[.035,.040],[.035,.013],[-.035,.013]],[.81,.79,.70]);
    quad([-.030,-.028,.037],[.030,-.028,.037],[.032,-.12,.047],[-.032,-.12,.047],[.78,.76,.68]);
    quad([.030,-.028,.038],[-.030,-.028,.038],[-.032,-.12,.048],[.032,-.12,.048],[.78,.76,.68]);
  }
  return {data:new Float32Array(vertices),indices:new Uint16Array(indices),vertexCount:vertices.length/13,triangles:indices.length/3,stride:13,lod:kind,infected:false};
}
