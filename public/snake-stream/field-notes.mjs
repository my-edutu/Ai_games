/**
 * Spectator field notes. Truthful, public-only editorial copy for spectators
 * joining at any moment: no invented predator, prey, biome, decision or event.
 * Pure data projection; never mutates AI/simulation or reads hidden state.
 */
const modes = Object.freeze({
  'seek-food': ['FORAGING', 'Following the next harvest'],
  'preserve-space': ['MAKING ROOM', 'Keeping a route through its own body'],
  'follow-tail': ['NAVIGATING', 'Following the space behind its tail'],
  'escape-hazard': ['EVADING', 'Moving away from a dangerous route'],
  'fallback-survival': ['SURVIVING', 'Searching for a way through'],
  'replan': ['REORIENTING', 'Reconsidering the visible route'],
  'cycle-fill': ['EXPLORING', 'Filling the remaining garden carefully'],
  'long-horizon': ['PATHFINDING', 'Protecting room to grow'],
});
const cellDistance=(a,b,width)=>Math.abs(a%width-b%width)+Math.abs(Math.floor(a/width)-Math.floor(b/width));
const validCell=(n,total)=>Number.isInteger(n)&&n>=0&&n<total;

/** @returns {{kind:string,title:string,detail:string}} */
export function creatureFieldNote(snapshot,previous=null) {
  if (!snapshot || !Number.isInteger(snapshot.width) || snapshot.width<2 ||
      !Number.isInteger(snapshot.height) || snapshot.height<1) {
    return {kind:'offline',title:'AWAITING THE GARDEN',detail:'Waiting for a verified game state.'};
  }
  if (snapshot.lifecycle && snapshot.lifecycle!=='running') {
    return {kind:'intermission',title:'BETWEEN ADVENTURES',
      detail:snapshot.result?.reason==='victory'?'The last run reached its goal.':'A new autonomous run will follow.'};
  }
  const total=snapshot.width*snapshot.height;
  const head=snapshot.snake?.[0]?.cell;
  if (!validCell(head,total)) return {kind:'offline',title:'VIEW RECOVERING',detail:'Waiting for the next valid serpent position.'};
  const prior=previous?.runToken===snapshot.runToken&&
    Number.isInteger(previous?.movementStep)&&previous.movementStep<snapshot.movementStep?previous:null;
  const danger=Array.isArray(snapshot.hazards)
    ? snapshot.hazards.some(h=>h?.active===true&&validCell(h.cell,total)&&cellDistance(head,h.cell,snapshot.width)<=3)
    :false;
  if (danger) return {kind:'danger',title:'DANGER CLOSE',
    detail:'An active trap is within three steps of the serpent.'};
  if (Number(snapshot.dangerLevel)>=2) return {kind:'danger',title:'HIGH ALERT',
    detail:'The live game reports elevated danger.'};
  const foods=Number(snapshot.foodsCollected);
  if (prior&&Number.isFinite(foods)&&foods>Number(prior.foodsCollected))
    return {kind:'harvest',title:'A FRESH HARVEST',
      detail:'The live tally increased. The serpent has collected another fruit.'};
  const food=snapshot.food?.cell;
  if (validCell(food,total)) {
    const steps=cellDistance(head,food,snapshot.width);
    if (steps<=2) return {kind:'harvest',title:'HARVEST IN SIGHT',
      detail:'The next fruit is only '+steps+' '+(steps===1?'step':'steps')+' away.'};
  }
  const mode=modes[snapshot.ai?.mode];
  if(mode) return {kind:'journey',title:mode[0],detail:mode[1]+'.'};
  return {kind:'journey',title:'THE JOURNEY CONTINUES',
    detail:'Watching the verified route unfold, one movement at a time.'};
}
