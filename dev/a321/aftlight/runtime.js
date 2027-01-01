// Smooth final shell positions after the tail reshaping pass. Keep the
// exhaust, doors, root fillet and the already finished nose independent.
function smoothA321AftSkin(f){
 const points=new Map(),panels=new Set([...f.cleanMesh,...f.stowedExterior]);
 const key=v=>v.map(x=>Math.round(x*1e7)).join(',');
 const unit=v=>{const length=Math.hypot(...v);return v.map(x=>x/length);};
 const mix=(a,b,w)=>unit(a.map((x,i)=>x+w*(b[i]-x)));
 for(const p of panels){
  if(!p.texKey||!p.smooth||p.vertices.length!==4||
     (p.airframePart&&p.airframePart!=='a321V2BodySkin')||p.vertices[0][0]>=1.9)continue;
  const row=p.vertices.map(v=>{
   const id=key(v);
   if(!points.has(id))points.set(id,{v,refs:[],neighbors:new Set(),faces:[]});
   return points.get(id);
  });
  for(let i=0;i<4;i++){
   const a=row[i],b=row[(i+1)%4],c=row[(i+3)%4];
   a.refs.push([p,i]);a.neighbors.add(b);a.neighbors.add(c);
   const [x,y,z]=b.v.map((t,j)=>t-a.v[j]),[u,v,w]=c.v.map((t,j)=>t-a.v[j]);
   const n=[y*w-z*v,z*u-x*w,x*v-y*u];
   if(Math.hypot(...n)>1e-12)a.faces.push(unit(n));
   if(p.normalHints)a.original=p.normalHints[i].slice(0,3);
  }
 }
 for(const a of points.values()){
  const [x,y]=a.v;
  const sum=a.faces.reduce((s,n)=>s.map((v,i)=>v+n[i]),[0,0,0]);
  a.n=x>-1.05&&a.original?a.original:unit(sum);
  const fade=Math.min(1,Math.max(0,(y-.57)/.13));
  a.weight=x<=-1.05?1:Math.min(1,Math.max(0,(1.15-x)/.28),Math.max(fade,Math.min(1,(-.33-x)/.36)));
 }
 // Symmetric passes suppress station-to-station changes without weighting
 // long panels more heavily. Pin the existing lower fairing normals.
 for(let pass=0;pass<4;pass++){
  for(const a of points.values()){
   if(!a.weight)continue;
   const s=[0,0,0];
   for(const b of a.neighbors)for(let j=0;j<3;j++)s[j]+=b.n[j];
   a.next=mix(a.n,unit(s),.56*a.weight);
  }
  for(const a of points.values())if(a.next)a.n=a.next;
 }
 for(const a of points.values()){
  if(!a.weight)continue;
  const hint=a.n.concat(1);
  for(const [p,i] of a.refs){
   if(!p.normalHints)p.normalHints=[];
   p.normalHintsOriented=true;p.normalHints[i]=hint;
  }
 }
}
