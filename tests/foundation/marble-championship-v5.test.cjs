'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {MarbleRuntime,applyTournamentRules,createMarbleSnapshot,restoreMarbleSnapshot,
  createMarblePresentationSnapshot,marbleStateChecksum}=require('../../dist/games/marble-survival/src/index.js');

function tiedFinal() {
  const runtime=MarbleRuntime.create({rosterSize:2,roundQuotas:[1,1,1,1,1],roundIntroTicks:0,
    roundResultTicks:2,frictionPermille:1000},'physical-title-deadheat');
  const s=runtime.state;s.roundIndex=4;s.roundNumber=5;s.currentQuota=1;s.arena.roundIndex=4;s.arena.archetype='championship';
  s.arena.course={mode:'race',title:'Exact title tie fixture',killElevation:-3000};
  s.arena.surfaces=[{id:'finish-deck',x:0,y:0,width:s.arena.width,height:s.arena.height,baseElevation:0,slopeXPermille:0,slopeYPermille:0}];
  for(const key of ['obstacles','bumpers','hazards','windZones','sweepers','ramps','rotors']) s.arena[key]=[];
  const plane=s.arena.finishY+s.config.marbleRadius;
  s.marbles.forEach((marble,index)=>Object.assign(marble,{position:{x:8000+index*8000,y:plane+100},
    velocity:{x:0,y:-200},elevation:0,verticalVelocity:0,grounded:true}));
  runtime.step();return runtime;
}

function startSuddenDeath(runtime) {
  for(let count=0;runtime.state.lifecycle==='round-result'&&count<5;count++)runtime.step();
  assert.equal(runtime.state.lifecycle,'active');assert.equal(runtime.state.championshipHeat,2);
}

test('an exact title tie awards nobody and declares one real sudden-death heat',()=>{
  const runtime=tiedFinal(),state=runtime.state;
  assert.equal(state.lifecycle,'round-result');assert.equal(state.result,undefined);
  assert.deepEqual([...state.qualifiedIds].sort(),[0,1]);assert.equal(state.season.completedTournaments,0);
  assert.ok(state.marbles.every(marble=>marble.career.tournaments===0&&marble.career.championships===0&&marble.career.qualifications===0));
  const events=runtime.getPendingEvents();assert.ok(events.some(event=>event.type==='championship-deadheat'));
  assert.equal(events.some(event=>event.type==='qualification-deadheat'),false,'a title must never be selected from seeded rank');
  const restored=restoreMarbleSnapshot(JSON.parse(JSON.stringify(createMarbleSnapshot(runtime))));
  startSuddenDeath(runtime);startSuddenDeath(restored);
  assert.equal(marbleStateChecksum(runtime.state),marbleStateChecksum(restored.state));
  const publicState=createMarblePresentationSnapshot(runtime.state,runtime.getPendingEvents());
  assert.equal(publicState.round.heatNumber,2);assert.equal(publicState.round.isTiebreak,true);
  assert.equal(publicState.arena.course.mode,'survival');assert.equal(publicState.arena.course.title,'Crown sudden death');
  assert.ok(publicState.round.timeoutTicks<=runtime.config.roundIntroTicks+runtime.config.tickRate*30);
  assert.equal(runtime.state.roundResults.length,0,'an unresolved first heat is not a completed final');
});

test('only the terminal physical winner receives a title and one career update',()=>{
  const runtime=tiedFinal();startSuddenDeath(runtime);
  const victim=runtime.state.marbles[0];runtime.state.arena.hazards.push({id:'physical-loss',kind:'kill-zone',
    x:victim.position.x-300,y:victim.position.y-300,width:600,height:600});
  runtime.step();
  assert.equal(runtime.state.result?.kind,'champion');assert.equal(runtime.state.result.championId,1);
  assert.equal(runtime.state.season.completedTournaments,1);
  assert.deepEqual(runtime.state.marbles.map(marble=>marble.career.championships),[0,1]);
  assert.ok(runtime.state.marbles.every(marble=>marble.career.tournaments===1));
  const repeated=applyTournamentRules(runtime.state,[]);
  assert.deepEqual(repeated.state.season,runtime.state.season);assert.deepEqual(repeated.events,[]);
  const restored=restoreMarbleSnapshot(JSON.parse(JSON.stringify(createMarbleSnapshot(runtime))));
  assert.equal(marbleStateChecksum(restored.state),marbleStateChecksum(runtime.state));
});

test('simultaneous elimination in sudden death is an explicit no-winner result',()=>{
  const runtime=tiedFinal();startSuddenDeath(runtime);
  const before=structuredClone(runtime.state.records);
  runtime.state.arena.hazards=[{id:'simultaneous-loss',kind:'kill-zone',x:0,y:0,width:runtime.state.arena.width,height:runtime.state.arena.height}];
  runtime.step();
  assert.equal(runtime.state.result?.kind,'no-winner');assert.equal(runtime.state.result.reason,'no-survivors');
  assert.deepEqual(runtime.state.records,before);assert.ok(runtime.state.marbles.every(marble=>marble.career.championships===0));
  assert.equal(runtime.state.season.completedTournaments,1);
});

test('multiple survivors at the bounded sudden-death deadline cannot produce a seed-selected title',()=>{
  const runtime=tiedFinal();startSuddenDeath(runtime);
  const s=runtime.state;s.roundTick=runtime.config.tickRate*30;s.tick+=s.roundTick;s.tournamentTick+=s.roundTick;
  const center={x:s.arena.width/2,y:s.arena.height/2};
  s.marbles.forEach((marble,index)=>Object.assign(marble,{position:{x:center.x+(index?600:-600),y:center.y},
    elevation:0,verticalVelocity:0,grounded:true,velocity:{x:0,y:0}}));
  const before=structuredClone(s.records);const result=applyTournamentRules(s,[]);
  assert.equal(result.state.result?.kind,'no-winner');assert.equal(result.state.result.reason,'unresolved-deadheat');
  assert.deepEqual(result.state.records,before);assert.equal(result.state.qualifiedIds.length,0);
  assert.equal(result.events.some(event=>event.type==='qualification-deadheat'||event.type==='tournament-champion'),false);
  assert.equal(result.state.roundResults.at(-1).resolution,'deadheat-timeout');
});

function deadlineFixture(roundTick) {
  const runtime=tiedFinal();startSuddenDeath(runtime);const s=runtime.state;
  s.arena.surfaces=[{id:'deadline-floor',x:0,y:0,width:s.arena.width,height:s.arena.height,
    baseElevation:0,slopeXPermille:0,slopeYPermille:0}];
  for(const key of ['obstacles','bumpers','hazards','windZones','sweepers','ramps','rotors'])s.arena[key]=[];
  s.marbles.forEach((marble,index)=>Object.assign(marble,{position:{x:4000+index*4000,y:5000},
    velocity:{x:0,y:index===0?10:0},elevation:0,verticalVelocity:0,grounded:true}));
  s.arena.hazards=[{id:'after-deadline',kind:'kill-zone',x:3500,y:5015,width:1000,height:100}];
  s.roundTick=roundTick;s.tick+=roundTick;s.tournamentTick+=roundTick;
  return runtime;
}

test('the last allowed sudden-death interval resolves at the deadline before a later hazard can award a title',()=>{
  const runtime=deadlineFixture(1799);
  const restored=restoreMarbleSnapshot(JSON.parse(JSON.stringify(createMarbleSnapshot(runtime))));
  runtime.step();restored.step();
  assert.equal(marbleStateChecksum(runtime.state),marbleStateChecksum(restored.state));
  assert.equal(runtime.state.roundTick,1800);assert.equal(runtime.state.marbles[0].position.y,5010);
  assert.equal(runtime.state.lifecycle,'tournament-result');assert.equal(runtime.state.result?.kind,'no-winner');
  assert.equal(runtime.state.result.reason,'unresolved-deadheat');
  assert.equal(runtime.state.roundResults.at(-1).durationTicks,1800+runtime.state.championshipPriorHeatTicks);
  assert.equal(runtime.state.result.tournamentTicks,runtime.state.tournamentTick);
  assert.ok(runtime.state.marbles.every(marble=>marble.career.championships===0));
  runtime.step();assert.equal(runtime.state.lifecycle,'intermission');assert.equal(runtime.state.marbles[0].position.y,5010);
});

test('restoring an active sudden-death state at its deadline never advances physics again',()=>{
  const runtime=deadlineFixture(1800);
  runtime.state.marbles[0].position.y=5010;
  const restored=restoreMarbleSnapshot(JSON.parse(JSON.stringify(createMarbleSnapshot(runtime))));
  const before=structuredClone(restored.state);
  restored.step();
  assert.equal(restored.state.roundTick,1800);assert.equal(restored.state.tick,before.tick);
  assert.equal(restored.state.tournamentTick,before.tournamentTick);
  assert.equal(restored.state.marbles[0].position.y,5010);
  assert.equal(restored.state.result?.kind,'no-winner');assert.equal(restored.state.result.reason,'unresolved-deadheat');
  assert.equal(restored.getPendingEvents().some(event=>event.type==='tournament-champion'),false);
});

function fourFinalists(reason) {
  const runtime=MarbleRuntime.create({rosterSize:8,roundQuotas:[4,4,4,4,1],roundIntroTicks:0,
    roundResultTicks:2,frictionPermille:1000},`decider-provenance-${reason}`);
  const s=runtime.state;s.roundIndex=4;s.roundNumber=5;s.currentQuota=1;s.arena.roundIndex=4;s.arena.archetype='championship';
  s.roundEntrantIds=[0,1,2,3];s.activeIds=[0,1,2,3];s.eliminatedIds=[4,5,6,7];
  s.arena.course={mode:'race',title:'Four finalist provenance fixture',killElevation:-3000};
  s.arena.surfaces=[{id:'final-deck',x:0,y:0,width:s.arena.width,height:s.arena.height,
    baseElevation:0,slopeXPermille:0,slopeYPermille:0}];
  for(const key of ['obstacles','bumpers','hazards','windZones','sweepers','ramps','rotors'])s.arena[key]=[];
  const plane=s.arena.finishY+s.config.marbleRadius;
  s.marbles.forEach((marble,index)=>Object.assign(marble,{position:{x:2000+index*2000,y:plane+(index<2?100:1000)},
    velocity:{x:0,y:reason==='finish'?-200:0},elevation:0,verticalVelocity:0,grounded:true,
    status:index<4?'active':'eliminated',roundStatus:index<4?'racing':'out',roundSeedRank:index+1}));
  if(reason==='timeout'){s.roundTick=s.config.roundTimeoutTicks;s.tick=s.roundTick;s.tournamentTick=s.roundTick;}
  runtime.step();return runtime;
}

test('decider reason and actual heat entrants survive hold, restore and advancement without rewriting historical finalists',()=>{
  for(const reason of ['finish','timeout']) {
    const runtime=fourFinalists(reason),expectedIds=reason==='finish'?[0,1]:[0,1,2,3];
    assert.equal(runtime.state.lifecycle,'round-result');
    assert.deepEqual(runtime.state.championshipTiebreak,{reason,entrantIds:expectedIds});
    assert.deepEqual(runtime.state.roundEntrantIds,[0,1,2,3]);
    const restored=restoreMarbleSnapshot(JSON.parse(JSON.stringify(createMarbleSnapshot(runtime))));
    startSuddenDeath(runtime);startSuddenDeath(restored);
    assert.equal(marbleStateChecksum(runtime.state),marbleStateChecksum(restored.state));
    assert.deepEqual(restored.state.championshipTiebreak,{reason,entrantIds:expectedIds});
    assert.deepEqual(restored.state.activeIds,expectedIds);
    assert.deepEqual(restored.state.roundEntrantIds,[0,1,2,3]);
    restored.restart();assert.equal(restored.state.championshipTiebreak,null);
  }
});

test('checkpoint validation rejects invented decider provenance or a non-finalist entrant',()=>{
  for(const corrupt of [metadata=>{metadata.reason='invented';},metadata=>{metadata.entrantIds=[0,4];},
    metadata=>{metadata.entrantIds=[0,0];}]) {
    const runtime=fourFinalists('finish');
    assert.ok(runtime.state.championshipTiebreak);
    corrupt(runtime.state.championshipTiebreak);
    assert.throws(()=>createMarbleSnapshot(runtime),/championship/i);
  }
});
