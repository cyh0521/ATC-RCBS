// Measured TWA cross sections, with body incidence already in model space.
const MD82V2=(()=>{
 // Monotone cubic Hermite, using physical spacing even at the radome tip.
 function loft(rows,count=2){
  const out=[];
  const slope=(i,k)=>(rows[i+1][k]-rows[i][k])/(rows[i+1][0]-rows[i][0]);
  function tangent(i,k){
   if(!i)return slope(0,k);
   if(i===rows.length-1)return slope(i-1,k);
   const a=slope(i-1,k),b=slope(i,k);
   return a*b>0?2*a*b/(a+b):0;
  }
  for(let i=0;i<rows.length-1;i++){
   const a=rows[i],b=rows[i+1],dx=b[0]-a[0];
   out.push(a);
   for(let j=1;j<count;j++){
    const t=j/count,q=1-t;
    out.push(a.map((v,k)=>k?v+(b[k]-v)*t*t*(3-2*t)+
     dx*t*q*(q*tangent(i,k)-t*tangent(i+1,k)):v+dx*t));
   }
  }
  return out.concat([rows.at(-1)]);
 }
 function body(){
  const rings=loft(MD82Sections);
  // Keep the straight barrel coplanar even at its joins with the tapered ends.
  const mid=MD82Sections.find(r=>r[0]===.16);
  const straight=x=>[x/6.25,mid[1]+(1-x)*Math.tan(.8*Math.PI/180),...mid.slice(2)];
  const result=rings.filter(r=>r[0]<-1.1/6.25||r[0]>2.4/6.25);
  for(let i=-11;i<=24;i++)result.push(straight(i/10));
  return result.sort((a,b)=>a[0]-b[0]);
 }
 function normal(shell,u,a){
  const l=shell(Math.max(-2.59/6.25,u-.001),a),r=shell(Math.min(.5,u+.001),a);
  const p=shell(u,a-.001),q=shell(u,a+.001);
  const y=q[2]-p[2],z=p[1]-q[1],x=-((r[1]-l[1])*y+(r[2]-l[2])*z)/(r[0]-l[0]);
  const d=Math.hypot(x,y,z);
  // The renderer expects a fourth component for the normal blend.
  // Keep its winding test and leave the cut wheel wells to the mesh normals.
  return [x/d,y/d,z/d,Math.cos(a)<-.48?0:.88];
 }
 // Indexed TWA details in aircraft coordinates. The engine centres differ by .005.
 function triangles(id,draw,dz=0){
  const {points,indices}=MD82TwaParts[id];
  const v=points.map(([x,y,z])=>[x,y,z+dz]);
  for(let i=0;i<indices.length;i+=3)draw([v[indices[i]],v[indices[i+1]],v[indices[i+2]]]);
 }
 function detail(face,id,part,color,dz=0){
  triangles(id,v=>face(v,color,3,3,{smooth:part!=='antenna',airframePart:part}),dz);
 }
 function pylon(face,side){
  // Keep the buried root fixed and shorten the span to the new cowl seat.
  triangles(side>0?831:819,v=>face(v.map(([x,y,z])=>
   [x,.48+(y-.47155)*.54,side*(.0841+(Math.abs(z)-.0841)*(.298-.0841)/(.3279-.0841))]),
   '#c5cfd0',3,3,{airframePart:'pylon'}));
 }
 // JT8D lower lip slopes downward towards the centre of the nacelle.
 const nacelle=loft([
  [-1.17076,.09785,.39898,.59468],[-1.175,.100,.3968,.5968],
  [-1.18,.102,.3944,.5984],[-1.2,.106,.3858,.5978],
  [-1.3,.109,.3662,.5976],[-1.4,.10965,.3553,.5952],
  [-1.5,.10965,.3503,.592],[-1.6,.10965,.3488,.5889],
  [-1.7,.1088,.3537,.5849],[-1.8,.1057,.3641,.5787],
  [-1.86,.1004,.3725,.5695]
 ]);
 function nozzle(face,nz){
  rails(face,nz);
  // Sliding trunnions run inside the two fixed lateral fairings.
  for(const side of [-1,1]){
   const pin=z=>[-2.028,.467,nz+side*z];
   for(const p of landingGearTube(pin(.065),pin(.093),.009))
    face(p.vertices,'#757f83',3,2,{airframePart:'exhaust',reverseDoor:2,smooth:true});
  }
  // Fixed exhaust duct nested inside the two translating target doors.
  const circle=(x,r,a)=>[x,.467+r*Math.cos(a),nz+r*Math.sin(a)];
  const shell=[[-1.86,.1004],[-1.90,.095],[-1.95,.085],[-2,.075],[-2.028,.07],
   [-2.028,.064],[-2,.069],[-1.95,.079],[-1.90,.089],[-1.86,.094],[-1.86,.1004]];
  for(let j=0;j<32;j++){
   const a=j*Math.PI/16,b=a+Math.PI/16;
   for(const [x,r,u,w,col] of [[-1.85,.093,-1.977,.068,'#45494c'],[-1.977,.068,-1.977,.061,'#afb5b6'],[-1.977,.061,-1.86,.061,'#27282a']]){
    face([circle(x,r,a),circle(u,w,a),circle(u,w,b),circle(x,r,b)],col,3,2,{smooth:true,airframePart:'exhaust'});
   }
   const door=Math.cos((a+b)/2)>0?1:-1;
   for(let i=1;i<shell.length;i++){
    const p=shell[i-1],q=shell[i];
    face([circle(...p,a),circle(...q,a),circle(...q,b),circle(...p,b)],
     i===5||i===10?'#bbc0bf':i>5?'#383535':'#758184',3,2,
     {smooth:i!==5&&i!==10,airframePart:'exhaust',reverseDoor:door});
   }
  }
  for(const side of [-1,1])for(let i=0;i<4;i++){
   const edge=k=>[shell[k][0],.467,nz+side*shell[k][1]];
   for(const door of [-1,1])face([edge(i),edge(i+1),edge(8-i),edge(9-i)],
    '#959da0',3,2,{airframePart:'exhaust',reverseDoor:door});
  }
  face(Array.from({length:32},(_,j)=>circle(-1.86,.061,j*Math.PI/16)),'#131619',3,3);
 }
 // Paired lateral fairings alongside each exhaust. Bury the forward end in the cowl.
 function rails(face,nz){
  for(const id of [264,268])detail(face,id,'exhaust','#aab3b6',nz-.41136175);
 }
 const half=loft([[0,0],[.025,.54],[.075,.84],[.15,1],[.28,.98],[.45,.85],[.77,.4],[1,0]]);
 const fin=half.concat(half.slice(1,-1).reverse().map(([c,h])=>[c,-h]));
 function finRows(base){
  // Keep a continuous trailing edge through the junction with the tailcone.
  const rows=base.map(({y,le,te,th})=>[y,le,te,th]);
  return loft(rows).map(([y,le,te,th])=>({y,le,te,th}));
 }
 function fan(rotor,ring,x,nz){
  // JT8D-219 first stage. Approximate twist and camber with two chord panels.
  const pitch=2*Math.PI/34;
  for(let j=0;j<34;j++){
   const blade=(t,u)=>ring(x+.009-.004*t-.017*u+.002*Math.sin(Math.PI*u),
    .025+.0558*t,j*pitch+.044*t*t+u*(.169-.088*t));
   for(let i=0;i<3;i++)for(let k=0;k<2;k++){
    const t=i/3,b=(i+1)/3,u=k/2,v=(k+1)/2;
    rotor.push({vertices:[blade(t,u),blade(b,u),blade(b,v),blade(t,v)],
     color:k?'#17191a':'#292a29',layer:3,material:3,airframePart:'fanBlade',bladeIndex:j});
   }
  }
  // Retain the GLB spinner profile with a smaller projected radius.
  triangles(10,points=>rotor.push({vertices:points.map(([x,y,z])=>
   [x,.48885+(y-.48914)*.8,nz+(z-nz)*.8]),color:'#a7abad',layer:3,material:2,smooth:true}),nz-.41136175);
 }
 function aerials(face,shell,L,rise){
  for(const id of [822,825])triangles(id,v=>face(v.map(([x,y,z])=>[x,y+rise(x),z]),'#c5cfd0',3,3,{airframePart:'antenna'}));
  const x=-1.375,y=shell(x/L,0)[1];
  box(x-.01,-.001,.011,.002,.746+rise(x)-y+.003,['#dfe4de','#b8c2c0','#9aa8a8'],y-.003);
 }
 return {body,loft,normal,pylon,fin,finRows,nacelle,nozzle,fan,aerials};
})();

function buildMd82V2(f){
 const v2=MD82V2,data=md82V2Data();
 const saved=target;target=[];f.rotors=[];f.gears=[];f.surfaces=[];
 const L=f.length,stations=v2.body();
 const white=f.livery==='white';
 // Level only the barrel. Ease into an unchanged tail tip and a translated
 // radome, preserving cross sections and the ground datum of all wheels.
 function rise(x){

  const slope=Math.tan(.8*Math.PI/180);
  if(x<-1.1){
   const t=clamp((x+2.57)/1.47,0,1);
   return slope*t*t*(-1.75*(3-2*t)+1.47*(t-1));
  }
  const d=clamp(x-2.4,0,.2);
  return slope*(Math.min(x,2.4)-.65+d-d*d/.4);
 }
 const noseLift=rise(2.8);
 // loft retains its input rows. Never modify a shared station between builds.
 for(let i=0;i<stations.length;i++){
  const row=stations[i].slice();
  row[1]+=rise(row[0]*L);
  stations[i]=row;
 }
 // All MD-82 liveries: a vertically blunt, laterally tapered tailcone.
 const aft=-2.59;
 {
  while(stations[0][0]*L< -2.43)stations.shift();
  for(const x of [-2.44,-2.46,-2.48,-2.5,-2.52,-2.54,-2.56,-2.578,-2.584,-2.588,-2.59])
   stations.unshift([x/L,...stations[0].slice(1)]);
 }
 function shell(u,a,offset=0){
  let l=0,h=stations.length-1;
  while(h-l>1){const m=(l+h)>>1;if(stations[m][0]>u)h=m;else l=m}
  const p=stations[l],q=stations[h],t=clamp((u-p[0])/(q[0]-p[0]),0,1);
  const value=i=>p[i]+(q[i]-p[i])*t;
  const j=Math.acos(Math.cos(a))*32/Math.PI,i=Math.min(31,Math.floor(j));
  const r=value(i+2)+(j-i)*(value(i+3)-value(i+2))+offset;
  // Inset the transition between the upper and lower lobes at the door sill.
  // The source section changes curvature near sample 20. Blend out at both ends.
  const x=u*L,y=value(1)+r*Math.cos(a);
  const fade=clamp(Math.min((x+1.94)/.76,(2.49-x)/.26),0,1);
  // The lower lobe rolls out more gradually than the cabin side.
  const delta=j-20.04;
  const width=delta<0?.34:.56;
  const inset=.00265*fade*fade*(3-2*fade)*Math.exp(-((delta/width)**2));
  const z=r*Math.sin(a)-Math.sign(Math.sin(a))*inset;
  if(x< -1.25){
   const t=clamp((-x-2.18)/.25,0,1),blend=t*t*(3-2*t);
   const q=clamp((-x-2.18)/.41,0,1);
   const round=.009*(1-Math.sqrt(Math.max(0,1-clamp((-x-2.578)/.012,0,1)**2)));
   const power=v=>Math.sign(v)*Math.pow(Math.abs(v),1-.48*q);
   const top=.692-.09*q+.035*q*q-round,base=.415+.111*(1.52*q-.52*q*q)+round;
   const h=(top+base+(top-base)*power(Math.cos(a)))/2;
   const w=(.126*(1-q)**1.22+.009-round*.65)*power(Math.sin(a));
   // Lift the shoulder under the fin and fade into the blunt end.
   const shoulder=.033*Math.exp(-(((x+2.245)/(x> -2.245?.34:.17))**2))*Math.max(0,Math.cos(a));
   return [x,y+blend*(h-y)+shoulder,z+blend*(w-z)];
  }
  return [x,y,z];
 }
 function md82UV(u,a,isPort){
  // Keep the passenger windows level. Blend to the cockpit paint datum
  // forward of the door, where the windshield and radome move together.
  const t=clamp((u*L-2.4)/.26,0,1);
  // Keep the nose registrations on the same height datum as the stripes.
  // Only the upper nose paint needs to follow the raised windscreen.
  const height=shell(u,a)[1],above=clamp((height-.46)/.055,0,1);
  const y=height-noseLift*t*t*(3-2*t)*above*above*(3-2*above);
  const uv=fuselageUV(u,Math.acos(clamp((y-.435)/.25,-1,1)),isPort),bottom=isPort?.75:.5;
  // Keep bilinear filtering inside the fuselage strip, away from fin artwork.
  uv[1]=clamp(uv[1],bottom+2/1024,bottom+.25-2/1024);
  return uv;
 }
 const angles=Array.from({length:65},(_,j)=>j);
 for(const j of [19.35,19.65,19.84,20.24,20.48,20.74])angles.push(j,64-j);
 angles.sort((a,b)=>a-b);
 for(let i=1;i<stations.length;i++)for(let j=0;j<angles.length-1;j++){
  const a=angles[j]*Math.PI/32,b=angles[j+1]*Math.PI/32,u=stations[i-1][0],v=stations[i][0],ca=Math.cos((a+b)/2),isPort=Math.sin((a+b)/2)<0;
  const noseDisc=f.livery==='fat'&&u>=.488;
  face([shell(u,a),shell(v,a),shell(v,b),shell(u,b)],noseDisc?'#17191c':liveryBand(f,(u+v)/2,ca),3,3,{
   ...(noseDisc?{}:{texKey:f.livery+'|md82',uvs:[md82UV(u,a,isPort),md82UV(v,a,isPort),md82UV(v,b,isPort),md82UV(u,b,isPort)]}),
   smooth:true,airframePart:'fuselage',
   normalHints:[[u,a],[v,a],[v,b],[u,b]].map(([x,t])=>v2.normal(shell,x,t)),normalHintsOriented:false
  });
 }
 {
  const rim=Array.from({length:64},(_,i)=>shell(aft/L,i*Math.PI/32));
  for(let i=0;i<64;i++)face([rim[i],rim[(i+1)%64],[aft,.5815,0]],'#e5e6e3',3,3,{airframePart:'tailcap'});
 }
 // Paired louvres on the curved shoulders, separated by a narrow centre rib.
 for(const side of [-1,1])for(let row=0;row<2;row++)for(let j=0;j<7;j++){
  const point=(u,v)=>{
   const a=.51+(j+u*.59)*.031+row*.237+v*.147;
   const x=-2.264+(j+u*.59)*.0037+row*.028-v*.016;
   const p=shell(x/L,side*a);
   return [x,p[1]+.0014*Math.cos(a),p[2]+side*.0014*Math.sin(a)];
  };
  const quad=[point(0,0),point(0,1),point(1,1),point(1,0)];
  face(side>0?quad:quad.reverse(),'#252a2c',3,3,{airframePart:'aftVent'});
 }

 closeNoseCap(shell,.5,f.livery==='fat'?'#17191c':'#f5f6f3');
 // Wing/body fairing, merging into the lower skin rather than a box.
 const belly=refineFairingStations([[.62,.04,.24],[.35,.235,.19],[0,.265,.16],[-.4,.26,.17],[-.8,.22,.205],[-1.0,.05,.25]]).map(([x,z,y])=>({x,z,y}));
 for(let i=1;i<belly.length;i++)for(let j=0;j<48;j++){
  const a=-Math.PI/2+j*Math.PI/48,b=a+Math.PI/48;
  const pt=(r,t)=>[r.x,.30-(.30-r.y)*Math.cos(t)-.032*clamp((-r.x-.30)/.15,0,1)*Math.sin(t)**4,r.z*Math.sin(t)];
  face([pt(belly[i-1],a),pt(belly[i],a),pt(belly[i],b),pt(belly[i-1],b)],white?'#f5f6f3':f.livery==='uland'?'#d7dde0':'#78162a',3,3,{smooth:true,airframePart:'fairing'});
 }
 // Intersect glazing against the actual triangulated nose skin, not just
 // its ideal ellipse, so the roof corners cannot disappear below a facet.
 const noseTriangles=[];
 for(const p of target.filter(p=>p.airframePart==='fuselage'&&p.vertices.some(v=>v[0]>.35*L)))for(let i=1;i<p.vertices.length-1;i++){
  const v=[p.vertices[0],p.vertices[i],p.vertices[i+1]],ys=v.map(p=>p[1]),zs=v.map(p=>p[2]);
  noseTriangles.push({v,minY:Math.min(...ys),maxY:Math.max(...ys),minZ:Math.min(...zs),maxZ:Math.max(...zs)});
 }
 const noseIntersections=new Map();
 function cockpitPane(pts,side,color){
  function onNose(y,z,lift){
   const zz=side*z,key=y+'|'+zz;
   let x=noseIntersections.get(key);
   if(x===undefined){
    x=-Infinity;
    for(const {v:[a,b,c],minY,maxY,minZ,maxZ} of noseTriangles){
     if(y<minY-1e-9||y>maxY+1e-9||zz<minZ-1e-9||zz>maxZ+1e-9)continue;
     const d=(b[1]-c[1])*(a[2]-c[2])+(c[2]-b[2])*(a[1]-c[1]);
     if(Math.abs(d)<1e-14)continue;
     const u=((b[1]-c[1])*(zz-c[2])+(c[2]-b[2])*(y-c[1]))/d;
     const v=((c[1]-a[1])*(zz-c[2])+(a[2]-c[2])*(y-c[1]))/d,w=1-u-v;
     if(u>=-1e-9&&v>=-1e-9&&w>=-1e-9)x=Math.max(x,u*a[0]+v*b[0]+w*c[0]);
    }
    if(!Number.isFinite(x))throw new Error('MD-82 cockpit point lies outside nose silhouette');
    noseIntersections.set(key,x);
   }
   return [x+lift,y,side*z];
  }
  const sample=(u,v)=>{
   const a=pts[0].map((x,k)=>x+(pts[1][k]-x)*u);
   const b=pts[3].map((x,k)=>x+(pts[2][k]-x)*u);
   return a.map((x,k)=>x+(b[k]-x)*v);
  };
  for(const [inset,col,lift] of [[0,'#aab3b4',.002],[.041,color,.0045]]){
   const n=6;
   for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const vertex=(u,v)=>{
     // Round the corners in pane space before projecting onto the nose.
     const r=.15,du=Math.max(0,Math.abs(u-.5)-.5+r),dv=Math.max(0,Math.abs(v-.5)-.5+r);
     const trim=1-r/Math.max(r,Math.hypot(du,dv));
     const [z,y]=sample(inset+(u-Math.sign(u-.5)*du*trim)*(1-2*inset),
      inset+(v-Math.sign(v-.5)*dv*trim)*(1-2*inset));
     return onNose(y+noseLift,z,lift);
    };
    face([vertex(i/n,j/n),vertex((i+1)/n,j/n),vertex((i+1)/n,(j+1)/n),vertex(i/n,(j+1)/n)],col,3,3,{smooth:true,airframePart:'cockpit'});
   }
  }
 }

 // Three forward panes including a single centre pane, paired side panes,
 // and paired roof/eyebrow panes; dimensions constrained by the front photo.
 cockpitPane([[-.033,.524],[.033,.524],[.033,.471],[-.033,.471]],1,'#101a23');
 for(const side of [-1,1]){
  cockpitPane([[.038,.524],[.097,.526],[.115,.475],[.038,.471]],side,'#111c25');
  cockpitPane([[.105,.525],[.135,.526],[.174,.454],[.124,.475]],side,'#16232d');
  cockpitPane([[.146,.525],[.169,.522],[.195,.476],[.185,.452]],side,'#354350');
  cockpitPane([[.066,.577],[.091,.580],[.131,.536],[.103,.535]],side,'#17232d');
 }
 // Upper/lower ordinates fitted to a complete wing section at z=1.
 let profile=[[0,.095,.095],[.02,.2222,-.0320],[.05,.3129,-.1348],
  [.1,.3653,-.2441],[.2,.4411,-.3758],[.3,.4913,-.4637],
  [.4,.4885,-.49994],[.5,.4589,-.4894],[.6,.4002,-.4551],
  [.7,.3197,-.3824],[.8,.2180,-.3020],[.9,.0901,-.1825],[1,-.075,-.075]];
 profile=v2.loft(profile);
 const airfoil=profile.map(p=>[p[0],p[1]]).concat(profile.slice(1,-1).reverse().map(p=>[p[0],p[2]]));
 const wingStations=[
  {z:.16,le:.4438,te:-.46087,y:.2898,th:.12},
  {z:.24,le:.401651,te:-.460823,y:.292506,th:.113187},
  {z:.4,le:.317302,te:-.460736,y:.298032,th:.102107},
  {z:.6,le:.211864,te:-.460627,y:.304940,th:.088256},
  {z:.8,le:.105741,te:-.485449,y:.312523,th:.077566},
  {z:1,le:-.000954,te:-.530708,y:.320668,th:.069504},
  {z:1.3,le:-.160995,te:-.598597,y:.332885,th:.057411},
  {z:1.6,le:-.321037,te:-.666368,y:.345101,th:.045318},
  {z:1.9,le:-.481080,te:-.734256,y:.357318,th:.033224},
  {z:2.1,le:-.587775,te:-.779515,y:.365462,th:.025162},
  {z:2.2,le:-.644940,te:-.824811,y:.369253,th:.020995},
  {z:2.25,le:-.704978,te:-.830468,y:.370007,th:.014647},
  {z:2.274307,le:-.755,te:-.830466,y:.3699,th:.008}
 ];
 const wingAt=(z,key)=>{let i=wingStations.findIndex(w=>w.z>=z);if(i<0)i=wingStations.length-1;const a=wingStations[Math.max(0,i-1)],b=wingStations[i],q=clamp((z-a.z)/(b.z-a.z||1),0,1);return a[key]+(b[key]-a[key])*q;};
 const tailStations=[
  {z:.025,le:-2.48,te:-2.8674,y:1.1832,th:.045},
  {z:.15,le:-2.516032,te:-2.907166,y:1.176794,th:.041988},
  {z:.3,le:-2.580498,te:-2.954902,y:1.171336,th:.036545},
  {z:.45,le:-2.683998,te:-3.002639,y:1.165878,th:.031102},
  {z:.6,le:-2.787498,te:-3.050376,y:1.160420,th:.025659},
  {z:.75,le:-2.890998,te:-3.098112,y:1.154963,th:.020216},
  {z:.834,le:-2.94896,te:-3.125,y:1.1519,th:.0171}
 ];
 const foilPoint=(r,c,h,side)=>[r.le+(r.te-r.le)*c,r.y+r.th*h,side*r.z];
 for(const side of [-1,1]){
  const startWing=target.length;
  articulatedLoft(f,wingStations.map(r=>({...r,t:r.z})),airfoil,(r,c,h)=>foilPoint(r,c,h,side),[
   {a:.28,b:.82,cut:.73,type:'flap'},{a:.84,b:1.5,cut:.73,type:'flap'},
   {a:1.53,b:2.20,cut:.73,type:'aileron'}
  ],side);
  // Keep the inboard trim against the wing-root rib during Fowler travel.
  const innerFlap=f.surfaces.find(s=>s.side===side&&s.type==='flap');
  const lead=innerFlap.hingeEnds[0][0];
  const rootLip=new Set(innerFlap.mesh.flatMap(p=>p.vertices));
  for(const p of rootLip)if(Math.abs(p[2])<.281&&Math.abs(p[0]-lead)<1e-6)p[0]-=.0008;
  innerFlap.rootTrim={edge:.28,clearance:.0012};
  // Retain the original moving trailing edges and replace the fixed loft
  // with a skin split at the slat shoulders and spoiler pockets.
  target.length=startWing;
  const row=z=>({z,le:wingAt(z,'le'),te:wingAt(z,'te'),y:wingAt(z,'y'),th:wingAt(z,'th')});
  const at=(z,c,up=true)=>{
   let j=profile.findIndex(p=>p[0]>=c);j=Math.max(1,j);
   const a=profile[j-1],b=profile[j],k=up?1:2;
   const p=foilPoint(row(z),c,a[k]+(b[k]-a[k])*(c-a[0])/(b[0]-a[0]),side);
   if(z<=.28&&c>.73)p[0]-=.009*((c-.73)/.27)**2;
   return p;
  };
  const devices=[];
  function device(type,a,b,c){
   const A=at(a,c),B=at(b,c),delta=B.map((v,i)=>(v-A[i])*side);
   const d={type,side,md82:true,smooth:true,pivot:A.map((v,i)=>(v+B[i])/2),
    hingeEnds:[A,B],hingeAxis:delta.map(v=>v/Math.hypot(...delta)),mesh:[],axis:'z'};
   if(type==='slat'){
    const mid=(a+b)/2;
    d.chord=wingAt(mid,'le')-wingAt(mid,'te');
    d.trackJoints=[.22,.78].map(t=>{
     const ring=offset=>[-1,1,1,-1].map((sign,i)=>{
      const z=a+(b-a)*t+sign*.0026,p=at(z,c);
      p[0]+=offset;p[1]+=(at(z,c,false)[1]-p[1])*(i<2?.35:.57);return p;
     });
     return {fixed:ring(.00006),moving:ring(.00055)};
    });
   }
   if(type!=='slat')d.trackJoints=[];
   f.surfaces.push(d);devices.push({a,b,d});
  }
  const edges=[.323,.61,.91,1.22,1.54,1.84,2.10];
  for(let i=1;i<edges.length;i++)device('slat',edges[i-1],edges[i],.1);
  device('groundSpoiler',.343,.591,.55);
  device('flightSpoiler',.608,.813,.55);
  device('flightSpoiler',.855,1.48,.55);
  const zs=[...new Set([...wingStations.map(r=>r.z),.28,.82,.84,1.5,1.53,...devices.flatMap(d=>[d.a,d.b])])].sort((a,b)=>a-b);
  const skin=(v,col)=>face(v,col,3,3,{smooth:true,airframePart:'mdWing'});
  for(let i=1;i<zs.length;i++){
   const a=zs[i-1],b=zs[i],m=(a+b)/2;
   const end=(m>.28&&m<.82||m>.84&&m<1.5||m>1.53&&m<2.2)?.73:1;
   const active=devices.filter(e=>m>e.a&&m<e.b);
   const sl=active.find(e=>e.d.type==='slat'),sp=active.find(e=>e!==sl);
   const patch=(e,v,col)=>{
    const front=e===sl;
    const vertices=v.map(([x,y,z])=>{
     const t=(Math.abs(z)-e.a)/(e.b-e.a);
     const inset=front?.0016:.003;
     const shift=(1-t)*(e.a===edges[0]?.007:inset)-t*(e.b===edges.at(-1)?.004:inset);
     if(!front){
      const q=Math.abs(z)+shift;
      x=clamp(x-.34*shift,at(q,.7)[0]+.001,at(q,.55)[0]-.0026);
      return [x,y+.04*shift+.00045,side*q];
     }
     return [x-.533*shift+.00055,y+.04*shift,z+side*shift];
    });
    e.d.mesh.push({vertices,color:col,material:3,layer:3,smooth:true});
   };
   const wall=c=>[at(a,c),at(b,c),at(b,c,false),at(a,c,false)];
   if(sl){skin(wall(.1),'#89999e');patch(sl,wall(.1),'#95a4a7')}
   if(end<1)skin(wall(end),'#89999e');
   const cuts=[...new Set([...profile.map(p=>p[0]).filter(c=>c<end),.55,.7,end])].sort((a,b)=>a-b);
   for(let j=1;j<cuts.length;j++){
    const l=cuts[j-1],h=cuts[j];
    for(const up of [true,false]){
     const v=[at(a,l,up),at(b,l,up),at(b,h,up),at(a,h,up)];
     if(sl&&h<=.1)patch(sl,v,up?'#bdcacc':'#98a8aa');
     else if(sp&&up&&l>=.55&&h<=.7){
      const lower=t=>v.map(([x,y,z])=>[x,y-t,z]);
      skin(lower(.0026),'#85969b');
      const back=lower(.0016);
      patch(sp,v,'#c3cdcf');patch(sp,back,'#93a1a4');
      // Anchor both ends on the same triangles used by the rendered pocket.
      if(l===.55)for(const t of [.18,.82]){
       const z=sp.a+(sp.b-sp.a)*t;
       if(z<a||z>=b)continue;
       const ring=quad=>[-1,1,1,-1].map((sign,k)=>{
        const u=clamp((z-a+sign*.004)/(b-a),.01,.99),v=k<2?.14:.29;
        const [A,B,C,D]=quad;
        return A.map((x,i)=>x+Math.min(u,v)*(C[i]-x)+Math.max(0,u-v)*(B[i]-x)+Math.max(0,v-u)*(D[i]-x));
       });
       sp.d.trackJoints.push({fixed:ring(lower(.00255)),moving:ring(sp.d.mesh.at(-1).vertices)});
      }
      for(let k=0;k<4;k++)if([l===.55,b===sp.b,h===.7,a===sp.a][k]){
       const n=(k+1)%4;patch(sp,[v[k],v[n],back[n],back[k]],'#768689');
      }
     }else skin(v,up?'#cad4d5':'#96a6a7');
    }
    for(const z of [a,b]){
     const cap=[at(z,l),at(z,h),at(z,h,false),at(z,l,false)];
     if(sl&&h<=.1&&(z===sl.a||z===sl.b))patch(sl,cap,'#89999e');
     if(!sl&&h<=.1&&(z===edges[0]||z===edges.at(-1))||z===zs.at(-1)||l>=.73&&[.28,.82,.84,1.5,1.53,2.2].includes(z))skin(cap,'#96a6a7');
    }
   }
  }
  // Each GLB track has separate forward and aft shells. Group by shared
  // vertices, then pair the shells by span instead of relying on mesh order.
  const {points,indices}=data.fittings;
  const parent=points.map((_,i)=>i),root=i=>parent[i]===i?i:parent[i]=root(parent[i]);
  for(let i=0;i<indices.length;i+=3){
   for(let j=1;j<3;j++)parent[root(indices[i+j])]=root(indices[i]);
  }
  const shells=new Map();
  for(let i=0;i<indices.length;i+=3){
   const id=root(indices[i]);
   if(!shells.has(id))shells.set(id,[]);
   shells.get(id).push(indices.slice(i,i+3).map(k=>points[k]));
  }
  const sections=Array.from(shells.values(),faces=>{
   const box=[0,1,2].map(k=>faces.flat().map(v=>v[k]));
   const min=box.map(a=>Math.min(...a)),max=box.map(a=>Math.max(...a));
   return {faces,min,max,z:(min[2]+max[2])/2};
  }).sort((a,b)=>a.z-b.z);
  for(let i=0;i<sections.length;i+=2){
   const [aft,front]=sections.slice(i,i+2).sort((a,b)=>a.min[0]-b.min[0]);
   const q=aft.z,name='md82-track-'+i/2;
   const flap=f.surfaces.find(s=>s.side===side&&s.type==='flap'&&
    q>=Math.abs(s.hingeEnds[0][2])&&q<=Math.abs(s.hingeEnds[1][2]));
   const [a,b]=flap.hingeEnds;
   const height=a[1]+(b[1]-a[1])*(side*q-a[2])/(b[2]-a[2]);
   const ceiling=height-(q<.8?.036:q<1?.030:.025);
   flap.fowlerTravel=[-.072,-.018,0];
   for(const shell of [front,aft]){
    const moving=shell===aft;
    for(const tri of shell.faces){
     const vertices=tri.map(([x,y,z])=>[x,moving?Math.min(y,ceiling):y,side*z]);
     (moving?flap.mesh:target).push({vertices:side<0?vertices.reverse():vertices,
      color:'#b8c4c5',layer:3,material:3,smooth:true,airframePart:'underwing',track:name,side});
    }
   }
   // Recess the ends of the telescoping link into both shells.
   const ring=(shell,x)=>Array.from({length:16},(_,j)=>{
    const angle=j*Math.PI/8,low=shell.min[1],high=Math.min(shell.max[1],ceiling);
    return [x,(low+high)/2+.4*(high-low)*Math.cos(angle),
     side*(shell.z+.4*(shell.max[2]-shell.min[2])*Math.sin(angle))];
   });
   (flap.trackJoints??=[]).push({name,fixed:ring(front,front.min[0]+.016),moving:ring(aft,aft.max[0]-.016)});
  }
  const tip=wingStations[wingStations.length-1],x=tip.le-.02;
  face([[x,.377,side*tip.z],[x-.02,.377,side*tip.z],[x-.02,.389,side*(tip.z+.008)],[x,.389,side*(tip.z+.008)]],side<0?'#ef5350':'#4ce08a',3,6);
  // Rear JT8D: measured radius, centreline slope and exhaust taper.
  const nz=side*.383;
  const engineRows=v2.nacelle;
  const ep=(r,a)=>[r[0],(r[2]+r[3])/2+(r[3]-r[2])/2*Math.cos(a),nz+r[1]*Math.sin(a)];
  for(let i=1;i<engineRows.length;i++)for(let j=0;j<64;j++){
   const a=j*Math.PI/32,b=(j+1)*Math.PI/32,ca=Math.cos((a+b)/2);
   const col=i===1?'#d4dddf':(white||f.livery==='uland')?'#f5f6f3':ca<-.47?'#78162a':ca<-.28?'#f3edeb':ca<-.09?'#861c30':'#f5f6f3';
   face([ep(engineRows[i-1],a),ep(engineRows[i],a),ep(engineRows[i],b),ep(engineRows[i-1],b)],col,3,i===1?2:3,{smooth:true,airframePart:'engine'});
  }
  const ny=.48885,fanX=-1.295;
  const ring=(x,r,a)=>[x,ny+r*Math.cos(a),nz+r*Math.sin(a)];
  // Rounded intake lip and sloping throat, sampled from nodes 277, 279, 280.
  const throat=[[-1.17076,.49683,.09785],[-1.15935,.4972,.0926],
   [-1.15955,.49715,.08745],[-1.1651,.497,.0837],
   [-1.2449,.49235,.0832],[-1.301,.48845,.0812],[-1.305,ny,.0812]];
  const lip=([x,y,r],a,i)=>[x-(i ? .0314 : 0)*r*Math.cos(a),y+r*Math.cos(a),nz+r*Math.sin(a)];
  for(let i=1;i<throat.length;i++)for(let j=0;j<64;j++){
   const a=j*Math.PI/32,b=(j+1)*Math.PI/32;
   const pt=(k,t)=>lip(throat[k],t,k);
   face([pt(i-1,a),pt(i-1,b),pt(i,b),pt(i,a)],i<4?'#d8e1e3':'#29363b',3,i<4?2:3,{smooth:true,airframePart:'intake'});
  }
  face(Array.from({length:64},(_,j)=>ring(-1.305,.0812,j*Math.PI/32)),'#121d23',3,3);
  const rotor=[];
  v2.fan(rotor,ring,fanX,nz);
  f.rotors.push({mesh:rotor,pivot:[fanX,ny,nz],dir:1});
  v2.nozzle(face,nz);
  // Swept pylon bridges engine and fuselage at a common centre height.
  v2.pylon(face,side);
  articulatedLoft(f,tailStations.map(r=>({...r,t:r.z})),airfoil,(r,c,h)=>foilPoint(r,c,h,side),[
   {a:.025,b:.834,cut:.73,type:'elevator'}
  ],side);
 }
 // TWA nodes 836/840: horizontal intersections in the 6.25-unit airframe.
 // Extend the same trailing-edge slope below the skin to bury the root.
 const vStations=v2.finRows([
  [.62,-1.40,-2.4368,.029],[.64,-1.43,-2.4525,.0285],
  [.68,-1.5229,-2.4839,.0271],[.70,-1.6109,-2.4996,.0271],
  [.72,-1.699,-2.5153,.0271],[.75,-1.8074,-2.5386,.027],
  [.8,-1.9194,-2.5756,.0267],[.85,-2.0033,-2.6127,.0264],
  [.9,-2.0533,-2.6496,.0261],[1,-2.1531,-2.7234,.0256],
  [1.1,-2.253,-2.7972,.025],[1.14,-2.2791,-2.9032,.025],
  [1.17,-2.2981,-2.9631,.025],[1.2,-2.317,-2.9575,.025],
  [1.22,-2.3296,-2.9262,.024],[1.24,-2.3522,-2.7587,.022],
  [1.247,-2.3798,-2.5078,.012],[1.248,-2.399,-2.46,.004]
 ].map(([y,le,te,th])=>({y,le,te,th})));
 // Keep the livery atlas independent of the rounded tip and buried root.
 const finAtlas=[{y:.62,le:-1.58,te:-2.43},{y:1.249987,le:-2.37,te:-2.81}];
 const vProf=v2.fin;
 const vPt=(r,c,h)=>{
  // Keep the moving rudder on a straight hinge through the swept fin.
  const hinge=Math.max(r.te+.006,-2.223-.883*(r.y-.69));
  const x=c<.77?r.le+(hinge-r.le)*c/.77:hinge+(r.te-hinge)*(c-.77)/.23;
  const z=r.th*h;let y=r.y;
  if(r===vStations[0]){
   // The tapered tailcone falls below the old horizontal fin root aft.
   // Sink the root ring into the measured upper skin without moving the fin above it.
   let a=0,b=Math.PI/2;
   for(let i=0;i<14;i++){
    const m=(a+b)/2;
    if(shell(x/L,m)[2]<Math.abs(z))a=m;else b=m;
   }
   const roof=shell(x/L,b)[1];
   y=Math.min(y,roof-.004);
  }
  return [x,y,z];
 };
 // Leave a real opening ahead of the moving rudder. The texture follows
 // the cut edges, so neither livery paints over the hinge.
 const fixedPoint=(r,c,h)=>{
  const p=vPt(r,c,h);
  if(c===.77&&r.y<=1.14)p[0]+=.006;
  return p;
 };
 // Replace the leading-edge skin between two existing fin stations.
 const fixedProfile=splitFoil(vProf,.77,false),start=target.length;
 drawLiveryFin(f,vStations,fixedProfile,fixedPoint,'md82',finAtlas);
 const rows=vStations.filter(r=>r.y>=.7199&&r.y<=.8251);
 const nose=vProf.filter(([c,h])=>c<=.15&&h>=0);
 const skin=target.splice(start);
 skin.forEach((poly,k)=>{
  poly.smooth=true;
  const row=vStations[Math.floor(k/fixedProfile.length)],j=k%fixedProfile.length;
  if(row.y<rows[0].y||row.y>=rows.at(-1).y||
     Math.max(fixedProfile[j][0],fixedProfile[(j+1)%fixedProfile.length][0])>.15)target.push(poly);
 });
 const uv=([x,y])=>[(finAtlas[0].le-x)/f.tailArtwork.spanX,(y-finAtlas[0].y)*.5/f.tailArtwork.spanY];
 for(const sign of [-1,1]){
  const edge=(r,[c,h])=>fixedPoint(r,c,sign*h);
  const border=[...nose.map(p=>edge(rows.at(-1),p)),
   ...rows.slice(1,-1).reverse().map(r=>edge(r,nose.at(-1))),
   ...nose.slice().reverse().map(p=>edge(rows[0],p))];
  const path=border.map(([x,y,z],i)=>{
   const a=Math.PI*i/(border.length-1),c=Math.cos(a),s=Math.sin(a)*sign;
   const lip=[-1.836-.020*c,.766+.016*c,.016*s];
   const strip=[[lip[0]-.019,lip[1],lip[2]],lip,[-1.835-.023*c,.766+.018*c,.018*s]];
   const [u,v,w]=strip[2];
   for(const t of [.18,.45,.73,1]){
    const bulge=t*(1-t);
    strip.push([u+(x-u)*t+.009*bulge,v+(y-v)*t,w+(z-w)*t+sign*.006*bulge*Math.abs(s)]);
   }
   return strip;
  });
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i];
   for(let j=1;j<a.length;j++){
    const verts=[a[j-1],a[j],b[j],b[j-1]];
    if(sign<0)verts.reverse();
    face(verts,j===1?'#18191a':j===2?'#d5d5cf':f.color,3,3,{airframePart:'ramAir',smooth:j>2,
     ...(j>2?{texKey:f.livery+'|md82'+(sign>0&&['fat','uland'].includes(f.livery)?'|right':''),uvs:verts.map(uv)}:{})});
   }
  }
  face((sign>0?path:path.reverse()).map(r=>r[0]),'#070808',3,3,{airframePart:'ramAir'});
 }
 const rudderRows=vStations.filter(r=>r.y<=1.14);
 drawLiveryFin(f,vStations.slice(rudderRows.length-1),splitFoil(vProf,.77,true),fixedPoint,'md82',finAtlas);
 const h0=vPt(vStations[0],.77,0),h1=vPt(rudderRows.at(-1),.77,0),d=h1.map((v,k)=>v-h0[k]),len=Math.hypot(...d),pivot=h0.map((v,k)=>(v+h1[k])/2);
 addSurface(f,'rudder',0,pivot,'y',()=>{
  drawLiveryFin(f,rudderRows,splitFoil(vProf,.77,true),vPt,'md82',finAtlas);
  // Recessed, rounded leading edge turns with the rudder inside the fin.
  const nose=(r,j)=>{
   const a=j*Math.PI/10,p=vPt(r,.77,.4*Math.cos(a));
   p[0]+=r.th*.4*Math.hypot(1,.883)*Math.sin(a);
   return p;
  };
  for(let i=1;i<rudderRows.length;i++)for(let j=0;j<10;j++){
   const a=rudderRows[i-1],b=rudderRows[i];
   face([nose(a,j),nose(b,j),nose(b,j+1),nose(a,j+1)],'#36383b',3,3,{airframePart:'rudderHinge'});
  }
 });
 Object.assign(f.surfaces[f.surfaces.length-1],{hingeAxis:d.map(v=>v/len),hingeEnds:[h0,h1]});
 // Fin-top fairing; closed rings at either end.
 const bullet=[[-2.33,.004],[-2.46,.022],[-2.60,.024],[-2.80,.016],[-2.9,.001]];
 for(let i=1;i<bullet.length;i++)for(let j=0;j<32;j++){
  const a=j*Math.PI/16,b=(j+1)*Math.PI/16,pt=(r,a)=>[r[0],1.19+r[1]*Math.cos(a),r[1]*Math.sin(a)];
  face([pt(bullet[i-1],a),pt(bullet[i],a),pt(bullet[i],b),pt(bullet[i-1],b)],(white||f.livery==='uland')?'#f5f6f3':'#d91e26',3,3,{smooth:true});
 }
 v2.aerials(face,shell,L,rise);

 // Small dark beacon lens, not an emissive stripe across the roof.
 for(const [x,sgn] of [[.1,1],[.25,-1]]){
  const y=shell(x/L,sgn===1?0:Math.PI)[1];
  for(let j=0;j<24;j++){const a=j*Math.PI/12,b=(j+1)*Math.PI/12;face([[x+.012*Math.cos(a),y,.008*Math.sin(a)],[x+.012*Math.cos(b),y,.008*Math.sin(b)],[x,y+sgn*.009,0]],'#671d24',3,3,{smooth:true});}
 }
 // Translate the nose doors with the opening. Never mutate shared reference data.
 const gear=data.md82ReferenceGear;
 const doors=gear.noseDoors.map(p=>({...p,vertices:p.vertices.map(([x,y,z])=>[x,y+noseLift,z])}));
 installLandingGear(f,shell,{...data,md82ReferenceGear:{...gear,noseDoors:doors}});
 const result=target;target=saved;return result;
}



