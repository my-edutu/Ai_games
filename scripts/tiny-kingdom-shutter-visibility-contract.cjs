'use strict';
// Real emitted market leaves and recorded failing camera rays. The isolated
// observer fixture omits other architecture explicitly; no screenshot or
// whole-village visibility claim is made by this contract.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { test } = require('node:test');
const source = fs.readFileSync(process.env.TINY_KINGDOM_SOURCE ||
  path.join(__dirname, '../public/tiny-kingdom/index.html'), 'utf8');

function functionSource(text, name, optional = false) {
  const start = text.indexOf('function ' + name + '(');
  if (optional && start < 0) return '';
  assert.ok(start >= 0, 'Production function: ' + name);
  let depth = 0, quote = '', comment = '', began = false;
  for (let i = text.indexOf('{', start); i < text.length; i++) {
    const ch = text[i], next = text[i + 1];
    if (comment === '//') { if (ch === '\n') comment = ''; continue; }
    if (comment === '/*') { if (ch === '*' && next === '/') { comment = ''; i++; } continue; }
    if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = ''; continue; }
    if (ch === '/' && (next === '/' || next === '*')) { comment = ch + next; i++; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === '{') { depth++; began = true; }
    if (ch === '}' && --depth === 0 && began) return text.slice(start, i + 1);
  }
  throw Error('Unclosed production function: ' + name);
}
function section(text, first, next) {
  const a = text.indexOf(first), b = text.indexOf(next, a + first.length);
  assert.ok(a >= 0 && b > a, first); return text.slice(a, b);
}
function declaration(text, name) {
  const a = text.indexOf('const ' + name + '=');
  assert.ok(a >= 0, name); return text.slice(a, text.indexOf(';', a) + 1);
}
function createShutterOracle(text = source) {
  const context = vm.createContext({
    Math, Number, Array, Map, Set, WeakMap, Float32Array,
    data: [], currentMaterial: 0, axisBoxEmissions: 0, axisBoxFallbackEmissions: 0,
    marketOperatingRenderStats: {}, MATERIAL: { WOOD: 6 },
    marketShutterVolumeOpening: null, marketShutterVolumeRows: null,
    state: { t: 13 }, people: [], isWorkingAtSite: () => false,
    marketSupplyView: () => ({ resources: {}, inTransit: {} }),
    rgb: n => [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]
  });
  const names = ['highlandRidgeRelief', 'rawTerrain', 'packedAxisQuad', 'box',
    'marketShutterOpeningAt', 'marketShutterOcclusionKey', 'marketOperatingShutterLeafPlan',
    'physicalMarketShutterVolumes', 'marketOperatingAudit', 'renderMarketOperatingShutters',
    'marketStallPostPlacement','marketShutterMountPlan','renderMarketShutterMounts',
    'physicalMarketShutterMountVolumes'];
  vm.runInContext(declaration(text, 'MARKET_STALLS') + '\n' +
    names.map(n => functionSource(text, n, true)).join('\n') +
    '\nfunction terrain(x,z){return rawTerrain(x,z)}' +
    '\nfunction materialScope(id,make){const old=currentMaterial;currentMaterial=id;' +
    'try{return make()}finally{currentMaterial=old}}', context);
  return {
    context,
    emit(time, tagged = true) {
      context.state.t = time; context.data = [];
      context.renderMarketOperatingShutters(null, tagged);
      return Array.from(context.data);
    },
    emitMounts(){
      if(typeof context.renderMarketShutterMounts!=='function')return [];
      context.data=[];
      vm.runInContext('for(const stall of MARKET_STALLS)renderMarketShutterMounts(stall);',context);
      return Array.from(context.data);
    }
  };
}
const sub = (a, b) => Array.from(a, (v, i) => v - b[i]);
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const dot = (a, b) => a.reduce((sum, v, i) => sum + v*b[i], 0);
function rayTriangle(eye, target, a, b, c) {
  const d = sub(target, eye), e1 = sub(b, a), e2 = sub(c, a), p = cross(d, e2);
  const determinant = dot(e1, p);
  if (Math.abs(determinant) < 1e-10) return null;
  const s = sub(eye, a), q = cross(s, e1), u = dot(s, p)/determinant;
  const v = dot(d, q)/determinant, t = dot(e2, q)/determinant;
  return u >= 0 && v >= 0 && u+v <= 1 && t > 1e-7 && t < 1-1e-7 ? t : null;
}
function shutterTriangleHits(vertices, eye, target) {
  const hits = [];
  for (let i = 0; i < vertices.length; i += 30) {
    const t = rayTriangle(eye, target, vertices.slice(i,i+3),
      vertices.slice(i+10,i+13), vertices.slice(i+20,i+23));
    if (t !== null) hits.push({ triangle: i/30, leaf: Math.round((vertices[i+9]-14)*32)-1, t });
  }
  return hits.sort((a,b) => a.t-b.t);
}

// Actual a640ea9 recorded views; full-world fixture remains immutable in repo.
const captured = [
  { label: '390 start', time: 157.5666666666603, leaf: 6,
    eye: [-4.7277365776214495,1.8160039399555825,6.689890847837487],
    target: [-6.984374345471711,1.0610441944769,7.002335670835969] },
  { label: '390 end', time: 158.36666666666025, leaf: 7,
    eye: [-3.893720716303486,2.0121167853518376,6.483237131034248],
    target: [-5.770762138108569,1.0775127638110766,7.650811892558232] },
  { label: '1024 start', time: 157.5666666666603, leaf: 6,
    eye: [-3.756979487152545,1.674419289941747,4.9948015065542],
    target: [-6.984374345471711,1.0610441944769,7.002335670835969] }
];
function observerFixture(text = source) {
  const oracle = createShutterOracle(text), ctx = oracle.context;
  Object.assign(ctx, {
    cameraOcclusionViewKey: null, cameraOcclusionViewRoofs: null,
    cameraOcclusionViewBuilds: 0, cameraOcclusionViewReuses: 0,
    cameraOcclusionStaticRows: new WeakMap(), realCourierCartCameraVolumes: () => [],
    foregroundProjectionBroadphase: { tests: 0, rejected: 0, exact: 0 },
    cameraEyeCounters: { queries: 0, potentialTests: 0, exactTests: 0, indexed: 0, fallback: 0, liveFreightChecks: 0 },
    cameraProximityCounters: { queries: 0, possible: 0, exact: 0, fallback: 0 },
    canvas: { clientWidth: 390, clientHeight: 844 }, streetWalk: false, follow: true,
    projectedWorkdayOccluders: () => ({ foregroundCitizenBlockers: 0,
      projectedBystanders:0,projectedPosts:0,projectedWorksitePosts:0,frameCrowdBurden:0 }),
    documentaryWorkHandTargets: () => [],
    physicalCitizenForegroundBlockers: () => 0
  });
  vm.runInContext(section(text, 'const physicalRoofEnvelopeCache=', 'function getPhysicalRoofEnvelopeResidentAudit(') +
    section(text, '// W187 CAMERA_OCCLUSION_BROADPHASE_BEGIN', '// W187 CAMERA_OCCLUSION_BROADPHASE_END') +
    ['PHYSICAL_FOLLOW_EYE_KINDS', 'WORKDAY_SOLID_BUILDING_KINDS', 'WORKDAY_OPAQUE_SCENE_KINDS',
      'CAMERA_STANDARD_VFOV']
      .map(n => declaration(text,n)).join('\n') + '\n' +
    ['cameraOcclusionView','cameraEyeCollisionCandidates','physicalFollowEyeClearance',
      'cameraShotProximityWarnings','cameraLensProfile','physicalCameraProjection',
      'foregroundSceneProjection','cameraShotFraming','physicallyReadableCourierRouteShot',
      'workSkinPoint','workSkinDetailedPoint','documentaryCourierHandTargets']
      .map(n => functionSource(text,n)).join('\n'), ctx);
  return oracle;
}

if (require.main === module) {
  test('lift shutter retains all 672 triangles and only moves vertically',()=>{
    const oracle=createShutterOracle();
    const closed=oracle.emit(5.75);
    assert.equal(closed.length/30,672);
    for(const time of [6,6.375,6.75,13,21,21.75]){
      const mesh=oracle.emit(time),lift=oracle.context.marketOperatingAudit().openFraction*1.30;
      assert.equal(mesh.length,closed.length);
      for(let k=0;k<mesh.length;k++)
       assert.ok(Math.abs(mesh[k]-closed[k]-(k%10===1?lift:0))<1e-8,
        'Only vertical travel may change a timber vertex; index '+k);
    }
    for(const leaf of oracle.context.physicalMarketShutterVolumes(13)){
      assert.ok(leaf.top-leaf.bottom<.71);
      assert.ok(leaf.bottom-oracle.context.terrain(leaf.x,leaf.z)>2.10,'Open wood clears a standing adult');
      assert.ok(leaf.rz<.10,'No swing into the freight aisle');
    }
  });
  test('fixed lift guides meet each original leaf and existing outboard post without a crossing lintel',()=>{
    const oracle=createShutterOracle(),ctx=oracle.context;
    const stalls=vm.runInContext('MARKET_STALLS',ctx);
    const verts=oracle.emitMounts(),rows=ctx.physicalMarketShutterMountVolumes();
    assert.equal(rows.length,16);assert.equal(verts.length/30,192);
    const overlaps=(a,b)=>a.x-a.w/2<=b.x+b.w/2&&a.x+a.w/2>=b.x-b.w/2&&
      a.z-a.d/2<=b.z+b.d/2&&a.z+a.d/2>=b.z-b.d/2&&a.y<=b.y+b.h&&a.y+a.h>=b.y;
    for(const [i,stall] of stalls.entries()){
      const base=ctx.terrain(stall.x,stall.z),parts=ctx.marketShutterMountPlan(stall);
      for(let sideIndex=0;sideIndex<2;sideIndex++){
        const side=sideIndex?1:-1,guide=parts[sideIndex*2],bracket=parts[sideIndex*2+1];
        const post=ctx.marketStallPostPlacement(stall,side,stall.face);
        assert.ok(guide.y>=base+.98,'No new ground post');
        assert.ok(bracket.y>=base+2.85,'Bracket above adult head');
        assert.ok(Math.abs(bracket.x-stall.x)-bracket.w/2>=1.18,'No cross-aisle lintel');
        assert.ok(overlaps(guide,bracket),'Guide is supported by its actual bracket');
        assert.ok(overlaps(bracket,{x:post.x,z:post.z,y:base,w:.145,d:.145,h:3.14}),
         'Bracket physically joins existing outboard post');
        for(const opening of [0,.25,.5,.75,1]){
          const leaf=ctx.marketOperatingShutterLeafPlan(stall,side,opening);
          const plank={...leaf.parts[0],y:leaf.parts[0].y+leaf.lift};
          assert.ok(overlaps(plank,guide),'Original leaf remains inside the guide at '+opening);
        }
      }
      for(let part=0;part<4;part++){
        const r=rows[i*4+part];
        for(let v=(i*4+part)*360;v<(i*4+part+1)*360;v+=10)
          assert.ok(Math.abs(verts[v]-r.x)<=r.rx&&Math.abs(verts[v+2]-r.z)<=r.rz&&
            verts[v+1]>=r.bottom&&verts[v+1]<=r.top,'Every real mount vertex fits its static volume');
      }
    }
    for(const sample of captured)
      assert.equal(shutterTriangleHits(verts,sample.eye,sample.target).length,0,
        sample.label+' fixed mounts cannot reintroduce the previously cleared ray');
    assert.match(source,/roofs\.push\(\.\.\.physicalMarketShutterMountVolumes\(\)\)/);
    assert.match(source,/marketQuarterStats\.shutterMountTriangles\+=renderMarketShutterMounts\(s\)/);
    assert.equal((source.match(/'market-shutter','market-shutter-mount'/g)||[]).length,2,
      'Both physical eye and foreground systems see real fixed timber');
  });
  test('recorded obstructed freight rays are clear of the lifted timber',()=>{
    const oracle=observerFixture(),ctx=oracle.context;
    for(const sample of captured){
      const vertices=oracle.emit(sample.time),before=JSON.stringify(ctx.state);
      assert.equal(shutterTriangleHits(vertices,sample.eye,sample.target).length,0,sample.label);
      const roofs=ctx.cameraOcclusionView('unchanged-market',[]);
      assert.equal(ctx.followRayBlockers(sample.eye,sample.target,roofs),0,sample.label);
      assert.equal(JSON.stringify(ctx.state),before,'Observation preserves authority');
    }
  });
  test('opening changes invalidate only live overlays and every emitted leaf point remains represented', () => {
    const oracle=observerFixture(),ctx=oracle.context, fixed=Object.freeze([]);
    let prior=null;
    for (const time of [5.75,6,6.375,6.75,13,21,21.75]) {
      const vertices=oracle.emit(time),rows=ctx.cameraOcclusionView('fixed',fixed);
      assert.equal(rows.length,8,'Exactly eight original leaves');
      assert.equal(ctx.cameraOcclusionStaticRows.get(rows),fixed,'Retain actual stationary index');
      assert.equal(ctx.cameraOcclusionView('fixed',fixed),rows,'Unchanged opening reuses one physical view');
      if(prior)assert.notEqual(rows,prior,'Changed opening cannot reuse old physical bounds');
      for(let i=0;i<vertices.length;i+=10){
        const leaf=Math.round((vertices[i+9]-14)*32)-1,r=rows[leaf];
        assert.ok(vertices[i]>=r.x-r.rx-1e-9&&vertices[i]<=r.x+r.rx+1e-9&&
          vertices[i+1]>=r.bottom-1e-9&&vertices[i+1]<=r.top+1e-9&&
          vertices[i+2]>=r.z-r.rz-1e-9&&vertices[i+2]<=r.z+r.rz+1e-9,
          'Bounds contain every original plank, rail, brace and latch vertex');
      }
      prior=rows;
    }
  });
  test('opaque shutter foreground and eye collision include the same live leaves', () => {
    const oracle=observerFixture(),ctx=oracle.context,s=captured[1];oracle.emit(s.time);
    const roofs=ctx.cameraOcclusionView('fixed',[]),r=roofs[7];
    assert.ok(r,'Original right herbs leaf is represented');
    assert.equal(ctx.physicalFollowEyeClearance([r.x,(r.bottom+r.top)/2,r.z],roofs).clear,false);
    const middle=(r.bottom+r.top)/2,eye=[r.x,middle,r.z-2],target=[r.x,middle,r.z+2];
    assert.ok(shutterTriangleHits(oracle.emit(s.time),eye,target).length,'Actual lifted timber is still solid');
    assert.ok(ctx.followRayBlockers(eye,target,roofs)>0,'Raised leaves still obstruct physical rays');
  });
  test('retained Float32 shutter vertices fit bounds across real GPU clock rounding changes',()=>{
    const oracle=observerFixture(),ctx=oracle.context,f=Math.fround;
    const closed=Float32Array.from(oracle.emit(5.75));
    let previousRows=null,previousOpening=null,previousCpu=null,shaderOnlyChanges=0;
    for(const time of [6.375625,4806.0663,4806.066666666667,4806.0668,4806.0671,4806.0673]){
      ctx.state.t=time;
      const world=f(time),hour=f(world-f(24*Math.floor(f(world/24))));
      const amount=Math.max(0,Math.min(1,f(f(hour-5.75)/1.25),f(f(21.75-hour)/1.25)));
      const opening=f(Math.floor(f(f(amount*1000)+.5))/1000);
      const rows=ctx.cameraOcclusionView('fixed',[]);
      assert.equal(rows.length,8);
      if(previousOpening!==null&&opening!==previousOpening)
        assert.notEqual(rows,previousRows,'GPU clock change must invalidate physical view too');
      const cpuOpening=ctx.marketOperatingAudit().openFraction;
      if(previousCpu===cpuOpening&&previousOpening!==opening)shaderOnlyChanges++;
      for(let i=0;i<closed.length;i+=10){
        const leaf=Math.round((closed[i+9]-14)*32)-1,stall=Math.floor(leaf/2),
          side=leaf%2?1:-1,face=stall<2?1:-1,
          centre=[[-5.4,2.25],[4.45,2.95],[4.30,8.50],[-5.75,8.70]][stall];
        const x=closed[i],z=closed[i+2],y=f(closed[i+1]+f(opening*f(1.30))),r=rows[leaf];
        assert.ok(x>=r.x-r.rx&&x<=r.x+r.rx&&z>=r.z-r.rz&&z<=r.z+r.rz&&
          y>=r.bottom&&y<=r.top,
          'Actual retained Float32 shader position lies outside observer bounds at '+time);
      }
      previousRows=rows;previousOpening=opening;previousCpu=cpuOpening;
    }
    assert.ok(shaderOnlyChanges>0,'Exercise a GPU opening change inside the SAME CPU rounded bucket');
  });
  test('actual hauling wrists participate in full camera search and cached short-motion hits are revalidated', () => {
    const oracle=observerFixture(),ctx=oracle.context;
    const payload=JSON.parse(fs.readFileSync(path.join(__dirname,'../tests/fixtures/tiny-kingdom-human-worlds.json'),'utf8'))
      .scenes.freight.snapshot.payload;
    const actor=payload.people.find(p=>p.name==='Isolde'),index=payload.people.indexOf(actor);
    Object.assign(ctx,{people:payload.people,state:payload.state,city:payload.city,selectedCitizen:index,
      isLoadedCourierOnRoad:p=>p===actor,
      citizenRigPose:()=>({working:false,hauling:true,acting:{lean:.11408973992942026,crouch:.04},
        arms:[{wrist:[-.29,.45,-.2]},{wrist:[.29,.45,-.2]}]}),
      citizenEmbodiedPose:()=>({spineShift:-.01379060683135272,forwardLean:-.017946581068980456,rise:.012761392147721389}),
      realWorkerFacing:p=>Math.atan2(p.target[0]-p.x,p.target[1]-p.z),
      selectVisibleCitizenDetail:()=>({indices:new Set([index])}),
      actionCameraZoom:null,actionCameraPitch:null,liveWorkday:false,
      document:{body:{dataset:{workday:'delivery'}}}, performance:{now:()=>200},
      recentObservedCourierReceipt:()=>null,realHouseholdCameraObserver:()=>false,
      realHouseholdCameraSubject:()=>false,isObservedRealCourier:()=>true,
      genuineGrainLaborCameraActive:()=>false,genuineMarketBarterWitness:()=>false,
      cameraArchitectureTopologyKey:()=> 'fixture-topology',
      liveShotPlanCache:null,liveShotPlanBuilds:0,liveShotPlanReuses:0,
      followCameraRoofs:()=>ctx.cameraOcclusionView('fixture-topology',[]),
      terrainClearWorkerSightline:()=>true,
      foregroundVegetationProjection:()=>({cover:0,faceBlockers:0}),
      projectedWorkerBodyFraction:()=>.3,
      marketCourierPostSightline:()=>({centerCover:0,workerCoreCover:0,workerFaceCover:0}),
      planBoundedCameraScenicSurvey:rows=>rows,
      isReadableMarketHandoffShot:()=>false,isReadableHomecomingShot:()=>false,
      readableMarketBarterShot:()=>false,partiallyReadableMarketBarterShot:()=>false,
      isWorkingAtSite:()=>false, getAuthenticWorkGesture:()=>({stage:'hauling'})});
    const authority=JSON.stringify(payload);
    const reuse=section(source,'const COURIER_SHOT_TRANSLATE_MAX_METRES=', 'function observedWorkdayCameraPlan(');
    vm.runInContext(reuse+functionSource(source,'observedWorkdayCameraPlan')+'\n'+
      functionSource(source,'planCitizenCamera'),ctx);
    const hands=ctx.documentaryCourierHandTargets(actor);
    assert.equal(hands.length,2,'Actual saved hauling pose supplies two wrists');
    const leaves=ctx.followCameraRoofs(),leaf=leaves[6];
    assert.ok(leaf,'Physical herbs leaf exists');
    const leafCentre=[leaf.x,(leaf.bottom+leaf.top)/2,leaf.z];
    const wristEye=leafCentre.map((v,i)=>2*v-hands[0][i]);
    assert.ok(shutterTriangleHits(oracle.emit(ctx.state.t),wristEye,hands[0]).length,
      'Independent actual triangles block a ray to the real captured hauling wrist');
    assert.ok(ctx.cameraShotFraming({eye:wristEye,target:captured[0].target},leaves,actor,hands).handBlockers>0,
      'Physical framing must detect the same actual wrist obstruction');
    const framing=ctx.cameraShotFraming;
    const observed=[];
    ctx.cameraShotFraming=(shot,roofs,p,targets)=>{observed.push(targets);return framing(shot,roofs,p,targets);};
    const shot=ctx.planCitizenCamera(actor,1.7083775351587973);
    assert.ok(observed.length>0,'Execute actual full-search framing');
    assert.ok(observed.every(targets=>targets.length===2),'Full search must inspect both hauling wrists');
    assert.equal(shot.handTargetsInspected,2);
    assert.equal(shot.blockers,0,'The physical leaf-only fixture has a genuinely clear alternative eye');
    for(const point of [shot.target,...hands])
      assert.equal(shutterTriangleHits(oracle.emit(ctx.state.t),shot.eye,point).length,0,
        'Selected body and actual wrist rays also clear independently emitted triangles');
    let recertifications=0;
    const realReuse=ctx.tryReusePhysicalCourierShot;
    ctx.tryReusePhysicalCourierShot=(...args)=>{recertifications++;return realReuse(...args);};
    const blocked=captured[0];
    ctx.liveShotPlanCache={mode:'delivery',stage:'travel',deliveryId:actor.delivery.id,
      citizen:actor.name,job:actor.job,activity:actor.activity,citySize:ctx.city.length,
      cityTopology:'fixture-topology',homecomingEntryBand:0,
      shutterOpening:ctx.marketShutterOcclusionKey?ctx.marketShutterOcclusionKey():1,
      requestZoom:null,requestPitch:null,viewWidth:390,viewHeight:844,
      x:actor.x,z:actor.z,at:100,requestedYaw:1.7083775351587973,
      shot:{...shot,yaw:1.7083775351587973,pitch:.32,zoom:2.4,
        eye:blocked.eye.slice(),target:blocked.target.slice(),routeHeading:1.0800590044408387,
        courierRouteCamera:true}};
    const prior=ctx.liveShotPlanCache.shot;
    const replanned=ctx.observedWorkdayCameraPlan(actor,prior.yaw);
    assert.ok(recertifications>0,'Even <1100ms / <.25m loaded-courier hits need current physical evidence');
    assert.notEqual(replanned,prior,'Cached camera is freshly revalidated, never returned blindly');
    assert.equal(JSON.stringify(payload),authority,'No actor, parcel, city or world field may change');
  });
  test('short-lived shots do not bypass loaded revalidation or reuse a different shutter opening',()=>{
    for(const delivery of [true,false]){
      const {context:ctx}=createShutterOracle();
      const actor={name:'Observer boundary fixture',job:delivery?'gatherer':'farmer',x:0,z:0,
        activity:delivery?'Traveling with food to market':'Harvesting grain',
        delivery:delivery?{id:'original-parcel',stage:'travel'}:null};
      const old={yaw:0,marker:'old'},fresh={yaw:0,marker:'fresh'};
      let physicalChecks=0,fullSearches=0;
      Object.assign(ctx,{people:[actor],selectedCitizen:0,city:Array(12),
        state:{t:delivery?6:4806.066666666667},follow:true,liveWorkday:!delivery,
        document:{body:{dataset:{workday:delivery?'delivery':'workday'}}},
        realHouseholdCameraObserver:()=>false,recentObservedCourierReceipt:()=>null,
        isObservedRealCourier:()=>delivery,isWorkingAtSite:()=>!delivery,
        genuineMarketBarterWitness:()=>false,genuineGrainLaborCameraActive:()=>false,
        performance:{now:()=>200},cameraArchitectureTopologyKey:()=> 'same',
        actionCameraZoom:null,actionCameraPitch:null,canvas:{clientWidth:390,clientHeight:844},
        liveShotPlanBuilds:0,liveShotPlanReuses:0,
        tryReusePhysicalCourierShot:()=>{physicalChecks++;return null;},
        planCitizenCamera:()=>{fullSearches++;return fresh;},
        liveShotPlanCache:{mode:delivery?'delivery':'workday',deliveryId:delivery?'original-parcel':null,
          stage:delivery?'travel':null,homecomingEntryBand:0,activity:actor.activity,
          citizen:actor.name,job:actor.job,citySize:12,cityTopology:'same',
          requestZoom:null,requestPitch:null,viewWidth:390,viewHeight:844,
          at:100,x:0,z:0,requestedYaw:0,shot:old,
          shutterOpening:ctx.marketShutterOcclusionKey?
            ctx.marketShutterOcclusionKey(delivery?6:4806.0663):.2}});
      vm.runInContext(functionSource(source,'observedWorkdayCameraPlan'),ctx);
      const authority=JSON.stringify({actor,state:ctx.state});
      assert.equal(ctx.observedWorkdayCameraPlan(actor,0),fresh,
        delivery?'Loaded cache hit must honor rejected current physical evidence':
          'Unchanged CPU opening cannot certify a different retained GPU opening');
      assert.equal(physicalChecks,delivery?1:0);
      assert.equal(fullSearches,1);
      assert.equal(JSON.stringify({actor,state:ctx.state}),authority);
    }
  });
}

module.exports={functionSource,createShutterOracle,shutterTriangleHits,rayTriangle,captured};
