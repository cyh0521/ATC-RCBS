const fs=require('fs'),vm=require('vm'),assert=require('assert');
async function check(view){
 const c=vm.createContext({atob,structuredClone,performance,console,buildSite(){},setTimeout,requestAnimationFrame:fn=>fn()});c.window=c;
 const load=p=>vm.runInContext(fs.readFileSync(p,'utf8'),c,{filename:p});
 c.document={createElement:()=>({}),head:{append(s){try{load(s.src.split('?')[0].replace(/^\.\.\//,''));s.onload()}catch(e){console.error(e);s.onerror()}}}};
 load('js/fleet-variants.js');
 load(view?'viewer/assets/geometry-core.js':'js/airport-geometry-runtime.js');
 if(view)load('viewer/model-loader.js');
 else for(const p of ['a321-200/a321-200','atr72-600/atr72-600','b737-800/b737-800','md-82/md-82'])load('js/aircraft/'+p+'.js');
 const cases=vm.runInContext("fleetCatalog.flatMap(f=>FleetVariants.list(f.model).map(v=>({...f,variant:v.id})))",c);
 const seen=new Set();
 for(const f of cases){
  const key=f.model+' '+f.variant;if(seen.has(key))continue;seen.add(key);
  c.f=f;
  if(view)await vm.runInContext('FleetLoader.ensure(f)',c);
  else f.mesh=vm.runInContext('aircraft(f)',c);
  assert(f.mesh.length>0&&f.cleanMesh.length>0);
  assert(f.mesh.every(p=>p.vertices.flat().every(Number.isFinite)));
  for(const n of [0,.5,1])assert(vm.runInContext('landingGearMesh(f,'+n+')',c).every(p=>p.vertices.flat().every(Number.isFinite)));
  console.log(view?'Viewer':'Game',key,'OK');
 }
 assert(seen.size>=5);
}
check(process.argv.includes('--viewer')).catch(e=>{console.error(e);process.exitCode=1});

