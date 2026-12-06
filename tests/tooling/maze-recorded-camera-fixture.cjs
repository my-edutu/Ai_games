'use strict';
// Reconstruct recorded relationships with the real rigs/world. No renderer,
// generated frames or invented fixed cadence. Sparse observations do not prove
// pixel-identical performance between captured draws.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..'),threeUrl=pathToFileURL(path.join(path.dirname(require.resolve('three')),'three.module.js')).href;
const modules=new Map();
function moduleAt(name){
  if(modules.has(name))return modules.get(name);
  const source=fs.readFileSync(path.join(root,'public/ai-maze-escape',name),'utf8')
    .replace(/from ['"]\.\/([^'"]+)['"]/g,(match,file)=>`from ${JSON.stringify(file==='vendor/three.module.js'?threeUrl:moduleAt(file))}`);
  const url=`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;modules.set(name,url);return url;
}
const recorded=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/maze-round9-visibility-observations.json')));
async function atRecord(name,sequence,fixture=recorded){
  const THREE=await import(threeUrl),{createAdventureWorld,cellPosition}=await import(moduleAt('adventure-world.js')),
    {createExplorer,createWarden}=await import(moduleAt('characters.js')),
    {batchArticulatedRig,visibleRigPart}=await import(moduleAt('adventure-rig.js')),
    {adventureExplorerPose}=await import(moduleAt('adventure-pose.js'));
  const oldDocument=global.document;global.document={createElement:()=>({getContext:()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}})})};
  const world=createAdventureWorld({balanced:true}),explorer=batchArticulatedRig(adventureExplorerPose(createExplorer({balanced:true,adventure:true}))),wardens=new Map();
  explorer.group.scale.setScalar(1.12);let lastClock=0,lastChecksum='',record;
  for(const observation of fixture.cases.find(c=>c.name===name).observations){
    record=observation;const s=record.snapshot,d=record.render,time=record.captureClock.performanceMs/1000,delta=lastClock?Math.min(1,time-lastClock):1/60;
    if(lastChecksum!==s.publicChecksum){world.update(s);lastChecksum=s.publicChecksum;}
    lastClock=time;const p=d.explorerPosition,concealed=s.adventure.hidden&&!d.explorerMoving;
    const active=world.ballastAction(),phase=d.ballastPhase;
    world.animate(time,delta,{activeBallast:active&&phase!==null?{tick:active.tick,phase}:null,
      activeMechanism:d.interactionPhase!==null&&phase===null?{cell:s.currentCell,phase:d.interactionPhase}:null});
    let interaction=null;
    if(d.interactionPhase!==null){interaction={kind:d.significantBeat,phase:d.interactionPhase,approaching:d.explorerMoving&&d.interactionPhase<.22};
      const target=new THREE.Vector3();
      if(active&&phase!==null?world.ballastAnchor(active.kind,target):world.interactionAnchor(s.currentCell,target))interaction.target=target;
    }
    explorer.group.position.set(p.x,p.y,p.z);explorer.update({time,delta:Math.min(.07,delta),presentationDelta:delta,
      moving:d.explorerMoving,heading:d.explorerHeading,travelDistance:d.explorerTravelDistance,hidden:concealed,interaction,
      guardianMode:s.threats.find(t=>s.visibleCells.includes(t.cell))?.mode??null,danger:0,reducedMotion:false});
    const activeIds=new Set();
    for(const threat of s.threats){if(!s.visibleCells.includes(threat.cell))continue;activeIds.add(threat.id);
      let entry=wardens.get(threat.id);const point=cellPosition(threat.cell,s.width,s.height);
      if(!entry){const model=batchArticulatedRig(createWarden({balanced:true,adventure:true}));model.group.scale.setScalar(1.02);
        entry={model,position:{x:point.x,z:point.z},heading:0};wardens.set(threat.id,entry);}
      const dx=point.x-entry.position.x,dz=point.z-entry.position.z;
      if(Math.hypot(dx,dz)>.01)entry.heading=Math.atan2(dx,dz);
      entry.model.group.visible=true;entry.model.group.position.set(point.x,0,point.z);
      entry.model.update({time,delta:Math.min(.07,delta),presentationDelta:delta,moving:Math.hypot(dx,dz)>.01,
        travelDistance:Math.hypot(dx,dz),heading:entry.heading,guardianMode:threat.mode,danger:threat.mode==='pursue'?1:.3,
        lanternParried:threat.lanternParried===true,reducedMotion:false});entry.position=point;entry.threat=threat;
    }
    for(const [id,entry]of wardens)entry.model.group.visible=activeIds.has(id);
    world.presentActors(delta,{explorer:{position:explorer.group.position,moving:d.explorerMoving,hidden:concealed},
      guardians:[...wardens.values()].filter(w=>w.model.group.visible).map(w=>({position:w.model.group.position,radius:1.16}))});
    world.setCameraCutaways(d.cameraCutaways);world.group.updateMatrixWorld(true);
    if(record.sequence===sequence)break;
  }
  if(record.sequence!==sequence)throw new Error(`Missing actual observation ${name}/${sequence}`);
  const visible=object=>{for(let o=object;o;o=o.parent)if(!o.visible)return false;return true;};
  function bound(root,subtree){const box=new THREE.Box3();root.updateMatrixWorld(true);for(const part of root.userData.physicalRigParts||[]){
    if(!visibleRigPart(part,root))continue;if(subtree){let o=part;while(o&&o!==subtree)o=o.parent;if(!o)continue;}
    part.geometry.computeBoundingBox();box.union(part.geometry.boundingBox.clone().applyMatrix4(part.matrixWorld));}return box;}
  function actualHits(eye,point){const from=new THREE.Vector3(eye.x,eye.y,eye.z),to=new THREE.Vector3(point.x,point.y,point.z),v=to.sub(from),distance=v.length();
    return new THREE.Raycaster(from,v.normalize(),.025,distance-.035).intersectObject(world.group,true)
      .filter(hit=>visible(hit.object)&&!hit.object.material?.transparent);}
  return{THREE,world,explorer,wardens:[...wardens.values()].filter(w=>w.model.group.visible),record,bound,actualHits,
    dispose(){world.dispose();explorer.dispose();for(const w of wardens.values())w.model.dispose();global.document=oldDocument;}};
}
module.exports={atRecord,moduleAt,recorded};
