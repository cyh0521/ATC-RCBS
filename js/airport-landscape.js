// Entire environment is authored geometry. This module has no raster assets.
const forestRoads=[[[0,142],[127,104],[214,70],[248,0]],[[210,72],[260,156],[321,240],[400,287],[521,290],[626,249],[699,237],[840,233],[980,230],[1050,263],[1096,263],[1122,217],[1140,164],[1180,149],[1266,151]],[[697,238],[721,155],[770,82],[810,0]],[[321,240],[281,314],[224,344],[170,345],[0,350]],[[530,290],[559,220],[595,180]]];
const mColor=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
function modelPatch(points,c,mat=0){face(points.map(([x,z,h])=>sitePoint([x,z],h)),c,3,mat)}
function modelRibbon(points,width,c,height){
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.0001)continue;
  const dx=-(b[1]-a[1])/l*width/2,dz=(b[0]-a[0])/l*width/2;
  const p=[[a[0]+dx,a[1]+dz],[b[0]+dx,b[1]+dz],[b[0]-dx,b[1]-dz],[a[0]-dx,a[1]-dz]];
  modelPatch(p.map(([x,z])=>[x,z,typeof height==='function'?height(x,z):height]),c);
 }
}
function modelEllipsoid(x,z,y,rx,rz,ry,c,sides=10,rings=6){
 const point=(a,b)=>{const phi=-Math.PI/2+Math.PI*b/rings,theta=a*2*Math.PI/sides;return sitePoint([x+rx*Math.cos(phi)*Math.cos(theta),z+rz*Math.cos(phi)*Math.sin(theta)],y+ry*Math.sin(phi))};
 for(let r=0;r<rings;r++)for(let j=0;j<sides;j++){
  const col=mColor(c,'#a2b47d',.06*(1+Math.sin(j*2.4+r)));
  if(r===0)face([point(j,0),point(j+1,1),point(j,1)],col);
  else if(r===rings-1)face([point(j,r),point(j+1,r),point(j,r+1)],col);
  else face([point(j,r),point(j+1,r),point(j+1,r+1),point(j,r+1)],col);
 }
}
function modelColumn(x,z,r,base,height,c,sides=10){
 const p=Array.from({length:sides},(_,j)=>[x+r*Math.cos(j*2*Math.PI/sides),z+r*Math.sin(j*2*Math.PI/sides)]);
 volume(p,base,base+height,c,false);face(p.map(p=>sitePoint(p,base+height)),c);
}
function buildLandscape(){
 // Subdivided land and graded infield: physical relief with vertex colours.
 const nx=220,nz=94;
 const point=(i,j)=>{const x=1672*i/nx,z=685*j/nz;return [x,z,terrainHeight(x,z)]};
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const p=[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],x=p[0][0],z=p[0][1];
  const mix=.35+.18*Math.sin(x*.027)*Math.sin(z*.031)+.08*Math.sin(x*.15+z*.13);
  const c=z<335?mColor('#425b3c','#6c7d4b',mix):mColor('#748254','#a6a572',mix);
  modelPatch([p[0],p[1],p[2]],c);modelPatch([p[0],p[2],p[3]],c);
 }
 // A single mesh spans the airport and its surroundings at the tidal interface.
 const xs=[-2400];
 for(let x=-2380;x<0;x+=24)xs.push(x);
 for(let i=0;i<=260;i++)xs.push(1672*i/260);
 for(let x=1696;x<4072;x+=24)xs.push(x);
 xs.push(4072);
 const water=(x,z)=>-1.29+.10*Math.sin(z*.52+x*.032)+.055*Math.sin(x*.24+z*.31);
 for(let i=1;i<xs.length;i++){
  const a=xs[i-1],b=xs[i];
  for(let row=0;row<18;row++){
   const point=(x,t)=>[x,675+(coastLine(x)-675)*t,-.12-1.12*t+.21*Math.sin(t*Math.PI)*Math.sin(x*.045+t*18)];
   const t=row/18,n=(row+1)/18;
   modelPatch([point(a,t),point(b,t),point(b,n),point(a,n)],mColor('#e0cfa5','#b7a885',Math.max(0,(t-.62)*1.9)));
  }
  for(let row=0;row<=64;row++){
   const point=(x,j)=>{const z=j>64?3250:coastLine(x)+j*3.3;return [x,z,j>64?-1.29:water(x,z)]};
   modelPatch([point(a,row),point(b,row),point(b,row+1),point(a,row+1)],mColor('#57a9a5','#15475e',row/64),4);
  }
  for(let row=0;row<4;row++){
   const waveZ=(x,w)=>coastLine(x)+6+row*18+4.5*Math.sin(x*.011+row*1.4)+w*(2.8-row*.45);
   const point=(x,w)=>{const z=waveZ(x,w);return [x,z,water(x,z)+.12]};
   modelPatch([point(a,0),point(b,0),point(b,1),point(a,1)],['#e5efe9','#cbe0d9','#8fc4be','#72b1b0'][row]);
  }
 }

}
function buildEnvironmentDetails(){
 let seed=73019;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 const roadDistance=(x,z)=>Math.min(...forestRoads.flatMap(p=>p.slice(1).map((b,i)=>{const a=p[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)})));
 siteGroup('Modeled woodland roads, shoulders and road paint',()=>{
  for(const route of forestRoads){
   const points=[];
   for(let i=1;i<route.length;i++){const a=route[i-1],b=route[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4);for(let j=0;j<n;j++)points.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}points.push(route.at(-1));
   modelRibbon(points,11,'#b0b0a0',(x,z)=>terrainHeight(x,z)+.025);
   modelRibbon(points,8,'#636e6b',(x,z)=>terrainHeight(x,z)+.05);
   for(let i=1;i<points.length;i+=4)modelRibbon(points.slice(i-1,i+1),.45,'#dad9c0',(x,z)=>terrainHeight(x,z)+.075);
  }
 });
 // Distributed solid trees, with trunks, branching limbs and lobed crowns.
 for(let cluster=0;cluster<8;cluster++)siteGroup('Solid forest trees sector '+(cluster+1),()=>{
  for(let i=0;i<480;i++){
   const x=cluster*209+rand()*209,z=rand()*415;
   if((x>730&&z>335)||(x>812&&z>227)||(x>1110&&x<1558&&z>65)||(x>515&&x<625&&z>130&&z<260)||roadDistance(x,z)<10)continue;
   const base=terrainHeight(x,z),r=5.3+rand()*3.7,h=1.6+rand()*1.7;
   modelColumn(x,z,.45,base,h,'#655d48',7);
   for(let k=0;k<4;k++){
    const ang=k*2.4,xx=x+Math.cos(ang)*r*.46,zz=z+Math.sin(ang)*r*.46;
    modelEllipsoid(xx,zz,base+h+.18+k*.11,r*.75,r*.72,.63+rand()*.35,['#365c3b','#4c6b40','#5e7848','#426c4c'][i%4],10,5);
   }
  }
 });
 siteGroup('Airfield grass tufts and dune vegetation',()=>{
  for(let i=0;i<13500;i++){
   const x=rand()*1672,z=413+rand()*261;
   if(z>505&&z<576||[780,1027,1410,1623].some(u=>Math.abs(u-x)<24))continue;
   const base=terrainHeight(x,z),h=.025+rand()*.1,c=['#738755','#899866','#a6a36b'][i%3];
   face([sitePoint([x-.4,z],base),sitePoint([x,z],base+h),sitePoint([x+.4,z+.3],base)],c);
   face([sitePoint([x,z-.35],base),sitePoint([x+.1,z],base+h*.8),sitePoint([x,z+.4],base)],c);
  }
  for(let i=0;i<460;i++){
   const x=rand()*1672,z=650+rand()*30;
   modelEllipsoid(x,z,.02,1+rand()*1.5,1+rand(),.16+rand()*.16,'#78845b',7,4);
  }
  for(const [sx,sz,sr] of [[140,615,7],[290,605,8],[640,612,6],[910,600,7.5],[1020,618,6.5],[1190,610,7]]){
   for(let k=0;k<3;k++)modelEllipsoid(sx+k*5-5,sz+(k%2)*3,.22,sr*.7,sr*.6,.65+k*.1,k%2?'#466441':'#577248',8,4);
  }
 });
 function hangarDetails(buildings){
  for(const [x,z,w,d,h] of buildings){
   for(let j=0;j<3;j++){
    const xx=x+3+j*w/3.2;
    face([sitePoint([xx,z+d+.25],.15),sitePoint([xx+w/4,z+d+.25],.15),sitePoint([xx+w/4,z+d+.25],h*.82),sitePoint([xx,z+d+.25],h*.82)],'#647d80',3,2);
    for(let r=1;r<7;r++)modelRibbon([[xx,z+d+.3],[xx+w/4,z+d+.3]],.3,'#a5b5b0',h*.82*r/7);
   }
   for(let xx=x+1;xx<x+w;xx+=2.5)modelRibbon([[xx,z],[xx,z+d]],.22,'#e4e2d1',h+.035);
  }
 }
 siteGroup('West apron legacy doors',()=>hangarDetails([[898,255,62,22,1.8],[855,262,39,16,1.15]]));
 siteGroup('Service hangar doors, wall panels and roof seams',()=>hangarDetails([[1240,143,20,53,2.2],[1266,145,21,40,1.9]]));
 terminalGroup('Terminal landside facade, entrance canopy and stairs',()=>{
  for(let i=0;i<38;i++){
   const x=1325+i*5.2,z=236-i*.73;
   face([sitePoint([x,z-.2],.3),sitePoint([x+4.8,z-.87],.3),sitePoint([x+4.8,z-.87],1.45),sitePoint([x,z-.2],1.45)],'#527f8c',3,2);
  }
  for(let i=0;i<18;i++)modelColumn(1341+i*9.3,222-i*.72,.35,0,1.45,'#b8c1b8',8);
  volume([[1337,220],[1508,205],[1509,211],[1338,226]],1.41,1.55,'#ced5cb');
  for(let j=0;j<6;j++)box(siteX(1411),siteZ(208-j*1.2),6, .2,.055*(j+1),['#bec5bb','#a0aea4','#8f9e95']);
 });
 siteGroup('Drainage channels and ground equipment shelters',()=>{
  for(const z of [445,615]){
   modelRibbon([[40,z],[1625,z-4]],2.4,'#687968',-.045);
   modelRibbon([[40,z],[1625,z-4]],.8,'#3a5956',-.025);
  }
  for(const [x,z] of [[324,330],[384,333],[1343,584],[1390,603]]){
   box(siteX(x),siteZ(z),2.4,1.2,.85,['#ced2c5','#a4b2a6','#8a9b90']);
   for(let j=0;j<5;j++)box(siteX(x+j*2.4),siteZ(z)+1.205,.025,.012,.5,['#5b6b64','#5b6b64','#5b6b64'],.18);
  }
 });
}

