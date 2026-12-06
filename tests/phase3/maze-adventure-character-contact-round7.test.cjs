'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..');
const threeUrl=pathToFileURL(path.join(path.dirname(require.resolve('three')),'three.module.js')).href;
const browserModule=name=>import('data:text/javascript;base64,'+Buffer.from(
  fs.readFileSync(path.join(root,'public/ai-maze-escape',name),'utf8')
    .replace("'./vendor/three.module.js'",JSON.stringify(threeUrl))).toString('base64'));
const modules=Promise.all([import(threeUrl),browserModule('characters.js'),browserModule('adventure-pose.js')]);

async function actor(kind){
  const [THREE,{createExplorer,createWarden},{adventureExplorerPose}]=await modules;
  const model=kind==='Pip'?adventureExplorerPose(createExplorer({balanced:true,adventure:true}))
    :createWarden({balanced:true,adventure:true});
  const endpoints=kind==='Pip'?[-1,1].map(side=>({joint:model.group.getObjectByName(`ankle ${side}`),point:new THREE.Vector3()}))
    :[-1,1].flatMap(side=>[0,1,2].map(index=>({joint:model.group.getObjectByName(`leg ${side} ${index}`).getObjectByName('claw knee'),point:new THREE.Vector3(side*.16,-.7,.15)})));
  const feet=()=>{model.group.updateMatrixWorld(true);return endpoints.map(({joint,point})=>joint.localToWorld(point.clone()));};
  const update=(distance,time,extra={})=>{
    model.group.position.z+=distance;
    const position=model.group.position.toArray();
    model.update({heading:0,moving:distance>0,travelDistance:distance,presentationDelta:1/60,time,...extra});
    assert.deepEqual(model.group.position.toArray(),position,'character posing cannot change the supplied actor root');
  };
  return {THREE,model,feet,update,footHeight:kind==='Pip'?.115:.05};
}

for(const kind of ['Pip','Thornback']){
  test(`${kind}: measured distance produces actual planted support and an airborne swing`,async()=>{
    const a=await actor(kind);
    try{
      a.update(0,0);
      const supported=[],heights=[];
      for(let i=1;i<=12;i++){
        a.update(.005,i/60);
        const feet=a.feet();supported.push(feet[0]);heights.push(...feet.map(p=>p.y));
        assert.ok(feet.every(p=>p.y>=a.footHeight-1e-5),'a connected sole or claw must not penetrate the deck');
      }
      for(const p of supported)assert.ok(p.distanceTo(supported[0])<1e-4,'the planted foot must hold its world contact while the actor travels');
      assert.ok(Math.max(...heights)>a.footHeight+.025,'the other support group must make a real lifted step');
      assert.ok(Math.abs(a.model.group.position.z-.06)<1e-12);
    }finally{a.model.dispose();}
  });

  test(`${kind}: identical public travel has the same connected foot pose across frame partitions`,async()=>{
    const a=await actor(kind),b=await actor(kind);
    try{
      a.update(0,0);b.update(0,0);
      for(let i=1;i<=90;i++)a.update(.005,i/90,{presentationDelta:1/90});
      for(let i=1;i<=9;i++)b.update(.05,i/9,{presentationDelta:1/9});
      const first=a.feet(),second=b.feet();
      first.forEach((foot,i)=>assert.ok(foot.distanceTo(second[i])<.0001,`foot ${i} depends on frame partition: ${foot.distanceTo(second[i])}`));
    }finally{a.model.dispose();b.model.dispose();}
  });

  test(`${kind}: stopped distance does not crawl and turning or relocation cannot stretch feet`,async()=>{
    const a=await actor(kind);
    try{
      a.update(0,0);
      for(let i=1;i<=35;i++)a.update(.005,i/60);
      for(let i=0;i<45;i++)a.update(0,1+i/60,{moving:true});
      const planted=a.feet();
      for(let i=0;i<30;i++)a.update(0,3+i/60,{moving:true});
      a.feet().forEach((p,i)=>assert.ok(p.distanceTo(planted[i])<.0001,'zero distance must keep the same support contacts'));
      for(const heading of [Math.PI/2,Math.PI,-Math.PI/2,0]){
        a.update(0,4,{heading,presentationDelta:.2});
        a.feet().forEach(p=>{
          assert.ok(p.toArray().every(Number.isFinite));
          assert.ok(Math.abs(p.y-a.footHeight)<.002,'turning must keep the connected support on the deck');
          assert.ok(Math.hypot(p.x-a.model.group.position.x,p.z-a.model.group.position.z)<(kind==='Pip'?.5:1.5),'turning must respect the original limb reach');
        });
      }
      a.model.group.position.set(15,.7,-9);
      a.update(0,5,{recovery:{phase:0},heading:0});
      a.feet().forEach(p=>assert.ok(Math.abs(p.y-(.7+a.footHeight))<.002,'checkpoint relocation must re-establish contacts at the published floor'));
      assert.deepEqual(a.model.group.position.toArray(),[15,.7,-9]);
    }finally{a.model.dispose();}
  });
}

test('Pip: recovery reorients before rising, preserves connected sole contact, and clears at its end',async()=>{
  const a=await actor('Pip');
  try{
    const torso=a.model.group.getObjectByName('breathing torso'),head=a.model.group.getObjectByName('curious head');
    const poses=[];
    for(const phase of [0,.18,.45,.8,1]){
      a.update(0,phase,{presentationDelta:.1,recovery:{phase}});
      poses.push({y:torso.position.y,head:head.rotation.x});
      a.feet().forEach(p=>assert.ok(Math.abs(p.y-.115)<.002,'recovery must retain both real grounded ankles'));
    }
    assert.ok(Math.abs(poses[0].y-poses[1].y)<.025,'first acknowledge the checkpoint instead of immediately rising');
    assert.ok(poses[2].y>poses[1].y+.03,'the support beat must begin a visible rise');
    assert.ok(poses[3].y>poses[2].y+.04,'the later rise must complete through the torso');
    assert.ok(poses[0].head>poses[3].head+.10,'gaze must reorient before full recovery');
    a.update(0,3,{presentationDelta:.1});
    assert.ok(torso.position.y>.74,'no checkpoint crouch remains after recovery');
    assert.deepEqual(a.model.group.position.toArray(),[0,0,0]);
  }finally{a.model.dispose();}
});

test('Pip: adventure escape has a bounded resolution and a static reduced-motion counterpart',async()=>{
  const a=await actor('Pip'),b=await actor('Pip');
  try{
    const left=a.model.group.getObjectByName('shoulder -1'),torso=a.model.group.getObjectByName('breathing torso');
    a.update(0,0,{result:'escape',presentationDelta:.1});
    const opening=left.rotation.x;
    for(let i=1;i<=30;i++)a.update(0,i/10,{result:'escape',presentationDelta:.1});
    assert.ok(Math.abs(left.rotation.x-opening)>.15,'escape must resolve through more than a fixed arms-out pose');
    const finalY=torso.position.y;
    for(let i=31;i<=50;i++)a.update(0,i/10,{result:'escape',presentationDelta:.1});
    assert.ok(Math.abs(torso.position.y-finalY)<.012,'a completed escape must not keep bouncing');
    const reduced={result:'escape',reducedMotion:true,presentationDelta:.1};
    b.update(0,1,reduced);const still=b.model.group.getObjectByName('breathing torso').position.clone();
    b.update(0,20,reduced);assert.deepEqual(b.model.group.getObjectByName('breathing torso').position.toArray(),still.toArray());
    a.update(0,6,{presentationDelta:.1});
    assert.ok(Math.abs(left.rotation.x) < .2,'result withdrawal must clear the success gesture');
  }finally{a.model.dispose();b.model.dispose();}
});

test('Pip: the actual boot vertices stay level on the deck through support, crouch, and recovery',async()=>{
  const a=await actor('Pip');
  try{
    a.model.group.scale.setScalar(1.12);
    const ankle=a.model.group.getObjectByName('ankle -1'),point=new a.THREE.Vector3();
    const lowest=()=>{
      a.model.group.updateMatrixWorld(true);let min=Infinity;
      ankle.traverse(part=>{
        if(!part.geometry)return;
        const vertices=part.geometry.attributes.position;
        for(let i=0;i<vertices.count;i++){
          point.fromBufferAttribute(vertices,i).applyMatrix4(part.matrixWorld);min=Math.min(min,point.y);
        }
      });
      return min;
    };
    a.update(0,0);const deck=lowest();
    for(let i=1;i<=12;i++){a.update(.005,i/60);assert.ok(Math.abs(lowest()-deck)<.0001,'the rendered boot sole must retain the original deck clearance');}
    for(const options of [{hidden:true,reducedMotion:true},{recovery:{phase:0}},{recovery:{phase:.5}},{recovery:{phase:1}}]){
      a.update(0,1,{presentationDelta:.2,...options});
      assert.ok(Math.abs(lowest()-deck)<.0001,'the modeled sole must stay level when the connected knees fold');
    }
  }finally{a.model.dispose();}
});

test('adventure pose changes preserve original terminal loss, bounded resources, and legacy opt-out',async()=>{
  const [,characters]=await modules,{createExplorer,createWarden,rigPrimitiveResourceStats}=characters;
  const baseline=rigPrimitiveResourceStats(),a=await actor('Pip'),b=await actor('Thornback');
  const resources=model=>{
    const value=new Set();model.group.traverse(part=>{if(part.geometry)value.add(part.geometry);if(part.material)value.add(part.material);});return value;
  };
  try{
    const beforeA=resources(a.model),beforeB=resources(b.model);
    for(let i=0;i<80;i++){
      a.update(.005,i/30);b.update(.005,i/30);
    }
    for(const reason of ['capture','trap-death','timer-expired','stagnation']){
      a.update(0,3,{result:reason,recovery:{phase:0},hidden:true});
      assert.equal(a.model.group.getObjectByName('curious head').rotation.x,.28);
      assert.equal(a.model.group.getObjectByName('eye -1').scale.y,.32);
    }
    b.model.reset();
    assert.deepEqual(resources(a.model),beforeA);assert.deepEqual(resources(b.model),beforeB);
    const pip=createExplorer({balanced:true}),warden=createWarden({balanced:true});
    try{assert.equal(pip.groundContacts,null);assert.equal(warden.groundContacts,null);}finally{pip.dispose();warden.dispose();}
  }finally{a.model.dispose();b.model.dispose();}
  assert.deepEqual(rigPrimitiveResourceStats(),baseline,'teardown must release all shared primitive ownership');
});

test('Thornback: actual connected claw and pincer vertices clear the deck through a complete stride',async()=>{
  const a=await actor('Thornback'),point=new a.THREE.Vector3();
  try{
    a.update(0,0);
    for(let frame=1;frame<=40;frame++){
      a.update(.025,frame/40,{presentationDelta:1/40,attentionHeading:0,attentionStrength:.65});
      a.model.group.updateMatrixWorld(true);
      for(const side of [-1,1])for(let index=0;index<3;index++){
        const leg=a.model.group.getObjectByName(`leg ${side} ${index}`);let lowest=Infinity;
        leg.traverse(part=>{
          if(!part.geometry)return;
          const vertices=part.geometry.attributes.position;
          for(let i=0;i<vertices.count;i++){
            point.fromBufferAttribute(vertices,i).applyMatrix4(part.matrixWorld);lowest=Math.min(lowest,point.y);
          }
        });
        assert.ok(lowest>=-.002,`connected leg ${side}/${index} penetrates the deck at frame ${frame}: ${lowest}`);
      }
    }
  }finally{a.model.dispose();}
});
