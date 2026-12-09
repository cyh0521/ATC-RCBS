const clamp = (x,min,max) => Math.max(min,Math.min(max,x));
const meshes = [];
let target = meshes;
function face(vertices,color,layer=3,material=0,opts=null){
 target.push(opts?{vertices,color,layer,material,...opts}:{vertices,color,layer,material});
}
function slab(x,z,w,d,color,layer=1,y=0){
 face([[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]],color,layer);
}
function box(x,z,w,d,h,colors,base=0){
 const [roof,front,side]=colors;
 slab(x,z,w,d,roof,3,base+h);
 for(const end of [z,z+d])face([[x,base,end],[x+w,base,end],[x+w,base+h,end],[x,base+h,end]],front);
 for(const end of [x,x+w])face([[end,base,z],[end,base,z+d],[end,base+h,z+d],[end,base+h,z]],side);
}
buildSite();
const flights=[
 {id:'AE102',model:'B737-800',livery:'mandarin',length:5.48,span:5.21,color:'#00449e',accent:'#1b87d4',gold:'#f7b500'},
 {id:'B7205',model:'A321-200',livery:'eva',length:6.18,span:5.1477,color:'#00843d',accent:'#e85a1b',gold:'#f4f6f4'},
 {id:'B7306',model:'ATR 72-600',livery:'uni',length:3.77,span:3.80084,color:'#00843d',accent:'#e85a1b',gold:'#ffffff'},
 {id:'AE208',model:'ATR 72-600',livery:'mandarin',length:3.77,span:3.80084,color:'#00449e',accent:'#1b87d4',gold:'#f7b500'},
 {id:'FE308',model:'MD-82',livery:'fat',length:6.25,span:4.55,color:'#d91e26',accent:'#ffffff',gold:'#f5f6f3'}
];
function liveryBand(f,u,ca){
 if(f.livery==='fat'){
  return ca<-.36?'#d91e26':ca<-.26?'#f5f6f3':ca<-.18?'#d91e26':'#f5f6f3';
 }
 const aftRise=Math.max(0,-.12-u)*1.45;
 if(f.livery==='eva'){
  const line=-.42+aftRise;
  return ca<line?'#00843d':ca<line+.08?'#e85a1b':'#f4f5f0';
 }
 if(f.livery==='uni'){
  const line=-.58+aftRise*1.1;
  if(u<-.16&&ca>line&&ca<line+.20)return '#e85a1b';
  return ca<line?'#00843d':'#f4f5f0';
 }
 const wave=-.58+.10*Math.sin((u+.15)*5.5)+aftRise*1.15;
 if(ca>wave-.08&&ca<wave+.09&&u<.40)return '#1b87d4';
 if(u<-.26&&ca<wave)return '#00449e';
 return ca<-.74?'#e3e8ea':'#f4f5f2';
}
function fuselageUV(u,a,isPort){
 const ca=Math.cos(a),vBase=isPort?.75:.50;
 return [isPort?.5-u:u+.5,vBase+(ca+1)*.125];
}
function refineStations(st){
 const out=[];
 const cat=(p0,p1,p2,p3,t)=>0.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t);
 for(let i=0;i<st.length-1;i++){
  out.push(st[i]);
  if(st[i][0]<-.18||st[i][0]>=.34){
   const p0=st[Math.max(0,i-1)],p1=st[i],p2=st[i+1],p3=st[Math.min(st.length-1,i+2)];
   for(const t of [.33,.67]){
    out.push(p1.map((_,k)=>k===0?p1[0]+(p2[0]-p1[0])*t:Math.max(0,cat(p0[k],p1[k],p2[k],p3[k],t))));
   }
  }
 }
 out.push(st[st.length-1]);
 return out;
}
function drawLiveryFin(f,vStations,vProf,vPt,acType,uvStations=vStations){
 const s0=uvStations[0],s2=uvStations[uvStations.length-1];
 const minX=s2.te,maxX=s0.le,spanX=maxX-minX||1,minY=s0.y,spanY=s2.y-minY||1;
 const finUV=([vx,vy])=>[(maxX-vx)/spanX,(vy-minY)/spanY*.5];
 for(let i=1;i<vStations.length;i++){
  const st0=vStations[i-1],st1=vStations[i];
  for(let j=0;j<vProf.length;j++){
   const a0=vProf[j],a1=vProf[(j+1)%vProf.length];
   const p0=vPt(st0,a0[0],a0[1]),p1=vPt(st1,a0[0],a0[1]),p2=vPt(st1,a1[0],a1[1]),p3=vPt(st0,a1[0],a1[1]);
   face([p0,p1,p2,p3],f.color,3,3,{
    texKey:f.livery+'|'+acType,
    uvs:[finUV(p0),finUV(p1),finUV(p2),finUV(p3)]
   });
  }
 }
}
function addSurface(f,type,side,pivot,axis,build){
 const saved=target;target=[];build();
 f.surfaces.push({type,side,pivot,axis,mesh:target});
 target=saved;
}
function buildWingSurfaces(f,side,halfS,getLE,getTE,getY,thRoot,thTip){
 // Trailing-edge flaps (inboard + mid) & outboard aileron.
 const segs=[
  {type:'flap',s0:.14,s1:.34},{type:'flap',s0:.36,s1:.68},
  {type:'aileron',s0:.70,s1:.95}
 ];
 for(const {type,s0,s1} of segs){
  const z0=side*s0*halfS,z1=side*s1*halfS;
  const le0=getLE(s0),te0=getTE(s0),le1=getLE(s1),te1=getTE(s1);
  const y0=getY(s0),y1=getY(s1),th0=thRoot+(thTip-thRoot)*s0,th1=thRoot+(thTip-thRoot)*s1;
  const h0=le0+(te0-le0)*.75,h1=le1+(te1-le1)*.75;
  addSurface(f,type,side,[(h0+h1)*.5,(y0+y1)*.5,(z0+z1)*.5],'z',()=>{
   face([[h0,y0+th0*.22,z0],[h1,y1+th1*.22,z1],[te1,y1,z1],[te0,y0,z0]],'#b8c4c5',3,3);
   face([[h0,y0-th0*.10,z0],[te0,y0,z0],[te1,y1,z1],[h1,y1-th1*.10,z1]],'#8c9c9d',3,3);
   face([[h0,y0+th0*.22,z0],[te0,y0,z0],[h0,y0-th0*.10,z0]],'#788889',3,3);
   face([[h1,y1+th1*.22,z1],[h1,y1-th1*.10,z1],[te1,y1,z1]],'#788889',3,3);
  });
 }
}
function buildTailSurfaces(f,vStations,hRoot,hTip,side){
 // Elevator on horizontal stabilizer trailing edge (74%..102% chord).
 const h0=hRoot.le+(hRoot.te-hRoot.le)*.74,h1=hTip.le+(hTip.te-hTip.le)*.74;
 const z0=side*hRoot.z,z1=side*hTip.z;
 addSurface(f,'elevator',side,[(h0+h1)*.5,(hRoot.y+hTip.y)*.5,(z0+z1)*.5],'z',()=>{
  face([[h0,hRoot.y+hRoot.th*.24,z0],[h1,hTip.y+hTip.th*.24,z1],[hTip.te-.01,hTip.y,z1],[hRoot.te-.01,hRoot.y,z0]],'#b8c4c5',3,3);
  face([[h0,hRoot.y-hRoot.th*.10,z0],[hRoot.te-.01,hRoot.y,z0],[hTip.te-.01,hTip.y,z1],[h1,hTip.y-hTip.th*.10,z1]],'#8c9c9d',3,3);
 });
}
function buildRudderSurface(f,vStations,acType){
 const s0=vStations[0],s2=vStations[vStations.length-1];
 const minX=s2.te,maxX=s0.le,spanX=maxX-minX||1,minY=s0.y,spanY=s2.y-minY||1;
 const finUV=([vx,vy])=>[(maxX-vx)/spanX,(vy-minY)/spanY*.5];
 const h0=s0.le+(s0.te-s0.le)*.78,h1=s2.le+(s2.te-s2.le)*.76;
 addSurface(f,'rudder',0,[(h0+h1)*.5,(s0.y+s2.y)*.5,0],'y',()=>{
  for(const side of [-1,1]){
   const p0=[h0,s0.y,side*s0.th*.42],p1=[h1,s2.y,side*s2.th*.42],p2=[s2.te-.012,s2.y,0],p3=[s0.te-.012,s0.y,0];
   face([p0,p1,p2,p3],f.color,3,3,{
    texKey:f.livery+'|'+acType,
    uvs:[finUV(p0),finUV(p1),finUV(p2),finUV(p3)]
   });
  }
 });
}
function drawCurvedSkin(shell,pts,side,color,lift=.0035,segs=4){
 const [p0,p1,p2,p3]=pts;
 for(let k=0;k<segs;k++){
  const s0=k/segs,s1=(k+1)/segs;
  const lerp=(A,B,t)=>[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t];
  const top0=lerp(p0,p1,s0),top1=lerp(p0,p1,s1),bot1=lerp(p3,p2,s1),bot0=lerp(p3,p2,s0);
  face([top0,top1,bot1,bot0].map(([u,a])=>shell(u,side*a,lift)),color,3,3);
 }
}
function closeNoseCap(shell,uTip,color,f,texKey,cyTip){
 const facets=40,step=2*Math.PI/facets;
 const p0=shell(uTip,0),pPi=shell(uTip,Math.PI);
 const tip=[p0[0],cyTip!==undefined?cyTip:(p0[1]+pPi[1])*.5,0];
 const ring=Array.from({length:facets},(_,j)=>shell(uTip,j*step));
 for(let j=0;j<facets;j++){
  const n=(j+1)%facets;
  face([ring[j],ring[n],tip],color,3,3,{texKey,smooth:true,uvs:[[.99,.625],[.99,.625],[1,.625]]});
 }
}
function closeTailCap(shell,uTail,color,cyTail,uEnd){
 const facets=40,step=2*Math.PI/facets;
 const p0=shell(uTail,0),pPi=shell(uTail,Math.PI);
 const tip=[uEnd!==undefined?uEnd:p0[0],cyTail!==undefined?cyTail:(p0[1]+pPi[1])*.5,0];
 const ring=Array.from({length:facets},(_,j)=>shell(uTail,j*step));
 for(let j=0;j<facets;j++){
  const n=(j+1)%facets;
  face([ring[j],tip,ring[n]],color,3,3,{smooth:true});
 }
}
 // Split the same sampled airfoil into fixed and moving skins; never overlay a
 // second trailing edge. Each moving section rotates about its swept hinge.
 function splitFoil(profile,cut,aft){
  const out=[];
  for(let i=0;i<profile.length;i++){
   const a=profile[i],b=profile[(i+1)%profile.length];
   const inside=p=>aft?p[0]>=cut:p[0]<=cut;
   if(inside(a))out.push(a);
   if(inside(a)!==inside(b)){
    const t=(cut-a[0])/(b[0]-a[0]);out.push([cut,a[1]+(b[1]-a[1])*t]);
   }
  }
  return out;
 }
 function articulatedLoft(f,rows,profile,point,segments,side){
  const at=t=>{
   let i=rows.findIndex(r=>r.t>=t);if(i<0)i=rows.length-1;
   const a=rows[Math.max(0,i-1)],b=rows[i],q=(t-a.t)/(b.t-a.t||1);
   return Object.fromEntries(Object.keys(a).map(k=>[k,a[k]+(b[k]-a[k])*q]));
  };
  const skin=(rr,prof,role)=>{
   for(let i=1;i<rr.length;i++)for(let j=0;j<prof.length;j++){
    const k=(j+1)%prof.length;
    const boot=f.model==='ATR 72-600'&&role==='fixed'&&prof[j][0]<.1&&prof[k][0]<.1;
    face([point(rr[i-1],...prof[j]),point(rr[i],...prof[j]),point(rr[i],...prof[k]),point(rr[i-1],...prof[k])],boot?'#222b2d':j<prof.length/2?'#cad4d5':'#96a6a7',3,3,{smooth:true,airframePart:role});
   }
   face(prof.map(p=>point(rr[0],...p)).reverse(),'#96a6a7',3,3,{airframePart:role});
   face(prof.map(p=>point(rr[rr.length-1],...p)),'#cad4d5',3,3,{airframePart:role});
  };
  const bounds=[...new Set([rows[0].t,rows[rows.length-1].t,...segments.flatMap(s=>[s.a,s.b])])].sort((a,b)=>a-b);
  for(let i=1;i<bounds.length;i++){
   const lo=bounds[i-1],hi=bounds[i],mid=(lo+hi)/2;
   const seg=segments.find(s=>mid>s.a&&mid<s.b);
   const rr=[at(lo),...rows.filter(r=>r.t>lo&&r.t<hi),at(hi)];
   if(!seg){skin(rr,profile,'fixed');continue;}
   skin(rr,splitFoil(profile,seg.cut,false),'fixed');
   // Use the centre of the two skin intersections as the hinge datum.
   const edge=splitFoil(profile,seg.cut,true).filter(p=>Math.abs(p[0]-seg.cut)<1e-9);
   const cy=edge.reduce((v,p)=>v+p[1],0)/edge.length;
   const h0=point(rr[0],seg.cut,cy),h1=point(rr[rr.length-1],seg.cut,cy);
   const pivot=h0.map((v,k)=>(v+h1[k])/2);
   let axis=h1.map((v,k)=>v-h0[k]);
   // Both wings use an axis pointing toward positive z, preserving command signs.
   if(axis[2]<0)axis=axis.map(v=>-v);
   const n=Math.hypot(...axis);axis=axis.map(v=>v/n);
   addSurface(f,seg.type,side,pivot,'z',()=>skin(rr,splitFoil(profile,seg.cut,true),'moving'));
   Object.assign(f.surfaces[f.surfaces.length-1],{hingeAxis:axis,hingeEnds:[h0,h1]});
  }
 }
function atr72(f){
 const saved=target;target=[];f.rotors=[];f.gears=[];f.surfaces=[];
 const L=f.length,S=f.span,W=.198144,axis=.316835;
 // Offline ATR GLB: full node transforms applied, x noseward, y above
 // main-wheel ground, centered on fuselage bounds. See measure-atr72.cjs.
 // [u, widthScale, heightScale, centerY]; root fairing/sponsons fitted separately.
 const stations=refineStations([
  [-0.495000,0.151405,0.182994,0.395000],
  [-0.490000,0.164224,0.183604,0.396230],
  [-0.480000,0.186834,0.213825,0.393220],
  [-0.460000,0.232154,0.274241,0.387185],
  [-0.430000,0.315225,0.367845,0.378215],
  [-0.400000,0.402788,0.462281,0.369265],
  [-0.360000,0.519521,0.588186,0.357330],
  [-0.320000,0.644885,0.714508,0.345130],
  [-0.280000,0.767573,0.838555,0.332460],
  [-0.240000,0.888748,0.938814,0.321860],
  [-0.200000,0.975503,0.991216,0.317330],
  [-0.150000,1.000000,0.999997,0.316836],
  [0.350000,1.000000,0.999997,0.316836],
  [0.380000,1.000000,0.999997,0.316836],
  [0.400000,0.986000,0.989858,0.315205],
  [0.420000,0.943233,0.943228,0.307261],
  [0.440000,0.852234,0.807776,0.292343],
  [0.460000,0.717387,0.575546,0.263330],
  [0.480000,0.503472,0.407937,0.252492],
  [0.490000,0.346829,0.278858,0.250076],
  [0.498000,0.138314,0.124178,0.246970],
  [0.500000,0.002523,0.002773,0.246500]
 ]);
 function section(u){
  let i=stations.findIndex(r=>r[0]>=u);if(i<0)i=stations.length-1;
  const a=stations[Math.max(0,i-1)],b=stations[i],q=clamp((u-a[0])/(b[0]-a[0]||1),0,1);
  return a.map((v,k)=>v+(b[k]-v)*q);
 }
 function shell(u,a,offset=0){
  const [,sw,sh,cy]=section(u);
  return [u*L,cy+(.180334*sh+offset)*Math.cos(a),(W*sw+offset)*Math.sin(a)];
 }
 const facets=64,step=2*Math.PI/facets;
 for(let i=1;i<stations.length;i++)for(let j=0;j<facets;j++){
  const a=j*step,b=(j+1)*step,u=stations[i-1][0],v=stations[i][0];
  const ca=Math.cos((a+b)/2),isPort=Math.sin((a+b)/2)<0;
  face([shell(u,a),shell(v,a),shell(v,b),shell(u,b)],liveryBand(f,(u+v)*.5,ca),3,3,{
   texKey:f.livery+'|atr',smooth:true,airframePart:'fuselage',
   uvs:[fuselageUV(u,a,isPort),fuselageUV(v,a,isPort),fuselageUV(v,b,isPort),fuselageUV(u,b,isPort)]
  });
 }
 // Tailcone & rounded nose radome end caps (40-facet watertight seal).
 closeTailCap(shell,-.495,'#394447',.395,-.500*L);
 closeNoseCap(shell,.500,'#f4f5f0',f,f.livery+'|atr',.2465);
 // Wing-body dorsal fairing (smoothly blended carry-through bulge).
 const wbStations=[
  [.14,.02,.494],[.10,.15,.521],[.06,.211,.542],[.02,.211,.534],
  [-.02,.19,.502],[-.06,.04,.494]
 ];
 for(let i=1;i<wbStations.length;i++){
  const [u0,w0,h0]=wbStations[i-1],[u1,w1,h1]=wbStations[i];
  for(let j=0;j<10;j++){
   const a0=-Math.PI/2+j*Math.PI/10,a1=a0+Math.PI/10;
   const p=(u,w,h,a)=>[u*L,.488+(h-.488)*Math.cos(a),w*Math.sin(a)];
   face([p(u0,w0,h0,a0),p(u1,w1,h1,a0),p(u1,w1,h1,a1),p(u0,w0,h0,a1)],'#e4e8e1',3,3);
  }
 }
 // Streamlined teardrop main landing gear sponsons.
 const sponson=[
  [.115,.005,.188,.012],[.10,.087,.160,.051],[.06,.127,.1525,.053],
  [.02,.127,.153,.053],[-.02,.090,.158,.050],[-.05,.015,.185,.016]
 ];
 for(const side of [-1,1]){
  const spPt=(row,a)=>{
   const [u,outW,cy,ry]=row;
   return [u*L,cy+ry*Math.sin(a),side*(.120+outW*Math.cos(a))];
  };
  for(let i=1;i<sponson.length;i++)for(let j=0;j<24;j++){
   const a0=-Math.PI/2+j*Math.PI/12,a1=a0+Math.PI/12;
   const col=a0+a1<-.8?'#8b9a9c':a0+a1<0?'#b5c2c4':'#dfe4de';
   face([spPt(sponson[i-1],a0),spPt(sponson[i],a0),spPt(sponson[i],a1),spPt(sponson[i-1],a1)],col,3,3);
  }
  // Wheel well beneath the measured sponson, around the main axle.
  face([[.07,.105,side*.20],[.19,.105,side*.20],[.19,.105,side*.32],[.07,.105,side*.32]],'#1e2628',3,3);
 }
 function cockpitPane(pts,side,color){
  function onNose(y,z,lift){
   let lo=.35,hi=.500;
   for(let k=0;k<32;k++){
    const u=(lo+hi)*.5;
    const [,sw,sh,cy]=section(u);
    const ca=(y-cy)/(.180334*sh);
    const width=Math.abs(ca)<=1?W*sw*Math.sqrt(1-ca*ca):0;
    if(width>z)lo=u;else hi=u;
   }
   return [(lo+hi)*.5*L+lift,y,side*z];
  }
  const sample=(u,v)=>{
   const a=pts[0].map((x,k)=>x+(pts[1][k]-x)*u);
   const b=pts[3].map((x,k)=>x+(pts[2][k]-x)*u);
   return a.map((x,k)=>x+(b[k]-x)*v);
  };
  for(const [inset,col,lift] of [[0,'#aab3b4',.0015],[.045,color,.0025]]){
   const n=6;
   for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const vertex=(u,v)=>{
     const [z,y]=sample(inset+u*(1-2*inset),inset+v*(1-2*inset));
     return onNose(y,z,lift);
    };
    face([vertex(i/n,j/n),vertex((i+1)/n,j/n),vertex((i+1)/n,(j+1)/n),vertex(i/n,(j+1)/n)],col,3,3,{smooth:true,airframePart:'cockpit'});
   }
  }
 }
 // Photo-calibrated front silhouettes: narrow central post, flat main sills,
 // outward-sloping side panes. Longitudinal rake comes from nose intersection.
 for(const side of [-1,1]){
  cockpitPane([[.006,.435],[.090,.435],[.106,.379],[.006,.379]],side,'#101820');
  cockpitPane([[.098,.434],[.127,.433],[.162,.374],[.114,.378]],side,'#14212b');
  cockpitPane([[.133,.432],[.149,.425],[.181,.368],[.168,.374]],side,'#192831');
  // High wing: constant-chord inner wing (0..34% span), tapered outer wing (34%..100% span).
  const halfS=S*.5;
  const wingStations=[
   {z:.14,le:.30976,te:-.051417,y:.511444,th:.060918},
   {z:.21,le:.30976,te:-.051417,y:.511444,th:.060918},
   {z:.60,le:.30976,te:-.051417,y:.511444,th:.060918},
   {z:.80,le:.298066,te:-.045228,y:.511453,th:.057902},
   {z:1.00,le:.282075,te:-.036766,y:.511466,th:.053777},
   {z:1.20,le:.266084,te:-.028304,y:.511479,th:.049653},
   {z:1.40,le:.251014,te:-.017242,y:.511497,th:.043203},
   {z:1.60,le:.235074,te:.014227,y:.511592,th:.035457},
   {z:1.80,le:.219132,te:.004190,y:.511687,th:.027709},
   {z:1.84,le:.18930,te:.006330,y:.51172,th:.026394},
   {z:1.90042,le:.11062,te:.088619,y:.51154,th:.001524}
  ];
  // Measured upper/lower ordinates, normalized to actual root thickness.
  const profile=[[0,0,0],[.02,.308,-.271],[.05,.414,-.401],[.1,.486,-.477],
   [.2,.5,-.491],[.3,.5,-.498],[.4,.485,-.48],[.5,.46,-.449],
   [.6,.403,-.409],[.7,.30,-.358],[.75,.245,-.28],[.8,.185,-.20],
   [.9,.08,-.08],[1,0,0]];
  const airfoil=profile.map(p=>[p[0],p[1]]).concat(profile.slice(1,-1).reverse().map(p=>[p[0],p[2]]));
  const wingAt=(s,key)=>{const z=s*halfS;let i=wingStations.findIndex(w=>w.z>=z);if(i<0)i=wingStations.length-1;const a=wingStations[Math.max(0,i-1)],b=wingStations[i],q=clamp((z-a.z)/(b.z-a.z||1),0,1);return a[key]+(b[key]-a[key])*q;};
  const wPt=(ws,cx,cy)=>[ws.le+(ws.te-ws.le)*cx,ws.y+ws.th*cy,side*ws.z];
  articulatedLoft(f,wingStations.map(w=>({...w,t:w.z})),airfoil,wPt,[
   {a:.21,b:.79,cut:.72,type:'flap'},{a:.80,b:1.38888,cut:.72,type:'flap'},
   {a:1.40064,b:1.87882,cut:.68,type:'aileron'}
  ],side);
  // Wingtip cap & navigation light.
  const wt=wingStations[wingStations.length-1];
  face(airfoil.map(([cx,cy])=>wPt(wt,cx,cy)),'#b5c2c4',3,3);
  const [wx,wy,wz]=wPt(wt,.15,.4);
  face([[wx+.015,wy+.008,wz],[wx-.025,wy+.008,wz],[wx-.025,wy+.022,wz+side*.016],[wx+.015,wy+.022,wz+side*.016]],side<0?'#ef5350':'#4ce08a',3,6);
  // Slender flap track fairings positioned from the same loft stations.
  for(const z of [.32,.68,1.05,1.38]){
   const ss=z/halfS,x=wingAt(ss,'te')+.06,y=wingAt(ss,'y')-.026;
   box(x-.085,side*z-.006,.12,.012,.015,['#9aa8a8','#7d8b8b','#6f7d7e'],y-.018);
  }
  // PW127M Turboprop nacelle (positioned close to fuselage per ATR 72 front/section view).
  const nz=side*.5730997,ny=.4652358,nFront=.5646914,nLen=.450136;
  // [x, half-width, lower, upper], measured independently of the propeller.
  const nacSec=[[.11456,.012,.435,.535],[.12,.01998,.43068,.53535],
   [.18,.04338,.41282,.53858],[.25,.05809,.38527,.54227],
   [.32,.06127,.37486,.54432],[.40,.061675,.35944,.54169],
   [.48,.061675,.34451,.53247],[.53,.05633,.34360,.51984],
   [.56,.04549,.41831,.50983],[.56469,.04292,.42232,.50816]];
  const nacPoint=(row,a)=>[row[0],(row[2]+row[3])/2+(row[3]-row[2])/2*Math.cos(a),nz+row[1]*Math.sin(a)];
  for(let i=1;i<nacSec.length;i++)for(let j=0;j<48;j++){
   const a=j*Math.PI/24,b=(j+1)*Math.PI/24;
   face([nacPoint(nacSec[i-1],a),nacPoint(nacSec[i],a),nacPoint(nacSec[i],b),nacPoint(nacSec[i-1],b)],i===nacSec.length-1?f.accent:'#e4e9e4',3,3,{smooth:true,airframePart:'engine'});
  }
  // Dark oval chin inlet below the propeller axis, recessed behind its lip.
  for(const [x,ry,rz,col] of [[.549,.027,.044,'#606d6d'],[.550,.021,.037,'#10191c']]){
   face(Array.from({length:32},(_,j)=>[x,.375+ry*Math.cos(j*Math.PI/16),nz+rz*Math.sin(j*Math.PI/16)]),col,3,3,{smooth:true});
  }
  // Exhaust tube behind the nacelle.
  for(let j=0;j<24;j++){
   const a=j*Math.PI/12,b=(j+1)*Math.PI/12;
   face([[.115,.479+.018*Math.cos(a),nz+.018*Math.sin(a)],[.0761,.479+.015*Math.cos(a),nz+.015*Math.sin(a)],[.0761,.479+.015*Math.cos(b),nz+.015*Math.sin(b)],[.115,.479+.018*Math.cos(b),nz+.018*Math.sin(b)]],'#505c5c',3,2,{smooth:true});
  }
  // 6-blade 3D solid wide paddle/scimitar propeller (Hamilton Standard 568F) + conical spinner.
  const rotorTarget=[];
  const rFace=(vertices,color)=>rotorTarget.push({vertices,color,layer:3,material:3});
  // Radial edge-angle envelopes fitted to transformed GLB blade sections.
  const bladeStations=[[.032,.17,.76],[.04,.1712,.75858],[.05,.22392,.73756],
   [.06,.30482,.72357],[.08,.3938,.70173],[.10,.44078,.68721],
   [.13,.47635,.66510],[.16,.49001,.63409],[.19,.49151,.59450],
   [.22,.48654,.55145],[.24,.48140,.52098],[.25,.47859,.50573],
   [.258,.47651,.48004],[.258882,.4779,.4779]];
  for(let j=0;j<6;j++){
   const phase=j*Math.PI/3;
   const bladePoint=(row,edge,sgn)=>{
    const [r,lo,hi]=row,angle=phase+(edge?hi:lo),mid=(lo+hi)/2;
    const twist=(edge?1:-1)*.008*(1-r/.30),thick=.0012*(1-r/.30)+.0003;
    return [.590349+twist+sgn*thick,ny+r*Math.cos(angle),nz+r*Math.sin(angle)];
   };
   for(let i=1;i<bladeStations.length;i++){
    const a=bladeStations[i-1],b=bladeStations[i];
    for(const sign of [-1,1])rFace([bladePoint(a,0,sign),bladePoint(b,0,sign),bladePoint(b,1,sign),bladePoint(a,1,sign)],i>bladeStations.length-3?'#d9d1b8':'#252e30');
    for(const edge of [0,1])rFace([bladePoint(a,edge,-1),bladePoint(b,edge,-1),bladePoint(b,edge,1),bladePoint(a,edge,1)],'#354145');
   }
  }
  const hub=Array.from({length:32},(_,j)=>[nFront,ny+.042921*Math.cos(j*Math.PI/16),nz+.042921*Math.sin(j*Math.PI/16)]);
  for(let i=0;i<hub.length;i++)rFace([hub[i],hub[(i+1)%hub.length],[.670092,ny,nz]],'#d4dcd9');
  f.rotors.push({mesh:rotorTarget,pivot:[.590349,ny,nz],dir:1});
  // Swept T-tail horizontal stabilizer (thickened airfoil) at fin top.
  const tailStations=[
   {z:.018,le:-1.57156,te:-1.82590,y:.966516,th:.025183},
   {z:.05,le:-1.577719,te:-1.824166,y:.966516,th:.025183},
   {z:.15,le:-1.596965,te:-1.818772,y:.966516,th:.025183},
   {z:.25,le:-1.616212,te:-1.813379,y:.966516,th:.025183},
   {z:.35,le:-1.635458,te:-1.826246,y:.966516,th:.025183},
   {z:.45,le:-1.654704,te:-1.820464,y:.966516,th:.025183},
   {z:.48,le:-1.691944,te:-1.818612,y:.966023,th:.019769},
   {z:.487118,le:-1.740,te:-1.810,y:.96602,th:.001}
  ];
  const hPt=(hs,cx,cy)=>[hs.le+(hs.te-hs.le)*cx,hs.y+hs.th*cy,side*hs.z];
  articulatedLoft(f,tailStations.map(h=>({...h,t:h.z})),airfoil,hPt,[
   {a:.018,b:.487118,cut:.69,type:'elevator'}
  ],side);
 }
 // Vertical stabilizer with curved dorsal fin & thickened airfoil profile.
 const vStations=[
  {y:.45006,le:-1.34,te:-1.675,th:.0187},
  {y:.50,le:-.66658,te:-1.69081,th:.0187},
  {y:.60,le:-1.12996,te:-1.72368,th:.0187},
  {y:.75,le:-1.37002,te:-1.77298,th:.0187},
  {y:.90,le:-1.50281,te:-1.82227,th:.0187},
  {y:1.00735,le:-1.56697,te:-1.881,th:.0187},
  {y:1.06709,le:-1.70,te:-1.89475,th:.004}
 ];
 const vProf=[[0,0],[.15,1],[.45,.85],[1,0],[.45,-.85],[.15,-1]];
 const vPt=(vs,cx,cz)=>[vs.le+(vs.te-vs.le)*cx,vs.y,vs.th*cz];
 // Keep the dorsal root fixed; split the main fin and rudder on one skin.
 const finRoot=vStations.slice(0,3),finMain=vStations.slice(2);
 drawLiveryFin(f,finRoot,vProf,vPt,'atr',vStations);
 drawLiveryFin(f,finMain,splitFoil(vProf,.77,false),vPt,'atr',vStations);
 const h0=vPt(finMain[0],.77,0),h1=vPt(finMain[finMain.length-1],.77,0);
 const pivot=h0.map((v,k)=>(v+h1[k])/2),d=h1.map((v,k)=>v-h0[k]),len=Math.hypot(...d);
 addSurface(f,'rudder',0,pivot,'y',()=>drawLiveryFin(f,finMain,splitFoil(vProf,.77,true),vPt,'atr',vStations));
 Object.assign(f.surfaces[f.surfaces.length-1],{hingeAxis:d.map(v=>v/len),hingeEnds:[h0,h1]});
 // T-tail bullet fairing at top of vertical fin.
 const bSec=[[-1.54,.002],[-1.59,.020],[-1.68,.024],[-1.78,.016],[-1.84,.002]];
 for(let i=1;i<bSec.length;i++)for(let j=0;j<10;j++){
  const a0=j*Math.PI/5,a1=(j+1)*Math.PI/5;
  const bp=(x,r,a)=>[x,.966516+r*Math.cos(a),r*Math.sin(a)];
  face([bp(bSec[i-1][0],bSec[i-1][1],a0),bp(bSec[i][0],bSec[i][1],a0),bp(bSec[i][0],bSec[i][1],a1),bp(bSec[i-1][0],bSec[i-1][1],a1)],'#ced6d3',3,3);
 }
 // Dorsal VHF blade antennas, top/belly anti-collision beacons & nose gear doors.
 box(.16*L,-.004,.045,.008,.032,['#dfe4de','#b8c2c0','#9aa8a8'],.497);
 box(-.12*L,-.004,.045,.008,.032,['#dfe4de','#b8c2c0','#9aa8a8'],.497);
 for(const [x,y,sgn] of [[-.02,.540,1],[.08,.0995,-1]]){
  for(let j=0;j<24;j++){
   const a=j*Math.PI/12,b=(j+1)*Math.PI/12;
   face([[x+.012*Math.cos(a),y,.008*Math.sin(a)],[x+.012*Math.cos(b),y,.008*Math.sin(b)],[x,y+sgn*.009,0]],'#671d24',3,3,{smooth:true});
  }
 }
 for(const side of [-1,1])face([shell(.426,Math.PI+side*.16,.001),shell(.451,Math.PI+side*.16,.001),shell(.451,Math.PI+side*.25,.001),shell(.426,Math.PI+side*.25,.001)],'#9aa8a8',3,3);
 f.cleanMesh=target.slice();
 for(const r of f.rotors)target.push(...r.mesh);
 for(const s of f.surfaces)target.push(...s.mesh);
 // Twin-wheel nose & main landing gear.
 function wheel(x,z,r,width){
  const p=(a,d,scale=1)=>[x+Math.cos(a)*r*scale,r+Math.sin(a)*r*scale,z+d];
  for(let j=0;j<24;j++){
   const a=j*Math.PI/12,b=(j+1)*Math.PI/12;
   face([p(a,-width),p(a,width),p(b,width),p(b,-width)],'#273032');
   for(const sign of [-1,1]){
    face([p(a,sign*width),p(b,sign*width),p(b,sign*width,.48),p(a,sign*width,.48)],'#364042');
    face([p(a,sign*width,.48),p(b,sign*width,.48),[x,r,z+sign*width]],'#a3afaf');
   }
  }
 }
 function gearTube(a,b,r,color){
  const d=b.map((v,i)=>v-a[i]),len=Math.hypot(...d),n=d.map(v=>v/len);
  const u=Math.abs(n[1])<.9?[-n[2],0,n[0]]:[1,0,0];
  const ul=Math.hypot(...u);for(let k=0;k<3;k++)u[k]/=ul;
  const v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]];
  const p=(c,ang)=>c.map((x,k)=>x+r*(u[k]*Math.cos(ang)+v[k]*Math.sin(ang)));
  for(let j=0;j<12;j++){
   const q=j*Math.PI/6,w=(j+1)*Math.PI/6;
   face([p(a,q),p(b,q),p(b,w),p(a,w)],color,3,2,{smooth:true});
  }
 }
 for(const [x,z,r,topY] of [[1.651127,0,.036773,.17155],[.108434,-.28790,.052856,.16982],[.108434,.28790,.052856,.16982]]){
  const startIdx=target.length;
  const mount=z?[.16991,.16982,Math.sign(z)*.21053]:[x,topY,z];
  const knee=[x+.012,r+(mount[1]-r)*.45,z-Math.sign(z)*.012];
  gearTube([x,r,z],knee,.0045,'#cbd5d4');
  gearTube(knee,mount,.0065,'#9eaeaf');
  if(z)gearTube([x,r+.02,z],[mount[0]+.035,mount[1],mount[2]],.0035,'#99a9ab');
  for(const side of [-1,1])wheel(x,z+side*r*.56,r,r*.34);
  f.gears.push({mesh:target.slice(startIdx),pivot:mount,axis:z===0?'z':'x',dir:z===0?1:(z<0?-1:1)});
 }
 const result=target;target=saved;return result;
}
function b738(f){
 const saved=target;target=[];f.rotors=[];f.gears=[];f.surfaces=[];
 const L=f.length,S=f.span,W=.261,axis=.566;
 // [u, widthScale, heightScale, centerY] smooth B737-800 nose & tailcone profile.
 // Fitted cross-sections from glb/B737-800.glb, mesh Object_8.
 // Reference coordinates: x=(GLB.y+.525)*5.48/38.916,
 // y=(GLB.z+1.622)*5.48/38.916, z=(GLB.x-.0145)*5.48/38.916.
 // Tail fin and underwing equipment are excluded from the fuselage fit.
 const stations=refineStations([
  [-.465,.025,.030,.704],[-.450,.125,.140,.692],
  [-.430,.310,.350,.660],[-.400,.450,.500,.650],
  [-.360,.655,.650,.623],[-.320,.830,.775,.607],
  [-.280,.940,.870,.589],[-.240,.994,.960,.577],
  [-.200,1,1,axis],[.200,.980,1,axis],[.300,.974,1,.568],
  [.350,.922,.982,.563],[.370,.889,.962,.560],
  [.390,.834,.925,.555],[.410,.762,.849,.553],
  [.430,.671,.757,.546],[.450,.551,.624,.523],
  [.470,.409,.411,.504],[.480,.324,.322,.505],
  [.490,.230,.215,.506],[.495,.167,.148,.505],
  [.499,.082,.062,.504],[.500,.015,.014,.504]
 ]);
 function shell(u,a,offset=0){
  const i=stations.findIndex(r=>r[0]>=u);
  const b=stations[i<0?stations.length-1:i],c=stations[Math.max(0,i-1)];
  const t=(u-c[0])/(b[0]-c[0]||1);
  const sw=c[1]+(b[1]-c[1])*t,sh=c[2]+(b[2]-c[2])*t,cy=c[3]+(b[3]-c[3])*t;
  const ca=Math.cos(a),sa=Math.sin(a);
  // Slight 737 double-bubble cross-section (narrower lower cargo lobe).
  const ry=ca>=0?.284:.282;
  const lobe=ca<0?1-.035*(-ca):1;
  return [u*L,cy+(ry*sh+offset)*ca,(W*sw*lobe+offset)*sa];
 }
 const facets=64,step=2*Math.PI/facets;
 for(let i=1;i<stations.length;i++)for(let j=0;j<facets;j++){
  const a=j*step,b=(j+1)*step,u=stations[i-1][0],v=stations[i][0];
  const ca=Math.cos((a+b)/2),isPort=Math.sin((a+b)/2)<0;
  face([shell(u,a),shell(v,a),shell(v,b),shell(u,b)],liveryBand(f,(u+v)*.5,ca),3,3,{
   texKey:f.livery+'|b738',smooth:true,
   uvs:[fuselageUV(u,a,isPort),fuselageUV(v,a,isPort),fuselageUV(v,b,isPort),fuselageUV(u,b,isPort)]
  });
 }
 // Watertight APU exhaust cone at tailcone tip & rounded nose radome cap.
 closeTailCap(shell,-.465,'#2a3437',.704,-.470*L);
 closeNoseCap(shell,.500,'#f4f5f2',f,f.livery+'|b738',.504);
 // Streamlined belly wing-body fairing.
 const wb=[
  [.195,.03,.280],[.140,.19,.252],[.050,.27,.242],
  [-.060,.27,.242],[-.135,.19,.256],[-.185,.04,.285]
 ];
 for(let i=1;i<wb.length;i++){
  const [u0,w0,y0]=wb[i-1],[u1,w1,y1]=wb[i];
  for(let j=0;j<10;j++){
   const a0=-Math.PI/2+j*Math.PI/10,a1=a0+Math.PI/10;
   const p=(u,w,yb,a)=>[u*L,.40-(.40-yb)*Math.cos(a),w*Math.sin(a)];
   face([p(u0,w0,y0,a0),p(u1,w1,y1,a0),p(u1,w1,y1,a1),p(u0,w0,y0,a1)],f.livery==='eva'?'#00843d':'#b8c5c6',3,3);
  }
 }
 // Match front-view window coordinates without distorting them by radial projection.
 // Intersect the nose with each (height, lateral) coordinate; x supplies the
 // windshield rake. Subdivide the skin so the glazing never sinks into the nose.
 function cockpitPane(pts,side,color){
  function onNose(y,z,lift){
   let lo=.32,hi=.500;
   for(let k=0;k<32;k++){
    const u=(lo+hi)*.5;
    const i=stations.findIndex(r=>r[0]>=u),b=stations[i],c=stations[i-1];
    const t=(u-c[0])/(b[0]-c[0]);
    const sw=c[1]+(b[1]-c[1])*t,sh=c[2]+(b[2]-c[2])*t,cy=c[3]+(b[3]-c[3])*t;
    const ca=(y-cy)/(.284*sh);
    const width=Math.abs(ca)<=1?W*sw*Math.sqrt(1-ca*ca):0;
    if(width>z)lo=u;else hi=u;
   }
   return [(lo+hi)*.5*L+lift,y,side*z];
  }
  const sample=(u,v)=>{
   const a=pts[0].map((x,k)=>x+(pts[1][k]-x)*u);
   const b=pts[3].map((x,k)=>x+(pts[2][k]-x)*u);
   return a.map((x,k)=>x+(b[k]-x)*v);
  };
  for(const [inset,col,lift] of [[0,'#aab3b4',.0015],[.045,color,.0025]]){
   const n=6;
   for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const vertex=(u,v)=>{
     const [z,y]=sample(inset+u*(1-2*inset),inset+v*(1-2*inset));
     return onNose(y,z,lift);
    };
    face([vertex(i/n,j/n),vertex((i+1)/n,j/n),vertex((i+1)/n,(j+1)/n),vertex(i/n,(j+1)/n)],col,3,3,{smooth:true});
   }
  }
 }
 // Dense cambered airfoil: rounded leading edge and a sharp trailing edge.
 const airfoil=[];
 for(let j=0;j<=20;j++){
  const x=(1-Math.cos(Math.PI*j/20))*.5;
  const h=5*(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x*x*x-.1036*x*x*x*x);
  airfoil.push([x,.08*Math.sin(Math.PI*x)+h*1.2]);
 }
 for(let j=19;j>0;j--){
  const x=(1-Math.cos(Math.PI*j/20))*.5;
  const h=5*(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x*x*x-.1036*x*x*x*x);
  airfoil.push([x,.08*Math.sin(Math.PI*x)-h*.8]);
 }
 for(const side of [-1,1]){
  // Front photo: near-level main sill, narrow central mullion, swept side
  // panes descending outboard, and two separate eyebrow panes on each side.
  // Each pair is [lateral distance, height] in the aircraft frame.
  cockpitPane([[.007,.707],[.123,.702],[.127,.650],[.007,.653]],side,'#101820');
  cockpitPane([[.130,.702],[.145,.700],[.171,.624],[.134,.650]],side,'#17232e');
  cockpitPane([[.151,.699],[.166,.694],[.188,.646],[.177,.621]],side,'#1b2935');
  cockpitPane([[.065,.743],[.101,.739],[.105,.718],[.062,.723]],side,'#15212a');
  cockpitPane([[.111,.738],[.128,.731],[.141,.716],[.120,.719]],side,'#182630');
  // Swept wing with Yehudi trailing-edge kink & Blended Winglet calibrated to B737-800.glb.
  const halfS=S*.5;
  // Spanwise cuts measured from the reference mesh; values in scene units.
  const wingStations=[
   {z:.18,le:.766,te:-.201,y:.417,th:.135},
   {z:.30,le:.687,te:-.200,y:.429,th:.123},
   {z:.50,le:.549,te:-.200,y:.448,th:.093},
   {z:1.00,le:.254,te:-.278,y:.495,th:.049},
   {z:1.40,le:.040,te:-.385,y:.535,th:.042},
   {z:1.80,le:-.174,te:-.512,y:.575,th:.033},
   {z:2.20,le:-.388,te:-.646,y:.614,th:.024},
   {z:2.40,le:-.497,te:-.715,y:.633,th:.020}
  ];
  const wPt=(ws,cx,cy)=>[ws.le+(ws.te-ws.le)*cx,ws.y+ws.th*cy,side*ws.z];
  for(let i=1;i<wingStations.length;i++){
   const s0=wingStations[i-1],s1=wingStations[i];
   for(let j=0;j<airfoil.length;j++){
    const a0=airfoil[j],a1=airfoil[(j+1)%airfoil.length];
    const col=j<3||j>airfoil.length-4?'#e0e5df':j<=20?'#cad4d5':'#96a6a7';
    face([wPt(s0,a0[0],a0[1]),wPt(s1,a0[0],a0[1]),wPt(s1,a1[0],a1[1]),wPt(s0,a1[0],a1[1])],col,3,3,{smooth:true});
   }
  }
  // Smooth curved Blended Winglet (matched to B737-800 reference photos).
  const wlStations=[
   wingStations[wingStations.length-1],
   {z:2.45,le:-.525,te:-.733,y:.646,th:.011},
   {z:2.50,le:-.587,te:-.750,y:.680,th:.010},
   {z:2.54,le:-.669,te:-.781,y:.779,th:.008},
   {z:2.57,le:-.730,te:-.813,y:.889,th:.006},
   {z:2.60,le:-.793,te:-.840,y:.973,th:.004}
  ];
  for(let i=1;i<wlStations.length;i++){
   const s0=wlStations[i-1],s1=wlStations[i];
   for(let j=0;j<airfoil.length;j++){
    const a0=airfoil[j],a1=airfoil[(j+1)%airfoil.length];
    const col=i<=2?'#cad4d5':f.color;
    face([wPt(s0,a0[0],a0[1]),wPt(s1,a0[0],a0[1]),wPt(s1,a1[0],a1[1]),wPt(s0,a1[0],a1[1])],col,3,3,{smooth:true});
   }
  }
  face(airfoil.map(([cx,cy])=>wPt(wlStations[wlStations.length-1],cx,cy)),f.color,3,3);
  const [wx,wy,wz]=wPt(wlStations[1],.2,.5);
  face([[wx+.018,wy+.008,wz],[wx-.028,wy+.008,wz],[wx-.028,wy+.025,wz+side*.016],[wx+.018,wy+.025,wz+side*.016]],side<0?'#ef5350':'#4ce08a',3,6);
  const wingAt=(s,key)=>{
   const z=s*halfS;
   let i=wingStations.findIndex(w=>w.z>=z);
   if(i<0)i=wingStations.length-1;
   const a=wingStations[Math.max(0,i-1)],b=wingStations[i];
   const q=clamp((z-a.z)/(b.z-a.z||1),0,1);
   return a[key]+(b[key]-a[key])*q;
  };
  const getB738LE=s=>wingAt(s,'le'),getB738TE=s=>wingAt(s,'te');
  for(const [sA,sB] of [[.14,.34],[.36,.68],[.70,.95]]){
   const zA=sA*halfS,zB=sB*halfS;
   const yA=wingAt(sA,'y')+wingAt(sA,'th')*.32,yB=wingAt(sB,'y')+wingAt(sB,'th')*.32;
   const leA=getB738LE(sA),teA=getB738TE(sA),leB=getB738LE(sB),teB=getB738TE(sB);
   face([[leA+(teA-leA)*.74,yA,side*zA],[leB+(teB-leB)*.74,yB,side*zB],[leB+(teB-leB)*.76,yB,side*zB],[leA+(teA-leA)*.76,yA,side*zA]],'#748486',3,3);
  }
  buildWingSurfaces(f,side,halfS,getB738LE,getB738TE,s=>wingAt(s,'y'),.065,.012);
  for(const fs of [.24,.42,.60,.78]){
   const zF=side*fs*halfS;
   const leF=getB738LE(fs),teF=getB738TE(fs);
   const fx=leF+(teF-leF)*.76,fy=wingAt(fs,'y')-.028;
   const canoe=[[fx+.06,fy,zF,0],[fx-.02,fy-.022,zF,.022],[fx-.18,fy-.036,zF,.020],[fx-.28,fy-.015,zF,.005]];
   for(let i=1;i<canoe.length;i++)for(let j=0;j<8;j++){
    const a0=j*Math.PI/4,a1=(j+1)*Math.PI/4;
    const cp=(c,a)=>[c[0],c[1]+c[3]*Math.cos(a),c[2]+c[3]*Math.sin(a)];
    face([cp(canoe[i-1],a0),cp(canoe[i],a0),cp(canoe[i],a1),cp(canoe[i-1],a1)],'#9aa8a8',3,3);
   }
  }
  // CFM56-7B "Hamster Pouch" nacelle matched to B737-800 reference photos.
  const nz=side*.788,ny=.278,nr=.114,nFront=.162*L,nLen=.098*L;
  const nSec=[[0,.86],[.06,.99],[.22,1.03],[.72,.96],[.98,.76],[.97,.54],[.68,.50]];
  const nPt=(d,sc,a)=>{
   const flat=Math.cos(a)<0?Math.max(-.80,Math.cos(a)):Math.cos(a);
   const widen=Math.cos(a)<0?1+.09*(-Math.cos(a)):1;
   return [nFront-nLen*d,ny+nr*sc*flat,nz+nr*sc*widen*Math.sin(a)];
  };
  for(let i=1;i<nSec.length;i++)for(let j=0;j<48;j++){
   const a0=j*Math.PI/24,a1=(j+1)*Math.PI/24;
   const col=['#d8e0e2','#f2f4f0','#ecefe8','#c4cfd0','#525f62','#242e30'][i-1];
   face([nPt(...nSec[i-1],a0),nPt(...nSec[i],a0),nPt(...nSec[i],a1),nPt(...nSec[i-1],a1)],col,3,i===1?2:3,{smooth:true});
  }
  // Metallic bronze-titanium core exhaust nozzle & center plug cone.
  for(let j=0;j<16;j++){
   const a0=j*Math.PI/8,a1=(j+1)*Math.PI/8;
   face([nPt(.98,.70,a0),nPt(1.18,.48,a0),nPt(1.18,.48,a1),nPt(.98,.70,a1)],'#7a6a58',3,2);
   face([nPt(1.06,.34,a0),[nFront-nLen*1.26,ny,nz],nPt(1.06,.34,a1)],'#47403a',3,2);
  }
  face(Array.from({length:24},(_,j)=>nPt(.16,.83,j*Math.PI/12)),'#1e272c',3,3);
  // Fan rotor + spinner.
  const rotorTarget=[];
  const rFace=(vertices,color)=>rotorTarget.push({vertices,color,layer:3,material:3});
  for(let j=0;j<18;j++){const a=j*Math.PI/9;rFace([nPt(.14,.15,a),nPt(.14,.81,a+.24),nPt(.14,.81,a+.33)],'#5f6d71')}
  const hub=Array.from({length:12},(_,j)=>nPt(.12,.22,j*Math.PI/6));
  for(let i=0;i<hub.length;i++)rFace([hub[i],hub[(i+1)%hub.length],[nFront-.018,ny,nz]],'#c5cecb');
  f.rotors.push({mesh:rotorTarget,pivot:[nFront,ny,nz],dir:1});
  // Aerodynamic engine pylon.
  for(const off of [-.024,.024]){
   face([[nFront-nLen*.20,ny+nr*.78,nz+off],[nFront-nLen*.42,.46,nz+off],[nFront-nLen*.98,.47,nz+off],[nFront-nLen*.76,ny+nr*.70,nz+off]],'#9dabac',3,3);
  }
  // Swept horizontal stabilizer calibrated to B737-800.glb.
  const hRoot={z:.04,le:-1.980,te:-2.480,y:.701,th:.050},hTip={z:.98,le:-2.609,te:-2.729,y:.800,th:.018};
  const hPt=(hs,cx,cy)=>[hs.le+(hs.te-hs.le)*cx,hs.y+hs.th*cy,side*hs.z];
  for(let j=0;j<airfoil.length;j++){
   const a0=airfoil[j],a1=airfoil[(j+1)%airfoil.length];
   face([hPt(hRoot,a0[0],a0[1]),hPt(hTip,a0[0],a0[1]),hPt(hTip,a1[0],a1[1]),hPt(hRoot,a1[0],a1[1])],j<=20?'#c5d0d1':'#95a5a6',3,3);
  }
  face(airfoil.map(([cx,cy])=>hPt(hTip,cx,cy)),'#b5c2c4',3,3);
  buildTailSurfaces(f,null,hRoot,hTip,side);
 }
 // Vertical stabilizer calibrated to B737-800.glb.
 const vStations=[
  {y:.750,le:-.182*L,te:-.450*L,th:.046},
  {y:.970,le:-.290*L,te:-.465*L,th:.042},
  {y:1.805,le:-.452*L,te:-.492*L,th:.012}
 ];
 const vProf=[[0,0],[.15,1],[.45,.85],[1,0],[.45,-.85],[.15,-1]];
 const vPt=(vs,cx,cz)=>[vs.le+(vs.te-vs.le)*cx,vs.y,vs.th*cz];
 drawLiveryFin(f,vStations,vProf,vPt,'b738');
 buildRudderSurface(f,vStations,'b738');
 face(vProf.map(([cx,cz])=>vPt(vStations[2],cx,cz)),f.color,3,3);
 // Dorsal VHF antenna & top/belly anti-collision beacons + nose gear doors.
 box(.14*L,-.004,.055,.008,.038,['#dfe4de','#b8c2c0','#9aa8a8'],.852);
 face([[-.03*L,.862,-.022],[.02*L,.862,-.022],[.02*L,.862,.022],[-.03*L,.862,.022]],'#ff6347',3,6);
 face([[-.02*L,.168,-.020],[.02*L,.168,-.020],[.02*L,.168,.020],[-.02*L,.168,.020]],'#ff6347',3,6);
 box(.365*L,-.046,.085,.006,.085,['#b5c2c4','#9aa8a8','#829393'],.18);
 box(.365*L,.040,.085,.006,.085,['#b5c2c4','#9aa8a8','#829393'],.18);
 box(-.506*L,.004,.025,.018,.018,['#5a6468','#3d4649','#242e30'],.699);
 f.cleanMesh=target.slice();
 for(const r of f.rotors)target.push(...r.mesh);
 for(const s of f.surfaces)target.push(...s.mesh);
 function wheel(x,z,r,width){
  const p=(a,d,scale=1)=>[x+Math.cos(a)*r*scale,r+Math.sin(a)*r*scale,z+d];
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6,b=(j+1)*Math.PI/6;
   face([p(a,-width),p(a,width),p(b,width),p(b,-width)],'#273032');
   for(const sign of [-1,1]){
    face([p(a,sign*width),p(b,sign*width),p(b,sign*width,.47),p(a,sign*width,.47)],'#364042');
    face([p(a,sign*width,.47),p(b,sign*width,.47),[x,r,z+sign*width]],'#a3afaf');
   }
  }
 }
 function gearTube(a,b,r,color){
  const d=b.map((v,i)=>v-a[i]),len=Math.hypot(...d),n=d.map(v=>v/len);
  const u=Math.abs(n[1])<.9?[-n[2],0,n[0]]:[1,0,0];
  const ul=Math.hypot(...u);for(let k=0;k<3;k++)u[k]/=ul;
  const v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]];
  const p=(c,ang)=>c.map((x,k)=>x+r*(u[k]*Math.cos(ang)+v[k]*Math.sin(ang)));
  for(let j=0;j<12;j++){
   const q=j*Math.PI/6,w=(j+1)*Math.PI/6;
   face([p(a,q),p(b,q),p(b,w),p(a,w)],color,3,2,{smooth:true});
  }
 }
 for(const [x,z,r,topY] of [[L*.394,0,.044,.340],[-L*.005,-.425,.074,.445],[-L*.005,.425,.074,.445]]){
  const startIdx=target.length;
  const isNose=z===0;
  const joint=r+(topY-r)*.44;
  gearTube([x,r,z],[x,joint,z],isNose?.007:.010,'#d5dedd');
  gearTube([x,joint,z],[x,topY,z],isNose?.010:.014,'#a6b4b3');
  gearTube([x,r,z-r*.65],[x,r,z+r*.65],isNose?.008:.012,'#7e8d90');
  if(isNose){
   // Diagonal aft drag brace + taxi light housing.
   box(x-.038,z-.007,.026,.014,.014,['#b8c2c0','#9aa8a8','#7d8b8b'],r+(topY-r)*.52);
   face([[x+.019,r+(topY-r)*.45,z-.014],[x+.019,r+(topY-r)*.45,z+.014],[x+.019,r+(topY-r)*.58,z+.014],[x+.019,r+(topY-r)*.58,z-.014]],'#fff7d6',3,6);
  }else{
   // Inward diagonal main gear side-brace strut.
   const inZ=z>0?z-.085:z+.085;
   gearTube([x,r+.04,z],[x,topY,inZ],.007,'#b8c2c0');
  }
  for(const side of [-1,1])wheel(x,z+side*r*(isNose?.64:.58),r,r*.35);
  f.gears.push({mesh:target.slice(startIdx),pivot:[x,topY,z],axis:isNose?'z':'x',dir:isNose?1:(z<0?-1:1)});
 }
 const result=target;target=saved;return result;
}
function a321(f){
 const saved=target;target=[];f.rotors=[];f.gears=[];f.surfaces=[];
 const L=f.length,S=f.span,W=.298,axis=.575;
 // [u, widthScale, heightScale, centerY] matched to Airbus A321-200 3-view & Front photo.
 // Fitted GLB sections; offline axes documented in measure-a321.cjs.
 const stations=refineStations([
  [-.500,.08,.12,.726],[-.480,.233,.246,.714],
  [-.460,.397,.350,.699],[-.430,.536,.454,.685],
  [-.400,.637,.550,.675],[-.360,.771,.660,.650],
  [-.320,.863,.775,.627],[-.280,.944,.865,.607],
  [-.240,.997,.915,.592],[-.200,1,.949,.584],
  [-.140,1,1,axis],[.350,1,.996,.574],
  [.380,.994,.973,.572],[.400,.963,.945,.569],
  [.420,.900,.893,.562],[.440,.792,.805,.547],
  [.460,.665,.632,.513],[.480,.481,.435,.485],
  [.490,.368,.334,.485],[.499,.149,.113,.489],
  [.500,.035,.025,.489]
 ]);
 function shell(u,a,offset=0){
  const i=stations.findIndex(r=>r[0]>=u);
  const b=stations[i<0?stations.length-1:i],c=stations[Math.max(0,i-1)];
  const t=(u-c[0])/(b[0]-c[0]||1);
  const sw=c[1]+(b[1]-c[1])*t,sh=c[2]+(b[2]-c[2])*t,cy=c[3]+(b[3]-c[3])*t;
  const ca=Math.cos(a),sa=Math.sin(a);
  const ry=.313;
  return [u*L,cy+(ry*sh+offset)*ca,(W*sw+offset)*sa];
 }
 const facets=64,step=2*Math.PI/facets;
 for(let i=1;i<stations.length;i++)for(let j=0;j<facets;j++){
  const a=j*step,b=(j+1)*step,u=stations[i-1][0],v=stations[i][0];
  const ca=Math.cos((a+b)/2),isPort=Math.sin((a+b)/2)<0;
  face([shell(u,a),shell(v,a),shell(v,b),shell(u,b)],liveryBand(f,(u+v)*.5,ca),3,3,{
   texKey:f.livery+'|a321',smooth:true,
   uvs:[fuselageUV(u,a,isPort),fuselageUV(v,a,isPort),fuselageUV(v,b,isPort),fuselageUV(u,b,isPort)]
  });
 }
 // APU exhaust cone at tailcone tip & rounded nose radome cap.
 closeTailCap(shell,-.500,'#2a3437',.726,-.501*L);
 closeNoseCap(shell,.500,'#f4f5f0',f,f.livery+'|a321',.489);
 // Streamlined belly wing-body fairing.
 const wb=[
  [.165,.03,.279],[.110,.20,.249],[.030,.30,.240],
  [-.070,.30,.240],[-.135,.20,.254],[-.175,.04,.284]
 ];
 for(let i=1;i<wb.length;i++){
  const [u0,w0,y0]=wb[i-1],[u1,w1,y1]=wb[i];
  for(let j=0;j<10;j++){
   const a0=-Math.PI/2+j*Math.PI/10,a1=a0+Math.PI/10;
   const p=(u,w,yb,a)=>[u*L,.40-(.40-yb)*Math.cos(a),w*Math.sin(a)];
   face([p(u0,w0,y0,a0),p(u1,w1,y1,a0),p(u1,w1,y1,a1),p(u0,w0,y0,a1)],f.livery==='eva'?'#00843d':'#b8c5c6',3,3);
  }
 }
 // Match front-view window coordinates without distorting them by radial projection.
 // Intersect the nose with each (height, lateral) coordinate; x supplies the
 // windshield rake. Subdivide the skin so the glazing never sinks into the nose.
 function cockpitPane(pts,side,color){
  function onNose(y,z,lift){
   let lo=.32,hi=.500;
   for(let k=0;k<32;k++){
    const u=(lo+hi)*.5;
    const i=stations.findIndex(r=>r[0]>=u),b=stations[i],c=stations[i-1];
    const t=(u-c[0])/(b[0]-c[0]);
    const sw=c[1]+(b[1]-c[1])*t,sh=c[2]+(b[2]-c[2])*t,cy=c[3]+(b[3]-c[3])*t;
    const ca=(y-cy)/(.313*sh);
    const width=Math.abs(ca)<=1?W*sw*Math.sqrt(1-ca*ca):0;
    if(width>z)lo=u;else hi=u;
   }
   return [(lo+hi)*.5*L+lift,y,side*z];
  }
  const sample=(u,v)=>{
   const a=pts[0].map((x,k)=>x+(pts[1][k]-x)*u);
   const b=pts[3].map((x,k)=>x+(pts[2][k]-x)*u);
   return a.map((x,k)=>x+(b[k]-x)*v);
  };
  for(const [inset,col,lift] of [[0,'#aab3b4',.0015],[.045,color,.0025]]){
   const n=6;
   for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const vertex=(u,v)=>{
     const [z,y]=sample(inset+u*(1-2*inset),inset+v*(1-2*inset));
     return onNose(y,z,lift);
    };
    face([vertex(i/n,j/n),vertex((i+1)/n,j/n),vertex((i+1)/n,(j+1)/n),vertex(i/n,(j+1)/n)],col,3,3,{smooth:true});
   }
  }
 }
 // Dense cambered airfoil: rounded leading edge and a sharp trailing edge.
 const airfoil=[];
 for(let j=0;j<=20;j++){
  const x=(1-Math.cos(Math.PI*j/20))*.5;
  const h=5*(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x*x*x-.1036*x*x*x*x);
  airfoil.push([x,.08*Math.sin(Math.PI*x)+h*1.2]);
 }
 for(let j=19;j>0;j--){
  const x=(1-Math.cos(Math.PI*j/20))*.5;
  const h=5*(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x*x*x-.1036*x*x*x*x);
  airfoil.push([x,.08*Math.sin(Math.PI*x)-h*.8]);
 }
 for(const side of [-1,1]){
  // Six-pane Airbus glazing matched to the supplied front photo.
  // Narrow central mullion, nearly level lower sill, swept outer side panes.
  cockpitPane([[.006,.737],[.123,.742],[.143,.672],[.007,.670]],side,'#101a23');
  cockpitPane([[.132,.742],[.159,.742],[.205,.655],[.153,.671]],side,'#15232e');
  cockpitPane([[.166,.740],[.186,.736],[.234,.652],[.216,.654]],side,'#1b2b37');
  // Swept wing with trailing-edge kink & airfoil cross-section.
  const halfS=S*.5;
  const wingStations=[
   {z:.20,le:.80,te:-.215,y:.435,th:.160},
   {z:.50,le:.619,te:-.215,y:.450,th:.128},
   {z:.80,le:.472,te:-.215,y:.481,th:.097},
   {z:1.00,le:.330,te:-.228,y:.500,th:.081},
   {z:1.30,le:.182,te:-.313,y:.521,th:.070},
   {z:1.60,le:.034,te:-.397,y:.543,th:.058},
   {z:1.90,le:-.114,te:-.481,y:.565,th:.047},
   {z:2.20,le:-.262,te:-.565,y:.586,th:.035},
   {z:2.45,le:-.385,te:-.638,y:.604,th:.026},
   {z:2.57,le:-.458,te:-.675,y:.616,th:.018}
  ];
  const wingAt=(s,key)=>{
   const z=s*halfS;let i=wingStations.findIndex(w=>w.z>=z);
   if(i<0)i=wingStations.length-1;
   const a=wingStations[Math.max(0,i-1)],b=wingStations[i];
   const q=clamp((z-a.z)/(b.z-a.z||1),0,1);return a[key]+(b[key]-a[key])*q;
  };
  const getA321LE=s=>wingAt(s,'le'),getA321TE=s=>wingAt(s,'te');
  const wPt=(ws,cx,cy)=>[ws.le+(ws.te-ws.le)*cx,ws.y+ws.th*cy,side*ws.z];
  articulatedLoft(f,wingStations.map(w=>({...w,t:w.z})),airfoil,wPt,[
   {a:.14*halfS,b:.34*halfS,cut:.75,type:'flap'},
   {a:.36*halfS,b:.68*halfS,cut:.75,type:'flap'},
   {a:.70*halfS,b:.95*halfS,cut:.75,type:'aileron'}
  ],side);
  // Classic A321-200 swept arrow-head Wingtip Fence (scaled to 1.15m real height per A321-200 3-view).
  const wt=wingStations[wingStations.length-1],fc=wt.le-wt.te;
  for(const dz of [0,side*.008]){
   const fz=side*halfS+dz;
   // Upper swept fin (+0.095) + lower swept fin (-0.065).
   face([[wt.le+.014,wt.y+.006,fz],[wt.le-fc*.34,wt.y+.095,fz],[wt.te-.008,wt.y+.084,fz],[wt.te-.010,wt.y+.004,fz]],f.color,3,3);
   face([[wt.le+.010,wt.y-.004,fz],[wt.te-.010,wt.y-.004,fz],[wt.te-.008,wt.y-.056,fz],[wt.le-fc*.38,wt.y-.065,fz]],f.color,3,3);
  }
  const fz0=side*halfS,fz1=side*(halfS+.008);
  face([[wt.le+.014,wt.y+.006,fz0],[wt.le-fc*.34,wt.y+.095,fz0],[wt.le-fc*.34,wt.y+.095,fz1],[wt.le+.014,wt.y+.006,fz1]],'#e6ecea',3,2);
  face([[wt.le+.010,wt.y-.004,fz0],[wt.le-fc*.38,wt.y-.065,fz0],[wt.le-fc*.38,wt.y-.065,fz1],[wt.le+.010,wt.y-.004,fz1]],'#e6ecea',3,2);
  // Wingtip nav light.
  const [wx,wy,wz]=wPt(wt,.15,.4);
  face([[wx+.018,wy+.008,wz],[wx-.028,wy+.008,wz],[wx-.028,wy+.025,wz+side*.016],[wx+.018,wy+.025,wz+side*.016]],side<0?'#ef5350':'#4ce08a',3,6);
  // 4 streamlined flap track canoe fairings under each wing.
  for(const fs of [.24,.42,.60,.78]){
   const zF=side*fs*halfS;
   const leF=getA321LE(fs),teF=getA321TE(fs);
   const fx=leF+(teF-leF)*.76,fy=wingAt(fs,'y')-.030;
   const canoe=[[fx+.06,fy,zF,0],[fx-.02,fy-.022,zF,.024],[fx-.18,fy-.036,zF,.022],[fx-.28,fy-.015,zF,.005]];
   for(let i=1;i<canoe.length;i++)for(let j=0;j<8;j++){
    const a0=j*Math.PI/4,a1=(j+1)*Math.PI/4;
    const cp=(c,a)=>[c[0],c[1]+c[3]*Math.cos(a),c[2]+c[3]*Math.sin(a)];
    face([cp(canoe[i-1],a0),cp(canoe[i],a0),cp(canoe[i],a1),cp(canoe[i-1],a1)],'#9aa8a8',3,3);
   }
  }
  // Circular CFM56-5B / V2500 nacelle (short realistic length per A321-200 3-view).
  const nz=side*.938,ny=.316,nr=.161,nFront=.852,nLen=.83;
  const nSec=[[0,.86],[.08,.99],[.28,1.02],[.74,.90],[.98,.66],[.97,.50],[.70,.48]];
  const nPt=(d,sc,a)=>[nFront-nLen*d,ny+nr*sc*Math.cos(a),nz+nr*sc*Math.sin(a)];
  for(let i=1;i<nSec.length;i++)for(let j=0;j<48;j++){
   const a0=j*Math.PI/24,a1=(j+1)*Math.PI/24;
   const col=['#d8e0e2','#f4f5f0','#ecefe8','#c4cfd0','#525f62','#242e30'][i-1];
   face([nPt(...nSec[i-1],a0),nPt(...nSec[i],a0),nPt(...nSec[i],a1),nPt(...nSec[i-1],a1)],col,3,i===1?2:3,{smooth:true});
  }
  for(let j=0;j<16;j++){
   const a0=j*Math.PI/8,a1=(j+1)*Math.PI/8;
   face([nPt(.98,.66,a0),nPt(1.14,.46,a0),nPt(1.14,.46,a1),nPt(.98,.66,a1)],'#6d7b80',3,2);
   face([nPt(1.04,.30,a0),[nFront-nLen*1.22,ny,nz],nPt(1.04,.30,a1)],'#4f5b5e',3,2);
  }
  face(Array.from({length:24},(_,j)=>nPt(.16,.83,j*Math.PI/12)),'#1e272c',3,3);
  // Fan rotor + spinner (co-rotating).
  const rotorTarget=[];
  const rFace=(vertices,color)=>rotorTarget.push({vertices,color,layer:3,material:3});
  for(let j=0;j<20;j++){const a=j*Math.PI/10;rFace([nPt(.14,.15,a),nPt(.14,.81,a+.22),nPt(.14,.81,a+.31)],'#5f6d71')}
  const hub=Array.from({length:12},(_,j)=>nPt(.12,.22,j*Math.PI/6));
  for(let i=0;i<hub.length;i++)rFace([hub[i],hub[(i+1)%hub.length],[nFront-.018,ny,nz]],'#c5cecb');
  f.rotors.push({mesh:rotorTarget,pivot:[nFront,ny,nz],dir:1});
  // Aerodynamic engine pylon.
  for(const off of [-.028,.028]){
   face([[nFront-nLen*.20,ny+nr*.78,nz+off],[nFront-nLen*.42,.44,nz+off],[nFront-nLen*.98,.45,nz+off],[nFront-nLen*.76,ny+nr*.70,nz+off]],'#9dabac',3,3);
  }
  // Swept horizontal stabilizer with 6-deg dihedral & airfoil thickness.
  const hRoot={z:.04,le:-2.30,te:-2.78,y:.680,th:.045},hTip={z:.99,le:-2.86,te:-3.00,y:.760,th:.012};
  const hPt=(hs,cx,cy)=>[hs.le+(hs.te-hs.le)*cx,hs.y+hs.th*cy,side*hs.z];
  articulatedLoft(f,[{...hRoot,t:hRoot.z},{...hTip,t:hTip.z}],airfoil,hPt,[
   {a:hRoot.z,b:hTip.z,cut:.74,type:'elevator'}
  ],side);
 }
 // Clean Airbus vertical stabilizer (no long dorsal fin) with thickened airfoil.
 const vStations=[
  {y:.760,le:-.295*L,te:-.460*L,th:.046},
  {y:.850,le:-.322*L,te:-.464*L,th:.040},
  {y:1.668,le:-.425*L,te:-.480*L,th:.012}
 ];
 const vProf=[[0,0],[.15,1],[.45,.85],[1,0],[.45,-.85],[.15,-1]];
 const vPt=(vs,cx,cz)=>[vs.le+(vs.te-vs.le)*cx,vs.y,vs.th*cz];
 drawLiveryFin(f,vStations,vProf,vPt,'a321');
 buildRudderSurface(f,vStations,'a321');
 face(vProf.map(([cx,cz])=>vPt(vStations[2],cx,cz)),f.color,3,3);
 // Dual dorsal VHF antennas, top/belly anti-collision beacons & nose gear doors.
 box(.30*L,-.004,.055,.008,.038,['#dfe4de','#b8c2c0','#9aa8a8'],.890);
 box(-.08*L,-.004,.055,.008,.038,['#dfe4de','#b8c2c0','#9aa8a8'],.890);
 face([[-.03*L,.900,-.022],[.02*L,.900,-.022],[.02*L,.900,.022],[-.03*L,.900,.022]],'#ff6347',3,6);
 face([[-.02*L,.192,-.020],[.02*L,.192,-.020],[.02*L,.192,.020],[-.02*L,.192,.020]],'#ff6347',3,6);
 // Closed door outlines follow the belly instead of floating below it.
 for(const side of [-1,1]){
  const a=Math.PI+side*.025,b=Math.PI+side*.16;
  face([shell(.402,a,.001),shell(.425,a,.001),shell(.425,b,.001),shell(.402,b,.001)],'#9aa8a8',3,3,{smooth:true,airframePart:'noseGearDoor'});
 }
 f.cleanMesh=target.slice();
 for(const r of f.rotors)target.push(...r.mesh);
 for(const s of f.surfaces)target.push(...s.mesh);
 function wheel(x,z,r,width){
  const p=(a,d,scale=1)=>[x+Math.cos(a)*r*scale,r+Math.sin(a)*r*scale,z+d];
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6,b=(j+1)*Math.PI/6;
   face([p(a,-width),p(a,width),p(b,width),p(b,-width)],'#273032');
   for(const sign of [-1,1]){
    face([p(a,sign*width),p(b,sign*width),p(b,sign*width,.47),p(a,sign*width,.47)],'#364042');
    face([p(a,sign*width,.47),p(b,sign*width,.47),[x,r,z+sign*width]],'#a3afaf');
   }
  }
 }
 function gearTube(a,b,r,color){
  const d=b.map((v,i)=>v-a[i]),len=Math.hypot(...d),n=d.map(v=>v/len);
  const u=Math.abs(n[1])<.9?[-n[2],0,n[0]]:[1,0,0];
  const ul=Math.hypot(...u);for(let k=0;k<3;k++)u[k]/=ul;
  const v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]];
  const p=(c,ang)=>c.map((x,k)=>x+r*(u[k]*Math.cos(ang)+v[k]*Math.sin(ang)));
  for(let j=0;j<12;j++){
   const q=j*Math.PI/6,w=(j+1)*Math.PI/6;
   face([p(a,q),p(b,q),p(b,w),p(a,w)],color,3,2,{smooth:true});
  }
 }
 for(const [x,z,r,topY] of [[2.54,0,.055,.35],[-.025,-.565,.076,.445],[-.025,.565,.076,.445]]){
  const startIdx=target.length;
  const joint=r+(topY-r)*.45;
  gearTube([x,r,z],[x,joint,z],.009,'#d5dedd');
  gearTube([x,joint,z],[x,topY,z],.013,'#a6b4b3');
  gearTube([x,r,z-r*.65],[x,r,z+r*.65],.010,'#7e8d90');
  if(z)gearTube([x,r+.06,z],[x+.05,topY,z-Math.sign(z)*.12],.007,'#a6b4b3');
  for(const side of [-1,1])wheel(x,z+side*r*.54,r,r*.35);
  f.gears.push({mesh:target.slice(startIdx),pivot:[x,topY,z],axis:z===0?'z':'x',dir:z===0?1:(z<0?-1:1)});
 }
 const result=target;target=saved;return result;
}
function md82(f){
 const saved=target;target=[];f.rotors=[];f.gears=[];f.surfaces=[];
 const L=f.length,S=f.span,W=.232,axis=.410;
 // [u, widthScale, heightScale, centerY] matched to McDonnell Douglas MD-82 3-view & Front photo.
 const stations=refineStations([
  [-.500,.05,.18,.495],[-.455,.24,.40,.478],[-.380,.55,.66,.448],
  [-.300,.82,.86,.425],[-.230,.96,.97,.414],[-.170,1,1,axis],
  [.385,1,1,axis],[.420,.94,.92,.404],[.452,.78,.76,.390],
  [.476,.58,.56,.378],[.491,.38,.36,.371],[.497,.21,.20,.368],[.4995,.09,.09,.367]
 ]);
 function shell(u,a,offset=0){
  const i=stations.findIndex(r=>r[0]>=u);
  const b=stations[i<0?stations.length-1:i],c=stations[Math.max(0,i-1)];
  const t=(u-c[0])/(b[0]-c[0]||1);
  const sw=c[1]+(b[1]-c[1])*t,sh=c[2]+(b[2]-c[2])*t,cy=c[3]+(b[3]-c[3])*t;
  const ca=Math.cos(a),sa=Math.sin(a);
  return [u*L,cy+(.250*sh+offset)*ca,(W*sw+offset)*sa];
 }
 const facets=40,step=2*Math.PI/facets;
 for(let i=1;i<stations.length;i++)for(let j=0;j<facets;j++){
  const a=j*step,b=(j+1)*step,u=stations[i-1][0],v=stations[i][0];
  const ca=Math.cos((a+b)/2),isPort=Math.sin((a+b)/2)<0;
  face([shell(u,a),shell(v,a),shell(v,b),shell(u,b)],liveryBand(f,(u+v)*.5,ca),3,3,{
   texKey:f.livery+'|md82',smooth:true,
   uvs:[fuselageUV(u,a,isPort),fuselageUV(v,a,isPort),fuselageUV(v,b,isPort),fuselageUV(u,b,isPort)]
  });
 }
 closeTailCap(shell,-.500,'#343e40',.495,-.504*L);
 closeNoseCap(shell,.4995,'#f5f6f3',f,f.livery+'|md82',.367);
 // Streamlined belly wing-body fairing.
 const wb=[
  [.070,.02,.185],[.020,.17,.152],[-.055,.22,.148],
  [-.130,.20,.152],[-.185,.12,.166],[-.220,.03,.190]
 ];
 for(let i=1;i<wb.length;i++){
  const [u0,w0,y0]=wb[i-1],[u1,w1,y1]=wb[i];
  for(let j=0;j<10;j++){
   const a0=-Math.PI/2+j*Math.PI/10,a1=a0+Math.PI/10;
   const p=(u,w,yb,a)=>[u*L,.28-(.28-yb)*Math.cos(a),w*Math.sin(a)];
   face([p(u0,w0,y0,a0),p(u1,w1,y1,a0),p(u1,w1,y1,a1),p(u0,w0,y0,a1)],'#d91e26',3,3);
  }
 }
 function skin(pts,side,color,lift=.0035){
  drawCurvedSkin(shell,pts,side,color,lift,4);
 }
 const airfoil=[[0,0],[.08,.55],[.28,.95],[.58,.65],[1,0],[.55,-.15],[.20,-.22],[.05,-.18]];
 for(const side of [-1,1]){
  // Classic MD-80 black wraparound cockpit windshield + 4 eyebrow windows.
  skin([[.469,.035],[.463,.50],[.443,.46],[.445,.035]],side,'#11151a',.004);
  skin([[.461,.55],[.450,.88],[.428,.82],[.440,.51]],side,'#141920',.004);
  skin([[.448,.93],[.428,1.18],[.408,1.12],[.426,.87]],side,'#161c24',.004);
  skin([[.436,.40],[.431,.62],[.421,.59],[.426,.40]],side,'#141920',.004);
  skin([[.429,.67],[.422,.86],[.413,.82],[.420,.64]],side,'#141920',.004);
  // Low-mounted swept wing positioned aft (with Yehudi trailing-edge kink, no winglets).
  const halfS=S*.5;
  const wingStations=[
   {z:.16,le:.045*L,te:-.135*L,y:.235,th:.056},
   {z:.30*halfS,le:-.025*L,te:-.155*L,y:.262,th:.042},
   {z:halfS,le:-.195*L,te:-.242*L,y:.335,th:.016}
  ];
  const wPt=(ws,cx,cy)=>[ws.le+(ws.te-ws.le)*cx,ws.y+ws.th*cy,side*ws.z];
  for(let i=1;i<wingStations.length;i++){
   const s0=wingStations[i-1],s1=wingStations[i];
   for(let j=0;j<airfoil.length;j++){
    const a0=airfoil[j],a1=airfoil[(j+1)%airfoil.length];
    const col=j===0||j===7?'#e0e5df':j<4?'#cad4d5':'#96a6a7';
    face([wPt(s0,a0[0],a0[1]),wPt(s1,a0[0],a0[1]),wPt(s1,a1[0],a1[1]),wPt(s0,a1[0],a1[1])],col,3,3);
   }
  }
  const wt=wingStations[2];
  face(airfoil.map(([cx,cy])=>wPt(wt,cx,cy)),'#b5c2c4',3,3);
  const [wx,wy,wz]=wPt(wt,.15,.4);
  face([[wx+.015,wy+.008,wz],[wx-.025,wy+.008,wz],[wx-.025,wy+.022,wz+side*.016],[wx+.015,wy+.022,wz+side*.016]],side<0?'#ef5350':'#4ce08a',3,6);
  const getMdLE=s=>(s<=.30?.045+(-.025-.045)*s/.30:-.025+(-.195+.025)*(s-.30)/.70)*L;
  const getMdTE=s=>(s<=.30?-.135+(-.155+.135)*s/.30:-.155+(-.242+.155)*(s-.30)/.70)*L;
  buildWingSurfaces(f,side,halfS,getMdLE,getMdTE,s=>.235+.10*s,.052,.018);
  // 4 small flap track fairings under each wing.
  for(const fs of [.22,.40,.58,.76]){
   const zF=side*fs*halfS,leF=getMdLE(fs),teF=getMdTE(fs);
   const fx=leF+(teF-leF)*.76,fy=.235+.10*fs-.022;
   box(fx-.08,zF-.012,.12,.024,.024,['#9aa8a8','#7d8b8b','#6f7d7e'],fy-.022);
  }
  // Rear-fuselage mounted JT8D-217A engine nacelle (white top, red bottom + white stripe).
  const nz=side*.345,ny=.455,nr=.092,nFront=-.215*L,nLen=.165*L;
  const nSec=[[0,.86],[.08,.99],[.28,1.02],[.76,.92],[.98,.72],[.97,.54],[.70,.50]];
  const nPt=(d,sc,a)=>[nFront-nLen*d,ny+nr*sc*Math.cos(a),nz+nr*sc*Math.sin(a)];
  for(let i=1;i<nSec.length;i++)for(let j=0;j<20;j++){
   const a0=j*Math.PI/10,a1=(j+1)*Math.PI/10,ca=Math.cos((a0+a1)/2);
   const cowCol=i===1?'#d8e0e2':i<5?(ca<-.22?'#d91e26':ca<-.04?'#f5f6f3':ca<.08?'#d91e26':'#f5f6f3'):i===5?'#525f62':'#242e30';
   face([nPt(...nSec[i-1],a0),nPt(...nSec[i],a0),nPt(...nSec[i],a1),nPt(...nSec[i-1],a1)],cowCol,3,i===1?2:3);
  }
  for(let j=0;j<16;j++){
   const a0=j*Math.PI/8,a1=(j+1)*Math.PI/8;
   face([nPt(.98,.72,a0),nPt(1.14,.52,a0),nPt(1.14,.52,a1),nPt(.98,.72,a1)],'#6d7b80',3,2);
   face([nPt(1.04,.34,a0),[nFront-nLen*1.20,ny,nz],nPt(1.04,.34,a1)],'#4f5b5e',3,2);
  }
  face(Array.from({length:20},(_,j)=>nPt(.01,.85,j*Math.PI/10)),'#1e272c',3,3);
  const rotorTarget=[];
  const rFace=(vertices,color)=>rotorTarget.push({vertices,color,layer:3,material:3});
  for(let j=0;j<18;j++){const a=j*Math.PI/9;rFace([nPt(-.002,.16,a),nPt(-.002,.81,a+.24),nPt(-.002,.81,a+.33)],'#5f6d71')}
  const hub=Array.from({length:12},(_,j)=>nPt(-.012,.22,j*Math.PI/6));
  for(let i=0;i<hub.length;i++)rFace([hub[i],hub[(i+1)%hub.length],[nFront+.034,ny,nz]],'#c5cecb');
  f.rotors.push({mesh:rotorTarget,pivot:[nFront,ny,nz],dir:1});
  // Horizontal pylon attaching rear engine to aft fuselage.
  box(nFront-nLen*.85,side>0?.19:-.31,nLen*.72,.12,.042,['#cfd6d3','#aeb8b8','#8e9b9c'],ny-.020);
  // Swept T-tail horizontal stabilizer at top of vertical fin.
  const hRoot={z:0,le:-.462*L,te:-.522*L,y:1.225,th:.020},hTip={z:S*.195,le:-.515*L,te:-.548*L,y:1.195,th:.010};
  const hPt=(hs,cx,cy)=>[hs.le+(hs.te-hs.le)*cx,hs.y+hs.th*cy,side*hs.z];
  for(let j=0;j<airfoil.length;j++){
   const a0=airfoil[j],a1=airfoil[(j+1)%airfoil.length];
   face([hPt(hRoot,a0[0],a0[1]),hPt(hTip,a0[0],a0[1]),hPt(hTip,a1[0],a1[1]),hPt(hRoot,a1[0],a1[1])],j<4?'#e0e5df':'#a8b4b5',3,3);
  }
  face(airfoil.map(([cx,cy])=>hPt(hTip,cx,cy)),'#b5c2c4',3,3);
  buildTailSurfaces(f,null,hRoot,hTip,side);
 }
 // Swept MD-82 vertical stabilizer (T-tail) with Far Eastern livery.
 const vStations=[
  {y:.560,le:-.330*L,te:-.448*L,th:.038},
  {y:.720,le:-.368*L,te:-.464*L,th:.034},
  {y:1.252,le:-.478*L,te:-.515*L,th:.016}
 ];
 const vProf=[[0,0],[.15,1],[.45,.85],[1,0],[.45,-.85],[.15,-1]];
 const vPt=(vs,cx,cz)=>[vs.le+(vs.te-vs.le)*cx,vs.y,vs.th*cz];
 drawLiveryFin(f,vStations,vProf,vPt,'md82');
 buildRudderSurface(f,vStations,'md82');
 face(vProf.map(([cx,cz])=>vPt(vStations[2],cx,cz)),f.color,3,3);
 // T-tail bullet fairing & VHF antennas / beacons.
 const bSec=[[-.445*L,.004],[-.465*L,.022],[-.495*L,.024],[-.528*L,.015],[-.545*L,.004]];
 for(let i=1;i<bSec.length;i++)for(let j=0;j<10;j++){
  const a0=j*Math.PI/5,a1=(j+1)*Math.PI/5;
  const bp=(x,r,a)=>[x,1.225+r*Math.cos(a),r*Math.sin(a)];
  face([bp(bSec[i-1][0],bSec[i-1][1],a0),bp(bSec[i][0],bSec[i][1],a0),bp(bSec[i][0],bSec[i][1],a1),bp(bSec[i-1][0],bSec[i-1][1],a1)],'#d91e26',3,3);
 }
 box(.22*L,-.004,.045,.008,.032,['#dfe4de','#b8c2c0','#9aa8a8'],.655);
 face([[-.03*L,.665,-.018],[.02*L,.665,-.018],[.02*L,.665,.018],[-.03*L,.665,.018]],'#ff6347',3,6);
 face([[-.02*L,.156,-.018],[.02*L,.156,-.018],[.02*L,.156,.018],[-.02*L,.156,.018]],'#ff6347',3,6);
 f.cleanMesh=target.slice();
 for(const r of f.rotors)target.push(...r.mesh);
 for(const s of f.surfaces)target.push(...s.mesh);
 function wheel(x,z,r,width){
  const p=(a,d,scale=1)=>[x+Math.cos(a)*r*scale,r+Math.sin(a)*r*scale,z+d];
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6,b=(j+1)*Math.PI/6;
   face([p(a,-width),p(a,width),p(b,width),p(b,-width)],'#273032');
   for(const sign of [-1,1]){
    face([p(a,sign*width),p(b,sign*width),p(b,sign*width,.47),p(a,sign*width,.47)],'#364042');
    face([p(a,sign*width,.47),p(b,sign*width,.47),[x,r,z+sign*width]],'#a3afaf');
   }
  }
 }
 for(const [x,z,r,topY] of [[L*.422,0,.040,.22],[-L*.055,-.352,.068,.24],[-L*.055,.352,.068,.24]]){
  const startIdx=target.length;
  box(x-.020,z-.016,.040,.032,topY-r,['#ced5d2','#a6b4b3','#829393'],r);
  box(x-.012,z-.010,.024,.020,(topY-r)*.40,['#e6ecea','#d2dad8','#b8c2c0'],r);
  for(const side of [-1,1])wheel(x,z+side*r*.54,r,r*.35);
  f.gears.push({mesh:target.slice(startIdx),pivot:[x,topY,z],axis:z===0?'z':'x',dir:z===0?1:(z<0?-1:1)});
 }
 const result=target;target=saved;return result;
}
// Local X points through the nose; stations are fractions of fuselage length.
function aircraft(f){
 if(f.model.startsWith('ATR 72'))return atr72(f);
 if(f.model==='B737-800')return b738(f);
 if(f.model==='A321-200')return a321(f);
 if(f.model==='MD-82')return md82(f);
 const saved=target;target=[];f.rotors=[];
 const L=f.length,S=f.span,atr=f.model.startsWith('ATR 72'),boeing=f.model==='B737-800';
 const radius=atr?.20:boeing?.261:.275, axis=atr?.28:boeing?.50:.52;
 const stations=atr
  ?[[-.5,.04,.34],[-.46,.28,.26],[-.40,.62,.14],[-.31,.92,.02],[-.24,1,0],[.28,1,0],[.35,.94,-.01],[.40,.78,-.06],[.46,.46,-.18],[.488,.22,-.24],[.5,.04,-.26]]
  :boeing
  ?[[-.5,.035,.35],[-.47,.26,.27],[-.42,.59,.15],[-.33,.91,.03],[-.27,1,0],[.29,1,0],[.36,.94,-.02],[.42,.68,-.12],[.47,.32,-.24],[.5,.025,-.30]]
  :[[-.5,.035,.35],[-.47,.26,.27],[-.42,.59,.15],[-.33,.91,.03],[-.27,1,0],[.31,1,0],[.38,.97,-.02],[.435,.78,-.09],[.48,.40,-.18],[.5,.04,-.22]];
 function shell(u,a,offset=0){
  const i=stations.findIndex(row=>row[0]>=u);
  const b=stations[i],c=stations[Math.max(0,i-1)],t=(u-c[0])/(b[0]-c[0]||1);
  const r=radius*(c[1]+(b[1]-c[1])*t)+offset;
  return [u*L,axis+radius*(c[2]+(b[2]-c[2])*t)+r*Math.cos(a),r*Math.sin(a)];
 }
 const facets=32, step=2*Math.PI/facets;
 for(let i=1;i<stations.length;i++)for(let j=0;j<facets;j++){
  const a=j*step,b=(j+1)*step,u=stations[i-1][0],v=stations[i][0];
  const band=Math.cos((a+b)/2);
  face([shell(u,a),shell(v,a),shell(v,b),shell(u,b)],band<-.54?'#aab9bc':band<-.32?f.color:'#ecefe8',3,3);
 }
 const apu=Array.from({length:12},(_,j)=>shell(-.502,j*Math.PI/6,.004));
 face(apu,'#2a3437',3,3);
 if(!atr){
  for(const side of [-1,1])box(-L*.15,side*radius*.36,L*.31,radius*.66,.11,['#d7dedb','#aebbbd','#9aa8a8'],axis-radius-.02);
 }else{
  for(const side of [-1,1]){
   const z0=side>0?radius*.55:-radius*.55-.11;
   box(-L*.11,z0,L*.20,.11,.15,['#cfd6d3','#aab7b7','#8b999a'],.15);
  }
 }
 function skin(points,side,color,lift=.004,material=0){
  face(points.map(([u,a])=>shell(u,side*a,lift)),color,3,material);
 }
 // Loft a hollow nacelle from lip to exhaust, including its dark intake and fan.
 function nacelle(side){
  const z=side*S*(atr?.215:.184),y=atr?.42:boeing?.22:.23,r=atr?.088:boeing?.156:.166;
  const front=L*(atr?.21:boeing?.165:.145),depth=L*(atr?.24:boeing?.172:.158);
  const sections=[[0,.87],[.055,.99],[.22,1.02],[.7,.91],[1,.63],[.99,.48],[.68,.45]];
  const point=(d,scale,a)=>[front-depth*d,y+r*scale*(boeing?Math.max(-.84,Math.cos(a)):Math.cos(a)),z+r*scale*Math.sin(a)];
  for(let i=1;i<sections.length;i++)for(let j=0;j<24;j++){
   const a=j*Math.PI/12,b=(j+1)*Math.PI/12;
   face([point(...sections[i-1],a),point(...sections[i],a),point(...sections[i],b),point(...sections[i-1],b)],['#cbd4d4',f.color,'#d3dad7','#a9b8ba','#495659','#242e30'][i-1],3,3);
  }
  const fan=d=>Array.from({length:24},(_,j)=>point(d,.87,j*Math.PI/12));
  face(fan(.005),'#202a30');
  if(atr)box(front-depth*.22,z-.036,depth*.18,.072,.045,['#9aa8a8','#242e30','#7e8d8e'],y-r*.98);
  const rotorTarget=[];
  const rFace=(vertices,color,layer=3,material=3)=>rotorTarget.push({vertices,color,layer,material});
  if(atr){
   for(let j=0;j<6;j++){
    const a=j*Math.PI/3;
    const blade=(length,angle)=>[front+.038,y+length*Math.cos(angle),z+length*Math.sin(angle)];
    rFace([blade(.025,a-.20),blade(.235,a-.12),blade(.273,a+.03),blade(.245,a+.12),blade(.04,a+.24)],'#2a3335');
    rFace([blade(.232,a-.11),blade(.268,a-.01),blade(.254,a+.09),blade(.228,a+.08)],'#e8daba');
   }
  }else{
   for(let j=0;j<16;j++){const a=j*Math.PI/8;rFace([point(-.002,.13,a),point(-.002,.81,a+.26),point(-.002,.81,a+.36)],'#657377',3,3)}
  }
  const hub=Array.from({length:12},(_,j)=>point(-.012,atr?.36:.22,j*Math.PI/6));
  for(let i=0;i<hub.length;i++)rFace([hub[i],hub[(i+1)%hub.length],[front+(atr?.105:.038),y,z]],'#bec7c4',3,3);
  f.rotors.push({mesh:rotorTarget,pivot:[front,y,z],dir:1});
  const top=atr?.465:boeing?.40:.42;
  for(const offset of [-.027,.027]){
   face([[front-depth*.19,y+r*.78,z+offset],[front-depth*.39,top,z+offset],[front-depth*.88,top,z+offset],[front-depth*.69,y+r*.73,z+offset]],'#9dabac',3,3);
  }
 }
 for(const side of [-1,1]){
  const doors=atr?[-.29,.26]:boeing?[-.29,.29]:[-.29,-.11,.13,.29];
  for(const u of doors){
   for(let j=0;j<8;j++){
    const a=1.05+j*.115,b=a+.115;
    for(const edge of [u-.012,u+.011])skin([[edge,a],[edge+.0015,a],[edge+.0015,b],[edge,b]],side,'#718380',.006);
   }
   for(const a of [1.05,1.95])skin([[u-.012,a],[u+.012,a],[u+.012,a+.024],[u-.012,a+.024]],side,'#718380',.006);
   skin([[u-.003,1.22],[u+.003,1.22],[u+.003,1.36],[u-.003,1.36]],side,'#354c53',.007);
  }
  const rows=atr?22:boeing?37:44;
  for(let i=0;i<rows;i++){
   const u=-.265+.555*i/(rows-1);
   if(doors.some(d=>Math.abs(u-d)<.016))continue;
   skin([[u-.004,1.13],[u+.003,1.13],[u+.005,1.18],[u+.005,1.32],[u-.004,1.34],[u-.006,1.29],[u-.006,1.17]],side,'#213c4a',.008);
  }
  const cockpit=atr?[[.37,.41,1.02,.76],[.412,.445,.76,.46]]:[[.35,.389,1.15,.86],[.391,.424,.86,.62],[.426,.45,.62,.35]];
  for(const [u,v,a,b] of cockpit){
   skin([[u,a],[v,b],[v-.006,b+.36],[u-.004,a+.30]],side,'#243e49',.008);
  }
  const rootY=atr?.46:boeing?.38:.40, tipY=rootY+(atr?.02:.20);
  const leRoot=atr?.085:.135, leTip=atr?.05:-.15, teTip=atr?-.005:-.213, teRoot=atr?-.085:-.198;
  const wing=[
   [L*leRoot,rootY,side*radius*.7],
   [L*leTip,tipY,side*S*.5],
   [L*teTip,tipY,side*S*.496],
   [-L*(atr?.075:.165),rootY+.022,side*S*.19],
   [L*teRoot,rootY,side*radius*.7]
  ];
  face(wing,'#c8d2d3',3,3);
  const underside=wing.map(([x,y,z])=>[x,y-.034,z]);
  face(underside,'#9babab');
  wing.forEach((v,i)=>face([v,wing[(i+1)%5],underside[(i+1)%5],underside[i]],i===0?'#e0e5df':'#849394',3,3));
  const wingPoint=(span,chord)=>{
   const xFront=L*(leRoot+(leTip-leRoot)*span),xBack=L*(teRoot+(teTip-teRoot)*span);
   return [xFront+(xBack-xFront)*chord,rootY+(tipY-rootY)*span+.024,side*(radius*.7+(S*.5-radius*.7)*span)];
  };
  for(const [a,b] of [[.16,.43],[.45,.69],[.72,.94]]){
   face([wingPoint(a,.76),wingPoint(b,.76),wingPoint(b,.78),wingPoint(a,.78)],'#748486');
  }
  if(!atr){
   for(const s of [.24,.40,.58,.75]){
    const [fx,fy,fz]=wingPoint(s,.70);
    box(fx-.18,fz-.02,.28,.04,.045,['#9aa8a8','#7d8b8b','#6f7d7e'],fy-.075);
   }
   const [x,y,z]=wing[1];
   if(boeing){
    face([wing[1],wing[2],[x-L*.055,y+.30,z+side*.085],[x-L*.030,y+.31,z+side*.085]],f.color);
   }else{
    face([[x+.02,y+.08,z],[x-.14,y+.07,z],[x-.16,y-.08,z],[x+.01,y-.06,z]],f.color);
   }
  }
  // Wingtip navigation light lens (port red, starboard green).
  const [wx,wy,wz]=wing[1];
  face([[wx+.015,wy+.01,wz],[wx-.03,wy+.01,wz],[wx-.03,wy+.035,wz+side*.022],[wx+.015,wy+.035,wz+side*.022]],side<0?'#ef5350':'#4ce08a',3,6);
  const tailY=atr?1.05:boeing?.67:.69;
  face([[-L*.31,tailY,0],[-L*.447,tailY+(atr?.01:.065),side*S*(atr?.195:.186)],[-L*.488,tailY+(atr?.01:.065),side*S*(atr?.188:.18)],[-L*.448,tailY,0]],'#b8c8c9',3,3);
  const finTop=atr?1.06:boeing?1.74:1.63;
  const fin=[[-L*.293,axis+.14,side*.04],[-L*.419,finTop,side*.017],[-L*.478,finTop,side*.016],[-L*.466,axis+.13,side*.04]];
  face(fin,f.color,3,3);
  if(boeing||atr){
   face([[-L*.22,axis+radius*.9,side*.018],[-L*.31,axis+.28,side*.026],[-L*.31,axis+.12,side*.038],[-L*.22,axis+radius*.75,side*.03]],f.color,3,3);
  }
  const blend=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v));
  face([blend(fin[0],fin[1],.59),blend(fin[0],fin[1],.70),blend(fin[3],fin[2],.88),blend(fin[3],fin[2],.77)].map(([x,y,z])=>[x,y,z+side*.004]),'#e1e6db');
  nacelle(side);
 }
 if(atr)box(-L*.47,-.032,.36,.064,.062,['#ced6d3','#9dabac','#849394'],1.03);
 // Top fuselage anti-collision beacon.
 face([[-.04*L,axis+radius+.012,-.025],[.02*L,axis+radius+.012,-.025],[.02*L,axis+radius+.012,.025],[-.04*L,axis+radius+.012,.025]],'#ff6347',3,6);
 f.cleanMesh=target.slice();
 for(const r of f.rotors)target.push(...r.mesh);
 for(const s of f.surfaces)target.push(...s.mesh);
 f.gears=[];
 function wheel(x,z,r,width){
  const p=(a,d,scale=1)=>[x+Math.cos(a)*r*scale,r+Math.sin(a)*r*scale,z+d];
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6,b=(j+1)*Math.PI/6;
   face([p(a,-width),p(a,width),p(b,width),p(b,-width)],'#273032');
   for(const sign of [-1,1]){
    face([p(a,sign*width),p(b,sign*width),p(b,sign*width,.47),p(a,sign*width,.47)],'#364042');
    face([p(a,sign*width,.47),p(b,sign*width,.47),[x,r,z+sign*width]],'#a3afaf');
   }
  }
 }
 const mainZ=atr?.24:.36;
 for(const [x,z,r] of [[L*.323,0,.062],[-L*.043,-mainZ,.092],[-L*.043,mainZ,.092]]){
  const startIdx=target.length;
  box(x-.026,z-.023,.052,.046,axis-r,['#ced5d2','#a6b4b3','#829393'],r);
  for(const side of [-1,1])wheel(x,z+side*r*.54,r,r*.35);
  f.gears.push({
   mesh:target.slice(startIdx),
   pivot:[x,axis,z],
   axis:z===0?'z':'x',
   dir:z===0?1:(z<0?-1:1)
  });
 }
 const result=target;target=saved;return result;
}
flights.forEach(f=>f.mesh=aircraft(f));
function state(index,t){
 if(index===0){const p=clamp(t/4.8,0,1);return {x:-111+268*p**1.7,y:Math.max(0,p-.59)*37,z:runwayZ(-111+268*p**1.7),dir:1,phase:p===1?'已離場':p>.59?'爬升':'起飛滑跑',visible:p<1}}
 if(index===1){const p=clamp((t-4.8)/5.2,0,1);return {x:-145+217*(1-(1-p)**1.55),y:Math.max(0,1-p*3.7)*6,z:runwayZ(-145+217*(1-(1-p)**1.55)),dir:1,phase:t<4.8?'等待進場':p<.27?'進場':'落地滑跑',visible:t>=4.8}}
 return {x:60-t*5.6,y:0,z:taxiwayZ(60-t*5.6),dir:-1,phase:'平行滑行道滑行',visible:true};
}
target=[];
for(const offset of [0,-1.06,-2.12]){
 box(offset,-.21,.80,.42,.19,offset===0?['#dab059','#aa7f3c','#997238']:['#c5ccc5','#879594','#718584'],.11);
 for(const x of [.12,.65])for(const z of [-.24,.18])box(offset+x,z,.15,.06,.17,['#354043','#293235','#293235'],.01);
 if(offset===0){
  box(.24,-.17,.34,.34,.27,['#dedac8','#63848a','#5f7a80'],.30);
 }else{
  box(offset+.05,-.19,.7,.38,.32,['#bdc2b8','#a7b4ab','#96a39c'],.3);
  box(offset+.80,-.022,.27,.044,.04,['#899895','#899895','#899895'],.16);
 }
}
const baggageTrain=target;target=meshes;

function apronTraffic(seconds){
 const a=seconds*.055;
 return [


  {name:"Baggage train",mesh:baggageTrain,x:siteX(1420+70*Math.sin(a)),z:siteZ(340-3*Math.cos(a)),angle:Math.atan2(3*Math.sin(a),70*Math.cos(a))}];
}

