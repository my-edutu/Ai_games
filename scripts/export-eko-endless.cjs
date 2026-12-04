'use strict';
// Eko-only static export. The legacy server/other games are not included.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const out=path.resolve(process.argv[2]||path.join(root,'artifacts/eko-commercial/site'));
if(out===root||root.startsWith(out+path.sep))throw Error('Export destination must not contain the source repository');
fs.mkdirSync(path.join(out,'eko','endless'),{recursive:true});
fs.cpSync(path.join(root,'public/eko-run/endless'),path.join(out,'eko/endless'),{recursive:true});
fs.copyFileSync(path.join(root,'games/eko-street-run/src/endless/authority.mjs'),path.join(out,'eko/endless/authority.mjs'));
for(const where of [out,path.join(out,'eko')])fs.copyFileSync(path.join(root,'public/eko-run/endless/index.html'),path.join(where,'index.html'));
fs.mkdirSync(path.join(out,'eko/progress'),{recursive:true});fs.copyFileSync(path.join(root,'public/eko-run/endless/progress.html'),path.join(out,'eko/progress/index.html'));
fs.mkdirSync(path.join(out,'vendor'),{recursive:true});for(const file of ['three.module.js','three.core.js'])fs.copyFileSync(path.join(root,'node_modules/three/build',file),path.join(out,'vendor',file));
fs.copyFileSync(path.join(root,'node_modules/three/LICENSE'),path.join(out,'vendor/THREE-LICENSE.txt'));
fs.writeFileSync(path.join(out,'_headers'),"/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n");
console.log(JSON.stringify({export:out,entry:'index.html',game:'/eko/',journal:'/eko/progress/'}));
