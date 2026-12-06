import * as THREE from '/vendor/three.module.js';
import {makeEnvironment,makeMarble,COLORS} from '/production/coastal-art.js';

// This view only consumes the isolated solver's saved body transforms. It does
// not run or edit physics, select outcomes, synthesize roll, or update careers.
const response=await fetch('/recording.json');
if(!response.ok)throw new Error(`Recorded simulation unavailable: ${response.status}`);
const record=await response.json(),{geometry,report,frames}=record,P=report.geometryParameters;
const names=['Astra','Bolt','Cinder','Drift','Echo','Flux','Gale','Halo','Ion','Jade','Kite','Lumen','Mica','Nova','Onyx','Pulse','Quartz','Rift','Sol','Tide','Umbra','Vega','Wisp','Xeno','Yara','Zephyr','Arc','Bloom','Comet','Dune','Ember','Frost'];
const palettes=Object.keys(COLORS),canvas=document.querySelector('#spiral-view');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight,false);
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
const device={renderer:String(gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER)),buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
const software=/swiftshader|llvmpipe|software/i.test(device.renderer);
const scene=new THREE.Scene();scene.background=new THREE.Color('#9bbfc8');scene.fog=new THREE.Fog('#9bbfc8',100,260);
const environment=makeEnvironment(renderer);scene.environment=environment.texture;scene.environmentIntensity=.72;
const world=new THREE.Group();world.rotation.x=-Math.PI/2;scene.add(world);
const camera=new THREE.PerspectiveCamera(40,innerWidth/innerHeight,.07,400);
scene.add(new THREE.HemisphereLight('#daf0ee','#334b48',.75));
const sun=new THREE.DirectionalLight('#ffe3af',3.1);sun.position.set(-30,58,25);sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-30,right:30,top:30,bottom:-30,near:.5,far:120});
sun.shadow.bias=-.0002;sun.shadow.normalBias=.012;scene.add(sun,sun.target);
const fill=new THREE.DirectionalLight('#a9dbe9',.35);fill.position.set(30,15,-25);scene.add(fill);

function surface(theta,u,zOffset=0){return new THREE.Vector3((P.radius+u)*Math.cos(theta),(P.radius+u)*Math.sin(theta),P.startHeight-P.drop/P.angle*theta+P.bank*u+P.trough*u*u+zOffset);}
function buffer(vertices,indices){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();return g;}
function material(color,roughness=.52,metalness=.0){return new THREE.MeshStandardMaterial({color,roughness,metalness});}
const ivory=material('#e6ddbf',.59),limestone=material('#c3c6b2',.85),dark=material('#243e45',.43,.55),brass=material('#bfa56b',.3,.78),copper=material('#c2744f',.36,.68);
function tileMap(){const c=document.createElement('canvas');c.width=512;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#729c9c';ctx.fillRect(0,0,512,256);ctx.fillStyle='#7ba6a6';ctx.fillRect(3,3,506,250);ctx.strokeStyle='#aac3b8';ctx.lineWidth=1;ctx.strokeRect(8,8,496,240);ctx.strokeStyle='#51767b';ctx.strokeRect(2,2,508,252);ctx.fillStyle='#b7bda1';ctx.fillRect(0,19,512,4);ctx.fillRect(0,232,512,4);for(let j=0;j<32;j++){ctx.fillStyle=`rgba(26,65,73,${.015+(j%5)*.004})`;ctx.fillRect(j*17,0,1,256);}const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=4;return texture;}
const trackMaterial=new THREE.MeshPhysicalMaterial({map:tileMap(),color:'#ffffff',roughness:.38,metalness:.1,clearcoat:.32,clearcoatRoughness:.25});
const trackGeometry=buffer(geometry.vertices,geometry.indices),uv=[];
for(let i=0;i<=P.segments;i++)for(let j=0;j<=P.across;j++)uv.push(i/P.segments*P.angle*P.radius/3,j/P.across);
trackGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
const track=new THREE.Mesh(trackGeometry,trackMaterial);track.receiveShadow=true;track.castShadow=true;track.name='Exact authoritative triangle surface';world.add(track);
const railMaterial=new THREE.MeshPhysicalMaterial({color:'#c5e2d6',roughness:.22,metalness:.04,transparent:true,opacity:.23,side:THREE.DoubleSide,depthWrite:false,clearcoat:.7});
const rails=new THREE.Mesh(buffer(geometry.rails,geometry.railIndices),railMaterial);rails.name='Exact physical guard planes';world.add(rails);

// Static architecture is instanced by material. All near-track decoration is
// below the ribbon or outside its physical guard; it adds no hidden collision.
class Batch{
 constructor(geometry,mat){this.geometry=geometry;this.material=mat;this.matrices=[];this.colors=[];this.object=new THREE.Object3D();}
 add(p,s,q=null,color=null){this.object.position.copy(p);this.object.scale.set(...s);q?this.object.quaternion.copy(q):this.object.quaternion.identity();this.object.updateMatrix();this.matrices.push(this.object.matrix.clone());this.colors.push(color);}
 finish(shadows=true){const mesh=new THREE.InstancedMesh(this.geometry,this.material,this.matrices.length);this.matrices.forEach((m,i)=>{mesh.setMatrixAt(i,m);if(this.colors[i])mesh.setColorAt(i,new THREE.Color(this.colors[i]));});mesh.castShadow=shadows;mesh.receiveShadow=shadows;mesh.name='Original observatory architecture';world.add(mesh);return mesh;}
}
const boxes=new Batch(new THREE.BoxGeometry(1,1,1),dark),stones=new Batch(new THREE.BoxGeometry(1,1,1),limestone),rods=new Batch(new THREE.CylinderGeometry(1,1,1,8),brass);
const along=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),v=new THREE.Vector3();
function rod(a,b,r=.055){v.copy(b).sub(a);along.setFromUnitVectors(up,v.clone().normalize());rods.add(a.clone().add(b).multiplyScalar(.5),[r,v.length(),r],along);}
for(let i=0;i<96;i++){
 const a=P.angle*i/96,b=P.angle*(i+1)/96;
 for(const side of [-1,1]){
  // Tube's innermost point meets, but never crosses, the guard plane.
  rod(surface(a,side*(P.halfWidth+.045),.805),surface(b,side*(P.halfWidth+.045),.805),.045);
  rod(surface(a,side*(P.halfWidth+.06),-.28),surface(b,side*(P.halfWidth+.06),-.28),.06);
 }
 if(i%3===0){
  const a0=surface(a,-P.halfWidth,-.32),b0=surface(a,P.halfWidth,-.32);rod(a0,b0,.1);
  for(const side of [-1,1])rod(surface(a,side*(P.halfWidth+.045),-.3),surface(a,side*(P.halfWidth+.045),.805),.032);
 }
}
// Tapered masonry piers and hanging trusses describe the load path.
for(let i=0;i<16;i++){
 const theta=P.angle*i/16+.05,p=surface(theta,0,-.85),baseZ=-9.6,height=p.z-baseZ;
 // Outboard masts cannot pierce a lower turn of this multi-level ribbon.
 p.x=(P.radius+P.halfWidth+1.7)*Math.cos(theta);p.y=(P.radius+P.halfWidth+1.7)*Math.sin(theta);
 const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),theta);
 stones.add(new THREE.Vector3(p.x,p.y,baseZ+height/2),[.92,1.45,height],q);
 stones.add(new THREE.Vector3(p.x,p.y,baseZ+.25),[2.0,2.35,.5],q);
 stones.add(new THREE.Vector3(p.x,p.y,p.z-.15),[1.4,1.9,.6],q);
 for(const side of [-1,1])rod(new THREE.Vector3(p.x,p.y,p.z-2.8),surface(theta,side*2.95,-.4),.075);
}
// A central astronomical instrument with open sightlines to the racing ribbon.
function ring(radius,tube,z,mat,rotation=null){const mesh=new THREE.Mesh(new THREE.TorusGeometry(radius,tube,8,96),mat);mesh.position.z=z;if(rotation)mesh.rotation.set(...rotation);world.add(mesh);return mesh;}
ring(7.1,.16,-.6,brass);ring(6.9,.08,-.3,dark);ring(4.7,.12,2.9,brass,[1.2,.3,0]);ring(5.3,.14,2.9,dark,[.2,1.3,.1]);
const drum=new THREE.Mesh(new THREE.CylinderGeometry(5.6,6.1,1.15,64),ivory);drum.rotation.x=Math.PI/2;drum.position.z=-6.9;world.add(drum);
for(let i=0;i<24;i++){const a=i/24*Math.PI*2;rod(new THREE.Vector3(5.4*Math.cos(a),5.4*Math.sin(a),-6.3),new THREE.Vector3(5.4*Math.cos(a),5.4*Math.sin(a),-1.6),.065);}
// Distant, stepped sea walls frame the venue without enclosing the camera.
for(let i=0;i<48;i++){const a=i/48*Math.PI*2,r=49+(i%7)*.48,q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),a);stones.add(new THREE.Vector3(r*Math.cos(a),r*Math.sin(a),-12.7),[8,8,7+(i%5)*.42],q,i%3?'#c3c6b2':'#afb7a7');boxes.add(new THREE.Vector3((r-3)*Math.cos(a),(r-3)*Math.sin(a),-8.8),[1.3,4,.8],q);}
stones.finish();boxes.finish();rods.finish();
function seaNormal(){const n=128,d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const dx=.13*Math.cos(x/n*31.4159+y/n*12.5664),dy=.1*Math.cos(y/n*43.9823-x/n*18.8496),k=(y*n+x)*4,l=Math.hypot(dx,dy,1);d[k]=(dx/l*.5+.5)*255;d[k+1]=(dy/l*.5+.5)*255;d[k+2]=(.5/l+.5)*255;d[k+3]=255;}const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(60,60);t.needsUpdate=true;return t;}
const water=new THREE.Mesh(new THREE.PlaneGeometry(650,650),new THREE.MeshStandardMaterial({color:'#2d7a83',metalness:.38,roughness:.21,normalMap:seaNormal(),normalScale:new THREE.Vector2(.45,.45)}));water.position.z=-10.1;world.add(water);

// The visual capsule shares the exact body transform and collider dimensions.
const rotorAnchor=surface(1.8,0),pitch=P.drop/P.angle,f=P.bank,r=P.radius;
const rotorNormal=new THREE.Vector3(-pitch*Math.sin(1.8)-f*r*Math.cos(1.8),pitch*Math.cos(1.8)-f*r*Math.sin(1.8),r).normalize();rotorAnchor.addScaledVector(rotorNormal,.37);
const rotor=new THREE.Group();rotor.position.copy(rotorAnchor);world.add(rotor);
const rotorMesh=new THREE.Mesh(new THREE.CapsuleGeometry(.12,4.5,8,24),copper);rotorMesh.castShadow=true;rotorMesh.receiveShadow=true;rotor.add(rotorMesh);
// The central band fits entirely inside the authoritative capsule volume.
const bearing=new THREE.Mesh(new THREE.CylinderGeometry(.115,.115,.28,32),dark);rotor.add(bearing);
const racers=Array.from({length:32},(_,id)=>{const marble=makeMarble({id,number:id+1,palette:palettes[(id*5)%12],radius:280,career:{championships:0}},'balanced',{software});world.add(marble);return marble;});
const frameTimes=[],poses=[],terminalEvents=report.events.filter(e=>e.type==='finish'),sourceDuration=frames.at(-1).time;
let playing=false,startAt=0,displayTime=0,lastAt=null,firstCamera=true,lastUi=-1;
const target=new THREE.Vector3(),cameraPosition=new THREE.Vector3(),toYup=p=>new THREE.Vector3(p.x,p.z,-p.y),scratchQ=new THREE.Quaternion();
function at(time){
 const index=Math.min(frames.length-1,Math.max(0,Math.floor((time-frames[0].time)*30))),a=frames[index],b=frames[Math.min(index+1,frames.length-1)],alpha=b.time>a.time?THREE.MathUtils.clamp((time-a.time)/(b.time-a.time),0,1):0;
 return {a,b,alpha,index};
}
function render(time,delta=.016){
 const sample=at(time),{a,b,alpha}=sample;
 for(let id=0;id<32;id++){const x=a.bodies[id],y=b.bodies[id],m=racers[id];m.position.set(x.p.x,x.p.y,x.p.z).lerp(new THREE.Vector3(y.p.x,y.p.y,y.p.z),alpha);m.quaternion.set(x.q.x,x.q.y,x.q.z,x.q.w).slerp(scratchQ.set(y.q.x,y.q.y,y.q.z,y.q.w),alpha);}
 rotor.quaternion.set(a.rotorRotation.x,a.rotorRotation.y,a.rotorRotation.z,a.rotorRotation.w).slerp(scratchQ.set(b.rotorRotation.x,b.rotorRotation.y,b.rotorRotation.z,b.rotorRotation.w),alpha);
 const live=a.bodies.filter(x=>!x.terminal).sort((x,y)=>y.progress-x.progress),leader=live[0],cohort=leader?live.filter(x=>Math.hypot(x.p.x-leader.p.x,x.p.y-leader.p.y,x.p.z-leader.p.z)<5).slice(0,5):[];
 let desiredPosition,desiredTarget;
 if(time<3||!leader){desiredPosition=new THREE.Vector3(34,35,45);desiredTarget=new THREE.Vector3(0,4,0);}
 else{
  const c=cohort.reduce((sum,x)=>sum.add(toYup(racers[x.id].position)),new THREE.Vector3()).multiplyScalar(1/cohort.length),p=racers[leader.id].position,theta=Math.atan2(p.y,p.x),out=new THREE.Vector3(Math.cos(theta),0,-Math.sin(theta)),tangent=new THREE.Vector3(-Math.sin(theta),0,-Math.cos(theta));
  desiredTarget=c.clone().addScaledVector(tangent,1.6);desiredPosition=c.clone().addScaledVector(out,9.5).addScaledVector(tangent,-5.8).add(new THREE.Vector3(0,7.5,0));
 }
 const blend=firstCamera?1:1-Math.exp(-Math.min(delta,.1)*2.0);cameraPosition.lerp(desiredPosition,blend);target.lerp(desiredTarget,blend);firstCamera=false;camera.position.copy(cameraPosition);camera.lookAt(target);
 if(time-lastUi>.1||time<lastUi){lastUi=time;const crossed=terminalEvents.filter(e=>e.time<=time),rows=[...crossed.map(e=>({id:e.id,time:e.time,finished:true})),...live].slice(0,5);document.querySelector('#positions').innerHTML=rows.map((x,i)=>`<li style="--racer:${COLORS[palettes[x.id*5%12]]}"><b>${String(i+1).padStart(2,'0')}</b><i></i><span>${names[x.id]}</span><small>${x.finished?x.time.toFixed(2):Math.min(99,Math.round(x.progress/P.angle*100))+'%'}</small></li>`).join('');document.querySelector('#time').textContent=time.toFixed(2).padStart(5,'0');document.querySelector('#crossings').textContent=`${crossed.length} / 32`;document.querySelector('#progress-fill').style.width=`${time/sourceDuration*100}%`;document.querySelector('#phase-title').textContent=time<3?'A turn above the tide':crossed.length?'Across the meridian':leader?.progress<2.2?'The turning gate':'The long descent';document.querySelector('#phase-description').textContent=crossed.length?`${names[crossed[0].id]} crossed first · course study only`:'Gravity, contact and momentum determine the run';}
 renderer.render(scene,camera);
 if(poses.length<10000)poses.push({time,sourceFrame:sample.index,alpha,position:camera.position.toArray(),target:target.toArray(),focusIds:cohort.map(x=>x.id),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});
}
function frame(now){if(lastAt!==null&&playing)frameTimes.push(now-lastAt);const delta=lastAt===null?.016:(now-lastAt)/1000;lastAt=now;if(playing)displayTime=Math.min(sourceDuration,(now-startAt)/1000);render(displayTime,delta);if(displayTime>=sourceDuration)playing=false;requestAnimationFrame(frame);}
window.MarbleSpiralReview={ready:true,recorded:true,device,sourceDuration,report,play(){displayTime=0;startAt=performance.now();lastAt=null;playing=true;firstCamera=true;frameTimes.length=0;poses.length=0;},seek(time){playing=false;displayTime=THREE.MathUtils.clamp(time,0,sourceDuration);firstCamera=true;render(displayTime);},getState(){return {playing,time:displayTime,device,frameTimes:frameTimes.slice(),poses:poses.slice(),memory:{...renderer.info.memory},draw:{...renderer.info.render},sourceDuration};}};
document.querySelector('#loading').remove();requestAnimationFrame(frame);
