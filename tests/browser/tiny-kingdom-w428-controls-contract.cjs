'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const vm=require('node:vm'),{test}=require('node:test');
const html=fs.readFileSync(path.resolve(__dirname,'../../public/tiny-kingdom/index.html'),'utf8');
test('W428 complete original 390px input remains accessible from a 44px compact dock',()=>{
 assert.match(html,/id="mobile-transport-disclosure"[^>]*aria-controls="transport-actions"/);
 assert.match(html,/id="transport-actions" data-mobile-collapsed="true"/);
 assert.match(html,/setMobileTransportExpanded\(expanded\)/);
 assert.match(html,/mobileTransportDisclosure\.addEventListener\('click'/);
 assert.match(html,/#transport-actions\[data-mobile-collapsed="true"\] #pause/);
 assert.match(html,/#transport-actions\[data-mobile-collapsed="true"\] > :not\(#pause\)/);
 assert.match(html,/\[data-mobile-collapsed="false"\] \.btn/);
 assert.match(html,/min-height:44px!important/);
 assert.match(html,/transportActions.style.setProperty\('height','auto','important'\)/);
 assert.match(html,/transportActions.style.setProperty\('z-index','39','important'\)/);
 assert.match(html,/action.style.setProperty\('min-width','44px','important'\)/);
 // The old world-view :not(#pause):not(#speed1)...!important CSS hid
 // user-requested Save, Restore and Speed even after W428 expansion.
 assert.match(html,/action\.style\.setProperty\('display','inline-flex','important'\)/);
 assert.match(html,/action\.style\.removeProperty\('display'\)/);
 assert.match(html,/transportActions\.addEventListener\('keydown'/);
 assert.match(html,/mobileTransportDisclosure\.focus\(\)/);
 assert.match(html,/mobileTransportMedia\.addEventListener\('change'/);
 for(const id of ['pause','save','restore','speed1','speed4','speed16','focus','camera'])
  assert.match(html,new RegExp('id="'+id+'"'));
});
test('W428 real original citizens preserve all profession rigs and draw budget',()=>{
 const from=html.search(/\bfunction\s+compactVillager\s*\(/),
  to=html.search(/\bfunction\s+villager\s*\(/);
 assert.ok(from>0&&to>from);
 const compact=html.slice(from,to);
 for(const fragment of ['taperedMedievalLimb(joint(leg.hip),joint(leg.knee)',
  'taperedMedievalLimb(joint(leg.knee),joint(leg.ankle)',
  'taperedMedievalLimb(joint(sleeveRoot),joint(arm.elbow)',
  'taperedMedievalLimb(joint(arm.elbow),joint(arm.wrist)',
  'tagWorkSkinRange(j,from)','tagWorkSkinRange(j+4,from)',
  'renderCompactOriginalFace','emitStreetCargo(p,x,y,z,s)'])
  assert.ok(compact.includes(fragment),fragment);
 const detailedEnd=html.indexOf('function stoneBoulder(',to);
 assert.ok(detailedEnd>to,'Original detailed villager body exists');
 const detailed=html.slice(to,detailedEnd),insets=[];
 // The cloth begins inside the coat; its solved shoulder is still the bone
 // anchor. Check both original LODs without requiring the obsolete exposed seam.
 for(const [label,body,point,sides] of [
  ['compact',compact,'joint',4],['detailed',detailed,'worldJoint',6]]){
  const code=body.replace(/\s+/g,'');
  const root=code.match(/constsleeveRoot=\[arm\.shoulder\[0\]\*(\d*\.?\d+),arm\.shoulder\[1\],arm\.shoulder\[2\]\];/);
  assert.ok(root,label+' sleeve copies the real shoulder, insetting only cloth X');
  const inset=Number(root[1]);
  assert.ok(inset>0&&inset<1,label+' cloth root lies inward of the solved shoulder');
  insets.push(inset);
  assert.match(code,new RegExp('taperedMedievalLimb\\('+point+'\\(sleeveRoot\\),'+
   point+'\\(arm\\.elbow\\),[^;]*,'+sides+'\\);tagWorkSkinRange\\(j\\+3,from\\);'),
   label+' upper sleeve keeps its original tessellation, elbow and upper-arm joint');
  assert.match(code,new RegExp('taperedMedievalLimb\\('+point+'\\(arm\\.elbow\\),'+
   point+'\\(arm\\.wrist\\),[^;]*,'+sides+'\\);tagWorkSkinRange\\(j\\+4,from\\);'),
   label+' forearm retains real elbow/wrist ownership and tessellation');
  assert.doesNotMatch(code,/arm\.(?:shoulder|elbow|wrist)(?:\[[^\]]+\])?(?:[+*/-]?=(?!=)|\+\+|--)/,
   label+' clothing emission cannot rewrite the solved rig joints');
 }
 assert.equal(insets[0],insets[1],'Both original LODs use the same cloth inset');
 const skinStart=html.indexOf('function workSkinSegments('),
  skinEnd=html.indexOf('function workSkinRigidMatrix(',skinStart);
 assert.ok(skinStart>=0&&skinEnd>skinStart,'Original joint segment builder exists');
 const skin=html.slice(skinStart,skinEnd).replace(/\s+/g,'');
 for(const segment of ['segments[j+3]=[v(arm.shoulder),v(arm.elbow)];',
  'segments[j+4]=[v(arm.elbow),v(arm.wrist)];'])
  assert.ok(skin.includes(segment),'GPU bones retain original solved joints: '+segment);
 assert.ok(!skin.includes('sleeveRoot'),'Cloth inset must not become a GPU bone endpoint');
 const near=html.slice(html.indexOf('function tailoredGarment('),
  html.indexOf('// W63: real medieval fabric'));
 assert.match(near,/hemSweep=hang\*hang\*physical\.stride/);
 assert.match(near,/quadContinuousWorkcoat\(/);
 const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
 assert.ok(scripts.length>0,'embedded game script exists');
 for(const [,js] of scripts) new vm.Script(js,{filename:'tiny-kingdom-inline.js'});
});
