'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..');
const threeUrl=pathToFileURL(path.join(path.dirname(require.resolve('three')),'three.module.js')).href;
const moduleAt=name=>import('data:text/javascript;base64,'+Buffer.from(
  fs.readFileSync(path.join(root,'public/ai-maze-escape',name),'utf8')
    .replace("'./vendor/three.module.js'",JSON.stringify(threeUrl))).toString('base64'));
const modules=Promise.all([import(threeUrl),moduleAt('characters.js'),moduleAt('adventure-pose.js')]);
async function pip(){
  const [THREE,{createExplorer},{adventureExplorerPose}]=await modules;
  const model=adventureExplorerPose(createExplorer({balanced:true,adventure:true}));
  const point=name=>model.group.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  return {THREE,model,point,update:extra=>model.update({time:1,presentationDelta:.1,heading:0,travelDistance:0,moving:false,...extra})};
}

test('mechanism effort plants two distinct boots and loads the pelvis while the lantern stays in its own hand',async()=>{
  const a=await pip();
  try{
    a.update({});const rest=a.point('breathing torso').y;
    for(const phase of [0,.1,.2,.32,.4])a.update({interaction:{kind:'tune',phase}});
    const left=a.point('ankle -1'),right=a.point('ankle 1');
    assert.ok(Math.abs(left.x-right.x)>.46,'a mechanical pull must have a broad two-foot base');
    assert.ok(Math.abs(left.z-right.z)>.22,'the load must be braced with a fore/aft stagger');
    assert.ok(a.point('breathing torso').y<rest-.07,'the pelvis must visibly load before the turn');
    assert.ok(Math.abs(left.y-.115)<.001&&Math.abs(right.y-.115)<.001);
    const lantern=a.model.group.getObjectByName('swinging lantern');
    assert.equal(lantern.parent,a.model.group.getObjectByName('elbow 1').getObjectByName('glove'));
    const lampPoint=a.point('lantern cage');
    assert.ok(lampPoint.x>.38,'the occupied lantern hand must counterbalance outboard of the contact arm');
  }finally{a.model.dispose();}
});

test('the effort arc moves the torso and shoulder substantially while preserving a real moving wheel grip',async()=>{
  const a=await pip(),savedDocument=global.document;
  global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}})})};
  let world;
  try{
    const {createAdventureWorld,cellPosition}=await moduleAt('adventure-world.js');
    const {createSession,advance,ADVENTURE_CONFIG}=require('../../scripts/serve-maze-stream.cjs');
    const session=createSession('resonance-first-light',ADVENTURE_CONFIG);let previous=session.controller.frame().snapshot,event;
    for(let tick=0;tick<150&&!event;tick++){
      advance(session);const current=session.controller.frame().snapshot;
      if(current.adventure?.activity?.tick===current.tick&&current.adventure.activity.kind==='tune')event={before:previous,after:current};
      previous=current;
    }
    assert.ok(event);world=createAdventureWorld({balanced:true});world.update(event.before);world.update(event.after);
    const p=cellPosition(event.after.currentCell,event.after.width,event.after.height),target=new a.THREE.Vector3(),poses=[];
    a.model.group.scale.setScalar(1.12);a.model.group.position.set(p.x+.52,0,p.z-.19);
    for(const phase of [0,.15,.28,.4,.55,.7,.86,1]){
      world.animate(phase,.1,{activeMechanism:{cell:event.after.currentCell,phase}});
      assert.equal(world.interactionAnchor(event.after.currentCell,target),true);
      a.update({heading:Math.PI,time:phase,interaction:{kind:'tune',phase,target}});
      a.model.group.updateMatrixWorld(true);
      if(phase>=.28){
        const glove=a.model.group.getObjectByName('elbow -1').getObjectByName('glove').getWorldPosition(new a.THREE.Vector3());
        assert.ok(glove.distanceTo(target)<.035,`phase ${phase}: hand left the actual moving grip by ${glove.distanceTo(target)}`);
      }
      poses.push({phase,torso:a.point('breathing torso'),shoulder:a.point('shoulder -1'),pitch:a.model.group.getObjectByName('breathing torso').rotation.x});
    }
    const load=poses.find(p=>p.phase===.4),pull=poses.find(p=>p.phase===.86);
    assert.ok(load.shoulder.distanceTo(pull.shoulder)>.09,'effort must carry the shoulder through a readable arc');
    assert.ok(Math.abs(load.pitch-pull.pitch)>.25,'the backpack and chest must participate in the pull');
    assert.ok(load.torso.distanceTo(pull.torso)>.075,'the body must transfer support, not only bend an elbow');
  }finally{world?.dispose();a.model.dispose();global.document=savedDocument;}
});

test('a known task approach retains measured support transfer without reaching a distant grip',async()=>{
  const a=await pip(),b=await pip();
  try{
    const target=new a.THREE.Vector3(3,2,3);
    a.update({});b.update({});
    for(let i=1;i<=9;i++){
      a.model.group.position.z=b.model.group.position.z=i*.035;
      const options={time:i*.1,moving:true,travelDistance:.035};
      a.update(options);
      b.update({...options,interaction:{kind:'tune',phase:0,approaching:true,target}});
      assert.ok(a.point('breathing torso').distanceTo(b.point('breathing torso'))<1e-10,'anticipation must retain the moving pelvis and load transfer');
      assert.ok(a.point('ankle -1').distanceTo(b.point('ankle -1'))<1e-10,'approach must preserve the grounded gait');
      const glove=b.model.group.getObjectByName('elbow -1').getObjectByName('glove').getWorldPosition(new a.THREE.Vector3());
      assert.ok(glove.distanceTo(target)>2,'the approach cannot claim a remote mechanical contact');
      assert.deepEqual(b.model.group.position.toArray(),[0,0,i*.035]);
    }
  }finally{a.model.dispose();b.model.dispose();}
});

test('a published search layers guardian eyes and mask over the body without using a supplied hidden target',async()=>{
  const [THREE,{createWarden}]=await modules,a=createWarden({balanced:true,adventure:true}),b=createWarden({balanced:true,adventure:true});
  try{
    const yaw=[],body=[],pupil=[];
    for(let i=0;i<=35;i++){
      const options={time:i*.2,presentationDelta:.2,travelDistance:0,moving:false,heading:0,guardianMode:'search',attentionStrength:1};
      a.update({...options,attentionHeading:1.5});b.update({...options,attentionHeading:-1.5});
      const head=a.group.getObjectByName('warden mask'),other=b.group.getObjectByName('warden mask');
      assert.ok(Math.abs(head.rotation.y-other.rotation.y)<1e-12,'search cannot track an unseen current Pip bearing');
      yaw.push(head.rotation.y);body.push(a.group.getObjectByName('armored body').rotation.y);
      pupil.push(a.group.getObjectByName('rooted guardian pupil root -1').position.x);
      assert.deepEqual(a.group.position.toArray(),[0,0,0]);
    }
    const range=values=>Math.max(...values)-Math.min(...values);
    assert.ok(range(yaw)>.9,'the mask needs a held search turn visible at gameplay size');
    assert.ok(range(pupil)>.035,'the eyes must lead independently inside their actual sockets');
    assert.ok(range(body)<range(yaw)*.5,'the head must search separately from the carapace');
    a.reset();a.update({time:0,presentationDelta:.1,travelDistance:0,moving:false,heading:0,guardianMode:'patrol',reducedMotion:true});
    assert.equal(a.group.getObjectByName('warden mask').rotation.y,0);
  }finally{a.dispose();b.dispose();}
});

test('reduced motion holds the guardian search silhouette without a periodic sweep',async()=>{
  const [THREE,{createWarden}]=await modules,a=createWarden({balanced:true,adventure:true});
  try{
    const nodes=['warden mask','armored body','rooted guardian pupil root -1'].map(name=>a.group.getObjectByName(name));
    const sample=()=>nodes.map(node=>({position:node.getWorldPosition(new THREE.Vector3()),rotation:node.getWorldQuaternion(new THREE.Quaternion())}));
    const options={presentationDelta:.5,travelDistance:0,moving:false,heading:0,guardianMode:'search',reducedMotion:true};
    a.update({...options,time:0});const first=sample();
    a.update({...options,time:3});a.update({...options,time:20});const held=sample();
    for(let i=0;i<nodes.length;i++){
      assert.ok(first[i].position.distanceTo(held[i].position)<1e-12);
      assert.ok(first[i].rotation.angleTo(held[i].rotation)<1e-7);
    }
  }finally{a.dispose();}
});

test('Pip notices a public guardian, freezes low, then peeks without standing or following a missing target',async()=>{
  const a=await pip();
  try{
    a.update({guardianMode:null});const rest=a.point('breathing torso').y;
    a.update({guardianMode:'search',attentionHeading:1.2,attentionStrength:0});
    assert.ok(a.model.group.getObjectByName('curious head').rotation.y>.4,'notice must lead with the face toward a supplied visible guardian');
    assert.ok(a.point('breathing torso').y<rest-.05,'notice must register through the body');
    const eyes=[],heights=[],yaw=[];
    for(let i=0;i<45;i++){
      a.update({time:1+i*.1,hidden:true,guardianMode:'search',attentionHeading:1.2});
      heights.push(a.point('breathing torso').y);yaw.push(a.model.group.getObjectByName('curious head').rotation.y);eyes.push(a.point('eye -1').y);
    }
    assert.ok(Math.max(...heights.slice(10))<rest-.24,'the peek must retain a concealed torso');
    assert.ok(Math.max(...yaw.slice(10))-Math.min(...yaw.slice(10))>.3,'a quiet route check must differ from the held guardian gaze');
    const lateYaw=[];
    for(let i=0;i<72;i++){
      a.update({time:6+i*.5,presentationDelta:.5,hidden:true,guardianMode:'search',attentionHeading:1.2});
      if(i>60)lateYaw.push(a.model.group.getObjectByName('curious head').rotation.y);
    }
    assert.ok(Math.max(...lateYaw)-Math.min(...lateYaw)>.3,'a prolonged concealment must retain bounded checks rather than freeze its clock');
    a.update({hidden:false,guardianMode:null,attentionHeading:-1.2,attentionStrength:1,reducedMotion:true});
    assert.ok(Math.abs(a.model.group.getObjectByName('curious head').rotation.y)<.01,'with no public guardian, a stray bearing must not drive threat tracking');
  }finally{a.model.dispose();}
});

test('arrival has distinct recognition, bodily release, and relaxed silhouettes on the shared result phase',async()=>{
  const a=await pip();
  try{
    const samples=[];
    for(const arrivalPhase of [0,.22,.5,.72,1]){
      a.update({result:'escape',arrivalPhase});
      samples.push({phase:arrivalPhase,body:a.point('breathing torso'),head:a.point('curious head'),hand:a.model.group.getObjectByName('elbow -1').getObjectByName('glove').getWorldPosition(new a.THREE.Vector3()),lamp:a.point('lantern cage')});
    }
    assert.ok(samples[2].body.y-samples[0].body.y>.10,'recognition and chest release need different full-body heights');
    assert.ok(samples[2].hand.distanceTo(samples[4].hand)>.25,'the release must resolve through a substantial free-arm movement');
    assert.ok(samples[2].lamp.y-samples[4].lamp.y>.10,'the held lantern must visibly lower as tension releases');
    const final=a.point('breathing torso');a.update({time:40,result:'escape',arrivalPhase:1});
    assert.ok(a.point('breathing torso').distanceTo(final)<1e-12,'the completed ending must settle');
    assert.deepEqual(a.model.group.position.toArray(),[0,0,0]);
  }finally{a.model.dispose();}
});
