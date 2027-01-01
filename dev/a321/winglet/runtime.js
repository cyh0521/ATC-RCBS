// A320 tip rise and cant, faired to the A321's existing end section.
function a321Winglet(f){
 const full=a321V2(f),out=[],white='#f5f6f3';
 const emit=(vertices,color,smooth=true,material=3)=>out.push({vertices,color,material,layer:3,smooth,airframePart:'a321Winglet'});
 for(const side of [-1,1]){
  const points=new Map();
  for(const p of f.cleanMesh)if(p.airframePart==='fixed')for(const v of p.vertices)
   if(Math.abs(v[2]*side-2.57)<1e-6)points.set(v.join(),v);
  const ring=[...points.values()].sort((a,b)=>Math.atan2(a[1]-.617,a[0]+.55)-Math.atan2(b[1]-.617,b[0]+.55));
  const rows=[[0,0,0,0],[.002,.019,.004,.26],[.008,.036,.012,.52],[.018,.051,.023,.77],[.032,.063,.036,.98],[.05,.072,.05,1.2],[.068,.078,.064,1.32],[.08,.081,.073,1.4],[.12,.087,.104,1.43],[.18,.094,.151,1.45],[.25,.102,.206,1.46],[.32,.109,.261,1.47],[.342,.111,.279,1.47],[.35,.112,.289,1.47],[.354,.1124,.3,1.47]];
  let last=ring;
  for(const [h,z,sweep,angle] of rows.slice(1)){
   const chord=.217-.32*h-.018*(1-Math.exp(-h*16))-Math.max(0,h-.342)*.95;
   const row=ring.map(([x,y])=>{
    const t=(-.458-x)/.217,dy=(y-.616)*chord/.217;
    return [-.458-sweep-t*chord,.616+h+dy*Math.cos(angle),side*(2.57+z-dy*Math.sin(angle))];
   });
   for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length,front=(ring[i][0]+ring[j][0])/2>-.488;
    const color=f.livery==='white'||front||h<=.032?white:h<=.068?'#0b6042':h<=.08?'#f26722':'#009448';
    const face=[last[i],last[j],row[j],row[i]];
    emit(side>0?face:face.reverse(),color);
   }
   last=row;
  }
  const center=last.reduce((a,v)=>a.map((n,i)=>n+v[i]/last.length),[0,0,0]);
  last.forEach((v,i)=>emit([center,v,last[(i+1)%last.length]],f.livery==='white'?white:'#009448',false));
  // Seat the lens on the swept leading edge of the bend.
  const lens=Array.from({length:12},(_,i)=>{
   const t=i*Math.PI/6;
   return [-.459+.006*Math.cos(t),.618+.006*Math.cos(t)+.002*Math.sin(t),side*(2.58+.012*Math.sin(t))];
  });
  lens.forEach((v,i)=>emit([v,lens[(i+1)%12],[-.451,.619,side*2.582]],side<0?'#ef5350':'#4ce08a',false,6));
 }
 const replace=ps=>ps.filter(p=>!['a321WingFence','a321NavLens'].includes(p.airframePart)).concat(out);
 f.cleanMesh=replace(f.cleanMesh);
 f.stowedExterior=replace(f.stowedExterior);
 return replace(full);
}
