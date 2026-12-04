'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const helper=import('../../public/infinite-tower-climb/visuals/source-original-clockwork-core-ownership.mjs');

test('source-original central Clockwork core survives as the SAME moved Three geometry, with independent historical materials', async()=>{
  const THREE=await import('three');
  const {moveSourceOriginalClockworkCore,sourceOriginalClockworkCoreOpacity}=await helper;
  const old=new THREE.Group(),held=new THREE.Group();
  const core=new THREE.Group();core.name='SourceOriginalClockworkCentralCore';old.add(core);
  const metal=new THREE.MeshStandardMaterial({color:0x977554});
  const shape=new THREE.BoxGeometry(1,2,1);
  const a=new THREE.Mesh(shape,metal),b=new THREE.Mesh(shape,metal);
  core.add(a,b);
  const owned=new Set();
  const retained=moveSourceOriginalClockworkCore(old,held,owned);
  assert.ok(retained);
  assert.equal(retained.root,core,'the EXACT old 3D object is moved, not rebuilt or cloned');
  assert.equal(core.parent,held);
  assert.equal(old.children.length,0);
  assert.equal(retained.meshCount,2);
  assert.equal(retained.materialStages.length,1,'one independent material owner per original material');
  assert.equal(a.geometry,shape);
  assert.equal(b.geometry,shape);
  assert.equal(a.material,b.material);
  assert.notEqual(a.material,metal);
  assert.equal(owned.has(a.material),true);
  assert.equal(shape.isBufferGeometry,true);
  assert.equal(sourceOriginalClockworkCoreOpacity(retained,.65),true);
  assert.equal(core.visible,true);
  assert.equal(a.material.transparent,true);
  assert.equal(a.material.depthWrite,false);
  assert.equal(a.material.opacity,.65);
  assert.equal(metal.opacity,1,'other original-floor objects keep their actual source material');
  assert.equal(sourceOriginalClockworkCoreOpacity(retained,0),true);
  assert.equal(core.visible,false);
  assert.equal(sourceOriginalClockworkCoreOpacity(retained,1),true);
  assert.equal(a.material.transparent,false);
  assert.equal(a.material.depthWrite,true);
  assert.equal(a.material.opacity,1);
  shape.dispose();metal.dispose();a.material.dispose();
});

test('no source group, detached group, gameplay group, or invalid opacity creates a fake historical world',async()=>{
  const THREE=await import('three');
  const {moveSourceOriginalClockworkCore,sourceOriginalClockworkCoreOpacity}=await helper;
  const old=new THREE.Group(),held=new THREE.Group();
  const wrong=new THREE.Group();wrong.name='unrelated-future-floor';old.add(wrong);
  assert.equal(moveSourceOriginalClockworkCore(old,held,new Set()),null);
  assert.equal(held.children.length,0);
  wrong.name='SourceOriginalClockworkCentralCore';
  assert.equal(moveSourceOriginalClockworkCore(old,held,new Set()),null,'empty structure is not source evidence');
  const geometry=new THREE.BoxGeometry(1,1,1),material=new THREE.MeshStandardMaterial();
  const mesh=new THREE.Mesh(geometry,material);wrong.add(mesh);
  const other=new THREE.Group();other.add(wrong);
  assert.equal(moveSourceOriginalClockworkCore(old,held,new Set()),null,'cannot borrow detached/future game geometry');
  old.add(wrong);
  mesh.userData.gameplayCollider=true;
  assert.equal(moveSourceOriginalClockworkCore(old,held,new Set()),null,'no gameplay collision mesh can be historic scenery');
  delete mesh.userData.gameplayCollider;
  const retained=moveSourceOriginalClockworkCore(old,held,new Set());
  assert.ok(retained);
  assert.equal(sourceOriginalClockworkCoreOpacity(retained,NaN),false);
  assert.equal(sourceOriginalClockworkCoreOpacity(retained,-1),false);
  assert.equal(sourceOriginalClockworkCoreOpacity(retained,1.1),false);
  geometry.dispose();material.dispose();mesh.material.dispose();
});

test('the actual F8 core is independently rigid-batched then hoisted only with authenticated HP-zero gateway; no new platform',()=>{
  const world=fs.readFileSync(path.resolve(__dirname,'../../public/infinite-tower-climb/visuals/world.mjs'),'utf8');
  assert.match(world,/SourceOriginalClockworkCentralCore/);
  assert.match(world,/batchRigid\(originalSourceCore\)/);
  assert.match(world,/boundaries\.add\(originalSourceCore\)/);
  assert.match(world,/moveSourceOriginalClockworkCore\(\s*floorGroup,continuity,floorMaterials\)/);
  assert.match(world,/sourceOriginalClockworkCoreOpacity\(held\.originalCoreOwner,/);
  assert.match(world,/originalCoreMeshCount:/);
  assert.doesNotMatch(world,/platforms\.set\(['"]SourceOriginalClockworkCentralCore/);
});


test('clockwork cathedral arcade has real vaulted openings behind the source-owned climbing lane',async()=>{
  const THREE=await import('three');
  const os=require('node:os');
  const {pathToFileURL}=require('node:url');
  const {resolveTowerWorldFixtureImports}=require('../helpers/tower-world-fixture-imports.cjs');
  const root=path.resolve(__dirname,'../..');
  const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'tower-cathedral-arcade-'));
  let geometry,world;
  try{
    const src=fs.readFileSync(path.join(root,'public/infinite-tower-climb/visuals/world.mjs'),'utf8')
      .replace("'/tower/vendor/three.module.js'",JSON.stringify(pathToFileURL(path.join(root,'node_modules/three/build/three.module.js')).href));
    const worldFile=path.join(scratch,'world.mjs');
    fs.writeFileSync(worldFile,resolveTowerWorldFixtureImports(src,{root,fixtureDir:scratch}));
    const {createClockworkArcadeGeometry,createTowerWorld}=await import(pathToFileURL(worldFile).href);
    geometry=createClockworkArcadeGeometry(THREE,36);
    assert.ok(geometry.isBufferGeometry);
    const positions=geometry.getAttribute('position');
    assert.ok(positions.count>1000 && positions.count<=6000,'bounded architectural detail');
    assert.equal(geometry.getAttribute('normal').count,positions.count);
    assert.equal(geometry.getAttribute('uv').count,positions.count);
    geometry.computeBoundingBox();
    assert.ok(geometry.boundingBox.min.y<=8.0&&geometry.boundingBox.max.y>=47,
      'foundation and crown meet the genuine core drums');
    for(let i=0;i<positions.count;i++){
      assert.ok(Math.hypot(positions.getX(i),positions.getZ(i))<=19.8,
        'no new stone may enter the radius 22.4..27.18 walkable route');
    }
    const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
    const arcade=new THREE.Mesh(geometry,material);
    const point=(angle,r,y)=>new THREE.Vector3(Math.sin(angle)*r,y,Math.cos(angle)*r);
    const ray=(a,y)=>{
      const eye=point(a,31,y),target=point(a,13,y);
      return new THREE.Raycaster(eye,target.clone().sub(eye).normalize(),0,18)
        .intersectObject(arcade,false);
    };
    try {
      for(const center of [-.93,-.31,.31,.93]){
        assert.equal(ray(center,24).length,0,'actual arched bay is empty, not a painted arch');
        assert.ok(ray(center,45).length>0,'vault above the aperture carries load');
      }
      for(const pier of [-1.24,-.62,0,.62,1.24]){
        assert.ok(ray(pier,24).length>0,'each adjacent bay is separated by a grounded pier');
      }
      const actualRays=[
        [[-1.44,43.13,41.25],[5.891,40.251,24.296]],
        [[13,37.28,43.26],[6.3,35.8,24.193]]
      ];
      for(const [eye,body] of actualRays){
        const p=new THREE.Vector3(...eye),delta=new THREE.Vector3(...body).sub(p),length=delta.length();
        assert.equal(new THREE.Raycaster(p,delta.normalize(),0,length-.05).intersectObject(arcade,false).length,0,
          'new arcade remains behind recorded actual F8 body rays');
      }
    }finally{material.dispose();}
    world=createTowerWorld();
    const snap={runToken:'cathedral-arcade',floor:8,theme:'clockwork',tick:1,
      lifecycle:'running',chunkBaseY:2880000,chunkHeight:360000,worldWidth:480000,
      platforms:[],hazards:[],enemies:[]};
    const unchanged=JSON.stringify(snap);
    world.update(snap,0,0,{quality:'low',reducedMotion:true});
    const original=world.group.getObjectByName('SourceOriginalClockworkCentralCore');
    assert.ok(original?.isGroup);
    let painted=false;
    original.traverse(o=>{
      if(o.isMesh && o.geometry?.userData?.originalTriangleOwners?.some?.(r=>
        r.authoringPath?.includes('ClockworkCathedralBearingArcade')))painted=true;
      if(o.name==='ClockworkCathedralBearingArcade')painted=true;
    });
    assert.ok(painted,'the actual original retained F8 core owns the new architecture');
    assert.equal(JSON.stringify(snap),unchanged);
    assert.ok(world.diagnostics().meshes+world.diagnostics().shadowCasterMeshes<=100,
      'retain existing low-tier world submission budget');
  }finally{
    world?.dispose();geometry?.dispose();fs.rmSync(scratch,{recursive:true,force:true});
  }
});
