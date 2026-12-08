// All details are real world-space geometry, traced against airport-aerial.png.
// Pixel coordinates retain the reference layout; elevation is in scene units.
function buildAirportDetails(){
 const white='#e9e9dc', yellow='#e8bf53', dark='#3c4748', silver='#c6cfca';
 const quad=(p,h,c,mat=0)=>face(p.map(v=>sitePoint(v,h)),c,3,mat);
 function strip(a,b,width,h,c,mat=0){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.001)return;
  const x=-dz/l*width/2,z=dx/l*width/2;
  quad([[a[0]+x,a[1]+z],[b[0]+x,b[1]+z],[b[0]-x,b[1]-z],[a[0]-x,a[1]-z]],h,c,mat);
 }
 function path(points,width,h,c){for(let i=1;i<points.length;i++)strip(points[i-1],points[i],width,h,c)}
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
  for(const s of [-1,1])strip([30,center(30)+s*26],[1640,center(1640)+s*26],.95,.095,white);
  for(let x=375;x<1550;x+=48)strip([x,center(x)],[x+25,center(x+25)],1.4,.099,white);
  for(const end of [0,1]){
   const x=end?1610:286;
   for(let j=0;j<10;j++){const z=center(x)-22.5+j*5;strip([x,z],[x+27,z-.17],2.2,.101,white)}
   for(const d of [160,290,440])for(const side of [-1,1]){
    const xx=end?1640-d:286+d;strip([xx,center(xx)+side*16],[xx+23,center(xx+23)+side*16],d===160?7.8:2.4,.101,white);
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
  for(const [x,label,sign] of [[324,'06',1],[1595,'24',-1]])for(let d=0;d<2;d++)for(const s of strokes[label[d]]){
   ribbon(s.pts.map(([u,v])=>[x+sign*(17-v),center(x)+sign*(u+d*11-9)]),1.9,.11,white,s.closed);
  }
  quad([[270,554],[276,575],[320,574],[327,551]],.082,'#485451');
  strip([284,center(284)-25],[284,center(284)+25],2.2,.106,white);
  for(let x=66;x<265;x+=53){
   strip([x-26,center(x)],[x-1,center(x)],1.1,.105,white);
   path([[x-12,center(x)-5],[x,center(x)],[x-12,center(x)+5]],1.1,.105,white);
  }
  // RWY 24 threshold bar, east blast pad and yellow chevrons pointing toward runway.
  strip([1639,center(1639)-25],[1639,center(1639)+25],2.2,.106,white);
  strip([1640,center(1640)],[1668,center(1668)],54,.078,'#434b4e',5);
  for(const cx of [1646,1657])path([[cx+10,center(cx)-20],[cx,center(cx)],[cx+10,center(cx)+20]],1.1,.105,yellow);
  // Rubber accumulation in the touchdown zones.
  for(let j=0;j<100;j++){
   const x=439+(j%25)*6+(j>49?910:0),z=center(x)+(j%7-3)*.7;
   strip([x,z],[x+15+j%11,z],.15,.103,'#303a3c');
  }
 });
 siteGroup('Taxiway fillets, guidance lines and holding points',()=>{
  path([[743,391],[1574,387],...curve([1574,387],[1623,387],[1623,436]),[1623,493],...curve([1623,493],[1623,531],[1591,534])],29,.07,'#8b918b');
  path([[780,390.5],[1574,387],...curve([1574,387],[1623,387],[1623,436]),[1623,508]],.9,.105,yellow);
  for(const x of [780,1027,1410]){
   const top=395-x*.0058,bottom=544-x*.0062;
   const p=x===780?[[x,top],[x,bottom-26]]:
    [...curve([x-37,top],[x,top],[x,top+35]),[x,bottom-26]];
   path(p,28,.073,'#91958e');path(p,.85,.108,yellow);
   const q=[...curve([x+37,top],[x,top],[x,top+35])];path(q,28,.073,'#91958e');path(q,.85,.108,yellow);
  }
  for(const x of [780,1027,1410,1623]){
   for(const z of [466,468])strip([x-12,z],[x+12,z],.94,.12,yellow);
   for(const z of [470,472])for(let j=-12;j<12;j+=4)strip([x+j,z],[x+j+2.2,z],.94,.12,yellow);
   for(const s of [-1,1]){
    quad([[x+s*3,458],[x+s*11,458],[x+s*11,463],[x+s*3,463]],.115,'#9e3b33');
    strip([x+s*4,460.5],[x+s*10,460.5],1,.12,white);
   }
  }
  // West MIL apron: two parallel parking lines curving onto TWY N + hangar spur.
  for(const [ax,dir] of [[895,-1],[955,1]]){
   path([[ax,306],[ax,362],...curve([ax,362],[ax,388],[ax+dir*24,388])],.65,.106,yellow);
   strip([ax-5,312],[ax+5,312],.7,.108,yellow);
  }
  path([[925,388],[925,306],...curve([925,306],[925,284],[960,284])],.55,.105,yellow);
  // East remote apron: symmetrical loop + central lead-in, and terminal east apron-to-N link.
  for(const [a,b,c] of [[[1108,389],[1108,306],[1151,306]],[[1194,389],[1194,306],[1151,306]],[[1544,320],[1574,345],[1574,387]]])path(curve(a,b,c),.7,.105,yellow);
  strip([1151,306],[1151,388],.65,.106,yellow);
  strip([1146,312],[1156,312],.7,.108,yellow);
  for(let i=0;i<6;i++){
   const x=1340+i*34,z=303-i*2.6;
   path([[x,z],[x,361],...curve([x,361],[x,388],[x+24,388])],.7,.11,yellow);
   strip([x-7,z],[x+7,z],.8,.115,yellow);
   strip([x-4,z+14],[x+4,z+14],.6,.115,yellow);
   quad([[x-10,z+2],[x-4,z+2],[x-4,z+7],[x-10,z+7]],.112,'#343e3f');
   strip([x-8.5,z+4.5],[x-5.5,z+4.5],1.2,.116,yellow);
   path([[x-13,z-7],[x-13,z+34],[x+13,z+34],[x+13,z-7]],.45,.115,'#c9cbbd');
  }
  for(let x=1280;x<1550;x+=11)strip([x,330],[x+6,330],.8,.12,white);
  // White zebra pedestrian crosswalks & red hatched safety zones per Shangyi photos.
  for(let x=1310;x<1535;x+=3.2)strip([x,294],[x+1.5,294],2.6,.116,white);
  for(const gx of [1374,1408,1442,1476]){
   for(let z=296;z<312;z+=2.8)strip([gx-11,z],[gx-11,z+1.4],2.2,.116,white);
  }
  for(const rx of [1355,1495])quad([[rx,326],[rx+14,326],[rx+14,335],[rx,335]],.114,'#a8463e');
 });
 siteGroup('Concrete expansion joints and apron service lanes',()=>{
  for(const [x,z,w,d] of [[856,281,135,106],[1080,285,141,102],[1291,284,263,103]]){
   for(let u=x;u<x+w;u+=12)strip([u,z],[u,z+d],.18,.085,'#727e79');
   for(let v=z;v<z+d;v+=12)strip([x,v],[x+w,v],.18,.086,'#727e79');
  }
  path([[1239,304],[1272,304],[1272,340],[1567,340]],9,.12,'#687675');
  for(let x=1280;x<1550;x+=14)strip([x,340],[x+7,340],.6,.13,white);
 });
 terminalGroup('Terminal roof ribs, parapets, glazing and structural columns',()=>{
  const front=t=>[1354+169*t,269-12*t];
  for(let i=0;i<=34;i++){
   const [x,z]=front(i/34);beam([x,z,1.61],[x,z,2.72],.045,'#d6d9cd');
   beam([x,z,2.77],[x-.7,z-39,2.77],.035,'#e1e2d7');
  }
  for(const h of [1.75,2.17,2.61])beam([...front(0),h],[...front(1),h],.035,silver);
  const edge=[[1353,227],[1519,213],[1523,257],[1354,269],[1353,227]];
  for(let i=1;i<edge.length;i++)beam([...edge[i-1],2.82],[...edge[i],2.82],.07,'#e3e3d6');
  for(let i=0;i<11;i++){
   const x=1398+i*8,z=235-i*.07;block(x,z,4.5,4,.26,3.03,'#a1afaf');
   pole(x+2,z+2,1.3,.08,3.29,'#536566',16);
   for(let j=0;j<4;j++)strip([x+j,z],[x+j,z+4],.22,3.4,'#cad3ce');
  }
  for(let i=0;i<6;i++)block(1360+i*23,242-i*1.6,12,6,.12,2.76,'#7da5b0');
  for(let i=0;i<4;i++){
   const z=221-i*2;strip([1359,z],[1380,z-2],.8,2.8,'#bcc7c1');
  }
 });
 terminalGroup('Jet bridge glazing, accordion joints and wheel assemblies',()=>{
  const gates=[[1322,279,1337,297],[1364,276,1379,294],[1395,273,1411,291],[1429,270,1446,289],[1465,267,1481,285],[1500,264,1517,283]];
  gates.forEach(([x,z,u,v])=>{
   for(const s of [-1,1]){
    beam([x+s*1.8,z,.91],[u+s*1.8,v, .91],.075,'#547b89');
    beam([x+s*1.8,z,1.24],[u+s*1.8,v,1.24],.045,silver);
    for(let j=1;j<9;j++){
     const t=j/10;beam([x+(u-x)*t+s*1.9,z+(v-z)*t,.76],[x+(u-x)*t+s*1.9,z+(v-z)*t,1.38],.025,silver);
    }
    block(u+s*2.1,v-1,1.1,2,.25,.12,'#263638');
   }
   for(let j=0;j<5;j++)beam([u-2.8,v-j*.55,.7],[u+2.8,v-j*.55,.7],.06,'#4b585a');
  });
 });
 terminalGroup('Airside boarding gallery and entrance canopy',()=>{
  const front=x=>282-(x-1323)*.095;
  for(let x=1326;x<1526;x+=6){
   const z=front(x),end=front(x+5.8);
   face([sitePoint([x,z+.24],.3),sitePoint([x+5.8,end+.24],.3),sitePoint([x+5.8,end+.24],1.39),sitePoint([x,z+.24],1.39)],'#426978',3,2);
   beam([x,z+.38,.25],[x,z+.38,1.55],.037,'#d8d4c6');
   beam([x,z+.5,.89],[x+6,end+.5,.89],.024,'#b7c4bd');
  }
  for(const h of [.2,1.46])beam([1324,front(1324)+.6,h],[1528,front(1528)+.6,h],.085,'#d1d6c9');
  const curb=x=>230-(x-1360)*.115;
  for(let x=1360;x<1492;x+=12){
   const z=curb(x);
   const bay=[[x,z],[x+12,curb(x+12)],[x+12,curb(x+12)-10],[x,z-10]];
   quad(bay,1.7,'#85b3a6',3);
   beam([x,z-9,1.63],[x+12,curb(x+12)-9,1.63],.065,'#d5d7ca');
   pole(x+2,z-8,.38,1.62,.08,'#d7dbd1');
   beam([x+2,z-8,1.12],[x+5,z-8,1.66],.05,'#9aa8a5');
  }
 });
 siteGroup('Apron floodlights and runway edge lights',()=>{
  const rwCenter=x=>544.3-x*.0062;
  for(const [x,z] of [[851,288],[994,289],[1071,311],[1224,311],[1287,319],[1554,314]]){
   pole(x,z,.65,5.2);block(x-4,z-1.3,8,2.6,.24,5.05,'#d0d7cf');
   for(let i=0;i<4;i++)quad([[x-3+i*2,z-.5],[x-1.7+i*2,z-.5],[x-1.7+i*2,z+.5],[x-3+i*2,z+.5]],4.91,'#fff2c3',6);
  }
  for(let x=39;x<1635;x+=24)for(const s of [-1,1]){
   const z=rwCenter(x)+s*28.2;pole(x,z,.4,.1,.09,'#bfc5b6',6);
   quad([[x-.45,z-.45],[x+.45,z-.45],[x+.45,z+.45],[x-.45,z+.45]],.26,x<286?'#e87c66':'#fff2be',6);
  }
  // RWY 06 DTHR green threshold bar & RWY 24 threshold/end lights.
  for(let s=-24;s<=24;s+=6){
   const z06=rwCenter(286)+s;
   quad([[285.4,z06-.5],[286.6,z06-.5],[286.6,z06+.5],[285.4,z06+.5]],.15,'#6ef29e',6);
   const z24=rwCenter(1639)+s;
   quad([[1638.4,z24-.5],[1639.6,z24-.5],[1639.6,z24+.5],[1638.4,z24+.5]],.15,Math.abs(s)<=18?'#6ef29e':'#f26b63',6);
  }
  // PAPI 3-degree 4-box arrays on RWY 06 and RWY 24.
  for(const [px,reds] of [[445,2],[1475,2]]){
   const pz=rwCenter(px)-32;
   for(let i=0;i<4;i++){
    const z=pz-i*4.2;
    block(px-1.2,z-1.1,2.4,2.2,.32,.08,'#313a3c');
    quad([[px-.9,z-.7],[px+.9,z-.7],[px+.9,z+.7],[px-.9,z+.7]],.42,i<reds?'#f05a4f':'#fff6d6',6);
   }
  }
  // SSALR (RWY 06) and MALSF (RWY 24) approach light bars.
  for(let x=60;x<=260;x+=40){
   const z=rwCenter(x);
   for(const s of [-4,-2,0,2,4])quad([[x-.5,z+s-.4],[x+.5,z+s-.4],[x+.5,z+s+.4],[x-.5,z+s+.4]],.14,'#fff4cc',6);
  }
  for(let x=1665;x<=1785;x+=30){
   const z=rwCenter(x);
   pole(x,z,.35,.28,.04,'#8f9a95',6);
   for(const s of (x===1725?[-10,-6,-2,0,2,6,10]:[-3,0,3]))quad([[x-.6,z+s-.5],[x+.6,z+s-.5],[x+.6,z+s+.5],[x-.6,z+s+.5]],.35,'#fff4cc',6);
  }
  for(let x=755;x<1600;x+=27){
   if([780,1027,1410].some(c=>Math.abs(c-x)<34))continue;
   for(const s of [-1,1]){
    const z=395-x*.0058+s*16;
    pole(x,z,.48,.06,.08,'#76827d',8);
    pole(x,z,.20,.08,.14,'#c7a746',8);
    pole(x,z,.19,.065,.22,'#588eaf',8);
   }
  }
  for(const x of [780,1027,1410,1623]){
   block(x+17,479,7,2,.55,.12,'#dfb53f');
   for(let j=0;j<4;j++)block(x+18+j*1.2,478.92,.6,.1,.25,.25,'#2b3637');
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
 siteGroup('Ground service vehicles and baggage equipment',()=>{
  for(const [x,z] of [[1301,316],[1321,324],[1454,320],[1536,319],[1009,305],[1237,310]]){
   // Bright yellow GPUs / air-start carts & yellow-blue apron service trucks per Shangyi photos.
   block(x,z,4,8,.42,.18,'#e8cb38');block(x+.2,z+5,3.6,2.7,.34,.60,'#3b6d8c');
   for(const side of [-.5,3.5])for(const dz of [1,6])block(x+side,z+dz,1,1.5,.3,.08,'#253637');
   for(let j=0;j<3;j++){block(x+6,z+j*4,3,3,.28,.18,'#e5c838');beam([x+7,z+j*4,.4],[x+7,z+j*4+4,.4],.025)}
  }
 });
 siteGroup('Perimeter fence and coastal maintenance track',()=>{
  const p=[[0,681],[170,672],[267,648],[730,646],[1100,642],[1672,642]];path(p,4,.06,'#999b8a');
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/9);
   for(let j=0;j<=n;j++){const t=j/n;pole(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.18,.6,.04,'#929f96',4)}
   for(const h of [.19,.4,.63])beam([...a,h],[...b,h],.012,'#a6b2a5');
  }
 });
 siteGroup('ARFF fire station, windsocks and ILS antennas',()=>{
  // Fire station red garage bays (Airfield building 5 at [1253..1281, 285..287]) + ARFF crash tenders.
  for(let i=0;i<3;i++){
   const gx=1256+i*8,gz=287.2-i*.55;
   face([sitePoint([gx,gz],.15),sitePoint([gx+5.5,gz-.4],.15),sitePoint([gx+5.5,gz-.4],.95),sitePoint([gx,gz],.95)],'#b5443a',3,3);
  }
  for(const fx of [1258,1271]){
   block(fx,293,5.2,9.5,.48,.16,'#d8de3c');
   block(fx+.4,299.5,4.4,2.8,.36,.64,'#2b3e44');
   block(fx+1.0,294.2,3.2,4.5,.28,.64,'#c93e34');
   for(const s of [-.4,4.8])for(const dz of [1.5,7.2])block(fx+s,293+dz,.9,1.6,.32,.08,'#253637');
  }
  // Orange-and-white segmented windsocks near RWY 06 and RWY 24.
  for(const [wx,wz] of [[315,502],[1588,468]]){
   pole(wx,wz,.16,1.35,.06,'#dde2dc',8);
   for(let s=0;s<5;s++){
    const sx=wx+s*1.2,r=.32-s*.04;
    block(sx,wz-r*.5,1.15,r,r,1.25-r*.5,s%2===0?'#e6682e':'#f0f2ec');
   }
  }
  // RWY 06 & RWY 24 ILS Localizer antenna arrays + Glide Slope masts.
  for(const lx of [18,1678]){
   const lz=544.3-lx*.0062;
   for(let s=-16;s<=16;s+=4){
    pole(lx,lz+s,.18,.65,.06,Math.abs(s)%8===0?'#d1483b':'#ecefe8',6);
   }
   beam([lx,lz-17,.58],[lx,lz+17,.58],.045,'#d1483b');
  }
  for(const [gx,gz] of [[465,485],[1455,478]]){
   pole(gx,gz,.25,1.8,.06,'#d1483b',6);
   block(gx-1.8,gz-1.8,3.6,3.6,.45,.06,'#d7dcd6');
  }
 });

}
buildAirportDetails();
buildEnvironmentDetails();
