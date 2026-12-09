const projectRoot=require('node:path').resolve(__dirname,'..');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parts}=require('./measure-md82.cjs');
const c=vm.createContext({atob});for(const n of ['airport-landscape','airport-region','airport-site','airport-geometry'])vm.runInContext(fs.readFileSync(`${projectRoot}/js/${n}.js`,'utf8'),c);
const key=t=>t.map(v=>v.map(x=>x.toFixed(10)).join(',')).sort().join('|');
test('MD main wheel-side doors preserve the actual GLB panel triangles at full deployment',()=>{
 const expected=new Set();for(const p of parts.filter(p=>p.material==='md90a'||p.material==='material'))for(let i=0;i<p.idx.length;i+=3){const v=p.idx.slice(i,i+3).map(j=>p.pts[j]);if(v.every(v=>v[0]>-.23&&v[0]<-.09&&v[1]>.14&&v[1]<.28&&Math.abs(v[2])>.35&&Math.abs(v[2])<.461&&Math.abs(v[1]+Math.abs(v[2])-.608)<.021))expected.add(key(v));}
 const actual=vm.runInContext('flights[4].gears.filter(g=>g.kind==="main").flatMap(g=>g.doors.flatMap(d=>d.mesh.map(p=>p.vertices.map(v=>gearDoorPoint(d,v,1)))))',c);
 assert.equal(actual.length,24);assert.equal(expected.size,24);for(const t of actual)assert.ok(expected.has(key(t)),'panel must match source, not flap-track fairing');
});
