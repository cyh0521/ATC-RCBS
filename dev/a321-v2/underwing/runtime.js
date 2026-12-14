function finishA321Underwing(f){
 finishA321Tail(f);
 const tracks=__TRACKS__;
 const panels=[];
 const skin=landingGearVerticalRay(f.cleanMesh.filter(p=>p.airframePart==='fixed'));
 function loft(side,rows,part,n,power){
  const add=(vertices,smooth=true)=>panels.push({vertices:side>0?vertices:vertices.slice().reverse(),airframePart:part,smooth,material:3,color:'#f5f6f3',layer:3});
  const shape=u=>Math.sign(u)*Math.pow(Math.abs(u),power);
  const rings=rows.map(([x,lo,hi,z,w])=>Array.from({length:n},(_,j)=>{
   const t=2*Math.PI*j/n;
   return [x,(hi+lo)/2+(hi-lo)*shape(Math.cos(t))/2,side*(z+w*shape(Math.sin(t)))];
  }));
  add(rings[0].slice().reverse(),false);
  for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){
   const k=(j+1)%n;
   add([rings[i-1][j],rings[i-1][k],rings[i][k],rings[i][j]]);
  }
  add(rings.at(-1),false);
 }
 for(const side of [-1,1]){
  // Blend the measured belly of each track into the existing fixed wing.
  for(const rows of tracks)loft(side,rows.map(([x,lo,hi,z,w])=>{
   const hit=skin(x,side*z);
   return [x,lo,hit?Math.min(hit[1]-.001,Math.max(hi,hit[0]+.004)):hi,z,w];
  }),'a321Track',12,.8);
  const pylon=[[-.17,.455,.462,.002],[-.12,.429,.471,.005],[-.05,.395,.47,.01],[.05,.353,.472,.016],[.14,.34,.473,.019],[.24,.35,.478,.021],[.32,.385,.481,.022],[.38,.398,.48,.024],[.43,.406,.471,.025],[.5,.432,.473,.026],[.6,.445,.479,.025],[.69,.446,.474,.019],[.755,.444,.464,.012],[.785,.44,.449,.003]];
  loft(side,pylon.map(([x,lo,hi,w])=>[x,lo,hi,.91698,w]),'a321Pylon',16,.64);
 }
 const replace=ps=>{
  const keep=ps.filter(p=>!(!p.airframePart&&!p.gearPart&&p.material===3&&['#9aa8a8','#9dabac'].includes(p.color)&&p.vertices.every(([x,y,z])=>x>-.98&&x<.8&&Math.abs(z)>.5)));
  if(ps.length-keep.length!==196)throw Error('Unexpected A321 underwing layout '+(ps.length-keep.length));
  return keep.concat(panels);
 };
 f.cleanMesh=replace(f.cleanMesh);f.stowedExterior=replace(f.stowedExterior);
}

