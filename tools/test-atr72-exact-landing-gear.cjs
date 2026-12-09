const projectRoot=require('node:path').resolve(__dirname,'..');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parts}=require('./measure-atr72.cjs'),c=vm.createContext({atob});for(const n of ['airport-landscape','airport-region','airport-site','airport-geometry'])vm.runInContext(fs.readFileSync(`${projectRoot}/js/${n}.js`,'utf8'),c);
const f=vm.runInContext('flights[2]',c),actual=vm.runInContext('landingGearMesh(flights[2],1)',c);
test('ATR deployed landing gear preserves every source triangle and vertex',()=>{
 const names=[...new Set(actual.map(p=>p.sourcePart))];assert.equal(names.length,23);
 let count=0,maxError=0;
 for(const name of names){
  const source=parts.filter(p=>p.name===name).flatMap(p=>Array.from({length:p.idx.length/3},(_,i)=>p.idx.slice(i*3,i*3+3).map(j=>p.pts[j])));
  const output=actual.filter(p=>p.sourcePart===name);assert.equal(output.length,source.length,name);
  source.forEach((tri,i)=>tri.forEach((v,j)=>v.forEach((x,k)=>{maxError=Math.max(maxError,Math.abs(x-output[i].vertices[j][k]));})));count+=source.length;
 }
 assert.equal(count,9204);assert.ok(maxError<1e-12,'source vertex error '+maxError);
});
test('both ATR liveries use exact deployment including all source door parts',()=>{
 for(const index of [2,3]){c.index=index;const gears=vm.runInContext('flights[index].gears',c);assert.ok(gears.every(g=>g.exactDeployed));assert.equal(gears[0].doors.length,4);assert.equal(gears[1].doors.length,2);assert.equal(gears[2].doors.length,2);}
});
