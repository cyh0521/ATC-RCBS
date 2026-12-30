// Coordinates are in 1:1 georeferenced map units (nmPx = 993 => 1 map unit = 1.865055 m).
// Heights are in scene units (1 scene unit = 7.2 m); the runway establishes the zero datum.
// Compress the paint stack above pavement so even the smallest deployed tyre clears it.
const airfieldHeight=h=>.08+(h-.08)*.30;
const tyreContactHeight=airfieldHeight(.124)+.003;
const RCBS_METRES_TO_MAP = 993 / 1852;
const siteScale = (1852 / 993) / 7.2;
const sceneFeet = 7.2 * 3.281;
const RCBS_LAYOUT = {
 twyD: 780, twyC: 1027, twyB: 1409, twyA: 1628,
 rwyZ0: 544.3, rwySlope: 0.0062,
 twyNZ0: 450.2, twyNSlope: 0.0058,
 terminalX: 1506,
 standPitch: 40 * RCBS_METRES_TO_MAP,
 stand6X: 1506 - 2.5 * 40 * RCBS_METRES_TO_MAP,
 facadeZ: 372,
 standX: bay => 1506 + (3.5 - bay) * 40 * RCBS_METRES_TO_MAP,
 standParkZ: bay => bay <= 2 ? 391.9 : 398.5 - (6 - bay) * 1.64
};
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
 const forest=Math.max(0,Math.min(1,(345-z)/100));
 const developed=Math.max(0,Math.min(1,(1350-x)/100));
 const padX=Math.max(0,Math.min(1,(x-760)/40)),padZ=Math.max(0,Math.min(1,(z-300)/25));
 // A small rendering clearance below the .045 pavement avoids coplanar flicker.
 const datum=.036-.126*Math.max(0,Math.min(1,(z-610)/55));
 return datum+(1-padX*padZ)*forest*developed*(1.1+1.2*Math.sin(x*.009)**2+1.6*Math.sin(z*.017+x*.004)**2);
}
function buildTerrain(){buildLandscape()}

function buildSite(){
 buildKinmenSurroundings();
 siteGroup('Coastal relief',buildTerrain);
 siteGroup('Runway 06-24',()=>modelSurface([[29,526],[1639,516],[1642,552],[27,562]],.055));
 siteGroup('Parallel taxiway',()=>modelSurface([[762,437],[1618,432],[1622,450],[762,455]],.045));
 const links=[[780,446,539],[1027,444,538],[1409,442,536],[1628,441,534]];
 links.forEach(([x,top,bottom],i)=>siteGroup('Runway link '+(i+1),()=>{
  modelSurface([[x-8,top],[x+8,top],[x+8,bottom],[x-8,bottom]],.048);
 }));
 siteGroup('Remote aprons',()=>{
  // Military apron (MIL APRON) — east of TWY C, west of stands 7-9.
  modelSurface([[1068,376],[1236,375],[1240,443],[1064,444]],.046);
  // Civil remote apron (Stands 7-9) — east of MIL APRON, west of TWY B.
  modelSurface([[1268,404],[1288,375],[1365,374],[1386,404],[1386,442],[1268,443]],.046);
 });
 siteGroup('Terminal apron',()=>modelSurface([[1422,368],[1586,357],[1592,396],[1612,405],[1634,432],[1636,441],[1400,442],[1400,416],[1422,404]],.047));
 const buildings=[
  [[1120,360],[1160,358],[1161,372],[1121,374]],
  [[1092,365],[1118,364],[1118,374],[1092,375]],
  [[1052,404],[1062,403],[1063,416],[1052,417]],
  [[1388,366],[1396,365],[1395,381],[1388,381]],
  [[1402,368],[1419,367],[1420,378],[1402,379]],
  [[1392,289],[1405,287],[1413,320],[1399,323]],
  [[1409,290],[1422,289],[1427,314],[1415,316]],
  [[1572,251],[1584,251],[1585,265],[1573,266]]
 ];
 buildings.forEach((outline,i)=>siteGroup('Airfield building '+(i+1),()=>{
  if([0,1,4].includes(i))return;
  const h=[1.8,1.15,1.25,1.1,1.3,2.2,1.9,1.4][i];
  const wall=i<2?'#8d958e':'#a5ada8';
  volume(outline,0,h,wall,i>=2);
  if(i<2)face(outline.map(p=>sitePoint(p,h)),'#62705d',3,0);
 }));
 siteGroup('TAR radar and west airfield buildings',()=>{
  // West woodland red-tiled long building and outbuildings.
  const wb=[[525,245],[563,207],[575,218],[537,256]],wh=terrainHeight(550,231);
  volume(wb,wh,wh+1.25,'#c2b8aa',false);
  const r1=[531,250],r2=[569,212];
  face([sitePoint(wb[0],wh+1.25),sitePoint(wb[1],wh+1.25),sitePoint(r2,wh+2.05),sitePoint(r1,wh+2.05)],'#a35543');
  face([sitePoint(wb[3],wh+1.25),sitePoint(wb[2],wh+1.25),sitePoint(r2,wh+2.05),sitePoint(r1,wh+2.05)],'#924a3a');
  for(const [ox,oz,ow,od] of [[545,276,16,8],[571,274,14,7]]){
   const ob=terrainHeight(ox,oz);volume(footprint(ox,oz,ow,od),ob,ob+.95,'#aeb4ae');
  }
  // South-side east concrete service pad and access lane.
  modelSurface([[1335,585],[1472,585],[1472,612],[1335,612]],.045);
  const laneEnd=globalThis.RCBSCoast?627:642;
  modelSurface([[1394,612],[1402,612],[1402,laneEnd],[1394,laneEnd]],.043);
 });
 const arrays=[[1342,256,1402,247,8,5],[1437,264,1491,260,8,5],[1545,253,1562,251,3,4]];
 arrays.forEach(([x,y,endX,endY,cols,rows],index)=>siteGroup('Solar array '+(index+1),()=>{
  const pt=(c,r,h)=>sitePoint([x+(endX-x)*c/cols+r*.72,y+(endY-y)*c/cols+r*5.7],h);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   face([pt(c,r,.22),pt(c+.96,r,.22),pt(c+.96,r+.94,.52),pt(c,r+.94,.52)],'#48627a',3,2);
  }
 }));
}

const runwayZ=x=>siteZ(544.3-(x/siteScale+836)*.0062);
const taxiwayZ=x=>siteZ(450.2-(x/siteScale+836)*.0058);



// Shared map coordinates for the four runway links.
function linkHoldZ(x){return 544.3-x*.0062-42}
function linkExitZ(x){return x===1628?470:465}

// Distances measured inwards from each threshold, positive lateral to the sea.
function runwayTurn(rwy){
 const at=(u,v=0)=>{
  const x=rwy==='24'?1639-u:286+u;
  return [x,544.3-x*.0062+v,0];
 };
 return {at,start:at(78),legs:[
  [at(53,13),9,at(66)],[at(27,26),9,at(40,26)],
  [at(14,13),7,at(14,26)],[at(27),7,at(14)],
  [at(44),8,null,'brake']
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
const runwaySigns=[['D',780,'24-06'],['C',1027,'24-06'],['B',1409,'24-06'],['A',1628,'24']];

// Stand lead-in dimensions in map units.
const standBend={depth:15,span:11};

// RCBS AD 2.14. Positions within each bar are visual approximations.
// The two colour fields describe views toward 06 and toward 24 respectively.
const apronMasts=[[1066,382],[1236,381],[1268,396],[1386,396],[1420,400],[1590,396]];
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
   const inset=side<0&&[780,1027,1409,1628].some(t=>Math.abs(t-x)<20);
   add(inset?'inset':'edge',x,center(x)+side*14.3,inset?.096:.216,
    x<286?red:x>=1639-600*unit?amber:white,x<=29+600*unit?amber:white);
  }
 }
 for(let s=-12;s<=12;s+=3){
  add('inset',286,center(286)+s,.096,green,0);
  add('inset',1639,center(1639)+s,.096,red,green);
  add('inset',29,center(29)+s,.096,0,red);
 }
 for(const side of [-1,1])for(let s=14.8;s<=21.8;s+=1.75)add('inset',286,center(286)+side*s,.096,green,0);
 for(let i=0;i<4;i++)add('papi',445,center(445)+17+i*2.6,.36,white,0,i);
 for(const dir of [1,-1]){
  const count=dir===1?12:7;
  for(let i=1;i<=count;i++){
   const x=(dir===1?286:1639)-dir*i*60*unit;
   const bar=i===5?[-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6]:[-2.4,-1.2,0,1.2,2.4];
   // SSALR outer stations flash alone. MALSF superimposes flashes on steady bars.
   if(i>7||dir<0&&i>4)add('flash',x,center(x),x>29&&dir>0?.115:.33,dir>0?white:0,dir<0?white:0,count-i);
   if(i<=7)for(const s of bar)add(dir===1&&x>29?'inset':'approach',x,center(x)+s,dir===1&&x>29?.096:.31,
    dir===1?white:0,dir===-1?white:0);
  }
 }
 const north=x=>450.2-x*.0058;
 for(const x of [780,1027,1409,1628])for(const side of [-1,1]){
  const stop=linkHoldZ(x),outer=x===1628&&side>0;
  const start=outer||x===780&&side<0?north(x):x===1628?469:north(x)+22;
  const end=center(x)-(outer?15:26);
  const blue=(d,z)=>add('taxi',x+side*d,z,.126,0x346bff);
  if(start>north(x)){
   const span=x===1628?30:23;
   for(const t of [.2,.48,.74]){
    const u=1-t;
    blue(8.2+(span-8.2)*u*u,north(x+side*span)*u*u+north(x)*(1-u*u)+8.2*(1-t*t)+(start-north(x))*t*t);
   }
  }
  const steps=Math.ceil((end-start)/15);
  for(let i=0;i<=steps;i++){
   const z=start+(end-start)*i/steps;
   if(Math.abs(stop-z)>3.5)blue(8.2,z);
  }
  if(!outer)for(const t of [.35,.7])blue(8.2+13*t*t,end+12*(2*t-t*t));
  for(let j=0;j<2;j++)add('guard',x+side*9.5+(j-.5)*.8,stop-.1,.42,amber,amber,j);
 }
 for(let x=768;x<1615;x+=17){
  for(const side of [-1,1]){
   if(side>0&&[780,1027,1409,1628].some(c=>Math.abs(c-x)<(c===1628?30:23)))continue;
   add('taxi',x,north(x)+side*8.2,.126,0x346bff);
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
  {x:x-16,z:linkHoldZ(x)-14,face:0,cells:[['location',letter],['direction','N','ahead']]},
  {x:x-16,z:462,face:0,cells:[['direction','N',arrow],['destination','TERMINAL',arrow],['destination','APRON',arrow]]}
 ];
});
