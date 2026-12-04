const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
let THREE,createCombatant;
test.before(async()=>{
  THREE=await import('three');
  const source=fs.readFileSync(path.join(__dirname,'../../public/ai-battle-royale/characters.js'),'utf8');
  createCombatant=new Function(source.replace('export function','function')+';return createCombatant;')();
});

function contender(id='sol'){
  return {id,name:id,archetype:id==='ember'?'support':'vanguard',color:'#ff704b',x:0,z:0,yaw:0,hp:100,shield:50,alive:true,weapon:'Pulse Rifle',ammo:24,action:'running',intent:'Moving to cover',fireTick:-100,hitTick:-100};
}
function pose(model,agent,t,dt,x,z,yaw=0){
  model.group.position.set(x,0,z);model.group.rotation.y=yaw;
  model.update(agent,dt,t,model.group.position);model.group.updateMatrixWorld(true);
  return [-1,1].map(side=>{
    const boot=model.group.getObjectByName(`boot-${side}`);
    const p=boot.getWorldPosition(new THREE.Vector3()),box=new THREE.Box3().setFromObject(boot);
    return {x:p.x,y:p.y,z:p.z,ground:box.min.y};
  });
}
function straight(hz,seconds=3,speed=3){
  const a=contender(),model=createCombatant(THREE,a),samples=[],contacts=[];
  try{
    let previous=pose(model,a,0,0,0,0);
    for(let n=1;n<=Math.round(hz*seconds);n++){
      const t=n/hz;a.z=Math.floor((t+1e-8)*10)/10*speed;
      const feet=pose(model,a,t,1/hz,0,t*speed);
      for(let i=0;i<2;i++)if(n>hz/2&&feet[i].ground<.035&&previous[i].ground<.035){
        contacts.push(Math.hypot(feet[i].x-previous[i].x,feet[i].z-previous[i].z));
      }
      if(n%(hz/10)===0)samples.push(feet);
      previous=feet;
    }
  }finally{model.dispose();}
  return {samples,contacts};
}

test('10Hz authority snapshots produce equivalent locomotion at 30 and 60 rendered frames per second',()=>{
  const slow=straight(30),fast=straight(60);let worst=0;
  for(let n=5;n<slow.samples.length;n++)for(let i=0;i<2;i++){
    const a=slow.samples[n][i],b=fast.samples[n][i];
    worst=Math.max(worst,Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z));
  }
  assert.ok(worst<.085,`same presentation trajectory diverged by ${worst.toFixed(3)} metres across frame rates`);
});

test('a running foot holds its ground contact during stance instead of sliding with the body',()=>{
  for(const hz of [30,60]){
    const {contacts}=straight(hz);
    assert.ok(contacts.length>hz*.5,'trajectory must contain substantial actual ground contact');
    const sorted=[...contacts].sort((a,b)=>a-b),p95=sorted[Math.floor(sorted.length*.95)];
    assert.ok(p95<.025,`${hz}fps stance foot drift p95=${p95.toFixed(3)} metres per frame`);
  }
});

test('an abrupt full-speed start and a running turn keep each boot attached to its lower leg',()=>{
  for(const turning of [false,true]){
    const a=contender('ember'),model=createCombatant(THREE,a);let gap=0;
    try{
      for(let n=1;n<=180;n++){
        const t=n/60,yaw=turning?t*.8:0,x=turning?(1-Math.cos(yaw))*7:0,z=turning?Math.sin(yaw)*7:t*5.6;
        a.x=x;a.z=z;a.yaw=yaw;pose(model,a,t,1/60,x,z,yaw);
        for(const side of [-1,1]){
          const shin=model.group.getObjectByName(`shin-${side}`),boot=model.group.getObjectByName(`boot-${side}`);
          gap=Math.max(gap,shin.localToWorld(new THREE.Vector3(0,-.5,0)).distanceTo(boot.getWorldPosition(new THREE.Vector3())));
        }
      }
      assert.ok(gap<.025,`boot detaches ${gap.toFixed(3)} metres from its lower leg`);
    }finally{model.dispose();}
  }
});

test('stopping and a dropped render interval settle feet without invalid transforms or perpetual stepping',()=>{
  const a=contender(),model=createCombatant(THREE,a);
  try{
    let t=0;
    for(let n=1;n<=90;n++){t=n/30;a.z=Math.floor((t+1e-8)*10)/10*3;pose(model,a,t,1/30,0,t*3);}
    t+=.24;a.z=t*3;pose(model,a,t,.24,0,t*3);
    const stopZ=a.z;a.action='aiming';
    let first,last;
    for(let n=1;n<=90;n++){t+=1/30;last=pose(model,a,t,1/30,0,stopZ);if(n===60)first=last;}
    for(let i=0;i<2;i++){
      assert.ok(last[i].ground>=-.025&&last[i].ground<.04,`stationary sole not grounded: ${last[i].ground}`);
      assert.ok(Math.hypot(last[i].x-first[i].x,last[i].y-first[i].y,last[i].z-first[i].z)<.01,'idle foot keeps shuffling');
    }
    model.group.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),'finite pose after dropped frame'));
  }finally{model.dispose();}
});

test('eliminated bodies settle above the ground with their equipment still present',()=>{
  for(const id of ['sol','ember']){
    const a=contender(id),model=createCombatant(THREE,a);
    try{
      a.alive=false;a.action='eliminated';a.intent='Eliminated';
      for(let n=1;n<=90;n++)pose(model,a,n/30,1/30,0,0);
      const rig=model.group.getObjectByName('chest').parent;
      const box=new THREE.Box3().setFromObject(rig,true);
      assert.ok(box.min.y>=-.025,`${id} body penetrates ground: ${box.min.y}`);
      assert.ok(box.min.y<.06,`${id} body floats above ground: ${box.min.y}`);
      assert.ok(box.max.y<1.5,`${id} terminal pose remains upright`);
      assert.equal(model.group.getObjectByName('weapon').visible,true,'equipment must not disappear during elimination');
    }finally{model.dispose();}
  }
});

test('healing holds a visible field item and reloading keeps the removable magazine in the support hand',()=>{
  const a=contender('ember'),model=createCombatant(THREE,a);
  try{
    const medical=model.group.getObjectByName('field-medkit'),magazine=model.group.getObjectByName('magazine');
    assert.ok(medical,'timed healing must have an actual field item');
    assert.ok(magazine,'timed reload must have a separate magazine');
    a.action='healing';
    for(let n=1;n<=30;n++)pose(model,a,n/30,1/30,0,0);
    assert.equal(medical.visible,true);
    const hand=model.group.getObjectByName('hand-1'),medicalGrip=model.group.getObjectByName('medical-contact');
    assert.ok(hand.getWorldPosition(new THREE.Vector3()).distanceTo(medicalGrip.getWorldPosition(new THREE.Vector3()))<.04,'field item stays in the support hand');
    a.action='aiming';
    for(let n=1;n<=30;n++)pose(model,a,1+n/30,1/30,0,0);
    assert.equal(medical.visible,false,'field item returns after the timed action');
    const seated=magazine.position.clone();a.action='reloading';
    for(let n=1;n<=31;n++)pose(model,a,2+n/30,1/30,0,0);
    assert.ok(magazine.position.y<seated.y-.18,'the magazine visibly leaves its seated position');
    const magazineGrip=model.group.getObjectByName('magazine-contact');
    assert.ok(hand.getWorldPosition(new THREE.Vector3()).distanceTo(magazineGrip.getWorldPosition(new THREE.Vector3()))<.04,'removed magazine remains in the support hand');
    for(let n=32;n<=70;n++)pose(model,a,2+n/30,1/30,0,0);
    assert.ok(magazine.position.distanceTo(seated)<.015,'reload seats the magazine before returning the support hand');
  }finally{model.dispose();}
});

test('newly observed fire and hit impulses survive the preceding dropped render interval',()=>{
  for(const dt of [1/60,1/30,1/20,1/15,.20,.50]){
    const a=contender(),model=createCombatant(THREE,a);
    try{
      a.action='firing';a.fireTick=20;a.hitTick=20;
      model.update(a,dt,dt,model.group.position);
      const flash=model.group.userData.muzzle.children.find(o=>o.isMesh),weapon=model.group.getObjectByName('weapon');
      assert.equal(flash.visible,true,`a new shot must have a first visible flash after ${dt}s`);
      assert.ok(weapon.rotation.x>.02,`a new recoil must survive the preceding ${dt}s interval`);
      const plates=[];model.group.traverse(o=>{if(o.material?.vertexColors)plates.push(o.material);});
      assert.ok(plates.some(m=>m.emissiveIntensity>.4),`a new hit must have a first visible response after ${dt}s`);
      model.update(a,.3,dt+.3,model.group.position);
      assert.equal(flash.visible,false,'a previously displayed flash decays on the next update');
      assert.ok(Math.abs(weapon.rotation.x)<1e-8,'repeated fire tick does not keep recoil alive');
      assert.ok(plates.every(m=>m.emissiveIntensity===0),'repeated hit tick does not keep damage response alive');
    }finally{model.dispose();}
  }
});

test('initial, repeated and older fire or hit ticks do not replay stale impulses',()=>{
  const a=contender();a.action='aiming';a.fireTick=100;a.hitTick=100;
  const model=createCombatant(THREE,a);
  try{
    const flash=model.group.userData.muzzle.children.find(o=>o.isMesh),weapon=model.group.getObjectByName('weapon');
    model.update(a,.5,.5,model.group.position);
    assert.equal(flash.visible,false,'the initial snapshot is history, not a new shot');
    a.fireTick=101;a.hitTick=101;model.update(a,.5,1,model.group.position);
    assert.equal(flash.visible,true,'a newer event still produces feedback');
    model.update(a,.3,1.3,model.group.position);
    for(const tick of [99,100,101]){
      a.fireTick=tick;a.hitTick=tick;model.update(a,1/60,1.4,model.group.position);
      assert.equal(flash.visible,false,`stale tick ${tick} cannot replay a shot`);
      assert.ok(Math.abs(weapon.rotation.x)<1e-8,'out-of-order history cannot recreate recoil');
      model.group.traverse(o=>{if(o.material?.vertexColors)assert.equal(o.material.emissiveIntensity,0,'out-of-order history cannot recreate a hit');});
    }
    a.fireTick=102;a.hitTick=102;model.group.userData.reducedFlash=true;model.update(a,.5,2,model.group.position);
    assert.equal(flash.visible,false,'reduced-flash preference survives the event timing repair');
    assert.ok(weapon.rotation.x>.02,'reduced flash retains non-flashing recoil feedback');
  }finally{model.dispose();}
});
