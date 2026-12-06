/**
 * Tideglass original sound design, v2 — generated PCM, no recordings or music.
 * Copyright (c) 2026 AI Games contributors. This file and its generated audio
 * are offered under CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/).
 * The dedication applies only to this original file and its generated audio.
 *
 * Presentation consumes public facts; it cannot issue a game command. In
 * particular, authority ticks, currentCell changes, danger scores and remembered
 * guardian positions never create footfalls or invisible threat sounds.
 */
export const ADVENTURE_AUDIO_VERSION='tideglass-original-2-ballast';
const RATE=24000,TAU=Math.PI*2,VOICE_LIMIT=12,SEEN_LIMIT=384,GUARDIAN_LIMIT=8;
const STEP_DISTANCE=.48; // Two contacts per .96 world-unit presented gait cycle.
const BALLAST_LEASE=.14,BALLAST_EPSILON=.00001,BALLAST_MAX_DRAW=1.25/3.2;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const BUS_LEVELS={ambience:.27,foley:.74,material:.76,guardian:.47,outcome:.79};
const CUE={
  read:{buffer:'read',bus:'material',level:.31,priority:5,cooldown:.65},
  tune:{buffer:'tide-turn',bus:'material',level:.39,priority:6,cooldown:.36},
  open:{buffer:'opening',bus:'material',level:.49,priority:8,cooldown:2.4},
  setback:{buffer:'setback',bus:'outcome',level:.43,priority:9,cooldown:1.15},
  parry:{buffer:'parry',bus:'material',level:.49,priority:9,cooldown:.55},
  result:{buffer:'release',bus:'outcome',level:.44,priority:10,cooldown:3},
};

// This fixed cosmetic generator is entirely separate from simulation RNG.
function random(seed){let state=seed>>>0;return()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return(state>>>0)/4294967296;};}
function noiseCloud(data,{seed=1,at=0,duration=.3,low=90,high=2500,level=1,attack=.005,decay=.12}={}){
  const next=random(seed),start=Math.round(at*RATE),length=Math.min(data.length-start,Math.ceil(duration*RATE));
  const a=1-Math.exp(-TAU*high/RATE),b=1-Math.exp(-TAU*low/RATE);let upper=0,lower=0;
  for(let i=0;i<length;i++){
    const t=i/RATE,n=next()*2-1;upper+=a*(n-upper);lower+=b*(n-lower);
    const edge=Math.min(1,(length-i)/(RATE*.035));
    const envelope=(1-Math.exp(-t/attack))*Math.exp(-t/decay)*edge;
    data[start+i]+=(upper-lower)*envelope*level;
  }
}
function modes(data,{at=0,notes=[],attack=.003,glide=0,seed=12}={}){
  const next=random(seed),start=Math.round(at*RATE);
  for(const [frequency,level,decay]of notes){
    const phase=next()*TAU;
    for(let i=start;i<data.length;i++){
      const t=(i-start)/RATE;if(t>decay*9)break;
      const edge=Math.min(1,(data.length-i)/(RATE*.04));
      const bend=glide*(1-Math.exp(-t*7))/7;
      data[i]+=Math.sin(phase+TAU*frequency*(t+bend))*level*(1-Math.exp(-t/attack))*Math.exp(-t/decay)*edge;
    }
  }
}
function finish(data,peak=.8){
  let mean=0;for(let i=0;i<data.length;i++)mean+=data[i];mean/=data.length;
  let largest=0;
  for(let i=0;i<data.length;i++){
    const edge=Math.min(1,i/(RATE*.002),(data.length-1-i)/(RATE*.012));
    data[i]=(data[i]-mean)*Math.max(0,edge);largest=Math.max(largest,Math.abs(data[i]));
  }
  const scale=largest?peak/largest:1;for(let i=0;i<data.length;i++)data[i]*=scale;
}
function materialBuffer(context,duration,draw){
  const buffer=context.createBuffer(1,Math.ceil(duration*RATE),RATE),data=buffer.getChannelData(0);
  draw(data);finish(data);return buffer;
}
function textureBuffer(context,seconds,kind,seed,channels=2){
  const length=Math.ceil(seconds*RATE),overlap=Math.round(.65*RATE);
  const buffer=context.createBuffer(channels,length,RATE);
  for(let channel=0;channel<channels;channel++){
    const raw=new Float32Array(length+overlap),next=random(seed+channel*127);let deep=0,body=0,air=0;
    for(let i=0;i<raw.length;i++){
      const n=next()*2-1,t=i/RATE;deep+=.008*(n-deep);body+=.055*(n-body);air+=.24*(n-air);
      const swell=.64+.16*Math.sin(TAU*t/seconds+.9*channel)+.10*Math.sin(TAU*3*t/seconds+1.2);
      if(kind==='water')raw[i]=(deep*1.15+(body-deep)*.36+(air-body)*.045)*swell;
      else if(kind==='guardian'){
        const breath=Math.pow(.5+.5*Math.sin(TAU*t/seconds-.8),2);
        raw[i]=(deep*.9+(body-deep)*.5+(air-body)*.08)*(.22+.78*breath);
      }else raw[i]=(deep*.43+(body-deep)*.72+(air-body)*.08)*swell;
    }
    // Overlap into the generated continuation: the loop boundary has no jump.
    const data=buffer.getChannelData(channel);let peak=0;
    for(let i=0;i<length;i++){
      const u=Math.min(1,i/overlap);data[i]=i<overlap?raw[length+i]*(1-u)+raw[i]*u:raw[i];
      peak=Math.max(peak,Math.abs(data[i]));
    }
    const scale=.54/(peak||1);for(let i=0;i<length;i++)data[i]*=scale;
  }
  return buffer;
}
function roomImpulse(context){
  // ConvolverNode requires its impulse's rate to equal the context's rate;
  // unlike AudioBufferSourceNode, it does not resample a lower-rate buffer.
  const impulseRate=context.sampleRate,coefficient=1-Math.exp(-TAU*900/impulseRate);
  const buffer=context.createBuffer(2,Math.ceil(1.65*impulseRate),impulseRate);
  for(let channel=0;channel<2;channel++){
    const data=buffer.getChannelData(channel),next=random(721+channel*139);let low=0;
    for(let i=Math.round(.032*impulseRate);i<data.length;i++){
      const t=i/impulseRate;low+=coefficient*(next()*2-1-low);
      data[i]=low*.012*Math.sqrt(RATE/impulseRate)*Math.exp(-t*5.8)*Math.min(1,(1.65-t)/.08);
    }
    const taps=channel===0?[.029,.051,.089,.137,.223]:[.037,.064,.101,.169,.263];
    taps.forEach((time,index)=>{data[Math.round(time*impulseRate)]+=.24*Math.pow(.58,index);});
  }
  return buffer;
}
function ballastTexture(context,seconds,kind,mass=1){
  // Newly generated iron contact: broad bearing rumble and quiet abrasive
  // upper grain. No pitched oscillator, musical interval or reward motif.
  const length=Math.ceil(seconds*RATE),overlap=Math.round(.28*RATE),raw=new Float32Array(length+overlap);
  const next=random(kind==='crank'?19031:18491+mass*911);let deep=0,body=0,grain=0;
  const low=1-Math.exp(-TAU*(mass===2?45:68)/RATE),mid=1-Math.exp(-TAU*330/RATE),high=1-Math.exp(-TAU*1850/RATE);
  for(let i=0;i<raw.length;i++){
    const n=next()*2-1,t=i/RATE;deep+=low*(n-deep);body+=mid*(n-body);grain+=high*(n-grain);
    const rough=.73+.09*Math.sin(TAU*2.19*t)+.07*Math.sin(TAU*5.37*t+.8);
    raw[i]=kind==='crank'?((body-deep)*.66+(grain-body)*.14)*rough
      :(deep*(mass===2?.72:.38)+(body-deep)*.82+(grain-body)*.10)*rough;
  }
  const buffer=context.createBuffer(1,length,RATE),data=buffer.getChannelData(0);let mean=0,peak=0;
  for(let i=0;i<length;i++){
    const u=Math.min(1,i/overlap);data[i]=i<overlap?raw[length+i]*(1-u)+raw[i]*u:raw[i];mean+=data[i];
  }
  mean/=length;for(let i=0;i<length;i++){data[i]-=mean;peak=Math.max(peak,Math.abs(data[i]));}
  const scale=.54/(peak||1);for(let i=0;i<length;i++)data[i]*=scale;
  return buffer;
}
function createBank(context){
  const bank={wind:textureBuffer(context,9.73,'wind',281),water:textureBuffer(context,13.31,'water',12331),
    presence:textureBuffer(context,5.89,'guardian',803,1),room:roomImpulse(context)};
  for(let variant=0;variant<5;variant++)bank[`step-${variant}`]=materialBuffer(context,.31+variant*.011,data=>{
    noiseCloud(data,{seed:914+variant*71,low:130,high:2600+variant*130,level:1.6,decay:.032});
    noiseCloud(data,{seed:131+variant*79,at:.043+variant*.004,duration:.23,low:450,high:4200,level:.48,attack:.007,decay:.055});
    modes(data,{seed:71+variant,notes:[[113+variant*5,.15,.024],[231+variant*9,.09,.031],[437+variant*7,.035,.023]]});
  });
  bank.read=materialBuffer(context,1.6,data=>{
    noiseCloud(data,{seed:610,low:620,high:3900,level:.55,attack:.04,decay:.2,duration:.83});
    noiseCloud(data,{seed:614,at:.22,low:200,high:1800,level:.26,attack:.05,decay:.11,duration:.6});
    modes(data,{at:.19,attack:.011,notes:[[623,.085,.38],[987,.04,.3],[1437,.022,.23],[2367,.008,.12]]});
  });
  for(const [symbol,base]of [['tide',132],['sun',171]])bank[`${symbol}-turn`]=materialBuffer(context,1.48,data=>{
    noiseCloud(data,{seed:base,low:65,high:1200,level:.8,attack:.075,decay:.4,duration:1.02});
    noiseCloud(data,{seed:base+21,at:.23,low:230,high:2700,level:.48,attack:.07,decay:.24,duration:.69});
    [.04,.29,.63].forEach((at,index)=>{
      noiseCloud(data,{seed:base+index*37,at,duration:.15,low:160,high:3400,level:.65-index*.1,decay:.025});
      modes(data,{at,seed:base+index,notes:[[base,.16,.09],[base*2.37,.055,.13],[base*4.13,.035,.08]]});
    });
    modes(data,{at:.72,notes:[[base*.78,.22,.18],[base*1.93,.08,.25],[base*3.72,.025,.13]]});
  });
  bank.opening=materialBuffer(context,3.9,data=>{
    noiseCloud(data,{seed:215,low:28,high:620,level:.85,attack:.12,decay:1.15,duration:3.1});
    noiseCloud(data,{seed:216,at:.22,low:180,high:2000,level:.4,attack:.2,decay:.63,duration:1.95});
    [.09,.37,.78,1.23,1.81].forEach((at,index)=>{
      noiseCloud(data,{seed:217+index,at,low:90,high:1900,level:.65,decay:.06,duration:.24});
      modes(data,{at,notes:[[74+index*2,.18,.13],[197,.065,.19],[416,.022,.1]],seed:index+230});
    });
    noiseCloud(data,{seed:226,at:1.32,low:150,high:2800,level:.45,attack:.35,decay:.7,duration:2.5});
    modes(data,{at:2.06,notes:[[69,.32,.28],[118,.19,.32],[267,.07,.24],[514,.02,.39]]});
  });
  bank.armour=materialBuffer(context,.71,data=>{
    noiseCloud(data,{seed:386,low:120,high:1700,level:.9,attack:.013,decay:.095,duration:.48});
    modes(data,{glide:-.035,notes:[[83,.2,.09],[176,.08,.15],[361,.025,.11]]});
    noiseCloud(data,{seed:387,at:.13,low:460,high:2600,level:.13,attack:.017,decay:.07,duration:.3});
  });
  bank.parry=materialBuffer(context,1.28,data=>{
    noiseCloud(data,{seed:907,low:450,high:5300,level:.8,decay:.033,duration:.2});
    modes(data,{notes:[[221,.14,.12],[581,.12,.23],[1043,.07,.25],[1738,.025,.18],[2969,.012,.08]],glide:-.03});
    noiseCloud(data,{seed:908,at:.055,low:140,high:2300,level:.48,attack:.017,decay:.19,duration:.85});
  });
  bank.setback=materialBuffer(context,1.85,data=>{
    noiseCloud(data,{seed:1106,low:90,high:2400,level:.75,attack:.013,decay:.18,duration:.95});
    modes(data,{at:.035,notes:[[88,.27,.11],[163,.12,.17],[277,.05,.24]]});
    noiseCloud(data,{seed:1107,at:.28,low:250,high:1300,level:.18,attack:.08,decay:.23,duration:1.1});
    modes(data,{at:.38,attack:.03,notes:[[447,.018,.36],[713,.01,.26]]});
  });
  bank.stone=materialBuffer(context,3.7,data=>{
    noiseCloud(data,{seed:431,low:60,high:640,level:.31,attack:.28,decay:.62,duration:2.8});
    modes(data,{attack:.23,glide:-.009,notes:[[128,.15,.7],[209,.09,.56],[387,.035,.48],[684,.009,.29]]});
  });
  bank.release=materialBuffer(context,4.4,data=>{
    noiseCloud(data,{seed:7201,low:90,high:1850,level:.18,attack:.19,decay:.68,duration:3.2});
    modes(data,{at:.09,attack:.055,notes:[[146.8,.19,1.22],[220.1,.11,1.15],[392.3,.055,.96],[587.8,.025,.79],[865.4,.012,.6]]});
    noiseCloud(data,{seed:7202,at:.04,low:290,high:3300,level:.16,attack:.02,decay:.09,duration:.43});
  });
  bank.unfinished=materialBuffer(context,2.9,data=>{
    noiseCloud(data,{seed:7211,low:110,high:1700,level:.2,attack:.12,decay:.42,duration:2.2});
    modes(data,{attack:.08,notes:[[107,.2,.53],[198,.06,.62],[463,.013,.35]]});
  });
  // Append the optional chapter palette so every original resonance buffer
  // retains its waveform, order, bus, and level exactly.
  bank['wheel-roll-1']=ballastTexture(context,2.17,'wheel',1);
  bank['wheel-roll-2']=ballastTexture(context,2.53,'wheel',2);
  bank['winch-bed']=ballastTexture(context,1.79,'crank');
  for(let variant=0;variant<2;variant++)bank[`winch-tooth-${variant}`]=materialBuffer(context,.23+variant*.04,data=>{
    noiseCloud(data,{seed:19093+variant*19,low:270,high:2900,level:1,attack:.0015,decay:.011,duration:.11});
    modes(data,{seed:19141+variant,attack:.0015,notes:[[177+variant*13,.13,.024],[461+variant*29,.052,.032],[1291+variant*71,.015,.018]]});
    noiseCloud(data,{seed:19213+variant*23,at:.032,duration:.11,low:120,high:1300,level:.32,attack:.003,decay:.023});
  });
  for(let mass=1;mass<=2;mass++)bank[`load-settle-${mass}`]=materialBuffer(context,mass===1?.81:1.03,data=>{
    const base=mass===1?97:68;
    noiseCloud(data,{seed:19711+mass*101,low:45,high:1100,level:1,attack:.004,decay:.071,duration:.44});
    modes(data,{seed:19801+mass,attack:.004,notes:[[base,.25,.084],[base*2.31,.10,.11],[base*4.73,.027,.071]]});
    noiseCloud(data,{seed:19903+mass,at:.11,duration:.31,low:180,high:2600,level:.33,attack:.008,decay:.049});
    modes(data,{at:.12,seed:20011+mass,notes:[[base*1.17,.06,.047],[base*3.89,.024,.08]]});
  });
  return bank;
}

function smooth(parameter,value,at,seconds=.09){
  if(typeof parameter.cancelAndHoldAtTime==='function')parameter.cancelAndHoldAtTime(at);
  else{parameter.cancelScheduledValues(at);parameter.setValueAtTime(parameter.value,at);}
  parameter.linearRampToValueAtTime(value,at+seconds);
}
function createMixer(context,bank,offline=false){
  const voices=new Set(),buses={},sends={};let peakVoices=0,dropped=0,stolen=0,disposed=false;
  const sum=context.createGain(),highpass=context.createBiquadFilter(),compressor=context.createDynamicsCompressor();
  const ceiling=context.createWaveShaper(),gate=context.createGain(),output=context.createGain();
  highpass.type='highpass';highpass.frequency.value=36;highpass.Q.value=.65;
  compressor.threshold.value=-17;compressor.knee.value=12;compressor.ratio.value=6;
  compressor.attack.value=.004;compressor.release.value=.22;
  // Soft saturation is a final guard. Ordinary cues are mixed below this bend;
  // it is not a substitute for the offline/live capture-chain measurements.
  const curve=new Float32Array(2049);
  for(let i=0;i<curve.length;i++){
    const x=(i/(curve.length-1))*2-1;curve[i]=.82*Math.tanh(x/.82);
  }
  ceiling.curve=curve;ceiling.oversample='2x';gate.gain.value=offline?1:0;output.gain.value=.78;
  sum.connect(highpass);highpass.connect(compressor);compressor.connect(ceiling);ceiling.connect(gate);gate.connect(output);output.connect(context.destination);
  const room=context.createConvolver(),roomGain=context.createGain();room.normalize=false;room.buffer=bank.room;roomGain.gain.value=.32;room.connect(roomGain);roomGain.connect(sum);
  for(const [name,level]of Object.entries(BUS_LEVELS)){
    const bus=context.createGain(),send=context.createGain();bus.gain.value=level;
    send.gain.value=name==='ambience'?.06:name==='foley'?.16:name==='guardian'?.19:.31;
    bus.connect(sum);bus.connect(send);send.connect(room);buses[name]=bus;sends[name]=send;
  }
  function detach(voice,stop=false){
    voices.delete(voice);if(voice.detached)return;voice.detached=true;
    if(stop){try{voice.source.stop(context.currentTime);}catch{}}
    voice.source.onended=null;
    try{voice.source.disconnect();voice.gain.disconnect();voice.pan?.disconnect();}catch{}
  }
  function play(name,{at=context.currentTime,level=.3,bus='material',priority=4,pan=0,rate=1,loop=false,duration,offset=0,attack=.006,release=.035}={}){
    if(disposed||!bank[name]||!buses[bus])return null;
    // Offline scheduling removes expired voices from budget accounting without
    // disconnecting their graph before startRendering has rendered them.
    for(const old of voices)if(old.endAt<=at){if(offline)voices.delete(old);else detach(old);}
    if(voices.size>=VOICE_LIMIT){
      let candidate=null;for(const voice of voices)if(!candidate||voice.priority<candidate.priority)candidate=voice;
      if(!candidate||candidate.priority>=priority){dropped++;return null;}
      if(offline){candidate.source.stop(at);candidate.endAt=at;voices.delete(candidate);}
      else detach(candidate,true);
      stolen++;
    }
    const source=context.createBufferSource(),gain=context.createGain();source.buffer=bank[name];source.loop=loop;
    source.playbackRate.value=clamp(rate,.75,1.25);
    const panNode=typeof context.createStereoPanner==='function'?context.createStereoPanner():null;
    if(panNode)panNode.pan.value=clamp(pan,-.7,.7);
    source.connect(gain);if(panNode){gain.connect(panNode);panNode.connect(buses[bus]);}else gain.connect(buses[bus]);
    const endAt=loop&&duration===undefined?Infinity:at+(duration??bank[name].duration/source.playbackRate.value);
    gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(clamp(level,0,.7),at+attack);
    if(Number.isFinite(endAt)){
      gain.gain.setValueAtTime(clamp(level,0,.7),Math.max(at+attack,endAt-release));
      gain.gain.linearRampToValueAtTime(0,endAt);
    }
    const voice={source,gain,pan:panNode,priority,endAt,detached:false,lastControl:at,level,panValue:pan};
    voices.add(voice);peakVoices=Math.max(peakVoices,voices.size);
    source.onended=()=>detach(voice);source.start(at,clamp(offset,0,Math.max(0,bank[name].duration-.02)));
    if(Number.isFinite(endAt))source.stop(endAt+.012);
    return voice;
  }
  function control(voice,level,pan,at=context.currentTime){
    if(!voice||voice.detached||at-voice.lastControl<.075)return;
    if(Math.abs(level-voice.level)>.005){smooth(voice.gain.gain,clamp(level,0,.7),at,.14);voice.level=level;}
    if(voice.pan&&Math.abs(pan-voice.panValue)>.025){smooth(voice.pan.pan,clamp(pan,-.7,.7),at,.16);voice.panValue=pan;}
    voice.lastControl=at;
  }
  function stop(voice,seconds=.035,at=context.currentTime){
    if(!voice||voice.detached)return;
    if(seconds<=0){detach(voice,true);return;}
    smooth(voice.gain.gain,0,at,seconds);voice.level=0;voice.endAt=Math.min(voice.endAt,at+seconds);
    try{voice.source.stop(voice.endAt+.012);}catch{}
  }
  function renew(voice,{level,pan=0,rate=1},at=context.currentTime){
    // A motion source has a short lease, renewed only by a fresh draw with
    // real displacement. The audio thread ends it even if JS stops drawing.
    if(!voice||voice.detached||voice.endAt<=at)return false;
    const value=clamp(level,0,.7),endAt=at+BALLAST_LEASE;
    smooth(voice.gain.gain,value,at,.018);
    voice.gain.gain.setValueAtTime(value,endAt-.025);voice.gain.gain.linearRampToValueAtTime(0,endAt);
    if(voice.pan&&Math.abs(pan-voice.panValue)>.025){smooth(voice.pan.pan,clamp(pan,-.7,.7),at,.06);voice.panValue=pan;}
    smooth(voice.source.playbackRate,clamp(rate,.75,1.25),at,.045);
    voice.level=value;voice.lastControl=at;voice.endAt=endAt;
    voice.source.stop(endAt+.012);return true;
  }
  function silence(){
    gate.gain.cancelScheduledValues(context.currentTime);gate.gain.setValueAtTime(0,context.currentTime);
    for(const voice of voices)detach(voice,true);
    // Replacing the impulse clears its old convolution history on reactivation.
    room.buffer=null;
  }
  function activate(){if(disposed)return;room.buffer=bank.room;smooth(gate.gain,1,context.currentTime,.2);}
  function duck(at,seconds=1){
    const gain=buses.ambience.gain;gain.cancelScheduledValues(at);gain.setValueAtTime(gain.value,at);
    gain.linearRampToValueAtTime(BUS_LEVELS.ambience*.5,at+.06);gain.setValueAtTime(BUS_LEVELS.ambience*.5,at+seconds);
    gain.linearRampToValueAtTime(BUS_LEVELS.ambience,at+seconds+.75);
  }
  function dispose(){
    if(disposed)return;silence();disposed=true;
    for(const node of [sum,highpass,compressor,ceiling,gate,output,room,roomGain,...Object.values(buses),...Object.values(sends)])try{node.disconnect();}catch{}
    ceiling.curve=null;
  }
  return {play,control,stop,renew,silence,activate,duck,dispose,has:voice=>!!voice&&voices.has(voice)&&!voice.detached,
    diagnostics:()=>({voices:voices.size,peakVoices,droppedVoices:dropped,stolenVoices:stolen})};
}

function playAccent(mixer,kind,at,{pan=0,symbol='tide',escaped=true,levelScale=1}={}){
  const cue=CUE[kind];if(!cue)return null;
  const name=kind==='tune'?(symbol==='sun'?'sun-turn':'tide-turn'):kind==='result'?(escaped?'release':'unfinished'):cue.buffer;
  const voice=mixer.play(name,{...cue,at,pan,level:cue.level*clamp(levelScale,.25,1)});
  if(voice&&['open','setback','parry','result'].includes(kind))mixer.duck(at,kind==='result'?2.2:kind==='open'?1.6:.7);
  return voice;
}

/**
 * Host contract:
 *   update(publicFrame, presentedStatus) after a public frame has been drawn;
 *   observeMotion(presentedStatus) once after every actual successful draw.
 *
 * status: {runToken, frameId, moving, travelDistance, relocated, covered,
 * resultPending, interactionKind, interactionPhase, explorerPosition,
 * cameraPosition, cameraTarget, guardians:[{id,cell,visible,inFrame,position,
 * travelDistance}], ballastPending, ballastPhase,
 * ballastMotion:{kind,id,tick,fromCell,toCell,mass,progress,phase,winchCell,
 * currentlyVisible,lastSeenTick,position:{x,y,z}}}. The ballast descriptor is
 * read AFTER actual prop movement; progress is the actual 0..1 displacement.
 * It survives at least one stopped draw at phase 1. A cancelled action is null.
 * Distance is per draw, in world units, never cumulative.
 * Frame ids must increase within the run. Omit unverifiable spatial fields:
 * their absence suppresses that sound instead of inventing a position.
 */
export function createAdventureAudio(){
  let context=null,bank=null,mixer=null,requested=false,enabled=false,disposed=false,epoch=0,watchdog=null;
  let runToken=null,publicKey='',latest=null,previousBridge=null,lastError=null,bufferBytes=0,bufferCount=0;
  let lastDrawWall=0,lastFrameId=null,lastStatus=null,lastGeneration=null,sourcePaused=false,nextFoot=-Infinity,stepCarry=0,stepIndex=0;
  let wind=null,water=null,presence=null,presenceId=null,armourCarry=0,nextArmour=0,nextStone=0,stoneIndex=0;
  let ballastState=null,ballastRoll=null,ballastCrank=null,ballastRejected=0;
  let hidden=globalThis.document?.hidden===true;
  const seen=new Set(),pending=[],cooldowns=new Map(),publicGuardians=new Map(),parries=new Map();
  const counts={footstep:0,armour:0,read:0,tune:0,open:0,setback:0,parry:0,result:0,architecture:0,
    ballastRoll:0,ballastCrank:0,ballastRatchet:0,ballastSettle:0};
  const spatial={pan:0,distance:0,attenuation:1};
  let duplicateDraws=0,rejectedDistance=0,pendingDropped=0,staleDraws=0;
  const wallNow=()=>globalThis.performance?.now?.()??Date.now();
  const time=()=>context?.currentTime??0;
  const ready=()=>enabled&&!hidden&&!sourcePaused&&!disposed&&context?.state==='running';
  function remember(key){
    if(seen.has(key))return false;seen.add(key);
    if(seen.size>SEEN_LIMIT)seen.delete(seen.values().next().value);
    return true;
  }
  function clearPresence(seconds=0){mixer?.stop(presence,seconds);presence=null;presenceId=null;armourCarry=0;}
  function stopBeds(seconds=0){mixer?.stop(wind,seconds);mixer?.stop(water,seconds);wind=null;water=null;clearPresence(seconds);}
  function stopBallast(seconds=.018,reset=true){
    mixer?.stop(ballastRoll,seconds);mixer?.stop(ballastCrank,seconds);ballastRoll=null;ballastCrank=null;
    if(reset)ballastState=null;
  }
  function silence(){
    mixer?.silence();wind=null;water=null;presence=null;presenceId=null;armourCarry=0;stepCarry=0;
    ballastRoll=null;ballastCrank=null;ballastState=null;pending.length=0;
  }
  function setSourcePaused(value){
    const next=Boolean(value);if(next===sourcePaused)return;
    sourcePaused=next;
    if(next){silence();lastDrawWall=0;}
    else if(ready()){mixer?.activate();nextStone=time()+16;}
  }
  function onContextState(){
    if(!context||disposed)return;
    if(context.state==='running'&&requested&&!hidden){
      if(!enabled){enabled=true;mixer?.activate();nextStone=time()+16;}
    }else{enabled=false;silence();}
  }
  function initialize(){
    if(context||disposed)return;
    const Constructor=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Constructor)throw new Error('Web Audio is unavailable');
    context=new Constructor({latencyHint:'interactive',sampleRate:48000});
    try{
      bank=createBank(context);bufferCount=Object.keys(bank).length;
      bufferBytes=Object.values(bank).reduce((sum,buffer)=>sum+buffer.length*buffer.numberOfChannels*4,0);
      mixer=createMixer(context,bank);context.addEventListener?.('statechange',onContextState);
    }catch(error){
      mixer?.dispose();mixer=null;bank=null;bufferCount=0;bufferBytes=0;
      const failed=context;context=null;if(failed.state!=='closed')failed.close().catch(()=>{});
      throw error;
    }
    // One bounded lifecycle timer, no sound timers and no scheduling lookahead.
    // An abandoned/stalled canvas cannot leave a guardian or ambience running.
    watchdog=setInterval(()=>{
      if(ready()&&lastDrawWall&&wallNow()-lastDrawWall>1500){stopBeds(.15);stopBallast();stepCarry=0;lastDrawWall=0;staleDraws++;}
    },750);
    watchdog.unref?.();
  }
  async function setEnabled(value){
    if(disposed)return;
    const activation=++epoch;requested=Boolean(value);lastError=null;
    if(!requested){
      enabled=false;silence();
      if(context&&context.state!=='closed')await context.suspend().catch(error=>{lastError=String(error?.message??error);});
      return;
    }
    try{
      initialize();
      if(hidden){enabled=false;return;}
      await context.resume();
      if(disposed||activation!==epoch||!requested)return;
      if(context.state!=='running')throw new Error('Audio activation did not complete');
      if(!enabled){enabled=true;mixer.activate();}
      nextStone=time()+16;stepCarry=0;nextFoot=time();
    }catch(error){
      if(activation===epoch){requested=false;enabled=false;lastError=String(error?.message??error);silence();}
      throw error;
    }
  }
  function onVisibility(){
    hidden=globalThis.document?.hidden===true;
    if(disposed||!context)return;
    if(hidden){
      ++epoch;enabled=false;silence();lastDrawWall=0;
      if(context.state!=='closed')context.suspend().catch(error=>{lastError=String(error?.message??error);});
    }else if(requested){
      const activation=++epoch;
      context.resume().then(()=>{
        if(disposed||activation!==epoch||hidden||!requested)return;
        if(context.state!=='running')throw new Error('Audio device did not resume');
        if(!enabled){enabled=true;mixer.activate();}nextStone=time()+16;stepCarry=0;
      }).catch(error=>{enabled=false;lastError=String(error?.message??error);silence();});
    }
  }
  function queue(kind,key,detail={}){
    if(!remember(key)||!ready())return;
    if(pending.length>=8){pending.shift();pendingDropped++;}
    pending.push({kind,tick:latest.tick,...detail});
  }
  function emit(kind,options={}){
    if(!ready())return false;
    const now=time(),cooldown=CUE[kind]?.cooldown??.3;
    if(now-(cooldowns.get(kind)??-Infinity)<cooldown)return false;
    const voice=playAccent(mixer,kind,now,options);if(!voice)return false;
    counts[kind]++;cooldowns.set(kind,now);nextStone=Math.max(nextStone,now+5);return true;
  }
  function publicGuardian(entry){
    if(!entry||entry.visible!==true||entry.inFrame!==true||!entry.position)return null;
    if(!finite(entry.position.x)||!finite(entry.position.z))return null;
    const known=publicGuardians.get(String(entry.id));
    return known&&known.cell===entry.cell?known:null;
  }
  function positionFor(position,status){
    const explorer=status?.explorerPosition,camera=status?.cameraPosition,target=status?.cameraTarget;
    if(!explorer||!camera||!target||![explorer.x,explorer.z,camera.x,camera.z,target.x,target.z].every(finite))return false;
    const dx=position.x-explorer.x,dz=position.z-explorer.z,rx=camera.z-target.z,rz=target.x-camera.x;
    const rightLength=Math.hypot(rx,rz);if(rightLength<.001)return false;
    spatial.distance=Math.hypot(dx,dz);
    spatial.pan=clamp((dx*rx+dz*rz)/(rightLength*Math.max(3,spatial.distance))*.62,-.62,.62);
    spatial.attenuation=1/(1+spatial.distance*.19);return true;
  }
  function processPending(status={}){
    if(!ready()||!latest)return;
    for(let index=0;index<pending.length;){
      const event=pending[index];let canPlay=false,options={};
      if(event.tick!==latest.tick&&event.kind!=='result'){pending.splice(index,1);pendingDropped++;continue;}
      if(event.kind==='read'||event.kind==='tune'){
        canPlay=status.interactionKind===event.kind&&finite(status.interactionPhase)
          &&status.interactionPhase>=(event.kind==='tune'?.35:.23);
        options.symbol=event.symbol;
      }else if(event.kind==='open'){
        const ballastAction=latest.ballast&&['push','return'].includes(latest.activity?.kind);
        const ballastReleased=!ballastAction||(status.ballastPending===false&&finite(status.ballastPhase)&&status.ballastPhase>=1);
        canPlay=status.bridgePending!==true&&ballastReleased&&(latest.activity?.kind==='tune'
          ?status.interactionKind==='tune'&&finite(status.interactionPhase)&&status.interactionPhase>=.64
          :status.moving===false&&!status.resultPending);
      }else if(event.kind==='setback')canPlay=status.relocated===true||status.moving===false;
      else if(event.kind==='result'){canPlay=!!latest.result&&!status.resultPending;options.escaped=latest.result?.reason==='escape'||latest.result?.kind==='win';}
      else if(event.kind==='parry'){
        const entries=Array.isArray(status.guardians)?status.guardians:[];
        for(let i=0;i<Math.min(GUARDIAN_LIMIT,entries.length);i++){
          const entry=entries[i],known=publicGuardian(entry);
          if(known?.id===event.guardian&&known.parried&&positionFor(entry.position,status)){
            canPlay=true;options={pan:spatial.pan,levelScale:clamp(spatial.attenuation*1.5,.35,1)};break;
          }
        }
      }
      if(canPlay){emit(event.kind,options);pending.splice(index,1);}else index++;
    }
  }
  function update(publicFrame,presentedStatus={}){
    if(disposed||!publicFrame)return;
    const snapshot=publicFrame.snapshot??publicFrame;
    if(!finite(snapshot.tick)||snapshot.runToken==null)return;
    const token=String(snapshot.runToken).slice(0,128);
    // Fallback state and a stale/mismatched renderer are not evidence that an
    // action was presented. No cue may be earned by an authority tick alone.
    if(String(presentedStatus.runToken)!==token||!finite(presentedStatus.frameId)||presentedStatus.frameId<1){
      setSourcePaused(true);return;
    }
    setSourcePaused(presentedStatus.sourcePaused===true||publicFrame.scene==='recovery');
    if(token!==runToken){
      runToken=token;publicKey='';latest=null;previousBridge=null;parries.clear();publicGuardians.clear();seen.clear();cooldowns.clear();
      lastFrameId=null;lastStatus=null;lastGeneration=null;lastDrawWall=0;stepCarry=0;stepIndex=0;nextFoot=-Infinity;stoneIndex=0;
      silence();if(ready())mixer.activate();nextStone=time()+16;
    }
    const key=`${token}:${snapshot.tick}:${String(snapshot.publicChecksum??snapshot.revision??'').slice(0,128)}:${publicFrame.scene??''}`;
    if(key!==publicKey){
      publicKey=key;
      const adventure=snapshot.adventure,activity=adventure?.activity;
      latest={tick:snapshot.tick,activity:activity?.tick===snapshot.tick?activity:null,result:snapshot.result??null,
        resting:snapshot.lifecycle==='intermission'||publicFrame.scene==='recovery',sourcePaused:publicFrame.scene==='recovery',hidden:adventure?.hidden===true};
      const visible=new Set(Array.isArray(snapshot.visibleCells)?snapshot.visibleCells:[]);
      const ballast=adventure?.ballast;
      if(ballast?.version===1){
        latest.ballast={width:snapshot.width,height:snapshot.height,currentCell:snapshot.currentCell,visible,
          winchCell:ballast.winch?.cell,trolleys:Array.isArray(ballast.trolleys)?ballast.trolleys.slice(0,2):[]};
      }
      publicGuardians.clear();
      const threats=Array.isArray(snapshot.threats)?snapshot.threats:[];
      for(let i=0;i<Math.min(GUARDIAN_LIMIT,threats.length);i++){
        const threat=threats[i];if(!threat||threat.id==null||!visible.has(threat.cell))continue;
        const id=String(threat.id),parried=threat.lanternParried===true;
        publicGuardians.set(id,{id,cell:threat.cell,mode:threat.mode,parried});
        // Reappearing with an already-active parry is not evidence of a new hit.
        if(parried&&parries.get(id)===false)queue('parry',`${token}:parry:${id}:${snapshot.tick}`,{guardian:id});
      }
      parries.clear();for(const [id,guardian]of publicGuardians)parries.set(id,guardian.parried);
      if(latest.activity&&['read','tune','recover'].includes(activity.kind)){
        const kind=activity.kind==='recover'?'setback':activity.kind;
        const dial=Array.isArray(adventure?.dials)?adventure.dials.find(item=>item.cell===activity.cell):null;
        queue(kind,`${token}:${kind}:${snapshot.tick}`,{symbol:dial?.symbol==='sun'?'sun':'tide'});
      }
      const bridge=adventure?.bridge;
      if(previousBridge===false&&bridge?.open===true)queue('open',`${token}:bridge-open`);
      previousBridge=bridge&&typeof bridge.open==='boolean'?bridge.open:null;
      if(latest.result)queue('result',`${token}:result`);
    }
    processPending(presentedStatus);
  }
  function maintainBeds(status){
    if(!latest||latest.resting||(latest.result&&!status.resultPending)){stopBeds(.4);return;}
    if(!mixer.has(wind))wind=mixer.play('wind',{bus:'ambience',level:.30,priority:0,loop:true,attack:1.1});
    if(!mixer.has(water))water=mixer.play('water',{bus:'ambience',level:.39,priority:0,loop:true,offset:3.7,attack:1.4});
    const covered=status.covered===true||status.hidden===true;
    mixer.control(wind,covered?.23:.30,0);mixer.control(water,covered?.33:.39,0);
    if(time()>=nextStone&&!status.moving&&!status.interactionKind&&!presence&&mixer.diagnostics().voices<=4){
      const voice=mixer.play('stone',{bus:'ambience',level:.075,priority:0,pan:[-.28,.22,-.1,.33,0][stoneIndex%5],rate:[.93,1.04,.98,1.08,.96][stoneIndex%5],attack:.12});
      if(voice)counts.architecture++;
      nextStone=time()+16+[0,5,3,9,2][stoneIndex++%5];
    }
  }
  function observeGuardian(status){
    if(!latest||latest.resting||(latest.result&&!status.resultPending)){clearPresence(.1);return;}
    const entries=Array.isArray(status.guardians)?status.guardians:[];
    let selected=null,known=null,distance=Infinity;
    for(let i=0;i<Math.min(GUARDIAN_LIMIT,entries.length);i++){
      const entry=entries[i],publicEntry=publicGuardian(entry);
      if(!publicEntry||publicEntry.parried||publicEntry.mode==='stunned'||!positionFor(entry.position,status))continue;
      if(spatial.distance<distance){selected=entry;known=publicEntry;distance=spatial.distance;}
    }
    if(!selected){clearPresence(.1);return;}
    positionFor(selected.position,status);
    if(presenceId!==known.id||!mixer.has(presence)){
      clearPresence(.08);presenceId=known.id;
      presence=mixer.play('presence',{bus:'guardian',level:.001,priority:2,loop:true,pan:spatial.pan,attack:.2});
    }
    const alert=known.mode==='pursue'||known.mode==='pursuit'?1.1:.88;
    mixer.control(presence,.16*spatial.attenuation*alert,spatial.pan);
    const distanceDrawn=selected.travelDistance;
    if(finite(distanceDrawn)&&distanceDrawn>0&&distanceDrawn<=1.25)armourCarry+=distanceDrawn;
    else if(finite(distanceDrawn)&&distanceDrawn>1.25)armourCarry=0;
    if(armourCarry>=.92){
      armourCarry%=.92;
      if(time()>=nextArmour){
        const voice=mixer.play('armour',{bus:'guardian',level:.27*spatial.attenuation,priority:2,pan:spatial.pan,rate:.93});
        if(voice)counts.armour++;nextArmour=time()+.39;
      }
    }
  }
  function publicBallastMotion(status){
    const a=status.ballastMotion,b=latest?.ballast,activity=latest?.activity;
    if(!a||!b||!activity||!['push','return'].includes(a.kind)||a.kind!==activity.kind||a.tick!==latest.tick
      ||status.interactionKind!==a.kind||!finite(a.phase)||a.phase<0||a.phase>1||!finite(a.progress)||a.progress<0||a.progress>1
      ||!finite(status.ballastPhase)||Math.abs(status.ballastPhase-a.phase)>.001
      ||!finite(status.interactionPhase)||Math.abs(status.interactionPhase-a.phase)>.001)return null;
    if(!Number.isInteger(b.width)||b.width<=0||!Number.isInteger(b.height)||b.height<=0
      ||!Number.isInteger(a.fromCell)||!Number.isInteger(a.toCell)||a.fromCell<0||a.toCell<0
      ||a.fromCell>=b.width*b.height||a.toCell>=b.width*b.height
      ||Math.abs(a.fromCell%b.width-a.toCell%b.width)+Math.abs(Math.floor(a.fromCell/b.width)-Math.floor(a.toCell/b.width))!==1)return null;
    const known=b.trolleys.find(trolley=>trolley?.id===a.id);
    if(typeof a.id!=='string'||a.id.length>128||!known||known.cell!==a.toCell||known.lastMovedTick!==a.tick
      ||![1,2].includes(a.mass)||known.mass!==a.mass||known.lastSeenTick!==a.lastSeenTick
      ||!finite(known.lastSeenTick)||known.lastSeenTick>latest.tick)return null;
    const visible=a.currentlyVisible===true&&known.lastSeenTick===latest.tick&&b.visible.has(known.cell);
    if(a.kind==='push'&&(activity.cell!==a.fromCell||!visible))return null;
    if(a.kind==='return'&&(a.winchCell!==b.winchCell||b.currentCell!==b.winchCell||activity.cell!==b.winchCell))return null;
    return {motion:a,visible,key:`${runToken}:ballast:${a.kind}:${a.id}:${a.tick}:${a.fromCell}:${a.toCell}`};
  }
  function sustainBallast(kind,name,options){
    let voice=kind==='ballastRoll'?ballastRoll:ballastCrank;
    if(!mixer.renew(voice,options)){
      voice=mixer.play(name,{...options,bus:'foley',priority:kind==='ballastRoll'?2:3,loop:true,
        duration:BALLAST_LEASE,attack:.016,release:.025});
      if(voice)counts[kind]++;
    }
    if(kind==='ballastRoll')ballastRoll=voice;else ballastCrank=voice;
  }
  function observeBallast(status){
    if(latest.resting||(latest.result&&!status.resultPending)||status.relocated===true||status.covered===true||status.hidden===true){stopBallast();return;}
    const publicAction=publicBallastMotion(status);
    if(!publicAction){stopBallast();return;}
    const {motion:a,visible,key}=publicAction,now=time();
    if(!ballastState||ballastState.key!==key){
      stopBallast();ballastState={key,progress:a.progress,phase:a.phase,at:now,tooth:Math.floor(a.progress*12),moved:false,settled:false,blocked:false};
      return; // A new action, sound enable or rebuilt renderer establishes a baseline.
    }
    const state=ballastState,previous=state.progress,previousPhase=state.phase,delta=a.progress-previous,elapsed=now-state.at;
    if(state.blocked)return;
    if(delta<-BALLAST_EPSILON||a.phase<previousPhase-BALLAST_EPSILON){
      state.blocked=true;ballastRejected++;stopBallast(.018,false);return;
    }
    const tooth=Math.floor(a.progress*12),crossedTooth=tooth>state.tooth;
    state.progress=a.progress;state.phase=a.phase;state.at=now;state.tooth=tooth;
    if(delta>BALLAST_MAX_DRAW){
      // The same discontinuity allowance as explorer footsteps: no whole-cell
      // catch-up sound and no inferred settlement for skipped physical travel.
      state.moved=false;ballastRejected++;stopBallast(.018,false);return;
    }
    const progressed=delta>BALLAST_EPSILON&&a.phase>=.40&&previousPhase<.86;
    if(progressed)state.moved=true;
    const rolling=progressed&&a.phase<.86&&a.progress<1-BALLAST_EPSILON;
    const placed=visible&&a.position&&finite(a.position.x)&&finite(a.position.z)&&positionFor(a.position,status);
    if(rolling){
      const speed=clamp(Math.sqrt(delta/Math.max(.008,elapsed)/.5),.25,1.2),rate=clamp(.83+speed*.23,.8,1.12);
      if(placed)sustainBallast('ballastRoll',`wheel-roll-${a.mass}`,{level:(a.mass===2?.20:.16)*speed*spatial.attenuation,pan:spatial.pan,rate});
      else{mixer.stop(ballastRoll,.018);ballastRoll=null;}
      const local=a.kind==='return'&&status.explorerPosition&&finite(status.explorerPosition.x)&&finite(status.explorerPosition.z);
      if(local){
        sustainBallast('ballastCrank','winch-bed',{level:.13*speed,pan:0,rate});
        if(crossedTooth&&now-(cooldowns.get('ballastRatchet')??-Infinity)>=.10){
          const voice=mixer.play(`winch-tooth-${tooth%2}`,{bus:'material',level:.16,priority:4,pan:0,rate});
          if(voice){counts.ballastRatchet++;cooldowns.set('ballastRatchet',now);}
        }
      }else{mixer.stop(ballastCrank,.018);ballastCrank=null;}
      nextStone=Math.max(nextStone,now+5);return;
    }
    stopBallast(.018,false);
    if(!state.settled&&state.moved&&previous>=1-BALLAST_EPSILON&&a.progress>=1-BALLAST_EPSILON&&delta<=BALLAST_EPSILON&&a.phase>=.90){
      // A second stationary draw establishes the actual stop. A hidden return
      // consumes this edge silently, so later visibility cannot replay it.
      state.settled=true;
      if(remember(`${key}:settled`)&&placed&&now-(cooldowns.get('ballastSettle')??-Infinity)>=.42){
        const voice=mixer.play(`load-settle-${a.mass}`,{bus:'material',level:(a.mass===2?.29:.24)*spatial.attenuation,priority:5,pan:spatial.pan});
        if(voice){counts.ballastSettle++;cooldowns.set('ballastSettle',now);nextStone=Math.max(nextStone,now+5);}
      }
    }
  }
  function observeMotion(status){
    if(disposed||!status||!latest||String(status.runToken)!==runToken||!finite(status.frameId)||status.frameId<1)return;
    const generation=status.rendererGeneration??0;
    if(finite(generation)&&finite(lastGeneration)&&generation<lastGeneration){duplicateDraws++;return;}
    if(generation!==lastGeneration){lastGeneration=generation;lastFrameId=null;stepCarry=0;armourCarry=0;stopBallast(0);}
    const frameId=status.frameId;
    if(frameId===lastFrameId||(finite(frameId)&&finite(lastFrameId)&&frameId<lastFrameId)){duplicateDraws++;return;}
    setSourcePaused(status.sourcePaused===true||latest.sourcePaused);
    lastFrameId=frameId;lastStatus=status;lastDrawWall=wallNow();
    if(!ready()){stepCarry=0;return;}
    processPending(status);maintainBeds(status);observeGuardian(status);observeBallast(status);
    const distance=status.travelDistance;
    if(status.relocated===true||!finite(distance)||distance<0||distance>1.25){
      stepCarry=0;if(finite(distance)&&distance>0)rejectedDistance++;return;
    }
    if(!status.moving||status.covered===true||status.hidden===true||latest.resting||(latest.result&&!status.resultPending)){
      stepCarry=0;return;
    }
    stepCarry+=distance;
    if(stepCarry<STEP_DISTANCE)return;
    // A slow draw may cross several contacts. Emit the one actually presented,
    // discard missed contacts, and never schedule a catch-up machine-gun burst.
    stepCarry%=STEP_DISTANCE;
    if(time()<nextFoot)return;
    const variant=stepIndex++%5;
    const voice=mixer.play(`step-${variant}`,{bus:'foley',level:.25+variant*.009,priority:1,
      pan:stepIndex%2?.035:-.035,rate:[.98,1.035,.955,1.012,.985][variant]});
    if(voice)counts.footstep++;nextFoot=time()+.13;
  }
  function diagnostics(){
    return {version:ADVENTURE_AUDIO_VERSION,requested,enabled,disposed,hidden,sourcePaused,rendererGeneration:lastGeneration,contextState:context?.state??(disposed?'closed':'uncreated'),
      voiceLimit:VOICE_LIMIT,...(mixer?.diagnostics()??{voices:0,peakVoices:0,droppedVoices:0,stolenVoices:0}),bufferCount,bufferBytes,
      seenCount:seen.size,seenLimit:SEEN_LIMIT,pendingCount:pending.length,guardianAudible:!!presence&&mixer?.has(presence)===true,
      ballastAudible:{roll:!!ballastRoll&&mixer?.has(ballastRoll)===true&&ballastRoll.endAt>time(),
        crank:!!ballastCrank&&mixer?.has(ballastCrank)===true&&ballastCrank.endAt>time()},
      ballastLeaseMs:BALLAST_LEASE*1000,ballastRejected,
      counts:{...counts},duplicateDraws,rejectedDistance,pendingDropped,staleDraws,
      lastDrawAgeMs:lastDrawWall?Math.round(Math.max(0,wallNow()-lastDrawWall)):null,lastError};
  }
  function dispose(){
    if(disposed)return;disposed=true;requested=false;enabled=false;++epoch;
    if(watchdog!==null)clearInterval(watchdog);watchdog=null;
    globalThis.document?.removeEventListener?.('visibilitychange',onVisibility);
    globalThis.removeEventListener?.('pagehide',dispose);
    context?.removeEventListener?.('statechange',onContextState);
    silence();mixer?.dispose();seen.clear();pending.length=0;cooldowns.clear();publicGuardians.clear();parries.clear();
    if(context&&context.state!=='closed')context.close().catch(()=>{});
    context=null;bank=null;mixer=null;bufferBytes=0;bufferCount=0;latest=null;lastStatus=null;
  }
  globalThis.document?.addEventListener?.('visibilitychange',onVisibility);
  globalThis.addEventListener?.('pagehide',dispose,{once:true});
  return {setEnabled,update,observeMotion,dispose,diagnostics};
}

/**
 * An exportable audition using the EXACT bank, bus levels, impulse, dynamics
 * and accent functions above. This illustrative 44-second fixture is not a
 * gameplay recording or an artistic verdict. It performs no live auto-play.
 */
export async function renderAdventureAudioPreview({sampleRate=48000}={}){
  const Constructor=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
  if(!Constructor)throw new Error('OfflineAudioContext is unavailable');
  const rate=clamp(Math.round(sampleRate),24000,96000),duration=44;
  const context=new Constructor(2,duration*rate,rate),bank=createBank(context),mixer=createMixer(context,bank,true);
  const timeline=[],jobs=[];
  const schedule=(at,label,draw)=>jobs.push({at,label,draw});
  schedule(0,'Quiet tidal air and water',()=>{
    mixer.play('wind',{at:0,bus:'ambience',level:.30,priority:0,loop:true,duration:40,attack:1.1,release:2});
    mixer.play('water',{at:0,bus:'ambience',level:.39,priority:0,loop:true,duration:40,offset:3.7,attack:1.4,release:2});
  });
  for(let i=0;i<10;i++)schedule(4+i*.42,'Presented stone foot contact',()=>mixer.play(`step-${i%5}`,{at:4+i*.42,bus:'foley',level:.25+(i%5)*.009,priority:1,
    pan:i%2?-.035:.035,rate:[.98,1.035,.955,1.012,.985][i%5]}));
  for(const [at,kind,options,label]of [[9,'read',{},'Read: stone and cloth touch'],[12,'tune',{symbol:'tide'},'Tide wheel: scrape and latch'],
    [14.8,'tune',{symbol:'sun'},'Sun wheel: scrape and latch'],[16.2,'open',{},'Earned mechanism opening'],
    [27.4,'parry',{pan:.3,levelScale:.8},'Public lantern parry'],[30.8,'setback',{},'Checkpoint setback'],[35,'result',{},'Earned escape release']]){
    schedule(at,label,()=>playAccent(mixer,kind,at,options));
  }
  schedule(21,'Visible guardian material presence on the right',()=>mixer.play('presence',{at:21,bus:'guardian',level:.10,priority:2,loop:true,duration:6.4,pan:.42,attack:.35,release:.2}));
  for(const at of [22,23.2,24.5,26])schedule(at,'Visible guardian movement',()=>mixer.play('armour',{at,bus:'guardian',level:.17,priority:2,pan:.42,rate:.93}));
  schedule(32.6,'Quiet architectural settling',()=>mixer.play('stone',{at:32.6,bus:'ambience',level:.075,priority:0,pan:-.28,rate:.93,attack:.12}));
  jobs.sort((a,b)=>a.at-b.at);
  for(const job of jobs){job.draw();timeline.push({seconds:job.at,label:job.label});}
  const scheduled=mixer.diagnostics();
  try{
    const buffer=await context.startRendering();
    return {buffer,timeline,version:ADVENTURE_AUDIO_VERSION,duration,sampleRate:rate,
      source:'Exact original runtime palette; illustrative timing, not gameplay evidence',
      diagnostics:{...scheduled,voiceLimit:VOICE_LIMIT,bufferCount:Object.keys(bank).length,
        bufferBytes:Object.values(bank).reduce((sum,item)=>sum+item.length*item.numberOfChannels*4,0)}};
  }finally{mixer.dispose();}
}
