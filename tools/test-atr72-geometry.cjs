const projectRoot=require('node:path').resolve(__dirname,'..');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../vendor/three.min.js'),ref=require('./measure-atr72.cjs'),c=vm.createContext({atob});
for(const n of ['airport-landscape','airport-region','airport-site','airport-geometry'])vm.runInContext(fs.readFileSync(`${projectRoot}/js/${n}.js`,'utf8'),c);
const f=vm.runInContext('flights[2]',c),other=vm.runInContext('flights[3]',c);
function cut(polys,axis,value){const out=[];for(const p of polys)for(let i=1;i<p.vertices.length-1;i++){const tri=[p.vertices[0],p.vertices[i],p.vertices[i+1]];for(let j=0;j<3;j++){const a=tri[j],b=tri[(j+1)%3];if((a[axis]<=value&&b[axis]>value)||(b[axis]<=value&&a[axis]>value)){const q=(value-a[axis])/(b[axis]-a[axis]);out.push(a.map((v,k)=>v+(b[k]-v)*q));}}}return out;}
function range(p,k){assert.ok(p.length);return [Math.min(...p.map(v=>v[k])),Math.max(...p.map(v=>v[k]))];}
function close(a,b,tol,label){assert.ok(Math.abs(a-b)<tol,`${label}: ${a} vs ${b}`);}
test('both ATR liveries preserve finite geometry, UV and animated components',()=>{
 for(const model of [f,other]){
  assert.equal(model.surfaces.length,9);assert.equal(model.gears.length,3);assert.equal(model.rotors.length,2);
  for(const p of model.mesh){assert.ok(p.vertices.length>=3);assert.ok(p.vertices.flat().every(Number.isFinite));if(p.uvs){assert.equal(p.uvs.length,p.vertices.length);assert.ok(p.uvs.flat().every(Number.isFinite));}}
  for(const g of model.gears){if(g.exactDeployed){assert.ok(g.mesh.length&&g.mesh.every(p=>p.sourcePart));continue;}close(Math.min(...g.mesh.flatMap(p=>p.vertices.map(v=>v[1]))),0,1e-8,'ground');const nearMount=g.mesh.flatMap(p=>p.vertices).filter(v=>Math.hypot(...v.map((x,k)=>x-g.pivot[k]))<.007);assert.ok(nearMount.length>=12,'round strut reaches its mount within tube radius');}
 }
});
test('fuselage width and vertical extrema follow isolated GLB sections',()=>{
 const polys=f.cleanMesh.filter(p=>p.airframePart==='fuselage');
 for(const u of [-.48,-.4,-.32,-.28,-.2,.2,.4,.42,.44,.46,.48,.49]){
  const x=u*f.length,actual=cut(polys,0,x),expected=ref.slice(0,x,['fuselage'],['livery']);
  close(Math.max(...actual.map(v=>Math.abs(v[2]))),Math.max(...expected.map(v=>Math.abs(v[2]))),.002,'half width '+u);
  const inNoseBay=x>=Math.min(...f.gears[0].bay.outline.map(p=>p[0]))&&x<=Math.max(...f.gears[0].bay.outline.map(p=>p[0]));
  for(let j=inNoseBay?1:0;j<2;j++)close(range(actual,1)[j],range(expected,1)[j],.002,'height '+u);
 }
});
test('wing forward chord, height and thickness match GLB beyond both engines',()=>{
 const polys=f.cleanMesh.filter(p=>p.airframePart==='fixed');
 for(const z of [.35,.8,1,1.2,1.6,1.8]){
  const refPts=ref.slice(2,z,['rightWingflex'],['livery','rubber']);
  const le=range(refPts,0)[1],aft=le-.12;
  const a=cut(polys,2,z).filter(v=>v[0]>aft&&v[0]<.4),b=refPts.filter(v=>v[0]>aft);
  close(range(a,0)[1],le,.002,'leading edge '+z);
  for(let j=0;j<2;j++)close(range(a,1)[j],range(b,1)[j],.004,'profile '+z);
 }
});
test('nacelle cross-sections agree with the engine mesh independently of propeller',()=>{
 const polys=f.cleanMesh.filter(p=>p.airframePart==='engine');
 for(const x of [.18,.25,.32,.4,.48,.53,.56]){
  const a=cut(polys,0,x).filter(v=>v[2]>0),b=ref.slice(0,x,['rightEngine'],['livery']);
  for(const k of [1,2])for(let j=0;j<2;j++)close(range(a,k)[j],range(b,k)[j],.002,'nacelle '+x);
 }
});
test('propeller axes, radius and spinner nose match transformed reference',()=>{
 for(const rotor of f.rotors){
  close(rotor.pivot[0],.590349,.00001,'prop plane');close(rotor.pivot[1],.4652358,.00001,'axis height');close(Math.abs(rotor.pivot[2]),.5730997,.00001,'lateral axis');
  const radius=Math.max(...rotor.mesh.flatMap(p=>p.vertices.map(v=>Math.hypot(v[1]-rotor.pivot[1],v[2]-rotor.pivot[2]))));close(radius,.2588823,.0001,'radius');
  close(Math.max(...rotor.mesh.flatMap(p=>p.vertices.map(v=>v[0]))),.670092,.00001,'spinner');
 }
});
test('all nine control groups rotate about stationary hinge endpoints',()=>{
 for(const s of f.surfaces){
  assert.ok(s.hingeAxis&&s.hingeEnds);const axis=new THREE.Vector3(...s.hingeAxis),pivot=new THREE.Vector3(...s.pivot);close(axis.length(),1,1e-10,'unit axis');
  for(const a of [-.3,.6])for(const p of s.hingeEnds){const v=new THREE.Vector3(...p),q=new THREE.Quaternion().setFromAxisAngle(axis,a);assert.ok(v.clone().sub(pivot).applyQuaternion(q).add(pivot).distanceTo(v)<1e-10);}
 }
});
test('cockpit glazing is mirrored, finite and attached within the nose region',()=>{
 const panes=f.cleanMesh.filter(p=>p.airframePart==='cockpit'),v=panes.flatMap(p=>p.vertices);assert.equal(panes.length,432);
 assert.ok(v.every(p=>p[0]>1.4&&p[0]<1.8&&p[1]>=.367&&p[1]<=.436&&Math.abs(p[2])<=.182));
 const keys=new Set(v.map(p=>p.map(x=>x.toFixed(6)).join(',')));for(const p of v)assert.ok(keys.has([p[0],p[1],-p[2]].map(x=>x.toFixed(6)).join(',')));
});

test('six-blade chord and sweep match radial reference envelopes',()=>{
 const rotor=f.rotors.find(r=>r.pivot[2]>0);
 for(const radius of [.06,.08,.1,.13,.16,.19,.22,.24,.25]){
  const a=ref.radialEnvelope(rotor.mesh,rotor.pivot[1],rotor.pivot[2],radius),b=ref.propellerEnvelope(radius);
  assert.ok(a&&b);for(let j=0;j<2;j++)close(a[j],b[j],.006,'blade envelope '+radius);
 }
});

test('T-tail spanwise outline and height match transformed stabilizer sections',()=>{
 const polys=[...f.cleanMesh.filter(p=>p.airframePart==='fixed'),...f.surfaces.filter(s=>s.type==='elevator').flatMap(s=>s.mesh)];
 for(const z of [.05,.15,.25,.35,.45,.48]){
  const a=cut(polys,2,z).filter(p=>p[0]<-1.5),b=ref.slice(2,z,['horiStab','elevator'],['airfoil','rubber']);
  for(const k of [0,1])for(let j=0;j<2;j++)close(range(a,k)[j],range(b,k)[j],.003,'T-tail '+z);
 }
});
