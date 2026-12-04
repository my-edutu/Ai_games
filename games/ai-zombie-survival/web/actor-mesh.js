// Original indexed character topology. Generated once, retained on the GPU.
// Geometry and costume design are original; no downloaded character assets.
// Adult proportions, continuous cloth contours and shared weighted joint seams
// replace the previous per-frame assemblies of boxes and detached ellipsoids.

export const ACTOR_BONES = Object.freeze({
  pelvis: 0, chest: 1, head: 2,
  leftThigh: 3, leftShin: 4, leftFoot: 5,
  rightThigh: 6, rightShin: 7, rightFoot: 8,
  leftArm: 9, leftForearm: 10, leftHand: 11,
  rightArm: 12, rightForearm: 13, rightHand: 14,
  equipment: 15,
});
export const ACTOR_MATERIALS = Object.freeze({skin:0,cloth:1,trousers:2,boots:3,hair:4,gear:5,metal:6,eyes:7,white:8,wound:9});
export const ACTOR_BONE_COUNT=16;
// The retained rifle geometry and effect attachment use this exact bind frame.
export const ACTOR_WEAPON_BIND=Object.freeze({
  bone:ACTOR_BONES.rightHand,
  grip:Object.freeze([.307,.89,.064]),
  support:Object.freeze([.307,.71,.064]),
  muzzle:Object.freeze([.307,.43,.064]),
  forward:Object.freeze([0,-1,0]),
});
const B=ACTOR_BONES,M=ACTOR_MATERIALS;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const normalize=v=>{const l=Math.hypot(...v)||1;return v.map(n=>n/l);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const minus=(a,b)=>a.map((n,i)=>n-b[i]);

/** Vertex layout: position3, normal3, pigment3, boneA/boneB/weightB3, material1. */
export function buildActorMesh({lod='near',infected=false}={}){
  const near=lod==='near',far=lod==='far';
  const vertices=[],indices=[];
  const radial=near?12:far?5:8;
  let serial=0;
  function vertex(p,n,skin,material,pigment=1){
    const noise=(Math.sin(++serial*12.9898+p[1]*74.21)*43758.5453)%1;
    const shade=pigment*(1+noise*(near?.028:.016));
    const id=vertices.length/13;
    vertices.push(...p,...n,shade,shade,shade,skin[0],skin[1]??skin[0],skin[2]??0,material);
    return id;
  }
  function face(a,b,c){indices.push(a,b,c);}
  // Smooth radial section loft. Each ring is [height, width, depth, centerX, centerZ].
  // Adjacent rings share vertices, with per-vertex normals and joint blend weights.
  function loft(rings,{sides=radial,material=M.cloth,bone=B.chest,weights=null,fold=0,pigment=1,cap=!far,phase=0}={}){
    const base=vertices.length/13;
    const point=(r,t,j)=>{
      const ripple=1+fold*Math.sin(t*5+phase+j*1.37)+fold*.40*Math.cos(t*3-j*.73);
      return [(r[3]||0)+Math.sin(t)*r[1]*ripple,r[0],(r[4]||0)+Math.cos(t)*r[2]*ripple];
    };
    for(let j=0;j<rings.length;j++)for(let i=0;i<sides;i++){
      const t=i*Math.PI*2/sides,r=rings[j],p=point(r,t,j);
      const a=point(r,t+.002,j),d=point(r,t-.002,j);
      const lower=point(rings[Math.max(0,j-1)],t,Math.max(0,j-1));
      const upper=point(rings[Math.min(rings.length-1,j+1)],t,Math.min(rings.length-1,j+1));
      const n=normalize(cross(minus(a,d),minus(upper,lower)));
      vertex(p,n,weights?weights(p,j):[bone,bone,0],material,pigment);
    }
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<sides;i++){
      const next=(i+1)%sides,a=base+j*sides+i,b=base+j*sides+next,c=b+sides,d=a+sides;
      face(a,b,d);face(b,c,d);
    }
    if(cap){
      for(const end of [0,rings.length-1]){
        const r=rings[end],p=[r[3]||0,r[0],r[4]||0],skin=weights?weights(p,end):[bone,bone,0];
        const center=vertex(p,[0,end===0?-1:1,0],skin,material,pigment);
        for(let i=0;i<sides;i++){
          const a=base+end*sides+i,b=base+end*sides+(i+1)%sides;
          if(end===0)face(center,b,a);else face(center,a,b);
        }
      }
    }
  }
  function patch(points,material,bone,pigment=1){
    let n=normalize(cross(minus(points[1],points[0]),minus(points[2],points[0])));
    const center=points.reduce((a,p)=>a.map((v,i)=>v+p[i]/points.length),[0,0,0]);
    if(n[0]*center[0]+n[2]*center[2]<0)n=n.map(v=>-v);
    const ids=points.map(p=>vertex(p,n,[bone,bone,0],material,pigment));
    for(let i=1;i<ids.length-1;i++)face(ids[0],ids[i],ids[i+1]);
  }
  const jacket=infected?.96:1;
  const torso=near?[
    [.88,.157,.103,0,-.008],[.96,.172,.118,0,-.002],[1.04,.160,.116,0,0],
    [1.13,.157,.117,0,.003],[1.25,.181,.127,0,.008],[1.38,.207,.119,0,.006],
    [1.48,.228,.103,0,0],[1.53,.178,.087,0,-.002],[1.56,.065,.060,0,.003],
  ]:far?[[.90,.15,.10,0,0],[1.32,.19,.12,0,0],[1.50,.23,.10,0,0],[1.56,.065,.06,0,0]]:
    [[.89,.16,.10,0,0],[1.08,.16,.115,0,0],[1.36,.20,.12,0,0],[1.50,.23,.10,0,0],[1.56,.064,.06,0,0]];
  loft(torso.map(r=>[r[0],r[1]*jacket,r[2],r[3],r[4]]),{
    material:M.cloth,fold:near?.035:0,phase:infected?2:0,
    weights:p=>[B.pelvis,B.chest,clamp((p[1]-1.01)/.36,0,1)],
  });
  // A shaped pelvis disappears naturally under the coat hem rather than forming a block.
  loft(near?[[.80,.127,.092,0,0],[.88,.169,.113,0,-.003],[.98,.159,.107,0,0],[1.02,.15,.103,0,0]]:
    [[.81,.13,.09,0,0],[.92,.17,.11,0,0],[1.02,.15,.10,0,0]],{material:M.trousers,bone:B.pelvis,fold:near?.025:0});

  for(const sign of [-1,1]){
    const left=sign<0,thigh=left?B.leftThigh:B.rightThigh,shin=left?B.leftShin:B.rightShin,foot=left?B.leftFoot:B.rightFoot;
    const arm=left?B.leftArm:B.rightArm,forearm=left?B.leftForearm:B.rightForearm,hand=left?B.leftHand:B.rightHand;
    const legX=sign*.108;
    const legWeights=p=>p[1]>.61?[thigh,thigh,0]:p[1]>.46?[thigh,shin,clamp((.61-p[1])/.15,0,1)]:[shin,shin,0];
    loft(near?[
      [.10,.047,.051,sign*.127,.006],[.21,.055,.060,sign*.125,.002],
      [.34,.068,.071,sign*.122,-.008],[.46,.065,.068,sign*.12,.006],
      [.52,.063,.067,sign*.118,.016],[.60,.074,.077,sign*.116,.006],
      [.73,.091,.094,sign*.112,0],[.88,.098,.099,legX,-.002],[.94,.087,.092,legX,0],
    ]:far?[[.10,.045,.05,sign*.127,0],[.51,.064,.07,sign*.118,.01],[.89,.094,.09,legX,0]]:
      [[.10,.047,.05,sign*.127,0],[.32,.063,.067,sign*.122,-.006],[.51,.064,.07,sign*.118,.01],[.70,.087,.09,sign*.112,0],[.92,.09,.09,legX,0]],
    {sides:near?10:far?4:7,material:M.trousers,weights:legWeights,fold:near?.04:0,phase:sign*1.8});
    loft(near?[
      [.025,.055,.104,sign*.127,.037],[.060,.060,.120,sign*.127,.045],
      [.105,.055,.105,sign*.127,.036],[.145,.050,.056,sign*.127,-.002],
      [.19,.046,.048,sign*.127,-.004],
    ]:[[.025,.056,.112,sign*.127,.04],[.085,.059,.112,sign*.127,.04],[.17,.047,.05,sign*.127,0]],
    {sides:near?10:far?4:6,material:M.boots,bone:foot,pigment:.93});
    const sleeve=infected&&left?.84:1;
    const armRings=near?[
      [.92,.038,.041,sign*.293,.025],[1.02,.044,.046,sign*.299,.015],
      [1.12,.053,.055,sign*.303,.006],[1.19,.055,.055,sign*.301,.001],
      [1.28,.060,.064,sign*.289,-.002],[1.39,.070,.073,sign*.271,-.001],
      [1.48,.077,.075,sign*.235,0],[1.51,.060,.061,sign*.224,0],
    ]:far?[[.91,.038,.04,sign*.293,.02],[1.18,.052,.05,sign*.30,0],[1.49,.072,.07,sign*.235,0]]:
      [[.92,.038,.04,sign*.293,.02],[1.11,.050,.052,sign*.30,.005],[1.20,.055,.055,sign*.30,0],[1.38,.069,.07,sign*.271,0],[1.50,.065,.06,sign*.23,0]];
    loft(armRings.map(r=>[r[0],r[1]*sleeve,r[2]*sleeve,r[3],r[4]]),{
      sides:near?10:far?4:7,material:infected&&left?M.skin:M.cloth,fold:near?.04:0,phase:1.3*sign,
      weights:p=>p[1]>1.26?[arm,arm,0]:p[1]>1.10?[arm,forearm,clamp((1.26-p[1])/.16,0,1)]:[forearm,forearm,0],
    });
    loft(!infected?(near?
      [[.833,.025,.025,sign*.291,.044],[.854,.037,.034,sign*.293,.047],[.884,.039,.037,sign*.293,.046],[.916,.034,.033,sign*.293,.038],[.94,.030,.028,sign*.293,.022]]:
      [[.835,.028,.028,sign*.293,.044],[.882,.039,.036,sign*.293,.046],[.94,.03,.027,sign*.293,.022]]):
      near?[[.81,.027,.020,sign*.290,.033],[.84,.037,.025,sign*.291,.034],[.89,.040,.026,sign*.293,.029],[.94,.031,.028,sign*.293,.022]]:
      [[.81,.029,.022,sign*.29,.03],[.88,.039,.026,sign*.293,.03],[.94,.03,.027,sign*.293,.02]],
    {sides:near?8:far?4:6,material:M.skin,bone:hand});
    if(near){
      loft([[.86,.012,.015,sign*.253,.046],[.90,.016,.018,sign*.253,.049],[.925,.014,.015,sign*.266,.043]],
        {sides:6,material:M.skin,bone:hand});
      // Folded trouser cargo pockets follow the upper leg; low relief, no rigid side boxes.
      const x=sign*.185;
      patch([[x,.76,-.04],[x+sign*.018,.75,.044],[x+sign*.015,.60,.042],[x,.61,-.038]],M.gear,thigh,.78);
    }
  }
  loft([[1.51,.054,.051,0,.005],[1.58,.052,.048,0,.006],[1.65,.051,.048,0,.008]],
    {sides:near?12:far?5:8,material:M.skin,weights:p=>[B.chest,B.head,clamp((p[1]-1.53)/.09,0,1)]});
  // Jaw, cheekbone, temple, brow and cranial profile are one connected surface.
  const head=near?[
    [1.598,.037,.042,0,.023],[1.615,.055,.058,0,.025],
    [1.638,.071,.065,0,.022],[1.666,.083,.074,0,.019],
    [1.693,.091,.083,0,.013],[1.721,.087,.079,0,.010],
    [1.750,.087,.082,0,.007],[1.781,.086,.082,0,.004],
    [1.809,.072,.074,0,0],[1.834,.047,.050,0,-.002],[1.847,.010,.014,0,-.002],
  ]:far?[[1.60,.04,.05,0,.02],[1.68,.085,.08,0,.01],[1.77,.085,.08,0,0],[1.84,.03,.04,0,0]]:
    [[1.60,.038,.043,0,.02],[1.64,.071,.066,0,.02],[1.69,.089,.083,0,.01],[1.75,.086,.08,0,.005],[1.80,.075,.074,0,0],[1.845,.02,.026,0,0]];
  loft(head,{sides:near?18:far?6:10,material:M.skin,bone:B.head,fold:infected&&near?.025:0});
  if(!far){
    // Ears remain small and attached to the side of the skull.
    for(const sign of [-1,1])loft([[1.675,.013,.020,sign*.085,-.001],[1.708,.018,.022,sign*.091,0],[1.744,.010,.018,sign*.087,-.003]],
      {sides:near?8:5,material:M.skin,bone:B.head,pigment:.87});
    // Separate facial planes stay below a centimetre of relief except the nose.
    patch([[-.021,1.734,.085],[.021,1.734,.085],[.018,1.687,.112],[-.017,1.683,.112]],M.skin,B.head,.94);
    patch([[-.018,1.687,.112],[.018,1.687,.112],[.027,1.679,.094],[0,1.675,.101],[-.026,1.679,.094]],M.skin,B.head,.84);
    for(const sign of [-1,1]){
      const cx=sign*.036;
      patch([[cx-.019,1.724,.085],[cx+.019,1.724,.085],[cx+.017,1.716,.085],[cx-.017,1.715,.085]],M.eyes,B.head,.9);
      if(near){
        patch([[cx-.020,1.739,.086],[cx+.020,1.737,.086],[cx+.019,1.733,.088],[cx-.018,1.735,.088]],M.hair,B.head,.76);
        patch([[cx-.010,1.721,.087],[cx+.010,1.721,.087],[cx+.009,1.717,.087],[cx-.009,1.717,.087]],M.white,B.head,.57);
        patch([[cx-.004,1.723,.089],[cx+.004,1.723,.089],[cx+.004,1.716,.089],[cx-.004,1.716,.089]],M.eyes,B.head,.6);
      }
    }
    patch([[-.024,1.650,.087],[0,1.653,.092],[.025,1.650,.087],[.017,1.645,.089],[-.018,1.645,.089]],infected?M.wound:M.skin,B.head,.64);
  }
  if(!infected){
    // Coherent swept hair cap and nape, rather than a helmet or sphere.
    loft(near?[[1.765,.088,.084,0,-.005],[1.790,.090,.088,-.004,-.005],[1.819,.078,.080,-.006,-.004],[1.845,.052,.056,-.006,-.002],[1.858,.014,.018,-.004,0]]:
      [[1.775,.09,.086,0,-.005],[1.83,.07,.075,-.005,0],[1.856,.018,.022,0,0]],
    {sides:near?16:far?6:10,material:M.hair,bone:B.head,fold:near?.035:0});
    if(!far){
      patch([[-.084,1.796,.032],[-.045,1.812,.076],[.059,1.793,.078],[.075,1.775,.065],[-.017,1.766,.091]],M.hair,B.head,.92);
      // Separate collar lapels, seams and a softly contoured backpack.
      for(const sign of [-1,1])patch([[sign*.048,1.564,.052],[sign*.136,1.52,.077],[sign*.102,1.411,.129],[sign*.037,1.493,.086]],M.gear,B.chest,.79);
      loft(near?[[1.02,.113,.061,0,-.151],[1.10,.139,.079,0,-.168],[1.28,.143,.081,0,-.174],[1.42,.123,.063,0,-.157],[1.47,.085,.048,0,-.143]]:
        [[1.02,.11,.06,0,-.15],[1.23,.14,.08,0,-.17],[1.45,.10,.05,0,-.15]],
      {sides:near?12:8,material:M.gear,bone:B.equipment,fold:.018,pigment:.76});
      for(const sign of [-1,1])patch([[sign*.115,1.48,.062],[sign*.149,1.47,.065],[sign*.135,1.10,.121],[sign*.103,1.10,.122]],M.gear,B.chest,.60);
      if(near){
        patch([[-.007,1.49,.087],[.007,1.49,.087],[.006,.93,.119],[-.006,.93,.119]],M.metal,B.chest,.60);
        patch([[-.089,1.33,.131],[-.019,1.33,.135],[-.020,1.25,.133],[-.086,1.25,.131]],M.gear,B.chest,.91);
        patch([[.03,1.34,.132],[.106,1.33,.128],[.10,1.24,.129],[.03,1.25,.134]],M.gear,B.chest,.87);
      }
      // Original compact survival rifle, carried muzzle down at the hand.
      // The hand bone raises the same retained weapon during an aim pose.
      loft([[.43,.012,.012,.307,.064],[.66,.012,.012,.307,.064],[.69,.023,.028,.307,.064]],
        {sides:near?8:5,material:M.metal,bone:B.rightHand,pigment:.56});
      loft([[.66,.027,.033,.307,.064],[.87,.032,.040,.307,.064],[.93,.025,.033,.307,.064]],
        {sides:near?8:5,material:M.metal,bone:B.rightHand,pigment:.72});
      loft([[.91,.025,.029,.307,.064],[1.05,.034,.047,.307,.056],[1.11,.037,.050,.307,.049]],
        {sides:near?8:5,material:M.gear,bone:B.rightHand,pigment:.59});
    }
  }else if(!far){
    // Torn hems, exposed forearm and asymmetric worn garment detail.
    for(const sign of [-1,1])patch([[sign*.13,1.00,.114],[sign*.176,.98,.101],[sign*.148,.85,.111],[sign*.095,.90,.115]],M.cloth,B.pelvis,.73);
    patch([[-.135,1.39,.110],[-.068,1.35,.128],[-.095,1.20,.128],[-.143,1.28,.12]],M.wound,B.chest,.73);
    if(near)patch([[.044,1.711,.087],[.076,1.699,.074],[.070,1.649,.073],[.048,1.662,.089]],M.wound,B.head,.72);
  }
  const data=new Float32Array(vertices),elements=new Uint16Array(indices);
  if(data.length/13>65535)throw new Error('Actor mesh exceeds retained index budget');
  return Object.freeze({data,indices:elements,vertexCount:data.length/13,triangles:elements.length/3,stride:13,lod,infected,bones:ACTOR_BONE_COUNT,height:1.858});
}

// Imported people keep the same original retained rifle as a separate submesh.
// Its bind positions therefore remain identical to ACTOR_WEAPON_BIND.
export function buildActorWeaponMesh(){
  const source=buildActorMesh({lod:'near',infected:false}),vertices=[],indices=[],remap=new Map();
  for(let i=0;i<source.indices.length;i+=3){
    const ids=[source.indices[i],source.indices[i+1],source.indices[i+2]];
    if(!ids.every(id=>source.data[id*13+9]===ACTOR_BONES.rightHand&&[ACTOR_MATERIALS.gear,ACTOR_MATERIALS.metal].includes(source.data[id*13+12])))continue;
    for(const id of ids){if(!remap.has(id)){remap.set(id,vertices.length/13);vertices.push(...source.data.subarray(id*13,id*13+13));}indices.push(remap.get(id));}
  }
  return {data:new Float32Array(vertices),indices:new Uint16Array(indices),vertexCount:vertices.length/13,triangles:indices.length/3,stride:13,lod:'weapon',infected:false};
}
