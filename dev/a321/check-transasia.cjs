const fs=require('fs'),assert=require('node:assert/strict'),{Vector3,Ray,Box3}=require('../../vendor/three.min.js');
const read=p=>fs.readFileSync(p,'utf8');
const angle=new Function(read('js/airport-lighting.js').split('// Three.js WebGL')[0]+';return a321DeviceAngle')();
let mod=read('js/aircraft/a321-200/a321-200.js');

for(const variant of process.argv.includes('--quick')?['standard']:['standard','winglet']){
const f=new Function('buildSite','module',[read('js/fleet-variants.js'),read(process.argv.includes('--game')?'js/airport-geometry-runtime.js':'viewer/assets/geometry-core.js'),mod,`
const test={...fleetCatalog.find(v=>v.model==='A321-200'),model:'A321-100',livery:'transasia',variant:'${variant}'};
aircraft(test);return test;`].join('\n'))(()=>{});
assert.equal(f.maxFlapAngle,25*Math.PI/180);
assert(f.cleanMesh.some(p=>p.airframePart===(variant==='standard'?'a321WingFence':'a321Winglet')));
assert.equal(f.cleanMesh.filter(p=>p.airframePart==='a321Device').length,f.stowedExterior.filter(p=>p.airframePart==='a321Device').length);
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
 const fixed=f.cleanMesh.flatMap(p=>p.vertices.some(([x,y,z])=>side*z>.24&&side*z<2.7&&y>.19&&x>-.8)?triangles(p.vertices.map(vec)).map(t=>({...t,name:p.airframePart||p.color})):[]);
 const devices=f.surfaces.filter(s=>s.side===side&&s.a321);
 assert.equal(devices.length,10);
 for(const s of devices){
  assert.equal(s.trackJoints.length,2);
  if(s.type==='slat'){
   const group={position:vec(s.pivot)};
   for(const deg of [0,10,14,21,25,14,0]){
    const a=angle({...s,group},{flap:deg*Math.PI/180});
    assert(deg?group.position.x>s.pivot[0]&&group.position.y<s.pivot[1]:group.position.equals(vec(s.pivot)));
    assert(Math.abs(a*180/Math.PI+(deg===0?0:deg===10?18:deg===25?27:22))<1e-7);
   }
  }else for(const aileron of [-.38,-.2,0,.2,.38]){
   const a=angle(s,{aileron,liftDump:0});
   assert((a<0)===(aileron*side>0&&s.type==='flightSpoiler'));
   assert(Math.abs(angle(s,{aileron,liftDump:1})+50*Math.PI/180)<1e-8);
  }
 }
 for(let i=0;i<=2*N;i++){
  const flap=(i*25/(2*N))*Math.PI/180;
  const panels=[];
  for(const t of f.surfaces.filter(t=>t.side===side&&['aileron','flap'].includes(t.type))){
   const pivot=vec(t.pivot),axis=vec(t.hingeAxis);
   const a=t.type==='flap'?flap:-.38*side*Math.sin(i*Math.PI/N);
   const base=t.fowlerTravel?vec(t.fowlerTravel).multiplyScalar(Math.min(1,a/.6)).add(pivot):pivot;
   const move=p=>vec(p).sub(pivot).applyAxisAngle(axis,a).add(base);
   for(const p of t.mesh)for(const tri of triangles(p.vertices.map(move)))panels.push({...tri,name:t.type});
  }
  for(const s of devices){
   const origin=vec(s.pivot),axis=vec(s.hingeAxis),group={position:origin.clone()};
   const a=angle({...s,group},{flap,liftDump:i/N/2,aileron:0}),move=p=>vec(p).sub(origin).applyAxisAngle(axis,a).add(group.position);
   const name=s.type+Math.abs(origin.z).toFixed(2);
   const body=s.mesh.flatMap(p=>triangles(p.vertices.map(move)));
   const rails=(s.trackJoints||[]).flatMap(({fixed,moving})=>fixed.flatMap((p,j)=>{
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
    const e=errors[key]??=[i,i,hit.toArray().map(x=>+x.toFixed(4))];e[1]=i;
   }
   for(const t of all)panels.push({...t,name});
  }
 }

}
console.log(JSON.stringify({positions:2*N+1,variant,maxGap,errors}));assert(!Object.keys(errors).length);

}
