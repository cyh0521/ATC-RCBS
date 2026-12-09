const projectRoot=require('node:path').resolve(__dirname,'..');
// Offline reference measurements only. No GLB geometry is loaded by the game.
const fs = require('node:fs');
const b = fs.readFileSync(projectRoot+'/glb/B737-800.glb');
const g = JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
const bin = 28+b.readUInt32LE(12), scale=5.48/38.916;
function accessor(i){
 const a=g.accessors[i],v=g.bufferViews[a.bufferView],n={VEC3:3,SCALAR:1}[a.type];
 const size={5126:4,5125:4,5123:2}[a.componentType],read={5126:'readFloatLE',5125:'readUInt32LE',5123:'readUInt16LE'}[a.componentType];
 return Array.from({length:a.count},(_,j)=>Array.from({length:n},(_,k)=>b[read](bin+(v.byteOffset||0)+(a.byteOffset||0)+j*(v.byteStride||size*n)+k*size)));
}
const meshes=g.meshes.map(m=>m.primitives.map(p=>({pts:accessor(p.attributes.POSITION).map(([z,x,y])=>[(x+.525)*scale,(y+1.622)*scale,(z-.0145)*scale]),idx:accessor(p.indices).flat()})));
function slice(axis,value,ids){
 const out=[];
 for(const id of ids)for(const {pts,idx} of meshes[id])for(let i=0;i<idx.length;i+=3){
  const tri=idx.slice(i,i+3).map(j=>pts[j]);
  for(let j=0;j<3;j++){
   const a=tri[j],b=tri[(j+1)%3];
   if((a[axis]<=value&&b[axis]>value)||(b[axis]<=value&&a[axis]>value)){
    const t=(value-a[axis])/(b[axis]-a[axis]);out.push(a.map((v,k)=>v+(b[k]-v)*t));
   }
  }
 }
 return out;
}
if(require.main===module){
 for(const u of [-.495,-.48,-.46,-.43,-.40,-.36,-.32,-.28,-.24,-.20,-.16,0,.32,.35,.37,.39,.41,.43,.45,.47,.48,.49,.495,.499]){
  const p=slice(0,u*5.48,[8]).filter(p=>Math.abs(p[2])<.285&&p[1]>.20&&p[1]<.85);
  console.log('body',u,p.length, ...[1,2].map(k=>[Math.min(...p.map(v=>v[k])),Math.max(...p.map(v=>v[k]))].map(v=>+v.toFixed(4))));
 }
 for(const z of [.30,.50,.788,1,1.4,1.8,2.2,2.4,2.5,2.57,2.60]){
  const p=slice(2,z,[8,9,10]).filter(p=>p[0]>-1.3&&p[0]<1.3&&p[1]>.22&&p[1]<1);
  console.log('wing',z,...[0,1].map(k=>[Math.min(...p.map(v=>v[k])),Math.max(...p.map(v=>v[k]))].map(v=>+v.toFixed(4))));
 }
}
module.exports={slice,meshes,scale};
