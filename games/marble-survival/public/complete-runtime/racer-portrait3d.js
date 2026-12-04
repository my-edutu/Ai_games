import * as THREE from '/vendor/three.module.js';
import {makeMarble,makeEnvironment,refreshMarbleAppearance,disposeGroup,marbleDesign} from './coastal-art.js';

// The inspector uses the same mesh/material factory as the live course.
window.MarbleRacerPortrait=Object.freeze({describe(character){
  const {patternName,finishName,signature}=marbleDesign(character);
  return Object.freeze({patternName,finishName,signature});
},create(canvas){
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
  let marble=null,id=null,lastSize='';
  function release(){if(!marble)return;scene.remove(marble);disposeGroup(marble);marble=null;}
  return {draw(character,angle){
    if(id!==character.id){release();id=character.id;marble=makeMarble({...character,radius:1000},'high',{software});scene.add(marble);}else refreshMarbleAppearance(marble,character);
    const rect=canvas.getBoundingClientRect(),w=Math.max(1,Math.floor(rect.width)),h=Math.max(1,Math.floor(rect.height));
    const size=`${w}:${h}`;if(size!==lastSize){lastSize=size;renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
    marble.rotation.set(.16,angle,0);renderer.render(scene,camera);canvas.dataset.renderer='three-pbr';canvas.dataset.characterId=String(character.id);
  },dispose(){release();pedestal.geometry.dispose();pedestal.material.dispose();env.dispose();renderer.dispose();}};
}});
