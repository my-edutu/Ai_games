'use strict';

// Measures actual production authority calls. It supplies no competitor action,
// changes no course and performs no display work. These are host-local CPU
// observations, not GPU, intended-device, fairness or long-soak acceptance.
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../../..');
const api=require(path.join(root,'dist/games/marble-survival/src/index.js'));
const solver=require(path.join(root,'dist/games/marble-survival/src/physics/solver.js'));
const options=Object.fromEntries(process.argv.slice(2).map(argument=>{
  const match=/^--(rosters|seed|out)=(.+)$/.exec(argument);
  if(!match)throw new RangeError(`Unknown argument: ${argument}`);
  return [match[1],match[2]];
}));
const rosters=(options.rosters||'8,16,32,64').split(',').map(Number);
if(!rosters.length||rosters.some(n=>!Number.isInteger(n)||n<2||n>64))throw new RangeError('rosters');
const seed=options.seed||'marble-authority-measurement-20261204';
const out=path.resolve(options.out||path.join(root,'artifacts/marble-authority-measurement.json'));
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function summary(values){
  if(!values.length)return {count:0};
  const ordered=[...values].sort((a,b)=>a-b);
  const quantile=q=>ordered[Math.max(0,Math.ceil(ordered.length*q)-1)];
  return {count:values.length,p50:quantile(.5),p95:quantile(.95),p99:quantile(.99),
    max:ordered.at(-1),mean:values.reduce((total,value)=>total+value,0)/values.length};
}
const report={sourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
  sourceDirty:execFileSync('git',['status','--porcelain','--untracked-files=no'],{cwd:root,encoding:'utf8'}).trim().length>0,
  compiledHashes:Object.fromEntries(['physics/solver.js','physics/continuous.js','physics/collision-geometry.js',
    'physics/course.js','rules/tournament.js','runtime/run.js','generation/arena.js'].map(file=>[file,hash(path.join(root,'dist/games/marble-survival/src',file))])),
  host:{platform:os.platform(),cpu:os.cpus()[0]?.model,cpuCount:os.cpus().length,memoryBytes:os.totalmem(),node:process.version},
  method:{clock:'performance.now()',percentiles:'nearest rank',profile:'unchanged production configuration except requested roster size',
    physics:'Duration of the real stepMarblePhysics call, including its validation and contact resolution.',
    authority:'Duration of MarbleRuntime.step while active with no intro remaining, including policy, physics, rules and any deadline-only adjudication.',
    checkpoint:'JSON serialization and restoration in the same process; this does not test a cold process or filesystem recovery.',
    continuation:'State and event equivalence through the next tournament start and at least 32 actual physics steps, after intermission and introduction.',
    resultCounts:'First-tournament result ledger, tournament/title career totals and qualifications from roundResults. This does not audit every record or a multi-season history.',
    memory:'Process memory includes this measurement harness, duration arrays and any retained evidence.',
    concurrency:'Background activity is not controlled by this script; record it separately for a target-host benchmark.'},
  limitations:['No renderer or browser is measured.','One tournament per population is diagnostic, not a fairness campaign or unattended soak.',
    'A completed result does not establish collision correctness or visual quality.'],rows:[]};
fs.mkdirSync(path.dirname(out),{recursive:true});
const save=()=>fs.writeFileSync(out,JSON.stringify(report,null,2));
const physicalStep=solver.stepMarblePhysics;
let collecting=null,physicalCalls=0;
solver.stepMarblePhysics=function(...args){
  const start=performance.now();
  physicalCalls++;
  try{return physicalStep(...args);}
  finally{if(collecting)collecting.push(performance.now()-start);}
};
try{
  for(const rosterSize of rosters){
    const runtime=api.MarbleRuntime.create({rosterSize},`${seed}:${rosterSize}`);
    const physicsMs=[],authorityMs=[],memory=[];
    const eventCounts={},stages=[];
    let stageKey='',steps=0,prior=runtime.state;
    const started=performance.now();
    const limit=6*(runtime.config.roundTimeoutTicks+runtime.config.roundResultTicks+2)+runtime.config.intermissionTicks+2;
    while(!['tournament-result','quarantined'].includes(runtime.state.lifecycle)&&steps<limit){
      const currentKey=`${runtime.state.roundIndex}:${runtime.state.championshipHeat}`;
      if(currentKey!==stageKey){
        stageKey=currentKey;
        stages.push({round:runtime.state.roundIndex,heat:runtime.state.championshipHeat,
          title:runtime.state.arena.course?.title,entrants:runtime.state.activeIds.length,startedAtTick:runtime.state.tick});
      }
      const active=runtime.state.lifecycle==='active'&&runtime.state.roundIntroRemaining===0;
      prior=runtime.state;
      collecting=active?physicsMs:null;
      const at=performance.now();runtime.step();
      if(active)authorityMs.push(performance.now()-at);
      collecting=null;steps++;
      for(const event of runtime.drainEvents())eventCounts[event.type]=(eventCounts[event.type]||0)+1;
      if(steps%600===0)memory.push({step:steps,active:runtime.state.activeIds.length,...process.memoryUsage()});
    }
    const terminal=runtime.state;
    const row={rosterSize,seed:`${seed}:${rosterSize}`,config:runtime.config,steps,wallMs:performance.now()-started,
      lifecycle:terminal.lifecycle,result:terminal.result??null,issue:terminal.integrityIssue??null,
      completed:terminal.lifecycle==='tournament-result',physicsMs:summary(physicsMs),authorityMs:summary(authorityMs),
      eventCounts,stages,rounds:terminal.roundResults,checksum:api.marbleStateChecksum(terminal),memory,
      checkpointRestored:false,continuationMatches:false,resultAndCareerCountsReconcile:false};
    if(row.completed){
      const restored=api.restoreMarbleSnapshot(JSON.parse(JSON.stringify(api.createMarbleSnapshot(runtime))));
      row.checkpointRestored=api.marbleStateChecksum(restored.state)===row.checksum;
      const championId=terminal.result.kind==='champion'?terminal.result.championId:null;
      const ledger=terminal.season.recentResults;
      row.resultAndCareerCountsReconcile=terminal.season.completedTournaments===1&&ledger.length===1
        &&ledger[0].runIndex===terminal.runIndex&&ledger[0].kind===terminal.result.kind
        &&ledger[0].championId===championId&&ledger[0].tournamentTicks===terminal.result.tournamentTicks
        &&terminal.marbles.every(m=>m.career?.tournaments===1&&m.career.championships===(championId===m.id?1:0)
          &&m.career.qualifications===terminal.roundResults.filter(round=>round.qualifierIds.includes(m.id)).length);
      row.continuationMatches=true;row.continuationSteps=0;row.continuationPhysicsSteps=0;
      const nextRun=terminal.runIndex+1;
      const continuationLimit=2*(runtime.config.intermissionTicks+runtime.config.roundIntroTicks+runtime.config.roundResultTicks+66);
      while(row.continuationSteps<continuationLimit&&row.continuationPhysicsSteps<32){
        const firstCalls=physicalCalls;runtime.step();
        const firstDelta=physicalCalls-firstCalls;
        const secondCalls=physicalCalls;restored.step();
        const secondDelta=physicalCalls-secondCalls;
        row.continuationSteps++;
        if(runtime.state.runIndex>=nextRun&&firstDelta>0)row.continuationPhysicsSteps++;
        if(firstDelta!==secondDelta||api.marbleStateChecksum(runtime.state)!==api.marbleStateChecksum(restored.state)
          ||JSON.stringify(runtime.drainEvents())!==JSON.stringify(restored.drainEvents()))row.continuationMatches=false;
        if(runtime.state.lifecycle==='quarantined'||restored.state.lifecycle==='quarantined')break;
      }
      row.continuationRunIndex=runtime.state.runIndex;
      row.continuationMatches=row.continuationMatches&&runtime.state.runIndex===nextRun&&row.continuationPhysicsSteps===32;
    }else{
      const failureFile=out.replace(/\.json$/,'')+`-${rosterSize}-failure.json`;
      fs.writeFileSync(failureFile,JSON.stringify({before:prior,after:terminal}));row.failureFile=failureFile;
    }
    report.rows.push(row);save();
    process.stdout.write(JSON.stringify({...row,config:undefined,memory:undefined,stages:undefined,rounds:undefined})+'\n');
  }
}finally{solver.stepMarblePhysics=physicalStep;collecting=null;save();}
if(report.rows.some(row=>!row.completed||!row.checkpointRestored||!row.continuationMatches||!row.resultAndCareerCountsReconcile))process.exitCode=1;
