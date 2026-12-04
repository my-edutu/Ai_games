'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const fixtures=path.join(root,'games/ai-battle-royale/evidence/2026-12-04/campaign');
function setup(t){const directory=fs.mkdtempSync(path.join(os.tmpdir(),'royale-export-'));t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));const evidence=path.join(directory,'evidence');fs.mkdirSync(evidence);for(const name of ['match-6-final','match-24-final','match-25-countdown'])for(const suffix of ['.json','-public.json'])fs.copyFileSync(path.join(fixtures,name+suffix),path.join(evidence,name+suffix));return{directory,evidence,run(){return spawnSync(process.execPath,[path.join(root,'scripts/export-battle-royale-progress.cjs'),`--output=${directory}/site`,`--evidence-dir=${evidence}`],{cwd:root,encoding:'utf8'});}};}
test('recorded evidence export validates genuine pairs, labels both entry points and hashes actual exported bytes',t=>{
 const {directory,run}=setup(t),result=run();assert.equal(result.status,0,result.stderr);
 const dist=path.join(directory,'site/dist'),manifest=JSON.parse(fs.readFileSync(path.join(dist,'evidence-provenance.json')));
 assert.equal(manifest.checkpoints.length,3);
 for(const file of ['index.html','royale/dev/index.html']){const html=fs.readFileSync(path.join(dist,file),'utf8');assert.doesNotMatch(html,/OPEN LIVE GAME/);assert.match(html,/INSPECT RECORDED RESULT/);assert.match(html,/COVE MARIN \(20 points\)/);assert.match(html,/TALA NOVA \(78 points\)/);}
 const app=fs.readFileSync(path.join(dist,'royale/app.js'));assert.notEqual(manifest.inputSourceHashes['app.js'],manifest.exportedHashes['royale/app.js']);
 for(const file of ['royale/app.js','royale/index.html','royale/vendor/three.module.js','royale/fonts/DejaVuSans.ttf'])assert.equal(manifest.exportedHashes[file],crypto.createHash('sha256').update(fs.readFileSync(path.join(dist,file))).digest('hex'));
 assert.match(app.toString(),/royale\/evidence/);assert.doesNotMatch(fs.readFileSync(path.join(dist,'royale/index.html'),'utf8'),/The match keeps running independently/);
});
test('recorded evidence export rejects an unrelated public view and a consistently renamed wrong match',t=>{
 const {evidence,run}=setup(t);
 fs.copyFileSync(path.join(evidence,'match-25-countdown-public.json'),path.join(evidence,'match-6-final-public.json'));
 let result=run();assert.notEqual(result.status,0);assert.match(result.stderr,/public snapshot differs/);
 fs.copyFileSync(path.join(evidence,'match-25-countdown.json'),path.join(evidence,'match-6-final.json'));
 result=run();assert.notEqual(result.status,0);assert.match(result.stderr,/wrong match identity/);
});
test('recorded evidence export rejects invented winner text and an unobserved competition pair',t=>{
 const {evidence,run}=setup(t),file=path.join(evidence,'match-6-final-public.json'),snapshot=JSON.parse(fs.readFileSync(file));snapshot.winner='sol';fs.writeFileSync(file,JSON.stringify(snapshot));
 let result=run();assert.notEqual(result.status,0);assert.match(result.stderr,/public snapshot differs/);
 fs.copyFileSync(path.join(fixtures,'match-6-final-public.json'),file);
 const pairPath=path.join(evidence,'match-6-final.json'),pair=JSON.parse(fs.readFileSync(pairPath));pair.competition.observation.matchId=null;fs.writeFileSync(pairPath,JSON.stringify(pair));
 result=run();assert.notEqual(result.status,0);assert.match(result.stderr,/observed competition binding/);
});
