'use strict';
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const ROOT=path.resolve(__dirname,'..');
const PUBLIC=path.join(ROOT,'public','ai-dungeon');
const {DungeonRuntime}=require('../dist/games/ai-dungeon/src/index.js');
const DEFAULT_SEED=process.env.DUNGEON_SEED||'endless-adventure-season-one';
function createHost(seed=DEFAULT_SEED,{stateFile=null,rulesVersion=process.env.DUNGEON_RULES==='3'?3:process.env.DUNGEON_RULES==='2'?2:undefined}={}){
 // Reload the last checksum-verified authoritative snapshot, never a public client projection.
 // Snapshot corruption/version mismatch aborts startup rather than silently erasing a run.
 let game=DungeonRuntime.create(seed,rulesVersion??2),restored=false,lastSavedAt=null,checkpointTick=null;
 if(stateFile&&fs.existsSync(stateFile)){
  const data=JSON.parse(fs.readFileSync(stateFile,'utf8'));
  if(data.seed!==seed)throw Error('Dungeon checkpoint seed mismatch: refusing implicit reset');
  game=DungeonRuntime.restore(data,rulesVersion);restored=true;checkpointTick=game.state.tick;
 }
 let fault=null,lastStep=Date.now(),steps=0;
 const flush=()=>{
  if(!stateFile)return false;
  fs.mkdirSync(path.dirname(stateFile),{recursive:true});
  const temp=stateFile+'.tmp',payload=JSON.stringify(game.save())+'\n';
  fs.writeFileSync(temp,payload,{mode:0o600});fs.renameSync(temp,stateFile);
  lastSavedAt=Date.now();checkpointTick=game.state.tick;return true;
 };
 const tick=()=>{
  if(fault)return;
  try{game.step();steps++;lastStep=Date.now();if(steps%15===0)flush()}
  catch(e){fault=String(e);console.error('[DUNGEON] quarantined simulation:',fault)}
 };
 return{game,tick,flush,status:()=>({status:fault?'quarantined':'healthy',reason:fault,steps,lastStepAgeMs:Date.now()-lastStep,restored,checkpointTick,lastSavedAt}),get fault(){return fault}};
}
function json(res,value,code=200){const body=JSON.stringify(value);res.writeHead(code,{'content-type':'application/json; charset=utf-8','content-length':Buffer.byteLength(body),'cache-control':'no-store','x-content-type-options':'nosniff'});res.end(body)}
function file(res,filepath,contentType){if(!fs.existsSync(filepath)){res.writeHead(404);res.end('Not found');return}const body=fs.readFileSync(filepath);res.writeHead(200,{'content-type':contentType,'content-length':body.length,'cache-control':'no-store','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self' blob:; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors *",'x-content-type-options':'nosniff','referrer-policy':'no-referrer'});res.end(body)}
function serve(port=Number(process.env.PORT||4181)){
 if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid port');
 const stateFile=process.env.DUNGEON_STATE_FILE||path.join(ROOT,'runtime','dungeon-checkpoint.json');
 const host=createHost(DEFAULT_SEED,{stateFile});const interval=setInterval(()=>{if(!host.fault)host.tick()},350);
 const paths=new Map([['/dungeon','index.html'],['/dungeon/','index.html'],['/dungeon/index.html','index.html'],['/dungeon/app.js','app.js'],['/dungeon/connected-journey.js','connected-journey.js'],['/dungeon/connected-journey-plan.js','connected-journey-plan.js'],['/dungeon/alternate-gallery.js','alternate-gallery.js'],['/dungeon/alternate-gallery-plan.js','alternate-gallery-plan.js'],['/dungeon/rendered-frame-capture.js','rendered-frame-capture.js'],['/dungeon/spectator-ui.js','spectator-ui.js'],['/dungeon/environment.js','environment.js'],['/dungeon/architecture.js','architecture.js'],['/dungeon/stone-relief-plan.js','stone-relief-plan.js'],['/dungeon/characters.js','characters.js'],['/dungeon/biome-atmosphere.js','biome-atmosphere.js'],['/dungeon/ambient-focus-plan.js','ambient-focus-plan.js'],['/dungeon/cavern-rim-plan.js','cavern-rim-plan.js'],['/dungeon/dungeon-setpieces.js','dungeon-setpieces.js'],['/dungeon/setpiece-plan.js','setpiece-plan.js'],['/dungeon/wall-profile-plan.js','wall-profile-plan.js'],['/dungeon/wall-masonry-plan.js','wall-masonry-plan.js'],['/dungeon/fractured-wall-plan.js','fractured-wall-plan.js'],['/dungeon/cutaway-floor-plan.js','cutaway-floor-plan.js'],['/dungeon/native-figure-sculpt.js','native-figure-sculpt.js'],['/dungeon/native-cast-finish-plan.js','native-cast-finish-plan.js'],['/dungeon/anatomical-kit-plan.js','anatomical-kit-plan.js'],['/dungeon/forged-armor.js','forged-armor.js'],['/dungeon/contact-performance.js','contact-performance.js'],['/dungeon/ranged-encounter-plan.js','ranged-encounter-plan.js'],['/dungeon/floor-ruins-plan.js','floor-ruins-plan.js'],['/dungeon/floor-ruins.js','floor-ruins.js'],['/dungeon/expedition-stonework-plan.js','expedition-stonework-plan.js'],['/dungeon/expedition-stonework.js','expedition-stonework.js'],['/dungeon/vaulted-wall-plan.js','vaulted-wall-plan.js'],['/dungeon/vaulted-wall-gallery.js','vaulted-wall-gallery.js'],['/dungeon/encounter-sightlines.js','encounter-sightlines.js'],['/dungeon/encounter-lighting-plan.js','encounter-lighting-plan.js'],['/dungeon/encounter-frame-plan.js','encounter-frame-plan.js'],['/dungeon/cinematic-chapter-plan.js','cinematic-chapter-plan.js'],['/dungeon/actor-screen-readability.js','actor-screen-readability.js'],['/dungeon/native-surface-sightline.js','native-surface-sightline.js'],['/dungeon/party-visibility-plan.js','party-visibility-plan.js'],['/dungeon/camera-boundary-plan.js','camera-boundary-plan.js'],['/dungeon/postfx-budget.js','postfx-budget.js'],['/dungeon/software-world-raster.js','software-world-raster.js'],['/dungeon/render-context-plan.js','render-context-plan.js'],['/dungeon/event-visual-priority-plan.js','event-visual-priority-plan.js'],['/dungeon/facing-plan.js','facing-plan.js'],['/dungeon/character-motion-plan.js','character-motion-plan.js'],['/dungeon/combat-performance-plan.js','combat-performance-plan.js'],['/dungeon/native-duel-performance.js','native-duel-performance.js'],['/dungeon/native-duel-continuity.js','native-duel-continuity.js'],['/dungeon/evasion-performance-plan.js','evasion-performance-plan.js'],['/dungeon/expedition-locomotion-plan.js','expedition-locomotion-plan.js'],['/dungeon/impact-choreography-plan.js','impact-choreography-plan.js'],['/dungeon/fabric-drape-plan.js','fabric-drape-plan.js'],['/dungeon/warden-regalia-plan.js','warden-regalia-plan.js'],['/dungeon/warden-chapter-plan.js','warden-chapter-plan.js'],
  ['/dungeon/world-story-stage-plan.js','world-story-stage-plan.js'],['/dungeon/role-silhouette-plan.js','role-silhouette-plan.js'],['/dungeon/rig-attachment-plan.js','rig-attachment-plan.js'],['/dungeon/nameplate-composition-plan.js','nameplate-composition-plan.js'],['/dungeon/combat-overlay.js','combat-overlay.js'],['/dungeon/ground-signal-plan.js','ground-signal-plan.js'],['/dungeon/contact-projection.js','contact-projection.js'],['/dungeon/combat-cue-plan.js','combat-cue-plan.js'],['/dungeon/melee-arc-plan.js','melee-arc-plan.js'],['/dungeon/combat-intent-plan.js','combat-intent-plan.js'],['/dungeon/combat-staging-plan.js','combat-staging-plan.js'],['/dungeon/combat-shot-continuity.js','combat-shot-continuity.js'],['/dungeon/physical-camera-director.js','physical-camera-director.js'],['/dungeon/warden-threat-orbit.js','warden-threat-orbit.js'],['/dungeon/actor-occlusion-stage.js','actor-occlusion-stage.js'],['/dungeon/native-actor-visibility.js','native-actor-visibility.js'],['/dungeon/encounter-viewport-plan.js','encounter-viewport-plan.js'],['/dungeon/warden-tactical-ux-plan.js','warden-tactical-ux-plan.js'],['/dungeon/warden-threat-inset.js','warden-threat-inset.js'],['/dungeon/warden-court-priority-plan.js','warden-court-priority-plan.js'],['/dungeon/warden-arena-stage-plan.js','warden-arena-stage-plan.js'],['/dungeon/foreground-sightline-plan.js','foreground-sightline-plan.js'],['/dungeon/foreground-recession.js','foreground-recession.js'],['/dungeon/perimeter-wall-lantern-plan.js','perimeter-wall-lantern-plan.js'],['/dungeon/combat-director.js','combat-director.js'],['/dungeon/soundstage-plan.js','soundstage-plan.js'],['/dungeon/soundstage.js','soundstage.js'],['/dungeon/material-foley.js','material-foley.js'],['/dungeon/warden-tell-plan.js','warden-tell-plan.js'],['/dungeon/warden-ritual.js','warden-ritual.js'],['/dungeon/warden-impact-plan.js','warden-impact-plan.js'],['/dungeon/warden-impact-scars.js','warden-impact-scars.js'],['/dungeon/chapter-nave-plan.js','chapter-nave-plan.js'],['/dungeon/chapter-nave.js','chapter-nave.js'],['/dungeon/warden-court.js','warden-court.js'],['/dungeon/warden-court-plan.js','warden-court-plan.js'],['/dungeon/warden-battle-floor-plan.js','warden-battle-floor-plan.js'],['/dungeon/living-world.js','living-world.js'],['/dungeon/boot-watchdog.js','boot-watchdog.js'],['/dungeon/cinematic-figure.js','cinematic-figure.js'],['/dungeon/model-assets.js','model-assets.js'],['/dungeon/styles.css','styles.css'],['/dungeon/gauntlet','gauntlet.html'],['/dungeon/gauntlet.html','gauntlet.html'],['/dungeon/gauntlet.js','gauntlet.js'],['/dungeon/gauntlet.css','gauntlet.css']]);
 for(const name of ['authored-adventure-cast.js','adventure-pose-plan.js','adventure-materials.js'])paths.set('/dungeon/'+name,name);
 const server=http.createServer((req,res)=>{try{
  const url=new URL(req.url||'/','http://localhost');
  if(req.method!=='GET'){res.writeHead(405);res.end('Method not allowed');return}
  if(url.pathname==='/dungeon/state')return json(res,host.game.publicState(),host.fault?503:200);
  if(url.pathname==='/dungeon/health')return json(res,host.status(),host.fault?503:200);
  if(url.pathname==='/dungeon/gauntlet/state'){const s=host.game.publicState(),status=host.status();return json(res,{status,game:{floor:s.floor,run:s.run,tick:s.tick,kills:s.kills,gold:s.gold,phase:s.phase,bossPhase:s.bossPhase,heroesAlive:s.units.filter(u=>u.faction==='party'&&u.hp>0).length,hazardsActive:s.traps.filter(t=>t.active).length,checksum:s.checksum},evidence:'/dungeon/gauntlet-latest.json'})}
  if(url.pathname==='/dungeon/gauntlet-latest.json')return file(res,path.join(PUBLIC,'gauntlet-latest.json'),'application/json; charset=utf-8');
  if(url.pathname==='/dungeon/gauntlet-history.json')return file(res,path.join(PUBLIC,'gauntlet-history.json'),'application/json; charset=utf-8');
  if(url.pathname==='/dungeon/evidence/desktop.png')return file(res,path.join(ROOT,'artifacts/dungeon-desktop.png'),'image/png');
  if(url.pathname==='/dungeon/evidence/mobile.png')return file(res,path.join(ROOT,'artifacts/dungeon-mobile.png'),'image/png');
  if(url.pathname==='/dungeon/evidence/visual-metrics.json')return file(res,path.join(ROOT,'artifacts/dungeon-visual-metrics.json'),'application/json; charset=utf-8');
  if(url.pathname==='/dungeon/evidence/world-only.png')return file(res,path.join(ROOT,'artifacts/dungeon-3d-world-only.png'),'image/png');
  if(/^\/dungeon\/authored\/(?:vanguard|ranger|mystic|revenant|cultist|warden|ranger-longbow|ranger-recurve)\.glb$/.test(url.pathname))return file(res,path.join(PUBLIC,url.pathname.slice('/dungeon/'.length)),'model/gltf-binary');
  if(/^\/dungeon\/materials\/stone_(?:floor|block_wall)_(?:diff|nor_gl|rough)_1k\.jpg$/.test(url.pathname))return file(res,path.join(PUBLIC,url.pathname.slice('/dungeon/'.length)),'image/jpeg');
  if(url.pathname==='/dungeon/recovered-assets.json')return file(res,path.join(PUBLIC,'recovered-assets.json'),'application/json; charset=utf-8');
  if(url.pathname.startsWith('/dungeon/assets/')){
   const suffix=url.pathname.slice('/dungeon/assets/'.length);
   if(!/^(player|enemy|environment)\/[\w-]+\.(glb|png)$/.test(suffix)){res.writeHead(404);res.end('Not found');return}
   return file(res,path.join(PUBLIC,'models',suffix),suffix.endsWith('.glb')?'model/gltf-binary':'image/png');
  }
  if(url.pathname.startsWith('/dungeon/vendor/addons/')){
   const suffix=url.pathname.slice('/dungeon/vendor/addons/'.length);
   if(!/^(loaders|utils|postprocessing|shaders)\/[\w-]+\.js$/.test(suffix)){res.writeHead(404);res.end('Not found');return}
   const addon=path.join(ROOT,'node_modules/three/examples/jsm',suffix);
   if(!fs.existsSync(addon)){res.writeHead(404);res.end('Not found');return}
   const source=fs.readFileSync(addon,'utf8').replace(/from ['"]three['"]/g,"from '/dungeon/vendor/three.module.js'");
   const body=Buffer.from(source);
   res.writeHead(200,{'content-type':'text/javascript; charset=utf-8','content-length':body.length,'cache-control':'no-store','x-content-type-options':'nosniff'});
   res.end(body);return;
  }
  if(url.pathname==='/dungeon/vendor/three.core.js')return file(res,path.join(ROOT,'node_modules/three/build/three.core.js'),'text/javascript; charset=utf-8');
  if(url.pathname==='/dungeon/vendor/three.module.js')return file(res,path.join(ROOT,'node_modules/three/build/three.module.js'),'text/javascript; charset=utf-8');
  if(url.pathname==='/favicon.ico'){res.writeHead(204);res.end();return}
  const name=paths.get(url.pathname);if(!name){res.writeHead(404);res.end('Not found');return}
  const ext=path.extname(name),mime=ext==='.js'?'text/javascript; charset=utf-8':ext==='.css'?'text/css; charset=utf-8':'text/html; charset=utf-8';
  return file(res,path.join(PUBLIC,name),mime);
 }catch(e){console.error('[DUNGEON] request error',String(e));json(res,{error:'internal-error'},500)}});
 server.listen(port,'0.0.0.0',()=>console.log('AI Dungeon 3D stream at http://127.0.0.1:'+port+'/dungeon'));
 const stop=()=>{clearInterval(interval);try{if(!host.fault)host.flush()}catch(e){console.error('[DUNGEON] final snapshot failed',String(e))}server.close()};
 process.once('SIGINT',stop);process.once('SIGTERM',stop);return server;
}
if(require.main===module){const arg=process.argv.find(v=>v.startsWith('--port='));serve(arg?Number(arg.split('=')[1]):undefined)}
module.exports={createHost,serve};
