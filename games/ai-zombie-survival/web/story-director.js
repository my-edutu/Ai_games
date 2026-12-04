// Presentation only. Shots are selected from observed actions; they never steer an agent.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function candidate(person,state){
  const recent=state.events.filter(e=>e.actorId===person.id&&state.time.elapsed-e.time<4);
  if(person.health<28&&person.threat>.28)return{mode:'near-death',score:100,range:8.4};
  if(person.escortCivilianId||person.action==='rescue')return{mode:'rescue',score:76,range:9.2};
  if(person.action==='assist'||person.action==='heal')return{mode:'survivor-follow',score:73,range:7.4};
  if(recent.some(e=>e.type==='civilian-found'||e.type==='rescue'))return{mode:'rescue',score:79,range:9.2};
  if(person.action==='retreat')return{mode:'survivor-follow',score:72,range:9.6};
  if(person.action==='attack'||person.action==='aim')return{mode:'defense',score:64+Math.min(15,person.threat*15),range:9.3};
  if(person.action==='scavenge')return{mode:'scavenge',score:63,range:7.7};
  if(person.action==='repair')return{mode:'defense',score:58,range:8.2};
  if(person.carrying>0)return{mode:'scavenge',score:56,range:8.4};
  if(['eat','drink','rest'].includes(person.action))return{mode:'survivor-follow',score:48,range:7.3};
  if(distance(person,state.safeHouse)>10)return{mode:'survivor-follow',score:51,range:8.8};
  return{mode:'squad',score:43,range:9.4};
}
export function createStoryDirector({minimumShotSeconds=12,maximumShotSeconds=34}={}){
  let shot=null,cutAt=-Infinity,chapter=null;
  const lastSeen=new Map();
  return{
    reset(){shot=null;cutAt=-Infinity;chapter=null;lastSeen.clear();},
    update(state){
      const now=state.time.elapsed;
      if(chapter!==state.session?.run){shot=null;chapter=state.session?.run;lastSeen.clear();}
      const people=state.survivors.filter(s=>s.alive);
      if(!people.length){shot={mode:'failure',targetId:null,score:100,range:13};return shot;}
      const options=people.map(person=>({person,...candidate(person,state)}));
      options.sort((a,b)=>b.score-a.score||(lastSeen.get(a.person.id)??-Infinity)-(lastSeen.get(b.person.id)??-Infinity)||a.person.id.localeCompare(b.person.id));
      const current=options.find(c=>c.person.id===shot?.targetId);
      const age=now-cutAt;
      let next=options[0];
      if(current){
        // A dramatic action does not cause repeated cuts on every shot or AI tick.
        const emergency=next.score>=100&&next.person.id!==current.person.id&&age>=3;
        if(!emergency&&(age<minimumShotSeconds||next.score<current.score+18&&age<maximumShotSeconds))next=current;
        else if(age>=maximumShotSeconds&&next.person.id===current.person.id&&options.length>1){
          const alternate=options.filter(c=>c.person.id!==current.person.id&&c.score>=current.score-18)
            .sort((a,b)=>(lastSeen.get(a.person.id)??-Infinity)-(lastSeen.get(b.person.id)??-Infinity)||b.score-a.score)[0];
          if(alternate)next=alternate;
        }
      }
      if(!shot||shot.targetId!==next.person.id){cutAt=now;lastSeen.set(next.person.id,now);}
      // Keep a stable lens throughout the held shot, except a threat entering the frame.
      const held=shot?.targetId===next.person.id;
      shot={targetId:next.person.id,mode:next.mode,score:next.score,range:held&&age<minimumShotSeconds&&next.score<100?shot.range:next.range,startedAt:cutAt};
      return{...shot};
    }
  };
}
