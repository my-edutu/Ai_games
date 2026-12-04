'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
let factory;
test.before(async()=>{factory=(await import(`data:text/javascript;base64,${Buffer.from(fs.readFileSync('public/ai-battle-royale/broadcast.js','utf8')).toString('base64')}`)).createBroadcastDirector;});
const actor=(id,extra={})=>({id,name:id,alive:true,kills:0,hp:100,targetId:null,fireTick:-1000,hitTick:-1000,intent:'Exploring',...extra});
const view=(tick,agents,events=[])=>({matchId:1,tick,time:tick/20,phase:'running',remaining:agents.filter(a=>a.alive).length,winner:null,agents,events});
test('director leaves quiet action for an actual elimination after a bounded dwell, without rapid repeated cuts',()=>{
 const d=factory();const agents=[actor('a'),actor('b'),actor('c')];let s=view(100,agents);assert.equal(d.select(s).id,'a');
 s=view(120,[actor('a'),actor('b',{targetId:'c',fireTick:120}),actor('c')]);assert.equal(d.select(s,{focusedId:'a'}).id,'a');
 s=view(164,[actor('a'),actor('b',{kills:1}),actor('c',{alive:false})],[{id:1,tick:164,kind:'elimination',actor:'b',target:'c'}]);
 const cut=d.select(s,{focusedId:'a'});assert.equal(cut.id,'b');assert.equal(cut.reason,'ELIMINATION CONFIRMED');
 s=view(165,[actor('a',{fireTick:165,targetId:'b',hp:10,hitTick:165}),actor('b'),actor('c',{alive:false})]);assert.equal(d.select(s,{focusedId:'b'}).id,'b');
});
test('manual follow remains locked and a selected death or match rewind resets stale direction',()=>{
 const d=factory();const s=view(500,[actor('a'),actor('b',{fireTick:500,targetId:'a'})]);
 assert.equal(d.select(s,{mode:'follow',focusedId:'a'}).id,'a');
 assert.equal(d.select(view(501,[actor('a',{alive:false}),actor('b')]),{focusedId:'a'}).id,'b');
 assert.equal(d.select(view(60,[actor('a'),actor('b')]),{focusedId:'b'}).id,'b');
});
