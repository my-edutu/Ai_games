'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const hash=buffer=>crypto.createHash('sha256').update(buffer).digest('hex');

// The TypeScript build emits a finite graph of relative CommonJS requires.
// Package it unchanged; reject dynamic or external dependencies instead of
// shipping a second, simplified simulation to the browser preview.
function bundleWorker(entry){
  const modules=[],ids=new Map(),sources={};
  function visit(file){
    file=require.resolve(file);if(ids.has(file))return ids.get(file);
    const id=modules.length;ids.set(file,id);modules.push(null);
    const source=fs.readFileSync(file,'utf8');sources[path.relative(root,file)]=hash(source);
    let requires=0;
    const rewritten=source.replace(/\brequire\(\s*(['"])([^'"]+)\1\s*\)/g,(match,quote,specifier)=>{
      requires++;if(!specifier.startsWith('.'))throw new Error(`Nonrelative browser dependency: ${specifier}`);
      return `require(${visit(path.resolve(path.dirname(file),specifier))})`;
    });
    const originalCalls=(source.match(/\brequire\s*\(/g)||[]).length;
    if(requires!==originalCalls)throw new Error(`Dynamic require cannot be packaged: ${file}`);
    modules[id]=`function(module,exports,require){\n${rewritten}\n}`;return id;
  }
  const entryId=visit(entry);
  return{code:`/* Actual compiled AI Maze Escape authority. Generated; see preview-build.json. */\n(function(){'use strict';const factories=[${modules.join(',\n')}];const cache=new Map();function require(id){if(cache.has(id))return cache.get(id).exports;const module={exports:{}};cache.set(id,module);factories[id](module,module.exports,require);return module.exports;}require(${entryId});})();\n`,sources};
}
function exportPreview(out){
  out=path.resolve(out);if(out===root||out===path.parse(out).root)throw new Error('Unsafe export directory');
  if(fs.existsSync(out)&&fs.readdirSync(out).length)throw new Error('Refusing to alter a nonempty export directory; choose a new freeze path');
  const record=JSON.parse(fs.readFileSync(path.join(root,'public/ai-maze-escape/progress.json'),'utf8'));
  const previewSource=record.audit?.previewSource;
  const verifiedInputs={};
  if(previewSource){
    if(!/^[a-f0-9]{40}$/.test(previewSource.localCommit)||!Object.keys(previewSource.inputSha256||{}).length)throw new Error('Missing exact captured preview source identity');
    for(const [name,expected] of Object.entries(previewSource.inputSha256)){
      const file=path.resolve(root,name);
      if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||hash(fs.readFileSync(file))!==expected)throw new Error(`Preview input differs from the declared captured source: ${name}`);
      verifiedInputs[name]=expected;
    }
  }
  const maze=path.join(out,'maze');fs.mkdirSync(maze,{recursive:true});
  const names=['adventure-app.js','adventure-scene.js','adventure-world.js','adventure-motion.mjs','adventure-ballast.mjs','adventure-rig.js','adventure-pose.js',
    'adventure.css','characters.js','audio.js','adventure-audio.js','map-view.mjs','progress.html','progress.css','progress.js','progress.json'];
  for(const name of names)fs.copyFileSync(path.join(root,'public/ai-maze-escape',name),path.join(maze,name));
  fs.cpSync(path.join(root,'public/ai-maze-escape/fonts'),path.join(maze,'fonts'),{recursive:true});
  fs.cpSync(path.join(root,'public/ai-maze-escape/textures'),path.join(maze,'textures'),{recursive:true});
  const html=fs.readFileSync(path.join(root,'public/ai-maze-escape/adventure.html'),'utf8')
    .replace('<meta name="theme-color"','<meta name="maze-runtime" content="browser-preview">\n  <meta name="theme-color"');
  fs.writeFileSync(path.join(maze,'index.html'),html);
  fs.mkdirSync(path.join(maze,'progress'),{recursive:true});
  fs.copyFileSync(path.join(maze,'progress.html'),path.join(maze,'progress/index.html'));
  fs.copyFileSync(path.join(maze,'progress.html'),path.join(out,'index.html'));
  fs.mkdirSync(path.join(maze,'vendor'),{recursive:true});
  for(const name of ['three.module.js','three.core.js'])fs.copyFileSync(path.join(root,'node_modules/three/build',name),path.join(maze,'vendor',name));
  fs.copyFileSync(path.join(root,'node_modules/three/LICENSE'),path.join(maze,'vendor/three-LICENSE.txt'));
  const worker=bundleWorker(path.join(__dirname,'maze-browser-worker.cjs'));
  fs.writeFileSync(path.join(maze,'adventure-worker.js'),worker.code);
  const evidence=path.join(maze,'evidence');fs.mkdirSync(evidence,{recursive:true});
  const evidenceSources=JSON.stringify(record)+'\n'+fs.readFileSync(path.join(maze,'progress.html'),'utf8')+'\n'+fs.readFileSync(path.join(maze,'progress.js'),'utf8');
  const mentioned=new Set(evidenceSources.match(/\/maze\/evidence\/[a-z0-9-]+\.(?:png|jpg|webm|mp4|json|md|txt)/g)||[]);
  for(const url of mentioned){const name=path.basename(url),source=path.join(root,'evidence/maze-3d/captures',name);
    if(!fs.existsSync(source))throw new Error(`Missing actual evidence ${name}`);fs.copyFileSync(source,path.join(evidence,name));}
  const report={builtAt:new Date().toISOString(),edition:'tideglass-resonance-v1',optionalChapters:['tideglass-ballast-v1'],mode:'browser-preview',
    limitation:'Each viewer runs an independent real partial-observation expedition. This is not the shared production livestream service.',
    workerSha256:hash(worker.code),authoritySourceSha256:worker.sources,
    ...(previewSource?{capturedGameSource:{localCommit:previewSource.localCommit,remoteContentTwin:previewSource.remoteContentTwin,tree:previewSource.tree,
      scope:previewSource.scope,verifiedInputCount:Object.keys(verifiedInputs).length,inputSha256:verifiedInputs}}:{})};
  fs.writeFileSync(path.join(maze,'preview-build.json'),JSON.stringify(report,null,2)+'\n');
  return{out,modules:Object.keys(worker.sources).length,workerBytes:Buffer.byteLength(worker.code),evidenceFiles:mentioned.size,workerSha256:report.workerSha256};
}
module.exports={bundleWorker,exportPreview};
if(require.main===module){const out=process.argv.find(a=>a.startsWith('--out='))?.slice(6)??path.join(root,'artifacts/maze-preview/dist');console.log(JSON.stringify(exportPreview(out)));}
