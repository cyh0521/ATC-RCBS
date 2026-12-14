// Coordinates are traced in pixels on the 1672 x 941 aerial reference.
// Heights are estimated in scene units; the runway establishes the zero datum.
const siteScale = 0.16;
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

// Align the entire concourse assembly to the shallow airside roofline in 01-4.png.
function terminalGroup(name,build){
 siteGroup(name,build);
 const angle=2.1*Math.PI/180, cos=Math.cos(angle), sin=Math.sin(angle);
 const pivotX=siteX(1425), pivotZ=siteZ(255);
 siteGroups.at(-1).legacyTerminal=true;
 const mesh=siteGroups.at(-1).mesh;
 for(const polygon of mesh){
  polygon.vertices=polygon.vertices.map(([x,y,z])=>[
   pivotX+(x-pivotX)*cos-(z-pivotZ)*sin,y,
   pivotZ+(x-pivotX)*sin+(z-pivotZ)*cos
  ]);
 }
}

function modelSurface(points, elevation, roof=false) {
 face(points.map(p=>sitePoint(p,elevation)),roof?'#c6ccc6':'#999b8e',3,roof?3:1);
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
function coastLine(x){if(x<0||x>1672){const end=x<0?0:1672,d=x-end;return coastLine(end)+24*Math.sin(d/450)+9*Math.sin(d/90)}return 739+27*Math.exp(-x/170)+5*Math.sin(x*.008)+3*Math.sin(x*.021)}
function terrainHeight(x,z){
 const forest=Math.max(0,Math.min(1,(335-z)/100));
 const developed=Math.max(0,Math.min(1,(1120-x)/100));
 const padX=Math.max(0,Math.min(1,(x-770)/40)),padZ=Math.max(0,Math.min(1,(z-205)/25));
 return -.09+(1-padX*padZ)*forest*developed*(1.1+1.2*Math.sin(x*.009)**2+1.6*Math.sin(z*.017+x*.004)**2);
}
function buildTerrain(){buildLandscape()}

function buildTerminal(){
 const base=[[1324,236],[1524,208],[1534,262],[1323,282]];
 // Ground concourse base & 2-story terminal hall matching Kinmen Shangyi Airport photos.
 volume(base,0,1.62,'#a5aca5',false);
 modelSurface(base,1.62,true);
 const hall=[[1353,227],[1519,213],[1523,257],[1354,269]];
 volume(hall,1.62,2.72,'#b8bdb6');
 volume([[1393,222],[1491,215],[1495,252],[1396,256]],2.73,2.98,'#d0cec4');
 // Iconic Kinmen Airport A-frame / pyramid steel truss on the eastern terminal roof.
 const apex=[1475,233],aBase=[[1448,255],[1502,250],[1500,218],[1450,222]];
 for(const p of aBase){
  const u0=siteX(p[0]),v0=siteZ(p[1]),u1=siteX(apex[0]),v1=siteZ(apex[1]);
  face([[u0-.18,2.98,v0-.18],[u0+.18,2.98,v0+.18],[u1+.10,4.55,v1+.10],[u1-.10,4.55,v1-.10]],'#d8cfaf',3,3);
 }
 box(siteX(apex[0])-.22,siteZ(apex[1])-.22,.44,.44,.32,['#dcd5b8','#b8af92','#9c947a'],4.45);
 // Airside "金門航空站 Kinmen Airport" rooftop sign + ROC flag emblem.
 box(siteX(1476),siteZ(259),3.4,.12,.45,['#1f5fa8','#174b87','#133e70'],2.78);
 box(siteX(1471),siteZ(259.2),.8,.14,.45,['#c8372d','#1f4e96','#a82b23'],2.78);
 // Yellow square Stand/Gate number signs along the upper airside fascia.
 for(let g=0;g<6;g++){
  const gx=1364+g*28,gz=268-g*1.9;
  box(siteX(gx),siteZ(gz),.55,.12,.52,['#e6c229','#d4af1f','#b59418'],1.72);
 }
 volume([[1326,238],[1353,236],[1354,257],[1327,259]],1.63,2.1,'#8e9997');
 const ends=[[1354,269],[1523,257]];
 for(let bay=0;bay<30;bay++){
  const pt=t=>[ends[0][0]+169*t,ends[0][1]-12*t+.15];
  const a=pt(bay/30),b=pt((bay+.94)/30);
  face([sitePoint(a,1.68),sitePoint(b,1.68),sitePoint(b,2.61),sitePoint(a,2.61)],'#4f7987',3,2);
 }
 for(const [x,y] of [[1426,230],[1437,229],[1445,233]]){
  const u=siteX(x),v=siteZ(y);
  box(u,v,.48,.39,.23,['#b8bab2','#89928e','#767e7c'],3.03);
 }
}

function buildJetway(start,end){
 const dx=end[0]-start[0],dy=end[1]-start[1],l=Math.hypot(dx,dy);
 const side=[-dy/l*2.0,dx/l*2.0];
 const point=(t,s)=>[start[0]+t*dx+s*side[0],start[1]+t*dy+s*side[1]];
 function span(lo,hi,width,base,height){
  const corners=[point(lo,width),point(hi,width),point(hi,-width),point(lo,-width)];
  volume(corners,base,height,'#9caaa8',false);
  face(corners.map(p=>sitePoint(p,height)),'#d4d5ca',3,3);
 }
 span(0,.62,1.22,.72,1.42);span(.6,.93,1,.71,1.34);span(.88,1,1.65,.64,1.43);
 for(let j=0;j<4;j++)span(.08+j*.13,.09+j*.13,1.25,.71,1.45);
 const post=point(.83,0);box(siteX(post[0])-.12,siteZ(post[1])-.12,.24,.24,.73,['#a2aba5','#6e7b78','#526365']);
}

function buildSite(){
 buildKinmenSurroundings();
 siteGroup('Coastal relief',buildTerrain);
 siteGroup('Runway 06-24',()=>modelSurface([[29,515],[1638,505],[1642,558],[27,574]],.055));
 siteGroup('Parallel taxiway',()=>modelSurface([[742,375],[1608,371],[1613,404],[742,405]],.045));
 const links=[[780,391,539],[1027,389,538],[1410,387,536],[1623,387,532]];
 links.forEach(([x,top,bottom],i)=>siteGroup('Runway link '+(i+1),()=>{
  modelSurface([[x-13,top],[x+13,top],[x+13,bottom],[x-13,bottom]],.048);
 }));
 siteGroup('Remote aprons',()=>{
  modelSurface([[856,279],[991,276],[998,389],[851,391]],.046);
  modelSurface([[1075,327],[1105,280],[1195,279],[1224,329],[1224,389],[1075,389]],.046);
 });
 siteGroup('Terminal apron',()=>modelSurface([[1290,270],[1547,252],[1555,316],[1596,329],[1633,374],[1636,389],[1253,391],[1253,349],[1290,327]],.047));
 terminalGroup('Passenger terminal',buildTerminal);
 const gates=[[1322,279,1337,297],[1364,276,1379,294],[1395,273,1411,291],[1429,270,1446,289],[1465,267,1481,285],[1500,264,1517,283]];
 gates.forEach(([x,y,u,v],i)=>terminalGroup('Jet bridge '+(i+1),()=>buildJetway([x,y],[u,v])));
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
  const h=[1.8,1.15,1.25,1.1,1.3,2.2,1.9,1.4][i];
  const wall=i<2?'#8d958e':'#a5ada8';
  volume(outline,0,h,wall,i>=2);
  if(i<2)face(outline.map(p=>sitePoint(p,h)),'#62705d',3,0);
 }));
 siteGroup('Kinmen Control Towers',()=>{
  volume([[1292,248],[1310,246],[1314,267],[1292,268]],0,1.7,'#adb5af');
  volume(footprint(1297,252,11,11),1.7,5.25,'#dde2dc');
  // Exterior catwalk deck & outward-sloped anti-glare tower cab glazing.
  const deck=footprint(1292.5,247.5,20,20);
  volume(deck,5.25,5.42,'#cfd6cf');
  const cabBot=footprint(1294.5,249.5,16,16),cabTop=footprint(1292.5,247.5,20,20);
  for(let i=0;i<4;i++){
   const j=(i+1)%4;
   face([sitePoint(cabBot[i],5.42),sitePoint(cabBot[j],5.42),sitePoint(cabTop[j],6.35),sitePoint(cabTop[i],6.35)],'#2d5963',3,2);
  }
  volume(footprint(1291.5,246.5,22,22),6.35,6.62,'#e3e6de');
  box(siteX(1301.5),siteZ(256.5),1.2,1.2,1.0,['#c7cfca','#98a5a1','#83908d'],6.62);
  // Roof whip antennas, radar dome & red aviation obstruction light.
  for(const [ax,az] of [[1296,251],[1307,251],[1296,262],[1307,262]]){
   box(siteX(ax),siteZ(az),.06,.06,1.1,['#e6ebe6','#cfd6cf','#aeb8b4'],6.62);
  }
  box(siteX(1300.5),siteZ(255.5),.45,.45,.65,['#e6ebe6','#cfd6cf','#aeb8b4'],7.62);
  face([[siteX(1302.5)-.08,8.32,siteZ(257.5)-.08],[siteX(1302.5)+.08,8.32,siteZ(257.5)-.08],[siteX(1302.5)+.08,8.32,siteZ(257.5)+.08],[siteX(1302.5)-.08,8.32,siteZ(257.5)+.08]],'#ff4d40',3,6);
  // Adjacent shorter auxiliary / old tower next to main Kinmen Tower (visible in photo 1).
  volume(footprint(1277,256,8,8),0,3.6,'#c4c8c0');
  volume(footprint(1275,254,12,12),3.6,4.25,'#3c686e');
  volume(footprint(1274,253,14,14),4.25,4.48,'#dde2dc');
 });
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
  modelSurface([[1390,625],[1402,625],[1402,642],[1390,642]],.043);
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


