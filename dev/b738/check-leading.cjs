const fs=require('fs'),assert=require('node:assert/strict'),{Vector3,Ray,Box3}=require('../../vendor/three.min.js');
const read=p=>fs.readFileSync(p,'utf8');
const angle=new Function(read('js/airport-lighting.js').split('// Three.js WebGL')[0]+';return b738DeviceAngle')();
let mod=read('js/aircraft/b737-800/b737-800.js');

const f=new Function('buildSite','module',[read('js/fleet-variants.js'),read('viewer/assets/geometry-core.js'),mod,`
const test={...fleetCatalog.find(v=>v.model==='B737-800'),variant:'standard'};
aircraft(test);return test;`].join('\n'))(()=>{});
const vec=p=>new Vector3(...p);
const ray=new Ray(),hit=new Vector3();
function crosses(a,b){
 for(let i=0;i<3;i++){
  ray.origin.copy(a[i]);ray.direction.subVectors(a[(i+1)%3],a[i]);
  const len=ray.direction.length();if(len<1e-9)continue;
  ray.direction.normalize();
  if(ray.intersectTriangle(...b,false,hit)){
   const dist=hit.distanceTo(ray.origin);
   if(dist>1e-8&&dist<len-1e-8)return true;
  }
 }
 return false;
}
function triangles(v){
 const out=[];
 for(let i=2;i<v.length;i++){
  const points=[v[0],v[i-1],v[i]];
  out.push({points,box:new Box3().setFromPoints(points)});
 }
 return out;
}
let maxGap=0;const errors={},N=Number(process.argv[2])||60;
for(const side of [1,-1]){
 const fixed=f.cleanMesh.flatMap(p=>p.vertices.some(([x,y,z])=>side*z>.28&&side*z<2.4&&y>.28&&x>-.65)?triangles(p.vertices.map(vec)).map(t=>({...t,name:p.airframePart||p.color})):[]);
 const devices=f.surfaces.filter(s=>s.side===side&&s.trackJoints&&s.type!=='flap');
 assert.equal(devices.length,6);
 for(let i=0;i<=2*N;i++){
  const flap=(i<=N?i/N:5+5*(i-N)/N)*Math.PI/180;
  const panels=[];
  for(const s of devices){
   const origin=vec(s.pivot),axis=vec(s.hingeAxis),group={position:origin.clone()};
   let fold=0;const a=angle({...s,group,fold:v=>fold=v},{flap}),move=p=>vec(p).sub(origin).applyAxisAngle(axis,a).add(group.position);
   const name=s.type+Math.abs(origin.z).toFixed(2);
   const body=s.mesh.flatMap(p=>triangles(p.vertices.map(move)));
   if(s.type==='krueger'){
    const {pivot,axis,mesh}=s.bullnose;
    const tip=p=>move(vec(p).sub(vec(pivot)).applyAxisAngle(vec(axis),fold).add(vec(pivot)).toArray());
    body.push(...mesh.flatMap(p=>triangles(p.vertices.map(tip))));
   }
   const rails=s.trackJoints.flatMap(({fixed,moving})=>fixed.flatMap((p,j)=>{
    const k=(j+1)%4;
    if(s.type==='slat'){
     const gap=vec(p).distanceTo(move(moving[j]))/s.chord;
     maxGap=Math.max(maxGap,gap);
     assert(gap<.055);
    }
    return triangles([vec(p),vec(fixed[k]),move(moving[k]),move(moving[j])]);
   }));
   const all=body.concat(rails),box=new Box3();
   for(const t of all)box.union(t.box);
   const bins=new Map();
   const bin=z=>Math.floor(z*100);
   for(const t of fixed.concat(panels))if(box.intersectsBox(t.box)){
    for(let k=bin(t.box.min.z);k<=bin(t.box.max.z);k++){
     if(!bins.has(k))bins.set(k,[]);
     bins.get(k).push(t);
    }
   }
   for(const t of all)for(let k=bin(t.box.min.z);k<=bin(t.box.max.z);k++)for(const b of bins.get(k)||[])if(t.box.intersectsBox(b.box)&&(crosses(t.points,b.points)||crosses(b.points,t.points))){
    const key=name+(rails.includes(t)?'rail':'')+' vs '+b.name;
    const e=errors[key]??=[i,i,t.points[0].toArray().map(x=>+x.toFixed(4))];e[1]=i;
   }
   for(const t of all)panels.push({...t,name});
  }
 }

}
console.log(JSON.stringify({positions:2*N+1,maxGap,errors}));assert(!Object.keys(errors).length);
