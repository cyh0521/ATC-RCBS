function finishA321Belly(f){
 finishA321Flaps(f);
 const skin=landingGearVerticalRay(f.stowedExterior.filter(p=>p.airframePart==='a321V2BodySkin'));
 for(const g of f.gears){
  if(!g.side)continue;
  g.downCoverLift=.15;
  for(const door of g.doors){
   const base=new Map(),key=([x,,z])=>x+','+z;
   for(const p of door.mesh)if(p.gearPart==='door')for(const v of p.vertices)base.set(key(v),v[1]);
   for(const p of door.mesh){
    p.downVertices=p.vertices.map(v=>{
     const [x,y,z]=v,h=base.get(key(v)),hit=skin(x,z);
     if(!hit||h===undefined)throw Error('A321 belly panel outside reference skin');
     const weight=Math.min(1,Math.abs(z-door.pivot[2])/.018);
     return [x,y+weight*(hit[0]-h),z];
    });
    if(p.gearPart==='door')p.smooth=true;
   }
  }
 }
 // The outer edges now meet the shell directly. Keep only the inner hinge seals.
 f.cleanMesh=f.cleanMesh.filter(p=>p.gearPart!=='baySeal'||Math.abs(p.vertices[0][2])<.25);
}
