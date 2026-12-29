// Entire environment is authored geometry. This module has no raster assets.
const forestRoads=[[[0,142],[127,104],[214,70],[248,0]],[[210,72],[260,156],[321,240],[400,287],[521,290],[626,249],[699,237],[840,233],[980,230],[1050,263],[1096,263],[1122,217],[1140,164],[1180,149],[1266,151]],[[697,238],[721,155],[770,82],[810,0]],[[321,240],[281,314],[224,344],[170,345],[0,350]],[[530,290],[559,220],[595,180]]];
const mColor=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
function modelPatch(points,c,mat=0){face(points.map(([x,z,h])=>sitePoint([x,z],h)),c,3,mat)}
function modelRibbon(points,width,c,height,mat=0){
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.0001)continue;
  const dx=-(b[1]-a[1])/l*width/2,dz=(b[0]-a[0])/l*width/2;
  const p=[[a[0]+dx,a[1]+dz],[b[0]+dx,b[1]+dz],[b[0]-dx,b[1]-dz],[a[0]-dx,a[1]-dz]];
  modelPatch(p.map(([x,z])=>[x,z,typeof height==='function'?height(x,z):height]),c,mat);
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
 const nx=288,nz=94;
 const point=(i,j)=>{const x=-256+2160*i/nx,z=(globalThis.RCBSCoast?648:676)*j/nz;return [x,z,terrainHeight(x,z)]};
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const p=[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)];
  modelPatch([p[0],p[1],p[2]],'#838355',10);
  modelPatch([p[0],p[2],p[3]],'#838355',10);
 }
 // A single mesh spans the airport and its surroundings at the tidal interface.
 const xs=[-2400];
 for(let x=-2380;x<0;x+=24)xs.push(x);
 for(let i=0;i<=260;i++)xs.push(1672*i/260);
 for(let x=1696;x<4072;x+=24)xs.push(x);
 xs.push(4072);
 if(globalThis.RCBSCoast)xs.splice(0,xs.length,...RCBS_SHORE_NM.map((_,i)=>-600+i*4));
 // The regional sea datum is exaggerated relative to the airport. Blend
 // back to it offshore and at both OSM joins, not across the narrow beach.
 const ultra=!!globalThis.RCBSCoast;
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
 const localWeight=x=>smooth(Math.min(x+600,2352-x)/515);
 const water=(x,z)=>{
  if(!ultra)return -1.29+.10*Math.sin(z*.52+x*.032)+.055*Math.sin(x*.24+z*.31);
  const d=z-coastLine(x);
  const swell=.026*Math.sin(x*.087+z*.17)+.019*Math.sin(x*.143-z*.092);
  return -1.29+localWeight(x)*(1-smooth(d/1350))*(1.238+swell*smooth(d/30));
 };
 for(let i=1;i<xs.length;i++){
  const a=xs[i-1],b=xs[i];
  if(!ultra&&a>1100&&b<1800){
   const wall=(x,d,h)=>[x,650+Math.min(55,Math.max(0,x-1706)*.95)+d,h];
   modelPatch([wall(a,0,.02),wall(b,0,.02),wall(b,3,.04),wall(a,3,.04)],'#c1bda7');
   modelPatch([wall(a,3,.04),wall(b,3,.04),wall(b,13,-.085),wall(a,13,-.085)],i%3?'#827f71':'#918d7e');
  }
  function beachHeight(x,t){
   const shore=coastLine(x),edge=water(x,shore);
   if(!ultra)return -.09+(edge+.09)*t+.21*Math.sin(t*Math.PI)*Math.sin(x*.045+t*18);
   const u=Math.max(0,1-(1-t)*(shore-648)/Math.min(shore-648,62));
   const top=terrainHeight(x,648);
   const grade=u+(1-localWeight(x))*(u*u*(2-u)-u);
   return top+(edge-top)*grade;
  }
  const start=ultra?648:676;
  function beachPoint(x,t){return [x,start+(coastLine(x)-start)*t,beachHeight(x,t)];}
  function beachNormal([x,z]){
   const sample=(u,v)=>beachHeight(u,(v-start)/(coastLine(u)-start));
   const dx=(sample(x+.5,z)-sample(x-.5,z))/siteScale;
   const dz=(sample(x,z+.5)-sample(x,z-.5))/siteScale;
   const size=Math.hypot(dx,1,dz);
   return [-dx/size,1/size,-dz/size,1];
  }
  for(let row=0;row<18;row++){
   const t=row/18,n=(row+1)/18;
   const patch=[beachPoint(a,t),beachPoint(b,t),beachPoint(b,n),beachPoint(a,n)];
   if(ultra){
    face(patch.map(([x,z,h])=>sitePoint([x,z],h)),'#838355',3,10,
     {normalHints:patch.map(beachNormal)});
   }else modelPatch(patch,mColor('#e0cfa5','#b7a885',Math.max(0,(t-.62)*1.9)));
  }
  const rows=ultra?38:64;
  for(let row=0;row<=rows;row++){
   const point=(x,j)=>{const z=j>rows?3250:coastLine(x)+(ultra?j*5+Math.max(0,j-28)**2*12:j*3.3);return [x,z,j>rows?-1.29:water(x,z)]};
   modelPatch([point(a,row),point(b,row),point(b,row+1),point(a,row+1)],mColor('#57a9a5','#15475e',row/rows),4);
  }
 }
}
function buildEnvironmentDetails(){
 const crown=globalThis.RCBSVegetation?.crown || modelEllipsoid;
 let seed=73019;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 const roadDistance=(x,z)=>Math.min(...forestRoads.flatMap(p=>p.slice(1).map((b,i)=>{const a=p[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)})));
 siteGroup('Modeled woodland roads, shoulders and road paint',()=>{
  for(const route of forestRoads){
   const points=[];
   for(let i=1;i<route.length;i++){const a=route[i-1],b=route[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4);for(let j=0;j<n;j++)points.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}points.push(route.at(-1));
   modelRibbon(points,6.8,'#b0b0a0',(x,z)=>terrainHeight(x,z)+.025);
   modelRibbon(points,5.0,'#636e6b',(x,z)=>terrainHeight(x,z)+.05);
   for(let i=1;i<points.length;i+=4)modelRibbon(points.slice(i-1,i+1),.32,'#dad9c0',(x,z)=>terrainHeight(x,z)+.075);
  }
 });
 // Distributed solid trees: ~65% dusty pine-green Casuarina windbreaks + ~35% warm-olive Acacia/broadleaf.
 const forestPalette=['#456650','#4d7055','#3f614c','#54785a','#4a6c52','#5b7c42','#668747','#53753f'];
 for(let cluster=0;cluster<8;cluster++)siteGroup('Solid forest trees sector '+(cluster+1),()=>{
  for(let i=0;i<300;i++){
   const x=cluster*209+rand()*209,z=rand()*415;
   if((x>745&&z>358)||(x>795&&x<840&&z>340)||(x>1330&&x<1620&&z>235)||(x>515&&x<605&&z>195&&z<290)||roadDistance(x,z)<10)continue;
   const base=terrainHeight(x,z),kind=rand();
   const col=forestPalette[Math.floor(rand()*forestPalette.length)];
   if(kind<.18){
    // Tall slender accent tree (natural proportions, stacked puffs).
    const r=3.6+rand()*2.2,h=(1.7+rand()*1.5)*1.3;
    modelColumn(x,z,.26,base,h,'#5a4e3b',7);
    crown(x,z,base+h*.78,r*.92,r*.88,.62+rand()*.28,col,10,5);
    crown(x+(rand()-.5)*r*.30,z+(rand()-.5)*r*.30,base+h+.72+rand()*.32,r*.72,r*.68,.58+rand()*.25,col,10,5);
   }else if(kind<.80){
    // Wide, fluffy subtropical broadleaf tree (wider than tall, undulating multi-puff canopy).
    const r=5.4+rand()*4.2,h=(1.0+rand()*1.3)*1.3;
    modelColumn(x,z,.32,base,h,'#5e523e',7);
    for(let k=0;k<3;k++){
     const ang=k*2.094+rand()*.6,xx=x+Math.cos(ang)*r*.38,zz=z+Math.sin(ang)*r*.38;
     crown(xx,zz,base+h+.15+k*.10,r*.86,r*.82,.52+rand()*.28,col,10,5);
    }
    crown(x+(rand()-.5)*r*.22,z+(rand()-.5)*r*.22,base+h+.68+rand()*.26,r*.68,r*.65,.48+rand()*.24,col,10,5);
   }else{
    // Compact low sapling / dense shrub hugging the ground.
    const r=3.4+rand()*2.8,h=(.32+rand()*.42)*1.3;
    modelColumn(x,z,.20,base,h,'#594d3b',5);
    crown(x,z,base+h+.20,r*.92,r*.88,.42+rand()*.22,col,8,4);
   }
  }
 });
 siteGroup('Western woodland and coastal windbreak',()=>{
  let seed=617;
  const pick=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const coastPalette=['#41634e','#4a6d53','#3e5f4a','#527458','#486a50','#597942','#638246'];
  function tree(x,z,r){
   const kind=pick();
   const leaf=coastPalette[Math.floor(pick()*coastPalette.length)];
   if(kind<.18){
    // Occasional taller accent tree breaking up the windbreak roofline.
    const h=(.55+r*.15)*1.3;
    modelColumn(x,z,.22,-.09,h,'#594937',5);
    crown(x,z,h*.85,r*.88,r*.84,r*.16,leaf,7,4);
    crown(x+r*.14,z-r*.10,h+r*.18,r*.66,r*.62,r*.15,leaf,6,4);
   }else if(kind<.82){
    // Wide, fluffy broadleaf cluster with varied heights.
    const h=(.28+r*.12)*1.3;
    modelColumn(x,z,.25,-.09,h,'#594937',5);
    crown(x,z,h+.10,r*1.12,r*1.04,r*.125,leaf,7,4);
    crown(x+r*.36,z-r*.24,h+.28,r*.82,r*.78,r*.115,leaf,6,4);
    if(pick()<.55)crown(x-r*.29,z+r*.22,h+.20,r*.76,r*.72,r*.11,leaf,6,4);
   }else{
    // Low coastal shrub softening the forest edge into the grass.
    const h=(.12+r*.06)*1.3;
    crown(x,z,h+.10,r*.95,r*.88,r*.095,leaf,6,4);
   }
  }
  for(let i=0;i<960;i++){
   const x=-146+pick()*874,z=390+pick()*109;
   const rim=(x<142?484:439)+7*Math.sin(x*.049)+5*Math.sin(x*.16);
   if(z<rim&&roadDistance(x,z)>10)tree(x,z,3.1+pick()*4.1);
  }
  for(let i=0;i<400;i++){
   const x=-45+pick()*660;
   if(Math.abs(x-245)<6||Math.abs(x-423)<5||x<115&&pick()<.67)continue;
   const start=Math.min(655,634+x*.1)+3*Math.sin(x*.071);
   const width=(1-Math.max(0,x-350)/285)*(25+6*Math.sin(x*.055));
   const z=Math.min(672,start+pick()*width+3*Math.cos(x*.11)),size=2.4+pick()*3.4;
   if(!globalThis.RCBSCoast||z+size<RCBSCoast.sandStart(x,coastLine(x)))tree(x,z,size);
  }
 });
 siteGroup('Outer perimeter transition woodland',()=>{
  const terrain=globalThis.RCBSTerrain;
  if(!terrain)return;
  let outerSeed=84217;
  const pick=()=>((outerSeed=(Math.imul(outerSeed,1664525)+1013904223)>>>0)/4294967296);
  const outerPalette=['#43654f','#4c6f54','#40604c','#527558','#587843','#628146'];
  function placeOuterTree(x,z,falloff){
   if(pick()>falloff||!terrain.onLand(x,z))return;
   const shore=coastLine(x);
   if(z>shore-16)return;
   // Keep clear of RWY 06 / 24 approach & departure corridors.
   const rwyDist=Math.abs(z-(544.3-.0062*x));
   if(rwyDist<54&&(x<100||x>1600))return;
   const base=terrain.elevation(x,z);
   if(base<-.15)return;
   const col=outerPalette[Math.floor(pick()*outerPalette.length)];
   const tall=pick()<.20;
   const r=(tall?4.0:5.6)+pick()*4.0;
   const h=(tall?(1.5+pick()*1.3):(.85+pick()*1.1))*1.3;
   modelColumn(x,z,.27,base,h,'#5a4e3b',6);
   if(tall){
    crown(x,z,base+h*.82,r*.92,r*.88,.62+pick()*.26,col,8,4);
    crown(x+(pick()-.5)*r*.26,z+(pick()-.5)*r*.26,base+h+.72,r*.68,r*.65,.55+pick()*.24,col,8,4);
   }else{
    crown(x,z,base+h+.22,r*1.04,r*.98,.52+pick()*.26,col,8,4);
    if(pick()<.68)crown(x+(pick()-.5)*r*.42,z+(pick()-.5)*r*.42,base+h+.54,r*.78,r*.74,.48+pick()*.22,col,7,4);
   }
  }
  // West approach flanks (beyond x=0).
  for(let i=0;i<340;i++){
   const u=pick();
   const x=-10-u*460,z=-140+pick()*760;
   placeOuterTree(x,z,Math.pow(1-u,1.25));
  }
  // North hillside backdrop (beyond z=0).
  for(let i=0;i<460;i++){
   const v=pick();
   const x=-280+pick()*2240,z=4-v*380;
   if(x>1110&&x<1558&&z>-35)continue;
   placeOuterTree(x,z,Math.pow(1-v,1.3));
  }
  // East departure / RWY 24 flanks (beyond x=1672).
  for(let i=0;i<320;i++){
   const u=pick();
   const x=1674+u*490,z=-140+pick()*770;
   placeOuterTree(x,z,Math.pow(1-u,1.25));
  }
 });
 siteGroup('Ground equipment shelters',()=>{
  for(const [x,z] of [[324,330],[384,333],[1343,584],[1390,603]]){
   box(siteX(x),siteZ(z),2.4,1.2,.85,['#ced2c5','#a4b2a6','#8a9b90']);
   for(let j=0;j<5;j++)box(siteX(x+j*2.4),siteZ(z)+1.205,.025,.012,.5,['#5b6b64','#5b6b64','#5b6b64'],.18);
  }
 });
}

