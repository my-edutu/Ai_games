'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const {bundleWorker}=require('../../scripts/export-maze-preview.cjs');
const {createSession,advance,publicPresentationDelay}=require('../../scripts/serve-maze-stream.cjs');
const config=require('../../scripts/maze-adventure-config.cjs');
const code=bundleWorker(path.resolve(__dirname,'../../scripts/maze-browser-worker.cjs')).code;
function worker(){
  const messages=[];let timer=null,delay=null;
  const self={postMessage:value=>messages.push(structuredClone(value)),close(){timer=null;}};
  vm.runInNewContext(code,{self,structuredClone,setTimeout(fn,ms){timer=fn;delay=ms;return 1;},clearTimeout(){timer=null;}});
  return{messages,self,next(){const fn=timer;timer=null;fn?.();},get delay(){return delay;},get active(){return !!timer;}};
}

test('the ballast chapter is an explicit selection with its own bounded physical action cadence',()=>{
  assert.equal(config.ADVENTURE_CONFIG.layoutId,'tideglass-resonance-v1');
  assert.equal(config.BALLAST_CONFIG?.layoutId,'tideglass-ballast-v1');
  assert.equal(Object.isFrozen(config.BALLAST_CONFIG),true);
  for(const kind of ['push','return']){
    const current={layoutId:'tideglass-ballast-v1',tick:12,adventure:{activity:{kind,tick:12}}};
    assert.equal(config.adventurePresentationDelay(current),5400);
    assert.equal(publicPresentationDelay(null,current),5400);
    assert.equal(config.adventurePresentationDelay({...current,tick:13}),1100,'stale activity cannot extend ordinary travel');
    assert.equal(config.adventurePresentationDelay({...current,result:{reason:'escape'}}),1100);
  }
});

test('the opt-in packaged ballast worker matches the host through physical pushes, escape and restart',()=>{
  assert.ok(config.BALLAST_CONFIG,'the host must supply the exact opt-in configuration');
  const browser=worker(),node=createSession('ballast-first-light',config.BALLAST_CONFIG);
  browser.self.onmessage({data:{type:'start',chapter:'ballast',width:1280,height:720}});
  const first=node.controller.frame().snapshot.runToken;let escaped=false,restarted=false,pushes=0;
  for(let i=0;i<210;i++){
    const message=browser.messages.at(-1);assert.equal(message.type,'frame');
    const expected=node.controller.frame(1280,720),actual=message.frame;
    assert.equal(JSON.stringify(actual.snapshot),JSON.stringify(expected.snapshot));
    assert.equal(actual.scene,expected.scene);
    assert.equal(Object.hasOwn(actual.snapshot,'world'),false);
    assert.equal(Object.hasOwn(actual.snapshot.adventure.ballast,'releaseProof'),false);
    assert.equal(Object.hasOwn(actual.snapshot.adventure.ballast,'variant'),false);
    if(actual.snapshot.result?.reason==='escape')escaped=true;
    if(actual.snapshot.adventure.activity.kind==='push'&&actual.snapshot.adventure.activity.tick===actual.snapshot.tick)pushes++;
    if(actual.snapshot.runToken!==first){restarted=true;break;}
    const before=expected.snapshot;assert.equal(advance(node).accepted,true);browser.next();
    assert.equal(browser.delay,publicPresentationDelay(before,node.controller.frame().snapshot));
  }
  assert.equal(escaped,true);assert.equal(restarted,true);assert.ok(pushes>=4);
  browser.self.onmessage({data:{type:'stop'}});assert.equal(browser.active,false);
});

test('unsupported chapter input pauses the preview instead of selecting unreviewed authority options',()=>{
  for(const chapter of ['oracle-test','tideglass-ballast-v1',{layoutId:'tideglass-ballast-v1'}]){
    const browser=worker();browser.self.onmessage({data:{type:'start',chapter,width:1280,height:720}});
    assert.equal(browser.messages.at(-1).type,'fault');assert.equal(browser.active,false);
  }
});
