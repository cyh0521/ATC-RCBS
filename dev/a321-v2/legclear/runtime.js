// Keep the axle and retraction axis. Rake the top of the strut forward
// into the fixed wing, including the cross tube and its upper cover mount.
function clearA321MainLegs(f){
 const mains=f.gears.filter(g=>g.side);
 // Route the narrow service line on the outboard face of both struts.
 const lines=side=>mains.find(g=>g.side===side).mesh.filter(p=>p.color==='#43535c');
 const right=lines(1);
 lines(-1).forEach((p,i)=>{
  p.vertices=right[i].vertices.map(([x,y,z])=>[x,y,-z]).reverse();
 });
 for(const g of mains){
  const move=([x,y,z])=>[x+.143*Math.max(0,(y-.145)/(g.pivot[1]-.145)),y,z];
  for(const p of g.mesh){
   if(p.gearPart==='tire'||p.gearPart==='hub')continue;
   p.vertices=p.vertices.map(move);
   // The seated guard is interpolated in folded-leg coordinates. Its
   // outboard end must stay ahead of the flap even with the gear parked.
   if(p.seat)p.seat=p.seat.map(([x,y,z])=>{
    const t=Math.min(1,Math.max(0,(y+.28)/.085));
    return [x+.045+.133*t,y,z];
   });
  }
  const [inner,outer]=g.braces;
  inner.fixed=[.044,.452,g.side*.409];
  outer.fixed=[.078,.457,g.side*.721];
  inner.fold=[.036,-.018,-g.side*.025];
  outer.fold=[.021,-.012,g.side*.017];
  for(const b of g.braces)b.moving=move(b.moving);
 }
}


