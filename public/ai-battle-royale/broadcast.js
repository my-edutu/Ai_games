/** Read-only broadcast direction. Scores public action, never changes competitors. */
export function createBroadcastDirector(){
  let match=null,lastTick=-1,lastCut=-Infinity,selected=null;
  return {
    reset(){match=null;lastTick=-1;lastCut=-Infinity;selected=null;},
    select(view,{mode='director',focusedId=null}={}){
      if(match!==view.matchId||view.tick<lastTick){match=view.matchId;lastCut=-Infinity;selected=null;}
      lastTick=view.tick;
      const alive=view.agents.filter(a=>a.alive),current=view.agents.find(a=>a.id===focusedId);
      if(view.phase==='intermission'&&view.winner)return{id:view.winner,reason:'MATCH WINNER',shot:'winner',cut:view.winner!==focusedId};
      if(mode!=='director'&&current?.alive)return{id:current.id,reason:current.intent,shot:mode,cut:false};
      const events=view.events.filter(e=>view.tick-e.tick>=0&&view.tick-e.tick<=40);
      const rank=a=>{
        const firing=view.tick-a.fireTick>=0&&view.tick-a.fireTick<30;
        const underFire=view.tick-a.hitTick>=0&&view.tick-a.hitTick<30;
        const target=view.agents.find(b=>b.id===a.targetId&&b.alive);
        const elimination=events.some(e=>e.kind==='elimination'&&e.actor===a.id);
        let score=(firing?42:0)+(underFire?30:0)+(target?18:0)+(underFire&&a.hp<30?32:0)+(elimination?95:0)+Math.min(a.kills,6)*2;
        if(view.remaining===2&&target)score+=24;
        return{a,score,elimination,reason:elimination?'ELIMINATION CONFIRMED':underFire&&a.hp<30?'UNDER PRESSURE · LOW HEALTH':view.remaining===2?'FINAL TWO':target?'LIVE ENGAGEMENT':a.intent||'ROTATING THROUGH CINDER COAST'};
      };
      const candidates=alive.map(rank).sort((a,b)=>b.score-a.score||a.a.id.localeCompare(b.a.id));
      const challenger=candidates[0],present=current?.alive?rank(current):null;
      const canCut=!present||view.time-lastCut>=3;
      const worthCut=!present||challenger&&challenger.a.id!==current.id&&(challenger.score>=present.score+18||view.time-lastCut>=10&&challenger.score>present.score);
      let pick=present;
      if(canCut&&worthCut)pick=challenger;
      if(!pick)pick=challenger||{a:view.agents[0],reason:'MATCH RESOLVED'};
      const cut=pick?.a.id!==focusedId;
      if(cut||selected===null){lastCut=view.time;selected=pick?.a.id;}
      return{id:pick?.a.id||focusedId,reason:pick?.reason||'',shot:view.phase==='countdown'?'establishing':'engagement',cut};
    }
  };
}
