import {cp,mkdir,readFile,readdir,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const source=resolve(fileURLToPath(new URL('..',import.meta.url))),target=resolve(process.argv[2]||'');
if(!process.argv[2]||target===source||target.startsWith(source+'/'))throw new Error('Choose an independent capture-build directory outside the source checkout.');
const roots=['web','dist','serve.mjs','package.json'];
async function files(root){const out=[];async function walk(path){const value=await stat(join(root,path));if(value.isDirectory()){for(const child of await readdir(join(root,path)))await walk(path+'/'+child);}else out.push([path,createHash('sha256').update(await readFile(join(root,path))).digest('hex')]);}for(const path of roots)await walk(path);out.sort((a,b)=>a[0].localeCompare(b[0]));return out;}
await mkdir(target,{recursive:true});let before,after,copied,consistent=false;
for(let attempt=0;attempt<3&&!consistent;attempt++){
 before=await files(source);for(const path of roots)await cp(join(source,path),join(target,path),{recursive:true,force:true});
 after=await files(source);copied=await files(target);consistent=JSON.stringify(before)===JSON.stringify(after)&&JSON.stringify(after)===JSON.stringify(copied);
}
if(!consistent)throw new Error('Runtime changed while snapshotting; wait for the builders to hand off stable bytes.');
const manifest={source,createdAt:new Date().toISOString(),fingerprint:createHash('sha256').update(JSON.stringify(copied)).digest('hex'),files:copied};
await writeFile(join(target,'capture-source.json'),JSON.stringify(manifest,null,2));console.log(JSON.stringify({target,fingerprint:manifest.fingerprint,files:copied.length}));
