// World-space airport details. Apron markings include satellite-based visual estimates.
// Pixel coordinates retain the reference layout; elevation is in scene units.
function buildAirportDetails(){
 const white='#e9e9dc', yellow='#e8bf53', runwayYellow='#d3c38e', dark='#3c4748', silver='#c6cfca';
 let airside=true,apronPaint=false;
 const quad=(p,h,c,mat=0)=>{
  const y=airside?airfieldHeight(h):h;
  face(p.map(v=>sitePoint(v,y)),c,3,apronPaint?14:c===runwayYellow?11:(mat===0&&(c===yellow||c===white||c==='#d6d4bd'||c==='#d6cdb5'||c==='#ddd4bb'))?12:mat);
 };
 function strip(a,b,width,h,c,mat=0){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.001)return;
  const x=-dz/l*width/2,z=dx/l*width/2;
  quad([[a[0]+x,a[1]+z],[b[0]+x,b[1]+z],[b[0]-x,b[1]-z],[a[0]-x,a[1]-z]],h,c,mat);
 }
 function path(points,width,h,c,mat=0){for(let i=1;i<points.length;i++)strip(points[i-1],points[i],width,h,c,mat)}
 function block(x,z,w,d,h,base=0,c=silver){box(siteX(x),siteZ(z),w*siteScale,d*siteScale,h,[c,c,'#7d8b8b'],base)}
 function pole(x,z,r,h,base=0,c=silver,n=10){
  const p=Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),z+r*Math.sin(i*2*Math.PI/n)]);
  volume(p,base,base+h,c,false);quad(p,base+h,c,3);
 }
 function beam(a,b,r,c=silver){
  const A=sitePoint(a,a[2]||0),B=sitePoint(b,b[2]||0),u=B.map((v,i)=>v-A[i]);
  let side=[-u[2],0,u[0]],l=Math.hypot(...side);if(l<1e-5){side=[1,0,0];l=1}side=side.map(v=>v/l*r);
  const len=Math.hypot(...u),up=[u[1]*side[2]-u[2]*side[1],u[2]*side[0]-u[0]*side[2],u[0]*side[1]-u[1]*side[0]].map(v=>v/len);
  const ring=P=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>P.map((v,i)=>v+s*side[i]+t*up[i]));
  const aa=ring(A),bb=ring(B);for(let i=0;i<4;i++)face([aa[i],bb[i],bb[(i+1)%4],aa[(i+1)%4]],c,3,3);
 }
 function curve(a,b,c,steps=20){return Array.from({length:steps+1},(_,i)=>{const t=i/steps;return [(1-t)**2*a[0]+2*t*(1-t)*b[0]+t*t*c[0],(1-t)**2*a[1]+2*t*(1-t)*b[1]+t*t*c[1]]})}
 siteGroup('Runway pavement, shoulders and painted markings',()=>{
  const center=x=>544.3-x*.0062;
  strip([29,center(29)],[1640,center(1640)],66,.065,'#7e8174');
  strip([29,center(29)],[1640,center(1640)],54,.08,'#434b4e',5);
  strip([30,center(30)-26],[1640,center(1640)-26],.95,.095,white);
  for(const [a,b] of [[30,286],[388,1537]])strip([a,center(a)+26],[b,center(b)+26],.95,.095,white);
  for(let x=375;x<1535;x+=48)strip([x,center(x)],[x+25,center(x+25)],1.15,.099,white,12);
  for(const end of ['06','24']){
   const {at,start,legs}=runwayTurn(end);
   const rim=[at(0,26),at(0,53),at(60,53),at(102,26)];
   quad(rim,.081,'#59605f');
   path(rim,.72,.096,'#d6d4bd');
   for(let u=7;u<60;u+=12)strip(at(u,27),at(u,52),.17,.088,'#494e4e');
   for(const side of [-1,1]){
    for(let i=0;i<6;i++){
     const z=side*(3.2+i*3.8);
     strip(at(3,z),at(end==='24'?13:21,z),1.95,.101,white);
    }
    for(const u of [115,230,345,460]){
     const aim=u===230;
     strip(at(u,side*14),at(u+(aim?42:19),side*14),aim?6.2:2.1,.101,white);
    }
   }
   // Game guidance through the turn pad, joining the white runway axis.
   let from=start;
   for(const [to,,control] of legs){
    if(control)path(curve(from,control,to,48),.79,.116,runwayYellow);
    from=to;
   }
  }
  function ribbon(rawPts,width,h,c,closed=false){
   const pts=rawPts.filter((p,i)=>i===0||Math.hypot(p[0]-rawPts[i-1][0],p[1]-rawPts[i-1][1])>1e-4);
   if(closed&&pts.length>1&&Math.hypot(pts[0][0]-pts[pts.length-1][0],pts[0][1]-pts[pts.length-1][1])<1e-4)pts.pop();
   const n=pts.length;if(n<2)return;
   const norm=(a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;return [-dz/l,dx/l];};
   const L=[],R=[];
   for(let i=0;i<n;i++){
    const prev=i>0?pts[i-1]:(closed?pts[n-1]:null);
    const next=i<n-1?pts[i+1]:(closed?pts[0]:null);
    const n1=prev?norm(prev,pts[i]):norm(pts[i],next);
    const n2=next?norm(pts[i],next):n1;
    let mx=n1[0]+n2[0],mz=n1[1]+n2[1],ml=Math.hypot(mx,mz);
    if(ml<1e-4){mx=n2[0];mz=n2[1];ml=1;}
    mx/=ml;mz/=ml;
    const s=(width/2)/Math.max(.55,mx*n2[0]+mz*n2[1]);
    L.push([pts[i][0]+mx*s,pts[i][1]+mz*s]);
    R.push([pts[i][0]-mx*s,pts[i][1]-mz*s]);
   }
   const segs=closed?n:n-1;
   for(let i=0;i<segs;i++){
    const j=(i+1)%n;
    quad([L[i],L[j],R[j],R[i]],h,c);
   }
  }
  const strokes={
   0:[{closed:true,pts:[...curve([1,3.5],[1,0],[4,0],14),...curve([4,0],[7,0],[7,3.5],14),...curve([7,13.5],[7,17],[4,17],14),...curve([4,17],[1,17],[1,13.5],14)]}],
   6:[{closed:false,pts:[...curve([6.5,1.2],[4.5,-.2],[2.2,1.5],12),...curve([2.2,1.5],[1,4],[1,10],14),...curve([1,10],[1,17],[4,17],14),...curve([4,17],[7,17],[7,12.5],14),...curve([7,12.5],[7,8],[4,8],14),...curve([4,8],[1.5,8],[1,10],10)]}],
   2:[{closed:false,pts:[...curve([1,3.6],[1,0],[4,0],14),...curve([4,0],[7,0],[7,3.8],14),...curve([7,3.8],[7,7],[1,16.2],18),[1,17],[7.3,17]]}],
   4:[{closed:false,pts:[[5.8,0],[.9,11.2],[7.8,11.2]]},{closed:false,pts:[[5.9,0],[5.9,17]]}]
  };
  for(const [x,label,sign] of [[342,'06',1],[1583,'24',-1]])for(let d=0;d<2;d++)for(const s of strokes[label[d]]){
   ribbon(s.pts.map(([u,v])=>[x+sign*(17-v),center(x)+sign*(u+d*11-9)]),1.9,.11,white,s.closed);
  }
  // Displaced 06 threshold on full asphalt pavement with standard white arrows and threshold bar.
  const slab=(x,d)=>[x,center(x)+d];
  strip([30,center(30)-25],[30,center(30)+25],1.6,.105,white);
  strip([284,center(284)-25],[284,center(284)+25],2.2,.106,white);
  for(let x=59;x<280;x+=32){
   strip([x-26,center(x)],[x-1,center(x)],1.1,.105,white);
   path([[x-9,center(x)-3],[x,center(x)],[x-9,center(x)+3]],1.1,.105,white);
  }
  // RWY 24 threshold bar, east blast pad and yellow chevrons pointing toward runway.
  strip([1639,center(1639)-25],[1639,center(1639)+25],2.2,.106,white);
  strip(slab(1670,0),slab(1718,0),56,.073,'#a69e91');
  strip(slab(1640,0),slab(1745,0),32,.078,'#707474',5);
  strip(slab(1730,0),slab(1754,0),45,.077,'#92928a');
  for(const cx of [1644,1648,1659,1663,1678,1695,1712,1729])path([[cx+10,center(cx)-14],[cx,center(cx)],[cx+10,center(cx)+14]],1.1,.105,runwayYellow);
 });
 siteGroup('Taxiway fillets, guidance lines and holding points',()=>{
  path([[743,391],[1574,387],...curve([1574,387],[1623,387],[1623,436]),[1623,493],...curve([1623,493],[1623,531],[1591,534])],29,.07,'#8b918b',13);
  const north=x=>395.3-x*.0058;
  path([[817,north(817)],[1574,north(1574)],...curve([1574,north(1574)],[1623,north(1623)],[1623,436]),[1623,544.3-1623*.0062-34]],.9,.105,yellow);
  // N shoulder paint stops at the apron mouths and taxiway fillets.
  function edgeRun(a,b,side,dashed=false){
   const edge=(x,d)=>[x,north(x)+side*d];
   for(const d of [10.25,10.75]){
    if(dashed){
     for(let x=a;x+3<=b;x+=8)strip(edge(x,d),edge(x+3,d),.2,.112,yellow);
    }else strip(edge(a,d),edge(b,d),.21,.112,yellow);
   }
   if(!dashed)for(let x=a+7;x<b-3;x+=23)strip(edge(x,10.85),edge(x,14.3),.65,.113,yellow);
  }
  for(const [a,b] of [[817,990],[1064,1241],[1315,1574]])edgeRun(a,b,1);
  for(const [a,b] of [[780,854],[992,1078],[1223,1289],[1556,1574]])edgeRun(a,b,-1);
  for(const [a,b] of [[856,991],[1080,1221],[1291,1554]])edgeRun(a,b,-1,true);
  // Cross markings flank B on N. Leave the centre stripe clear.
  for(const x of [1237,1319]){
   const z=north(x);
   strip([x,z-10],[x,z+10],1.05,.114,dark);
   for(const side of [-1,1])for(let k=1;k<10;k+=2)
    strip([x,z+side*k],[x,z+side*(k+1)],.59,.116,white);
   strip([x,z-.6],[x,z+.6],.91,.117,yellow);
  }
  // Follow the inside shoulder around each southbound exit.
  for(const x of [780,1027,1278,1623])for(const side of [-1,1]){
   if((x===780&&side<0)||(x===1623&&side>0))continue;
   const span=x===1623?49:37,depth=x===1623?436-north(x):35;
   for(const t of [.22,.5,.78]){
    const at=d=>[x+side*((1-t)**2*span+(2*t-t*t)*d),north(x+side*span)*(1-t)**2+north(x)*(2*t-t*t)+d*(1-t*t)+depth*t*t];
    strip(at(10.85),at(13.8),.65,.113,yellow);
   }
   for(const d of [10.25,10.75])
    path(curve([x+side*span,north(x+side*span)+d],[x+side*d,north(x)+d],[x+side*d,north(x)+depth]),.21,.112,yellow);
  }
  for(const x of [780,1027,1278]){
   const top=north(x),bottom=544.3-x*.0062;
   const p=x===780?[[x,top+35],[x,bottom-34]]:
    [...curve([x-37,north(x-37)],[x,top],[x,top+35]),[x,bottom-34]];
   path(p,28,.073,'#91958e',13);path(p,.85,.108,yellow);
   const q=[...curve([x+37,north(x+37)],[x,top],[x,top+35])];path(q,28,.073,'#91958e',13);path(q,.85,.108,yellow);
  }
  for(const x of [780,1027,1278,1623]){
   const rw=t=>544.3-t*.0062,stop=linkHoldZ(x),end=rw(x)-34;
   const start=x===1623?436:north(x)+35;
   for(const side of [-1,1]){
    const offset=d=>x+side*d;
    const outer=x===1623&&side===1;
    const lip=rw(x)-26,neck=lip-22;
    const edge=t=>[offset(10.5+22*t*t),neck+22*(2*t-t*t)];
    if(!outer){
     const rim=Array.from({length:17},(_,i)=>edge(i/16));
     for(let i=1;i<rim.length;i++){
      const a=rim[i-1],b=rim[i];
      quad([[x,a[1]],a,b,[x,b[1]]],.084,'#91958e',13);
     }
     for(const d of [-.25,.25])path(rim.map(([u,v])=>[u+side*d,v-d]),.21,.112,yellow);
     for(const t of [.23,.5,.77]){
      const [u,v]=edge(t),k=3.6/Math.hypot(t,1-t);
      strip([u,v],[u+side*k*(1-t),v-k*t],.68,.113,yellow);
     }
     const tip=offset(34);
     path(curve([x,end],[x,rw(x)],[tip,rw(tip)],40),.85,.108,runwayYellow);
    }
    const z0=outer?north(x):start,z1=outer?lip:neck;
    for(const d of [10.25,10.75])strip([offset(d),z0],[offset(d),z1],.21,.112,yellow);
    for(let z=z0+6;z<z1-2;z+=16)strip([offset(10.8),z],[offset(14),z],.68,.113,yellow);
    for(let z=stop-3;z>start+2;z-=3.6)
     strip([offset(1),z],[offset(1),z-2.1],.38,.115,yellow);
   }
   // Solid pair faces departing traffic. Dashed pair faces the runway.
   // Thin high-contrast border on light concrete, centred on the same hold point.
   const span=10.15,spacing=.55,width=.26;
   strip([x-span,stop+1.5*spacing],[x+span,stop+1.5*spacing],2.28,.118,'#474944');
   for(const z of [stop,stop+spacing])strip([x-10,z],[x+10,z],width,.121,yellow);
   for(const z of [stop+2*spacing,stop+3*spacing])for(let j=-8;j<=8;j++)
    strip([x+j*1.2-.39,z],[x+j*1.2+.39,z],width,.121,yellow);
  }
  // West apron: three paired entries. Inner bends are estimated from faded paint.
  const westLine=points=>path(points,.42,.106,'#d5be79',14);
  for(const x of [879,924,969]){
   const neck=[x,north(x)-16];
   for(const side of [-1,1]){
    const end=x+side*16;
    westLine(curve(neck,[x,north(x)],[end,north(end)],32));
   }
   westLine([neck,[x,314]]);
  }
  for(const side of [-1,1]){
   const x=924+side*45;
   westLine([...curve([x,314],[x,297],[x-side*16,297],24),
             ...curve([924+side*15,297],[924,297],[924,314],24)]);
  }
  // East remote apron: symmetrical loop + central lead-in.
  for(const [a,b,c] of [[[1108,389],[1108,306],[1151,306]],[[1194,389],[1194,306],[1151,306]]])path(curve(a,b,c),.7,.105,yellow);
  strip([1151,306],[1151,388],.65,.106,yellow);
  strip([1146,312],[1156,312],.7,.108,yellow);
  apronPaint=true;
  function bayPaint(bay,x,park){
   // Equipment staging on the opposite side of the passenger route.
   const a=x+7,b=park-21;
   path([[a,b],[a+5,b],[a+5,b+8],[a,b+8],[a,b]],.27,.113,white);
   if(bay>2)return;
    // Pivot at (-14,9) metres, retracted cab at (-8,11).
   // Cover pivot radius 2.24 and cab depth 3.54 through the nearest L1 station.
   const left=x-17*k,right=x-1.12,top=facade+6*k,bottom=park-12.5+2.65*k,red='#bc493e';
   path([[left,top],[right,top],[right,bottom],[left,bottom],[left,top]],.34,.113,red);
   for(let t=1.4;t<right-left+bottom-top;t+=1.4){
    const lo=Math.max(0,t-(bottom-top)),hi=Math.min(right-left,t);
    strip([left+lo,top+t-lo],[left+hi,top+t-hi],.24,.112,red);
   }
  }
  // Game layout in map units. Stand centres follow the arrival route in airport-session.
  const {metresToMap:k,facade,crossing,walkwayOffset}=KINMEN_TERMINAL_LAYOUT;
  const width=1.2,half=width/2;
  function walk(x,z,u,v){
   const length=Math.hypot(u-x,v-z),pitch=.72,bar=.36;
   const n=Math.floor((length-bar)/pitch)+1;
   if(n<1)return;
   const margin=(length-bar-(n-1)*pitch)/2;
   for(let j=0;j<n;j++){
    const t=(margin+j*pitch)/length,d=bar/length;
    const point=f=>[x+(u-x)*f,z+(v-z)*f];
    strip(point(t),point(t+d),width,.116,white);
   }
  }
  for(let i=0;i<6;i++){
   const bay=6-i,x=1340+i*34,park=bay<=2?307.6:318-i*2.6;
   bayPaint(bay,x,park);
   const join=north(x);
   // Loaded gear axle distances are world units, while the apron uses map units.
   const stops=['MD-82','A321-200','B737-800','ATR 72-600'].map(model=>
    park-landingGearSpecs[model].nose.axle[0]/siteScale);
   strip([x,stops[0]],[x,join-standBend.depth],.4,.11,yellow);
   for(const dir of [-1,1]){
    const entry=x+dir*standBend.span;
    const branch=curve([x,join-standBend.depth],[x,join],[entry,north(entry)],32);
    path(branch,.4,.11,yellow);

   }
   // Stagger the two closely spaced jet bars so both remain legible at a distance.
   stops.forEach((z,j)=>{
    const reach=[2.7,2.2,1.7,1.35][j];
    strip([x-(bay<=2?Math.min(reach,.62):reach),z],[x+reach,z],.28,.115,yellow);
   });
   // Half a bay pitch keeps the longitudinal leg between adjacent wing tips.
   const side=x-17,front=bay<=2?park-9:park-13.5,rear=park+10;
   const exit=bay===6?x-21*k:x-walkwayOffset*k;
   const tip=facade+(crossing+(bay===6?5:-1.5))*k;
   if(bay>=3){
    const bend=tip+3;
    walk(exit,tip+.12,exit,bend+half);
    if(bay===6){
     walk(exit,bend+half,exit,front+half);
     walk(exit+half,front,x-4,front);
    }else{
     walk(side+half,bend,exit-half,bend);
     walk(side,bend-half,side,front+half);
     walk(side+half,front,x-4,front);
    }
   }else{
    // Alternate ground access outside the bridge base.
    walk(side,facade+4,side,front+half);
    walk(side+half,front,x-4,front);
   }
   const edge=bay===6?exit:side;
   walk(edge,front+half,edge,rear+half);
   walk(edge+half,rear,x-4,rear);
  }
 });
 apronPaint=false;
 airside=false;
 siteGroup('Apron floodlights and runway edge lights',()=>{
  for(const [x,z] of apronMasts){
   pole(x,z,.65,5.2);block(x-4,z-1.3,8,2.6,.24,5.05,'#d0d7cf');
   for(let i=0;i<4;i++)block(x-3.6+i*2,z-.8,1.4,1.6,.11,4.94,'#fff6dc');
  }
  for(const {kind,x,z,seq} of fieldLights){
   if(kind==='obstacle'||kind==='mast'||kind==='flash'&&x>1639)continue;
   if(kind==='guard'){
    if(seq===0){
     block(x+.48,z,.29,.35,.24,.08,'#bd9132');
     block(x-.6,z+.14,2.45,.54,.32,.24,'#292a27');
    }
    block(x-.33,z+.01,.66,.13,.19,.305,'#b47e24');
    continue;
   }
   if(kind==='papi'){
    block(x-1.2,z-1.1,2.4,2.2,.32,.08,'#e5e1d6');
    block(x-1.23,z-.85,.06,1.7,.14,.22,'#453936');
   }else if(kind==='edge'||kind==='approach'||kind==='flash'&&x<29){
    pole(x,z,.38,.028,.042,'#878b80',8);
    pole(x,z,.105,kind==='edge'?.09:.184,.07,'#ddab36',8);
    const h=kind==='edge'?.16:.254;
    pole(x,z,.23,.018,h,'#544f43',8);
    pole(x,z,.175,.037,h+.018,'#dce0d5',8);
   }else{
    pole(x,z,.24,.012,.074,'#797e7a',10);
    pole(x,z,.175,.004,.086,'#b7b9af',10);
    pole(x,z,.10,.003,.09,kind==='taxi'?'#407aad':'#dbe2d9',8);
   }
  }
  for(const [,x] of runwaySigns){
   const z=linkHoldZ(x);
   block(x+24.7,z-4,3.6,.7,.22,.06,'#343835');
   for(const dx of [25.3,27.5])block(x+dx,z-3.75,.20,.25,.06,0,'#767976');
  }
 });
 siteGroup('Landside access roads, parking bays and solar panel frames',()=>{
  const road=[[1221,0],[1260,65],[1293,159],[1304,195],[1507,183],...curve([1507,183],[1549,183],[1543,202]),[1327,217],[1288,208],[1274,164],[1245,77]];
  path(road,12,.09,'#6b7776');path(road,.6,.11,white);
  for(const [x,z,cols,rows] of [[1414,123,7,4],[1321,189,9,2],[1490,185,6,2]]){
   quad(footprint(x-3,z-3,cols*6+4,rows*9+4),.1,'#7f8983');
   for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    strip([x+i*6,z+j*9],[x+i*6,z+j*9+7],.35,.12,white);
    if((i+j)%4!==0){block(x+i*6+1,z+j*9+1,3,5,.23,.13,['#e1ded1','#3c555c','#8e5550','#8faaa6'][(i+j)%4]);block(x+i*6+1.2,z+j*9+2,2.6,2.7,.15,.36,'#66818b')}
   }
  }
  for(const [x,z,ex,ez,cols,rows] of [[1161,91,1256,77,8,5],[1312,103,1397,97,8,5],[1483,86,1510,83,3,4]]){
   const p=(c,r,h)=>[x+(ex-x)*c/cols+r*1.15,z+(ez-z)*c/cols+r*9.1,h];
   for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    beam(p(c,r,.24),p(c+.96,r,.24),.025,silver);beam(p(c,r+.94,.54),p(c+.96,r+.94,.54),.025,silver);
    for(let j=0;j<=4;j++)beam(p(c+j*.24,r,.24),p(c+j*.24,r+.94,.54),.012,'#b7c9cb');
    for(let j=1;j<4;j++)beam(p(c,r+j*.235,.24+j*.075),p(c+.96,r+j*.235,.24+j*.075),.012,'#b7c9cb');
   }
  }
 });
 siteGroup('Perimeter fence and coastal maintenance track',()=>{
  // Satellite trace near 06 suggests a rounded service track. Fence height is unknown.
  const west=[[266,469],[158,469],...curve([158,469],[152,512],[115,516],8),
   ...curve([-80,519],[-101,520],[-101,541],8),
   ...curve([-101,591],[-101,610],[-80,610],8),[90,614],[140,638]];
  const coast=globalThis.RCBSCoast;
  const p=coast?coast.fence:[[267,648],[730,646],[1100,642],[1706,634]];
  const east=[[1706,634],[1777,614],[1777,464],[1665,441]];
  if(coast){
   const road=[...west.slice(0,-1),...p.map(([x,z])=>[x,z-3]),[1777,596],...east.slice(2)];
   path(road,5,.061,'#b9ae91');
   path(road,3.6,.067,'#918b7a');
  }else path([...west,...p,...east],4,.06,'#999b8a');
  // Offset west & east fence lines slightly outward from the service road center; coastal `p` is already outward.
  function offsetOutward(pts,dist){
   return pts.map((pt,i)=>{
    const prev=pts[Math.max(0,i-1)],next=pts[Math.min(pts.length-1,i+1)];
    const dx=next[0]-prev[0],dz=next[1]-prev[1],l=Math.hypot(dx,dz)||1;
    return [pt[0]-dz/l*dist,pt[1]+dx/l*dist];
   });
  }
  const fenceLoop=[...offsetOutward(west.slice(0,-1),3.2),...p,...offsetOutward(east.slice(1),3.2)];
  const fenceBase=(x,z)=>Math.max(.03,terrainHeight(Math.max(-256,Math.min(1904,x)),Math.max(0,Math.min(676,z))));
  // Weathered red-and-white frangible picket perimeter fence with coastal aging and localized damage.
  let fSeed=20261229;
  const fRand=()=>((fSeed=(Math.imul(fSeed,1664525)+1013904223)>>>0)/4294967296);
  const reds=['#a63a33','#96352f','#b24a3f','#8b342d','#7f3831','#9e433a'];
  const whites=['#d0cec2','#c5c3b6','#d8d6ca','#b8b5a7','#c0bbb0','#cbc7ba'];
  const railsCol=['#c8c5b8','#bab7aa','#cfcbbd','#a79e8e','#b3afa2'];
  const damageZones=[[42,48],[195,204],[410,418],[685,695],[960,967],[1245,1255],[1560,1569],[1890,1898],[2145,2152]];
  const inDamage=d=>damageZones.some(([s,e])=>d>=s&&d<=e);
  let cumDist=0;
  for(let i=1;i<fenceLoop.length;i++){
   const a=fenceLoop[i-1],b=fenceLoop[i],segLen=Math.hypot(b[0]-a[0],b[1]-a[1]);
   if(segLen<.1)continue;
   const ux=(b[0]-a[0])/segLen,uz=(b[1]-a[1])/segLen,nx=-uz,nz=ux;
   const n=Math.max(1,Math.round(segLen/1.5));
   const posts=[];
   for(let j=0;j<n;j++){
    const t=j/n,d=cumDist+segLen*t,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
    const base=fenceBase(x,z),isRed=Math.floor(d/7.5)%2===0;
    const coastal=z>610?.15:0,r1=fRand(),r2=fRand(),r3=fRand();
    const pal=isRed?reds:whites;
    const col=pal[Math.min(pal.length-1,Math.floor((r1+coastal)*pal.length*.85))];
    const damaged=inDamage(d);
    let state='ok';
    if(damaged){
     if(r2<.28)state='missing';
     else if(r2<.64)state='broken';
     else state='leaning';
    }
    if(state==='missing'){
     posts.push({x,z,base,state,topX:x,topZ:z,h:0});
     continue;
    }
    if(state==='broken'){
     const stumpH=.16+r3*.22,tx=x+(r1-.5)*.16,tz=z+(r2-.5)*.16;
     beam([x,z,base],[tx,tz,base+stumpH],.042,'#63564b');
     if(r3>.32){
      // Fallen broken picket resting near the stump.
      const dir=r1>.5?1:-1,fx=x+nx*dir*(.25+r2*.55),fz=z+nz*dir*(.25+r2*.55);
      const ex=fx+(ux*.55+nx*dir*.65)*2.1,ez=fz+(uz*.55+nz*dir*.65)*2.1;
      beam([fx,fz,fenceBase(fx,fz)+.04],[ex,ez,fenceBase(ex,ez)+.04],.038,col);
     }
     posts.push({x,z,base,state,topX:tx,topZ:tz,h:stumpH});
     continue;
    }
    const h=.65+(r3-.5)*.06;
    const tiltAmt=state==='leaning'?(r1>.5?1:-1)*(.95+r2*1.15):(r1-.5)*.24;
    const alongTilt=(r2-.5)*(state==='leaning'?.55:.16);
    const topX=x+nx*tiltAmt+ux*alongTilt,topZ=z+nz*tiltAmt+uz*alongTilt;
    // Lower weathered/rusted base sleeve + weathered painted upper post.
    const rustH=.11+r3*.06,mx=x+(topX-x)*(rustH/h),mz=z+(topZ-z)*(rustH/h);
    beam([x,z,base],[mx,mz,base+rustH],.042,r2>.5?'#645548':'#73695d');
    beam([mx,mz,base+rustH],[topX,topZ,base+h],.040,col);
    posts.push({x,z,base,state,topX,topZ,h});
   }
   // Subdivide rails along posts so damaged sections can break, sag, or drop to the ground.
   const endBase=fenceBase(b[0],b[1]);
   posts.push({x:b[0],z:b[1],base:endBase,state:inDamage(cumDist+segLen)?'broken':'ok',topX:b[0],topZ:b[1],h:.66});
   const step=Math.max(1,Math.min(4,posts.length-1));
   for(let j=0;j<posts.length-1;j+=step){
    const p0=posts[j],p1=posts[Math.min(posts.length-1,j+step)];
    const rCol=railsCol[Math.floor(fRand()*railsCol.length)];
    const dMid=cumDist+segLen*((j+step*.5)/Math.max(1,n));
    const dmg=inDamage(dMid)||p0.state!=='ok'||p1.state!=='ok';
    for(const h of [.24,.52]){
     const rr=fRand();
     if(dmg){
      if(rr<.38)continue; // Missing broken rail span
      if(rr<.78){
       // Snapped rail hanging down toward the ground from one end.
       const fromStart=rr<.58,anchor=fromStart?p0:p1,other=fromStart?p1:p0;
       const tipX=anchor.x+(other.x-anchor.x)*.68,tipZ=anchor.z+(other.z-anchor.z)*.68;
       beam([anchor.x,anchor.z,anchor.base+h*.88],[tipX,tipZ,fenceBase(tipX,tipZ)+.06],.023,rCol);
       continue;
      }
     }
     const sag=dmg?-.08:(rr-.5)*.025;
     const y0=p0.base+h+sag,y1=p1.base+h-sag*.4;
     beam([p0.x,p0.z,y0],[p1.x,p1.z,y1],.023,rCol);
    }
   }
   cumDist+=segLen;
  }
 });
 siteGroup('Windsocks and ILS antennas',()=>{
  // Orange-and-white segmented windsocks near RWY 06 and RWY 24.
  for(const [wx,wz] of [[315,502],[1588,468]]){
   pole(wx,wz,.16,1.35,.06,'#dde2dc',8);
   for(let s=0;s<5;s++){
    const sx=wx+s*1.2,r=.32-s*.04;
    block(sx,wz-r*.5,1.15,r,r,1.25-r*.5,s%2===0?'#e6682e':'#f0f2ec');
   }
  }
  // RWY 06 & RWY 24 ILS Localizer antenna arrays + Glide Slope masts.
  for(const lx of [-94,1758]){
   const lz=544.3-lx*.0062;
   path([[lx-5,lz],[lx+5,lz]],38,.035,'#acaa9a');
   for(let s=-16;s<=16;s+=2){
    pole(lx,lz+s,.18,.65,.06,Math.abs(s)%8===0?'#d1483b':'#ecefe8',6);
   }
   beam([lx,lz-17,.58],[lx,lz+17,.58],.045,'#d1483b');
  }
  for(const [gx,gz] of [[471,606],[1460,599]]){
   pole(gx,gz,.25,1.8,.06,'#d1483b',6);
   block(gx-1.8,gz-1.8,3.6,3.6,.45,.06,'#d7dcd6');
  }
 });

}
buildAirportDetails();
buildEnvironmentDetails();






