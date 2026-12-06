'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {test}=require('node:test');
const html=fs.readFileSync(process.env.TINY_KINGDOM_SOURCE||
 path.join(__dirname,'../public/tiny-kingdom/index.html'),'utf8');

// Execute the actual observation and selection rules. Rendering/UI adapters
// below only record the requested camera; this contract makes no visual claim.
function productionFunction(name){
 const start=html.search(new RegExp('\\bfunction\\s+'+name+'\\s*\\('));
 assert.ok(start>=0,'Production function exists: '+name);
 for(let end=html.indexOf('}',start);end>=0;end=html.indexOf('}',end+1)){
  const source=html.slice(start,end+1);
  try{new vm.Script('('+source+')');return source;}
  catch(error){if(!(error instanceof SyntaxError))throw error;}
 }
 assert.fail('Complete production function: '+name);
}
const activityStart=html.indexOf('const ACTIVE_WORK_ACTIVITIES=');
const activityEnd=html.indexOf(']);',activityStart)+3;
assert.ok(activityStart>=0&&activityEnd>activityStart);
const production=html.slice(activityStart,activityEnd)+'\n'+[
 'isWorkingAtSite','chooseRealGrainWitness','getHarvestInteractionAudit',
 'getLiveWorkdayView','watchLiveWorkday','watchHarvestShift',
 'watchHouseholdErrand','watchVillageLife'
].map(productionFunction).join('\n');
function freeze(value){
 if(value&&typeof value==='object'){
  Object.values(value).forEach(freeze);Object.freeze(value);
 }
 return value;
}
function fixture(people){
 const authority=freeze({state:{t:23.5,food:180,seed:71},people,
  city:[[0,0]],workdayEvents:[],deliveryReceipts:[]});
 const before=JSON.stringify(authority),toasts=[],cameraRequests=[];
 const context={...authority,follow:false,selectedCitizen:0,
  grainJourney:null,villageDocumentary:null,forgeWitness:false,
  liveWorkday:false,liveWorkCommandBefore:null,commandView:'world',
  liveWorkTransitions:0,liveWorkCuts:0,liveWorkShotRetryAt:0,
  liveWorkShotDeferred:0,workdaySelected:-1,streetWalk:false,
  actionCameraZoom:null,actionCameraPitch:null,
  document:{body:{dataset:{workday:'off',villageDocumentary:'off'}},
   getElementById:()=>({setAttribute(){}})},
  window:{matchMedia:()=>({matches:true})},performance:{now:()=>100},
  chooseFilmableWorker:rows=>{
   assert.equal(rows.length,0,'Quiet fixture has no working actor');return null;
  },
  setCitizenFollow:enabled=>{context.follow=enabled;},
  updateFollowCamera:()=>{cameraRequests.push(context.people[context.selectedCitizen]);},
  setCommandView:view=>{context.commandView=view;},updateUI(){},
  showToast:message=>toasts.push(message),
  watchRealGrainJourney:()=>({source:'existing-grain-observation'}),
  attachVillageDocumentaryToGrainJourney(){},
  watchDelivery:()=>assert.fail('No fabricated courier'),
  getVillageDocumentaryAudit:()=>assert.fail('No fabricated active documentary'),
  advanceVillageDocumentary:()=>assert.fail('No fabricated active documentary')};
 vm.createContext(context);vm.runInContext("'use strict';\n"+production,context);
 const unchanged=()=>assert.equal(JSON.stringify(authority),before,
  'Observation cannot change people, jobs, routes, resources, time or seed');
 return {context,toasts,cameraRequests,unchanged};
}
function farmer(activity='Resting at home',path=[]){
 return {name:'Alina',job:'farmer',activity,path,x:12,z:3,workTimer:0};
}
test('night-time Watch village life follows a real resting farmer without inventing work',()=>{
 const f=fixture([farmer()]);
 const result=f.context.watchVillageLife();
 assert.equal(f.context.follow,true,'A Watch village life click must retain an actual subject');
 assert.equal(result.citizen,'Alina');
 assert.equal(result.active,false);
 assert.equal(result.actualJob,'Resting at home');
 assert.equal(result.awaitingRealHarvest,true);
 assert.deepEqual(f.cameraRequests,[f.context.people[0]],'Camera targets the original citizen');
 assert.equal(f.context.liveWorkday,false);
 assert.equal(f.context.villageDocumentary,null);
 assert.equal(f.context.document.body.dataset.workday,'off');
 assert.match(f.toasts[0],/harvest begins only when real work starts/);
 f.unchanged();
});
test('existing harvest fallback truthfully follows an original traveling farmer',()=>{
 const f=fixture([farmer(),{...farmer('Traveling to farmer work',[[15,3]]),name:'Mira'}]);
 const result=f.context.watchHarvestShift();
 assert.equal(result.citizen,'Mira');
 assert.equal(result.active,false);
 assert.equal(result.actualJob,'Traveling to farmer work');
 assert.equal(result.awaitingRealHarvest,true);
 assert.equal(f.context.follow,true);
 assert.deepEqual(f.cameraRequests,[f.context.people[1]]);
 assert.equal(f.context.villageDocumentary,null);
 f.unchanged();
});
test('an actual harvest retains the existing grain observation priority',()=>{
 const f=fixture([farmer('Harvesting grain')]);
 assert.equal(f.context.watchVillageLife().source,'existing-grain-observation');
 assert.equal(f.cameraRequests.length,0,'Quiet fallback does not replace an existing harvest');
 f.unchanged();
});
test('a village without a farmer reports an honest absent subject',()=>{
 const f=fixture([{name:'Oren',job:'builder',activity:'Resting at home',path:[]}]);
 const result=f.context.watchVillageLife();
 assert.ok(result,'Return the existing harvest observation status');
 assert.equal(result.active,false);
 assert.equal(result.citizen,null);
 assert.equal(f.context.follow,false);
 assert.equal(f.cameraRequests.length,0);
 assert.equal(f.context.villageDocumentary,null);
 assert.match(f.toasts[0],/No farmer exists/);
 f.unchanged();
});
