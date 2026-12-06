'use strict';
// Validate the original emitted footwear shell, headwear topology and
// cloth silhouette. This is a source/geometry gate, not a rendered verdict.
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(process.env.TINY_KINGDOM_SOURCE||path.join(__dirname,'../public/tiny-kingdom/index.html'),'utf8');
function checkWardrobeSource(html){
 const assert=(v,m)=>{if(!v)throw Error(m)};
 const section=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert(i>=0&&j>i,'Missing production section '+a);return html.slice(i,j)};
 const src=section('function tri(a,b,c,col)','// G055:')+
  section('function quad(a,b,c,d,col)','// G076:')+
  section('function renderRollingBoot(','// Witness actual commute')+
  section('function renderCitizenHeadwearShell(','function renderMedievalWardrobe(')+
  section('function turnCitizenHead(','// G065:');
 const api=new Function('let data=[],currentMaterial=0;const MATERIAL={GENERAL:0};'+
  'function materialScope(m,fn){const old=currentMaterial;currentMaterial=m;try{return fn()}finally{currentMaterial=old}}'+
  'const rgb=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];'+src+
  ';return {boot:(...a)=>{data=[];renderRollingBoot(...a);return data},'+
  'hat:(...a)=>{data=[];renderCitizenHeadwearShell(...a);return data},'+
  'mantle:(...a)=>{data=[];renderDrapedBackMantle(...a);return data},'+
  'pose:(a,x,y,z,s,p)=>{data=a.slice();rescaleCitizenHead(0,data.length,x,y,z,s);turnCitizenHead(0,data.length,x,y,z,s,p);return data}}')();
 const point=(data,k)=>data.slice(k,k+3);
 const key=p=>p.map(v=>Math.round(v*1e8)).join(',');
 const sub=(a,b)=>a.map((v,i)=>v-b[i]);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
 function topology(data){
  assert(data.length%30===0&&data.every(Number.isFinite),'Finite packed triangles');
  let volume=0;const edges=new Map();
  for(let k=0;k<data.length;k+=30){
   const vertices=[point(data,k),point(data,k+10),point(data,k+20)];
   const normal=cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0]));
   assert(Math.hypot(...normal)>1e-10,'Nondegenerate face');
   volume+=dot(vertices[0],cross(vertices[1],vertices[2]))/6;
   for(let i=0;i<3;i++){
    const u=key(vertices[i]),v=key(vertices[(i+1)%3]),edge=u<v?u+';'+v:v+';'+u;
    const e=edges.get(edge)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(edge,e);
   }
   for(let i=0;i<3;i++){
    const n=data.slice(k+i*10+3,k+i*10+6);
    assert(Math.abs(Math.hypot(...n)-1)<1e-8,'Normalized packed normal');
   }
  }
  return {triangles:data.length/30,open:[...edges.values()].filter(e=>e[0]===1).length,
   invalid:[...edges.values()].filter(e=>e[0]>2||(e[0]===2&&e[1]!==0)).length,volume};
 }
 let boots=0,hats=0,cloth=0;
 for(const scale of [.92,1,1.10])for(const roll of [-.35,-.1,0,.16,.4]){
  const boot=api.boot(3,.2,-4,.19*scale,.12*scale,.30*scale,[.25,.20,.15],{rollRadians:roll});
  const mesh=topology(boot);
  assert(mesh.triangles===16&&mesh.open===0&&mesh.invalid===0&&mesh.volume>0,
   'Original shoe must be closed, outward and bounded: '+JSON.stringify(mesh));boots++;
 }
 const roles=['farmer','gatherer','forester','builder','merchant','craftsperson'];
 for(const near of [false,true])for(const job of roles)for(const scale of [.92,1,1.10]){
  const hat=api.hat(3,.2,-4,scale,job,near);
  if(job==='merchant'||job==='craftsperson'){assert(hat.length===0,'Bare-headed role matches both LODs');continue;}
  const mesh=topology(hat);
  const n=job==='farmer'&&near?8:6;
  assert(mesh.triangles===(job==='farmer'?5*n:3*n)&&mesh.open===n&&mesh.invalid===0,
   'Headwear has only its intended open scalp rim: '+job+JSON.stringify(mesh));
  for(const pose of [{headYaw:0,headPitch:0},{headYaw:.21,headPitch:-.11},{headYaw:-.32,headPitch:.17}]){
   const moved=api.pose(hat,3,.2,-4,scale,pose),after=topology(moved);
   assert(after.triangles===mesh.triangles&&after.open===n&&after.invalid===0,'Original pose preserves hat topology');
   for(let k=0;k<moved.length;k+=10)assert(Math.hypot(moved[k]-3,moved[k+2]+4)<.41*scale&&
    moved[k+1]>.2+1.31*scale&&moved[k+1]<.2+1.68*scale,'Headwear remains within adult head bounds');
   hats++;
  }
 }
 for(const lean of [-.5,0,.5]){
  const mantle=api.mantle(3,.2,-4,1,[.4,.3,.2],{traveling:true,acting:{lean}});
  const mesh=topology(mantle);assert(mesh.triangles===12&&mesh.invalid===0,'Six connected mantle panels');
  cloth++;
 }
 const compact=section('function compactVillager(','// EXACT original live cart:');
 assert(compact.includes('renderCitizenHeadwearShell(x,y,z,s,p.job,false);')&&
  compact.includes('tagWorkSkinRange(11,capStart);'),'Compact headwear belongs to the actual head joint');
 const detail=section('function villager(','function stoneBoulder(');
 assert(detail.split('renderCitizenHeadwearShell(x,y,z,size,p.job,true);').length===4&&
  detail.includes('renderDrapedBackMantle(x,y,z,size,mantle,rig);'),'Actual near worker uses fitted headwear and mantle');
 assert(!detail.includes('box(x,y+.965*size,z-.165*size')&&!detail.includes('if(busy){box(x,y+.1*size'),
  'Retired disconnected rectangular geometry must not remain');
 const gear=section('function renderCompactOccupationGear(','let citizenMidVisualIndices=');
 assert(!gear.includes('cone(x,y+1.58')&&!gear.includes('cylinder(x,y+1.57'),'No second unscaled compact hat');
 return {boots,hats,cloth};
}
if(require.main===module)console.log('Wardrobe surface source PASS',JSON.stringify(checkWardrobeSource(html)));
module.exports=checkWardrobeSource;
