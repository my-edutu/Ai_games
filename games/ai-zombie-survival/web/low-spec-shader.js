import { surfaceShaderFunctions } from './surface-materials.js';
import { lightingShaderFunctions } from './lighting.js';
// Same linear diffuse/exposure model as the sky and hardware path. Software
// omits normal-map/GGX work. Optional diagnostic shadows use one depth lookup;
// normal software frames keep two surface samples and one retained cloud sample.
export function selectMaterialShaderPath(rendererLabel=''){
  return /swiftshader|llvmpipe|software|softpipe|swrast/i.test(String(rendererLabel))
    ? 'low-spec' : 'cinematic';
}
export const lowSpecFragmentSource=[
  '#version 300 es',
  'precision highp float;',
  'in vec3 vColor; in vec3 vNormal; in vec3 vPosition; flat in float vSurface;',
  'uniform vec3 uEye; uniform vec3 uFogColor; uniform vec3 uLight;',
  'uniform float uFog; uniform float uNight; uniform float uWeatherFlash; uniform float uWetness;',
  'uniform mat4 uShadowVP; uniform sampler2D uShadowMap; uniform float uUseShadows;',
  'out vec4 fragColor;',
  ...surfaceShaderFunctions,
  ...lightingShaderFunctions,
  'void main(){',
  'vec3 N=normalize(vNormal);',
  'vec3 base=decodeAlbedo(surfaceSample(vColor,vPosition,N).rgb)*(1.0-uWetness*.09);',
  'float sunVisibility=1.0;',
  'if(uUseShadows>.5){',
  'vec4 shadowClip=uShadowVP*vec4(vPosition,1.0);vec3 p=shadowClip.xyz/max(.0001,shadowClip.w)*.5+.5;',
  'if(p.x>0.0&&p.x<1.0&&p.y>0.0&&p.y<1.0&&p.z>0.0&&p.z<1.0){',
  'float bias=max(.0012,.004*(1.0-max(dot(N,normalize(uLight)),0.0)));',
  'sunVisibility=p.z-bias>texture(uShadowMap,p.xy).r?.08:1.0;',
  '}}',
  'vec3 color=shadeDiffuse(base,N,vPosition,sunVisibility);',
  'color+=base*vec3(.72,.77,.83)*uWeatherFlash*.40;',
  'vec3 delta=uEye-vPosition;',
  'float haze=atmosphericHaze(delta);',
  'fragColor=vec4(encodeDisplay(toneMapLighting(mix(color,uFogColor,haze))),1.0);',
  '}'
].join('\n');
