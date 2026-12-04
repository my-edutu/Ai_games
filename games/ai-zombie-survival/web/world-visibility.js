// Conservative world-chunk visibility. A rejected sphere is wholly outside the view.
export function frustumPlanes(matrix){
 if(!matrix||matrix.length!==16)return null;
 const planes=[];for(const [axis,sign] of [[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]){
   const p=[matrix[3]+sign*matrix[axis],matrix[7]+sign*matrix[axis+4],matrix[11]+sign*matrix[axis+8],matrix[15]+sign*matrix[axis+12]];
   const length=Math.hypot(p[0],p[1],p[2]);if(length<1e-8)return null;planes.push(p.map(v=>v/length));
 }return planes;
}
export function visibleWorldChunk(bounds,planes){
 if(!bounds||!planes)return true;
 const {x,y,z,radius}=bounds;
 if(![x,y,z,radius].every(Number.isFinite)||radius<0)return true;
 return planes.every(p=>p[0]*x+p[1]*y+p[2]*z+p[3]>=-radius);
}
export function completeWorldChunks(chunks,total){
 const result=[];let cursor=0;
 for(const chunk of [...chunks].sort((a,b)=>a.start-b.start)){
   if(chunk.start>cursor)result.push({start:cursor,count:chunk.start-cursor,bounds:null});
   if(chunk.count>0)result.push(chunk);cursor=chunk.start+chunk.count;
 }
 if(cursor<total)result.push({start:cursor,count:total-cursor,bounds:null});
 return result;
}
