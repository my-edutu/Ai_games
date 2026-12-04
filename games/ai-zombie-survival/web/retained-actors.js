import {buildActorMesh,buildActorWeaponMesh,ACTOR_BONE_COUNT,ACTOR_BONES,ACTOR_WEAPON_BIND} from './actor-mesh.js';
import {createActorMotionState,advanceActorMotion,writeActorSkeleton,stableActorPhase} from './actor-skeleton.js';
import {loadCharacterAssets,chooseCharacterLook,projectedActorHeight} from './actor-assets.js';
import {evaluateLighting,lightingShaderFunctions,lightingUniformNames,bindLightingUniforms} from './lighting.js';

// One immutable indexed VBO for each species/LOD. Every display update uploads
// only bounded instance attributes and 16 affine bone matrices per visible actor.
// All poses are inferred from immutable authoritative snapshots; authority is
// never advanced here. No external assets, asynchronous requests or render timers.
const FLOATS_PER_INSTANCE=16,BONE_FLOATS=ACTOR_BONE_COUNT*12,BONE_TEXELS=ACTOR_BONE_COUNT*3;
const ROLES={leader:0,scout:1,medic:2,defender:3,scavenger:4,engineer:5};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const percentile=(values,p=.95)=>{if(!values.length)return 0;const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))];};

export function actorGroundHeight(entity,game){
  for(const b of game.buildings||[]){
    if((b.kind==='safehouse'||!b.roofVisible)&&Math.abs(entity.x-b.x)<b.w*.5&&Math.abs(entity.y-b.y)<b.h*.5)return .087;
  }
  const road=Math.min(Math.abs(entity.y+8),Math.abs(entity.y-26),Math.abs(entity.x+17),Math.abs(entity.x-17));
  if(road<3.5)return .035;
  if(road<4.76)return .145;
  return .008;
}

/** Extract inward-facing planes from the actual column-major view-projection. */
export function extractActorFrustum(vp){
  if(!vp||vp.length!==16||!Array.from(vp).every(Number.isFinite))return null;
  const planes=[];
  for(const [axis,sign] of [[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]){
    const p=[vp[3]+sign*vp[axis],vp[7]+sign*vp[4+axis],vp[11]+sign*vp[8+axis],vp[15]+sign*vp[12+axis]];
    const length=Math.hypot(p[0],p[1],p[2]);if(length>.00001)planes.push(p.map(v=>v/length));
  }
  return planes;
}
export function actorInView(entity,planes,{scale=entity.archetype==='brute'?1.13:1,ground=0}={}){
  if(!planes)return true;
  // Deliberately generous whole-body sphere includes hands, rifle, swing feet
  // and prone bodies. Reject only when the complete sphere leaves a plane.
  const center=[entity.x,ground+.90*scale,entity.y],radius=1.42*scale;
  return planes.every(p=>p[0]*center[0]+p[1]*center[1]+p[2]*center[2]+p[3]>=-radius);
}
function actorDimensions(entity,infected){
  const kind=infected?(entity.archetype==='runner'?2:entity.archetype==='brute'?3:1):0;
  const variation=stableActorPhase(entity.id)/(Math.PI*2);
  return {kind,variation,scale:kind===3?1.13:kind===2?.97:infected?.99:1,
    width:(kind===3?1.25:kind===2?.91:infected?.96:1)*(1+(variation-.5)*.08)};
}

export function selectActorLods(entries,{cameraX=0,cameraZ=0,range=60,maxNear=12,maxMid=38,nearRange=8.5,midRange=23}={}){
  const eligible=[];
  for(const entry of entries){
    if(!Number.isFinite(entry.entity.x)||!Number.isFinite(entry.entity.y))continue;
    const dist=(entry.entity.x-cameraX)**2+(entry.entity.y-cameraZ)**2;
    if(dist<=range*range||!entry.infected)eligible.push({...entry,dist});
  }
  eligible.sort((a,b)=>(a.infected?1:0)-(b.infected?1:0)||a.dist-b.dist||String(a.entity.id).localeCompare(String(b.entity.id)));
  let near=0,mid=0;
  return eligible.map(entry=>{
    let lod='far';
    if(entry.dist<=nearRange*nearRange&&near<maxNear){lod='near';near++;}
    else if(entry.dist<=midRange*midRange&&mid<maxMid){lod='mid';mid++;}
    return {...entry,lod};
  });
}

export const ACTOR_VERTEX_SOURCE=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec3 aPigment;
layout(location=3) in vec3 aSkin;
layout(location=4) in float aMaterial;
layout(location=5) in vec4 aTransform;
layout(location=6) in vec4 aMeta;
layout(location=7) in vec4 aState;
layout(location=8) in vec4 aExtra;
layout(location=9) in vec2 aUV;
uniform sampler2D uBones;
uniform mat4 uVP;
uniform float uUseAtlas;
out vec3 vNormal;out vec3 vWorld;out vec3 vColor;out vec3 vLocal;
out vec2 vUV;
out float vMaterial;out float vHealth;
void bone(float boneIndex,vec3 point,vec3 normal,out vec3 p,out vec3 n){
  int base=int(boneIndex+.5)*3;int row=int(aMeta.x+.5);
  vec4 a=texelFetch(uBones,ivec2(base,row),0);
  vec4 b=texelFetch(uBones,ivec2(base+1,row),0);
  vec4 c=texelFetch(uBones,ivec2(base+2,row),0);
  vec4 q=vec4(point,1.0);
  p=vec3(dot(a,q),dot(b,q),dot(c,q));
  n=vec3(dot(a.xyz,normal),dot(b.xyz,normal),dot(c.xyz,normal));
}
vec3 pigment(float material,float kind,float role,float variant){
  bool sick=kind>.5;
  vec3 coat=vec3(.25,.29,.25);
  if(role<.5)coat=vec3(.31,.25,.18);
  else if(role<1.5)coat=vec3(.21,.27,.28);
  else if(role<2.5)coat=vec3(.42,.43,.37);
  else if(role<3.5)coat=vec3(.25,.28,.26);
  else if(role<4.5)coat=vec3(.31,.29,.23);
  else coat=vec3(.24,.28,.32);
  if(sick)coat=mix(vec3(.25,.25,.21),vec3(.22,.26,.24),fract(variant*3.73));
  float tone=fract(variant*5.31);
  vec3 skin=mix(vec3(.31,.20,.15),vec3(.64,.45,.34),tone);
  if(sick)skin=mix(vec3(.39,.39,.31),vec3(.52,.47,.37),tone);
  if(material<.5)return skin;
  if(material<1.5)return coat;
  if(material<2.5)return mix(vec3(.16,.19,.19),vec3(.23,.23,.20),fract(variant*7.17));
  if(material<3.5)return vec3(.10,.105,.095);
  if(material<4.5)return mix(vec3(.075,.060,.049),vec3(.21,.16,.10),fract(variant*2.9));
  if(material<5.5)return mix(vec3(.19,.18,.135),coat,.28);
  if(material<6.5)return vec3(.13,.15,.145);
  if(material<7.5)return vec3(.055,.045,.036);
  if(material<8.5)return vec3(.72,.64,.53);
  return vec3(.26,.12,.10);
}
void main(){
  vec3 p1,n1,p2,n2;bone(aSkin.x,aPosition,aNormal,p1,n1);
  if(aSkin.z>.001){bone(aSkin.y,aPosition,aNormal,p2,n2);p1=mix(p1,p2,aSkin.z);n1=mix(n1,n2,aSkin.z);}
  float width=aExtra.x;
  p1.x*=width;n1.x/=width;
  float c=cos(aTransform.z),s=sin(aTransform.z);
  p1*=aTransform.w;
  vec3 world=vec3(p1.x*c+p1.z*s,p1.y,-p1.x*s+p1.z*c)+vec3(aTransform.x,aExtra.y,aTransform.y);
  vNormal=normalize(vec3(n1.x*c+n1.z*s,n1.y,-n1.x*s+n1.z*c));
  vColor=uUseAtlas>.5?aPigment:pigment(aMaterial,aMeta.y,aMeta.z,aMeta.w)*aPigment;
  vWorld=world;vLocal=aPosition;vMaterial=aMaterial;vHealth=aState.x;vUV=aUV;
  gl_Position=uVP*vec4(world,1.0);
}`;

export const ACTOR_FRAGMENT_SOURCE=`#version 300 es
precision highp float;
in vec3 vNormal;in vec3 vWorld;in vec3 vColor;in vec3 vLocal;
in vec2 vUV;
in float vMaterial;in float vHealth;
uniform vec3 uEye;uniform vec3 uLight;uniform vec3 uFogColor;
uniform float uNight;uniform float uWetness;uniform float uFog;
uniform sampler2D uGrain;uniform sampler2D uShadowMap;
uniform sampler2D uAlbedo;uniform float uUseAtlas;
uniform mat4 uShadowVP;uniform float uUseShadows;
out vec4 fragColor;
${lightingShaderFunctions.join('\n')}
void main(){
  vec3 N=normalize(vNormal),L=normalize(uLight),V=normalize(uEye-vWorld);
  vec2 uv=vLocal.xy*vec2(17.0,10.0)+vLocal.zz*9.0;
  float grain=uUseAtlas>.5?.5:texture(uGrain,uv).r;
  float cloth=step(.5,vMaterial)*(1.0-step(3.5,vMaterial));
  vec3 base=decodeAlbedo(vColor*(.94+grain*.12));
  if(uUseAtlas>.5){vec4 albedo=texture(uAlbedo,vUV);if(albedo.a<.36)discard;base=decodeAlbedo(albedo.rgb);}
  float contact=clamp(vWorld.y*2.8,.72,1.0);
  float shadow=0.0;
  if(uUseShadows>.5){
    vec4 sh=uShadowVP*vec4(vWorld,1.0);vec3 p=sh.xyz/sh.w*.5+.5;
    if(p.x>0.0&&p.x<1.0&&p.y>0.0&&p.y<1.0&&p.z>0.0&&p.z<1.0)
      shadow=p.z-.0017>texture(uShadowMap,p.xy).r?.92:0.0;
  }
  vec3 color=shadeDiffuse(base,N,vWorld,1.0-shadow)*contact;
  vec3 H=normalize(L+V);float shine=pow(max(dot(N,H),0.0),mix(38.0,18.0,cloth));
  color+=uSunColor*shine*(.025+uWetness*.10)*(1.0-shadow)*(.6+grain*.4);
  if(vMaterial<.5)color+=base*.045*max(0.0,dot(-N,L));
  color=mix(color,uFogColor,atmosphericHaze(uEye-vWorld));
  fragColor=vec4(encodeDisplay(toneMapLighting(color)),1.0);
}`;

export function createRetainedActors(gl,{maxActors=800,software=false,characterAssets=typeof Image==='function'}={}){
  const limit=clamp(Math.floor(maxActors),16,1024);
  const compile=(type,source)=>{
    const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw new Error('Retained actors shader: '+message);}
    return shader;
  };
  const vs=compile(gl.VERTEX_SHADER,ACTOR_VERTEX_SOURCE),fs=compile(gl.FRAGMENT_SHADER,ACTOR_FRAGMENT_SOURCE);
  const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('Retained actors link: '+gl.getProgramInfoLog(program));
  const uniform=Object.fromEntries([...new Set(['uVP','uBones','uEye','uGrain','uShadowMap','uShadowVP','uUseShadows','uAlbedo','uUseAtlas',...lightingUniformNames])].map(k=>[k,gl.getUniformLocation(program,k)]));
  const makeProgram=(vertexSource,fragmentSource)=>{
    const vertex=compile(gl.VERTEX_SHADER,vertexSource),fragment=compile(gl.FRAGMENT_SHADER,fragmentSource),value=gl.createProgram();
    gl.attachShader(value,vertex);gl.attachShader(value,fragment);gl.linkProgram(value);gl.deleteShader(vertex);gl.deleteShader(fragment);
    if(!gl.getProgramParameter(value,gl.LINK_STATUS))throw new Error('Actor contact/shadow link: '+gl.getProgramInfoLog(value));
    return value;
  };
  const contactProgram=makeProgram(`#version 300 es
    precision highp float;
    layout(location=0) in vec2 aCorner;
    layout(location=1) in vec4 aEllipse;
    layout(location=2) in vec4 aHeightOpacity;
    uniform mat4 uVP;out vec2 vUV;out float vOpacity;
    void main(){vUV=aCorner;vOpacity=aHeightOpacity.y;
      gl_Position=uVP*vec4(aEllipse.x+aCorner.x*aEllipse.z,aHeightOpacity.x,aEllipse.y+aCorner.y*aEllipse.w,1.0);}
  `,`#version 300 es
    precision highp float;in vec2 vUV;in float vOpacity;out vec4 fragColor;
    void main(){float falloff=max(0.0,1.0-dot(vUV,vUV));fragColor=vec4(.055,.068,.045,falloff*falloff*vOpacity);}
  `);
  const contactVP=gl.getUniformLocation(contactProgram,'uVP');
  const contactVao=gl.createVertexArray(),contactQuad=gl.createBuffer(),contactInstances=gl.createBuffer();
  gl.bindVertexArray(contactVao);gl.bindBuffer(gl.ARRAY_BUFFER,contactQuad);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,contactInstances);gl.bufferData(gl.ARRAY_BUFFER,limit*3*8*4,gl.DYNAMIC_DRAW);
  for(let i=0;i<2;i++){gl.enableVertexAttribArray(i+1);gl.vertexAttribPointer(i+1,4,gl.FLOAT,false,32,i*16);gl.vertexAttribDivisor(i+1,1);}
  gl.bindVertexArray(null);
  const contactData=new Float32Array(limit*3*8);let contactCount=0;
  const shadowProgram=software?null:makeProgram(ACTOR_VERTEX_SOURCE,'#version 300 es\nprecision highp float;in vec2 vUV;uniform sampler2D uAlbedo;uniform float uUseAtlas;void main(){if(uUseAtlas>.5&&texture(uAlbedo,vUV).a<.36)discard;}');
  const shadowUniform=shadowProgram?{vp:gl.getUniformLocation(shadowProgram,'uVP'),bones:gl.getUniformLocation(shadowProgram,'uBones'),albedo:gl.getUniformLocation(shadowProgram,'uAlbedo'),useAtlas:gl.getUniformLocation(shadowProgram,'uUseAtlas')}:null;
  const boneTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,boneTexture);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,BONE_TEXELS,limit);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const grainTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,grainTexture);
  const grain=new Uint8Array(64*64*4);
  let noise=177913;
  for(let i=0;i<64*64;i++){noise=(Math.imul(noise,1664525)+1013904223)>>>0;const n=95+((noise>>>24)&63);grain.set([n,n,n,255],i*4);}
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,64,64,0,gl.RGBA,gl.UNSIGNED_BYTE,grain);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
  const groups=[];
  let vertexBytes=32,vertexUploads=1;
  function createGroup(mesh,{infected=mesh.infected,lod=mesh.lod,lookId=null,texture=null,weapon=false}={}){
    const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ebo=gl.createBuffer(),instances=gl.createBuffer();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,mesh.data,gl.STATIC_DRAW);
    const layout=[[0,3,0],[1,3,3],[2,3,6],[3,3,9],[4,1,12]];
    for(const [slot,size,offset] of layout){gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,size,gl.FLOAT,false,mesh.stride*4,offset*4);}
    if(mesh.stride===15){gl.enableVertexAttribArray(9);gl.vertexAttribPointer(9,2,gl.FLOAT,false,60,52);}
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ebo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);gl.bufferData(gl.ARRAY_BUFFER,limit*FLOATS_PER_INSTANCE*4,gl.DYNAMIC_DRAW);
    for(let i=0;i<4;i++){const slot=i+5;gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,4,gl.FLOAT,false,FLOATS_PER_INSTANCE*4,i*16);gl.vertexAttribDivisor(slot,1);}
    vertexBytes+=mesh.data.byteLength+mesh.indices.byteLength;vertexUploads+=2;
    return {infected,lod,lookId,texture,weapon,mesh,vao,vbo,ebo,instances,data:new Float32Array(limit*FLOATS_PER_INSTANCE),count:0};
  }
  function destroyGroup(group){gl.deleteBuffer(group.vbo);gl.deleteBuffer(group.ebo);gl.deleteBuffer(group.instances);gl.deleteVertexArray(group.vao);vertexBytes-=group.mesh.data.byteLength+group.mesh.indices.byteLength;}
  for(const infected of [false,true])for(const lod of ['near','mid','far'])groups.push(createGroup(buildActorMesh({infected,lod})));
  gl.bindVertexArray(null);
  const boneData=new Float32Array(limit*BONE_FLOATS),states=new Map(),attachments=new Map(),costs=[];
  let triangles=0,count=0,instanceBytes=0,near=0,mid=0,far=0,disposed=false;
  let lastTime=-1,lastTick=-1,lastCameraX=Infinity,lastCameraZ=Infinity,lastVP=null,updates=0,candidates=0,frustumCulled=0;
  let importedLooks=null,weaponGroup=null,characterState=characterAssets?'loading':'off',characterError=null,atlasBytes=0;
  const atlasTextures=[],assetAbort=new AbortController();

  function update(game,{cameraX=0,cameraZ=0,time=game.time?.elapsed||0,frameSeconds=1/60,vp=null,eye=null,buildings=game.buildings}={}){
    if(disposed)return 0;
    // A paused still reuses its exact geometry, skeleton texture and instance data.
    const viewChanged=Boolean(vp)&&(!lastVP||vp.some((v,i)=>Math.abs(v-lastVP[i])>.00001));
    if(time===lastTime&&game.tick===lastTick&&Math.hypot(cameraX-lastCameraX,cameraZ-lastCameraZ)<.1&&!viewChanged)return count;
    const start=performance.now(),entries=[];
    for(const entity of game.survivors||[])entries.push({entity,infected:false});
    for(const c of game.civilians||[]){
      if(c.state==='safe'||c.state==='dead')continue;
      entries.push({entity:{...c,alive:true,role:'scavenger',action:['following','escorting'].includes(c.state)?'move':'idle'},infected:false});
    }
    for(const entity of game.zombies||[])if(entity.health>0)entries.push({entity,infected:true});
    // Track cheap motion state for all living actors so re-entering the camera
    // cannot invent a long stride or lose planted feet. Skin only visible actors.
    const planes=extractActorFrustum(vp),visible=[];candidates=entries.length;frustumCulled=0;
    for(const entry of entries){
      const {entity,infected}=entry,key=(infected?'z:':'h:')+entity.id;
      let state=states.get(key);if(!state){state=createActorMotionState(entity,time,infected);states.set(key,state);}
      const dimensions=actorDimensions(entity,infected);state.visualScale=dimensions.scale;state.visualWidth=dimensions.width;
      advanceActorMotion(state,entity,time,frameSeconds,infected);
      const ground=actorGroundHeight(entity,game);
      if(actorInView(entity,planes,{scale:dimensions.scale,ground}))visible.push({...entry,state,dimensions,ground});else frustumCulled++;
    }
    const selected=selectActorLods(visible,{cameraX,cameraZ,maxNear:software?10:16,maxMid:software?28:48}).slice(0,limit);
    if(importedLooks){
      let detailed=0;
      for(const entry of selected){
        const pixels=projectedActorHeight(entry.entity,vp,gl.drawingBufferHeight||gl.canvas?.height||720,entry.dimensions.scale);
        entry.lod=pixels>=190&&detailed<(software?4:12)?'near':pixels>=57?'mid':'far';
        if(entry.lod==='near')detailed++;
        entry.lookId=chooseCharacterLook(entry.entity,entry.infected,importedLooks)?.id;
      }
    }
    for(const group of groups)group.count=0;
    near=0;mid=0;far=0;count=selected.length;triangles=0;contactCount=0;attachments.clear();
    for(let row=0;row<selected.length;row++){
      const {entity,infected,lod,state,dimensions,ground,lookId}=selected[row];
      writeActorSkeleton(boneData,row*BONE_FLOATS,state,entity,time,infected);
      const group=groups.find(g=>!g.weapon&&g.infected===infected&&g.lod===lod&&(!importedLooks||g.lookId===lookId)),at=group.count*FLOATS_PER_INSTANCE;
      const {kind,variation,scale,width}=dimensions,yaw=Math.PI*.5-state.yaw,cos=Math.cos(yaw),sin=Math.sin(yaw);
      group.data.set([entity.x,entity.y,Math.PI*.5-state.yaw,scale,
        row,kind,ROLES[entity.role]??1,variation,
        clamp((entity.health||0)/(infected?(entity.maxHealth||54):100),0,1),state.movement,state.pose,state.speed,
        width,ground-.025,0,0],at);
      if(weaponGroup&&!infected){
        weaponGroup.data.set(group.data.subarray(at,at+FLOATS_PER_INSTANCE),weaponGroup.count*FLOATS_PER_INSTANCE);
        weaponGroup.count++;triangles+=weaponGroup.mesh.triangles;
      }
      if(!infected)attachments.set(entity.id,{row,x:entity.x,z:entity.y,cos,sin,width,scale,ground:ground-.025,time});
      // A broad low-opacity body contact and two foot contacts follow the same
      // animated bone palette. Raised swing feet naturally lose contact opacity.
      contactData.set([entity.x,entity.y,.44*width*scale,.32*scale,ground+.006,.16,0,0],contactCount++*8);
      for(const sign of [-1,1]){
        const bone=sign<0?ACTOR_BONES.leftFoot:ACTOR_BONES.rightFoot,o=row*BONE_FLOATS+bone*12;
        const px=sign*.127,py=.025,pz=.04;
        const xx=(boneData[o]*px+boneData[o+1]*py+boneData[o+2]*pz+boneData[o+3])*width*scale;
        const yy=(boneData[o+4]*px+boneData[o+5]*py+boneData[o+6]*pz+boneData[o+7])*scale;
        const zz=(boneData[o+8]*px+boneData[o+9]*py+boneData[o+10]*pz+boneData[o+11])*scale;
        contactData.set([entity.x+xx*cos+zz*sin,entity.y-xx*sin+zz*cos,.15*scale,.20*scale,
          ground+.008,.48*clamp(1-(yy-.025)*5,0,1),0,0],contactCount++*8);
      }
      group.count++;triangles+=group.mesh.triangles;
      if(lod==='near')near++;else if(lod==='mid')mid++;else far++;
    }
    // Resource bounds also cover long-running worlds with successor survivor IDs.
    for(const [key,state] of states)if(time-state.lastSeen>12)states.delete(key);
    while(states.size>limit*2)states.delete(states.keys().next().value);
    gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,boneTexture);
    if(count)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,BONE_TEXELS,count,gl.RGBA,gl.FLOAT,boneData.subarray(0,count*BONE_FLOATS));
    instanceBytes=count*BONE_FLOATS*4;
    for(const group of groups)if(group.count){gl.bindBuffer(gl.ARRAY_BUFFER,group.instances);gl.bufferSubData(gl.ARRAY_BUFFER,0,group.data.subarray(0,group.count*FLOATS_PER_INSTANCE));instanceBytes+=group.count*FLOATS_PER_INSTANCE*4;}
    gl.bindBuffer(gl.ARRAY_BUFFER,contactInstances);gl.bufferSubData(gl.ARRAY_BUFFER,0,contactData.subarray(0,contactCount*8));instanceBytes+=contactCount*32;
    costs.push(performance.now()-start);if(costs.length>180)costs.shift();
    lastTime=time;lastTick=game.tick;lastCameraX=cameraX;lastCameraZ=cameraZ;lastVP=vp?Array.from(vp):null;updates++;
    return count;
  }
  function render({vp,eye,lighting=evaluateLighting({time:{phase:'day',phaseProgress:.5}}),cloudTexture=null,shadowVP=null,shadowMap=null,useShadows=false}={}){
    if(disposed||!count)return 0;
    const previous=gl.getParameter(gl.CURRENT_PROGRAM);
    gl.useProgram(contactProgram);gl.uniformMatrix4fv(contactVP,false,vp instanceof Float32Array?vp:new Float32Array(vp));
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    gl.bindVertexArray(contactVao);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,contactCount);
    gl.depthMask(true);gl.disable(gl.BLEND);
    gl.useProgram(program);
    gl.uniformMatrix4fv(uniform.uVP,false,vp instanceof Float32Array?vp:new Float32Array(vp));
    gl.uniform3fv(uniform.uEye,eye);
    bindLightingUniforms(gl,uniform,lighting,{cloudTexture,textureUnit:1});
    gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,boneTexture);gl.uniform1i(uniform.uBones,4);
    gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,grainTexture);gl.uniform1i(uniform.uGrain,5);
    const shadows=Boolean(useShadows&&shadowVP&&shadowMap);
    gl.uniform1f(uniform.uUseShadows,shadows?1:0);
    if(shadows){gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,shadowMap);gl.uniform1i(uniform.uShadowMap,2);gl.uniformMatrix4fv(uniform.uShadowVP,false,shadowVP instanceof Float32Array?shadowVP:new Float32Array(shadowVP));}
    gl.uniform1i(uniform.uAlbedo,6);
    for(const group of groups)if(group.count){
      gl.uniform1f(uniform.uUseAtlas,group.texture?1:0);
      if(group.texture){gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,group.texture);}
      gl.bindVertexArray(group.vao);gl.drawElementsInstanced(gl.TRIANGLES,group.mesh.indices.length,gl.UNSIGNED_SHORT,0,group.count);
    }
    gl.bindVertexArray(null);gl.useProgram(previous);gl.activeTexture(gl.TEXTURE0);
    return count;
  }
  function renderShadow({vp}={}){
    if(disposed||!count||!shadowProgram)return 0;
    const previous=gl.getParameter(gl.CURRENT_PROGRAM);gl.useProgram(shadowProgram);
    gl.uniformMatrix4fv(shadowUniform.vp,false,vp instanceof Float32Array?vp:new Float32Array(vp));
    gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,boneTexture);gl.uniform1i(shadowUniform.bones,4);
    gl.uniform1i(shadowUniform.albedo,6);
    for(const group of groups)if(group.count){
      gl.uniform1f(shadowUniform.useAtlas,group.texture?1:0);
      if(group.texture){gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,group.texture);}
      gl.bindVertexArray(group.vao);gl.drawElementsInstanced(gl.TRIANGLES,group.mesh.indices.length,gl.UNSIGNED_SHORT,0,group.count);
    }
    gl.bindVertexArray(null);gl.useProgram(previous);gl.activeTexture(gl.TEXTURE0);return count;
  }
  function attachment(id,name='muzzle'){
    const record=attachments.get(id);if(!record||name!=='muzzle')return null;
    const offset=record.row*BONE_FLOATS+ACTOR_WEAPON_BIND.bone*12;
    const world=p=>{
      const local=[0,1,2].map(r=>{const k=offset+r*4;return boneData[k]*p[0]+boneData[k+1]*p[1]+boneData[k+2]*p[2]+boneData[k+3];});
      const x=local[0]*record.width*record.scale,y=local[1]*record.scale,z=local[2]*record.scale;
      return [record.x+x*record.cos+z*record.sin,y+record.ground,record.z-x*record.sin+z*record.cos];
    };
    const position=world(ACTOR_WEAPON_BIND.muzzle),along=world(ACTOR_WEAPON_BIND.muzzle.map((v,i)=>v+ACTOR_WEAPON_BIND.forward[i]));
    const raw=along.map((v,i)=>v-position[i]),length=Math.hypot(...raw)||1,direction=raw.map(v=>v/length);
    return Object.freeze({position:Object.freeze(position),direction:Object.freeze(direction),forward:Object.freeze([...direction]),time:record.time,source:'retained-rifle-bone'});
  }
  function snapshot(){return {actorInstances:count,actorTriangles:triangles,actorNear:near,actorMid:mid,actorFar:far,
    actorUpdateP95Ms:Math.round(percentile(costs)*100)/100,actorVertexUploads:vertexUploads,
    actorVertexBytes:vertexBytes,actorInstanceBytes:instanceBytes,actorContactTriangles:contactCount*2,
    actorMotionStates:states.size,actorUpdates:updates,actorCandidates:candidates,actorFrustumCulled:frustumCulled,actorPipeline:'retained-weighted-skin',
    characterAssetState:characterState,characterAssetLooks:importedLooks?.length||0,characterAssetError:characterError,
    characterAtlasMiB:Math.round(atlasBytes/1048576*10)/10,characterLodMode:importedLooks?'projected-size':'distance'};}
  function reset(){states.clear();attachments.clear();lastTime=-1;lastTick=-1;lastVP=null;lastCameraX=Infinity;lastCameraZ=Infinity;for(const group of groups)group.count=0;count=0;triangles=0;}
  function loadAtlas(url){
    return new Promise((resolve,reject)=>{
      const picture=new Image();
      const abort=()=>{picture.onload=null;picture.onerror=null;reject(new Error('Character asset loading cancelled'));};
      assetAbort.signal.addEventListener('abort',abort,{once:true});
      picture.onerror=()=>{assetAbort.signal.removeEventListener('abort',abort);reject(new Error('Character atlas unavailable: '+url.pathname.split('/').at(-1)));};
      picture.onload=()=>{
        assetAbort.signal.removeEventListener('abort',abort);
        if(disposed){reject(new Error('Character asset loading cancelled'));return;}
        if(!picture.width||!picture.height||picture.width>4096||picture.height>4096){reject(new Error('Character atlas exceeds texture budget'));return;}
        const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,texture);
        // Converter UVs are OpenGL bottom-left. Flip exactly once at upload.
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
        try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,picture);}finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);}
        gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        resolve({texture,bytes:Math.ceil(picture.width*picture.height*4*4/3)});
      };
      picture.src=url.href;
    });
  }
  const ready=characterAssets?(async()=>{
    const assets=await loadCharacterAssets({signal:assetAbort.signal}),replacement=[],textures=[];
    try{
      let bytes=0;
      for(const look of assets.looks){
        const atlas=await loadAtlas(look.atlasUrl);textures.push(atlas.texture);bytes+=atlas.bytes;
        for(const lod of ['near','mid','far'])replacement.push(createGroup(look.meshes[lod],{lookId:look.id,texture:atlas.texture}));
      }
      const retainedWeapon=createGroup(buildActorWeaponMesh(),{weapon:true});replacement.push(retainedWeapon);
      if(disposed)throw new Error('Character asset loading cancelled');
      for(const group of groups)destroyGroup(group);
      groups.splice(0,groups.length,...replacement);atlasTextures.push(...textures);atlasBytes=bytes;
      importedLooks=assets.looks;weaponGroup=retainedWeapon;characterState='ready';
      gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);lastTime=-1;lastTick=-1;
      return true;
    }catch(error){for(const group of replacement)destroyGroup(group);for(const texture of textures)gl.deleteTexture(texture);throw error;}
  })().catch(error=>{
    if(!disposed){characterState='failed';characterError=String(error.message||error);console.warn('Retained character assets:',characterError);}
    return false;
  }):Promise.resolve(false);
  function dispose(){if(disposed)return;disposed=true;assetAbort.abort();reset();gl.deleteTexture(boneTexture);gl.deleteTexture(grainTexture);for(const texture of atlasTextures)gl.deleteTexture(texture);gl.deleteProgram(program);gl.deleteProgram(contactProgram);if(shadowProgram)gl.deleteProgram(shadowProgram);gl.deleteBuffer(contactQuad);gl.deleteBuffer(contactInstances);gl.deleteVertexArray(contactVao);for(const group of groups)destroyGroup(group);}
  return {update,render,renderShadow,attachment,snapshot,reset,dispose,ready};
}
