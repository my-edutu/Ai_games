import * as THREE from './vendor/three.module.js';

// Source meshes are intentionally hidden after batching. Their parent joints
// retain the original visibility contract (held props, threat cues and armor).
export function visibleRigPart(part,root) {
  if(part.userData.batchOriginallyVisible===false)return false;
  for(let parent=part.parent;parent&&parent!==root;parent=parent.parent)
    if(!parent.visible)return false;
  return root.visible;
}

/**
 * Preserve the original articulated model, materials and animation. Render its
 * rigid pieces through one dynamic mesh, grouped by material, instead of issuing a
 * draw call for every small joint. Every vertex remains attached to its exact
 * original rigid part; this is batching, not a replacement character or pose.
 */
export function batchArticulatedRig(model) {
  const root=model.group,sources=[];
  root.updateMatrixWorld(true);
  root.traverse(object=>{if(object.isMesh&&!Array.isArray(object.material))sources.push(object);});
  if(!sources.length)return model;
  const inverse=new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relative=new THREE.Matrix4(),normalMatrix=new THREE.Matrix3(),byMaterial=new Map(),pieces=[];
  for(let i=0;i<sources.length;i++){
    const source=sources[i];
    const g=source.geometry.index?source.geometry.toNonIndexed():source.geometry.clone();
    const key=source.material;
    if(!byMaterial.has(key))byMaterial.set(key,[]);
    byMaterial.get(key).push({g,source});
    source.userData.batchOriginallyVisible=source.visible;source.visible=false;
  }
  const vertexCount=[...byMaterial.values()].flat().reduce((sum,item)=>sum+item.g.attributes.position.count,0);
  const positions=new Float32Array(vertexCount*3),normals=new Float32Array(vertexCount*3),uvs=new Float32Array(vertexCount*2);
  const geometry=new THREE.BufferGeometry(),materials=[];let offset=0;
  for(const [material,items]of byMaterial){
    const start=offset;materials.push(material);
    for(const {g,source}of items){
      const count=g.attributes.position.count;
      positions.set(g.attributes.position.array,offset*3);
      if(g.attributes.normal)normals.set(g.attributes.normal.array,offset*3);
      if(g.attributes.uv)uvs.set(g.attributes.uv.array,offset*2);
      pieces.push({source,offset,count,positions:g.attributes.position.array.slice(),normals:g.attributes.normal?.array.slice()});
      offset+=count;g.dispose();
    }
    geometry.addGroup(start,offset-start,materials.length-1);
  }
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv',new THREE.BufferAttribute(uvs,2));
  geometry.computeBoundingSphere();
  const batched=new THREE.Mesh(geometry,materials);batched.name='Original articulated rig · material batches';batched.userData.rigBatch=true;
  batched.castShadow=true;batched.receiveShadow=true;batched.frustumCulled=false;root.add(batched);
  root.userData.physicalRigParts=sources;
  const originalUpdate=model.update.bind(model),originalDispose=model.dispose.bind(model);
  function synchronize(){
    root.updateMatrixWorld(true);inverse.copy(root.matrixWorld).invert();
    for(const piece of pieces){
      if(!visibleRigPart(piece.source,root)){
        positions.fill(0,piece.offset*3,(piece.offset+piece.count)*3);
        continue;
      }
      relative.multiplyMatrices(inverse,piece.source.matrixWorld);normalMatrix.getNormalMatrix(relative);
      const m=relative.elements,n=normalMatrix.elements,p=piece.positions,q=piece.normals;
      for(let i=0;i<piece.count;i++){
        const from=i*3,to=(piece.offset+i)*3,x=p[from],y=p[from+1],z=p[from+2];
        positions[to]=m[0]*x+m[4]*y+m[8]*z+m[12];
        positions[to+1]=m[1]*x+m[5]*y+m[9]*z+m[13];
        positions[to+2]=m[2]*x+m[6]*y+m[10]*z+m[14];
        if(q){const nx=q[from],ny=q[from+1],nz=q[from+2];
          normals[to]=n[0]*nx+n[3]*ny+n[6]*nz;normals[to+1]=n[1]*nx+n[4]*ny+n[7]*nz;normals[to+2]=n[2]*nx+n[5]*ny+n[8]*nz;}
      }
    }
    geometry.attributes.position.needsUpdate=true;geometry.attributes.normal.needsUpdate=true;
  }
  synchronize();
  model.update=options=>{originalUpdate(options);synchronize();};
  model.dispose=()=>{root.remove(batched);delete root.userData.physicalRigParts;geometry.dispose();originalDispose();};
  model.batchStats={parts:sources.length,materialBatches:materials.length,vertices:vertexCount};
  return model;
}
