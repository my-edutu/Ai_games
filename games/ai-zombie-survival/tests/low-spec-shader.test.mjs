import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {lowSpecFragmentSource,selectMaterialShaderPath} from '../web/low-spec-shader.js';

test('software GPU selection is explicit, hardware keeps cinematic material path',()=>{
  for(const name of ['Google SwiftShader','llvmpipe (LLVM 16)','Software Rasterizer','swrast'])
    assert.equal(selectMaterialShaderPath(name),'low-spec',name);
  for(const name of ['NVIDIA GeForce RTX 4070','Apple M3','AMD Radeon RX 7900'])
    assert.equal(selectMaterialShaderPath(name),'cinematic',name);
});
test('software fragment shader shares linear diffuse, fog and display encoding without procedural fragment noise',()=>{
  assert.match(lowSpecFragmentSource,/#version 300 es/);
  for(const varying of ['vColor','vNormal','vPosition','uEye','uFogColor','uLight','uNight','uFog'])
    assert.match(lowSpecFragmentSource,new RegExp('\\b'+varying+'\\b'));
  assert.match(lowSpecFragmentSource,/shadeDiffuse\(base,N,vPosition,sunVisibility\)/);
  assert.match(lowSpecFragmentSource,/decodeAlbedo\(surfaceSample/);
  assert.match(lowSpecFragmentSource,/atmosphericHaze\(delta\)/);
  assert.match(lowSpecFragmentSource,/encodeDisplay\(toneMapLighting\(mix\(color,uFogColor,haze\)\)\)/);
  assert.doesNotMatch(lowSpecFragmentSource,/refuge|rescueColor|dayAmbient/,'no location-dependent neon ambient');
  assert.doesNotMatch(lowSpecFragmentSource,/\b(?:pow|exp|sin|cos|reflect|distance)\s*\(/,
    'software path must use scanned material samples instead of repeated procedural noise');
});
test('optional software shadow diagnostics use one guarded depth sample without a PCF loop',()=>{
  assert.match(lowSpecFragmentSource,/if\(uUseShadows>\.5\)/);
  assert.equal((lowSpecFragmentSource.match(/texture\(uShadowMap/g)||[]).length,1);
  assert.match(lowSpecFragmentSource,/p\.z>0\.0&&p\.z<1\.0/);
  assert.doesNotMatch(lowSpecFragmentSource,/for\s*\(/);
});
test('real WebGL renderer routes software and hardware through distinct shaders',async()=>{
  const source=await readFile(new URL('../web/gauntlet3d.js',import.meta.url),'utf8');
  assert.match(source,/isSoftwareGPU\s*\?\s*lowSpecFragmentSource\s*:/);
  assert.match(source,/shaderPath=selectMaterialShaderPath\(rendererLabel\)/);
  assert.match(source,/shaderPath,phase:game\.time\.phase/);
  assert.match(source,/materialSpecular\(/,'hardware GGX path must remain present');
});
