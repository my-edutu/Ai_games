// One presentation-only atmosphere for sky, world and retained actors. RGB
// outputs are LINEAR scene values; authored/scanned albedo remains sRGB until
// decodeAlbedo. Fog mixes before one tone-map and display-encoding operation.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:a));
const mix=(a,b,t)=>a+(b-a)*t;
const mix3=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
const scale3=(a,s)=>a.map(x=>x*s);
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const normalize=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d);};
export const srgbToLinear=color=>color.map(x=>{const c=clamp(x);return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});
export const CLOUD_TEXTURE_SIZE=128;
export const CLOUD_PLANE_HEIGHT=76;
export const CLOUD_WORLD_SCALE=1/440;
const PHASES={dawn:[0,.12],day:[.12,.46],sunset:[.58,.14],night:[.72,.28]};
const SUN_ARC=[[0,.085],[.12,.47],[.35,Math.PI/2],[.58,2.72],[.72,3.25],[1,Math.PI*2+.085]];

export function dayFraction(time={}){
  const phase=PHASES[time.phase];
  if(phase)return phase[0]+clamp(time.phaseProgress)*phase[1];
  const elapsed=Number.isFinite(time.elapsed)?time.elapsed:0;
  return ((elapsed%120)+120)%120/120;
}
function solarAngle(fraction){
  for(let i=1;i<SUN_ARC.length;i++){
    const [b,y]=SUN_ARC[i],[a,x]=SUN_ARC[i-1];
    if(fraction<=b)return mix(x,y,(fraction-a)/(b-a));
  }
  return SUN_ARC.at(-1)[1];
}
/** Pure evaluation of actual phase/progress, including frozen evidence scenes. */
export function evaluateLighting(game={}){
  const time=game.time||{},weather=game.weather||{};
  const fraction=dayFraction(time),angle=solarAngle(fraction);
  const east=normalize([-.89,0,.46]),arcUp=normalize([.12,.91,.232173913]);
  const sunDirection=normalize(east.map((v,i)=>v*Math.cos(angle)+arcUp[i]*Math.sin(angle)));
  const moonDirection=normalize([.43,.76,-.49]);
  const altitude=sunDirection[1];
  const daylight=smooth(-.34,.20,altitude),nightFactor=1-smooth(-.24,0,altitude);
  const elevation=smooth(.04,.70,altitude),dusk=Math.cos(angle)<0;
  const intensity=clamp(weather.intensity);
  const rain=weather.kind==='rain'?intensity:0,storm=weather.kind==='storm'?intensity:0,mist=weather.kind==='fog'?intensity:0;
  const overcast=clamp(rain*.80+storm+mist*.48);
  const cloudCover=clamp(.24+rain*.59+storm*.71+mist*.25,.10,.97),wetness=Math.max(rain,storm);
  // A low sun warms the horizon and lit faces, while the upper sky stays a
  // desaturated coastal blue-grey. No independent violet dawn preset.
  const horizonDay=mix3(srgbToLinear(dusk?[.65,.56,.46]:[.64,.64,.59]),srgbToLinear([.64,.71,.73]),elevation);
  const zenithDay=mix3(srgbToLinear([.34,.43,.50]),srgbToLinear([.35,.50,.59]),elevation);
  let skyHorizon=mix3(srgbToLinear([.17,.21,.25]),horizonDay,daylight);
  let skyZenith=mix3(srgbToLinear([.065,.095,.135]),zenithDay,daylight);
  const weatherHorizon=mix3(srgbToLinear([.16,.19,.22]),srgbToLinear([.51,.56,.57]),daylight);
  const weatherZenith=mix3(srgbToLinear([.075,.10,.125]),srgbToLinear([.39,.45,.48]),daylight);
  skyHorizon=mix3(skyHorizon,weatherHorizon,overcast*.80);
  skyZenith=mix3(skyZenith,weatherZenith,overcast*.86);
  let cloudColor=mix3(srgbToLinear([.16,.20,.24]),srgbToLinear([.74,.75,.72]),daylight);
  cloudColor=mix3(cloudColor,mix3(srgbToLinear([.11,.14,.17]),srgbToLinear([.47,.51,.52]),daylight),overcast*.78);
  const sunStrength=smooth(-.012,.14,altitude)*(.58+.42*Math.sqrt(Math.max(0,altitude)))*(1-overcast*.88);
  const solar=scale3(mix3([1.04,.84,.63],[1.02,1.00,.93],elevation),sunStrength);
  const lunar=scale3([.46,.56,.65],nightFactor*.20*(1-overcast*.57));
  const blendedDirection=mix3(sunDirection,moonDirection,nightFactor);
  // At the handover the sun is already below the horizon; never illuminate
  // undersides through the ground while its remaining radiance approaches zero.
  blendedDirection[1]=Math.max(.008,blendedDirection[1]);
  const lightDirection=normalize(blendedDirection);
  const sunColor=solar.map((v,i)=>v+lunar[i]);
  let ambientSky=mix3([.031,.043,.056],[.162,.192,.221],daylight);
  let ambientGround=mix3([.015,.019,.023],[.060,.058,.052],daylight);
  ambientSky=mix3(ambientSky,mix3([.035,.044,.054],[.245,.257,.263],daylight),overcast);
  ambientGround=mix3(ambientGround,mix3([.016,.020,.024],[.081,.084,.083],daylight),overcast);
  const fogColor=mix3(skyHorizon,weatherHorizon,overcast*.35);
  const fogDensity=.0024+(1-elevation)*.0009+nightFactor*.0018+mist*.017+rain*.0025+storm*.0055;
  const elapsed=Number.isFinite(time.elapsed)?time.elapsed:0;
  return {fraction,sunDirection,moonDirection,lightDirection,sunColor,ambientSky,ambientGround,
    skyHorizon,skyZenith,cloudColor,fogColor,fogDensity,nightFactor,wetness,
    exposure:mix(.98,1.18,nightFactor),cloudCover,cloudShadow:(.18+overcast*.28)*(1-nightFactor*.55),
    cloudOffset:[elapsed*.00019,elapsed*-.000065],sunVisibility:smooth(-.025,.035,altitude),daylight};
}

// Four periodic CPU octaves baked once; one density sample per sky/world fragment.
function hash(x,y){let n=Math.imul(x^0x6d2b79f5,0x1b873593)^Math.imul(y^0x85ebca6b,0x5bd1e995);n=Math.imul(n^(n>>>13),0x85ebca6b);return ((n^(n>>>16))>>>0)/4294967295;}
function periodicNoise(u,v,sx,sy){
  const x=u*sx,y=v*sy,ix=Math.floor(x),iy=Math.floor(y),fx=smooth(0,1,x-ix),fy=smooth(0,1,y-iy);
  const at=(a,b)=>hash((a+sx)%sx,(b+sy)%sy);
  return mix(mix(at(ix,iy),at(ix+1,iy),fx),mix(at(ix,iy+1),at(ix+1,iy+1),fx),fy);
}
export function buildCloudDensity(size=CLOUD_TEXTURE_SIZE){
  if(!Number.isInteger(size)||size<8||size>512)throw new RangeError('Cloud texture size must be 8–512');
  const data=new Uint8Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size,v=(y+.5)/size;
    const density=periodicNoise(u,v,4,3)*.51+periodicNoise(u,v,8,6)*.28+periodicNoise(u,v,16,12)*.14+periodicNoise(u,v,32,24)*.07;
    data[y*size+x]=Math.round(clamp(density)*255);
  }
  return data;
}
export const lightingUniformNames=['uLight','uSunColor','uAmbientSky','uAmbientGround','uFogColor','uFog',
  'uNight','uWetness','uExposure','uCloudCover','uCloudShadow','uCloudOffset','uCloudMap','uUseCloudMap'];
export function bindLightingUniforms(gl,locations,lighting,{cloudTexture=null,textureUnit=1}={}){
  const set=(name,method,value)=>{if(locations[name]!=null)gl[method](locations[name],value);};
  for(const [name,key] of [['uLight','lightDirection'],['uSunColor','sunColor'],['uAmbientSky','ambientSky'],['uAmbientGround','ambientGround'],['uFogColor','fogColor']])set(name,'uniform3fv',lighting[key]);
  for(const [name,key] of [['uFog','fogDensity'],['uNight','nightFactor'],['uWetness','wetness'],['uExposure','exposure'],['uCloudCover','cloudCover'],['uCloudShadow','cloudShadow']])set(name,'uniform1f',lighting[key]);
  set('uCloudOffset','uniform2fv',lighting.cloudOffset);set('uUseCloudMap','uniform1f',cloudTexture?1:0);
  if(cloudTexture){gl.activeTexture(gl.TEXTURE0+textureUnit);gl.bindTexture(gl.TEXTURE_2D,cloudTexture);set('uCloudMap','uniform1i',textureUnit);}
}
// New uniforms only; callers already declare uLight/uFogColor/uFog/uNight/uWetness.
// Decode/encode fits deviate <.002 from standard sRGB over [0,1], avoiding pow/exp.
export const lightingShaderFunctions=[
  'uniform vec3 uSunColor; uniform vec3 uAmbientSky; uniform vec3 uAmbientGround;',
  'uniform float uExposure; uniform float uCloudCover; uniform float uCloudShadow;',
  'uniform vec2 uCloudOffset; uniform sampler2D uCloudMap; uniform float uUseCloudMap;',
  'vec3 decodeAlbedo(vec3 c){c=clamp(c,0.0,1.0);return clamp(c*(c*(c*.317462973+.668278202)+.015995814),0.0,1.0);}',
  'vec3 encodeDisplay(vec3 c){c=clamp(c,0.0,1.0);vec3 a=sqrt(c),b=sqrt(a);vec3 hi=.798943580*a+.327896877*b-.043571855*c-.083467425;return clamp(mix(12.92*c,hi,step(vec3(.0031308),c)),0.0,1.0);}',
  'vec3 toneMapLighting(vec3 color){vec3 c=max(color*uExposure,vec3(0.0));return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.0,1.0);}',
  'float cloudDensity(vec2 uv){float d=texture(uCloudMap,uv).r;float threshold=mix(.70,.33,uCloudCover);return smoothstep(threshold-.09,threshold+.10,d);}',
  `float cloudTransmission(vec3 p,vec3 lightDir){if(uUseCloudMap<.5)return 1.0;vec2 uv=(p.xz+lightDir.xz*(max(0.0,${CLOUD_PLANE_HEIGHT.toFixed(1)}-p.y)/max(.08,lightDir.y)))*${CLOUD_WORLD_SCALE.toFixed(10)}+uCloudOffset;return 1.0-cloudDensity(uv)*uCloudShadow*smoothstep(.015,.10,lightDir.y);}`,
  'vec3 shadeDiffuse(vec3 albedoLinear,vec3 N,vec3 p,float sunVisibility){float skyWeight=clamp(N.y*.5+.5,0.0,1.0);vec3 fill=mix(uAmbientGround,uAmbientSky,skyWeight);vec3 L=normalize(uLight);float key=max(dot(N,L),0.0)*clamp(sunVisibility,0.0,1.0)*cloudTransmission(p,L);return albedoLinear*(fill+uSunColor*key);}',
  'float atmosphericHaze(vec3 cameraDelta){float d2=dot(cameraDelta,cameraDelta)*uFog*uFog;return min(.96,d2/(1.0+d2));}',
];
