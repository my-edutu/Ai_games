'use strict';
// Publish this game's evidence and validated recorded checkpoint views. No live authority is fabricated.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {restoreSession}=require('./serve-battle-royale-stream.cjs');
const root=path.resolve(__dirname,'..');
const argument=key=>process.argv.find(value=>value.startsWith(`--${key}=`))?.slice(key.length+3);
const destination=argument('output'),evidence=argument('evidence-dir');
if(!destination||!evidence)throw new Error('Use --output=/absolute/site/checkout --evidence-dir=/absolute/campaign-directory');
const out=path.join(path.resolve(destination),'dist'),game=path.join(root,'public/ai-battle-royale');
if(out===path.join(root,'dist'))throw new Error('Use a separate Site checkout; do not overwrite the game build');
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const definitions=[{name:'match-6-final',matchId:6,phase:'intermission'},{name:'match-24-final',matchId:24,phase:'intermission'},{name:'match-25-countdown',matchId:25,phase:'countdown'}];
// Validate all inputs before changing exported files. Public JSON alone is not evidence of a real result.
const checkpoints=definitions.map(definition=>{
 const {name,matchId,phase}=definition,source=path.join(path.resolve(evidence),`${name}-public.json`),bytes=fs.readFileSync(source),snapshot=JSON.parse(bytes);
 const pairedBytes=fs.readFileSync(path.join(path.resolve(evidence),`${name}.json`)),session=restoreSession(JSON.parse(pairedBytes));
 assert.deepStrictEqual(snapshot,{...session.runtime.snapshot(),competition:session.league.snapshot()},`${name}: public snapshot differs from its validated authority/competition pair`);
 assert.equal(snapshot.matchId,matchId,`${name}: wrong match identity`);assert.equal(snapshot.phase,phase,`${name}: wrong phase`);
 assert.equal(snapshot.competition.observation.complete,true,`${name}: incomplete competition observation`);
 if(matchId===6)assert.equal(snapshot.competition.championship.status,'complete');
 if(matchId===24)assert.equal(snapshot.competition.season.status,'complete');
 if(matchId===25){assert.equal(snapshot.tick,0);assert.equal(snapshot.competition.season.id,2);}
 return{...definition,source,bytes,snapshot,sha256:digest(bytes),pairedSha256:digest(pairedBytes)};
});
const copy=(source,target)=>{fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(source,target);};
fs.mkdirSync(out,{recursive:true});
for(const file of ['app.js','broadcast.js','characters.js','world.js','audio.js','styles.css'])copy(path.join(game,file),path.join(out,'royale',file));
for(const file of ['DejaVuSans.ttf','DejaVuSans-Bold.ttf','LICENSE.txt'])copy(path.join(game,'fonts',file),path.join(out,'royale/fonts',file));
for(const file of ['three.module.js','three.core.js'])copy(path.join(root,'node_modules/three/build',file),path.join(out,'royale/vendor',file));
fs.cpSync(path.join(game,'dev'),path.join(out,'royale/dev'),{recursive:true});
let app=fs.readFileSync(path.join(game,'app.js'),'utf8');
const old="fetch('/royale/state',",replacement="fetch(`/royale/evidence/${['match-6-final','match-24-final','match-25-countdown'].includes(query.get('evidence'))?query.get('evidence'):'match-6-final'}.json`,";
if(app.split(old).length!==2)throw new Error('Recorded-view adapter requires exactly one known state endpoint');
app=app.replace(old,replacement);fs.writeFileSync(path.join(out,'royale/app.js'),app);
let index=fs.readFileSync(path.join(game,'index.html'),'utf8');
index=index.replace('<title>LAST LIGHT — AI Battle Royale</title>','<title>LAST LIGHT — Recorded checkpoint review</title>')
 .replace('AI BATTLE ROYALE</small>','RECORDED CHECKPOINT</small>')
 .replace('NEXT MATCH IN <b id="restart-time">8</b>','RECORDED RESULT <b id="restart-time" hidden>8</b>')
 .replace('12 CONTENDERS. ONE LAST LIGHT.','RECORDED CHECKPOINT · CURRENT RENDERER · NOT LIVE')
 .replace('The match keeps running independently.','The recorded match clock stays fixed.')
 .replace('</head>','<style>.evidence-return{position:fixed;bottom:0;left:0;right:0;z-index:20;padding:8px;background:#102026;color:#dfff6c;text-align:center;font:12px "Last Light Sans",sans-serif}.bottom-note{bottom:40px}.live-dot{animation:none}</style></head>')
 .replace('</body>','<a class="evidence-return" href="/">Recorded authority snapshot. The match clock is held. Return to Gauntlet evidence.</a></body>');
fs.writeFileSync(path.join(out,'royale/index.html'),index);
const provenance={exportedAt:new Date().toISOString(),mode:'Recorded genuine authority checkpoints with current presentation; not a live game, tournament or rendering-performance measurement.',inputSourceHashes:{},programHashes:{},exportedHashes:{},checkpoints:[]};
for(const file of ['scripts/export-battle-royale-progress.cjs','scripts/serve-battle-royale-stream.cjs','dist/games/ai-battle-royale/src/runtime.js','dist/games/ai-battle-royale/src/policy.js','dist/games/ai-battle-royale/src/competition.js','dist/games/ai-battle-royale/src/world.js','dist/packages/replay/src/index.js','dist/packages/seeded-rng/src/index.js'])provenance.programHashes[file]=digest(fs.readFileSync(path.join(root,file)));
for(const file of ['app.js','broadcast.js','characters.js','world.js','audio.js','styles.css','index.html'])provenance.inputSourceHashes[file]=digest(fs.readFileSync(path.join(game,file)));
for(const checkpoint of checkpoints){
 const {name,source,snapshot,sha256,pairedSha256}=checkpoint;
 copy(source,path.join(out,'royale/evidence',`${name}.json`));
 provenance.checkpoints.push({name,matchId:snapshot.matchId,tick:snapshot.tick,phase:snapshot.phase,checksum:snapshot.checksum,sha256,pairedSha256});
}
const escapeHtml=text=>String(text).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const nameOf=(snapshot,id)=>snapshot.agents.find(agent=>agent.id===id)?.name||snapshot.competition.careers.find(career=>career.id===id)?.name||id;
const title=(snapshot,board,label)=>`${label} ${board.id}: ${board.championIds.map(id=>`${nameOf(snapshot,id)} (${board.standings.find(row=>row.id===id).points} points)`).join(' and ')}`;
const cards=checkpoints.map(({name,snapshot})=>{
 let label=`Match ${snapshot.matchId}: `;
 if(snapshot.phase==='intermission'){
  label+=snapshot.winner?`${nameOf(snapshot,snapshot.winner)} wins the match. `:'Draw; no match winner. ';
  if(snapshot.competition.championship.status==='complete')label+=title(snapshot,snapshot.competition.championship,'Championship')+'. ';
  if(snapshot.competition.season.status==='complete')label+=title(snapshot,snapshot.competition.season,'Season')+'.';
 }else label+=`season ${snapshot.competition.season.id}, championship ${snapshot.competition.championship.id} countdown. ${snapshot.competition.recordedMatches} previous results retained.`;
 return`<a class="card" href="/royale/?evidence=${name}">${escapeHtml(label)}</a>`;
}).join('');
let progress=fs.readFileSync(path.join(game,'dev/index.html'),'utf8');
progress=progress.replace('href="/royale/">OPEN LIVE GAME ↗','href="/royale/?evidence=match-6-final">INSPECT RECORDED RESULT')
 .replace('<h2>ACTUAL MATCH RECORDINGS</h2>',`<h2>GENUINE SEASON CHECKPOINTS</h2><p>These frozen authority snapshots came from the independently checked accelerated season. They use the current renderer. They are recorded results, not a live broadcast or proof of smooth motion.</p><div class="grid">${cards}</div><h2>ACTUAL MATCH RECORDINGS</h2>`)
 .replace('</style>','body{font-size:16px}li,.card p,figcaption{font-size:14px}h2{font-size:16px}.label,small,footer{font-size:12px}</style>');
fs.writeFileSync(path.join(out,'index.html'),progress);
fs.writeFileSync(path.join(out,'royale/dev/index.html'),progress);
const hashExported=directory=>{for(const entry of fs.readdirSync(directory,{withFileTypes:true})){const file=path.join(directory,entry.name);if(entry.isDirectory())hashExported(file);else if(entry.isFile()&&file!==path.join(out,'evidence-provenance.json'))provenance.exportedHashes[path.relative(out,file).split(path.sep).join('/')]=digest(fs.readFileSync(file));}};
hashExported(out);
fs.writeFileSync(path.join(out,'evidence-provenance.json'),JSON.stringify(provenance,null,2)+'\n');
console.log(JSON.stringify({destination:out,checkpoints:provenance.checkpoints,mode:provenance.mode}));
