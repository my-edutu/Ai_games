import {decodeCharacterMesh} from './assets/characters/character-codec.js';

// Local, attributed licensed source assets are converted offline. Decode once into
// the renderer's existing position/normal/pigment/skin/material layout plus UVs.
// Source licenses and conversion provenance live beside the bundled manifest.
export async function loadCharacterAssets({manifestUrl=new URL('./assets/characters/manifest.json',import.meta.url),fetcher=fetch,signal}={}){
  const manifestResponse=await fetcher(manifestUrl,{signal,cache:'force-cache'});
  if(!manifestResponse.ok)throw new Error('Character manifest unavailable');
  const manifest=await manifestResponse.json();
  if(manifest.version!==1||!Array.isArray(manifest.looks)||manifest.looks.length<2||manifest.looks.length>8)throw new Error('Invalid character manifest');
  const local=(path,extension)=>{
    if(typeof path!=='string'||!new RegExp('^[a-z0-9][a-z0-9._-]*\\.'+extension+'$').test(path))throw new Error('Character manifest requires a local asset path');
    return new URL(path,manifestUrl);
  };
  const looks=[];
  // Keep the largest allocations bounded by loading one look at a time.
  for(const entry of manifest.looks){
    if(!/^[a-z0-9_-]{1,40}$/.test(entry.id)||!['survivor','infected'].includes(entry.kind))throw new Error('Invalid character look');
    const atlasUrl=local(entry.atlas,'webp'),meshes={};
    for(const lod of ['near','mid','far']){
      const response=await fetcher(local(entry.lods?.[lod],'zac'),{signal,cache:'force-cache'});
      if(!response.ok)throw new Error('Character mesh unavailable: '+entry.id+'/'+lod);
      const mesh=decodeCharacterMesh(await response.arrayBuffer());
      meshes[lod]={...mesh,stride:15,lod,infected:entry.kind==='infected'};
    }
    looks.push({id:entry.id,kind:entry.kind,atlasUrl,meshes});
  }
  if(!looks.some(l=>l.kind==='survivor')||!looks.some(l=>l.kind==='infected'))throw new Error('Character manifest must contain survivor and infected looks');
  return {version:manifest.version,looks};
}

export function chooseCharacterLook(entity,infected,looks){
  const eligible=looks.filter(look=>look.kind===(infected?'infected':'survivor'));
  if(!eligible.length)return null;
  const order={leader:0,scout:2,medic:1,defender:1,scavenger:0,engineer:2};
  const index=infected?(entity.variant||0):(order[entity.role]??0);
  return eligible[Math.abs(index)%eligible.length];
}

/** Actual projected body height; detailed faces are reserved for close views. */
export function projectedActorHeight(entity,vp,viewportHeight=720,scale=1){
  if(!vp||vp.length!==16)return 160;
  const projectY=y=>{
    const w=vp[3]*entity.x+vp[7]*y+vp[11]*entity.y+vp[15];
    return w>.01?(vp[1]*entity.x+vp[5]*y+vp[9]*entity.y+vp[13])/w:null;
  };
  const bottom=projectY(0),top=projectY(1.858*scale);
  if(bottom===null||top===null)return Infinity;
  return Math.abs(top-bottom)*viewportHeight*.5;
}
