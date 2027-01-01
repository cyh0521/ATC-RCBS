function finishA321Flaps(f){
 finishA321Rudder(f);
 const mix=(a,b,t)=>a+(b-a)*t;
 for(const g of f.gears.filter(g=>g.side)){
  const side=g.side,axle=g.wheels[0].centre.map((x,i)=>(x+g.wheels[1].centre[i])/2);
  // Reference the outer sidewall, including the liner thickness, on either side.
  const outer=Math.max(...g.wheels.map(w=>side*w.centre[2]+w.halfWidth));
  const bottom=.146,guardZ=t=>outer+.014+.012*t;
  const upright=([x,y,z])=>[x,y,z+side*(Math.abs(axle[2])-Math.abs(g.pivot[2]))*Math.max(0,Math.min((y-axle[1])/(g.pivot[1]-axle[1]),1))];
  for(const p of g.mesh){
   if(!p.gearPart)p.vertices=p.vertices.map(upright);
   if(['legDoor','guardLiner','guardEdge'].includes(p.gearPart))p.vertices=p.vertices.map(([x,y,z])=>{
    const t=(y-axle[1])/(g.pivot[1]-axle[1]);
    return [axle[0]+(x-axle[0])*(1.42+1.15*t),mix(bottom,g.pivot[1],t),side*guardZ(t)+(z-side*mix(.7453583728987518,.564,t))];
   });
  }
  const head=upright(g.pivot);
  g.mesh.push(...landingGearTube([head[0],.213,head[2]],[head[0],.213,side*(guardZ((.213-bottom)/(head[1]-bottom))-.002)],.006));
  g.mesh.push(...landingGearTube(g.pivot,head,.016),...landingGearTube(head,[head[0],head[1],side*(guardZ(1)-.002)],.01));
  const b=g.braces[0];b.moving=upright(b.moving);b.fixed=[-.14,.442,side*.406];b.radius=.007;
  g.braces.push({...b,fixed:[.013,.44,side*.702],moving:[head[0],.234,head[2]],fold:[-.036,0,side*.017],radius:.006});
 }
 const flaps=f.surfaces.filter(s=>s.type==='flap');
 const datum=(s,z)=>{
  const [a,b]=s.hingeEnds,t=(z-a[2])/(b[2]-a[2]);
  return [mix(a[0],b[0],t),mix(a[1],b[1],t)];
 };
 for(const s of flaps){
  const [a,b]=s.hingeEnds;
  for(const p of s.mesh)p.vertices=p.vertices.map(([x,y,z])=>{
   const [hx,hy]=datum(s,z),d=Math.max(0,hx-x);
   const end=z===a[2]?.005:z===b[2]?-(.005+.063*d):0;
   return [Math.min(x,hx-.0025-.78*Math.max(0,hy-y)),y,z+s.side*end];
  });
 }
 function split(ps,attach){
  const tracks=ps.filter(p=>p.airframePart==='a321Track'),keep=ps.filter(p=>p.airframePart!=='a321Track');
  for(let i=0;i<tracks.length;i+=98){
   const group=tracks.slice(i,i+98),z=group[0].vertices[0][2];
   const s=flaps.find(s=>s.side*z>0&&Math.abs(z)<Math.abs(s.hingeEnds[1][2]));
   if(!s){keep.push(...group);continue;}
   const rear=group.slice(0,49),front=group.slice(49),seam=Math.min(...front[0].vertices.map(v=>v[0]));
   const cut=front.slice(0,12).map(p=>p.vertices.find(v=>v[0]===seam));
   // Recess the joint under the flap skin, tapering into the fixed housing.
   const gap=.009;
   for(const poly of front)poly.vertices=poly.vertices.map(([x,y,z])=>[x,y-gap*Math.max(0,1-(x-seam)/.045),z]);
   const fixed=cut.map(([x,y,z])=>[x,y-gap,z]);
   const cap={...group[0],vertices:fixed};
   const adjust=([x,y,z])=>{
    const [hx,hy]=datum(s,z);
    return [x===seam?hx-.003-.8*Math.max(0,hy-y):x,y-gap,z];
   };
   if(attach){
    s.fowlerTravel=[-.064,-.016,0];
    s.trackJoint={fixed,moving:cut.map(adjust)};
   }
   if(attach)for(const p of [...rear,{...cap,vertices:cut.slice().reverse()}])s.mesh.push({...p,vertices:p.vertices.map(adjust)});
   keep.push(...front,cap);
  }
  return keep;
 }
 f.cleanMesh=split(f.cleanMesh,true);f.stowedExterior=split(f.stowedExterior,false);
}
