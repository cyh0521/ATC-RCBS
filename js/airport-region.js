// Surroundings aligned to Google Maps geography around Kinmen Shangyi Airport (RCBS).
// Uses true (East NM, North NM) coordinates transformed via the exact runway bearing (063.36°).
function buildKinmenSurroundings(){
 const coast=globalThis.RCBSCoast;
 const S=45000,brg=63.36*Math.PI/180,nmPx=993;
 const geo=([e,n])=>[963+nmPx*(e*Math.sin(brg)+n*Math.cos(brg)),538.3+nmPx*(e*Math.cos(brg)-n*Math.sin(brg))];
 const toGeo=(x,y)=>{const a=(x-963)/nmPx,r=(y-538.3)/nmPx;return [a*Math.sin(brg)+r*Math.cos(brg),a*Math.cos(brg)-r*Math.sin(brg)]};
 const mappedIslands=typeof KINMEN_OSM!=='undefined'&&KINMEN_OSM.islands?.length?KINMEN_OSM.islands:null;
 const mainCoast=mappedIslands?.[0];
 // The imported outline runs around the two seawater cells at Liaoluo.
 // Keep their embankment as a line feature and close the land at the shore.
 const basinStart=mainCoast?.findIndex(([e,n])=>e===3.8043&&n===-.9873)??-1;
 const basinEnd=mainCoast?.findIndex(([e,n])=>e===3.9224&&n===-.9808)??-1;
 const basinWall=basinStart>=0&&basinEnd>basinStart?mainCoast.slice(basinStart-1,basinEnd+1):null;
 const allIslands=(mappedIslands
  ?mappedIslands.map((poly,i)=>i===0&&basinWall?[...poly.slice(0,basinStart),...poly.slice(basinEnd)]:poly)
  :[
   [
    [-4.9,-.5],[-4.4,-1.3],[-3.0,-1.6],[-1.6,-1.2],[-.98,-.45],[.74,.32],
    [1.5,-.1],[2.7,-.4],[3.7,-1.1],[4.8,-.5],[5.3,.5],[5.0,2.0],[4.1,3.7],
    [2.7,3.5],[1.7,2.3],[.8,1.5],[-.4,1.4],[-1.6,2.4],[-3.1,3.1],[-4.1,2.2],[-4.5,.8]
   ],
   [[-7.5,-.6],[-7.2,.5],[-6.0,.8],[-5.4,.1],[-5.6,-.9],[-6.7,-1.2]]
  ]).map(poly=>{
   const pts=poly.map(geo);
   let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
   for(const [x,y] of pts){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
   return {pts,x0,x1,y0,y1};
  });
 const kinmenCoast=allIslands[0].pts;
 // Join the two satellite endpoints to the adjacent OSM segments.
 if(coast){
  for(const x of [-600,2352]){
   const i=kinmenCoast.findIndex(([u,v],j)=>{
    const [a,b]=kinmenCoast[(j+1)%kinmenCoast.length];
    return (u-x)*(a-x)<0&&Math.min(v,b)>670&&Math.max(v,b)<1300;
   });
   if(i>=0){
    kinmenCoast.splice(i+1,0,[x,coast.shoreline(x)]);
    for(const p of kinmenCoast){
     if(p[0]<x&&x<0&&x-p[0]<80&&p[1]>950)p[1]=coast.shoreline(x)+(x-p[0])*.34;
    }
   }
  }
 }
 const lieyuCoast=(allIslands[1]||allIslands[0]).pts;
 function inBoxPoly(x,y,isl){
  if(x<isl.x0||x>isl.x1||y<isl.y0||y>isl.y1)return false;
  return inPoly(x,y,isl.pts);
 }
 function inAnyKinmen(x,y){
  for(let i=0;i<allIslands.length;i++)if(inBoxPoly(x,y,allIslands[i]))return true;
  return false;
 }
 function snapToPoly(x,y,poly){
  let bestX=x,bestY=y,bestD2=1e18;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const [ax,ay]=poly[j],[bx,by]=poly[i];
   const dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy;
   const t=l2>1e-8?clamp(((x-ax)*dx+(y-ay)*dy)/l2,0,1):0;
   const px=ax+t*dx,py=ay+t*dy,d2=(x-px)**2+(y-py)**2;
   if(d2<bestD2){bestD2=d2;bestX=px;bestY=py;}
  }
  return [bestX,bestY];
 }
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
  if(coast)return coast.sample(dem,c0,r0,tc,tr);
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
 const summit=coast?.summit;
 const peak=summit?geo([summit.east,summit.north]):null;
 const sampledPeak=summit?demMeters(summit.east,summit.north):null;
 function islandElevation(x,y){
  const clamped=terrainHeight(clamp(x,-256,1904),clamp(y,0,676));
  if(x>=-256&&x<=1904&&y>=0&&y<=676)return clamped;
  const [e,n]=toGeo(x,y);
  let m=demMeters(e,n);
  if(m!==null&&sampledPeak!==null){
   const radius=Math.hypot(e-summit.east,n-summit.north)/.24;
   if(radius<1){
    const taper=1-radius*radius;
    m=Math.min(summit.metres,m+(summit.metres-sampledPeak)*taper*taper);
   }
  }
  let h;
  if(m!==null){
   if(m<=0)h=-1.48;
   else if(coast)h=coast.height(m);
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
  const base=clamped*(1-fade)+h*fade;
  if(!coast||y<432||x<-840||x>2592)return base;
  // Match the edges of the fine sand grid and fade back to the island DEM.
  const weight=clamp(1-Math.max(-600-x,x-2352,648-y,0)/240,0,1);
  const t=clamp(1-(coast.shoreline(x)-y)/62,0,1);
  return base*(1-weight)+(terrainHeight(x,648)-(1.29+terrainHeight(x,648))*t*t*(2-t))*weight;
 }
 const tint=(x,y,h,slope=0)=>{
  const mix=clamp(.4+.22*Math.sin(x*.013)*Math.cos(y*.016)+.12*Math.sin((x+y)*.03),0,1);
  if(h>13||(h>6.5&&slope>.9))return mColor('#83887e','#b2b5ac',clamp(Math.max((h-12)/16,(slope-.85)/1.3),0,1));
  if(h>5)return mColor('#385533','#5d7446',clamp((h-5)/10,0,1));
  if(h>1.4)return mColor('#4d6941','#748753',mix);
  return mColor('#6b7e4f','#969d69',mix);
 };
 siteGroup('Kinmen island terrain, beaches and Taiwan Strait',()=>{
  modelPatch([[-S,-S,-1.55],[S,-S,-1.55],[S,S,-1.55],[-S,S,-1.55]],'#154860',4);
  // Smooth coastline-clipped terrain mesh generator (eliminates stair-stepped coastal squares).
  function emitIslandMesh(isl,gStep,x0,x1,y0,y1,minH){
   const onIsl=([u,v])=>inBoxPoly(u,v,isl);
   for(let y=y0;y<y1;y+=gStep)for(let x=x0;x<x1;x+=gStep){
    if(coast&&isl===allIslands[0]&&x>=-600&&x+gStep<=2352&&y>=648&&y<1248)continue;
    if(isl===allIslands[0]&&x>=-256&&x+gStep<=1904&&y>=0&&y+gStep<=844)continue;
    const corners=[[x,y],[x+gStep,y],[x+gStep,y+gStep],[x,y+gStep]];
    const inside=corners.map(onIsl);
    if(!inside[0]&&!inside[1]&&!inside[2]&&!inside[3])continue;
    const pts=corners.map(([u,v],idx)=>{
     if(inside[idx])return [u,v,Math.max(minH,islandElevation(u,v))];
     const [su,sv]=snapToPoly(u,v,isl.pts);
     return [su,sv,-1.34];
    });
    const hs=pts.map(p=>p[2]);
    const avgH=(hs[0]+hs[1]+hs[2]+hs[3])*.25;
    const slope=Math.max(...hs)-Math.min(...hs);
    const nearShore=!inside[0]||!inside[1]||!inside[2]||!inside[3];
    const col=nearShore?'#cfc494':tint(x+gStep*.5,y+gStep*.5,avgH,slope);
    // Insert the summit in its containing cell so the mesh reaches 253 m.
    if(peak&&isl===allIslands[0]&&peak[0]>x&&peak[0]<x+gStep&&peak[1]>y&&peak[1]<y+gStep&&inside.every(Boolean)){
     const tip=[...peak,coast.height(summit.metres)];
     for(let j=0;j<4;j++)modelPatch([pts[j],pts[(j+1)%4],tip],col,7);
     continue;
    }
    modelPatch([pts[0],pts[1],pts[2]],col,7);
    modelPatch([pts[0],pts[2],pts[3]],col,7);
   }
  }
  // Main Kinmen & Lieyu (24-unit grid with exact coastline clipping).
  for(let k=0;k<Math.min(2,allIslands.length);k++){
   const isl=allIslands[k],st=24;
   emitIslandMesh(isl,st,Math.floor((isl.x0-st)/st)*st,Math.ceil((isl.x1+st)/st)*st,Math.floor((isl.y0-st)/st)*st,Math.ceil((isl.y1+st)/st)*st,-1.08);
  }
  // Dedicated high-resolution coastline-clipped meshes for all affiliated islands & islets.
  for(let k=2;k<allIslands.length;k++){
   const isl=allIslands[k],span=Math.max(isl.x1-isl.x0,isl.y1-isl.y0),st=span>140?8:5;
   emitIslandMesh(isl,st,Math.floor((isl.x0-st)/st)*st,Math.ceil((isl.x1+st)/st)*st,Math.floor((isl.y0-st)/st)*st,Math.ceil((isl.y1+st)/st)*st,-1.02);
  }
 });
 siteGroup('Xiamen, Dadeng and Fujian coastal terrain',()=>{
  if(typeof KINMEN_OSM!=='undefined'&&KINMEN_OSM.mainland?.length){
   const mainlandPolys=KINMEN_OSM.mainland.map(poly=>{
    const pts=poly.map(geo);
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(const [x,y] of pts){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
    return {pts,x0,x1,y0,y1};
   });
   const emitMainland=(isl,gStep)=>{
    const onIsl=([u,v])=>inBoxPoly(u,v,isl);
    const x0=Math.floor(isl.x0/gStep)*gStep,x1=Math.ceil(isl.x1/gStep)*gStep;
    const y0=Math.floor(isl.y0/gStep)*gStep,y1=Math.ceil(isl.y1/gStep)*gStep;
    for(let y=y0;y<y1;y+=gStep)for(let x=x0;x<x1;x+=gStep){
     const corners=[[x,y],[x+gStep,y],[x+gStep,y+gStep],[x,y+gStep]];
     const inside=corners.map(onIsl);
     if(!inside[0]&&!inside[1]&&!inside[2]&&!inside[3])continue;
     const pts=corners.map(([u,v],idx)=>{
      if(inside[idx]){
       const [e,n]=toGeo(u,v);
       // Blend the last surveyed elevations into the low coastal fringe.
       let m=demMeters(e,n);
       let fringe=0;
       if(coast && m===-5 && typeof KINMEN_DEM!=='undefined'){
        const {e0,n0,de,dn,cols,rows}=KINMEN_DEM;
        const east=clamp(e,e0,e0+de*(cols-1)),north=clamp(n,n0,n0+dn*(rows-1));
        const distance=Math.hypot(e-east,n-north);
        const weight=clamp(1-distance/3,0,1);
        m=8+(sampleDem(KINMEN_DEM,east,north)-8)*weight;
        const edge=3.5+.55*Math.sin(e*1.8+n)+.38*Math.sin(n*2.6-e);
        fringe=clamp((distance-edge+1.2)/1.2,0,1);
       }
       const h=m!==null?Math.max(-1.05,coast?coast.height(Math.max(2,m)):Math.max(2,m)/6.0-1.25):-1.0;
       return [u,v,h-(h+1.8)*fringe];
      }
      const [su,sv]=snapToPoly(u,v,isl.pts);
      return [su,sv,coast?-1.6:-1.36];
     });
     const hs=pts.map(p=>p[2]);
     const avgH=(hs[0]+hs[1]+hs[2]+hs[3])*.25;
     const slope=Math.max(...hs)-Math.min(...hs);
     const nearShore=!inside[0]||!inside[1]||!inside[2]||!inside[3];
     const col=nearShore?'#c8be93':tint(x+gStep*.5,y+gStep*.5,avgH,slope);
     modelPatch([pts[0],pts[1],pts[2]],col,7);
     modelPatch([pts[0],pts[2],pts[3]],col,7);
    }
   };
   for(const isl of mainlandPolys){
    const span=Math.max(isl.x1-isl.x0,isl.y1-isl.y0);
    emitMainland(isl,span>4000?110:(span>1200?64:28));
   }
  }
 });
 let seed=739105;
 const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 siteGroup('Woodland beyond the airfield',()=>{
  // Scattered standalone trees removed so the high-resolution dual-tier satellite ground renders cleanly.
 });
 siteGroup('Key Kinmen landmarks and causeways',()=>{
  // Juguang Tower (SW Jincheng landmark at ~24.425N, 118.319E).
  const [jx,jy]=geo([-2.30,-.23]),jb=islandElevation(jx,jy);
  volume(footprint(jx-22,jy-18,44,36),jb,jb+2.4,'#dedbd0',true);
  volume(footprint(jx-12,jy-10,24,20),jb+2.4,jb+4.8,'#b54c3c',true);
  // Jiangongyu intertidal stone causeway connecting Jincheng shore to Jiangongyu Islet.
  modelRibbon([geo([-3.04,-.10]),geo([-3.31,-.10])],6,'#bfb69b',-1.08,3);
 });
 siteGroup('Chen Jinglan Mansion, Liaoluo Port and Xiamen coast',()=>{
  // Chen Jinglan Western Mansion overlooking Chenggong Beach (~24.4426N, 118.3935E -> inland).
  const [mx,my]=geo([1.77,.82]),mb=islandElevation(mx,my);
  volume(footprint(mx-32,my-14,64,28),mb,mb+1.6,'#ecece4',true);
  volume(footprint(mx-24,my-10,48,20),mb+1.6,mb+3.0,'#f2f1e9',false);
  modelPatch([[mx-26,my-11,mb+3.0],[mx+26,my-11,mb+3.0],[mx+22,my,mb+3.9],[mx-22,my,mb+3.9]],'#b75c47');
  modelPatch([[mx-26,my+11,mb+3.0],[mx+26,my+11,mb+3.0],[mx+22,my,mb+3.9],[mx-22,my,mb+3.9]],'#a64f3c');
  volume(footprint(mx-42,my+14,84,18),mb,mb+.45,'#d6d3c6',true);
  // Real breakwaters & port piers from OSM (Shuitou Port, Liaoluo Port, Jiugong Pier, Xinhu, Fuguodun, etc.).
  if(basinWall){
   modelRibbon(basinWall.map(geo),6,'#c0bca6',-.93,3);
   modelRibbon([[3.601,-.888],[3.619,-1.032]].map(geo),5,'#c0bca6',-.93,3);
  }
  if(typeof KINMEN_OSM!=='undefined'&&KINMEN_OSM.breakwaters?.length){
   for(const bw of KINMEN_OSM.breakwaters){
    const pts=bw.map(geo);
    if(pts.length>=2)modelRibbon(pts,14,'#9aa09a',.35,3);
   }
  }else{
   const [lx,ly]=geo([3.7,-1.1]);
   volume(footprint(lx-180,ly-40,360,85),-.4,.6,'#9ea39d',true);
   modelRibbon([[lx-180,ly+60],[lx+260,ly+260],[lx+420,ly+160]],28,'#8c918b',.5);
  }
  // Kinmen Bridge (real curved alignment connecting Huxia [-3.02, 1.39] and NE Lieyu [-5.64, 0.90]) with 5 cable-stayed towers.
  const bridgePts=(typeof KINMEN_OSM!=='undefined'&&KINMEN_OSM.bridge?.length
   ?KINMEN_OSM.bridge
   :[[-5.635,.905],[-5.548,.971],[-4.410,1.223],[-3.799,1.352],[-3.094,1.392],[-3.022,1.394]]).map(geo);
  modelRibbon(bridgePts,18,'#dcdfe0',2.2,3);
  for(let k=1;k<bridgePts.length-1;k++){
   const [bx,bz]=bridgePts[k];
   const isMainTower=(k>=3&&k<=7);
   modelColumn(bx,bz,isMainTower?7:4.5,-1.5,isMainTower?11.5:3.8,isMainTower?'#eceee8':'#c8cdc7',6);
  }
  // Beiding Island white lighthouse on top of real Beiding Island DEM terrain.
  const [bx,by]=geo([7.85,-.10]),bb=Math.max(0.5,islandElevation(bx,by));
  modelColumn(bx,by,5,bb,3.4,'#f4f2ea',8);
  // Dadeng Island: Xiamen Xiang'an International Airport runways, terminal & cross-sea bridges (reclamation terrain & satellite rendered from OSM+DEM).
  modelRibbon([[-0.72,6.79],[0.92,7.87]].map(geo),18,'#4a5256',.22,3);
  modelRibbon([[-0.50,6.31],[1.25,7.51]].map(geo),18,'#4a5256',.22,3);
  const [tx,ty]=geo([-0.39,7.57]);
  volume(footprint(tx-75,ty-32,150,64),.20,1.9,'#eceff0',true);
  for(const [bs,bn,w] of [[[-0.83,8.71],[-0.83,9.55],14],[[-2.25,8.41],[-2.25,9.55],18]]){
   const a=geo(bs),b=geo(bn);
   modelRibbon([a,b],w,'#cfd3cd',1.35,3);
   for(const t of [.25,.5,.75])modelColumn(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,5,0,1.35,'#b8bdb7',6);
  }
  // Weitou Peninsula port piers, breakwater, sand spit & coastal town (NE coast).
  const [wtX,wtY]=geo([10.87,5.05]),[wsX,wsY]=geo([10.92,6.91]),[wtvx,wtvy]=geo([11.5,5.9]);
  volume(footprint(wtX-90,wtY-28,180,56),-.5,.55,'#9ea39d',true);
  modelRibbon([[wtX-60,wtY+35],[wtX-140,wtY+110]],18,'#8c918b',.45,3);
  modelRibbon([[wsX+60,wsY+30],[wsX-110,wsY-60]],24,'#d9cb9e',.15,3);
  for(let k=0;k<8;k++)volume(footprint(wtvx-70+(k%3)*55,wtvy-65+Math.floor(k/3)*48,38,30),.15,1.6+(k%3)*.6,k%2?'#c2bdb2':'#b58976',true);
  // Xiang'an New Town & Liuwudian port urban cluster.
  const [xax,xay]=geo([-6.2,9.3]);
  volume(footprint(xax-420,xay+30,180,75),-.3,.7,'#a6aba6',true);
  for(let k=0;k<15;k++)volume(footprint(xax-220+(k%5)*95,xay-110+Math.floor(k/5)*65,58,44),.15,2.4+(k%4)*1.1,k%2?'#c6cac6':'#b4bab6',true);
  // Xiamen East & South Coast: Huandao East Road, bridges, urban belt, CBD skyline & Twin Towers.
  const huandao=[[-9.6,5.8],[-9.18,4.03],[-9.02,2.89],[-9.73,2.35],[-11.42,0.79],[-13.17,-0.17],[-14.92,0.43]].map(geo);
  modelRibbon(huandao,22,'#d9c896',.12,3);
  modelRibbon(huandao,11,'#7d837f',.20,3);
  const [xbA,xbB]=[geo([-11.53,6.67]),geo([-8.91,8.59])];
  modelRibbon([xbA,xbB],16,'#d2d6d0',1.6,3);
  for(const t of [.2,.4,.6,.8])modelColumn(xbA[0]+(xbB[0]-xbA[0])*t,xbA[1]+(xbB[1]-xbA[1])*t,6,0,1.6,'#b8bdb7',6);
  const [ywA,ywB]=[geo([-15.25,0.25]),geo([-14.37,0.49])];
  modelRibbon([ywA,ywB],14,'#d2d6d0',1.25,3);
  // Broad Xiamen urban fabric along Wutong, Huangcuo, Zengcuoan & Siming.
  for(const [ce,cn,cols,rows] of [[-10.2,5.3,4,3],[-10.6,2.8,4,3],[-11.8,1.2,4,2],[-13.6,0.4,4,2]]){
   const [ux,uy]=geo([ce,cn]);
   for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const idx=r*cols+c;
    volume(footprint(ux-cols*42+c*86,uy-rows*34+r*68,54,44),.2,2.2+(idx%4)*1.1,idx%3?'#cfd5d4':'#bfc4c0',true);
   }
  }
  // Guanyinshan CBD towers (~24.496N, 118.193E).
  const [gvx,gvy]=geo([-9.18,4.03]);
  for(let k=0;k<14;k++){
   const bx=gvx-140+(k%5)*65+Math.sin(k*2)*12,bz=gvy-95+Math.floor(k/5)*72;
   volume(footprint(bx,bz,42+(k%3)*10,38+(k%2)*10),.25,4.8+(k%5)*1.4,k%3?'#cfd8dc':'#b8c6cc',true);
  }
  // Xiangshan Yacht Harbor breakwater & Exhibition Center (~24.468N, 118.183E).
  const [yhx,yhy]=geo([-9.02,2.89]),[exx,exy]=geo([-9.73,2.35]);
  modelRibbon([[yhx,yhy-40],[yhx+55,yhy],[yhx+10,yhy+45]],16,'#9ca29d',.45,3);
  volume(footprint(exx-85,exy-36,170,72),.25,2.6,'#eceff0',true);
  volume(footprint(exx+100,exy-25,44,44),.25,6.8,'#d4dade',true);
  // Shimao Straits Twin Towers (~24.436N, 118.088E).
  const [twx,twy]=geo([-14.92,0.43]);
  volume(footprint(twx-32,twy-18,26,28),.25,13.5,'#e2e8ec',true);
  volume(footprint(twx+12,twy-18,26,28),.25,13.5,'#e2e8ec',true);
 });
 globalThis.RCBSTerrain={elevation:islandElevation,onLand:inAnyKinmen};
}
