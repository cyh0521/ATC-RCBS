function finishA321Clearance(f){
 finishA321Bays(f);
 for(const g of f.gears){
  if(g.kind!=='main')continue;
  // The outboard hinge intersected the wheel sweep. Both skin panels now
  // travel as one rigid leaf about the existing inboard hinge.
  const inner=g.doors.reduce((a,b)=>Math.abs(a.pivot[2])<Math.abs(b.pivot[2])?a:b);
  for(const door of g.doors){
   door.axis=inner.axis.slice();
   door.pivot=inner.pivot.slice();
   door.hingeEnds=inner.hingeEnds.map(v=>v.slice());
   door.angle=g.side*100*Math.PI/180;
  }
 }
}
