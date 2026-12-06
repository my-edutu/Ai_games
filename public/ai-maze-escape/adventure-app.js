import {drawMinimap} from './map-view.mjs';
import {createAdventureAudio} from './adventure-audio.js';
import {visibleGuardianMode} from './adventure-motion.mjs';
import {ballastPresentation} from './adventure-ballast.mjs';

const $=id=>document.getElementById(id),query=new URLSearchParams(location.search);
const browserPreview=document.querySelector('meta[name="maze-runtime"]')?.content==='browser-preview';
const settings={reducedMotion:query.get('reducedMotion')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches,
  highContrast:query.get('highContrast')==='1',cleanFeed:query.get('cleanFeed')==='1',quality:query.get('quality')==='high'?'high':'auto',muted:true};
const audio=createAdventureAudio();
let canvas=$('maze'),scene=null,frame=null,latestSource=null,previous=null,stopped=false,raf=0,pollTimer=0,request=null,presentationStatus={},lastPresentationKey='';
let failed=0,initialising=false,fallback=null,renderState='loading',cameraMode=query.get('camera')??'follow',sourceWorker=null,sourceFault='',sceneGeneration=0,releaseSurfaceAssets=null;
let captionUntil=0,lastEvent='',lastAction=-1,lastRun='',revealed=new Set(),revealTimer=0,networkMessage='',captionKind='',captionAction=null,presentedBridgeOpen=false;
let lastCheckpointPhase='clear';
const roman=['I','II','III'];
function soundStatus(status,value=frame){return{...status,rendererGeneration:sceneGeneration,
  sourcePaused:!!sourceFault||failed>0||renderState!=='ready'||value?.scene==='recovery'};}
function text(id,value){const el=$(id);if(el&&el.textContent!==String(value))el.textContent=String(value);}
function pressed(id,value,label){const e=$(id);e.setAttribute('aria-pressed',String(value));if(label){e.setAttribute('aria-label',label);e.title=label;}}
function applySettings(){
  document.body.dataset.reducedMotion=String(settings.reducedMotion);document.body.dataset.highContrast=String(settings.highContrast);
  $('broadcast').classList.toggle('clean-feed',settings.cleanFeed);
  $('restore-interface').hidden=!settings.cleanFeed;
  if(settings.cleanFeed){
    for(const panel of document.querySelectorAll('details[open]'))panel.open=false;
    if(document.activeElement?.closest('.masthead,.field-controls'))$('restore-interface').focus({preventScroll:true});
  }
  for(const [id,key]of [['motion-toggle','reducedMotion'],['contrast-toggle','highContrast'],['feed-toggle','cleanFeed']])pressed(id,settings[key]);
  pressed('sound-toggle',!settings.muted,settings.muted?'Enable sound':'Mute sound');scene?.setSettings(settings);scene?.resize();
}
function announce(value,duration=5600,kind='event',actionTick=null){if(!value)return;text('caption',value);captionKind=kind;captionAction=actionTick;captionUntil=performance.now()+duration;$('caption-wrap').dataset.active='true';}
function clearCaption(){captionUntil=0;captionKind='';captionAction=null;text('caption','');}
function completedActionCaption(activity,adventure){
  if(activity.kind==='tune'){
    const dial=adventure.dials.find(item=>item.cell===activity.cell);
    if(dial)return `The ${dial.symbol==='tide'?'tide':'sun'} wheel settles at ${roman[dial.setting]??dial.setting}.`;
  }
  if(activity.kind==='read'){
    const inscription=adventure.inscriptions.find(item=>item.cell===activity.cell&&item.read);
    if(inscription)return `Pip has studied ${inscription.title.toLowerCase()}.`;
  }
  if(activity.kind==='hide')return 'Pip waits behind the reeds.';
  if(activity.kind==='recover')return 'Pip has regained his footing at the last safe lantern.';
  return activity.label;
}
function showCard(kicker,title,message){text('scene-kicker',kicker);text('scene-title',title);text('scene-message',message);$('scene-card').hidden=false;}
function refreshCard(){
  if(sourceFault||frame?.scene==='recovery'){showCard('EXPEDITION PAUSED','Holding the last safe view',sourceFault||'The expedition source has paused. Its last accepted view is retained.');return;}
  if(failed){showCard('CONNECTION INTERRUPTED','Holding the last view','Pip’s last known location is retained while the connection recovers.');return;}
  if(!frame){showCard('AI MAZE ESCAPE','Entering Tideglass','The lantern will guide us.');return;}
  if(frame.snapshot.result&&!presentationStatus.resultPending){const escaped=frame.snapshot.result.reason==='escape';
    showCard(escaped?'THE WATERWORKS REMEMBER':'ANOTHER WAY THROUGH',escaped?'Safe at the harbour':'The expedition continues',escaped?'The bridge is restored. Pip has reached the shelter beyond the ruins.':'Pip will return with another chance.');return;}
  if(frame.scene==='intermission'){showCard('BEYOND THE NEXT TIDE','A new expedition','The ruins hold another arrangement of clues.');return;}
  $('scene-card').hidden=true;
}
function locationReveal(title){
  text('reveal-title',title);const el=$('chapter-reveal');el.hidden=true;void el.offsetWidth;el.hidden=false;
  clearTimeout(revealTimer);revealTimer=setTimeout(()=>el.hidden=true,5000);
}
function renderNotes(s,ballast=null){
  const a=s.adventure,items=[];
  if(ballast)items.push(...ballast.notes);
  for(const clue of a?.inscriptions??[])if(clue.read){
    const f=clue.fact;
    const copy=f?.kind==='tide'?`The tide wheel must rest on mark ${roman[f.value]??f.value}.`
      :f?.kind==='sun-offset'?`The sun wheel is ${f.value===0?'aligned with':`${f.value} mark${f.value===1?'':'s'} clockwise from`} the tide wheel.`:'The inscription has been read.';
    items.push({title:clue.title,copy});
  }
  for(const landmark of a?.landmarks??[])items.push({title:landmark.title,copy:'A place Pip has discovered.'});
  const count=items.length;
  if(!items.length)items.push({title:'A lantern and an unanswered question',copy:'Pip can remember only the paths and objects he has observed.'});
  const list=$('notes');list.replaceChildren(...items.slice(0,8).map(item=>{const li=document.createElement('li'),strong=document.createElement('strong');strong.textContent=item.title;li.append(strong,document.createTextNode(item.copy));return li;}));
  text('note-count',count);
  text('setback-note',a?.recoveries?`${a.recoveries} setback${a.recoveries===1?'':'s'} · discovered clues are remembered at the refuge.`:'Notes come from discoveries made during this expedition.');
}
function receive(value){
  if(!value?.snapshot||!Array.isArray(value.snapshot.cells))throw new Error('Invalid public frame');
  for(const snapshot of value.previousSnapshots??[]){
    const action=snapshot.adventure?.activity,stepDurationMs=action?.tick===snapshot.tick&&['push','return'].includes(action.kind)?5400:action?.tick===snapshot.tick&&action.kind==='read'?1900:action?.tick===snapshot.tick&&action.kind==='tune'?1500:1100;
    receive({...value,previousSnapshots:undefined,historyGap:false,snapshot,stepDurationMs,
      scene:snapshot.lifecycle==='result'?'result':snapshot.lifecycle==='intermission'?'intermission':snapshot.dangerPermille>=800?'danger':'normal',
      audio:{muted:true,voices:[],captions:[]}});
  }
  latestSource=value;window.__MAZE_SOURCE_TICK__=value.snapshot.tick;
  if(scene)scene.update(value);else update(value,{});
}
function update(value,status={}){
  if(!value?.snapshot||!Array.isArray(value.snapshot.cells))throw new Error('Invalid public frame');
  const s=value.snapshot,a=s.adventure,reset=lastRun!==s.runToken;
  if(reset){lastRun=s.runToken;revealed.clear();lastAction=-1;lastEvent='';previous=null;presentedBridgeOpen=false;lastCheckpointPhase='clear';}
  frame=value;presentationStatus=status;window.__MAZE_PUBLIC_STATE__=s;
  const guardian=visibleGuardianMode(s),mode=guardian?.mode??'clear';$('broadcast').dataset.threat=mode;
  const displayInscriptions=(a?.inscriptions??[]).map(c=>status.readingPending&&c.cell===s.currentCell?{...c,read:false,fact:undefined}:c);
  const clues=displayInscriptions.filter(c=>c.read),knownClues=a?.inscriptions?.length??0;
  const dials=a?.dials??[],bridge=a?.bridge,bridgeOpen=bridge?.open===true&&!status.bridgePending;
  const ballast=ballastPresentation(s,status);
  const currentDistrict=(a?.landmarks??[]).find(l=>l.cells.includes(s.currentCell));
  text('district-title',currentDistrict?.title??a?.title??'The drowned observatory');
  if(currentDistrict&&!revealed.has(currentDistrict.id)){revealed.add(currentDistrict.id);locationReveal(currentDistrict.title);}
  let goal='Discover the waterworks',detail='Follow unfamiliar passages. Look for inscriptions and a way through.';
  if(clues.length===1){goal='Find the second inscription';detail='One clue is understood. The other wheel still holds a secret.';}
  if(clues.length>=2){goal='Restore the tide bridge';detail='Use the inscriptions to align the two ancient sluice wheels.';}
  if(ballast){goal=ballast.goal;detail=ballast.detail;}
  if(status.bridgePending){goal=status.tuningPending?'Finish aligning the wheel':'Watch the tide bridge';detail=status.tuningPending?'Pip is turning the wheel to its learned setting.':'The aligned wheels are lowering the passage across the water.';}
  if(ballast&&status.bridgePending){goal=status.ballastPending?'Settle the ballast load':'Watch the counterweight bridge';detail=status.ballastPending?'The load is still settling onto its pressure bed.':'The weighted beds have released the passage across the water.';}
  if(bridgeOpen){goal='Find a way home';detail='The waterworks have answered. Explore the passage beyond the bridge.';}
  if(s.exitCell!==null){goal='Reach the harbour refuge';detail='Pip has discovered shelter beyond the bridge. The last passage lies ahead.';}
  if(mode==='pursue'){goal='Break Thornback’s line of sight';detail='The guardian has spotted Pip. Find cover or another route.';}
  else if(mode==='investigate'){goal='Keep clear of the search';detail='Thornback is investigating a disturbance nearby.';}
  if(a?.hidden){goal=status.moving?'Reach cover':'Wait in cover';detail=status.moving?'Pip is moving into a sheltered patch.':mode==='search'?'Pip is concealed. Thornback is searching the last known trail.':mode==='pursue'?'Pip has reached cover. The guardian is still close.':'Pip is waiting in cover for a safer moment to move.';}
  const checkpointAway=['out','hold'].includes(status.checkpointPhase),checkpointReturning=status.checkpointPhase==='in'||status.recovering;
  if(checkpointAway){goal='A setback in the ruins';detail='Pip must return to the last safe lantern. His discoveries are remembered.';}
  else if(checkpointReturning){goal='Regaining footing at the lantern';detail='Pip kept the clues he discovered. A safer approach is needed.';}
  if(s.result&&!status.resultPending){goal=s.result.reason==='escape'?'Safe at the harbour':'The attempt has ended';detail=s.result.reason==='escape'?(ballast?'Pip restored the old ballast works and reached the harbour refuge.':'Pip found his way through the forgotten observatory and reached the refuge.'):'Another arrangement of the ruins is ahead.';}
  text('goal-title',goal);text('objective',detail);text('goal-label',mode==='pursue'?'THE GUARDIAN IS CLOSE':'PIP’S EXPEDITION');
  const labels={'exploring':'Exploring an unfamiliar passage','following-clue':'Following a discovered clue','evading-threat':'Choosing a safer route','revising-map':'Reconsidering the route','searching-exit':'Heading toward the known exit','unlocking-route':'Opening the way','fallback':'Searching for a route','escaped':'The expedition is complete','solving-mechanism':'Aligning the sluice wheels','reading-inscription':'Reading the inscription','hiding':'Waiting in cover'};
  text('intent',checkpointAway?'Returning to the last safe lantern':checkpointReturning?'Gathering courage for another approach':status.resultPending?'Approaching the harbour refuge':status.readingPending?(ballast?ballast.intent:'Opening the inscription to study its marks'):a?.hidden?(status.moving?'Moving toward cover':'Concealed among the reeds'):status.ballastPending?ballast.intent:a?.activity?.tick===s.tick&&!['travel','recover'].includes(a.activity.kind)?(ballast?.completionCaption??a.activity.label):(ballast&&s.intent.mode==='solving-mechanism'?ballast.intent:labels[s.intent.mode]??s.intent.explanation));
  text('clue-count',ballast?ballast.clueCount:clues.length?`${clues.length} inscription${clues.length===1?'':'s'} understood`:knownClues?'An unread inscription is nearby':'No inscriptions read');
  text('mechanism-state',status.ballastPending?ballast.mechanismState:bridgeOpen?'The tide bridge is open':status.bridgePending?'The tide bridge is lowering':ballast?ballast.mechanismState:dials.length?dials.map(d=>`${d.symbol==='tide'?'Tide':'Sun'} ${status.tuningPending&&d.cell===s.currentCell?'turning':roman[d.setting]??d.setting}`).join(' · '):'The mechanisms are silent');
  text('tick',s.tick);text('progress',`${Math.floor(s.progressPermille/10)}%`);
  // A completed interaction is not the instruction for the next one. In
  // particular, consecutive turns must not retain the previous wheel setting
  // beneath the new physical turn and its current objective.
  if(captionAction!==null&&a?.activity?.tick!==captionAction)clearCaption();
  if(status.checkpointPhase!==lastCheckpointPhase){
    if(status.checkpointPhase==='out')announce('A setback. Pip must return to the last safe lantern.',5600,'checkpoint');
    if(status.checkpointPhase==='in')announce('Back at the safe lantern, Pip gathers himself for another approach.',5600,'checkpoint');
    lastCheckpointPhase=status.checkpointPhase??'clear';
  }
  if(a?.activity&&a.activity.tick!==lastAction&&!status.readingPending&&!status.tuningPending&&!status.ballastPending
    &&!(a.activity.kind==='recover'&&(checkpointAway||checkpointReturning))){
    lastAction=a.activity.tick;
    if(a.activity.kind!=='travel'&&!(a.activity.kind==='hide'&&status.moving))announce(ballast?.completionCaption??completedActionCaption(a.activity,a),5600,a.activity.kind,a.activity.tick);
  }
  if(captionKind==='hide'&&(!a?.hidden||status.moving))clearCaption();
  if(previous?.adventure?.bridge&&!presentedBridgeOpen&&bridgeOpen)announce(ballast?'The ballast settles. The counterweight bridge opens.':'The wheels align. A passage opens across the water.',6500);
  if(guardian?.mode==='pursue'&&visibleGuardianMode(previous)?.mode!=='pursue'&&!checkpointAway&&!checkpointReturning)announce('Thornback has seen the lantern.');
  const event=value.audio?.captions?.at(-1);
  if(event&&event!==lastEvent&&!status.resultPending){lastEvent=event;if(!a?.activity||a.activity.kind==='travel')announce(event);}
  if(reset)announce(s.tick===0?'A new tide. An unfamiliar arrangement of the ruins.':'Following Pip’s expedition through the waterworks.');
  renderNotes(a?{...s,adventure:{...a,inscriptions:displayInscriptions}}:s,ballast);
  audio.update(value,soundStatus(status,value));
  if($('map-panel').open)drawMinimap($('minimap'),s,settings.highContrast);
  if(fallback)drawMinimap(fallback,s,settings.highContrast);
  previous=s;presentedBridgeOpen=bridgeOpen;refreshCard();
}
function degrade(){
  renderState='fallback';$('graphics-status').hidden=false;
  if(!fallback){fallback=document.createElement('canvas');fallback.id='maze-fallback';fallback.setAttribute('aria-label','Live map of discovered passages');canvas.after(fallback);}
  if(frame)drawMinimap(fallback,frame.snapshot,settings.highContrast);
}
async function initializeScene(){
  if(stopped||initialising)return;initialising=true;
  try{const {createMazeScene,preloadAdventureSurfaces,releaseAdventureSurfaces}=await import('./adventure-scene.js');
    releaseSurfaceAssets=releaseAdventureSurfaces;
    await preloadAdventureSurfaces();if(stopped){releaseSurfaceAssets();return;}
    scene=createMazeScene(canvas,settings,status=>{if(status==='recovering')degrade();else{renderState='ready';fallback?.remove();fallback=null;$('graphics-status').hidden=true;}});
    sceneGeneration++;
    scene.setCameraMode(cameraMode);if(latestSource)scene.update(latestSource);renderState='ready';fallback?.remove();fallback=null;$('graphics-status').hidden=true;
  }catch(error){console.warn('Maze 3D initialization failed',error.name,error.message);scene?.dispose();scene=null;releaseSurfaceAssets?.();degrade();}
  finally{initialising=false;}
}
async function poll(){
  if(stopped)return;request=new AbortController();const timer=setTimeout(()=>request?.abort(),6000);
  const cursor=latestSource?.snapshot;
  const since=cursor?`&run=${encodeURIComponent(cursor.runToken)}&after=${cursor.revision}`:'';
  try{const response=await fetch(`/maze/state?w=${innerWidth}&h=${innerHeight}${since}`,{cache:'no-store',signal:request.signal});if(!response.ok)throw new Error('Source unavailable');
    const value=await response.json();failed=0;receive(value);networkMessage='AUTONOMOUS EXPEDITION';
  }catch(error){if(!stopped){failed++;networkMessage='RECONNECTING';console.warn('Maze view connection',error.name);refreshCard();}}
  finally{clearTimeout(timer);request=null;if(!stopped)pollTimer=setTimeout(poll,180);}
  $('connection').lastChild.textContent=` ${networkMessage}`;document.querySelector('.place').dataset.connection=failed?'lost':'live';
}
function startPreview(){
  try{sourceWorker=new Worker('/maze/adventure-worker.js',{name:'Tideglass autonomous preview'});}
  catch{sourceFault='The browser expedition could not start. Reload to try again.';refreshCard();return;}
  sourceWorker.onmessage=event=>{
    const message=event.data;
    if(stopped)return;
    if(message?.type==='frame'){failed=0;receive(message.frame);networkMessage='AUTONOMOUS PREVIEW';$('connection').lastChild.textContent=` ${networkMessage}`;}
    else if(message?.type==='fault'){sourceFault=String(message.message);refreshCard();}
  };
  sourceWorker.onerror=()=>{sourceFault='The browser expedition has paused. Reload to begin again.';refreshCard();};
  sourceWorker.postMessage({type:'start',chapter:query.get('chapter')==='ballast'?'ballast':'adventure',width:innerWidth,height:innerHeight});
}
function animate(now){if(stopped)return;try{scene?.render(now);const shown=scene?.presentation?.();if(shown){
    const key=[shown.frame.snapshot.publicChecksum,shown.frame.scene,shown.status.moving,shown.status.resultPending,shown.status.readingPending,shown.status.tuningPending,shown.status.ballastPending,shown.status.bridgePending,shown.status.recovering,shown.status.checkpointPhase,sceneGeneration,!!sourceFault,failed>0].join(':');
    if(key!==lastPresentationKey){lastPresentationKey=key;update(shown.frame,shown.status);}
    audio.observeMotion(soundStatus(shown.status,shown.frame));
    window.__MAZE_AUDIO__=audio.diagnostics();
  }}catch(error){console.warn('Maze rendering failed',error.name,error.message);scene?.dispose();scene=null;if(latestSource)update(latestSource,{});degrade();}
  $('caption-wrap').dataset.active=String(now<captionUntil);raf=requestAnimationFrame(animate);}
$('sound-toggle').addEventListener('click',async()=>{const button=$('sound-toggle');button.disabled=true;try{await audio.setEnabled(settings.muted);settings.muted=!settings.muted;applySettings();}catch{announce('Sound is unavailable. The adventure remains captioned.');}finally{button.disabled=false;}});
$('camera-toggle').addEventListener('click',()=>{cameraMode=cameraMode==='follow'?'overview':cameraMode==='overview'?'detail':'follow';scene?.setCameraMode(cameraMode);pressed('camera-toggle',cameraMode!=='follow',`${cameraMode} camera · switch view`);});
$('restore-interface').addEventListener('click',()=>{settings.cleanFeed=false;applySettings();});
for(const [id,key]of [['motion-toggle','reducedMotion'],['contrast-toggle','highContrast'],['feed-toggle','cleanFeed']])$(id).addEventListener('click',()=>{settings[key]=!settings[key];applySettings();});
$('fullscreen-toggle').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('broadcast').requestFullscreen();}catch{announce('Fullscreen is unavailable in this viewer.');}});
$('map-panel').addEventListener('toggle',()=>{if(frame&&$('map-panel').open)drawMinimap($('minimap'),frame.snapshot,settings.highContrast);});
$('retry-3d').addEventListener('click',()=>{if(initialising)return;scene?.dispose();scene=null;const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;initializeScene();});
addEventListener('resize',()=>{scene?.resize();sourceWorker?.postMessage({type:'viewport',width:innerWidth,height:innerHeight});},{passive:true});
addEventListener('keydown',event=>{if(event.key==='Escape'){if(settings.cleanFeed){settings.cleanFeed=false;applySettings();}const open=document.activeElement?.closest('details[open]')??document.querySelector('details[open]');if(open){open.open=false;open.querySelector('summary').focus();}}});
addEventListener('pagehide',()=>{stopped=true;clearTimeout(pollTimer);clearTimeout(revealTimer);request?.abort();sourceWorker?.terminate();cancelAnimationFrame(raf);scene?.dispose();releaseSurfaceAssets?.();audio.dispose();},{once:true});
addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
applySettings();refreshCard();initializeScene();if(browserPreview)startPreview();else poll();raf=requestAnimationFrame(animate);
