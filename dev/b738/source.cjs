const fs=require('fs'),vm=require('vm'),assert=require('assert');
const dir='js/aircraft/b737-800/';
const measurements=require('./measurements.json');
const names={'b738-v2-measurements':'B738_V2_MEASUREMENTS','b738-v2-wing-measurements':'B738_V2_WINGS','b738-v2-detail-measurements':'B738_V2_DETAILS'};
const read=name=>name==='b738'?'Object.assign(FleetModelData,'+JSON.stringify(measurements.b738)+');':'const '+names[name]+'='+JSON.stringify(measurements[name])+';';

const b=fs.readFileSync('_Data/model/B737-800.glb');
const end=20+b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,end));
assert.equal(b.toString('ascii',end+4,end+7),'BIN');
function values(id){
 const a=g.accessors[id],v=g.bufferViews[a.bufferView],vec=a.type==='VEC3';
 assert.equal(a.componentType,vec?5126:5125);
 return Array.from({length:a.count},(_,i)=>{
  const k=end+8+(v.byteOffset||0)+(a.byteOffset||0)+i*(v.byteStride||(vec?12:4));
  if(!vec)return b.readUInt32LE(k);
  const [x,y,z]=[0,4,8].map(d=>b.readFloatLE(k+d));
  return [(y+.525)/38.916,(z+1.622)*5.48/38.916,(x-.0145)*5.48/38.916];
 });
}
function mesh(name){
 const p=g.meshes.flatMap(m=>m.primitives).find(p=>g.materials[p.material].name===name);
 return [values(p.attributes.POSITION),values(p.indices)];
}
const [glass,indices]=mesh('glass'),[points,ix]=mesh('misc_a.1');
const data=vm.runInNewContext(read('b738-v2-measurements')+';B738_V2_MEASUREMENTS');
delete data.radialComparison;
data.sourceSHA256=require('crypto').createHash('sha256').update(b).digest('hex');
// Slice the exterior at the calibrated stations. At wing roots, doors and
// fittings reject intersections far from the previously fitted skin.
const triangles=[];
for(let i=0;i<ix.length;i+=3)triangles.push(ix.slice(i,i+3).map(j=>points[j]));
let hits=0;
for(const row of data.bodyRows){
 const [u,cy]=row,segments=[];
 for(const tri of triangles){
  if(tri.every(p=>p[0]<u)||tri.every(p=>p[0]>=u))continue;
  const cut=[];
  for(let i=0;i<3;i++){
   const a=tri[i],c=tri[(i+1)%3];
   if((a[0]<u)===(c[0]<u))continue;
   const t=(u-a[0])/(c[0]-a[0]);
   cut.push([a[1]+t*(c[1]-a[1])-cy,a[2]+t*(c[2]-a[2])]);
  }
  segments.push(cut);
 }
 for(let j=0;j<96;j++){
  const angle=j*Math.PI/48,y=Math.cos(angle),z=Math.sin(angle),prior=row[j+2];
  let best=.006,radius;
  for(const [[a,c],[d,e]] of segments){
   const l=a*z-c*y,h=d*z-e*y;
   if(l*h>0||l===h)continue;
   const t=l/(l-h),r=(a+t*(d-a))*y+(c+t*(e-c))*z;
   if(r>0&&Math.abs(r-prior)<best){best=Math.abs(r-prior);radius=r}
  }
  if(radius){row[j+2]=.35*radius+.65*prior;hits++}
 }
}
assert(hits>15000);

// Smooth radial noise across the seam and along nonuniform station spacing.
// Preserve end caps and use the original stations around the wing fairing.
for(let pass=0;pass<4;pass++){
 const rows=data.bodyRows;
 data.bodyRows=rows.map((r,i)=>{
  if(!i||i===rows.length-1||Math.abs(r[0])<.22)return r;
  const a=rows[i-1],b=rows[i+1],t=(r[0]-a[0])/(b[0]-a[0]);
  return r.map((v,k)=>{
   if(k<2)return v;
   const across=(r[2+(k+93)%96]+r[2+(k-1)%96])/2;
   const along=a[k]*(1-t)+b[k]*t;
   return +(.4*v+.32*across+.28*along).toFixed(7);
  });
 });
}
// Select the two halves of the aft nose shield by connected position.
const shield=[];
for(const p of g.meshes.flatMap(m=>m.primitives).filter(p=>p.material===7)){
 const v=values(p.attributes.POSITION).map(([u,y,z])=>[u*5.48,y,z]);
 const ids=values(p.indices),keys=v.map(a=>a.map(x=>x.toFixed(5)).join());
 const selected=new Set(keys.filter((k,i)=>v[i][0]>2.028&&v[i][0]<2.042&&v[i][1]<.082));
 const faces=[];
 for(let i=0;i<ids.length;i+=3)faces.push(ids.slice(i,i+3));
 let last;
 do{
  last=selected.size;
  for(const face of faces)if(face.some(i=>selected.has(keys[i])))face.forEach(i=>selected.add(keys[i]));
 }while(last!==selected.size);
 for(const face of faces)if(selected.has(keys[face[0]]))shield.push(face.map(i=>v[i]));
}
assert(shield.length>40&&shield.flat().every(([x,y,z])=>x<2.172&&y<.29&&Math.abs(z)<.061));
module.exports={shield,read,dir,data,glass,indices,hits};
