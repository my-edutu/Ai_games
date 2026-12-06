'use strict';
const {atRecord,moduleAt}=require('./maze-recorded-camera-fixture.cjs');
(async()=>{
 const {observedBodySightlines}=await import(moduleAt('adventure-motion.mjs'));
 for(const [name,sequence]of [['resonance',69],['resonance',89],['ballast',108],['ballast',110],['ballast',112],['ballast',114],['ballast',116],['ballast',118],['ballast',120]]){
  const f=await atRecord(name,sequence),{THREE,world,explorer,wardens,record,bound,actualHits}=f,eye=record.render.cameraPosition;
  try{const objects=[{name:'explorer',root:explorer.group},...wardens.map(w=>({name:'guardian',root:w.model.group}))],targets=[];
   for(const obj of objects){const b=bound(obj.root),legacy=observedBodySightlines(obj.root.position,b);
    console.log(JSON.stringify({name,sequence,subject:obj.name,legacy:legacy.map(p=>Number(world.viewBlocked(eye,p))),bounds:b,actualLegacy:legacy.map(p=>actualHits(eye,p).map(h=>h.object.name))}));
    obj.root.traverse(o=>{if(/^(eye |curious head|glove$|rooted guardian readable pupil|flared elytron|armored body|warden mask|hinged guardian foreguard|articulated tidal sail)/.test(o.name)){
     const p=o.getWorldPosition(new THREE.Vector3()),hits=actualHits(eye,p);targets.push({label:o.name,p,reported:world.viewBlocked(eye,p),actual:hits.slice(0,3).map(h=>({name:h.object.name,instance:h.instanceId,point:h.point}))});}});
   }
   for(const side of [-1,1]){const p=new THREE.Vector3();if(world.ballastAnchor('push',p,side))targets.push({label:`handle${side}`,p,reported:world.viewBlocked(eye,p),actual:actualHits(eye,p).slice(0,3).map(h=>({name:h.object.name,instance:h.instanceId,point:h.point}))});}
   console.log(JSON.stringify({name,sequence,targets}));
  }finally{f.dispose();}
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
