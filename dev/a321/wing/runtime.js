const A321WingSections=__WING__;
// Upper envelope constrained by aligned GLB cuts, sampled at the cosine foil nodes.
const a321Shoulder=[
 [.360339,.466,.482,.495,.503,.508,.510,.509,.506,.502,.497,.493,.491,.490],
 [.5,.483,.495,.504,.510,.513,.515,.514,.511,.507,.502,.498,.494,.491],
 [.8,.494,.506,.516,.523,.527,.530,.531,.529,.526,.523,.519,.515,.512],
 [1,.499,.510,.523,.531,.536,.540,.541,.540,.538,.535,.530,.526,.525]
];
function a321OuterWing(ws,q,cy,side,base){
 const p=a321WingBase(ws,q,cy,side,base),z=ws.z;
 if(z<.36||z>1||q<=0||q>=.75||cy<=.08*Math.sin(Math.PI*q))return p;
 const j=Math.round(Math.acos(1-2*q)*20/Math.PI);
 const i=Math.max(1,a321Shoulder.findIndex(r=>r[0]>=z));
 const lo=a321Shoulder[i-1],hi=a321Shoulder[i];
 const t=clamp((z-lo[0])/(hi[0]-lo[0]),0,1);
 const h=lo[j]+t*(hi[j]-lo[j]);
 // Fade into the original hinge section; do not move its vertices.
 const u=clamp((.75-q)/.105,0,1);
 return [p[0],p[1]+(h-p[1])*u*u*(3-2*u),p[2]];
}
function a321WingBase(ws,q,cy,side,base){
 const z=ws.z;
 if(z<=.8)return a321V2RootPoint(ws,q,cy,side,base);
 if(q>=.75||z>=2.57)return base;
 const rows=A321WingSections,k=Math.max(1,rows.findIndex(r=>r.z>=z));
 const j=Math.round(Math.acos(1-2*q)*20/Math.PI),upper=cy>=.08*Math.sin(Math.PI*q)?1:0;
 const a=rows[k-1],b=rows[k],t=clamp((z-a.z)/(b.z-a.z),0,1);
 const y=a.profile[j][upper]*(1-t)+b.profile[j][upper]*t;
 const smooth=v=>v*v*(3-2*v);
 const w=smooth(clamp((z-.8)/.2,0,1))*smooth(clamp((.75-q)/.22,0,1))*smooth(clamp((2.57-z)/.12,0,1));
 return [base[0],base[1]+w*(y-base[1]),base[2]];
}
function finishA321Wing(f){
 // Horizontal fence cuts: height, aft edge, leading edge, half thickness.
 const cuts=[[.5549,-.6743,-.6552,.00035],[.59,-.6745,-.5602,.0028],
 [.6064,-.6747,-.5157,.0042],[.616,-.675,-.515,.0048],
 [.6234,-.686,-.5155,.004],[.63,-.7009,-.5388,.0026],
 [.65,-.7228,-.6093,.0018],[.67,-.716,-.6798,.00065],[.6778,-.7162,-.705,.00035]];
 const panels=[];
 for(const side of [-1,1]){
  const rings=cuts.map(([y,a,b,h])=>[[a,-h],[b,-h],[b,h],[a,h]].map(([x,d])=>[x,y,side*(2.5695+d)]));
  const add=vertices=>panels.push({vertices:side>0?vertices:vertices.slice().reverse(),color:'#f5f6f3',material:3,layer:3,airframePart:'a321WingFence'});
  add(rings[0]);
  for(let i=1;i<rings.length;i++)for(let j=0;j<4;j++){
   const k=(j+1)%4;
   add([rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k]]);
  }
  add(rings.at(-1).slice().reverse());
 }
 const replace=ps=>ps.filter(p=>p.airframePart||p.material===6||!p.vertices.every(v=>Math.abs(v[2])>2.57)).concat(panels);
 f.cleanMesh=replace(f.cleanMesh);
 f.stowedExterior=replace(f.stowedExterior);
 seatA321TipLights(f);
}

// Replace only the two legacy raised wingtip light cards, before the combined mesh is assembled.
function seatA321TipLights(f){
 const lenses=[];
 for(const side of [-1,1]){
  const rim=(scale,z)=>Array.from({length:12},(_,i)=>{
   const t=i*Math.PI/6;
   return [-.474+.014*scale*Math.cos(t),.617+.007*scale*Math.sin(t),side*z];
  });
  const base=rim(1,2.569),edge=rim(.85,2.572);
  const face=(vertices,color)=>lenses.push({vertices,color,layer:3,material:6,airframePart:'a321NavLens'});
  for(let i=0;i<12;i++){
   const j=(i+1)%12;
   face([base[i],base[j],edge[j],edge[i]],'#273139');
   face([edge[i],edge[j],[-.474,.617,side*2.577]],side<0?'#ef5350':'#4ce08a');
  }
 }
 for(const k of ['cleanMesh','stowedExterior']){
  f[k]=f[k].filter(p=>!(p.material===6&&p.vertices.every(v=>Math.abs(v[2])>=2.569))).concat(lenses);
 }
}
