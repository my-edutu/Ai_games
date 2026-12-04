// Real WebGL2 perspective scene. The fixed-step game simulation remains authoritative.
import { createGame, stepGame, selectCameraEvent, applyEvidenceScenario, isEvidenceScenario, buildAudioPlan, validateWorld } from '../dist/index.js';
import { decorateBuilding, decorateWorld, decorateSafehouseCourtyard } from './scene-art.js';
import { buildGroundedEnvironment } from './grounded-scene.js';
import { drawBarricade } from './barricade-art.js';
import { worksYardCameraVolumes } from './environment-interiors.js';
import { createSkyPass } from './sky-pass.js';
import { evaluateLighting, lightingShaderFunctions, lightingUniformNames, bindLightingUniforms } from './lighting.js';
import { drawTacticalMap } from './tactical-map.js';
import { decorateActor } from './actor-art.js';
import { decorateSetpieces } from './world-setpieces.js';
import { clearCamera, anchorMobileAction, desktopDirectorActionRange, createSceneCamera } from './camera-rig.js';
import { decorateTacticalWorld } from './world-overlays.js';
import { drawEnvironmentVfx } from './environment-vfx.js';
import { decorateInterior } from './interior-art.js';
import { actionPose } from './animation-pose.js';
import { PackedVertices } from './packed-geometry.js';
import { loadCc0Models,drawCc0Model } from './cc0-models.js';
import { createSpatialFoley } from './audio-foley.js';
import { createSunShadows } from './shadow-pass.js';
import { createRetainedActors } from './retained-actors.js';
import { createVegetationPass } from './vegetation-pass.js';
import { createStoryDirector } from './story-director.js';
import { frustumPlanes, visibleWorldChunk, completeWorldChunks } from './world-visibility.js';
import { availableShelterStock, drawSupplyPile } from './supply-presentation.js';
import { recoveryCandidates } from './recovery-state.js';
import { drawCharacterRig } from './character-rig.js';
import { createPoseMixer } from './animation-mixer.js';
import { materialFunctions } from './material-functions.js';
import { createSurfaceMaterials, surfaceShaderFunctions } from './surface-materials.js';
import { createGpuFrameTimer } from './gpu-frame-timer.js';
import { createAdaptiveResolution } from './adaptive-resolution.js';
import { lowSpecFragmentSource, selectMaterialShaderPath } from './low-spec-shader.js';

const canvas = document.getElementById('scene');
const hud = document.getElementById('hud');
const verdict = document.getElementById('verdict');
const fallback = document.getElementById('fallback');
const squadPanel=document.getElementById('squadPanel');
const squadCards=document.getElementById('squadCards');
const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
if (!gl) {
  fallback.hidden = false;
  verdict.textContent = 'WebGL2 unavailable — use the original 2.5D viewer.';
  throw new Error('WebGL2 required for the 3D Gauntlet scene');
}
const params = new URLSearchParams(location.search);
const scenario = params.get('scenario');
const frozen = params.get('freeze') === '1';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cc0Requested=params.get('models')==='cc0',cc0Status={state:cc0Requested?'loading':'off',data:null};
if(cc0Requested)loadCc0Models().then(models=>{
  cc0Status.data=models;
  cc0Status.state=Object.keys(models).length?'ready':'fallback';
}).catch(()=>{cc0Status.state='fallback';});
let seed = Number(params.get('seed') || 2026) >>> 0 || 2026;
let game = createGame({ seed, zombieCount: params.get('crowd') === 'dense' ? 260 : 180 });
if (isEvidenceScenario(scenario)) { game = applyEvidenceScenario(game, scenario); if (!frozen) delete game.evidenceScenario; }
// Exact deterministic replay for camera/asset review; never used in normal play.
if(frozen&&params.has('inspectTick')){
  const inspectTick=Math.max(0,Math.min(36000,Math.floor(Number(params.get('inspectTick'))||0)));
  for(let i=0;i<inspectTick;i++)game=stepGame(game,1/30);
}
if(frozen&&['rain','storm'].includes(params.get('weather'))){
  game={...game,weather:{kind:params.get('weather'),intensity:.86}};
}
const recoveryKey='edutu-zombie-gauntlet-recovery-v4';
let resumeStatus='NEW RUN';
if(!scenario&&!frozen&&params.get('fresh')!=='1'){
  try{
    const candidates=recoveryCandidates([sessionStorage.getItem(recoveryKey),
      localStorage.getItem(recoveryKey),localStorage.getItem(recoveryKey+'-backup')]);
    for(const saved of candidates){
      const g=saved.game;
      try{if(
        g?.version===4&&['running','overrun','evacuated'].includes(g.status)&&
        Number.isSafeInteger(g.tick)&&g.tick>=0&&Number.isSafeInteger(g.rng)&&
        Number.isFinite(g.time?.elapsed)&&g.time.elapsed>=0&&
        Object.values(g.resources||{}).every(Number.isFinite)&&
        Array.isArray(g.waves)&&Array.isArray(g.stagedSupplies)&&g.migration&&Number.isFinite(g.migration.remaining)&&g.session&&Number.isSafeInteger(g.session.run)&&Array.isArray(g.session.history)&&g.session.history.length<=30&&
        Array.isArray(g.survivors)&&g.survivors.length<=80&&
        Array.isArray(g.zombies)&&g.zombies.length<=900&&
        validateWorld(g).every(issue=>issue.severity!=='error')){
          game=g;seed=g.seed;resumeStatus='WORLD RESTORED';break;
      }}catch{ /* A partially written record must not hide the previous valid world. */ }
    }
  }catch(e){console.warn('Ignoring invalid zombie recovery snapshot',String(e));}
}
let last = performance.now(), accumulator = 0, elapsed = 0, paused = frozen, hudShown = true, cinematic = params.get('cinema')==='1';
hud.dataset.cinema=String(cinematic);
if(params.get('hud')==='0'){hudShown=false;hud.hidden=true;}
let observedChapter=game.session.run;
let lastSnapshotAt=performance.now();
function persistGame(){
  if(scenario||frozen)return;
  try{
    const body=JSON.stringify({schema:3,savedAt:Date.now(),game});
    if(body.length<=2000000){
      sessionStorage.setItem(recoveryKey,body);
      const previous=localStorage.getItem(recoveryKey);
      if(previous&&previous.length<=2000000)localStorage.setItem(recoveryKey+'-backup',previous);
      localStorage.setItem(recoveryKey,body);
    }
  }catch(e){console.warn('Zombie recovery snapshot failed',String(e));}
}
window.addEventListener('pagehide',persistGame);
let recoveryReloads=0;
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();persistGame();
  try{
    const old=JSON.parse(sessionStorage.getItem('edutu-zombie-context-loss')||'{}');
    recoveryReloads=Date.now()-old.at<60000?(old.reloads||0)+1:1;
    sessionStorage.setItem('edutu-zombie-context-loss',JSON.stringify({at:Date.now(),reloads:recoveryReloads}));
  }catch{recoveryReloads=1;}
  if(recoveryReloads<=2)setTimeout(()=>location.reload(),500);
  else{
    fallback.hidden=false;
    fallback.innerHTML='<p>3D device lost repeatedly.</p><a href="./index.html">Open the original 2.5D experience</a>';
  }
});
const storyDirector=createStoryDirector();
const sceneCamera=createSceneCamera();
let orbit = 0.67, range = 9, dragging = false, priorX = 0, cameraX = 0, cameraZ = 0, cameraFocusX = game.survivors.find(s=>s.alive)?.x||0, cameraFocusZ = game.survivors.find(s=>s.alive)?.y||0;
let cameraMode = ['hero','overview'].includes(params.get('view'))?params.get('view'):'director', heroIndex=0, director = undefined, fpsSmooth = 30, lastStats = 0, buffersRebuilt = 0, lastGeometryStamp = '';
let directedRange = 8.8, directorRangeTarget = 8.8, cameraEyeDistance = 0, cameraSubjectId=null;
const poseMixer=createPoseMixer({responseSeconds:.14,maxActors:800});
const frameCpuMs=[],frameWallMs=[],meshBuildMs=[],simulationMs=[];
let visibleWallSeconds=0, observedSimulationSeconds=0, slowFrames=0;
let qualityScale=1;
let dynamicBuildAt=0,lastDynamicTick=-1,lastDynamicFocusX=Infinity,lastDynamicFocusZ=Infinity,dynamicMeshRebuilds=0,lastDynamicCompactSignals=null;
const percentile=(values,p=.95)=>{
  if(!values.length)return 0;
  const sorted=[...values].sort((a,b)=>a-b);
  return sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))];
};
const fixed = 1 / 30, maxVisibleZombies = 260;

let audioContext, drone, wind, droneGain, windGain, audioEventsSeen = 0, spatialFoley=null;
function enableAudio() {
  if (audioContext) { audioContext.resume(); return; }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) { document.getElementById('sound').textContent = 'AUDIO UNAVAILABLE'; return; }
  audioContext = new AudioCtor();
  const master = audioContext.createGain();master.gain.value = 0.23;master.connect(audioContext.destination);
  drone = audioContext.createOscillator();drone.type='triangle';drone.frequency.value=55;
  wind = audioContext.createOscillator();wind.type='sine';wind.frequency.value=35;
  droneGain=audioContext.createGain();windGain=audioContext.createGain();
  droneGain.gain.value=0.018;windGain.gain.value=0.008;
  drone.connect(droneGain);wind.connect(windGain);droneGain.connect(master);windGain.connect(master);
  drone.start();wind.start();spatialFoley=createSpatialFoley(audioContext,master);audioContext.resume();
  document.getElementById('sound').textContent='◖ SOUND ACTIVE';
  document.getElementById('sound').setAttribute('aria-pressed','true');
}
function audioCue(freq,duration,volume,type='triangle') {
  if(!audioContext || audioContext.state!=='running')return;
  const oscillator=audioContext.createOscillator(),gain=audioContext.createGain(),at=audioContext.currentTime;
  oscillator.type=type;oscillator.frequency.setValueAtTime(freq,at);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(34,freq*.63),at+duration);
  gain.gain.setValueAtTime(volume,at);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
  oscillator.connect(gain);gain.connect(audioContext.destination);
  oscillator.start(at);oscillator.stop(at+duration+.01);
}
function updateAudio() {
  if(!audioContext || audioContext.state!=='running')return;
  const plan=buildAudioPlan(game),at=audioContext.currentTime;
  const frequency={exploration:56,scavenging:61,tension:69,horde:43,combat:79,defense:52,critical:38,relief:89,defeat:33};
  drone.frequency.setTargetAtTime(frequency[plan.music]||56,at,.36);
  droneGain.gain.setTargetAtTime(.01+plan.intensity*.045,at,.4);
  wind.frequency.setTargetAtTime(game.time.phase==='night'?27:38,at,.7);
  windGain.gain.setTargetAtTime(plan.ambience.includes('rain')?.025:.008,at,.6);
  spatialFoley?.update(game.weather.kind,game.weather.intensity);
  for(const e of game.events.slice(-12)){
    if(e.id<=audioEventsSeen)continue;
    spatialFoley?.play(e,cameraFocusX,cameraFocusZ);
    if(e.type==='shot')audioCue(160,.08,.025,'square');
    else if(e.type==='barricade-hit')audioCue(67,.18,.018,'sawtooth');
    else if(e.type==='rescue'||e.type==='safehouse-upgrade')audioCue(420,.36,.018);
    audioEventsSeen=Math.max(audioEventsSeen,e.id);
  }
}

const palette = {
  grass: '#435749', road: '#313f42', shoulder: '#70746a', mark: '#dbc394',
  cement: '#aaa494', metal: '#84968c', rust: '#9e6651', yellow: '#ffc56c',
  glass: '#81b6b9', glow: '#ffcf78', infected: '#899c79'
};
const rgbCache = new Map();
function rgb(hex) {
  if (!rgbCache.has(hex)) {
    const h = hex.replace('#','');
    rgbCache.set(hex, [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]);
  }
  return rgbCache.get(hex);
}
function tint(hex, f) { const c=rgb(hex);return c.map(v=>Math.max(0,Math.min(1,v*f))); }
function vsub(a,b){return[a[0]-b[0],a[1]-b[1],a[2]-b[2]];}
function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function norm(a){const l=Math.hypot(...a)||1;return a.map(v=>v/l);}
function perspective(fovy,aspect,near,far){const f=1/Math.tan(fovy/2);return[f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0];}
function lookAt(eye,target){const forward=norm(vsub(target,eye)),right=norm(cross(forward,[0,1,0])),up=cross(right,forward);return[right[0],up[0],-forward[0],0,right[1],up[1],-forward[1],0,right[2],up[2],-forward[2],0,-dot(right,eye),-dot(up,eye),dot(forward,eye),1];}
function multiply(a,b){const o=new Array(16);for(let col=0;col<4;col++)for(let row=0;row<4;row++){let t=0;for(let k=0;k<4;k++)t+=a[k*4+row]*b[col*4+k];o[col*4+row]=t;}return o;}
function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;}
const hardwareInfo=gl.getExtension('WEBGL_debug_renderer_info');
const rendererLabel=String(hardwareInfo?gl.getParameter(hardwareInfo.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)||'');
const shaderPath=selectMaterialShaderPath(rendererLabel);
const isSoftwareGPU=shaderPath==='low-spec';
const vs = [
  '#version 300 es',
  'precision highp float;',
  'layout(location=0) in vec3 aPosition;',
  'layout(location=1) in vec3 aNormal;',
  'layout(location=2) in vec3 aColor;',
  'uniform mat4 uVP;',
  'out vec3 vColor; out vec3 vNormal; out vec3 vPosition; flat out float vSurface;',
  'void main(){vSurface=floor(aColor.r*.5);vColor=vec3(aColor.r-vSurface*2.0,aColor.gb);vNormal=aNormal;vPosition=aPosition;gl_Position=uVP*vec4(aPosition,1.0);}'
].join('\n');
const fs = isSoftwareGPU ? lowSpecFragmentSource : [
  '#version 300 es',
  'precision highp float;',
  'in vec3 vColor; in vec3 vNormal; in vec3 vPosition; flat in float vSurface;',
  'uniform vec3 uEye; uniform vec3 uFogColor; uniform float uFog; uniform vec3 uLight; uniform float uNight; uniform float uWeatherFlash; uniform float uWetness; uniform mat4 uShadowVP; uniform sampler2D uShadowMap; uniform float uUseShadows;',
  'out vec4 fragColor;',
  ...materialFunctions,
  ...surfaceShaderFunctions,
  ...lightingShaderFunctions,
  'uniform float uMaterialQuality;',
  'void main(){vec3 N=surfaceNormal(vColor,vPosition,normalize(vNormal));vec3 L=normalize(uLight);',
  'vec4 scanned=surfaceSample(vColor,vPosition,N);vec3 baseColor=decodeAlbedo(scanned.rgb);',
  'float lambert=max(dot(N,L),0.0);float shadow=0.0;',
  'if(uUseShadows>0.5){',
  'vec4 sh=uShadowVP*vec4(vPosition,1.0);vec3 p=sh.xyz/max(0.0001,sh.w)*.5+.5;',
  'if(p.x>0.0&&p.x<1.0&&p.y>0.0&&p.y<1.0&&p.z>0.0&&p.z<1.0){',
  'float bias=max(.0012,.004*(1.0-lambert));vec2 texel=1.0/vec2(textureSize(uShadowMap,0));',
  'for(int x=0;x<2;x++)for(int y=0;y<2;y++){',
  'vec2 offset=(vec2(float(x),float(y))-.5)*texel*2.0;',
  'shadow+=p.z-bias>texture(uShadowMap,p.xy+offset).r?1.0:0.0;',
  '}shadow*=.25;}}',
  'float sunExposure=1.0-shadow*.92;',
  'vec3 color=shadeDiffuse(baseColor,N,vPosition,sunExposure);',
  'vec3 V=normalize(uEye-vPosition);',
  'float rough=mix(materialRoughness(scanned.rgb,vPosition,N,uWetness),scanned.a,.72);',
  'color+=uSunColor*materialSpecular(baseColor,N,L,V,rough,sunExposure)*cloudTransmission(vPosition,L);',
  'color+=baseColor*vec3(.42,.49,.58)*uWeatherFlash*.40;',
  'color=mix(color,uFogColor,atmosphericHaze(uEye-vPosition));',
  'fragColor=vec4(encodeDisplay(toneMapLighting(color)),1.0);}'
].join('\n');
const program = gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);
if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
const uniforms = Object.fromEntries([...new Set(['uVP','uEye','uWeatherFlash','uShadowVP','uShadowMap','uUseShadows','uMaterialQuality',...lightingUniformNames])].map(k=>[k,gl.getUniformLocation(program,k)]));
const profileStage=params.get('profile')||'all';
const surfaceMaterials=createSurfaceMaterials(gl,program,{enabled:profileStage!=='flat'});
const drawSky=createSkyPass(gl);
function buffer(){const vao=gl.createVertexArray(),vbo=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);const stride=9*4;for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,stride,i*12);}gl.bindVertexArray(null);return{vao,vbo,count:0};}
const staticMesh=buffer(),movingMesh=buffer();
const actors=createRetainedActors(gl,{maxActors:800,software:isSoftwareGPU});
const vegetation=createVegetationPass(gl,{software:isSoftwareGPU});
const vegetationStats=()=>Object.fromEntries(Object.entries(vegetation.snapshot()).map(([key,value])=>['vegetation'+key[0].toUpperCase()+key.slice(1),value]));
let sceneReady=false;
const worldLoading=document.getElementById('worldLoading');
document.getElementById('reloadWorld')?.addEventListener('click',()=>location.reload());
const gpuFrameTimer=createGpuFrameTimer(gl);
const adaptiveResolution=createAdaptiveResolution({minScale:.70});
const explicitlyShadows=['shadows','cinematic'].includes(params.get('lighting'))||
  params.get('quality')==='cinematic';
const cinematicShadows=explicitlyShadows||(!isSoftwareGPU&&
  params.get('lighting')!=='off'&&params.get('quality')!=='low'&&
  (gl.getParameter(gl.MAX_TEXTURE_SIZE)||0)>=4096);
const sunShadows=cinematicShadows?createSunShadows(gl,{resolution:isSoftwareGPU?640:1024}):null;
let lastShadowMatrix=null,lastShadowStamp=-1,lastShadowX=Infinity,lastShadowZ=Infinity;
function upload(bufferObj,values){
  // Avoid a full array-of-doubles → Float32Array conversion on every animated frame.
  const array=values instanceof PackedVertices?values.view():values;
  gl.bindBuffer(gl.ARRAY_BUFFER,bufferObj.vbo);
  gl.bufferData(gl.ARRAY_BUFFER,array,gl.DYNAMIC_DRAW);
  bufferObj.count=array.length/9;
}
function Mesh(){this.vertices=new PackedVertices();this.chunks=[];}
Mesh.prototype.section=function(id,bounds,draw){const start=this.vertices.length/9;draw();this.chunks.push({id,bounds,start,count:this.vertices.length/9-start});};
Mesh.prototype.tri=function(a,b,c,n,col){this.vertices.triangle(a,b,c,n,col);};
Mesh.prototype.quad=function(a,b,c,d,n,col){this.tri(a,b,c,n,col);this.tri(a,c,d,n,col);};
Mesh.prototype.box=function(x,y,z,w,h,d,color,yaw=0){
  if(w<=0||h<=0||d<=0)return;
  const col=typeof color==='string'?rgb(color):color,co=Math.cos(yaw),si=Math.sin(yaw);
  const corners=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]
    .map(p=>{const dx=p[0]*w*.5,dz=p[2]*d*.5;return[x+dx*co+dz*si,y+p[1]*h*.5,z-dx*si+dz*co];});
  const faces=[[0,4,5,1,[0,-1,0]],[3,2,6,7,[0,1,0]],[4,7,6,5,[0,0,1]],[1,5,6,2,[1,0,0]],[0,1,2,3,[0,0,-1]],[0,3,7,4,[-1,0,0]]];
  for(const face of faces){const n=face[4],normal=[n[0]*co+n[2]*si,n[1],-n[0]*si+n[2]*co];this.quad(corners[face[0]],corners[face[1]],corners[face[2]],corners[face[3]],normal,col);}
};
Mesh.prototype.contactShadow=function(x,z,rx,rz,color='#344540',height=.115){
  const c=typeof color==='string'?rgb(color):color;
  const center=[x,height,z],segments=12;
  for(let i=0;i<segments;i++){
    const t=i*Math.PI*2/segments,t2=(i+1)*Math.PI*2/segments;
    this.tri(center,[x+rx*Math.cos(t),height,z+rz*Math.sin(t)],[x+rx*Math.cos(t2),height,z+rz*Math.sin(t2)],[0,1,0],c);
  }
};
Mesh.prototype.cylinder=function(x,y,z,r,h,color,n=8){const c=typeof color==='string'?rgb(color):color;for(let i=0;i<n;i++){const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),p=[x+r*ca,y-h*.5,z+r*sa],q=[x+r*cb,y-h*.5,z+r*sb],t=[x+r*ca,y+h*.5,z+r*sa],u=[x+r*cb,y+h*.5,z+r*sb];this.quad(p,q,u,t,norm([ca+cb,0,sa+sb]),c);this.tri([x,y+h*.5,z],t,u,[0,1,0],c);this.tri([x,y-h*.5,z],q,p,[0,-1,0],c);}};
Mesh.prototype.ball=function(x,y,z,r,color){const c=typeof color==='string'?rgb(color):color,lat=5,lon=8;for(let i=0;i<lat;i++)for(let j=0;j<lon;j++){const p=i*Math.PI/lat,p2=(i+1)*Math.PI/lat,a=j*2*Math.PI/lon,a2=(j+1)*2*Math.PI/lon,point=(phi,theta)=>[x+r*Math.sin(phi)*Math.cos(theta),y+r*Math.cos(phi),z+r*Math.sin(phi)*Math.sin(theta)];const A=point(p,a),B=point(p2,a),C=point(p2,a2),D=point(p,a2);this.tri(A,B,C,norm(vsub(A,[x,y,z])),c);this.tri(A,C,D,norm(vsub(D,[x,y,z])),c);}};
// Ellipsoid softens hero silhouettes without external assets or skinned mesh dependencies.
Mesh.prototype.ellipsoid=function(x,y,z,rx,ry,rz,color,lat=8,lon=12){
  if(rx<=0||ry<=0||rz<=0)return;
  const col=typeof color==='string'?rgb(color):color;
  const sample=(phi,theta)=>[
    x+rx*Math.sin(phi)*Math.cos(theta),
    y+ry*Math.cos(phi),
    z+rz*Math.sin(phi)*Math.sin(theta)
  ];
  const normal=(p)=>norm([(p[0]-x)/rx**2,(p[1]-y)/ry**2,(p[2]-z)/rz**2]);
  for(let i=0;i<lat;i++)for(let j=0;j<lon;j++){
    const a=i*Math.PI/lat,b=(i+1)*Math.PI/lat,u=j*2*Math.PI/lon,v=(j+1)*2*Math.PI/lon;
    const A=sample(a,u),B=sample(b,u),C=sample(b,v),D=sample(a,v);
    this.tri(A,B,C,normal(A),col);this.tri(A,C,D,normal(C),col);
  }
};
Mesh.prototype.bone=function(a,b,width,color){const midpoint=a.map((v,i)=>(v+b[i])/2);const delta=vsub(b,a),length=Math.hypot(...delta);if(length<.001)return;const vertical=Math.abs(delta[1])>0.03;const tangent=vertical?norm(cross(delta,[1,0,0])):[1,0,0],side=norm(cross(delta,tangent)),c=typeof color==='string'?rgb(color):color;const around=[];for(let i=0;i<6;i++){const t=i*Math.PI/3;around.push(tangent.map((v,j)=>v*Math.cos(t)*width+side[j]*Math.sin(t)*width));}for(let i=0;i<6;i++){const j=(i+1)%6,P=a.map((v,k)=>v+around[i][k]),Q=a.map((v,k)=>v+around[j][k]),R=b.map((v,k)=>v+around[j][k]),S=b.map((v,k)=>v+around[i][k]);this.quad(P,Q,R,S,norm(around[i]),c);}};
function buildingColor(b){return({residential:'#bd9c7e',commercial:'#a79d85',industrial:'#7f9491',medical:'#d3ccc1',civic:'#b7a58e',outskirts:'#b08e78'})[b.district]||'#9a9c87';}
function headquartersCutaway(){
  const activeCloseup=cameraMode==='hero'||(cameraMode==='director'&&directedRange<29)||
    (cameraMode==='manual'&&range<20);
  return activeCloseup&&Math.hypot(cameraFocusX-game.safeHouse.x,cameraFocusZ-game.safeHouse.y)<11;
}
function constructStatic(){
  const m=new Mesh();
  buildGroundedEnvironment(m,game,{headquartersCutaway:headquartersCutaway(),retainedVegetation:vegetation.snapshot().state==='ready'});
  return m;
}

function part(m,x,z,yaw,dx,dy,dz,w,h,d,color){const c=Math.cos(yaw),s=Math.sin(yaw);m.box(x+dx*c+dz*s,dy,z-dx*s+dz*c,w,h,d,color,yaw);}
function human(m,entity,infected,time){
  const body=infected?(entity.archetype==='brute'?1.34:entity.archetype==='runner'?.85:1):1;
  const x=entity.x,z=entity.y,yaw=entity.facing||0;
  // Simplified distant infected retain recognizable heads and threats without rebuilding 70+ triangles per limb.
  const distance=Math.hypot(x-cameraFocusX,z-cameraFocusZ);
  if(infected&&distance>(cameraMode==='hero'?15:percentile(meshBuildMs,.70)>45?9:13)){
    if(entity.health<=0)return;
    const c=entity.archetype==='brute'?'#747b5f':entity.archetype==='runner'?'#769279':'#87917c';
    m.box(x,1.14*body,z,.57*body,1.55*body,.43*body,c,yaw);
    m.ball(x,2.15*body,z,.24*body,'#9ba688');
    m.box(x-.19*body,.31*body,z,.15*body,.58*body,.15*body,'#465b4a',yaw);
    m.box(x+.19*body,.31*body,z,.15*body,.58*body,.15*body,'#435749',yaw);
    return;
  }
  const alive=infected?entity.health>0:entity.alive;
  if(!alive){
    // Actual articulated prone anatomy and environmental discoloration, not a flat death cube.
    const c=Math.cos(yaw),sn=Math.sin(yaw);
    const spot=(dx,y,dz)=>[x+(dx*c+dz*sn)*body,y*body,z+(-dx*sn+dz*c)*body];
    m.contactShadow(x,z,.72*body,.57*body,infected?'#6d4542':'#495253');
    m.ellipsoid(...spot(0,.22,0),.38*body,.15*body,.24*body,infected?'#57604e':'#486368',6,8);
    m.ball(...spot(0,.21,.43),.20*body,infected?'#8b9581':'#ae8a71');
    for(const sign of [-1,1]){
      m.bone(spot(sign*.21,.23,-.25),spot(sign*.27,.15,-.76),.10*body,'#3b4544');
      m.bone(spot(sign*.27,.15,-.76),spot(sign*.30,.13,-1.0),.08*body,'#323c3d');
      m.bone(spot(sign*.35,.24,.12),spot(sign*.62,.17,.39),.075*body,infected?'#7d8872':'#987960');
    }
    return;
  }
  const pose=poseMixer.sample(entity,infected,time);
  // Real close-cameras use connected anatomically tapered surfaces with posed joints.
  // Far actors retain lightweight original articulated primitives and GPU instanced infected.
  if(distance<(infected?8:14)&&drawCharacterRig(m,entity,infected,time,{pose})){
    if(!infected)decorateActor(m,entity,false,time,body);
    return;
  }
  const stride=pose.stride;
  const l=(dx,y,dz)=>{const c=Math.cos(yaw),s=Math.sin(yaw);return[x+body*(dx*c+dz*s),y*body,z+body*(-dx*s+dz*c)];};
  const roleColors={leader:'#d7ad72',scout:'#4a98a3',medic:'#cce4d7',defender:'#6078a1',scavenger:'#d39a54',engineer:'#678fcb'};
  const shirt=infected?(entity.archetype==='brute'?'#65614d':entity.archetype==='runner'?'#536852':['#65745e','#555e50','#6b6654'][entity.variant%3]):roleColors[entity.role]||'#779189';
  const skin=infected?'#829079':['#a77458','#8b6049','#c4926c','#b67e5c'][Number(entity.id.split('-')[1]||0)%4];
  const trouser=infected?'#3a4a42':'#303d40';
  m.contactShadow(x+.11,z-.08,.46*body,.32*body,infected?'#35483c':'#3d4b41');
  m.box(x,.03,z,.72*body,.045,.45*body,'#26362e',yaw);
  if(distance<12){
    m.ellipsoid(...l(0,1.48+pose.bodyBob-pose.crouch,pose.headForward*.24),.33*body,.46*body,.26*body,shirt);
    m.ellipsoid(...l(-.26,1.76,0),.17*body,.16*body,.21*body,shirt);
    m.ellipsoid(...l(.26,1.76,0),.17*body,.16*body,.21*body,shirt);
  }else part(m,x,z,yaw,0,1.48*body,0,.58*body,.85*body,.38*body,shirt);
  // Distinct silhouette: tactical plates and fabric seams for living humans, ragged chest for infected.
  if(!infected){
    part(m,x,z,yaw,0,1.56*body,.22*body,.39*body,.61*body,.08*body,'#404a43');
    part(m,x,z,yaw,-.23*body,1.78*body,.03*body,.13*body,.12*body,.48*body,'#d2c19b');
    part(m,x,z,yaw,.23*body,1.78*body,.03*body,.13*body,.12*body,.48*body,'#d2c19b');
    part(m,x,z,yaw,0,1.26*body,.22*body,.58*body,.10*body,.12*body,'#bba16a');
  }else{
    part(m,x,z,yaw,-.16*body,1.47*body,.21*body,.16*body,.36*body,.08*body,'#6d493e');
    part(m,x,z,yaw,.17*body,1.72*body,.19*body,.14*body,.14*body,.07*body,'#9b735c');
  }
  part(m,x,z,yaw,0,1.03*body,0,.50*body,.25*body,.35*body,trouser);
  const head=l(0,2.20+pose.bodyBob-pose.crouch,pose.headForward);if(distance<13)m.ellipsoid(...head,.255*body,.294*body,.242*body,skin);else m.ball(...head,.25*body,skin);
  part(m,x,z,yaw,0,2.42*body,-.02*body,.38*body,.13*body,.38*body,infected?'#455247':'#292f2c');
  if(!infected){
    part(m,x,z,yaw,0,2.55*body,-.03*body,.46*body,.16*body,.50*body,entity.role==='medic'?'#e4dfc2':'#56665b');
    part(m,x,z,yaw,0,2.22*body,.235*body,.30*body,.13*body,.04*body,'#2c3e3d');
    part(m,x,z,yaw,.0,2.45*body,.24*body,.10*body,.10*body,.04*body,'#d7b775');
    if(distance<12){
      // Readable closeup facial identity; the face follows each survivor's authoritative direction.
      for(const sign of [-1,1]){
        part(m,x,z,yaw,sign*.105*body,2.235*body,.232*body,.088*body,.052*body,.034*body,'#e1d2b7');
        part(m,x,z,yaw,sign*.106*body,2.234*body,.261*body,.038*body,.042*body,.018*body,'#223a45');
      }
      m.ellipsoid(...l(0,2.145,.257),.064*body,.095*body,.069*body,skin,5,8);
      part(m,x,z,yaw,0,2.05*body,.23*body,.135*body,.03*body,.04*body,'#6f4940');
    }
  }else{
    part(m,x,z,yaw,0,2.23*body,.215*body,.34*body,.08*body,.07*body,'#4c5143');
    if(entity.archetype==='runner')part(m,x,z,yaw,0,2.54*body,-.09*body,.39*body,.15*body,.38*body,'#403a35');
  }
  for(const sign of [-1,1]){
    const swing=sign*stride*.27*body;
    m.bone(l(sign*.19,1.06,0),l(sign*.21,.56,swing),.108*body,trouser);
    m.bone(l(sign*.21,.56,swing),l(sign*.21,.14,swing*1.38),.093*body,trouser);
    part(m,x,z,yaw,sign*.21*body,.11*body,(swing*1.38+.11)*body,.23*body,.16*body,.35*body,'#242b2a');
    const armForward=infected?(entity.action==='attack'?.42:.13):sign<0?pose.leftHandRaise:pose.rightHandRaise;
    m.bone(l(sign*.36,1.81+pose.bodyBob,pose.headForward*.13),l(sign*.50,1.45+pose.bodyBob,swing*.5+armForward),.10*body,shirt);
    m.bone(l(sign*.50,1.45+pose.bodyBob,swing*.5+armForward),l(sign*.48,1.20+pose.bodyBob,swing*.42+armForward+.12-pose.weaponRecoil),.08*body,skin);
  }
  if(infected){
    part(m,x,z,yaw,0,1.55*body,.20*body,.18*body,.39*body,.05*body,'#584f44');
    if(entity.archetype==='brute'){
      part(m,x,z,yaw,0,1.87*body,0,.85*body,.33*body,.54*body,'#716d51');
      part(m,x,z,yaw,-.45*body,1.77*body,.06*body,.33*body,.32*body,.48*body,'#555e4f');
      part(m,x,z,yaw,.45*body,1.77*body,.06*body,.33*body,.32*body,.48*body,'#555e4f');
    }
    if(entity.archetype==='runner')part(m,x,z,yaw,0,1.10*body,.22*body,.48*body,.14*body,.12*body,'#b99067');
  }else{
    part(m,x,z,yaw,0,1.46*body,-.31*body,.45*body,.72*body,.25*body,'#343c3c');
    if(entity.role==='medic'){
      part(m,x,z,yaw,0,1.53*body,.29*body,.13*body,.35*body,.06*body,'#d46255');
      part(m,x,z,yaw,0,1.53*body,.30*body,.31*body,.09*body,.06*body,'#d46255');
    }
    if(entity.role==='defender')part(m,x,z,yaw,0,1.68*body,.27*body,.37*body,.31*body,.08*body,'#a79575');
    if(entity.role==='engineer')part(m,x,z,yaw,-.35*body,1.05*body,.03*body,.14*body,.53*body,.15*body,'#d6b77b');
    if(entity.action==='attack'||entity.action==='aim')part(m,x,z,yaw,.31*body,1.39*body,.57*body,.11*body,.13*body,.78*body,'#262d2d');
    if(entity.carrying>0)part(m,x,z,yaw,-.53*body,1.10*body,.01,.31*body,.44*body,.31*body,'#99835d');
  }
  decorateActor(m,entity,infected,time,body);
}
function drawAtmosphere(m,t){
  // Fixed-budget cosmetic rain. Render-only; it never alters collision, health or tick outcomes.
  if(game.weather.kind!=='rain'&&game.weather.kind!=='storm')return;
  const maxDrops=game.weather.kind==='storm'?94:48;
  const amount=Math.min(maxDrops,Math.round(maxDrops*Math.max(.25,game.weather.intensity)));
  for(let i=0;i<amount;i++){
    const dx=(((i*73)%127)/127-.5)*32,dz=(((i*49+17)%109)/109-.5)*31;
    const fall=(t*(12+i%4)+(i*29)%127*.13)%15;
    const x=cameraFocusX+dx,z=cameraFocusZ+dz,y=13.8-fall;
    m.bone([x,y,z],[x-.22,y-.72,z-.07],.009,game.time.phase==='night'?'#8daebd':'#b0c8d0');
  }
}
function drawObjects(m,t){
  for(const bar of game.barricades)drawBarricade(m,bar,game);
  for(const node of game.loot)drawSupplyPile(m,node);
  for(const cache of game.stagedSupplies)drawSupplyPile(m,cache);
  // All survivor, civilian and infected meshes are retained and skinned on the GPU.
  // This geometry stream now contains only scarce world-state props and short lived effects.
  // Combat feedback is derived only from authoritative events. Transient VFX cannot affect outcomes.
  for(const e of game.events.slice(-18)){
    const age=game.time.elapsed-e.time;if(age<0||age>.42)continue;
    const life=1-age/.42;
    if(e.type==='shot'){
      const muzzle=actors.attachment(e.actorId,'muzzle');
      if(!muzzle)continue;
      const start=muzzle.position;
      if(age<.09){
        const tip=start.map((value,i)=>value+muzzle.direction[i]*(.13*life+.04));
        m.bone(start,tip,.033*life+.008,'#efba72');
        m.ball(...tip,.045*life+.012,'#ffdf9d');
      }
      const target=game.zombies.find(z=>z.id===e.targetId);
      if(target&&age<.065){
        const end=[target.x,1.18,target.y];
        m.bone(start,end,.006*life+.003,'#c5bb91');
      }
    }else if(e.type==='barricade-hit'||e.type==='kill'){
      const x=e.x,z=e.y;
      for(let i=0;i<5;i++){
        const angle=i*2.399,dist=.15+age*(1.3+i*.17);
        m.box(x+Math.cos(angle)*dist,.35+(i%3)*.15+age*1.3,z+Math.sin(angle)*dist,
          .08*life+.025,.11*life+.025,.075*life+.02,e.type==='kill'?'#80483f':'#c19e68');
      }

    }
  }
  drawEnvironmentVfx(m,game,t,cameraFocusX,cameraFocusZ);
  if(params.get('tactical')==='1')decorateTacticalWorld(m,game,t,cameraFocusX,cameraFocusZ,{compactSignals:innerWidth<=740});
  drawAtmosphere(m,t);
}
function rebuildStatic(force=false){
  const stamp=game.time.phase+'|'+game.safeHouse.level+'|'+game.safeHouse.features.join(',')+'|'+game.buildings.map(b=>Math.floor(b.damage*3)).join('');
  if(force||stamp!==lastGeometryStamp){const mesh=constructStatic();upload(staticMesh,mesh.vertices);staticMesh.chunks=completeWorldChunks(mesh.chunks,staticMesh.count);lastGeometryStamp=stamp;buffersRebuilt++;}
}
function selectFocus(dt){
  director=storyDirector.update(game);
  let focus=game.survivors.find(s=>s.id===director.targetId&&s.alive)||game.survivors.find(s=>s.alive)||game.safeHouse;
  if(cameraMode==='hero'){
    if(!game.survivors[heroIndex]?.alive)heroIndex=Math.max(0,game.survivors.findIndex(s=>s.alive));
    focus=game.survivors[heroIndex]||game.safeHouse;
  }
  if(cameraMode==='overview')focus=game.safeHouse;
  // Distant subject changes are deliberate cuts; do not fly through intervening walls.
  if(focus.id!==cameraSubjectId&&Math.hypot(focus.x-cameraFocusX,focus.y-cameraFocusZ)>9){
    cameraFocusX=focus.x;cameraFocusZ=focus.y;
    if(Number.isFinite(focus.facing))orbit=Math.PI/2-focus.facing+Math.PI+.30;
  }
  cameraSubjectId=focus.id||null;
  const a=1-Math.exp(-Math.max(0,dt)*(reducedMotion?7:5.5));
  cameraFocusX+=(focus.x-cameraFocusX)*a;cameraFocusZ+=(focus.y-cameraFocusZ)*a;
  const desired=cameraMode==='hero'?7.6:cameraMode==='overview'?48:
    cameraMode==='director'?director.range:range;
  directorRangeTarget=desired;
  directedRange+=(desired-directedRange)*(1-Math.exp(-Math.max(0,dt)*1.8));
  if(cameraMode!=='manual'&&cameraMode!=='overview'&&Number.isFinite(focus.facing)){
    // Stay behind the subject, but let a turn finish before moving the camera around them.
    const desiredOrbit=Math.PI/2-focus.facing+Math.PI+.30;
    const turn=Math.atan2(Math.sin(desiredOrbit-orbit),Math.cos(desiredOrbit-orbit));
    orbit+=Math.max(-.26*dt,Math.min(.26*dt,turn*(1-Math.exp(-dt*.48))));
  }
}
function featuredSurvivor(){
  return (cameraMode==='hero'?game.survivors[heroIndex]:game.survivors.find(s=>s.id===director?.targetId&&s.alive))||game.survivors.find(s=>s.alive);
}
function renderEventChronicle(){
  const el=document.getElementById('eventTape');
  if(!el)return;
  const important=new Set(['rescue','near-death','horde','safehouse-upgrade','assist','deposit','survivor-lost','chapter-ended','successor-arrival','harvest','civilian-found','phase','milestone','resource-low']);
  const events=game.events.filter(e=>important.has(e.type)).slice(-3).reverse();
  const labels={
    'civilian-found':'Heard someone calling',deposit:'Brought supplies home',assist:'Helped a friend',
    'survivor-lost':'Did not make it home','chapter-ended':'The group was lost',
    'successor-arrival':'New people reached the district',harvest:'Gathered food or water',
    shot:'Shots nearby',kill:'Survived an encounter',rescue:'Brought someone to safety',
    'near-death':'SURVIVOR CRITICAL',horde:'HORDE ALERT','safehouse-upgrade':'HQ FORTIFIED',
    heal:'MEDICAL ASSIST','barricade-hit':'PERIMETER BREACHED',phase:'DAY CYCLE CHANGED',
    milestone:'SURVIVAL MILESTONE','resource-low':'SUPPLY WARNING',recovery:'SQUAD RECOVERY'
  };
  const fragment=document.createDocumentFragment();
  if(events.length===0){
    const row=document.createElement('div');
    row.className='eventItem waiting';
    const label=document.createElement('span');label.className='eventText';
    label.textContent='The district is quiet. Their story is beginning.';
    row.append(label);fragment.append(row);
  }
  for(const e of events){
    const row=document.createElement('div');
    row.className='eventItem '+(['horde','near-death','barricade-hit','resource-low'].includes(e.type)?'danger':
      ['rescue','heal','recovery','safehouse-upgrade'].includes(e.type)?'success':'');
    const time=document.createElement('span');time.className='eventTime';
    const sec=Math.max(0,Math.floor(e.time));
    time.textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
    const label=document.createElement('span');label.className='eventText';label.textContent=(game.survivors.find(s=>s.id===e.actorId)?.name?game.survivors.find(s=>s.id===e.actorId).name+' · ':'')+(labels[e.type]||e.type.replaceAll('-',' '));
    row.append(time,label);fragment.append(row);
  }
  el.replaceChildren(fragment);
}
// Stable keyed DOM: never destroy clickable survivor cards during Playwright or live user interaction.
const rosterCache=new Map(),quickRosterCache=new Map();
const quickRoster=document.getElementById('squadQuick');
quickRoster.addEventListener('click',event=>{
  const button=event.target.closest('button[data-survivor-id]');
  if(!button||button.disabled)return;
  const index=game.survivors.findIndex(member=>member.id===button.dataset.survivorId);
  if(index<0||!game.survivors[index].alive)return;
  heroIndex=index;cameraMode='hero';
  if(hud.dataset.mobilePanel!=='none')setMobilePanel('none');
});
function renderQuickRoster(){
  const living=game.survivors.filter(member=>member.alive);
  const present=new Set(living.map(v=>v.id));
  for(const [id,button] of quickRosterCache){
    if(!present.has(id)){button.remove();quickRosterCache.delete(id);}
  }
  for(const member of living){
    let button=quickRosterCache.get(member.id);
    if(!button){
      button=document.createElement('button');button.type='button';
      button.className='squadLink';button.dataset.survivorId=member.id;
      button.innerHTML='<strong></strong><i aria-hidden="true"></i>';
      quickRosterCache.set(member.id,button);quickRoster.append(button);
    }
    button.querySelector('strong').textContent=member.name.slice(0,2).toUpperCase();
    const critical=member.health<40||member.infection>65;
    button.dataset.condition=critical?'critical':'healthy';
    button.classList.toggle('is-down',!member.alive);
    button.classList.toggle('is-followed',cameraMode==='hero'&&game.survivors[heroIndex]?.id===member.id);
    button.disabled=!member.alive;
    button.setAttribute('aria-pressed',String(cameraMode==='hero'&&game.survivors[heroIndex]?.id===member.id));
    button.setAttribute('aria-label','Follow '+member.name+' ('+member.role+'), '+
      'health '+Math.round(member.health)+', infection '+Math.round(member.infection)+' percent');
    button.title=member.name+' / '+member.role+' / '+Math.round(member.health)+' HP';
    button.querySelector('i').style.width=Math.max(8,Math.min(94,Math.round(member.health)))+'%';
  }
  document.getElementById('rosterLive').textContent=(game.survivors.filter(v=>v.alive).length+game.civilians.filter(v=>v.state==='safe').length)+' people call this home.';
}
squadCards.addEventListener('click',event=>{
  const card=event.target.closest('button[data-survivor-id]');
  if(!card||card.disabled)return;
  const index=game.survivors.findIndex(member=>member.id===card.dataset.survivorId);
  if(index<0||!game.survivors[index].alive)return;
  heroIndex=index;cameraMode='hero';squadPanel.hidden=true;
  document.getElementById('rosterToggle').setAttribute('aria-expanded','false');
});
function renderSquad(){
  if(squadPanel.hidden)return;
  const liveIds=new Set(game.survivors.map(member=>member.id));
  for(const [key,old] of rosterCache)if(!liveIds.has(key)){old.remove();rosterCache.delete(key);}
  for(const member of game.survivors){
    let card=rosterCache.get(member.id);
    if(!card){
      card=document.createElement('button');
      card.type='button';card.className='squad-person';card.dataset.survivorId=member.id;
      card.innerHTML='<span class="squad-top"><strong></strong><small></small></span><span class="squad-intent"></span><span class="squad-health"><i></i></span><span class="squad-meta"></span>';
      rosterCache.set(member.id,card);squadCards.append(card);
    }
    card.classList.toggle('is-down',!member.alive);card.disabled=!member.alive;
    card.querySelector('strong').textContent=member.name;
    card.querySelector('small').textContent=member.role.toUpperCase();
    card.querySelector('.squad-intent').textContent=member.alive?member.intent:'Fallen in the outbreak';
    card.querySelector('.squad-health i').style.width=Math.max(0,Math.min(100,member.health))+'%';
    card.querySelector('.squad-meta').textContent='HP '+Math.round(member.health)+' · INFECTION '+Math.round(member.infection)+'% · KILLS '+member.kills;
    card.setAttribute('aria-label','Follow '+member.name+', '+member.role+', health '+Math.round(member.health));
  }
}
const mobileMoreControls=document.getElementById('mobileMoreControls');
function setMobileTools(open){
  hud.dataset.mobileTools=open?'open':'closed';
  mobileMoreControls.setAttribute('aria-expanded',String(open));
}
mobileMoreControls.addEventListener('click',()=>{
  const open=hud.dataset.mobileTools!=='open';
  if(open)setMobilePanel('none');
  setMobileTools(open);
});
const mobilePanelButtons={survival:document.getElementById('mobileSurvival'),
  intel:document.getElementById('mobileIntel'),map:document.getElementById('mobileMap')};
function setMobilePanel(value,{focus=false}={}){
  const target=value===hud.dataset.mobilePanel?'none':value;
  const next=['survival','intel'].includes(target)?target:'none';
  hud.dataset.mobilePanel=next;
  mobilePanelButtons.survival.setAttribute('aria-expanded',String(next==='survival'));
  mobilePanelButtons.intel.setAttribute('aria-expanded',String(next==='intel'));
  mobilePanelButtons.map.setAttribute('aria-expanded',String(next==='intel'));
  if(next!=='none'){
    setMobileTools(false);
    squadPanel.hidden=true;
    document.getElementById('rosterToggle').setAttribute('aria-expanded','false');
    if(cinematic){cinematic=false;hud.dataset.cinema='false';
      const cinema=document.getElementById('cinemaMode');
      cinema.setAttribute('aria-pressed','false');cinema.textContent='Minimal view';}
    if(focus)document.querySelector('#'+(next==='survival'?'survivalPanel':'intelPanel')+' .panelClose')?.focus();
  }
}
// Loop 43: desktop information density only; no game state writes.
 for(const button of document.querySelectorAll('.desktopHudToggle')){
   button.addEventListener('click',()=>{
     const panel=document.getElementById(button.getAttribute('aria-controls'));
     const open=panel.dataset.desktopOpen!=='true';
     panel.dataset.desktopOpen=String(open);
     button.setAttribute('aria-expanded',String(open));
     button.textContent=open?'LESS −':'DETAILS +';
     button.setAttribute('aria-label',(open?'Collapse ':'Expand ')+
       (panel.id==='survivalPanel'?'survival details':'AI intelligence details'));
   });
 }
 function toggleCinema(){
  setMobileTools(false);
  cinematic=!cinematic;
  if(cinematic){hud.dataset.mobilePanel='none';
    for(const button of Object.values(mobilePanelButtons))button.setAttribute('aria-expanded','false');}
  hud.dataset.cinema=String(cinematic);
  const btn=document.getElementById('cinemaMode');
  btn.setAttribute('aria-pressed',String(cinematic));
  btn.textContent=cinematic?'Full view':'Minimal view';
  if(cinematic&& !squadPanel.hidden){
    squadPanel.hidden=true;
    document.getElementById('rosterToggle').setAttribute('aria-expanded','false');
  }
}
document.getElementById('cinemaMode').setAttribute('aria-pressed',String(cinematic));
document.getElementById('togglePause').setAttribute('aria-pressed',String(paused));
document.getElementById('liveLabel').textContent=paused?'PAUSED':'AUTONOMOUS WORLD';
function toggleRoster(){
  squadPanel.hidden=!squadPanel.hidden;
  document.getElementById('rosterToggle').setAttribute('aria-expanded',String(!squadPanel.hidden));
  if(!squadPanel.hidden)renderSquad();
}
function render(now){
  const cpuStart=performance.now();
  if(!sceneReady){
    const characterStatus=actors.snapshot(),surfaceStatus=surfaceMaterials.snapshot(),plants=vegetation.snapshot();
    if(characterStatus.characterAssetState==='ready'&&surfaceStatus.surfaceTexturesLoaded===surfaceStatus.surfaceTexturesExpected&&plants.state==='ready'){
      sceneReady=true;last=now;frameWallMs.length=0;
      if(worldLoading)worldLoading.hidden=true;
    }else{
      if(characterStatus.characterAssetState==='failed'||surfaceStatus.surfaceTextureFailures.length||plants.state==='error'){
        document.getElementById('worldLoadingMessage').textContent='Unable to prepare this district. Reload to try again.';
        document.getElementById('reloadWorld').hidden=false;
      }
      last=now;
      try{localStorage.setItem('zombie-gauntlet-live',JSON.stringify({renderer:'WebGL2',sceneReady:false,...characterStatus,...surfaceStatus,...vegetationStats()}));}catch{}
      requestAnimationFrame(render);return;
    }
  }
  const wallMs=Math.max(0,now-last);
  const delta=Math.min(.25,wallMs/1000);last=now;if(!paused)elapsed+=delta;
  if(wallMs>0){
    frameWallMs.push(wallMs);
    if(frameWallMs.length>180)frameWallMs.shift();
    // Include stalls: omitting frames above 500 ms would make a frozen scene look fast.
    fpsSmooth=1000/(frameWallMs.reduce((sum,v)=>sum+v,0)/frameWallMs.length);
    if(wallMs>50)slowFrames++;
  }
  if(!paused){
    visibleWallSeconds+=wallMs/1000;
    accumulator+=Math.min(.25,wallMs/1000);
    let limit=0;
    const before=game.time.elapsed,started=performance.now();
    while(accumulator>=fixed&&limit++<8){game=stepGame(game,fixed);accumulator-=fixed;}
    observedSimulationSeconds+=Math.max(0,game.time.elapsed-before);
    simulationMs.push(performance.now()-started);if(simulationMs.length>180)simulationMs.shift();
    if(game.session.run!==observedChapter){
      observedChapter=game.session.run;storyDirector.reset();actors.reset();
      lastDynamicTick=-1;lastGeometryStamp='';persistGame();
    }
  }
  if(!paused&&now-lastSnapshotAt>=6000){lastSnapshotAt=now;persistGame();}
  selectFocus(delta);
  updateAudio();
  // GPU queries are polled before selecting this frame's presentation-only pixel budget.
  // A 3-second hysteresis window prevents repeated canvas reallocations and frame thrash.
  gpuFrameTimer.poll();
  const resolutionBudget=adaptiveResolution.update(now,{...gpuFrameTimer.snapshot(),fps:fpsSmooth});
  qualityScale=resolutionBudget.scale;
  const dpi=Math.min(1.6,devicePixelRatio||1)*qualityScale;
  const w=Math.max(1,Math.round(innerWidth*dpi)),h=Math.max(1,Math.round(innerHeight*dpi));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
  const lighting=evaluateLighting(game);
  gpuFrameTimer.begin();
  gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const actualRange=cameraMode==='manual'?range:directedRange;
  const target=[cameraFocusX,1.25,cameraFocusZ];
  const height=cameraMode==='overview'?actualRange*.62:2.2+actualRange*.20;
  const requestedEye=[cameraFocusX+Math.sin(orbit)*actualRange,height,cameraFocusZ+Math.cos(orbit)*actualRange];
  const refugeBuilding=game.buildings.find(b=>b.kind==='safehouse');
  const eye=sceneCamera.solve(target,requestedEye,game.buildings,{dt:delta,roomId:featuredSurvivor()?.insideBuildingId,
    volumes:refugeBuilding?worksYardCameraVolumes(refugeBuilding):[]});
  cameraEyeDistance=Math.hypot(eye[0]-target[0],eye[1]-target[1],eye[2]-target[2]);
  const vp=multiply(perspective(Math.PI/3,w/h,.1,230),lookAt(eye,target));
  drawSky(game,{eye,target,aspect:w/h,fovY:Math.PI/3,lighting});
  gl.useProgram(program);
  gl.uniformMatrix4fv(uniforms.uVP,false,new Float32Array(vp));
  gl.uniform3fv(uniforms.uEye,new Float32Array(eye));
  bindLightingUniforms(gl,uniforms,lighting,{cloudTexture:drawSky.cloudTexture,textureUnit:1});
  gl.uniform1f(uniforms.uMaterialQuality,isSoftwareGPU?0:1);
  const lightning=game.weather.kind==='storm'&&Math.sin(game.time.elapsed*.65)>0.965?
    Math.pow(Math.max(0,Math.sin(game.time.elapsed*23)),6):0;
  gl.uniform1f(uniforms.uWeatherFlash,lightning);

  rebuildStatic();
  actors.update(game,{cameraX:cameraFocusX,cameraZ:cameraFocusZ,time:game.time.elapsed,frameSeconds:paused?0:delta,vp,eye});
  vegetation.update(game,{vp,eye,time:game.time.elapsed});
  // Decouple expensive vertex rebuilding from display refresh and reuse frozen scene buffers.
  // The fixed-step authoritative AI still advances at the same simulation frequency.
  const focusChanged=Math.hypot(cameraFocusX-lastDynamicFocusX,cameraFocusZ-lastDynamicFocusZ)>.20;
  // Paused 3D scene geometry must be rebuilt on a mobile/desktop layout change.
  const compactSignals=innerWidth<=740;
  const signalLayoutChanged=compactSignals!==lastDynamicCompactSignals;
  const updateMs=Math.max(32,Math.min(120,percentile(meshBuildMs,.70)*1.15));
  if(movingMesh.count===0||signalLayoutChanged||(
       paused?(game.tick!==lastDynamicTick||focusChanged):now>=dynamicBuildAt
    )){
    const started=performance.now();
    const moving=new Mesh();drawObjects(moving,elapsed);upload(movingMesh,moving.vertices);
    meshBuildMs.push(performance.now()-started);
    if(meshBuildMs.length>60)meshBuildMs.shift();
    dynamicBuildAt=now+updateMs;dynamicMeshRebuilds++;
    lastDynamicTick=game.tick;lastDynamicFocusX=cameraFocusX;lastDynamicFocusZ=cameraFocusZ;
    lastDynamicCompactSignals=compactSignals;
  }
  const useShadows=Boolean(sunShadows?.available);
  if(useShadows&&(dynamicMeshRebuilds!==lastShadowStamp||
    Math.hypot(cameraFocusX-lastShadowX,cameraFocusZ-lastShadowZ)>1)){
      lastShadowMatrix=sunShadows.render([staticMesh,movingMesh],cameraFocusX,cameraFocusZ,w,h,vp=>{actors.renderShadow({vp});vegetation.renderShadow({vp,lighting});},lighting.lightDirection);
      lastShadowStamp=dynamicMeshRebuilds;lastShadowX=cameraFocusX;lastShadowZ=cameraFocusZ;
  }
  gl.useProgram(program);
  surfaceMaterials.bind();
  gl.uniform1f(uniforms.uUseShadows,useShadows?1:0);
  if(useShadows&&lastShadowMatrix){
    gl.uniformMatrix4fv(uniforms.uShadowVP,false,new Float32Array(lastShadowMatrix));
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,sunShadows.texture);
    gl.uniform1i(uniforms.uShadowMap,2);
  }
  let worldSubmitted=0,worldDrawCalls=0;
  if(!['actors','sky'].includes(profileStage)){
    const planes=frustumPlanes(vp);gl.bindVertexArray(staticMesh.vao);
    for(const chunk of staticMesh.chunks||[{start:0,count:staticMesh.count}])if(visibleWorldChunk(chunk.bounds,planes)){
      gl.drawArrays(gl.TRIANGLES,chunk.start,chunk.count);worldSubmitted+=chunk.count;worldDrawCalls++;
    }
    gl.bindVertexArray(movingMesh.vao);gl.drawArrays(gl.TRIANGLES,0,movingMesh.count);worldSubmitted+=movingMesh.count;
  }
  if(!['world','sky'].includes(profileStage))actors.render({vp,eye,lighting,cloudTexture:drawSky.cloudTexture,shadowVP:lastShadowMatrix,shadowMap:sunShadows?.texture,useShadows});
  if(!['actors','sky'].includes(profileStage))vegetation.render({vp,eye,lighting,cloudTexture:drawSky.cloudTexture,shadowVP:lastShadowMatrix,shadowMap:sunShadows?.texture,useShadows});
  gpuFrameTimer.end();
  frameCpuMs.push(performance.now()-cpuStart);
  if(frameCpuMs.length>180)frameCpuMs.shift();
  if(now-lastStats>450){
    lastStats=now;renderSquad();renderQuickRoster();renderEventChronicle();
    const spotted=drawTacticalMap(document.getElementById('miniMap'),game,cameraFocusX,cameraFocusZ,featuredSurvivor()?.id);
    hud.querySelector('#mapCount').textContent=spotted+' LAST SEEN';const living=game.survivors.filter(s=>s.alive).length,infected=game.zombies.filter(z=>z.health>0).length;
    hud.dataset.phase=game.time.phase;
    hud.dataset.sim=paused?'paused':'running';
    document.getElementById('liveLabel').textContent=paused?'PAUSED':'AUTONOMOUS WORLD';
    document.getElementById('focus').setAttribute('aria-pressed',String(cameraMode==='director'));
    document.getElementById('hero').setAttribute('aria-pressed',String(cameraMode==='hero'));
    document.getElementById('mobileAlive').textContent=String(living);
    hud.querySelector('#day').textContent='DAY '+game.time.day+' / '+game.time.phase.toUpperCase();
    hud.querySelector('#weather').textContent=game.weather.kind.toUpperCase()+
      (game.weather.kind==='clear'?' SKIES':game.weather.kind==='storm'?' WARNING':'');
    hud.querySelector('#people').textContent=living+' SURVIVORS';
    hud.querySelector('#infected').textContent=infected+' INFECTED';
    const baseIntegrity=Math.max(0,Math.min(100,game.safeHouse.integrity));
    hud.querySelector('#integrity').textContent=Math.round(baseIntegrity)+'% REFUGE';
    hud.querySelector('#baseFill').style.width=baseIntegrity+'%';
    document.getElementById('mobileBase').textContent=Math.round(baseIntegrity)+'%';
    hud.querySelector('#goal').textContent=game.objective.label;
    hud.querySelector('#objectiveType').textContent=game.objective.kind.toUpperCase();
    const objProgress=game.objective.progress<=1?game.objective.progress*100:game.objective.progress;
    hud.querySelector('#objectiveFill').style.width=Math.max(0,Math.min(100,objProgress||0))+'%';
    hud.querySelector('#resources').textContent='SUPPLIES  '+Math.floor(availableShelterStock(game,'food'))+' FOOD  /  '+
      Math.floor(availableShelterStock(game,'ammo'))+' AMMO  /  '+Math.floor(availableShelterStock(game,'medicine'))+' MEDICAL';
    for(const [id,key,warning] of [['resFood','food',8],['resWater','water',10],['resAmmo','ammo',15],['resMed','medicine',3]]){
      const element=document.getElementById(id);
      const value=Math.floor(availableShelterStock(game,key));
      element.textContent=String(value);
      const staged=game.stagedSupplies.filter(cache=>cache.kind===key).reduce((sum,cache)=>sum+cache.amount,0);
      element.title=Math.floor(game.resources[key])+' in storage'+(staged>0?' + '+staged.toFixed(1).replace(/\.0$/,'')+' in the yard':'');
      element.parentElement.dataset.low=String(value<=warning);
    }
    hud.querySelector('#status').textContent='CHAPTER '+game.session.run+(paused?' / PAUSED':'');
    const featured=featuredSurvivor();
    hud.querySelector('#decisionName').textContent=featured?featured.name+' / '+featured.role:'The refuge fell';
    hud.querySelector('#decision').textContent=featured?.intent||'Their history remains. Other survivors are approaching this same world.';
    hud.querySelector('#cinemaActor').textContent=featured?.name||'A chapter ended';
    hud.querySelector('#cinemaIntent').textContent=featured?.intent||'The world continues.';
    const health=Math.max(0,Math.min(100,featured?.health||0));
    hud.querySelector('#focusHealth').textContent=String(Math.round(health));
    hud.querySelector('#focusHealthFill').style.width=health+'%';
    for(const key of ['hunger','thirst','fatigue']){
      const node=document.getElementById('focus'+key[0].toUpperCase()+key.slice(1));
      const need=Math.round(featured?.[key]||0);node.textContent=String(need);node.parentElement.dataset.urgent=String(need>65);
    }
    hud.querySelector('#focusCarry').textContent=featured?.carrying>0?'CARRYING '+Math.floor(featured.carrying)+' '+(featured.carryingKind||'SUPPLIES').toUpperCase():featured?'AMMO '+featured.ammo:'';
    const place=game.buildings.find(b=>b.id===featured?.insideBuildingId);
    const district=game.districts.find(d=>featured&&Math.abs(d.x-featured.x)<d.w*.5&&Math.abs(d.y-featured.y)<d.h*.5);
    hud.querySelector('#focusPlace').textContent=(place?.kind||district?.kind||'THE STREETS').toUpperCase();
    const bond=[...(featured?.relationships||[])].sort((a,b)=>b.bond-a.bond)[0];
    const friend=bond&&game.survivors.find(s=>s.id===bond.survivorId);
    hud.querySelector('#focusRelationship').textContent=friend&&bond.bond>65?(friend.alive?'Trusts '+friend.name:'Remembers '+friend.name):featured?'Every journey leaves a mark.':'';
    const latest=game.events[game.events.length-1];
    const captions={shot:'Shots fired',kill:'Infected neutralized',rescue:'Civilian brought to safety',loot:'Supplies recovered',heal:'Medical aid administered','barricade-hit':'Barricade under attack','barricade-repair':'Defensive position repaired',horde:'Horde approaching',phase:'Day cycle advanced','safehouse-upgrade':'Safe house fortified'};
    hud.querySelector('#action').textContent=latest?'LATEST · '+(captions[latest.type]||latest.type.replaceAll('-',' ').toUpperCase()):'LATEST · Surveillance established';
    const pressure=Math.round(Math.max(0,Math.min(100,game.hordePressure*100)));
    hud.querySelector('#hordeMeter').style.width=pressure+'%';
    hud.querySelector('#threatPercent').textContent=pressure+'%';
    document.getElementById('mobilePressure').textContent=pressure+'%';
    const crisis=game.status!=='running'||pressure>=65||baseIntegrity<45?'critical':
      pressure>=35||baseIntegrity<75?'elevated':'stable';
    hud.dataset.crisis=crisis;
    const alert=document.getElementById('alertBanner');
    const crisisActive=crisis==='critical'&&game.status==='running';
    alert.hidden=!crisisActive;
    if(crisisActive){
      const baseCritical=baseIntegrity<45;
      const headline=baseCritical?'BASE INTEGRITY CRITICAL':'DANGER AT THE REFUGE';
      const detail=baseCritical?'Defensive integrity '+Math.round(baseIntegrity)+'%':
        'Stay close. The perimeter is under pressure.';
      if(document.getElementById('alertLabel').textContent!==headline)
        document.getElementById('alertLabel').textContent=headline;
      if(document.getElementById('alertDetail').textContent!==detail)
        document.getElementById('alertDetail').textContent=detail;
    }
    hud.querySelector('#cameraLabel').textContent=cameraMode==='manual'?'LOOKING AROUND':cameraMode==='overview'?'THE DISTRICT':'FOLLOWING';
    hud.querySelector('#wave').textContent='REFUGE LEVEL '+game.safeHouse.level;
    hud.querySelector('.aiMeter').setAttribute('aria-label','Zombie pressure '+pressure+' percent');
    const sortedCosts=[...frameCpuMs].sort((a,b)=>a-b);
    const cpuP95=sortedCosts[Math.min(sortedCosts.length-1,Math.floor(sortedCosts.length*.95))]??0;
    const actorStats=actors.snapshot();
    const plantStats=vegetationStats();
    const tris=Math.round(worldSubmitted/3)+(actorStats.actorTriangles||0)+(actorStats.actorContactTriangles||0)+(plantStats.vegetationTriangles||0);
    hud.querySelector('#fps').textContent=Math.round(fpsSmooth)+' FPS · '+cpuP95.toFixed(1)+'ms CPU P95 · '+tris.toLocaleString()+' TRIANGLES';
    hud.querySelector('#fpsCompact').textContent=Math.round(fpsSmooth)+' FPS';
    verdict.textContent='WEBGL2 TRUE 3D • '+(paused?'PAUSED':'SIMULATION LIVE');
    try{localStorage.setItem('zombie-gauntlet-live',JSON.stringify({time:Date.now(),day:game.time.day,tick:game.tick,alive:living,zombies:infected,fps:Math.round(fpsSmooth),frameCpuP95Ms:Math.round(cpuP95*10)/10,triangles:tris,sceneReady,rendererGpu:isSoftwareGPU?'software':'hardware',...actorStats,...plantStats,worldSubmittedTriangles:Math.round(worldSubmitted/3),worldTotalTriangles:Math.round(staticMesh.count/3),worldDrawCalls,frameWallP50Ms:percentile(frameWallMs,.5),frameWallP95Ms:percentile(frameWallMs,.95),frameWallP99Ms:percentile(frameWallMs,.99),slowFrames,simulationP95Ms:percentile(simulationMs,.95),simulationSpeed:visibleWallSeconds>0?observedSimulationSeconds/visibleWallSeconds:0,chapter:game.session.run,cc0AssetState:cc0Status.state,dynamicShadows:!!sunShadows?.available,renderScale:qualityScale,resolutionBudgetReason:resolutionBudget.reason,dynamicRebuilds:dynamicMeshRebuilds,cameraMode,cameraRangeTarget:Math.round(directorRangeTarget*100)/100,cameraEyeDistance:Math.round(cameraEyeDistance*100)/100,cameraEye:eye.map(value=>Math.round(value*1000)/1000),cameraTarget:target,cameraSubjectId,cameraFocusX:Math.round(cameraFocusX*100)/100,cameraFocusZ:Math.round(cameraFocusZ*100)/100,meshBuildP95Ms:Math.round(percentile(meshBuildMs)*10)/10,...gpuFrameTimer.snapshot(),...surfaceMaterials.snapshot(),profileStage,shaderPath,phase:game.time.phase,seed,renderer:'WebGL2',status:game.status}));}catch{}
  }
  requestAnimationFrame(render);
}
canvas.addEventListener('pointerdown',e=>{dragging=true;priorX=e.clientX;canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(dragging){orbit+=(e.clientX-priorX)*.006;priorX=e.clientX;cameraMode='manual';}});
canvas.addEventListener('pointerup',()=>dragging=false);
canvas.addEventListener('pointercancel',()=>dragging=false);
canvas.addEventListener('wheel',e=>{e.preventDefault();range=Math.max(3.8,Math.min(65,range+e.deltaY*.016));cameraMode='manual';},{passive:false});
function togglePause(){
  paused=!paused;
  hud.dataset.sim=paused?'paused':'running';
  document.getElementById('togglePause').setAttribute('aria-pressed',String(paused));
  document.getElementById('liveLabel').textContent=paused?'PAUSED':'AUTONOMOUS WORLD';
  verdict.textContent='WEBGL2 TRUE 3D • '+(paused?'PAUSED':'SIMULATION LIVE');
  document.querySelector('#togglePause').textContent=paused?'Resume':'Pause';
  // Immediately publish the current *authoritative* tick at the exact pause boundary.
  // An older cached HUD tick must not be mistaken for continued AI progression.
  try{
    const old=JSON.parse(localStorage.getItem('zombie-gauntlet-live')||'{}');
    localStorage.setItem('zombie-gauntlet-live',JSON.stringify({
      ...old,time:Date.now(),tick:game.tick,status:game.status,paused
    }));
  }catch{}
}
document.addEventListener('keydown',e=>{
  if(e.code==='Space'){e.preventDefault();togglePause();}
  if(e.key.toLowerCase()==='h'){hudShown=!hudShown;hud.hidden=!hudShown;}
  if(e.key.toLowerCase()==='g')cameraMode='director';
  if(e.key.toLowerCase()==='c')cameraMode='hero';
  if(e.key.toLowerCase()==='v')cameraMode='overview';
  if(e.key.toLowerCase()==='n'){heroIndex=(heroIndex+1)%Math.max(1,game.survivors.length);cameraMode='hero';}
  if(e.key.toLowerCase()==='s')toggleRoster();
  if(e.key.toLowerCase()==='m')toggleCinema();
  if(e.key==='Escape'){setMobilePanel('none');setMobileTools(false);squadPanel.hidden=true;
    document.getElementById('rosterToggle').setAttribute('aria-expanded','false');}
});
document.querySelector('#sound').addEventListener('click',enableAudio);
document.querySelector('#togglePause').addEventListener('click',togglePause);
document.querySelector('#focus').addEventListener('click',()=>{cameraMode='director';});
document.querySelector('#hero').addEventListener('click',()=>{cameraMode='hero';});
document.querySelector('#rosterToggle').addEventListener('click',toggleRoster);
document.querySelector('#cinemaMode').addEventListener('click',toggleCinema);
mobilePanelButtons.survival.addEventListener('click',()=>setMobilePanel('survival'));
mobilePanelButtons.intel.addEventListener('click',()=>setMobilePanel('intel'));
mobilePanelButtons.map.addEventListener('click',()=>{
  const alreadyOpen=hud.dataset.mobilePanel==='intel';
  if(!alreadyOpen)setMobilePanel('intel');
  document.getElementById('miniMap').scrollIntoView({block:'nearest',behavior:'instant'});
});
for(const close of document.querySelectorAll('[data-close-panel]')){
  close.addEventListener('click',()=>{setMobilePanel('none');mobilePanelButtons[close.dataset.closePanel].focus();});
}
rebuildStatic(true);
requestAnimationFrame(render);
