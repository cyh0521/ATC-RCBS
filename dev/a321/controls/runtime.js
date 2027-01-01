function finishA321Controls(f){
 finishA321OuterCover(f);
 const fixed=[],mix=(a,b,t)=>a+(b-a)*t;
 function loft(dst,rings,part,side){
  const add=(vertices,smooth=true)=>dst.push({vertices:side>0?vertices:vertices.slice().reverse(),smooth,color:'#f5f6f3',airframePart:part,layer:3,material:3});
  for(let i=1;i<rings.length;i++)rings[i].forEach((v,j)=>{
   const k=(j+1)%rings[i].length;
   add([rings[i-1][j],v,rings[i][k],rings[i-1][k]]);
  });
  add(rings[0].slice().reverse(),false);add(rings.at(-1),false);
 }
 function hinge(s,a,b){
  const d=b.map((v,i)=>v-a[i]),n=Math.hypot(...d);
  s.hingeEnds=[a,b];s.hingeAxis=d.map(v=>v*s.side/n);
  s.pivot=a.map((v,i)=>(v+b[i])/2);
 }
 for(const s of f.surfaces){
  const side=s.side;
  if(s.type==='elevator'){
   // Aligned GLB cuts: span, nose, trailing edge, mid height, half thickness.
   const rows=[[.04,-2.324,-2.780,.689,.022],[.19,-2.410,-2.815,.701,.0195],[.25,-2.4439,-2.829,.70585,.01785],[.4,-2.5285,-2.8643,.71705,.01415],[.6,-2.6413,-2.9113,.73205,.00925],[.8,-2.7541,-2.9583,.74705,.00425],[.89,-2.8052,-2.9795,.754,.0023],[.90,-2.8134,-2.9818,.7547,.002],[.905,-2.8288,-2.983,.755,.0017],[.910,-2.8921,-2.9331,.7552,.0015]];
   const axis=z=>[-2.641-.321*z,.686+.076*z,side*z];
   hinge(s,axis(.194),axis(.886));
   const foil=([z,le,te,y,h],mode)=>{
    const [x,cy]=axis(z),w=h*.67;
    const front=[[le,y,side*z],...[.035,.12,.32,.52].map((q,i)=>[mix(le,te,q),y+h*[.5,.82,1,.9][i],side*z])];
    const upper=mode==='move'?[[x-.001,cy,side*z],[x-.0015-w*.47,cy+w*.91,side*z],[mix(x,te,.48),cy+w*.49,side*z],[te,cy-.001,side*z]]:
     mode==='full'?[...front,[mix(le,te,.74),y+h*.6,side*z],[te,y-.001,side*z]]:[...front,[x,cy+w,side*z]];
    const lower=upper.slice(1,mode==='fixed'?undefined:-1).reverse().map(([u,v,d])=>[u,2*(mode==='move'||u===x?cy:y)-v,d]);
    return upper.concat(lower);
   };
   loft(fixed,rows.slice(0,8).map(r=>foil(r,'fixed')),'a321Stab',side);
   for(const pair of [rows.slice(0,2),rows.slice(6,8)]){
    loft(fixed,pair.map(([z,l,t,y,h])=>{
     const [x,c]=axis(z);return [[x,c+h*.67,side*z],[t,c-.001,side*z],[x,c-h*.67,side*z]];
    }),'a321Stab',side);
   }
   loft(fixed,rows.slice(7).map(r=>foil(r,'full')),'a321Stab',side);
   s.mesh=[];
   loft(s.mesh,rows.slice(1,7).map(([z,...r],i)=>foil([i===0?.194:i===5?.886:z,...r],'move')),'moving',side);
  }
  if(s.type==='aileron'){
   const [a,b]=s.hingeEnds,at=z=>a.map((v,k)=>mix(v,b[k],(side*z-a[2])/(b[2]-a[2])));
   // Leave the existing outboard fairing under a stationary strip.
   const rings=[0,15,30].map(i=>s.mesh.slice(i,i+15).map(p=>p.vertices[0]));
   rings.push(s.mesh.slice(30,45).map(p=>p.vertices[1]));
   loft(fixed,rings.slice(0,2),'a321AileronEnd',side);
   hinge(s,at(1.905),at(2.439));
   s.mesh=[];
   loft(s.mesh,rings.slice(1).map((row,i)=>row.map(([x,y,z])=>{
    const span=i===0?1.905:i===2?2.439:Math.abs(z),[hx,hy]=at(span);
    return [Math.min(x,hx-.0016-.52*Math.abs(y-hy)),y,side*span];
   })),'moving',side);
  }
 }
 for(const key of ['cleanMesh','stowedExterior'])f[key]=f[key].filter(p=>!(p.airframePart==='fixed'&&p.vertices.some(v=>v[0]<-2.25))).concat(fixed);
}
