// Development-generated section controls; no GLB mesh is loaded at runtime.
const A321V2NoseControls=__NOSE_CONTROLS__;
const A321V2NoseRows=A321V2NoseControls.sections.concat({x:3.09,cy:A321V2NoseControls.tip.y,coeff:A321V2NoseControls.sections[0].coeff.map((_,i)=>i?0:A321V2NoseControls.tip.radius)});
// Hand-faired longitudinal profiles: x, radius/sqrt(distance to tip),
// centre height and three low-order terms for the windshield shoulder.
const noseProfile=[
 [2.52,.379,.540,.031,.009,.002],
 [2.60,.387,.532,.030,.009,.003],
 [2.69,.394,.524,.023,.010,.006],
 [2.76,.397,.518,.013,.007,.005],
 [2.82,.396,.513,0,0,.002],
 [2.88,.389,.508,-.012,-.006,-.002],
 [2.94,.402,.502,-.014,-.006,-.002],
 [3.00,.414,.497,-.011,-.004,-.001],
 [3.05,.424,.491,-.005,-.002,0],
 [3.09,.43,A321V2NoseControls.tip.y,0,0,0]
];
// Natural cubic spline. Factor out the vertical tangent at the nose tip.
const noseCurvature=noseProfile.map(r=>r.map(()=>0));
for(let j=1;j<=5;j++){
 const r=noseProfile,d=noseCurvature,u=[];
 for(let i=1;i<r.length-1;i++){
  const a=r[i][0]-r[i-1][0],b=r[i+1][0]-r[i][0];
  const p=2*(a+b)-a*(u[i-1]||0);
  u[i]=b/p;
  d[i][j]=(6*((r[i+1][j]-r[i][j])/b-(r[i][j]-r[i-1][j])/a)-a*d[i-1][j])/p;
 }
 for(let i=r.length-2;i>0;i--)d[i][j]-=u[i]*d[i+1][j];
}
function a321V2NoseSection(x){
 if(x<2.76)return originalNoseSection(x);
 const r=noseProfile,d=noseCurvature,i=r.findLastIndex(row=>row[0]<Math.min(x,3.09));
 const h=r[i+1][0]-r[i][0],b=(Math.min(x,3.09)-r[i][0])/h,a=1-b;
 const sample=j=>a*r[i][j]+b*r[i+1][j]+h*h/6*((a*a*a-a)*d[i][j]+(b*b*b-b)*d[i+1][j]);
 const s={cy:sample(2),coeff:[Math.sqrt(Math.max(0,3.09-x))*sample(1),sample(3),sample(4),sample(5)]};
 if(x>=2.93)return s;
 const old=originalNoseSection(x),t=(x-2.76)/.17,w=t*t*(3-2*t);
 return {cy:old.cy+w*(s.cy-old.cy),coeff:old.coeff.map((v,j)=>v+w*((s.coeff[j]||0)-v))};
}
// Bridge the two noisy door stations with the same monotone Hermite
// tangents used on the adjacent sections. Keep the original mesh stations.
const fairDoorRows=A321V2NoseRows.filter(row=>row.x<=2.24||row.x>=2.36);
function originalNoseSection(x){
 const rows=fairDoorRows;
 let k=rows.findIndex(s=>s.x>=x);if(k===0)return rows[0];
 if(k<0)return rows.at(-1);
 const a=rows[k-1],b=rows[k],h=b.x-a.x,t=(x-a.x)/h;
 function slope(i,j){if(i===0)return (rows[1].coeff[j]-rows[0].coeff[j])/(rows[1].x-rows[0].x);if(i===rows.length-1)return (rows[i].coeff[j]-rows[i-1].coeff[j])/(rows[i].x-rows[i-1].x);const h0=rows[i].x-rows[i-1].x,h1=rows[i+1].x-rows[i].x,d0=(rows[i].coeff[j]-rows[i-1].coeff[j])/h0,d1=(rows[i+1].coeff[j]-rows[i].coeff[j])/h1;if(d0*d1<=0)return 0;const w0=2*h1+h0,w1=h1+2*h0;return (w0+w1)/(w0/d0+w1/d1);}
 return {cy:a.cy*(1-t)+b.cy*t,coeff:a.coeff.map((v,j)=>(2*t*t*t-3*t*t+1)*v+(t*t*t-2*t*t+t)*h*slope(k-1,j)+(-2*t*t*t+3*t*t)*b.coeff[j]+(t*t*t-t*t)*h*slope(k,j))};
}
function a321V2NoseShell(u,angle,offset,base){
 const x=u*6.18,c=A321V2NoseControls;if(x<=c.start)return base;
 const s=a321V2NoseSection(x),r=Math.max(c.tip.radius,s.coeff.reduce((v,k,j)=>v+k*Math.cos(j*angle),0))+offset,t=Math.min(1,(x-c.start)/(c.blendEnd-c.start)),smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},protectX=smooth((x-2.12)/.08)*(1-smooth((x-2.65)/.10)),protectAngle=1-smooth((Math.cos(angle)+.6)/.45),w=t*t*(3-2*t)*(1-protectX*protectAngle),p=[x,s.cy+r*Math.cos(angle),Math.abs(Math.sin(angle))<1e-12?0:r*Math.sin(angle)];
 if(w===0)return base;
 return p.map((v,j)=>base[j]*(1-w)+v*w);
}
// Cache by shell and station. Evaluate on the continuous surface so a
// clipped wheel bay cannot bias the average toward its remaining edges.
const noseLightCache=new WeakMap();
function a321V2NoseNormal(u,a,shell){
 const x=u*6.18;
 if(x<=2.12||x>=3.08999)return rawA321NoseNormal(u,a,shell);
 if(!noseLightCache.has(shell))noseLightCache.set(shell,new Map());
 const cache=noseLightCache.get(shell),key=x+':'+a;
 if(cache.has(key))return cache.get(key);
 const t=Math.min(1,(x-2.12)/.14),fade=t*t*(3-2*t);
 const dx=Math.min(.064,(3.09-x)*.45)/6.18;
 const sum=[0,0,0];
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const n=rawA321NoseNormal(u+i*dx,a+j*.21,shell);
  const weight=fade*(i?1:2)*(j?1:2)/16+(i||j?0:1-fade);
  for(let k=0;k<3;k++)sum[k]+=weight*n[k];
 }
 if(Math.abs(Math.sin(a))<1e-9)sum[2]=0;
 const len=Math.hypot(...sum),hint=sum.map(v=>v/len).concat(1);
 cache.set(key,hint);
 return hint;
}
function rawA321NoseNormal(u,a,shell){
 const x=u*6.18;
 if(x<2.48){
  // Widen the tangent sample only along the cylindrical cabin.
  const cabin=Math.max(0,Math.min(1,(x+1.05)*3,(2.4-x)*3));
  return a321SectionNormal(u,a,shell,.0008+.009*cabin,.12);
 }
 if(x>=3.08999)return [-1,0,0,1];
 const t=Math.min(1,(x-2.48)/.18),w=t*t*(3-2*t);
 const du=Math.min(.0008+.003*w,(.5-u)*.36);
 return a321SectionNormal(u,a,shell,du,.12+.06*w);
}
function a321SectionNormal(u,a,shell,du,da){const lo=Math.min(u-du,.5-du),hi=Math.min(u+du,.5),p=shell(lo,a),q=shell(hi,a),r=shell(u,a-da),s=shell(u,a+da),v=q.map((x,k)=>x-p[k]),w=s.map((x,k)=>x-r[k]),n=[v[1]*w[2]-v[2]*w[1],v[2]*w[0]-v[0]*w[2],v[0]*w[1]-v[1]*w[0]],length=Math.hypot(...n)||1;return n.map(x=>x/length).concat(1);}
function buildA321V2NoseCap(shell,f){
 const n=64,ring=Array.from({length:n},(_,j)=>shell(.5,j*Math.PI*2/n)),tip=[3.09,A321V2NoseControls.tip.y,0];
 for(let j=0;j<n;j++)face([ring[j],tip,ring[(j+1)%n]],'#f4f5f0',3,3,{texKey:f.livery+'|a321',smooth:true,airframePart:'a321V2NoseCap',normalHintsOriented:true,normalHints:[[-1,0,0,1],[-1,0,0,1],[-1,0,0,1]],uvs:[[.99,.625],[1,.625],[.99,.625]]});
}
function buildA321V2Cockpit(f,side,shell){
 const cache=new Map(),hints=new WeakMap(),grid=new Map(),cell=.02;
 for(const poly of target.filter(p=>p.texKey===f.livery+'|a321'&&p.vertices.some(v=>v[0]>2.1)))for(let j=1;j<poly.vertices.length-1;j++){const ids=[0,j,j+1],v=ids.map(i=>poly.vertices[i]),ys=v.map(v=>v[1]),zs=v.map(v=>v[2]),row={v,hints:ids.map(i=>poly.normalHints?.[i])};for(let y=Math.floor((Math.min(...ys)-1e-8)/cell);y<=Math.floor((Math.max(...ys)+1e-8)/cell);y++)for(let z=Math.floor((Math.min(...zs)-1e-8)/cell);z<=Math.floor((Math.max(...zs)+1e-8)/cell);z++){const key=y+','+z;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(row);}}
 function point(y,z,lift){const key=[y,z,lift].map(v=>v.toFixed(9)).join(',');if(cache.has(key))return cache.get(key);const zz=side*z;let x=-Infinity,hint;
  for(const {v:[a,b,c],hints:ns} of grid.get(Math.floor(y/cell)+','+Math.floor(zz/cell))||[]){const d=(b[2]-c[2])*(a[1]-c[1])+(c[1]-b[1])*(a[2]-c[2]);if(Math.abs(d)<1e-14)continue;const u=((b[2]-c[2])*(y-c[1])+(c[1]-b[1])*(zz-c[2]))/d,v=((c[2]-a[2])*(y-c[1])+(a[1]-c[1])*(zz-c[2]))/d,w=1-u-v;if(u<-1e-8||v<-1e-8||w<-1e-8)continue;const xx=u*a[0]+v*b[0]+w*c[0];if(xx>x){x=xx;if(ns.every(Boolean)){const n=[0,1,2].map(k=>ns[0][k]*u+ns[1][k]*v+ns[2][k]*w),length=Math.hypot(...n)||1;hint=n.map(v=>v/length).concat(1);}else hint=null;}}
  if(!Number.isFinite(x))throw Error('Cockpit control outside generated nose skin');const p=[x+lift,y,zz];cache.set(key,p);if(hint)hints.set(p,hint);return p;
 }
 const mix=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t);
 const startPane=side>0?0:3;
 for(const [index,controls] of A321V2NoseControls.panes.slice(startPane,startPane+3).entries()){
  // Project side-window corners onto the skin along the local lateral direction.
  const project=([z,y,x])=>{
   if(index===0)return [z,y];
   let lo=z-.008,hi=z+.008;
   for(let k=0;k<10;k++){
    const mid=(lo+hi)/2;
    if(point(y,mid,.0009)[0]>x)lo=mid;else hi=mid;
   }
   return [(lo+hi)/2,y];
  };
  const outline=controls.map(project);
  const center=outline[0].map((_,k)=>outline.reduce((s,p)=>s+p[k]/outline.length,0));
  const edge=[];
  for(let i=0;i<outline.length;i++){
   const p=outline[i],q=outline[(i+1)%outline.length],prev=outline[(i+outline.length-1)%outline.length];
   const trim=(a,b)=>mix(a,b,Math.min(.13,.00145/Math.hypot(a[0]-b[0],a[1]-b[1])));
   const start=trim(p,q),end=trim(q,p);
   edge.push(mix(mix(trim(p,prev),p,.5),mix(p,start,.5),.5));
   // Subdivide in side elevation so the pillars follow straight measured edges.
   for(let j=0;j<=6;j++){
    const yz=mix(start,end,j/6);
    if(index===0||Math.max(p[0],q[0])<.16){edge.push(yz);continue;}
    const t=Math.hypot(yz[0]-p[0],yz[1]-p[1])/Math.hypot(q[0]-p[0],q[1]-p[1]);
    const x=controls[i][2]+(controls[(i+1)%controls.length][2]-controls[i][2])*t;
    edge.push(project([...yz,x]));
   }
  }
  const ring=(t,h)=>edge.map(p=>{const [z,y]=mix(p,center,t);return point(y,z,h);});
  function band(a,b,color,part){
   for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length;
    const vertices=b?[a[i],a[j],b[j],b[i]]:[a[i],a[j],point(center[1],center[0],.0009)];
    if(side<0)vertices.reverse();
    const ns=vertices.map(p=>hints.get(p));
    face(vertices,color,3,3,{smooth:true,airframePart:part,...(part.endsWith('Frame')===false?{depthBias:true}:{}),...(ns.every(Boolean)?{normalHints:ns,normalHintsOriented:true}:{})});
   }
  }
  const inset=[.006,.003,.001][index],glass=ring(inset,.0009);
  const rim=ring(inset-.022,.00165);
  band(ring(inset-.043,.00035),rim,'#f5f6f3','a321V2CockpitFrame');
  band(rim,glass,'#35434b','a321V2CockpitSeal');
  let outer=glass;
  for(let i=1;i<=6;i++){
   const inner=i===6?null:ring(inset+(1-inset)*i/6,.0009);
   band(outer,inner,['#101a23','#15232e','#1b2b37'][index],'a321V2CockpitGlass');
   outer=inner;
  }
 }
}
