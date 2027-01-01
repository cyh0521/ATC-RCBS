const fs=require('fs'),assert=require('node:assert/strict'),{Vector3,Ray,Box3}=require('../../vendor/three.min.js');
const src=['js/fleet-variants.js',process.argv.includes('--game')?'js/airport-geometry-runtime.js':'viewer/assets/geometry-core.js','js/aircraft/atr72-600/atr72-600.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n');
for(const variant of ["standard"]){
const f=new Function('buildSite','module',src+`
const test={...fleetCatalog.find(f=>f.model==='ATR 72-600'),variant:'${variant}'};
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

assert.equal(f.surfaces.length,11);
const flaps=f.surfaces.filter(s=>s.type==='flap');
for(const s of f.surfaces){
 const axis=vec(s.hingeAxis),pivot=vec(s.pivot);
 assert(Math.abs(axis.length()-1)<1e-5);
 if(s.type==='spoiler'){
  const source=fs.readFileSync('js/airport-lighting.js','utf8');
  const expr=source.match(/const angle = (s\.type === 'spoiler'[^;]+);/)[1];
  const angle=new Function('s','st','return '+expr);
  const edge=s.mesh.flatMap(p=>p.vertices).reduce((a,b)=>a[0]<b[0]?a:b);
  for(const [degrees,expected] of [[0,0],[2.49,0],[2.5,0],[2.51,57/1150],[8.25,28.5],[14,57],[22,57],[8.25,28.5],[0,0],[-14,0],[0,0]]){
   const a=angle(s,{aileron:degrees*s.side*Math.PI/180});
   assert(Math.abs(a*180/Math.PI+expected)<1e-9);
   const rise=vec(edge).sub(pivot).applyAxisAngle(axis,a).add(pivot).y-edge[1];
   assert(expected ? rise>0 : Math.abs(rise)<1e-9);
  }
  continue;
 }
 const v=new Vector3(-.1,0,0).applyAxisAngle(axis,s.type==='aileron'?-.2*s.side:.3);
 assert(s.type==='rudder'?v.z>0:s.type==='aileron'?v.y*s.side>0:v.y<0);
}
for(const s of flaps){
 assert.equal(s.mesh.filter(p=>p.airframePart==="flapTrack").length,344);
 for(const p of s.mesh)if(p.airframePart==='flapTrack')p.track=Math.abs(p.vertices[0][2]).toFixed(1);
}
for(const p of f.cleanMesh)if(p.airframePart==='flapTrack'){p.track=Math.abs(p.vertices[0][2]).toFixed(1);p.side=Math.sign(p.vertices[0][2])}

const problems={};
for(const s of flaps){
 const fixed=f.cleanMesh.filter(p=>p.side===s.side&&p.track);
 const skin=s.mesh.filter(p=>!p.track).flatMap(p=>triangles(p.vertices.map(vec)));
 const covers=s.mesh.filter(p=>p.track).flatMap(p=>triangles(p.vertices.map(vec)));
 const bounds=new Box3();for(const t of skin)bounds.union(t.box);
 function check(vertices,id){
  if(!bounds.intersectsBox(new Box3().setFromPoints(vertices)))return;
  for(const a of triangles(vertices))for(const b of skin){
   if(a.box.intersectsBox(b.box)&&(crosses(a.points,b.points)||crosses(b.points,a.points))){
    problems[id]=(problems[id]||0)+1;
    
    return;
   }
  }
 }
 const pivot=vec(s.pivot),axis=vec(s.hingeAxis);
 for(let step=0;step<=240;step++){
  const angle=step*f.maxFlapAngle/240;
  const old=pivot;
  const local=p=>vec(p).sub(old).applyAxisAngle(axis,-angle).add(pivot);
  for(const poly of fixed){
   const v=poly.vertices.map(local);
   check(v,'fixed '+poly.track);
   for(const a of triangles(v))for(const b of covers)if(a.box.intersectsBox(b.box)&&(crosses(a.points,b.points)||crosses(b.points,a.points))){
    const id='joint '+poly.track;problems[id]=(problems[id]||0)+1;
   }
  }
  for(const other of flaps.filter(t=>t.side===s.side)){
   const center=vec(other.pivot),dir=vec(other.hingeAxis);
   const relative=p=>other===s?vec(p):vec(p).sub(center).applyAxisAngle(dir,angle).add(center).sub(pivot).applyAxisAngle(axis,-angle).add(pivot);
   if(!step||other!==s)for(const poly of other.mesh)if(poly.track)check(poly.vertices.map(relative),'aft '+poly.track);
  }
 }
}
console.log('11 axes, 241 flap positions',problems);assert.deepEqual(problems,{});
}
