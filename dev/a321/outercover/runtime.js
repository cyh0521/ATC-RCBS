function finishA321OuterCover(f){
 finishA321Belly(f);
 const skin=landingGearVerticalRay(f.stowedExterior.concat(f.surfaces.filter(s=>s.type==='flap').flatMap(s=>s.mesh)));
 for(const g of f.gears.filter(g=>g.side)){
  const cx=g.pivot[0],side=g.side;
  for(const p of g.mesh.filter(p=>['legDoor','guardLiner','guardEdge'].includes(p.gearPart))){
   // Broader shoulder and chamfered lower corners, clear of the outer tire.
   p.vertices=p.vertices.map(([x,y,z])=>{
    const t=(y-.146)/(g.pivot[1]-.146);
    return [cx+(x-cx)*(1.48-.14*t),y,z];
   });
   // Only the cover seats after the leg reaches its original stop. Targets
   // are in the folded leg's local coordinates, with a thin shell allowance.
   p.seat=p.vertices.map(([x,y,z])=>{
    const t=(y-.146)/(g.pivot[1]-.146),span=.28+.28*t;
    // Keep the whole panel below the curved channel, including its
    // lateral edges and the short transition from body to wing.
    const heights=[-.055,0,.055].map(dx=>skin(cx+dx,side*span)?.[0]??.42);
    const underside=Math.min(...heights,span<.32?.326:.42);
    const inner=side*z<.731113+.012*t-.001;
    const floor=underside-(inner?.006:.009);
    return [x-cx,span-g.pivot[2]*side,side*(g.pivot[1]-floor)];
   });
  }
 }
}
