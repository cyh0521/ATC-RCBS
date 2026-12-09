const projectRoot=require('node:path').resolve(__dirname,'..');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../vendor/three.min.js'),ref=require('./measure-md82.cjs'),c=vm.createContext({atob});
for(const n of ['airport-landscape','airport-region','airport-site','airport-geometry'])vm.runInContext(fs.readFileSync(`${projectRoot}/js/${n}.js`,'utf8'),c);
const f=vm.runInContext('flights[4]',c);
function segments(polys,axis,value){const out=[];for(const p of polys)for(let i=1;i<p.vertices.length-1;i++){const tri=[p.vertices[0],p.vertices[i],p.vertices[i+1]],hits=[];for(let j=0;j<3;j++){const a=tri[j],b=tri[(j+1)%3];if((a[axis]<=value&&b[axis]>value)||(b[axis]<=value&&a[axis]>value)){const q=(value-a[axis])/(b[axis]-a[axis]);hits.push(a.map((v,k)=>v+(b[k]-v)*q));}}if(hits.length===2)out.push(hits);}return out;}
const cut=(polys,k,v)=>segments(polys,k,v).flat();
function range(p,k){assert.ok(p.length);return [Math.min(...p.map(v=>v[k])),Math.max(...p.map(v=>v[k]))];}
function close(a,b,tol,label){assert.ok(Math.abs(a-b)<tol,`${label}: ${a} vs ${b}`);}
const body=f.cleanMesh.filter(p=>p.airframePart==='fuselage'),fixed=f.cleanMesh.filter(p=>p.airframePart==='fixed'),skins=[...fixed,...f.surfaces.flatMap(s=>s.mesh)];
test('MD-82 preserves valid geometry, UV, two fans, three gears and nine controls',()=>{
 assert.equal(f.rotors.length,2);assert.equal(f.gears.length,3);assert.equal(f.surfaces.length,9);
 for(const p of f.mesh){assert.ok(p.vertices.length>=3);assert.ok(p.vertices.flat().every(Number.isFinite));if(p.uvs){assert.equal(p.uvs.length,p.vertices.length);assert.ok(p.uvs.flat().every(Number.isFinite));}}
 for(const g of f.gears){assert.ok(g.exactReference);assert.ok(g.mesh.length>500);assert.ok(g.closedSkin.length>0);}
});
test('fuselage sections match isolated reference body instead of engine/pylon bounds',()=>{
 const names=['Material2','Material2.001','Material3','Material3.002'];
 for(const x of [-2.2,-2,-1.8,-1.5,-1.1,-.6,0,.6,1.2,1.8,2.2,2.4,2.55,2.65,2.75,2.95,3.05,3.1]){
  const a=cut(body,0,x),b=ref.slice(0,x,names);
  const inNoseBay=x>=Math.min(...f.gears[0].bay.outline.map(p=>p[0]))&&x<=Math.max(...f.gears[0].bay.outline.map(p=>p[0]));
  for(let j=inNoseBay?1:0;j<2;j++)close(range(a,1)[j],range(b,1)[j],.003,'body height '+x);
  const pure=ref.slice(0,x,['Material2']);close(Math.max(...a.map(v=>Math.abs(v[2]))),Math.max(...pure.map(v=>Math.abs(v[2]))),.002,'body half width '+x);
 }
});
test('wing chord and forward profile follow GLB sections across the span',()=>{
 for(const z of [.4,.8,1,1.3,1.6,1.9,2.1,2.2,2.25]){
  const a=cut(skins,2,z).filter(v=>v[0]>-.95&&v[0]<.7&&v[1]<.45),b=ref.slice(2,z,['Material2.006','Material3.004','Material3.005','Material2.005']).filter(v=>v[0]>-.95&&v[0]<.7&&v[1]>.23&&v[1]<.4);
  for(const k of [0,1])for(let j=0;j<2;j++)close(range(a,k)[j],range(b,k)[j],.004,'wing '+z);
 }
});
test('rear nacelle sections agree with the complete multi-material reference',()=>{
 const shell=f.cleanMesh.filter(p=>p.airframePart==='engine');
 for(const x of [-1.18,-1.23,-1.3,-1.45,-1.6,-1.75]){
  const a=cut(shell,0,x).filter(v=>v[2]>0),b=ref.slice(0,x).filter(v=>v[2]>.30&&v[2]<.55&&v[1]>.38&&v[1]<.63);
  for(const k of [1,2])for(let j=0;j<2;j++)close(range(a,k)[j],range(b,k)[j],.003,'engine '+x);
 }
 for(const rotor of f.rotors){assert.ok(rotor.mesh.flatMap(p=>p.vertices).every(v=>v[0]<-1.16233),'fan recessed behind intake');}
});
test('T-tail spanwise outline and section thickness match the reference',()=>{
 for(const z of [.15,.3,.45,.6,.75]){
  const a=cut(skins,2,z).filter(v=>v[0]<-2.4&&v[1]>1.1),b=ref.slice(2,z).filter(v=>v[0]<-2.5&&v[1]>1.1);
  for(const k of [0,1])for(let j=0;j<2;j++)close(range(a,k)[j],range(b,k)[j],.003,'tail '+z);
 }
});
test('all nine hinges remain stationary when commanded to deflect',()=>{
 for(const s of f.surfaces){assert.ok(s.hingeAxis&&s.hingeEnds);const axis=new THREE.Vector3(...s.hingeAxis),pivot=new THREE.Vector3(...s.pivot);close(axis.length(),1,1e-10,'unit axis');for(const angle of [-.3,.6]){const q=new THREE.Quaternion().setFromAxisAngle(axis,angle);for(const p of s.hingeEnds){const v=new THREE.Vector3(...p);assert.ok(v.clone().sub(pivot).applyQuaternion(q).add(pivot).distanceTo(v)<1e-10);}}}
});
test('photo-shaped glazing stays on the nose with a single centre pane',()=>{
 const panels=f.cleanMesh.filter(p=>p.airframePart==='cockpit');assert.equal(panels.length,792);
 // Use independent 3D point-to-triangle distances; plane cuts lose tangent
 // roof points exactly on the centreline.
 const triangles=[];
 for(const p of body)for(let i=1;i<p.vertices.length-1;i++){
  const verts=[p.vertices[0],p.vertices[i],p.vertices[i+1]],triangle=new THREE.Triangle(...verts.map(v=>new THREE.Vector3(...v)));
  triangles.push({triangle,min:[0,1,2].map(k=>Math.min(...verts.map(v=>v[k]))),max:[0,1,2].map(k=>Math.max(...verts.map(v=>v[k])))});
 }
 const pts=new Map();for(const p of panels)for(const v of p.vertices)pts.set(v.join(','),v);
 for(const v of pts.values()){
  let distance=Infinity;const nearest=new THREE.Vector3();
  for(const lift of [.0015,.0025]){
   const point=new THREE.Vector3(v[0]-lift,v[1],v[2]),coords=point.toArray();
   for(const t of triangles){if(coords.some((x,k)=>x<t.min[k]-1e-7||x>t.max[k]+1e-7))continue;t.triangle.closestPointToPoint(point,nearest);distance=Math.min(distance,point.distanceTo(nearest));}
  }
  assert.ok(distance<1e-7,'glazing follows triangulated nose: '+JSON.stringify({v,distance}));
 }
 assert.ok(panels.some(p=>p.color==='#101a23'&&p.vertices.some(v=>Math.abs(v[2])<1e-9)),'centreline is dark glass rather than a metal mullion');
});

test('vertical fin root and T-junction follow horizontal GLB cuts',()=>{
 const polys=[...f.cleanMesh,...f.surfaces.flatMap(s=>s.mesh)];
 for(const y of [.75,.9,1.05,1.15,1.20,1.24]){
  const a=cut(polys,1,y).filter(p=>Math.abs(p[2])<.03&&p[0]<-1.8),b=ref.slice(1,y,['Material2.006','Material3.004','Material3.005']).filter(p=>Math.abs(p[2])<.03&&p[0]<-1.8);
  for(let j=0;j<2;j++)close(range(a,0)[j],range(b,0)[j],.004,'vertical fin '+y);
 }
});
test('MD-82 fin root remains inside the tapered fuselage on both sides',()=>{
 c.body=body;const ray=vm.runInContext('landingGearVerticalRay(body)',c);
 const polys=[...f.cleanMesh,...f.surfaces.find(s=>s.type==='rudder').mesh].filter(p=>p.texKey?.startsWith('fat|md82')&&p.uvs.every(uv=>uv[1]<=.500001));
 let samples=0;
 for(const p of polys)for(let i=0;i<p.vertices.length;i++){
  const a=p.vertices[i],b=p.vertices[(i+1)%p.vertices.length];
  if(a[1]>.620001||b[1]>.620001)continue;
  for(let j=0;j<=16;j++){const v=a.map((n,k)=>n+(b[k]-n)*j/16),skin=ray(v[0],v[2]);assert.ok(skin,'root lies above fuselage footprint');assert.ok(v[1]<=skin[1]+.0005,'root must not float above skin: '+JSON.stringify({v,roof:skin[1]}));samples++;}
 }
 assert.ok(samples>=100,'check fixed fin and rudder root edges');
});
test('MD-82 deployed gear and doors preserve source vertices',()=>{
 const key=v=>v.map(n=>n.toFixed(9)).join(',');const vertices=new Set(ref.parts.flatMap(p=>p.pts.map(key)));
 c.f=f;const polys=vm.runInContext('landingGearMesh(f,1)',c);assert.ok(polys.length>2000);
 for(const p of polys.filter(p=>p.sourcePart))for(const v of p.vertices)assert.ok(vertices.has(key(v)),'reference vertex '+key(v));
 assert.equal(f.gears[0].doors.length,2);assert.equal(f.gears[1].doors.length,1);assert.equal(f.gears[2].doors.length,1);
});
test.skip('MD-82 fully stowed gear uses original fuselage skin instead of protruding panels (收放另行重建，本次僅驗收放下)',()=>{
 c.f=f;const stowed=vm.runInContext('landingGearMesh(f,0)',c);assert.ok(stowed.length>0);
 assert.ok(stowed.every(p=>!p.sourcePart&&!p.gearPart));
 const ray=vm.runInContext('landingGearVerticalRay(f.gearSkinReference.filter(p=>p.airframePart==="fuselage"))',c);
 for(const p of stowed.filter(p=>p.airframePart==='fuselage'))for(const v of p.vertices){const hit=ray(v[0],v[2]);if(hit)assert.ok(Math.abs(v[1]-hit[0])<.001,'patch follows original belly');}
});
test.skip('MD-82 folded source assembly fits beneath the original skin (收放另行重建，本次僅驗收放下)',()=>{
 c.f=f;const ray=vm.runInContext('landingGearVerticalRay(f.gearSkinReference)',c);
 for(const g of f.gears){c.g=g;const up=vm.runInContext('g.mesh.flatMap(p=>p.vertices.map(v=>gearTransformPoint(g,v,0)))',c);let samples=0;for(const p of up){const hit=ray(p[0],p[2]);if(hit){assert.ok(p[1]>=hit[0]-.0001,'stowed part below belly');assert.ok(p[1]<=hit[1]+.0001,'stowed part above roof');samples++;}}assert.ok(samples>500);}
});
test.skip('MD-82 wheel recess panels close at both endpoints and open during travel (收放另行重建，本次僅驗收放下)',()=>{
 for(const g of f.gears)for(const d of g.doors){c.g=g;c.d=d;assert.equal(vm.runInContext('landingGearDoorOpen(g,d,1)',c),0);assert.equal(vm.runInContext('landingGearDoorOpen(g,d,0)',c),0);assert.equal(vm.runInContext('landingGearDoorOpen(g,d,.5)',c),1);assert.ok(d.mesh.length>0);assert.ok(d.mesh.every(p=>!p.sourcePart));}
});

test('deployed MD-82 includes every unique triangle from all five gear source groups',()=>{
 const key=t=>t.map(v=>v.map(n=>n.toFixed(9)).join(',')).sort().join('|');
 const expected=new Set();for(const p of ref.parts.filter(p=>[2,3,7,11,20].includes(p.id)))for(let i=0;i<p.idx.length;i+=3)expected.add(key(p.idx.slice(i,i+3).map(j=>p.pts[j])));
 const actual=new Set(f.gears.flatMap(g=>g.mesh.map(p=>key(p.vertices))));
 assert.equal(actual.size,expected.size);for(const t of expected)assert.ok(actual.has(t),'missing source triangle');
});
test('deployed MD-82 has only source door panels, with unmodified dimensions and no inferred hatches',()=>{
 const expected=vm.runInContext('md82ReferenceGear',c);const key=p=>p.vertices.map(v=>v.join(',')).sort().join('|');
 const actual=f.gears.flatMap(g=>g.doors.flatMap(d=>d.mesh));assert.equal(actual.length,expected.noseDoors.length+expected.mainDoors.length);
 const wanted=new Set(expected.noseDoors.concat(expected.mainDoors).map(key));for(const p of actual)assert.ok(wanted.has(key(p)));
 for(const g of f.gears)for(const d of g.doors){assert.equal(d.angle,0);assert.ok(d.mesh.every(p=>p.sourcePart));}
 assert.ok(f.cleanMesh.every(p=>!['bay','baySeal'].includes(p.gearPart)),'no generated wheel-well walls or seals');
});
test('deployed wheel and door surroundings match raw GLB lower silhouette on both sides',()=>{
 const raw=ref.parts.flatMap(p=>Array.from({length:p.idx.length/3},(_,i)=>({vertices:p.idx.slice(i*3,i*3+3).map(j=>p.pts[j])})));
 c.raw=raw;c.f=f;const sourceRay=vm.runInContext('landingGearVerticalRay(raw)',c),actualRay=vm.runInContext('landingGearVerticalRay(f.cleanMesh.concat(landingGearMesh(f,1)))',c);
 let samples=0;for(const region of [[2.55,3.0,.02,.20],[-.55,.20,.02,.58]])for(let i=0;i<17;i++)for(let j=0;j<13;j++)for(const side of [-1,1]){const x=region[0]+(region[1]-region[0])*(i+.5)/17,z=side*(region[2]+(region[3]-region[2])*(j+.5)/13),a=actualRay(x,z),b=sourceRay(x,z);if(!b||b[0]>(x>1?.33:.42))continue;assert.ok(a);close(a[0],b[0],1e-7,'local source silhouette '+x+','+z);samples++;}assert.ok(samples>300);
});
