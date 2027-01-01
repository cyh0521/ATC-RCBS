const fs=require('fs'),assert=require('node:assert/strict'),{Vector3,Ray,Box3}=require('../../vendor/three.min.js');
const src=['js/fleet-variants.js',process.argv.includes('--game')?'js/airport-geometry-runtime.js':'viewer/assets/geometry-core.js','js/aircraft/a321-200/a321-200.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n');
for(const variant of ["standard","winglet"]){
const f=new Function('buildSite',src+`
const test={...fleetCatalog.find(f=>f.model==='A321-200'),variant:'${variant}'};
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

assert.equal(f.surfaces.length,29);
const flaps=f.surfaces.filter(s=>s.type==='flap');
for(const s of f.surfaces){
 const axis=vec(s.hingeAxis),pivot=vec(s.pivot);
 assert(Math.abs(axis.length()-1)<1e-7);
 for(const p of s.hingeEnds){const v=vec(p).sub(pivot);assert(v.clone().applyAxisAngle(axis,.6).distanceTo(v)<1e-6)}
 if(s.a321)continue;
 const v=new Vector3(-.1,0,0).applyAxisAngle(axis,s.type==='aileron'?-.2*s.side:.3);
 assert(s.type==='rudder'?v.z>0:s.type==='aileron'?v.y*s.side>0:v.y<0);
}
for(const s of flaps){
 s.trackJoints=s.trackJoint?[s.trackJoint]:[];
 assert(s.fowlerTravel&&s.trackJoint);
 for(const p of s.mesh)if(p.airframePart==='a321Track')p.track=Math.abs(p.vertices[0][2]).toFixed(1);
}
for(const p of f.cleanMesh)if(p.airframePart==='a321Track'){p.track=Math.abs(p.vertices[0][2]).toFixed(1);p.side=Math.sign(p.vertices[0][2])}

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
 for(let step=0;step<=124;step++){
  const angle=step/200;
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
     check([a[i],a[j],b[j],b[i]],'sleeve '+Math.abs(joint.fixed[0][2]).toFixed(1));
    }
   }
  }
 }
}
assert.deepEqual(problems,{});console.log(variant,'125 angles passed');
}