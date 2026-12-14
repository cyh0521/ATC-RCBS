function finishA321Fillet(f){
 finishA321Controls(f);
 function rebuild(ps,stowed=false){
  const remove=new Set(),out=[];
  for(const side of [-1,1]){
   const body=ps.filter(p=>p.airframePart==='a321V2BodySkin'&&p.vertices.every(([x,y,z])=>x>=.14999&&x<=.85001&&y>.325&&y<.58&&z*side>.24));
   const wing=ps.filter(p=>p.airframePart==='fixed'&&p.vertices.every(([x,y,z])=>x>.16&&side*z>=.199&&side*z<.361)&&p.vertices.some(v=>side*v[2]<.21)&&p.vertices.some(v=>side*v[2]>.36));
   for(const p of [...body,...wing])remove.add(p);
   const unique=polys=>[...new Map(polys.flatMap(p=>p.vertices).map(v=>[v.join(),v])).values()];
   const B=unique(body),W=unique(wing).filter(v=>side*v[2]>.36);
   const order=(a,b)=>a[0]-b[0];
   const top=B.filter(v=>v[1]>.56).sort(order),bottom=B.filter(v=>v[1]<.355).sort(order).reverse();
   const front=B.filter(v=>v[0]>.84&&v[1]>.355&&v[1]<.56).sort((a,b)=>b[1]-a[1]);
   const outer=[...top,...front,...bottom];
   const inner=[];
   // Sort along the foil perimeter, including the nose station only once.
   const tip=W.reduce((a,b)=>a[0]>b[0]?a:b);
   inner.splice(0,inner.length,...W.filter(v=>v!==tip&&v[1]>.452).sort(order),tip,...W.filter(v=>v!==tip&&v[1]<=.452).sort(order).reverse());
   inner.splice(11,0,tip);if(inner.length!==24||outer.length!==24)throw Error('root '+[inner.length,outer.length,body.length,top.length,bottom.length]);
   const ring=t=>inner.map((p,i)=>{
    const b=outer[i],u=1-t;
    return [b[0]+(p[0]-b[0])*(1-u*u),b[1]+(p[1]-b[1])*(1-u*u),b[2]+(p[2]-b[2])*t*t];
   });
   const caps=[];
   for(const p of ps)if(p.airframePart==='fixed'&&p.vertices.length>6&&p.vertices.every(v=>Math.abs(v[2]*side-.360339)<1e-6)&&p.vertices.some(v=>v[0]>.3)){
    remove.add(p);
    const vertices=p.vertices.filter(v=>v[0]<=inner[0][0]+1e-7);
    if(vertices.length>=3)caps.push({...p,vertices});
   }
   // With gear up the full cap already spans the partial wheel-bay cap.
   const hasFullCap=stowed&&caps.some(p=>p.vertices.length===19);
   for(const cap of caps)if(!(hasFullCap&&cap.vertices.length===8))out.push(cap);
   const rows=[outer,ring(.28),ring(.55),ring(.8),inner];
   const fit=__FIT__;
   for(let k=1;k<4;k++)for(let i=0;i<24;i++){
    const base=.82+.12*Math.min(1,Math.max(0,Math.abs(i-11.5)-3)/3);
    const front=Math.max(0,Math.min(1,(i-10)/3,(19-i)/3));
    const p=rows[k][i],v=fit[k-1]?.[i].map(x=>x*(base+(1-base)*front));
    if(v)rows[k][i]=[p[0]+v[0],p[1]+v[1],p[2]+side*v[2]];
   }
   for(let k=1;k<4;k++)for(let i=0;i<24;i++){
    const q=rows[k][i],u=[0,.28,.55,.8,1][k];
    const t=Math.min(1,i/3,(23-i)/3),fade=t*t*(3-2*t);
    const z=outer[i][2]+(inner[i][2]-outer[i][2])*u*u*u;
    // Preserve measured offsets through the aft shoulder, easing only at the cap.
    q[2]=z+(q[2]-z)*(t<1?.92+.08*fade:1);
   }
   // Round the last upper section without overshooting the wing station.
   const end=rows[3][0];
   end[0]=.5*(rows[2][0][0]+inner[0][0]);
   end[1]=inner[0][1]+.16*(rows[2][0][1]-inner[0][1]);
   // Re-anchor the upper shoulder to the new wing section. The old fitted
   // offsets produced a trough immediately inboard of the shared rim.
   for(let i=0;i<=8;i++){
    const rim=inner[i],mid=rows[2][i],near=rows[3][i];
    const t=Math.min(1,(9-i)/2);
    const height=rim[1]+[.0018,.0007,.0003,.0002,.0002,.0003,.0005,.0009,.0012][i];
    near[1]+=t*(height-near[1]);
    const gap=.012+.002*Math.cos(i*Math.PI/4);
    mid[1]+=t*(rim[1]+gap-mid[1]);
    mid[2]+=t*(side*(.301+.0015*Math.max(0,i-3))-mid[2]);
    near[2]+=t*(side*(.328+.001*Math.max(0,i-3))-near[2]);
   }
   const hints=new Map(),uv=new Map(),byPosition=new Map(B.map(v=>[v.join(),v]));
   for(let k=0;k<5;k++)for(let i=0;i<24;i++){
    const a=inner[Math.max(0,i-1)],b=inner[Math.min(23,i+1)],x=a[1]-b[1],y=b[0]-a[0],n=Math.hypot(x,y)||1;
    const t=[0,.07,.42,.84,1][k];
    hints.set(rows[k][i],[-side*t*x/n,-side*(t*y/n-(1-t)*(i<11?.06:.3)),-(1-t+.075),1]);
   }
   for(const p of body)p.vertices.forEach((v,i)=>{
    const n=p.normalHints?.[i];
    const q=byPosition.get(v.join());
    uv.set(q,p.uvs[i]);
    if(n)hints.set(q,[n[0]*side,n[1]*side,n[2]*side,1]);
   });
   // Blend the lower shoulder into the cabin normal, keeping both seam rings intact.
   for(let k=1;k<=3;k++){
    const normals=rows[k].map(q=>hints.get(q));
    for(let i=11;i<=18;i++){
     const weight=Math.min(1,(i-10)/3,(19-i)/3);
     const cabin=hints.get(outer[i]),n=normals[i];
     const smooth=n.slice(0,3).map((x,j)=>{
      const arc=(normals[i-1][j]+2*x+normals[i+1][j])/4;
      return x+weight*(arc-x+[0,.65,.22,.04][k]*(cabin[j]-arc));
     });
     hints.set(rows[k][i],[...smooth,1]);
    }
   }
   // Ease the highlight towards the cabin over the last three stations.
   for(const i of [0,1,2,21,22,23]){
    const cabin=hints.get(outer[i]);
    for(let k=1;k<=3;k++){
     const w=(1-Math.min(i,23-i)/3)*[0,.72,.48,.12][k];
     const n=hints.get(rows[k][i]);
     for(let j=0;j<3;j++)n[j]+=w*(cabin[j]-n[j]);
    }
   }
   // Rotate the normal from cabin to wing without the old aft-facing crease.
   for(let i=0;i<=7;i++){
    const cabin=hints.get(outer[i]),wingNormal=hints.get(inner[i]);
    const w=Math.min(1,(8-i)/2);
    for(let k=1;k<=3;k++){
     const n=hints.get(rows[k][i]),t=[0,.06,.38,.94][k];
     for(let j=0;j<3;j++)n[j]+=w*((1-t)*cabin[j]+t*wingNormal[j]-n[j]);
    }
   }
   // Rebuild the underside with a quadratic transition. End tangents
   // follow the cabin vertically and flatten at the wing. Keep the cap,
   // the leading edge and both perimeter curves untouched.
   for(let i=13;i<=22;i++){
    const a=outer[i],b=inner[i],weight=Math.min(1,(i-12)*.86,(23-i)*.82);
    for(let k=1;k<=3;k++){
     const t=[0,.265,.51,.755][k],q=rows[k][i];
     const target=[a[0]+(b[0]-a[0])*t*(2-t),
      a[1]+(b[1]-a[1])*t*(2-t),a[2]+(b[2]-a[2])*t*t];
     for(let j=0;j<3;j++)q[j]+=weight*(target[j]-q[j]);
     const n=hints.get(q),c=hints.get(a),w=hints.get(b);
     const fraction=2*Math.atan2(t*Math.abs(b[2]-a[2]),(1-t)*(b[1]-a[1]))/Math.PI;
     const d=n.slice(0,3).map((x,j)=>x+weight*((1-fraction)*c[j]+fraction*w[j]-x));
     const len=Math.hypot(...d)||1;
     hints.set(q,d.map(x=>x/len).concat(1));
    }
   }
   // Both rim samples at the leading edge share one tangent.
   for(const i of [11,12])hints.set(inner[i],[-side,0,-.075,1]);
   // Ease the leading shoulder into the fixed wing. The two stations
   // at the nose meet the same rim point, so keep their interior paths apart.
   for(let i=8;i<=12;i++)for(let k=1;k<4;k++){
    const t=[0,.265,.51,.755][k],q=rows[k][i],a=outer[i],b=inner[i];
    const weight=[.35,.65,.82,.85,.85][i-8];
    for(let j=0;j<3;j++){
     const f=j===2?t*t:t*(2-t);
     q[j]+=weight*(a[j]+(b[j]-a[j])*f-q[j]);
    }
    const c=hints.get(a),n=hints.get(b),w=[0,.12,.39,.79][k];
    const v=c.slice(0,3).map((x,j)=>x+w*(n[j]-x));
    const len=Math.hypot(...v);
    hints.set(q,v.map(x=>x/len).concat(1));
   }
   // Round the nose of the fillet. Interpolate the two paths converging
   // on the same leading point as one arc, with a finite vertical tangent.
   for(let k=1;k<=3;k++){
    const row=rows[k],span=row[10][1]-row[13][1];
    const top=row[10],bottom=row[13],mid=(top[1]+bottom[1])/2;
    const reach=Math.max(row[11][0],row[12][0]);
    for(const i of [11,12]){
     const sign=i===11?1:-1;
     const q=row[i],t=[0,.265,.51,.755][k];
     q[1]=mid+sign*span*.162;
     q[0]=reach+sign*(top[0]-bottom[0])*.162;
     q[2]=side*(Math.abs(outer[i][2])*(1-t*t)+.360339*t*t);
    }
    // Rotate across the arc instead of repeating the same face normal.
    const ns=row.map(v=>hints.get(v));
    for(let i=8;i<=12;i++){
     const v=ns[i].slice(0,3).map((x,j)=>(ns[i-1][j]+2*x+ns[i+1][j])/4);
     const len=Math.hypot(...v);
     hints.set(row[i],v.map(x=>x/len).concat(1));
    }
   }
   function add(v,cap=false){v=[...new Set(v)];
    if(!cap&&v.length===3&&v.some(q=>q[0]===.15)){
     const [a,b,c]=v;
     const n=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
     const ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
     if(n+side*ny*(a[1]>.47?1:-1)>0)v.reverse();
    }
    // Match the cabin winding on both sides without changing the quad diagonal.
    if(side<0)v=[v[0],...v.slice(1).reverse()];
    out.push({vertices:v,texKey:body[0].texKey,
     uvs:v.map(q=>uv.get(q)||[.5+side*q[0]/6.18,(side>0?.625:.875)+(q[1]-.575)*.4]),
     normalHintsOriented:true,normalHints:v.map(q=>{const [x,y,z]=hints.get(q);return [side*x,side*y,side*z,1]}),color:'#f5f6f3',layer:3,material:3,smooth:true,airframePart:'a321Fillet'});}
   for(let i=1;i<rows.length;i++)for(let j=1;j<inner.length;j++)add([rows[i-1][j-1],rows[i-1][j],rows[i][j],rows[i][j-1]]);
   const aft=B.filter(v=>v[0]<.16).sort((a,b)=>b[1]-a[1]);
   for(const j of [0,inner.length-1]){
    const k=j===0?1:-1,start=k===1?0:aft.length-1;
    for(let i=1;i<rows.length-1;i++)add([aft[start+2*k],i===1?aft[start+k]:rows[i-1][j],rows[i][j]]);
    add([aft[start],aft[start+k],rows[1][j]]);
   }
   // Two internal rails replace the long diagonal across the aft closure.
   const spine=aft.slice(2,-2),hi=inner[0],lo=inner.at(-1);
   const capRails=[];
   let prev=spine;
   for(const t of [.42,.78]){
    const rail=spine.map((p,i)=>{
     const u=i/(spine.length-1),q=p.map((x,j)=>x+((1-u)*hi[j]+u*lo[j]-x)*(j===2?t*t:t*(1.72-.72*t)));
     const n=hints.get(p);
     const edge=2*u-1,round=t*(1-.66*edge*edge);
     const v=[n[0]*(1-t)+side*round,n[1]*(1-t)+side*t*edge,n[2]*(1-t)-.12*t];
     const len=Math.hypot(...v);
     hints.set(q,v.map(x=>x/len).concat(1));
     return q;
    });
    for(let i=1;i<rail.length;i++){
     add([prev[i-1],rail[i-1],rail[i]],true);
     add([prev[i-1],rail[i],prev[i]],true);
    }
    capRails.push(rail);prev=rail;
   }
   for(let i=1;i<prev.length;i++)add([prev[i-1],i===1?hi:lo,prev[i]],true);
   add([prev[1],hi,lo],true);
   for(const [j,idx] of [[0,0],[23,spine.length-1]]){
    const tip=inner[j],base=spine[idx];
    const rails=capRails.map(r=>r[idx]);
    const above=j===0;
    const strip=[base,...rails,tip];
    for(let i=1;i<strip.length;i++){
     const tri=[strip[i-1],rows[3][j],strip[i]];
     add(above?tri:tri.reverse(),true);
    }
   }
  }
  const clean=[];
  for(const p of ps){
   if(remove.has(p))continue;
   const v=p.vertices;
   if(v.length===4&&(p.airframePart==='fixed'||p.airframePart==='beacon')){
    const same=(a,b)=>a.every((x,i)=>Math.abs(x-b[i])<1e-12);
    // Keep the surviving triangle in the renderer's original fan order.
    const first=same(v[0],v[1])||same(v[1],v[2])||same(v[0],v[2]);
    const last=same(v[0],v[2])||same(v[2],v[3])||same(v[0],v[3]);
    if(first&&last)continue;
    if(first||last){clean.push({...p,vertices:first?[v[0],v[2],v[3]]:v.slice(0,3)});continue;}
   }
   clean.push(p);
  }
  return clean.concat(out);
 }
 f.cleanMesh=rebuild(f.cleanMesh);f.stowedExterior=rebuild(f.stowedExterior,true);
}

