function finishA321Rudder(f){
 finishA321Clearance(f);
 const s=f.surfaces.find(p=>p.type==='rudder');
 const hinge=y=>[a321FinSeam(y),y,0];
 const ends=[hinge(.854),hinge(1.666)];
 const delta=ends[1].map((x,i)=>x-ends[0][i]);
 s.hingeEnds=ends;s.hingeAxis=delta.map(x=>x/Math.hypot(...delta));
 s.pivot=ends[0].map((x,i)=>(x+ends[1][i])/2);
 const panel=vertices=>({vertices,layer:3,material:3,color:'#f5f6f3',airframePart:'a321Rudder'});
 // The fixed fin ends on the sloped hinge plane. Relieve the shoulders
 // so the swept nose clears this plane at both deflection limits.
 function ring(y,te,moving){
  const x=a321FinSeam(y),w=Math.min(.034,.026875-.023812*(y-1))*(y>1.65?1-(y-1.65)*26:1);
  // Clearance behind the inclined hinge plane at +/-0.42 radians.
  const nose=moving?.00065:0;
  const half=[[x-nose,y,0],[x-nose-(moving?.24*w:0),y,.46*w],
   [x-nose-(moving?.52*w:0),y,.99*w]];
  const start=half[2][0];
  for(const [t,h] of [[.32,.82],[.70,.52],[.955,.0051/w],[.99,.004/w],[1,.0019/w]]){
   half.push([start+(te-start)*t,y,Math.min(h*w,.99*w)]);
  }
  return half.concat(half.slice(1).reverse().map(([x,y,z])=>[x,y,-z]));
 }
 function loft(rows,moving){
  const rings=rows.map(([y,x])=>ring(y,x,moving)),out=[],count=rings[0].length;
  for(let i=1;i<rings.length;i++)for(let j=0;j<count;j++){
   const k=(j+1)%count;
   out.push({...panel([rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k]]),smooth:true});
  }
  for(const r of [rings[0],rings.at(-1).slice().reverse()]){
   const center=r.reduce((p,v)=>v.map((x,i)=>p[i]+x/count),[0,0,0]);
   r.forEach((v,i)=>out.push(panel([center,v,r[(i+1)%count]])));
  }
  return out;
 }
 // Section aft extrema measured in aligned A321 GLB coordinates.
 s.mesh=loft([[.854,-2.7100],[1.15,-2.78666],[1.55,-2.89026],[1.65,-2.91616],[1.66,-2.914],[1.666,-2.895]],true);
 const fillet=loft([[.785,-2.692],[.846,-2.708]],false);
 for(const key of ['cleanMesh','stowedExterior'])f[key].push(...fillet);
}
