function b738Profile(profile,q,c,upper=true,axis=2,side=1){
 q=clamp(q,profile[0].q,profile.at(-1).q);let i=profile.findIndex(r=>r.q>=q);i=Math.max(1,i);const A=profile[i-1],B=profile[i],t=(q-A.q)/(B.q-A.q||1),le=A.le*(1-t)+B.le*t,te=A.te*(1-t)+B.te*t;
 const ff=B738_V2_WINGS.fractions;c=clamp(c,0,1);let j=ff.findIndex(f=>f>=c);j=Math.max(1,j);const tc=(c-ff[j-1])/(ff[j]-ff[j-1]||1),field=upper?'upper':'lower',read=r=>r[field][j-1]*(1-tc)+r[field][j]*tc,v=read(A)*(1-t)+read(B)*t,x=le+(te-le)*c;
 return axis===2?[x,v,side*q]:[x,q,side*v];
}
function b738Panel(profile,axis,side,color,tag,cutoff=()=>1,texture=null){
 const ff=B738_V2_WINGS.fractions,point=(r,c,up)=>{const p=b738Profile(profile,r.q,c,up,axis,side);return texture?.fit?texture.fit(p,r.q,c,up):p};
 function emit(vertices,col){if(texture?.clip)vertices=texture.clip(vertices);if(vertices.length<3)return;
  if(axis===1){
   const [a,b,c]=vertices,normalZ=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
   const centerZ=vertices.reduce((v,p)=>v+p[2],0)/vertices.length;
   if(normalZ*centerZ<0)vertices.reverse();
  }
  face(vertices,col,3,3,{smooth:true,airframePart:tag,...(texture?{texKey:texture.key,uvs:vertices.map(texture.uv)}:{})})}
 for(let i=1;i<profile.length;i++)for(const upper of [true,false]){
  const A=profile[i-1],B=profile[i],mid=(A.q+B.q)/2,ca=cutoff(mid,A.q),cb=cutoff(mid,B.q);
  // Close the fixed skin behind each moving section.
  if(upper&&(ca<1||cb<1||tag==='v2Fin'&&mid>=B738_V2_WINGS.rudder[0].q)){
   emit([point(A,ca,true),point(B,cb,true),point(B,cb,false),point(A,ca,false)],color);
  }
  for(let j=1;j<ff.length;j++){
   const a=ff[j-1],b=ff[j];emit([point(A,a*ca,upper),point(B,a*cb,upper),point(B,b*cb,upper),point(A,b*ca,upper)],upper?color:'#a7b3b8');
  }
 }
 for(const r of [profile[0],profile.at(-1)]){
  if(tag==='v2Fin'&&r===profile[0])continue;
  const c=clamp(cutoff(r.q),0,1);
  // Each end is a thin strip, triangulated along its chord rather than as a concave fan.
  for(let j=1;j<ff.length;j++)emit([point(r,ff[j-1]*c,true),point(r,ff[j]*c,true),point(r,ff[j]*c,false),point(r,ff[j-1]*c,false)],color);
 }
}
function b738MovingPatch(surface,profile,q0,q1,start,side){
 const qs=[q0,...profile.filter(r=>r.q>q0&&r.q<q1).map(r=>r.q),q1],ff=[0,.125,.25,.375,.5,.625,.75,.875,1],mesh=[];
 const pt=(q,t,up)=>b738Profile(profile,q,start(q)+(1-start(q))*t,up,2,side);
 for(let i=1;i<qs.length;i++)for(const up of [true,false])for(let j=1;j<ff.length;j++)mesh.push({vertices:[pt(qs[i-1],ff[j-1],up),pt(qs[i],ff[j-1],up),pt(qs[i],ff[j],up),pt(qs[i-1],ff[j],up)],color:up?'#c5d0d1':'#a7b3b8',layer:3,material:3,smooth:true});
 // A rounded leading edge stays inside the fixed panel as the surface turns.
 const lip=(q,j)=>{
  const top=pt(q,0,true),bottom=pt(q,0,false),a=j*Math.PI/6;
  const r=(top[1]-bottom[1])/2;
  return [top[0]+r*Math.sin(a),top[1]+r*(Math.cos(a)-1),top[2]];
 };
 for(let i=1;i<qs.length;i++)for(let j=0;j<6;j++){
  const a=qs[i-1],b=qs[i];
  mesh.push({vertices:[lip(a,j),lip(b,j),lip(b,j+1),lip(a,j+1)],color:'#a7b3b8',layer:3,material:3,smooth:true});
 }
 for(let i=1;i<qs.length;i++)mesh.push({vertices:[pt(qs[i-1],1,true),pt(qs[i],1,true),pt(qs[i],1,false),pt(qs[i-1],1,false)],color:'#a7b3b8',layer:3,material:3,smooth:true});
 for(const q of [q0,q1])for(let j=1;j<ff.length;j++)mesh.push({vertices:[pt(q,ff[j-1],true),pt(q,ff[j],true),pt(q,ff[j],false),pt(q,ff[j-1],false)],color:'#a7b3b8',layer:3,material:3,smooth:true});surface.mesh=mesh;
}
function b738SplitProfile(profile,qs){
 const out=profile.slice();for(const q of qs){if(q<=profile[0].q||q>=profile.at(-1).q||out.some(r=>Math.abs(r.q-q)<1e-7))continue;const i=profile.findIndex(r=>r.q>=q),A=profile[i-1],B=profile[i],t=(q-A.q)/(B.q-A.q),row={q,le:A.le*(1-t)+B.le*t,te:A.te*(1-t)+B.te*t};for(const key of ['upper','lower'])row[key]=A[key].map((v,j)=>v*(1-t)+B[key][j]*t);out.push(row)}return out.sort((a,b)=>a.q-b.q)
}
function b738Winglet(f,side){
 const profile=B738_V2_WINGS.winglet,ff=B738_V2_WINGS.fractions;
 const point=(r,c,up)=>b738Profile(profile,r.q,c,up,1,side);
 const main=B738_V2_WINGS.wing,last=main.at(-1),first=profile[0];
 for(const up of [true,false])for(let j=1;j<ff.length;j++){
  const a=b738Profile(main,last.q,ff[j-1],up,2,side),b=b738Profile(main,last.q,ff[j],up,2,side),c=point(first,ff[j],!up),d=point(first,ff[j-1],!up);
  face([a,b,c,d],'#cad4d5',3,3,{smooth:true,airframePart:'v2WingletRoot'});
 }
 // A section loft retains the real curved lateral position and thickness instead of an almost-flat blade.
 for(let i=1;i<profile.length;i++)for(const up of [true,false])for(let j=1;j<ff.length;j++){
  const A=profile[i-1],B=profile[i],h=((A.q+B.q)/2-profile[0].q)/(profile.at(-1).q-profile[0].q),color=h<.50?'#283878':h<.72?'#9798bd':'#f5f6f3';
  face([point(A,ff[j-1],up),point(B,ff[j-1],up),point(B,ff[j],up),point(A,ff[j],up)],color,3,3,{smooth:true,airframePart:'v2Winglet'});
 }
 for(const r of [profile[0],profile.at(-1)])for(let j=1;j<ff.length;j++)face([point(r,ff[j-1],true),point(r,ff[j],true),point(r,ff[j],false),point(r,ff[j-1],false)],r===profile[0]?'#283878':'#f5f6f3',3,3,{smooth:true,airframePart:'v2Winglet'});
}
function b738Tail(f,shell){
 const rows=B738_V2_WINGS.rudder;
 // Root fillet and tip cap are not hinge bearings.
 const lo=rows[1],hi=rows.at(-4);
 const hingeX=q=>lo.le+(hi.le-lo.le)*(q-lo.q)/(hi.q-lo.q);

 const full=b738SplitProfile(B738_V2_WINGS.fin,B738_V2_WINGS.rudder.map(r=>r.q)),rudder=rows.map(r=>({...r,le:hingeX(r.q)})),minY=full[0].q,spanY=full.at(-1).q-minY,maxX=Math.max(...full.map(r=>r.le)),minX=Math.min(...full.map(r=>r.te),...rudder.map(r=>r.te)),spanX=maxX-minX;
 const uv=v=>[(maxX-v[0])/spanX,(v[1]-minY)/spanY*.5],texture={key:f.livery+'|b738|v2',uv};
 const interp=(rows,q,key)=>{let i=rows.findIndex(r=>r.q>=q);if(i<0)i=rows.length-1;i=Math.max(1,i);const A=rows[i-1],B=rows[i],t=clamp((q-A.q)/(B.q-A.q),0,1);return A[key]*(1-t)+B[key]*t};
 // The lowest measured fin slices include the adjoining fuselage and horizontal
 // tail. Reconstruct only that buried attachment from the clean fin section;
 // lofting the contaminated slices makes wide, jagged lavender fins on the skin.
 const measuredFixed=B738_V2_WINGS.fixedFin,joinIndex=measuredFixed.findIndex(r=>r.q>=.884),join=measuredFixed[joinIndex],after=measuredFixed[joinIndex+1],base=measuredFixed[0].q,depth=join.q-base,rootLE=-.95,endSlope=(after.le-join.le)/(after.q-join.q),thickness=Math.max(...join.upper.map(Math.abs),...join.lower.map(Math.abs));
 const fixed=measuredFixed.map(r=>{
  if(r.q>=join.q)return r.q<=rudder.at(-1).q?{...r,te:hingeX(r.q)}:r;
  const t=clamp((r.q-base)/depth,0,1),le=(2*t*t*t-3*t*t+1)*rootLE+(-2*t*t*t+3*t*t)*join.le+(t*t*t-t*t)*depth*endSlope;
  const te=r.q>=rudder[0].q?interp(rudder,r.q,'le'):rudder[0].le-.7*(rudder[0].q-r.q),scale=(.045*(1-t)+thickness*t)/thickness;
  return {...r,le,te,upper:join.upper.map(z=>z*scale),lower:join.lower.map(z=>z*scale)};
 });
 // Trim the hidden fin root against the same fuselage shell rather than stacking two skins.
 const clearance=p=>{if(p[1]>.94)return 1;const u=p[0]/f.length,z=Math.abs(p[2]);if(z>Math.abs(shell(u,Math.PI/2)[2]))return 1;let lo=0,hi=Math.PI/2;for(let k=0;k<22;k++){const a=(lo+hi)/2;if(Math.abs(shell(u,a)[2])<z)lo=a;else hi=a}return p[1]-shell(u,(lo+hi)/2)[1]-.002};
 texture.clip=vertices=>{const out=[];for(let i=0;i<vertices.length;i++){const A=vertices[i],B=vertices[(i+1)%vertices.length],da=clearance(A),db=clearance(B);if(da>=0)out.push(A);if((da>=0)!==(db>=0)){let lo=0,hi=1;for(let k=0;k<20;k++){const t=(lo+hi)/2,p=A.map((v,j)=>v+(B[j]-v)*t);if((clearance(p)>=0)===(da>=0))lo=t;else hi=t}const t=(lo+hi)/2;out.push(A.map((v,j)=>v+(B[j]-v)*t-(j===1?.006:0)))}}return out};
 b738Panel(fixed,1,1,f.color,'v2Fin',()=>1,texture);
 // Below the rudder the cropped fixed-fin section has a finite thickness.
 // Close its aft edge; otherwise the two side skins appear as hanging spikes.
 const rootRows=b738SplitProfile(fixed,[rudder[0].q]).filter(r=>r.q<=rudder[0].q+1e-8);
 for(let i=1;i<rootRows.length;i++){
  const A=rootRows[i-1],B=rootRows[i],point=(r,upper)=>b738Profile(fixed,r.q,1,upper,1,1);
  const vertices=texture.clip([point(A,true),point(B,true),point(B,false),point(A,false)]);
  if(vertices.length>=3)face(vertices,f.color,3,3,{smooth:true,airframePart:'v2FinRootClosure',texKey:texture.key,uvs:vertices.map(uv)});
 }
 delete texture.clip;
 f.tailArtwork={spanX,spanY,edges:full.map(r=>({v:(r.q-minY)/spanY,le:(maxX-r.le)/spanX,te:(maxX-r.te)/spanX}))};
 const moving=hingedSurface(f,'rudder',0,[lo.le,lo.q,0],[hi.le,hi.q,0]);
 const previous=target;target=moving.mesh;
 b738Panel(rudder,1,1,f.color,'v2Rudder',()=>1,texture);
 target=previous;
}

// A positive spanwise rotation lowers both trailing edges. The renderer
// applies the opposite signs for the two ailerons.
function hingedSurface(f,type,side,a,b){
 const delta=b.map((v,i)=>v-a[i]),length=Math.hypot(...delta);
 const surface={type,side,axis:side?'z':'y',pivot:a.map((v,i)=>(v+b[i])/2),
  hingeEnds:[a,b],hingeAxis:delta.map(v=>v*(side||1)/length),mesh:[]};
 if(type==='flap')surface.fowlerTravel=[-.074,-.022,0];
 f.surfaces.push(surface);
 return surface;
}
function controlPanel(f,profile,side,parts,color,tag){
 const row=q=>profile.find(r=>Math.abs(q-r.q)<1e-7);
 for(const p of parts){
  const {type,a,b,c}=p;
  const hinge=q=>{
   const sample=up=>b738Profile(profile,q,c,up,2,side);
   const top=sample(true),bottom=sample(false);
   return top.map((x,k)=>(x+bottom[k])/2);
  };
  const A=hinge(a),B=hinge(b);
  // Cut both meshes on the same straight hinge, including the wing kink.
  p.cut=(q,r=row(q))=>{
   const x=A[0]+(B[0]-A[0])*(q-a)/(b-a);
   return clamp((x-r.le)/(r.te-r.le),0,1);
  };
  b738MovingPatch(hingedSurface(f,type,side,A,B),profile,a,b,p.cut,side);
 }
 if(tag==='v2Wing')return b738WingSkin(f,profile,side,parts,color);
 b738Panel(profile,2,side,color,tag,(mid,q=mid)=>{
  const part=parts.find(p=>mid>=p.a&&mid<=p.b);
  return part?part.cut(q):1;
 });
}

function b738WingSkin(f,profile,side,parts,color){
 const devices=[],ff=B738_V2_WINGS.fractions;
 function panels(type,edges,c){
  for(let i=1;i<edges.length;i++){
   const gap=type==='slat'?0:.001,a=edges[i-1]+gap,b=edges[i]-gap;
   const hinge=q=>{
    const p=b738Profile(profile,q,c,type!=='krueger',2,side);
    if(type==='krueger'){
     const u=b738Profile(profile,.334,c,false,2,side),v=b738Profile(profile,.486,c,false,2,side);
     p[0]=u[0]+(v[0]-u[0])*(q-.334)/.152+.0015;
     p[1]=u[1]+(v[1]-u[1])*(q-.334)/.152-.001;
    }
    return p;
   };
   const s=hingedSurface(f,type,side,hinge(a),hinge(b));
   s.smooth=true;
   if(type==='slat')s.chord=b738Profile(profile,(a+b)/2,0)[0]-b738Profile(profile,(a+b)/2,1,true,2,side)[0];
   if(type==='slat'||type==='krueger'){
    s.trackJoints=[.22,.78].map(t=>{
     const q=a+(b-a)*t,sl=type==='slat';
     const ring=m=>[-1,1,1,-1].map((k,j)=>{
      const u=q+.003*k,h=j<2?-1:1;
      const p=b738Profile(profile,u,sl?c:c+.009+h*.003,false,2,side);
      if(sl){
       p[0]+=m?.0007:.00008;
       p[1]+=(b738Profile(profile,u,c,true)[1]-p[1])*.48+h*.0017;
      }else p[1]+=m?.00115:.00186;
      return p;
     });
     return {fixed:ring(false),moving:ring(true)};
    });
   }
   if(type==='krueger'){
    // Rounded bullnose folded into the aft half of the lower-skin recess.
    const end=q=>{
     const p=b738Profile(profile,q,.14645,false,2,side);
     p[0]+=.0016;p[1]+=.0008;
     return p;
    };
    const A=end(a+.003),B=end(b-.006),unit=v=>v.map(x=>x/Math.hypot(...v));
    const axis=unit(B.map((x,i)=>(x-A[i])*side));
    const [x,y,z]=axis,[u,,w]=unit([z,0,-x]);
    const section=[[0,0],[.002,.005],[.003,.011],[.004,.014],[.005,.015],[.0065,.0154],[.008,.015],[.009,.014],[.0094,.012],[.008,.009],[.004,.003],[.001,0]];
    const ring=p=>section.map(([a,b])=>[p[0]+u*a+y*w*b,p[1]+(z*u-x*w)*b,p[2]+w*a-y*u*b]);
    const l=ring(A),r=ring(B),mesh=[];
    const strip=vertices=>mesh.push({vertices,color:'#aab7ba',material:3,layer:3});
    for(let j=0;j<l.length;j++){
     const k=(j+1)%l.length;
     strip([l[j],r[j],r[k],l[k]]);
    }
    strip(l);strip(r.reverse());
    // Continuous knuckle along the panel edge, sharing the folding axis.
    const edge=q=>{
     const p=b738Profile(profile,q,.14645,false,2,side);
     p[0]+=.0007;p[1]+=.0003;return p;
    };
    const E=edge(a+.0006),F=edge(b-.0006);
    const cap=vertices=>s.mesh.push({vertices,color:'#aab7ba',layer:3,material:3});
    cap([E,F,B,A]);
    const C=A.slice(),D=B.slice();C[1]-=.0009;D[1]-=.0009;
    cap([A,B,D,C]);cap([C,D,F,E]);
    s.bullnose={mesh,axis,pivot:A};
   }
   devices.push({a,b,c,s});
  }
 }
 panels('krueger',[.334,.410,.486],.03806);
 panels('slat',[.82,1.176,1.58,1.994,2.362],.08427);
 panels('groundSpoiler',[.377,.59],.59755);
 panels('flightSpoiler',[.59,.883],.59755);
 panels('flightSpoiler',[.959,1.146,1.332,1.519],.59755);
 panels('groundSpoiler',[1.519,1.694],.59755);
 const rows=b738SplitProfile(profile,devices.flatMap(d=>[d.a,d.b]));
 for(let i=1;i<rows.length;i++){
  const A=rows[i-1],B=rows[i],mid=(A.q+B.q)/2;
  const part=parts.find(p=>mid>=p.a&&mid<=p.b);
  const cut=r=>part?part.cut(r.q,r):1;
  const ca=cut(A),cb=cut(B);
  const pt=(r,c,u)=>b738Profile(rows,r.q,c,u,2,side);
  const fixed=(v,col=color)=>face(v,col,3,3,{smooth:true,airframePart:'v2Wing'});
  const active=devices.filter(d=>mid>d.a&&mid<d.b);
  const slat=active.find(d=>d.s.type==='slat');
  const wall=(r,c,d)=>[pt(r,c,true),pt(r,d,true),pt(r,d,false),pt(r,c,false)];
  const add=(s,v,col)=>s.mesh.push({vertices:v.map(([x,y,z])=>{
   if(s.type==='slat'||s.type==='krueger'){
    const [a,b]=s.hingeEnds;
    z+=Math.abs(z-a[2])<1e-7?side*.0004:Math.abs(z-b[2])<1e-7?-side*.0004:0;
    if(s.type==='slat'){
     const u=Math.abs(a[2]),v=Math.abs(b[2]),t=(Math.abs(z)-u)/(v-u);
     const dz=(1-t)*(u===.82?.007:.001)-t*(v===2.362?.008:.001);
     z+=side*dz;x+=.0007-.54*dz;y+=.1*dz;
    }
    else {
     const q=Math.abs(z),le=b738Profile(rows,q,0)[0],te=b738Profile(rows,q,1)[0];
     x=clamp(x,le+(te-le)*.14645+.0007,le+(te-le)*.03806-.0007);
     y-=.00045;
    }
   }
   return [x,y,z];
  }),color:col,material:3,layer:3,smooth:true});
  if(slat){
   const cap=[pt(A,slat.c,true),pt(B,slat.c,true),pt(B,slat.c,false),pt(A,slat.c,false)];
   fixed(cap,'#9ba9ae');add(slat.s,cap,'#849497');
  }
  if(part)fixed([pt(A,ca,true),pt(B,cb,true),pt(B,cb,false),pt(A,ca,false)]);
  for(let j=1;j<ff.length&&ff[j-1]<Math.max(ca,cb);j++){
   const l=ff[j-1],h=ff[j];
   for(const up of [true,false]){
    const v=[pt(A,Math.min(l,ca),up),pt(B,Math.min(l,cb),up),pt(B,Math.min(h,cb),up),pt(A,Math.min(h,ca),up)];
    const col=up?color:'#a7b3b8';
    if(slat&&h<=slat.c){
     add(slat.s,v,up?'#bcc9cb':col);
     for(const r of [A,B])if(r.q===slat.a||r.q===slat.b){
      if(up)add(slat.s,wall(r,l,h),'#879699');
      else if(r.q===.82||r.q===2.362)fixed(wall(r,l,h),'#879699');
     }
     continue;
    }
    const panel=active.find(d=>d!==slat&&l>=d.c&&(up?d.s.type!=='krueger':d.s.type==='krueger'&&h<=.14645));
    if(!panel){fixed(v,col);continue}
    const inner=t=>v.map(([x,y,z])=>[x,y+(up?-t:t),z]);
    if(!up&&h>.08427){
     const floor=inner(.021);
     fixed(floor,'#65757a');
     for(const k of [0,1,2,3])if([l===.08427,B.q===panel.b,h===.14645,A.q===panel.a][k]){
      const n=(k+1)%4,e=inner(.0036);
      fixed([e[k],e[n],floor[n],floor[k]],'#79898e');
     }
    }else fixed(inner(.002),'#879699');
    const back=inner(.0016);
    add(panel.s,v,'#c2ced0');add(panel.s,back,'#879699');
    for(const k of [0,1,2,3]){
     if([l===panel.c,B.q===panel.b,up?h>=Math.max(ca,cb):h===.14645,A.q===panel.a][k]){
      const n=(k+1)%4;
      add(panel.s,[v[k],v[n],back[n],back[k]],'#78898d');
     }
    }
   }
  }
 }
}
