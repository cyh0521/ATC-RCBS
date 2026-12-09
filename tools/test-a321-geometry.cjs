const projectRoot=require('node:path').resolve(__dirname,'..');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const c=vm.createContext({atob});
for(const name of ['airport-landscape','airport-region','airport-site','airport-geometry'])
 vm.runInContext(fs.readFileSync(`${projectRoot}/js/${name}.js`,'utf8'),c);
const f=vm.runInContext('flights[1]',c);
test('procedural A321 preserves animation groups and valid mesh data',()=>{
 assert.equal(f.surfaces.length,9);assert.equal(f.gears.length,3);assert.equal(f.rotors.length,2);
 for(const p of f.mesh){
  assert.ok(p.vertices.length>=3);
  for(const v of p.vertices)assert.ok(v.length===3&&v.every(Number.isFinite));
  if(p.uvs){assert.equal(p.uvs.length,p.vertices.length);assert.ok(p.uvs.flat().every(Number.isFinite));}
 }
 for(const gear of f.gears){
  // The upper cross-shaft has finite radius above its centreline; verify
  // proximity to the attachment rather than assuming it is the highest vertex.
  const atMount=gear.mesh.flatMap(p=>p.vertices).some(v=>Math.hypot(...v.map((x,k)=>x-gear.pivot[k]))<.011);
  assert.ok(atMount,'gear reaches attachment pivot');
  const minY=Math.min(...gear.mesh.flatMap(p=>p.vertices.map(v=>v[1])));
  assert.ok(Math.abs(minY)<1e-6,'tires touch the ground');
 }
});
test('wing section landmarks agree with offline GLB cuts',()=>{
 const {slice}=require('./measure-a321.cjs');
 const verts=[...f.cleanMesh,...f.surfaces.flatMap(s=>s.mesh)].flatMap(p=>p.vertices);
 for(const z of [1,1.3,1.6,1.9,2.2,2.45]){
  const ref=slice(2,z,[26,27]).filter(p=>p[0]>-1.3&&p[0]<1.3&&p[1]>.4&&p[1]<.8);
  const wing=verts.filter(p=>Math.abs(p[2]-z)<1e-6&&p[0]>-1.3&&p[0]<1.3&&p[1]>.4&&p[1]<.8);
  assert.ok(ref.length&&wing.length);
  for(const op of [Math.min,Math.max]){
   const error=Math.abs(op(...ref.map(p=>p[0]))-op(...wing.map(p=>p[0])));
   assert.ok(error<.012,`span ${z}: chord error ${error}`);
  }
 }
 const top=Math.max(...verts.map(p=>p[1]));
 assert.ok(Math.abs(top-1.668)<.005);
});
test('wing thickness follows reference sections, without the previous inflated profile',()=>{
 const {slice}=require('./measure-a321.cjs');
 const verts=[...f.cleanMesh,...f.surfaces.flatMap(s=>s.mesh)].flatMap(p=>p.vertices);
 for(const z of [1,1.3,1.6,1.9,2.2]){
  const ref=slice(2,z,[26,27]).filter(p=>p[0]>-1.3&&p[0]<1.3&&p[1]>.4&&p[1]<.8);
  const le=Math.max(...ref.map(p=>p[0])),te=Math.min(...ref.map(p=>p[0]));
  const inForwardWing=p=>p[0]>le+(te-le)*.7&&p[0]<=le+.001;
  const r=ref.filter(inForwardWing);
  const actual=verts.filter(p=>Math.abs(p[2]-z)<1e-6&&inForwardWing(p));
  const thickness=p=>Math.max(...p.map(v=>v[1]))-Math.min(...p.map(v=>v[1]));
  assert.ok(Math.abs(thickness(actual)-thickness(r))<.012,`span ${z}: thickness mismatch`);
 }
});

// Test the actual hinge metadata consumed by the WebGL animation path.
test('swept control hinges remain fixed through command deflections',()=>{
 const THREE=require('../vendor/three.min.js');
 for(const surface of f.surfaces.filter(s=>s.type!=='rudder')){
  assert.ok(surface.hingeAxis&&surface.hingeEnds);
  const axis=new THREE.Vector3(...surface.hingeAxis),pivot=new THREE.Vector3(...surface.pivot);
  assert.ok(Math.abs(axis.length()-1)<1e-10);
  for(const angle of [-.3,0,.3,.6]){
   const q=new THREE.Quaternion().setFromAxisAngle(axis,angle);
   for(const end of surface.hingeEnds){
    const v=new THREE.Vector3(...end),moved=v.clone().sub(pivot).applyQuaternion(q).add(pivot);
    assert.ok(moved.distanceTo(v)<1e-10,'hinge endpoint must not orbit around a global z axis');
   }
   for(const p of surface.mesh)for(const v of p.vertices){
    const transformed=new THREE.Vector3(...v).sub(pivot).applyQuaternion(q).add(pivot);
    assert.ok(transformed.toArray().every(Number.isFinite));
   }
  }
 }
});
test('fixed wing has no trailing skin behind a moving control section',()=>{
 for(const surface of f.surfaces.filter(s=>s.type!=='rudder')){
  const zs=surface.hingeEnds.map(p=>p[2]),z=(zs[0]+zs[1])/2;
  const [h0,h1]=surface.hingeEnds,t=(z-h0[2])/(h1[2]-h0[2]),hingeX=h0[0]+(h1[0]-h0[0])*t;
  // Cut the fixed skin at the middle of the moving section. Another wing or
  // tail cannot intersect this local x range.
  const xs=[];
  for(const p of f.cleanMesh.filter(p=>p.airframePart==='fixed')){
   for(let i=0;i<p.vertices.length;i++){
    const a=p.vertices[i],b=p.vertices[(i+1)%p.vertices.length];
    if((a[2]<=z&&b[2]>z)||(b[2]<=z&&a[2]>z)){
     const q=(z-a[2])/(b[2]-a[2]),x=a[0]+(b[0]-a[0])*q;
     if(Math.abs(x-hingeX)<.4)xs.push(x);
    }
   }
  }
  assert.ok(xs.length);
  assert.ok(Math.min(...xs)>hingeX-.015,'fixed skin must stop at the hinge');
 }
});
test('nose wheel bay and animated doors follow the corrected GLB wheel station',()=>{
 const nose=f.gears[0];assert.equal(nose.kind,'nose');assert.equal(nose.doors.length,2);
 assert.ok(nose.wheels.every(w=>Math.abs(w.centre[0]-2.292825)<1e-6));
 assert.ok(nose.bay.outline.some(p=>p[0]<2.4)&&nose.bay.outline.some(p=>p[0]>2.5));
 assert.ok(nose.doors.every(d=>d.mesh.length&&d.mesh.every(p=>p.vertices.flat().every(Number.isFinite))));
});
