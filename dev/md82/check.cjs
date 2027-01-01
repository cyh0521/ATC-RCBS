const fs=require('fs'),vm=require('vm'),assert=require('assert');
async function check(view){
 const loaded=[],c=vm.createContext({buildSite(){},structuredClone,atob,TextDecoder,console,setTimeout,requestAnimationFrame:fn=>fn()});
 function load(p){loaded.push(p);vm.runInContext(fs.readFileSync(p,'utf8'),c,{filename:p})}
 c.document={createElement:()=>({}),head:{append(s){load(s.src.split('?')[0].replace(/^\.\.\//,''));s.onload()}}};
 load('js/fleet-variants.js');load(view?'viewer/assets/geometry-core.js':'js/airport-geometry-runtime.js');
 load(view?'viewer/model-loader.js':'js/aircraft/md-82/md-82.js');
 const baseline={};
 for(let variant of ['level','standard','v2','level'])for(let livery of ['fat','uland']){
  const f=vm.runInContext("({...fleetCatalog.find(f=>f.model==='MD-82')})",c);Object.assign(f,{variant,livery});c.flight=f;
  if(view)await vm.runInContext('FleetLoader.ensure(flight)',c);
  else f.mesh=vm.runInContext('aircraft(flight)',c);
  if(view&&variant==='v2'&&loaded.length===4)assert(loaded.at(-1).endsWith('/md-82.js'));
  const skin=f.cleanMesh.filter(p=>['fuselage','tailcap','aftVent'].includes(p.airframePart)).map(p=>p.vertices);
  for(const side of [-1,1])for(const sign of [-1,1,2]){
   const parts=f.cleanMesh.filter(p=>p.reverseDoor===sign&&side*p.vertices[0][2]>0);
   assert(parts.length>0,'Missing reverse door or sliding pin');
  }
  const key='MD-82';
  assert.equal(vm.runInContext("FleetVariants.list('MD-82').length",c),1);
  assert.equal(vm.runInContext('FleetVariants.normalizeFlight(flight).variant',c),'standard');
  assert.equal(f.cleanMesh.filter(p=>p.airframePart==='tailcap').length,64);
  assert.equal(f.cleanMesh.filter(p=>p.airframePart==='aftVent').length,28);
  const rudder=f.surfaces.find(s=>s.type==='rudder');
  const hinge=rudder.mesh.filter(p=>p.airframePart==='rudderHinge');
  assert(hinge.length>0&&hinge.every(p=>!p.texKey),'Missing unpainted rudder hinge');
  const signature=JSON.stringify([skin,rudder.hingeEnds,rudder.mesh.map(p=>p.vertices)]);
  if(baseline[key]!==undefined)assert(signature===baseline[key],'Fuselage or rudder changed between builds: '+variant);
  baseline[key]=signature;
  const poses=[0,.5,1].map(e=>vm.runInContext('landingGearMesh(flight,'+e+')',c));
  assert.deepStrictEqual([f.gears.length,f.surfaces.length,f.rotors.length],[3,27,2]);
  for(const leg of f.gears.filter(g=>g.kind==='main')){
   c.mainLeg=leg;
   for(const w of vm.runInContext('landingWheelPolygons(mainLeg)',c)){
    assert(w.polys.some(p=>p.gearPart==='hub'));
    const points=w.polys.filter(p=>p.gearPart==='tire').flatMap(p=>p.vertices);
    for(let i=0;i<36;i++){
     const a=i*Math.PI/18,[x,y]=w.centre;
     const bottom=Math.min(...points.map(([u,v])=>y+(u-x)*Math.sin(a)+(v-y)*Math.cos(a)));
     assert(Math.abs(bottom)<.003,'MD-82 main wheel runout '+bottom);
    }
   }
  }
  for(const rotor of f.rotors){
   const blades=rotor.mesh.filter(p=>p.airframePart==='fanBlade');
   assert.equal(new Set(blades.map(p=>p.bladeIndex)).size,34);
  }
  for(let p of f.mesh.concat(...poses,...f.rotors.map(r=>r.mesh),...f.surfaces.map(s=>s.mesh)))for(let v of p.vertices)assert(v.every(Number.isFinite));
  console.log(view,variant,livery,f.mesh.length,f.rotors[0].mesh.length,poses.map(m=>m.length).join('/'));
  if(view&&variant==='v2'&&livery==='fat'&&!check.first){assert(!loaded.some(p=>p.endsWith('/md82.js')));check.first=true}
 }
 console.log(loaded);
}
check(true).then(()=>check(false)).catch(e=>{console.error(e);process.exitCode=1})