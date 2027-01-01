const fs=require('fs'),assert=require('node:assert/strict'),{Vector3,Ray,Box3}=require('../../vendor/three.min.js');
const src=['js/fleet-variants.js','viewer/assets/geometry-core.js','js/aircraft/md-82/md-82.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n');
const f=new Function('buildSite','module',src+`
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


const THREE=require('../../vendor/three.min.js');
const renderer=fs.readFileSync('js/airport-lighting.js','utf8');
const setup=renderer.slice(renderer.indexOf('     if(s.rootTrim){'),renderer.indexOf('     const obj=new THREE.Mesh(geo,sMat);'));
const install=new Function('THREE','s','geo','pivotGrp','const trims=[];'+setup+';return trims[0]');
for(const s of f.surfaces.filter(s=>s.rootTrim)){
 const root=f.cleanMesh.filter(p=>p.vertices.some(([x,y,z])=>x<-.20&&x>-.56&&s.side*z>.17&&s.side*z<=.28&&y<.39)).flatMap(p=>triangles(p.vertices.map(vec)));
 const polys=s.mesh.filter(p=>!p.track&&p.vertices.some(v=>Math.abs(v[2])<.281));
 const pos=new THREE.Float32BufferAttribute(polys.flatMap(p=>p.vertices.flatMap(v=>vec(v).sub(vec(s.pivot)).toArray())),3);
 const group=new THREE.Group();group.position.copy(vec(s.pivot));
 const update=install(THREE,s,{attributes:{position:pos}},group);
 for(let i=0;i<=124;i++){
  const a=Math.min(i,124-i)*.01;
  group.quaternion.setFromAxisAngle(vec(s.hingeAxis),a);
  group.position.copy(vec(s.pivot)).addScaledVector(vec(s.fowlerTravel),Math.min(1,a/.6));
  update(a);
  let n=0;
  for(const p of polys){
   const v=p.vertices.map(src=>{
    const q=new Vector3().fromBufferAttribute(pos,n++).applyQuaternion(group.quaternion).add(group.position);
    if(Math.abs(src[2])<.281)assert(Math.abs(q.z*s.side-.2812)<1e-6);
    return q;
   });
   for(const t of triangles(v))for(const b of root)if(t.box.intersectsBox(b.box)&&(crosses(t.points,b.points)||crosses(b.points,t.points)))throw Error('root contact '+a+' '+hit.toArray());
  }
 }
 console.log(s.side,'125 poses OK');
}
