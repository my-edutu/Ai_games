'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const threeUrl=pathToFileURL(path.join(path.dirname(require.resolve('three')),'three.module.js')).href;
let THREE,createAdventureWorld,savedDocument;
before(async()=>{
  savedDocument=global.document;
  global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}})})};
  THREE=await import(threeUrl);
  const source=fs.readFileSync(path.resolve(__dirname,'../../public/ai-maze-escape/adventure-world.js'),'utf8')
    .replace("'./vendor/three.module.js'",JSON.stringify(threeUrl));
  ({createAdventureWorld}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`));
});
after(()=>{global.document=savedDocument;});
function snapshot(style='landing',ids=[6,7,8,11,12,13,16,17,18]){
  return{runToken:'composition',tick:0,width:5,height:5,currentCell:12,exitCell:null,doors:[],visibleCells:[...ids],
    travelledRoute:[6,11,12],cells:ids.map(cell=>({cell,blocked:false,neighbors:ids.filter(other=>
      Math.abs(other%5-cell%5)+Math.abs(Math.floor(other/5)-Math.floor(cell/5))===1)})),
    adventure:{dials:[],inscriptions:[],landmarks:[{id:'public-room',style,cells:[...ids]}],coverCells:[],bridge:null},threats:[]};
}
function boundsOfInstance(object,index){
  if(!object.geometry.boundingBox)object.geometry.computeBoundingBox();
  const matrix=new THREE.Matrix4();object.getMatrixAt(index,matrix);matrix.premultiply(object.matrixWorld);
  return object.geometry.boundingBox.clone().applyMatrix4(matrix);
}
function instances(object){return Array.from({length:object.count},(_,index)=>({index,box:boundsOfInstance(object,index)}));}
function opaqueHits(world,a,b){
  world.group.updateMatrixWorld(true);const direction=b.clone().sub(a),length=direction.length();
  return new THREE.Raycaster(a,direction.normalize(),.001,length-.001).intersectObject(world.group,true).filter(hit=>{
    for(let o=hit.object;o;o=o.parent)if(!o.visible)return false;
    return !hit.object.material.transparent;
  });
}
function knownAt(s,x,z){
  const col=Math.floor(x/3.2+s.width/2),row=Math.floor(z/3.2+s.height/2);
  return s.cells.find(c=>c.cell===row*s.width+col&&!c.blocked);
}

test('cover roots share a broken soil bed, with staggered stands and an empty body pocket instead of the rejected even ring',()=>{
  const world=createAdventureWorld({balanced:true}),s=snapshot();s.adventure.coverCells=[12];
  try{
    world.update(s);world.group.updateMatrixWorld(true);
    const rushes=world.group.getObjectByName('cover-masses'),matrix=new THREE.Matrix4(),roots=[],crowns=[];
    for(let i=0;i<rushes.count;i++){
      rushes.getMatrixAt(i,matrix);const root=new THREE.Vector3().setFromMatrixPosition(matrix);roots.push(root);
      crowns.push(boundsOfInstance(rushes,i).max.y);
      const below=new THREE.Raycaster(root.clone().add(new THREE.Vector3(0,.025,0)),new THREE.Vector3(0,-1,0),0,.18)
        .intersectObject(world.group,true).filter(h=>['bedrock','masonry','flagstones','floorboards'].includes(h.object.name));
      assert.ok(below.length,`Root ${i} has actual ground or soil beneath it`);
    }
    const radii=roots.map(p=>Math.hypot(p.x,p.z));
    assert.ok(Math.max(...radii)-Math.min(...radii)>.20,'The eight equal-radius wall panels were replaced, not reskinned');
    assert.ok(Math.max(...crowns)-Math.min(...crowns)>.30,'Distinct rooted stands have different crowns');
    // These are authored-layout checks, not an aesthetic pass. The retained
    // actual-rig test separately proves all guardian rays and attainable view.
    for(const y of [.35,.8,1.15])for(const [x,z]of [[0,0],[.18,0],[-.18,0],[0,.18],[0,-.18]]){
      const start=new THREE.Vector3(x,y,z),top=new THREE.Vector3(x,3.1,z);
      assert.equal(opaqueHits(world,start,top).filter(h=>h.object===rushes).length,0,'The crouching pocket has a genuine open crown');
    }
    const bed=world.group.userData.coverBeds?.find(b=>b.cell===12);assert.ok(bed,'A disclosed drainage bed records its real retaining pieces');
    for(const part of bed.retaining){
      const object=world.group.getObjectByName(part.pool),box=boundsOfInstance(object,part.index);
      assert.ok(box.min.x>=-1.61&&box.max.x<=1.61&&box.min.z>=-1.61&&box.max.z<=1.61,'Hard bed pieces remain in the disclosed cell');
      assert.ok(box.max.y<=.08||Math.min(Math.abs(box.min.x),Math.abs(box.max.x))>=1.0&&
        Math.min(Math.abs(box.min.z),Math.abs(box.max.z))>=1.0,'A four-way bed cannot put a hard edge across a legal lane');
    }
  }finally{world.dispose();}
});

test('room-scale installations have real supported masses, distinct silhouettes and no low obstacles across reciprocal walking lanes',()=>{
  const heights=[];
  for(const style of ['landing','orrery','archive','conservatory']){
    const world=createAdventureWorld({balanced:true}),s=snapshot(style);
    try{
      world.update(s);world.group.updateMatrixWorld(true);
      const installation=world.group.userData.roomInstallations?.find(r=>r.style===style);
      assert.ok(installation,`${style} has one installed room composition, rather than only repeated window bays`);
      const combined=new THREE.Box3(),known=new Set(s.cells.map(c=>c.cell));
      for(const piece of installation.parts){
        const object=world.group.getObjectByName(piece.pool),box=boundsOfInstance(object,piece.index);combined.union(box);
        assert.ok(piece.cells.every(cell=>known.has(cell)),'Every span records only disclosed support cells');
        if(box.min.y<.12)for(const x of [box.min.x+.01,box.max.x-.01])for(const z of [box.min.z+.01,box.max.z-.01])
          assert.ok(knownAt(s,x,z),'The actual bounds of a grounded support stand on a disclosed floor');
        if(box.min.y>=2.75||box.max.y<=.10)continue;
        for(const c of s.cells)for(const next of c.neighbors.filter(n=>c.cell<n)){
          if(!s.cells.find(n=>n.cell===next)?.neighbors.includes(c.cell))continue;
          const x=(c.cell%5-2)*3.2,z=(Math.floor(c.cell/5)-2)*3.2,nx=(next%5-2)*3.2,nz=(Math.floor(next/5)-2)*3.2;
          const lane=new THREE.Box3(new THREE.Vector3(Math.min(x,nx)-.98,.10,Math.min(z,nz)-.98),
            new THREE.Vector3(Math.max(x,nx)+.98,2.74,Math.max(z,nz)+.98));
          assert.equal(box.intersectsBox(lane),false,`${style} ${piece.pool} cannot create an unmodeled obstacle`);
        }
      }
      assert.ok(combined.max.y>=3.9,'The installed silhouette is room-scale');
      heights.push(combined.max.y);
      const frozen=JSON.stringify(installation);
      const learned=structuredClone(s);learned.tick=1;learned.cells.push({cell:19,blocked:false,neighbors:[18]});
      learned.cells.find(c=>c.cell===18).neighbors.push(19);world.update(learned);
      assert.deepEqual(world.group.userData.roomInstallations.find(r=>r.style===style).cells,installation.cells,
        'Learning a remote cell does not relocate established supports');
      assert.ok(frozen.length>0);
    }finally{world.dispose();}
  }
  assert.ok(Math.max(...heights)-Math.min(...heights)>.65,'Distinct room purposes change large silhouettes, not just trim colour');
});

test('partial rooms cannot acquire an overhead span across an unknown or nonreciprocal cell',()=>{
  const world=createAdventureWorld({balanced:true}),s=snapshot('orrery',[6,7,11,12]);
  try{
    s.cells.find(c=>c.cell===7).neighbors=s.cells.find(c=>c.cell===7).neighbors.filter(c=>c!==6);
    for(const property of ['world','seed','solution','releaseProof'])Object.defineProperty(s,property,{get(){throw new Error(`Private ${property}`);}});
    world.update(s);world.group.updateMatrixWorld(true);
    const installed=world.group.userData.roomInstallations||[];assert.ok(installed.length);
    for(const room of installed)for(const piece of room.parts){
      const box=boundsOfInstance(world.group.getObjectByName(piece.pool),piece.index);
      for(const x of [box.min.x+.02,box.max.x-.02])for(const z of [box.min.z+.02,box.max.z-.02])
        assert.ok(knownAt(s,x,z),'Actual installed extent cannot bridge an undisclosed footprint');
      if(piece.cells.includes(6))assert.equal(piece.cells.includes(7),false,'A missing reciprocal joint cannot carry a spanning structure');
    }
  }finally{world.dispose();}
});

test('the harbour refuge is an in-cell interior with an admitting entry, a real side wall and a clear central roof',()=>{
  for(const approach of [7,11,13,17]){
    const world=createAdventureWorld({balanced:true}),s=snapshot();s.exitCell=12;s.travelledRoute=[approach,12];
    try{
      world.update(s);world.presentActors(0,{explorer:{position:{x:0,y:0,z:0},moving:false},guardians:[]});
      const refuge=world.arrivalObject();refuge.updateWorldMatrix(true,true);
      const bounds=new THREE.Box3().setFromObject(refuge);
      assert.ok(bounds.min.x>=-1.61&&bounds.max.x<=1.61&&bounds.min.z>=-1.61&&bounds.max.z<=1.61);
      assert.ok(bounds.max.y>=3.1,'The destination has an interior-scale wall/frame, not a small landing canopy');
      const local=p=>new THREE.Vector3(...p).applyMatrix4(refuge.matrixWorld);
      assert.equal(opaqueHits(world,local([0,.9,-1.85]),local([0,.9,0])).filter(h=>{
        for(let p=h.object;p;p=p.parent)if(p===refuge)return true;return false;
      }).length,0,'The real public approach remains open before arrival');
      assert.equal(opaqueHits(world,local([0,3.8,0]),local([0,1.2,0])).filter(h=>{
        for(let p=h.object;p;p=p.parent)if(p===refuge)return true;return false;
      }).length,0,'The actor can be seen through a genuinely open roof');
      const outside=local([1.8,1.05,.40]),inside=local([0,1.05,.40]);
      assert.ok(opaqueHits(world,outside,inside).length,'The refuge contains an actual side wall');
      assert.equal(world.viewBlocked(outside,inside),true,'New opaque refuge parts participate in camera clearance');
      assert.equal(world.viewBlocked(local([0,3.8,0]),local([0,1.2,0])),false,'Clearance does not use one solid box around the interior');
      const noExit=snapshot();noExit.runToken='restart';world.update(noExit);assert.equal(world.arrivalObject(),null);
    }finally{world.dispose();}
  }
});

test('the waterfront backdrop is dimension-only, water-grounded and never upper ground in unknown playable space',()=>{
  const world=createAdventureWorld({balanced:true}),s=snapshot();
  try{
    world.update(s);world.group.updateMatrixWorld(true);
    const water=world.group.getObjectByName('Inaccessible lower cistern water'),scenery=water.parent,half=8;
    const record=()=>scenery.children.filter(c=>c.isInstancedMesh).map(c=>[c.name,c.count,Array.from(c.instanceMatrix.array.slice(0,c.count*16))]);
    const first=record();let groundedMasses=0;
    for(const object of scenery.children.filter(c=>c.isInstancedMesh))for(const {box}of instances(object)){
      if(box.max.y>-.25)assert.ok(box.max.x<-half||box.min.x>half||box.max.z<-half||box.min.z>half,
        'Above-water architecture stays outside the entire grid, regardless of disclosure');
      if(box.min.y<water.position.y&&box.max.y>water.position.y+.3)groundedMasses++;
    }
    assert.ok(groundedMasses>=6,'Several substantial harbour structures visibly reach through the real waterline');
    const other=snapshot('archive',[11,12]);other.runToken='same-dimensions';
    for(const property of ['world','seed','solution','releaseProof'])Object.defineProperty(other,property,{get(){throw new Error(`Private ${property}`);}});
    world.update(other);assert.deepEqual(record(),first);
    for(const [x,z]of [[-6.4,-6.4],[6.4,-6.4],[6.4,6.4],[-6.4,6.4]]){
      const hit=new THREE.Raycaster(new THREE.Vector3(x,2,z),new THREE.Vector3(0,-1,0),0,8).intersectObject(scenery,true)[0];
      assert.ok(hit&&hit.point.y<-.5,'Unknown playable cells receive no fabricated onward landing');
    }
  }finally{world.dispose();}
});

test('selective wall cutaway keeps a real low boundary and restores the exact active pool matrices',()=>{
  const world=createAdventureWorld({balanced:true}),s=snapshot('archive');
  try{
    world.update(s);world.group.updateMatrixWorld(true);
    assert.equal(typeof world.cameraWallHits,'function');assert.equal(typeof world.setCameraCutaways,'function');
    const subject=new THREE.Vector3(0,1.1,0),eye=new THREE.Vector3(0,2.8,-7);
    const keys=world.cameraWallHits(eye,[subject]);assert.ok(keys.length,'A real opaque foreground facade is eligible');
    const objects=world.group.children[0].children.filter(o=>o.isInstancedMesh);
    const record=()=>objects.map(o=>[o.name,o.count,Array.from(o.instanceMatrix.array.slice(0,o.count*16))]);
    const full=record();world.setCameraCutaways(keys);world.group.updateMatrixWorld(true);
    assert.equal(world.viewBlocked(eye,subject),false,'Only the selected high facade clears the actual body ray');
    assert.equal(world.viewBlocked(new THREE.Vector3(0,.3,-7),new THREE.Vector3(0,.3,0)),true,'The physical low boundary remains visible');
    world.setCameraCutaways([]);assert.deepEqual(record(),full,'Restoration cannot accumulate transform error');
    assert.equal(world.viewBlocked(eye,subject),true);
    assert.ok(world.cameraWallHits(eye,[subject]).every(k=>keys.includes(k)));
  }finally{world.dispose();}
});
