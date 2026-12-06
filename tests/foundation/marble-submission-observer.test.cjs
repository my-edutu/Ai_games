'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSubmissionObserver}=require('../../games/marble-survival/scripts/submission-observer.cjs');
function controls(createSubmissionObserver,eq){
const frame=(run=0,tick=10,mode='champion',replay=false)=>({snapshot:{runIndex:run,tick,round:{index:4},arena:{id:'arena-'+run},lifecycle:'intermission',result:{kind:'champion',championId:2},camera:{championId:2}},arenaId:'arena-'+run,replay,cameraMode:mode,cameraFocusIds:[2]});
let o=createSubmissionObserver();
for(let i=0;i<=4;i++)o.observe(frame(0,10+i),100+i*400);
o.observe(frame(1),1800);o.observe(frame(2),2000);
eq(o.summary().results.map(r=>r.runIndex).join(','),'0,1,2');eq(o.summary().results[0].settledAt,1700);eq(o.summary().results[1].settledAt,null);
o=createSubmissionObserver();o.observe(frame(),100);o.observe(frame(),101);o.observe(frame(0,10,'duel'),200);o.observe(frame(),1800);o.observe(frame(),1801);
eq(o.summary().results[0].longestQualifiedSpanMs,1);eq(o.summary().results[0].settledAt,null);
o=createSubmissionObserver();o.observe(frame(),100);o.observe(frame(),400);o.observe(frame(0,10,'champion',true),500);o.observe(frame(),600);o.observe({...frame(),cameraFocusIds:[5]},900);o.observe(frame(),1000);o.observe({...frame(),cameraClearance:'unresolved'},1400);o.observe(frame(),1500);o.observe(frame(),2200);eq(o.summary().results[0].longestQualifiedSpanMs,300);
o=createSubmissionObserver();const a=frame();o.observe({...a,snapshot:{...a.snapshot,result:{kind:'technical',championId:null}}},100);o.observe({...a,snapshot:{...a.snapshot,round:{}}},200);eq(o.summary().results.length,0);
o.observe(a,300);o.observe({...a,snapshot:{...a.snapshot,result:{kind:'champion',championId:4},camera:{championId:4}}},400);eq(o.summary().conflict,true);
o=createSubmissionObserver({maxRuns:1});o.observe(a,100);o.observe(frame(1),200);eq(o.summary().overflow,true);o.observe(a,NaN);eq(o.summary().invalidTimes,1);eq(o.summary().results.length,1);
o=createSubmissionObserver();const n={...a,snapshot:{...a.snapshot,result:{kind:'no-winner',championId:null},camera:{championId:null}},cameraMode:'empty'};
for(let i=0;i<=4;i++)o.observe(n,100+i*400);eq(o.summary().results[0].championId,null);eq(o.summary().results[0].settledAt,1700);
let copy=o.summary();copy.results[0].settledAt=0;eq(o.summary().results[0].settledAt,1700);o.observe(a,1);eq(o.summary().invalidTimes,1);
}
test('submission metadata observer regression controls',()=>controls(createSubmissionObserver,assert.equal));
