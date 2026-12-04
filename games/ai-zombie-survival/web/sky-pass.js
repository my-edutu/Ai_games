import { evaluateLighting, bindLightingUniforms, lightingUniformNames, lightingShaderFunctions,
  buildCloudDensity, CLOUD_TEXTURE_SIZE, CLOUD_PLANE_HEIGHT, CLOUD_WORLD_SCALE } from './lighting.js';

const unit=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function skyCameraBasis(eye=[0,3,9],target=[0,1,0]){
  const delta=target.map((v,i)=>v-eye[i]);
  const forward=Math.hypot(...delta)>.00001?unit(delta):[0,0,-1];
  const right=unit(cross(forward,Math.abs(forward[1])>.995?[0,0,1]:[0,1,0]));
  return {forward,right,up:unit(cross(right,forward))};
}
export const skyVertexSource=[
  '#version 300 es','precision highp float;','layout(location=0) in vec2 aPosition;',
  'out vec2 vNdc;','void main(){vNdc=aPosition;gl_Position=vec4(aPosition,1.0,1.0);}',
].join('\n');
export const skyFragmentSource=[
  '#version 300 es','precision highp float;','in vec2 vNdc;',
  'uniform vec3 uEye; uniform vec3 uForward; uniform vec3 uRight; uniform vec3 uUp;',
  'uniform vec2 uViewScale; uniform vec3 uSkyZenith; uniform vec3 uSkyHorizon; uniform vec3 uCloudColor;',
  'uniform vec3 uSunDirection; uniform vec3 uMoonDirection; uniform float uSunVisibility;',
  'uniform vec3 uLight; uniform vec3 uFogColor; uniform float uFog; uniform float uNight; uniform float uWetness;',
  'out vec4 outSky;',...lightingShaderFunctions,
  'void main(){',
  'vec3 ray=normalize(uForward+vNdc.x*uViewScale.x*uRight+vNdc.y*uViewScale.y*uUp);',
  'float height=clamp(ray.y,0.0,1.0);float gradient=sqrt(height);',
  'vec3 color=mix(uSkyHorizon,uSkyZenith,gradient);',
  'float facing=max(dot(ray,uSunDirection),0.0);float broad=facing*facing; broad*=broad;',
  'float horizon=1.0-smoothstep(.02,.42,height);',
  'color+=uSunColor*broad*horizon*.055;',
  `vec2 uv=(uEye.xz+ray.xz*(max(1.0,${CLOUD_PLANE_HEIGHT.toFixed(1)}-uEye.y)/max(.055,ray.y)))*${CLOUD_WORLD_SCALE.toFixed(10)}+uCloudOffset;`,
  'float clouds=cloudDensity(uv)*smoothstep(.012,.13,ray.y);',
  'vec3 cloudLight=uCloudColor*(.80+.20*height);',
  'color=mix(color,cloudLight,clouds*(.72+.20*uCloudCover));',
  'float sunDisc=smoothstep(.99986,.999985,facing)*uSunVisibility*(1.0-clouds*.96);',
  'float sunHalo=smoothstep(.988,.9998,facing)*uSunVisibility*(1.0-clouds)*.12;',
  'color+=vec3(1.0,.91,.74)*(sunDisc*1.25+sunHalo);',
  'float moonDot=max(dot(ray,uMoonDirection),0.0);',
  'float moon=smoothstep(.99993,.99999,moonDot)*uNight*(1.0-clouds*.96);',
  'color+=vec3(.48,.53,.55)*moon;',
  'color=mix(uFogColor,color,smoothstep(-.07,.012,ray.y));',
  'outSky=vec4(encodeDisplay(toneMapLighting(color)),1.0);',
  '}',
].join('\n');

/** World-anchored sky; use the same camera and lighting as opaque geometry. */
export function createSkyPass(gl){
  const compile=(kind,source)=>{
    const shader=gl.createShader(kind);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const error=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw new Error('Sky shader: '+error);}
    return shader;
  };
  const program=gl.createProgram(),vertex=compile(gl.VERTEX_SHADER,skyVertexSource),fragment=compile(gl.FRAGMENT_SHADER,skyFragmentSource);
  gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('Sky link: '+gl.getProgramInfoLog(program));
  gl.detachShader(program,vertex);gl.detachShader(program,fragment);gl.deleteShader(vertex);gl.deleteShader(fragment);
  const uniforms=Object.fromEntries([...lightingUniformNames,'uEye','uForward','uRight','uUp','uViewScale','uSkyZenith','uSkyHorizon','uCloudColor','uSunDirection','uMoonDirection','uSunVisibility'].map(k=>[k,gl.getUniformLocation(program,k)]));
  const vao=gl.createVertexArray(),vbo=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
  const cloudTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,cloudTexture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,CLOUD_TEXTURE_SIZE,CLOUD_TEXTURE_SIZE,0,gl.RED,gl.UNSIGNED_BYTE,buildCloudDensity());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
  let disposed=false;
  function drawSky(game,{eye=[0,3,9],target=[0,1,0],aspect=gl.drawingBufferWidth/gl.drawingBufferHeight,fovY=Math.PI/3,lighting=evaluateLighting(game)}={}){
    if(disposed)return;
    const basis=skyCameraBasis(eye,target),previous=gl.getParameter(gl.CURRENT_PROGRAM);
    const halfFov=Math.tan(Math.max(.15,Math.min(2.8,fovY))*.5);
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.useProgram(program);gl.bindVertexArray(vao);
    bindLightingUniforms(gl,uniforms,lighting,{cloudTexture});
    for(const [name,value] of [['uEye',eye],['uForward',basis.forward],['uRight',basis.right],['uUp',basis.up],['uSkyZenith',lighting.skyZenith],['uSkyHorizon',lighting.skyHorizon],['uCloudColor',lighting.cloudColor],['uSunDirection',lighting.sunDirection],['uMoonDirection',lighting.moonDirection]])gl.uniform3fv(uniforms[name],value);
    gl.uniform2f(uniforms.uViewScale,halfFov*Math.max(.1,Number.isFinite(aspect)?aspect:1),halfFov);
    gl.uniform1f(uniforms.uSunVisibility,lighting.sunVisibility);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindVertexArray(null);gl.useProgram(previous);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
  }
  drawSky.cloudTexture=cloudTexture;
  drawSky.snapshot=()=>({skyCloudTextureBytes:Math.ceil(CLOUD_TEXTURE_SIZE*CLOUD_TEXTURE_SIZE*4/3),skyCloudTextureUploads:1,skyDrawCalls:1,skyCloudSamples:1});
  drawSky.dispose=()=>{if(disposed)return;disposed=true;gl.deleteTexture(cloudTexture);gl.deleteBuffer(vbo);gl.deleteVertexArray(vao);gl.deleteProgram(program);};
  return drawSky;
}
