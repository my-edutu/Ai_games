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
  const update=extra=>{
    const rootPosition=model.group.position.toArray();
    model.update({time:1,presentationDelta:1/60,heading:0,travelDistance:0,moving:false,...extra});
    assert.deepEqual(model.group.position.toArray(),rootPosition,'acting cannot change the published actor root');
  };
  return {THREE,model,point,update};
}

// A complete disclosed public hall, matching the world builder's fixture
// shape. No private world, generator witness or solver is used here.
function hall(){
  const ids=[];for(let z=1;z<=5;z++)for(let x=1;x<=5;x++)ids.push(z*7+x);ids.push(27);
  return{runToken:'ballast-character-test',tick:0,width:7,height:7,currentCell:23,exitCell:null,
    visibleCells:[...ids],travelledRoute:[23],doors:[{id:'quay-bridge',a:26,b:27,open:false}],
    cells:ids.map(cell=>({cell,blocked:false,neighbors:ids.filter(other=>
      Math.abs(other%7-cell%7)+Math.abs(Math.floor(other/7)-Math.floor(cell/7))===1)})),
    adventure:{dials:[],inscriptions:[],landmarks:[{id:'hall',style:'ballast',cells:ids.filter(id=>id!==27)}],
      coverCells:[],bridge:{id:'quay-bridge',a:26,b:27,open:false},activity:{kind:'travel',cell:23,tick:0},
      ballast:{version:1,railCells:[16,17,18,23,24,25,30,31,32],
        trolleys:[{id:'one',cell:24,mass:1,lastMovedTick:-1,lastSeenTick:0},{id:'two',cell:16,mass:2,lastMovedTick:-1,lastSeenTick:0}],
        plates:[{id:'light',cell:25,requiredMass:1,engaged:false,lastSeenTick:0},{id:'heavy',cell:31,requiredMass:2,engaged:false,lastSeenTick:0}],
        winch:{id:'return',cell:8,instructionsRead:true},pendingReturns:0,lastCounterTick:null}},threats:[]};
}
function publishedPush(delta=1){
  const before=hall();before.currentCell=24-delta;before.travelledRoute=[before.currentCell];
  before.adventure.activity.cell=before.currentCell;
  const after=structuredClone(before);after.tick=1;after.currentCell=24;after.travelledRoute.push(24);
  after.adventure.activity={kind:'push',cell:24,tick:1};
  Object.assign(after.adventure.ballast.trolleys[0],{cell:24+delta,lastMovedTick:1,lastSeenTick:1});
  after.adventure.ballast.pendingReturns=1;return{before,after};
}
function textureDocument(){return{createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}})})};}
function actualGripSurface(THREE,object,target,forward){
  object.updateWorldMatrix(true,true);
  const origin=target.clone().addScaledVector(forward,-.20);
  return new THREE.Raycaster(origin,forward,0,.4).intersectObject(object,true)
    .some(hit=>hit.point.distanceTo(target)<.08);
}
function handrailClearsHead(THREE,bar,head){
  bar.updateWorldMatrix(true,false);
  for(const x of [-.32,0,.32])for(const z of [-.32,0,.32]){
    // Interior chords of the actual unit-cylinder crossbar after its full
    // scale/orientation; all nine rays lie inside its modeled radius.
    const start=new THREE.Vector3(x,-.5,z).applyMatrix4(bar.matrixWorld);
    const end=new THREE.Vector3(x,.5,z).applyMatrix4(bar.matrixWorld),length=start.distanceTo(end);
    if(new THREE.Raycaster(start,end.sub(start).normalize(),0,length).intersectObject(head,true).length)return false;
  }
  return true;
}

test('forward pushing carries measured support from leg to leg while the occupied lantern hand stays outboard',async()=>{
  const a=await pip();
  try{
    a.update({});
    for(const phase of [0,.1,.2,.32,.4])a.update({interaction:{kind:'push',phase}});
    const pelvis=[],support=[],heights=[];
    for(let i=1;i<=60;i++){
      a.model.group.position.z=i*.01;
      a.update({time:i/60,moving:true,travelDistance:.01,interaction:{kind:'push',phase:.4+.46*i/60}});
      pelvis.push(a.model.group.getObjectByName('hip -1').position.x);
      const foot=a.point('ankle -1');if(i<8)support.push(foot);
      heights.push(foot.y,a.point('ankle 1').y);
      assert.ok(a.model.group.getObjectByName('breathing torso').rotation.x>.25,'the body must sustain forward load while the trolley rolls');
    }
    assert.ok(Math.max(...pelvis)-Math.min(...pelvis)>.055,'pushing must transfer the pelvis across the actual alternating support legs');
    for(const foot of support)assert.ok(foot.distanceTo(support[0])<.001,'the connected support foot must stay planted during initial loaded travel');
    assert.ok(Math.max(...heights)>.14,'the other boot must actually lift during the loaded walk');
    assert.ok(Math.min(...heights)>.114,'the real ankles must remain above the deck');
    const lantern=a.model.group.getObjectByName('swinging lantern');
    assert.equal(lantern.parent,a.model.group.getObjectByName('elbow 1').getObjectByName('glove'));
    assert.ok(a.point('lantern cage').x>.35,'the carried lantern must remain outboard of the single pushing hand');
  }finally{a.model.dispose();}
});

test('one-cell return cranking has a braced pull and unload instead of an inscription-reading pose',async()=>{
  const a=await pip();
  try{
    a.update({});
    for(const phase of [0,.1,.2,.32,.4])a.update({interaction:{kind:'return',phase}});
    const load=a.model.group.getObjectByName('breathing torso').rotation.x;
    const left=a.point('ankle -1'),right=a.point('ankle 1');
    assert.ok(Math.abs(left.x-right.x)>.46,'a winch pull needs the distinct two-foot crank stance');
    a.update({interaction:{kind:'return',phase:.86}});
    const pull=a.model.group.getObjectByName('breathing torso').rotation.x;
    assert.ok(load-pull>.25,'the chest must carry through the actual return-crank effort');
    a.update({interaction:{kind:'return',phase:1}});
    assert.ok(a.model.group.getObjectByName('breathing torso').rotation.x>pull+.08,'the crank must unload before withdrawal');
  }finally{a.model.dispose();}
});

test('a held push without published travel cannot walk, and task withdrawal clears the load',async()=>{
  const a=await pip();
  try{
    a.update({});
    for(const phase of [0,.1,.2,.32,.4])a.update({interaction:{kind:'push',phase}});
    const cycle=a.model.groundContacts.phase,left=a.point('ankle -1'),right=a.point('ankle 1');
    for(let i=0;i<25;i++)a.update({time:i,moving:true,travelDistance:0,interaction:{kind:'push',phase:.6}});
    assert.equal(a.model.groundContacts.phase,cycle);
    assert.ok(a.point('ankle -1').distanceTo(left)<.002&&a.point('ankle 1').distanceTo(right)<.002,'a held load cannot crawl across its support');
    for(let i=0;i<30;i++)a.update({time:2+i/60});
    assert.ok(Math.abs(a.model.group.getObjectByName('breathing torso').rotation.x)<.01,'the withdrawn push must clear its lean');
    assert.ok(a.point('breathing torso').y>.74,'the withdrawn load must restore ordinary height');
  }finally{a.model.dispose();}
});

test('push stopping settles its existing feet before placing the final stance',async()=>{
  for(const stoppedPhase of [.70,.93]){
    const a=await pip();
    try{
    a.update({});
    for(const phase of [0,.1,.2,.32,.4])a.update({interaction:{kind:'push',phase}});
    for(let i=1;i<=45;i++){
      a.model.group.position.z=i*.01;
      a.update({moving:true,travelDistance:.01,interaction:{kind:'push',phase:.4+(Math.min(.86,stoppedPhase-.01)-.4)*i/45}});
    }
    const feet=[a.point('ankle -1'),a.point('ankle 1')];
    a.update({interaction:{kind:'push',phase:stoppedPhase}});
    for(let i=0;i<2;i++){
      const next=a.point(`ankle ${i===0?-1:1}`);
      assert.ok(Math.hypot(next.x-feet[i].x,next.z-feet[i].z)<.005,'the first stopped frame cannot teleport a boot to the wide task stance');
    }
    }finally{a.model.dispose();}
  }
});

test('ballast approach cannot reach or track a future grip before the visible stance arrives',async()=>{
  for(const kind of ['push','return']){
    const a=await pip(),b=await pip();
    try{
      const target=new a.THREE.Vector3(-4,2,6);
      a.update({});b.update({});
      for(let i=1;i<=6;i++){
        a.model.group.position.z=b.model.group.position.z=i*.035;
        const options={moving:true,travelDistance:.035,interaction:{kind,phase:0,approaching:true}};
        a.update(options);b.update({...options,interaction:{...options.interaction,target}});
        for(const name of ['breathing torso','curious head','shoulder -1','elbow -1','ankle -1'])
          assert.ok(a.point(name).distanceTo(b.point(name))<1e-12,`${kind}: a future target changed the approaching ${name}`);
        assert.ok(b.model.group.getObjectByName('elbow -1').getObjectByName('glove').getWorldPosition(new a.THREE.Vector3()).distanceTo(target)>3);
      }
    }finally{a.model.dispose();b.model.dispose();}
  }
});

test('the actual moving rear crossbar stays in the left glove across all axes and bounded stance offsets',async()=>{
  const savedDocument=global.document;global.document=textureDocument();
  try{
    const {createAdventureWorld,cellPosition}=await moduleAt('adventure-world.js');
    const cases=[1,-1,7,-7].map(delta=>({delta,stand:1.65,lateral:0}));
    cases.push({delta:7,stand:1.58,lateral:-.07},{delta:7,stand:1.72,lateral:.07});
    for(const {delta,stand,lateral} of cases){
      const a=await pip(),world=createAdventureWorld({balanced:true});
      try{
        const {before,after}=publishedPush(delta);world.update(before);world.update(after);
        const action=world.ballastAction();assert.equal(action.kind,'push');
        const heading=action.heading,forward=new a.THREE.Vector3(Math.sin(heading),0,Math.cos(heading));
        const from=cellPosition(action.fromCell,7,7),to=cellPosition(action.toCell,7,7),target=new a.THREE.Vector3();
        a.model.group.scale.setScalar(1.12);a.model.group.rotation.y=heading;
        let previousPosition=null;const supported=[],phases=[0,.1,.2,.28,.32,.39,.4];
        for(let i=41;i<=86;i++)phases.push(i/100);phases.push(.93,1);
        for(const phase of phases){
          world.animate(phase*5.4,.054,{activeBallast:{tick:1,phase}});
          const progress=world.ballastAction().progress;
          a.model.group.position.set(from.x+(to.x-from.x)*progress-forward.x*stand+forward.z*lateral,0,from.z+(to.z-from.z)*progress-forward.z*stand-forward.x*lateral);
          const distance=previousPosition?a.model.group.position.distanceTo(previousPosition):0;
          previousPosition=a.model.group.position.clone();
          assert.equal(world.ballastAnchor('push',target,-1),true);
          a.update({time:phase*5.4,heading,moving:distance>0,travelDistance:distance,interaction:{kind:'push',phase,target}});
          if(phase>=.28){
            const elbow=a.point('elbow -1'),shoulder=a.point('shoulder -1');
            const glove=a.model.group.getObjectByName('elbow -1').getObjectByName('glove').getWorldPosition(new a.THREE.Vector3());
            assert.ok(glove.distanceTo(target)<.025,`axis ${delta}, stand ${stand}, phase ${phase}: actual crossbar gap ${glove.distanceTo(target)}`);
            assert.ok(Math.abs(shoulder.distanceTo(elbow)-.21*1.12)<1e-8,'the loaded upper arm must retain its original length');
            assert.ok(Math.abs(elbow.distanceTo(glove)-Math.hypot(.15,.025)*1.12)<1e-8,'the loaded forearm cannot stretch to fake contact');
            assert.ok(actualGripSurface(a.THREE,world.ballastObject(),target,forward),'the target must meet an actual crossbar surface');
            const rails=world.ballastObject().getObjectsByProperty('name','Ballast push handrail');
            rails.sort((left,right)=>left.getWorldPosition(new a.THREE.Vector3()).distanceToSquared(target)-right.getWorldPosition(new a.THREE.Vector3()).distanceToSquared(target));
            assert.ok(handrailClearsHead(a.THREE,rails[0],a.model.group.getObjectByName('curious head')),'the loaded helmet must clear the actual handrail');
          }
          const left=a.point('ankle -1'),right=a.point('ankle 1');
          assert.ok(Math.min(left.y,right.y)>.127,'loaded connected boots must not sink through the deck');
          if(phase>=.41&&phase<=.43)supported.push(left);
          assert.equal(a.model.group.getObjectByName('swinging lantern').parent,a.model.group.getObjectByName('elbow 1').getObjectByName('glove'));
        }
        for(const foot of supported)assert.ok(foot.distanceTo(supported[0])<.001,'the initial support must remain planted while the real trolley advances');
      }finally{world.dispose();a.model.dispose();}
    }
  }finally{global.document=savedDocument;}
});

test('the real return-winch grip stays in the connected glove through a full one-cell reversal',async()=>{
  const savedDocument=global.document;global.document=textureDocument();
  const a=await pip();let world;
  try{
    const {createAdventureWorld,cellPosition}=await moduleAt('adventure-world.js');
    world=createAdventureWorld({balanced:true});const {before,after}=publishedPush(1);
    world.update(before);world.update(after);world.animate(5.4,1,{activeBallast:{tick:1,phase:1}});
    const returned=structuredClone(after);returned.tick=2;returned.currentCell=8;
    returned.adventure.activity={kind:'return',cell:8,tick:2};returned.adventure.ballast.pendingReturns=0;
    Object.assign(returned.adventure.ballast.trolleys[0],{cell:24,lastMovedTick:2,lastSeenTick:2});
    world.update(returned);assert.equal(world.ballastAction().kind,'return');
    const station=cellPosition(8,7,7),target=new a.THREE.Vector3(),forward=new a.THREE.Vector3(0,0,-1);
    a.model.group.scale.setScalar(1.12);a.model.group.position.set(station.x+.52,0,station.z-.19);a.model.group.rotation.y=Math.PI;
    const gripPositions=[];
    for(const phase of [0,.1,.2,.28,.32,.4,.45,.5,.55,.6,.65,.7,.75,.8,.86,.93,1]){
      world.animate(5.4+phase*5.4,.1,{activeBallast:{tick:2,phase}});
      assert.equal(world.ballastAnchor('return',target),true);gripPositions.push(target.clone());
      a.update({time:phase*5.4,heading:Math.PI,interaction:{kind:'return',phase,target}});
      if(phase>=.28){
        const glove=a.model.group.getObjectByName('elbow -1').getObjectByName('glove').getWorldPosition(new a.THREE.Vector3());
        assert.ok(glove.distanceTo(target)<.035,`return phase ${phase}: actual crank gap ${glove.distanceTo(target)}`);
        assert.ok(actualGripSurface(a.THREE,world.ballastObject(),target,forward),'the target must belong to the turning physical grip');
      }
    }
    assert.ok(gripPositions.some(point=>point.distanceTo(gripPositions[0])>.3),'contact must follow a turning crank, not a stationary proxy');
    a.update({time:20,heading:Math.PI,reducedMotion:true,interaction:{kind:'return',phase:1,target}});
    const held=a.point('breathing torso');
    a.update({time:40,heading:Math.PI,reducedMotion:true,interaction:{kind:'return',phase:1,target}});
    assert.ok(a.point('breathing torso').distanceTo(held)<1e-12,'the accessible held effort must not oscillate');
  }finally{world?.dispose();a.model.dispose();global.document=savedDocument;}
});
