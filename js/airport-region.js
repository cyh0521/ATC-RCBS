// Surroundings aligned to Google Maps geography around Kinmen Shangyi Airport (RCBS).
// Uses true (East NM, North NM) coordinates transformed via the exact runway bearing (063.36°).
function buildKinmenSurroundings(){
 const S=45000,brg=63.36*Math.PI/180,nmPx=993;
 const geo=([e,n])=>[963+nmPx*(e*Math.sin(brg)+n*Math.cos(brg)),538.3+nmPx*(e*Math.cos(brg)-n*Math.sin(brg))];
 const toGeo=(x,y)=>{const a=(x-963)/nmPx,r=(y-538.3)/nmPx;return [a*Math.sin(brg)+r*Math.cos(brg),a*Math.cos(brg)-r*Math.sin(brg)]};
 const kinmenCoast=(typeof KINMEN_OSM!=='undefined'&&KINMEN_OSM.islands?.[0]
  ?KINMEN_OSM.islands[0]
  :[
   [-4.9,-.5],[-4.4,-1.3],[-3.0,-1.6],[-1.6,-1.2],[-.98,-.45],[.74,.32],
   [1.5,-.1],[2.7,-.4],[3.7,-1.1],[4.8,-.5],[5.3,.5],[5.0,2.0],[4.1,3.7],
   [2.7,3.5],[1.7,2.3],[.8,1.5],[-.4,1.4],[-1.6,2.4],[-3.1,3.1],[-4.1,2.2],[-4.5,.8]
  ]).map(geo);
 const lieyuCoast=(typeof KINMEN_OSM!=='undefined'&&KINMEN_OSM.islands?.[1]
  ?KINMEN_OSM.islands[1]
  :[[-7.5,-.6],[-7.2,.5],[-6.0,.8],[-5.4,.1],[-5.6,-.9],[-6.7,-1.2]]).map(geo);
 function inPoly(x,y,poly){
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const [xi,yi]=poly[i],[xj,yj]=poly[j];
   if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))inside=!inside;
  }
  return inside;
 }
 function sampleDem(dem,e,n){
  const {e0,n0,de,dn,cols,rows,data}=dem;
  if(e<e0||e>e0+(cols-1)*de||n<n0||n>n0+(rows-1)*dn)return null;
  const fc=clamp((e-e0)/de,0,cols-1.001),fr=clamp((n-n0)/dn,0,rows-1.001);
  const c0=Math.floor(fc),r0=Math.floor(fr),tc=fc-c0,tr=fr-r0;
  // Smoothstep weights eliminate linear grid creases (Mach bands) on slopes.
  const sc=tc*tc*(3-2*tc),sr=tr*tr*(3-2*tr);
  const h00=data[r0*cols+c0],h10=data[r0*cols+c0+1],h01=data[(r0+1)*cols+c0],h11=data[(r0+1)*cols+c0+1];
  return (h00*(1-sc)+h10*sc)*(1-sr)+(h01*(1-sc)+h11*sc)*sr;
 }
 function demMeters(e,n){
  if(typeof KINMEN_DEM_HI!=='undefined'){const hi=sampleDem(KINMEN_DEM_HI,e,n);if(hi!==null)return hi;}
  if(typeof KINMEN_DEM!=='undefined'){const lo=sampleDem(KINMEN_DEM,e,n);if(lo!==null)return lo;return -5;}
  return null;
 }
 function islandElevation(x,y){
  const clamped=terrainHeight(clamp(x,-256,1904),clamp(y,0,676));
  if(x>=-256&&x<=1904&&y>=0&&y<=676)return clamped;
  const [e,n]=toGeo(x,y);
  const m=demMeters(e,n);
  let h;
  if(m!==null){
   if(m<=0)h=-1.48;
   else if(m<=15)h=m/7.2-1.36;
   else{
    const ridge=.45*Math.sin(e*9.5+n*7.2)*Math.cos(n*8.3-e*5.1)+.22*Math.sin(e*21-n*17);
    h=(15/7.2-1.36)+(m-15)/4.4+ridge*Math.min(1,(m-15)/25);
   }
  }else{
   const taiwu=34*Math.exp(-((e-2.2)**2/.45+(n-1.2)**2/.32))+20*Math.exp(-((e-1.6)**2/.35+(n-1.5)**2/.28));
   const midRidge=9*Math.exp(-((e-.2)**2/2.8+(n-.9)**2/.9));
   const westHills=7*Math.exp(-((e+3.2)**2/1.6+(n-.4)**2/1.8));
   const lieyuHill=14*Math.exp(-((e+6.4)**2/.55+(n+.2)**2/.42));
   const undulate=2.2+1.8*Math.sin(e*2.3)*Math.cos(n*2.1);
   h=Math.max(.12,taiwu+midRidge+westHills+lieyuHill+undulate);
  }
  const dx=Math.max(0,-256-x,x-1904),dy=Math.max(0,-y,y-676);
  const fade=clamp(Math.hypot(dx,dy)/240,0,1);
  return clamped*(1-fade)+h*fade;
 }
 const tint=(x,y,h,slope=0)=>{
  const mix=clamp(.4+.22*Math.sin(x*.013)*Math.cos(y*.016)+.12*Math.sin((x+y)*.03),0,1);
  if(h>16||(h>7&&slope>1.15))return mColor('#7b8076','#a8aba2',clamp(Math.max((h-14)/16,(slope-1.0)/1.4),0,1));
  if(h>5)return mColor('#385533','#5d7446',clamp((h-5)/11,0,1));
  if(h>1.4)return mColor('#4d6941','#748753',mix);
  return mColor('#6b7e4f','#969d69',mix);
 };
 siteGroup('Kinmen island terrain, beaches and Taiwan Strait',()=>{
  modelPatch([[-S,-S,-1.55],[S,-S,-1.55],[S,S,-1.55],[-S,S,-1.55]],'#154860',4);
  // High-res z13 DEM + OSM coastline terrain mesh across Kinmen & Lieyu (watertight down to seabed).
  const step=24;
  const onLand=([u,v])=>inPoly(u,v,kinmenCoast)||inPoly(u,v,lieyuCoast);
  for(let y=-4100;y<3700;y+=step)for(let x=-7000;x<7700;x+=step){
   if(x>=-256&&x+step<=1904&&y>=0&&y+step<=844)continue;
   const corners=[[x,y],[x+step,y],[x+step,y+step],[x,y+step]];
   if(!corners.some(onLand))continue;
   const pts=corners.map(([u,v])=>[u,v,onLand([u,v])?Math.max(-1.30,islandElevation(u,v)):-1.65]);
   const cx=x+step*.5,cy=y+step*.5;
   const hs=pts.map(p=>p[2]);
   const avgH=(hs[0]+hs[1]+hs[2]+hs[3])*.25;
   const slope=Math.max(...hs)-Math.min(...hs);
   const nearShore=pts.some(p=>p[2]<-1.15);
   const col=nearShore?'#cfc494':tint(cx,cy,avgH,slope);
   modelPatch([pts[0],pts[1],pts[2]],col,7);
   modelPatch([pts[0],pts[2],pts[3]],col,7);
  }
  // Real lakes and reservoirs from OSM.
  if(typeof KINMEN_OSM!=='undefined'&&KINMEN_OSM.lakes?.length){
   for(const lake of KINMEN_OSM.lakes){
    const pts=lake.map(p=>{const [lx,ly]=geo(p);return [lx,ly,islandElevation(lx,ly)+.14]});
    modelPatch(pts,'#35737f',4);
   }
  }else{
   modelPatch([[-4.1,1.6],[-3.6,2.0],[-3.4,1.3],[-3.9,1.0]].map(([e,n])=>[...geo([e,n]),.16]),'#35737f',4);
   modelPatch([[2.2,.1],[2.6,.1],[2.6,-.25],[2.2,-.25]].map(([e,n])=>[...geo([e,n]),.16]),'#35737f',4);
  }
 });
 siteGroup('Xiamen, Dadeng and Fujian coastal terrain',()=>{
  if(typeof KINMEN_DEM==='undefined')return;
  const s=.14;
  for(let n=-3.0;n<12.0;n+=s)for(let e=-16.0;e<14.0;e+=s){
   if(e>=-8.3&&e<=6.5&&n>=-2.8&&n<=6.15&&!(e<-6.4&&n>1.6))continue;
   const cs=[[e,n],[e+s,n],[e+s,n+s],[e,n+s]];
   const ms=cs.map(([ce,cn])=>demMeters(ce,cn));
   if(ms.every(m=>m<=2.0))continue;
   const gpts=cs.map(([ce,cn])=>geo([ce,cn]));
   if(gpts.some(([px,py])=>inPoly(px,py,kinmenCoast)||inPoly(px,py,lieyuCoast)))continue;
   const pts=gpts.map(([px,py],k)=>[px,py,ms[k]<=2.0?-1.65:ms[k]/7.2-1.36]);
   const avgH=(pts[0][2]+pts[1][2]+pts[2][2]+pts[3][2])*.25;
   const nearShore=ms.some(m=>m<=2.0);
   const col=nearShore?'#c8be93':tint(pts[0][0],pts[0][1],avgH);
   modelPatch([pts[0],pts[1],pts[2]],col,7);
   modelPatch([pts[0],pts[2],pts[3]],col,7);
  }
 });
 let seed=739105;
 const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 siteGroup('Woodland beyond the airfield',()=>{
  const tree=(x,y,h,r,c)=>{
   modelColumn(x,y,.9,h-.4,1.2,'#5e5340',6);
   modelEllipsoid(x,y,h+1.0,r,r*.86,1.15+random()*.45,c,8,5);
   modelEllipsoid(x+r*.32,y-r*.22,h+.75,r*.68,r*.64,.95,c==='#355031'?'#42603d':'#4d6b43',8,5);
  };
  for(let n=0;n<2800;n++){
   const e=-5.6+random()*11.2,nLat=-1.8+random()*5.6;
   const [x,y]=geo([e,nLat]);
   if((x>-256&&x<1904&&y>=0&&y<700)||!inPoly(x,y,kinmenCoast))continue;
   const h=islandElevation(x,y);
   if(h>16||h<-.8||Math.sin(e*2.1+nLat*2.4)+Math.cos(nLat*2.8-e*1.3)<-.4)continue;
   const r=4.2+random()*4.8;
   tree(x,y,h,r,n%3?'#42603d':'#355031');
  }
  for(let n=0;n<340;n++){
   const e=-7.8+random()*2.5,nLat=-1.3+random()*2.2;
   const [x,y]=geo([e,nLat]);
   if(!inPoly(x,y,lieyuCoast))continue;
   const h=islandElevation(x,y);
   if(h<-.8)continue;
   const r=4.0+random()*4.2;
   tree(x,y,h,r,'#405c3a');
  }
 });
 siteGroup('Approach roads, Minnan villages, Jincheng and Shanwai towns',()=>{
  // Minnan red-tiled villages in true geo coordinates (only on dry land inside coastline).
  for(const gPt of [[-1.3,-.3],[-2.1,-1.8],[-3.3,-1.2],[.1,.9],[1.5,.1],[2.0,.7],[3.6,2.1],[-6.3,-.2],[-5.8,-.6],[4.2,.3]]){
   const [cx,cy]=geo(gPt);
   const onIsland=p=>inPoly(p[0],p[1],kinmenCoast)||inPoly(p[0],p[1],lieyuCoast);
   if(!onIsland([cx,cy])||!onIsland([cx+160,cy+50]))continue;
   for(let row=0;row<3;row++){
    const y=cy+row*30;
    modelRibbon([[cx-23,y+20],[cx+170,y+17]],6,'#999684',(x,z)=>islandElevation(x,z)+.18);
    for(let k=0;k<7;k++){
     const x=cx+k*24+random()*3,z=y+random()*2,b=islandElevation(x,z),w=12+random()*6,d=9+random()*4;
     volume(footprint(x,z,w,d),b,b+.95,'#c3b49e',false);
     const color=k%3?'#b55442':'#c2634b';
     for(const end of [z,z+d])modelPatch([[x,end,b+.95],[x+w,end,b+.95],[x+w,z+d/2,b+1.53],[x,z+d/2,b+1.53]],color);
     modelRibbon([[x,z+d/2],[x+w,z+d/2]],1.1,'#dfd8c8',b+1.56);
    }
   }
  }
  // Jincheng Town (SW urban hub) and Shanwai/Jinhu Town (East urban hub).
  for(const [gPt,cols,rows] of [[[-3.4,-.1],8,5],[[2.3,.0],6,4]]){
   const [tx,ty]=geo(gPt);
   for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const bx=tx+c*52+random()*10,bz=ty+r*48+random()*10,b=islandElevation(bx,bz);
    const bh=1.8+random()*2.8,bw=24+random()*14,bd=20+random()*12;
    volume(footprint(bx,bz,bw,bd),b,b+bh,c%2?'#d6d3c9':'#c2c6c0',true);
   }
  }
  // Juguang Tower (SW Jincheng landmark).
  const [jx,jy]=geo([-3.3,-.6]),jb=islandElevation(jx,jy);
  volume(footprint(jx-22,jy-18,44,36),jb,jb+2.4,'#dedbd0',true);
  volume(footprint(jx-12,jy-10,24,20),jb+2.4,jb+4.8,'#b54c3c',true);
  // Major Kinmen arterial roads from OSM.
  const osmRoads=typeof KINMEN_OSM!=='undefined'&&KINMEN_OSM.roads?.length
   ?KINMEN_OSM.roads
   :[
    [[-4.8,-.5],[-3.3,-.3],[-2.2,-.9],[-1.2,-.3],[0,.1]],
    [[.6,.3],[1.5,.0],[2.4,-.1],[3.6,-.9]],
    [[-3.6,.3],[-1.6,.5],[.1,.9],[2.0,.7],[3.6,1.5]]
   ];
  for(const geoRoad of osmRoads){
   const pts=geoRoad.map(geo).filter(([x,y])=>!(x>-256&&x<1904&&y>0&&y<676));
   if(pts.length>=2)modelRibbon(pts,9,'#8d9184',(x,z)=>islandElevation(x,z)+.16);
  }
 });
 siteGroup('Chen Jinglan Mansion, Liaoluo Port and Xiamen coast',()=>{
  // Chen Jinglan Western Mansion overlooking Chenggong Beach.
  const [mx,my]=geo([1.3,-.05]),mb=islandElevation(mx,my);
  volume(footprint(mx-32,my-14,64,28),mb,mb+1.6,'#ecece4',true);
  volume(footprint(mx-24,my-10,48,20),mb+1.6,mb+3.0,'#f2f1e9',false);
  modelPatch([[mx-26,my-11,mb+3.0],[mx+26,my-11,mb+3.0],[mx+22,my,mb+3.9],[mx-22,my,mb+3.9]],'#b75c47');
  modelPatch([[mx-26,my+11,mb+3.0],[mx+26,my+11,mb+3.0],[mx+22,my,mb+3.9],[mx-22,my,mb+3.9]],'#a64f3c');
  volume(footprint(mx-42,my+14,84,18),mb,mb+.45,'#d6d3c6',true);
  // Liaoluo Port piers and breakwater (SE cape).
  const [lx,ly]=geo([3.7,-1.1]);
  volume(footprint(lx-180,ly-40,360,85),-.4,.6,'#9ea39d',true);
  modelRibbon([[lx-180,ly+60],[lx+260,ly+260],[lx+420,ly+160]],28,'#8c918b',.5);
  // Kinmen Bridge connecting Shuitou (-4.9,-0.5) and Lieyu (-5.5,-0.1).
  const bStart=geo([-4.85,-.5]),bEnd=geo([-5.5,-.05]);
  modelRibbon([bStart,bEnd],18,'#d7dbd5',2.0);
  for(let k=1;k<=4;k++){
   const t=k/5,bx=bStart[0]+(bEnd[0]-bStart[0])*t,bz=bStart[1]+(bEnd[1]-bStart[1])*t;
   modelColumn(bx,bz,9,0,5.5,'#e2e5de',6);
  }
  // Beiding Island (tiny rocky islet east of Liaoluo with white lighthouse).
  const [bx,by]=geo([7.8,-.15]);
  modelEllipsoid(bx,by,-1.1,65,42,2.4,'#7a7567',10,5);
  modelColumn(bx,by,5,1.0,2.8,'#f0eee6',8);
  // Xiamen Island skyline blocks in NW distance.
  for(let k=0;k<12;k++){
   const [x,z]=geo([-9.2-k*.25,1.8+Math.sin(k)*.6]);
   volume(footprint(x,z,80,70),.25,3.5+(k%4)*1.8,'#c8cec9',true);
  }
 });
}
