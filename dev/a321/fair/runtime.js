// Fair interior strips only. Keep all open edges, non-quad junctions and
// shared seams fixed. Work from the original coordinates on each pass.
function fairA321Skin(f){
 const parts=new Set(['a321V2NacelleOuter','fixed','a321Fillet']);
 const meshes=[...new Set([...f.cleanMesh,...f.stowedExterior])];
 const key=q=>q.map(x=>Math.round(x*1e7)).join(',');
 const points=new Map(),locked=new Set();
 for(const s of f.surfaces)for(const p of s.mesh)for(const q of p.vertices)locked.add(key(q));
 for(const p of meshes){
  const part=p.airframePart,v=p.vertices;
  if((part==='fixed'||part==='a321Fillet')&&!p.texKey&&p.color==='#f5f6f3')p.finish='enamel';
  if(!parts.has(part)||!p.smooth||v.length!==4){
   for(const q of v)locked.add(key(q));
   continue;
  }
  const ids=v.map(key);
  ids.forEach((id,i)=>{
   if(!points.has(id))points.set(id,{part,q:v[i],links:new Set(),refs:[]});
   const a=points.get(id);
   if(a.part!==part)locked.add(id);
   a.refs.push([p,i]);
   a.links.add(ids[(i+1)%4]);a.links.add(ids[(i+3)%4]);
  });
 }
 const clamp=(x,t)=>Math.max(-t,Math.min(t,x));
 for(const [id,a] of points){
  if(locked.has(id)||a.links.size!==4)continue;
  const [x,y,z]=a.q,wing=a.part==='fixed',root=a.part==='a321Fillet';
  if(wing&&Math.abs(z)<.48||root&&(y<.47||Math.abs(z)<.295))continue;
  const axis=wing?2:0;
  const neighbors=Array.from(a.links,k=>points.get(k)).sort((b,c)=>b.q[axis]-c.q[axis]);
  const l=neighbors[0],r=neighbors[3],u=a.q[axis]-l.q[axis],v=r.q[axis]-a.q[axis];
  if(Math.min(u,v)<.003||Math.max(u,v)>4*Math.min(u,v))continue;
  if(root&&Math.max(...neighbors.slice(1,3).map(b=>Math.abs(b.q[0]-x)))>.45*Math.min(u,v))continue;
  const mid=(b,c)=>(b*v+c*u)/(u+v);
  const limit=wing ? .0019 : root ? .0012 : .00085;
  const q=a.q.map((t,i)=>i===1||(!wing&&!root&&i===2)?t+clamp(.38*(mid(l.q[i],r.q[i])-t),limit):t);
  const hint=b=>b.refs[0][0].normalHints?.[b.refs[0][1]];
  const n=hint(a),left=hint(l),right=hint(r);
  let normal;
  if(n&&left&&right){
   const d=n.slice(0,3).map((t,i)=>.52*t+.48*mid(left[i],right[i]));
   const len=Math.hypot(...d);
   if(len>.94)normal=d.map(t=>t/len).concat(n[3]);
  }
  a.update={q,normal};
 }
 for(const a of points.values())if(a.update)for(const [p,i] of a.refs){
  p.vertices[i]=a.update.q;
  if(a.update.normal&&p.normalHints)p.normalHints[i]=a.update.normal;
 }

 // Match the fixed upper skin to the inboard flap at its neutral stop.
 // Apply the same ordinate to all copies of a station, including end caps.
 for(const p of meshes)if(p.airframePart==='fixed'){
  p.vertices=p.vertices.map(q=>{
   const [x,y,z]=q,s=Math.abs(z);
   if(y<.48||x<.025||x>.12)return q;
   if(Math.abs(s-.360339)<1e-7)return [x,x>.07 ? .4940 : .4960,z];
   if(Math.abs(s-.5)<1e-7)return [x,.4993-.007*(x+.006),z];
   return q;
  });
 }

 // Share the tangent along the rounded front rim across material batches.
 const rim=new Map();
 for(const p of meshes)if(p.airframePart==='a321Fillet')
  p.vertices.forEach((q,i)=>{
   if(q[0]>.55&&Math.abs(Math.abs(q[2])-.360339)<1e-7)
    rim.set(key(q),p.normalHints[i]);
  });
 for(const p of meshes)if(p.airframePart==='fixed'&&p.smooth&&p.vertices.some(q=>rim.has(key(q))))
  p.normalHints=p.vertices.map((q,i)=>rim.get(key(q))||p.normalHints?.[i]||null);
}
