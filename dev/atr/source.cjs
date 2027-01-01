const fs = require('node:fs');
const path = require('node:path');
const THREE = require('../../vendor/three.min.js');
const file = path.resolve(__dirname, '../../_Data/model/ATR 72-600/source/ATR 72-600.glb');
const bytes = fs.readFileSync(file);
const end = 20 + bytes.readUInt32LE(12);
const gltf = JSON.parse(bytes.subarray(20,end));
function accessor(id) {
 const a = gltf.accessors[id], view = gltf.bufferViews[a.bufferView];
 const start = end+8+(view.byteOffset||0)+(a.byteOffset||0);
 const type = {5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
 const size = {SCALAR:1,VEC3:3}[a.type];
 return Array.from({length:a.count},(_,i)=>{
  const offset = start+i*(view.byteStride||size*type.BYTES_PER_ELEMENT);
  const value = new type(bytes.buffer,bytes.byteOffset+offset,size);
  return size===1 ? value[0] : Array.from(value);
 });
}
const parts = {};
function visit(index,parent) {
 const node=gltf.nodes[index];
 const local=node.matrix ? new THREE.Matrix4().fromArray(node.matrix) : new THREE.Matrix4().compose(
  new THREE.Vector3(...(node.translation||[0,0,0])),new THREE.Quaternion(...(node.rotation||[0,0,0,1])).normalize(),
  new THREE.Vector3(...(node.scale||[1,1,1])));
 const world=parent.clone().multiply(local);
 const transform=p=>new THREE.Vector3(...p).applyMatrix4(world).toArray();
 const part=parts[node.name]={origin:transform([0,0,0]),world,faces:[]};
 for(const primitive of gltf.meshes[node.mesh].primitives){
  const points=accessor(primitive.attributes.POSITION).map(transform);
  const idx=accessor(primitive.indices);
  const useNormals=['fuselage','cargoDoor','airstair','rightWingflex','rightAileron','rightFlap','rightSpoiler','trimAR','horiStab','elevator','trimER','rightEngine','rightCone','rightProp'].includes(node.name)||
   (['vertStab','rudder','trimR'].includes(node.name)&&gltf.materials[primitive.material].name==='livery');
  const matrix=useNormals&&new THREE.Matrix3().getNormalMatrix(world);
  const normals=useNormals&&accessor(primitive.attributes.NORMAL).map(n=>new THREE.Vector3(...n).applyMatrix3(matrix).normalize().toArray());
  for(let i=0;i<idx.length;i+=3){
   const ids=idx.slice(i,i+3);
   const face={material:gltf.materials[primitive.material].name,v:ids.map(j=>points[j])};
   if(normals)face.normals=ids.map(j=>normals[j]);
   part.faces.push(face);
  }
 }
 for(const child of node.children||[])visit(child,world);
}
for(const node of gltf.scenes[gltf.scene||0].nodes)visit(node,new THREE.Matrix4());
function bounds(faces){
 const points=faces.flatMap(f=>f.v);
 return [0,1,2].map(k=>[Math.min(...points.map(p=>p[k])),Math.max(...points.map(p=>p[k]))]);
}
const [aft,nose]=bounds(parts.fuselage.faces)[0];
const scale=3.77/(nose-aft);
const ground=bounds(parts.leftWheel.faces)[1][0];
function register([x,y,z]){return [(x-(nose+aft)/2)*scale,(y-ground)*scale,z*scale];}
for(const p of Object.values(parts)){
 p.origin=register(p.origin);
 for(const f of p.faces)f.v=f.v.map(register);
}
module.exports={parts,bounds};
function islands(faces){
 const adjacent=new Map(), seen=new Set(),out=[];
 const key=p=>p.map(v=>Math.round(v*1e5)).join(',');
 for(const f of faces)for(const p of f.v){
  const k=key(p);
  if(!adjacent.has(k))adjacent.set(k,[]);
  adjacent.get(k).push(f);
 }
 for(const start of faces){
  if(seen.has(start))continue;
  const group=[start];seen.add(start);
  for(const f of group)for(const p of f.v)for(const next of adjacent.get(key(p))){
   if(!seen.has(next)){seen.add(next);group.push(next);}
  }
  out.push(group);
 }
 return out.sort((a,b)=>b.length-a.length);
}
module.exports.islands=islands;
function slice(faces,axis,q){
 const segments=[];
 for(const {v} of faces){
  const points=[];
  for(let i=0;i<3;i++){
   const a=v[i],b=v[(i+1)%3];
   if((a[axis]<q)===(b[axis]<q))continue;
   const t=(q-a[axis])/(b[axis]-a[axis]);
   points.push(a.map((x,k)=>x+t*(b[k]-x)));
  }
  if(points.length===2)segments.push(points);
 }
 return segments;
}
function chains(segments){
 const paths=[];
 const same=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<.000002);
 while(segments.length){
  const line=segments.pop();
  for(let step=0;step<2;step++){
   line.reverse();
   for(;;){
    const i=segments.findIndex(pair=>pair.some(p=>same(p,line.at(-1))));
    if(i<0)break;
    const [a,b]=segments.splice(i,1)[0];
    line.push(same(a,line.at(-1))?b:a);
   }
  }
  paths.push(line);
 }
 return paths.sort((a,b)=>b.length-a.length);
}
module.exports.slice=slice;
module.exports.chains=chains;
