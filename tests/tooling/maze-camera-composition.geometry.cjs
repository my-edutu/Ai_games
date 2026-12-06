'use strict';
// Geometry exercise only. WebGLRenderer is replaced with a NO-DRAW test double.
// This cannot produce an image, establish frame rate, or approve camera beauty.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..'),encoded=source=>`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const threeUrl=pathToFileURL(path.join(path.dirname(require.resolve('three')),'three.module.js')).href;
const sourceSha256={};
const noDrawThree=encoded(`export * from '${threeUrl}'; export class WebGLRenderer {
  constructor(){this.shadowMap={};this.info={render:{calls:0,triangles:0},memory:{geometries:0,textures:0},reset(){this.render.calls=0;}};this.autoClear=true;this.pixelRatio=1;}
  getContext(){return{getExtension(){return null;}}}setPixelRatio(n){this.pixelRatio=n;}getPixelRatio(){return this.pixelRatio;}
  setSize(){}render(){this.info.render.calls++;}dispose(){}
}`);
const modules=new Map();
function moduleAt(name){
  if(modules.has(name))return modules.get(name);
  const relative=`public/ai-maze-escape/${name}`,original=fs.readFileSync(path.join(root,relative),'utf8');
  sourceSha256[relative]=crypto.createHash('sha256').update(original).digest('hex');
  const source=original.replace(/from ['"]\.\/([^'"]+)['"]/g,(match,file)=>`from ${JSON.stringify(
    file==='vendor/three.module.js'?(name==='adventure-scene.js'?noDrawThree:threeUrl):moduleAt(file))}`);
  const result=encoded(source);modules.set(name,result);return result;
}
const gradient={addColorStop(){}};
const context={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},
  createRadialGradient:()=>gradient,fillRect(){}};
const saved={document:global.document,window:global.window,devicePixelRatio:global.devicePixelRatio};
global.document={createElement:()=>({getContext:()=>context})};global.window={};global.devicePixelRatio=1;

async function main(){
  const {createMazeScene}=await import(moduleAt('adventure-scene.js'));
  const {createSession,advance,ADVENTURE_CONFIG,BALLAST_CONFIG}=require(path.join(root,'scripts/serve-maze-stream.cjs'));
  const scenarios=[{name:'resonance',seed:'resonance-first-light',config:ADVENTURE_CONFIG,ticks:83},
    {name:'ballast',seed:'ballast-first-light',config:BALLAST_CONFIG,ticks:36}],cases=[];
  for(const scenario of scenarios){
    const session=createSession(scenario.seed,scenario.config),scene=createMazeScene({style:{},dataset:{},
      getBoundingClientRect:()=>({width:1280,height:720}),addEventListener(){},removeEventListener(){}},{reducedMotion:false});
    const records=[];let now=0,framingFailures=0,currentOcclusionFrames=0,anticipatedOcclusionFrames=0;
    try{
      for(let tick=0;tick<=scenario.ticks;tick++){
        if(tick)advance(session);scene.update({...session.controller.frame(),stepDurationMs:1100});
        for(let draw=0;draw<9;draw++){
          now+=160;scene.render(now);const d=window.__MAZE_3D__;
          if(!d.explorerModelFullyInFrame||d.guardianPhysicalBounds.some(b=>!b.inFrame))framingFailures++;
          if(d.cameraOcclusionSamples.slice(0,3).some(n=>n>0))currentOcclusionFrames++;
          if(d.cameraOcclusionSamples[3]>0)anticipatedOcclusionFrames++;
          if(draw===8)records.push({tick:d.renderedTick,requested:tick,shot:d.cameraShot,pitch:d.cameraPitch,bearing:d.cameraBearing,
            distance:d.cameraFramingDistance,limited:d.clearanceLimited,cuts:d.cameraCutaways,covered:scene.presentation().status.covered,
            occlusion:d.cameraOcclusionSamples,hero:d.explorerPosition,target:d.cameraTarget});
        }
      }
      const result={name:scenario.name,seed:scenario.seed,framingFailures,currentOcclusionFrames,anticipatedOcclusionFrames,
        frames:window.__MAZE_3D__.frames,records};cases.push(result);
      console.log(JSON.stringify({...result,records:undefined,maximumPitch:Math.max(...records.map(r=>r.pitch)),
        maximumDistance:Math.max(...records.map(r=>r.distance))}));
    }finally{scene.dispose();}
  }
  const evidence={method:'No rasterization: exact scene with real Three/rig/world geometry and a no-draw WebGLRenderer test double.',
    limitations:'Synthetic fixed 160 ms presentation cadence. No native image, audio, performance or aesthetic judgment. Snapshot advance includes host public boundaries.',
    sourceSha256,cases};
  if(process.argv[2])fs.writeFileSync(path.resolve(process.argv[2]),JSON.stringify(evidence,null,2)+'\n');
  if(cases.some(c=>c.framingFailures||c.currentOcclusionFrames||c.anticipatedOcclusionFrames))process.exitCode=1;
}
main().catch(error=>{
  console.error(`${error.name}: ${error.message}`);
  console.error(error.stack?.split('\n').filter(line=>!line.includes('data:text/javascript')).slice(0,8).join('\n'));
  process.exitCode=1;
}).finally(()=>Object.assign(global,saved));
