function buildAtr72V2(f) {
 const saved=target;
 target=[];
 try {
  const {lights,body,patches,openings,radialParts,panes,hinges,gear,blade,tracks}=Atr72V2Controls;
  const skin='#f4f5f0', texKey=f.livery+'|atr|skin';
  f.maxFlapAngle=Math.PI/6;
  f.rotors=[];
  f.surfaces=[];
  const mix=(a,b,t)=>a+(b-a)*t;
  const atlas=([x,y],port)=>{const u=(1.90-x)/3.84;return [port?u:1-u,(port?.5:0)+(y-.10)*.5];};
  function paint(vertices, port) {return {texKey,uvs:vertices.map(p=>atlas(p,port))};}

  function decode(stream){
   const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
   const out=[];
   let last=0,value=0,shift=0;
   for(const ch of stream){
    const n=alphabet.indexOf(ch);
    value|=(n&31)<<shift;
    if(n&32){shift+=5;continue;}
    last+=(value>>>1)^-(value&1);
    out.push(last);
    value=shift=0;
   }
   return out;
  }
  function patch(data,draw,side=1){
   const [x,y,z,index,nx,ny,nz]=data.map(decode);
   const hints=nx&&nx.map((n,i)=>[n/511,ny[i]/511,side*nz[i]/511,1]);
   const points=x.map((v,i)=>[v/1e5,y[i]/1e5,side*z[i]/1e5]);
   for(let i=0;i<index.length;i+=3){
    const v=[points[index[i]],points[index[i+1]],points[index[i+2]]];
    const normals=hints&&[hints[index[i]],hints[index[i+1]],hints[index[i+2]]];
    if(side<0){v.reverse();normals?.reverse();}
    draw(v,normals);
   }
  }
  const colors={darkmet:'#263032',lightmet:'#99a5a6',lightred:'#cd2028',livery:skin};
  // Keep the UNI fairing in the green underside region of the livery.
  function fairingPaint(v,port){
   return paint(v.map(([x,y,z])=>[x,clamp(y,.12,f.livery==='uni'?.15:.49),z]),port);
  }
  function painted(data,name){
   patch(data,(v,hints)=>face(v,skin,3,3,{...(name==='fairing'?fairingPaint:paint)(v,v[0][2]+v[1][2]+v[2][2]<0),smooth:true,airframePart:name,
    ...(hints?{normalHints:hints,normalHintsOriented:true}:{})}));
  }
  function sample(rows,x) {
   let i=rows.findIndex(r=>r[0]>=x);
   if(i<1)i=i<0?rows.length-1:1;
   const a=rows[i-1],b=rows[i],t=clamp((x-a[0])/(b[0]-a[0]),0,1);
   return a.map((v,k)=>mix(v,b[k],t));
  }
  function radial(row,angle,side=1,lift=0) {
   const count=row.length-3;
   const t=((angle/(2*Math.PI)%1+1)%1)*count;
   const i=Math.floor(t);
   const r=mix(row[3+i],row[3+(i+1)%count],t-i)+lift;
   return [row[0],row[1]+r*Math.cos(angle),side*(row[2]+r*Math.sin(angle))];
  }
  const oriented=normalHints=>({normalHints,normalHintsOriented:true});
  const loftHints=new WeakMap();
  function emitLoft(rows,sectors,side,key,draw) {
   const [nx,ny,nz]=Atr72V2Controls.normals[key].map(decode);
   const rings=rows.map((row,k)=>Array.from({length:sectors},(_,i)=>{
    const p=radial(row,i*2*Math.PI/sectors,side);
    const j=k*(sectors/2+1)+Math.min(i,sectors-i);
    loftHints.set(p,[nx[j]/511,ny[j]/511,nz[j]/511*side*(i>sectors/2?-1:1),1]);
    return p;
   }));
   for(let i=1;i<rings.length;i++)for(let j=0;j<sectors;j++){
    const k=(j+1)%sectors;
    const vertices=[rings[i-1][j],rings[i-1][k],rings[i][k],rings[i][j]];
    if(side<0)vertices.reverse();
    draw(vertices,j>=sectors/2,vertices.map(v=>loftHints.get(v)));
   }
   return rings;
  }
  const skinRings=emitLoft(body,72,1,'body',(vertices,port,hints)=>{
   face(vertices,skin,3,3,{...paint(vertices,port),...oriented(hints),smooth:true,airframePart:'fuselage'});
  });
  const {centre,radius,glass,rim,gasket}=Atr72V2Controls.tailLamp;
  f.tailLamp={centre,radius};
  patch(glass,(v,h)=>face(v,'#ffffff',3,3,{finish:'atrLens',smooth:true,...oriented(h)}));
  patch(rim,(v,h)=>face(v,'#c3c9cc',3,2,{smooth:true,...oriented(h)}));
  patch(gasket,(v,h)=>face(v,'#343b40',3,3,{smooth:true,...oriented(h)}));
  // Back the open source rim with a shallow reflector and a white emitter.
  const ring=(dx,r,j)=>[centre[0]+dx,centre[1]+r*Math.cos(j*Math.PI/16),r*Math.sin(j*Math.PI/16)];
  for(let j=0;j<32;j++){
   face([ring(.005,radius,j),ring(.005,radius,j+1),ring(0,.030,j+1),ring(0,.030,j)],'#b7c0c6',3,3,{smooth:true,finish:'enamel'});
   face([ring(-.004,0,0),ring(-.002,radius,j+1),ring(-.002,radius,j)],'#ffffff',3,3,{finish:'enamel'});
   face([ring(-.002,radius,j),ring(-.002,radius,j+1),ring(.005,radius,j+1),ring(.005,radius,j)],'#dae0e4',3,3,{smooth:true});
  }
  const noseRing=skinRings.at(-1);
  const tip=[body.at(-1)[0]+.0009,body.at(-1)[1],0];
  for(let i=0;i<noseRing.length;i++){
   const v=[noseRing[i],noseRing[(i+1)%noseRing.length],tip];
   face(v,skin,3,3,{...paint(v,i>=noseRing.length/2),smooth:true,airframePart:'fuselage'});
  }

  // Wrap the six measured window contours onto the continuous nose loft.
  // Sampling within each pane keeps the glass above the skin through its curve.
  for(const outline of panes){
   const noseParam=([x,y,z])=>{
    const row=sample(body,x);
    return [x,Math.atan2(z,y-row[1])];
   };
   const rim=outline.map(noseParam);
   const center=rim.reduce(([x,a],p)=>[x+p[0]/rim.length,a+p[1]/rim.length],[0,0]);
   const point=([x,a])=>radial(sample(body,x),a,1,.0018);
   const interp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
   for(let j=0;j<rim.length;j++){
    const a=rim[j],b=rim[(j+1)%rim.length];
    let p=center,q=center;
    for(let k=1;k<=4;k++){
     const u=interp(center,a,k/4),v=interp(center,b,k/4);
     face((k===1?[center,u,v]:[p,u,v,q]).map(point),'#141e25',3,6,{airframePart:'cockpit'});
     p=u;q=v;
    }
   }
  }

  function wingPatch(data,side,name,color='#ccd4d4'){
   patch(data,(v,h)=>face(v,color,3,3,{smooth:true,airframePart:name,...oriented(h)}),side);
  }
  function panelEdges(name,side){
   for(const rows of Atr72V2Controls.seams[name]){
    const profile=([x,y,z,u,h,w])=>{
     const depth=Math.min(.0015,Math.hypot(u-x,w-z)*.24);
     return [[0,.00022],[.72,depth+.00022],[1,.00022]].map(([t,rise])=>
      [mix(x,u,t),mix(y,h,t)+rise,side*mix(z,w,t)]);
    };
    let prev=profile(rows[0]);
    for(const row of rows.slice(1)){
     const next=profile(row);
     for(let j=0;j<2;j++){
      const v=[prev[j],next[j],next[j+1],prev[j+1]];
      if((row[3]===row[0])!==(side<0))v.reverse();
      face(v,j?'#e2e8e7':'#89999b',3,3,{airframePart:'panelEdge'});
     }
     prev=next;
    }
   }
  }
  function trackShell(data,side,airframePart='flapTrack'){
   // Keep the bearing at its measured pivot. Shorten the upper fairing
   // above the hinge so its rotating edge clears the lower flap skin.
   const fit=([x,y,z])=>{
    const dy=Math.max(0,y-hinges.flapInner.origin[1]-.009);
    return [x,y-.31*dy,z];
   };
   patch(data,(v,h)=>face(airframePart==='flapTrack'?v.map(fit):v,'#c2cbcc',3,3,{smooth:true,airframePart,...oriented(h)}),side);
  }
  function surface(name,type,side,painted=false) {
   const {origin,axis}=hinges[name];
   addSurface(f,type,side,origin.map((v,i)=>i===2&&side?v*side:v),side?'z':'y',()=>{
    if(name==='rudder')return rudder();
    if(type==='spoiler')return wingPatch(patches.spoiler,side,'spoiler','#bfcaca');
    wingPatch(patches[name],side,'atrV2'+name,'#d9dfdf');

    if(type==='aileron')wingPatch(patches.trim,side,'atrV2trim','#bec8c9');
    if(type==='flap'||type==='aileron')panelEdges(name,side);
    if(type==='aileron')trackShell(Atr72V2Controls.aileronBracket.moving,side,'aileronBracket');
    if(type==='flap')for(const track of tracks){
     if(track.panel===name)trackShell(track.moving,side);
    }
   });
   f.surfaces.at(-1).hingeAxis=axis.slice();
   if(type==='spoiler'||name==='rudder')f.surfaces.at(-1).smooth=true;
  }
  function rudder(){
   for(const [m,data] of Object.entries(patches.rudder)){
    if(m==='livery')painted(data,'atrV2rudder');
    else patch(data,v=>face(v,colors[m]||skin,3,3,{smooth:true}));
   }
  }
  function nacelleSkin(side){
   for(const [m,data] of Object.entries(patches.engine)){
    patch(data,(v,h)=>{
     const port=f.livery==='fat'?v.reduce((sum,p)=>sum+p[2],0)<3*side*blade.origin[2]:side<0;
     const texKey=f.livery+'|atr|engine-'+(port?'port':'starboard');
     face(v,colors[m]||skin,3,3,{smooth:true,airframePart:'atrV2nacelle',...oriented(h),
      ...((m==='livery'||m==='lightmet')&&['uni','fat'].includes(f.livery)?{texKey,uvs:v.map(([x,y])=>[port?(.565-x)/.451:(x-.114)/.451,(y-.343)/.202])}:{})});
    },side);
   }
  }
  function propeller(side) {
   const [x,y,offset]=blade.origin,z=side*offset;
   const mesh=[];
   const push=(vertices,color,smooth=false,h)=>mesh.push({vertices,color,layer:3,material:3,smooth,...oriented(h)});
   const paintedProp=['fat','uni','mandarin','transasia'].includes(f.livery),spinner=paintedProp?'#15161b':'#c6cecc';
   const rings=emitLoft(radialParts.spinner,24,side,'spinner',(v,port,h)=>push(v,spinner,true,h));
   push(rings.at(-1),spinner);
   // Clip both faces at the same radial station, retaining the loft normals.
   function paintBlade(points,normals){
    const d=points.map(p=>Math.hypot(p[1]-y,p[2]-z)-.239);
    const black='#19191e',yellow='#ffbf18';
    if(Math.max(...d)<=0)return push(points,black,true,normals);
    if(Math.min(...d)>=0)return push(points,yellow,true,normals);
    for(const sign of [-1,1]){
     const vertices=[],hints=[];
     for(let i=0;i<3;i++){
      const k=(i+1)%3;
      if(sign*d[i]>=0){vertices.push(points[i]);hints.push(normals[i]);}
      if(d[i]*d[k]<0){
       const t=d[i]/(d[i]-d[k]);
       const at=a=>a[i].map((n,j)=>mix(n,a[k][j],t));
       vertices.push(at(points));hints.push(at(normals));
      }
     }
     push(vertices,sign>0?yellow:black,true,hints);
    }
   }
   for(let j=0;j<blade.count;j++){
    const phase=j*2*Math.PI/blade.count;
    for(const [m,data] of Object.entries(blade.skin))patch(data,(v,h)=>{
     const points=v.map(([px,py,pz])=>{
      const a=py-y,b=pz-offset;
      return [px,y+a*Math.cos(phase)+b*Math.sin(phase),z+b*Math.cos(phase)-a*Math.sin(phase)];
     });
     const normals=h.map(([x,a,b])=>
      [x,a*Math.cos(phase)+b*Math.sin(phase),b*Math.cos(phase)-a*Math.sin(phase),1]);
     if(paintedProp)paintBlade(points,normals);
     else push(points,m==='lightmet'?'#8f9692':'#202a2c',true,normals);
    });
   }
   f.rotors.push({mesh,smooth:true,pivot:[x,y,z],dir:1});
  }

  painted(patches.root,'atrV2wingRoot');
  for(const side of [-1,1]){
   for(const [m,data] of Object.entries(patches.wing)){
    wingPatch(data,side,'atrV2wing',m==='rubber'?'#272e31':'#e0e5e4');
   }
   surface('spoiler','spoiler',side);
   panelEdges('fixed',side);

   surface('flapInner','flap',side);
   surface('flapOuter','flap',side);
   surface('aileron','aileron',side);
   surface('elevator','elevator',side);
   nacelleSkin(side);
   propeller(side);
   trackShell(Atr72V2Controls.aileronBracket.fixed,side,'aileronBracket');
   for(const track of tracks){
    trackShell(track.fixed,side);
    // A recessed hinge arm remains visible between the rotating covers.
    const [x,y]=hinges[track.panel].origin,z=side*track.z;
    target.push(...landingGearTube([x,y,z],[x-.003,y+.039,z],.0026,'#394244'));
   }
   const [[x0,x1],[y0,y1],[z0,z1]]=lights[side<0?1:0];
   const color=side<0?'#ef5350':'#4ce08a';
   face([[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]],color,3,6);
   face([[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]],color,3,6);
  }
  wingPatch(patches.horizontal,1,'horizontal','#e0e5e4');
  painted(patches.fin.livery,'atrV2fin');
  patch(patches.fin.rubber,v=>face(v,'#303638',3,3));
  surface('rudder','rudder',0,true);
  // Raised beacon with a dark mounting ring on the wing fairing.
  const [[aft,low],[front,high]]=Atr72V2Controls.beacon;
  const beacon=[[-.001,.010],[.001,.010],[.002,.009],[.005,.0075],[.0065,.0045],[.007,0]];
  const lamp=([h,r],j)=>{
   const x=(aft+front)/2+r*Math.cos(j*Math.PI/8);
   return [x,mix(low,high,(x-aft)/(front-aft))+h,r*Math.sin(j*Math.PI/8)];
  };
  for(let i=1;i<beacon.length;i++)for(let j=0;j<16;j++){
   const a=beacon[i-1],b=beacon[i];
   const v=[lamp(a,j),lamp(b,j),lamp(a,j+1)];
   if(b[1])v.splice(2,0,lamp(b,j+1));
   face(v,i<3?'#474448':'#940e20',3,3,{smooth:true,...(i>=3?{airframePart:'beacon'}:{})});
  }
  // The cabin cylinder is inside the fairing. Cut it before adding the
  // continuous belly bridge, so neither well can remove the centre strip.
  let clean=target.slice();
  const cabin=target;
  target=[];
  painted(patches.belly,'fairing');
  painted(patches.inserts,'fairing');
  const fairing=target;
  target=[];
  for(const rim of openings){
   const side=Math.sign(rim[0][2]);
   // Bridge opposite edges at equal transverse stations. Including height
   // in the parameter follows the bend up the outer wall of the fairing.
   const station=p=>side*p[2]+.6*p[1];
   const qs=[...new Set(rim.map(station))].sort((a,b)=>a-b);
   let last;
   for(const q of qs){
    const points=[];
    for(let i=1;i<rim.length;i++){
     const a=rim[i-1],b=rim[i],lo=station(a),hi=station(b);
     if(lo===hi||q<Math.min(lo,hi)||q>Math.max(lo,hi))continue;
     points.push(a.map((v,k)=>mix(v,b[k],(q-lo)/(hi-lo))));
    }
    points.sort((a,b)=>a[0]-b[0]);
    const pair=[points[0],points.at(-1)];
    if(last){
     const v=[...last,pair[1],pair[0]];
     if(side<0)v.reverse();
     face(v,skin,3,3,{...fairingPaint(v,side<0),smooth:true,airframePart:'fairing'});
    }
    last=pair;
   }
  }
  // Only the strut is covered. The outer wheel face stays flush with
  // the fairing in the circular portion of each measured opening.
  const seats=new Map();
  for(const rim of openings){
   const side=Math.sign(rim[0][2]);
   const inner=rim.reduce((a,b)=>side*a[2]<side*b[2]?a:b);
   const radius=gear.find(g=>g.side===side).wheels[0].radius;
   const x=inner[0],z=inner[2]+side*.060;
   seats.set(side,[x,inner[1],z]);
   const outline=Array.from({length:24},(_,i)=>{
    const a=i*Math.PI/12;
    return [x+radius*Math.cos(a),z+radius*Math.sin(a)];
   });
   target=cutLandingGearBay(target,{top:.132,outline});
   face(outline.map(([x,z])=>[x,.125,z]),'#21272a',3,3,{gearPart:'wheelWell'});
  }
  f.stowedExterior=cabin.concat(fairing,target);
  target=[];
  patch(patches.liner,v=>face(v,'#414c4c',3,3,{gearPart:'bay'}));
  const liner=target;
  target=cabin;

  f.gears=gear.map(({doors,members,...definition})=>{
   const g={...definition,mesh:[],braces:[],doors:[]};
   if(g.side){
    const [x,y,z]=seats.get(g.side);
    const outer=g.wheels.reduce((a,b)=>g.side*a.centre[2]>g.side*b.centre[2]?a:b);
    const [cx,cy,cz]=outer.centre;
    const [,py,pz]=g.pivot;
    const thickness=Math.max(...outer.section.map(row=>Math.abs(row[0])));
    g.exposedMain=true;
    g.stowShiftX=x-cx;
    g.stowLift=y+thickness-.002-py+g.side*(cz-pz);
    g.stowShiftZ=z-pz-g.side*(cy-py);
   }
   for(const [a,b,r] of members)g.mesh.push(...landingGearTube(a,b,r));
   for(const {skin:panels,...door} of doors){
    const panel={...door,mesh:[]};
    for(const [m,data] of Object.entries(panels))patch(data,v=>{
     const vertices=v.map(p=>gearDoorPoint(door,p,-1));
     // Sample the closed position so the underside paint follows the door.
     const exterior=(g.kind==='main'||f.livery==='fat')&&m==='livery';
     panel.mesh.push({vertices,color:exterior?skin:m==='livery'?'#d9e1df':colors[m],
      layer:3,material:3,gearPart:'door',...(exterior?fairingPaint(vertices,g.side<0):{})});
    });
    g.doors.push(panel);
   }
   for(const {centre,radius,section} of g.wheels){
    const around=([offset,r],j)=>{
     const t=j*Math.PI/12;
     return [centre[0]+r*Math.cos(t),centre[1]+r*Math.sin(t),centre[2]+offset];
    };
    for(let j=0;j<24;j++)for(let i=1;i<section.length;i++){
     const a=section[i-1],b=section[i];
     g.mesh.push({vertices:[around(a,j),around(a,j+1),around(b,j+1),around(b,j)],
      color:'#232a2c',layer:3,material:3,smooth:true,gearPart:'tire'});
    }
    for(const row of [section[0],section.at(-1)]){
     const sign=Math.sign(row[0]),[z,r]=row;
     const lip=[z+sign*r*.05,r*.84],hub=[z+sign*r*.08,r*.4];
     for(let i=0;i<24;i++){
      const j=sign<0?23-i:i,k=j+sign;
      for(const [a,b,color] of [[row,lip,'#adb9b8'],[lip,hub,i%3?'#818c8e':'#414b4c']]){
       g.mesh.push({vertices:[around(a,j),around(a,k),around(b,k),around(b,j)],
        color,layer:3,material:2,gearPart:'hub'});
      }
     }
     g.mesh.push({vertices:Array.from({length:24},(_,j)=>around(hub,sign<0?23-j:j)),
      color:'#c1caca',layer:3,material:2,gearPart:'hub'});
    }
   }
   const [[x0,x1],[,top],[z0,z1]]=g.bay;
   if(g.side<0)return g;
   const opening={top,outline:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]};
   clean=cutLandingGearBay(clean,opening);
   if(g.side>0)return g;
   // Extend the cut skin into the well along the actual clipped perimeter.
   const wall=[];
   for(const p of clean)for(let i=0;i<p.vertices.length;i++){
    const a=p.vertices[i],b=p.vertices[(i+1)%p.vertices.length];
    if(a[1]>top+.00001||b[1]>top+.00001)continue;
    const boundary=opening.outline.some(([x,z],j)=>{
     const [u,v]=opening.outline[(j+1)%opening.outline.length];
     const on=([px,,pz])=>Math.abs((px-x)*(v-z)-(pz-z)*(u-x))<1e-8&&
      (px-x)*(px-u)+(pz-z)*(pz-v)<1e-8;
     return on(a)&&on(b);
    });
    if(!boundary)continue;
    wall.push({vertices:[a,b,[b[0],top,b[2]],[a[0],top,a[2]]],color:'#323e41',layer:3,material:3,gearPart:'bay'});
   }
   clean.push(...wall,{vertices:opening.outline.map(([x,z])=>[x,top,z]),
    color:'#434e4d',layer:3,material:3,gearPart:'bay'});
   return g;
  });
  // Clipping can reorder the original corners or add new ones.
  for(const p of clean)if(p.airframePart==='fuselage'&&p.normalHints)
   p.normalHints=p.vertices.map(v=>loftHints.get(v));
  clean.push(...fairing,...liner);
  f.cleanMesh=clean;
  return clean.concat(f.rotors.flatMap(r=>r.mesh),f.surfaces.flatMap(s=>s.mesh),landingGearMesh(f,1));
 } finally {
  target=saved;
 }
}
