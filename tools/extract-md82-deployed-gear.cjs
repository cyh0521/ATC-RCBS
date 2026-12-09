const projectRoot=require('node:path').resolve(__dirname,'..');
const fs=require('fs'),r=require('./measure-md82.cjs');const out={nose:[],left:[],right:[],noseDoors:[],noseSurround:[],mainDoors:[]},seen=new Set();for(const p of r.parts)for(let i=0;i<p.idx.length;i+=3){const vertices=p.idx.slice(i,i+3).map(j=>p.pts[j]);let group;if([2,3,7,11,20].includes(p.id)){const centre=vertices.reduce((a,v)=>a+v[0]/3,0);group=centre>1?'nose':vertices.reduce((a,v)=>a+v[2],0)<0?'left':'right';}else if([0,8,10].includes(p.id)&&vertices.every(v=>v[0]>2.60&&v[0]<2.94&&v[1]<.217&&Math.abs(v[2])<.12))group=vertices.every(v=>v[0]>2.763&&v[0]<2.853&&v[1]>.118&&v[1]<.175&&Math.abs(v[2])>.048&&Math.abs(v[2])<.064)?'noseDoors':'noseSurround';if(!group)continue;const key=group+vertices.map(v=>v.join(',')).sort().join('|');if(seen.has(key))continue;seen.add(key);let tire=p.id===2;out[group].push({...(group==='noseSurround'?{airframePart:'fuselage'}:{}),vertices,color:group.startsWith('noseD')||group==='noseSurround'?'#d91e26':tire?'#242c30':'#a6b4ba',layer:3,material:tire?3:2,smooth:group!=='noseDoors',gearPart:group==='noseDoors'?'door':tire?'tire':'reference',sourcePart:'MD82Source'+group});}
out.mainDoors=require('./extract-md82-main-doors.cjs').map(vertices=>({vertices,color:'#d91e26',layer:3,material:3,gearPart:'door',sourcePart:'MD82SourceMainDoor'}));const keyOf=v=>v.map(p=>p.map(n=>n.toFixed(7)).join(',')).sort().join('|');
const doorKeys=new Set(out.noseDoors.concat(out.mainDoors).map(p=>keyOf(p.vertices)));
out.surround=[];const surfaceKeys=new Set();
for(const p of r.parts.filter(p=>![2,3,7,11,20].includes(p.id)))for(let i=0;i<p.idx.length;i+=3){
 const vertices=p.idx.slice(i,i+3).map(j=>p.pts[j]),key=keyOf(vertices);
 if(doorKeys.has(key)||surfaceKeys.has(key))continue;
 if(!vertices.some(v=>(v[0]>2.45&&v[1]<.4&&Math.abs(v[2])<.3)||(v[0]>-.8&&v[0]<.5&&v[1]<.5&&Math.abs(v[2])<.9)))continue;
 surfaceKeys.add(key);const body=[0,1,8,10].includes(p.id),z=vertices.reduce((a,v)=>a+Math.abs(v[2])/3,0);
 out.surround.push({vertices,color:body||z<.27?'#d91e26':'#b8c4c5',layer:3,material:3,smooth:true,airframePart:body?'fuselage':z>.27?'fixed':'fairing',referenceNode:p.name});
}
const f=projectRoot+'/js/airport-geometry.js';let s=fs.readFileSync(f,'utf8'),a=s.indexOf('const md82ReferenceGear='),b=s.indexOf(';',a);s=s.slice(0,a)+'const md82ReferenceGear='+JSON.stringify(out)+s.slice(b);fs.writeFileSync(f,s);console.log(Object.fromEntries(Object.entries(out).map(([k,v])=>[k,v.length])));
