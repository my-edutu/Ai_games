'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const saved=require('./fixtures/marble-crown-bank-seam-309.json');
const {MarbleRuntime,stepMarblePhysics,surfaceSupportAt,surfaceElevationAt,courseLiveTick,
  integerSqrt,divideRound}=require('../../dist/games/marble-survival/src/index.js');

test('the captured Crown rotor-to-bank transition contacts the finite face before its center enters the bank',()=>{
  const runtime=MarbleRuntime.create(saved.config,saved.rootSeed);runtime.state=structuredClone(saved);runtime.drainEvents();
  const contacts=[];
  for(let count=0;count<19;count++) {
    runtime.step();
    assert.notEqual(runtime.state.lifecycle,'quarantined');
    contacts.push(...runtime.drainEvents().filter(event=>event.type==='physics-contact'&&event.data.marbleId===0));
    const body=runtime.state.marbles[0];
    const support=surfaceSupportAt(runtime.state.arena,body.position,courseLiveTick(runtime.state));
    if(support)assert.ok(body.elevation>=support.elevation-2,
      `tick ${runtime.state.tick}: a supported bank cannot be traversed from underneath`);
  }
  assert.ok(contacts.some(event=>event.tick===310&&event.data.colliderId==='crown-zone-2-5450'),
    'the actual sphere contact foot enters the raised bank at t=0.06488639699498315');
});

function finiteSurfaceFixture() {
  const runtime=MarbleRuntime.create({rosterSize:2,roundQuotas:[1,1,1,1,1],roundIntroTicks:0,frictionPermille:1000},'finite-surface-edge');
  const s=runtime.state;s.arena.course={mode:'race',title:'Finite support fixture',killElevation:-3000};
  for(const key of ['obstacles','bumpers','hazards','windZones','sweepers','ramps','rotors'])s.arena[key]=[];
  s.arena.surfaces=[{id:'finite-deck',x:5000,y:4000,width:3000,height:4000,
    baseElevation:1000,slopeXPermille:0,slopeYPermille:0}];
  s.marbles[1].status='eliminated';s.marbles[1].roundStatus='out';s.activeIds=[0];
  Object.assign(s.marbles[0],{position:{x:4700,y:6000},velocity:{x:200,y:0},
    elevation:900,verticalVelocity:0,grounded:false});
  return s;
}

test('an exposed finite deck edge receives the real sphere edge hit without extending its full XY silhouette',()=>{
  const state=finiteSurfaceFixture(),physics=stepMarblePhysics(state,[]),body=physics.state.marbles[0];
  const edgeEntry=(300-Math.sqrt(280**2-180**2))/200;
  assert.ok(edgeEntry>0&&edgeEntry<1);
  assert.equal(physics.integrityIssue,undefined);
  assert.ok(physics.contacts.some(contact=>contact.kind==='surface'&&contact.colliderId==='finite-deck'&&contact.impulse>0));
  assert.ok(body.position.x<4900);assert.ok(body.elevation>900,'the edge impulse has a genuine vertical component');
  const clear=finiteSurfaceFixture();clear.marbles[0].elevation=999;
  const control=stepMarblePhysics(clear,[]);
  assert.equal(control.integrityIssue,undefined);assert.equal(control.contacts.length,0);
  assert.equal(control.state.marbles[0].position.x,4900,'a path outside the true rounded edge must remain clear');
});

test('adjacent coplanar faces create no artificial obstacle at their shared boundary',()=>{
  const state=finiteSurfaceFixture();
  state.arena.surfaces=[{id:'left-deck',x:1000,y:4000,width:4000,height:4000,baseElevation:1000,slopeXPermille:0,slopeYPermille:0},
    {id:'right-deck',x:5000,y:4000,width:4000,height:4000,baseElevation:1000,slopeXPermille:0,slopeYPermille:0}];
  Object.assign(state.marbles[0],{position:{x:4900,y:6000},velocity:{x:200,y:0},elevation:1000,verticalVelocity:0,grounded:true});
  const physics=stepMarblePhysics(state,[]);
  assert.equal(physics.integrityIssue,undefined);assert.equal(physics.contacts.filter(contact=>contact.impulse>0).length,0);
  assert.equal(physics.state.marbles[0].position.x,5100);assert.equal(physics.state.marbles[0].velocity.x,200);
});

test('subdividing a physical plane preserves motion across slopes, directions and support quantization',()=>{
  for(const axis of ['x','y'])for(const slope of [0,137,-137])for(const crossSlope of [0,35])
    for(const direction of [-1,1])for(const supportOffset of [-1,0,1]) {
      const split=finiteSurfaceFixture();
      const first={id:'first',x:axis==='x'?1000:4000,y:axis==='x'?4000:1000,width:4000,height:4000,
        baseElevation:5000,slopeXPermille:axis==='x'?slope:crossSlope,slopeYPermille:axis==='y'?slope:crossSlope};
      const second={...first,id:'second',[axis]:5000,baseElevation:first.baseElevation+4*slope};
      split.arena.surfaces=[first,second];
      const marble=split.marbles[0];
      marble.position={x:axis==='x'?(direction>0?4916:5084):6000,y:axis==='y'?(direction>0?4916:5084):6000};
      marble.velocity={x:axis==='x'?direction*200:0,y:axis==='y'?direction*200:0};
      marble.verticalVelocity=Math.round(direction*200*slope/1000);marble.grounded=true;
      marble.elevation=surfaceElevationAt(first,marble.position)+divideRound(split.config.marbleRadius
        *(integerSqrt(1000000+first.slopeXPermille**2+first.slopeYPermille**2)-1000),1000)+supportOffset;
      const whole=structuredClone(split);whole.arena.surfaces=[{...first,id:'uninterrupted',[axis==='x'?'width':'height']:8000}];
      let left=split,right=whole;
      const label=JSON.stringify({axis,slope,crossSlope,direction,supportOffset});
      for(let step=0;step<3;step++) {
        const a=stepMarblePhysics(left,[]),b=stepMarblePhysics(right,[]);
        assert.equal(a.integrityIssue,undefined,label);assert.equal(b.integrityIssue,undefined,label);
        assert.equal(a.contacts.some(contact=>contact.key.includes(':edge-')),false,`covered edge: ${label}`);
        const physical=body=>({position:body.position,velocity:body.velocity,elevation:body.elevation,
          verticalVelocity:body.verticalVelocity,grounded:body.grounded,finishCrossing:body.finishCrossing});
        assert.deepEqual(physical(a.state.marbles[0]),physical(b.state.marbles[0]),`subdivision changed motion: ${label}`);
        left=a.state;right=b.state;
        left.tick++;right.tick++;left.roundTick++;right.roundTick++;
      }
    }
});

test('a pit opening still exposes its rim even when coplanar faces continue across the authored hole',()=>{
  const state=finiteSurfaceFixture();
  state.arena.surfaces=[{id:'left-deck',x:1000,y:4000,width:4000,height:4000,baseElevation:1000,slopeXPermille:0,slopeYPermille:0},
    {id:'right-deck',x:5000,y:4000,width:4000,height:4000,baseElevation:1000,slopeXPermille:0,slopeYPermille:0}];
  state.arena.hazards=[{id:'real-opening',kind:'pit',x:4000,y:4500,width:1000,height:3000}];
  state.marbles[0].elevation=1005;state.marbles[0].verticalVelocity=-200;
  const physics=stepMarblePhysics(state,[]);
  assert.equal(physics.integrityIssue,undefined);
  assert.ok(physics.contacts.some(contact=>contact.key.startsWith('surface:right-deck:edge-')&&contact.impulse>0),
    'the coplanar union must keep the pit cutout open and retain its real rim contact');
});

test('slow seam crossings preserve grounded height at a half-unit support rounding boundary',()=>{
  for(const axis of ['x','y'])for(const slope of [-100,100])for(const direction of [-1,1])for(const offset of [-1,0,1]) {
    const split=finiteSurfaceFixture();
    const first={id:'first',x:axis==='x'?1000:4000,y:axis==='x'?4000:1000,width:4000,height:4000,
      baseElevation:5000,slopeXPermille:axis==='x'?slope:0,slopeYPermille:axis==='y'?slope:0};
    split.arena.surfaces=[first,{...first,id:'second',[axis]:5000,baseElevation:5000+4*slope}];
    const marble=split.marbles[0];
    marble.position={x:axis==='x'?(direction>0?4990:5010):6000,y:axis==='y'?(direction>0?4990:5010):6000};
    marble.velocity={x:axis==='x'?direction*5:0,y:axis==='y'?direction*5:0};
    marble.verticalVelocity=Math.round(direction*5*slope/1000);marble.grounded=true;
    marble.elevation=surfaceElevationAt(first,marble.position)
      +divideRound(split.config.marbleRadius*(integerSqrt(1000000+slope*slope)-1000),1000)+offset;
    const whole=structuredClone(split);whole.arena.surfaces=[{...first,id:'whole',[axis==='x'?'width':'height']:8000}];
    let left=split,right=whole;
    for(let step=0;step<3;step++) {
      const a=stepMarblePhysics(left,[]),b=stepMarblePhysics(right,[]);
      const physical=body=>({position:body.position,velocity:body.velocity,elevation:body.elevation,
        verticalVelocity:body.verticalVelocity,grounded:body.grounded});
      assert.equal(a.integrityIssue,undefined);assert.equal(b.integrityIssue,undefined);
      assert.deepEqual(physical(a.state.marbles[0]),physical(b.state.marbles[0]),JSON.stringify({axis,slope,direction,offset,step}));
      left=a.state;right=b.state;
    }
  }
});

test('a withdrawn neighbor does not cover an active face edge',()=>{
  const state=finiteSurfaceFixture();
  state.arena.surfaces.push({id:'withdrawn-neighbor',x:1000,y:4000,width:4000,height:4000,
    baseElevation:1000,slopeXPermille:0,slopeYPermille:0,deactivatesAtRoundTick:0});
  const physics=stepMarblePhysics(state,[]);
  assert.equal(physics.integrityIssue,undefined);
  assert.ok(physics.contacts.some(contact=>contact.key.startsWith('surface:finite-deck:edge-')&&contact.impulse>0));
});
