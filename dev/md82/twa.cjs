const fs=require('fs'),T=require('../../vendor/three.min.js'),b=fs.readFileSync('_Data/model/MD-82_TWA.glb'),n=b.readUInt32LE(12),j=JSON.parse(b.toString('utf8',20,20+n));
const parts=[],box=new T.Box3();
function acc(id){const a=j.accessors[id],v=j.bufferViews[a.bufferView],k=28+n+(v.byteOffset||0)+(a.byteOffset||0),s=a.componentType===5123?2:4;return Array.from({length:a.count},(_,i)=>a.type==='SCALAR'?b.readUIntLE(k+i*s,s):new T.Vector3(...[0,4,8].map(d=>b.readFloatLE(k+i*(v.byteStride||12)+d))))}
function visit(id,m){
 const o=j.nodes[id],t=new T.Matrix4();if(o.matrix)t.fromArray(o.matrix);else t.compose(new T.Vector3(...(o.translation||[])),new T.Quaternion(...(o.rotation||[])),new T.Vector3(...(o.scale||[1,1,1])));
 t.premultiply(m);
 if(o.mesh!=null)for(const p of j.meshes[o.mesh].primitives){
 let pts=acc(p.attributes.POSITION).map(v=>v.applyMatrix4(t)),bounds=new T.Box3().setFromPoints(pts);box.union(bounds);
 parts.push({name:o.name,pts,ix:acc(p.indices),bounds,id})}
 for(const child of o.children||[])visit(child,t)
}
visit(0,new T.Matrix4());

const scale=6.25/(box.max.z-box.min.z),mid=(box.min.x+box.max.x)/2;
for(let p of parts)p.pts=p.pts.map(v=>[3.125+(v.z-box.max.z)*scale,v.y*scale,(v.x-mid)*scale]);
function bounds(p){return [0,1,2].map(k=>[Math.min(...p.pts.map(v=>v[k])),Math.max(...p.pts.map(v=>v[k]))].map(x=>+x.toFixed(5)).join(':')).join(' ')}

function details(){
 const out={};
 for(const id of [10,264,268,819,822,825,831]){
  const part=parts.find(p=>p.id===id),keys=new Map(),points=[];
  const indices=part.ix.map(i=>{
   const point=part.pts[i],key=point.join(',');
   if(!keys.has(key)){keys.set(key,points.length);points.push(point)}
   return keys.get(key);
  });
  out[id]={points,indices};
 }
 return out;
}
module.exports={parts,details};

