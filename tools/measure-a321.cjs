const projectRoot=require('node:path').resolve(__dirname,'..');
// Offline reference measurements only. No GLB geometry is loaded by the game.
const fs = require('node:fs');
const b = fs.readFileSync(projectRoot+'/glb/A321-200.glb');
const g = JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
const bin = 28+b.readUInt32LE(12), scale=6.18/757.2308;
function accessor(i){
 const a=g.accessors[i],v=g.bufferViews[a.bufferView],n={VEC3:3,SCALAR:1}[a.type];
 const size={5126:4,5125:4,5123:2}[a.componentType],read={5126:'readFloatLE',5125:'readUInt32LE',5123:'readUInt16LE'}[a.componentType];
 return Array.from({length:a.count},(_,j)=>Array.from({length:n},(_,k)=>b[read](bin+(v.byteOffset||0)+(a.byteOffset||0)+j*(v.byteStride||size*n)+k*size)));
}
const meshes=g.meshes.map(m=>m.primitives.map(p=>({pts:accessor(p.attributes.POSITION).map(([z,x,y])=>[(x+170.0646)*scale,(y+100.921)*scale,(z+7.544)*scale]),idx:accessor(p.indices).flat()})));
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
 for(const u of [-.495,-.48,-.46,-.43,-.4,-.36,-.32,-.28,-.24,-.2,0,.2,.3,.35,.38,.4,.42,.44,.46,.48,.49,.499]){
 const p=slice(0,u*6.18,meshes.map((_,i)=>i)).filter(p=>Math.abs(p[2])<.305&&p[1]>.23&&p[1]<.97);
 console.log('body',u,...[1,2].map(k=>[Math.min(...p.map(v=>v[k])),Math.max(...p.map(v=>v[k]))].map(v=>+v.toFixed(4))));
 }
 for(const z of [.30,.5,.8,1,1.3,1.6,1.9,2.2,2.45,2.55]){
 const p=slice(2,z,[11,12,14,21,25,26,27,28]).filter(p=>p[0]>-1.4&&p[0]<1.4&&p[1]>.25&&p[1]<.95);
 console.log('wing',z,...[0,1].map(k=>[Math.min(...p.map(v=>v[k])),Math.max(...p.map(v=>v[k]))].map(v=>+v.toFixed(4))));
 }
}
module.exports={slice,meshes,scale};
