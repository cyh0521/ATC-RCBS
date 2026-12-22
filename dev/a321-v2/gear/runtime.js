function finishA321Gear(f){
 finishA321Underwing(f);
 for(const g of f.gears){
  const main=g.kind==='main', w=g.wheels[0], r=w.radius;
  const axle=w.centre.map((v,k)=>(v+g.wheels[1].centre[k])/2);
  const at=(t,x=0,z=0)=>axle.map((v,k)=>v+(g.pivot[k]-v)*t+[x,0,z][k]);
  const mesh=g.mesh.filter(p=>p.gearPart==='legDoor');
  const tube=(a,b,d,c='#abbac1')=>mesh.push(...landingGearTube(a,b,d,c));
  const pin=(a,width,d)=>tube([a[0],a[1],a[2]-width],[a[0],a[1],a[2]+width],d,'#74858d');
  const D=main?.015:.011;
  pin(axle,(g.wheels[1].centre[2]-w.centre[2])/2,r*.195);
  tube(axle,at(.34),D*.69,'#e4efef');
  tube(at(.31),g.pivot,D);
  for(const t of [.32,.42,.86,.96])tube(at(t-.018),at(t+.018),D*1.19,'#84959b');
  const joint=at(.26,main?.043:-.036);
  pin(joint,D*.92,D*.39);
  for(const s of [-1,1]){
   const k=at(.26,main?.043:-.036,s*D*.58);
   tube(at(.095,0,s*D*.45),k,D*.26);
   tube(k,at(.42,0,s*D*.58),D*.29,'#87999f');
  }
  const line=[at(.03,0,D*.84),at(.31,-D*.75,D),at(.85,-D*.75,D)];
  tube(line[0],line[1],.0016,'#43535c');tube(line[1],line[2],.0016,'#43535c');
  for(const {centre:[x,y,z],halfWidth:h} of g.wheels){
   const ring=(rad,d)=>Array.from({length:32},(_,i)=>[x+r*rad*Math.cos(i*Math.PI/16),y+r*rad*Math.sin(i*Math.PI/16),z+d*h]);
   const band=(a,b,color,gearPart='tire')=>{
    for(let i=0;i<32;i++){
     const j=(i+1)%32;
     mesh.push({vertices:b?[a[i],a[j],b[j],b[i]]:[a[i],a[j],[x,y,a[i][2]]],color,gearPart,layer:3,material:gearPart==='hub'?2:3,smooth:gearPart==='tire'});
    }
   };
   const tread=[[-1,.51],[-.98,.79],[-.76,.95],[-.44,1],[.44,1],[.76,.95],[.98,.79],[1,.51]].map(([d,q])=>ring(q,d));
   for(let i=1;i<tread.length;i++)band(tread[i-1],tread[i],i===4?'#22292e':'#30363c');
   for(const s of [-1,1]){
    const face=(q,d)=>{const a=ring(q,d*s);return s<0?a.reverse():a;};
    const lip=face(.43,1),well=face(.38,.72),cap=face(.16,.98);
    band(face(.51,1),lip,'#cad4d8','hub');
    band(lip,well,'#657681','hub');
    band(well,cap,'#94a4ae','hub');
    band(cap,null,'#d3dce0','hub');
   }
  }
  g.mesh=mesh;
 }
}
