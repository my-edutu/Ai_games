import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateLighting,dayFraction,srgbToLinear,buildCloudDensity,CLOUD_TEXTURE_SIZE,bindLightingUniforms,lightingUniformNames} from '../web/lighting.js';
import {createSkyPass,skyCameraBasis,skyFragmentSource} from '../web/sky-pass.js';

const phases={dawn:[0,.12],day:[.12,.46],sunset:[.58,.14],night:[.72,.28]};
const game=(phase,phaseProgress,kind='clear',intensity=0)=>({time:{phase,phaseProgress,day:3,elapsed:240+(phases[phase][0]+phaseProgress*phases[phase][1])*120},weather:{kind,intensity}});
const close=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} != ${b}`);
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);

test('actual phase progress drives one finite, normalized, presentation-only atmosphere',()=>{
  const state=game('day',.5,'rain',.65);Object.freeze(state.time);Object.freeze(state.weather);Object.freeze(state);
  assert.deepEqual(evaluateLighting(state),evaluateLighting(state));
  close(dayFraction(state.time),.35);
  close(dayFraction({elapsed:42}),.35);
  for(const phase of Object.keys(phases))for(const kind of ['clear','rain','fog','storm'])for(let i=0;i<=100;i++){
    const light=evaluateLighting(game(phase,i/100,kind,.86));
    for(const value of Object.values(light))for(const number of Array.isArray(value)?value:[value])assert.ok(Number.isFinite(number));
    for(const direction of [light.sunDirection,light.moonDirection,light.lightDirection])close(Math.hypot(...direction),1);
    assert.ok(light.lightDirection[1]>0,'dominant key never lights through the ground');
    assert.ok(light.exposure>=.98&&light.exposure<=1.18);
    assert.ok(light.fogDensity>0&&light.fogDensity<.03);
    assert.ok(light.cloudCover>=0&&light.cloudCover<=1);
  }
});

test('phase boundaries and the next day retain identical lighting without a color switch',()=>{
  const order=['dawn','day','sunset','night'];
  for(let i=0;i<4;i++){
    const a=evaluateLighting(game(order[i],1)),b=evaluateLighting(game(order[(i+1)%4],0));
    for(const key of ['sunDirection','lightDirection','sunColor','ambientSky','ambientGround','skyHorizon','skyZenith','fogColor','cloudColor'])
      a[key].forEach((x,j)=>close(x,b[key][j]));
    for(const key of ['nightFactor','fogDensity','exposure','sunVisibility'])close(a[key],b[key]);
  }
  const justBefore=evaluateLighting(game('day',.5-1e-6)),justAfter=evaluateLighting(game('day',.5+1e-6));
  justBefore.skyHorizon.forEach((x,i)=>close(x,justAfter.skyHorizon[i],.00001));
});

test('dawn is neutral with a cool zenith; clouds reduce direct light and increase atmospheric depth',()=>{
  const dawn=evaluateLighting(game('dawn',0));
  assert.ok(dawn.skyZenith[2]>dawn.skyZenith[1]&&dawn.skyZenith[1]>dawn.skyZenith[0]);
  assert.ok(Math.abs(dawn.skyHorizon[0]-dawn.skyHorizon[1])<.015,'no magenta horizon');
  assert.ok(dawn.sunColor[0]>dawn.sunColor[2],'low solar key is warm');
  const clear=evaluateLighting(game('day',.5)),storm=evaluateLighting(game('day',.5,'storm',1));
  assert.ok(storm.sunColor[0]<clear.sunColor[0]*.20);
  assert.ok(storm.ambientSky[0]>clear.ambientSky[0]);
  assert.ok(storm.fogDensity>clear.fogDensity*3);
  assert.ok(storm.cloudCover>clear.cloudCover&&storm.wetness===1);
  const night=evaluateLighting(game('night',.5));
  assert.ok(night.sunDirection[1]<0&&night.lightDirection[1]>.7);
  assert.ok(night.ambientSky.every(x=>x>.02&&x<.08));
  assert.ok(night.sunColor.every(x=>x>.05&&x<.2));
});

test('retained cloud map is deterministic, bounded and seamless at its repeat boundary',()=>{
  const a=buildCloudDensity(),b=buildCloudDensity();
  assert.deepEqual(a,b);assert.equal(a.length,CLOUD_TEXTURE_SIZE**2);
  assert.ok(Math.max(...a)-Math.min(...a)>100);
  let maximumNeighbor=0,maximumSeam=0;
  for(let y=0;y<CLOUD_TEXTURE_SIZE;y++)for(let x=0;x<CLOUD_TEXTURE_SIZE;x++){
    const here=a[y*CLOUD_TEXTURE_SIZE+x];
    maximumNeighbor=Math.max(maximumNeighbor,Math.abs(here-a[y*CLOUD_TEXTURE_SIZE+(x+1)%CLOUD_TEXTURE_SIZE]),Math.abs(here-a[((y+1)%CLOUD_TEXTURE_SIZE)*CLOUD_TEXTURE_SIZE+x]));
    if(x===0)maximumSeam=Math.max(maximumSeam,Math.abs(here-a[y*CLOUD_TEXTURE_SIZE+CLOUD_TEXTURE_SIZE-1]));
    if(y===0)maximumSeam=Math.max(maximumSeam,Math.abs(here-a[(CLOUD_TEXTURE_SIZE-1)*CLOUD_TEXTURE_SIZE+x]));
  }
  assert.ok(maximumSeam<=maximumNeighbor&&maximumSeam<35);
  assert.throws(()=>buildCloudDensity(8192),RangeError);
});

test('camera basis follows azimuth and pole views while retaining an orthonormal world frame',()=>{
  for(const [eye,target] of [[[0,3,9],[0,1,0]],[[9,3,0],[0,1,0]],[[0,8,0],[0,0,0]],[[0,-8,0],[0,0,0]],[[0,0,0],[0,0,0]]]){
    const basis=skyCameraBasis(eye,target),vectors=Object.values(basis);
    for(const vector of vectors)close(Math.hypot(...vector),1);
    close(dot(basis.forward,basis.right),0);close(dot(basis.forward,basis.up),0);close(dot(basis.up,basis.right),0);
  }
  assert.ok(skyCameraBasis([0,0,9],[0,0,0]).forward[2]<-.99);
  assert.ok(skyCameraBasis([9,0,0],[0,0,0]).forward[0]<-.99);
  assert.doesNotMatch(skyFragmentSource,/\b(?:sin|cos|pow|exp)\s*\(/);
});

test('shader sRGB approximations stay within half a display code value of the standard curve',()=>{
  for(let i=0;i<=8192;i++){
    const c=i/8192;
    const decoded=Math.min(1,Math.max(0,c*(c*(c*.317462973+.668278202)+.015995814)));
    close(decoded,srgbToLinear([c])[0],.002);
    const a=Math.sqrt(c),b=Math.sqrt(a);
    const encoded=Math.min(1,Math.max(0,c<.0031308?12.92*c:.798943580*a+.327896877*b-.043571855*c-.083467425));
    const exact=c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055;
    close(encoded,exact,.002);
  }
});

function fakeGL(){
  const log=[],gl={log,drawingBufferWidth:1280,drawingBufferHeight:720};
  for(const name of ['VERTEX_SHADER','FRAGMENT_SHADER','COMPILE_STATUS','LINK_STATUS','ARRAY_BUFFER','STATIC_DRAW','FLOAT','TEXTURE_2D','R8','RED','UNSIGNED_BYTE','TEXTURE_WRAP_S','TEXTURE_WRAP_T','REPEAT','TEXTURE_MIN_FILTER','TEXTURE_MAG_FILTER','LINEAR_MIPMAP_LINEAR','LINEAR','CURRENT_PROGRAM','DEPTH_TEST','TRIANGLES'])gl[name]=name;
  gl.TEXTURE0=100;gl.TEXTURE1=101;
  for(const name of ['createShader','createProgram','createVertexArray','createBuffer','createTexture'])gl[name]=()=>({type:name});
  for(const name of ['shaderSource','compileShader','attachShader','linkProgram','detachShader','deleteShader','bindVertexArray','bindBuffer','bufferData','enableVertexAttribArray','vertexAttribPointer','activeTexture','bindTexture','texImage2D','texParameteri','generateMipmap','disable','depthMask','useProgram','uniform1f','uniform1i','uniform2f','uniform2fv','uniform3fv','drawArrays','enable','deleteTexture','deleteBuffer','deleteVertexArray','deleteProgram'])gl[name]=(...args)=>log.push([name,...args]);
  gl.getShaderParameter=gl.getProgramParameter=()=>true;gl.getUniformLocation=(_,name)=>name;gl.getParameter=()=>null;
  return gl;
}
test('uniform binding uses one shared cloud unit and sky draw never uploads or grows resources',()=>{
  const gl=fakeGL(),draw=createSkyPass(gl),state=game('dawn',.4),lighting=evaluateLighting(state);
  const locations=Object.fromEntries(lightingUniformNames.map(name=>[name,name]));
  bindLightingUniforms(gl,locations,lighting,{cloudTexture:draw.cloudTexture,textureUnit:1});
  for(let i=0;i<30;i++)draw(state,{eye:[Math.sin(i)*9,3,Math.cos(i)*9],target:[0,1,0],aspect:16/9,lighting});
  assert.equal(gl.log.filter(x=>x[0]==='texImage2D').length,1);
  assert.equal(gl.log.filter(x=>x[0]==='bufferData').length,1);
  assert.equal(gl.log.filter(x=>x[0]==='drawArrays').length,30);
  assert.equal(draw.snapshot().skyCloudTextureBytes,21846);
  assert.ok(gl.log.some(x=>x[0]==='uniform1i'&&x[1]==='uCloudMap'&&x[2]===1));
  draw.dispose();draw.dispose();draw(state);
  assert.equal(gl.log.filter(x=>x[0]==='deleteTexture').length,1);
  assert.equal(gl.log.filter(x=>x[0]==='deleteProgram').length,1);
  assert.equal(gl.log.filter(x=>x[0]==='drawArrays').length,30);
});
