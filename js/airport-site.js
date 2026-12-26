// Coordinates are traced in pixels on the 1672 x 941 aerial reference.
// Heights are estimated in scene units; the runway establishes the zero datum.
// Compress the paint stack above pavement so even the smallest deployed tyre clears it.
const airfieldHeight=h=>.08+(h-.08)*.30;
const tyreContactHeight=airfieldHeight(.124)+.003;
const siteScale = 0.16;
const sceneFeet = 7.2 * 3.281;
const siteX = x => (x - 836) * siteScale;
const siteZ = y => (y - 470.5) * siteScale;
const sitePoint = (point, elevation) => [siteX(point[0]), elevation, siteZ(point[1])];
const siteGroups = [];

function siteGroup(name, build) {
 const previous = target;
 target = [];
 build();
 siteGroups.push({name, mesh:target});
 target = previous;
}

function modelSurface(points, elevation, roof=false) {
 face(points.map(p=>sitePoint(p,elevation)),roof?'#c6ccc6':'#999b8e',3,roof?3:13);
}

function volume(points, lower, upper, wallColor, roof=true) {
 for(let i=0;i<points.length;i++){
  const a=points[i], b=points[(i+1)%points.length];
  face([sitePoint(a,lower),sitePoint(b,lower),sitePoint(b,upper),sitePoint(a,upper)],wallColor);
 }
 if(roof)modelSurface(points,upper,true);
}

function footprint(x,y,w,d){
 return [[x,y],[x+w,y],[x+w,y+d],[x,y+d]];
}

// Analytic landform; no image, sampled pixels, or photographic height field.
function coastLine(x){if(globalThis.RCBSCoast)return RCBSCoast.shoreline(x);if(x<0||x>1672){const end=x<0?0:1672,d=x-end;return coastLine(end)+24*Math.sin(d/450)+9*Math.sin(d/90)}return 739+36*Math.exp(-(((x-1645)/49)**2))+27*Math.exp(-x/170)+5*Math.sin(x*.008)+3*Math.sin(x*.021)}
function terrainHeight(x,z){
 const forest=Math.max(0,Math.min(1,(335-z)/100));
 const developed=Math.max(0,Math.min(1,(1120-x)/100));
 const padX=Math.max(0,Math.min(1,(x-770)/40)),padZ=Math.max(0,Math.min(1,(z-205)/25));
 // A small rendering clearance below the .045 pavement avoids coplanar flicker.
 const datum=.036-.126*Math.max(0,Math.min(1,(z-610)/55));
 return datum+(1-padX*padZ)*forest*developed*(1.1+1.2*Math.sin(x*.009)**2+1.6*Math.sin(z*.017+x*.004)**2);
}
function buildTerrain(){buildLandscape()}

function buildSite(){
 buildKinmenSurroundings();
 siteGroup('Coastal relief',buildTerrain);
 siteGroup('Runway 06-24',()=>modelSurface([[29,515],[1638,505],[1642,558],[27,574]],.055));
 siteGroup('Parallel taxiway',()=>modelSurface([[742,375],[1608,371],[1613,404],[742,405]],.045));
 const links=[[780,391,539],[1027,389,538],[1278,388,536],[1623,387,532]];
 links.forEach(([x,top,bottom],i)=>siteGroup('Runway link '+(i+1),()=>{
  modelSurface([[x-13,top],[x+13,top],[x+13,bottom],[x-13,bottom]],.048);
 }));
 siteGroup('Remote aprons',()=>{
  modelSurface([[856,279],[991,276],[998,389],[851,391]],.046);
  modelSurface([[1075,327],[1105,280],[1195,279],[1224,329],[1224,389],[1075,389]],.046);
 });
 siteGroup('Terminal apron',()=>modelSurface([[1290,270],[1547,252],[1555,316],[1596,329],[1633,374],[1636,389],[1253,391],[1253,349],[1290,327]],.047));
 const buildings=[
  [[898,255],[960,251],[961,273],[899,277]],
  [[855,262],[894,260],[894,276],[855,278]],
  [[830,322],[846,320],[848,341],[830,342]],
  [[1230,266],[1242,265],[1241,290],[1230,290]],
  [[1253,269],[1280,267],[1281,285],[1253,287]],
  [[1240,143],[1260,140],[1272,193],[1250,198]],
  [[1266,145],[1287,143],[1295,183],[1276,186]],
  [[1528,83],[1547,83],[1548,105],[1529,106]]
 ];
 buildings.forEach((outline,i)=>siteGroup('Airfield building '+(i+1),()=>{
  if([0,1,4].includes(i))return;
  const h=[1.8,1.15,1.25,1.1,1.3,2.2,1.9,1.4][i];
  const wall=i<2?'#8d958e':'#a5ada8';
  volume(outline,0,h,wall,i>=2);
  if(i<2)face(outline.map(p=>sitePoint(p,h)),'#62705d',3,0);
 }));
 siteGroup('TAR radar and west airfield buildings',()=>{
  // TAR radar tower north of MIL apron.
  volume(footprint(836,238,8,8),0,3.2,'#b7beb8');
  box(siteX(838),siteZ(241),.9,.35,.75,['#dde3dc','#cfd6cf','#95a39e'],3.25);
  // West woodland red-tiled long building and outbuildings.
  const wb=[[525,195],[585,135],[604,152],[544,212]],wh=terrainHeight(564,174);
  volume(wb,wh,wh+1.25,'#c2b8aa',false);
  const r1=[534,203],r2=[594,143];
  face([sitePoint(wb[0],wh+1.25),sitePoint(wb[1],wh+1.25),sitePoint(r2,wh+2.05),sitePoint(r1,wh+2.05)],'#a35543');
  face([sitePoint(wb[3],wh+1.25),sitePoint(wb[2],wh+1.25),sitePoint(r2,wh+2.05),sitePoint(r1,wh+2.05)],'#924a3a');
  for(const [ox,oz,ow,od] of [[555,244,26,12],[596,241,22,11]]){
   const ob=terrainHeight(ox,oz);volume(footprint(ox,oz,ow,od),ob,ob+.95,'#aeb4ae');
  }
  // South-side east concrete service pad and access lane.
  modelSurface([[1335,595],[1472,595],[1472,625],[1335,625]],.045);
  const laneEnd=globalThis.RCBSCoast?627:642;
  modelSurface([[1390,625],[1402,625],[1402,laneEnd],[1390,laneEnd]],.043);
 });
 const arrays=[[1161,91,1256,77,8,5],[1312,103,1397,97,8,5],[1483,86,1510,83,3,4]];
 arrays.forEach(([x,y,endX,endY,cols,rows],index)=>siteGroup('Solar array '+(index+1),()=>{
  const pt=(c,r,h)=>sitePoint([x+(endX-x)*c/cols+r*1.15,y+(endY-y)*c/cols+r*9.1],h);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   face([pt(c,r,.22),pt(c+.96,r,.22),pt(c+.96,r+.94,.52),pt(c,r+.94,.52)],'#48627a',3,2);
  }
 }));
}

const runwayZ=x=>siteZ(544.3-(x/siteScale+836)*.0062);
const taxiwayZ=x=>siteZ(395.3-(x/siteScale+836)*.0058);



// Shared map coordinates for the four runway links.
function linkHoldZ(x){return 544.3-x*.0062-62}
function linkExitZ(x){return x===1623?448:440}

// Distances measured inwards from each threshold, positive lateral to the sea.
function runwayTurn(rwy){
 const at=(u,v=0)=>{
  const x=rwy==='24'?1639-u:286+u;
  return [x,544.3-x*.0062+v,0];
 };
 return {at,start:at(126),legs:[
  [at(85,21),5,at(106)],[at(44,42),5,at(64,42)],
  [at(23,21),4,at(23,42)],[at(44),4,at(23)],
  [at(70),5,null,'brake']
 ]};
}


// Local scenario clock, shared by the instruments and the sun.
// 1 simulation second = 4 game-clock seconds (1 game minute = 15 real seconds at 1x).
const GAME_CLOCK_SCALE=4;
function kinmenMinutes(seconds,weather,startMin){
 const custom=typeof startMin==='number'?startMin:(typeof globalThis.ATC_MISSION?.startMinutes==='number'?globalThis.ATC_MISSION.startMinutes:null);
 const start=custom!==null?custom:(weather==='dusk'?1053:weather==='night'?1260:560);
 return start+(seconds*GAME_CLOCK_SCALE)/60;
}
// Estimated sign legends, looking from taxiway N towards the runway.
const runwaySigns=[['D',780,'24-06'],['C',1027,'24-06'],['B',1278,'24-06'],['A',1623,'24']];

// Stand lead-in dimensions in aerial-reference pixels.
const standBend={depth:24,span:17};

// RCBS AD 2.14. Positions within each bar are visual approximations.
// The two colour fields describe views toward 06 and toward 24 respectively.
const apronMasts=[[851,288],[994,289],[1071,311],[1224,311],[1287,319],[1554,314]];
function fieldLightGain(l,time){
 if(l.kind==='guard')return Math.floor(time*1.5)%2===l.seq?1.85:0;
 if(l.kind==='flash')return Math.floor(time*16)%8===l.seq?2.5:0;
 return l.kind==='taxi'?1.52:1;
}
function makeFieldLights(){
 const lamps=[],red=0xff3024,white=0xfff8e9,amber=0xffbd32,green=0x32ff91;
 const add=(kind,x,z,y,a,b=a,seq=-1)=>lamps.push({kind,x,z,y,a,b,seq});
 const center=x=>544.3-.0062*x,unit=1610/3004;
 for(let i=0;i<=50;i++){
  const x=29+1610*i/50;
  for(const side of [-1,1]){
   const inset=side<0&&[780,1027,1278,1623].some(t=>Math.abs(t-x)<28);
   add(inset?'inset':'edge',x,center(x)+side*28.2,inset?.096:.216,
    x<286?red:x>=1639-600*unit?amber:white,x<=29+600*unit?amber:white);
  }
 }
 for(let s=-24;s<=24;s+=6){
  add('inset',286,center(286)+s,.096,green,0);
  add('inset',1639,center(1639)+s,.096,red,green);
  add('inset',29,center(29)+s,.096,0,red);
 }
 for(const side of [-1,1])for(let s=31;s<=43;s+=3)add('inset',286,center(286)+side*s,.096,green,0);
 for(let i=0;i<4;i++)add('papi',445,center(445)+32+i*4.2,.36,white,0,i);
 for(const dir of [1,-1]){
  const count=dir===1?12:7;
  for(let i=1;i<=count;i++){
   const x=(dir===1?286:1639)-dir*i*60*unit;
   const bar=i===5?[-12,-10,-8,-6,-4,-2,0,2,4,6,8,10,12]:[-4,-2,0,2,4];
   // SSALR outer stations flash alone. MALSF superimposes flashes on steady bars.
   if(i>7||dir<0&&i>4)add('flash',x,center(x),x>29&&dir>0?.115:.33,dir>0?white:0,dir<0?white:0,count-i);
   if(i<=7)for(const s of bar)add(dir===1&&x>29?'inset':'approach',x,center(x)+s,dir===1&&x>29?.096:.31,
    dir===1?white:0,dir===-1?white:0);
  }
 }
 const north=x=>395.3-x*.0058;
 for(const x of [780,1027,1278,1623])for(const side of [-1,1]){
  const stop=linkHoldZ(x),outer=x===1623&&side>0;
  const start=outer||x===780&&side<0?north(x):x===1623?436:north(x)+35;
  const end=center(x)-(outer?30:48);
  const blue=(d,z)=>add('taxi',x+side*d,z,.126,0x346bff);
  if(start>north(x)){
   const span=x===1623?49:37;
   for(const t of [.2,.48,.74]){
    const u=1-t;
    blue(13.8+(span-13.8)*u*u,north(x+side*span)*u*u+north(x)*(1-u*u)+13.8*(1-t*t)+(start-north(x))*t*t);
   }
  }
  const steps=Math.ceil((end-start)/23);
  for(let i=0;i<=steps;i++){
   const z=start+(end-start)*i/steps;
   if(Math.abs(stop-z)>5)blue(13.8,z);
  }
  if(!outer)for(const t of [.35,.7])blue(13.8+22*t*t,end+19*(2*t-t*t));
  for(let j=0;j<2;j++)add('guard',x+side*15+(j-.5)*1.25,stop-.15,.42,amber,amber,j);
 }
 for(let x=755;x<1600;x+=27){

  for(const side of [-1,1]){
   if(side>0&&[780,1027,1278,1623].some(c=>Math.abs(c-x)<(c===1623?49:37)))continue;
   add('taxi',x,north(x)+side*13.8,.126,0x346bff);
  }
 }
 for(const [x,z] of apronMasts)add('mast',x,z,4.99,0xfff9ea);
 // Obstruction cores are depth-tested with the rest of the field lights.

 return lamps;
}
const fieldLights=makeFieldLights();

// Guidance follows the simulated routes. These are not surveyed airport signs.
const taxiGuidance=runwaySigns.flatMap(([letter,x])=>{
 const west=letter==='A',arrow=west?'left':'right';
 return [
  {x:x-26,z:linkHoldZ(x)-23,face:0,cells:[['location',letter],['direction','N','ahead']]},
  {x:x-26,z:421,face:0,cells:[['direction','N',arrow],['destination','TERMINAL',arrow],['destination','APRON',arrow]]}
 ];
});
