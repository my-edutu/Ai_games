'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const {bundleWorker}=require('../../scripts/export-maze-preview.cjs');
const {createSession,advance,ADVENTURE_CONFIG,publicPresentationDelay}=require('../../scripts/serve-maze-stream.cjs');
const code=bundleWorker(path.resolve(__dirname,'../../scripts/maze-browser-worker.cjs')).code;
function worker(){
  const messages=[];let timer=null,delay=null;
  const self={postMessage:value=>messages.push(structuredClone(value)),close(){timer=null;}};
  vm.runInNewContext(code,{self,structuredClone,setTimeout(fn,ms){timer=fn;delay=ms;return 1;},clearTimeout(){timer=null;}});
  return{messages,self,next(){const fn=timer;timer=null;fn?.();},get delay(){return delay;},get active(){return !!timer;}};
}
test('the packaged worker follows the real authority across a full escape and restart',()=>{
  const browser=worker(),node=createSession('resonance-first-light',ADVENTURE_CONFIG);
  browser.self.onmessage({data:{type:'start',width:1280,height:720}});
  const first=node.controller.frame().snapshot.runToken;let restarted=false;
  for(let i=0;i<220;i++){
    const message=browser.messages.at(-1);assert.equal(message.type,'frame');
    const expected=node.controller.frame(1280,720),actual=message.frame;
    assert.equal(JSON.stringify(actual.snapshot),JSON.stringify(expected.snapshot));
    assert.equal(actual.scene,expected.scene);assert.ok(actual.replayAvailable<=360);
    for(const forbidden of ['world','seed','passages','shortestSolutionLength','lastKnownCell'])
      assert.equal(Object.hasOwn(actual.snapshot,forbidden),false);
    if(actual.snapshot.runToken!==first)restarted=true;
    const before=expected.snapshot;const accepted=advance(node);assert.equal(accepted.accepted,true);
    browser.next();assert.equal(browser.delay,publicPresentationDelay(before,node.controller.frame().snapshot));
  }
  assert.equal(restarted,true);browser.self.onmessage({data:{type:'stop'}});assert.equal(browser.active,false);
});
test('narrow or malformed viewport dimensions cannot kill preview startup or resizing',()=>{
  for(const width of [0,180,280,319,320,Infinity,NaN]){
    const browser=worker();assert.doesNotThrow(()=>browser.self.onmessage({data:{type:'start',width,height:1}}));
    assert.equal(browser.messages.at(-1).type,'frame');assert.equal(browser.active,true);
    assert.doesNotThrow(()=>browser.self.onmessage({data:{type:'viewport',width:180,height:0}}));
    browser.next();assert.equal(browser.messages.at(-1).type,'frame');assert.equal(browser.active,true);
    browser.self.onmessage({data:{type:'stop'}});
  }
});
