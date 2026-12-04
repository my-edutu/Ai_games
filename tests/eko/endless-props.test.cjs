'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
let THREE,createStreetProps;
test.before(async()=>{THREE=await import('three');({createStreetProps}=await import(pathToFileURL(path.resolve(__dirname,'../../public/eko-run/endless/props.js'))));});
test('danfo is contained by its collision silhouette and remains a bounded two-draw model',()=>{
 const props=createStreetProps(THREE),h={type:'bus',width:1.86,height:2.75,length:5.2,y:0},root=props.create(h),box=new THREE.Box3().setFromObject(root);let draws=0,triangles=0;
 root.traverse(o=>{if(o.isMesh){draws++;triangles+=o.geometry.attributes.position.count/3;}});
 assert.ok(box.min.x>=-h.width/2-.02&&box.max.x<=h.width/2+.02);assert.ok(box.min.z>=-h.length/2-.02&&box.max.z<=h.length/2+.02);assert.ok(box.min.y>=-.02&&box.max.y<=h.height+.02);
 assert.equal(draws,2);assert.ok(triangles<5000,triangles+' triangles');props.dispose();
});
test('the canopy opening agrees with collision height and gantry posts stay outside running and jumping space',()=>{
 const props=createStreetProps(THREE),canopy=props.create({type:'canopy',width:1.86,height:.94,length:1,y:1.1}),bounds=new THREE.Box3().setFromObject(canopy);
 assert.ok(bounds.min.y>=1.099&&bounds.min.y<=1.12,JSON.stringify(bounds));
 const gantry=props.create({type:'gantry'});let overlaps=0;gantry.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i);if(Math.abs(x)<2.75&&y<3.8)overlaps++;}});
 assert.equal(overlaps,0,'supports must never occupy a reachable player volume');props.dispose();
});
test('camera fade is instance-local and repeated create/release does not retain bus materials',()=>{
 const props=createStreetProps(THREE),h={type:'bus',width:1.86,height:2.75,length:5.2},a=props.create(h),b=props.create(h);
 props.setPassedFade(a,.3);assert.equal(a.children[0].material.opacity,.3);assert.equal(b.children[0].material.opacity,1);assert.equal(a.children[0].material.depthWrite,false);
 props.release(a);props.release(b);const baseline=props.metrics();
 for(let i=0;i<1000;i++){const r=props.create(h);props.setPassedFade(r,.2);props.release(r);}
 assert.deepEqual(props.metrics(),baseline);const r=props.create(h),m=r.children[0].material,v=m.version;props.invalidateMaterials();assert.ok(m.version>v);props.dispose();
});
