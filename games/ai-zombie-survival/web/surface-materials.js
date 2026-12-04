// Locally bundled CC0 scans from Poly Haven. No runtime network dependency.
// Provenance, hashes and original URLs are in assets/materials/provenance.json.
const materialNames = ['aerial_asphalt_01', 'concrete_floor_02', 'concrete', 'brick_wall_001',
  'sparse_grass', 'forrest_ground_01'];
const channelNames = ['diffuse', 'nor_gl', 'arm'];
const uniforms = ['uSurfaceAlbedo', 'uSurfaceNormal', 'uSurfaceArm'];

export function createSurfaceMaterials(gl, program, { enabled = true } = {}) {
  let loaded = 0, disposed = false;
  const failures = [];
  const textures = [], locations = uniforms.map(name => gl.getUniformLocation(program, name));
  const readyLocation = gl.getUniformLocation(program, 'uSurfaceReady');
  const target = gl.TEXTURE_2D_ARRAY, size = 1024;
  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
  for (let channel = 0; channel < channelNames.length; channel++) {
    const texture = gl.createTexture(); textures.push(texture);
    gl.activeTexture(gl.TEXTURE3 + channel); gl.bindTexture(target, texture);
    gl.texStorage3D(target, 11, gl.RGBA8, size, size, materialNames.length);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (anisotropy) gl.texParameterf(target, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(4, gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  for (let material = 0; material < materialNames.length; material++) {
    for (let channel = 0; channel < channelNames.length; channel++) {
      const name = `${materialNames[material]}_${channelNames[channel]}.jpg`;
      const image = new Image();
      image.onload = () => {
        if (disposed) return;
        if (image.width !== size || image.height !== size) { failures.push(name + ': dimensions'); return; }
        gl.activeTexture(gl.TEXTURE3 + channel); gl.bindTexture(target, textures[channel]);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texSubImage3D(target, 0, 0, 0, material, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, image);
        loaded++;
        if (loaded === materialNames.length * channelNames.length) {
          for (let c = 0; c < textures.length; c++) {
            gl.activeTexture(gl.TEXTURE3 + c); gl.bindTexture(target, textures[c]); gl.generateMipmap(target);
          }
        }
      };
      image.onerror = () => { if (!disposed) failures.push(name); };
      image.src = new URL(`./assets/materials/${name}`, import.meta.url).href;
    }
  }
  return {
    bind() {
      for (let i = 0; i < textures.length; i++) {
        gl.activeTexture(gl.TEXTURE3 + i); gl.bindTexture(target, textures[i]);
        gl.uniform1i(locations[i], 3 + i);
      }
      gl.uniform1f(readyLocation, enabled && loaded === materialNames.length * channelNames.length ? 1 : 0);
    },
    snapshot: () => ({ surfaceTexturesLoaded: loaded, surfaceTexturesExpected: materialNames.length * channelNames.length,
      surfaceTextureFailures: [...failures], surfaceTextureBudgetMiB: materialNames.length * 16,
      surfaceTextureSamplers: textures.length }),
    dispose() { disposed = true; for (const texture of textures) gl.deleteTexture(texture); },
  };
}

// Dominant-axis projection needs no UV seams or per-frame vertex rebuild. Each
// fragment samples one surface family; small metal/signage props keep their paint.
export const surfaceShaderFunctions = [
  'uniform highp sampler2DArray uSurfaceAlbedo; uniform highp sampler2DArray uSurfaceNormal; uniform highp sampler2DArray uSurfaceArm;',
  'uniform float uSurfaceReady;',
  'float surfaceFamily(vec3 p,vec3 n,vec3 c){return vSurface;}',
  'vec2 surfaceUV(vec3 p,vec3 n,float family){',
  ' if(family>4.5)return p.xz*(family>5.5?.35:.40);',
  ' if(family<1.5)return p.xz*.075;',
  ' if(family<2.5)return p.xz*.22;',
  ' return (abs(n.y)>.65?p.xz:(abs(n.x)>abs(n.z)?p.zy:p.xy))*(family>3.5?.48:.17);',
  '}',
  'vec4 surfaceSample(vec3 base,vec3 p,vec3 n){',
  ' float f=surfaceFamily(p,n,base); if(uSurfaceReady<.5||f<.5)return vec4(base,.85);',
  ' vec3 uvw=vec3(surfaceUV(p,n,f),clamp(f-1.0,0.0,5.0));',
  ' vec3 texel=texture(uSurfaceAlbedo,uvw).rgb;vec3 arm=texture(uSurfaceArm,uvw).rgb;',
  ' vec3 appearance=f>4.5?texel*(.72+base*.45):f>3.5?mix(base*.74,texel*.87,.72):f>2.5?base*(.78+texel*.40):f>1.5?base*(.64+texel*.65):texel*.79;',
  ' return vec4(appearance*mix(.86,1.0,arm.r),clamp(arm.g,.28,.96));',
  '}',
  'vec3 surfaceNormal(vec3 base,vec3 p,vec3 n){',
  ' float f=surfaceFamily(p,n,base);if(uSurfaceReady<.5||f<.5)return n;',
  ' vec3 uvw=vec3(surfaceUV(p,n,f),clamp(f-1.0,0.0,5.0));vec3 bump=texture(uSurfaceNormal,uvw).rgb*2.0-1.0;',
  ' bump.xy*=.36;vec3 tangent=abs(n.y)>.65?vec3(1,0,0):(abs(n.x)>.5?vec3(0,0,1):vec3(1,0,0));',
  ' return normalize(tangent*bump.x+normalize(cross(n,tangent))*bump.y+n*bump.z);',
  '}',
];
