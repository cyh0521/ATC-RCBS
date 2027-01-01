// Build from TWA cross sections and retained full precision landing gear and fittings.
const fs=require('fs'),vm=require('vm');
const dir='js/aircraft/md-82/',data=require('./hardware.json');
function pack(polys){
 const ids=new Map(),coords=[],indices=[],groups=[];
 for(const {vertices,...meta} of polys){
  if(vertices.length!==3)throw Error('Expected triangles');
  const key=JSON.stringify(meta);
  if(groups.at(-1)?.key!==key)groups.push({key,meta,count:0});
  groups.at(-1).count++;
  for(const point of vertices){
   const id=point.join(',');
   if(!ids.has(id)){ids.set(id,ids.size);coords.push(...point)}
   indices.push(ids.get(id));
  }
 }
 if(ids.size>65536)throw Error('Index overflow');
 const v=Buffer.alloc(coords.length*8),ix=Buffer.alloc(indices.length*2);
 coords.forEach((x,i)=>v.writeDoubleLE(x,i*8));
 indices.forEach((x,i)=>ix.writeUInt16LE(x,i*2));
 return [v.toString('base64'),ix.toString('base64'),groups.map(({meta,count})=>[meta,count])];
}
const gear=Object.fromEntries(Object.entries(data.md82ReferenceGear).map(([k,v])=>[k,pack(v)]));
function unpack([v,ix,groups]){
 const bytes=s=>new DataView(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
 const a=bytes(v),b=bytes(ix),pts=[],out=[];
 for(let i=0;i<a.byteLength;i+=24)pts.push([0,8,16].map(k=>a.getFloat64(i+k,true)));
 let pos=0;
 function next(){const index=b.getUint16(pos,true);pos+=2;return pts[index]}
 for(const [meta,count] of groups)for(let i=0;i<count;i++)out.push({vertices:[next(),next(),next()],...meta});
 return out;
}
const code=[
 '// Generated with node dev/md82/build-module.cjs. No legacy script required.',
 'const MD82Sections='+JSON.stringify(require('./sections.cjs'))+';',
 'const MD82TwaParts='+JSON.stringify(require('./twa.cjs').details())+';',
 fs.readFileSync(__dirname+'/geometry.js','utf8'),
 'const md82V2Data=(()=>{',
 unpack.toString(),
 ' let cached; return ()=>{',
 ' if(cached)return cached;',
 ' const packed='+JSON.stringify(gear)+';',
 ' return cached={md82ReferenceGear:Object.fromEntries(Object.entries(packed).map(([k,v])=>[k,unpack(v)])),',
 ' md82ActualMainDoors:'+JSON.stringify(data.md82ActualMainDoors)+',',
 ' fittings:'+JSON.stringify(data.fittings)+'};',
 ' };})();'
].join('\n');
const decoded=vm.runInNewContext(code+'\nmd82V2Data()',{atob});
require('assert').deepStrictEqual(JSON.parse(JSON.stringify(decoded)),JSON.parse(JSON.stringify(data)));
console.log('Lossless round trip:',Buffer.byteLength(code),'bytes');
fs.writeFileSync(dir+'md-82.js',code);
