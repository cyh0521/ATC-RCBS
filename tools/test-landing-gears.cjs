const projectRoot=require('node:path').resolve(__dirname,'..');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../vendor/three.min.js'),ref=require('./measure-landing-gears.cjs'),c=vm.createContext({atob,THREE});
for(const n of ['airport-landscape','airport-region','airport-site','airport-geometry'])vm.runInContext(fs.readFileSync(`${projectRoot}/js/${n}.js`,'utf8'),c);
const flights=vm.runInContext('flights',c),models=flights.filter((f,i)=>i!==3),keys=['b738','a321','atr72','md82'];
const directDoorPoint=vm.runInContext('gearDoorPoint',c),directDoorOpen=vm.runInContext('landingGearDoorOpen',c),directPoint=vm.runInContext('gearTransformPoint',c);
const pose=vm.runInContext('landingGearPose',c),point=directPoint;
function close(a,b,tol,message){assert.ok(Math.abs(a-b)<tol,`${message}: ${a} vs ${b}`);}
for(const [i,f] of models.entries())test(`${f.model}: deployed wheel diameter, width, track and station match isolated GLB tires`,()=>{
 assert.equal(f.gears.length,3);
 for(const kind of ['nose','main']){
  const expected=ref.wheels(keys[i],kind).slice(0,2).sort((a,b)=>a.bounds[2][0]-b.bounds[2][0]);assert.equal(expected.length,2);
  const gear=f.gears.find(g=>g.kind===kind&&(kind==='nose'||g.side===1)),actual=gear.wheels.slice().sort((a,b)=>a.centre[2]-b.centre[2]);
  for(let j=0;j<2;j++){
   const b=expected[j].bounds,w=actual[j];
   close(w.centre[0],(b[0][0]+b[0][1])/2,.002,'axle x');close(w.centre[2],(b[2][0]+b[2][1])/2,.002,'track');
   close(w.radius*2,b[1][1]-b[1][0],.002,'diameter');close(w.halfWidth*2,b[2][1]-b[2][0],.002,'width');close(w.centre[1]-w.radius,0,1e-10,'touchdown');
  }
 }
});
test('all tire motion is continuous, finite and reverses through the same path without disappearing',()=>{
 for(const f of flights)for(const g of f.gears){
  let previous=g.wheels.map(w=>point(g,w.centre,1));
  for(let n=0;n<=100;n++){
   const e=1-n/100,s=pose(g,e);assert.ok(Number.isFinite(s.angle)&&Number.isFinite(s.doorOpen));
   const now=g.wheels.map(w=>point(g,w.centre,e));
   now.forEach((p,i)=>{assert.ok(p.every(Number.isFinite));assert.ok(Math.hypot(...p.map((v,k)=>v-previous[i][k]))<.04,'no endpoint pop');});previous=now;
   close(Math.hypot(...point(g,g.pivot,e).map((v,k)=>v-g.pivot[k])),0,1e-10,'stationary trunnion');
  }
  const end=g.wheels.map(w=>point(g,w.centre,0)),down=g.wheels.map(w=>point(g,w.centre,1));
  if(g.kind==='nose')assert.ok(end.every((p,i)=>p[0]>down[i][0]+.07),'nose must fold forward');
  else assert.ok(end.every((p,i)=>Math.abs(p[2])<Math.abs(down[i][2])-.07&&p[2]*g.side>0),'main wheels retract inward without crossing centreline');
 }
});
test('left and right main tire volumes stay separated at every intermediate pose',()=>{
 for(const f of flights){const left=f.gears[1],right=f.gears[2];for(let n=0;n<=100;n++){
  const e=n/100,l=left.mesh.filter(p=>p.gearPart==='tire').flatMap(p=>p.vertices.map(v=>point(left,v,e)[2])),r=right.mesh.filter(p=>p.gearPart==='tire').flatMap(p=>p.vertices.map(v=>point(right,v,e)[2]));
  assert.ok(Math.max(...l)<Math.min(...r),f.model+' wheel packs collide at '+e);
 }}
});
test('door travel clears the leg before movement and closes after it stops',()=>{
 for(const f of flights)for(const g of f.gears){
  if(!g.doors.length)continue;
  close(pose(g,0).doorOpen,0,1e-12,'up doors shut');
  for(let n=0;n<=100;n++){
   const state=pose(g,n/100);if(state.travel>1e-9&&state.travel<1-1e-9)close(state.doorOpen,1,1e-10,'door fully open while leg moving');
  }
  if(g.kind==='main'&&!g.doorDownOpen)close(pose(g,1).doorOpen,0,1e-12,'main hydraulic doors close when down');
 }
 assert.equal(flights[0].gears[1].doors.length,0,'737 main tire faces remain exposed');
});
test('linkage rods remain attached to both fixed and moving ends',()=>{
 for(const f of flights)for(const g of f.gears)for(const b of g.braces)for(const e of [0,.2,.5,.8,1]){
  c.g=g;c.b=b;c.e=e;const points=vm.runInContext('gearBracePoints(g,b,e)',c);
  assert.deepEqual(Array.from(points[0]),Array.from(b.fixed));
  assert.deepEqual(Array.from(points[2]),Array.from(point(g,b.moving,e)));
  assert.ok(points.flat().every(Number.isFinite));
 }
});
test('actual WebGL update agrees with geometry pose and never hides B737 wheels',()=>{
 const source=fs.readFileSync(`${projectRoot}/js/airport-lighting.js`,'utf8'),start=source.indexOf('   if (grp.userData.gears) {',source.indexOf('for (const item of items)')),end=source.indexOf('   if (grp.userData.rotors)',start),update=source.slice(start,end);
 for(const f of models){
  const root=new THREE.Group(),entries=f.gears.map(g=>{const group=new THREE.Group();group.position.set(...g.pivot);root.add(group);return {definition:g,group,axis:g.axis,braces:g.braces.map(b=>({definition:b,rods:[new THREE.Object3D(),new THREE.Object3D()]})),doors:g.doors.map(d=>({definition:d,group:new THREE.Object3D()}))};});
  c.mock={userData:{gears:entries}};
  for(const extension of [0,.25,.5,.75,1]){
   c.extension=extension;vm.runInContext('(function(grp,item){'+update+'})(mock,{gear:extension})',c);root.updateMatrixWorld(true);
   for(const entry of entries){for(const door of entry.doors){const expectedQ=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...door.definition.axis),door.definition.angle*(c.g=entry.definition,c.d=door.definition,c.e=extension,vm.runInContext('landingGearDoorOpen(g,d,e)',c)));close(Math.abs(expectedQ.dot(door.group.quaternion)),1,1e-10,'WebGL door hinge');}assert.equal(entry.group.visible,true);const g=entry.definition,p=g.wheels[0].centre,actual=new THREE.Vector3(...p).sub(new THREE.Vector3(...g.pivot)).applyMatrix4(entry.group.matrixWorld),expected=point(g,p,extension);assert.ok(actual.distanceTo(new THREE.Vector3(...expected))<1e-10);}
  }
 }
});
test('stowed wheels fit inside their open wells and above closed door panels',()=>{
 for(const f of flights)for(const g of f.gears){
  const pts=g.mesh.filter(p=>p.gearPart==='tire').flatMap(p=>p.vertices.map(v=>point(g,v,0)));
  assert.ok(pts.every(p=>p[1]>g.bay.base-1e-8&&p[1]<g.bay.top),'tire clears bay ceiling/floor');
  if(!g.bay.exposed)assert.equal(g.doors.length,['MD-82','ATR 72-600'].includes(g.model)&&g.kind==='main'?1:2);
 }
});

test('closed curved door skins enclose stowed tires and their hinge endpoints stay fixed',()=>{
 for(const f of flights)for(const g of f.gears){
  if(!g.doors.length||g.model==='MD-82'&&g.kind==='main')continue;
  c.polys=g.doors.flatMap(d=>d.mesh);const ray=vm.runInContext('landingGearVerticalRay(polys)',c);
  for(const p of g.mesh.filter(p=>p.gearPart==='tire'))for(const v of p.vertices){
   const up=point(g,v,0),skin=ray(up[0],up[2]);assert.ok(skin,'closed door covers projected tire');assert.ok(up[1]>=skin[0]-.0005,f.model+' '+g.kind+' tire must remain above closed door '+JSON.stringify({up,skin}));
  }
  for(const d of g.doors)for(const end of d.hingeEnds)for(const open of [0,.5,1]){c.d=d;c.p=end;c.open=open;const moved=vm.runInContext('gearDoorPoint(d,p,open)',c);assert.ok(Math.hypot(...moved.map((v,k)=>v-end[k]))<1e-10,'door hinge remains fixed');}
 }
});

test('B737 nose doors are two rigid planar leaves without folded envelope facets',()=>{
 const nose=flights[0].gears[0];assert.equal(nose.doors.length,2);
 for(const d of nose.doors){assert.equal(d.mesh.length,1);const v=d.mesh[0].vertices;assert.equal(v.length,4);assert.ok(v.every(p=>Math.abs(p[1]-d.pivot[1])<1e-12));}
});

test('B737 nose doors open sideways with no rear panel',()=>{
 const g=flights[0].gears[0];assert.equal(g.doors.length,2);
 for(const d of g.doors){assert.deepEqual(Array.from(d.axis),[1,0,0]);assert.notEqual(d.motion,'cycle');}
 assert.ok(g.doors[0].angle*g.doors[1].angle<0);
});

test('MD-82 has one full-width single-direction door per main wheel well',()=>{
 const mains=flights[4].gears.filter(g=>g.kind==='main');assert.equal(mains.length,2);
 for(const g of mains){assert.equal(g.doors.length,1);const d=g.doors[0];assert.ok(d.mesh.length>1);const zs=d.mesh[0].vertices.map(p=>p[2]);assert.ok(Math.abs(d.pivot[2])>.53,'fairing sits outside the wheel pack');}
 assert.ok(mains[0].doors[0].angle*mains[1].doors[0].angle<0,'left/right doors mirror their opening direction');
});

test('MD-82 and ATR main assemblies clear doors throughout the full cycle',()=>{
 for(const flight of [flights[4],flights[2]]){
 const mains=flight.gears.filter(g=>g.kind==='main');
 function crosses(a,b,tri){const delta=b.clone().sub(a),len=delta.length();if(len<1e-10)return false;const hit=new THREE.Ray(a,delta.multiplyScalar(1/len)).intersectTriangle(tri.a,tri.b,tri.c,false,new THREE.Vector3());return hit&&a.distanceTo(hit)>1e-6&&a.distanceTo(hit)<len-1e-6;}
 for(let n=0;n<=100;n++){
  const e=n/100,doors=[];
  for(const g of mains)for(const d of g.doors){c.g=g;c.d=d;c.e=e;const open=directDoorOpen(g,d,e);for(const p of d.mesh){const v=p.vertices.map(p=>{c.p=p;c.open=open;return new THREE.Vector3(...directDoorPoint(d,p,open));});for(let i=1;i<v.length-1;i++)doors.push(new THREE.Triangle(v[0],v[i],v[i+1]));}}
  for(const g of mains)for(const p of g.mesh){
   const v=p.vertices.map(p=>new THREE.Vector3(...point(g,p,e)));
   for(let i=1;i<v.length-1;i++){const tri=new THREE.Triangle(v[0],v[i],v[i+1]);for(const d of doors){
    const tb=tri._bounds||(tri._bounds=new THREE.Box3().setFromPoints([tri.a,tri.b,tri.c])),db=d._bounds||(d._bounds=new THREE.Box3().setFromPoints([d.a,d.b,d.c]));if(!tb.intersectsBox(db))continue;
    const hit=crosses(tri.a,tri.b,d)||crosses(tri.b,tri.c,d)||crosses(tri.c,tri.a,d)||crosses(d.a,d.b,tri)||crosses(d.b,d.c,tri)||crosses(d.c,d.a,tri);
    assert.ok(!hit,'main assembly intersects door at extension '+e);
   }}
  }
 }
}
});

test('MD-82 doors hinge outside the entire deployed wheel pack, which retracts inboard',()=>{
 for(const g of flights[4].gears.filter(g=>g.kind==='main')){
  const d=g.doors[0],outer=Math.max(...g.mesh.filter(p=>p.gearPart==='tire').flatMap(p=>p.vertices.map(v=>v[2]*g.side)));
  assert.ok(d.pivot[2]*g.side>outer+.005,'outer door hinge clears deployed wheels');
  for(const w of g.wheels)assert.ok(Math.abs(point(g,w.centre,0)[2])<Math.abs(w.centre[2]),'wheel folds toward centre');
 }
});

test('MD-82 outer main fairing matches isolated GLB deployed component bounds',()=>{
 for(const g of flights[4].gears.filter(g=>g.kind==='main')){
  const d=g.doors[0],vertices=d.mesh[0].vertices.map(p=>{c.d=d;c.p=p;return vm.runInContext('gearDoorPoint(d,p,1)',c);});
  const extent=k=>[Math.min(...vertices.map(v=>k===2?Math.abs(v[k]):v[k])),Math.max(...vertices.map(v=>k===2?Math.abs(v[k]):v[k]))];
  close(extent(0)[0],-.319991,.001,'door aft');close(extent(0)[1],-.089512,.001,'door forward');
  close(extent(1)[0],.183357,.001,'door lower');close(extent(1)[1],.278847,.001,'door upper');
  close(extent(2)[1],.54803,.001,'door lateral');
 }
});

test('ATR main gear has closing doors; wheels stow fully before doors close',()=>{
 for(const g of flights[2].gears.filter(g=>g.kind==='main')){
  assert.equal(g.bay.exposed,false);assert.equal(g.doors.length,1);
  for(let i=0;i<=100;i++){const e=i/100,state=pose(g,e);if(state.doorOpen<1-1e-9&&e<.5)close(state.travel,1,1e-10,'wheel must finish retracting before door closes');}
  close(pose(g,0).doorOpen,0,1e-12,'fully up doors closed');close(pose(g,1).doorOpen,1,1e-12,'down doors open');
 }
});
