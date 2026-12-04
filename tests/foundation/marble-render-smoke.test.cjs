'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadThreePresentation, arenaFixture, marbleFixture, snapshotFixture, publishedStages,
  deepFreeze, graphStats, triangleCount, assertFiniteGraph, assertSubjectsInFrame, disposeMaterials } = require('./helpers/marble-three.cjs');

// Construction/preflight only: no fake GL, simulated drawElements success,
// synthetic FPS, screenshots, or claim of a completed native WebGL frame.

for (let stage = 0; stage < 5; stage++) {
  test('generated public stage ' + (stage+1) + ' constructs finite bounded Three geometry and a framed opening', async () => {
    const modules = await loadThreePresentation(), { art, director } = modules;
    const snapshot = publishedStages()[stage], before = JSON.stringify(snapshot);
    const palette = art.materials(), course = art.buildCourse(snapshot.arena, palette), stats = graphStats(course.group);
    assertFiniteGraph(course.group);
    assert.equal(course.surfaces.size,snapshot.arena.surfaces.length);
    assert.deepEqual(new Set(course.dynamic.keys()),new Set([...snapshot.arena.sweepers,...snapshot.arena.rotors].map(item=>item.id)));
    assert.ok(stats.meshes<=48,'bounded course graph, not measured draw calls');
    assert.ok(stats.triangles<=16000,'bounded constructed course triangles');
    for(const aspect of [16/9,390/844]) {
      const pose=director.planBroadcastCamera(snapshot,snapshot.marbles,director.createCameraMemory(),{aspect});
      assertSubjectsInFrame(modules,snapshot,pose,aspect);
      assert.equal(pose.subjects.length,snapshot.round.remaining,'opening includes actual entrants');
    }
    assert.equal(JSON.stringify(snapshot),before);
    art.disposeGroup(course.group);disposeMaterials(palette);
  });
}

test('quality selection changes actual sphere work and optical properties',async()=>{
  const {art}=await loadThreePresentation(),group=art.makeMarble(marbleFixture(7),'low',{software:false});
  const counts=[];
  for(const quality of ['low','balanced','high','ultra']) {
    art.configureMarbleQuality(group,quality,{software:false});
    counts.push(triangleCount(group.userData.body.geometry));
    assert.equal(group.userData.glassActive,['high','ultra'].includes(quality));
    assert.equal(group.userData.body.material.transmission>0,['high','ultra'].includes(quality));
    assert.equal(Boolean(group.userData.body.material.bumpMap),['high','ultra'].includes(quality));
  }
  assert.ok(counts.every((count,i)=>i===0||count>counts[i-1]));
  assert.ok(counts[0]<=800&&counts.at(-1)<=5000);
  art.disposeGroup(group);
});

test('software and unspecified devices keep opaque bounded materials at every quality',async()=>{
  const {art}=await loadThreePresentation();
  for(const options of [{software:true},{}]) {
    const group=art.makeMarble(marbleFixture(7),'ultra',options);
    for(const quality of ['low','balanced','high','ultra']) {
      art.configureMarbleQuality(group,quality,options);
      assert.equal(group.userData.glassActive,false);
      assert.equal(group.userData.body.material.transmission,0);
      assert.equal(group.userData.body.material.transparent,false);
      assert.equal(group.userData.body.material.bumpMap,null);
      assert.ok(triangleCount(group.userData.body.geometry)<=1216);
    }
    art.disposeGroup(group);
  }
});

test('ordinary enamel stays opaque on hardware; glass core is reused through quality changes',async()=>{
  const {art}=await loadThreePresentation();
  const ordinary=art.makeMarble(marbleFixture(0),'ultra',{software:false});
  assert.equal(ordinary.userData.body.material.transmission,0);
  assert.equal(ordinary.userData.core,undefined);
  const glass=art.makeMarble(marbleFixture(7),'high',{software:false}),core=glass.userData.core;
  assert.ok(core);
  for(let i=0;i<12;i++) {
    art.configureMarbleQuality(glass,'low',{software:true});assert.equal(core.visible,false);
    art.configureMarbleQuality(glass,'ultra',{software:false});assert.equal(core.visible,true);
    assert.strictEqual(glass.userData.core,core);assert.equal(glass.children.length,2);
  }
  art.disposeGroup(ordinary);art.disposeGroup(glass);
});

test('appearance refresh disposes replaced maps and updates only changed public identity/career',async()=>{
  const {art}=await loadThreePresentation(),marble=deepFreeze(marbleFixture(12));
  const group=art.makeMarble(marble,'high',{software:false}),material=group.userData.body.material;
  const oldMap=material.map,oldProperties=group.userData.properties;let mapDisposed=0,propertiesDisposed=0;
  oldMap.addEventListener('dispose',()=>mapDisposed++);oldProperties.addEventListener('dispose',()=>propertiesDisposed++);
  art.refreshMarbleAppearance(group,marble);
  assert.strictEqual(material.map,oldMap);assert.equal(mapDisposed,0);
  const changed=deepFreeze({...marble,career:{championships:1}});
  art.refreshMarbleAppearance(group,changed);
  assert.equal(mapDisposed,1);assert.equal(propertiesDisposed,1);
  assert.notStrictEqual(material.map,oldMap);assert.notStrictEqual(group.userData.properties,oldProperties);
  assert.strictEqual(material.roughnessMap,group.userData.properties);
  assert.strictEqual(material.metalnessMap,group.userData.properties);
  assert.strictEqual(material.bumpMap,group.userData.properties);
  assert.notEqual(material.map.image.paint.hash,oldMap.image.paint.hash,'official career changes authored surface paint');
  const currentMap=material.map;
  art.refreshMarbleAppearance(group,changed);assert.strictEqual(material.map,currentMap);
  art.disposeGroup(group);
});

test('racer teardown signals owned resource disposal and preserves shared geometry',async()=>{
  const {art}=await loadThreePresentation(),first=art.makeMarble(marbleFixture(0)),second=art.makeMarble(marbleFixture(1));
  const geometry=first.userData.body.geometry;assert.strictEqual(geometry,second.userData.body.geometry);
  let sharedDisposed=0;geometry.addEventListener('dispose',()=>sharedDisposed++);
  const stats=graphStats(first),counts=new Map();
  for(const resource of [...stats.materials,...stats.textures]) { counts.set(resource,0);resource.addEventListener('dispose',()=>counts.set(resource,counts.get(resource)+1)); }
  art.disposeGroup(first);
  assert.equal(sharedDisposed,0);for(const count of counts.values())assert.equal(count,1);
  assertFiniteGraph(second);art.disposeGroup(second);assert.equal(sharedDisposed,0);
});

test('course teardown releases private geometry/materials while persistent textures remain owned by renderer',async()=>{
  const {art}=await loadThreePresentation(),palette=art.materials(),course=art.buildCourse(arenaFixture(),palette);
  const surface=course.surfaces.get('deck');let geometryDisposed=0,materialDisposed=0,mapDisposed=0;
  surface.geometry.addEventListener('dispose',()=>geometryDisposed++);
  surface.material.addEventListener('dispose',()=>materialDisposed++);
  palette.stone.map.addEventListener('dispose',()=>mapDisposed++);
  art.disposeGroup(course.group);
  assert.equal(geometryDisposed,1);assert.equal(materialDisposed,1);assert.equal(mapDisposed,0);
  disposeMaterials(palette);assert.equal(mapDisposed,1);
});

test('venue disposal is idempotent and releases every owned Three resource',async()=>{
  const {art,environment}=await loadThreePresentation(),venue=environment.buildCoastalVenue(arenaFixture(),null,art);
  const stats=graphStats(venue),counts=new Map();
  for(const resource of [...stats.geometries,...stats.materials,...stats.textures]) { counts.set(resource,0);resource.addEventListener('dispose',()=>counts.set(resource,counts.get(resource)+1)); }
  venue.userData.disposeVenue();venue.userData.disposeVenue();
  assert.ok(counts.size>0);for(const count of counts.values())assert.equal(count,1);
  // Disposal events prove ownership signaling, not a native GPU-memory soak.
});

test('stale/eliminated focus falls back to real live entrants, and relevant favourite is honored',async()=>{
  const modules=await loadThreePresentation(),{director}=modules;
  const marbles=Array.from({length:8},(_,id)=>marbleFixture(id));marbles[0].status='eliminated';
  const snapshot=deepFreeze(snapshotFixture({marbles,camera:{leaderId:0,championId:null,directive:{mode:'pack',focusIds:[999,0]}}}));
  for(const favouriteId of [null,0,999,6]) {
    const pose=director.planBroadcastCamera(snapshot,marbles,director.createCameraMemory(),{favouriteId});
    assertSubjectsInFrame(modules,snapshot,pose);
    assert.ok(!pose.subjects.includes(0)&&!pose.subjects.includes(999));
    if(favouriteId===6)assert.equal(pose.subjects[0],6);
  }
});

test('actual high-impulse contact takes narrative priority over an unrelated favourite',async()=>{
  const modules=await loadThreePresentation(),{director}=modules;
  const marbles=[marbleFixture(0),marbleFixture(1,{x:6500,y:29000})];
  const snapshot=deepFreeze(snapshotFixture({marbles,events:[{seq:12,tick:300,type:'physics-contact',data:{marbleId:1,otherMarbleId:0,kind:'marble',impulse:60}}]}));
  const pose=director.planBroadcastCamera(snapshot,marbles,director.createCameraMemory(),{favouriteId:0});
  assert.equal(pose.mode,'contact');assert.equal(pose.subjects[0],1);
  assertSubjectsInFrame(modules,snapshot,pose);
});

function rampSnapshot(tick,body) {
  const ramp={id:'launch',x:4500,y:18000,width:3000,height:4000,axis:'y',startElevation:2200,endElevation:1000};
  return deepFreeze(snapshotFixture({tick,arena:arenaFixture({ramps:[ramp]}),
    marbles:[marbleFixture(0,{x:6000,...body}),marbleFixture(1,{x:6400,y:body.y+1200})]}));
}

test('ramp narrative holds the actual approach, airborne ascent/apex/descent and landing',async()=>{
  const modules=await loadThreePresentation(),{director}=modules,memory=director.createCameraMemory();
  const observations=[
    [300,{y:24000,elevation:1000,grounded:true},'ramp-approach'],
    [330,{y:20500,elevation:1450,grounded:true},'ramp-approach'],
    [370,{y:17500,elevation:2800,grounded:false,verticalVelocity:80},'airborne'],
    [390,{y:16600,elevation:3400,grounded:false,verticalVelocity:0},'airborne'],
    [410,{y:15800,elevation:2000,grounded:false,verticalVelocity:-100},'airborne'],
    [440,{y:15000,elevation:1000,grounded:true,verticalVelocity:0},'landing'],
  ];
  for(const [tick,body,mode] of observations) {
    const snapshot=rampSnapshot(tick,body),before=JSON.stringify(snapshot);
    const pose=director.planBroadcastCamera(snapshot,snapshot.marbles,memory);
    assert.equal(pose.mode,mode);assert.equal(pose.subjects[0],0);
    assertSubjectsInFrame(modules,snapshot,pose);
    assert.ok(Math.abs(pose.position.x-pose.target.x)>Math.abs(pose.position.z-pose.target.z),'ramp encounter uses side-profile geometry');
    assert.equal(JSON.stringify(snapshot),before);
  }
});

test('a grounded lower-floor passage reads as underpass and exit without invented flight',async()=>{
  const modules=await loadThreePresentation(),{director}=modules,memory=director.createCameraMemory();
  for(const [tick,y,mode] of [[300,24000,'ramp-approach'],[320,18500,'underpass'],[340,17000,'ramp-exit']]) {
    const snapshot=rampSnapshot(tick,{y,elevation:1000,grounded:true,verticalVelocity:0});
    const pose=director.planBroadcastCamera(snapshot,snapshot.marbles,memory);
    assert.equal(pose.mode,mode);assertSubjectsInFrame(modules,snapshot,pose);
  }
});

test('recorded elimination highlight frames its actual available pre-roll body',async()=>{
  const modules=await loadThreePresentation(),{director}=modules;
  const snapshot=deepFreeze(snapshotFixture({marbles:[marbleFixture(0),marbleFixture(1,{elevation:-400,grounded:false,verticalVelocity:-100})]}));
  const pose=director.planBroadcastCamera(snapshot,snapshot.marbles,director.createCameraMemory(),{
    replay:true,highlight:{type:'marble-eliminated',tick:325,data:{marbleId:1}},favouriteId:0});
  assert.equal(pose.mode,'replay-fall');assert.equal(pose.subjects[0],1);
  assertSubjectsInFrame(modules,snapshot,pose);
});

test('survival duel uses published rotor context and resets encounter memory for a new heat',async()=>{
  const modules=await loadThreePresentation(),{director}=modules,memory=director.createCameraMemory();
  const prior=rampSnapshot(300,{y:24000,elevation:1000,grounded:true});
  director.planBroadcastCamera(prior,prior.marbles,memory);assert.ok(memory.narrative);
  const snapshot=deepFreeze(snapshotFixture({tick:400,arena:arenaFixture({course:{mode:'survival'},
    rotors:[{id:'bar',ax:3000,ay:29000,bx:9000,by:31000,centerElevation:1400}]}),
    round:{index:4,heatNumber:2,isTiebreak:true,remaining:2,introRemaining:0},
    marbles:[marbleFixture(0),marbleFixture(1)]}));
  const pose=director.planBroadcastCamera(snapshot,snapshot.marbles,memory);
  assert.equal(pose.mode,'survival-duel');assert.equal(memory.narrative,null);
  assertSubjectsInFrame(modules,snapshot,pose);
});

test('empty public field returns a finite idle pose without creating competitors',async()=>{
  const {director}=await loadThreePresentation(),snapshot=deepFreeze(snapshotFixture({marbles:[]}));
  const pose=director.planBroadcastCamera(snapshot,[],director.createCameraMemory());
  assert.equal(pose.mode,'empty');assert.deepEqual(pose.subjects,[]);
  assert.ok([...pose.position,...pose.target,pose.fov].every(Number.isFinite));
});
