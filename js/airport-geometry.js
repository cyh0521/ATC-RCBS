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
 {id:'AE102',model:'B737-800',livery:'mandarin',length:5.48,span:4.97,color:'#00449e',accent:'#1b87d4',gold:'#f7b500'},
 {id:'B7205',model:'A321-200',livery:'eva',length:6.18,span:4.73,color:'#00843d',accent:'#e85a1b',gold:'#f4f6f4'},
 {id:'B7306',model:'ATR 72-600',livery:'uni',length:3.77,span:3.76,color:'#00843d',accent:'#e85a1b',gold:'#ffffff'},
 {id:'AE208',model:'ATR 72-600',livery:'mandarin',length:3.77,span:3.76,color:'#00449e',accent:'#1b87d4',gold:'#f7b500'},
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
function drawLiveryFin(f,vStations,vProf,vPt,acType){
 const s0=vStations[0],s2=vStations[vStations.length-1];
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
function atr72(f){
 const saved=target;target=[];f.rotors=[];f.gears=[];f.surfaces=[];
 const L=f.length,S=f.span,W=.194,axis=.257;
 // [u, widthScale, heightScale, centerY, flatBelly] matched to ATR 72-600 3-view.
 const stations=refineStations([
  [-.500,.06,.18,.345,.2],[-.470,.22,.42,.325,.3],[-.410,.46,.66,.298,.45],
  [-.320,.74,.84,.272,.65],[-.230,.93,.96,.260,.85],[-.160,1,1,axis,1],
  [.365,1,1,axis,1],[.395,.96,.94,.253,.95],[.428,.85,.80,.239,.85],
  [.460,.66,.62,.218,.70],[.484,.42,.40,.198,.45],[.500,.08,.09,.186,.1]
 ]);
 function shell(u,a,offset=0){
  const i=stations.findIndex(r=>r[0]>=u);
  const b=stations[i<0?stations.length-1:i],c=stations[Math.max(0,i-1)];
  const t=(u-c[0])/(b[0]-c[0]||1);
  const sw=c[1]+(b[1]-c[1])*t,sh=c[2]+(b[2]-c[2])*t,cy=c[3]+(b[3]-c[3])*t,fb=c[4]+(b[4]-c[4])*t;
  const ca=Math.cos(a),sa=Math.sin(a);
  // Rounded-crown, flat-belly cross-section per ATR 72 section drawing.
  const ry=ca>=0?.200:.172;
  const bellyFlatten=ca<0?1-.14*fb*Math.pow(-ca,1.6):1;
  const cheekW=ca<0&&ca>-.75?1+.04*fb*Math.sin(-ca*Math.PI):1;
  const rx=(W*sw*cheekW+offset)*sa;
  const py=(ry*sh*bellyFlatten+offset)*ca;
  return [u*L,cy+py,rx];
 }
 const facets=40,step=2*Math.PI/facets;
 for(let i=1;i<stations.length;i++)for(let j=0;j<facets;j++){
  const a=j*step,b=(j+1)*step,u=stations[i-1][0],v=stations[i][0];
  const ca=Math.cos((a+b)/2),isPort=Math.sin((a+b)/2)<0;
  face([shell(u,a),shell(v,a),shell(v,b),shell(u,b)],liveryBand(f,(u+v)*.5,ca),3,3,{
   texKey:f.livery+'|atr',smooth:true,
   uvs:[fuselageUV(u,a,isPort),fuselageUV(v,a,isPort),fuselageUV(v,b,isPort),fuselageUV(u,b,isPort)]
  });
 }
 // Tailcone end cap.
 const tailCap=Array.from({length:12},(_,j)=>shell(-.502,j*Math.PI/6));
 face(tailCap,'#394447',3,3);
 // Wing-body dorsal fairing (smoothly blended carry-through bulge).
 const wbStations=[
  [.165,.02,.445],[.120,.11,.482],[.075,.155,.500],[.010,.165,.502],
  [-.055,.155,.498],[-.110,.115,.480],[-.165,.03,.445]
 ];
 for(let i=1;i<wbStations.length;i++){
  const [u0,w0,h0]=wbStations[i-1],[u1,w1,h1]=wbStations[i];
  for(let j=0;j<10;j++){
   const a0=-Math.PI/2+j*Math.PI/10,a1=a0+Math.PI/10;
   const p=(u,w,h,a)=>[u*L,.438+(h-.438)*Math.cos(a),w*Math.sin(a)];
   face([p(u0,w0,h0,a0),p(u1,w1,h1,a0),p(u1,w1,h1,a1),p(u0,w0,h0,a1)],'#e4e8e1',3,3);
  }
 }
 // Streamlined teardrop main landing gear sponsons.
 const sponson=[
  [.078,.01,.135,.01],[.045,.075,.140,.055],[.005,.102,.145,.072],
  [-.055,.104,.145,.074],[-.110,.080,.145,.058],[-.162,.015,.152,.012]
 ];
 for(const side of [-1,1]){
  const spPt=(row,a)=>{
   const [u,outW,cy,ry]=row;
   return [u*L,cy+ry*Math.sin(a),side*(.182+outW*Math.cos(a))];
  };
  for(let i=1;i<sponson.length;i++)for(let j=0;j<12;j++){
   const a0=-Math.PI/2+j*Math.PI/12,a1=a0+Math.PI/12;
   const col=a0+a1<-.8?'#8b9a9c':a0+a1<0?'#b5c2c4':'#dfe4de';
   face([spPt(sponson[i-1],a0),spPt(sponson[i],a0),spPt(sponson[i],a1),spPt(sponson[i-1],a1)],col,3,3);
  }
  // Wheel-well dark recess under sponson.
  face([[-.005*L,.084,side*.182],[-.075*L,.084,side*.182],[-.075*L,.084,side*.265],[-.005*L,.084,side*.265]],'#1e2628',3,3);
 }
 function skin(pts,side,color,lift=.0035){
  face(pts.map(([u,a])=>shell(u,side*a,lift)),color,3,3);
 }
  // 6-pane wraparound cockpit windshield (doors & cabin windows rendered in high-res livery texture).
 for(const side of [-1,1]){
  // Front windshield, corner pane, and sliding side window.
  skin([[.434,.025],[.430,.46],[.398,.42],[.399,.025]],side,'#1f3947',.005);
  skin([[.429,.49],[.419,.84],[.392,.78],[.398,.46]],side,'#244150',.005);
  skin([[.417,.87],[.396,1.16],[.364,1.12],[.390,.82]],side,'#264554',.005);
  // High wing: constant-chord inner wing (0..34% span), tapered outer wing (34%..100% span).
  const halfS=S*.5;
  const wingStations=[
   {z:.14,le:.075*L,te:-.021*L,y:.482,th:.046},
   {z:.34*halfS,le:.075*L,te:-.021*L,y:.480,th:.040},
   {z:.985*halfS,le:.044*L,te:.004*L,y:.466,th:.018},
   {z:halfS,le:.038*L,te:.008*L,y:.465,th:.012}
  ];
  const airfoil=[[0,0],[.08,.55],[.28,.95],[.58,.65],[1,0],[.55,-.15],[.20,-.22],[.05,-.18]];
  const wPt=(ws,cx,cy)=>[ws.le+(ws.te-ws.le)*cx,ws.y+ws.th*cy,side*ws.z];
  for(let i=1;i<wingStations.length;i++){
   const s0=wingStations[i-1],s1=wingStations[i];
   for(let j=0;j<airfoil.length;j++){
    const a0=airfoil[j],a1=airfoil[(j+1)%airfoil.length];
    const upper=j<4,boot=(j===0||j===7)&&i>=2;
    const col=boot?'#1f2628':(j===0||j===7)?'#e0e5df':upper?'#ced7d8':'#98a8a9';
    face([wPt(s0,a0[0],a0[1]),wPt(s1,a0[0],a0[1]),wPt(s1,a1[0],a1[1]),wPt(s0,a1[0],a1[1])],col,3,3);
   }
  }
  // Wingtip cap & navigation light.
  const wt=wingStations[wingStations.length-1];
  face(airfoil.map(([cx,cy])=>wPt(wt,cx,cy)),'#b5c2c4',3,3);
  const [wx,wy,wz]=wPt(wt,.15,.4);
  face([[wx+.015,wy+.008,wz],[wx-.025,wy+.008,wz],[wx-.025,wy+.022,wz+side*.016],[wx+.015,wy+.022,wz+side*.016]],side<0?'#ef5350':'#4ce08a',3,6);
  // Flap & aileron panel lines on upper wing.
  for(const [sA,sB] of [[.12,.34],[.36,.68],[.70,.95]]){
   const zA=sA*halfS,zB=sB*halfS;
   const leA=sA<=.34?.075*L:(.075+(.044-.075)*(sA-.34)/.645)*L;
   const teA=sA<=.34?-.021*L:(-.021+(.004+.021)*(sA-.34)/.645)*L;
   const leB=sB<=.34?.075*L:(.075+(.044-.075)*(sB-.34)/.645)*L;
   const teB=sB<=.34?-.021*L:(-.021+(.004+.021)*(sB-.34)/.645)*L;
   const yA=.482-.014*sA+.024,yB=.482-.014*sB+.024;
   face([[leA+(teA-leA)*.74,yA,side*zA],[leB+(teB-leB)*.74,yB,side*zB],[leB+(teB-leB)*.76,yB,side*zB],[leA+(teA-leA)*.76,yA,side*zA]],'#7c8c8e',3,3);
  }
  const getAtrLE=s=>s<=.34?.075*L:(.075+(.044-.075)*(s-.34)/.645)*L;
  const getAtrTE=s=>s<=.34?-.021*L:(-.021+(.004+.021)*(s-.34)/.645)*L;
  buildWingSurfaces(f,side,halfS,getAtrLE,getAtrTE,s=>.482-.016*s,.042,.018);
  // 4 flap track fairings under each wing.
  for(const fs of [.24,.43,.62,.80]){
   const zF=side*fs*halfS;
   const leF=fs<=.34?.075*L:(.075+(.044-.075)*(fs-.34)/.645)*L;
   const teF=fs<=.34?-.021*L:(-.021+(.004+.021)*(fs-.34)/.645)*L;
   const fx=leF+(teF-leF)*.76,fy=.480-.014*fs;
   box(fx-.075,zF-.010,.115,.020,.024,['#9aa8a8','#7d8b8b','#6f7d7e'],fy-.028);
  }
  // PW127M Turboprop nacelle (positioned close to fuselage per ATR 72 front/section view).
  const nz=side*S*.138,ny=.442,nr=.076,nFront=.205*L,nLen=.255*L;
  const nacSec=[
   [0,.62,0],[.06,.92,0],[.18,1.02,-.004],[.42,.98,-.008],
   [.68,.84,.005],[.88,.54,.018],[1.0,.14,.026]
  ];
  const nPt=(d,sc,dy,a)=>[nFront-nLen*d,ny+dy+nr*sc*(Math.cos(a)<0?.86:1)*Math.cos(a),nz+nr*sc*Math.sin(a)];
  for(let i=1;i<nacSec.length;i++)for(let j=0;j<20;j++){
   const a0=j*Math.PI/10,a1=(j+1)*Math.PI/10;
   const col=i===1?f.accent:i<4?'#f2f4f0':i<6?'#dce2e0':'#7e8d8f';
   face([nPt(...nacSec[i-1],a0),nPt(...nacSec[i],a0),nPt(...nacSec[i],a1),nPt(...nacSec[i-1],a1)],col,3,3);
  }
  // Iconic ATR chin air intake scoop with black de-icing lip & dark mouth.
  box(nFront-nLen*.18,nz-.038,nLen*.16,.076,.038,['#cfd6d3','#9dabac','#849394'],ny-nr*1.08);
  face([[nFront-nLen*.02,ny-nr*1.08,nz-.036],[nFront-nLen*.02,ny-nr*.62,nz-.036],[nFront-nLen*.02,ny-nr*.62,nz+.036],[nFront-nLen*.02,ny-nr*1.08,nz+.036]],'#1f2628',3,3);
  face([[nFront-nLen*.018,ny-nr*1.02,nz-.028],[nFront-nLen*.018,ny-nr*.68,nz-.028],[nFront-nLen*.018,ny-nr*.68,nz+.028],[nFront-nLen*.018,ny-nr*1.02,nz+.028]],'#13191b',3,3);
  // Side exhaust stub.
  box(nFront-nLen*.62,nz+(side>0?.035:-.055),nLen*.14,.022,.024,['#6a7476','#454e50','#2a3234'],ny-.02);
  // 6-blade 3D solid wide paddle/scimitar propeller (Hamilton Standard 568F) + conical spinner.
  const rotorTarget=[];
  const rFace=(vertices,color)=>rotorTarget.push({vertices,color,layer:3,material:3});
  for(let j=0;j<6;j++){
   const a=j*Math.PI/3;
   const bl=(len,ang,dx=0)=>[nFront+.025+dx,ny+len*Math.cos(ang),nz+len*Math.sin(ang)];
   const prof=[
    [.028,a-.18,.006],[.13,a-.21,.005],[.23,a-.10,.0035],[.273,a+.04,.0025],
    [.24,a+.16,.003],[.14,a+.23,.0045],[.032,a+.20,.0055]
   ];
   const frontPts=prof.map(([len,ang,t])=>bl(len,ang,t));
   const backPts=prof.map(([len,ang,t])=>bl(len,ang,-t));
   rFace(frontPts,'#252e30');
   rFace([...backPts].reverse(),'#1e2527');
   for(let k=0;k<prof.length;k++){
    const nk=(k+1)%prof.length;
    rFace([frontPts[k],frontPts[nk],backPts[nk],backPts[k]],'#343f42');
   }
   for(const sign of [1,-1]){
    rFace([bl(.230,a-.09,sign*.0038),bl(.273,a+.04,sign*.0028),bl(.242,a+.15,sign*.0033),bl(.222,a+.10,sign*.0036)],'#eadcb8');
   }
  }
  const hub=Array.from({length:12},(_,j)=>nPt(0,.58,0,j*Math.PI/6));
  for(let i=0;i<hub.length;i++)rFace([hub[i],hub[(i+1)%hub.length],[nFront+.105,ny,nz]],'#d4dcd9');
  f.rotors.push({mesh:rotorTarget,pivot:[nFront,ny,nz],dir:1});
  // Swept T-tail horizontal stabilizer (thickened airfoil) at fin top.
  const hY=1.015,hHalf=S*.145;
  const hRoot={z:0,le:-.422*L,te:-.495*L,y:hY,th:.018},hTip={z:hHalf,le:-.468*L,te:-.508*L,y:hY,th:.009};
  const hPt=(hs,cx,cy)=>[hs.le+(hs.te-hs.le)*cx,hs.y+hs.th*cy,side*hs.z];
  for(let j=0;j<airfoil.length;j++){
   const a0=airfoil[j],a1=airfoil[(j+1)%airfoil.length];
   const col=(j===0||j===7)?'#1f2628':j<4?'#c8d2d3':'#98a8a9';
   face([hPt(hRoot,a0[0],a0[1]),hPt(hTip,a0[0],a0[1]),hPt(hTip,a1[0],a1[1]),hPt(hRoot,a1[0],a1[1])],col,3,3);
  }
  face(airfoil.map(([cx,cy])=>hPt(hTip,cx,cy)),'#b5c2c4',3,3);
  buildTailSurfaces(f,null,hRoot,hTip,side);
 }
 // Vertical stabilizer with curved dorsal fin & thickened airfoil profile.
 const vStations=[
  {y:.435,le:-.175*L,te:-.465*L,th:.040},
  {y:.520,le:-.265*L,te:-.472*L,th:.036},
  {y:.640,le:-.330*L,te:-.478*L,th:.032},
  {y:1.055,le:-.435*L,te:-.502*L,th:.016}
 ];
 const vProf=[[0,0],[.15,1],[.45,.85],[1,0],[.45,-.85],[.15,-1]];
 const vPt=(vs,cx,cz)=>[vs.le+(vs.te-vs.le)*cx,vs.y,vs.th*cz];
 drawLiveryFin(f,vStations,vProf,vPt,'atr');
 buildRudderSurface(f,vStations,'atr');
 // T-tail bullet fairing at top of vertical fin.
 const bSec=[[-.408*L,.004],[-.425*L,.022],[-.458*L,.026],[-.498*L,.018],[-.516*L,.004]];
 for(let i=1;i<bSec.length;i++)for(let j=0;j<10;j++){
  const a0=j*Math.PI/5,a1=(j+1)*Math.PI/5;
  const bp=(x,r,a)=>[x,1.018+r*Math.cos(a),r*Math.sin(a)];
  face([bp(bSec[i-1][0],bSec[i-1][1],a0),bp(bSec[i][0],bSec[i][1],a0),bp(bSec[i][0],bSec[i][1],a1),bp(bSec[i-1][0],bSec[i-1][1],a1)],'#ced6d3',3,3);
 }
 // Dorsal VHF blade antennas, top/belly anti-collision beacons & nose gear doors.
 box(.16*L,-.004,.045,.008,.032,['#dfe4de','#b8c2c0','#9aa8a8'],.455);
 box(-.12*L,-.004,.045,.008,.032,['#dfe4de','#b8c2c0','#9aa8a8'],.455);
 face([[-.03*L,.464,-.018],[.02*L,.464,-.018],[.02*L,.464,.018],[-.03*L,.464,.018]],'#ff6347',3,6);
 face([[-.02*L,.082,-.016],[.02*L,.082,-.016],[.02*L,.082,.016],[-.02*L,.082,.016]],'#ff6347',3,6);
 box(.385*L,-.036,.070,.005,.055,['#b5c2c4','#9aa8a8','#829393'],.08);
 box(.385*L,.031,.070,.005,.055,['#b5c2c4','#9aa8a8','#829393'],.08);
 f.cleanMesh=target.slice();
 for(const r of f.rotors)target.push(...r.mesh);
 for(const s of f.surfaces)target.push(...s.mesh);
 // Twin-wheel nose & main landing gear.
 function wheel(x,z,r,width){
  const p=(a,d,scale=1)=>[x+Math.cos(a)*r*scale,r+Math.sin(a)*r*scale,z+d];
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6,b=(j+1)*Math.PI/6;
   face([p(a,-width),p(a,width),p(b,width),p(b,-width)],'#273032');
   for(const sign of [-1,1]){
    face([p(a,sign*width),p(b,sign*width),p(b,sign*width,.48),p(a,sign*width,.48)],'#364042');
    face([p(a,sign*width,.48),p(b,sign*width,.48),[x,r,z+sign*width]],'#a3afaf');
   }
  }
 }
 for(const [x,z,r,topY] of [[L*.415,0,.036,.15],[-L*.032,-.235,.052,.16],[-L*.032,.235,.052,.16]]){
  const startIdx=target.length;
  box(x-.016,z-.014,.032,.028,topY-r,['#ced5d2','#a6b4b3','#829393'],r);
  box(x-.010,z-.009,.020,.018,(topY-r)*.45,['#e6ecea','#d2dad8','#b8c2c0'],r,3,2);
  for(const side of [-1,1])wheel(x,z+side*r*.56,r,r*.34);
  f.gears.push({mesh:target.slice(startIdx),pivot:[x,topY,z],axis:z===0?'z':'x',dir:z===0?1:(z<0?-1:1)});
 }
 const result=target;target=saved;return result;
}
function b738(f){
 const saved=target;target=[];f.rotors=[];f.gears=[];f.surfaces=[];
 const L=f.length,S=f.span,W=.261,axis=.485;
 // [u, widthScale, heightScale, centerY] matched to Boeing 737-800 3-view.
 const stations=refineStations([
  [-.500,.04,.06,.655],[-.470,.19,.24,.622],[-.410,.45,.52,.565],
  [-.320,.74,.78,.516],[-.230,.93,.94,.492],[-.170,1,1,axis],
  [.365,1,1,axis],[.398,.94,.92,.474],[.430,.80,.76,.450],
  [.458,.60,.56,.422],[.482,.38,.36,.394],[.500,.07,.07,.372]
 ]);
 function shell(u,a,offset=0){
  const i=stations.findIndex(r=>r[0]>=u);
  const b=stations[i<0?stations.length-1:i],c=stations[Math.max(0,i-1)];
  const t=(u-c[0])/(b[0]-c[0]||1);
  const sw=c[1]+(b[1]-c[1])*t,sh=c[2]+(b[2]-c[2])*t,cy=c[3]+(b[3]-c[3])*t;
  const ca=Math.cos(a),sa=Math.sin(a);
  // Slight 737 double-bubble cross-section (narrower lower cargo lobe).
  const ry=ca>=0?.280:.272;
  const lobe=ca<0?.96+.04*(1+ca):1;
  return [u*L,cy+(ry*sh+offset)*ca,(W*sw*lobe+offset)*sa];
 }
 const facets=40,step=2*Math.PI/facets;
 for(let i=1;i<stations.length;i++)for(let j=0;j<facets;j++){
  const a=j*step,b=(j+1)*step,u=stations[i-1][0],v=stations[i][0];
  const ca=Math.cos((a+b)/2),isPort=Math.sin((a+b)/2)<0;
  face([shell(u,a),shell(v,a),shell(v,b),shell(u,b)],liveryBand(f,(u+v)*.5,ca),3,3,{
   texKey:f.livery+'|b738',smooth:true,
   uvs:[fuselageUV(u,a,isPort),fuselageUV(v,a,isPort),fuselageUV(v,b,isPort),fuselageUV(u,b,isPort)]
  });
 }
 // APU exhaust cone at tailcone tip.
 const apu=Array.from({length:12},(_,j)=>shell(-.502,j*Math.PI/6,.003));
 face(apu,'#2a3437',3,3);
 // Streamlined belly wing-body fairing.
 const wb=[
  [.195,.03,.210],[.140,.19,.182],[.050,.27,.172],
  [-.060,.27,.172],[-.135,.19,.186],[-.185,.04,.215]
 ];
 for(let i=1;i<wb.length;i++){
  const [u0,w0,y0]=wb[i-1],[u1,w1,y1]=wb[i];
  for(let j=0;j<10;j++){
   const a0=-Math.PI/2+j*Math.PI/10,a1=a0+Math.PI/10;
   const p=(u,w,yb,a)=>[u*L,.30-(.30-yb)*Math.cos(a),w*Math.sin(a)];
   face([p(u0,w0,y0,a0),p(u1,w1,y1,a0),p(u1,w1,y1,a1),p(u0,w0,y0,a1)],f.livery==='eva'?'#00843d':'#b8c5c6',3,3);
  }
 }
 function skin(pts,side,color,lift=.004){
  face(pts.map(([u,a])=>shell(u,side*a,lift)),color,3,3);
 }
 const airfoil=[[0,0],[.08,.55],[.28,.95],[.58,.65],[1,0],[.55,-.15],[.20,-.22],[.05,-.18]];
 for(const side of [-1,1]){
  // Sharp V-shaped 6-pane Boeing 737 cockpit windshield.
  skin([[.438,.022],[.430,.42],[.396,.37],[.400,.022]],side,'#1f3947',.0055);
  skin([[.429,.45],[.418,.78],[.390,.72],[.396,.41]],side,'#244150',.0055);
  skin([[.416,.81],[.396,1.10],[.370,1.06],[.389,.76]],side,'#264554',.0055);
  // Swept wing with Yehudi trailing-edge kink & airfoil cross-section.
  const halfS=S*.5;
  const wingStations=[
   {z:.18,le:.145*L,te:-.185*L,y:.355,th:.068},
   {z:.34*halfS,le:.043*L,te:-.175*L,y:.432,th:.050},
   {z:.975*halfS,le:-.155*L,te:-.220*L,y:.615,th:.020}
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
  // Blended Winglet (compact tapered proportions matched to B737-800 3-view).
  const wlStations=[
   {z:.975*halfS,le:-.155*L,te:-.218*L,y:.615,th:.016},
   {z:.990*halfS,le:-.168*L,te:-.220*L,y:.638,th:.012},
   {z:1.002*halfS,le:-.186*L,te:-.222*L,y:.718,th:.008},
   {z:1.012*halfS,le:-.206*L,te:-.224*L,y:.835,th:.005}
  ];
  for(let i=1;i<wlStations.length;i++){
   const s0=wlStations[i-1],s1=wlStations[i];
   for(let j=0;j<airfoil.length;j++){
    const a0=airfoil[j],a1=airfoil[(j+1)%airfoil.length];
    const col=i===1?'#cad4d5':f.color;
    face([wPt(s0,a0[0],a0[1]),wPt(s1,a0[0],a0[1]),wPt(s1,a1[0],a1[1]),wPt(s0,a1[0],a1[1])],col,3,3);
   }
  }
  face(airfoil.map(([cx,cy])=>wPt(wlStations[3],cx,cy)),f.color,3,3);
  // Wingtip nav light at base of winglet curve.
  const [wx,wy,wz]=wPt(wlStations[1],.2,.5);
  face([[wx+.018,wy+.008,wz],[wx-.028,wy+.008,wz],[wx-.028,wy+.025,wz+side*.016],[wx+.018,wy+.025,wz+side*.016]],side<0?'#ef5350':'#4ce08a',3,6);
  // Flap & aileron panel lines.
  for(const [sA,sB] of [[.14,.34],[.36,.68],[.70,.95]]){
   const zA=sA*halfS,zB=sB*halfS;
   const getLE=s=>(s<=.34?.145+(.043-.145)*s/.34:.043+(-.155-.043)*(s-.34)/.635)*L;
   const getTE=s=>(s<=.34?-.185+(-.175+.185)*s/.34:-.175+(-.220+.175)*(s-.34)/.635)*L;
   const yA=.355+.26*sA+.035,yB=.355+.26*sB+.035;
   const leA=getLE(sA),teA=getTE(sA),leB=getLE(sB),teB=getTE(sB);
   face([[leA+(teA-leA)*.74,yA,side*zA],[leB+(teB-leB)*.74,yB,side*zB],[leB+(teB-leB)*.76,yB,side*zB],[leA+(teA-leA)*.76,yA,side*zA]],'#748486',3,3);
  }
  const getB738LE=s=>(s<=.34?.145+(.043-.145)*s/.34:.043+(-.155-.043)*(s-.34)/.635)*L;
  const getB738TE=s=>(s<=.34?-.185+(-.175+.185)*s/.34:-.175+(-.220+.175)*(s-.34)/.635)*L;
  buildWingSurfaces(f,side,halfS,getB738LE,getB738TE,s=>.355+.26*s,.064,.022);
  // 4 streamlined flap track canoe fairings under each wing.
  for(const fs of [.24,.42,.60,.78]){
   const zF=side*fs*halfS;
   const leF=(fs<=.34?.145+(.043-.145)*fs/.34:.043+(-.155-.043)*(fs-.34)/.635)*L;
   const teF=(fs<=.34?-.185+(-.175+.185)*fs/.34:-.175+(-.220+.175)*(fs-.34)/.635)*L;
   const fx=leF+(teF-leF)*.76,fy=.355+.26*fs-.030;
   const canoe=[[fx+.06,fy,zF,0],[fx-.02,fy-.022,zF,.024],[fx-.18,fy-.036,zF,.022],[fx-.28,fy-.015,zF,.005]];
   for(let i=1;i<canoe.length;i++)for(let j=0;j<8;j++){
    const a0=j*Math.PI/4,a1=(j+1)*Math.PI/4;
    const cp=(c,a)=>[c[0],c[1]+c[3]*Math.cos(a),c[2]+c[3]*Math.sin(a)];
    face([cp(canoe[i-1],a0),cp(canoe[i],a0),cp(canoe[i],a1),cp(canoe[i-1],a1)],'#9aa8a8',3,3);
   }
  }
  // CFM56-7B "Hamster Pouch" flat-bottom nacelle (short realistic length per B737-800 3-view).
  const nz=side*S*.172,ny=.232,nr=.142,nFront=.120*L,nLen=.110*L;
  const nSec=[[0,.86],[.08,.99],[.28,1.02],[.74,.90],[.98,.66],[.97,.50],[.70,.48]];
  const nPt=(d,sc,a)=>{
   const flat=Math.cos(a)<0?Math.max(-.80,Math.cos(a)):Math.cos(a);
   const widen=Math.cos(a)<0?1+.08*(-Math.cos(a)):1;
   return [nFront-nLen*d,ny+nr*sc*flat,nz+nr*sc*widen*Math.sin(a)];
  };
  for(let i=1;i<nSec.length;i++)for(let j=0;j<24;j++){
   const a0=j*Math.PI/12,a1=(j+1)*Math.PI/12;
   const col=['#d8e0e2','#f2f4f0','#ecefe8','#c4cfd0','#525f62','#242e30'][i-1];
   face([nPt(...nSec[i-1],a0),nPt(...nSec[i],a0),nPt(...nSec[i],a1),nPt(...nSec[i-1],a1)],col,3,i===1?2:3);
  }
  // Metallic exhaust nozzle & center plug cone.
  for(let j=0;j<16;j++){
   const a0=j*Math.PI/8,a1=(j+1)*Math.PI/8;
   face([nPt(.98,.66,a0),nPt(1.12,.46,a0),nPt(1.12,.46,a1),nPt(.98,.66,a1)],'#6d7b80',3,2);
   face([nPt(1.04,.30,a0),[nFront-nLen*1.20,ny,nz],nPt(1.04,.30,a1)],'#4f5b5e',3,2);
  }
  face(Array.from({length:24},(_,j)=>nPt(.01,.85,j*Math.PI/12)),'#1e272c',3,3);
  // Fan rotor + spinner.
  const rotorTarget=[];
  const rFace=(vertices,color)=>rotorTarget.push({vertices,color,layer:3,material:3});
  for(let j=0;j<18;j++){const a=j*Math.PI/9;rFace([nPt(-.002,.15,a),nPt(-.002,.81,a+.24),nPt(-.002,.81,a+.33)],'#5f6d71')}
  const hub=Array.from({length:12},(_,j)=>nPt(-.012,.22,j*Math.PI/6));
  for(let i=0;i<hub.length;i++)rFace([hub[i],hub[(i+1)%hub.length],[nFront+.042,ny,nz]],'#c5cecb');
  f.rotors.push({mesh:rotorTarget,pivot:[nFront,ny,nz],dir:1});
  // Aerodynamic engine pylon.
  for(const off of [-.028,.028]){
   face([[nFront-nLen*.20,ny+nr*.78,nz+off],[nFront-nLen*.42,.42,nz+off],[nFront-nLen*.98,.43,nz+off],[nFront-nLen*.76,ny+nr*.70,nz+off]],'#9dabac',3,3);
  }
  // Swept horizontal stabilizer with 7-deg dihedral & airfoil thickness.
  const hRoot={z:.04,le:-.360*L,te:-.465*L,y:.648,th:.026},hTip={z:S*.195,le:-.462*L,te:-.506*L,y:.798,th:.012};
  const hPt=(hs,cx,cy)=>[hs.le+(hs.te-hs.le)*cx,hs.y+hs.th*cy,side*hs.z];
  for(let j=0;j<airfoil.length;j++){
   const a0=airfoil[j],a1=airfoil[(j+1)%airfoil.length];
   face([hPt(hRoot,a0[0],a0[1]),hPt(hTip,a0[0],a0[1]),hPt(hTip,a1[0],a1[1]),hPt(hRoot,a1[0],a1[1])],j<4?'#c5d0d1':'#95a5a6',3,3);
  }
  face(airfoil.map(([cx,cy])=>hPt(hTip,cx,cy)),'#b5c2c4',3,3);
  buildTailSurfaces(f,null,hRoot,hTip,side);
 }
 // Vertical stabilizer with straight-sloped 737 dorsal fin & thickened airfoil.
 const vStations=[
  {y:.680,le:-.175*L,te:-.455*L,th:.046},
  {y:.850,le:-.292*L,te:-.462*L,th:.042},
  {y:1.734,le:-.415*L,te:-.495*L,th:.018}
 ];
 const vProf=[[0,0],[.15,1],[.45,.85],[1,0],[.45,-.85],[.15,-1]];
 const vPt=(vs,cx,cz)=>[vs.le+(vs.te-vs.le)*cx,vs.y,vs.th*cz];
 drawLiveryFin(f,vStations,vProf,vPt,'b738');
 buildRudderSurface(f,vStations,'b738');
 face(vProf.map(([cx,cz])=>vPt(vStations[2],cx,cz)),f.color,3,3);
 // Dorsal VHF antenna & top/belly anti-collision beacons + nose gear doors.
 box(.14*L,-.004,.055,.008,.038,['#dfe4de','#b8c2c0','#9aa8a8'],.762);
 face([[-.03*L,.772,-.022],[.02*L,.772,-.022],[.02*L,.772,.022],[-.03*L,.772,.022]],'#ff6347',3,6);
 face([[-.02*L,.168,-.020],[.02*L,.168,-.020],[.02*L,.168,.020],[-.02*L,.168,.020]],'#ff6347',3,6);
 box(.365*L,-.046,.085,.006,.085,['#b5c2c4','#9aa8a8','#829393'],.18);
 box(.365*L,.040,.085,.006,.085,['#b5c2c4','#9aa8a8','#829393'],.18);
 box(-.506*L,.004,.025,.018,.018,['#5a6468','#3d4649','#242e30'],.648);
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
 for(const [x,z,r,topY] of [[L*.405,0,.044,.32],[-L*.042,-.385,.074,.34],[-L*.042,.385,.074,.34]]){
  const startIdx=target.length;
  box(x-.022,z-.018,.044,.036,topY-r,['#ced5d2','#a6b4b3','#829393'],r);
  box(x-.014,z-.011,.028,.022,(topY-r)*.40,['#e6ecea','#d2dad8','#b8c2c0'],r);
  for(const side of [-1,1])wheel(x,z+side*r*.54,r,r*.35);
  f.gears.push({mesh:target.slice(startIdx),pivot:[x,topY,z],axis:z===0?'z':'x',dir:z===0?1:(z<0?-1:1)});
 }
 const result=target;target=saved;return result;
}
function a321(f){
 const saved=target;target=[];f.rotors=[];f.gears=[];f.surfaces=[];
 const L=f.length,S=f.span,W=.274,axis=.520;
 // [u, widthScale, heightScale, centerY] matched to Airbus A321-200 3-view.
 const stations=refineStations([
  [-.500,.035,.045,.695],[-.470,.18,.22,.662],[-.410,.44,.49,.604],
  [-.320,.73,.76,.550],[-.230,.93,.94,.528],[-.175,1,1,axis],
  [.395,1,1,axis],[.422,.94,.92,.508],[.448,.81,.79,.484],
  [.472,.61,.59,.456],[.489,.40,.39,.436],[.500,.09,.09,.424]
 ]);
 function shell(u,a,offset=0){
  const i=stations.findIndex(r=>r[0]>=u);
  const b=stations[i<0?stations.length-1:i],c=stations[Math.max(0,i-1)];
  const t=(u-c[0])/(b[0]-c[0]||1);
  const sw=c[1]+(b[1]-c[1])*t,sh=c[2]+(b[2]-c[2])*t,cy=c[3]+(b[3]-c[3])*t;
  const ca=Math.cos(a),sa=Math.sin(a);
  const ry=ca>=0?.290:.284;
  return [u*L,cy+(ry*sh+offset)*ca,(W*sw+offset)*sa];
 }
 const facets=40,step=2*Math.PI/facets;
 for(let i=1;i<stations.length;i++)for(let j=0;j<facets;j++){
  const a=j*step,b=(j+1)*step,u=stations[i-1][0],v=stations[i][0];
  const ca=Math.cos((a+b)/2),isPort=Math.sin((a+b)/2)<0;
  face([shell(u,a),shell(v,a),shell(v,b),shell(u,b)],liveryBand(f,(u+v)*.5,ca),3,3,{
   texKey:f.livery+'|a321',smooth:true,
   uvs:[fuselageUV(u,a,isPort),fuselageUV(v,a,isPort),fuselageUV(v,b,isPort),fuselageUV(u,b,isPort)]
  });
 }
 // APU exhaust cone at tailcone tip.
 face(Array.from({length:12},(_,j)=>shell(-.502,j*Math.PI/6,.003)),'#2a3437',3,3);
 // Streamlined belly wing-body fairing.
 const wb=[
  [.165,.03,.235],[.110,.20,.205],[.030,.28,.196],
  [-.070,.28,.196],[-.135,.20,.210],[-.175,.04,.240]
 ];
 for(let i=1;i<wb.length;i++){
  const [u0,w0,y0]=wb[i-1],[u1,w1,y1]=wb[i];
  for(let j=0;j<10;j++){
   const a0=-Math.PI/2+j*Math.PI/10,a1=a0+Math.PI/10;
   const p=(u,w,yb,a)=>[u*L,.33-(.33-yb)*Math.cos(a),w*Math.sin(a)];
   face([p(u0,w0,y0,a0),p(u1,w1,y1,a0),p(u1,w1,y1,a1),p(u0,w0,y0,a1)],f.livery==='eva'?'#00843d':'#b8c5c6',3,3);
  }
 }
 function skin(pts,side,color,lift=.004){
  face(pts.map(([u,a])=>shell(u,side*a,lift)),color,3,3);
 }
 const airfoil=[[0,0],[.08,.55],[.28,.95],[.58,.65],[1,0],[.55,-.15],[.20,-.22],[.05,-.18]];
 for(const side of [-1,1]){
  // Classic Airbus flat-bottomed 6-pane cockpit windshield.
  skin([[.444,.022],[.441,.42],[.412,.39],[.414,.022]],side,'#1f3947',.0055);
  skin([[.440,.45],[.432,.78],[.406,.74],[.412,.42]],side,'#244150',.0055);
  skin([[.430,.81],[.406,1.08],[.386,1.04],[.405,.77]],side,'#264554',.0055);
  // Swept wing with trailing-edge kink & airfoil cross-section.
  const halfS=S*.5;
  const wingStations=[
   {z:.19,le:.135*L,te:-.165*L,y:.375,th:.070},
   {z:.36*halfS,le:.038*L,te:-.160*L,y:.442,th:.050},
   {z:.995*halfS,le:-.145*L,te:-.205*L,y:.595,th:.020}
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
  // Classic A321-200 swept arrow-head Wingtip Fence (scaled to 1.15m real height per A321-200 3-view).
  const wt=wingStations[2],fc=wt.le-wt.te;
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
  // Flap & aileron panel lines.
  for(const [sA,sB] of [[.14,.36],[.38,.68],[.70,.95]]){
   const zA=sA*halfS,zB=sB*halfS;
   const getLE=s=>(s<=.36?.135+(.038-.135)*s/.36:.038+(-.145-.038)*(s-.36)/.635)*L;
   const getTE=s=>(s<=.36?-.165+(-.160+.165)*s/.36:-.160+(-.205+.160)*(s-.36)/.635)*L;
   const yA=.375+.22*sA+.035,yB=.375+.22*sB+.035;
   const leA=getLE(sA),teA=getTE(sA),leB=getLE(sB),teB=getTE(sB);
   face([[leA+(teA-leA)*.74,yA,side*zA],[leB+(teB-leB)*.74,yB,side*zB],[leB+(teB-leB)*.76,yB,side*zB],[leA+(teA-leA)*.76,yA,side*zA]],'#748486',3,3);
  }
  const getA321LE=s=>(s<=.36?.135+(.038-.135)*s/.36:.038+(-.145-.038)*(s-.36)/.635)*L;
  const getA321TE=s=>(s<=.36?-.165+(-.160+.165)*s/.36:-.160+(-.205+.160)*(s-.36)/.635)*L;
  buildWingSurfaces(f,side,halfS,getA321LE,getA321TE,s=>.375+.22*s,.066,.022);
  // 4 streamlined flap track canoe fairings under each wing.
  for(const fs of [.24,.42,.60,.78]){
   const zF=side*fs*halfS;
   const leF=(fs<=.36?.135+(.038-.135)*fs/.36:.038+(-.145-.038)*(fs-.36)/.635)*L;
   const teF=(fs<=.36?-.165+(-.160+.165)*fs/.36:-.160+(-.205+.160)*(fs-.36)/.635)*L;
   const fx=leF+(teF-leF)*.76,fy=.375+.22*fs-.030;
   const canoe=[[fx+.06,fy,zF,0],[fx-.02,fy-.022,zF,.024],[fx-.18,fy-.036,zF,.022],[fx-.28,fy-.015,zF,.005]];
   for(let i=1;i<canoe.length;i++)for(let j=0;j<8;j++){
    const a0=j*Math.PI/4,a1=(j+1)*Math.PI/4;
    const cp=(c,a)=>[c[0],c[1]+c[3]*Math.cos(a),c[2]+c[3]*Math.sin(a)];
    face([cp(canoe[i-1],a0),cp(canoe[i],a0),cp(canoe[i],a1),cp(canoe[i-1],a1)],'#9aa8a8',3,3);
   }
  }
  // Circular CFM56-5B / V2500 nacelle (short realistic length per A321-200 3-view).
  const nz=side*S*.188,ny=.258,nr=.145,nFront=.110*L,nLen=.098*L;
  const nSec=[[0,.86],[.08,.99],[.28,1.02],[.74,.90],[.98,.66],[.97,.50],[.70,.48]];
  const nPt=(d,sc,a)=>[nFront-nLen*d,ny+nr*sc*Math.cos(a),nz+nr*sc*Math.sin(a)];
  for(let i=1;i<nSec.length;i++)for(let j=0;j<24;j++){
   const a0=j*Math.PI/12,a1=(j+1)*Math.PI/12;
   const col=['#d8e0e2','#f4f5f0','#ecefe8','#c4cfd0','#525f62','#242e30'][i-1];
   face([nPt(...nSec[i-1],a0),nPt(...nSec[i],a0),nPt(...nSec[i],a1),nPt(...nSec[i-1],a1)],col,3,i===1?2:3);
  }
  for(let j=0;j<16;j++){
   const a0=j*Math.PI/8,a1=(j+1)*Math.PI/8;
   face([nPt(.98,.66,a0),nPt(1.14,.46,a0),nPt(1.14,.46,a1),nPt(.98,.66,a1)],'#6d7b80',3,2);
   face([nPt(1.04,.30,a0),[nFront-nLen*1.22,ny,nz],nPt(1.04,.30,a1)],'#4f5b5e',3,2);
  }
  face(Array.from({length:24},(_,j)=>nPt(.01,.85,j*Math.PI/12)),'#1e272c',3,3);
  // Fan rotor + spinner (co-rotating).
  const rotorTarget=[];
  const rFace=(vertices,color)=>rotorTarget.push({vertices,color,layer:3,material:3});
  for(let j=0;j<20;j++){const a=j*Math.PI/10;rFace([nPt(-.002,.15,a),nPt(-.002,.81,a+.22),nPt(-.002,.81,a+.31)],'#5f6d71')}
  const hub=Array.from({length:12},(_,j)=>nPt(-.012,.22,j*Math.PI/6));
  for(let i=0;i<hub.length;i++)rFace([hub[i],hub[(i+1)%hub.length],[nFront+.044,ny,nz]],'#c5cecb');
  f.rotors.push({mesh:rotorTarget,pivot:[nFront,ny,nz],dir:1});
  // Aerodynamic engine pylon.
  for(const off of [-.028,.028]){
   face([[nFront-nLen*.20,ny+nr*.78,nz+off],[nFront-nLen*.42,.44,nz+off],[nFront-nLen*.98,.45,nz+off],[nFront-nLen*.76,ny+nr*.70,nz+off]],'#9dabac',3,3);
  }
  // Swept horizontal stabilizer with 6-deg dihedral & airfoil thickness.
  const hRoot={z:.04,le:-.372*L,te:-.468*L,y:.692,th:.026},hTip={z:S*.185,le:-.466*L,te:-.506*L,y:.812,th:.012};
  const hPt=(hs,cx,cy)=>[hs.le+(hs.te-hs.le)*cx,hs.y+hs.th*cy,side*hs.z];
  for(let j=0;j<airfoil.length;j++){
   const a0=airfoil[j],a1=airfoil[(j+1)%airfoil.length];
   face([hPt(hRoot,a0[0],a0[1]),hPt(hTip,a0[0],a0[1]),hPt(hTip,a1[0],a1[1]),hPt(hRoot,a1[0],a1[1])],j<4?'#c5d0d1':'#95a5a6',3,3);
  }
  face(airfoil.map(([cx,cy])=>hPt(hTip,cx,cy)),'#b5c2c4',3,3);
  buildTailSurfaces(f,null,hRoot,hTip,side);
 }
 // Clean Airbus vertical stabilizer (no long dorsal fin) with thickened airfoil.
 const vStations=[
  {y:.710,le:-.295*L,te:-.460*L,th:.046},
  {y:.780,le:-.322*L,te:-.464*L,th:.042},
  {y:1.632,le:-.425*L,te:-.495*L,th:.018}
 ];
 const vProf=[[0,0],[.15,1],[.45,.85],[1,0],[.45,-.85],[.15,-1]];
 const vPt=(vs,cx,cz)=>[vs.le+(vs.te-vs.le)*cx,vs.y,vs.th*cz];
 drawLiveryFin(f,vStations,vProf,vPt,'a321');
 buildRudderSurface(f,vStations,'a321');
 face(vProf.map(([cx,cz])=>vPt(vStations[2],cx,cz)),f.color,3,3);
 // Dual dorsal VHF antennas, top/belly anti-collision beacons & nose gear doors.
 box(.30*L,-.004,.055,.008,.038,['#dfe4de','#b8c2c0','#9aa8a8'],.805);
 box(-.08*L,-.004,.055,.008,.038,['#dfe4de','#b8c2c0','#9aa8a8'],.805);
 face([[-.03*L,.815,-.022],[.02*L,.815,-.022],[.02*L,.815,.022],[-.03*L,.815,.022]],'#ff6347',3,6);
 face([[-.02*L,.192,-.020],[.02*L,.192,-.020],[.02*L,.192,.020],[-.02*L,.192,.020]],'#ff6347',3,6);
 box(.375*L,-.048,.085,.006,.090,['#b5c2c4','#9aa8a8','#829393'],.20);
 box(.375*L,.042,.085,.006,.090,['#b5c2c4','#9aa8a8','#829393'],.20);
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
 for(const [x,z,r,topY] of [[L*.415,0,.046,.35],[-L*.035,-.520,.076,.36],[-L*.035,.520,.076,.36]]){
  const startIdx=target.length;
  box(x-.022,z-.018,.044,.036,topY-r,['#ced5d2','#a6b4b3','#829393'],r);
  box(x-.014,z-.011,.028,.022,(topY-r)*.40,['#e6ecea','#d2dad8','#b8c2c0'],r);
  for(const side of [-1,1])wheel(x,z+side*r*.54,r,r*.35);
  f.gears.push({mesh:target.slice(startIdx),pivot:[x,topY,z],axis:z===0?'z':'x',dir:z===0?1:(z<0?-1:1)});
 }
 const result=target;target=saved;return result;
}
function md82(f){
 const saved=target;target=[];f.rotors=[];f.gears=[];f.surfaces=[];
 const L=f.length,S=f.span,W=.232,axis=.410;
 // [u, widthScale, heightScale, centerY] matched to McDonnell Douglas MD-82 3-view.
 const stations=refineStations([
  [-.500,.05,.18,.495],[-.455,.24,.40,.478],[-.380,.55,.66,.448],
  [-.300,.82,.86,.425],[-.230,.96,.97,.414],[-.170,1,1,axis],
  [.385,1,1,axis],[.415,.93,.91,.398],[.445,.76,.72,.374],
  [.472,.52,.48,.344],[.490,.28,.26,.322],[.500,.06,.06,.310]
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
 face(Array.from({length:12},(_,j)=>shell(-.502,j*Math.PI/6,.003)),'#343e40',3,3);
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
 function skin(pts,side,color,lift=.004){
  face(pts.map(([u,a])=>shell(u,side*a,lift)),color,3,3);
 }
 const airfoil=[[0,0],[.08,.55],[.28,.95],[.58,.65],[1,0],[.55,-.15],[.20,-.22],[.05,-.18]];
 for(const side of [-1,1]){
  // Classic MD-80 6-pane wraparound cockpit windshield.
  skin([[.452,.022],[.446,.42],[.418,.38],[.422,.022]],side,'#1f3947',.0055);
  skin([[.445,.45],[.436,.78],[.412,.72],[.418,.41]],side,'#244150',.0055);
  skin([[.434,.81],[.414,1.10],[.392,1.05],[.410,.76]],side,'#264554',.0055);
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

