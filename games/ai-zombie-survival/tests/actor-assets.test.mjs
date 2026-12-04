import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCharacterAssets,chooseCharacterLook,projectedActorHeight} from '../web/actor-assets.js';

test('bundled anatomical character manifest decodes all LODs with skin weights and UVs',async()=>{
  const manifestUrl=new URL('../web/assets/characters/manifest.json',import.meta.url);
  const fetcher=async url=>{const bytes=await readFile(url);return {ok:true,json:async()=>JSON.parse(bytes),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};};
  const assets=await loadCharacterAssets({manifestUrl,fetcher});
  assert.equal(assets.looks.length,5);
  for(const look of assets.looks){
    for(const lod of ['near','mid','far']){
      const mesh=look.meshes[lod];assert.equal(mesh.data.length,mesh.vertexCount*15);assert.ok(mesh.triangles>100);
      for(let i=0;i<mesh.vertexCount;i++){
        assert.ok(mesh.data[i*15+13]>=0&&mesh.data[i*15+13]<=1);
        assert.ok(mesh.data[i*15+14]>=0&&mesh.data[i*15+14]<=1);
      }
    }
    assert.ok(look.meshes.near.triangles>look.meshes.mid.triangles*3);
    assert.ok(look.meshes.far.triangles<=360);
  }
  assert.equal(chooseCharacterLook({role:'leader'},false,assets.looks).kind,'survivor');
  assert.equal(chooseCharacterLook({archetype:'runner'},true,assets.looks).kind,'infected');
});
test('character loader rejects remote asset paths instead of introducing runtime network dependence',async()=>{
  const manifest={version:1,looks:[{id:'test',kind:'survivor',atlas:'https://remote.example/image.webp',lods:{near:'a.zac',mid:'b.zac',far:'c.zac'}},{id:'zombie',kind:'infected',atlas:'z.webp',lods:{near:'a.zac',mid:'b.zac',far:'c.zac'}}]};
  await assert.rejects(loadCharacterAssets({manifestUrl:new URL('https://local.example/manifest.json'),fetcher:async()=>({ok:true,json:async()=>manifest})}),/local asset/);
});
test('character detail allocation follows projected size rather than crowd population',()=>{
  const f=1/Math.tan(Math.PI/6),vp=[f,0,0,0,0,f,0,0,0,0,-1.0025,-1,0,0,-.2,0];
  const near=projectedActorHeight({x:0,y:-3},vp,720),far=projectedActorHeight({x:0,y:-30},vp,720);
  assert.ok(near>300&&near<420);assert.ok(far>30&&far<42);
  assert.ok(Math.abs(near/far-10)<.001);
});
