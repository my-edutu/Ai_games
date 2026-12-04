/** Deterministic, paid expedition equipment. Decisions use only completed-floor observations. */
export type Role='vanguard'|'ranger'|'mystic';
export type Gear='field'|'bulwark'|'executioner'|'longbow'|'recurve'|'restoration'|'warlock';
export interface Profile {attackPct:number;range:number;ideal:number;maxHp:number;focus:number;label:string}
export interface Actor {id:string;kind:string;faction:string;hp:number;gear?:Gear;gearFloor?:number}
export interface RecordRow {damage:number;loss:number;attacks:number;heals:number;starved:number;close:number;mid:number;far:number}
export interface Purchase {role:Role;from:Gear;to:Gear;cost:number;floor:number;gain:number;reason:string}
export interface GearMemory {records:Record<Role,RecordRow>;last:Purchase|null}
const roles:Role[]=['vanguard','ranger','mystic'];
const choices:Record<Role,Gear[]>={vanguard:['field','bulwark','executioner'],ranger:['field','longbow','recurve'],mystic:['field','restoration','warlock']};
const field:Record<Role,Profile>={
 vanguard:{attackPct:100,range:1,ideal:1,maxHp:120,focus:0,label:'Field armour'},
 ranger:{attackPct:100,range:4,ideal:3,maxHp:85,focus:0,label:'Field bow'},
 mystic:{attackPct:100,range:3,ideal:2,maxHp:75,focus:5,label:'Pilgrim staff'}
};
const other:Record<Exclude<Gear,'field'>,Profile>={
 bulwark:{...field.vanguard,attackPct:82,maxHp:145,label:'Bulwark armour'},
 executioner:{...field.vanguard,attackPct:120,maxHp:100,label:'Executioner blade'},
 longbow:{...field.ranger,attackPct:82,range:5,ideal:4,label:'Yew longbow'},
 recurve:{...field.ranger,attackPct:118,range:3,ideal:2,label:'War recurve'},
 restoration:{...field.mystic,attackPct:82,focus:6,label:'Restoration staff'},
 warlock:{...field.mystic,attackPct:125,focus:4,label:'Warlock staff'}
};
export const isRole=(s:string):s is Role=>roles.includes(s as Role);
export const validGear=(role:string,key:unknown):key is Gear=>isRole(role)&&typeof key==='string'&&choices[role].includes(key as Gear);
export function profile(actor:Pick<Actor,'kind'|'gear'>):Profile{
 if(!isRole(actor.kind))return {attackPct:100,range:actor.kind==='cultist'?3:1,ideal:actor.kind==='cultist'?2:1,maxHp:0,focus:0,label:actor.kind};
 const key=actor.gear??'field';
 if(!validGear(actor.kind,key))throw Error('Invalid equipment');
 return {...(key==='field'?field[actor.kind]:other[key])};
}
const empty=():RecordRow=>({damage:0,loss:0,attacks:0,heals:0,starved:0,close:0,mid:0,far:0});
export function emptyMemory(last:Purchase|null=null):GearMemory{return {records:{vanguard:empty(),ranger:empty(),mystic:empty()},last:last?{...last}:null};}
export function observe(m:GearMemory|undefined,role:string,metric:keyof RecordRow,n=1){if(m&&isRole(role)&&Number.isSafeInteger(n)&&n>=0)m.records[role][metric]=Math.min(65535,m.records[role][metric]+n);}
export function validateMemory(m:GearMemory|undefined,floor:number){
 if(!m||!roles.every(role=>m.records?.[role]&&Object.keys(m.records[role]).length===8&&Object.keys(empty()).every(k=>{const n=m.records[role][k as keyof RecordRow];return Number.isSafeInteger(n)&&n>=0&&n<=65535;})))throw Error('Invalid gear memory');
 const p=m.last;if(p!==null&&(!p||!validGear(p.role,p.from)||!validGear(p.role,p.to)||p.from===p.to||p.cost!==80||!Number.isSafeInteger(p.floor)||p.floor<2||p.floor>floor||!Number.isSafeInteger(p.gain)||p.gain<12||typeof p.reason!=='string'||p.reason.length>180))throw Error('Invalid gear purchase');
}
function score(a:Actor,g:Gear,r:RecordRow){
 const p=profile({kind:a.kind,gear:g}),base=Math.round(r.damage*100/profile(a).attackPct);
 if(a.kind==='vanguard')return Math.round(base*p.attackPct/100+r.loss*p.maxHp/120*1.4);
 if(a.kind==='ranger')return (r.close+(p.range>=4?r.mid:0)+(p.range>=5?r.far:0))*p.attackPct;
 return Math.round(base*p.attackPct/100+Math.min(r.heals+Math.min(r.starved,8),p.focus)*30);
}
export function planPurchase(actors:readonly Actor[],m:GearMemory,gold:number,floor:number):Purchase|null{
 if(!Number.isSafeInteger(gold)||gold<140||!Number.isSafeInteger(floor)||floor<2)return null;
 const results:Purchase[]=[];
 for(const a of actors){if(a.faction!=='party'||a.hp<=0||!isRole(a.kind)||(a.gearFloor&&floor-a.gearFloor<2))continue;
 const role=a.kind,r=m.records[role],from=a.gear??'field';
 if((role==='ranger'?r.close+r.mid+r.far:r.attacks+r.heals)<6)continue;
 const before=score(a,from,r);
 for(const to of choices[role]){if(to===from)continue;const gain=Math.round((score(a,to,r)-before)*100/Math.max(1,before));if(gain<12)continue;
 const reason=role==='ranger'?r.close+' close, '+r.mid+' mid, '+r.far+' distant clear opportunities':role==='vanguard'?r.damage+' damage dealt, '+r.loss+' actual HP lost':r.heals+' heals, '+r.starved+' exhausted wounded decisions';
 results.push({role,from,to,cost:80,floor,gain,reason});}}
 return results.sort((a,b)=>b.gain-a.gain||a.role.localeCompare(b.role)||a.to.localeCompare(b.to))[0]??null;
}
