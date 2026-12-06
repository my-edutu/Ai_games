'use strict';
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..');
const threeUrl=pathToFileURL(path.join(path.dirname(require.resolve('three')),'three.module.js')).href;
const savedDocument=global.document,savedImage=global.Image;
global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}})})};
after(()=>{global.document=savedDocument;global.Image=savedImage;});
let moduleNumber=0;
async function worldModule(){
  const source=fs.readFileSync(path.join(root,'public/ai-maze-escape/adventure-world.js'),'utf8')
    .replace("'./vendor/three.module.js'",JSON.stringify(threeUrl));
  return import(`data:text/javascript;base64,${Buffer.from(source+'\n// surface test '+moduleNumber++).toString('base64')}`);
}
function materials(world){const result=new Map();world.group.traverse(object=>{if(object.material)result.set(object.material.uuid,object.material);});return [...result.values()];}
function mappedTextures(world){return [...new Set(materials(world).flatMap(m=>[m.map,m.bumpMap].filter(Boolean)))];}

test('the shipped material bytes, source originals, prompts and capture identity agree',()=>{
  const dir=path.join(root,'assets/ai-maze-escape/surface-art-v1');
  const provenance=JSON.parse(fs.readFileSync(path.join(dir,'provenance.json'),'utf8'));
  const host=fs.readFileSync(path.join(root,'scripts/serve-maze-stream.cjs'),'utf8');
  const capture=fs.readFileSync(path.join(root,'scripts/capture-maze-adventure.cjs'),'utf8');
  assert.equal(provenance.sourceFiles.length,4);
  let total=0;
  for(const item of provenance.sourceFiles){
    assert.ok(item.prompt.includes('not a')&&item.prompt.length>500,'Retain the actual specific material prompt');
    const source=fs.readFileSync(path.join(dir,item.source));
    const runtime=fs.readFileSync(path.join(root,item.runtime.file));total+=runtime.length;
    assert.equal(createHash('sha256').update(source).digest('hex'),item.sha256,'Original generated PNG bytes must be retained');
    assert.equal(createHash('sha256').update(runtime).digest('hex'),item.runtime.sha256,'Native capture must identify the shipped encoding');
    assert.equal(runtime.subarray(0,4).toString(),'RIFF');assert.equal(runtime.subarray(8,12).toString(),'WEBP');
    assert.ok(host.includes(item.runtime.file.replace('public/ai-maze-escape/','')),'Same-origin explicit route must serve every material');
    assert.ok(capture.includes(item.runtime.file),'Texture-only changes must invalidate capture source verification');
  }
  assert.ok(total<1024*1024,'Four 1024-pixel runtime maps stay within a 1 MiB transfer budget');
});

test('decode completes before worlds choose their stable maps, with owned resources and distinct physical responses',async()=>{
  let requests=0;
  global.Image=class {constructor(){this.width=this.height=1024;}set src(value){this.url=value;requests++;queueMicrotask(()=>this.onload?.());}decode(){return Promise.resolve();}};
  const {preloadAdventureSurfaces,createAdventureWorld}=await worldModule();
  await Promise.all([preloadAdventureSurfaces(),preloadAdventureSurfaces()]);assert.equal(requests,4);
  const world=createAdventureWorld({balanced:true});
  try{
    const surfaces=world.diagnostics().surfaceAssets;assert.equal(surfaces.length,4);assert.ok(surfaces.every(a=>a.status==='ready'));
    assert.ok(surfaces.every(a=>a.dimensions[0]===1024&&a.dimensions[1]===1024&&a.decodedBytesEstimate===4194304));
    const material=materials(world),find=kind=>material.find(m=>m.userData.surface?.kind===kind);
    const floor=find('floor'),plaster=find('plaster'),timber=find('timber'),paint=find('paint');
    assert.ok(floor.roughness<plaster.roughness&&paint.roughness<floor.roughness,'Enamel, worn stone and chalk do not share one rough response');
    assert.equal(timber.userData.surface.coordinates,'component-metres');assert.equal(paint.userData.surface.coordinates,'component-metres');
    assert.equal(floor.userData.surface.coordinates,'world-metres');
    assert.equal(floor.map,find('stone').map,'Stone architecture and flooring reuse one bounded image resource');
    assert.equal(world.diagnostics().textureResources,7,'Authored maps replace existing resources instead of adding a second texture stack');
    const maps=mappedTextures(world),disposed=new Map(maps.map(t=>[t,0]));
    for(const t of maps)t.addEventListener('dispose',()=>disposed.set(t,disposed.get(t)+1));
    world.dispose();world.dispose();assert.ok([...disposed.values()].every(count=>count===1));
    assert.ok(maps.filter(t=>t.userData.surface).every(t=>t.image===null),'Disposed materials release their decoded source buffers');
  }finally{world.dispose();}
});

test('failed and late decodes keep an explicit deterministic fallback without changing visible worlds',async()=>{
  const late=[];
  global.Image=class {
    set src(value){this.url=value;if(!value)return;if(value.includes('plaster'))queueMicrotask(()=>this.onerror?.());
      else if(value.includes('limestone'))queueMicrotask(()=>this.onload?.());
      else late.push(()=>this.onload?.());}
    decode(){return Promise.reject(new Error('deliberate bad image'));}
  };
  const {preloadAdventureSurfaces,createAdventureWorld}=await worldModule();
  await preloadAdventureSurfaces({timeoutMs:10});
  const world=createAdventureWorld({balanced:true});
  try{
    const assets=world.diagnostics().surfaceAssets;
    assert.equal(assets.find(a=>a.surface==='plaster').status,'fallback-load');
    assert.equal(assets.find(a=>a.surface==='stone').status,'fallback-decode');
    assert.equal(assets.find(a=>a.surface==='timber').status,'fallback-timeout');
    const maps=mappedTextures(world),images=maps.map(t=>t.image),versions=maps.map(t=>t.version);
    late.forEach(complete=>complete());await Promise.resolve();await preloadAdventureSurfaces();
    assert.deepEqual(maps.map(t=>t.image),images,'A late image cannot pop onto a visible material');
    assert.deepEqual(maps.map(t=>t.version),versions,'Late image work cannot trigger a texture upload');
  }finally{world.dispose();}
});

test('cancelling startup detaches pending decoders and permits one clean later preload',async()=>{
  const images=[];
  global.Image=class {constructor(){images.push(this);}set src(value){this.url=value;}decode(){return Promise.resolve();}};
  const {preloadAdventureSurfaces,releaseAdventureSurfaces,createAdventureWorld}=await worldModule();
  const pending=preloadAdventureSurfaces();releaseAdventureSurfaces();await pending;
  assert.equal(images.length,4);assert.ok(images.every(i=>i.onload===null&&i.onerror===null&&i.url===''));
  const retry=preloadAdventureSurfaces();assert.equal(images.length,8,'A cancelled set cannot poison a subsequent renderer');
  for(const image of images.slice(4))image.onload();await retry;
  const document=global.document;global.document={createElement(){throw new Error('deliberate graphics initialization failure');}};
  try{assert.throws(()=>createAdventureWorld(),/deliberate graphics/);}finally{global.document=document;}
  releaseAdventureSurfaces();assert.ok(images.every(i=>i.url===''));
});
