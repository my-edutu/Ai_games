'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {DungeonRuntime,assertDungeonState,profile,emptyMemory,planPurchase,planWardenStrike}=require('../../dist/games/ai-dungeon/src/index.js');
test('explicit rules and detached public state preserve legacy default',()=>{
 const old=DungeonRuntime.create('renewal');assert.equal(old.publicState().version,'0.6.0');
 const g=DungeonRuntime.create('renewal',3),saved=g.save(),p=g.publicState();assert.equal(p.version,'0.7.0');
 p.map[1]='x';p.exit.x=99;p.gearMemory.records.ranger.close=99;assert.deepEqual(g.save(),saved);
 assert.deepEqual(DungeonRuntime.restore(saved).save(),saved);
 assert.throws(()=>DungeonRuntime.restore({...saved,version:'0.6.0'}),/version mismatch/);
});
test('gear tradeoffs are real and purchase requires observations, price and reserve',()=>{
 const actors=DungeonRuntime.create('purchase',3).state.units,m=emptyMemory();
 assert.equal(planPurchase(actors,m,1000,2),null);
 m.records.ranger.far=30;m.records.ranger.mid=4;
 assert.equal(planPurchase(actors,m,139,2),null);assert.equal(planPurchase(actors,m,140,2).to,'longbow');
 const close=emptyMemory();close.records.ranger.close=30;assert.equal(planPurchase(actors,close,140,2).to,'recurve');
 const injury=emptyMemory();Object.assign(injury.records.vanguard,{attacks:10,damage:10,loss:100});assert.equal(planPurchase(actors,injury,140,2).to,'bulwark');
 const heal=emptyMemory();Object.assign(heal.records.mystic,{heals:5,starved:6,attacks:1});assert.equal(planPurchase(actors,heal,140,2).to,'restoration');
 assert.equal(profile({kind:'vanguard',gear:'bulwark'}).maxHp,145);assert.equal(profile({kind:'mystic',gear:'restoration'}).focus,6);
 assert.throws(()=>profile({kind:'mystic',gear:'longbow'}));
});
function fixture(gear){
 const g=DungeonRuntime.create('fixture',3),s=g.state;s.map=Array.from({length:19},(_,z)=>z===0||z===18?'#'.repeat(19):'#'+'.'.repeat(17)+'#');s.exit={x:17,z:17};s.relics=[];s.traps=[];s.tick=0;s.level=1;
 const r=s.units.find(u=>u.kind==='ranger');Object.assign(r,{x:2,z:2,gear,hp:85});s.units=[r,{id:'test-revenant',kind:'revenant',faction:'enemy',x:7,z:2,hp:50,maxHp:50,attack:1,cooldown:1}];assertDungeonState(s);return g;
}
test('synthetic legal firing fixture: longbow actually hits five cells away',()=>{const a=fixture('field'),b=fixture('longbow');a.step();b.step();assert.equal(a.state.units[1].hp,50);assert.equal(b.state.units[1].hp,38);assert.equal(b.state.gearMemory.records.ranger.damage,12);});
test('synthetic cleared floor: surviving companion physically reaches portal',()=>{const g=fixture('field');g.state.units=g.state.units.slice(0,1);g.state.exit={x:5,z:2};for(let i=0;i<6&&g.state.floor===1;i++)g.step();assert.equal(g.state.floor,2);});
test('Sentinel warning and impact clock agree',()=>{const g=DungeonRuntime.create('cadence',3),s=g.state,b=s.units.find(u=>u.kind==='warden');s.tick=5;assert.equal(planWardenStrike(s,b).attackTick,8);assert.equal(planWardenStrike(s,b).turnsUntilImpact,3);});
test('natural independent seed replay and periodic exact restore',()=>{for(let i=0;i<6;i++){const a=DungeonRuntime.create('renewal-holdout-'+i,3);let b=DungeonRuntime.restore(a.save());for(let j=0;j<500;j++){assert.equal(a.step().checksum,b.step().checksum);if(j%100===99){b=DungeonRuntime.restore(a.save());assert.deepEqual(a.save(),b.save());}}}});
