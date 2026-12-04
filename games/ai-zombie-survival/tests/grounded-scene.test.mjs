import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../dist/index.js';
import {buildGroundedEnvironment,drawGroundedBuilding,drawBranchingTree,drawWreckedCar} from '../web/grounded-scene.js';

function recorder(){
  const calls=[],chunks=[];let triangles=0;
  const finite=x=>Array.isArray(x)?x.forEach(finite):typeof x==='number'?assert.ok(Number.isFinite(x),'finite vertex/dimension'):undefined;
  const capture=(type,args,cost)=>{args.forEach(finite);calls.push({type,args});triangles+=cost;};
  return {calls,chunks,get triangles(){return triangles;},
    section(id,bounds,draw){const start=triangles;draw();chunks.push({id,bounds,triangles:triangles-start});},
    box(...args){assert.ok(args[3]>0&&args[4]>0&&args[5]>0);capture('box',args,12);},
    cylinder(...args){capture('cylinder',args,(args[6]||8)*4);},
    bone(...args){capture('bone',args,12);},
    contactShadow(...args){capture('shadow',args,12);},
    tri(...args){capture('tri',args,1);},
    ball(){throw new Error('Spherical foliage/actor primitives are outside this scene design');},
  };
}
test('retained grounded scene is deterministic, finite, bounded and cannot mutate authority',()=>{
  const game=createGame({seed:2026,zombieCount:180}),before=JSON.stringify(game),a=recorder(),b=recorder();
  const stats=buildGroundedEnvironment(a,game,{headquartersCutaway:true});
  buildGroundedEnvironment(b,game,{headquartersCutaway:true});
  assert.equal(JSON.stringify(game),before);
  assert.deepEqual(a.calls,b.calls);
  assert.equal(stats.buildings,game.buildings.length);assert.equal(stats.vehicles,7);
  assert.ok(stats.trees>10&&stats.trees<=30);
  // The complete retained district includes furnished ground floors and a harbor
  // beyond the playable map. The renderer culls the individual building chunks.
  assert.ok(a.triangles<140000,`retained scene triangle budget ${a.triangles}`);
  const buildings=a.chunks.filter(chunk=>game.buildings.some(b=>b.id===chunk.id));
  assert.equal(buildings.length,game.buildings.length);
  assert.ok(buildings.every(c=>c.bounds?.radius>0&&c.triangles>0&&c.triangles<4000));
  const materials=new Set(a.calls.flatMap(({type,args})=>{
    const color=type==='tri'?args[4]:type==='box'?args[6]:null;
    return Array.isArray(color)?[Math.floor(color[0]/2)]:[];
  }));
  assert.deepEqual([...materials].sort(),[0,1,2,3,4,5,6]);
});
// Parse the same ordinary primitives submitted by the scene, then cast a horizontal
// or vertical segment through the actual geometry. This catches a painted-on door.
function hits(calls,a,b){
  const sub=(p,q)=>p.map((v,i)=>v-q[i]);
  const dot=(p,q)=>p.reduce((sum,v,i)=>sum+v*q[i],0);
  const cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];
  const ray=sub(b,a);
  return calls.some(({type,args})=>{
    if(type==='tri'){
      const [p,q,r]=args,e1=sub(q,p),e2=sub(r,p),h=cross(ray,e2),det=dot(e1,h);
      if(Math.abs(det)<1e-8)return false;
      const off=sub(a,p),u=dot(off,h)/det,v=dot(ray,cross(off,e1))/det,t=dot(e2,cross(off,e1))/det;
      return u>=0&&v>=0&&u+v<=1&&t>=0&&t<=1;
    }
    if(type!=='box')return false;
    const [x,y,z,w,h,d,,yaw=0]=args,cs=Math.cos(yaw),sn=Math.sin(yaw);
    const local=p=>[(p[0]-x)*cs-(p[2]-z)*sn,p[1]-y,(p[0]-x)*sn+(p[2]-z)*cs];
    const origin=local(a),end=local(b),extent=[w,h,d].map(n=>n/2);
    let low=0,high=1;
    for(let i=0;i<3;i++){
      const v=end[i]-origin[i];
      if(Math.abs(v)<1e-9){if(Math.abs(origin[i])>extent[i])return false;continue;}
      const t1=(-extent[i]-origin[i])/v,t2=(extent[i]-origin[i])/v;
      low=Math.max(low,Math.min(t1,t2));high=Math.min(high,Math.max(t1,t2));
    }
    return low<=high;
  });
}

test('refuge is an open works yard on all four sides in close and distant views',()=>{
  const game=createGame({seed:2026}),b=game.buildings.find(b=>b.kind==='safehouse');
  const full=recorder(),close=recorder();
  drawGroundedBuilding(full,b,game);drawGroundedBuilding(close,b,game,{headquartersCutaway:true});
  assert.deepEqual(full.calls,close.calls);
  for(const offset of [-.65,0,.65]){
    for(const sign of [-1,1]){
      const side=b.x+sign*b.w/2,back=b.y+sign*b.h/2;
      assert.equal(hits(full.calls,[side-sign*.34,1.1,b.y+offset],[side+sign*.34,1.1,b.y+offset]),false);
      assert.equal(hits(full.calls,[b.x+offset,1.1,back-sign*.34],[b.x+offset,1.1,back+sign*.34]),false);
    }
  }
});

test('ordinary rooms preserve a full-width southern entrance, floor, walls and ceiling in either roof state',()=>{
  const game=createGame({seed:2026}),b=game.buildings.find(b=>b.id==='b-24');
  for(const roofVisible of [true,false]){
    const m=recorder();drawGroundedBuilding(m,{...b,roofVisible},game);
    for(const dx of [-.76,0,.76]){
      const front=b.y+b.h/2;
      for(const height of [.24,1.25,1.90]){
        assert.equal(hits(m.calls,[b.x+dx,height,front+.34],[b.x+dx,height,b.y+.17]),false,'open from the street to the loot lane');
      }
    }
    assert.ok(hits(m.calls,[b.x,.18,b.y],[b.x,-.06,b.y]),'floor under actor');
    assert.ok(hits(m.calls,[b.x,2.45,b.y],[b.x,3.35,b.y]),'ground-floor ceiling');
    assert.ok(hits(m.calls,[b.x+.9,1.18,b.y+b.h/2+.3],[b.x+.9,1.18,b.y+b.h/2-.35]),'masonry jamb beside designated opening');
    assert.ok(hits(m.calls,[b.x+b.w/2+.25,1.18,b.y],[b.x+b.w/2-.35,1.18,b.y]),'solid side at body height');
  }
});

test('refuge additions respond individually to actual working features',()=>{
  const game=createGame({seed:2026}),b=game.buildings.find(b=>b.kind==='safehouse');
  const initial=recorder();drawGroundedBuilding(initial,b,game);
  for(const feature of ['rain-catchment','garden','generator','medical-cot']){
    const improved=recorder();
    drawGroundedBuilding(improved,b,{...game,safeHouse:{...game.safeHouse,features:[...game.safeHouse.features,feature]}});
    assert.ok(improved.calls.length>initial.calls.length,feature);
  }
});
test('all seven room uses preserve the lane between their legal entrance and real cache positions',()=>{
  const game=createGame({seed:2026});
  const kinds=new Set(game.buildings.filter(b=>b.kind!=='safehouse').map(b=>b.kind));
  assert.equal(kinds.size,7);
  for(const kind of kinds){
    const b=game.buildings.find(b=>b.kind===kind),m=recorder();
    drawGroundedBuilding(m,b,game);
    for(const node of game.loot.filter(n=>n.buildingId===b.id)){
      for(const dx of [-.25,.25]){
        assert.equal(hits(m.calls,[b.x+dx,.6,b.y+b.h/2+.19],[node.x+dx,.6,node.y]),false,kind);
      }
    }
  }
});

test('the six staged storage positions and captured diagonal refuge crossings remain physically clear',()=>{
  const game=createGame({seed:2026}),b=game.buildings.find(b=>b.kind==='safehouse'),m=recorder();
  drawGroundedBuilding(m,b,{...game,safeHouse:{...game.safeHouse,features:['basic-storage','medical-cot','generator','rain-catchment','garden','expanded-storage','floodlights']}});
  for(const x of [-1.4,0,1.4])for(const z of [2.4,3.2]){
    assert.equal(hits(m.calls,[x-.23,.22,z],[x+.23,.22,z]),false);
  }
  // South/east/north edge positions recorded in the 3,058-tick seed-2026 run.
  for(const [x,z,dx,dz] of [[-.973,-4,0,.24],[5,3.37,.24,0],[5,-3.703,.24,0],[3.837,-4,0,.24],[3.548,-4,0,.24],[5,3.756,.24,0],[1.41,4,0,.24]]){
    assert.equal(hits(m.calls,[x-dx,1.1,z-dz],[x+dx,1.1,z+dz]),false);
  }
});
test('foliage has branched non-spherical structure and vehicles have shaped surfaces',()=>{
  const tree=recorder(),car=recorder();drawBranchingTree(tree,2,4,{height:5,seed:9});drawWreckedCar(car,3,5,.7,{seed:4});
  assert.ok(tree.calls.filter(c=>c.type==='bone').length>=18);
  assert.ok(tree.calls.filter(c=>c.type==='tri').length>=400);
  assert.ok(car.calls.filter(c=>c.type==='tri').length>=300);
  assert.ok(car.calls.filter(c=>c.type==='box').length<6,'vehicle silhouette is not assembled from stacked box volumes');
});

test('retained vegetation replaces legacy urban trees and distant windbreaks while preserving other city sections',()=>{
  const game=createGame({seed:2026}),m=recorder(),result=buildGroundedEnvironment(m,game,{retainedVegetation:true});
  assert.equal(result.trees,0);
  assert.ok(m.chunks.every(c=>!c.id.startsWith('tree-')&&!c.id.startsWith('old-windbreak-')));
  assert.ok(m.chunks.some(c=>c.id==='outer-estuary'));
  assert.equal(m.chunks.filter(c=>c.id.startsWith('car-')).length,7);
  assert.ok(m.chunks.some(c=>c.id==='safehouse'));
});
test('workshop loading docks and service-station dispensers occupy genuine recessed back-wall bays',()=>{
  const game=createGame({seed:2026});
  for(const kind of ['warehouse','fuel']){
    const b=game.buildings.find(v=>v.kind===kind),m=recorder(),back=b.y-b.h/2;
    drawGroundedBuilding(m,b,game);
    assert.equal(hits(m.calls,[b.x,1.30,back-.02],[b.x,1.30,back+.20]),false,kind+' bay opening');
    assert.ok(hits(m.calls,[b.x,1.30,back+.21],[b.x,1.30,back+.85]),kind+' closed recess back');
    assert.ok(hits(m.calls,[b.x,kind==='warehouse'?.40:.14,back-.12],[b.x,kind==='warehouse'?.40:.14,back+.15]),kind+' substantial plinth');
  }
});
