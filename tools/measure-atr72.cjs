const projectRoot=require('node:path').resolve(__dirname,'..');
// Offline GLB measurement only; no GLB data is imported by the game.
const fs=require('node:fs'),path=require('node:path'),THREE=require('../vendor/three.min.js');
const file=path.join(projectRoot,'glb/ATR 72-600/source/ATR 72-600.glb'),b=fs.readFileSync(file);
if(b.readUInt32LE(0)!==0x46546c67||b.readUInt32LE(4)!==2)throw Error('Expected GLB v2');
let g,bin;for(let o=12;o<b.length;){const n=b.readUInt32LE(o),type=b.readUInt32LE(o+4);if(type===0x4e4f534a)g=JSON.parse(b.toString('utf8',o+8,o+8+n));if(type===0x004e4942)bin=b.subarray(o+8,o+8+n);o+=8+n;}
function accessor(i){
 const a=g.accessors[i],v=g.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
 if(a.sparse||!n||a.normalized)throw Error('Unsupported accessor');
 const [size,read]={5121:[1,'readUInt8'],5123:[2,'readUInt16LE'],5125:[4,'readUInt32LE'],5126:[4,'readFloatLE']}[a.componentType]||[];
 if(!read)throw Error('Unsupported component type');
 return Array.from({length:a.count},(_,j)=>Array.from({length:n},(_,k)=>bin[read]((v.byteOffset||0)+(a.byteOffset||0)+j*(v.byteStride||size*n)+k*size)));
}
const raw=[];
function visit(i,parent){const n=g.nodes[i],m=new THREE.Matrix4();if(n.matrix)m.fromArray(n.matrix);else m.compose(new THREE.Vector3(...(n.translation||[0,0,0])),new THREE.Quaternion(...(n.rotation||[0,0,0,1])).normalize(),new THREE.Vector3(...(n.scale||[1,1,1])));m.premultiply(parent);
 if(n.mesh!==undefined)for(const [pi,p] of g.meshes[n.mesh].primitives.entries()){
  if((p.mode??4)!==4)throw Error('Only triangle primitives supported');
  const pts=accessor(p.attributes.POSITION).map(v=>new THREE.Vector3(...v).applyMatrix4(m).toArray());
  raw.push({name:n.name,primitive:pi,material:g.materials[p.material]?.name,pts,idx:p.indices===undefined?pts.map((_,j)=>j):accessor(p.indices).flat()});
 }
 for(const j of n.children||[])visit(j,m);
}
for(const i of g.scenes[g.scene||0].nodes)visit(i,new THREE.Matrix4());
function bounds(pts){return [0,1,2].map(k=>[Math.min(...pts.map(p=>p[k])),Math.max(...pts.map(p=>p[k]))]);}
const fuselage=raw.filter(p=>p.name==='fuselage'),bodyBounds=bounds(fuselage.flatMap(p=>p.pts));
const scale=3.77/(bodyBounds[0][1]-bodyBounds[0][0]),centerX=(bodyBounds[0][0]+bodyBounds[0][1])/2;
const ground=Math.min(...raw.filter(p=>/Wheel$/.test(p.name)).flatMap(p=>p.pts.map(v=>v[1])));
const parts=raw.map(p=>({...p,pts:p.pts.map(([x,y,z])=>[(x-centerX)*scale,(y-ground)*scale,z*scale])}));
function slice(axis,value,names,materials){const out=[];for(const p of parts.filter(p=>(!names||names.includes(p.name))&&(!materials||materials.includes(p.material))))for(let i=0;i<p.idx.length;i+=3){const t=p.idx.slice(i,i+3).map(j=>p.pts[j]);for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3];if((a[axis]<=value&&b[axis]>value)||(b[axis]<=value&&a[axis]>value)){const q=(value-a[axis])/(b[axis]-a[axis]);out.push(a.map((v,k)=>v+(b[k]-v)*q));}}}return out;}
// Envelope of one of six repeated blades in a radial plane. The largest
// empty angular interval separates blades; retain the complementary arc.
function radialEnvelope(polys,cy,cz,r){
 const angles=[],period=Math.PI/3;
 for(const p of polys)for(let i=0;i<p.vertices.length;i++){
  const a=p.vertices[i],b=p.vertices[(i+1)%p.vertices.length],y=a[1]-cy,z=a[2]-cz,dy=b[1]-a[1],dz=b[2]-a[2];
  const A=dy*dy+dz*dz,B=2*(y*dy+z*dz),C=y*y+z*z-r*r,D=B*B-4*A*C;
  if(A<1e-15||D<0)continue;
  for(const t of [(-B-Math.sqrt(D))/(2*A),(-B+Math.sqrt(D))/(2*A)])if(t>=0&&t<=1)angles.push(((Math.atan2(z+dz*t,y+dy*t)%period)+period)%period);
 }
 if(!angles.length)return null;angles.sort((a,b)=>a-b);let gap=-1,index=0;
 for(let i=0;i<angles.length;i++){const d=angles[(i+1)%angles.length]+(i===angles.length-1?period:0)-angles[i];if(d>gap){gap=d;index=i;}}
 const lo=angles[(index+1)%angles.length];return [lo,lo+period-gap];
}
function propellerEnvelope(r){const polys=[];for(const p of parts.filter(p=>p.name==='rightProp'))for(let i=0;i<p.idx.length;i+=3)polys.push({vertices:p.idx.slice(i,i+3).map(j=>p.pts[j])});return radialEnvelope(polys,.4652358,.5730997,r);}
if(require.main===module){console.log({scale,centerX,ground,bodyBounds});for(const name of [...new Set(parts.map(p=>p.name))])console.log(name,JSON.stringify(bounds(parts.filter(p=>p.name===name).flatMap(p=>p.pts))));}
module.exports={parts,slice,bounds,scale,centerX,ground,radialEnvelope,propellerEnvelope};
