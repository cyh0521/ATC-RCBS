const projectRoot=require('node:path').resolve(__dirname,'..');
const fs=require('node:fs'),path=require('node:path'),{parts}=require('./measure-md82.cjs');
const triangles=[],seen=new Set();
for(const p of parts.filter(p=>p.material==='md90a'||p.material==='material'))for(let i=0;i<p.idx.length;i+=3){const v=p.idx.slice(i,i+3).map(j=>p.pts[j]);if(!v.every(v=>v[0]>-.23&&v[0]<-.09&&v[1]>.14&&v[1]<.28&&Math.abs(v[2])>.35&&Math.abs(v[2])<.461&&Math.abs(v[1]+Math.abs(v[2])-.608)<.021))continue;const key=v.map(v=>v.map(x=>x.toFixed(7)).join(',')).sort().join('|');if(seen.has(key))continue;seen.add(key);triangles.push(v);}
const file=path.join(projectRoot,'js/airport-geometry.js'),begin='// BEGIN MD82 ACTUAL MAIN DOOR',end='// END MD82 ACTUAL MAIN DOOR';let s=fs.readFileSync(file,'utf8');const block=begin+'\nconst md82ActualMainDoors='+JSON.stringify(triangles)+';\n'+end;if(s.includes(begin))s=s.slice(0,s.indexOf(begin))+block+s.slice(s.indexOf(end)+end.length);else s=block+'\n'+s;fs.writeFileSync(file,s);console.log('actual main-door unique triangles',triangles.length);
module.exports=triangles;
