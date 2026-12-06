import type {MazeObservation} from './observation';
import type {MazeBeliefState} from '../state/types';
import type {MazeDecision} from './policy';
import type {MazeAction} from '../../../../packages/game-contracts/src/index';
import {findKnownPath} from './pathing';
import {searchBallast,ballastMatches} from '../adventure/ballast-search';
import {BALLAST_HISTORY_LIMIT} from '../adventure/ballast-types';

// No state/world argument: this boundary cannot inspect private patrols,
// geometry, seeds, target locations or the validator's solution witness.
export function chooseBallastAction(observation:MazeObservation,belief:MazeBeliefState,width:number,
  prior?:Readonly<{mode:MazeDecision['intent']['mode'];targetCell:number|null}>):MazeDecision|null {
  const chapter=observation.adventure,puzzle=chapter?.ballast;if(!chapter||!puzzle)return null;
  const current=observation.currentCell,loads=new Set(puzzle.trolleys.map(t=>t.cell));
  const hazards=new Set(Object.values(belief.cells).filter(c=>c.blocked||c.trap).map(c=>c.cell));
  const bodies=new Set(observation.threats.map(t=>t.cell));
  const live=observation.threats.filter(t=>t.mode!=='stunned');
  const closed=(a:number,b:number)=>Object.values(belief.doors).some(d=>!d.open&&((d.a===a&&d.b===b)||(d.a===b&&d.b===a)));
  const distance=(a:number,b:number)=>Math.abs(a%width-b%width)+Math.abs(Math.floor(a/width)-Math.floor(b/width));
  const neighbors=(cell:number)=>(belief.cells[String(cell)]?.neighbors??[]).filter(n=>!closed(cell,n)&&!hazards.has(n));
  const sight=(from:number,to:number)=>{
    if(from===to)return true;
    if(chapter.coverCells.includes(to))return false;
    if(from%width!==to%width&&Math.floor(from/width)!==Math.floor(to/width))return false;
    const delta=from%width===to%width?Math.sign(to-from)*width:Math.sign(to-from);
    for(let at=from;at!==to;at+=delta){
      const next=at+delta;if(loads.has(next)||hazards.has(next)||closed(at,next))return false;
      const cell=belief.cells[String(at)];if(!cell)return true;if(!cell.neighbors.includes(next))return false;
    }
    return true;
  };
  const reach=new Set(observation.threats.flatMap(t=>neighbors(t.cell).filter(c=>!loads.has(c))));
  const recent=chapter.dangerMemory.filter(m=>observation.tick-m.tick<=(m.mode==='stunned'?6:10)
    &&m.mode!=='patrol'&&!observation.threats.some(t=>t.id===m.id))
    .flatMap(m=>[m.cell,...neighbors(m.cell).filter(c=>!loads.has(c))]);
  const risk=new Set([...bodies,...reach,...recent]);
  const path=(target:number,strict=true,unknown=false)=>findKnownPath(belief,current,target,
    {inventory:observation.inventory,avoidCells:[...hazards,...loads,...(strict?risk:bodies)],allowUnknownGoal:unknown});
  const decision=(action:MazeAction,mode:MazeDecision['intent']['mode'],explanation:string,cells:number[],target:number|null,expansions=0):MazeDecision=>({
    action,intent:{mode,confidence:mode==='exploring'?.7:.85,explanation,nodeExpansions:expansions,fallbackUsed:false},plannedPath:cells,targetCell:target});
  const move=(target:number,mode:MazeDecision['intent']['mode'],label:string,strict=true):MazeDecision|null=>{
    const route=path(target,strict);return route&&route.path.length>1?decision({kind:'move',targetCell:route.path[1]},mode,label,route.path,target,route.expansions):null;
  };
  const wait=(label:string)=>decision({kind:'wait'},'evading-threat',label,[current],null);
  const interact=(target:number,label:string,expansions=0)=>decision({kind:'interact',targetCell:target},'unlocking-route',label,[current,target],target,expansions);
  const immediate=(candidate:MazeDecision|null):MazeDecision|null=>{
    if(!candidate)return null;
    const target=candidate.action.targetCell;
    if(target!==undefined&&risk.has(target))return null;
    if(candidate.action.kind==='interact'&&target!==undefined&&target!==current){
      const destination=target+(target-current);if(bodies.has(destination)||risk.has(current))return null;
    }
    return candidate;
  };
  const explore=():MazeDecision|null=>{
    const candidates=belief.frontiers.flatMap(frontier=>{
      const route=path(frontier,true,true);if(!route||route.path.length<2)return [];
      const repeated=route.path.slice(1).reduce((n,c)=>n+Math.min(4,belief.cells[String(c)]?.visits??0),0);
      const nearRail=puzzle.railCells.some(cell=>distance(cell,frontier)<=2);
      return [{frontier,route,score:route.path.length*3+repeated-(nearRail?4:0)}];
    }).sort((a,b)=>a.score-b.score||a.frontier-b.frontier);
    const nearest=candidates[0];if(!nearest)return null;
    const retained=prior?.mode==='exploring'?candidates.find(c=>c.frontier===prior.targetCell
      &&c.score<=nearest.score+4):undefined;
    const chosen=retained??nearest;
    return decision({kind:'move',targetCell:chosen.route.path[1]},'exploring',
      'Survey a reachable passage to learn the rail junctions, sockets and ways around the loads.',chosen.route.path,chosen.frontier,chosen.route.expansions);
  };
  const reset=():MazeDecision|null=>{
    if(!puzzle.winch||!puzzle.pendingReturns)return null;
    if(current===puzzle.winch.cell)return interact(current,
      'The remembered arrangement has no known solution. Crank one real push back, then reassess.');
    return move(puzzle.winch.cell,'revising-map','Reach the return winch to recover the blocked trolley arrangement.');
  };
  const objective=():MazeDecision|null=>{
    if(puzzle.winch&&!puzzle.winch.instructionsRead){
      if(current===puzzle.winch.cell)return interact(current,'Read the winch instructions and the matching load markings.');
      const reading=move(puzzle.winch.cell,'following-clue','Inspect the discovered winch before moving its tethered loads.');if(reading)return reading;
    }
    const knownExit=observation.exitCell??Object.values(belief.cells).find(c=>c.exit)?.cell;
    if(chapter.bridge?.open&&knownExit!==undefined&&knownExit!==null){
      const escape=move(knownExit,'searching-exit','The counterweight bridge is open. Follow the learned route to the harbor.');if(escape)return escape;
    }
    if(chapter.bridge?.open)return explore();
    if(ballastMatches(puzzle.trolleys,puzzle.plates)){
      if(chapter.bridge){
        const approaches=[chapter.bridge.a,chapter.bridge.b].map(cell=>({cell,route:path(cell)}))
          .filter(p=>p.route&&p.route.path.length>1).sort((a,b)=>a.route!.path.length-b.route!.path.length||a.cell-b.cell);
        if(approaches[0])return move(approaches[0].cell,'revising-map','Both marked sockets are loaded. Observe whether the bridge has risen.');
      }
      return explore();
    }
    if(puzzle.pendingReturns>=BALLAST_HISTORY_LIMIT)return reset();
    if(puzzle.trolleys.length===2&&puzzle.plates.length===2){
      const graph=new Map(Object.values(belief.cells).filter(c=>!hazards.has(c.cell)).map(c=>[c.cell,
        c.neighbors.filter(n=>!hazards.has(n)&&!closed(c.cell,n))]));
      const plan=searchBallast({width,currentCell:current,neighbors:graph,railCells:puzzle.railCells,
        trolleys:puzzle.trolleys,plates:puzzle.plates});
      if(plan.status==='solved'&&plan.actions.length){
        const first=plan.actions[0]!,pushAt=plan.actions.findIndex(a=>a.kind==='interact');
        if(first.kind==='interact')return immediate(interact(first.targetCell!,
          'Push from this side to keep the junction clear and deliver the marked load to its socket.',plan.expansions));
        // A current guardian can invalidate the walking prefix without
        // invalidating the spatial plan. Re-route only to the learned stance.
        const stance=pushAt<=0?current:plan.actions[pushAt-1]!.targetCell!;
        const route=path(stance);if(route&&route.path.length>1)return decision({kind:'move',targetCell:route.path[1]},
          'unlocking-route','Circle to the trolley’s pushing side; its occupied square blocks the direct approach.',route.path,stance,plan.expansions+route.expansions);
        return null;
      }
      const survey=explore();if(survey)return {...survey,intent:{...survey.intent,nodeExpansions:survey.intent.nodeExpansions+plan.expansions}};
      const recovery=reset();if(recovery)return {...recovery,intent:{...recovery.intent,nodeExpansions:recovery.intent.nodeExpansions+plan.expansions}};
    }
    return explore();
  };
  const pressing=live.filter(t=>distance(current,t.cell)<=2&&sight(t.cell,current));
  if(pressing.length&&!chapter.hidden&&pressing.some(t=>!t.lanternCountered)
    &&(puzzle.lastCounterTick===null||observation.tick-puzzle.lastCounterTick>=8))
    return wait('Brace the lantern: Thornback is within the observed open approach.');
  // Keep a retreat after the guardian leaves this short view. Otherwise a
  // one-cell visibility radius produces an immediate U-turn into the same
  // stunned body, then a repeated capture when its visible stun wears off.
  if(prior?.mode==='evading-threat'&&prior.targetCell!==null&&prior.targetCell!==current
    &&chapter.coverCells.includes(prior.targetCell)&&!chapter.failedCoverCells.includes(prior.targetCell)){
    const continuation=move(prior.targetCell,'evading-threat','Complete the learned route to cover before returning to the working side.');
    if(continuation)return continuation;
  }
  const progress=immediate(objective());
  if(progress)return progress;
  // Temporary guardian occupancy never becomes a fictional permanent wall.
  // Use a learned alcove or an immediate legal side-step; do not guess a patrol.
  if(pressing.length||risk.has(current)){
    if(chapter.hidden&&!chapter.failedCoverCells.includes(current))return wait('Stay behind the reeds while the guardian checks the disturbed rails.');
    const covers=chapter.coverCells.filter(c=>c!==current&&!chapter.failedCoverCells.includes(c))
      .map(cell=>({cell,route:path(cell)})).filter(c=>c.route&&c.route.path.length<=7)
      .sort((a,b)=>a.route!.path.length-b.route!.path.length||a.cell-b.cell);
    if(covers[0])return move(covers[0].cell,'evading-threat','Break Thornback’s view behind a discovered reed screen.')!;
    const exits=neighbors(current).filter(c=>belief.cells[String(c)]&&!loads.has(c)&&!risk.has(c))
      .sort((a,b)=>(belief.cells[String(a)]?.visits??0)-(belief.cells[String(b)]?.visits??0)||a-b);
    if(exits[0]!==undefined)return decision({kind:'move',targetCell:exits[0]},'evading-threat',
      'Leave the occupied approach through an observed side passage.',[current,exits[0]],exits[0]);
  }
  return wait(live.length||recent.length?'The observed guardian blocks the next working position. Watch for a safe opening.'
    :'No complete route is known yet. Hold position and keep the learned trolley arrangement.');
}
