function finishA321Bays(f){
 finishA321Gear(f);
 const panel=(vertices,color,gearPart='wellTrim')=>({vertices,color,gearPart,material:3,layer:3});
 const mix=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t);
 const quad=(a,b,c,d)=>[a,b,c,d];
 for(const g of f.gears){
  for(const door of g.doors){
   // Keep the straight hinge and meeting edge. Blend the sampled wheel envelope.
   const grid=Array.from({length:13},(_,i)=>Array.from({length:9},(_,j)=>
    door.mesh[Math.min(i,11)*8+Math.min(j,7)].vertices[i===12?(j===8?2:1):(j===8?3:0)]));
   if(g.side&&Math.abs(door.pivot[2])>.25)for(const row of grid)
    for(let j=1;j<8;j++)row[j]=mix(row[0],row[8],j/8);
   const ps=[],inner=v=>[v[0],v[1]+.0035,v[2]];
   for(let i=0;i<12;i++)for(let j=0;j<8;j++){
    const face=quad(grid[i][j],grid[i+1][j],grid[i+1][j+1],grid[i][j+1]);
    ps.push(panel(face,'#f5f6f3','door'));
    const frame=i===0||i===11||j===0||j===7||i===4||i===8;
    ps.push(panel(face.map(inner).reverse(),frame?'#b9c6ca':'#82949c','leafLiner'));
    [j===0,i===11,j===7,i===0].forEach((edge,k)=>{
     if(edge){const a=face[k],b=face[(k+1)%4];ps.push(panel([b,a,inner(a),inner(b)],'#c6d0d3','leafEdge'));}
    });
   }
   door.mesh=ps;
  }
  if(!g.side)continue;
  // Chamfer the axle end and taper the moving guard within its original footprint.
  const guard=g.mesh.find(p=>p.gearPart==='legDoor'),[a,b,c,d]=guard.vertices;
  const rows=[[0,.58],[.028,.85],[.24,1],[.92,1],[1,.84]].map(([t,width])=>{
   const l=mix(a,d,t),r=mix(b,c,t);
   return [mix(l,r,(1-width)/2),mix(l,r,(1+width)/2)];
  });
  const back=v=>[v[0],v[1],v[2]-g.side*.003];
  g.mesh=g.mesh.filter(p=>p!==guard);
  for(let i=1;i<rows.length;i++){
   const [l,r]=rows[i-1],[u,v]=rows[i],face=[l,r,v,u];
   g.mesh.push(panel(face,'#f5f6f3','legDoor'),panel(face.map(back).reverse(),'#96a8ae','guardLiner'));
   [i===1,true,i===rows.length-1,true].forEach((edge,k)=>{
    if(edge){const x=face[k],y=face[(k+1)%4];g.mesh.push(panel([y,x,back(x),back(y)],'#c4ced2','guardEdge'));}
   });
  }
 }
 // Shallow ribs follow the existing lining, including the sloped lower rim.
 f.cleanMesh=f.cleanMesh.flatMap(p=>{
  if(p.gearPart!=='bay')return [p];
  const [a,b,c,d]=p.vertices,roof=a[1]===c[1],out=[p];
  const mid=mix(a,c,.5),bay=f.gears.find(g=>g.bay.outline.some(([x,z])=>Math.abs(a[0]-x)<1e-7&&Math.abs(a[2]-z)<1e-7)).bay;
  const offset=roof?[0,-.002,0]:[0,1,2].map(k=>k===1?0:Math.abs(b[k]-a[k])<1e-7?.0018*Math.sign(bay.centre[k]-mid[k]):0);
  const pt=(u,v)=>mix(mix(a,b,u),mix(d,c,u),v);
  for(const t of [.15,.38,.62,.85]){
   const q=[pt(t-.015,.05),pt(t+.015,.05),pt(t+.015,.95),pt(t-.015,.95)];
   const top=q.map(v=>v.map((x,k)=>x+offset[k]));
   out.push(panel(top,'#88999f'));
   q.forEach((v,i)=>{const j=(i+1)%4;out.push(panel([v,q[j],top[j],top[i]],'#61737d'));});
  }
  return out;
 });
}
