import type {MazeObservation} from './observation';
import type {MazeBeliefState} from '../state/types';
import type {MazeDecision} from './policy';
import {findKnownPath} from './pathing';

// Decisions depend on public observation, learned map and the agent's own prior
// intent only. The private
// authored world, puzzle solution, patrol route, seed and validator are absent
// from the function's inputs.
export function chooseAdventureAction(observation:MazeObservation,belief:MazeBeliefState,width:number,
  priorIntent?:Readonly<{mode:MazeDecision['intent']['mode'];targetCell:number|null}>):MazeDecision|null {
  const chapter=observation.adventure;if(!chapter)return null;
  const current=observation.currentCell,threats=observation.threats.filter(t=>t.mode!=='stunned');
  const distance=(a:number,b:number)=>Math.abs(a%width-b%width)+Math.abs(Math.floor(a/width)-Math.floor(b/width));
  const hazards=Object.values(belief.cells).filter(c=>c.trap||c.blocked).map(c=>c.cell);
  const dangerNeighbors=threats.flatMap(t=>belief.cells[String(t.cell)]?.neighbors??[]);
  const unseenRecent=chapter.dangerMemory.filter(m=>observation.tick-m.tick<=14
    &&!observation.threats.some(t=>t.id===m.id)&&m.mode!=='patrol'&&m.mode!=='stunned')
    .flatMap(m=>[m.cell,...(belief.cells[String(m.cell)]?.neighbors??[])]);
  const avoid=[...hazards,...observation.threats.map(t=>t.cell),...unseenRecent,...chapter.failedCoverCells];
  const route=(target:number,extra:number[]=[])=>findKnownPath(belief,current,target,{inventory:observation.inventory,avoidCells:[...avoid,...dangerNeighbors,...extra]});
  const move=(target:number,mode:MazeDecision['intent']['mode'],explanation:string,extra:number[]=[]):MazeDecision|null=>{
    const path=route(target,extra);if(!path||path.path.length<2)return null;
    return {action:{kind:'move',targetCell:path.path[1]},intent:{mode,confidence:.8,explanation,nodeExpansions:path.expansions,fallbackUsed:false},plannedPath:path.path,targetCell:target};
  };
  const wait=(explanation:string):MazeDecision=>({action:{kind:'wait'},intent:{mode:'evading-threat',confidence:.8,explanation,nodeExpansions:0,fallbackUsed:false},plannedPath:[current],targetCell:null});
  const interact=(explanation:string,mode:MazeDecision['intent']['mode']='following-clue'):MazeDecision=>({action:{kind:'interact',targetCell:current},intent:{mode,confidence:.9,explanation,nodeExpansions:0,fallbackUsed:false},plannedPath:[current],targetCell:current});
  const closedKnownEdge=(a:number,b:number)=>Object.values(belief.doors).some(d=>!d.open
    &&((d.a===a&&d.b===b)||(d.b===a&&d.a===b)));
  // A visible stun is temporary evidence, not a promise of another protected
  // interaction tick. Do not return to stationary work within that body's
  // immediate reach. No private pause timer or future guardian target is read.
  const unsafeWork=new Set(observation.threats.filter(t=>t.mode==='stunned').flatMap(t=>
    (belief.cells[String(t.cell)]?.neighbors??[]).filter(cell=>!closedKnownEdge(t.cell,cell))));
  const tideFact=chapter.inscriptions.find(i=>i.read&&i.fact?.kind==='tide')?.fact;
  const sunFact=chapter.inscriptions.find(i=>i.read&&i.fact?.kind==='sun-offset')?.fact;
  const desiredSetting=(symbol:'tide'|'sun')=>symbol==='tide'?tideFact?.value
    :tideFact&&sunFact?(tideFact.value+sunFact.value)%3:undefined;
  const unread=chapter.inscriptions.filter(i=>!i.read);
  const unfinished=chapter.dials.filter(d=>desiredSetting(d.symbol)!==undefined&&d.setting!==desiredSetting(d.symbol));
  const settingsMatch=tideFact&&sunFact&&chapter.dials.length===2&&chapter.dials.every(d=>d.setting===desiredSetting(d.symbol));
  const knownExit=observation.exitCell??Object.values(belief.cells).find(c=>c.exit)?.cell;
  const concretePending=!!(unread.length||unfinished.length||(settingsMatch&&chapter.bridge&&!chapter.bridge.open)
    ||(chapter.bridge?.open&&knownExit!==undefined&&knownExit!==null));
  const workAtRisk=unread.some(i=>unsafeWork.has(i.cell))||unfinished.some(d=>unsafeWork.has(d.cell));
  const retreatTarget=priorIntent?.mode==='evading-threat'?priorIntent.targetCell:null;
  if(retreatTarget!==null&&retreatTarget!==undefined&&retreatTarget!==current
    &&chapter.coverCells.includes(retreatTarget)&&!chapter.failedCoverCells.includes(retreatTarget)
    &&(workAtRisk||unseenRecent.length>0||threats.some(t=>t.mode!=='patrol'))){
    // A guardian disappearing around a corner does not invalidate the cover
    // approach we just chose. Finish a short, still-legal approach rather than
    // immediately walking back into the same sighting. Arrival, a failed route
    // or a contrary visible patrol/stun observation releases this commitment.
    const continuation=route(retreatTarget,[...unsafeWork]);
    if(continuation&&continuation.path.length>1&&continuation.path.length<=5)
      return move(retreatTarget,'evading-threat',
        'Complete the chosen approach to cover while the last threat sighting remains unresolved.',[...unsafeWork]);
  }
  const objective=(extraAvoid:number[]=[],preserveConcrete=false):MazeDecision|null=>{
    const goalRoute=(target:number)=>route(target,extraAvoid);
    const goalMove=(target:number,mode:MazeDecision['intent']['mode'],explanation:string)=>move(target,mode,explanation,extraAvoid);
    const inscriptions=unread.filter(i=>!unsafeWork.has(i.cell)).map(i=>({i,path:goalRoute(i.cell)}))
      .filter(x=>x.i.cell===current||!!x.path).sort((a,b)=>(a.path?.path.length??0)-(b.path?.path.length??0)||a.i.cell-b.i.cell);
    if(inscriptions[0])return inscriptions[0].i.cell===current
      ?interact('Read the inscription before making another adjustment.')
      :goalMove(inscriptions[0].i.cell,'following-clue','Investigate the discovered inscription.');
    const desired=unfinished.filter(d=>!unsafeWork.has(d.cell)).flatMap(dial=>{
      const target=desiredSetting(dial.symbol);
      return target!==undefined&&dial.setting!==target?[{dial,target,path:goalRoute(dial.cell)}]:[];
    }).filter(x=>x.dial.cell===current||!!x.path)
      .sort((a,b)=>(a.path?.path.length??0)-(b.path?.path.length??0)||a.dial.cell-b.dial.cell);
    if(desired[0]){
      const {dial,target}=desired[0];
      const explanation=dial.symbol==='tide'?`The inscription specifies tide mark ${target+1}; align the sluice.`
        :`Combine the tide mark and sun offset: the sun belongs at mark ${target+1}.`;
      return dial.cell===current?interact(explanation,'unlocking-route'):goalMove(dial.cell,'unlocking-route',explanation);
    }
    // One uninformed manipulation is a bounded experiment only if the dial was
    // physically found before the relevant clue. It yields a real changed rotor
    // and audible consequence, and is never repeated as random "thinking".
    if(chapter.experiments===0&&!tideFact&&!sunFact){
      const dial=chapter.dials.find(d=>d.cell===current);
      if(dial&&!unsafeWork.has(current))return interact('Test the unfamiliar dial once, then seek its inscription.','inspecting-hazard');
    }
    if(settingsMatch&&chapter.bridge&&!chapter.bridge.open){
      // Matching the observed settings is a hypothesis, not permission to read
      // the hidden latch. Return to the learned threshold and observe the result.
      // Without this step, an offscreen successful solve left the sole frontier
      // behind a remembered closed edge and caused permanent waiting in cover.
      const approaches=[chapter.bridge.a,chapter.bridge.b].map(cell=>({cell,path:goalRoute(cell)}))
        .filter(x=>x.path&&x.path.path.length>1).sort((a,b)=>a.path!.path.length-b.path!.path.length||a.cell-b.cell);
      if(approaches[0])return goalMove(approaches[0].cell,'revising-map',
        'Both dials match the inscriptions. Return to the bridge to test the solution.');
    }
    if(chapter.bridge?.open){
      const goal=knownExit;
      if(goal!==undefined&&goal!==null){const decision=goalMove(goal,'searching-exit','The way home is visible beyond the restored bridge.');if(decision)return decision;}
    }
    // A temporarily unsafe known task is not a reason to invent an unrelated
    // exploration detour and reverse toward the task on the next observation.
    if(preserveConcrete&&concretePending)return null;
    const archiveCells=new Set(chapter.landmarks.filter(l=>l.style==='archive').flatMap(l=>l.cells));
    const needClue=chapter.inscriptions.filter(i=>i.read).length<2;
    const frontiers=belief.frontiers.flatMap(frontier=>{
      const path=findKnownPath(belief,current,frontier,{inventory:observation.inventory,
        avoidCells:[...avoid,...dangerNeighbors,...extraAvoid],allowUnknownGoal:true});
      if(!path||path.path.length<2)return [];
      const repeats=path.path.slice(1).reduce((sum,cell)=>sum+Math.min(5,belief.cells[String(cell)]?.visits??0),0);
      const recentRisk=path.path.slice(1).reduce((sum,cell)=>sum+chapter.dangerMemory.filter(m=>
        observation.tick-m.tick<=8&&distance(cell,m.cell)<=2).length*8,0);
      const archiveApproach=needClue&&path.path.some(cell=>archiveCells.has(cell));
      return [{frontier,path,score:path.path.length*2+repeats+recentRisk-(archiveApproach?16:0)}];
    }).sort((a,b)=>a.score-b.score||a.frontier-b.frontier);
    if(frontiers[0]){
      const {frontier,path}=frontiers[0];
      return {action:{kind:'move',targetCell:path.path[1]},intent:{mode:'exploring',confidence:.75,
        explanation:needClue&&path.path.some(cell=>archiveCells.has(cell))?'Search the discovered archive for the missing inscription.'
          :'Explore a safe unknown passage and remember the way back.',nodeExpansions:path.expansions,fallbackUsed:false},plannedPath:path.path,targetCell:frontier};
    }
    return null;
  };
  const pressing=threats.filter(t=>distance(current,t.cell)<=3&&(t.mode!=='patrol'||distance(current,t.cell)<=1));
  const concealing=chapter.hidden&&!chapter.failedCoverCells.includes(current)
    &&threats.some(t=>distance(current,t.cell)<=5&&(t.mode!=='patrol'||distance(current,t.cell)<=2));
  if(concealing||pressing.length){
    // An observed threat does not make every exit from a hiding place unsafe.
    // Try an actual objective through learned passages before waiting. This
    // model assumes no unseen wall and no unobserved guardian direction: an
    // incomplete straight sightline remains a risk, and every visible guardian
    // is treated as capable of looking along any open corridor.
    const exposed=(from:number,target:number)=>{
      if(chapter.coverCells.includes(target))return false;
      if(from===target)return true;
      if(from%width!==target%width&&Math.floor(from/width)!==Math.floor(target/width))return false;
      const step=from%width===target%width?Math.sign(target-from)*width:Math.sign(target-from);
      for(let at=from;at!==target;at+=step){
        const next=at+step,known=belief.cells[String(at)];
        if(!known)return true;
        if(known.blocked||!known.neighbors.includes(next))return false;
        if(closedKnownEdge(at,next))return false;
      }
      return true;
    };
    const exposedCells=Object.values(belief.cells).filter(c=>threats.some(t=>exposed(t.cell,c.cell))).map(c=>c.cell);
    const candidate=objective(exposedCells,true),path=candidate?.plannedPath??[];
    const firstSteps=path.slice(1,3);
    const recent=observation.recentCells,returnsToOscillation=recent.length>=3
      &&recent.at(-3)===current&&path[1]===recent.at(-2);
    if(candidate?.action.kind==='move'&&firstSteps.length>0&&!returnsToOscillation
      &&firstSteps.every(cell=>!!belief.cells[String(cell)]&&!avoid.includes(cell)
        &&!dangerNeighbors.includes(cell)&&!threats.some(t=>exposed(t.cell,cell)))){
      return {...candidate,intent:{...candidate.intent,explanation:
        `A known passage avoids the guardian’s current view. ${candidate.intent.explanation}`}};
    }
  }
  if(concealing)return wait('Stay concealed until Thornback loses the trail.');
  if(pressing.length){
    const covers=chapter.coverCells.filter(cell=>cell!==current&&!chapter.failedCoverCells.includes(cell)).map(cell=>({cell,path:route(cell,dangerNeighbors)}))
      .filter((x):x is {cell:number;path:NonNullable<ReturnType<typeof route>>}=>!!x.path&&x.path.path.length<=5)
      .sort((a,b)=>a.path.path.length-b.path.path.length||a.cell-b.cell);
    if(chapter.coverCells.includes(current)&&!chapter.failedCoverCells.includes(current))return wait('Hide in the reeds; the guardian is searching this passage.');
    if(covers[0])return move(covers[0].cell,'evading-threat','Break the guardian’s sightline using a discovered reed alcove.',dangerNeighbors);
    const close=pressing.find(t=>distance(current,t.cell)>=1&&distance(current,t.cell)<=2&&(current%width===t.cell%width||Math.floor(current/width)===Math.floor(t.cell/width)));
    if(close&&!close.lanternCountered){
      const remembered=chapter.dangerMemory.find(t=>t.id===close.id);
      // Retreat after a recent visible counter; a repeated WAIT cannot be
      // represented as a new lantern charge during the recharge interval.
      if(!remembered||remembered.mode!=='stunned')return wait('Brace the lantern against the approaching guardian.');
    }
    const neighbors=(belief.cells[String(current)]?.neighbors??[]).filter(cell=>!avoid.includes(cell)&&!dangerNeighbors.includes(cell));
    neighbors.sort((a,b)=>Math.min(...threats.map(t=>distance(b,t.cell)))-Math.min(...threats.map(t=>distance(a,t.cell)))
      ||(belief.cells[String(a)]?.visits??0)-(belief.cells[String(b)]?.visits??0)||a-b);
    if(neighbors[0]!==undefined)return move(neighbors[0],'evading-threat','Change corridor and make the guardian search the last sighting.');
    return wait('Hold the lantern while the observed escape passage is blocked.');
  }
  const progress=objective([],workAtRisk);if(progress)return progress;
  if(workAtRisk){
    if(unsafeWork.has(current)){
      const excluded=[...unsafeWork],covers=chapter.coverCells.filter(cell=>cell!==current)
        .map(cell=>({cell,path:route(cell,excluded)})).filter(x=>x.path&&x.path.path.length>1)
        .sort((a,b)=>a.path!.path.length-b.path!.path.length||a.cell-b.cell);
      if(covers[0])return move(covers[0].cell,'evading-threat',
        'Thornback is only stunned. Leave its reach before returning to the mechanism.',excluded);
      const neighbors=(belief.cells[String(current)]?.neighbors??[])
        .filter(cell=>!unsafeWork.has(cell)&&!avoid.includes(cell)&&!dangerNeighbors.includes(cell))
        .sort((a,b)=>(belief.cells[String(a)]?.visits??0)-(belief.cells[String(b)]?.visits??0)||a-b);
      if(neighbors[0]!==undefined)return move(neighbors[0],'evading-threat',
        'Step away from the stunned guardian before working at the mechanism again.',excluded);
    }
    return wait('The guardian still lies within reach of the mechanism. Wait for an observed opening.');
  }
  if(threats.length)return wait(chapter.hidden?'Wait for a safe gap in the observed patrol.':'The guardian blocks the known routes; wait for an opening.');
  return null;
}
