// Development-generated section controls; no GLB mesh is loaded at runtime.
const A321V2NoseControls=__NOSE_CONTROLS__;
const A321V2NoseRows=A321V2NoseControls.sections.concat({x:3.09,cy:A321V2NoseControls.tip.y,coeff:[A321V2NoseControls.tip.radius,0,0,0,0,0,0,0,0]});
function a321V2NoseSection(x){
 const rows=A321V2NoseRows;
 let k=rows.findIndex(s=>s.x>=x);if(k===0)return rows[0];
 if(k<0)return rows.at(-1);
 const a=rows[k-1],b=rows[k],h=b.x-a.x,t=(x-a.x)/h;
 function slope(i,j){if(i===0)return (rows[1].coeff[j]-rows[0].coeff[j])/(rows[1].x-rows[0].x);if(i===rows.length-1)return (rows[i].coeff[j]-rows[i-1].coeff[j])/(rows[i].x-rows[i-1].x);const h0=rows[i].x-rows[i-1].x,h1=rows[i+1].x-rows[i].x,d0=(rows[i].coeff[j]-rows[i-1].coeff[j])/h0,d1=(rows[i+1].coeff[j]-rows[i].coeff[j])/h1;if(d0*d1<=0)return 0;const w0=2*h1+h0,w1=h1+2*h0;return (w0+w1)/(w0/d0+w1/d1);}
 return {cy:a.cy*(1-t)+b.cy*t,coeff:a.coeff.map((v,j)=>(2*t*t*t-3*t*t+1)*v+(t*t*t-2*t*t+t)*h*slope(k-1,j)+(-2*t*t*t+3*t*t)*b.coeff[j]+(t*t*t-t*t)*h*slope(k,j))};
}
function a321V2NoseShell(u,angle,offset,base){
 const x=u*6.18,c=A321V2NoseControls;if(x<=c.start)return base;
 const s=a321V2NoseSection(x),r=Math.max(c.tip.radius,s.coeff.reduce((v,k,j)=>v+k*Math.cos(j*angle),0))+offset,t=Math.min(1,(x-c.start)/(c.blendEnd-c.start)),smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},protectX=smooth((x-2.12)/.08)*(1-smooth((x-2.65)/.10)),protectAngle=1-smooth((Math.cos(angle)+.6)/.45),w=t*t*(3-2*t)*(1-protectX*protectAngle),p=[x,s.cy+r*Math.cos(angle),r*Math.sin(angle)];
 if(w===0)return base;
 return p.map((v,j)=>base[j]*(1-w)+v*w);
}
function a321V2NoseNormal(u,a,shell){const du=.0008,da=.12,lo=Math.min(u-du,.5-du),hi=Math.min(u+du,.5),p=shell(lo,a),q=shell(hi,a),r=shell(u,a-da),s=shell(u,a+da),v=q.map((x,k)=>x-p[k]),w=s.map((x,k)=>x-r[k]),n=[v[1]*w[2]-v[2]*w[1],v[2]*w[0]-v[0]*w[2],v[0]*w[1]-v[1]*w[0]],length=Math.hypot(...n)||1;return n.map(x=>x/length).concat(1);}
function buildA321V2NoseCap(shell,f){
 const n=64,ring=Array.from({length:n},(_,j)=>shell(.5,j*Math.PI*2/n)),tip=[3.09,A321V2NoseControls.tip.y,0];
 for(let j=0;j<n;j++)face([ring[j],tip,ring[(j+1)%n]],'#f4f5f0',3,3,{texKey:f.livery+'|a321',smooth:true,airframePart:'a321V2NoseCap',uvs:[[.99,.625],[1,.625],[.99,.625]]});
}
function buildA321V2Cockpit(f,side,shell){
 const cache=new Map(),hints=new WeakMap(),grid=new Map(),cell=.02;
 for(const poly of target.filter(p=>p.texKey===f.livery+'|a321'&&p.vertices.some(v=>v[0]>2.1)))for(let j=1;j<poly.vertices.length-1;j++){const ids=[0,j,j+1],v=ids.map(i=>poly.vertices[i]),ys=v.map(v=>v[1]),zs=v.map(v=>v[2]),row={v,hints:ids.map(i=>poly.normalHints?.[i])};for(let y=Math.floor((Math.min(...ys)-1e-8)/cell);y<=Math.floor((Math.max(...ys)+1e-8)/cell);y++)for(let z=Math.floor((Math.min(...zs)-1e-8)/cell);z<=Math.floor((Math.max(...zs)+1e-8)/cell);z++){const key=y+','+z;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(row);}}
 function point(y,z,lift){const key=[y,z,lift].map(v=>v.toFixed(9)).join(',');if(cache.has(key))return cache.get(key);const zz=side*z;let x=-Infinity,hint;
  for(const {v:[a,b,c],hints:ns} of grid.get(Math.floor(y/cell)+','+Math.floor(zz/cell))||[]){const d=(b[2]-c[2])*(a[1]-c[1])+(c[1]-b[1])*(a[2]-c[2]);if(Math.abs(d)<1e-14)continue;const u=((b[2]-c[2])*(y-c[1])+(c[1]-b[1])*(zz-c[2]))/d,v=((c[2]-a[2])*(y-c[1])+(a[1]-c[1])*(zz-c[2]))/d,w=1-u-v;if(u<-1e-8||v<-1e-8||w<-1e-8)continue;const xx=u*a[0]+v*b[0]+w*c[0];if(xx>x){x=xx;if(ns.every(Boolean)){const n=[0,1,2].map(k=>ns[0][k]*u+ns[1][k]*v+ns[2][k]*w),length=Math.hypot(...n)||1;hint=n.map(v=>v/length).concat(1);}else hint=null;}}
  if(!Number.isFinite(x))throw Error('Cockpit control outside generated nose skin');const p=[x+lift,y,zz];cache.set(key,p);if(hint)hints.set(p,hint);return p;
 }
 const mid=(a,b)=>a.map((v,k)=>(v+b[k])/2);
 function triangle(a,b,c,depth,color,part,lift){if(depth){const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);triangle(a,ab,ca,depth-1,color,part,lift);triangle(ab,b,bc,depth-1,color,part,lift);triangle(ca,bc,c,depth-1,color,part,lift);triangle(ab,bc,ca,depth-1,color,part,lift);return;}const vertices=[a,b,c].map(([z,y])=>point(y,z,lift));if(side<0)vertices.reverse();const ns=vertices.map(p=>hints.get(p));face(vertices,color,3,3,{smooth:true,airframePart:part,...(part==='a321V2CockpitGlass'?{depthBias:true}:{}),...(ns.every(Boolean)?{normalHints:ns,normalHintsOriented:true}:{})});}
 for(const [index,outline] of A321V2NoseControls.panes.entries()){
  const center=outline[0].map((_,k)=>outline.reduce((s,p)=>s+p[k]/outline.length,0));
  for(const [inset,color,lift,part] of [[0,'#aab3b4',.0024,'a321V2CockpitFrame'],[.045,['#101a23','#15232e','#1b2b37'][index],.0035,'a321V2CockpitGlass']]){const poly=outline.map(p=>p.map((v,k)=>v*(1-inset)+center[k]*inset));for(let j=0;j<poly.length;j++)triangle(center,poly[j],poly[(j+1)%poly.length],3,color,part,lift);}
 }
}
