'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {loadThreePresentation,arenaFixture,marbleFixture,graphStats,disposeMaterials}=require('./helpers/marble-three.cjs');
test('spatial venue batching preserves material ownership and culls real geometry away from a close course camera',async()=>{
 const {THREE,art,environment}=await loadThreePresentation();
 const arena=arenaFixture({width:24000,height:74880,surfaces:[{id:'deck',x:0,y:0,width:24000,height:74880,baseElevation:1000,slopeXPermille:0,slopeYPermille:0,active:true}]});
 const venue=environment.buildCoastalVenue(arena,null,art);venue.updateMatrixWorld(true);
 const totals=graphStats(venue);assert.ok(totals.meshes<=73);assert.ok(totals.triangles<=80000);
 const camera=new THREE.PerspectiveCamera(39,16/9,.08,310);
 camera.position.set(1,3,15);camera.lookAt(0,1,19);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 let visible=0,calls=0;venue.traverse(mesh=>{if(mesh.isMesh&&frustum.intersectsObject(mesh)){visible+=mesh.geometry.index.count/3;calls++;}});
 assert.ok(visible<totals.triangles*.8,'close view culls at least 20% of venue triangle work');
 console.log(JSON.stringify({totalMeshes:totals.meshes,totalTriangles:totals.triangles,visibleMeshes:calls,visibleTriangles:visible}));
 venue.userData.disposeVenue();
});
test('projected silhouette hysteresis reduces distant meshes and preserves close and champion detail',async()=>{
 const {art}=await loadThreePresentation(),group=art.makeMarble(marbleFixture(0),'ultra',{software:false});
 const full=group.userData.body.geometry;
 assert.equal(art.setProjectedMarbleDetail(group,12),'micro');const micro=group.userData.body.geometry;
 assert.ok(micro.index.count<full.index.count/4);
 assert.equal(art.setProjectedMarbleDetail(group,18),'micro');
 assert.equal(art.setProjectedMarbleDetail(group,24),'near');
 assert.equal(art.setProjectedMarbleDetail(group,30),'near');
 assert.equal(art.setProjectedMarbleDetail(group,33),'full');
 assert.equal(group.userData.body.geometry,full);
 assert.equal(art.setProjectedMarbleDetail(group,5,true),'full');assert.equal(group.userData.body.geometry,full);
 art.configureMarbleQuality(group,'low',{software:true});const low=group.userData.fullGeometry;
 art.setProjectedMarbleDetail(group,8);art.setProjectedMarbleDetail(group,60);assert.equal(group.userData.body.geometry,low);art.disposeGroup(group);
});
test('world shader tiers preserve material identity, mapped surfaces, emissive state and resource ownership',async()=>{
 const {THREE,art}=await loadThreePresentation(),group=new THREE.Group(),map=new THREE.Texture();
 const source=new THREE.MeshStandardMaterial({map,color:0x447788,vertexColors:true,emissive:0x442211,emissiveIntensity:.7});
 const a=new THREE.Mesh(new THREE.BoxGeometry(),source),b=new THREE.Mesh(new THREE.BoxGeometry(),source);group.add(a,b);
 const manager=art.createWorldLighting(group);manager.apply('diffuse');const diffuse=a.material;
 assert.equal(diffuse.isMeshLambertMaterial,true);assert.equal(diffuse,b.material);assert.equal(diffuse.map,map);assert.equal(diffuse.emissiveIntensity,.7);
 manager.apply('specular');const specular=a.material;assert.equal(specular.isMeshPhongMaterial,true);assert.equal(specular.map,map);
 manager.apply('diffuse');assert.equal(a.material,diffuse);let disposed=0,textureDisposed=0;
 diffuse.addEventListener('dispose',()=>disposed++);specular.addEventListener('dispose',()=>disposed++);map.addEventListener('dispose',()=>textureDisposed++);
 manager.dispose();assert.equal(a.material,source);assert.equal(b.material,source);assert.equal(disposed,2);assert.equal(textureDisposed,0);
});
test('finish checkers sit on the true sloped support and leave a real pit open',async()=>{
 const {THREE,art}=await loadThreePresentation();
 const s={id:'bank',x:0,y:0,width:12000,height:48000,baseElevation:800,slopeXPermille:160,slopeYPermille:70,active:true};
 const arena=arenaFixture({surfaces:[s],hazards:[{id:'finish-gap',kind:'pit',x:4000,y:1000,width:1000,height:2000}],finishY:1800});
 const mats=art.materials(),course=art.buildCourse(arena,mats),marks=[];
 course.group.traverse(m=>{if(m.isMesh&&(m.material===mats.dark||m.material===mats.white))marks.push(m);});
 assert.ok(marks.length>0);course.group.updateMatrixWorld(true);
 const ray=(x,y)=>new THREE.Raycaster(art.world(arena,x,y,100000),new THREE.Vector3(0,-1,0)).intersectObjects(marks,true);
 for(const x of [1200,6500,10800]){
  const h=ray(x,1700)[0];assert.ok(h,'real finish cell exists');assert.ok(Math.abs(h.point.y-(art.surfaceHeight(s,x,1700)+2)*art.SCALE)<1e-5);
 }
 assert.equal(ray(4500,1700).length,0,'no visual bridge over pit');
 art.disposeGroup(course.group);disposeMaterials(mats);
});
