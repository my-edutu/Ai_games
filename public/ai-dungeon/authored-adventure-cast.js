import * as THREE from '/dungeon/vendor/three.module.js';
import {GLTFLoader} from '/dungeon/vendor/addons/loaders/GLTFLoader.js';
import {clone} from '/dungeon/vendor/addons/utils/SkeletonUtils.js';
import {advanceAdventurePose,adventureAssetKey} from '/dungeon/adventure-pose-plan.js';
const keys=new Set(['vanguard','ranger','mystic','revenant','cultist','warden','ranger-longbow','ranger-recurve']);
const cache=new Map(),failed=new Set();
const clips=['Idle','Walk','Run','Attack','Cast','Guard','Hurt','Death','Dodge','BowShoot'];
function template(key){
 if(!keys.has(key))return Promise.resolve(null);
 if(!cache.has(key))cache.set(key,new GLTFLoader().loadAsync('/dungeon/authored/'+key+'.glb').then(g=>{
  if(!clips.every(name=>g.animations.some(c=>c.name===name)))throw Error('Incomplete authored motion');
  return g;
 }).catch(e=>{failed.add(key);console.warn('[DUNGEON] authored cast unavailable',key,e);return null}));
 return cache.get(key);
}
export async function attachAdventureCast(actor){
 const key=adventureAssetKey(actor.u),g=await template(key);
 if(!g||actor.detached||adventureAssetKey(actor.u)!==key)return false;
 const root=clone(g.scene),owned=[],skeletons=new Set();let meshes=0,skinned=0;
 root.traverse(o=>{
  if(!o.isMesh)return;
  meshes++;o.userData.sharedAssetGeometry=true;
  if(o.isSkinnedMesh){skinned++;skeletons.add(o.skeleton);o.frustumCulled=false;}
  const copy=m=>{const n=m.clone();owned.push(n);return n};
  o.material=Array.isArray(o.material)?o.material.map(copy):copy(o.material);
  o.castShadow=true;o.receiveShadow=true;
 });
 if(!skinned){for(const m of owned)m.dispose();for(const s of skeletons)s.dispose();return false;}
 const pivot=new THREE.Group();
 // The model is native meters and +Z forward; the established actor root
 // faces -Z. Keep the baked adult proportions, including the 2.55m Warden.
 pivot.rotation.y=Math.PI;(actor.impactPivot||actor.root).add(pivot);pivot.add(root);
 actor.root.scale.setScalar(1);
 actor.assetRoot=root;actor.visualPivot=pivot;actor.assetMaterials=owned;actor.assetGeometries=[];
 actor.mixer=new THREE.AnimationMixer(root);actor.availableClips=g.animations;
 actor.adventureNative={key,skeletons,actions:new Map(),pose:null,travel:0};
 actor.nativePresentation={mode:'original-adult-skinned',sourceMeshes:meshes,skinnedMeshes:skinned,texturedMeshes:0};
 actor.authored=true;actor.body.visible=false;actor.detail?.setAuthored?.(true);
 return true;
}
export function updateAdventureCast(a,reduced){
 const cast=a.adventureNative;if(!cast)return;
 const p=advanceAdventurePose(cast.pose,{kind:a.u.kind,action:a.u.action,tick:a.u.actionTick,hp:a.u.hp,
  travel:a.adventureTravel,dt:a.adventureFrameDt,teleport:a.locomotionTeleport,reduced,
  warning:a.u.kind==='warden'&&a.wardenCharge?.threatPerformance,
  evading:a.u.hp>0&&Boolean(a.evasionBeat)&&a.u.action!=='hurt'&&a.u.action!=='attack'&&a.u.action!=='cast'});
 let action=cast.actions.get(p.clip);
 if(!action){action=a.mixer.clipAction(a.availableClips.find(c=>c.name===p.clip));cast.actions.set(p.clip,action);}
 if(p.change){
  const prev=cast.pose&&cast.actions.get(cast.pose.clip);
  action.reset().setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.enabled=true;
  action.setEffectiveWeight(1).setEffectiveTimeScale(0).play();
  if(prev&&prev!==action){prev.stopFading();prev.fadeOut(.10);action.fadeIn(.10);}
 }
 action.time=Math.min(p.time,action.getClip().duration-1e-6);
 a.mixer.update(Math.min(.35,Math.max(0,a.adventureFrameDt||0)));
 cast.pose=p;cast.travel+=p.travel;
 a.currentAction=p.clip;
 // Diagnostics describe actual mixer ownership; not proof of foot contact.
 a.nativeTrueBodyOwner='original:'+p.clip;
 a.skinnedDefeatWeight=p.clip==='Death'?1:0;
}
export function disposeAdventureCast(a){
 if(!a.adventureNative)return false;
 a.mixer?.stopAllAction();if(a.assetRoot)a.mixer?.uncacheRoot(a.assetRoot);
 for(const s of a.adventureNative.skeletons)s.dispose();
 for(const m of a.assetMaterials||[])m.dispose();
 a.visualPivot?.removeFromParent();a.visualPivot?.clear();
 a.adventureNative=null;a.assetRoot=null;a.visualPivot=null;a.mixer=null;a.assetMaterials=[];a.assetGeometries=[];
 a.authored=false;a.nativePresentation=null;return true;
}
export function adventureCastStats(actors){
 const active=[...actors.values()].filter(a=>a.adventureNative);
 return {loadedActors:active.length,failedAssets:[...failed],cachedTemplates:cache.size,
 actors:active.map(a=>({id:a.u.id,asset:a.adventureNative.key,clip:a.adventureNative.pose?.clip??'loading',clipTime:a.adventureNative.pose?.time??0,travel:a.adventureNative.travel,skinnedMeshes:a.nativePresentation.skinnedMeshes}))};
}
