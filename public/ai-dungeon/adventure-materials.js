import * as THREE from '/dungeon/vendor/three.module.js';
const cache=new Map(),failed=new Set();
function load(name,color,software){
 const key=name+(software?':low':':full');
 if(!cache.has(key))cache.set(key,new THREE.TextureLoader().loadAsync('/dungeon/materials/'+name+'.jpg').then(t=>{
  // On CPU WebGL, reduce source pixels rather than losing the photographic
  // diffuse hierarchy. Normal and roughness maps are only used on hardware.
  if(software&&t.image){const c=document.createElement('canvas');c.width=c.height=256;c.getContext('2d').drawImage(t.image,0,0,256,256);t.image=c;}
  t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=software?1:4;t.needsUpdate=true;return t;
 }).catch(e=>{failed.add(name);console.warn('[DUNGEON] material unavailable',name,e);return null}));
 return cache.get(key);
}
export async function applyAdventureMaterials({stone,floor,software,stillCurrent}){
 const names=['stone_block_wall','stone_floor'];
 const maps=await Promise.all(names.map(async n=>({diff:await load(n+'_diff_1k',true,software),
  normal:software?null:await load(n+'_nor_gl_1k',false,false),rough:software?null:await load(n+'_rough_1k',false,false)})));
 if(!stillCurrent())return {status:'stale'};
 for(const [i,m] of [stone,floor].entries()){
  const v=maps[i];if(!v.diff)continue;
  m.map=v.diff;m.bumpMap=null;
  if(m.isMeshStandardMaterial){m.normalMap=v.normal;m.roughnessMap=v.rough;m.normalScale.set(.8,.8);m.roughness=.88;}
  m.needsUpdate=true;
 }
 return {status:maps.every(m=>m.diff)?'loaded':'partial',diffuse:maps.filter(m=>m.diff).length,
 normal:maps.filter(m=>m.normal).length,roughness:maps.filter(m=>m.rough).length,failed:[...failed]};
}
