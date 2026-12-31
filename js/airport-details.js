// World-space airport details. Apron markings include satellite-based visual estimates.
// Pixel coordinates retain the reference layout; elevation is in scene units.
function buildAirportDetails(){
 const white='#e9e9dc', yellow='#e8bf53', runwayYellow='#d3c38e', dark='#3c4748', silver='#c6cfca';
 let airside=true,apronPaint=false;
 const quad=(p,h,c,mat=0)=>{
  const paint=apronPaint||c===runwayYellow||mat===12||mat===14||
   (mat===0&&(c===yellow||c===white||c==='#d6d4bd'||c==='#d6cdb5'||c==='#ddd4bb'));
  // Paint is a thin surface layer. Polygon offset supplies drawing clearance.
  const y=airside&&paint?.082+Math.max(0,h-.08)*.02:airside?airfieldHeight(h):h;
  face(p.map(v=>sitePoint(v,y)),c,3,apronPaint?14:c===runwayYellow?11:(mat===0&&(c===yellow||c===white||c==='#d6d4bd'||c==='#d6cdb5'||c==='#ddd4bb'))?12:mat);
 };
 function strip(a,b,width,h,c,mat=0){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.001)return;
  const x=-dz/l*width/2,z=dx/l*width/2;
  quad([[a[0]+x,a[1]+z],[b[0]+x,b[1]+z],[b[0]-x,b[1]-z],[a[0]-x,a[1]-z]],h,c,mat);
 }
 function path(points,width,h,c,mat=0){for(let i=1;i<points.length;i++)strip(points[i-1],points[i],width,h,c,mat)}
 function block(x,z,w,d,h,base=0,c=silver,side=c==='#7d8b8b'?c:'#7d8b8b'){box(siteX(x),siteZ(z),w*siteScale,d*siteScale,h,[c,c,side],base)}
 function stripedShelter(sx,sz,sw,sd,sh,base=.042){
  const sx0=sx-sw*.5,sz0=sz-sd*.5;
  block(sx0,sz0,sw,sd,sh,base,'#eceee8','#eceee8');
  for(let i=0;i<7;i+=2){const stW=sw/7;block(sx0+i*stW,sz0-.015,stW,.03,sh,base,'#c8372d','#c8372d');block(sx0+i*stW,sz0+sd-.015,stW,.03,sh,base,'#c8372d','#c8372d');}
  for(let j=0;j<5;j+=2){const stD=sd/5;block(sx0-.015,sz0+j*stD,.03,stD,sh,base,'#c8372d','#c8372d');block(sx0+sw-.015,sz0+j*stD,.03,stD,sh,base,'#c8372d','#c8372d');}
  block(sx0-.08,sz0-.08,sw+.16,sd+.16,.04,base+sh,'#d7dcd6','#d7dcd6');
 }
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
  // buildSite already supplies the concrete shoulders. A second biased surface changes visibility with camera distance.
  strip([29,center(29)],[1640,center(1640)],26.0,.08,'#8c908e',5);
  strip([30,center(30)-12.55],[1640,center(1640)-12.55],.48,.095,white);
  for(const [a,b] of [[30,286],[350,1575]])strip([a,center(a)+12.55],[b,center(b)+12.55],.48,.095,white);
  for(let x=348;x<1572;x+=32)strip([x,center(x)],[x+16,center(x+16)],.65,.099,white,12);
  for(const end of ['06','24']){
   const {at,start,legs}=runwayTurn(end);
   const rim=[at(0,12.9),at(0,31.5),at(37,31.5),at(64,12.9)];
   quad(rim,.081,'#7a7f7e');
   path(rim,.45,.096,'#d6d4bd');
   for(let u=5;u<37;u+=8)strip(at(u,13.4),at(u,31.0),.12,.088,'#494e4e');
   for(const side of [-1,1]){
    for(let i=0;i<6;i++){
     const z=side*(1.65+i*1.88);
     strip(at(2,z),at(end==='24'?10:15,z),.98,.101,white);
    }
    for(const u of [80,160,240,320]){
     const aim=u===160;
     strip(at(u,side*6.8),at(u+(aim?28:13),side*6.8),aim?3.3:1.15,.101,white);
    }
   }
   // Game guidance through the turn pad, joining the white runway axis.
   let from=start;
   for(const [to,,control] of legs){
    if(control)path(curve(from,control,to,48),.52,.116,runwayYellow);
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
  for(const [x,label,sign] of [[322,'06',1],[1603,'24',-1]])for(let d=0;d<2;d++)for(const s of strokes[label[d]]){
   ribbon(s.pts.map(([u,v])=>[x+sign*(10-v*.58),center(x)+sign*((u+d*10.5-9.2)*.50)]),1.0,.11,white,s.closed);
  }
  // Displaced 06 threshold on full asphalt pavement with standard white arrows and threshold bar.
  const slab=(x,d)=>[x,center(x)+d];
  strip([30,center(30)-12.45],[30,center(30)+12.45],1.1,.105,white);
  strip([284,center(284)-12.45],[284,center(284)+12.45],1.5,.106,white);
  for(let x=59;x<280;x+=32){
   strip([x-24,center(x)],[x-1,center(x)],.65,.105,white);
   path([[x-7,center(x)-2.2],[x,center(x)],[x-7,center(x)+2.2]],.65,.105,white);
  }
  // RWY 24 threshold bar, east blast pad and yellow chevrons pointing toward runway.
  strip([1639,center(1639)-12.45],[1639,center(1639)+12.45],1.5,.106,white);
  strip(slab(1670,0),slab(1718,0),36.4,.073,'#a69e91');
  strip(slab(1640,0),slab(1745,0),25.8,.078,'#707474',5);
  strip(slab(1730,0),slab(1754,0),30,.077,'#92928a');
  for(const cx of [1644,1648,1659,1663,1678,1695,1712,1729])path([[cx+8,center(cx)-7],[cx,center(cx)],[cx+8,center(cx)+7]],.7,.105,runwayYellow);
 });
 siteGroup('Taxiway fillets, guidance lines and holding points',()=>{
  const north=x=>450.2-x*.0058;
  // ICAO high-contrast weathered black borders flanking yellow taxiway & stand centerlines on light concrete.
  // Explicitly use mat 14 (apronInk, polygonOffset -4) so borders render cleanly above pavement on TWY N & links too.
  const taxiBorder='#363b38';
  const yStrip=(a,b,w,h,c=yellow)=>{strip(a,b,w*1.95,h-.004,taxiBorder,14);strip(a,b,w,h,c);};
  const yPath=(pts,w,h,c=yellow)=>{path(pts,w*1.95,h-.004,taxiBorder,14);path(pts,w,h,c);};
  path([[762,north(762)],[1598,north(1598)],...curve([1598,north(1598)],[1628,north(1628)],[1628,469]),[1628,512],...curve([1628,512],[1628,533],[1608,534])],16.5,.07,'#8b918b',13);
  yPath([[803,north(803)],[1598,north(1598)],...curve([1598,north(1598)],[1628,north(1628)],[1628,469]),[1628,544.3-1628*.0062-21]],.55,.105,yellow);
  // N shoulder paint stops at the apron mouths and taxiway fillets.
  function edgeRun(a,b,side,dashed=false){
   const edge=(x,d)=>[x,north(x)+side*d];
   for(const d of [6.1,6.45]){
    if(dashed){
     for(let x=a;x+2<=b;x+=5)strip(edge(x,d),edge(x+2,d),.14,.112,yellow);
    }else strip(edge(a,d),edge(b,d),.14,.112,yellow);
   }
   if(!dashed)for(let x=a+5;x<b-2;x+=14)strip(edge(x,6.55),edge(x,8.6),.42,.113,yellow);
  }
  for(const [a,b] of [[803,1004],[1050,1386],[1432,1598]])edgeRun(a,b,1);
  for(const [a,b] of [[780,1064],[1238,1268],[1386,1420],[1588,1598]])edgeRun(a,b,-1);
  for(const [a,b] of [[1066,1236],[1270,1384],[1422,1586]])edgeRun(a,b,-1,true);
  // Cross markings flank B on N. Leave the centre stripe clear.
  for(const x of [1383,1435]){
   const z=north(x);
   strip([x,z-6],[x,z+6],.68,.114,dark);
   for(const side of [-1,1])for(let k=.6;k<6;k+=1.2)
    strip([x,z+side*k],[x,z+side*(k+1)],.38,.116,white);
   strip([x,z-.4],[x,z+.4],.58,.117,yellow);
  }
  // Follow the inside shoulder around each southbound exit.
  for(const x of [780,1027,1409,1628])for(const side of [-1,1]){
   if((x===780&&side<0)||(x===1628&&side>0))continue;
   const span=x===1628?30:23,depth=x===1628?469-north(x):22;
   for(const t of [.22,.5,.78]){
    const at=d=>[x+side*((1-t)**2*span+(2*t-t*t)*d),north(x+side*span)*(1-t)**2+north(x)*(2*t-t*t)+d*(1-t*t)+depth*t*t];
    strip(at(6.55),at(8.4),.42,.113,yellow);
   }
   for(const d of [6.1,6.45])
    path(curve([x+side*span,north(x+side*span)+d],[x+side*d,north(x)+d],[x+side*d,north(x)+depth]),.14,.112,yellow);
  }
  for(const x of [780,1027,1409]){
   const top=north(x),bottom=544.3-x*.0062;
   const p=x===780?[[x,top+22],[x,bottom-21]]:
    [...curve([x-23,north(x-23)],[x,top],[x,top+22]),[x,bottom-21]];
   path(p,16.5,.073,'#91958e',13);yPath(p,.55,.108,yellow);
   const q=[...curve([x+23,north(x+23)],[x,top],[x,top+22])];path(q,16.5,.073,'#91958e',13);yPath(q,.55,.108,yellow);
  }
  for(const x of [780,1027,1409,1628]){
   const rw=t=>544.3-t*.0062,stop=linkHoldZ(x),end=rw(x)-21;
   const start=x===1628?469:north(x)+22;
   for(const side of [-1,1]){
    const offset=d=>x+side*d;
    const outer=x===1628&&side===1;
    const lip=rw(x)-12,neck=lip-14;
    const edge=t=>[offset(6.3+13*t*t),neck+14*(2*t-t*t)];
    if(!outer){
     const rim=Array.from({length:17},(_,i)=>edge(i/16));
     for(let i=1;i<rim.length;i++){
      const a=rim[i-1],b=rim[i];
      quad([[x,a[1]],a,b,[x,b[1]]],.084,'#91958e',13);
     }
     for(const d of [-.16,.16])path(rim.map(([u,v])=>[u+side*d,v-d]),.14,.112,yellow);
     for(const t of [.23,.5,.77]){
      const [u,v]=edge(t),k=2.2/Math.hypot(t,1-t);
      strip([u,v],[u+side*k*(1-t),v-k*t],.42,.113,yellow);
     }
     const tip=offset(21);
     path(curve([x,end],[x,rw(x)],[tip,rw(tip)],40),.55,.108,runwayYellow);
    }
    const z0=outer?north(x):start,z1=outer?lip:neck;
    for(const d of [6.1,6.45])strip([offset(d),z0],[offset(d),z1],.14,.112,yellow);
    for(let z=z0+4;z<z1-1;z+=10)strip([offset(6.5),z],[offset(8.4),z],.42,.113,yellow);
    for(let z=stop-2;z>start+1.5;z-=2.4)
     strip([offset(.65),z],[offset(.65),z-1.4],.24,.115,yellow);
   }
   // Solid pair faces departing traffic. Dashed pair faces the runway.
   // Thin high-contrast border on light concrete, centred on the same hold point.
   const span=6.3,spacing=.36,width=.18;
   strip([x-span,stop+1.5*spacing],[x+span,stop+1.5*spacing],1.5,.118,'#474944');
   for(const z of [stop,stop+spacing])strip([x-6.2,z],[x+6.2,z],width,.121,yellow);
   for(const z of [stop+2*spacing,stop+3*spacing])for(let j=-6;j<=6;j++)
    strip([x+j*.95-.28,z],[x+j*.95+.28,z],width,.121,yellow);
  }
  // Military apron (MIL APRON, east of TWY C): three paired entries.
  const westLine=points=>path(points,.28,.106,'#d5be79',14);
  for(const x of [1096,1152,1208]){
   const neck=[x,north(x)-11];
   for(const side of [-1,1]){
    const end=x+side*11;
    westLine(curve(neck,[x,north(x)],[end,north(end)],32));
   }
   westLine([neck,[x,397]]);
  }
  for(const side of [-1,1]){
   const x=1152+side*56;
   westLine([...curve([x,397],[x,387],[x-side*11,387],24),
             ...curve([1152+side*10,387],[1152,387],[1152,397],24)]);
  }
  // Civil remote apron (Stands 7-9, between MIL APRON and TWY B): symmetrical loop + central lead-in.
  for(const [a,b,c] of [[[1295,442],[1295,392],[1327,392]],[[1359,442],[1359,392],[1327,392]]])yPath(curve(a,b,c),.45,.105,yellow);
  yStrip([1327,392],[1327,442],.42,.106,yellow);
  yStrip([1323,396],[1331,396],.45,.108,yellow);
  apronPaint=true;
  function bayPaint(bay,x,park){
   // Equipment staging on the opposite side of the passenger route.
   const a=x+4.4,b=park-13.2;
   path([[a,b],[a+3.2,b],[a+3.2,b+5.0],[a,b+5.0],[a,b]],.18,.113,white);
   if(bay>2)return;
    // Pivot at (-14,9) metres, retracted cab at (-8,11).
   // Cover pivot radius 2.24 and cab depth 3.54 through the nearest L1 station.
   const left=x-17*k,right=x-.72,top=facade+6*k,bottom=park-7.9+2.65*k,red='#bc493e';
   path([[left,top],[right,top],[right,bottom],[left,bottom],[left,top]],.22,.113,red);
   for(let t=.9;t<right-left+bottom-top;t+=.9){
    const lo=Math.max(0,t-(bottom-top)),hi=Math.min(right-left,t);
    strip([left+lo,top+t-lo],[left+hi,top+t-hi],.16,.112,red);
   }
  }
  // Game layout in map units. Stand centres follow the arrival route in airport-session.
  const {metresToMap:k,facade,crossing,walkwayOffset}=KINMEN_TERMINAL_LAYOUT;
  const width=.75,half=width/2;
  function walk(x,z,u,v){
   const length=Math.hypot(u-x,v-z),pitch=.45,bar=.23;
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
   const bay=6-i,x=RCBS_LAYOUT.standX(bay),park=RCBS_LAYOUT.standParkZ(bay);
   bayPaint(bay,x,park);
   const join=north(x);
   // Loaded gear axle distances are world units, while the apron uses map units.
   const stops=['MD-82','A321-200','B737-800','ATR 72-600'].map(model=>
    park-landingGearSpecs[model].nose.axle[0]/siteScale);
   yStrip([x,stops[0]],[x,join-standBend.depth],.26,.11,yellow);
   for(const dir of [-1,1]){
    const entry=x+dir*standBend.span;
    const branch=curve([x,join-standBend.depth],[x,join],[entry,north(entry)],32);
    yPath(branch,.26,.11,yellow);
   }
   // Stagger the two closely spaced jet bars so both remain legible at a distance.
   stops.forEach((z,j)=>{
    const reach=[1.7,1.4,1.1,.85][j];
    yStrip([x-(bay<=2?Math.min(reach,.4):reach),z],[x+reach,z],.18,.115,yellow);
   });
   // Half a bay pitch keeps the longitudinal leg between adjacent wing tips.
   const side=x-RCBS_LAYOUT.standPitch*.5,front=bay<=2?park-5.7:park-8.5,rear=park+6.3;
   const exit=bay===6?x-21*k:x-walkwayOffset*k;
   const tip=facade+(crossing+(bay===6?5:-1.5))*k;
   if(bay>=3){
    const bend=tip+1.9;
    walk(exit,tip+.08,exit,bend+half);
    if(bay===6){
     walk(exit,bend+half,exit,front+half);
     walk(exit+half,front,x-2.5,front);
    }else{
     walk(side+half,bend,exit-half,bend);
     walk(side,bend-half,side,front+half);
     walk(side+half,front,x-2.5,front);
    }
   }else{
    // Alternate ground access outside the bridge base.
    walk(side,facade+2.5,side,front+half);
    walk(side+half,front,x-2.5,front);
   }
   const edge=bay===6?exit:side;
   walk(edge,front+half,edge,rear+half);
   walk(edge+half,rear,x-2.5,rear);
  }
 });
 apronPaint=false;
 airside=false;
 siteGroup('Apron floodlights and runway edge lights',()=>{
  for(const [x,z] of apronMasts){
   pole(x,z,.42,5.2);block(x-2.5,z-.8,5,1.6,.24,5.05,'#d0d7cf');
   for(let i=0;i<4;i++)block(x-2.2+i*1.25,z-.5,.9,1.0,.11,4.94,'#fff6dc');
  }
  for(const {kind,x,z,seq} of fieldLights){
   if(kind==='obstacle'||kind==='mast'||kind==='flash'&&x>1639)continue;
   if(kind==='guard'){
    if(seq===0){
     block(x+.30,z,.19,.22,.24,.08,'#bd9132');
     block(x-.38,z+.09,1.55,.34,.32,.24,'#292a27');
    }
    block(x-.21,z+.01,.42,.08,.19,.305,'#b47e24');
    continue;
   }
   if(kind==='papi'){
    block(x-.75,z-.7,1.5,1.4,.32,.08,'#e5e1d6');
    block(x-.77,z-.55,.04,1.1,.14,.22,'#453936');
   }else if(kind==='edge'||kind==='approach'||kind==='flash'&&x<29){
    pole(x,z,.24,.028,.042,'#878b80',8);
    pole(x,z,.066,kind==='edge'?.09:.184,.07,'#ddab36',8);
    const h=kind==='edge'?.16:.254;
    pole(x,z,.145,.018,h,'#544f43',8);
    pole(x,z,.11,.037,h+.018,'#dce0d5',8);
   }else{
    pole(x,z,.15,.012,.074,'#797e7a',10);
    pole(x,z,.11,.004,.086,'#b7b9af',10);
    pole(x,z,.065,.003,.09,kind==='taxi'?'#407aad':'#dbe2d9',8);
   }
  }
  for(const [,x] of runwaySigns){
   const z=linkHoldZ(x);
   block(x+15.5,z-2.5,2.3,.45,.22,.06,'#343835');
   for(const dx of [15.9,17.3])block(x+dx,z-2.35,.13,.16,.06,0,'#767976');
  }
 });
 siteGroup('Landside access roads, parking bays and solar panel frames',()=>{
  const road=[[1380,198],[1405,240],[1425,299],[1432,322],[1560,314],...curve([1560,314],[1586,314],[1582,326]),[1447,335],[1422,330],[1413,302],[1395,248]];
  path(road,7.5,.09,'#6b7776');path(road,.38,.11,white);
  for(const [x,z,cols,rows] of [[1501,276,7,4],[1443,318,9,2],[1549,315,6,2]]){
   quad(footprint(x-2,z-2,cols*3.8+2.5,rows*5.7+2.5),.1,'#7f8983');
   for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    strip([x+i*3.8,z+j*5.7],[x+i*3.8,z+j*5.7+4.4],.22,.12,white);
    if((i+j)%4!==0){block(x+i*3.8+.6,z+j*5.7+.6,1.9,3.1,.23,.13,['#e1ded1','#3c555c','#8e5550','#8faaa6'][(i+j)%4]);block(x+i*3.8+.75,z+j*5.7+1.2,1.6,1.7,.15,.36,'#66818b')}
   }
  }
  for(const [x,z,ex,ez,cols,rows] of [[1342,256,1402,247,8,5],[1437,264,1491,260,8,5],[1545,253,1562,251,3,4]]){
   const p=(c,r,h)=>[x+(ex-x)*c/cols+r*.72,z+(ez-z)*c/cols+r*5.7,h];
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
  // Dense weathered red-and-white vertical wooden slat perimeter fence (intact, ~2 m tall).
  let fSeed=20261229,postIdx=0;
  const fRand=()=>((fSeed=(Math.imul(fSeed,1664525)+1013904223)>>>0)/4294967296);
  const reds=['#a63a33','#96352f','#b24a3f','#8b342d','#7f3831','#9e433a'];
  const whites=['#d0cec2','#c5c3b6','#d8d6ca','#b8b5a7','#c0bbb0','#cbc7ba'];
  const railsCol=['#c8c5b8','#bab7aa','#cfcbbd','#b3afa2'];
  const slatHalf=.032;
  for(let i=1;i<fenceLoop.length;i++){
   const a=fenceLoop[i-1],b=fenceLoop[i],segLen=Math.hypot(b[0]-a[0],b[1]-a[1]);
   if(segLen<.1)continue;
   const ux=(b[0]-a[0])/segLen,uz=(b[1]-a[1])/segLen;
   const n=Math.max(1,Math.round(segLen/.13));
   for(let j=0;j<n;j++){
    const t=(j+.5)/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
    const base=fenceBase(x,z),isRed=Math.floor((postIdx++)/32)%2===0;
    const coastal=z>610?.12:0,r1=fRand(),r2=fRand();
    const redCol=reds[Math.min(reds.length-1,Math.floor((r1+coastal)*reds.length*.85))];
    const whiteCol=whites[Math.min(whites.length-1,Math.floor((r1+coastal)*whites.length*.85))];
    const topCol=isRed?redCol:whiteCol,botCol=isRed?whiteCol:redCol;
    const h=.27+(r2-.5)*.016,midY=base+h*.5,shoulderY=base+h-.022;
    const x0=x-ux*slatHalf,z0=z-uz*slatHalf,x1=x+ux*slatHalf,z1=z+uz*slatHalf;
    face([sitePoint([x0,z0],base),sitePoint([x1,z1],base),sitePoint([x1,z1],midY),sitePoint([x0,z0],midY)],botCol,3,3);
    face([sitePoint([x0,z0],midY),sitePoint([x1,z1],midY),sitePoint([x1,z1],shoulderY),sitePoint([x0,z0],shoulderY)],topCol,3,3);
    face([sitePoint([x0,z0],shoulderY),sitePoint([x1,z1],shoulderY),sitePoint([x,z],base+h)],topCol,3,3);
   }
   const baseA=fenceBase(a[0],a[1]),baseB=fenceBase(b[0],b[1]);
   const rCol=railsCol[Math.floor(fRand()*railsCol.length)];
   for(const rh of [.08,.20])beam([a[0],a[1],baseA+rh],[b[0],b[1],baseB+rh],.0055,rCol);
  }
 });
 siteGroup('Windsocks and ILS antennas',()=>{
  // Orange-and-white segmented windsocks near RWY 06 and RWY 24.
  for(const [wx,wz] of [[315,512],[1588,488]]){
   pole(wx,wz,.10,1.35,.06,'#dde2dc',8);
   for(let s=0;s<5;s++){
    const sx=wx+s*.75,r=.20-s*.025;
    block(sx,wz-r*.5,.72,r,r*1.6,1.25-r*.8,s%2===0?'#e6682e':'#f0f2ec');
   }
  }
  // RWY 06 & RWY 24 ILS Localizer antenna arrays + Glide Slope masts.
  for(const lx of [-94,1758]){
   const lz=544.3-lx*.0062;
   path([[lx-3,lz],[lx+3,lz]],24,.035,'#acaa9a');
   for(let s=-10;s<=10;s+=1.25){
    pole(lx,lz+s,.11,.65,.06,Math.abs(s)%5===0?'#d1483b':'#ecefe8',6);
   }
   beam([lx,lz-10.5,.58],[lx,lz+10.5,.58],.045,'#d1483b');
   const sx=lx<0?-84:1752,sz=lz+(lx<0?37:31);
   block(sx-2.4,sz-2.2,4.8,4.4,.042,0,'#a6aa9f','#a6aa9f');
   stripedShelter(sx,sz,2.4,1.7,.38,.042);
  }
  // ILS Glide Slope (GP/DME) stations: concrete pad, red-and-white vertical-striped shelter, and segmented lattice mast.
  for(const [gx,gz] of [[471,590],[1460,588]]){
   const padSlope=-.0062;face([sitePoint([gx-3.5,gz-3.2+3.5*padSlope],.042),sitePoint([gx+26.5,gz-3.2-26.5*padSlope],.042),sitePoint([gx+26.5,gz+3.2-26.5*padSlope],.042),sitePoint([gx-3.5,gz+3.2+3.5*padSlope],.042)],'#a6aa9f',3,3);
   stripedShelter(gx-.5,gz,2.6,1.8,.40,.042);

   const mx=gx+1.35,mz=gz-.55,mh=1.40,segs=5,segH=mh/segs,r=.17;for(let s=0;s<segs;s++){const c=s%2===0?'#c8372d':'#eceee8',y0=.042+s*segH,y1=y0+segH;for(const ox of [-r,r])for(const oz of [-r,r])pole(mx+ox,mz+oz,.026,segH,y0,c,6);for(const oz of [-r,r]){beam([mx-r,mz+oz,y1],[mx+r,mz+oz,y1],.013,c);beam([mx-r,mz+oz,y0],[mx+r,mz+oz,y1],.010,c);beam([mx+r,mz+oz,y0],[mx-r,mz+oz,y1],.010,c);}for(const ox of [-r,r]){beam([mx+ox,mz-r,y1],[mx+ox,mz+r,y1],.013,c);beam([mx+ox,mz-r,y0],[mx+ox,mz+r,y1],.010,c);beam([mx+ox,mz+r,y0],[mx+ox,mz-r,y1],.010,c);}}for(const ah of [.52,.94,1.32]){beam([mx-r*1.8,mz-r*1.4,ah],[mx+r*1.8,mz-r*1.4,ah],.018,'#c8372d');for(const ox of [-r,r])beam([mx+ox,mz-r,ah],[mx+ox,mz-r*1.4,ah],.014,'#c8372d');}for(const ox of [-r*.5,r*.5])pole(mx+ox,mz,.022,.04,.042+mh,'#d92b2b',6);
  }
  // RVR (Runway Visual Range) twin red-and-white segmented transmissometer poles south of RWY 06 & 24 TDZ.
  for(const [rx,rz] of [[525,578],[1520,572]]){
   for(const dx of [-1.2,1.2]){
    const px=rx+dx,segs=4,segH=.105;
    for(let s=0;s<segs;s++){
     pole(px,rz,.032,segH,.06+s*segH,s%2===0?'#c8372d':'#eceee8',6);
    }
    block(px-.08,rz-.08,.16,.16,.06,.06+segs*segH,'#d8dcd6');
   }
  }
 });

}
buildAirportDetails();
buildEnvironmentDetails();






