const projectRoot=require('node:path').resolve(__dirname,'..');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const c=vm.createContext({atob});
for(const name of ['airport-landscape','airport-region','airport-site','airport-geometry'])
 vm.runInContext(fs.readFileSync(`${projectRoot}/js/${name}.js`,'utf8'),c);
const f=vm.runInContext('flights[0]',c);
test('procedural B738 preserves animation groups and valid mesh data',()=>{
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
 const {slice}=require('./measure-b738.cjs');
 const verts=f.cleanMesh.flatMap(p=>p.vertices);
 for(const z of [1,1.4,1.8,2.2,2.4]){
  const ref=slice(2,z,[8,9,10]).filter(p=>p[0]>-1.3&&p[0]<1.3&&p[1]>.4&&p[1]<.8);
  const wing=verts.filter(p=>Math.abs(p[2]-z)<1e-6&&p[0]>-1.3&&p[0]<1.3&&p[1]>.4&&p[1]<.8);
  assert.ok(ref.length&&wing.length);
  for(const op of [Math.min,Math.max]){
   const error=Math.abs(op(...ref.map(p=>p[0]))-op(...wing.map(p=>p[0])));
   assert.ok(error<.012,`span ${z}: chord error ${error}`);
  }
 }
 const top=Math.max(...verts.map(p=>p[1]));
 assert.ok(Math.abs(top-1.805)<.005);
});
test('wing thickness follows reference sections, without the previous inflated profile',()=>{
 const {slice}=require('./measure-b738.cjs');
 const verts=f.cleanMesh.flatMap(p=>p.vertices);
 for(const z of [1,1.4,1.8,2.2]){
  const ref=slice(2,z,[8,9,10]).filter(p=>p[0]>-1.3&&p[0]<1.3&&p[1]>.4&&p[1]<.8);
  const le=Math.max(...ref.map(p=>p[0])),te=Math.min(...ref.map(p=>p[0]));
  const inForwardWing=p=>p[0]>le+(te-le)*.7&&p[0]<=le+.001;
  const r=ref.filter(inForwardWing);
  const actual=verts.filter(p=>Math.abs(p[2]-z)<1e-6&&inForwardWing(p));
  const thickness=p=>Math.max(...p.map(v=>v[1]))-Math.min(...p.map(v=>v[1]));
  assert.ok(Math.abs(thickness(actual)-thickness(r))<.012,`span ${z}: thickness mismatch`);
 }
});
