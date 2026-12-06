'use strict';
// Evidence-only render submission metadata, not compositor/pixel proof.
function createSubmissionObserver({maxRuns=128,maxGapMs=500,minDwellMs=1600}={}){
 const runs=new Map();let last=null,lastAt=-Infinity,overflow=false,conflict=false,invalidTimes=0,observations=0;
 function observe(frame,at){
  observations++;
  if(!Number.isFinite(at)||at<lastAt){invalidTimes++;last=null;return;}
  lastAt=at;
  const s=frame?.snapshot,run=s?.runIndex,champion=s?.result?.championId;
  const terminal=!frame?.replay&&Number.isInteger(run)&&Number.isInteger(s.tick)&&Number.isInteger(s.round?.index)&&frame.arenaId===s.arena?.id&&['intermission','tournament-result'].includes(s.lifecycle)&&((s.result?.kind==='champion'&&Number.isInteger(champion)&&s.camera?.championId===champion)||(s.result?.kind==='no-winner'&&champion===null&&s.camera?.championId===null));
  if(!terminal){last=null;return;}
  const key=JSON.stringify([run,s.arena.id,s.round.index,s.result.kind,champion]);
  let row=runs.get(run);
  if(row&&row.key!==key){conflict=true;last=null;return;}
  if(!row){if(runs.size>=maxRuns){overflow=true;last=null;return;}row={key,runIndex:run,arena:s.arena.id,roundIndex:s.round.index,kind:s.result.kind,championId:champion,firstAt:at,lastAt:at,firstTick:s.tick,lastTick:s.tick,submissions:0,longestQualifiedSpanMs:0,qualifiedSubmissions:0,settledAt:null};runs.set(run,row);}
  if(s.tick<row.lastTick){conflict=true;last=null;return;}
  row.lastAt=at;row.lastTick=s.tick;row.submissions++;
  const qualified=s.result.kind==='no-winner'?frame.cameraMode!=='champion':frame.cameraMode==='champion'&&frame.cameraFocusIds?.includes(champion)&&frame.cameraClearance!=='unresolved';
  if(qualified){
   row.qualifiedSubmissions++;
   const same=last?.key===key&&last.qualified&&at-last.at<=maxGapMs;
   const start=same?last.start:at,duration=at-start;
   row.longestQualifiedSpanMs=Math.max(row.longestQualifiedSpanMs,duration);
   if(duration>=minDwellMs&&row.settledAt===null)row.settledAt=at;
   last={at,key,qualified:true,start};
  }else last={at,key,qualified:false,start:at};
 }
 function summary(){return {observations,overflow,conflict,invalidTimes,maxGapMs,minDwellMs,results:[...runs.values()].map(({key,...r})=>({...r}))};}
 return {observe,summary};
}
module.exports={createSubmissionObserver};
