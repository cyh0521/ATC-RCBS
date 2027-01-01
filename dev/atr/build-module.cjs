const fs = require('node:fs');
const THREE = require('../../vendor/three.min.js');
const path = require('node:path');
const {parts,bounds,islands,slice,chains} = require('./source.cjs');
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const mean=([a,b])=>(a+b)/2;
const mix=(a,b,t)=>a+(b-a)*t;
const byMaterial=(part,mat)=>islands(parts[part].faces.filter(f=>f.material===mat));
const [shell,belly,nose,root]=byMaterial('fuselage','livery');
const [mainBay,noseBay]=byMaterial('fuselage','darkmet');
const [wing,...tracks]=islands(parts.rightWingflex.faces);
const [aileron]=islands(parts.rightAileron.faces);
const flapParts=islands(parts.rightFlap.faces);
const [outerFlap,innerFlap]=flapParts.slice(-2);
// Compact indexed control patches for branched contours. Each stream stores
// signed deltas as 5-bit groups, with bit 5 marking continuation.
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function encode(values){
 let last=0,out='';
 for(const v of values){
  const delta=v-last;
  last=v;
  let u=delta<0?-2*delta-1:2*delta;
  while(u>=32){out+=alphabet[32+(u&31)];u>>>=5;}
  out+=alphabet[u];
 }
 return out;
}
function patch(faces){
 const ids=new Map(),xyz=[[],[],[]],indices=[];
 const normals=faces[0]?.normals?[[],[],[]]:[];
 for(const face of faces)for(const [i,p] of face.v.entries()){
  const q=p.map(v=>Math.round(v*1e5));
  // Keep split normals at hinges even when the edge positions coincide.
  const n=normals.length?face.normals[i].map(v=>Math.round(v*511)):[];
  const key=q.concat(n).join(',');
  if(!ids.has(key)){
   ids.set(key,ids.size);
   q.forEach((v,k)=>xyz[k].push(v));
   n.forEach((v,k)=>normals[k].push(v));
  }
  indices.push(ids.get(key));
 }
 return [...xyz,indices,...normals].map(encode);
}
const materialPatches=faces=>Object.fromEntries([...new Set(faces.map(f=>f.material))].map(m=>[m,patch(faces.filter(f=>f.material===m))]));
const span=(g,k)=>bounds(g)[k];
const stations=(g,k,n)=>{
 const [a,b]=span(g,k);
 return range(n,i=>mix(a+.000002,b-.000002,i/(n-1)));
};
function knots(g,k,step){
 const [a,b]=span(g,k);
 const values=g.flatMap(f=>f.v.map(p=>p[k])).sort((x,y)=>x-y);
 const out=[a+.000002];
 for(const q of values)if(q-out.at(-1)>step&&b-q>step)out.push(q);
 out.push(b-.000002);
 return out;
}

// Ray hits on the transverse section, with interpolation over door openings.
function radii(lines,y,z,n){
 const samples=range(n,i=>{
  const a=2*Math.PI*i/n,dy=Math.cos(a),dz=Math.sin(a);
  let hit=0;
  for(const [p,q] of lines){
   const u=q[1]-p[1],v=q[2]-p[2],det=dy*v-dz*u;
   if(Math.abs(det)<1e-11)continue;
   const t=((p[1]-y)*dz-(p[2]-z)*dy)/det;
   if(t>=-1e-6&&t<=1.000001)hit=Math.max(hit,((p[1]-y)*v-(p[2]-z)*u)/det);
  }
  return hit;
 });
 return samples.map((r,i)=>{
  if(r)return r;
  let a=1,b=1;
  while(a<n&&!samples[(i+n-a)%n])a++;
  while(b<n&&!samples[(i+b)%n])b++;
  return mix(samples[(i+n-a)%n],samples[(i+b)%n],a/(a+b));
 });
}
function radialSections(g,xs,n,centerZ){
 const rows=[];
 for(const x of xs){
  const lines=slice(g,0,x);
  if(!lines.length)continue;
  const [,,zRange]=bounds([{v:lines.flat()}]);
  const y=mean(span([{v:lines.flat()}],1)),z=centerZ??mean(zRange);
  const r=radii(lines,y,z,n);
  if(Math.max(...r)>0)rows.push([x,y,z,...r]);
 }
 return rows;
}
const tail=byMaterial('fuselage','clear')[0];
const aftParts=(node,m)=>byMaterial(node,m).filter(g=>span(g,0)[1]<-1.85).flat();
const lampBox=bounds(aftParts('access','lightwhite'));
const tailLamp={
 centre:lampBox.map(mean),radius:(lampBox[2][1]-lampBox[2][0])/2,
 glass:patch(tail),
 // Exclude the flat backing disk behind the source's two-triangle lamp.
 rim:patch(aftParts('fuselage','lightmet').filter(f=>!f.v.every(p=>Math.abs(p[0]-span(tail,0)[1])<.00002))),
 gasket:patch(aftParts('fuselage','rubber'))
};
const bodyFaces=[...shell,...nose,...parts.cargoDoor.faces.filter(f=>f.material==='livery'),
 ...parts.airstair.faces.filter(f=>f.material==='livery'),...parts.fuselage.faces.filter(f=>f.material==='window')];
function fuselage(){
 const rows=[];
 for(const x of knots(bodyFaces,0,.018).concat(stations(nose,0,12)).sort((a,b)=>a-b)){
  if(rows.length&&x-rows.at(-1)[0]<.0001)continue;
  const lines=slice(bodyFaces,0,x);
  if(!lines.length)continue;
  const [lo,hi]=span([{v:lines.flat()}],1);
  const cy=x>-.6&&x<1.35?parts.fuselage.origin[1]:(lo+hi)/2;
  const r=radii(lines,cy,0,48);
  // Lateral symmetry closes the passenger and cargo cutouts.
  for(let j=1;j<24;j++)r[j]=r[48-j]=Math.max(r[j],r[48-j]);
  rows.push([x,cy,0,...r]);
 }
 // The belly opening interrupts the cabin cylinder. Continue the adjacent
 // uninterrupted cabin section through the fairing.
 const cabin=rows.find(r=>r[0]>.58&&r[0]<1.15);
 for(const row of rows)if(row[0]>-.4&&row[0]<.56)row.splice(1,50,...cabin.slice(1));
 return rows;
}
function boundaries(g){
 const edges=new Map();
 for(const {v} of g)for(let i=0;i<3;i++){
  const edge=[v[i],v[(i+1)%3]],key=edge.map(p=>p.join(',')).sort().join('|');
  if(edges.has(key))edges.delete(key);else edges.set(key,edge);
 }
 return chains([...edges.values()]);
}
const outline=g=>boundaries(g)[0].slice(0,-1);
// Preserve both sides of each opening, including the concave door recess.
const openings=boundaries(belly).filter(v=>v.every(p=>p[1]<span(mainBay,1)[1] && p[0]>=span(mainBay,0)[0] && p[0]<=span(mainBay,0)[1]));
if(openings.length!==2)throw Error('Expected two main wheel openings');
function bladeControls(){
 const origin=parts.rightProp.origin;
 const blades=islands(parts.rightProp.faces);
 const blade=blades.find(g=>span(g,2)[1]===span(parts.rightProp.faces,2)[1]);
 return {origin,skin:materialPatches(blade),count:blades.length};
}
// A track consists of one wing island and one island on the movable flap.
// Pair by span, independent of GLB triangle order. Store one symmetric side.
function trackControls(){
 const bySpan=(a,b)=>mean(span(a,2))-mean(span(b,2));
 const fixed=tracks.filter(g=>g[0].material==='airfoil'&&mean(span(g,2))<span(outerFlap,2)[1]).sort(bySpan);
 const moving=flapParts.slice(0,-2).sort(bySpan);
 if(fixed.length!==4||moving.length!==4)throw Error('Expected four split flap tracks');
 return fixed.map((g,i)=>{
  const aft=moving[i],z=mean(span(aft,2));
  if(Math.abs(mean(span(g,2))-z)>.0001)throw Error('Unmatched flap track');
  const contains=panel=>span(panel,2)[0]<=z&&z<=span(panel,2)[1];
  if(contains(innerFlap)===contains(outerFlap))throw Error('Ambiguous flap attachment');
  return {z,panel:contains(innerFlap)?'flapInner':'flapOuter',fixed:patch(g),moving:patch(aft)};
 });
}
// Fit each suspension member along its principal axis and retain the measured
// change of diameter along that axis.
function member(g){
 const points=g.flatMap(f=>f.v),box=bounds(g);
 const center=box.map(mean);
 const delta=points.map(p=>p.map((v,k)=>v-center[k]));
 const dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);
 let axis=box.map(([a,b])=>b-a);
 for(let i=0;i<12;i++){
  const moment=range(3,k=>delta.reduce((s,p)=>s+dot(p,axis)*p[k],0));
  axis=moment.map(v=>v/Math.hypot(...moment));
 }
 const along=delta.map(p=>dot(p,axis));
 const ends=[Math.min(...along),Math.max(...along)].map(t=>center.map((v,k)=>v+t*axis[k]));
 const radii=delta.map((p,i)=>Math.hypot(...p.map((v,k)=>v-along[i]*axis[k]))).sort((a,b)=>a-b);
 return [...ends,radii[Math.floor(.72*radii.length)]];
}
function doorControl(name,angle){
 const {faces,origin}=parts[name];
 const axis=parts[name].world.elements.slice(8,11).map(v=>-v);
 return {pivot:origin,angle,axis,skin:materialPatches(faces)};
}
function landingGear(prefix,side){
 const nose=side===0;
 const wheels=islands(parts[prefix+'Wheel'].faces.filter(f=>f.material==='rough')).map(group=>{
  const box=bounds(group),centre=box.map(mean);
  const radius=(box[1][1]-box[1][0])/2;
  centre[1]=radius;
  const section=knots(group,2,.0025).map(z=>{
   const points=slice(group,2,z).flat();
   const r=Math.max(...points.map(v=>Math.hypot(v[0]-centre[0],v[1]-mean(box[1]))));
   return [z-centre[2],Math.min(radius,r)];
  });
  return {centre,radius,section};
 });
 const members=['Gear','Strut','Suspension',...(nose?['Yaw','SpringTop','SpringBottom']:[])].flatMap(suffix=>
  islands(parts[prefix+suffix].faces).filter(g=>g.length>=12).map(member));
 const doors=nose?['L','R'].flatMap((letter,i)=>[doorControl('noseDoor'+letter+'1',(i?-1:1)*Math.PI*.5),
  doorControl('noseDoor'+letter+'2',0)]):[doorControl(prefix+'Door1',-side*140*Math.PI/180),doorControl(prefix+'Door2',side*110*Math.PI/180)];
 const pivot=parts[prefix+'Gear'].origin.slice();
 pivot[1]=span(parts[prefix+'Gear'].faces,1)[1];
 const bay=bounds(nose?noseBay:mainBay);
 return {kind:nose?'nose':'main',model:'ATR 72-600',side,pivot,axis:nose?'z':'x',
  retractAngle:(nose?110:side*90)*Math.PI/180,doorDownOpen:true,wheels,doors,members,bay};
}
const hinges={};
for(const [key,name] of Object.entries({spoiler:'rightSpoiler',flapInner:'rightFlap',flapOuter:'rightFlap',aileron:'rightAileron',elevator:'elevator',rudder:'rudder'})){
 const part=parts[name];
 hinges[key]={origin:part.origin,axis:key==='rudder'?part.world.elements.slice(8,11):[0,0,1]};
}
const radialParts={spinner:radialSections(parts.rightCone.faces,stations(parts.rightCone.faces,0,12),24)};
// Preserve the overlapping wing lip, spoiler recess and trim cutout.
// Remove the shallow recess walls before closing the four forward apertures.
const forwardLoops=faces=>boundaries(faces).filter(r=>r.every(p=>p[0]>.4));
const inner=new Set(forwardLoops(belly).flat().map(p=>p.join()));
const firstPass=belly.filter(f=>!f.v.some(p=>inner.has(p.join())));
// The inner oval pair has a second step between the recess and skin.
const step=new Set(forwardLoops(firstPass).filter(r=>r.every(p=>Math.abs(p[2])<.11)).flat().map(p=>p.join()));
const outerSkin=firstPass.filter(f=>!f.v.some(p=>step.has(p.join())));
const skinNormals=new Map();
for(const f of outerSkin)f.v.forEach((p,i)=>skinNormals.set(p.join(),f.normals[i]));
const rims=forwardLoops(outerSkin);
if(rims.length!==4)throw Error('Unexpected forward fairing boundaries');
const patches={
 wing:materialPatches(wing),spoiler:patch(parts.rightSpoiler.faces),
 flapInner:patch(innerFlap),flapOuter:patch(outerFlap),
 aileron:patch(aileron),trim:patch(parts.trimAR.faces),
 root:patch(root),belly:patch(outerSkin),liner:patch(mainBay),
 horizontal:patch(parts.horiStab.faces),
 elevator:patch([...islands(parts.elevator.faces).filter(g=>span(g,2)[0]>0).flat(),...parts.trimER.faces]),
 inserts:patch(rims.flatMap(r=>{
  // Face the underside outward so shared edge normals agree with the skin.
  const area=r.slice(1).reduce((sum,p,i)=>sum+r[i][0]*p[2]-p[0]*r[i][2],0);
  if(area<0)r.reverse();
  const centre=range(3,k=>r.slice(1).reduce((sum,p)=>sum+p[k],0)/(r.length-1));
  const normals=r.map(p=>skinNormals.get(p.join()));
  if(normals.some(n=>n[1]>-.6))throw Error('Forward fairing still touches a recess wall');
  const average=new THREE.Vector3();
  for(const n of normals.slice(1))average.add(new THREE.Vector3(...n));
  const mid=average.normalize().toArray();
  return r.slice(1).map((p,i)=>({v:[r[i],p,centre],normals:[normals[i],normals[i+1],mid]}));
 })),
 fin:materialPatches(parts.vertStab.faces),rudder:materialPatches([...parts.rudder.faces,...parts.trimR.faces]),
 engine:materialPatches(parts.rightEngine.faces)};
const lights=['rightWingflex','leftWingflex'].map((name,i)=>bounds(byMaterial(name,i?'lightred':'lightgreen')[0]));
// Sample the centreline at both edges of the beacon foot, not the
// maximum height of the entire wing fairing.
const beacon=[-.032,-.010].map(x=>{
 const hits=slice(root,0,x).filter(([a,b])=>a[2]*b[2]<=0&&a[2]!==b[2]);
 return [x,Math.max(...hits.map(([a,b])=>mix(a[1],b[1],a[2]/(a[2]-b[2]))))];
});
// Sample the visible skin at the panel breaks. Keep both shoulders of
// each bevel on the local airfoil, including where the spoiler steps up.
function seam(faces,start,end,width,n=8){
 const height=(x,z)=>{
  let y=-Infinity;
  for(const {v:[a,b,c]} of faces){
   const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2];
   const det=dx*ez-dz*ex;
   if(Math.abs(det)<1e-12)continue;
   const u=((x-a[0])*ez-(z-a[2])*ex)/det,v=((z-a[2])*dx-(x-a[0])*dz)/det;
   if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)y=Math.max(y,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));
  }
  if(!Number.isFinite(y))throw Error('No wing skin at '+[x,z]);
  return y;
 };
 const along=Math.abs(end[1]-start[1])>Math.abs(end[0]-start[0]);
 return range(n,i=>{
  const [x,z]=start.map((v,k)=>mix(v,end[k],i/(n-1)));
  const u=x+(along?width:0),w=z+(along?0:width);
  return [x,height(x,z),z,u,height(u,w),w];
 });
}
const upperWing=[...wing,...parts.rightSpoiler.faces];
const seams={
 fixed:[
  seam(wing,[.042,.210],[.047,1.2324],.007,20),
  seam(upperWing,[.077,1.2326],[.078,1.4002],.012),
  seam(upperWing,[.044,1.2326],[.083,1.2326],.002),
  seam(upperWing,[.042,1.3978],[.084,1.3978],.002),
  seam(wing,[.0835,1.4006],[.0835,1.841],.0025)
 ],
 flapInner:[seam(innerFlap,[-.051,.648],[.003,.648],.004)],
 flapOuter:[seam(outerFlap,[-.051,.654],[.003,.654],.003)],
 aileron:[
  seam(parts.trimAR.faces,[.002,1.401],[.011,1.611],.002),
  seam(parts.trimAR.faces,[-.005,1.618],[.012,1.618],.003)
 ]
};
const controls={seams,beacon,lights,tailLamp,body:fuselage(),patches,openings,hinges,
 panes:byMaterial('fuselage','window').map(outline),radialParts,blade:bladeControls(),
 tracks:trackControls(),
 aileronBracket:{
  fixed:patch(tracks.find(g=>g[0].material==='airfoil'&&mean(span(g,2))>span(outerFlap,2)[1])),
  moving:patch(islands(parts.rightAileron.faces)[1])
 },
 gear:[landingGear('nose',0),landingGear('left',-1),landingGear('right',1)]};
// Transfer source shading to the new rings offline. Mirror the half-section
// about its own centreline, matching the symmetric loft at runtime.
function loftNormals(rows,faces,sectors){
 const triangles=faces.map(({v,normals})=>({
  tri:new THREE.Triangle(...v.map(p=>new THREE.Vector3(...p))),
  normals:normals.map(n=>new THREE.Vector3(...n))
 }));
 const channels=[[],[],[]],hit=new THREE.Vector3(),weights=new THREE.Vector3();
 function sample(row,j){
  const [x,y,z,...r]=row;
  const angle=j*2*Math.PI/sectors,t=Math.abs(j)*r.length/sectors,k=Math.floor(t);
  const radius=mix(r[k],r[k+1],t-k);
  return new THREE.Vector3(x,y+radius*Math.cos(angle),z+radius*Math.sin(angle));
 }
 for(let i=0;i<rows.length;i++)for(let j=0;j<=sectors/2;j++){
  const point=sample(rows[i],j);
  const tangent=sample(rows[i],j+1).sub(sample(rows[i],j-1));
  const along=sample(rows[Math.min(rows.length-1,i+1)],j).sub(sample(rows[Math.max(0,i-1)],j));
  const outward=tangent.cross(along).normalize();
  let best=Infinity,normal=outward.clone();
  for(const {tri,normals} of triangles){
   tri.closestPointToPoint(point,hit);
   const d=point.distanceToSquared(hit);
   if(!(d<best))continue;
   tri.getBarycoord(hit,weights);
   const n=normals[0].clone().multiplyScalar(weights.x).addScaledVector(normals[1],weights.y).addScaledVector(normals[2],weights.z).normalize();
   // Reject normals from recessed window edges and the radome's end wall.
   if(n.dot(outward)<.96||d>.0004)continue;
   best=d;normal=n;
  }
  normal.lerp(outward,.25);
  if(j===0||j===sectors/2)normal.z=0;
  normal.normalize().toArray().forEach((v,i)=>channels[i].push(Math.round(v*511)));
 }
 return channels.map(encode);
}
controls.normals={
 body:loftNormals(controls.body,bodyFaces,72),
 spinner:loftNormals(radialParts.spinner,parts.rightCone.faces,24)
};
const json=JSON.stringify(controls,(_,v)=>{
 if(typeof v!=='number')return v;
 if(!Number.isFinite(v))throw Error('Invalid measured control');
 return Math.round(v*1e5)/1e5;
});
const runtime=fs.readFileSync(path.join(__dirname,'runtime.js'),'utf8');
const output='// Generated by node dev/atr/build-module.cjs from ATR 72-600.glb.\nconst Atr72V2Controls = '+json+';\n'+runtime;
fs.writeFileSync(path.resolve(__dirname,'../../js/aircraft/atr72-600/atr72-600.js'),output);
console.log('GLB nodes',Object.keys(parts).length,'bytes',Buffer.byteLength(output),
 'sections',controls.body.length,radialParts.spinner.length,
 'wheels',controls.gear.map(g=>g.wheels.length),'panes',controls.panes.map(p=>p.length));
