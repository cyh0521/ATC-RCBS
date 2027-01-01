const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'../..',p),'utf8');
const c=vm.createContext({atob,structuredClone,console,performance,buildSite(){}});c.window=c;
for(const p of ['js/fleet-variants.js','js/fleet-paints.js','missions/introductory.js','js/airport-geometry-runtime.js','js/aircraft/atr72-600/atr72-600.js'])vm.runInContext(read(p),c,{filename:p});
const rows=vm.runInContext(`flights.filter(f=>f.model==='ATR 72-600').flatMap(base=>[...new Set([base.livery,'uni','mandarin'])].map(livery=>({...base,livery}))).map(f=>{
 const t=performance.now(), mesh=aircraft(f);
 for(const amount of [0,.25,.5,.75,1]){
  if(!landingGearMesh(f,amount).every(p=>p.vertices.flat().every(Number.isFinite)))throw Error('Invalid gear pose '+amount);
 }
 // Four split fairings per wing, two moving halves per flap panel.
 for(const side of [-1,1]){
  const count=mesh=>mesh.filter(p=>p.airframePart==='flapTrack'&&side*p.vertices[0][2]>0).length;
  const has=(polys,name)=>polys.some(p=>p.airframePart===name&&side*p.vertices[0][2]>0);
  const aileron=f.surfaces.find(s=>s.type==='aileron'&&s.side===side);
  if(!has(aileron.mesh,'atrV2trim')||!has(aileron.mesh,'panelEdge')||!has(f.surfaces.find(s=>s.type==='spoiler'&&s.side===side).mesh,'spoiler')||
     !has(f.cleanMesh,'panelEdge'))throw Error('Missing upper wing details');
  const flaps=f.surfaces.filter(s=>s.side===side&&s.type==='flap');
  if(count(f.cleanMesh)!==4*172||count(f.stowedExterior)!==4*172||
     flaps.length!==2||flaps.some(s=>count(s.mesh)!==2*172||!has(s.mesh,'panelEdge')))throw Error('Missing flap track geometry');
 }
 // Probe the outer skin itself, without counting the inner liner as a cover.
 function covered(polys,x,z){
  const side=(a,b)=>(b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]);
  return polys.some(({airframePart,vertices:v})=>{
   if(airframePart!=='fairing')return false;
   for(let i=2;i<v.length;i++){
    const a=v[0],b=v[i-1],c=v[i],d=[side(a,b),side(b,c),side(c,a)];
    if(Math.abs(d[0]+d[1]+d[2])>1e-10&&(Math.min(...d)>=-1e-10||Math.max(...d)<=1e-10))return true;
   }
   return false;
  });
 }
 for(const skin of [f.cleanMesh,f.stowedExterior]){
  if(!skin.every(p=>p.vertices.flat().every(Number.isFinite)))throw Error('Invalid exterior');
  for(let x=.08;x<.265;x+=.005)for(const z of [-.018,0,.018]){
   if(!covered(skin,x,z))throw Error('Open keel at '+x+','+z);
  }
 }
 for(const g of f.gears.filter(g=>g.side)){
  const outer=g.wheels.reduce((a,b)=>g.side*a.centre[2]>g.side*b.centre[2]?a:b);
  const [x,y,z]=gearTransformPoint(g,outer.centre,0);
  if(!g.exposedMain||covered(f.stowedExterior,x,z)||Math.abs(y-.114)>.004||
     Math.abs(x-.17)>.003||Math.abs(z-g.side*.088)>.003)throw Error('Incorrect main wheel seat');
  for(const skin of [f.cleanMesh,f.stowedExterior]){
   for(const off of [.095,.134])if(!covered(skin,.45,off*g.side))throw Error('Open forward fairing');
  }
 }
 for(const z of [-.15,.15]){
  if(covered(f.cleanMesh,.153,z)||!covered(f.stowedExterior,.153,z))throw Error('Incorrect well cover');
 }
 if(f.lod?.mesh || !f.surfaces.every(s=>s.mesh.length && s.hingeAxis.every(Number.isFinite)))throw Error('Unexpected aircraft configuration');
 return {id:f.id,livery:f.livery,ms:performance.now()-t,polys:mesh.length,triangles:mesh.reduce((n,p)=>n+p.vertices.length-2,0),
  stowedTriangles:f.stowedExterior.concat(f.rotors.flatMap(r=>r.mesh),f.surfaces.flatMap(s=>s.mesh)).reduce((n,p)=>n+p.vertices.length-2,0),
  finite:mesh.every(p=>p.vertices.flat().every(Number.isFinite)),rotors:f.rotors.length,surfaces:f.surfaces.map(s=>s.type),
  gear:f.gears.map(g=>({wheels:g.wheels.length,doors:g.doors.length,poses:[1,.5,0].map(x=>landingGearPose(g,x).angle),
   contacts:landingWheelPolygons(g).map(w=>w.groundGap)}))};
})`,c);
assert(rows.length>=2);
for(const f of rows){
 assert(f.finite);assert.equal(f.rotors,2);assert.equal(f.surfaces.length,11);
 assert.equal(f.gear.length,3);assert(f.gear.every(g=>g.wheels===2&&g.doors>0&&g.poses[1]!==0&&g.poses[2]!==g.poses[1]&&g.contacts.every(y=>Math.abs(y)<.001)));
}
console.table(rows.map(({gear,surfaces,...metrics})=>metrics));
