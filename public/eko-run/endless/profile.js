// Device-local personal records. Not a competitive server leaderboard.
export const PROFILE_KEY='eko-street-run.profile.v1';
const finite=(n,max=1e12)=>Number.isFinite(n)?Math.max(0,Math.min(max,Math.floor(n))):0;
export function emptyProfile(){return {version:1,distance:0,coins:0,runs:0,best:{player:0,ai:0,practice:0},scores:{player:0,ai:0,practice:0},districts:[],recent:[],outfit:'lagos-streetwear',settings:{quality:'balanced',condition:'morning',sound:false,reducedMotion:false,touchButtons:false,difficulty:'normal'}};}
export function readProfile(storage){
 const clean=emptyProfile();
 try{const data=JSON.parse(storage.getItem(PROFILE_KEY)||'null');if(!data||data.version!==1)return clean;
  for(const key of ['distance','coins','runs'])clean[key]=finite(data[key]);
  for(const kind of ['player','ai','practice']){clean.best[kind]=finite(data.best?.[kind]);clean.scores[kind]=finite(data.scores?.[kind]);}
  clean.districts=Array.isArray(data.districts)?[...new Set(data.districts.filter(n=>Number.isInteger(n)&&n>=0&&n<6))]:[];
  clean.recent=Array.isArray(data.recent)?data.recent.filter(r=>r&&typeof r.id==='string'&&r.id.length<160).slice(-12).map(r=>({id:r.id,mode:['ai','player','practice'].includes(r.mode)?r.mode:'practice',distance:finite(r.distance),score:finite(r.score),coins:finite(r.coins)})):[];
  if(['lagos-streetwear','yoruba-agbada-fila','igbo-isi-agu-red-cap','hausa-baban-riga-cap'].includes(data.outfit))clean.outfit=data.outfit;
  for(const [key,allowed] of Object.entries({quality:['low','balanced','high'],condition:['morning','afternoon','sunset','night','rain'],difficulty:['easy','normal','hard']}))if(allowed.includes(data.settings?.[key]))clean.settings[key]=data.settings[key];
  for(const key of ['sound','reducedMotion','touchButtons'])clean.settings[key]=data.settings?.[key]===true;
 }catch{/* A corrupt or inaccessible device profile never prevents playing. */}
 return clean;
}
export function retainBest(profile,snapshot,{practice=false,startDistance=0}={}){
 const mode=practice?'practice':snapshot.assisted===true||snapshot.recordMode==='ai'||snapshot.mode==='ai'?'ai':'player';
 const distance=finite(snapshot.distance-startDistance),score=finite(snapshot.score);
 if(distance<=profile.best[mode]&&score<=profile.scores[mode])return profile;
 return {...profile,best:{...profile.best,[mode]:Math.max(profile.best[mode],distance)},scores:{...profile.scores,[mode]:Math.max(profile.scores[mode],score)}};
}
export function finishRun(profile,snapshot,{id,practice=false,startDistance=0,startDistrict=0}={}){
 if(!id||profile.recent.some(r=>r.id===id))return profile;
 const mode=practice?'practice':snapshot.assisted===true||snapshot.recordMode==='ai'||snapshot.mode==='ai'?'ai':'player';
 const distance=finite(snapshot.distance-startDistance),score=finite(snapshot.score),coins=finite(snapshot.coinCount);
 const next={...profile,distance:finite(profile.distance+distance),coins:finite(profile.coins+coins),runs:finite(profile.runs+1),best:{...profile.best,[mode]:Math.max(profile.best[mode],distance)},scores:{...profile.scores,[mode]:Math.max(profile.scores[mode],score)},districts:[...profile.districts],recent:[...profile.recent,{id,mode,distance,score,coins}].slice(-12)};
 const first=Math.floor(startDistance/350),last=Math.floor(snapshot.distance/350);for(let d=first;d<=Math.min(last,first+5);d++){const district=(d+startDistrict)%6;if(!next.districts.includes(district))next.districts.push(district);}
 return next;
}
export function writeProfile(storage,profile){try{storage.setItem(PROFILE_KEY,JSON.stringify(profile));return true;}catch{return false;}}
export function achievements(profile){return [
 {name:'First footsteps',description:'Record your first run through Lagos.',earned:profile.runs>=1},
 {name:'Street smart',description:'Reach 500 metres in one human-controlled run.',earned:profile.best.player>=500},
 {name:'City explorer',description:'Visit all six district compositions.',earned:profile.districts.length>=6},
 {name:'Golden rhythm',description:'Collect 100 Eko Tokens across your runs.',earned:profile.coins>=100},
 {name:'A story worth watching',description:'Tayo reaches 1,000 metres in an autonomous run.',earned:profile.best.ai>=1000},
 {name:'Made of Lagos',description:'Explore 10 kilometres across your journeys.',earned:profile.distance>=10000}
 ];}
