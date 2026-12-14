// White inspection finish. Keep geometry, glazing, lights and mechanical materials.
function applyA321V2White(f){
 const internal=new Set((f.rotors||[]).flatMap(r=>r.mesh)),seen=new Set(),meshes=[f.mesh,f.cleanMesh,f.stowedExterior,...(f.surfaces||[]).map(s=>s.mesh),...(f.rotors||[]).map(r=>r.mesh)];
 for(const g of f.gears||[]){meshes.push(g.mesh,g.closedSkin,g.stowedLegCover);for(const d of g.doors||[])meshes.push(d.mesh);}
 for(const ps of meshes)for(const p of ps||[]){if(seen.has(p)||internal.has(p))continue;seen.add(p);const part=p.airframePart||'';
  if(p.texKey){
   // Use physical height around the end doors instead of varying fuselage radius.
   if(p.uvs)p.uvs=p.uvs.map(([u,v],i)=>{
    const [x,y,z]=p.vertices[i],front=x>0,d=Math.abs(x-(front?2.342:-1.906));
    // Keep the nose centreline away from adjoining atlas rows at lower mip levels.
    if(part==='a321V2NoseSkin'&&x>2.48){
     const base=p.uvs.reduce((sum,uv)=>sum+uv[1],0)/p.uvs.length>.75?.75:.5;
     const inset=.012*Math.min(1,(x-2.48)/.14);
     return [u,Math.max(base+inset,Math.min(base+.25-inset,v))];
    }
    const base=z>0?.5:.75,px=(v-base)*1024;
    if(d>.22||Math.abs(z)<.12||px<20||px>246)return [u,v];
    const w=Math.min(1,(.22-d)/.09,(px-20)/28,(246-px)/25);
    const target=front?98.76+(y-.501)*114.1/.276:61.45+(y-.488)*139.9/.276;
    return [u,v+w*(target-px)/1024];
   });
   if(part==='a321V2NoseSkin')p.satinCabin=true;
   p.texKey='white|a321';p.color='#f5f6f3';continue;}
  if(/CockpitSeal|CockpitGlass|Intake|Fan|RetainedExhaust|NacelleRear/.test(part)||part==='beacon'||p.material===6)continue;
  if(p.gearPart){if(/door|closedSkin|stowedLegCover|baySeal/i.test(p.gearPart))p.color='#f5f6f3';continue;}
  if(p.material===3||/^a321V2(Nose|CockpitFrame|Nacelle)/.test(part)||['#00843d','#159950','#e85a1b'].includes(p.color))p.color='#f5f6f3';
 }
 finishWhiteSurfaces(f);

}

// Keep glass reflections planar and avoid weighting short curved strips
// less than adjoining long panels. Never weld vertices or change pivots.
function finishWhiteSurfaces(f){
 const groups=new Map(),panes=new Map();
 const sub=(a,b)=>a.map((x,i)=>x-b[i]);
 const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
 const add=(a,b)=>a.map((x,i)=>x+b[i]);
 const unit=a=>{const len=Math.hypot(...a)||1;return a.map(x=>x/len);};
 for(const p of new Set([...f.cleanMesh,...f.stowedExterior])){
  const part=p.airframePart,v=p.vertices;
  if(part==='a321V2CockpitGlass'){
   const key=p.color+Math.sign(v[0][2]);
   if(!panes.has(key))panes.set(key,{faces:[],sum:[0,0,0]});
   const pane=panes.get(key);
   for(let i=2;i<v.length;i++)pane.sum=add(pane.sum,cross(sub(v[i-1],v[0]),sub(v[i],v[0])));
   pane.faces.push(p);
   continue;
  }
  if(!['a321Fin','a321Stab','a321V2NacelleOuter','a321V2IntakeLip'].includes(part))continue;
  if(p.color==='#f5f6f3'&&!p.texKey)p.finish='enamel';
  if(!p.smooth||v.length!==4)continue;
  const key=part.includes('V2')?'cowl':part;
  if(!groups.has(key))groups.set(key,new Map());
  const points=groups.get(key),n=unit(cross(sub(v[2],v[0]),sub(v[3],v[1])));
  p.normalHints=[];
  v.forEach((q,i)=>{
   const id=q.map(x=>x.toFixed(6)).join();
   if(!points.has(id))points.set(id,[]);
   points.get(id).push({p,i,n});
  });
 }
 for(const {faces,sum} of panes.values()){
  const hint=unit(sum).concat(1);
  for(const p of faces){p.color='#101820';p.material=6;p.smooth=false;p.normalHintsOriented=false;p.normalHints=p.vertices.map(()=>hint);}
 }
 for(const points of groups.values())for(const faces of points.values()){
  for(const {p,i,n} of faces){
   let sum=[0,0,0];
   for(const {n:m} of faces)if(n[0]*m[0]+n[1]*m[1]+n[2]*m[2]>.4)sum=add(sum,m);
   p.normalHints[i]=unit(sum).concat(1);
  }
 }
 for(const s of f.surfaces)if(s.type==='rudder'||s.type==='elevator')
  for(const p of s.mesh)if(p.color==='#f5f6f3'&&!p.texKey)p.finish='enamel';
}
