const fs=require('fs'),assert=require('node:assert/strict'),{Vector3,Ray,Box3}=require('../../vendor/three.min.js');
const src=['js/fleet-variants.js','viewer/assets/geometry-core.js','js/aircraft/md-82/md-82.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n');
const f=new Function('buildSite',src+`
const test={...fleetCatalog.find(f=>f.model==='MD-82'),variant:'standard'};
aircraft(test);return test;`)(()=>{});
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

assert.equal(f.surfaces.length,27);
const flaps=f.surfaces.filter(s=>s.type==='flap');
assert.equal(flaps.flatMap(s=>s.trackJoints).length,8);
const problems={};
for(const s of flaps){
 const fixed=f.cleanMesh.filter(p=>p.side===s.side&&p.track);
 const skin=s.mesh.filter(p=>!p.track).flatMap(p=>triangles(p.vertices.map(vec)));
 const bounds=new Box3();for(const t of skin)bounds.union(t.box);
 function check(vertices,id){
  if(!bounds.intersectsBox(new Box3().setFromPoints(vertices)))return;
  for(const a of triangles(vertices))for(const b of skin){
   if(a.box.intersectsBox(b.box)&&(crosses(a.points,b.points)||crosses(b.points,a.points))){
    problems[id]=(problems[id]||0)+1;
    if(problems[id]===1)console.log(id,hit.toArray());
    return;
   }
  }
 }
 const pivot=vec(s.pivot),axis=vec(s.hingeAxis);
 for(let step=0;step<=62;step++){
  const angle=step/100;
  const old=vec(s.fowlerTravel).multiplyScalar(Math.min(1,angle/.6)).add(pivot);
  const local=p=>vec(p).sub(old).applyAxisAngle(axis,-angle).add(pivot);
  for(const poly of fixed)check(poly.vertices.map(local),'fixed '+poly.track);
  for(const other of flaps.filter(t=>t.side===s.side)){
   const center=vec(other.pivot),dir=vec(other.hingeAxis);
   const relative=p=>other===s?vec(p):vec(p).sub(center).applyAxisAngle(dir,angle).add(center).sub(pivot).applyAxisAngle(axis,-angle).add(pivot);
   if(!step||other!==s)for(const poly of other.mesh)if(poly.track)check(poly.vertices.map(relative),'aft '+poly.track);
   for(const joint of other.trackJoints){
    const a=joint.fixed.map(local),b=joint.moving.map(relative);
    for(let i=0;i<a.length;i++){
     const j=(i+1)%a.length;
     check([a[i],a[j],b[j],b[i]],'sleeve '+joint.name);
    }
   }
  }
 }
}
console.log('63 positions, 8 fairings. Intersections:',problems);
assert.deepEqual(problems,{});
