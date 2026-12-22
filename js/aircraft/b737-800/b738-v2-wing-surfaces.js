// Resampled reference profiles, generated as procedural lofts. Animation objects retain their original pivots and axes.
function b738V2Profile(profile,q,c,upper=true,axis=2,side=1){
 q=clamp(q,profile[0].q,profile.at(-1).q);let i=profile.findIndex(r=>r.q>=q);i=Math.max(1,i);const A=profile[i-1],B=profile[i],t=(q-A.q)/(B.q-A.q||1),le=A.le*(1-t)+B.le*t,te=A.te*(1-t)+B.te*t;
 const ff=B738_V2_WINGS.fractions;c=clamp(c,0,1);let j=ff.findIndex(f=>f>=c);j=Math.max(1,j);const tc=(c-ff[j-1])/(ff[j]-ff[j-1]||1),field=upper?'upper':'lower',read=r=>r[field][j-1]*(1-tc)+r[field][j]*tc,v=read(A)*(1-t)+read(B)*t,x=le+(te-le)*c;
 return axis===2?[x,v,side*q]:[x,q,side*v];
}
function b738V2Panel(profile,axis,side,color,tag,cutoff=()=>1,texture=null){
 const ff=B738_V2_WINGS.fractions,point=(r,c,up)=>{const p=b738V2Profile(profile,r.q,c,up,axis,side);return texture?.fit?texture.fit(p,r.q,c,up):p};
 function emit(vertices,col){if(texture?.clip)vertices=texture.clip(vertices);if(vertices.length<3)return;
  if(axis===1){
   const [a,b,c]=vertices,normalZ=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
   const centerZ=vertices.reduce((v,p)=>v+p[2],0)/vertices.length;
   if(normalZ*centerZ<0)vertices.reverse();
  }
  face(vertices,col,3,3,{smooth:true,airframePart:tag,...(texture?{texKey:texture.key,uvs:vertices.map(texture.uv)}:{})})}
 for(let i=1;i<profile.length;i++)for(const upper of [true,false]){
  const A=profile[i-1],B=profile[i],active=cutoff.continuous?((A.q+B.q)/2>=cutoff.start&&(A.q+B.q)/2<=cutoff.end):true,ca=active?clamp(cutoff(cutoff.continuous?A.q:(A.q+B.q)/2),0,1):1,cb=active?clamp(cutoff(cutoff.continuous?B.q:(A.q+B.q)/2),0,1):1;
  for(let j=1;j<ff.length;j++){
   const a=ff[j-1],b=ff[j];emit([point(A,a*ca,upper),point(B,a*cb,upper),point(B,b*cb,upper),point(A,b*ca,upper)],upper?color:'#a7b3b8');
  }
 }
 for(const r of [profile[0],profile.at(-1)]){
  if(tag==='v2Fin'&&r===profile[0])continue;
  const c=clamp(cutoff(r.q),0,1),ring=[...ff.map(t=>point(r,t*c,true)),...ff.slice().reverse().map(t=>point(r,t*c,false))];
  // Each end is a thin strip, triangulated along its chord rather than as a concave fan.
  for(let j=1;j<ff.length;j++)emit([point(r,ff[j-1]*c,true),point(r,ff[j]*c,true),point(r,ff[j]*c,false),point(r,ff[j-1]*c,false)],color);
 }
}
function b738V2MovingPatch(surface,profile,q0,q1,start,side){
 const qs=[q0,...profile.filter(r=>r.q>q0&&r.q<q1).map(r=>r.q),q1],ff=[0,.125,.25,.375,.5,.625,.75,.875,1],mesh=[];
 const pt=(q,t,up)=>b738V2Profile(profile,q,start+(1-start)*t,up,2,side);
 for(let i=1;i<qs.length;i++)for(const up of [true,false])for(let j=1;j<ff.length;j++)mesh.push({vertices:[pt(qs[i-1],ff[j-1],up),pt(qs[i],ff[j-1],up),pt(qs[i],ff[j],up),pt(qs[i-1],ff[j],up)],color:up?'#c5d0d1':'#a7b3b8',layer:3,material:3,smooth:true});
 for(let i=1;i<qs.length;i++)for(const t of [0,1])mesh.push({vertices:[pt(qs[i-1],t,true),pt(qs[i],t,true),pt(qs[i],t,false),pt(qs[i-1],t,false)],color:'#a7b3b8',layer:3,material:3,smooth:true});
 for(const q of [q0,q1])for(let j=1;j<ff.length;j++)mesh.push({vertices:[pt(q,ff[j-1],true),pt(q,ff[j],true),pt(q,ff[j],false),pt(q,ff[j-1],false)],color:'#a7b3b8',layer:3,material:3,smooth:true});surface.mesh=mesh;
}
function b738V2RefitWingSurface(surface,profile){const vv=surface.mesh.flatMap(p=>p.vertices),q0=Math.min(...vv.map(v=>Math.abs(v[2]))),q1=Math.max(...vv.map(v=>Math.abs(v[2])));b738V2MovingPatch(surface,profile,q0,q1,.75,surface.side)}
function b738V2SplitProfile(profile,qs){
 const out=profile.slice();for(const q of qs){if(q<=profile[0].q||q>=profile.at(-1).q||out.some(r=>Math.abs(r.q-q)<1e-7))continue;const i=profile.findIndex(r=>r.q>=q),A=profile[i-1],B=profile[i],t=(q-A.q)/(B.q-A.q),row={q,le:A.le*(1-t)+B.le*t,te:A.te*(1-t)+B.te*t};for(const key of ['upper','lower'])row[key]=A[key].map((v,j)=>v*(1-t)+B[key][j]*t);out.push(row)}return out.sort((a,b)=>a.q-b.q)
}
function b738V2Winglet(f,side){
 const profile=B738_V2_WINGS.winglet,ff=B738_V2_WINGS.fractions;
 const point=(r,c,up)=>b738V2Profile(profile,r.q,c,up,1,side);
 const main=B738_V2_WINGS.wing,last=main.at(-1),first=profile[0];
 for(const up of [true,false])for(let j=1;j<ff.length;j++){
  const a=b738V2Profile(main,last.q,ff[j-1],up,2,side),b=b738V2Profile(main,last.q,ff[j],up,2,side),c=point(first,ff[j],!up),d=point(first,ff[j-1],!up);
  face([a,b,c,d],'#cad4d5',3,3,{smooth:true,airframePart:'v2WingletRoot'});
 }
 // A section loft retains the real curved lateral position and thickness instead of an almost-flat blade.
 for(let i=1;i<profile.length;i++)for(const up of [true,false])for(let j=1;j<ff.length;j++){
  const A=profile[i-1],B=profile[i],h=((A.q+B.q)/2-profile[0].q)/(profile.at(-1).q-profile[0].q),color=h<.50?'#283878':h<.72?'#9798bd':'#f5f6f3';
  face([point(A,ff[j-1],up),point(B,ff[j-1],up),point(B,ff[j],up),point(A,ff[j],up)],color,3,3,{smooth:true,airframePart:'v2Winglet'});
 }
 for(const r of [profile[0],profile.at(-1)])for(let j=1;j<ff.length;j++)face([point(r,ff[j-1],true),point(r,ff[j],true),point(r,ff[j],false),point(r,ff[j-1],false)],r===profile[0]?'#283878':'#f5f6f3',3,3,{smooth:true,airframePart:'v2Winglet'});
}
function b738V2Tail(f,vStations,shell){
 const full=b738V2SplitProfile(B738_V2_WINGS.fin,B738_V2_WINGS.rudder.map(r=>r.q)),rudder=B738_V2_WINGS.rudder,minY=full[0].q,spanY=full.at(-1).q-minY,maxX=Math.max(...full.map(r=>r.le)),minX=Math.min(...full.map(r=>r.te),...rudder.map(r=>r.te)),spanX=maxX-minX;
 const uv=v=>[(maxX-v[0])/spanX,(v[1]-minY)/spanY*.5],texture={key:f.livery+'|b738|v2',uv};
 const interp=(rows,q,key)=>{let i=rows.findIndex(r=>r.q>=q);if(i<0)i=rows.length-1;i=Math.max(1,i);const A=rows[i-1],B=rows[i],t=clamp((q-A.q)/(B.q-A.q),0,1);return A[key]*(1-t)+B[key]*t};
 // The lowest measured fin slices include the adjoining fuselage and horizontal
 // tail. Reconstruct only that buried attachment from the clean fin section;
 // lofting the contaminated slices makes wide, jagged lavender fins on the skin.
 const measuredFixed=B738_V2_WINGS.fixedFin,joinIndex=measuredFixed.findIndex(r=>r.q>=.884),join=measuredFixed[joinIndex],after=measuredFixed[joinIndex+1],base=measuredFixed[0].q,depth=join.q-base,rootLE=-.95,endSlope=(after.le-join.le)/(after.q-join.q),thickness=Math.max(...join.upper.map(Math.abs),...join.lower.map(Math.abs));
 const fixed=measuredFixed.map(r=>{
  if(r.q>=join.q)return r;
  const t=clamp((r.q-base)/depth,0,1),le=(2*t*t*t-3*t*t+1)*rootLE+(-2*t*t*t+3*t*t)*join.le+(t*t*t-t*t)*depth*endSlope;
  const te=r.q>=rudder[0].q?interp(rudder,r.q,'le'):rudder[0].le-.7*(rudder[0].q-r.q),scale=(.045*(1-t)+thickness*t)/thickness;
  return {...r,le,te,upper:join.upper.map(z=>z*scale),lower:join.lower.map(z=>z*scale)};
 });
 const cutoff=q=>q<rudder[0].q||q>rudder.at(-1).q?1:clamp((interp(full,q,'le')-interp(rudder,q,'le'))/(interp(full,q,'le')-interp(full,q,'te')),0,1);
 cutoff.continuous=true;cutoff.start=rudder[0].q;cutoff.end=rudder.at(-1).q;
 // Trim the hidden fin root against the same fuselage shell rather than stacking two skins.
 const clearance=p=>{if(p[1]>.94)return 1;const u=p[0]/f.length,z=Math.abs(p[2]);if(z>Math.abs(shell(u,Math.PI/2)[2]))return 1;let lo=0,hi=Math.PI/2;for(let k=0;k<22;k++){const a=(lo+hi)/2;if(Math.abs(shell(u,a)[2])<z)lo=a;else hi=a}return p[1]-shell(u,(lo+hi)/2)[1]-.002};
 texture.clip=vertices=>{const out=[];for(let i=0;i<vertices.length;i++){const A=vertices[i],B=vertices[(i+1)%vertices.length],da=clearance(A),db=clearance(B);if(da>=0)out.push(A);if((da>=0)!==(db>=0)){let lo=0,hi=1;for(let k=0;k<20;k++){const t=(lo+hi)/2,p=A.map((v,j)=>v+(B[j]-v)*t);if((clearance(p)>=0)===(da>=0))lo=t;else hi=t}const t=(lo+hi)/2;out.push(A.map((v,j)=>v+(B[j]-v)*t-(j===1?.006:0)))}}return out};
 b738V2Panel(fixed,1,1,f.color,'v2Fin',()=>1,texture);
 // Below the rudder the cropped fixed-fin section has a finite thickness.
 // Close its aft edge; otherwise the two side skins appear as hanging spikes.
 const rootRows=b738V2SplitProfile(fixed,[rudder[0].q]).filter(r=>r.q<=rudder[0].q+1e-8);
 for(let i=1;i<rootRows.length;i++){
  const A=rootRows[i-1],B=rootRows[i],point=(r,upper)=>b738V2Profile(fixed,r.q,1,upper,1,1);
  const vertices=texture.clip([point(A,true),point(B,true),point(B,false),point(A,false)]);
  if(vertices.length>=3)face(vertices,f.color,3,3,{smooth:true,airframePart:'v2FinRootClosure',texKey:texture.key,uvs:vertices.map(uv)});
 }
 delete texture.clip;
 f.tailArtwork={spanX,spanY,edges:full.map(r=>({v:(r.q-minY)/spanY,le:(maxX-r.le)/spanX,te:(maxX-r.te)/spanX}))};
 // Keep the original rudder animation pivot, axis and angle logic; only fit its neutral shape.
 delete texture.fit;
 buildRudderSurface(f,vStations,'b738');const moving=f.surfaces.at(-1),previous=target;target=[];
 for(const side of [1])b738V2Panel(rudder,1,side,f.color,'v2Rudder',()=>1,texture);
 moving.mesh=target;target=previous;
}
