import * as THREE from '/vendor/three.module.js';
import {makeMarble,makeEnvironment,refreshMarbleAppearance,disposeGroup,marbleDesign} from './coastal-art.js';

// The inspector uses the same mesh/material factory as the live course.
window.MarbleRacerPortrait=Object.freeze({describe(character){
  const {patternName,finishName,signature}=marbleDesign(character);
  return Object.freeze({patternName,finishName,signature});
},create(canvas){
  const profile=window.__marbleBrowserProfile,createdAt=profile?performance.now():0;
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
  const software=/swiftshader|llvmpipe|software/i.test(gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER));
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.BasicShadowMap;renderer.transmissionResolutionScale=.5;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x153e45);
  const env=makeEnvironment(renderer);scene.environment=env.texture;scene.environmentIntensity=.95;
  scene.add(new THREE.HemisphereLight(0xe1f1ed,0x667362,1.2));
  const light=new THREE.DirectionalLight(0xffe9c2,2.8);light.position.set(-3,5,4);light.castShadow=true;light.shadow.mapSize.set(512,512);light.shadow.camera.left=-2;light.shadow.camera.right=2;light.shadow.camera.top=2;light.shadow.camera.bottom=-2;light.shadow.normalBias=.01;scene.add(light);
  const camera=new THREE.PerspectiveCamera(35,4/3,.1,30);camera.position.set(0,1.1,4.9);camera.lookAt(0,-.05,0);
  const pedestal=new THREE.Mesh(new THREE.CylinderGeometry(1.3,1.4,.18,64),new THREE.MeshStandardMaterial({color:0xdacba7,roughness:.45,metalness:.18}));pedestal.position.y=-1.12;pedestal.receiveShadow=true;scene.add(pedestal);
  // Retain only four recently inspected racers. Their real textures, materials
  // and shader programs can be reused; inactive groups submit no drawing.
  const cache=new Map(),geometries=new Set([pedestal.geometry]);
  const cacheLimit=4;let marble=null,id=null,lastSize='',disposed=false;
  profile?.record('portrait.create',{durationMs:performance.now()-createdAt,software,cacheLimit});
  return {draw(character,angle){
    if(disposed||gl.isContextLost())return;
    const started=profile?performance.now():0,cacheHit=cache.has(character.id);
    if(id!==character.id){
      if(marble)marble.visible=false;
      id=character.id;marble=cache.get(id);
      if(marble)cache.delete(id);
      else{
        marble=makeMarble({...character,radius:1000},'high',{software});scene.add(marble);
        marble.traverse(object=>{if(object.geometry)geometries.add(object.geometry);});
      }
      cache.set(id,marble);marble.visible=true;
      while(cache.size>cacheLimit){const oldest=cache.keys().next().value,retired=cache.get(oldest);cache.delete(oldest);scene.remove(retired);disposeGroup(retired);}
    }
    refreshMarbleAppearance(marble,character);
    const rect=canvas.getBoundingClientRect(),w=Math.max(1,Math.floor(rect.width)),h=Math.max(1,Math.floor(rect.height));
    const ratio=Math.min(devicePixelRatio||1,1.5),bufferWidth=Math.max(1,Math.floor(w*ratio)),bufferHeight=Math.max(1,Math.floor(h*ratio));
    const size=`${w}:${h}:${bufferWidth}:${bufferHeight}`;
    if(size!==lastSize){lastSize=size;renderer.setSize(bufferWidth,bufferHeight,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
    marble.rotation.set(.16,angle,0);
    profile?.record('portrait.prepare',{durationMs:performance.now()-started,id,cacheHit,cacheEntries:cache.size});
    profile?.beforeRender('studio-canvas');const renderStarted=profile?performance.now():0;renderer.render(scene,camera);
    const renderDuration=profile?performance.now()-renderStarted:0;profile?.afterRender('studio-canvas');
    profile?.record('portrait.render',{durationMs:renderDuration,id,cacheHit,cacheEntries:cache.size,
      drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures});
    canvas.dataset.renderer='three-pbr';canvas.dataset.characterId=String(character.id);
  },dispose(){
    if(disposed)return;disposed=true;
    for(const group of cache.values()){scene.remove(group);disposeGroup(group);}cache.clear();marble=null;
    // Shared CPU geometry is reusable. Dispose its old renderer listeners too,
    // before the lost context is restored, so no stale VAO/buffer is deleted.
    for(const geometry of geometries)geometry.dispose();geometries.clear();
    light.shadow.map?.dispose();light.shadow.mapPass?.dispose();light.shadow.map=null;light.shadow.mapPass=null;
    pedestal.material.dispose();env.dispose();renderer.dispose();
  }};
}});
