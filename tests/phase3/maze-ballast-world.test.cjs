'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {pathToFileURL}=require('node:url');
const threeUrl=pathToFileURL(path.join(path.dirname(require.resolve('three')),'three.module.js')).href;
let THREE,createAdventureWorld,cellPosition,savedDocument;
before(async()=>{
  savedDocument=global.document;
  global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}})})};
  THREE=await import(threeUrl);
  const source=fs.readFileSync(path.resolve(__dirname,'../../public/ai-maze-escape/adventure-world.js'),'utf8')
    .replace("'./vendor/three.module.js'",JSON.stringify(threeUrl));
  ({createAdventureWorld,cellPosition}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`));
});
after(()=>{global.document=savedDocument;});
function snapshot(ballast=true){
  const ids=[];for(let z=1;z<=5;z++)for(let x=1;x<=5;x++)ids.push(z*7+x);ids.push(27);
  return{runToken:'ballast-world-test',tick:0,width:7,height:7,currentCell:22,exitCell:null,
    visibleCells:[...ids],travelledRoute:[8,15,22],doors:[{id:'quay-bridge',a:26,b:27,open:false}],
    cells:ids.map(cell=>({cell,blocked:false,neighbors:ids.filter(other=>
      Math.abs(other%7-cell%7)+Math.abs(Math.floor(other/7)-Math.floor(cell/7))===1)})),
    adventure:{dials:[],inscriptions:[],landmarks:ballast?[{id:'hall',style:'ballast',cells:ids.filter(id=>id!==27)}]:[],
      coverCells:[],bridge:{id:'quay-bridge',a:26,b:27,open:false},activity:{kind:'travel',cell:22,tick:0},
      ...(ballast?{ballast:{version:1,railCells:[16,17,18,23,24,25,30,31,32],
        trolleys:[{id:'one',cell:23,mass:1,lastMovedTick:-1,lastSeenTick:0},{id:'two',cell:17,mass:2,lastMovedTick:-1,lastSeenTick:0}],
        plates:[{id:'light',cell:25,requiredMass:1,engaged:false,lastSeenTick:0},{id:'heavy',cell:31,requiredMass:2,engaged:false,lastSeenTick:0}],
        winch:{id:'return',cell:8,instructionsRead:true},pendingReturns:0,lastCounterTick:null}}:{})},threats:[]};
}
function push(before,{to=24,open=false}={}){
  const s=structuredClone(before);s.tick++;s.currentCell=23;
  s.adventure.activity={kind:'push',cell:23,tick:s.tick};
  Object.assign(s.adventure.ballast.trolleys[0],{cell:to,lastMovedTick:s.tick,lastSeenTick:s.tick});
  s.adventure.ballast.pendingReturns++;
  if(open){s.doors[0].open=true;s.adventure.bridge.open=true;}
  return s;
}
function part(root,name){const value=root.getObjectByName(name);assert.ok(value,`Missing ${name}`);return value;}
function point(object){return object.getWorldPosition(new THREE.Vector3());}
function fingerprint(world){
  const entries=[];world.group.updateMatrixWorld(true);world.group.traverse(object=>{
    const m=object.material;
    entries.push([object.name,object.type,object.visible,object.matrix.elements,
      object.isInstancedMesh?[object.count,Array.from(object.instanceMatrix.array.slice(0,object.count*16)),
        object.instanceColor&&object.count?Array.from(object.instanceColor.array.slice(0,object.count*3)):null]:null,
      m?[m.type,m.color?.getHex(),m.emissive?.getHex(),m.emissiveIntensity,m.roughness,m.metalness,m.opacity,m.transparent]:null]);
  });return createHash('sha256').update(JSON.stringify(entries)).digest('hex');
}

const ROUND8_RESONANCE_BASELINE=Object.freeze({
  label:'Retained Round 8 resonance geometry before the authorized world-composition replacement',
  sha256:'d2b88cceb5f49e6846aa994b7bec0e494294c4d6dcae855f98eb8272ba4f7557',
});
test('leaving the optional ballast chapter restores the same authored resonance scene and resource baseline',t=>{
  const world=createAdventureWorld({balanced:true}),s=snapshot(false);
  try{
    world.update(s);const before=fingerprint(world),resources=world.diagnostics();
    // This named historical fingerprint remains evidence, not a new expected
    // image. Round 9 deliberately replaces world composition in both
    // chapters. This still checks exact same-run optional-branch restoration,
    // without treating an intentionally rejected visual baseline as immutable.
    t.diagnostic(`${ROUND8_RESONANCE_BASELINE.label}: ${ROUND8_RESONANCE_BASELINE.sha256}`);
    assert.equal(world.ballastPending(),false);assert.equal(world.ballastAction(),null);
    world.update({...snapshot(),runToken:'other-chapter'});
    world.update({...s,runToken:'resonance-restored'});
    assert.equal(fingerprint(world),before,'Leaving the opt-in chapter restores identical resonance geometry/materials');
    for(const key of ['geometryResources','materialResources','textureResources','instancePools'])
      assert.equal(world.diagnostics()[key],resources[key],`Optional chapter resources leaked: ${key}`);
  }finally{world.dispose();}
});

test('rail heads, sleepers and junction beds join only disclosed reciprocal rail edges',()=>{
  const s=snapshot();s.adventure.ballast.railCells=[23,24,25,17];
  const world=createAdventureWorld({balanced:true});
  try{
    world.update(s);const heads=part(world.group,'ballast-rail-heads'),beds=part(world.group,'ballast-rail-beds');
    assert.ok(heads.count>0&&beds.count>0);
    const matrix=new THREE.Matrix4(),known=new Set(s.adventure.ballast.railCells);
    for(const batch of [heads,beds])for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,matrix);
      for(const x of [-.49,0,.49])for(const z of [-.49,0,.49]){
        const p=new THREE.Vector3(x,0,z).applyMatrix4(matrix).applyMatrix4(batch.matrixWorld);
        const cell=Math.floor(p.z/3.2+3.5)*7+Math.floor(p.x/3.2+3.5);
        assert.ok(known.has(cell),'Rail geometry cannot disclose an unknown rail tile');
      }
    }
    for(const x of [-1.6,1.6])for(const z of [-.54,.54]){
      const hits=new THREE.Raycaster(new THREE.Vector3(x,.3,z),new THREE.Vector3(0,-1,0),0,.4).intersectObject(heads,false);
      assert.ok(hits.length,'Adjacent rail heads need a continuous real contact surface at the tile seam');
    }
    const before=JSON.stringify(s),trolley=part(world.group,'ballast:trolley:one');
    assert.equal(part(trolley,'Ballast cargo blocks').count,1);
    assert.equal(part(part(world.group,'ballast:trolley:two'),'Ballast cargo blocks').count,2);
    assert.equal(trolley.getObjectsByProperty('name','Ballast wheel tyre').length,4);
    assert.equal(JSON.stringify(s),before);
    const gap=structuredClone(s);gap.cells.find(c=>c.cell===24).neighbors=gap.cells.find(c=>c.cell===24).neighbors.filter(id=>id!==25);
    gap.cells.find(c=>c.cell===25).neighbors=gap.cells.find(c=>c.cell===25).neighbors.filter(id=>id!==24);world.update(gap);
    const seam=new THREE.Raycaster(new THREE.Vector3(1.6,.3,.54),new THREE.Vector3(0,-1,0),0,.4).intersectObject(heads,false);
    assert.equal(seam.length,0,'A learned wall interrupts the real rail bed');
  }finally{world.dispose();}
});

test('a public push rolls attached wheels and grips only after contact and settles before bridge release',()=>{
  const world=createAdventureWorld({balanced:true}),s=snapshot();
  try{
    world.update(s);const trolley=part(world.group,'ballast:trolley:one'),wheel=part(trolley,'Ballast wheel tyre');
    const origin=point(trolley),initialWheel=wheel.parent.rotation.x;
    const winch=part(world.group,'ballast:winch:return'),drum=part(winch,'Ballast return drum');
    const initialDrum=drum.rotation.x;
    const after=push(s,{open:true}),before=JSON.stringify(after);world.update(after);
    const action=world.ballastAction();assert.equal(action.kind,'push');assert.equal(action.fromCell,23);assert.equal(action.toCell,24);
    assert.equal(world.ballastPending(),true);assert.ok(point(trolley).distanceTo(origin)<1e-9);
    world.animate(0,.1,{activeBallast:{tick:1,phase:.39}});
    assert.equal(world.ballastAction().progress,0);assert.ok(point(trolley).distanceTo(origin)<1e-9);
    const target=new THREE.Vector3();assert.equal(world.ballastAnchor('push',target,-1),true);
    const heading=action.heading,forward=new THREE.Vector3(Math.sin(heading),0,Math.cos(heading));
    assert.ok(Math.abs(target.clone().sub(point(trolley)).dot(forward)+1.2)<1e-6);
    assert.ok(Math.abs(target.y-.95)<1e-6);
    world.animate(.63,.1,{activeBallast:{tick:1,phase:.63}});world.group.updateMatrixWorld(true);
    assert.ok(Math.abs(world.ballastAction().progress-.5)<1e-9);
    assert.ok(Math.abs(point(trolley).x-origin.x-1.6)<1e-6);
    assert.notEqual(wheel.parent.rotation.x,initialWheel,'Wheel rotation is driven by actual displacement');
    assert.notEqual(drum.rotation.x,initialDrum,'A pushed load must pay its real tether out from the winch drum');
    assert.ok(new THREE.Box3().setFromObject(part(world.group,'Bridge deck')).max.y>1,'The observed-open bridge remains raised while the load moves');
    world.animate(.86,.1,{activeBallast:{tick:1,phase:.86}});
    assert.equal(world.ballastPending(),true,'Pressure settlement follows the completed movement');
    world.animate(1,.1,{activeBallast:{tick:1,phase:1}});
    assert.equal(world.ballastPending(),false);
    world.animate(2,1,{});world.group.updateMatrixWorld(true);
    assert.ok(new THREE.Box3().setFromObject(part(world.group,'Bridge deck')).max.y<.2);
    assert.equal(JSON.stringify(after),before);
  }finally{world.dispose();}
});

test('a remembered one-cell return uses the actual winch and tether without refreshing sight or inventing a route',()=>{
  const world=createAdventureWorld({balanced:true}),s=snapshot();
  try{
    world.update(s);const pushed=push(s);world.update(pushed);world.animate(1,1,{activeBallast:{tick:1,phase:1}});
    const returned=structuredClone(pushed);returned.tick=2;returned.currentCell=8;returned.visibleCells=[8,9,15];
    returned.adventure.activity={kind:'return',cell:8,tick:2};returned.adventure.ballast.pendingReturns=0;
    Object.assign(returned.adventure.ballast.trolleys[0],{cell:23,lastMovedTick:2,lastSeenTick:1});
    world.update(returned);const action=world.ballastAction();assert.equal(action.kind,'return');assert.equal(action.fromCell,24);
    assert.equal(action.toCell,23);assert.equal(action.currentlyVisible,false);
    const trolley=part(world.group,'ballast:trolley:one'),winch=part(world.group,'ballast:winch:return');
    const grip=new THREE.Vector3();assert.equal(world.ballastAnchor('return',grip),true);const start=grip.clone();
    world.animate(1.63,.1,{activeBallast:{tick:2,phase:.63}});
    assert.equal(world.ballastAnchor('return',grip),true);assert.ok(grip.distanceTo(start)>.3,'The hand target belongs to the turning crank');
    assert.ok(part(winch,'Ballast return drum').rotation.x!==0);
    assert.ok(part(world.group,'ballast:tether:one').visible,'A disclosed mechanical route connects winch and returning load');
    assert.equal(trolley.userData.lastSeenTick,1);assert.equal(trolley.userData.currentlyVisible,false);
    world.animate(2,1,{activeBallast:{tick:2,phase:1}});
    assert.ok(point(trolley).distanceTo(new THREE.Vector3(-3.2,0,0))<1e-6);
    const unknown=structuredClone(returned);unknown.runToken='unknown-connection';unknown.adventure.ballast.railCells=[23,24];
    unknown.cells=unknown.cells.filter(c=>[8,23,24].includes(c.cell));
    unknown.cells.forEach(c=>c.neighbors=c.neighbors.filter(id=>[8,23,24].includes(id)));world.update(unknown);
    assert.equal(world.group.getObjectByName('ballast:tether:one')?.visible??false,false,'No guessed cable crosses unknown topology');
  }finally{world.dispose();}
});

test('the weighing rails carry the real wheels while a wrong load cannot fabricate pressure approval',()=>{
  const s=snapshot();s.adventure.ballast.plates[1].cell=24;
  const world=createAdventureWorld({balanced:true});
  try{
    world.update(s);const plate=part(world.group,'ballast:plate:heavy'),platen=part(plate,'Ballast weighing platen');
    const trolley=part(world.group,'ballast:trolley:one');
    world.update(push(s));world.animate(.86,.1,{activeBallast:{tick:1,phase:.86}});
    assert.equal(platen.position.y,0,'The physical roll completes before the bed settles');
    world.animate(.93,.1,{activeBallast:{tick:1,phase:.93}});assert.ok(platen.position.y<-.005);
    assert.equal(world.ballastPending(),true);
    world.animate(1,.1,{activeBallast:{tick:1,phase:1}});world.group.updateMatrixWorld(true);
    assert.ok(Math.abs(platen.position.y+.022)<1e-9);
    assert.equal(part(plate,'Ballast observed pressure latch').rotation.x,.12,'A single block is a real wrong-weight load on a double socket');
    const heads=part(world.group,'ballast-rail-heads'),beds=part(world.group,'ballast-rail-beds');
    for(const wheel of trolley.getObjectsByProperty('name','Ballast wheel tyre')){
      const centre=point(wheel);
      const contact=new THREE.Raycaster(centre,new THREE.Vector3(0,-1,0),.15,.4).intersectObjects([plate,heads,beds],true)[0];
      assert.ok(contact);assert.ok(Math.abs(centre.y-.24-contact.point.y)<.008,'The rolling surface cannot remain fixed through a depressed weighing bed');
    }
    assert.ok(new THREE.Box3().setFromObject(part(world.group,'Bridge deck')).max.y>1);
  }finally{world.dispose();}
});

test('return cables keep their attached hook and disclosed corners throughout a one-cell reverse',()=>{
  const world=createAdventureWorld({balanced:true}),s=snapshot();
  try{
    world.update(s);const pushed=push(s);world.update(pushed);world.animate(1,.1,{activeBallast:{tick:1,phase:1}});
    const returned=structuredClone(pushed);returned.tick=2;returned.currentCell=8;returned.adventure.activity={kind:'return',cell:8,tick:2};
    Object.assign(returned.adventure.ballast.trolleys[0],{cell:23,lastMovedTick:2,lastSeenTick:1});
    returned.adventure.ballast.pendingReturns=0;world.update(returned);
    const tether=part(world.group,'ballast:tether:one'),cable=part(tether,'Ballast return tether'),matrix=new THREE.Matrix4();
    const trolley=part(world.group,'ballast:trolley:one'),known=new Set(returned.cells.map(c=>c.cell));let hookName=null;
    for(const phase of [0,.40,.51,.63,.75,.86,1]){
      world.animate(phase,.1,{activeBallast:{tick:2,phase}});world.group.updateMatrixWorld(true);
      cable.getMatrixAt(cable.count-1,matrix);
      const end=new THREE.Vector3(0,.5,0).applyMatrix4(matrix).applyMatrix4(cable.matrixWorld);
      const hook=trolley.children.find(c=>c.name.startsWith('Ballast tow eye ')&&point(c).distanceTo(end)<1e-5);
      assert.ok(hook,'The final cable endpoint stays on a real attached tow eye');
      if(hookName===null)hookName=hook.name;else assert.equal(hook.name,hookName,'The cable cannot detach and jump between drawbars');
      for(let i=0;i<cable.count;i++){
        cable.getMatrixAt(i,matrix);
        for(let step=0;step<=12;step++){
          const p=new THREE.Vector3(0,step/12-.5,0).applyMatrix4(matrix).applyMatrix4(cable.matrixWorld);
          const id=Math.floor(p.z/3.2+3.5)*7+Math.floor(p.x/3.2+3.5);
          assert.ok(known.has(id),'The returned cable cannot shortcut across an undisclosed corner');
        }
      }
    }
    assert.equal(world.interactionObject(8),part(world.group,'ballast:winch:return'));
    assert.equal(world.interactionAnchor(8,new THREE.Vector3()),false,'Reading the winch plaque cannot claim crank contact');
  }finally{world.dispose();}
});

test('the harbour lifting span stands on learned rail beds and leaves the real central passages open',()=>{
  const world=createAdventureWorld({balanced:true}),s=snapshot();
  try{
    world.update(s);const gantry=part(world.group,'ballast:gantry');world.group.updateMatrixWorld(true);
    const shoes=gantry.getObjectsByProperty('name','Harbour gantry shoe');assert.equal(shoes.length,4);
    const rails=new Set(s.adventure.ballast.railCells);
    for(const shoe of shoes){
      const box=new THREE.Box3().setFromObject(shoe),p=point(shoe);
      const id=Math.floor(p.z/3.2+3.5)*7+Math.floor(p.x/3.2+3.5);
      assert.ok(rails.has(id),'A heavy gantry foot needs a disclosed supporting rail tile');
      assert.ok(Math.abs(box.min.y)<.01);
      const centre=cellPosition(id,7,7);
      assert.ok(Math.abs(p.x-centre.x)>1.1&&Math.abs(p.z-centre.z)>1.1,'Shoes stay outside the central cardinal walking lanes');
    }
    const unknown=snapshot();unknown.runToken='single-known-rail';unknown.adventure.ballast.railCells=[24];world.update(unknown);
    assert.equal(world.group.getObjectByName('ballast:gantry'),undefined,'No span can imply an undisclosed rail continuation');
  }finally{world.dispose();}
});

test('the observed bridge stays mechanically latched after a later return unloads its socket',()=>{
  const s=snapshot();s.adventure.ballast.plates[0].cell=24;
  for(const key of ['world','seed','solution','releaseProof'])Object.defineProperty(s,key,{get(){throw new Error(`Private ${key} read`);}});
  const world=createAdventureWorld({balanced:true});
  try{
    world.update(s);const loaded=push(s,{open:true});loaded.adventure.ballast.plates[0].engaged=true;
    world.update(loaded);world.animate(1,1,{activeBallast:{tick:1,phase:1},reducedMotion:true});world.group.updateMatrixWorld(true);
    const pawl=part(world.group,'Ballast bridge retaining pawl');assert.equal(pawl.rotation.z,-.12);
    const trolley=part(world.group,'ballast:trolley:one'),position=world.ballastAction().position;
    assert.deepEqual(position,{x:point(trolley).x,y:point(trolley).y,z:point(trolley).z});
    assert.ok(position.y<0,'Audio receives the actual settled root, not a cell-centre reconstruction');
    const returned=structuredClone(loaded);returned.tick=2;returned.currentCell=8;returned.adventure.activity={kind:'return',cell:8,tick:2};
    Object.assign(returned.adventure.ballast.trolleys[0],{cell:23,lastMovedTick:2,lastSeenTick:1});
    returned.adventure.ballast.plates[0].engaged=false;returned.adventure.ballast.pendingReturns=0;
    world.update(returned);world.animate(2,1,{activeBallast:{tick:2,phase:1},reducedMotion:true});world.group.updateMatrixWorld(true);
    assert.equal(pawl.rotation.z,-.12,'An unloaded socket cannot invent an unlatched bridge');
    assert.ok(new THREE.Box3().setFromObject(part(world.group,'Bridge deck')).max.y<.1);
  }finally{world.dispose();}
});

test('only an ordered public push frame can claim a shown move before checkpoint recovery',()=>{
  const s=snapshot(),world=createAdventureWorld({balanced:true});
  try{
    world.update(s);const pushed=push(s),recovered=structuredClone(pushed);recovered.tick=2;recovered.currentCell=8;recovered.visibleCells=[8,9,15];
    recovered.adventure.activity={kind:'recover',cell:8,tick:2};world.update(recovered);
    assert.equal(world.ballastAction(),null,'A recovery-only snapshot cannot fabricate an unseen completed pushing performance');
    assert.equal(world.diagnostics().ballast.unmatchedMoves,1,'The missing action remains observable as an integration gap');
    // The host must supply this actual public intermediate frame in order.
    // This fixture proves consumption, not that the current host emits it.
    world.update({...s,runToken:'ordered-public-frames'});
    world.update({...pushed,runToken:'ordered-public-frames'});
    const action=world.ballastAction();assert.equal(action.kind,'push');assert.equal(action.tick,1);
    assert.equal(action.progress,0);assert.equal(action.position.x,-3.2);
    world.animate(1,.1,{activeBallast:{tick:1,phase:1}});
    world.update({...recovered,runToken:'ordered-public-frames'});
    assert.equal(world.ballastPending(),false);assert.equal(world.diagnostics().ballast.unmatchedMoves,0);
  }finally{world.dispose();}
});
