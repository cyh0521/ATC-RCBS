function buildB738(f){
 const saved=target;target=[];f.rotors=[];f.gears=[];f.surfaces=[];
 const L=f.length,S=f.span,W=.261,axis=.566;
 // [u, widthScale, heightScale, centerY] smooth B737-800 nose & tailcone profile.
 // Fitted cross-sections from _Data/model/B737-800.glb, material misc_a.1.
 // Reference coordinates: x=(GLB.y+.525)*5.48/38.916,
 // y=(GLB.z+1.622)*5.48/38.916, z=(GLB.x-.0145)*5.48/38.916.
 // Tail fin and underwing equipment are excluded from the fuselage fit.
 const measured=B738_V2_MEASUREMENTS,rows=measured.bodyRows;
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
  // Round the wing-body shoulders, preserving the flat exposed-wheel deck.
  const x=u*L;
  if(x>-.83&&x<1.16&&Math.cos(a)<0){
   const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
   const depth=-Math.cos(a),span=Math.abs(Math.sin(a));
   const blend=ease((x+.83)/.49)*ease((1.16-x)/.55)*ease(depth/.24);
   const bay=1-ease((Math.abs(x-.01055)-.115)/.20);
   const limit=((span/.259)**2.22+(depth/.301)**2.22)**(-1/2.22);
   rad-=Math.max(0,rad-limit)*blend*(1-bay);
   // Narrow only the outboard shoulder beside the wells. Keep the wheel
   // aperture, its lip, and the centreline at their measured coordinates.
   const height=cy-rad*depth;
   const width=.237+.023*ease((height-.316)/.19);
   const excess=Math.max(0,rad*span-width);
   const z=(rad*span-excess*bay*blend)*Math.sign(Math.sin(a));
   return [x,height+offset*Math.cos(a),z+offset*Math.sin(a)];
  }
  let y=cy+rad*Math.cos(a),z=rad*Math.sin(a);
  if(measured.noseBottom&&u>.30&&u<.499&&Math.cos(a)<0){
   const rr=measured.noseBottom;let i=rr.findIndex(r=>r[0]>=u);if(i<0)i=rr.length-1;i=Math.max(1,i);const N0=rr[i-1],N1=rr[i],nt=clamp((u-N0[0])/(N1[0]-N0[0]),0,1),desired=N0[1]*(1-nt)+N1[1]*nt;
   const bottom=cy-(A[2+48]*(1-t)+B[2+48]*t);
   const fade=clamp((u-.30)/.025,0,1)*clamp((.499-u)/.006,0,1),angular=Math.pow(Math.max(0,-Math.cos(a)),6);y+=(desired-bottom)*angular*fade;
  }
  return [u*L,y+offset*Math.cos(a),z+offset*Math.sin(a)];
 }
 // Evaluate each station once, sharing seam coordinates across adjacent faces.
 const facets=96,step=2*Math.PI/facets;
 const rings=rows.map(([u])=>Array.from({length:facets},(_,j)=>shell(u,j*step)));
 for(let i=1;i<rows.length;i++)for(let j=0;j<facets;j++){
  const k=(j+1)%facets,u=rows[i-1][0],v=rows[i][0],angle=(j+.5)*step;
  const vertices=[rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k]];
  const uvs=vertices.map(([x,y])=>fuselageUV(x/L,Math.acos(clamp((y-axis)/.284,-.98,.98)),Math.sin(angle)<0));
  face(vertices,liveryBand(f,(u+v)*.5,Math.cos(angle)),3,3,{texKey:f.livery+'|b738',smooth:true,uvs});
 }
 // Watertight APU exhaust cone at tailcone tip & rounded nose radome cap.
 closeTailCap(shell,rows[0][0],'#2a3437',rows[0][1],-.470*L);
 closeNoseCap(shell,rows[rows.length-1][0],'#f5f6f3');
 // Belly fairing is integrated into shell(); no overlapping skin.
 // Match front-view window coordinates without distorting them by radial projection.
 // Intersect the nose with each (height, lateral) coordinate; x supplies the
 // windshield rake. Subdivide the skin so the glazing never sinks into the nose.
  const noseRings=rows.map(([u],i)=>({u,points:[...rings[i],rings[i][0]]})).filter(r=>r.u>=.30);
 const noseWidthCache=new Map();
 function onNose(y,z,side,lift=0){
  const key=y.toFixed(7);let widths=noseWidthCache.get(key);
  if(!widths){widths=noseRings.map(r=>{let w=0;for(let j=0;j<96;j++){const a=r.points[j],b=r.points[j+1];if((a[1]<=y&&b[1]>=y)||(b[1]<=y&&a[1]>=y)){const t=(y-a[1])/(b[1]-a[1]||1);w=Math.max(w,a[2]+(b[2]-a[2])*t)}}return w});noseWidthCache.set(key,widths)}
  let u=.30;for(let i=1;i<widths.length;i++)if(widths[i-1]>=z&&widths[i]<z){const t=(z-widths[i-1])/(widths[i]-widths[i-1]||1);u=noseRings[i-1].u+(noseRings[i].u-noseRings[i-1].u)*t}
  return [u*L+lift,y,side*z];
 }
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
  face(vertices,'#000000',3,6,{smooth:true,airframePart:'cockpit',finish:'b738Glazing'});
 }
 for(let i=0;i<glassIndices.length;i+=3){
  glaze(glassPoints[glassIndices[i]],glassPoints[glassIndices[i+1]],glassPoints[glassIndices[i+2]],3);
 }
 for(const side of [-1,1]){
  // Swept wing with Yehudi trailing-edge kink & Blended Winglet calibrated to B737-800.glb.
  const halfS=S*.5;
  const wing=B738_V2_WINGS.wing;
  const parts=[[.14,.37],[.375,.68],[.70,.95]].map(([u,v],i)=>({
   type:i===2?'aileron':'flap',a:u*halfS,b:Math.min(v*halfS,wing.at(-1).q),c:.75
  }));
  const wingProfile=b738SplitProfile(wing,parts.flatMap(p=>[p.a,p.b]));
  controlPanel(f,wingProfile,side,parts,'#cad4d5','v2Wing');
  b738Winglet(f,side);
  const lightPoint=b738Profile(wingProfile,2.439,.18,true,2,side),[wx,wy,wz]=lightPoint;
  face([[wx+.018,wy+.008,wz],[wx-.028,wy+.008,wz],[wx-.028,wy+.025,wz+side*.016],[wx+.018,wy+.025,wz+side*.016]],side<0?'#ef5350':'#4ce08a',3,6);
  for(const track of B738_V2_DETAILS.tracks.filter(t=>t.side===side)){
   const rr=track.rows,q=Math.abs(rr[0][2]);
   const flap=f.surfaces.find(s=>s.type==='flap'&&s.side===side&&q>=Math.abs(s.hingeEnds[0][2])&&q<=Math.abs(s.hingeEnds[1][2]));
   const [A,B]=flap.hingeEnds;
   const hinge=(z,k)=>A[k]+(B[k]-A[k])*(z-A[2])/(B[2]-A[2]);
   const x=hinge(side*q,0),rear=rr.findIndex(r=>r[0]>=x-.032),front=rr.findIndex(r=>r[0]>=x+.018);
   // Fit the top of the housing under the lower skin and rounded flap nose.
   const ring=r=>Array.from({length:32},(_,j)=>{
    const a=j*Math.PI/16,rad=r[3+j],z=r[2]+rad*Math.sin(a);
    const limit=hinge(z,1)-(track.name==='inner'?.036:track.name==='middle'?.023:.021);
    return [r[0],Math.min(limit,r[1]+rad*Math.cos(a)),z];
   });
   const rings=rr.map(ring);
   (flap.trackJoints??=[]).push({name:track.name,fixed:rings[front],moving:rings[rear]});
   const emit=(moving,vertices)=>(moving?flap.mesh:target).push({vertices,color:'#a7b3b8',layer:3,material:3,smooth:true,airframePart:'v2FlapTrack',track:track.name,side});
   for(let i=1;i<rr.length;i++)if(i<=rear||i>front){
    const a=rings[i-1],b=rings[i];
    for(let j=0;j<32;j++){const k=(j+1)%32;emit(i<=rear,[a[j],b[j],b[k],a[k]])}
   }
   for(const i of [0,rr.length-1])emit(!i,rings[i]);
   const patch=track.frontPatch;
   if(patch){
    const pt=(i,j)=>[Math.max(patch.xs[i],hinge(patch.zs[j],0)+.026),patch.lower[i][j],patch.zs[j]];
    for(let i=1;i<patch.xs.length;i++)if(patch.xs[i-1]>=rr[front][0])
     for(let j=1;j<patch.zs.length;j++)face([pt(i-1,j-1),pt(i,j-1),pt(i,j),pt(i-1,j)],'#a7b3b8',3,3,{smooth:true,airframePart:'v2FlapTrackFront',track:track.name,side});
   }
  }
  // CFM56-7B "Hamster Pouch" nacelle matched to B737-800 reference photos.
  const engine=measured.engines[side<0?0:1],eRows=engine.rows;
  const nz=engine.cz,ny=engine.cy,nFront=engine.xmax,nLen=engine.xmax-engine.xmin,nr=.14;
  const nSec=[[.045,.84],[.025,.93],...eRows.slice().reverse().map(r=>[(nFront-r[0])/nLen,1]),[.97,.54],[.27,.73],[.12,.79],[.045,.84]];
  // Only the outer nacelle follows the flattened reference sections.
  const circle=(d,r,a)=>[nFront-nLen*d,ny+r*Math.cos(a),nz+r*Math.sin(a)];
  const nPt=(d,sc,a)=>{
   if(sc<1&&d<=.27)return circle(d,d===.27?.106:d===.12?.108:.109,a);
   const x=nFront-nLen*d;let i=eRows.findIndex(r=>r[0]>=x);if(i<0)i=eRows.length-1;i=Math.max(1,i);
   const A=eRows[i-1],B=eRows[i],t=clamp((x-A[0])/(B[0]-A[0]),0,1),q=((a%(2*Math.PI)+2*Math.PI)%(2*Math.PI))/(2*Math.PI)*64,j=Math.floor(q),ta=q-j;
   const rad=r=>r[1+j%64]*(1-ta)+r[1+(j+1)%64]*ta;
   const rr=(rad(A)*(1-t)+rad(B)*t)*sc;
   return [x,ny+rr*Math.cos(a),nz+rr*Math.sin(a)];
  };
  for(let i=1;i<nSec.length;i++)for(let j=0;j<48;j++){
   const a0=j*Math.PI/24,a1=(j+1)*Math.PI/24;
   const col=i<nSec.length-4?'#eef0eb':i===nSec.length-4?'#6b777a':'#293539';
   face([nPt(...nSec[i-1],a0),nPt(...nSec[i],a0),nPt(...nSec[i],a1),nPt(...nSec[i-1],a1)],col,3,i===1?2:3,{smooth:true});
  }
  // Separately measured exhaust shroud and inner plug: retain their own centre lines.
  for(const [partIndex,profile]of measured.exhaustProfiles[side<0?0:1].entries()){
   const er=profile.rows,N=64,point=(r,j)=>{const a=j*Math.PI*2/N,rad=r[1+j%N];return [r[0],profile.cy+rad*Math.cos(a),profile.cz+rad*Math.sin(a)]};
   for(let k=1;k<er.length;k++)for(let j=0;j<N;j++)face([point(er[k-1],j),point(er[k],j),point(er[k],j+1),point(er[k-1],j+1)],partIndex===0?'#7a7164':'#4d4943',3,3,{smooth:true,airframePart:'v2Exhaust'});
   const rear=er[0];for(let j=0;j<N;j++)face([point(rear,j),point(rear,j+1),[profile.bounds[0][0],profile.cy,profile.cz]],partIndex===0?'#3d403e':'#4d4943',3,3,{smooth:true,airframePart:'v2Exhaust'});
  }
  // Recess the fan face behind the inlet lip and taper toward the spinner.
  for(let j=0;j<48;j++){
   const a=j*Math.PI/24,b=(j+1)*Math.PI/24;
   face([nPt(.27,.74,a),nPt(.27,.74,b),circle(.33,.022,b),circle(.33,.022,a)],'#10171a',3,6,{airframePart:'fanBacking'});
  }
  // Fan rotor + spinner.
  const rotorTarget=[];
  const rFace=(vertices,color)=>rotorTarget.push({vertices,color,layer:3,material:3});
  for(let j=0;j<18;j++){
   const a=j*Math.PI/9;
   rFace([circle(.24,.024,a),circle(.25,.104,a+.24),circle(.25,.104,a+.33),circle(.24,.024,a+.1)],'#5f6d71');
  }
  // Revolve an ogive around the rotor pivot, including a concentric back wall.
  const hub=[[.31,.028],[.24,.028],[.215,.026],[.19,.019],[.177,.01],[.173,0]];
  for(let i=1;i<hub.length;i++)for(let j=0;j<64;j++){
   const a=j*Math.PI/32,b=(j+1)*Math.PI/32;
   const v=[circle(...hub[i-1],a),circle(...hub[i-1],b),circle(...hub[i],b)];
   if(hub[i][1])v.push(circle(...hub[i],a));
   rFace(v,'#c5cecb');
  }
  f.rotors.push({mesh:rotorTarget,pivot:[nFront,ny,nz],dir:1,smooth:true,matteFan:true});
  // Centre the fairing over the nacelle. Both ends terminate inside the skins.
  // Stations: longitudinal position, crown height, half width, lower edge. Keep the forward foot within the nacelle wall, above the intake bore.
  const pylon=[[.245,.477,.011,.46],[.28,.473,.022,.431],[.32,.47,.034,.398],[.36,.468,.044,.382],
   [.41,.47,.049,.392],[.46,.473,.048,.405],[.51,.475,.044,.419],[.56,.475,.038,.431],
   [.61,.473,.031,.439],[.66,.47,.024,.443],[.71,.464,.015,.445],[.75,.452,.007,.446]],PN=32;
  const pp=([x,top,w,base],j)=>{
   const a=j*2*Math.PI/PN;
   return [x,top-(top-base)*.5*(1-Math.cos(a)),nz+side*w*Math.sin(a)];
  };
  for(let k=1;k<pylon.length;k++)for(let j=0;j<PN;j++)face([pp(pylon[k-1],j),pp(pylon[k],j),pp(pylon[k],j+1),pp(pylon[k-1],j+1)],'#b2bfc2',3,3,{smooth:true,airframePart:'v2Pylon'});
  for(const k of [0,pylon.length-1])face(Array.from({length:PN},(_,j)=>pp(pylon[k],j)),'#b2bfc2',3,3,{airframePart:'v2Pylon'});
  // Swept horizontal stabilizer calibrated to B737-800.glb.
  // Leave the stabilizer root fillet fixed against the fuselage.
  const tail=B738_V2_WINGS.horizontal;
  controlPanel(f,tail,side,[{type:'elevator',a:tail.find(r=>r.q>=.13).q,
   b:tail.at(-1).q,c:.74}],'#c5d0d1','v2HorizontalTail');
 }
 b738Tail(f,shell);
 // Dorsal VHF antenna & top/belly anti-collision beacons + nose gear doors.
 box(.14*L,-.004,.055,.008,.038,['#dfe4de','#b8c2c0','#9aa8a8'],.852);
 beaconHousing(shell,-.005,1);
 beaconHousing(shell,0,-1);

 // The closed APU exhaust is already built at the measured tailcone tip.
 installLandingGear(f,shell);
 // Carry the round openings through the recessed belly skin only.
 for(const g of f.gears)if(g.side){
  const body=p=>p.texKey===f.livery+'|b738';
  const skin=cutLandingGearBay(f.cleanMesh.filter(body),g.bay);
  f.cleanMesh=f.cleanMesh.filter(p=>!body(p)).concat(cutLandingGearBay(skin,{...g.legBay,top:.418}));
 }
 // Forward leaves close again after extension. The aft shield stays open.
 const nose=f.gears[0];
 for(const door of nose.doors)door.motion='cycle';
 // The hinge is transverse. Store closed vertices for the common door animation.
 const rear={pivot:[2.161,.287,0],axis:[0,0,1],angle:-2.01,
  hingeEnds:[[2.161,.287,-.059],[2.161,.287,.059]]};
 rear.mesh=aftShield.map(tri=>({vertices:tri.map(p=>gearDoorPoint(rear,p,-1)),
  color:'#abb6bc',layer:3,material:3,gearPart:'aftDoor'}));
 nose.doors.push(rear);
 target=f.cleanMesh.concat(f.rotors.flatMap(r=>r.mesh),f.surfaces.flatMap(s=>s.mesh),landingGearMesh(f,1));
 const result=target;target=saved;return result;
}