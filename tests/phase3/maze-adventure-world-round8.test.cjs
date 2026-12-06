'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const threeUrl=pathToFileURL(path.join(path.dirname(require.resolve('three')),'three.module.js')).href;
let THREE,createAdventureWorld,createExplorer,createWarden,adventureExplorerPose,savedDocument;
async function browserModule(name){
  const source=fs.readFileSync(path.resolve(__dirname,'../../public/ai-maze-escape',name),'utf8')
    .replace("'./vendor/three.module.js'",JSON.stringify(threeUrl));
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}
before(async()=>{
  savedDocument=global.document;
  global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}})})};
  THREE=await import(threeUrl);
  ({createAdventureWorld}=await browserModule('adventure-world.js'));
  ({createExplorer,createWarden}=await browserModule('characters.js'));
  ({adventureExplorerPose}=await browserModule('adventure-pose.js'));
});
after(()=>{global.document=savedDocument;});
function frame(ids=[6,7,8,11,12,13,16,17,18]){
  return{runToken:'round8',tick:0,width:5,height:5,currentCell:12,exitCell:null,doors:[],visibleCells:[...ids],
    travelledRoute:[6,11,12],cells:ids.map(cell=>({cell,blocked:false,neighbors:ids.filter(other=>
      Math.abs(other%5-cell%5)+Math.abs(Math.floor(other/5)-Math.floor(cell/5))===1)})),
    adventure:{dials:[],inscriptions:[],landmarks:[],coverCells:[],bridge:null},threats:[]};
}
function hits(world,eye,target){
  world.group.updateMatrixWorld(true);
  const direction=target.clone().sub(eye),distance=direction.length();
  return new THREE.Raycaster(eye,direction.normalize(),0,distance-.025).intersectObject(world.group,true).filter(hit=>{
    for(let n=hit.object;n;n=n.parent)if(!n.visible)return false;
    return !hit.object.material.transparent;
  });
}
function point(object){return object.getWorldPosition(new THREE.Vector3());}
function part(object,name){const found=object.getObjectByName(name);assert.ok(found,`Missing ${name}`);return found;}

test('the real Thornback pupils cannot see Pip’s concealed eyes or helmet from the legal adjacent approaches',t=>{
  const s=frame();s.adventure.coverCells=[12];
  const world=createAdventureWorld({balanced:true}),pip=adventureExplorerPose(createExplorer({balanced:true,adventure:true})),
    guardian=createWarden({balanced:true,adventure:true});
  pip.group.scale.setScalar(1.12);guardian.group.scale.setScalar(1.02);
  try{
    world.update(s);pip.update({time:1,delta:1/60,presentationDelta:1/60,reducedMotion:true,moving:false,heading:0,hidden:true});
    pip.group.updateMatrixWorld(true);
    const head=part(pip.group,'curious head'),headBounds=new THREE.Box3().setFromObject(head);
    const helmet=headBounds.getCenter(new THREE.Vector3());helmet.y=headBounds.max.y-.045;
    const targets=[point(part(pip.group,'eye -1')),point(part(pip.group,'eye 1')),helmet];
    const mask=part(guardian.group,'warden mask'),pupils=[-1,1].map(side=>{
      const root=part(guardian.group,`rooted guardian pupil root ${side}`);
      const mesh=part(guardian.group,`rooted guardian readable pupil ${side}`);
      assert.equal(root.parent,mask,'The sight origin remains attached to the articulated mask');
      assert.equal(mesh.parent,root);assert.equal(mesh.isMesh,true);
      return{side,root,mesh};
    }),heightRanges={};
    for(const [x,z] of [[0,3.2],[3.2,0],[0,-3.2],[-3.2,0]]){
      for(const guardianMode of ['patrol','investigate','search','pursue'])for(const reducedMotion of [false,true]){
        guardian.reset();guardian.group.position.set(x,0,z);
        const heading=Math.atan2(-x,-z);guardian.group.rotation.y=heading;
        const key=`${guardianMode}${reducedMotion?' reduced':''}`;
        const range=heightRanges[key]??={min:Infinity,max:-Infinity};
        // A full public search cycle includes eye lead, held side looks,
        // mask inspection and return. Use the same no-hidden-target inputs
        // as the scene while Pip is concealed, in both motion variants.
        for(let i=0;i<=35;i++){
          guardian.update({time:i*.2,presentationDelta:i===0?0:.2,reducedMotion,moving:false,
            travelDistance:0,heading,guardianMode,danger:guardianMode==='pursue'?1:.3,attentionStrength:0});
          guardian.group.updateMatrixWorld(true);
          for(const {side,root,mesh} of pupils){
            const eye=point(mesh);
            assert.ok(eye.toArray().every(Number.isFinite));
            assert.ok(eye.distanceTo(point(root))<1e-10,'The ray starts at the actual rendered pupil');
            range.min=Math.min(range.min,eye.y);range.max=Math.max(range.max,eye.y);
            for(const target of targets)assert.ok(hits(world,eye,target).some(h=>h.object.name==='cover-masses'),
              `Exposed hidden actor from ${key} guardian at ${x},${z}, phase ${i*.2}, eye ${side} y ${eye.y}, target y ${target.y}`);
          }
        }
      }
    }
    t.diagnostic(`Actual connected pupil height ranges in metres: ${JSON.stringify(heightRanges)}`);
    const radius=Math.hypot(7,8.2,12.2),bearing=Math.hypot(7,12.2),basePitch=Math.atan2(8.2,bearing),maxPitch=.68;
    // The rig's crouch can change without moving a sightline endpoint by
    // hand. Try the scene's bounded elevation samples at its normal radius
    // and bearing; both real eyes and the helmet must share a clear view.
    // The replacement bed now supports the camera's normal 39-degree ceiling,
    // rather than requiring Round 8's rejected emergency overhead angle.
    const spectator=Array.from({length:13},(_,i)=>basePitch+(maxPitch-basePitch)*i/12).find(pitch=>{
      const camera=new THREE.Vector3(7/bearing*Math.cos(pitch)*radius,.55+Math.sin(pitch)*radius,12.2/bearing*Math.cos(pitch)*radius);
      return targets.every(target=>hits(world,camera,target).length===0);
    });
    assert.ok(Number.isFinite(spectator)&&spectator<=maxPitch,'An attainable elevated view sees into the real open top');
    t.diagnostic(`Both concealed eyes and the helmet clear at camera pitch ${spectator} radians`);
  }finally{world.dispose();pip.dispose();guardian.dispose();}
});

test('the lower spectator-facing growth still protects actual concealed gaze and peek poses in every approach heading',t=>{
  const world=createAdventureWorld({balanced:true}),s=frame();s.adventure.coverCells=[12];
  const guardian=createWarden({balanced:true,adventure:true});guardian.group.scale.setScalar(1.02);
  let checked=0,maxHelmet=-Infinity;
  try{
    world.update(s);
    for(const heading of [0,Math.PI*.5,Math.PI,-Math.PI*.5]){
      const pip=adventureExplorerPose(createExplorer({balanced:true,adventure:true}));pip.group.scale.setScalar(1.12);
      try{
        for(const [x,z]of [[0,3.2],[3.2,0],[0,-3.2],[-3.2,0]])for(const guardianMode of ['investigate','search','pursue']){
          guardian.reset();guardian.group.position.set(x,0,z);const threatHeading=Math.atan2(-x,-z);
          pip.update({time:0,presentationDelta:0,reducedMotion:true,moving:false,heading,hidden:true,guardianMode,
            attentionHeading:Math.atan2(x,z),attentionStrength:1});
          for(let i=0;i<36;i++){
            const time=i*.2;
            pip.update({time,presentationDelta:.2,moving:false,travelDistance:0,heading,hidden:true,guardianMode,
              attentionHeading:Math.atan2(x,z),attentionStrength:1});
            guardian.update({time,presentationDelta:.2,moving:false,travelDistance:0,heading:threatHeading,guardianMode,
              danger:guardianMode==='pursue'?1:.3,attentionStrength:0});
            pip.group.updateMatrixWorld(true);guardian.group.updateMatrixWorld(true);
            const head=part(pip.group,'curious head'),bounds=new THREE.Box3().setFromObject(head),helmet=bounds.getCenter(new THREE.Vector3());
            helmet.y=bounds.max.y-.045;maxHelmet=Math.max(maxHelmet,helmet.y);
            for(const side of [-1,1])for(const target of [point(part(pip.group,'eye -1')),point(part(pip.group,'eye 1')),helmet]){
              const eye=point(part(guardian.group,`rooted guardian readable pupil ${side}`));
              assert.ok(hits(world,eye,target).some(h=>h.object.name==='cover-masses'),
                `Concealed gaze exposes Pip: heading ${heading}, threat ${x},${z}, ${guardianMode}, t ${time}, pupil ${side} at ${eye.toArray()}, target ${target.toArray()}`);checked++;
            }
          }
        }
      }finally{pip.dispose();}
    }
    t.diagnostic(`${checked} extra real-pupil rays across four Pip headings and full concealed gaze/peek cycles; maximum sampled helmet target y=${maxHelmet}`);
  }finally{world.dispose();guardian.dispose();}
});

test('disclosed occupant passage bends rooted rushes and releases them without removing the shelter',()=>{
  const s=frame();s.adventure.coverCells=[12];
  const world=createAdventureWorld({balanced:true});
  try{
    world.update(s);const plants=part(world.group,'cover-masses'),count=plants.count;
    const baseline=Array.from(plants.instanceMatrix.array.slice(0,count*16));
    const actors={explorer:{position:{x:3.2,y:0,z:3.2},hidden:false,moving:false},
      guardians:[{position:{x:0,y:0,z:0},radius:1.16}],arrival:{result:null,elapsedSeconds:0},reducedMotion:true};
    const before=JSON.stringify(actors);world.presentActors(.2,actors);
    assert.equal(plants.count,count);assert.equal(plants.visible,true);
    const occupied=Array.from(plants.instanceMatrix.array.slice(0,count*16));
    assert.notDeepEqual(occupied,baseline,'Foliage responds to the actual displayed body instead of swallowing it rigidly');
    for(let i=0;i<count;i++)for(const component of [12,13,14])assert.equal(occupied[i*16+component],baseline[i*16+component],
      'The rooted plant base cannot teleport out of the way');
    assert.equal(JSON.stringify(actors),before,'Presentation inputs remain immutable');
    const discovered=structuredClone(s);discovered.tick=1;discovered.cells.find(c=>c.cell===18).neighbors.push(19);
    discovered.cells.push({cell:19,blocked:false,neighbors:[18]});world.update(discovered);
    world.presentActors(0,{...actors,reducedMotion:false});
    assert.deepEqual(Array.from(plants.instanceMatrix.array.slice(0,count*16)),occupied,
      'A public disclosure cannot snap an occupied plant back through the body');
    world.presentActors(.2,{...actors,guardians:[]});
    assert.deepEqual(Array.from(plants.instanceMatrix.array.slice(0,count*16)),baseline,'Reduced-motion departure restores the same physical shelter');
  }finally{world.dispose();}
});

test('pressure transmission connects only a stable disclosed route and cannot open the bridge from a dial pulse',()=>{
  const s=frame();s.adventure.dials=[{id:'tide',cell:6,symbol:'tide',setting:0,modulus:3,lastTurnTick:-1}];
  s.adventure.coverCells=[7];
  s.doors=[{id:'bridge',a:12,b:13,open:false}];s.adventure.bridge={...s.doors[0]};
  const world=createAdventureWorld({balanced:true});
  try{
    world.update(s);const line=part(world.group,'pressure:tide'),pipes=part(line,'Sluice pressure conduit');
    assert.ok(!world.diagnostics().pressureLines[0].route.includes(7),'An available exposed service route keeps the pressure chain out of opaque cover');
    world.group.updateMatrixWorld(true);
    const known=new Set(s.cells.map(c=>c.cell)),matrix=new THREE.Matrix4();
    for(let i=0;i<pipes.count;i++){
      pipes.getMatrixAt(i,matrix);
      for(const t of [-.5,-.25,0,.25,.5]){
        const p=new THREE.Vector3(0,t,0).applyMatrix4(matrix).applyMatrix4(pipes.matrixWorld);
        const x=Math.floor(p.x/3.2+2.5),z=Math.floor(p.z/3.2+2.5);
        assert.ok(known.has(z*5+x),'Actual line geometry cannot cross an undisclosed cell');
      }
    }
    const marker=part(line,'Pressure inspection shuttle'),before=point(marker);
    const turned=structuredClone(s);turned.tick=1;turned.adventure.dials[0].setting=1;turned.adventure.dials[0].lastTurnTick=1;
    world.update(turned);world.animate(.2,.2,{activeMechanism:{cell:6,phase:.2}});world.group.updateMatrixWorld(true);
    assert.ok(point(marker).distanceTo(before)<1e-6,'Transmission waits for hand contact');
    world.animate(.7,.2,{activeMechanism:{cell:6,phase:.7}});world.group.updateMatrixWorld(true);
    assert.ok(point(marker).distanceTo(before)>.5,'A visible intermediate response progresses along the physical line');
    assert.equal(world.bridgePending(),false);
    const deck=part(world.group,'Bridge deck');assert.ok(new THREE.Box3().setFromObject(deck).max.y>1,
      'A public dial turn alone cannot invent bridge release');
    const invalidated=structuredClone(turned);
    invalidated.cells.find(c=>c.cell===6).neighbors=[];world.update(invalidated);
    assert.equal(line.visible,false,'A formerly disclosed connection cannot persist through corrected public topology');
    const disconnected=frame([6,8,12,13,18]);disconnected.runToken='isolated-control';
    disconnected.adventure.dials=structuredClone(s.adventure.dials);disconnected.doors=s.doors;disconnected.adventure.bridge=s.adventure.bridge;
    world.update(disconnected);
    assert.equal(world.group.getObjectByName('pressure:tide'),undefined,'No guessed private route joins disconnected public endpoints');
  }finally{world.dispose();}
});

test('the refuge closes behind actual arrival without moving Pip, closing its open front or celebrating an approach',()=>{
  const s=frame();s.exitCell=12;s.result={reason:'escape',kind:'win'};
  const world=createAdventureWorld({balanced:true});
  try{
    world.update(s);const refuge=world.arrivalObject();assert.ok(refuge);
    const shutter=part(refuge,'Refuge storm shutter -1'),hood=part(refuge,'Refuge beacon hood');
    const actors={explorer:{position:{x:0,y:0,z:1},hidden:false,moving:true},guardians:[],
      arrival:{result:null,elapsedSeconds:0},reducedMotion:false};
    world.presentActors(.2,actors);const open=shutter.rotation.y,closedHood=hood.rotation.x;
    world.presentActors(.2,{...actors,arrival:{result:s.result,elapsedSeconds:2}});
    assert.equal(shutter.rotation.y,open,'The defensive position gate rejects an early success flag');
    const arrived={...actors,explorer:{position:{x:0,y:0,z:0},hidden:false,moving:false},arrival:{result:s.result,elapsedSeconds:.7}};
    const before=JSON.stringify(arrived);world.presentActors(.2,arrived);
    assert.ok(Math.abs(shutter.rotation.y-open)>.1,'Actual arrival visibly starts the protective closure');
    world.presentActors(.2,{...arrived,arrival:{result:s.result,elapsedSeconds:1.6}});world.group.updateMatrixWorld(true);
    assert.ok(Math.abs(shutter.rotation.y-open)>1.3);assert.notEqual(hood.rotation.x,closedHood);
    assert.equal(JSON.stringify(arrived),before);
    const centre=new THREE.Vector3(0,.9,0),front=new THREE.Vector3(0,.9,2.3);
    assert.equal(hits(world,front,centre).filter(h=>h.object.name.startsWith('Refuge')).length,0,'The completed refuge keeps an open front');
    const down=new THREE.Raycaster(new THREE.Vector3(0,.5,0),new THREE.Vector3(0,-1,0),0,2).intersectObject(refuge,true)[0];
    assert.ok(down&&Math.abs(down.point.y)<.065,'The existing arrival deck does not become an invented lift journey');
  }finally{world.dispose();}
});
