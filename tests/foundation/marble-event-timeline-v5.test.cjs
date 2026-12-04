'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { MarbleRuntime, NamedRng, generateMarbleArena, rotorTransform, stepMarblePhysics, applyTournamentRules } =
  require('../../dist/games/marble-survival/src/index.js');

function fixture(count=2) {
  const runtime = MarbleRuntime.create({ rosterSize:count, roundQuotas:[1,1,1,1,1], roundIntroTicks:0,
    frictionPermille:1000 }, 'independent-event-contracts');
  const state = runtime.state;
  state.arena.course = { mode:'race', title:'Physical event fixture', killElevation:-3000 };
  state.arena.surfaces = [{ id:'floor', x:0, y:0, width:state.arena.width, height:state.arena.height,
    baseElevation:0, slopeXPermille:0, slopeYPermille:0 }];
  for (const field of ['obstacles','bumpers','hazards','windZones','sweepers','ramps','rotors']) state.arena[field]=[];
  state.marbles.forEach((marble,index) => Object.assign(marble, { position:{x:2000+index*2000,y:5000},
    velocity:{x:0,y:0}, elevation:0, verticalVelocity:0, grounded:true,
    traits:{...marble.traits,massPermille:1000,topSpeed:360} }));
  return state;
}

test('internal slices preserve a 359 versus 360 close finish until the integer tick boundary', () => {
  const state = fixture(); const plane=state.arena.finishY+state.config.marbleRadius;
  state.marbles[0].position={x:4000,y:plane+199}; state.marbles[0].velocity.y=-359;
  state.marbles[1].position={x:8000,y:plane+200}; state.marbles[1].velocity.y=-360;
  const physics=stepMarblePhysics(state,[]);
  assert.equal(physics.integrityIssue,undefined);
  for (const [index,expected] of [199/359,200/360].entries()) {
    const time=physics.state.marbles[index].finishCrossing;
    assert.ok(Math.abs(time.numerator/time.denominator-expected)<=1e-12);
  }
  assert.deepEqual(applyTournamentRules(physics.state,physics.contacts).state.qualifiedIds,[0]);
  for(const marble of physics.state.marbles) for(const value of [marble.position.x,marble.position.y,marble.elevation]) assert.ok(Number.isSafeInteger(value));
});

test('a valid finish before a later lethal zone remains earned', () => {
  const state=fixture();const p=state.arena.finishY+state.config.marbleRadius;
  state.marbles[0].position={x:4000,y:p+30};state.marbles[0].velocity.y=-200;
  state.marbles[1].position={x:8000,y:p+100};state.marbles[1].velocity.y=-200;
  state.arena.hazards=[{id:'after-line',kind:'kill-zone',x:3500,y:p-200,width:1000,height:100}];
  const physics=stepMarblePhysics(state,[]);const rules=applyTournamentRules(physics.state,physics.contacts);
  assert.equal(physics.integrityIssue,undefined);assert.deepEqual(rules.state.qualifiedIds,[0]);
  assert.equal(rules.events.some(event=>event.type==='marble-eliminated'&&event.data.marbleId===0),false);
});

test('a lethal zone crossed before the finish cannot be skipped by ending outside it', () => {
  const state=fixture();const p=state.arena.finishY+state.config.marbleRadius;
  state.marbles[0].position={x:4000,y:p+100};state.marbles[0].velocity.y=-200;
  state.marbles[1].position={x:8000,y:p+160};state.marbles[1].velocity.y=-200;
  state.arena.hazards=[{id:'before-line',kind:'kill-zone',x:3500,y:p+20,width:1000,height:40}];
  const physics=stepMarblePhysics(state,[]);const rules=applyTournamentRules(physics.state,physics.contacts);
  assert.equal(physics.integrityIssue,undefined);assert.equal(physics.state.marbles[0].finishCrossing,null);
  assert.ok(physics.contacts.some(contact=>contact.lethal?.hazardId==='before-line'));
  assert.deepEqual(rules.state.qualifiedIds,[1]);
});

test('the finish gate excludes bodies outside the deck or below its physical floor', () => {
  for(const x of [-3000,4000]) {
    const state=fixture();const p=state.arena.finishY+state.config.marbleRadius;
    state.marbles[0].position={x,y:p+30};state.marbles[0].velocity.y=-200;
    state.marbles[0].elevation=-2000;state.marbles[0].grounded=false;
    state.marbles[1].position={x:8000,y:p+100};state.marbles[1].velocity.y=-200;
    const physics=stepMarblePhysics(state,[]);
    assert.equal(physics.state.marbles[0].finishCrossing,null);
    assert.deepEqual(applyTournamentRules(physics.state,physics.contacts).state.qualifiedIds,[1]);
  }
});

test('an overhead generated ramp cannot hide the lower deck from a descending sphere', () => {
  const state=fixture();state.arena=generateMarbleArena(state.config,1,NamedRng.fromSeed('critic-ramp'),2);
  const marble=state.marbles[0],ramp=state.arena.ramps[0];
  marble.position={x:ramp.x+ramp.width/2,y:ramp.y+ramp.height/2};
  const deck=state.arena.surfaces.find(surface=>marble.position.y>=surface.y&&marble.position.y<=surface.y+surface.height);
  const floor=deck.baseElevation+(marble.position.y-deck.y)*deck.slopeYPermille/1000;
  marble.elevation=Math.round(floor)+10;marble.verticalVelocity=-100;marble.grounded=false;
  state.marbles[1].status='eliminated';state.marbles[1].roundStatus='out';state.activeIds=[0];
  const physics=stepMarblePhysics(state,[]);
  assert.equal(physics.integrityIssue,undefined);assert.ok(physics.contacts.some(contact=>contact.kind==='surface'&&contact.colliderId===deck.id));
  assert.ok(physics.state.marbles[0].elevation>=floor-2);
});

test('a supported lower sphere supplies a reaction instead of absorbing vertical bounce energy', () => {
  const state=fixture();state.marbles[1].position={...state.marbles[0].position};
  state.marbles[1].elevation=600;state.marbles[1].verticalVelocity=-200;state.marbles[1].grounded=false;
  const physics=stepMarblePhysics(state,[]);const [lower,upper]=physics.state.marbles;
  assert.equal(physics.integrityIssue,undefined);assert.equal(lower.elevation,0);assert.equal(lower.verticalVelocity,0);
  assert.equal(upper.verticalVelocity,172-state.config.gravityPerTick);assert.ok(upper.elevation-lower.elevation>=560);
});

test('a sloped machine-top impulse precedes and correctly orders the following finish', () => {
  const state=fixture(),p=state.arena.finishY+state.config.marbleRadius;
  state.arena.obstacles=[{id:'sloped-top',kind:'block',x:3000,y:p-1000,width:2000,height:2000,baseElevation:0,collisionHeight:760,slopeYPermille:80}];
  Object.assign(state.marbles[0],{position:{x:4000,y:p+100},velocity:{x:0,y:-200},elevation:869,verticalVelocity:-400,grounded:false});
  state.marbles[1].position={x:8000,y:p+92};state.marbles[1].velocity.y=-200;
  const physics=stepMarblePhysics(state,[]),time=physics.state.marbles[0].finishCrossing;
  // Independent plane intersection and restitution equation. Fractional impact
  // velocity must survive until the tick boundary, including this finish path.
  const slope=.08,length=Math.hypot(slope,1),ny=-slope/length,nz=1/length;
  const sphereBottomAtTop=760+slope*1100+state.config.marbleRadius*(length-1);
  const contactTime=(869-sphereBottomAtTop)/(400-200*slope);
  const vyAfter=-200-1.22*(-200*ny-400*nz)*ny;
  const expected=contactTime+(100-200*contactTime)/-vyAfter;
  assert.equal(physics.integrityIssue,undefined);assert.ok(Math.abs(time.numerator/time.denominator-expected)<=1e-12);
  assert.deepEqual(applyTournamentRules(physics.state,physics.contacts).state.qualifiedIds,[0]);
});

test('cylinder and translating machine tops receive real landing contacts without side teleport', () => {
  for(const shape of ['bumper','sweeper']) {
    const state=fixture(),marble=state.marbles[0];
    const top=shape==='bumper'?780:660;
    Object.assign(marble,{position:{x:5000,y:5000},elevation:top+20,verticalVelocity:-100,grounded:false});
    state.marbles[1].status='eliminated';state.marbles[1].roundStatus='out';state.activeIds=[0];
    if(shape==='bumper') state.arena.bumpers=[{id:'machine',kind:'bumper',x:5000,y:5000,radius:360,restitutionPermille:850,baseElevation:0,collisionHeight:top}];
    else state.arena.sweepers=[{id:'machine',kind:'sweeper',baseX:4700,baseY:4700,width:900,height:900,axis:'x',amplitude:100,periodTicks:60,phaseTicks:15,restitutionPermille:820,baseElevation:0,collisionHeight:top}];
    const physics=stepMarblePhysics(state,[]);
    assert.equal(physics.integrityIssue,undefined);assert.ok(physics.contacts.some(contact=>contact.kind==='surface'&&contact.colliderId==='machine'));
    assert.equal(physics.state.marbles[0].position.x,5000);assert.ok(physics.state.marbles[0].elevation>=top);
  }
});

test('all approaching simultaneous contacts at the exact tick endpoint are resolved', () => {
  const state=fixture(3);
  for(const [index,x,velocity] of [[0,2000,100],[1,2660,0],[2,3320,-100]]) {
    state.marbles[index].position={x,y:5000};state.marbles[index].velocity.x=velocity;
  }
  const physics=stepMarblePhysics(state,[]);
  assert.equal(physics.integrityIssue,undefined);
  assert.ok(physics.contacts.some(contact=>contact.key==='marble:0:1'));
  assert.ok(physics.contacts.some(contact=>contact.key==='marble:1:2'));
  const velocities=physics.state.marbles.map(marble=>marble.velocity.x);
  assert.ok(velocities[0]<=velocities[1]&&velocities[1]<=velocities[2]);
});

test('survival timeout ranks a supported entrant ahead of a falling body beneath the center tile', () => {
  const state=fixture();state.arena=generateMarbleArena(state.config,2,NamedRng.fromSeed('timeout-support'),2);
  state.roundIndex=2;state.roundNumber=3;state.roundTick=state.config.roundTimeoutTicks;
  Object.assign(state.marbles[0],{position:{x:12000,y:12000},elevation:-1000,verticalVelocity:-100,grounded:false});
  state.marbles[1].position={x:13000,y:12000};
  assert.deepEqual(applyTournamentRules(state,[]).state.qualifiedIds,[1]);
});

test('an exhausted continuous contact budget reports a technical failure instead of skipping remaining time', () => {
  const state=fixture(40);state.config={...state.config,maxContactsPerTick:32,marbleRestitutionPermille:1000};
  state.marbles.forEach((marble,index)=>{marble.position={x:1000+index*560,y:5000};marble.velocity.x=index===0?360:0;});
  const physics=stepMarblePhysics(state,[]);
  assert.equal(physics.integrityIssue?.code,'contact-overflow');
  assert.match(physics.integrityIssue.detail,/remaining physical time was not simulated/);
  assert.equal(physics.state.result,undefined,'physics must not turn a numerical work limit into a champion');
  assert.ok(physics.state.marbles.every(marble=>Number.isSafeInteger(marble.position.x)));
});

test('grazing the generated stationary rotor is a continuous three-dimensional contact', () => {
  const state=fixture();
  for(let index=0;index<10000;index++) {
    const arena=generateMarbleArena(state.config,2,NamedRng.fromSeed(`critic-rotor-${index}`),2);
    if(arena.rotors[0].phaseTicks===0){state.arena=arena;break;}
  }
  const rotor=state.arena.rotors[0];assert.ok(rotor&&rotor.phaseTicks===0);
  const endpoints=rotorTransform(rotor,0);const marble=state.marbles[0];
  Object.assign(marble,{position:{x:endpoints.bx+410,y:endpoints.by+140},velocity:{x:0,y:-280},elevation:0,verticalVelocity:0,grounded:true});
  state.marbles[1].status='eliminated';state.marbles[1].roundStatus='out';state.activeIds=[0];
  assert.ok(Math.hypot(410,state.config.marbleRadius-rotor.centerElevation)<state.config.marbleRadius+rotor.radius);
  const physics=stepMarblePhysics(state,[]);
  assert.equal(physics.integrityIssue,undefined);assert.ok(physics.contacts.some(contact=>contact.kind==='rotor'&&contact.impulse>0));
  assert.notEqual(physics.state.marbles[0].velocity.x,0,'a long crossing chord cannot pass through the rotor cap without momentum transfer');
});

test('a clear three-dimensional top-edge path does not hit an expanded XY silhouette', () => {
  for(const kind of ['block','cylinder']) {
    const state=fixture();const marble=state.marbles[0];
    state.marbles[1].status='eliminated';state.marbles[1].roundStatus='out';state.activeIds=[0];
    if(kind==='block')state.arena.obstacles=[{id:'low-machine',kind:'block',x:5000,y:4500,width:500,height:1000,baseElevation:0,collisionHeight:780}];
    else state.arena.bumpers=[{id:'low-machine',kind:'bumper',x:5360,y:5000,radius:360,baseElevation:0,collisionHeight:780,restitutionPermille:850}];
    Object.assign(marble,{position:{x:4700,y:5000},velocity:{x:200,y:0},elevation:779,verticalVelocity:0,grounded:false});
    assert.ok(Math.hypot(100,279)>state.config.marbleRadius);
    const physics=stepMarblePhysics(state,[]);
    assert.equal(physics.integrityIssue,undefined);assert.equal(physics.contacts.length,0);
    assert.equal(physics.state.marbles[0].position.x,4900);assert.equal(physics.state.marbles[0].velocity.x,200);
  }
});

test('an exact tangent on an authored bank does not create a zero-time surface loop', () => {
  const state=fixture(),marble=state.marbles[0];
  state.arena.surfaces=[{id:'exact-bank',x:0,y:0,width:state.arena.width,height:state.arena.height,
    baseElevation:10000,slopeXPermille:-180,slopeYPermille:140}];
  const x=10000,y=50000;
  Object.assign(marble,{position:{x,y},velocity:{x:23,y:1},verticalVelocity:-4,
    elevation:Math.round(10000-x*.18+y*.14+state.config.marbleRadius*(Math.hypot(.18,.14,1)-1)),grounded:true});
  state.marbles[1].status='eliminated';state.marbles[1].roundStatus='out';state.activeIds=[0];
  assert.equal(marble.verticalVelocity*1000-(-180*23+140),0,'the authored tangent is exactly representable');
  const physics=stepMarblePhysics(state,[]);
  assert.equal(physics.integrityIssue,undefined);
  assert.deepEqual(physics.state.marbles[0].position,{x:x+23,y:y+1});
  assert.equal(physics.contacts.filter(contact=>contact.colliderId==='exact-bank').length,0);
});

test('a real sub-unit grazing impulse preserves rebound and remaining physical time', () => {
  const {advanceContinuousMotion}=require('../../dist/games/marble-survival/src/physics/continuous.js');
  const state=fixture(),[a,b]=state.marbles;state.arena.surfaces=[];
  Object.assign(a,{position:{x:10000,y:50000},velocity:{x:0,y:0},elevation:1000,verticalVelocity:0,grounded:false});
  Object.assign(b,{position:{x:10559,y:49720},velocity:{x:1,y:279},elevation:1000,verticalVelocity:0,grounded:false});
  const p={x:559,y:-280},v={x:1,y:279},diameter=560;
  const A=v.x*v.x+v.y*v.y,B=p.x*v.x+p.y*v.y,C=p.x*p.x+p.y*p.y-diameter*diameter;
  const entry=(-B-Math.sqrt(B*B-A*C))/A;
  const n={x:(p.x+v.x*entry)/diameter,y:(p.y+v.y*entry)/diameter};
  const incoming=v.x*n.x+v.y*n.y,restitution=state.config.marbleRestitutionPermille/1000;
  const impulse=-(1+restitution)*incoming/2;
  assert.ok(impulse>0&&Math.abs(impulse*n.x)<.5&&Math.abs(impulse*n.y)<.5,'the real impulse is below integer velocity precision');
  const working=structuredClone(state),contacts=[],budget={used:0};
  const issue=advanceContinuousMotion(working,working.marbles,[],0,1,contact=>contacts.push(contact),budget);
  assert.equal(issue,undefined);assert.equal(budget.used,1);assert.equal(contacts.length,1);
  const [afterA,afterB]=working.marbles;
  assert.ok(Math.abs(afterA.velocity.x+impulse*n.x)<1e-10);
  assert.ok(Math.abs(afterA.velocity.y+impulse*n.y)<1e-10);
  assert.ok(Math.abs(afterA.velocity.x+afterB.velocity.x-v.x)<1e-10);
  assert.ok(Math.abs(afterA.velocity.y+afterB.velocity.y-v.y)<1e-10);
  const outgoing=(afterB.velocity.x-afterA.velocity.x)*n.x+(afterB.velocity.y-afterA.velocity.y)*n.y;
  assert.ok(Math.abs(outgoing+restitution*incoming)<1e-10,'the normal rebound must satisfy restitution before tick quantization');
  assert.ok(Math.abs(afterA.position.x-(a.position.x-impulse*n.x*(1-entry)))<1e-9,'the remaining interval must actually be integrated');
  const physics=stepMarblePhysics(state,[]);
  assert.equal(physics.integrityIssue,undefined);assert.ok(physics.contacts.some(contact=>contact.key==='marble:0:1'));
  for(const marble of physics.state.marbles) for(const value of [marble.position.x,marble.position.y,marble.elevation,
    marble.velocity.x,marble.velocity.y,marble.verticalVelocity]) assert.ok(Number.isSafeInteger(value));
  assert.equal(stepMarblePhysics(physics.state,[]).integrityIssue,undefined);
});

test('a lethal boundary coincident with the finish wins precedence at one-third and two-thirds of a tick', () => {
  for(const speed of [150,300,360]) {
    const state=fixture(),plane=state.arena.finishY+state.config.marbleRadius;
    Object.assign(state.marbles[0],{position:{x:4000,y:plane+100},velocity:{x:0,y:-speed}});
    Object.assign(state.marbles[1],{position:{x:8000,y:plane+120},velocity:{x:0,y:-speed}});
    state.arena.hazards=[{id:'coincident-line',kind:'kill-zone',x:3500,y:plane-100,width:1000,height:100}];
    const physics=stepMarblePhysics(state,[]),rules=applyTournamentRules(physics.state,physics.contacts);
    assert.equal(physics.integrityIssue,undefined);
    assert.equal(physics.state.marbles[0].finishCrossing,null,`same-instant lethal precedence at ${100}/${speed}`);
    assert.ok(physics.contacts.some(contact=>contact.lethal?.hazardId==='coincident-line'));
    assert.deepEqual(rules.state.qualifiedIds,[1]);
  }
});
