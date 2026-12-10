// B737-800 v2: measured procedural surfaces; original B737 animation builders retained.
function b738v2(f){
 const displayModel=f.model;f.model='B737-800';
 const saved=target;target=[];f.rotors=[];f.gears=[];f.surfaces=[];
 const L=f.length,S=f.span,W=.261,axis=.566;
 // [u, widthScale, heightScale, centerY] smooth B737-800 nose & tailcone profile.
 // Fitted cross-sections from glb/B737-800.glb, mesh Object_8.
 // Reference coordinates: x=(GLB.y+.525)*5.48/38.916,
 // y=(GLB.z+1.622)*5.48/38.916, z=(GLB.x-.0145)*5.48/38.916.
 // Tail fin and underwing equipment are excluded from the fuselage fit.
 const measured=B738_V2_MEASUREMENTS,rows=measured.bodyRows;
 const stations=rows.map(r=>[r[0],Math.max(...r.slice(2))/.261,Math.max(...r.slice(2))/.284,r[1]]);
 function shell(u,a,offset=0){
  const angle=((a%(2*Math.PI))+2*Math.PI)%(2*Math.PI),q=angle/(2*Math.PI)*96,j=Math.floor(q),tA=q-j;
  let lo=0,hi=rows.length-1;while(lo<hi){const m=(lo+hi)>>1;if(rows[m][0]<u)lo=m+1;else hi=m}const i=Math.max(1,lo);
  const A=rows[i-1],B=rows[i],t=clamp((u-A[0])/(B[0]-A[0]),0,1);
  const radius=r=>r[2+j%96]*(1-tA)+r[2+(j+1)%96]*tA;
  let rad=radius(A)*(1-t)+radius(B)*t;const cy=A[1]*(1-t)+B[1]*t;
  const lower=B738_V2_DETAILS.bellyRows;
  if(u>lower[0][0]&&u<lower.at(-1)[0]&&Math.cos(a)<-.02){
   let k=lower.findIndex(r=>r[0]>=u);k=Math.max(1,k);const C=lower[k-1],D=lower[k],v=(u-C[0])/(D[0]-C[0]);
   const fit=radius(C)*(1-v)+radius(D)*v,fade=clamp((u-lower[0][0])/.025,0,1)*clamp((lower.at(-1)[0]-u)/.025,0,1)*clamp((-Math.cos(a)-.02)/.18,0,1);
   rad+=(fit-rad)*fade;
  }
  let y=cy+rad*Math.cos(a),z=rad*Math.sin(a);
  if(measured.noseBottom&&u>.30&&u<.499&&Math.cos(a)<0){
   const rr=measured.noseBottom;let i=rr.findIndex(r=>r[0]>=u);if(i<0)i=rr.length-1;i=Math.max(1,i);const N0=rr[i-1],N1=rr[i],nt=clamp((u-N0[0])/(N1[0]-N0[0]),0,1),desired=N0[1]*(1-nt)+N1[1]*nt;
   const bottom=cy-(A[2+48]*(1-t)+B[2+48]*t);
   const fade=clamp((u-.30)/.025,0,1)*clamp((.499-u)/.006,0,1),angular=Math.pow(Math.max(0,-Math.cos(a)),6);y+=(desired-bottom)*angular*fade;
  }
  return [u*L,y+offset*Math.cos(a),z+offset*Math.sin(a)];
 }
 function b738UV(u,a,isPort){
  const y=shell(u,a)[1];
  const ca=clamp((y-axis)/.284,-.98,.98);
  return fuselageUV(u,Math.acos(ca),isPort);
 }
 const facets=96,step=2*Math.PI/facets;
 for(let i=1;i<stations.length;i++)for(let j=0;j<facets;j++){
  const a=j*step,b=(j+1)*step,u=stations[i-1][0],v=stations[i][0];
  const ca=Math.cos((a+b)/2),isPort=Math.sin((a+b)/2)<0;
  face([shell(u,a),shell(v,a),shell(v,b),shell(u,b)],liveryBand(f,(u+v)*.5,ca),3,3,{
   texKey:f.livery+'|b738',smooth:true,
   uvs:[b738UV(u,a,isPort),b738UV(v,a,isPort),b738UV(v,b,isPort),b738UV(u,b,isPort)]
  });
 }
 // Watertight APU exhaust cone at tailcone tip & rounded nose radome cap.
 closeTailCap(shell,rows[0][0],'#2a3437',rows[0][1],-.470*L);
 closeNoseCap(shell,rows[rows.length-1][0],'#f5f6f3');
 // Belly fairing is integrated into shell(); no overlapping skin.
 // Match front-view window coordinates without distorting them by radial projection.
 // Intersect the nose with each (height, lateral) coordinate; x supplies the
 // windshield rake. Subdivide the skin so the glazing never sinks into the nose.
  const noseRings=rows.filter(r=>r[0]>=.30).map(r=>({u:r[0],points:Array.from({length:97},(_,j)=>shell(r[0],j*Math.PI/48))}));
 const noseWidthCache=new Map();
 function onNose(y,z,side,lift=0){
  const key=y.toFixed(7);let widths=noseWidthCache.get(key);
  if(!widths){widths=noseRings.map(r=>{let w=0;for(let j=0;j<96;j++){const a=r.points[j],b=r.points[j+1];if((a[1]<=y&&b[1]>=y)||(b[1]<=y&&a[1]>=y)){const t=(y-a[1])/(b[1]-a[1]||1);w=Math.max(w,a[2]+(b[2]-a[2])*t)}}return w});noseWidthCache.set(key,widths)}
  let u=.30;for(let i=1;i<widths.length;i++)if(widths[i-1]>=z&&widths[i]<z){const t=(z-widths[i-1])/(widths[i]-widths[i-1]||1);u=noseRings[i-1].u+(noseRings[i].u-noseRings[i-1].u)*t}
  return [u*L+lift,y,side*z];
 }
 const glassPoints=[[0.61932,0.145035],[0.639264,0.115208],[0.682999,0.125967],[0.68144,0.105582],[0.68421,0.147025],[0.683297,0.149717],[0.683393,0.130266],[0.680839,0.151963],[0.674274,0.155786],[0.658614,0.161622],[0.651455,0.164199],[0.64475,0.164556],[0.640332,0.163137],[0.623343,0.150241],[0.624518,0.148839],[0.627014,0.14655],[0.629737,0.144676],[0.68129,0.129989],[0.641026,0.108993],[0.644823,0.006712],[0.681725,0.100965],[0.684945,0.006384],[0.641026,-0.108956],[0.681725,-0.100929],[0.644823,-0.006676],[0.684945,-0.006347],[0.61932,-0.144998],[0.682999,-0.12593],[0.639264,-0.115171],[0.68144,-0.105545],[0.623343,-0.150204],[0.64475,-0.164519],[0.624518,-0.148802],[0.651455,-0.164162],[0.658614,-0.161585],[0.674274,-0.155749],[0.680839,-0.151926],[0.683297,-0.149679],[0.68421,-0.146988],[0.683393,-0.130229],[0.68129,-0.129952],[0.627014,-0.146514],[0.629737,-0.144639],[0.640332,-0.1631],[0.701206,0.115249],[0.699787,0.115258],[0.712222,0.109354],[0.699963,0.100085],[0.70124,0.098625],[0.711372,0.093615],[0.712502,0.093881],[0.713619,0.107683],[0.701161,0.091713],[0.704755,0.0613],[0.701982,0.092552],[0.705815,0.059985],[0.717946,0.060207],[0.71856,0.062188],[0.714224,0.084342],[0.712895,0.086634],[0.701982,-0.092515],[0.712895,-0.086597],[0.701161,-0.091676],[0.714224,-0.084305],[0.71856,-0.062151],[0.717946,-0.06017],[0.705815,-0.059948],[0.704755,-0.061263],[0.701206,-0.115212],[0.712222,-0.109317],[0.699787,-0.115221],[0.713619,-0.107646],[0.712502,-0.093844],[0.711372,-0.093578],[0.70124,-0.098588],[0.699964,-0.100048]];
 const glassIndices=[0,1,2,3,2,1,4,5,6,7,8,5,9,10,8,8,10,5,5,10,6,11,12,10,13,14,12,12,14,10,10,14,6,15,16,14,14,16,6,6,16,17,18,19,20,21,20,19,22,23,24,25,24,23,26,27,28,29,28,27,30,31,32,33,34,31,35,36,34,34,36,31,37,38,36,39,40,38,38,40,36,36,40,31,31,40,32,32,40,41,41,40,42,31,30,43,44,45,46,47,48,45,45,48,46,49,50,48,48,50,46,46,50,51,52,53,54,55,56,53,57,58,56,56,58,53,53,58,54,54,58,59,60,61,62,63,64,61,65,66,64,64,66,61,61,66,62,62,66,67,68,69,70,71,72,69,73,74,72,72,74,69,69,74,70,70,74,75];
 // Follow the convex nose across each pane, including its interior.
 function glaze(a,b,c,depth){
  if(depth){
   const mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2];
   const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
   glaze(a,ab,ca,depth-1);glaze(ab,b,bc,depth-1);
   glaze(ca,bc,c,depth-1);glaze(ab,bc,ca,depth-1);
   return;
  }
  const vertices=[a,b,c].map(([y,z])=>onNose(y,Math.abs(z),Math.sign(z),.008));
  face(vertices,'#000000',3,6,{smooth:true,airframePart:'cockpit'});
 }
 for(let i=0;i<glassIndices.length;i+=3){
  glaze(glassPoints[glassIndices[i]],glassPoints[glassIndices[i+1]],glassPoints[glassIndices[i+2]],3);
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
  const wingProfile=b738V2SplitProfile(B738_V2_WINGS.wing,[.14,.34,.36,.68,.70,.95].map(s=>s*halfS)),cut=q=>{const t=q/halfS;return (t>=.14&&t<=.34)||(t>=.36&&t<=.68)||(t>=.70&&t<=.95)?.75:1};
  b738V2Panel(wingProfile,2,side,'#cad4d5','v2Wing',cut);
  b738V2Winglet(f,side);
  const lightPoint=b738V2Profile(wingProfile,2.439,.18,true,2,side),[wx,wy,wz]=lightPoint;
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
  // The measured neutral wing skin replaces the old raised hinge decoration.
  buildWingSurfaces(f,side,halfS,getB738LE,getB738TE,s=>wingAt(s,'y'),.065,.012);
  for(const surface of f.surfaces.filter(s=>s.side===side&&(s.type==='flap'||s.type==='aileron')))b738V2RefitWingSurface(surface,wingProfile,getB738LE,getB738TE,s=>wingAt(s,'y'));
  for(const track of B738_V2_DETAILS.tracks.filter(t=>t.side===side)){
   const rr=track.rows,cp=(r,j)=>{const a=j*Math.PI/16,rad=r[3+j%32];return [r[0],r[1]+rad*Math.cos(a),r[2]+rad*Math.sin(a)]};
   const emit=v=>face(v,'#a7b3b8',3,3,{smooth:true,airframePart:'v2FlapTrack',track:track.name,side});
   for(let i=1;i<rr.length;i++)for(let j=0;j<32;j++)emit([cp(rr[i-1],j),cp(rr[i],j),cp(rr[i],j+1),cp(rr[i-1],j+1)]);
   for(const row of track.frontPatch?[rr[0]]:[rr[0],rr.at(-1)])for(let j=0;j<32;j++)emit([cp(row,j),cp(row,j+1),[row[0],row[1],row[2]]]);
   const patch=track.frontPatch;
   if(patch){const pt=(i,j)=>[patch.xs[i],patch.lower[i][j],patch.zs[j]];for(let i=1;i<patch.xs.length;i++)for(let j=1;j<patch.zs.length;j++)face([pt(i-1,j-1),pt(i,j-1),pt(i,j),pt(i-1,j)],'#a7b3b8',3,3,{smooth:true,airframePart:'v2FlapTrackFront',track:track.name,side});}

  }
  // CFM56-7B "Hamster Pouch" nacelle matched to B737-800 reference photos.
  const engine=measured.engines[side<0?0:1],eRows=engine.rows;
  const nz=engine.cz,ny=engine.cy,nFront=engine.xmax,nLen=engine.xmax-engine.xmin,nr=.14;
  const nSec=[[.045,.84],[.025,.93],...eRows.slice().reverse().map(r=>[(nFront-r[0])/nLen,1]),[.97,.54],[.16,.76],[.045,.84]];
  const nPt=(d,sc,a)=>{
   const x=nFront-nLen*d;let i=eRows.findIndex(r=>r[0]>=x);if(i<0)i=eRows.length-1;i=Math.max(1,i);
   const A=eRows[i-1],B=eRows[i],t=clamp((x-A[0])/(B[0]-A[0]),0,1),q=((a%(2*Math.PI)+2*Math.PI)%(2*Math.PI))/(2*Math.PI)*64,j=Math.floor(q),ta=q-j;
   const rad=r=>r[1+j%64]*(1-ta)+r[1+(j+1)%64]*ta;
   const rr=(rad(A)*(1-t)+rad(B)*t)*sc;
   return [x,ny+rr*Math.cos(a),nz+rr*Math.sin(a)];
  };
  for(let i=1;i<nSec.length;i++)for(let j=0;j<48;j++){
   const a0=j*Math.PI/24,a1=(j+1)*Math.PI/24;
   const col=i<nSec.length-3?'#eef0eb':i===nSec.length-3?'#6b777a':'#293539';
   face([nPt(...nSec[i-1],a0),nPt(...nSec[i],a0),nPt(...nSec[i],a1),nPt(...nSec[i-1],a1)],col,3,i===1?2:3,{smooth:true});
  }
  // Separately measured exhaust shroud and inner plug: retain their own centre lines.
  for(const [partIndex,profile]of measured.exhaustProfiles[side<0?0:1].entries()){
   const er=profile.rows,N=64,point=(r,j)=>{const a=j*Math.PI*2/N,rad=r[1+j%N];return [r[0],profile.cy+rad*Math.cos(a),profile.cz+rad*Math.sin(a)]};
   for(let k=1;k<er.length;k++)for(let j=0;j<N;j++)face([point(er[k-1],j),point(er[k],j),point(er[k],j+1),point(er[k-1],j+1)],partIndex===0?'#7a7164':'#4d4943',3,3,{smooth:true,airframePart:'v2Exhaust'});
   const rear=er[0];for(let j=0;j<N;j++)face([point(rear,j),point(rear,j+1),[profile.bounds[0][0],profile.cy,profile.cz]],partIndex===0?'#3d403e':'#4d4943',3,3,{smooth:true,airframePart:'v2Exhaust'});
  }
  face(Array.from({length:24},(_,j)=>nPt(.16,.83,j*Math.PI/12)),'#1e272c',3,3);
  // Fan rotor + spinner.
  const rotorTarget=[];
  const rFace=(vertices,color)=>rotorTarget.push({vertices,color,layer:3,material:3});
  for(let j=0;j<18;j++){const a=j*Math.PI/9;rFace([nPt(.14,.15,a),nPt(.14,.81,a+.24),nPt(.14,.81,a+.33)],'#5f6d71')}
  const hub=Array.from({length:12},(_,j)=>nPt(.12,.22,j*Math.PI/6));
  for(let i=0;i<hub.length;i++)rFace([hub[i],hub[(i+1)%hub.length],[nFront-.018,ny,nz]],'#c5cecb');
  f.rotors.push({mesh:rotorTarget,pivot:[nFront,ny,nz],dir:1});
  // Closed section loft of the source inboard engine-to-wing attachment.
  const pylon=measured.pylonProfiles[side<0?0:1].rows,PN=32;
  const pp=(r,j,k)=>{const a=j*Math.PI*2/PN,edge=clamp(Math.min(k,pylon.length-1-k)/5,0,1),taper=.015+.985*edge*edge*(3-2*edge),rad=r[3+j%PN]*taper;return [r[0],r[1]+rad*Math.cos(a),side*(r[2]+rad*Math.sin(a))]};
  for(let k=1;k<pylon.length;k++)for(let j=0;j<PN;j++)face([pp(pylon[k-1],j,k-1),pp(pylon[k],j,k),pp(pylon[k],j+1,k),pp(pylon[k-1],j+1,k-1)],'#b2bfc2',3,3,{smooth:true,airframePart:'v2Pylon'});
  for(const k of [0,pylon.length-1])face(Array.from({length:PN},(_,j)=>pp(pylon[k],j,k)),'#b2bfc2',3,3,{airframePart:'v2Pylon'});
  // Swept horizontal stabilizer calibrated to B737-800.glb.
  const hRoot={z:.04,le:-1.980,te:-2.480,y:.701,th:.050},hTip={z:.98,le:-2.609,te:-2.729,y:.800,th:.018};
  const tailProfile=B738_V2_WINGS.horizontal;
  b738V2Panel(tailProfile,2,side,'#c5d0d1','v2HorizontalTail',()=>.74);
  buildTailSurfaces(f,null,hRoot,hTip,side);
  const elevator=f.surfaces.at(-1),end=tailProfile.at(-1).q;
  b738V2MovingPatch(elevator,tailProfile,tailProfile[0].q,end,.74,side);


 }
 // Vertical stabilizer calibrated to B737-800.glb.
 const vStations=[
  {y:.750,le:-.182*L,te:-.450*L,th:.046},
  {y:.970,le:-.290*L,te:-.465*L,th:.042},
  {y:1.805,le:-.452*L,te:-.492*L,th:.012}
 ];
 b738V2Tail(f,vStations,shell);
 // Dorsal VHF antenna & top/belly anti-collision beacons + nose gear doors.
 box(.14*L,-.004,.055,.008,.038,['#dfe4de','#b8c2c0','#9aa8a8'],.852);
 beaconHousing(shell,-.005,1);
 beaconHousing(shell,0,-1);

 // The closed APU exhaust is already built at the measured tailcone tip.
 installLandingGear(f,shell);
 f.model=displayModel;
 const result=target;target=saved;return result;
}