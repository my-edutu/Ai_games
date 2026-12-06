'use strict';
// Shared by the real Node livestream host and the isolated browser-preview
// worker. Neither rendering adapter may alter this authority configuration.
const ADVENTURE_CONFIG=Object.freeze({width:17,height:11,profile:'chambers',level:4,
  layoutId:'tideglass-resonance-v1',intermissionTicks:8,maxTicks:1800,visibilityRadius:3,
  loopChancePermille:170,keyCount:0,trapCount:0,threatCount:1,memoryTtl:2000,
  noProgressTicks:300,repairAttempts:3});
const BALLAST_CONFIG=Object.freeze({...ADVENTURE_CONFIG,layoutId:'tideglass-ballast-v1'});
function adventureChapter(chapter='adventure'){
  if(chapter==='adventure')return {config:ADVENTURE_CONFIG,seed:'resonance-first-light'};
  if(chapter==='ballast')return {config:BALLAST_CONFIG,seed:'ballast-first-light'};
  throw new RangeError('chapter');
}
function adventurePresentationDelay(snapshot){
  if(snapshot.result)return 1100;
  const action=snapshot.adventure?.activity;
  return action?.tick===snapshot.tick&&['push','return'].includes(action.kind)?5400
    :action?.tick===snapshot.tick&&action.kind==='read'?1900
    :action?.tick===snapshot.tick&&action.kind==='tune'?1500:1100;
}
function boundedMazeViewport(width,height,fallbackWidth=1280,fallbackHeight=720){
  const dimension=(value,min,fallback,max)=>Number.isFinite(value)?Math.max(min,Math.min(max,Math.round(value))):fallback;
  return{width:dimension(width,320,fallbackWidth,4096),height:dimension(height,180,fallbackHeight,2160)};
}
module.exports={ADVENTURE_CONFIG,BALLAST_CONFIG,adventureChapter,adventurePresentationDelay,boundedMazeViewport};
