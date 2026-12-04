// Retained, alpha-tested vegetation. The simulation supplies an immutable layout.
// Each source mesh and material uploads once. Only visible instance rows change.
import {bindLightingUniforms, evaluateLighting, lightingShaderFunctions, lightingUniformNames} from './lighting.js';
import {frustumPlanes} from './world-visibility.js';

const LEVELS=['near','mid','far'];
const VERTEX_BYTES=16, HEADER_BYTES=40, INSTANCE_FLOATS=8;
const MANIFEST=new URL('./assets/vegetation/manifest.json',import.meta.url);
const LIMITS={
  hardware:{instances:225,triangles:69000,near:18,mid:78},
  software:{instances:144,triangles:29500,near:7,mid:45},
};
const DISTANCES={fern:[7,18,36],shrub:[8,23,47],tree:[18,42,103]};
const PAVED=new Set(['commercial','industrial','civic']);
const FOOTPRINT_FIELDS=[
  ['buildings',['x','y','w','h','kind']],
  ['districts',['x','y','w','h','kind']],
  ['barricades',['x','y']],
];
function samePlantingLayout(previous,next){
  if(previous===next)return true;
  if(!previous||previous.seed!==next.seed||previous.safeHouse?.x!==next.safeHouse?.x||previous.safeHouse?.y!==next.safeHouse?.y)return false;
  for(const [name,fields] of FOOTPRINT_FIELDS){
    const a=previous[name],b=next[name];
    if(a===b)continue;
    if(a?.length!==b?.length)return false;
    for(let i=0;i<(a?.length??0);i++)for(const field of fields)if(a[i][field]!==b[i][field])return false;
  }
  return true;
}

export function decodeVegetationMesh(buffer){
  if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<HEADER_BYTES)throw new Error('Invalid vegetation mesh header');
  const h=new DataView(buffer);
  if(h.getUint32(0,false)!==0x56475431||h.getUint32(12,true)!==VERTEX_BYTES)throw new Error('Invalid vegetation mesh header');
  const vertexCount=h.getUint32(4,true),count=h.getUint32(8,true);
  const offset=HEADER_BYTES+vertexCount*VERTEX_BYTES;
  if(!vertexCount||vertexCount>65535||!count||count%3||offset+count*2!==buffer.byteLength)throw new Error('Invalid vegetation mesh length');
  const minimum=new Float32Array(buffer,16,3),extent=new Float32Array(buffer,28,3);
  if(!minimum.every(Number.isFinite)||!extent.every(v=>Number.isFinite(v)&&v>0))throw new Error('Invalid vegetation bounds');
  const indices=new Uint16Array(buffer,offset,count);
  if(indices.some(v=>v>=vertexCount))throw new Error('Invalid vegetation index');
  return {vertexCount,triangles:count/3,minimum,extent,indices,vertices:new Uint8Array(buffer,HEADER_BYTES,vertexCount*VERTEX_BYTES)};
}

function cacheLaneClear(game,x,z,r){
  for(const cache of game.stagedSupplies||[]){
    const dx=x-cache.x,dz=z-cache.y,limit=1.25+r;
    if(dx*dx+dz*dz<limit*limit)return false;
  }
  return true;
}

export function isVegetationSiteClear(game,x,z,r=.3){
  if(!Number.isFinite(x+z+r)||r<0)return false;
  if(Math.abs(x)>59-r||Math.abs(z)>47-r)return false;
  if(Math.min(Math.abs(x-17),Math.abs(x+17),Math.abs(z+8),Math.abs(z-26))<4.77+r)return false;
  if(Math.abs(x)<=12.5+r&&Math.abs(z+.35)<=6.53+r)return false;
  const home=game.safeHouse||{x:0,y:0};
  if(Math.hypot(x-home.x,z-home.y)<7.8+r)return false;
  for(const b of game.buildings||[]){
    const dx=Math.abs(x-b.x),dz=z-b.y,halfW=b.w*.5,halfD=b.h*.5;
    if(dx<halfW+.55+r&&Math.abs(dz)<halfD+.55+r)return false;
    if(dz>0&&dz<halfD+1.4+r&&dx<halfW+.40+r)return false;
    if(dz>0&&dz<halfD+3.3+r&&dx<1.30+r)return false;
  }
  for(const b of game.barricades||[])if(Math.hypot(x-b.x,z-b.y)<2.3+r)return false;
  return cacheLaneClear(game,x,z,r);
}

function groundHeight(game,x,z){
  for(const d of game.districts||[]){
    if(PAVED.has(d.kind)&&Math.abs(x-d.x)<d.w*.5&&Math.abs(z-d.y)<d.h*.5)return .007;
  }
  return -.030;
}

export function generateVegetationSites(game={}){
  let state=((game.seed??1337)^0xd4a63f17)>>>0;
  const random=()=>{
    state=(state+0x6d2b79f5)>>>0;
    let t=Math.imul(state^(state>>>15),state|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
  const sites=[],trees=[],pockets=[];
  function plant(species,x,z,scale,clearance){
    if(!isVegetationSiteClear(game,x,z,clearance))return false;
    for(const p of sites){
      const minimum=species==='tree'&&p.species==='tree'?6.3+scale:species==='tree'||p.species==='tree'?.46:.22;
      if((p.x-x)**2+(p.z-z)**2<minimum*minimum)return false;
    }
    const yaw=random()*Math.PI*2;
    const site={species,x,z,y:groundHeight(game,x,z),yaw,scale,phase:random()*7,tone:.91+random()*.18,clearance};
    sites.push(site);
    if(species==='tree')trees.push(site);
    return true;
  }
  // A few wind-battered trees follow the outer lots, where there is room for
  // their broad crown. The two inner gaps frame the refuge from street level.
  for(const [cx,cz] of [[-7,11],[6,11],[-5,-20],[7,36],[-25,2],[26,3],[-51,-20],[51,7],[-52,37],[53,35]]){
    for(let i=0;i<11;i++){
      const x=cx+(random()-.5)*7,z=cz+(random()-.5)*6,scale=1.25+random()*.68;
      if(plant('tree',x,z,scale,1.0+scale*.60))break;
    }
  }
  for(let i=0;i<220&&trees.length<24;i++){
    const x=(random()-.5)*113,z=(random()-.5)*85;
    const scale=1.14+random()*.79;
    // Keep mature roots out of intact paved district slabs.
    if(groundHeight(game,x,z)>0)continue;
    plant('tree',x,z,scale,1+scale*.6);
  }
  for(const tree of trees)pockets.push([tree.x,tree.z,.8+random()*1.6]);
  for(const b of game.buildings||[]){
    if(b.kind==='safehouse')continue;
    const side=random()>.5?1:-1;
    pockets.push([b.x+side*(b.w*.5+1.4),b.y+(random()-.55)*b.h,1.15]);
    pockets.push([b.x+(random()-.5)*b.w,b.y-b.h*.5-1.1,.85]);
  }
  for(const [cx,cz,spread] of pockets){
    const n=4+Math.floor(random()*5);
    for(let i=0;i<n&&sites.length<336;i++){
      const a=random()*Math.PI*2,dist=Math.sqrt(random())*spread;
      const x=cx+Math.cos(a)*dist,z=cz+Math.sin(a)*dist;
      const t=random(),species=t<.38?'fern':t<.70?'fern-young':'shrub';
      const scale=species==='shrub'?1.0+random()*1.85:.85+random()*1.33;
      plant(species,x,z,scale,(species==='fern'?.35:species==='shrub'?.22:.19)*scale);
    }
  }
  return sites;
}

const VERTEX=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
layout(location=3) in float aCapture;
layout(location=4) in float aFlex;
layout(location=5) in vec4 aSite;
layout(location=6) in vec4 aWind;
uniform mat4 uVP;
uniform vec3 uMinimum,uExtent,uEye,uViewDirection;
uniform float uTime,uHeight,uWetness,uDirectional;
out vec2 vUV;
out vec3 vWorld,vNormal;
flat out vec2 vYaw;
flat out float vCapture,vTone,vDirectionWeight;
vec3 rotated(vec3 v){return vec3(aWind.x*v.x-aWind.y*v.z,v.y,aWind.y*v.x+aWind.x*v.z);}
void main(){
  vec3 local=uMinimum+aPosition*uExtent;
  vec3 p=rotated(local)*aSite.w+aSite.xyz;
  float wave=sin(uTime*1.05+aWind.z+dot(aSite.xz,vec2(.23,.115)));
  float second=sin(uTime*2.13+aWind.z*1.61+local.x*1.2+local.z*.32);
  p.xz+=vec2(.87,.49)*aFlex*(wave+.24*second)*min(.10,uHeight*.082)*aSite.w*(.62+.38*uWetness);
  vUV=aUV;vWorld=p;vNormal=rotated(aNormal);vYaw=aWind.xy;vCapture=aCapture;vTone=aWind.w;
  vec3 center=aSite.xyz+vec3(0.,uHeight*aSite.w*.53,0.);
  vec3 V=uDirectional>.5?uViewDirection:normalize(uEye-center);
  vDirectionWeight=dot(V,vNormal);
  gl_Position=uVP*vec4(p,1.);
  if(aCapture>.5&&vDirectionWeight<.30)gl_Position=vec4(2.,2.,2.,1.);
}`;
// Reveal additional captured views gradually as the camera or sun turns.
// Stable atlas-texel coverage keeps cutout edges independent of frame number.
const COVERAGE=`bool covered(float alpha){
  if(vCapture<.5)return alpha>=.36;
  if(alpha<mix(.42,.31,smoothstep(.3,.78,vDirectionWeight)))return false;
  if(vDirectionWeight>=.55)return true;
  ivec2 q=ivec2(vUV*vec2(textureSize(uColor,0)))&ivec2(3);
  int a=(q.x&1)*2+((q.x^q.y)&1),b=((q.x>>1)&1)*2+(((q.x^q.y)>>1)&1);
  return smoothstep(.30,.55,vDirectionWeight)>(float(a*4+b)+.5)/16.;
}`;
const FRAG=`#version 300 es
precision highp float;
in vec2 vUV;
in vec3 vWorld,vNormal;
flat in vec2 vYaw;
flat in float vCapture,vTone,vDirectionWeight;
uniform sampler2D uColor,uSurface,uShadowMap;
uniform vec3 uLight,uEye,uFogColor;
uniform float uFog,uNight,uWetness,uUseShadows;
uniform mat4 uShadowVP;
out vec4 outColor;
${COVERAGE}
${lightingShaderFunctions.join('\n')}
vec3 octNormal(vec2 xy){
  vec2 f=xy*2.-1.;vec3 n=vec3(f,1.-abs(f.x)-abs(f.y));
  if(n.z<0.)n.xy=(1.-abs(n.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),n.xy));
  n=normalize(n);return vec3(vYaw.x*n.x-vYaw.y*n.z,n.y,vYaw.y*n.x+vYaw.x*n.z);
}
vec3 surfaceNormal(vec2 xy){
  vec3 n=normalize(vNormal);
  vec3 dx=dFdx(vWorld),dy=dFdy(vWorld);vec2 u=dFdx(vUV),v=dFdy(vUV);
  float det=u.x*v.y-v.x*u.y;
  if(abs(det)<1e-10)return n;
  vec3 t=normalize((dx*v.y-dy*u.y)*sign(det)),b=normalize((-dx*v.x+dy*u.x)*sign(det));
  vec2 detail=(xy*2.-1.)*.62;
  return normalize(n*sqrt(max(.02,1.-dot(detail,detail)))+t*detail.x+b*detail.y);
}
float visibility(vec3 n){
  if(uUseShadows<.5)return 1.;
  vec4 p=uShadowVP*vec4(vWorld,1.);
  vec3 q=p.xyz/p.w*.5+.5;
  if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 1.;
  float bias=.0012+.0017*(1.-max(0.,dot(n,uLight)));
  return q.z-bias>texture(uShadowMap,q.xy).r?.37:1.;
}
void main(){
  vec4 base=texture(uColor,vUV);
  if(!covered(base.a))discard;
  vec4 surface=texture(uSurface,vUV);
  vec3 N=vCapture>.5?octNormal(surface.rg):surfaceNormal(surface.rg);
  vec3 V=normalize(uEye-vWorld);
  if(dot(N,V)<0.)N=-N;
  vec3 albedo=decodeAlbedo(base.rgb)*vTone;
  float shadow=visibility(N),sky=clamp(N.y*.5+.5,0.,1.);
  vec3 fill=mix(uAmbientGround,uAmbientSky,sky);
  vec3 rgb=shadeDiffuse(albedo,N,vWorld,shadow)-albedo*fill*(1.-surface.b)*.54;
  float leaf=smoothstep(-.018,.09,base.g-base.r);
  float backlight=leaf*max(0.,dot(-N,uLight))*.22*shadow*cloudTransmission(vWorld,uLight);
  rgb+=albedo*uSunColor*backlight;
  float spec=pow(max(0.,dot(N,normalize(V+uLight))),mix(29.,11.,surface.a));
  rgb+=uSunColor*spec*(.011+.028*uWetness)*(1.25-.55*surface.a)*shadow;
  rgb=mix(rgb,uFogColor,atmosphericHaze(uEye-vWorld));
  outColor=vec4(encodeDisplay(toneMapLighting(rgb)),1.);
}`;
const SHADOW=`#version 300 es
precision highp float;
in vec2 vUV;
flat in float vCapture,vDirectionWeight;
uniform sampler2D uColor;
${COVERAGE}
void main(){
  if(!covered(texture(uColor,vUV).a))discard;
}`;

function program(gl,fragment){
  const shaders=[],result=gl.createProgram();
  try{
    for(const [type,source] of [[gl.VERTEX_SHADER,VERTEX],[gl.FRAGMENT_SHADER,fragment]]){
      const s=gl.createShader(type);shaders.push(s);
      gl.shaderSource(s,source);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'Vegetation shader failed');
      gl.attachShader(result,s);
    }
    gl.linkProgram(result);
    if(!gl.getProgramParameter(result,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(result)||'Vegetation link failed');
    const uniform={};
    for(const name of [...lightingUniformNames,'uVP','uMinimum','uExtent','uEye','uHeight','uTime','uColor','uSurface','uUseShadows','uShadowVP','uShadowMap','uViewDirection','uDirectional']){
      uniform[name]=gl.getUniformLocation(result,name);
    }
    return {result,uniform};
  }catch(error){gl.deleteProgram(result);throw error;}
  finally{for(const s of shaders)gl.deleteShader(s);}
}

async function loadImage(url,signal,fetcher){
  const response=await fetcher(url,{signal});
  if(!response.ok)throw Error('Vegetation texture '+response.status);
  const blob=await response.blob();
  if(typeof createImageBitmap==='function'){
    return createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none',imageOrientation:'none'});
  }
  const path=URL.createObjectURL(blob);
  try{const img=new Image();img.src=path;await img.decode();return img;}
  finally{URL.revokeObjectURL(path);}
}

function bytesWithMips(width,height){
  let sum=0;
  for(;;){
    sum+=width*height*4;
    if(width===1&&height===1)return sum;
    width=Math.max(1,Math.floor(width/2));height=Math.max(1,Math.floor(height/2));
  }
}

export function createVegetationPass(gl,{software=false,fetcher=globalThis.fetch,manifestUrl=MANIFEST,imageLoader=loadImage}={}){
  const limits=software?LIMITS.software:LIMITS.hardware;
  const controller=new AbortController(),groups=[],models=new Map(),atlases=new Map();
  const vaos=[],buffers=[],textures=[],programs=[];
  const info={state:'loading',error:null,sites:0,visible:0,near:0,mid:0,far:0,triangles:0,drawCalls:0,shadowDrawCalls:0,
    staticMeshBytes:0,textureBytes:0,instanceBytes:0,meshUploads:0,instanceUploads:0};
  let main=null,depth=null,sites=[],ordered=[],frameGame=null,cacheKey='',time=0;
  let lastView=null;
  function release(){
    for(const v of vaos.splice(0))gl.deleteVertexArray(v);
    for(const b of buffers.splice(0))gl.deleteBuffer(b);
    for(const t of textures.splice(0))gl.deleteTexture(t);
    for(const p of programs.splice(0))gl.deleteProgram(p);
    groups.length=0;models.clear();atlases.clear();
  }
  const file=(name)=>{
    if(typeof name!=='string'||!/^[a-z0-9-]+\.(vgt|webp)$/.test(name))throw Error('Invalid vegetation asset path');
    return new URL(name,manifestUrl);
  };
  const fetchData=async(url,type)=>{
    const response=await fetcher(url,{signal:controller.signal});
    if(!response.ok)throw Error('Vegetation asset '+response.status);
    return response[type]();
  };
  const useTexture=(unit,texture)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture);};
  function uploadTexture(img){
    const t=gl.createTexture();textures.push(t);useTexture(0,t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);info.textureBytes+=bytesWithMips(img.width,img.height);
    return t;
  }
  function addGroup(model,level,mesh){
    const vao=gl.createVertexArray();vaos.push(vao);gl.bindVertexArray(vao);
    const makeBuffer=(target,data,usage)=>{
      const buf=gl.createBuffer();buffers.push(buf);
      gl.bindBuffer(target,buf);gl.bufferData(target,data,usage);
      return buf;
    };
    makeBuffer(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);makeBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
    function attr(i,n,type,norm,stride,offset,divisor=0){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,norm,stride,offset);gl.vertexAttribDivisor(i,divisor);
    }
    attr(0,3,gl.UNSIGNED_SHORT,true,16,0);attr(1,3,gl.BYTE,true,16,6);attr(2,2,gl.UNSIGNED_SHORT,true,16,10);
    attr(3,1,gl.UNSIGNED_BYTE,false,16,9);attr(4,1,gl.UNSIGNED_BYTE,true,16,14);
    const rows=new Float32Array(limits.instances*INSTANCE_FLOATS);
    const instances=makeBuffer(gl.ARRAY_BUFFER,rows.byteLength,gl.DYNAMIC_DRAW);
    attr(5,4,gl.FLOAT,false,32,0,1);attr(6,4,gl.FLOAT,false,32,16,1);
    const g={model,level,count:0,rows,instances,vao,indices:mesh.indices.length,t:mesh.triangles,min:mesh.minimum.slice(),ext:mesh.extent.slice()};
    info.staticMeshBytes+=mesh.vertices.byteLength+mesh.indices.byteLength;info.instanceBytes+=rows.byteLength;info.meshUploads++;
    groups.push(g);model.groups[level]=g;
  }
  const ready=(async()=>{
    const manifest=await fetchData(manifestUrl,'json');
    if(manifest.version!==1||!Array.isArray(manifest.models)||!Array.isArray(manifest.atlases))throw Error('Invalid vegetation manifest');
    // Fetch independent mesh/texture bytes concurrently. Every GPU mutation
    // below is synchronous, and decoded images close on success or disposal.
    const images=[];
    try{
      const jobs=[
        ...manifest.atlases.flatMap(atlas=>['color','surface'].map(async slot=>{
          const i=await imageLoader(file(atlas[slot]),controller.signal,fetcher);
          if(controller.signal.aborted){i.close?.();throw Error('Vegetation load cancelled');}
          images.push(i);
          if(i.width!==atlas.width||i.height!==atlas.height)throw Error('Vegetation image dimensions changed');
          return {atlas,slot,image:i};
        })),
        ...manifest.models.flatMap(model=>LEVELS.map(async level=>({model,level,mesh:decodeVegetationMesh(await fetchData(file(model.lods[level]),'arrayBuffer'))}))),
      ];
      const all=await Promise.allSettled(jobs);
      const failed=all.find(s=>s.status==='rejected');
      if(failed)throw failed.reason;
      if(controller.signal.aborted)return false;
      main=program(gl,FRAG);programs.push(main.result);depth=program(gl,SHADOW);programs.push(depth.result);
      for(const a of manifest.atlases)atlases.set(a.id,{});
      for(const m of manifest.models){
        if(!(m.kind in DISTANCES)||!atlases.has(m.atlas))throw Error('Unsupported vegetation species');
        models.set(m.id,{...m,groups:{},material:atlases.get(m.atlas)});
      }
      const pixelFlags=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_COLORSPACE_CONVERSION_WEBGL];
      const oldFlags=pixelFlags.map(f=>gl.getParameter(f));
      try{
        for(const {value:v} of all){
          if(v.atlas)atlases.get(v.atlas.id)[v.slot]=uploadTexture(v.image);
          else addGroup(models.get(v.model.id),v.level,v.mesh);
        }
      }finally{for(let i=0;i<pixelFlags.length;i++)gl.pixelStorei(pixelFlags[i],oldFlags[i]);}
      gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);useTexture(0,null);
      info.state='ready';return true;
    }finally{for(const i of images)i.close?.();}
  })().catch(error=>{
    controller.abort();release();
    if(info.state!=='disposed'){info.state='error';info.error=String(error?.message??error);}
    return false;
  });
  function inFrustum(planes,x,y,z,r){
    if(planes)for(const p of planes)if(p[0]*x+p[1]*y+p[2]*z+p[3]<-r)return false;
    return true;
  }
  function update(game,{vp,eye,time:seconds=game?.time?.elapsed??0}={}){
    if(!game||!eye||info.state!=='ready')return;
    time=Number.isFinite(seconds)?seconds:0;
    let changed=false;
    // Cache coordinates move independently of the immutable building layout.
    // Hide an existing pocket until the lane clears. Other plants remain fixed.
    const stage=game.stagedSupplies||[];
    const nextCaches=stage.length?stage.map(c=>c.x+','+c.y).join('|'):'';
    if(!samePlantingLayout(frameGame,game)){
      const staticGame={...game,stagedSupplies:[]};
      sites=generateVegetationSites(staticGame).map(p=>{
        const m=models.get(p.species);
        return {...p,model:m,cos:Math.cos(p.yaw),sin:Math.sin(p.yaw),center:p.y+.5*m.height*p.scale,
          bound:Math.hypot(m.radius,.5*m.height)*p.scale+.20,distance:0};
      });
      ordered=sites.slice();info.sites=sites.length;changed=true;
    }
    frameGame=game;
    if(nextCaches!==cacheKey){changed=true;cacheKey=nextCaches;}
    if(!changed&&lastView&&lastView[16]===eye[0]&&lastView[17]===eye[1]&&lastView[18]===eye[2]&&vp?.length===16){
      let same=true;for(let i=0;i<16;i++)if(lastView[i]!==vp[i]){same=false;break;}
      if(same)return;
    }
    if(!lastView)lastView=new Float64Array(19);
    if(vp?.length===16)lastView.set(vp,0);lastView.set(eye,16);
    const planes=frustumPlanes(vp);
    for(const p of ordered)p.distance=(p.x-eye[0])**2+(p.center-eye[1])**2+(p.z-eye[2])**2;
    ordered.sort((a,b)=>a.distance-b.distance);
    for(const g of groups)g.count=0;
    info.visible=info.near=info.mid=info.far=info.triangles=0;
    for(const p of ordered){
      const {model:m}=p,dist=DISTANCES[m.kind],d=p.distance;
      if(info.visible>=limits.instances)break;
      if(d>dist[2]*dist[2]||!inFrustum(planes,p.x,p.center,p.z,p.bound)||!cacheLaneClear(game,p.x,p.z,p.clearance))continue;
      let index=d<dist[0]**2&&info.near<limits.near?0:d<dist[1]**2&&info.mid<limits.mid?1:2;
      while(index<3&&info.triangles+m.groups[LEVELS[index]].t>limits.triangles)index++;
      if(index===3)continue;
      const level=LEVELS[index],g=m.groups[level],k=g.count*INSTANCE_FLOATS,r=g.rows;
      r[k]=p.x;r[k+1]=p.y;r[k+2]=p.z;r[k+3]=p.scale;r[k+4]=p.cos;r[k+5]=p.sin;r[k+6]=p.phase;r[k+7]=p.tone;
      g.count++;info.visible++;info[level]++;info.triangles+=g.t;
    }
    for(const g of groups){
      if(!g.count)continue;
      gl.bindBuffer(gl.ARRAY_BUFFER,g.instances);gl.bufferSubData(gl.ARRAY_BUFFER,0,g.rows,0,g.count*INSTANCE_FLOATS);
      info.instanceUploads++;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,null);
  }
  function draw({vp,eye,lighting=evaluateLighting(frameGame??{}),cloudTexture=null,shadowVP=null,shadowMap=null,useShadows=false},shadow){
    if(info.state!=='ready'||!vp)return;
    const previous=gl.getParameter(gl.CURRENT_PROGRAM);
    const {result,uniform:u}=shadow?depth:main;gl.useProgram(result);
    gl.uniformMatrix4fv(u.uVP,false,vp);gl.uniform3fv(u.uEye,eye??lastView?.subarray(16)??[0,0,0]);
    gl.uniform1f(u.uTime,time);gl.uniform1f(u.uDirectional,shadow?1:0);gl.uniform3fv(u.uViewDirection,lighting.lightDirection);
    gl.uniform1f(u.uWetness,lighting.wetness);
    gl.uniform1i(u.uColor,0);
    if(!shadow){
      bindLightingUniforms(gl,u,lighting,{cloudTexture,textureUnit:3});
      gl.uniform1i(u.uSurface,1);
      const shadows=Boolean(useShadows&&shadowVP&&shadowMap);
      gl.uniform1f(u.uUseShadows,shadows?1:0);
      if(shadows){useTexture(2,shadowMap);gl.uniform1i(u.uShadowMap,2);gl.uniformMatrix4fv(u.uShadowVP,false,shadowVP);}
    }
    let lastMaterial=null,draws=0;
    // Rasterized cutouts supply coverage on both sides of the source fern
    // leaves. The capture cards select appropriate source views in the shader.
    const culled=gl.isEnabled(gl.CULL_FACE);if(culled)gl.disable(gl.CULL_FACE);
    for(const g of groups){
      if(!g.count)continue;
      if(g.model.material!==lastMaterial){
        lastMaterial=g.model.material;useTexture(0,lastMaterial.color);
        if(!shadow)useTexture(1,lastMaterial.surface);
      }
      gl.uniform3fv(u.uMinimum,g.min);gl.uniform3fv(u.uExtent,g.ext);gl.uniform1f(u.uHeight,g.model.height);
      gl.bindVertexArray(g.vao);gl.drawElementsInstanced(gl.TRIANGLES,g.indices,gl.UNSIGNED_SHORT,0,g.count);draws++;
    }
    if(culled)gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(null);gl.useProgram(previous);gl.activeTexture(gl.TEXTURE0);
    if(shadow)info.shadowDrawCalls=draws;else info.drawCalls=draws;
  }
  function dispose(){
    if(info.state==='disposed')return;
    info.state='disposed';controller.abort();release();sites=[];ordered=[];lastView=null;frameGame=null;
  }
  return {ready,update,render:(o={})=>draw(o,false),renderShadow:(o={})=>draw(o,true),snapshot:()=>({...info}),dispose};
}
