const projectRoot=require('node:path').resolve(__dirname,'..');
// Write the interactive scene as a self-contained glTF 2.0 binary.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({atob});
for(const file of ['airport-landscape.js','airport-region.js','airport-site.js','airport-geometry.js','airport-details.js']){
 vm.runInContext(fs.readFileSync(path.join(projectRoot,'js',file),'utf8'),context,{filename:file});
}
const {siteGroups,flights,state,apronTraffic}=vm.runInContext(
 '({siteGroups,flights,state,apronTraffic})',context);
const doc={
 asset:{version:'2.0',generator:'Coastal airport scene exporter'},scene:0,
 scenes:[{name:'Coastal Airport',nodes:[0]}],
 nodes:[{name:'Airport · estimated scale',scale:[7.2,7.2,7.2],children:[]}],
 meshes:[],materials:[],buffers:[],bufferViews:[],accessors:[],
 animations:[{name:'Airport operations · 10 s',samplers:[],channels:[]}]
};
const chunks=[];
let length=0;
function view(data,target){
 const bytes=Buffer.isBuffer(data)?data:Buffer.from(data.buffer,data.byteOffset,data.byteLength);
 const id=doc.bufferViews.length;
 doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:bytes.length,...(target?{target}:{})});
 const padding=(4-bytes.length%4)%4;
 chunks.push(bytes,Buffer.alloc(padding));length+=bytes.length+padding;
 return id;
}
function accessor(values,type,bounds=false,target){
 const width={SCALAR:1,VEC2:2,VEC3:3}[type];
 const data=Float32Array.from(values);
 const entry={bufferView:view(data,target),componentType:5126,count:data.length/width,type};
 if(bounds){
  entry.min=Array(width).fill(Infinity);entry.max=Array(width).fill(-Infinity);
  data.forEach((n,i)=>{const j=i%width;entry.min[j]=Math.min(entry.min[j],n);entry.max[j]=Math.max(entry.max[j],n)});
 }
 return doc.accessors.push(entry)-1;
}
for(const name of ['Terrain','Paint and concrete','Glazing','Metal','Water']){
 doc.materials.push({name,doubleSided:true,pbrMetallicRoughness:{
  metallicFactor:name==='Metal'?.4:0,roughnessFactor:name==='Water'?.18:name==='Glazing'?.23:name==='Metal'?.48:.9
 }});
}
const cache=new WeakMap();
function meshId(mesh,name){
 if(cache.has(mesh))return cache.get(mesh);
 const parts=new Map();
 for(const {vertices,material=0,color,layer} of mesh){
  const key=material===4?4:material===2?2:material===3?3:1;
  if(!parts.has(key))parts.set(key,{pos:[],norm:[],rgb:[]});
  const part=parts.get(key);
  const rgb=[1,3,5].map(k=>parseInt(color.slice(k,k+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  for(let i=1;i<vertices.length-1;i++){
   const [a,b,c]=[vertices[0],vertices[i],vertices[i+1]];
   const u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]);
   const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   const magnitude=Math.hypot(...normal);if(magnitude<1e-9)continue;
   const normalized=normal.map(n=>n/magnitude);
   for(const [x,y,z] of [a,b,c]){
    part.pos.push(x,y+(layer<3?layer*.012:0),z);part.norm.push(...normalized);
    part.rgb.push(...rgb);
   }
  }
 }
 const primitives=[];
 for(const [material,p] of parts){
  const attr={POSITION:accessor(p.pos,'VEC3',true,34962),NORMAL:accessor(p.norm,'VEC3',false,34962)};
  if(p.rgb.length)attr.COLOR_0=accessor(p.rgb,'VEC3',false,34962);
  primitives.push({material,attributes:attr});
 }
 const id=doc.meshes.push({name,primitives})-1;cache.set(mesh,id);return id;
}
function node(item){
 const angle=item.angle||0;
 const id=doc.nodes.push({name:item.name,mesh:meshId(item.mesh,item.name),
  translation:[item.x||0,item.y||0,item.z||0],rotation:[0,-Math.sin(angle/2),0,Math.cos(angle/2)]})-1;
 doc.nodes[0].children.push(id);return id;
}
const animation=doc.animations[0];
function track(id,path,input,values,interpolation='LINEAR'){
 const sampler=animation.samplers.push({input,output:accessor(values,'VEC3'),interpolation})-1;
 animation.channels.push({sampler,target:{node:id,path}});
}
siteGroups.forEach(node);
const times=Array.from({length:301},(_,i)=>i/30);
const timeId=accessor(times,'SCALAR',true);
for(const item of apronTraffic(0)){
 const id=node(item);
 if(item.name==='Baggage train')track(id,'translation',timeId,times.flatMap(t=>{
  const v=apronTraffic(t).find(obj=>obj.name===item.name);return [v.x,0,v.z];
 }));
}
flights.forEach((f,i)=>{
 const init=state(i,0);
 const id=node({name:f.id+' · '+f.model,mesh:f.mesh,...init,angle:init.dir===1?0:Math.PI});
 track(id,'translation',timeId,times.flatMap(t=>{const s=state(i,t);return [s.x,s.y,s.z]}));
 if(i!==2){
  const initial=i===0?1:0;
  doc.nodes[id].scale=[initial,initial,initial];
  track(id,'scale',accessor([0,4.8,10],'SCALAR',true),
   [initial,1-initial,1-initial].flatMap(v=>[v,v,v]),'STEP');
 }
});
doc.buffers=[{byteLength:length}];
const json=Buffer.from(JSON.stringify(doc));
const text=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const header=Buffer.alloc(20);
header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+text.length+length,8);
header.writeUInt32LE(text.length,12);header.write('JSON',16);
const bin=Buffer.alloc(8);bin.writeUInt32LE(length);bin.write('BIN',4);
fs.writeFileSync(path.join(projectRoot,'coastal-airport.glb'),Buffer.concat([header,text,bin,...chunks]));
console.log(doc.nodes.length+' scene nodes, '+animation.channels.length+' animation channels, '+length+' binary bytes');

