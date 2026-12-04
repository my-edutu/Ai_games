'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const base=path.join(__dirname,'../../public/ai-dungeon'),manifest=JSON.parse(fs.readFileSync(path.join(base,'recovered-assets.json')));
test('all fourteen recovered binary assets match their original git content addresses',()=>{
 assert.equal(manifest.assets.length,14);
 for(const a of manifest.assets){const b=fs.readFileSync(path.join(base,a.path));assert.equal(b.length,a.bytes,a.path);
 const sha=crypto.createHash('sha1').update('blob '+b.length+'\\0'.replace('\\0','\0')).update(b).digest('hex');assert.equal(sha,a.gitBlob,a.path);
 if(a.path.endsWith('.glb')){assert.equal(b.readUInt32LE(0),0x46546c67);assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
 const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8'));assert.ok(j.skins.some(s=>s.joints.length>=23));assert.ok(j.nodes.some(n=>Number.isInteger(n.skin)));
 for(const name of ['Idle','Walk','Run','Attack','Cast','Guard','Hurt','Death','Dodge','BowShoot'])assert.ok(j.animations.some(a=>a.name===name&&a.channels.length>0),name);
 }else{assert.equal(b[0],255);assert.equal(b[1],216);}
 }
});
test('one authored pose clock uses observed travel and does not restart strikes',async()=>{
 const source=fs.readFileSync(path.join(base,'adventure-pose-plan.js'));const {advanceAdventurePose,adventureAssetKey}=await import('data:text/javascript;base64,'+source.toString('base64'));
 const input={kind:'ranger',hp:85,action:'move',tick:1,travel:.19,dt:.067};let a=advanceAdventurePose(null,input);assert.equal(a.clip,'Run');assert.ok(Math.abs(a.phase-.1)<1e-9);
 a=advanceAdventurePose(a,{...input,action:'attack',tick:2,travel:0});assert.equal(a.clip,'BowShoot');assert.equal(a.time,0);
 a=advanceAdventurePose(a,{...input,action:'attack',tick:2,travel:0});assert.equal(a.change,false);assert.ok(a.time>0);
 a=advanceAdventurePose(a,{...input,action:'idle',tick:3,travel:0});assert.equal(a.clip,'BowShoot');
 a=advanceAdventurePose(a,{...input,hp:0,action:'idle',tick:4,travel:0});assert.equal(a.clip,'Death');
 for(let i=0;i<20;i++)a=advanceAdventurePose(a,{...input,hp:0,action:'idle',tick:5+i,travel:0,dt:.1});
 assert.ok(Math.abs(a.time-34/30)<1e-9);assert.equal(adventureAssetKey({kind:'ranger',gear:'longbow'}),'ranger-longbow');
});
