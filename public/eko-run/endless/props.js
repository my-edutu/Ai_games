// Original Eko obstacle models. Model roots use the exact authoritative dimensions.
export function createStreetProps(THREE){
 const geometries=new Set(),materials=new Set(),templates=new Map();
 const paint=new THREE.MeshLambertMaterial({vertexColors:true});materials.add(paint);
 const color=new THREE.Color(),p=new THREE.Vector3(),n=new THREE.Vector3(),nm=new THREE.Matrix3();
 function bake(parts){const positions=[],normals=[],colors=[];for(const {geometry,matrix,tint} of parts){const g=geometry.index?geometry.toNonIndexed():geometry;const pos=g.attributes.position,nor=g.attributes.normal;nm.getNormalMatrix(matrix);color.set(tint);for(let i=0;i<pos.count;i++){p.fromBufferAttribute(pos,i).applyMatrix4(matrix);n.fromBufferAttribute(nor,i).applyMatrix3(nm).normalize();positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);colors.push(color.r,color.g,color.b);}g.dispose();if(g!==geometry)geometry.dispose();}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeBoundingSphere();geometries.add(g);return new THREE.Mesh(g,paint);}
 function make(type){const parts=[],o=new THREE.Object3D();const add=(g,x,y,z,tint,rx=0,ry=0,rz=0)=>{o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.scale.set(1,1,1);o.updateMatrix();parts.push({geometry:g,matrix:o.matrix.clone(),tint});};const box=(w,h,d,x,y,z,c,ry=0)=>add(new THREE.BoxGeometry(w,h,d),x,y,z,c,0,ry);const cyl=(r1,r2,h,x,y,z,c,rx=0,rz=0)=>add(new THREE.CylinderGeometry(r1,r2,h,12),x,y,z,c,rx,0,rz);
 if(type==='bus'||type==='danfo'){
  // unit width/height/depth; tire footprint and body contained by collider.
  box(.91,.48,.93,0,.48,0,0xe9ab31);box(.87,.29,.84,0,.835,-.015,0xf5c64e);box(.89,.025,.87,0,.99,-.015,0xffd66b);
  box(.89,.025,.85,0,.67,-.015,0x1c3c38);box(.89,.028,.92,0,.29,.01,0x263b35);
  for(const side of [-1,1]){box(.016,.22,.68,side*.443,.825,-.006,0x234d59);for(let j=0;j<4;j++)box(.028,.25,.018,side*.451,.826,-.30+j*.185,0xf8d06b);box(.018,.018,.73,side*.457,.70,-.01,0xead79b);box(.024,.12,.035,side*.485,.85,-.38,0x283e3c);box(.014,.30,.018,side*.462,.44,.18,0xba8534);for(const z of [-.32,.33]){cyl(.12,.12,.065,side*.455,.12,z,0x202f32,0,Math.PI/2);cyl(.055,.055,.07,side*.46,.12,z,0x909a90,0,Math.PI/2);}}
  box(.73,.22,.018,0,.82,.417,0x365a60);box(.026,.23,.022,0,.82,.43,0xdba43b);box(.73,.25,.02,0,.80,-.44,0x365a60);box(.88,.045,.04,0,.23,.48,0x293f3e);box(.42,.05,.025,0,.44,.479,0xe9e5bc);for(const x of [-.34,.34]){box(.09,.10,.025,x,.48,.474,0xca4835);box(.10,.07,.025,x,.45,-.471,0xffefd1);}box(.55,.025,.46,0,1.015,.03,0x70694b);for(let j=0;j<4;j++)box(.58,.015,.018,0,1.035,-.17+j*.13,0xe3ce8e);
 }else if(type==='canopy'||type==='slide'){
  // Only the horizontal beam is collidable; outside supports keep the opening truthful.
  box(1,.72,1,0,.47,0,0x247c70);box(1,.13,1,0,.065,.0,0xecc35a);for(let i=0;i<8;i++)box(.065,.72,1.01,-.45+i*.13,.47,0,i%2?0xffd36b:0x2c9280);box(1,.08,1,0,.96,0,0xf6df9a);
 }else if(type==='gap'){
  box(.97,.025,.97,0,-.99,0,0x081e25);box(.025,1,1,-.486,-.49,0,0x3a5a55);box(.025,1,1,.486,-.49,0,0x304a48);box(1,1,.025,0,-.49,-.486,0x49675b);box(1,1,.025,0,-.49,.486,0x273f40);for(let j=0;j<4;j++)box(.94,.014,.008,0,-.18-j*.2,-.468,0x2a4544);box(.045,.04,1,-.477,.028,0,0xd4c38a);box(.045,.04,1,.477,.028,0,0xd4c38a);box(1,.035,.045,0,.025,-.477,0xf4c74f);box(1,.035,.045,0,.025,.477,0xf4c74f);for(let i=0;i<7;i++){box(.065,.009,.045,-.42+i*.14,.045,-.477,0x244a45);box(.065,.009,.045,-.42+i*.14,.045,.477,0x244a45);}
 }else if(type==='cones'||type==='cone'){
  for(const x of [-.29,.29]){box(.39,.07,.72,x,.035,0,0x263e3d);cyl(.035,.18,.78,x,.46,0,0xf68739);cyl(.075,.11,.14,x,.50,0,0xffedcb);}
 }else{
  // Low construction barrier: chevron stripes and grounded feet clearly invite a jump.
  box(.96,.52,.30,0,.64,0,0xf6bb47);box(.98,.06,.34,0,.93,0,0xffd56a);box(.98,.06,.34,0,.35,0,0xfbd66b);for(const x of [-.36,.36]){box(.08,.6,.10,x,.30,0,0x3e5b53);box(.25,.06,.9,x,.035,0,0x263f39);}for(let j=0;j<6;j++){const g=new THREE.BoxGeometry(.09,.45,.012);add(g,-.36+j*.144,.65,.16,0x254b43,0,0,-.4);}
 }
 const group=new THREE.Group();const mesh=bake(parts);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);if(type==='gap'){const g=new THREE.PlaneGeometry(.94,.94);g.rotateX(-Math.PI/2);geometries.add(g);const maskMaterial=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:true,side:THREE.DoubleSide,stencilWrite:true,stencilRef:1,stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp});materials.add(maskMaterial);const mask=new THREE.Mesh(g,maskMaterial);mask.position.y=.008;mask.renderOrder=-20;group.add(mask);mesh.renderOrder=2;mesh.castShadow=false;}group.name='Eko original '+type;return group;}
 return {create(h){const type=h.type||'barrier';if(!templates.has(type))templates.set(type,make(type));const root=templates.get(type).clone(true);root.scale.set(h.width||1.8,h.height||.85,h.length||.7);root.position.y=h.y||0;root.userData.type=type;return root;},dispose(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();templates.clear();},metrics(){return {originalTemplates:templates.size,geometryCount:geometries.size,materials:materials.size}}};
}
