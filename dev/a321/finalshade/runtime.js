
// Relax shading across the belly and fairing without moving the skin.
function smoothA321Belly(f){
 const points=new Map(),clamp=t=>Math.max(0,Math.min(1,t));
 const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);};
 const mix=(a,b,t)=>unit(a.map((v,i)=>v+(b[i]-v)*t));
 for(const p of new Set([...f.cleanMesh,...f.stowedExterior])){
  if(!['a321V2BodySkin','a321Fillet'].includes(p.airframePart)||!p.normalHintsOriented)continue;
  if(!p.vertices.some(([x,y])=>x> -1.05&&x<1.9&&y<.63))continue;
  const row=p.vertices.map((v,i)=>{
   const key=v.map(x=>Math.round(x*1e7)).join();
   if(!points.has(key)){
    const [x,y,z]=v;
    const w=clamp((x+1.05)/.37)*clamp((1.9-x)/.28)*clamp((.63-y)/.105)*clamp((.360339-Math.abs(z))/.029);
    points.set(key,{w,n:unit(p.normalHints[i].slice(0,3)),refs:[],edges:new Set()});
   }
   const a=points.get(key);a.refs.push([p,i]);return a;
  });
  row.forEach((a,i)=>{const b=row[(i+1)%row.length];a.edges.add(b);b.edges.add(a);});
 }
 for(let pass=0;pass<4;pass++){
  for(const a of points.values())if(a.w){
   const sum=[0,0,0];
   for(const b of a.edges)for(let j=0;j<3;j++)sum[j]+=b.n[j];
   a.next=mix(a.n,unit(sum),.48*a.w);
  }
  for(const a of points.values())if(a.next)a.n=a.next;
 }
 for(const a of points.values())if(a.w){
  const hint=a.n.concat(1);
  for(const [p,i] of a.refs)p.normalHints[i]=hint;
 }
}
