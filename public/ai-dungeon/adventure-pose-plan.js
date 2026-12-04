// The only clock for rule-3 authored full-body clips. World movement is owned
// by the snapshot follower, not by root-motion animation.
const DURATIONS={Idle:2,Walk:1,Run:2/3,Attack:.9,Cast:32/30,Guard:26/30,Hurt:13/30,Death:34/30,Dodge:19/30,BowShoot:.9};
const ONE_SHOT=new Set(['Attack','Cast','Hurt','Dodge','BowShoot']);
export const adventureAssetKey=u=>u.kind==='ranger'&&['longbow','recurve'].includes(u.gear)?'ranger-'+u.gear:u.kind;
export function advanceAdventurePose(old,input){
 const dt=Math.max(0,Math.min(.35,Number.isFinite(input.dt)?input.dt:0));
 const travel=input.teleport||input.reduced?0:Math.max(0,Number.isFinite(input.travel)?input.travel:0);
 const strideScale=input.kind==='warden'?1.362473107:1;
 const tick=input.tick??0;
 let clip=input.hp<=0?'Death':input.evading?'Dodge':input.action==='hurt'?'Hurt':input.action==='guard'||input.warning?'Guard':input.action==='attack'?(input.kind==='ranger'?'BowShoot':'Attack'):input.action==='cast'?'Cast':travel>.003?(travel/Math.max(.016,dt)>1.65?'Run':'Walk'):'Idle';
 // Do not restart a single authoritative strike each render frame. Recovery
 // can continue into idle, but never override a fresh guard, injury or move.
 if(clip==='Idle'&&old&&ONE_SHOT.has(old.clip)&&old.time<DURATIONS[old.clip])clip=old.clip;
 const change=!old||old.clip!==clip||(ONE_SHOT.has(clip)&&clip!=='Dodge'&&input.action!=='idle'&&old.tick!==tick);
 const gait=clip==='Walk'||clip==='Run';
 const stride=(clip==='Run'?1.9:1.15)*strideScale;
 const phase=gait?((old?.phase??0)+travel/stride)%1:0;
 let time=change?0:old.time+dt;
 if(gait)time=phase*DURATIONS[clip];
 else if(clip==='Idle')time%=DURATIONS.Idle;
 else time=Math.min(time,DURATIONS[clip]);
 if(input.reduced)time=clip==='Death'?DURATIONS.Death:clip==='Idle'?0:Math.min(time,DURATIONS[clip]);
 return {clip,time,phase,tick:change?tick:old.tick,change,gait,stride,travel};
}
