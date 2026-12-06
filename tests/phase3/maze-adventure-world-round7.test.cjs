'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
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
function snapshot(ids,{width=5,height=5,blockedEdges=[],...extra}={}){
  const edges=new Set(blockedEdges.flatMap(([a,b])=>[`${a}:${b}`,`${b}:${a}`]));
  return{runToken:'world-round7',tick:0,width,height,currentCell:ids[0],doors:[],exitCell:null,
    cells:ids.map(cell=>({cell,blocked:false,neighbors:ids.filter(other=>Math.abs(other%width-cell%width)
      +Math.abs(Math.floor(other/width)-Math.floor(cell/width))===1&&!edges.has(`${cell}:${other}`))})),
    adventure:{dials:[],inscriptions:[],landmarks:[],coverCells:[],bridge:null},...extra};
}
function solidHits(world,eye,subject){
  world.group.updateMatrixWorld(true);
  const direction=subject.clone().sub(eye),distance=direction.length();
  return new THREE.Raycaster(eye,direction.normalize(),0,distance-.03).intersectObject(world.group,true).filter(hit=>{
    for(let item=hit.object;item;item=item.parent)if(!item.visible)return false;
    return !hit.object.material.transparent;
  });
}
function endpoint(mesh,sign){return mesh.localToWorld(new THREE.Vector3(0,sign*.5,0));}
function position(object){return object.getWorldPosition(new THREE.Vector3());}
function requirePart(root,name){const part=root.getObjectByName(name);assert.ok(part,`Missing physical part: ${name}`);return part;}

test('cover remains a real shelter when the disclosed foreground facade cuts above its shared parapet',()=>{
  const frame=snapshot([2,3,4,7,8,9,12,13,14,17,18,19],{currentCell:8,blockedEdges:[[7,12],[8,13],[9,14]]});
  frame.adventure.landmarks=[{id:'archive',style:'archive',cells:[2,3,4,7,8,9]},
    {id:'pump',style:'orrery',cells:[13,14,18,19]}];
  frame.adventure.coverCells=[8];
  const world=createAdventureWorld({balanced:true}),p=cellPosition(8,5,5),before=JSON.stringify(frame);
  try{
    world.update(frame);
    const face=new THREE.Vector3(p.x,1.13,p.z);
    // The larger installed pump bay correctly blocks an uncut lower view.
    // The approved facade cut must clear actual triangles at a normal pitch,
    // while preserving this same physical cover and the shared stone sill.
    const radius=Math.hypot(7,8.2,12.2),bearing=Math.hypot(7,12.2),pitch=.66;
    const eye=new THREE.Vector3(p.x+7/bearing*Math.cos(pitch)*radius,.55+Math.sin(pitch)*radius,p.z+12.2/bearing*Math.cos(pitch)*radius);
    assert.ok(solidHits(world,eye,face).length,'The test begins with a real foreground obstruction');
    const cuts=world.cameraWallHits(eye,[face]);assert.ok(cuts.length);
    world.setCameraCutaways(cuts);
    const spectator=solidHits(world,eye,face);
    assert.equal(spectator.length,0,`The actual eye ray is masked by ${spectator.map(h=>h.object.name).join(', ')}`);
    const lowEye=solidHits(world,new THREE.Vector3(p.x,1.1,p.z+4),new THREE.Vector3(p.x,1.1,p.z));
    assert.ok(lowEye.some(hit=>['cover-masses','broad-leaves','reeds','woodwork'].includes(hit.object.name)),
      'The same pocket must retain physical foliage/screen concealment at a searching creature’s level');
    const sill=solidHits(world,new THREE.Vector3(p.x,.3,p.z+4),new THREE.Vector3(p.x,.3,p.z));
    assert.ok(sill.some(hit=>['masonry','cornices'].includes(hit.object.name)),'The cut leaves the real shared boundary below it');
    assert.equal(JSON.stringify(frame),before);
  }finally{world.dispose();}
});

test('the wheel drives a connected crank and piston only during its existing hand-contact phase',()=>{
  const frame=snapshot([0,1,2,5,6,7,10,11,12],{currentCell:6});
  frame.adventure.dials=[{id:'test',cell:6,symbol:'tide',setting:0,modulus:3}];
  const world=createAdventureWorld({balanced:true});
  try{
    world.update(frame);world.animate(0,0,{reducedMotion:true});
    const root=requirePart(world.group,'dial:test'),pin=requirePart(root,'Sluice crank pin'),
      rod=requirePart(root,'Sluice connecting rod'),crosshead=requirePart(root,'Sluice piston crosshead');
    world.group.updateMatrixWorld(true);
    const initial=position(pin),grip0=new THREE.Vector3();world.interactionAnchor(6,grip0);
    const p=cellPosition(6,5,5);
    assert.ok(grip0.distanceTo(new THREE.Vector3(p.x+1.11,.98,p.z-.39))<1e-6,'Existing moving hand grip is preserved');
    const changed=structuredClone(frame);changed.tick=1;changed.adventure.dials[0].setting=1;
    world.update(changed);world.animate(.2,.2,{activeMechanism:{cell:6,phase:.2}});world.group.updateMatrixWorld(true);
    assert.ok(position(pin).distanceTo(initial)<1e-6,'The mechanism must wait for actual hand contact');
    for(const phase of [.4,.6,.86,1]){
      world.animate(phase,.2,{activeMechanism:{cell:6,phase}});world.group.updateMatrixWorld(true);
      assert.ok(endpoint(rod,1).distanceTo(position(pin))<1e-5,'Rod remains attached to its crank');
      assert.ok(endpoint(rod,-1).distanceTo(position(crosshead))<1e-5,'Rod remains attached to its sliding piston');
    }
    assert.ok(position(pin).distanceTo(initial)>.3,'The visible transmission follows the real wheel turn');
  }finally{world.dispose();}
});

test('bridge suspension stays attached through lowering and respects the existing release hold',()=>{
  const frame=snapshot([6,7,8,11,12,13,16,17,18]);
  frame.doors=[{id:'bridge',a:12,b:13,open:false}];frame.adventure.bridge={...frame.doors[0]};
  const world=createAdventureWorld({balanced:true});
  try{
    world.update(frame);world.group.updateMatrixWorld(true);
    const bridge=requirePart(world.group,'door:bridge'),deck=requirePart(bridge,'Bridge deck'),
      attachments=[-1,1].map(side=>requirePart(bridge,`Bridge deck attachment ${side}`)),
      cables=[-1,1].map(side=>requirePart(bridge,`Bridge suspension cable ${side}`)),
      returns=[-1,1].map(side=>requirePart(bridge,`Bridge return cable ${side}`));
    const initial=attachments.map(position),counter=requirePart(bridge,'Bridge counterweight 1'),weightStart=position(counter).y;
    const ropeLength=cables.map((c,i)=>c.scale.y+returns[i].scale.y);
    const open=structuredClone(frame);open.doors[0].open=true;open.adventure.bridge.open=true;
    world.update(open);world.animate(.1,.5,{holdBridge:true});world.group.updateMatrixWorld(true);
    assert.ok(position(attachments[0]).distanceTo(initial[0])<1e-6,'The bridge cannot lower before completed wheel contact');
    assert.equal(world.bridgePending(),true);
    for(let n=0;n<5;n++){
      world.animate(n*.2,.2,{});world.group.updateMatrixWorld(true);
      for(let i=0;i<2;i++)assert.ok(endpoint(cables[i],-1).distanceTo(position(attachments[i]))<1e-5,
        'Suspension attaches to the actual moving deck, not a detached effect');
      for(let i=0;i<2;i++)assert.ok(Math.abs(cables[i].scale.y+returns[i].scale.y-ropeLength[i])<1e-6,
        'Each hanging counterweight preserves the physical suspension length');
    }
    world.animate(2,1,{reducedMotion:true});world.group.updateMatrixWorld(true);
    assert.equal(world.bridgePending(),false);
    assert.ok(position(counter).y>weightStart+.5,'The opposite load moves as the span lowers');
    const deckBounds=new THREE.Box3().setFromObject(deck);
    assert.ok(Math.abs(deckBounds.max.y)<.035,'The open span meets the real ground plane');
  }finally{world.dispose();}
});

test('floor, reservoir and exit construction cannot expose an undisclosed walking surface',()=>{
  const frame=snapshot([6,7,11,12]);frame.exitCell=12;
  const before=JSON.stringify(frame),world=createAdventureWorld({balanced:true});
  try{
    world.update(frame);world.group.updateMatrixWorld(true);
    const plaque=requirePart(world.group,'Tideglass exit landing plaque'),beacon=requirePart(world.group,'Exit harbour beacon');
    const plaqueBounds=new THREE.Box3().setFromObject(plaque),beaconBounds=new THREE.Box3().setFromObject(beacon),p=cellPosition(12,5,5);
    assert.ok(plaqueBounds.min.y>=-.08&&plaqueBounds.max.y<=.06,'Arrival stays on the same physical deck');
    assert.ok(beaconBounds.min.y<=.035&&beaconBounds.max.y>1.5,'The beacon has a grounded support');
    assert.ok(beaconBounds.min.x>=p.x-1.6&&beaconBounds.max.x<=p.x+1.6&&beaconBounds.min.z>=p.z-1.6&&beaconBounds.max.z<=p.z+1.6);
    for(const cell of [6,7,11,12,8,13]){
      const at=cellPosition(cell,5,5),hits=new THREE.Raycaster(new THREE.Vector3(at.x,5,at.z),new THREE.Vector3(0,-1,0),0,15)
        .intersectObject(world.group,true).filter(hit=>!hit.object.material.transparent);
      assert.ok(hits.length>0);
      if(frame.cells.some(c=>c.cell===cell))assert.ok(Math.abs(hits[0].point.y)<.065,`Public cell ${cell} stays level`);
      else assert.ok(hits[0].point.y<-.75,`Undisclosed cell ${cell} must remain below walkable grade`);
    }
    assert.deepEqual(world.diagnostics().renderedCells,[6,7,11,12]);assert.equal(JSON.stringify(frame),before);
    world.update({...frame,runToken:'unseen-exit',exitCell:null});
    assert.equal(world.group.getObjectByName('Exit harbour beacon'),undefined,'A restart cannot retain an unknown destination');
  }finally{world.dispose();}
});

test('rebuilt world pools upload only complete active prefixes across shrink, empty and regrow',()=>{
  const world=createAdventureWorld({balanced:true});
  try{
    for(const [index,ids]of [[0,[6,7,11,12]],[1,[6]],[2,[]],[3,[6,7,8,11,12,13]]]){
      const frame=snapshot(ids,{runToken:index===2?'cleared':'world-round7',currentCell:ids[0]??6});
      const previous=new Map();world.group.traverse(node=>{if(node.isInstancedMesh)previous.set(node,node.instanceMatrix.version);});
      world.update(frame);
      world.group.children[0].traverse(node=>{
        if(!node.isInstancedMesh)return;
        if(node.count===0){if(previous.has(node))assert.equal(node.instanceMatrix.version,previous.get(node),'Empty storage is not dirtied');return;}
        for(const attribute of [node.instanceMatrix,node.instanceColor].filter(Boolean))
          assert.deepEqual(attribute.updateRanges,[{start:0,count:node.count*attribute.itemSize}],
            `${node.name}: every live value, and no unused capacity, belongs to the replacement upload`);
      });
      assert.equal(world.diagnostics().capacityDrops,0);
    }
  }finally{world.dispose();}
});
