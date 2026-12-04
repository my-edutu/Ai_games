// Original Eko street objects. Solid obstacles follow the authoritative dimensions.
export function createStreetProps(THREE) {
 const geometries=new Set(),materials=new Set(),templates=new Map(),instances=new Set();
 const paint=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.67,metalness:.04});
 const glass=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.20,metalness:.28});
 materials.add(paint);materials.add(glass);
 const color=new THREE.Color(),p=new THREE.Vector3(),n=new THREE.Vector3(),nm=new THREE.Matrix3();
 function bake(parts,material) {
  const positions=[],normals=[],colors=[];
  for(const {geometry,matrix,tint} of parts) {
   const g=geometry.index?geometry.toNonIndexed():geometry,pos=g.attributes.position,nor=g.attributes.normal;
   nm.getNormalMatrix(matrix);color.set(tint);
   for(let i=0;i<pos.count;i++) {
    p.fromBufferAttribute(pos,i).applyMatrix4(matrix);n.fromBufferAttribute(nor,i).applyMatrix3(nm).normalize();
    positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);
    const shade=.86+.14*Math.max(0,n.y);colors.push(color.r*shade,color.g*shade,color.b*shade);
   }
   g.dispose();if(g!==geometry)geometry.dispose();
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.computeBoundingSphere();geometries.add(g);const mesh=new THREE.Mesh(g,material);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
 }
 function roundedBox(w,h,d,r) {
  const g=new THREE.BoxGeometry(w,h,d,2,2,2),a=g.attributes.position,no=g.attributes.normal;
  const inner=new THREE.Vector3(),delta=new THREE.Vector3();r=Math.min(r,w/2-.0001,h/2-.0001,d/2-.0001);
  for(let i=0;i<a.count;i++) {
   p.fromBufferAttribute(a,i);inner.set(THREE.MathUtils.clamp(p.x,-w/2+r,w/2-r),THREE.MathUtils.clamp(p.y,-h/2+r,h/2-r),THREE.MathUtils.clamp(p.z,-d/2+r,d/2-r));
   delta.copy(p).sub(inner).normalize();p.copy(inner).addScaledVector(delta,r);a.setXYZ(i,p.x,p.y,p.z);no.setXYZ(i,delta.x,delta.y,delta.z);
  }return g;
 }
 function make(type) {
  const parts=[],windows=[],o=new THREE.Object3D();
  const add=(g,x,y,z,tint,rx=0,ry=0,rz=0,window=false)=>{o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.scale.set(1,1,1);o.updateMatrix();(window?windows:parts).push({geometry:g,matrix:o.matrix.clone(),tint});};
  const box=(w,h,d,x,y,z,c,ry=0)=>add(new THREE.BoxGeometry(w,h,d),x,y,z,c,0,ry);
  const round=(w,h,d,r,x,y,z,c,window=false)=>add(roundedBox(w,h,d,r),x,y,z,c,0,0,0,window);
  const cyl=(r1,r2,h,x,y,z,c,rx=0,rz=0)=>add(new THREE.CylinderGeometry(r1,r2,h,16),x,y,z,c,rx,0,rz);
  if(type==='bus'||type==='danfo') {
   // Chamfered minibus, inset glazing, wheel arches and functional trim.
   round(.92,.55,.94,.045,0,.465,0,0xf3b534);round(.86,.34,.86,.055,0,.79,-.015,0xffcb52);
   round(.90,.055,.90,.025,0,.975,-.01,0xffda71);round(.91,.065,.94,.018,0,.195,0,0x243e3e);
   box(.93,.025,.85,0,.665,-.012,0x213d3d);
   for(const side of [-1,1]) {
    for(let j=0;j<4;j++){const z=-.296+j*.187;round(.018,.235,.157,.006,side*.435,.805,z,0x1f4b59,true);box(.008,.012,.146,side*.447,.895,z,0x5e8790);}
    box(.02,.026,.71,side*.447,.681,-.014,0xd8d9b0);box(.019,.022,.86,side*.465,.387,0,0x293f3d);
    box(.012,.255,.01,side*.47,.525,.11,0xbc8227);box(.012,.255,.01,side*.47,.525,.322,0xbc8227);
    round(.025,.018,.06,.007,side*.477,.588,.278,0x1d3b3c);
    for(const z of [-.312,.316]) {
     cyl(.136,.136,.014,side*.462,.143,z,0x173438,0,Math.PI/2);cyl(.116,.116,.064,side*.455,.119,z,0x172c33,0,Math.PI/2);
     cyl(.074,.074,.068,side*.46,.119,z,0x6e8585,0,Math.PI/2);cyl(.050,.050,.072,side*.461,.119,z,0x283e45,0,Math.PI/2);
     cyl(.024,.024,.077,side*.463,.119,z,0xc8d3c4,0,Math.PI/2);
    }
    box(.029,.045,.038,side*.477,.819,-.327,0x253f41);round(.045,.09,.055,.012,side*.477,.848,-.361,0x294950);
    box(.014,.025,.025,side*.47,.537,-.382,0xffdf8a);
   }
   round(.70,.235,.025,.008,0,.802,.425,0x24525e,true);box(.018,.24,.03,0,.802,.43,0xffcc55);
   round(.72,.265,.024,.009,0,.80,-.441,0x315d68,true);box(.025,.26,.028,0,.80,-.449,0xf6c249);
   for(const side of [-1,1]) {
    add(new THREE.BoxGeometry(.22,.008,.01),side*.19,.699,-.459,0x172f35,0,0,side*.12);
    round(.105,.105,.027,.012,side*.329,.478,.471,0xb63e34);box(.087,.025,.03,side*.329,.51,.477,0xffb04c);
    round(.13,.083,.029,.015,side*.307,.493,-.472,0xffe9aa);box(.14,.009,.032,side*.307,.45,-.472,0xe6c779);
   }
   round(.84,.05,.04,.013,0,.25,.48,0x263e40);round(.84,.05,.04,.013,0,.25,-.48,0x263e40);
   box(.20,.041,.012,0,.397,.479,0xe6ecd3);box(.128,.009,.014,0,.397,.487,0x2d736d);
   box(.40,.043,.016,0,.372,-.478,0x273f45);for(let j=0;j<3;j++)box(.37,.006,.018,0,.358+j*.014,-.49,0x7f9491);
   box(.26,.010,.015,0,.562,.479,0xb8842f);
   for(const side of [-1,1])box(.02,.018,.69,side*.32,.991,-.01,0x5c6c57);
   for(const z of [-.29,.27])box(.65,.018,.018,0,.991,z,0xe1cd85);
  } else if(type==='canopy'||type==='slide') {
   // A low fabric valance hangs from the high roadside gantry. The flat bottom
   // is the actual 1.1 m opening; no invisible non-colliding posts in the lanes.
   round(1,.085,1,.025,0,.95,0,0xe5c980);box(.98,.81,.89,0,.515,0,0x1d786f);
   for(let j=0;j<8;j++){const x=-.4375+j*.125,c=j%2?0xf3cc68:0x369587;box(.112,.79,.014,x,.515,.453,c);box(.112,.79,.014,x,.515,-.453,c);cyl(.055,.055,.021,x,.062,.453,c,Math.PI/2);}
   box(1,.045,.96,0,.025,0,0xf7d778);for(const x of [-.38,.38])box(.018,2.75,.035,x,2.375,0,0x344e49);
   box(.98,.035,.08,0,3.66,0,0xd6bb72);
  } else if(type==='gantry') {
   // Metres, unlike obstacle templates: posts beyond x=4.29 leave the lanes clear.
   for(const x of [-4.38,4.38]){box(.18,4.6,.20,x,2.3,0,0x41665a);box(.47,.10,.76,x,.05,0,0x33554d);box(.21,.34,.23,x,1.1,0,0xe6bd5b);}
   box(8.94,.15,.22,0,4.55,0,0x41665a);box(8.92,.04,.24,0,4.65,0,0xc5b27e);
  } else if(type==='gap') {
   box(.97,.025,.97,0,-.99,0,0x081e25);box(.025,1,1,-.486,-.49,0,0x3a5a55);box(.025,1,1,.486,-.49,0,0x304a48);
   box(1,1,.025,0,-.49,-.486,0x49675b);box(1,1,.025,0,-.49,.486,0x273f40);for(let j=0;j<4;j++)box(.94,.014,.008,0,-.18-j*.2,-.468,0x2a4544);
   box(.045,.04,1,-.477,.028,0,0xd4c38a);box(.045,.04,1,.477,.028,0,0xd4c38a);box(1,.035,.045,0,.025,-.477,0xf4c74f);box(1,.035,.045,0,.025,.477,0xf4c74f);
   for(let i=0;i<7;i++){box(.065,.009,.045,-.42+i*.14,.045,-.477,0x244a45);box(.065,.009,.045,-.42+i*.14,.045,.477,0x244a45);}
  } else if(type==='cones'||type==='cone') {
   for(const x of [-.29,.29]){round(.39,.07,.72,.025,x,.035,0,0x263e3d);cyl(.035,.18,.93,x,.535,0,0xf68739);cyl(.075,.11,.14,x,.50,0,0xffedcb);}
  } else {
   round(.96,.52,.30,.025,0,.64,0,0xf6bb47);box(.98,.06,.34,0,.93,0,0xffd56a);box(.98,.06,.34,0,.35,0,0xfbd66b);
   for(const x of [-.36,.36]){box(.08,.6,.10,x,.30,0,0x3e5b53);box(.25,.06,.9,x,.035,0,0x263f39);}
   for(let j=0;j<6;j++)add(new THREE.BoxGeometry(.09,.45,.012),-.36+j*.144,.65,.16,0x254b43,0,0,-.4);
  }
  const group=new THREE.Group(),mesh=bake(parts,paint);group.add(mesh);if(windows.length)group.add(bake(windows,glass));
  if(type==='gap') {
   const g=new THREE.PlaneGeometry(.94,.94);g.rotateX(-Math.PI/2);geometries.add(g);
   const m=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:true,side:THREE.DoubleSide,stencilWrite:true,stencilRef:1,stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp});materials.add(m);
   const mask=new THREE.Mesh(g,m);mask.position.y=.008;mask.renderOrder=-20;group.add(mask);mesh.renderOrder=2;mesh.castShadow=false;
  }group.name='Eko original '+type;return group;
 }
 function create(h) {
  const type=h.type||'barrier';if(!templates.has(type))templates.set(type,make(type));
  const root=templates.get(type).clone(true);if(type!=='gantry')root.scale.set(h.width||1.8,h.height||.85,h.length||.7);
  root.position.y=h.y||0;root.userData.type=type;root.userData.fade=1;
  // Only a fully passed bus fades for camera clearance. Upcoming traffic stays opaque.
  if(type==='bus'||type==='danfo')root.traverse(m=>{if(m.isMesh){m.material=m.material.clone();materials.add(m.material);m.userData.instanceMaterial=true;}});
  instances.add(root);return root;
 }
 function setPassedFade(root,alpha) {
  alpha=THREE.MathUtils.clamp(alpha,0,1);if(root.userData.fade===alpha)return;root.userData.fade=alpha;root.visible=alpha>.005;
  root.traverse(m=>{if(!m.userData.instanceMaterial)return;const transparent=alpha<.999;if(m.material.transparent!==transparent){m.material.transparent=transparent;m.material.needsUpdate=true;}m.material.opacity=alpha;m.material.depthWrite=!transparent;m.castShadow=alpha>.85;});
 }
 function release(root){if(!instances.delete(root))return;root.traverse(m=>{if(m.userData.instanceMaterial){materials.delete(m.material);m.material.dispose();}});}
 return {create,setPassedFade,release,invalidateMaterials(){for(const m of materials)m.needsUpdate=true;},dispose(){for(const r of [...instances])release(r);for(const g of geometries)g.dispose();for(const m of materials)m.dispose();templates.clear();},metrics(){return {originalTemplates:templates.size,geometryCount:geometries.size,materials:materials.size,liveInstances:instances.size}}};
}
