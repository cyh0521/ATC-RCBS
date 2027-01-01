const fs=require('fs'),assert=require('node:assert/strict'),{Vector3,Ray,Box3}=require('../../vendor/three.min.js');
const src=['js/fleet-variants.js',process.argv.includes('--game')?'js/airport-geometry-runtime.js':'viewer/assets/geometry-core.js','js/aircraft/b737-800/b737-800.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n');
function build(code){
 return new Function('buildSite','module',code+`
 const f={...fleetCatalog.find(v=>v.model==='B737-800'),variant:'standard'};
 aircraft(f);return {f,gearTransformPoint,gearBracePoints,landingGearTube};`)(()=>{});
}
const before=build(src.replace(/\/\/ Carry the round openings[^]*?(?=\/\/ Forward leaves)/,'').replace('if(x>-.83&&x<1.16&&Math.cos(a)<0)','if(false)'));
const {f,gearTransformPoint,gearBracePoints,landingGearTube}=build(src);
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
const skin=f=>f.cleanMesh.filter(p=>p.texKey?.endsWith('|b738'));
const key=p=>JSON.stringify(p.vertices);
const old=new Set(skin(before.f).map(key));
const changed=skin(f).filter(p=>!old.has(key(p)));
assert(changed.length);
const width=f=>Math.max(...skin(f).flatMap(p=>p.vertices.filter(v=>v[1]<.39).map(v=>Math.abs(v[2]))));
console.log('half width',width(before.f),width(f),'changed',changed.length);
assert(width(f)<width(before.f)*.92);
const fixed=changed.filter(p=>p.vertices.some(v=>Math.abs(v[0])<.16)).flatMap(p=>triangles(p.vertices.map(vec)));
let hits={};
for(const g of f.gears.filter(g=>g.side)){
 const ref=before.f.gears.find(v=>v.side===g.side);
 for(const k of ['bay','mesh','braces','pivot','retractAngle','axis','stowLift','stowShiftX','stowShiftZ'])assert.deepEqual(g[k],ref[k],k);
 console.log(g.side,g.braces.length,'braces');
 for(let i=0;i<=100;i++){
  const t=i/100;
  for(const b of g.braces){
   const [a,k,c]=gearBracePoints(g,b,t);
   for(const poly of [...landingGearTube(a,k,b.radius),...landingGearTube(k,c,b.radius)])
    for(const tri of triangles(poly.vertices.map(vec)))for(const other of fixed)
     if(tri.box.intersectsBox(other.box)&&(crosses(tri.points,other.points)||crosses(other.points,tri.points)))hits.brace??=i;
  }
  for(const p of g.mesh){
   const v=p.vertices.map(v=>vec(gearTransformPoint(g,v,t)));
   if(v.every(v=>v.y<.25))continue;
   for(const a of triangles(v))for(const b of fixed)if(a.box.intersectsBox(b.box)&&(crosses(a.points,b.points)||crosses(b.points,a.points))){
    hits[p.gearPart]??=[i,b.points[0].toArray(),a.points.map(v=>v.toArray())];
   }
  }
 }
}
console.log(JSON.stringify(hits));assert.deepEqual(hits,{});
