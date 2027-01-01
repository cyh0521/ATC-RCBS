function a321Devices(f,full){
 if(!f.model.startsWith('A321'))return full;
 f.maxFlapAngle=25*Math.PI/180;
 // Sample the intact belly skin before the wheel wells were cut.
 const belly=f.stowedExterior.filter(p=>p.airframePart==='a321V2BodySkin'&&p.texKey&&p.uvs&&
  p.vertices.some(([x,y])=>x>-.32&&x<.16&&y<.36));
 const samples=belly.flatMap(p=>p.vertices.map((v,i)=>({v,uv:p.uvs[i],n:p.normalHints?.[i]})));
 const splitRoot=p=>{
  if(p.airframePart!=='fixed'||!p.smooth||!p.vertices.every(([x,y,z])=>x<.17&&y>.39&&Math.abs(z)<.361))return [p];
  let pieces=[p];
  for(const q of [.301,.316,.335])pieces=pieces.flatMap(face=>{
   const v=face.vertices,d=v.map(a=>Math.abs(a[2])-q);
   if(Math.min(...d)>=0||Math.max(...d)<=0)return [face];
   return [-1,1].map(s=>{
    const vertices=[];
    v.forEach((a,i)=>{
     const j=(i+1)%v.length;
     if(s*d[i]>=0)vertices.push(a);
     if(d[i]*d[j]<0)vertices.push(a.map((x,k)=>x+(v[j][k]-x)*d[i]/(d[i]-d[j])));
    });
    return {...face,vertices,normalHints:null};
   });
  });
  return pieces;
 };
 f.cleanMesh=f.cleanMesh.flatMap(splitRoot);
 f.stowedExterior=f.stowedExterior.flatMap(splitRoot);
 for(const p of new Set([...f.cleanMesh,...f.stowedExterior])){
  if(p.airframePart==='a321V2BodySkin'&&p.uvs&&p.vertices.some(([,y,z])=>y<.34&&Math.abs(z)<.11)){
   const base=p.vertices.some(v=>v[2]<-.00001)?.75:.5;
   p.uvs=p.uvs.map(([u,v])=>[u,Math.max(base+.009,v)]);
  }
  if(!belly.length||p.airframePart!=='fixed'||!p.smooth||!p.vertices.every(([x,y,z])=>x<.17&&y>.39&&Math.abs(z)<.361))continue;
  p.texKey=belly[0].texKey;
  p.uvs=p.vertices.map(([x,y,z])=>[.5+Math.sign(z)*x/6.18,(z>0?.5:.75)+.036]);
  const side=Math.sign(p.vertices[0][2]);
  const area=p.vertices.reduce((s,[x,,z],i)=>{
   const [u,,w]=p.vertices[(i+1)%p.vertices.length];
   return s+z*u-x*w;
  },0);
  if(Math.abs(area)<1e-9)continue;
  // Keep the same normal at shared stations regardless of polygon width.
  p.normalHintsOriented=true;
  const upper=p.vertices.reduce((s,[x,y])=>s+y-.432-.09*x,0)>0;
  p.normalHints=p.vertices.map(([x,y,z],i)=>{
   const t=Math.min(1,Math.max(0,(.345-Math.abs(z))/.043));
   const sign=Math.sign(area)*(upper?1:-1);
   return [0,sign*((upper?1:-1)*(1-t)-(upper?.09:.48)*t),sign*side*t,1];
  });
 }
 for(const g of f.gears)if(g.side&&samples.length)for(const d of g.doors)
  for(const p of d.mesh)if(p.gearPart==='door'&&p.downVertices&&!p.texKey){
   p.texKey=belly[0].texKey;
   p.normalHints=p.downVertices.map(([x,y,z])=>{
    const sum=[0,0,0];
    for(const {v,n} of samples)if(n&&z*v[2]>0){
     const w=1/(.00015+.12*(x-v[0])**2+(y-v[1])**2+(z-v[2])**2)**2;
     for(let k=0;k<3;k++)sum[k]+=w*n[k];
    }
    const len=Math.hypot(...sum);
    return len?sum.map(v=>v/len).concat(1):null;
   });
   p.uvs=p.downVertices.map(([x,y,z])=>{
    let best=Infinity,uv;
    for(const {v,uv:t} of samples){
     const dist=(x-v[0])**2+(y-v[1])**2+(z-v[2])**2;
     if(dist<best){best=dist;uv=t;}
    }
    return uv;
   });
  }
 const remove=new Set(),fixed=[],moving=[];
 const key=p=>p.vertices.map(v=>v.join()).join('|');
 const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 const poly=(vertices,color='#cbd5d6')=>({vertices,color,material:3,layer:3,smooth:true,airframePart:'a321Device'});
 for(const side of [-1,1]){
  // The cosine loft runs from the nose around the upper skin and back below.
  const bands=new Map();
  for(const p of f.cleanMesh){
   if(p.airframePart!=='fixed')continue;
   const zs=p.vertices.map(v=>v[2]*side),a=Math.min(...zs),b=Math.max(...zs);
   if(a<.36||b>2.446||p.vertices.some(v=>v[0]<-1))continue;
   if(a===b){
    if(a>.8&&a<2.44&&p.vertices.length>=29){
     remove.add(key(p));
     // Keep the exposed aft rib between adjacent trailing-edge panels.
     if(p.vertices.length===40){
      const xs=p.vertices.map(v=>v[0]),cut=Math.max(...xs)*.25+Math.min(...xs)*.75;
      const cap=[];
      for(let k=0;k<40;k++){
       const v=p.vertices[k],w=p.vertices[(k+1)%40];
       if(v[0]<=cut)cap.push(v);
       if((v[0]<=cut)!==(w[0]<=cut))cap.push(mix(v,w,(cut-v[0])/(w[0]-v[0])));
      }
      fixed.push(poly(cap,'#a5b2b4'));
     }
    }
    continue;
   }
   if(!bands.has(a))bands.set(a,{a,b,faces:[]});
   bands.get(a).faces.push(p);
  }
  const rows=[...bands.values()].sort((a,b)=>a.a-b.a);
  for(const r of rows){
   const ps=r.faces;
   if(![29,40].includes(ps.length))throw Error('Unexpected A321 section '+r.a+' '+ps.length);
   r.at=(q,j)=>{
    const v=ps[j%ps.length].vertices;
    return mix(v[0],v[1],(q-r.a)/(r.b-r.a));
   };
  }
  const band=q=>rows.find(r=>q>=r.a&&q<=r.b);
  const devices=[];
  function panel(type,id,a,b){
   const sl=type==='slat',j=sl?4:11;
   const hinge=q=>{
    const r=band(q),p=r.at(q,j);
    return sl?mix(p,r.at(q,r.faces.length-j),.5):p;
   };
   const A=hinge(a),B=hinge(b),delta=B.map((v,k)=>side*(v-A[k]));
   const mid=(a+b)/2,r=band(mid);
   const s={type,side,a321:true,panel:id,axis:'z',smooth:true,mesh:[],trackJoints:[],
    chord:(r.at(mid,0)[0]-r.at(mid,10)[0])*2,hingeEnds:[A,B],
    pivot:mix(A,B,.5),hingeAxis:delta.map(x=>x/Math.hypot(...delta))};
   devices.push({a,b,s,sl});f.surfaces.push(s);
  }
  panel('slat',1,.401,.782);
  const tips=[1.024,1.365,1.72,2.07,2.426];
  for(let i=1;i<tips.length;i++)panel('slat',i+1,tips[i-1],tips[i]);
  const spoilers=[[.435,.856],[.95,1.135],[1.14,1.335],[1.34,1.54],[1.545,1.738]];
  spoilers.forEach(([a,b],i)=>panel(i?'flightSpoiler':'groundSpoiler',i+1,a,b));
  for(const r of rows){
   const n=r.faces.length;
   const cuts=[r.a,...new Set(devices.flatMap(d=>[d.a,d.b]).filter(q=>q>r.a&&q<r.b)),r.b].sort((a,b)=>a-b);
   for(let j=0;j<n;j++)if(j<4||j>=n-4||j===11||j===12)remove.add(key(r.faces[j]));
   const cap=q=>[r.at(q,4),r.at(q,n-4)];
   for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i],mid=(a+b)/2;
    const active=devices.filter(d=>mid>d.a&&mid<d.b);
    const sl=active.find(d=>d.sl),sp=active.find(d=>!d.sl);
    const fit=(d,v)=>{
     const q=v[2]*side,t=(q-d.a)/(d.b-d.a);
     const u=d.sl?.0017:.003;
     const dz=(1-t)*(d.sl&&[1,2].includes(d.s.panel)?.006:u)-t*(d.sl&&[1,5].includes(d.s.panel)?(d.s.panel===1?.011:.006):u);
     const [A,B]=d.s.hingeEnds;
     return v.map((x,k)=>x+(B[k]-A[k])*dz/(d.b-d.a)+(k===0&&d.sl?.00065:0)+(k===1&&!d.sl?.0005:0));
    };
    if(sl){
     const wall=[...cap(a),...cap(b).reverse()];
     fixed.push(poly(wall,'#859698'));
     sl.s.mesh.push(poly(wall.map(v=>fit(sl,v)),'#919fa0'));
     for(const t of [.24,.76]){
      const q=sl.a+(sl.b-sl.a)*t;
      if(q<a||q>=b)continue;
      const ring=[-1,1,1,-1].map((sign,k)=>{
       const p=mix(...cap(q+.002*sign),k<2?.43:.57);p[0]+=.00007;return p;
      });
      sl.s.trackJoints.push({fixed:ring,moving:ring.map(p=>fit(sl,p))});
     }
    }
    for(const j of [0,1,2,3,n-4,n-3,n-2,n-1,11,12]){
     const v=[r.at(a,j),r.at(b,j),r.at(b,j+1),r.at(a,j+1)];
     // Preserve the loft's finish and vertex normals on stationary strips.
     if((j===11||j===12)?!sp:!sl){
      const src=r.faces[j],piece={...src,vertices:v,airframePart:'a321Device'};
      for(const attr of ['normalHints','uvs']){
       const h=src[attr];
       if(!h)continue;
       const at=(q,l,m)=>h[l]&&h[m]?mix(h[l],h[m],(q-r.a)/(r.b-r.a)):h[q===r.b?m:l];
       piece[attr]=[at(a,0,1),at(b,0,1),at(b,3,2),at(a,3,2)];
      }
      fixed.push(piece);
      continue;
     }
     if(j===11||j===12){
      const lower=h=>v.map(([x,y,z])=>[x,y-h,z]);
      fixed.push(poly(lower(.003),'#87969a'));
      const top=v.map(p=>fit(sp,p));
      for(const k of j===11?[0,1]:[2,3])top[k][0]+=j===11?-.0026:.001;
      const back=top.map(([x,y,z])=>[x,y-.0016,z]);
      sp.s.mesh.push(poly(top,'#e3e9e9'),poly(back,'#939fa3'));
      for(let k=0;k<4;k++)if([j===11,b===sp.b,j===12,a===sp.a][k]){
       const h=(k+1)%4;sp.s.mesh.push(poly([top[k],top[h],back[h],back[k]],'#86979b'));
      }
      if(j===11)for(const t of [.2,.8]){
       const q=sp.a+(sp.b-sp.a)*t;
       if(q<a||q>=b)continue;
       const ring=vs=>[-1,1,1,-1].map((sg,k)=>{
        const u=clamp((q-a+sg*.003)/(b-a),.01,.99),v=k<2?.22:.38;
        const [A,B,C,D]=vs;
        return A.map((x,i)=>x+Math.min(u,v)*(C[i]-x)+Math.max(0,u-v)*(B[i]-x)+Math.max(0,v-u)*(D[i]-x));
       });
       sp.s.trackJoints.push({fixed:ring(lower(.0029)),moving:ring(back)});
      }
     }else sl.s.mesh.push(poly(v.map(p=>fit(sl,p)),j<4?'#c6d1d2':'#a5b2b4'));
    }
    for(const q of [a,b])if(sl&&(q===sl.a||q===sl.b)){
     for(let k=0;k<4;k++){
      const end=[k,k+1,n-k-1,n-k].map(j=>r.at(q,j));
      sl.s.mesh.push(poly(end.map(p=>fit(sl,p)),'#94a4a6'));
      if([.401,.782,1.024,2.426].includes(q))fixed.push(poly(end,'#849699'));
     }
    }
   }
  }
  for(const d of devices)moving.push(...d.s.mesh);
 }
 const replace=list=>list.filter(p=>p.airframePart!=='fixed'||!remove.has(key(p))).concat(fixed);
 f.cleanMesh=replace(f.cleanMesh);f.stowedExterior=replace(f.stowedExterior);
 return replace(full).concat(moving);
}
