import test from 'node:test';
import assert from 'node:assert/strict';
import {drawBarricade} from '../web/barricade-art.js';

function capture(bar){
  const points=[],calls=[];
  const cs=Math.cos(bar.angle),sn=Math.sin(bar.angle);
  function vertex(x,y,z){
    assert.ok([x,y,z].every(Number.isFinite));
    points.push([(x-bar.x)*cs-(z-bar.y)*sn,y,(x-bar.x)*sn+(z-bar.y)*cs]);
  }
  const mesh={
    tri(a,b,c,n,color){calls.push(['tri',...a,...b,...c,...color]);[a,b,c].forEach(p=>vertex(...p));},
    box(x,y,z,w,h,d,color,yaw=0){calls.push(['box',x,y,z,w,h,d,color,yaw]);
      for(const u of [-w/2,w/2])for(const v of [-d/2,d/2])for(const height of [-h/2,h/2]){
        vertex(x+u*Math.cos(yaw)+v*Math.sin(yaw),y+height,z-u*Math.sin(yaw)+v*Math.cos(yaw));
      }
    },
    bone(a,b,r,color){calls.push(['bone',...a,...b,r,color]);for(const p of [a,b])for(const dx of [-r,r])for(const dz of [-r,r])vertex(p[0]+dx,p[1],p[2]+dz);},
    cylinder(x,y,z,r,h,color,n){calls.push(['tube',x,y,z,r,h,color,n]);for(let i=0;i<12;i++)for(const dy of [-h/2,h/2])vertex(x+Math.cos(i*Math.PI/6)*r,y+dy,z+Math.sin(i*Math.PI/6)*r);}
  };
  drawBarricade(mesh,bar,{});
  return {points,calls};
}
test('refuge barricades retain their oriented occupied footprint, grounded supports and actual damage state',()=>{
  for(const material of ['wood','metal','vehicle']){
    const bar={id:'bar-test',material,x:3,y:6,angle:.67,hp:100,maxHp:100};
    const original=JSON.stringify(bar),full=capture(bar),damaged=capture({...bar,hp:22});
    assert.equal(JSON.stringify(bar),original);
    assert.ok(full.points.length>35,material);
    for(const result of [full,damaged]){
      assert.ok(result.points.every(([x,y,z])=>Math.abs(x)<=1.505&&Math.abs(z)<=.205&&y>=-.003&&y<=1.53),material);
      assert.ok(result.points.some(p=>p[1]<.026),'touches the street');
    }
    assert.notDeepEqual(full.calls,damaged.calls);
    assert.equal(capture({...bar,hp:0}).calls.length,0);
  }
});
