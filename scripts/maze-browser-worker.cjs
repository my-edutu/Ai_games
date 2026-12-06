'use strict';
// Entry for the static preview only. The normal partial-observation authority
// runs in a Worker; its world, seed and guardian memory never cross to the UI.
const {MazeRuntime}=require('../dist/games/ai-maze-escape/src/runtime/run.js');
const {buildMazeRenderSnapshot}=require('../dist/games/ai-maze-escape/src/presentation/snapshot.js');
const {MazePresentationController}=require('../dist/games/ai-maze-escape/src/presentation/controller.js');
const {adventureChapter,adventurePresentationDelay,boundedMazeViewport}=require('./maze-adventure-config.cjs');
let runtime,controller,timer,started=false,width=1280,height=720,delay=1100;
function publish(){
  const frame=controller.frame(width,height);
  self.postMessage({type:'frame',frame:{...frame,stepDurationMs:delay,simulationStepDurationMs:1100,hostMode:'browser-preview'}});
}
function fault(){
  clearTimeout(timer);
  controller?.failOutput('The preview expedition has paused.');
  // Fault reporting must still work if publishing the last view itself fails.
  try{if(controller)publish();}catch{}
  self.postMessage({type:'fault',message:'The preview expedition has paused. Reload to start a new expedition.'});
}
function next(){
  try{
    runtime.step();
    const intermediate=runtime.drainPresentationFrames();
    let events=runtime.drainEvents(),extraDelay=0;
    for(const frame of intermediate){
      const phaseEvents=events.filter(event=>event.seq<=frame.throughEventSeq);
      events=events.filter(event=>event.seq>frame.throughEventSeq);
      if(!controller.accept(frame.snapshot,phaseEvents).accepted)throw new Error('Intermediate presentation boundary rejected');
      delay=adventurePresentationDelay(frame.snapshot);extraDelay+=delay;publish();
    }
    const snapshot=buildMazeRenderSnapshot(runtime.state),accepted=controller.accept(snapshot,events);
    if(!accepted.accepted)throw new Error('Presentation boundary rejected');
    delay=adventurePresentationDelay(snapshot);publish();timer=setTimeout(next,delay+extraDelay);
  }catch{
    // A preview fault pauses, rather than silently advancing a corrupted run.
    fault();
  }
}
self.onmessage=event=>{
  const message=event.data;
  if(!message||typeof message!=='object')return;
  try{
  if(message.type==='start'&&!started){
    started=true;({width,height}=boundedMazeViewport(message.width,message.height));
    const chapter=adventureChapter(message.chapter??'adventure');
    runtime=MazeRuntime.create(chapter.config,chapter.seed,{policy:'partial-observation'});
    controller=new MazePresentationController({replayCapacity:360,maxEntities:2048,muted:false});
    controller.accept(buildMazeRenderSnapshot(runtime.state),runtime.drainEvents());publish();timer=setTimeout(next,delay);
  }else if(message.type==='viewport'&&started){
    ({width,height}=boundedMazeViewport(message.width,message.height,width,height));publish();
  }else if(message.type==='stop'){clearTimeout(timer);self.close();}
  }catch{fault();}
};
