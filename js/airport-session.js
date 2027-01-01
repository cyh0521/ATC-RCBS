// Passenger service runs on simulation time, including pauses and fast-forward.
const bridgeTravel=6, bridgeUnload=40;
const gameClockScale=typeof GAME_CLOCK_SCALE==='number'?GAME_CLOCK_SCALE:4;
const defaultTurnaroundGameSec=360; // 6 game minutes = 90 real seconds at 1x (4x game clock)
const toSimSec=gameSec=>(Number(gameSec)||0)/gameClockScale;
function extractRouteCode(text){
 const m=String(text||'').match(/\(([A-Z]{3,4})\)/i);
 if(m&&!/^(?:RCBS|KNH|RBS)$/i.test(m[1]))return m[1].toUpperCase();
 return '';
}
function normalizeRoutePlace(text,kind){
 let s=String(text||'').trim();
 if(!s)return '';
 s=s.replace(/\([A-Z]{3,4}\)/gi,'').trim();
 if(kind==='arrival'){
  s=s.replace(/^(?:自|從|由|from)\s*/i,'')
     .replace(/\s*(?:至|到|往|飛往|→|->|-|to)\s*(?:金門|尚義|RCBS|KNH|Kinmen)\s*$/i,'');
 }else{
  s=s.replace(/^(?:金門|尚義|RCBS|KNH|Kinmen)\s*(?:至|到|往|飛往|→|->|-|to)\s*/i,'')
     .replace(/^(?:往|至|到|飛往|to)\s*/i,'');
 }
 return s.replace(/\s+/g,'').toLowerCase();
}
function isSameReturnPlace(arrRoute,retRoute,retDestZh,retDestEn){
 const arrCode=extractRouteCode(arrRoute),retCode=extractRouteCode(retRoute);
 if(arrCode&&retCode)return arrCode===retCode;
 const arrPlace=normalizeRoutePlace(arrRoute,'arrival');
 if(!arrPlace)return false;
 const retPlace=normalizeRoutePlace(retRoute,'departure');
 if(retPlace&&arrPlace===retPlace)return true;
 const zhPlace=normalizeRoutePlace(retDestZh,'departure');
 if(zhPlace&&arrPlace===zhPlace)return true;
 const enPlace=normalizeRoutePlace(retDestEn,'departure');
 return !!(enPlace&&arrPlace===enPlace);
}
function windGustKt(wind){
 if(!wind||!wind.spd)return 0;
 if(typeof wind.gust==='number'&&wind.gust>=wind.spd+10)return Math.round(wind.gust);
 return wind.spd>=22?Math.round(wind.spd*1.48):0;
}
function crosswindKt(wind,rwy){
 if(!wind||!wind.spd)return 0;
 const rwyDeg=rwy==='24'?243.39:63.36;
 const gust=windGustKt(wind);
 const effSpd=gust>wind.spd?wind.spd+(gust-wind.spd)*0.45:wind.spd;
 return Math.abs(Math.sin((wind.dir-rwyDeg)*Math.PI/180)*effSpd);
}
function crosswindGoAroundChance(f,wind,rain=0){
 const xw=crosswindKt(wind,f.rwy||'06');
 const limit=(isProp(f)?15:18)-(rain?2:0);
 if(xw<limit)return 0;
 const base=Math.min(0.45,0.08+(xw-limit)*0.035);
 return f._wxGoArounds?base*0.5:base;
}
function incrementFlightId(id){
 const m=String(id||'').match(/^(.*?)(\d+)$/);
 if(!m)return id;
 const next=String(Number(m[2])+1).padStart(m[2].length,'0');
 return m[1]+next;
}
const bridgeDoors={'B737-800':.350,'A321-200':.345,'A321-100':.345,'MD-82':.365};
function bridgeStand(f){
 if(!bridgeDoors[f.model])return 0;
 const [x,z]=f.position;
 return [1,2].find(n=>Math.abs(x-RCBS_LAYOUT.standX(n))<2 && Math.abs(z-RCBS_LAYOUT.standParkZ(n))<5)||0;
}
function bridgeExtension(f,time){
 if(f.phase==='parked'){
  const elapsed=time-f.completedAt;
  return Math.max(0,Math.min(1,elapsed/bridgeTravel,(2*bridgeTravel+bridgeUnload-elapsed)/bridgeTravel));
 }
 if(f._turnedAround)return 0;
 if(f.phase==='gate'||f.phase==='cleared')return 1;
 if(f.phase==='pushback'&&f.bridgeUntil)return Math.max(0,Math.min(1,(f.bridgeUntil-time)/bridgeTravel));
 return 0;
}
// RCBS introductory scenario. Kinematics and handoff windows are gameplay values.
// Coordinates on the ground are in airfield-plan pixels. Radar fixes are NM east/north of RCBS.
const seats = {
 GND:{label:'金門地面',shortLabel:'地面',enLabel:'Kinmen Ground',freq:'126.2'},
 TWR:{label:'塔臺',shortLabel:'塔臺',enLabel:'Kinmen Tower',freq:'118.0'},
 APP:{label:'高雄近場',shortLabel:'近場',enLabel:'Kaohsiung Approach',freq:'124.6'}
};
const twyPhonetic={A:'Alpha',B:'Bravo',C:'Charlie',D:'Delta',N:'November'};
const natoAlpha=n=>['Alpha','Bravo','Charlie','Delta','Echo','Foxtrot','Golf','Hotel','India','Juliett','Kilo','Lima','Mike','November','Oscar','Papa','Quebec','Romeo','Sierra','Tango','Uniform','Victor','Whiskey','X-ray','Yankee','Zulu'][n%26];
const enPhaseLabel=f=>{
 if(f.phase==='hold')return 'holding short of '+(twyPhonetic[f.holdName]||f.holdName||'Delta');
 if(f.phase==='air')return 'airborne passing '+Math.round(f.position[2]*sceneFeet/100)*100+' feet';
 if(f.phase==='approach')return (f.visualApproach?'Visual Runway '+(f.rwy||'06'):(f.rwy==='24'?'ILS Runway 24':'ILS Runway 06'))+' approach';
 if(f.phase==='roll'||f.phase==='exit'||f.phase==='vacated')return 'vacating via '+(twyPhonetic[f.exitName]||f.exitName||'Bravo');
 if(f.phase==='missed')return 'going around';
 return f.phase;
};
const fixes={CUBON:[32.57,-28.69],POSTY:[28.40,-14.92],MELOG:[8.19,-1.71],AMTIK:[8.86,-1.56],INDOK:[6.66,2.78],SPICA:[.03,-10],SKIRT:[-8.33,-3.48],SANDY:[11.61,-8.74],RCBS:[0,0]};
const runwayBearing=63.36*Math.PI/180, nmPixels=993;
const rx=x=>544.3-x*.0062, nx=x=>450.2-x*.0058;
const D=780,C=1027,B=1409,A=1628,threshold=286,threshold24=1639;
// Only the separate stand lanes are exempt; the turn onto N remains monitored.
function groundStandLane(f){
 if(!['gate','cleared','parked','pushback','parking'].includes(f.phase))return 0;
 const [x,z]=f.position;
 for(let stand=1;stand<=6;stand++){
  const sx=RCBS_LAYOUT.standX(stand),sz=RCBS_LAYOUT.standParkZ(stand);
  if(Math.abs(x-sx)<RCBS_LAYOUT.standPitch*.5&&z>=sz-2&&z<nx(sx)-standBend.depth)return stand;
 }
 return 0;
}
function pushbackFacing(f,rwy){
 const x=f.position[0];
 if(rwy==='24')return x<A?'east':'west';
 return x>D?'west':'east';
}

const isProp=f=>/ATR|DH8|Q400|SF34|C[\s-]?130/i.test(f?.model||'');
function approachWindProfile(f){
 const m=String(f?.model||'');
 if(/ATR|DH8|Q400|SF34/i.test(m))return {vFinal:118,maxCrab:.24,gustScale:1.35,gustFreq:1.22,wingLowMax:.068,decrabStart:.945,decrabEnd:.992,flarePitch:.048};
 if(/C[\s-]?130/i.test(m))return {vFinal:125,maxCrab:.22,gustScale:.95,gustFreq:.90,wingLowMax:.052,decrabStart:.945,decrabEnd:.992,flarePitch:.045};
 if(/MD-?82/i.test(m))return {vFinal:140,maxCrab:.21,gustScale:.95,gustFreq:1.0,wingLowMax:.045,decrabStart:.948,decrabEnd:.994,flarePitch:.068};
 if(/A321/i.test(m))return {vFinal:148,maxCrab:.20,gustScale:.78,gustFreq:.88,wingLowMax:.036,decrabStart:.950,decrabEnd:.995,flarePitch:.058};
 return {vFinal:145,maxCrab:.20,gustScale:.90,gustFreq:.95,wingLowMax:.040,decrabStart:.948,decrabEnd:.994,flarePitch:.062};
}
const airPace=3.5;
const STAGE_PACE={arrival:3.5,hold:3.0,initial:2.5,final:1.45,climb:1.65,accel:2.25,depart:3.5,toga:1.65,missed:2.35};
const AIR_SPEEDS={
 jet:{arrival:250,hold:210,initial:200,final:145,climb:150,accel:205,depart:250,toga:165,missed:210},
 prop:{arrival:200,hold:170,initial:160,final:118,climb:120,accel:170,depart:195,toga:135,missed:170}
};
const airSpeedKt=(f,stage)=>typeof stage==='number'?stage:(AIR_SPEEDS[isProp(f)?'prop':'jet']?.[stage]||200);
const stagePace=stage=>typeof stage==='string'?(STAGE_PACE[stage]??airPace):airPace;
function arcLengthNm(from,to,ctrl=null){
 if(!ctrl)return Math.hypot(to[0]-from[0],to[1]-from[1])/nmPixels;
 let pxLen=0,px=from[0],py=from[1];
 for(let k=1;k<=8;k++){
  const u=k/8,a=1-u,qx=a*a*from[0]+2*a*u*ctrl[0]+u*u*to[0],qy=a*a*from[1]+2*a*u*ctrl[1]+u*u*to[1];
  pxLen+=Math.hypot(qx-px,qy-py);px=qx;py=qy;
 }
 return pxLen/nmPixels;
}
function buildAirLegs(f,startPos,specs){
 let cur=startPos;
 return specs.map(([to,stage,ctrl=null,easing=null])=>{
  const kt=airSpeedKt(f,stage),nm=arcLengthNm(cur,to,ctrl),pace=stagePace(stage);
  const dur=Math.max(4,Math.round(nm/((kt/3600)*pace)));
  cur=to;
  return [to,dur,ctrl,easing];
 });
}
const spicaAltitude=4000/sceneFeet;
function radarPoint(x,z){
 const along=(x-963)/nmPixels,right=(z-rx(963))/nmPixels;
 return [along*Math.sin(runwayBearing)+right*Math.cos(runwayBearing),along*Math.cos(runwayBearing)-right*Math.sin(runwayBearing)];
}
function mapFix([e,n],alt=0){
 return [963+nmPixels*(e*Math.sin(runwayBearing)+n*Math.cos(runwayBearing)),
         rx(963)+nmPixels*(e*Math.cos(runwayBearing)-n*Math.sin(runwayBearing)),alt];
}
function spicaHoldLegs(f,altFt=4000,startAltFt=altFt){
 // 120-ILS RWY06: 360°M inbound (356°T), left-hand racetrack on the west side of SPICA.
 const hdg=356*Math.PI/180,u=[Math.sin(hdg),Math.cos(hdg)],p=[-u[1],u[0]],R=1.25,L=4.0;
 const pt=(de,dn,a=altFt)=>mapFix([fixes.SPICA[0]+de,fixes.SPICA[1]+dn],a/sceneFeet);
 const a1=(startAltFt+altFt)/2;
 const A=pt(0,0,altFt),B=pt(R*u[0]+R*p[0],R*u[1]+R*p[1],a1),C=pt(2*R*p[0],2*R*p[1],altFt);
 const D=pt(2*R*p[0]-L*u[0],2*R*p[1]-L*u[1],altFt),E=pt(-L*u[0]-R*u[0]+R*p[0],-L*u[1]-R*u[1]+R*p[1],altFt),F=pt(-L*u[0],-L*u[1],altFt);
 return buildAirLegs(f,A,[
  [B,'hold',pt(R*u[0],R*u[1],a1)],
  [C,'hold',pt(R*u[0]+2*R*p[0],R*u[1]+2*R*p[1],altFt)],
  [D,'hold'],
  [E,'hold',pt(2*R*p[0]-L*u[0]-R*u[0],2*R*p[1]-L*u[1]-R*u[1],altFt)],
  [F,'hold',pt(-L*u[0]-R*u[0],-L*u[1]-R*u[1],altFt)],
  [A,'hold']
 ]);
}
function sandyHoldLegs(f,altFt=3000,startAltFt=altFt){
 // SANDY holding: 305°T (309°M) inbound, left-hand racetrack on the south-west side of SANDY.
 const hdg=305*Math.PI/180,u=[Math.sin(hdg),Math.cos(hdg)],p=[-u[1],u[0]],R=1.25,L=4.0;
 const pt=(de,dn,a=altFt)=>mapFix([fixes.SANDY[0]+de,fixes.SANDY[1]+dn],a/sceneFeet);
 const a1=(startAltFt+altFt)/2;
 const A=pt(0,0,altFt),B=pt(R*u[0]+R*p[0],R*u[1]+R*p[1],a1),C=pt(2*R*p[0],2*R*p[1],altFt);
 const D=pt(2*R*p[0]-L*u[0],2*R*p[1]-L*u[1],altFt),E=pt(-L*u[0]-R*u[0]+R*p[0],-L*u[1]-R*u[1]+R*p[1],altFt),F=pt(-L*u[0],-L*u[1],altFt);
 return buildAirLegs(f,A,[
  [B,'hold',pt(R*u[0],R*u[1],a1)],
  [C,'hold',pt(R*u[0]+2*R*p[0],R*u[1]+2*R*p[1],altFt)],
  [D,'hold'],
  [E,'hold',pt(2*R*p[0]-L*u[0]-R*u[0],2*R*p[1]-L*u[1]-R*u[1],altFt)],
  [F,'hold',pt(-L*u[0]-R*u[0],-L*u[1]-R*u[1],altFt)],
  [A,'hold']
 ]);
}
const phaseNames={gate:'機坪準備',cleared:'已放行',pushback:'後推中',ready:'請求滑行',taxi:'滑往 D',hold:'D 外等待',backtrack:'06 回滑',turn:'迴轉中',lined:'已對正 06',takeoff:'起飛滑跑',air:'離場爬升',departed:'離場完成',arrival:'CUBON 1C 到場',holding:'等待進場指示',approach:'ILS 06 進場',roll:'落地滑跑',exit:'脫離跑道',vacated:'已脫離跑道',parking:'滑往機位',parked:'已停妥',missed:'重飛爬升'};
// During towing the nose trails the reference point. Intersect the axle
// radius with the painted line behind it, first on the straight, then the bend.
function towAngles(f,p,leg){
 const [x,z]=f.position,[gx,startZ]=f.origin;
 const d=landingGearSpecs[f.model].nose.axle[0]/siteScale;
 const dx=gx-x;
 if(dx*dx+(startZ-z)**2<=d*d)
  return {heading:Math.atan2(-Math.sqrt(Math.max(0,d*d-dx*dx)),dx),barHeading:-Math.PI/2};
 const exitX=gx+Math.sign(leg.to[0]-gx)*standBend.span;
 let lo=0,hi=p,ax,az;
 for(let i=0;i<18;i++){
  const t=(lo+hi)/2,u=1-t;
  ax=gx+(exitX-gx)*t*t-x;
  az=u*u*startZ+2*u*t*leg.control[1]+t*t*nx(exitX)-z;
  if(ax*ax+az*az>d*d)lo=t;else hi=t;
 }
 const t=(lo+hi)/2,controlZ=leg.control[1],exitZ=nx(exitX);
 return {
  heading:Math.atan2(az,ax),
  barHeading:Math.atan2((1-t)*(startZ-controlZ)+t*(controlZ-exitZ),t*(gx-exitX))
 };
}
// Aim the nose axle at the forward intersection with the current or next leg.
// Keep the simulation origin and braking endpoints at the aircraft reference point.
function groundNoseHeading(f,p,fallback){
 if(typeof landingGearSpecs==='undefined'||typeof siteScale==='undefined')return fallback;
 const d=landingGearSpecs[f.model]?.nose.axle[0]/siteScale;
 if(!d)return fallback;
 const [x,z]=f.position;
 let a=f.origin;
 const route=f.path.slice(),last=route[route.length-1];
 if(f.phase==="backtrack"&&Math.abs(last.to[0]-x)<d+1)
  for(const [to,,control] of runwayTurn(f.rwy).legs)route.push({to,control});
 if(f.phase==="roll")route.push({control:[f.exitX,rx(f.exitX)],to:[f.exitX,rx(f.exitX)-21]});
 if(f.phase==="turn"&&last.control){
  const x=last.to[0]+Math.sign(last.to[0]-last.control[0])*d;
  route.push({to:[x,rx(x)]});
 }
 for(let j=0;j<route.length;j++){
  const {to,control:c}=route[j];
  // The nose can pass the last waypoint while the fuselage is still turning.
  const b=f.phase==='taxi'&&!c&&j===f.path.length-1?[to[0],to[1]+d,to[2]]:to;
  if(Math.hypot(b[0]-x,b[1]-z)<d){a=b;continue}
  if(!j&&!c)return fallback;
  let lo=j?0:p,hi=1,dx,dz;
  for(let i=0;i<17;i++){
   const t=(lo+hi)*.5,u=1-t;
   dx=(c?u*u*a[0]+2*t*u*c[0]+t*t*b[0]:u*a[0]+t*b[0])-x;
   dz=(c?u*u*a[1]+2*t*u*c[1]+t*t*b[1]:u*a[1]+t*b[1])-z;
   if(dx*dx+dz*dz<d*d)lo=t;else hi=t;
  }
  return Math.atan2(dz,dx);
 }
 return fallback;
}
function phaseLabel(f){
 if(f.phase==='taxi')return '滑往 '+(f.holdName||'D');
 if(f.phase==='hold')return (f.holdName||'D')+' 外等待';
 if(f.phase==='backtrack')return (f.rwy||'06')+' 回滑';
 if(f.phase==='lined')return '已對正 '+(f.rwy||'06');
 if(f.phase==='approach')return (f.visualApproach?'VIS '+(f.rwy||'06'):(f.rwy==='24'?'ILS 24':'ILS 06'))+' 進場';
 return phaseNames[f.phase];
}
const radioDur=msg=>Math.max(2.6,Math.min(5.8,1.4+msg.length*.095));
class AirportSession {
 constructor(mission=globalThis.ATC_MISSION){
  this.rate=1;this.lang='zh';
  this.time=0;this.realTime=0;this.seat='GND';this.selected=0;this.paused=false;this.done=false;this.crash=null;this.allDoneAt=null;this.runway=null;this.runwayClosedUntil=0;this.airportClosed=false;this.rain=0;this.misses=0;this.score=0;this.scoreEvents=[];this.conflict=null;this.weather='morning';this.airportStatus='';this.events=[];this.pendingRadio=[];this.chBusy={TWR:0,GND:0,APP:0,ACFT:0,ATIS:0};this.baseWind={dir:60,spd:12,gust:0};this.wind={...this.baseWind};this._nextWindDriftAt=4;this.atisSeq=0;this.atisCodeIdx=0;this.atisKey='';this.atisStarted=true;
  if(mission){this.loadMission(mission);return;}
  const flight=(id,model,owner,phase,position,airline,route,sched,gear=1)=>({id,model,owner,radio:owner,phase,position,airline,route,sched,actualTime:null,heading:0,pitch:0,bank:0,gear,path:[],busy:0,reported:false,last:'尚無許可',handoff:null,wait:0,idleWait:0,held:false,slowed:false});
  this.planes=[
   flight('AE1262','B737-800','GND','gate',[RCBS_LAYOUT.standX(2),RCBS_LAYOUT.standParkZ(2),0],'華信航空','往 台北松山 (TSA)',240,1),
   flight('B78911','A321-200','APP','arrival',mapFix([38.0,-33.7],7500/sceneFeet),'立榮航空','自 高雄 (KHH)',420,0),
   flight('B78806','ATR 72-600','GND','gate',[RCBS_LAYOUT.standX(5),RCBS_LAYOUT.standParkZ(5),0],'立榮航空','往 台北松山 (TSA)',340,1),
   flight('AE208','ATR 72-600','APP','arrival',mapFix([42.0,-37.5],8500/sceneFeet),'華信航空','自 台中 (RMQ)',580,0),
   flight('FE308','MD-82','APP','arrival',mapFix([46.0,-41.0],8500/sceneFeet),'遠東航空','自 台北松山 (TSA)',720,0)
  ];
  this.planes[1].returnRoute='往 高雄 (KHH)';this.planes[1].returnDestZh='高雄';this.planes[1].returnDestEn='Kaohsiung';
  this.planes[3].returnRoute='往 嘉義 (CYI)';this.planes[3].returnDestZh='嘉義';this.planes[3].returnDestEn='Chiayi';
  this.planes[4].returnRoute='往 台北松山 (TSA)';this.planes[4].returnDestZh='台北松山';this.planes[4].returnDestEn='Songshan';
  this.planes[0].heading=-Math.PI/2;
  this.planes[0].last='尚未申請離場放行';
  this.planes[1].last='CUBON 1C 至 SPICA';
  this.planes[2].heading=-Math.PI/2;
  this.planes[2].last='尚未申請離場放行';
  this.planes[3].last='CUBON 1C 至 SPICA';
  this.planes[4].last='CUBON 1C 至 SPICA';

  this.route(this.planes[1],'arrival',buildAirLegs(this.planes[1],this.planes[1].position,[[mapFix(fixes.CUBON,6500/sceneFeet),'arrival'],[mapFix(fixes.SPICA,spicaAltitude),'arrival']]));
  this.route(this.planes[3],'arrival',buildAirLegs(this.planes[3],this.planes[3].position,[[mapFix(fixes.CUBON,7500/sceneFeet),'arrival'],[mapFix(fixes.SPICA,5000/sceneFeet),'arrival']]));
  this.route(this.planes[4],'arrival',buildAirLegs(this.planes[4],this.planes[4].position,[[mapFix(fixes.CUBON,7500/sceneFeet),'arrival'],[mapFix(fixes.SPICA,5000/sceneFeet),'arrival']]));
  this.atisKey='morning|60/12|06|跑道開放作業';
  this.atisCodeIdx=this.atisSeq++;
  this.lastAtisText=this.formatAtisText(this.atisCodeIdx);
  const d0=radioDur(this.lastAtisText);
  this.chBusy.ATIS=2+d0;
  this.pendingRadio.push({at:2,channel:'ATIS',who:'ATIS',text:this.lastAtisText,dur:d0});
  const atisEnd=this.chBusy.ATIS;
  const t1='金門地面，2 號停機位，已抄收資訊 A，往台北松山，申請 IFR 離場許可，AE1262。';
  const e1='Kinmen Ground, AE1262 at Bay 2, Information Alpha, destination Songshan, request IFR clearance.';
  const t2='高雄近場，CUBON 1C 到場，已抄收資訊 A，請求進場指示，B78911。';
  const e2='Kaohsiung Approach, B78911 on CUBON 1C arrival, Information Alpha, request approach.';
  const t3='金門地面，5 號停機位，已抄收資訊 A，往台北松山，申請 IFR 離場許可，B78806。';
  const e3='Kinmen Ground, B78806 at Bay 5, Information Alpha, destination Songshan, request IFR clearance.';
  const t4='高雄近場，自台中起飛，CUBON 1C 到場，高度 7500 呎，已抄收資訊 A，請求進場指示，AE208。';
  const e4='Kaohsiung Approach, AE208 from Taichung on CUBON 1C arrival, 7500 feet, Information Alpha, request approach.';
  const t5='高雄近場，自台北松山起飛，CUBON 1C 到場，高度 8500 呎，已抄收資訊 A，請求進場指示，FE308。';
  const e5='Kaohsiung Approach, FE308 from Songshan on CUBON 1C arrival, 8500 feet, Information Alpha, request approach.';
  const d1=radioDur(t1),d2=radioDur(t2),d3=radioDur(t3),d4=radioDur(t4),d5=radioDur(t5);
  const at1=atisEnd+1.5,at2=at1+d1+12,at3=at2+d2+15,at4=Math.max(at3+d3+18,(this.planes[3].path[0]?.duration||95)+10);
  const at5=at4+90;
  this.planes[0].firstCallAt=at1;this.planes[1].firstCallAt=at2;
  this.planes[2].firstCallAt=at3;this.planes[3].firstCallAt=at4;
  this.planes[4].spawnAt=at4+80;this.planes[4].firstCallAt=at5;
  this.pendingRadio.push(
   {at:at1,channel:'GND',who:'AE1262',zh:t1,en:e1,dur:d1},
   {at:at2,channel:'APP',who:'B78911',zh:t2,en:e2,dur:d2},
   {at:at3,channel:'GND',who:'B78806',zh:t3,en:e3,dur:d3},
   {at:at4,channel:'APP',who:'AE208',zh:t4,en:e4,dur:d4},
   {at:at5,channel:'APP',who:'FE308',zh:t5,en:e5,dur:d5}
  );
 }
 loadMission(m){
  m=FleetVariants.normalizeMission(m);
  this.mission=JSON.parse(JSON.stringify(m));this.missionEvents=this.mission.events.map(e=>({...e,at:typeof e.at==='number'?toSimSec(e.at):e.at,fired:false}));
  this.freeMode=!!m.freeMode;this.startMinutes=typeof m.startMinutes==='number'?m.startMinutes:null;
  this.divertOnGoAround=typeof m.divertOnGoAround==='number'?Math.max(0,Math.floor(m.divertOnGoAround)):(m.divertOnGoAround?1:0);
  this.weather=m.weather.preset;this.setBaseWind(m.weather.dir,m.weather.spd,typeof m.weather.gust==='number'?m.weather.gust:0);
  this.rain=typeof m.weather.rain==='number'?m.weather.rain:0;this.runwayClosedUntil=0;this.airportClosed=false;this.airportStatus='';
  this.pendingRadio=[];this.chBusy={TWR:0,GND:0,APP:0,ACFT:0,ATIS:0};
  this.planes=m.flights.map(d=>{
   const arrival=d.kind==='arrival',stage=d.initialStage||(arrival?'arrival':'gate');
   let owner=arrival?'APP':'GND';
   const enterSim=toSimSec(d.enterAt),callSim=toSimSec(d.callAt),schedSim=toSimSec(d.sched);
   const f={...d,sched:schedSim,owner,radio:owner,phase:arrival?'arrival':'gate',position:arrival?mapFix(d.position,d.altitude/sceneFeet):[...d.position],actualTime:null,heading:arrival?0:-Math.PI/2,pitch:0,bank:0,gear:arrival?0:1,path:[],busy:0,reported:false,last:arrival?'CUBON 1C 至 SPICA':'尚未申請離場放行',handoff:null,wait:0,idleWait:0,held:false,slowed:false,spawnAt:enterSim,firstCallAt:callSim};
   let zh=d.callZh||d.id+'，'+d.route+'，'+(arrival?'請求進場指示。':'申請 IFR 離場許可。');
   let en=d.callEn||d.id+', '+(arrival?'request approach.':'request IFR clearance.');
   const rwy=d.rwy||(this.weather==='dusk'?'24':'06');

   if(!arrival&&stage==='ready'){
    const facing=pushbackFacing(f,rwy),gx=d.position[0];
    const span=standBend.span+landingGearSpecs[f.model].nose.axle[0]/siteScale;
    const endX=gx+(facing==='east'?-span:span);
    f.position=[endX,nx(endX),0];
    f.heading=(facing==='east'?0:Math.PI)-Math.atan(.0058);
    f.phase='ready';f.rwy=rwy;f.pushFacing=facing;f.last='後推完成，待命滑行';
    zh='金門地面，後推完成，請求經 N 滑行，'+f.id+'。';
    en='Kinmen Ground, '+f.id+', pushback complete, request taxi via November.';
   }else if(!arrival&&stage==='hold'){
    const tx=rwy==='24'?A:D,holdName=tx===A?'A':'D';
    const stop=linkHoldZ(tx)-3.8-landingGearSpecs[f.model].nose.axle[0]/siteScale;
    f.position=[tx,stop,0];f.heading=Math.PI/2;
    f.phase='hold';f.owner='TWR';f.radio='TWR';f.rwy=rwy;f.holdX=tx;f.holdName=holdName;f.last=holdName+' 外等待';
    zh='金門塔臺，已到 '+holdName+' 等待位置，準備好起飛，'+f.id+'。';
    en='Kinmen Tower, '+f.id+', holding short of runway at '+(twyPhonetic[holdName]||holdName)+', ready for departure.';
   }else if(arrival&&stage==='spica'){
    const appAlt=d.approachAltitude||4000;
    f.position=mapFix([fixes.SPICA[0]+3.2,fixes.SPICA[1]-2.4],appAlt/sceneFeet);
    f.last='接近 SPICA，請求進場指示';
    this.route(f,'arrival',buildAirLegs(f,f.position,[[mapFix(fixes.SPICA,appAlt/sceneFeet),'arrival']]));
    zh='高雄近場，接近 SPICA，高度 '+appAlt+' 呎，請求進場指示，'+f.id+'。';
    en='Kaohsiung Approach, '+f.id+', approaching SPICA, '+appAlt+' feet, request approach.';
   }else if(arrival&&stage==='approach'){
    f.position=rwy==='24'?mapFix(fixes.MELOG,2000/sceneFeet):mapFix(fixes.SPICA,spicaAltitude);
    f.rwy=rwy;f.owner='TWR';f.radio='TWR';f.last='ILS '+rwy+' 進場';
    this.route(f,'approach',this.actionLegs(f,rwy==='24'?'ils24':'ils'));
    zh='金門塔臺，建立 ILS '+rwy+' 進場，請求落地許可，'+f.id+'。';
    en='Kinmen Tower, '+f.id+', established ILS Runway '+rwy+', request landing clearance.';
   }else if(arrival){
    this.route(f,'arrival',buildAirLegs(f,f.position,[[mapFix(fixes.CUBON,Math.max(6500,d.altitude-1000)/sceneFeet),'arrival'],[mapFix(fixes.SPICA,(d.approachAltitude||4000)/sceneFeet),'arrival']]));
   }
   this.pendingRadio.push({at:callSim,channel:f.radio,who:d.id,zh,en,dur:radioDur(zh)});return f;
  });
  if(this.freeMode){
   this.freeConfig=m.freeConfig||{};
   this.freeShiftEndSim=this.freeConfig.durationMin>0?(this.freeConfig.durationMin*60)/gameClockScale:0;
   this._usedCallsigns=new Set();
   for(const p of this.planes){this._usedCallsigns.add(p.id);this._usedCallsigns.add(incrementFlightId(p.id));}
   const busy=this.freeConfig.busy||'normal';
   this._nextFreeSpawnAt=busy==='extreme'?55:busy==='busy'?85:busy==='calm'?170:130;
   this._nextFreeWeatherAt=240+Math.random()*140;
   this._freeAltToggle=0;
  }
  this.atisKey='';this.updateAtis(true);
 }
 runMissionEvents(){
  for(const e of this.missionEvents||[]){
   if(e.fired)continue;
   const f=this.planes.find(p=>p.id===e.flight||p.originalId===e.flight);
   if(e.trigger==='phase' ? !f||f.phase!==e.phase||f.spawnAt>this.time : this.time<e.at)continue;
   e.fired=true;
   if(e.action==='weather'){this.setWeather(e.preset);this.setBaseWind(e.dir,e.spd,typeof e.gust==='number'?e.gust:0);if(typeof e.rain==='number')this.rain=e.rain;this.atisKey='';this.updateAtis();}
   if(e.action==='message')this.note('TWR','任務',e.message,e.message);
   if(e.action==='goAround'&&f&&['approach','holding','arrival'].includes(f.phase))this.goAround(f);
   if(e.action==='airportClose'){
    this.airportClosed=true;
    this.airportStatus=e.status||'颱風關場（僅供離場撤離）';
    this.atisKey='';this.updateAtis();
    this.raiseConflict(this.t('⚠ 颱風關場！暫停進場，所有未落地來機主動折返本島','⚠ Airport closed due to typhoon! All inbound flights diverting'),8);
    for(const p of this.planes){
     if(p.kind==='arrival'&&['arrival','holding','approach','missed'].includes(p.phase)){
      if(p.spawnAt>this.time){
       p.spawnAt=0;p.phase='departed';p.returnRoute='';p.diverted=true;p.completedAt=this.time;
      }else{
       this.divertFlight(p,true);
      }
     }
    }
   }
  }
 }
 t(zh,en){return this.lang==='en'?en:zh}
 setLang(lang){
  this.lang=lang==='en'?'en':'zh';
  this.lastAtisText=this.formatAtisText();
 }
 windPhrase(){
  const wDir=String(this.wind.dir).padStart(3,'0'),g=windGustKt(this.wind);
  if(g>=this.wind.spd+10)return this.t('地面風 '+wDir+'° '+this.wind.spd+' 浬，最大陣風 '+g+' 浬','wind '+wDir+' at '+this.wind.spd+', gusting '+g);
  return this.t('地面風 '+wDir+'° '+this.wind.spd+' 浬','wind '+wDir+' at '+this.wind.spd);
 }
 addScore(delta,label){
  this.score=Math.max(0,this.score+delta);
  this.scoreEvents.push({delta,label,at:this.time});
 }
 scoreAction(f,id,prePhase){
  const skip=new Set(['menuSpica','menuSandy','holdMenuBack','menuPush06','menuPush24','pushMenuBack','holdGround','missed','waitTakeoff','release']);
  if(skip.has(id))return;
  if(!f._scoredKeys)f._scoredKeys=new Set();
  const key=prePhase+':'+id;
  if(f._scoredKeys.has(key))return;
  f._scoredKeys.add(key);
  this.addScore(25,f.id+' 指令執行');
 }
 isWaitingForAtc(f){
  if(!f.reported||f.handoff||f.held||f.busy>this.time||this.chBusy[f.owner]>this.time)return false;
  if(!this.actions(f).length)return false;
  if(['gate','cleared','ready','hold','lined','vacated','arrival','holding'].includes(f.phase))return true;
  if(f.phase==='approach')return (f.owner==='APP'&&f.path.length<=2)||(f.owner==='TWR'&&!f.land);
  if(f.phase==='air')return f.owner==='TWR'||(f.owner==='APP'&&f.path.length<=2);
  return false;
 }
 raiseConflict(msg,dur=5){
  this.conflict={msg,until:this.time+dur};
 }
 canVisualApproach(f){return /^C[\s-]?130(?:[A-Z]|\b)/i.test(f?.model||'')&&!['fog','night'].includes(this.weather);}
 setBaseWind(dir,spd,gust=0){
  const d=((Math.round(Number(dir)||0)%360)+360)%360;
  const s=Math.max(0,Math.round(Number(spd)||0));
  const g=typeof gust==='number'&&gust>0?Math.round(gust):0;
  this.baseWind={dir:d,spd:s,gust:g};
  this.wind={dir:d,spd:s,gust:g};
  this._nextWindDriftAt=this.time+3.5+Math.random()*2.5;
 }
 tickWindDrift(){
  if(this.time<(this._nextWindDriftAt||0))return;
  this._nextWindDriftAt=this.time+3.5+Math.random()*3.0;
  const bw=this.baseWind||this.wind;
  if(!bw)return;
  const baseGust=windGustKt(bw),hasGust=baseGust>=bw.spd+10;
  const dirSpan=hasGust||bw.spd>=18?15:10;
  const dOff=Math.round(((Math.random()*2-1)*dirSpan)/5)*5;
  const nextDir=((bw.dir+dOff)%360+360)%360;
  let nextSpd;
  if(hasGust&&Math.random()<0.25){
   nextSpd=Math.round(bw.spd+(baseGust-bw.spd)*(0.45+Math.random()*0.45));
  }else{
   const sSpan=hasGust?3:2;
   nextSpd=Math.max(2,bw.spd+Math.round((Math.random()*2-1)*sSpan));
  }
  this.wind={dir:nextDir,spd:nextSpd,gust:bw.gust||0};
 }
 setWeather(preset){
  const presets={
   morning:{dir:60,spd:12,label:'晴朗早班，能見度 10KM'},
   fog:{dir:50,spd:6,label:'金門濃霧，RVR 550M，低能見度作業'},
   crosswind:{dir:340,spd:24,gust:35,label:'東北強側風，注意跑道側風限制'},
   dusk:{dir:240,spd:14,label:'黃昏暮色，建議使用 RWY 24'},
   night:{dir:60,spd:8,label:'晴朗夜景，助航燈光開啟'}
  };
  const p=presets[preset]||presets.morning;
  this.weather=preset in presets?preset:'morning';
  this.setBaseWind(p.dir,p.spd,p.gust||0);
  this.atisKey='';
  this.atisStarted=true;
  this.updateAtis();
 }
 formatAtisText(idx=this.atisCodeIdx){
  const rwys=[...new Set(this.planes.map(p=>p.rwy).filter(Boolean))];
  const rwyText=rwys.length?rwys.join(' / '):(this.weather==='dusk'?'24':'06');
  const code=String.fromCharCode(65+(idx%26));
  const bw=this.baseWind||this.wind;
  const wDir=String(bw.dir).padStart(3,'0'),g=windGustKt(bw);
  if(this.lang==='en'){
   const wxEn={morning:'sky clear, visibility 10 kilometers',fog:'fog, RVR 550 meters',crosswind:'strong northeast crosswind',dusk:'dusk, visibility 8 kilometers',night:'clear night, visibility 10 kilometers'}[this.weather]||'visibility 10 kilometers';
   const rainEn=this.rain>0.7?', heavy rain, wet runway':this.rain>0?', light rain, wet runway':this.rain<0?', wet runway':'';
   const gustEn=g>=bw.spd+10?', gusting '+g+' knots':'';
   const condEn=this.airportStatus?'runway status '+this.airportStatus:'airfield open';
   return 'Kinmen Information '+natoAlpha(idx)+', '+wxEn+rainEn+', wind '+wDir+' at '+bw.spd+' knots'+gustEn+', Runway '+rwyText+' in use, '+condEn+'.';
  }
  const wxText={morning:'晴朗，能見度 10KM',fog:'濃霧，RVR 550M',crosswind:'東北強風，注意側風',dusk:'黃昏，能見度 8KM',night:'晴朗夜景，能見度 10KM'}[this.weather]||'晴朗';
  const rainZh=this.rain>0.7?'，大雨跑道濕滑':this.rain>0?'，小雨跑道濕滑':this.rain<0?'，雨後濕滑跑道':'';
  const windZh=g>=bw.spd+10?bw.spd+'G'+g+'KT':bw.spd+'KT';
  const cond=this.airportStatus||'跑道開放作業';
  return '金門資訊 '+code+'，'+wxText+rainZh+'，風向 '+wDir+'° '+windZh+'，使用跑道 '+rwyText+'，'+cond+'。';
 }
 updateAtis(){
  if(!this.atisStarted){
   if(this.time<3&&this.realTime<3)return;
   this.atisStarted=true;
  }
  const rwys=[...new Set(this.planes.map(p=>p.rwy).filter(Boolean))];
  const rwyText=rwys.length?rwys.join(' / '):(this.weather==='dusk'?'24':'06');
  const cond=this.airportStatus||'跑道開放作業';
  const bw=this.baseWind||this.wind;
  const key=this.weather+'|'+this.rain+'|'+bw.dir+'/'+bw.spd+'G'+windGustKt(bw)+'|'+rwyText+'|'+cond;
  if(key===this.atisKey)return;
  this.atisKey=key;
  this.atisCodeIdx=this.atisSeq++;
  this.lastAtisText=this.formatAtisText(this.atisCodeIdx);
  this.note('ATIS','ATIS',this.lastAtisText);
 }
 note(channel,who,text,enText){
  const raw=enText?this.t(text,enText):text;
  const isAcft=!/^(TWR|GND|APP|ATIS|協調)$/.test(who);
  const comma=this.lang==='en'?', ':'，',end=this.lang==='en'?'.':'。';
  const msg=isAcft&&!raw.startsWith('⚠')&&!raw.includes(who)?raw.replace(/[。.]$/,'')+comma+who+end:raw;
  const enRaw=enText||text;
  const enMsg=isAcft&&!enRaw.startsWith('⚠')&&!enRaw.includes(who)?enRaw.replace(/[。.]$/,'')+', '+who+'.':enRaw;
  if(channel==='協調'){
   this.events.push({time:Math.floor(this.time),simTime:this.time,channel,who,text:msg,dur:0});
   return;
  }
  const ch=(channel==='TWR'||channel==='GND'||channel==='APP'||channel==='ATIS')?channel:(who==='TWR'||who==='GND'||who==='APP'||who==='ATIS'?who:'GND');
  const dur=radioDur(msg);
  if(this.chBusy[ch]>this.time){
   const at=this.chBusy[ch]+.6;
   this.pendingRadio.push({at,channel,who,text:msg,en:enMsg,dur});
   this.chBusy[ch]=at+dur;
   if(channel&&this.chBusy[channel]!==undefined)this.chBusy[channel]=Math.max(this.chBusy[channel],at+dur);
  }else{
   this.events.push({time:Math.floor(this.time),simTime:this.time,channel,who,text:msg,en:enMsg,dur});
   this.chBusy[ch]=this.time+dur;
   if(channel&&this.chBusy[channel]!==undefined)this.chBusy[channel]=Math.max(this.chBusy[channel],this.time+dur);
  }
 }
 route(f,phase,legs){
  f.phase=phase;if(phase==='approach'){f._wxGoAroundChecked=false;f._pendingWxGoAround=null;}f.path=legs.map(([to,duration,control=null,easing=null,reverse=false])=>({to,duration,control,easing,reverse,elapsed:0}));f.origin=[...f.position];
 }
 advance(realSeconds){if(!this.paused&&!this.done)this.realTime+=realSeconds;this.tick(realSeconds*this.rate)}
 isChannelBusy(seat,f){
  return this.chBusy[seat]>this.time||(f&&f.busy>this.time);
 }
 say(f,text,reply,clearance=true){
  const zhText=Array.isArray(text)?text[0]:text,enText=Array.isArray(text)?text[1]:text;
  const zhReply=Array.isArray(reply)?reply[0]:reply,enReply=Array.isArray(reply)?reply[1]:reply;
  const body=this.t(zhText,enText),repBody=this.t(zhReply,enReply);
  const inst=f.id+(this.lang==='en'?', ':'，')+body;
  const enInst=f.id+', '+enText;
  const instDur=radioDur(inst);
  const instStart=Math.max(this.time,this.chBusy[this.seat]);
  const instEnd=instStart+instDur;
  if(instStart<=this.time){
   this.events.push({time:Math.floor(this.time),simTime:this.time,channel:this.seat,who:this.seat,text:inst,en:enInst,dur:instDur});
  }else{
   this.pendingRadio.push({at:instStart,channel:this.seat,who:this.seat,text:inst,en:enInst,dur:instDur});
  }
  const clean=repBody.replace(new RegExp('(?:[，,]\\s*'+f.id+')?[。.]?$'),'')+(this.lang==='en'?', '+f.id+'.':'，'+f.id+'。');
  const enClean=enReply.replace(new RegExp('(?:[，,]\\s*'+f.id+')?[。.]?$'),'')+', '+f.id+'.';
  const replyAt=instEnd+.8;
  const replyDur=radioDur(clean);
  const replyEnd=replyAt+replyDur;
  this.pendingRadio.push({at:replyAt,channel:this.seat,who:f.id,text:clean,en:enClean,dur:replyDur});
  this.chBusy[this.seat]=replyEnd;
  this.chBusy.ACFT=Math.max(this.chBusy.ACFT,replyEnd);
  if(clearance)f.last=zhText;
  f.instEnd=instEnd;
  f.replyAt=replyAt;
  f.busy=replyEnd;
 }
 eta(f){return f.path.reduce((sum,leg)=>sum+leg.duration-leg.elapsed,0)}
 targetSeat(f){
  if(f.phase==='hold'&&f.owner==='GND')return 'TWR';
  if(f.phase==='air'&&f.owner==='TWR')return 'APP';
  if(f.phase==='approach'&&f.owner==='APP'&&f.path.length<=2)return 'TWR';
  if(['roll','exit','vacated'].includes(f.phase)&&f.owner==='TWR'){
   if(f.phase==='roll'&&(f.path[0]?.elapsed??1)<1)return;
   return 'GND';
  }
  if(f.phase==='missed'&&f.owner==='TWR')return 'APP';
 }
 actions(f,seat=this.seat){
  if(this.done||this.paused||!f||!f.reported)return [];
  const h=f.handoff,s=seat;
  if(h)return [];
  if(s!==f.owner)return [];
  const out=[],to=this.targetSeat(f);
  if(to)out.push(['offer','移交'+seats[to].shortLabel]);
  switch(f.phase){
   case 'gate':out.push(['clearance','離場許可']);break;
   case 'cleared':
    if(f._pushMenu==='06'||f._pushMenu==='24'){
     if(f._pushMenu==='06')out.push(['push06W','後推朝西'],['push06E','後推朝東'],['pushMenuBack','返回']);
     else out.push(['push24E','後推朝東'],['push24W','後推朝西'],['pushMenuBack','返回']);
    }else{
     out.push(['menuPush06','RWY 06 後推'],['menuPush24','RWY 24 後推']);
    }
    break;
   case 'ready':{
    const holds=[['A',A],['B',B],['C',C],['D',D]].filter(([,tx])=>f.pushFacing==='east'?tx>f.position[0]+15:tx<f.position[0]-15);
    for(const [name] of holds)out.push(['taxi'+name,name]);
    break;
   }
   case 'taxi':case 'parking':if(s==='GND')out.push(f.held?['resumeGround','繼續滑行']:['holdGround','原地等待']);break;
   case 'hold':if(s==='TWR'&&!(this.runwayClosedUntil>this.time)){
    const rwy=f.rwy||'06';
    out.push(['lineup',rwy+' 跑道頭等待']);
    if(isProp(f)&&((rwy==='06'&&(f.holdName==='D'||f.holdName==='C'))||(rwy==='24'&&(f.holdName==='C'||f.holdName==='B')))){
     out.push(['lineupInt','由 '+f.holdName+' 進跑道']);
    }
   }break;
   case 'backtrack':case 'turn':if(s==='TWR'&&!f.takeoffCleared&&!(this.runwayClosedUntil>this.time))out.push(['takeoff','許可起飛'],['waitTakeoff','等待起飛']);break;
   case 'lined':if(s==='TWR'&&!(this.runwayClosedUntil>this.time))out.push(['takeoff','許可起飛'],['waitTakeoff','等待起飛']);break;
   case 'arrival':
    if(f._holdMenu==='SPICA'){
     out.push(['holdSpica4000','4000 呎'],['holdSpica5000','5000 呎'],['holdSpica6000','6000 呎'],['holdMenuBack','返回']);
    }else if(f._holdMenu==='SANDY'){
     out.push(['holdSandy3000','3000 呎'],['holdSandy4000','4000 呎'],['holdSandy5000','5000 呎'],['holdMenuBack','返回']);
    }else{
     if(!this.airportClosed){
      out.push(['ils','06 ILS 進場'],['ils24','24 ILS 進場']);
      if(this.canVisualApproach(f))out.push(['vis06','06 目視進場'],['vis24','24 目視進場']);
     }
     out.push(['menuSpica','SPICA 盤旋'],['menuSandy','SANDY 盤旋']);
    }
    break;
   case 'holding':{
    const fix=f.holdFix||'SPICA',cur=f.holdAltFt||(fix==='SANDY'?3000:4000);
    const alts=fix==='SANDY'?[3000,4000,5000]:[4000,5000,6000];
    if(!this.airportClosed){
     out.push(['ils','06 ILS 進場'],['ils24','24 ILS 進場']);
     if(this.canVisualApproach(f))out.push(['vis06','06 目視進場'],['vis24','24 目視進場']);
    }
    for(const a of alts){
     if(a!==cur)out.push(['alt'+fix+a,(a<cur?'降至 ':'升至 ')+a+' 呎']);
    }
    break;
   }
   case 'approach':
    if(s==='APP'&&f.path.length>1)out.push(f.slowed?['resumeSpeed','正常速度']:['slow','減速']);
    if(s==='TWR'){
     if(!f.land&&!this.airportClosed&&!(this.runwayClosedUntil>this.time)){
      if(isProp(f)){
       if(f.rwy==='24')out.push(['landC','落地／C 脫離'],['landD','落地／D 脫離']);
       else out.push(['landC','落地／C 脫離'],['land','落地／B 脫離']);
      }else{
       if(f.rwy==='24')out.push(['landD','落地／D 脫離']);
       else out.push(['land','落地／B 脫離'],['landA','落地／A 脫離']);
      }
     }
     out.push(['missed','重飛']);
    }break;
   case 'air':if(s==='APP'){
    if(f.diverted){
     out.push(['release','許可折返']);
    }else{
     out.push(['release','離場指示']);
     if(f.maxAltFt===3000)out.push(['climb6000','升至 6000 呎']);
     else out.push(['climb3000','限高 3000 呎']);
    }
   }break;
   case 'vacated':if(s==='GND'){
    for(let n=1;n<=6;n++)out.push(['stand'+n,'N→'+n+' 號機位']);
   }break;
  }
  return out;
 }
 actionLegs(f,id){
  const twyMap={taxiD:D,taxiC:C,taxiB:B,taxiA:A};
  if(id==='push06'||id==='push24'||id==='push06W'||id==='push06E'||id==='push24E'||id==='push24W'){
   const rwy=id.startsWith('push24')?'24':'06',facing=id.endsWith('E')?'east':id.endsWith('W')?'west':pushbackFacing(f,rwy),gx=f.position[0];
   const radius=standBend.depth,speed=1.5,turnZ=nx(gx)-radius;
   // Finish with the axle at the painted junction and the body aligned on N.
   const span=standBend.span+landingGearSpecs[f.model].nose.axle[0]/siteScale;
   const endX=gx+(facing==='east'?-span:span);
   const straight=Math.max(0,turnZ-f.position[1]);
   return [[[gx,turnZ,0],straight/speed+1.5,null,'pushStart',true],
           [[endX,nx(endX),0],(radius+span)/speed+1.5,[gx,nx(gx),0],'pushStop',true]];
  }
  if(id==='lineup')id=f.rwy==='24'?'line24':'line06';
  if(twyMap[id]!==undefined){
   const tx=twyMap[id],sx=f.position[0];
   const stop=linkHoldZ(tx)-3.8-landingGearSpecs[f.model].nose.axle[0]/siteScale;
   if(tx===A){
    const legs=[],d0=Math.max(0,1598-sx);
    if(d0>6)legs.push([[1598,nx(1598),0],Math.max(4,Math.round(d0/5.8)),null,'taxiStart']);
    legs.push([[A,469,0],9,[A,nx(A),0],d0<=6?'taxiStart':null],[[A,stop,0],5,null,'brake']);
    return legs;
   }
   const dir=tx<sx?1:-1,d0=Math.abs(sx-(tx+dir*23));
   const legs=[];
   if(Math.abs(sx-tx)>26)legs.push([[tx+dir*23,nx(tx+dir*23),0],Math.max(5,Math.round(d0/5.8)),null,'taxiStart']);
   legs.push([[tx,nx(tx)+22,0],8,[tx,nx(tx),0],Math.abs(sx-tx)<=26?'taxiStart':null],[[tx,stop,0],6,null,'brake']);
   return legs;
  }
  // Give the aircraft time to cross the hold line and turn onto the runway.
  const runwayEntrySeconds=9, runwayCornerSeconds=8;
  if(id==='line06'){
   const tx=f.holdX||D;
   return [[[tx,rx(tx)-21,0],runwayEntrySeconds,null,'taxiStart'],[[tx-21,rx(tx-21),0],runwayCornerSeconds,[tx,rx(tx),0]],[runwayTurn('06').start,Math.max(10,Math.round((tx-threshold)/10.5)),null,'backtrackCruise']];
  }
  if(id==='line24'){
   const tx=f.holdX||A;
   if(tx===A)return [[[A,rx(A)-21,0],runwayEntrySeconds,null,'taxiStart'],[[A-21,rx(A-21),0],9,[A,rx(A),0],'brake']];
   return [[[tx,rx(tx)-21,0],runwayEntrySeconds,null,'taxiStart'],[[tx+21,rx(tx+21),0],runwayCornerSeconds,[tx,rx(tx),0]],[runwayTurn('24').start,Math.max(10,Math.round((threshold24-tx)/10.5)),null,'backtrackCruise']];
  }
  if(id==='lineupInt'){
   const tx=f.holdX||D,rwy=f.rwy||'06',dir=rwy==='24'?-1:1;
   return [[[tx,rx(tx)-21,0],runwayEntrySeconds,null,'taxiStart'],[[tx+dir*21,rx(tx+dir*21),0],9,[tx,rx(tx),0],'brake']];
  }
  if(id==='takeoff'){
   const dir=f.rwy==='24'?-1:1,m=String(f.model||'');
   const cfg=/ATR|DH8|Q400|SF34/i.test(m)?[760,14,30]
    :/C[\s-]?130/i.test(m)?[860,14,32]
    :/MD-?82/i.test(m)?[1420,15,41]
    :/A321/i.test(m)?[1380,15,40]
    :[1280,15,38];
   const endX=f.position[0]+dir*cfg[0];
   return [[[endX,rx(endX),cfg[1]],cfg[2],null,'takeoff']];
  }
  if(id==='ils'){
   const td=isProp(f)?threshold+100:threshold+140;
   const skirtPx=[-8014,rx(-8014),2300/sceneFeet],fapPx=[-4043,rx(-4043),1450/sceneFeet];
   const startPos=f.phase==='holding'&&f.path.length?f.path[f.path.length-1].to:f.position;
   const specs=[];
   if(f.phase==='arrival'){
    if(f.path.length>1)specs.push([mapFix(fixes.CUBON,6500/sceneFeet),'arrival']);
    specs.push([mapFix(fixes.SPICA,spicaAltitude),'arrival']);
   }
   specs.push([skirtPx,'initial',[-12000,rx(-12000),2300/sceneFeet]],[fapPx,'initial'],[[td,rx(td),0],'final',null,'flare']);
   return buildAirLegs(f,startPos,specs);
  }
  if(id==='ils24'){
   const td=isProp(f)?threshold24-100:threshold24-140;
   const indokPx=mapFix(fixes.INDOK,2000/sceneFeet),fap24=[5650,rx(5650),1380/sceneFeet];
   const arcCtrl=mapFix([8.8,0.6],2000/sceneFeet);
   const startPos=f.phase==='holding'&&f.path.length?f.path[f.path.length-1].to:f.position;
   const specs=[];
   if(f.phase==='arrival'){
    if(f.path.length>1)specs.push([mapFix(fixes.CUBON,7500/sceneFeet),'arrival']);
    if(f.path.length>1||radarPoint(...f.position)[0]>20)specs.push([mapFix(fixes.POSTY,5000/sceneFeet),'arrival']);
   }else if(f.phase==='holding'&&f.holdFix==='SANDY'){
    specs.push([mapFix(fixes.AMTIK,2000/sceneFeet),'initial']);
   }
   specs.push([mapFix(fixes.MELOG,2000/sceneFeet),'initial'],[indokPx,'initial',arcCtrl],[fap24,'initial',[7200,rx(7200),1650/sceneFeet]],[[td,rx(td),0],'final',null,'flare']);
   return buildAirLegs(f,startPos,specs);
  }
  if(id==='vis06'){
   const td=isProp(f)?threshold+100:threshold+140;
   const startPos=f.phase==='holding'&&f.path.length?f.path[f.path.length-1].to:f.position;
   const downwind06=[-800,rx(-800)+1800,1850/sceneFeet];
   const base06=[-3600,rx(-3600)+900,1350/sceneFeet],ctrlA=[-3600,rx(-3600)+1800,1600/sceneFeet];
   const final06=[-2200,rx(-2200),820/sceneFeet],ctrlB=[-3600,rx(-3600),1080/sceneFeet];
   const entryCtrl=startPos[0]<200&&startPos[1]>rx(0)+2600?[600,rx(600)+2800,1950/sceneFeet]:null;
   return buildAirLegs(f,startPos,[[downwind06,'initial',entryCtrl],[base06,'initial',ctrlA],[final06,'initial',ctrlB],[[td,rx(td),0],'final',null,'flare']]);
  }
  if(id==='vis24'){
   const td=isProp(f)?threshold24-100:threshold24-140;
   const startPos=f.phase==='holding'&&f.path.length?f.path[f.path.length-1].to:f.position;
   const downwind24=[2700,rx(2700)+1800,1850/sceneFeet];
   const base24=[5500,rx(5500)+900,1350/sceneFeet],ctrlA=[5500,rx(5500)+1800,1600/sceneFeet];
   const final24=[4100,rx(4100),820/sceneFeet],ctrlB=[5500,rx(5500),1080/sceneFeet];
   if(startPos[0]>4200){
    const baseEntry=[5500,rx(5500)+1500,1550/sceneFeet];
    return buildAirLegs(f,startPos,[[baseEntry,'initial'],[final24,'initial',ctrlB],[[td,rx(td),0],'final',null,'flare']]);
   }
   const entryCtrl=startPos[1]>rx(0)+2600?[1000,rx(1000)+2800,1950/sceneFeet]:null;
   return buildAirLegs(f,startPos,[[downwind24,'initial',entryCtrl],[base24,'initial',ctrlA],[final24,'initial',ctrlB],[[td,rx(td),0],'final',null,'flare']]);
  }
  if(id.startsWith('holdSpica')){
   const altFt=Number(id.slice(9))||4000,spicaPt=mapFix(fixes.SPICA,altFt/sceneFeet);
   return [...buildAirLegs(f,f.position,[[spicaPt,'arrival']]),...spicaHoldLegs(f,altFt)];
  }
  if(id.startsWith('holdSandy')){
   const altFt=Number(id.slice(9))||3000,sandyPt=mapFix(fixes.SANDY,altFt/sceneFeet);
   return [...buildAirLegs(f,f.position,[[sandyPt,'arrival']]),...sandyHoldLegs(f,altFt)];
  }
  if(id.startsWith('stand')){
   const stand=Math.max(1,Math.min(6,Number(id.slice(5))||3)),x=RCBS_LAYOUT.standX(stand),standZ=RCBS_LAYOUT.standParkZ(stand),ex=f.exitX||B;
   if(f.exitName==='A')return [[[A,469,0],3,null,'taxiStart'],[[1598,nx(1598),0],9,[A,nx(A),0]],[[x+standBend.span,nx(x+standBend.span),0],Math.max(4,Math.round(Math.abs(1598-(x+standBend.span))/5.8))],[[x,nx(x)-standBend.depth,0],8,[x,nx(x),0]],[[x,standZ,0],13,null,'brake']];
   const dir=x>ex?1:-1,dN=Math.abs((x-dir*standBend.span)-(ex+dir*23));
   if(Math.abs(x-ex)<8)return [[[ex,nx(ex)+22,0],4,null,'taxiStart'],[[x,nx(x)-standBend.depth,0],9,[ex,nx(ex),0]],[[x,standZ,0],13,null,'brake']];
   if(Math.abs(x-ex)<38){
    const midX=(ex+x)/2;
    return [[[ex,nx(ex)+22,0],4,null,'taxiStart'],[[midX,nx(midX),0],7,[ex,nx(ex),0]],[[x,nx(x)-standBend.depth,0],7,[x,nx(x),0]],[[x,standZ,0],13,null,'brake']];
   }
   return [[[ex,nx(ex)+22,0],4,null,'taxiStart'],[[ex+dir*23,nx(ex+dir*23),0],8,[ex,nx(ex),0]],[[x-dir*standBend.span,nx(x-dir*standBend.span),0],Math.max(5,Math.round(dN/5.8))],[[x,nx(x)-standBend.depth,0],8,[x,nx(x),0]],[[x,standZ,0],13,null,'brake']];
  }
  return null;
 }
 issue(id){
  const f=this.planes[this.selected];
  if(!f||this.isChannelBusy(this.seat,f)||!this.actions(f).some(([key])=>key===id))return false;
  const prePhase=f.phase;
  f.idleWait=0;
  if(id==='offer'){
   const to=this.targetSeat(f),station=seats[to];
   f.handoff={to,stage:'tuning'};
   this.note('協調',f.owner,'交 '+to+'：'+f.id+'，'+phaseLabel(f)+'；最後許可：'+f.last);
   this.say(f,
    ['聯絡'+station.label+' '+station.freq+'。','contact '+station.enLabel+' '+station.freq+'.'],
    ['轉 '+station.freq+'。','Contact '+station.freq+'.'],
    false);
   this.scoreAction(f,id,prePhase);
   return true;
  }
  if(id==='assume'){
   f.owner=f.handoff.to;f.handoff=null;this.note(this.seat,this.seat,'收到 '+f.id+'，已接管。',f.id+', radar contact.');
   this.scoreAction(f,id,prePhase);
   if(f.phase==='missed'&&!f.path.length)this.restartApproach(f);return true;
  }
  if(id==='clearance'){
   const destEn=f.returnDestEn||'Songshan',sid=(f.rwy||(this.weather==='dusk'?'24':'06'))==='24'?'CUBON 1B':'CUBON 1A';
   this.say(f,
    ['許可依 '+sid+' 離場，初始爬升 6000 呎，應答機 4210。','cleared to '+destEn+' via '+sid+' departure, climb 6000 feet, squawk 4210.'],
    ['許可 '+sid+' 離場，6000 呎，應答機 4210。','Cleared '+sid+', 6000 feet, squawk 4210.']);
   f.phase='cleared';
  }else if(id==='menuPush06'||id==='menuPush24'||id==='pushMenuBack'){
   f._pushMenu=id==='menuPush06'?'06':id==='menuPush24'?'24':null;
   return true;
  }else if(id==='push06'||id==='push24'||id==='push06W'||id==='push06E'||id==='push24E'||id==='push24W'){
   f._pushMenu=null;
   f.rwy=id.startsWith('push24')?'24':'06';
   f.pushFacing=id.endsWith('E')?'east':id.endsWith('W')?'west':pushbackFacing(f,f.rwy);
   const dirText=f.pushFacing==='east'?'東':'西',dirEn=f.pushFacing==='east'?'east':'west';
   this.say(f,
    ['使用 '+f.rwy+' 跑道，許可後推開車，機頭朝'+dirText+'對正 N。','Runway '+f.rwy+', pushback and start approved, face '+dirEn+' on November.'],
    ['使用 '+f.rwy+' 跑道，後推朝'+dirText+'。','Runway '+f.rwy+', pushback approved, face '+dirEn+'.']);
   f.moveAfter=f.busy;
   if(bridgeStand(f)&&!f._turnedAround){
    f.bridgeUntil=this.time+bridgeTravel;
    f.moveAfter=Math.max(f.moveAfter,f.bridgeUntil);
   }
   f.tug={start:this.time,stand:f.position.slice()};
   f.moveAfter=Math.max(f.moveAfter,this.time+5);
   this.route(f,'pushback',this.actionLegs(f,id));
  }else if(id.startsWith('taxi')){
   const name=id.slice(4),twyMap={D,C,B,A},ph=twyPhonetic[name]||name;
   f.holdName=name;f.holdX=twyMap[name];
   this.say(f,
    ['經 N 滑行至 '+name+'，跑道外等待。','taxi via November, hold short of runway at '+ph+'.'],
    ['經 N 至 '+name+'，跑道外等待。','Via November, hold short '+ph+'.']);
   f.moveAfter=f.busy;
   this.route(f,'taxi',this.actionLegs(f,id));
  }else if(id==='lineup'||id==='lineupInt'||id==='line06'||id==='line24'){
   const rwy=id==='line24'?'24':id==='line06'?'06':(f.rwy||'06');
   const legId=id==='lineupInt'?'lineupInt':(rwy==='24'?'line24':'line06');
   if(this.runway&&this.runway!==f.id){
    const msg=this.t('⚠ 跑道衝突：'+this.runway+' 正在使用跑道','⚠ Runway conflict: '+this.runway+' using runway');
    this.note('TWR',f.id,msg);
    this.raiseConflict(msg);
   }
   this.runway=f.id;f.rwy=rwy;f.takeoffCleared=false;
   // Runway entry supersedes a ground hold from the preceding taxi clearance.
   f.held=false;f.holdFactor=1;
   const needBacktrack=id!=='lineupInt'&&(rwy==='06'||f.holdX!==A);
   const hPh=twyPhonetic[f.holdName]||f.holdName;
   this.say(f,
    id==='lineupInt'
     ?['由 '+f.holdName+' 進入 '+f.rwy+' 跑道，對正待命。','via '+hPh+', line up Runway '+f.rwy+' and wait.']
     :['進入跑道，回滑至 '+f.rwy+' 跑道頭對正待命。','line up and backtrack Runway '+f.rwy+' and wait.'],
    id==='lineupInt'
     ?['由 '+f.holdName+' 進跑道待命。','Via '+hPh+', line up Runway '+f.rwy+'.']
     :['進跑道回滑 '+f.rwy+' 對正待命。','Line up and backtrack Runway '+f.rwy+'.']);
   f.moveAfter=f.busy;
   this.route(f,needBacktrack?'backtrack':'turn',this.actionLegs(f,legId));
  }else if(id==='waitTakeoff'){
   f.takeoffCleared=false;
   const rwy=f.rwy||'06';
   this.say(f,
    ['於 '+rwy+' 跑道頭等待起飛。','hold position on Runway '+rwy+', expect takeoff shortly.'],
    [rwy+' 跑道頭等待起飛。','Holding on Runway '+rwy+'.']);
  }else if(id==='takeoff'){
   const rwy=f.rwy||'06',wDir=String(this.wind.dir).padStart(3,'0'),g=windGustKt(this.wind);
   const wZh=g>=this.wind.spd+10?'地面風 '+wDir+'° '+this.wind.spd+' 浬，最大陣風 '+g+' 浬':'地面風 '+wDir+'° '+this.wind.spd+' 浬';
   const wEn=g>=this.wind.spd+10?'wind '+wDir+' at '+this.wind.spd+', gusting '+g:'wind '+wDir+' at '+this.wind.spd;
   this.say(f,
    [wZh+'，'+rwy+' 跑道，許可起飛。',wEn+', Runway '+rwy+', cleared for takeoff.'],
    [rwy+' 跑道許可起飛。','Runway '+rwy+', cleared for takeoff.']);
   if(f.phase==='lined'){
    f.takeoffCleared=false;
    f.moveAfter=f.busy;
    this.route(f,'takeoff',this.actionLegs(f,id));
   }else{
    f.takeoffCleared=true;
   }
  }else if(id==='menuSpica'||id==='menuSandy'||id==='holdMenuBack'){
   f._holdMenu=id==='menuSpica'?'SPICA':id==='menuSandy'?'SANDY':null;
   return true;
   }else if(id==='ils'||id==='ils24'||id==='vis06'||id==='vis24'){
   f._holdMenu=null;
   const isVis=id==='vis06'||id==='vis24';
   f.rwy=(id==='ils24'||id==='vis24')?'24':'06';
   f.visualApproach=isVis;f.slowed=false;f._landReminded=false;
   const appZh=isVis?('許可 '+f.rwy+' 跑道目視進場。'):(f.rwy==='24'?'許可 24 跑道 ILS 進場，通過 INDOK 報到。':'許可 06 跑道 ILS 進場，通過 SKIRT 報到。');
   const appEn=isVis?('cleared visual approach Runway '+f.rwy+'.'):(f.rwy==='24'?'cleared ILS Runway 24 approach, report passing INDOK.':'cleared ILS Runway 06 approach, report passing SKIRT.');
   this.say(f,[appZh,appEn],[isVis?'許可 '+f.rwy+' 目視進場。':'許可 '+f.rwy+' ILS 進場。',isVis?'Cleared visual approach Runway '+f.rwy+'.':(f.rwy==='24'?'Cleared ILS Runway 24 approach.':'Cleared ILS Runway 06 approach.')]);
   (f.pendingActs=f.pendingActs||[]).push({at:f.instEnd,fn:()=>{
    const legs=this.actionLegs(f,id);
    if(f.phase==='holding'){
     f.phase='approach';
     f.path.push(...legs.map(([to,duration,control=null,easing=null,reverse=false])=>({to,duration,control,easing,reverse,elapsed:0})));
    }else this.route(f,'approach',legs);
   }});
  }else if(id.startsWith('holdSpica')||id.startsWith('holdSandy')){
   const fix=id.startsWith('holdSandy')?'SANDY':'SPICA';
   const altFt=Number(id.slice(9))||(fix==='SANDY'?3000:4000);
   f._holdMenu=null;f.holdFix=fix;f.holdAltFt=altFt;
   this.say(f,
    ['於 '+fix+' 盤旋等待，保持 '+altFt+' 呎。','hold at '+fix+', maintain '+altFt+' feet.'],
    [fix+' 等待 '+altFt+' 呎。','Hold at '+fix+', '+altFt+' feet.']);
   (f.pendingActs=f.pendingActs||[]).push({at:f.instEnd,fn:()=>this.route(f,'holding',this.actionLegs(f,id))});
  }else if(id.startsWith('altSPICA')||id.startsWith('altSANDY')){
   const fix=id.slice(3,8),newAlt=Number(id.slice(8))||(fix==='SANDY'?3000:4000);
   const oldAlt=f.holdAltFt||(fix==='SANDY'?3000:4000);
   f.holdFix=fix;f.holdAltFt=newAlt;
   const verb=newAlt<oldAlt?'下降':'爬升',verbEn=newAlt<oldAlt?'descend':'climb';
   this.say(f,
    ['於 '+fix+' '+verb+'並保持 '+newAlt+' 呎。','at '+fix+', '+verbEn+' and maintain '+newAlt+' feet.'],
    [verb+'保持 '+newAlt+' 呎。',(newAlt<oldAlt?'Descending':'Climbing')+' to '+newAlt+' feet.']);
   (f.pendingActs=f.pendingActs||[]).push({at:f.instEnd,fn:()=>{
    f._altManaged=true;
    const zTgt=newAlt/sceneFeet;
    f.path.forEach((leg,idx)=>{
     const zVal=idx===0?(f.position[2]+zTgt)/2:zTgt;
     leg.to=[leg.to[0],leg.to[1],zVal];
     if(leg.control)leg.control=[leg.control[0],leg.control[1],zVal];
    });
   }});
  }else if(id==='slow'){
   f.slowed=true;this.say(f,
    ['減速進場，保持間隔。','reduce approach speed for spacing.'],
    ['減速進場。','Reducing speed.']);
   (f.pendingActs=f.pendingActs||[]).push({at:f.instEnd,fn:()=>{
    if(f.phase!=='approach')return;
    for(const leg of f.path.slice(0,-1))leg.duration=leg.elapsed+(leg.duration-leg.elapsed)*1.35;
   }});
  }else if(id==='resumeSpeed'){
   f.slowed=false;this.say(f,
    ['取消速限，恢復正常進場速度。','resume normal approach speed.'],
    ['恢復正常速度。','Resuming normal speed.']);
   (f.pendingActs=f.pendingActs||[]).push({at:f.instEnd,fn:()=>{
    if(f.phase!=='approach')return;
    for(const leg of f.path.slice(0,-1))leg.duration=leg.elapsed+(leg.duration-leg.elapsed)/1.35;
   }});
  }else if(id==='holdGround'){
   this.say(f,['原地等待。','hold position.'],['原地等待。','Hold position.'],false);
   (f.pendingActs=f.pendingActs||[]).push({at:f.instEnd,fn:()=>{
    if(f.phase==='taxi'||f.phase==='parking'){f.held=true;if(f.holdFactor===undefined)f.holdFactor=1;}
   }});
   this.addScore(-40,f.id+' 地面停止等待');
  }else if(id==='resumeGround'){
   f.held=false;if(f.holdFactor===undefined)f.holdFactor=0;
   this.say(f,['繼續滑行。','continue taxi.'],['繼續滑行。','Continue taxi.'],false);
   f.moveAfter=f.busy;
  }else if(id==='land'||id==='landA'||id==='landB'||id==='landC'||id==='landD'){
   const map={land:['B',B],landA:['A',A],landB:['B',B],landC:['C',C],landD:['D',D]};
   [f.exitName,f.exitX]=map[id];
   f.land=true;
   const rwy=f.rwy||'06',wDir=String(this.wind.dir).padStart(3,'0'),g=windGustKt(this.wind),ePh=twyPhonetic[f.exitName]||f.exitName;
   const wZh=g>=this.wind.spd+10?'地面風 '+wDir+'° '+this.wind.spd+' 浬，最大陣風 '+g+' 浬':'地面風 '+wDir+'° '+this.wind.spd+' 浬';
   const wEn=g>=this.wind.spd+10?'wind '+wDir+' at '+this.wind.spd+', gusting '+g:'wind '+wDir+' at '+this.wind.spd;
   this.say(f,
    [wZh+'，'+rwy+' 跑道許可落地，由 '+f.exitName+' 脫離。',wEn+', Runway '+rwy+', cleared to land, vacate via '+ePh+'.'],
    [rwy+' 跑道許可落地，由 '+f.exitName+' 脫離。','Cleared to land Runway '+rwy+', vacate '+ePh+'.']);
  }else if(id==='missed'){this.say(f,['執行重飛，爬升至 3000 呎。','go around, climb to 3000 feet.'],['重飛，爬升 3000 呎。','Going around, climbing 3000 feet.']);f.pendingGoAround=f.replyAt||this.time;}
  else if(id==='climb3000'){this.say(f,['保持高度 3000 呎，注意交通間隔。','maintain 3000 feet, traffic.'],['保持 3000 呎。','Maintain 3000.']);(f.pendingActs=f.pendingActs||[]).push({at:f.instEnd,fn:()=>{f.maxAltFt=3000;f._altManaged=true;}});}
  else if(id==='climb6000'){this.say(f,['許可爬升至 6000 呎。','climb and maintain 6000 feet.'],['爬升 6000 呎。','Climbing 6000.']);(f.pendingActs=f.pendingActs||[]).push({at:f.instEnd,fn:()=>{f.maxAltFt=6000;f._altManaged=true;}});}
  else if(id==='release'){
   let rel,rep;
   if(f.diverted){
    const directCubon=radarPoint(f.position[0],f.position[1])[0]>16||f.path.length<=2;
    rel=directCubon
     ?['許可左轉直飛 CUBON 折返原起飛機場，保持高度並自行航行，雷達服務終止。','cleared direct CUBON to divert back to origin airport, resume own navigation, radar service terminated.']
     :['許可經 SANDY、CUBON 折返原起飛機場，爬升至 7500 呎並自行航行，雷達服務終止。','cleared via SANDY and CUBON to divert back to origin airport, climb to 7500 feet, radar service terminated.'];
    rep=['許可經 CUBON 折返本島，再會。','Cleared via CUBON to divert, good day.'];
   }else{
    const sid=f.rwy==='24'?'CUBON 1B':'CUBON 1A';
    rel=['接續 '+sid+' 離場。','resume '+sid+' departure.'];
    rep=['繼續 '+sid+'。','Resume '+sid+'.'];
   }
   this.say(f,rel,rep);
   (f.pendingActs=f.pendingActs||[]).push({at:f.instEnd,fn:()=>{f.maxAltFt=null;f.phase='departed';f.completedAt=this.time;}});
   this.addScore(150,f.id+(f.diverted?' 折返離場交接完成':' 離場交接完成'));
  }
  else if(id==='divert'){this.say(f,['因颱風天候惡劣，指示折返原起飛機場。','weather below minimums, divert back to origin airport.'],['收到，執行折返本島。','Roger, diverting back to Taiwan mainland.']);(f.pendingActs=f.pendingActs||[]).push({at:f.instEnd,fn:()=>{this.divertFlight(f,true);}});}
  else if(id.startsWith('stand')){
   const stand=Math.max(1,Math.min(6,Number(id.slice(5))||3)),ePh=twyPhonetic[f.exitName]||f.exitName;
   this.say(f,
    ['經 '+f.exitName+'、N 滑行至 '+stand+' 號停機位。','taxi to Bay '+stand+' via '+ePh+' and November.'],
    ['經 '+f.exitName+'、N 至 '+stand+' 號。','Via '+ePh+' and November to Bay '+stand+'.']);
   f.moveAfter=f.busy;
   this.route(f,'parking',this.actionLegs(f,id));
  }
  this.scoreAction(f,id,prePhase);
  return true;
 }
 goAround(f,reason){
  f.land=false;f.visualApproach=false;f.slowed=false;f._landReminded=false;f.pendingActs=[];
  f._goArounds=(f._goArounds||0)+1;
  f._divertOnSecondGA=f._goArounds===2?Math.random()<0.45:false;
  if(reason==='crosswind'||reason==='fog'){
   f._wxGoArounds=(f._wxGoArounds||0)+1;
   if(reason==='crosswind'){
    const xw=Math.round(crosswindKt(this.wind,f.rwy||'06'));
    this.raiseConflict(this.t('⚠ '+f.id+' 因強側風（'+xw+' KT）執行重飛','⚠ '+f.id+' going around (crosswind '+xw+' kt)'),5);
    this.note(f.radio,f.id,'側風過強（'+xw+' 浬），執行重飛，重新加入進場順序。','Going around due to strong crosswind ('+xw+' knots), requesting vectors for re-sequence, '+f.id+'.');
   }else{
    this.raiseConflict(this.t('⚠ '+f.id+' 因濃霧未見跑道執行重飛','⚠ '+f.id+' going around (low visibility fog)'),5);
    this.note(f.radio,f.id,'決斷高度未見跑道（濃霧），執行重飛，重新加入進場順序。','Minimums, runway not in sight due to fog, going around, '+f.id+'.');
   }
  }else{
   this.misses++;this.addScore(-150,f.id+' 執行重飛');this.raiseConflict(this.t('⚠ '+f.id+' 執行重飛','⚠ '+f.id+' going around'),5);
   this.note(f.radio,f.id,'執行重飛，重新加入進場順序。','Going around, requesting vectors for re-sequence, '+f.id+'.');
  }
  if(f.handoff?.stage==='tuning'){
   this.note('協調',f.owner,'重飛，取消尚未完成的進場交接。');
   f.handoff=null;
  }
  f.last=reason==='crosswind'?'強側風重飛，待近場重排':reason==='fog'?'濃霧未見跑道重飛，待重排':'重飛，待近場重排';
  if(f.rwy==='24'){const tx=Math.min(-150,f.position[0]-1200);this.route(f,'missed',buildAirLegs(f,f.position,[[[tx,rx(tx),Math.max(f.position[2]+16,800/sceneFeet)],'toga',null,'toga'],[mapFix(fixes.SANDY,3000/sceneFeet),'missed',[-2800,rx(-2800),1900/sceneFeet]]]));}
  else{const tx=Math.max(1850,f.position[0]+1200);this.route(f,'missed',buildAirLegs(f,f.position,[[[tx,rx(tx),Math.max(f.position[2]+16,800/sceneFeet)],'toga',null,'toga'],[mapFix(fixes.SANDY,3000/sceneFeet),'missed',[4600,rx(4600),1900/sceneFeet]]]));}
 }
 divertFlight(f,byAtc=false){
  const prevPhase=f.phase;
  f.land=false;f.visualApproach=false;f.pendingActs=[];f.returnRoute='';f.diverted=true;
  if(f.handoff?.stage==='tuning')f.handoff=null;
  f.maxAltFt=null;f._altManaged=true;
  f.last=byAtc?'颱風關場・經既定航線折返本島':'連續重飛・經既定航線折返本島';
  const curAltFt=Math.max(3000,Math.round(f.position[2]*sceneFeet));
  const [e,n]=radarPoint(f.position[0],f.position[1]);
  const legs=[];
  if(prevPhase==='approach'){
   // Execute standard missed approach climb along runway axis to SANDY, then join CUBON outbound.
   if(f.rwy==='24'){
    const tx=Math.min(-150,f.position[0]-1200);
    legs.push([[tx,rx(tx),Math.max(f.position[2]+16,800/sceneFeet)],'toga',null,'toga']);
    legs.push([mapFix(fixes.SANDY,4500/sceneFeet),'missed',[-2800,rx(-2800),2200/sceneFeet]]);
   }else{
    const tx=Math.max(1850,f.position[0]+1200);
    legs.push([[tx,rx(tx),Math.max(f.position[2]+16,800/sceneFeet)],'toga',null,'toga']);
    legs.push([mapFix(fixes.SANDY,4500/sceneFeet),'missed',[4600,rx(4600),2200/sceneFeet]]);
   }
   legs.push([mapFix(fixes.CUBON,7500/sceneFeet),'depart',mapFix([21.5,-14.2],6200/sceneFeet)]);
   legs.push([mapFix([44,-39],9500/sceneFeet),'depart']);
  }else if(prevPhase==='missed'){
   // Finish established missed-approach leg to SANDY before departing via CUBON.
   const distSandy=Math.hypot(e-fixes.SANDY[0],n-fixes.SANDY[1]);
   if(distSandy>2.5){
    const ctrl=f.rwy==='24'?[-2800,rx(-2800),Math.max(curAltFt,2200)/sceneFeet]:[4600,rx(4600),Math.max(curAltFt,2200)/sceneFeet];
    legs.push([mapFix(fixes.SANDY,Math.max(curAltFt,4500)/sceneFeet),'missed',distSandy>8?ctrl:null]);
   }
   legs.push([mapFix(fixes.CUBON,7500/sceneFeet),'depart',mapFix([21.5,-14.2],6200/sceneFeet)]);
   legs.push([mapFix([44,-39],9500/sceneFeet),'depart']);
  }else if(e>16){
   // Still eastbound on CUBON 1C arrival: make a smooth south-side left U-turn back onto the CUBON airway.
   const turnAlt=Math.max(curAltFt,7500)/sceneFeet;
   legs.push([mapFix([e-1.6,n-2.8],turnAlt),'depart',mapFix([e-2.6,n+0.5],f.position[2])]);
   legs.push([mapFix(fixes.CUBON,Math.max(curAltFt,8500)/sceneFeet),'depart']);
   legs.push([mapFix([44,-39],9500/sceneFeet),'depart']);
  }else{
   // At SPICA / holding / west sector: join established SANDY -> CUBON south-side departure corridor.
   const sandyAlt=Math.max(curAltFt,5500)/sceneFeet;
   const distSandy=Math.hypot(e-fixes.SANDY[0],n-fixes.SANDY[1]);
   if(distSandy>2.5)legs.push([mapFix(fixes.SANDY,sandyAlt),'depart']);
   legs.push([mapFix(fixes.CUBON,7500/sceneFeet),'depart',mapFix([21.5,-14.2],6500/sceneFeet)]);
   legs.push([mapFix([44,-39],9500/sceneFeet),'depart']);
  }
  this.route(f,'air',buildAirLegs(f,f.position,legs));
  if(!byAtc){
   const gaCount=f._goArounds||0;
   const wxReason=this.weather==='fog'?'濃霧能見度過低':'風雨過大';
   const zhReason=gaCount>=2?`連續第 ${gaCount} 次重飛，${wxReason}無法再次進場`:`${wxReason}無法再次進場`;
   this.raiseConflict(this.t('⚠ '+f.id+' 因'+zhReason+'，折返本島','⚠ '+f.id+' diverting back to Taiwan after go-around'),5);
   this.note(f.radio,f.id,zhReason+'，依程序經 SANDY、CUBON 折返原起飛機場。','Unable to land after go-around, diverting via SANDY and CUBON back to origin airport, '+f.id+'.');
  }else{
   this.note(f.radio,f.id,e>16?'收到關場通報，左轉接回 CUBON 航路，請求折返原起飛機場。':'收到關場通報，依程序經 SANDY、CUBON 折返，請求折返許可。',e>16?'Airport closed, turning back via CUBON, request diversion clearance, '+f.id+'.':'Airport closed, diverting via SANDY and CUBON, request diversion clearance, '+f.id+'.');
  }
  this.addScore(100,f.id+' 安全折返本島');
 }
 shouldDivertAfterGoAround(f){
  const n=f._goArounds||0;
  if(this.divertOnGoAround&&n>=this.divertOnGoAround)return true;
  if(n>=3)return true;
  if(n===2&&f._divertOnSecondGA)return true;
  return false;
 }
 restartApproach(f){
  if(this.shouldDivertAfterGoAround(f)){this.divertFlight(f,false);return;}
  const rwy=f.rwy||'06';this.route(f,'arrival',buildAirLegs(f,f.position,[[mapFix(fixes.SPICA,spicaAltitude),'arrival']]));f.last='重新排序至 SPICA';this.note('APP',f.id,'重新加入，請求 ILS '+rwy+'。','Re-established, request ILS Runway '+rwy+' approach, '+f.id+'.');
 }
 arrived(f){
  f.idleWait=0;
  switch(f.phase){
   case 'pushback':
    f.phase='ready';
    f.heading=(f.pushFacing==='east'?0:Math.PI)-Math.atan(.0058);
    delete f.towBarHeading;
    if(f.tug){
     Object.assign(f.tug,{release:this.time,end:f.position.slice(),heading:f.heading});
     f.busy=Math.max(f.busy,this.time+4);
    }
    this.note('GND',f.id,'後推完成，請求經 N 滑行。','Pushback complete, request taxi via November, '+f.id+'.');break;
   case 'taxi':f.phase='hold';this.note('GND',f.id,'已到 '+(f.holdName||'D')+' 等待位置。','Holding short of runway at '+(twyPhonetic[f.holdName]||f.holdName||'Delta')+', '+f.id+'.');break;
   case 'backtrack':
    this.route(f,'turn',runwayTurn(f.rwy).legs);
    break;
   case 'turn':
    if(f.takeoffCleared){
     f.takeoffCleared=false;
     this.note('TWR',f.id,(f.rwy||'06')+' 跑道頭已對正，開始起飛滑跑。','Lined up Runway '+(f.rwy||'06')+', rolling, '+f.id+'.');
     this.route(f,'takeoff',this.actionLegs(f,'takeoff'));
    }else{
     f.phase='lined';
     this.note('TWR',f.id,(f.rwy||'06')+' 跑道頭已對正，等待起飛許可。','Lined up Runway '+(f.rwy||'06')+', ready for departure, '+f.id+'.');
    }
    break;
   case 'takeoff':if(this.runway===f.id)this.runway=null;f.actualTime=this.time;this.addScore(100,f.id+' 離地起飛');
    if(f.rwy==='24')this.route(f,'air',buildAirLegs(f,f.position,[[[-650,rx(-650),750/sceneFeet],'climb',null,'climbAccel'],[mapFix([-4.21,-3.82],3000/sceneFeet),'accel',[-2200,rx(-2200),1800/sceneFeet],'accelSmooth'],[mapFix([-4.64,-8.09],4800/sceneFeet),'depart',mapFix([-5.10,-5.37],3900/sceneFeet)],[mapFix([11.61,-8.74],6600/sceneFeet),'depart',mapFix([-4.2,-10.5],5700/sceneFeet)],[mapFix(fixes.CUBON,7500/sceneFeet),'depart',mapFix([18.5,-6.5],7050/sceneFeet)]]));
    else this.route(f,'air',buildAirLegs(f,f.position,[[[2250,rx(2250),750/sceneFeet],'climb',null,'climbAccel'],[mapFix([7.01,.99],3800/sceneFeet),'accel',[3800,rx(3800),1900/sceneFeet],'accelSmooth'],[mapFix([16.72,-7.77],6000/sceneFeet),'depart',mapFix([10.57,.76],4900/sceneFeet)],[mapFix([27.12,-19.66],7000/sceneFeet),'depart',mapFix([21.5,-14.2],6500/sceneFeet)],[mapFix(fixes.CUBON,7500/sceneFeet),'depart',mapFix([29.8,-23.0],7250/sceneFeet)]]));
    this.note('TWR',f.id,'已離地。','Airborne, '+f.id+'.');break;
   case 'arrival':this.note('APP',f.id,'等待進場指示。','Standing by for approach clearance, '+f.id+'.');
   case 'holding':this.route(f,'holding',f.holdFix==='SANDY'?sandyHoldLegs(f,f.holdAltFt||3000):spicaHoldLegs(f,f.holdAltFt||4000));break;
   case 'approach':
    if(f.pendingGoAround||!f.land){f.pendingGoAround=0;this.goAround(f);break}
    if(this.runway!==null&&this.runway!==f.id){
     const msg=this.t('⚠ 跑道衝突：'+this.runway+' 正在使用跑道','⚠ Runway conflict: '+this.runway+' using runway');
     this.note('TWR',f.id,msg);this.raiseConflict(msg);
    }
    this.runway=f.id;f._goArounds=0;f.actualTime=this.time;this.addScore(f.priority?200:100,f.id+(f.priority?' 醫療後送優先接地':' 安全接地'));
    {const stopX=f.rwy==='24'?f.exitX+21:f.exitX-21;
    const rollM=Math.max(200,Math.abs(stopX-f.position[0])*(1852/nmPixels));
    const vTdMps=(airSpeedKt(f,'final')*stagePace('final')*0.75)/1.94384;
    const baseRoll=Math.max(14,Math.round(1.82*rollM/vTdMps));
    const rollDur=this.rain?Math.round(baseRoll*1.25):baseRoll;
    this.route(f,'roll',[[[stopX,rx(stopX),0],rollDur,null,'rollout']]);}
    break;
   case 'roll':this.route(f,'exit',[[[f.exitX,rx(f.exitX)-21,0],8,[f.exitX,rx(f.exitX),0]],[[f.exitX,linkExitZ(f.exitX),0],Math.max(8,Math.round(2*(rx(f.exitX)-21-linkExitZ(f.exitX))/5.5)),null,'brake']]);break;
   case 'exit':if(this.runway===f.id)this.runway=null;f.land=false;f.phase='vacated';this.note('TWR',f.id,'已由 '+f.exitName+' 脫離跑道。','Runway vacated via '+(twyPhonetic[f.exitName]||f.exitName)+', '+f.id+'.');break;
   case 'parking':
    f.phase='parked';
    f.completedAt=this.time;
    this.addScore(150,f.id+' 停妥機位');
    if(f.returnRoute&&!f._turnedAround){
     let turnGameSec=typeof f.turnaroundSec==='number'&&f.turnaroundSec>=0?f.turnaroundSec:defaultTurnaroundGameSec;
     let delayNote='';
     if(this.freeMode&&typeof f.turnaroundSec!=='number'){
      const r=Math.random();
      if(r<0.15){turnGameSec=300;}
      else if(r<0.30){turnGameSec=480;delayNote='（登機稍有延誤，預計 8 分鐘後離場）';}
     }
     f.turnaroundAt=this.time+toSimSec(turnGameSec);
     this.note('GND',f.id,'已停妥，整備後將返程'+f.returnRoute+delayNote+'。','Parked at bay, preparing return flight to '+(f.returnDestEn||'destination')+', '+f.id+'.');
    }else{
     this.note('GND',f.id,'已停妥。','Parked at bay, '+f.id+'.');
    }
    break;
   case 'missed':if(this.shouldDivertAfterGoAround(f)){this.divertFlight(f,false);}else if(f.owner==='APP'&&!f.handoff)this.restartApproach(f);break;
  }
 }
 tick(dt){
  if(this.paused||this.done)return;
  this.time+=dt;
  this.runMissionEvents();
  this.tickWindDrift();
  if(this.freeMode)this.tickFreeMode();
  this.pendingRadio.sort((a,b)=>a.at-b.at);
  while(this.pendingRadio.length&&(this.pendingRadio[0].at<=this.time||(this.pendingRadio[0].realAt!==undefined&&this.pendingRadio[0].realAt<=this.realTime))){
   const item=this.pendingRadio.shift();
   const ch=(item.channel==='TWR'||item.channel==='GND'||item.channel==='APP'||item.channel==='ATIS')?item.channel:(item.who==='TWR'||item.who==='GND'||item.who==='APP'||item.who==='ATIS'?item.who:'GND');
   const msgText=item.zh?this.t(item.zh,item.en):item.text;
   const dur=item.zh?radioDur(msgText):(item.dur||radioDur(msgText));
   this.chBusy[ch]=Math.max(this.chBusy[ch],this.time+dur);
   if(item.channel&&this.chBusy[item.channel]!==undefined)this.chBusy[item.channel]=Math.max(this.chBusy[item.channel],this.time+dur);
   const p=this.planes.find(pl=>pl.id===item.who);
   if(p){p.reported=true;p.busy=Math.max(p.busy,this.time+dur);}
   this.events.push({time:Math.floor(this.time),simTime:this.time,channel:item.channel,who:item.who,text:msgText,en:item.en||item.text,dur});
  }
  for(const f of this.planes){
   if(f.tug?.release!==undefined && this.time-f.tug.release>28)delete f.tug;
   if(f.phase==='parked'&&f.turnaroundAt&&this.time>=f.turnaroundAt){
    f._turnedAround=true;f.turnaroundAt=null;f.completedAt=undefined;
    if(!f.originalId)f.originalId=f.id;
    if(isSameReturnPlace(f.route,f.returnRoute,f.returnDestZh,f.returnDestEn)){
     f.id=incrementFlightId(f.id);
    }else{
     f.id=this.reassignFlightId(f);
    }
    f.phase='gate';f.owner='GND';f.radio='GND';f.handoff=null;
    f.route=f.returnRoute;
    f.land=false;f.exitName=null;f.exitX=null;f.holdName=null;f.holdX=null;f.rwy=null;f.maxAltFt=null;f._altManaged=false;f.pendingActs=[];
    f.last='尚未申請離場放行';f.reported=true;
    const zh='金門地面，已完成整備，往'+(f.returnDestZh||'目的地')+'，申請 IFR 離場許可，'+f.id+'。';
    const en='Kinmen Ground, '+f.id+', ready for departure to '+(f.returnDestEn||'destination')+', request IFR clearance.';
    const callAt=Math.max(this.time,this.chBusy.GND);
    this.pendingRadio.push({at:callAt,channel:'GND',who:f.id,zh,en,dur:radioDur(zh)});
   }
   const h=f.handoff;
   if(h?.stage==='tuning'&&f.busy<=this.time){
    const to=h.to;
    h.stage='reported';f.radio=to;
    const callEn=seats[to].enLabel+', '+f.id+', '+enPhaseLabel(f)+'.';
    const callText=this.t(seats[to].label+'，'+phaseLabel(f)+'報到，'+f.id+'。',callEn);
    const callDur=radioDur(callText);
    const callStart=Math.max(this.time,this.chBusy[to]);
    const callEnd=callStart+callDur;
    if(callStart<=this.time)this.events.push({time:Math.floor(this.time),simTime:this.time,channel:to,who:f.id,text:callText,en:callEn,dur:callDur});
    else this.pendingRadio.push({at:callStart,channel:to,who:f.id,text:callText,en:callEn,dur:callDur});
    let endBusy=callEnd;
    if(to!=='TWR'&&to!=='GND'){
     const replyEn=f.id+', '+seats[to].enLabel+', roger, continue as cleared.';
     const replyText=this.t(f.id+'，'+seats[to].label+'收到，請依目前指示繼續。',replyEn);
     const replyDur=radioDur(replyText);
     const replyAt=callEnd+.8;
     endBusy=replyAt+replyDur;
     this.pendingRadio.push({at:replyAt,channel:to,who:to,text:replyText,en:replyEn,dur:replyDur});
    }
    this.chBusy[to]=endBusy;
    f.owner=to;f.handoff=null;f.busy=endBusy;f.idleWait=0;
    if(f.phase==='missed'&&!f.path.length)this.restartApproach(f);
   }
   if(this.isWaitingForAtc(f)){
    f.idleWait=(f.idleWait||0)+dt;
    if(f.idleWait>=40){
     f.idleWait=0;
     this.addScore(-30,f.id+' 久未回應');
     this.note(f.owner,f.id,'呼叫，仍在等待指示，請確認。','standing by for instructions.');
    }
   }else f.idleWait=0;
   if(f.spawnAt){if(f.spawnAt>this.time)continue;f.spawnAt=0}
   if(f.pendingActs?.length){while(f.pendingActs.length&&this.time>=f.pendingActs[0].at)f.pendingActs.shift().fn();}
   if(f.pendingGoAround&&this.time>=f.pendingGoAround){f.pendingGoAround=0;this.goAround(f)}
   let moveScale=1;
   if(f.held){
    f.wait+=dt;
    if((f.holdFactor??0)<=0||!f.path.length)continue;
    const prevFactor=f.holdFactor;
    f.holdFactor=Math.max(0,prevFactor-dt/2.6);
    moveScale=(prevFactor+f.holdFactor)/2;
   }else{
    if(f.moveAfter){if(f.moveAfter>this.time){f.wait+=dt;continue}f.moveAfter=0}
    if(f.holdFactor!==undefined&&f.holdFactor<1){
     const prevFactor=f.holdFactor;
     f.holdFactor=Math.min(1,prevFactor+dt/2.0);
     moveScale=(prevFactor+f.holdFactor)/2;
    }
   }
   if(!f.path.length){if(['hold','lined','vacated','holding'].includes(f.phase))f.wait+=dt;continue}
   let left=dt*moveScale;
   while(left>0&&f.path.length){
    const leg=f.path[0],step=Math.min(left,leg.duration-leg.elapsed);
    if(f.phase==='holding')f.wait+=step;
    leg.elapsed+=step;left-=step;
    const t=leg.elapsed/leg.duration;
    let p=t;
    if(leg.easing==='pushStart'||leg.easing==='pushStop'){
     // Three seconds of acceleration or braking, with a steady tow in between.
     const ramp=Math.min(3,leg.duration)/leg.duration;
     const u=leg.easing==='pushStart'?t:1-t;
     const distance=(u<ramp?u*u/(2*ramp):u-ramp/2)/(1-ramp/2);
     p=leg.easing==='pushStart'?distance:1-distance;
    }
    if(leg.easing==='takeoff'||leg.easing==='accelerate')p=t*t;
    if(leg.easing==='taxiStart'){
     const u0=Math.min(.25,2.5/Math.max(.5,leg.duration)),v=1/(1-u0/2);
     p=t<=u0?v*t*t/(2*u0):v*(t-u0/2);
    }
    if(leg.easing==='brake')p=t*(2-t);
    // Build speed on the runway straight and ease down before the turn.
    if(leg.easing==='backtrackCruise')p=t-.35*Math.sin(2*Math.PI*t)/(2*Math.PI);
    if(leg.easing==='flare')p=t*(1.25-.25*t);
    if(leg.easing==='rollout')p=t*(1.82-.82*t);
    if(leg.easing==='climbAccel')p=.88*t+.12*t*t;
    if(leg.easing==='toga')p=.76*t+.24*t*t;
    if(leg.easing==='accelSmooth')p=.88*t+.12*t*t;
    const prevZ=f.position[2];
    const start=f.origin,end=leg.to,bend=leg.control;
    let targetHeading=f.heading;
    if(bend){
     const a=1-p;
     f.position=end.map((v,i)=>a*a*start[i]+2*a*p*bend[i]+p*p*v);
     targetHeading=Math.atan2(a*(bend[1]-start[1])+p*(end[1]-bend[1]),a*(bend[0]-start[0])+p*(end[0]-bend[0]));
    }else{
     targetHeading=Math.atan2(end[1]-start[1],end[0]-start[0]);
     f.position=end.map((v,i)=>start[i]+(v-start[i])*p);
     if(leg.easing==='takeoff'){
      const lo=isProp(f)?.54:.68,r0=lo-.13;
      const rotLift=.16*Math.max(0,Math.min(1,(p-r0)/(lo-r0)));
      f.position[2]=rotLift+end[2]*Math.pow(Math.max(0,(p-lo)/(1-lo)),1.35);
     }
     if(leg.easing==='toga'){
      const dip=Math.min(35/sceneFeet,Math.max(0,start[2]-45/sceneFeet)*.45);
      const sink=t<.18?Math.sin(Math.PI*t/.18)*dip:0;
      const u=Math.max(0,(t-.14)/.86);
      f.position[2]=Math.max(25/sceneFeet,start[2]-sink+(end[2]-start[2])*u*u*(1.7-.7*u));
     }
     if(leg.easing==='flare'&&p>.94){
      const fp=(p-.94)/.06;
      const zFlare=(1-fp)*(1-.45*fp);
      f.position[2]=(start[2]+(end[2]-start[2])*.94)*zFlare;
     }
    }
    // Altitude management handles climb3000, climb6000, release, and holding alt changes without jumping.
    if(f._altManaged||(f.maxAltFt&&f.phase==='air')){
     const pathZ=f.position[2],desiredZ=(f.maxAltFt&&f.phase==='air')?Math.min(pathZ,f.maxAltFt/sceneFeet):pathZ;
     const diffZ=desiredZ-prevZ,rateFt=diffZ>=0?(isProp(f)?45:60):(isProp(f)?40:50),maxStepZ=(rateFt/sceneFeet)*step;
     if(Math.abs(diffZ)>maxStepZ){f.position[2]=prevZ+Math.sign(diffZ)*maxStepZ;f._altManaged=true;}
     else{f.position[2]=desiredZ;if(!f.maxAltFt&&f.phase!=='holding')f._altManaged=false;}
    }
    if(!leg.reverse&&(['taxi','parking','roll','exit','backtrack'].includes(f.phase)||f.phase==='turn'))targetHeading=groundNoseHeading(f,p,targetHeading);
    if(leg.easing==='pushStop'){
     const {heading,barHeading}=towAngles(f,p,leg);
     targetHeading=heading;
     f.towBarHeading=barHeading;
    }else if(leg.reverse)targetHeading+=Math.PI;
    const smooth=(a,b,v)=>{const u=Math.max(0,Math.min(1,(v-a)/(b-a)));return u*u*(3-2*u)};
    const prof=approachWindProfile(f);
    if(['arrival','holding','approach','missed','air','departed'].includes(f.phase)){
     let crab=0,gustBank=0,gustPitch=0,wingLowBank=0,decrabProgress=0,gustSeverity=0;
     const inFinal=f.phase==='approach'&&f.path.length===1;
     if(f.phase==='approach'&&f.position[2]<2000/sceneFeet){
      if(f._gustSeed===undefined){
       let h=0;for(let k=0;k<(f.id||'').length;k++)h=(h*31+f.id.charCodeAt(k))%997;
       f._gustSeed=(h/997)*Math.PI*2;
      }
      const rwyHdg=f.rwy==='24'?243.39*Math.PI/180:63.36*Math.PI/180;
      const gust=windGustKt(this.wind);
      const gustSpread=Math.max(0,gust-this.wind.spd);
      const st=this.time*0.68+f._gustSeed*1.7;
      const rawPulse=Math.max(0,Math.sin(st)*Math.sin(st*1.73+0.9));
      const spikeSign=Math.sin(st*3.1+f._gustSeed)>=0?1:-1;
      const gustSpike=Math.pow(rawPulse,2.1)*spikeSign;
      const instWindSpd=this.wind.spd+Math.abs(gustSpike)*gustSpread;
      const crossKt=Math.sin(this.wind.dir*Math.PI/180-rwyHdg)*instWindSpd;
      const xwAbs=Math.abs(crossKt);
      if(inFinal){
       const rawCrab=Math.asin(Math.max(-.38,Math.min(.38,crossKt/prof.vFinal)));
       const fullCrab=Math.max(-prof.maxCrab*1.15,Math.min(prof.maxCrab*1.15,rawCrab));
       const crabIn=Math.min(1,p/.08);
       const lateKick=gust>=28?.012:0;
       decrabProgress=smooth(Math.min(.98,prof.decrabStart+lateKick),prof.decrabEnd,p);
       crab=fullCrab*crabIn*(1-decrabProgress);
       const xwFactor=Math.max(0,Math.min(1,(xwAbs-6)/20));
       const wingLowEnv=Math.sin(Math.PI*smooth(prof.decrabStart-.02,.996,p));
       wingLowBank=Math.sign(crossKt)*prof.wingLowMax*1.2*xwFactor*wingLowEnv;
      }
      const effWind=this.wind.spd+gustSpread*.65+xwAbs*.45+(this.rain>0?this.rain*5:0);
      const turb=Math.max(0,(effWind-6)/26);
      gustSeverity=Math.max(0,Math.min(1,(effWind-16)/24));
      const gustRollAmp=Math.min(.14,(.004+turb*.065)*prof.gustScale);
      const gustPitchAmp=Math.min(.036,(.0015+turb*.018)*prof.gustScale);
      const wt=this.time*prof.gustFreq+f._gustSeed;
      const rollWave=.52*Math.sin(wt*1.15)+.33*Math.sin(wt*2.37+1.4)+.15*Math.sin(wt*4.1+2.9);
      const pitchWave=.60*Math.sin(wt*.92+.7)+.40*Math.sin(wt*2.05+2.1);
      const touchFade=inFinal?(1-smooth(.975,.998,p)):1;
      const altFade=Math.min(1,f.position[2]/.8)*touchFade;
      const spikeRoll=gustSpike*Math.min(.16,(.04+gustSeverity*.12)*prof.gustScale);
      const spikePitch=-Math.abs(gustSpike)*(.012+gustSeverity*.024)*prof.gustScale;
      gustBank=(rollWave*gustRollAmp+spikeRoll)*altFade;
      gustPitch=(pitchWave*gustPitchAmp+spikePitch)*altFade;
      // Subtle lateral centerline drift and vertical windshear sink/lift on strong-gust final.
      if(inFinal&&gustSeverity>0.08&&p<0.965){
       const driftEnv=Math.min(1,p/0.12)*(1-smooth(0.84,0.965,p))*gustSeverity;
       const latOffset=(Math.sin(wt*0.75+0.4)*1.4+gustSpike*2.4)*prof.gustScale*driftEnv;
       const zOffset=(Math.sin(wt*0.88+1.9)*0.14-Math.abs(gustSpike)*0.30)*prof.gustScale*driftEnv;
       f.position[1]+=latOffset;
       f.position[2]=Math.max(0.15,f.position[2]+zOffset);
      }
     }
     // Keep crab/decrab rudder yaw decoupled from coordinated turn bank.
     const prevCrab=f._crab||0;
     const baseHeading=f.heading-prevCrab;
     const trackDiff=((targetHeading-baseHeading+Math.PI*3)%(Math.PI*2))-Math.PI;
     const maxTurn=.20*step;
     const trackTurn=Math.sign(trackDiff)*Math.min(Math.abs(trackDiff),maxTurn,Math.abs(trackDiff)*1.4*step);
     const crabDiff=crab-prevCrab;
     const crabRate=decrabProgress>0?.65:.28;
     const crabStep=Math.sign(crabDiff)*Math.min(Math.abs(crabDiff),crabRate*step,Math.abs(crabDiff)*(decrabProgress>0?7.0:3.0)*step);
     f._crab=prevCrab+crabStep;
     f.heading=baseHeading+trackTurn+f._crab;
     const rawTurnRate=step>1e-5?trackTurn/step:0;
     f._turnRate=(f._turnRate||0)+(rawTurnRate-(f._turnRate||0))*Math.min(1,2.8*step);
     const bankGain=isProp(f)?3.8:4.8;
     const targetBank=Math.max(-.48,Math.min(.48,Math.atan(f._turnRate*bankGain)+wingLowBank+gustBank));
     const bankDiff=targetBank-(f.bank||0),maxBankStep=(inFinal?.45+gustSeverity*.35:.32)*step;
     f.bank=(f.bank||0)+Math.sign(bankDiff)*Math.min(Math.abs(bankDiff),maxBankStep,Math.abs(bankDiff)*(inFinal?3.6+gustSeverity*2.2:2.4)*step);
     f._gustPitch=gustPitch;
    }else{
     const diff=((targetHeading-f.heading+Math.PI*3)%(Math.PI*2))-Math.PI;
     const maxTurn=(f.phase==='turn'||f.phase==='exit'||f.phase==='parking'?2.6:2.2)*step;
     // Once aligned on a curved taxi segment, follow its tangent to avoid
     // sideways drift. Keep the turn-rate limit for initial large alignment.
     if(bend&&f.position[2]<.3&&Math.abs(diff)<.4)f.heading+=diff;
     else f.heading+=Math.sign(diff)*Math.min(Math.abs(diff),maxTurn);
     f._crab=0;
     f.bank=(f.bank||0)*(1-Math.min(1,5*step));
     f._gustPitch=0;
    }
    const vsFps=step>1e-5?(f.position[2]-prevZ)*sceneFeet/step:0;
    let targetPitch=0;
    if(f.phase==='takeoff'){const lo=isProp(f)?.54:.68;targetPitch=.11*smooth(lo-.13,lo,p)+.09*smooth(lo,lo+.16,p);}
    else if(f.phase==='air'||f.phase==='missed'||f.phase==='departed'){
     const leveled=f.maxAltFt&&f.phase==='air'&&Math.abs(f.position[2]*sceneFeet-f.maxAltFt)<=40&&Math.abs(vsFps)<12;
     if(f.diverted)targetPitch=Math.max(-.04,Math.min(.15,.02+(vsFps/90)*.12));
     else targetPitch=(vsFps<-15&&f.phase!=='missed')?-.03:(leveled?.02:.20-.05*smooth(60,120,f.position[2]));
    }
    else if(f.phase==='approach')targetPitch=(f.path.length===1?.022+prof.flarePitch*smooth(.93,.99,p):.022)+(f._gustPitch||0);
    const pitchRate=f.phase==='takeoff'?2.4:f.phase==='roll'?.9:(f.diverted||f.phase==='missed')?.85:1.8;
    f.pitch=(f.pitch||0)+(targetPitch-(f.pitch||0))*Math.min(1,pitchRate*step);
    let targetGear=1;
    if(f.phase==='arrival'||f.phase==='holding'||f.phase==='departed')targetGear=0;
    else if(f.phase==='approach')targetGear=(f.position[2]<68||(f.path.length===1&&p>.15))?1:0;
    else if(f.phase==='missed')targetGear=(f.position[2]>3.0&&vsFps>2&&(leg.easing!=='toga'||t>.18))?0:1;
    else if(f.phase==='takeoff'||f.phase==='air')targetGear=f.position[2]>3.0?0:1;
    const gearDiff=targetGear-(f.gear??1);
    f.gear=(f.gear??1)+Math.sign(gearDiff)*Math.min(Math.abs(gearDiff),step/({'B737-800':7,'A321-200':9,'ATR 72-600':6,'MD-82':8}[f.model]||8));
    if(f.phase==='approach'&&f.path.length===1){
     if(f.slowed)f.slowed=false;
     if(!f.land&&!f._landReminded&&f.position[2]<=500/sceneFeet){
      f._landReminded=true;
      this.note(f.radio,f.id,'五邊短距，尚未收到落地許可，請確認。','Short final, checking landing clearance, '+f.id+'.');
     }
    }
    if(f.phase==='approach'&&f.path.length===1&&f.position[2]<=260/sceneFeet){
     if(!f.land&&f.position[2]<=200/sceneFeet){this.goAround(f);break}
     if(f.land&&!f._wxGoAroundChecked){
      f._wxGoAroundChecked=true;
      const xwProb=crosswindGoAroundChance(f,this.wind,this.rain);
      if(xwProb>0&&Math.random()<xwProb){
       const strongGust=windGustKt(this.wind)>=28||this.wind.spd>=22;
       if(strongGust&&Math.random()<0.55){
        f._pendingWxGoAround={reason:'crosswind',altFt:65+Math.random()*65};
       }else{
        this.goAround(f,'crosswind');break;
       }
      }else if(this.weather==='fog'){
       const fogProb=f._wxGoArounds?0.14:0.28;
       if(Math.random()<fogProb){this.goAround(f,'fog');break}
      }
     }
     if(f._pendingWxGoAround&&f.position[2]*sceneFeet<=f._pendingWxGoAround.altFt){
      const reason=f._pendingWxGoAround.reason;
      f._pendingWxGoAround=null;
      this.goAround(f,reason);break;
     }
    }
    if(leg.elapsed>=leg.duration){f.origin=[...leg.to];f.path.shift();if(!f.path.length)this.arrived(f)}
   }
  }
  this.updateAtis();
  if(this.conflict&&this.time>this.conflict.until)this.conflict=null;
  const gndActive=this.planes.filter(p=>!(p.spawnAt&&p.spawnAt>this.time)&&p.position[2]<1&&p.phase!=='departed');
  for(let i=0;i<gndActive.length;i++){
   for(let j=i+1;j<gndActive.length;j++){
    const a=gndActive[i],b=gndActive[j];
    const dGnd=Math.hypot(a.position[0]-b.position[0],a.position[1]-b.position[1]);
    if(dGnd<18&&(a.path.length||b.path.length)){
     this.crash=this.t('💥 地面碰撞：'+a.id+' 與 '+b.id+' 發生碰撞','💥 Ground collision: '+a.id+' and '+b.id);
     this.done=true;
     this.raiseConflict(this.crash,10);
     return;
    }
    const standA=groundStandLane(a),standB=groundStandLane(b);
    const separateStandLanes=standA&&standB&&standA!==standB;
    if(dGnd<55&&(a.path.length||b.path.length)&&!separateStandLanes){
     this.raiseConflict(this.t('⚠ 地面接近：'+a.id+' 與 '+b.id+' 間隔過近','⚠ Ground proximity: '+a.id+' and '+b.id+' too close'),2.5);
    }
   }
  }
  const appPlane=this.planes.find(p=>p.phase==='approach');
  if(appPlane&&this.runway&&this.runway!==appPlane.id&&this.eta(appPlane)<=40){
   const thresholdX=appPlane.rwy==='24'?threshold24:threshold;
   const distanceNM=Math.hypot(appPlane.position[0]-thresholdX,appPlane.position[1]-rx(thresholdX))/nmPixels;
   const distanceText=distanceNM<0.1?'<0.1':distanceNM.toFixed(1);
   this.raiseConflict(this.t('⚠ 進場衝突：'+appPlane.id+' 距跑道入口 '+distanceText+' 海里，'+this.runway+' 仍未脫離跑道','⚠ Approach conflict: '+appPlane.id+' '+distanceText+' NM to threshold, '+this.runway+' still on runway'),2);
  }
  const airActive=this.planes.filter(p=>!(p.spawnAt&&p.spawnAt>this.time)&&p.position[2]*sceneFeet>=500&&!['departed','parked','gate'].includes(p.phase));
  for(let i=0;i<airActive.length;i++){
   for(let j=i+1;j<airActive.length;j++){
    const a=airActive[i],b=airActive[j];
    const horizNM=Math.hypot(a.position[0]-b.position[0],a.position[1]-b.position[1])/nmPixels;
    const vertFt=Math.abs(a.position[2]-b.position[2])*sceneFeet;
    if(horizNM<0.3&&vertFt<250){
     this.crash=this.t('💥 空中碰撞：'+a.id+' 與 '+b.id+' 發生空中相撞','💥 Air collision: '+a.id+' and '+b.id);
     this.done=true;
     this.raiseConflict(this.crash,10);
     return;
    }
    const sameHoldStack=a.phase==='holding'&&b.phase==='holding'&&a.holdFix===b.holdFix&&Math.abs((a.holdAltFt||0)-(b.holdAltFt||0))>=1000;
    if(horizNM<3.0&&vertFt<(sameHoldStack?850:950)){
     this.raiseConflict(this.t('⚠ 空中接近：'+a.id+' 與 '+b.id+' 水平 '+horizNM.toFixed(1)+' 海里 / 垂直 '+Math.round(vertFt)+' 呎','⚠ Air proximity: '+a.id+' and '+b.id+' H '+horizNM.toFixed(1)+' NM / V '+Math.round(vertFt)+' ft'),2.5);
    }
   }
  }
  const timedShiftDone=this.freeMode&&this.freeShiftEndSim>0&&this.time>=this.freeShiftEndSim;
  const allFinished=!this.freeMode&&this.planes.every(p=>p.returnRoute?p.phase==='departed':(p.phase==='departed'||(p.phase==='parked'&&(!bridgeStand(p)||this.time>=p.completedAt+2*bridgeTravel+bridgeUnload))));
  if(timedShiftDone){
   if(!this._shiftEndNotified){
    this._shiftEndNotified=true;
    this.note('TWR','塔臺','值班時段結束，交班完成。','Shift duration complete, handover finished.');
   }
   this.done=true;
  }else if(allFinished){
   if(this.allDoneAt===null)this.allDoneAt=this.time;
   this.done=this.time-this.allDoneAt>=10;
  }else{
   this.allDoneAt=null;
   this.done=false;
  }
 }
 reassignFlightId(f){
  this._usedCallsigns=this._usedCallsigns||new Set();
  for(const p of this.planes){
   if(p.id)this._usedCallsigns.add(p.id);
   if(p.originalId)this._usedCallsigns.add(p.originalId);
  }
  const target=f&&typeof FleetPaints!=='undefined'?FleetPaints.airlineCode(f):((String(f?.id||'').match(/^(B7|AE|FE|[A-Z]{2})(?=\d)/i)||[])[1]||'AE').toUpperCase();
  for(let t=0;t<20;t++){
   const next=this.nextFreeCallsign(target);
   if(next&&next!==f.id)return next;
  }
  return incrementFlightId(f.id);
 }
 nextFreeCallsign(target){
  this._usedCallsigns=this._usedCallsigns||new Set();
  if(typeof FleetPaints!=='undefined'&&FleetPaints.nextCallsign){
   return FleetPaints.nextCallsign(target,this._usedCallsigns);
  }
  const prefix=String(target||'AE').toUpperCase();
  const fallback=prefix+(100+Math.floor(Math.random()*898));
  this._usedCallsigns.add(fallback);
  return fallback;
 }
 spawnFreeArrival(allowOvernight=false){
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const defaultFleet=[
   {model:'B737-800',livery:'mandarin',airline:'華信航空',variant:'standard'},
   {model:'B737-800',livery:'mandarin-ci',airline:'華信航空',variant:'standard'},
   {model:'A321-200',livery:'eva',airline:'長榮航空',variant:'standard'},
   {model:'A321-200',livery:'eva',airline:'長榮航空',variant:'winglet'},
   {model:'A321-100',livery:'transasia',airline:'復興航空',variant:'standard'},
   {model:'ATR 72-600',livery:'uni',airline:'立榮航空',variant:'standard'},
   {model:'ATR 72-600',livery:'mandarin',airline:'華信航空',variant:'standard'},
   {model:'ATR 72-600',livery:'transasia',airline:'復興航空',variant:'standard'},
   {model:'ATR 72-600',livery:'fat',airline:'遠東航空',variant:'standard'},
   {model:'MD-82',livery:'fat',airline:'遠東航空',variant:'standard'},
   {model:'MD-82',livery:'uland',airline:'瑞聯航空',variant:'standard'}
  ];
  const cfg=this.freeConfig||{};
  const fleet=Array.isArray(cfg.fleet)&&cfg.fleet.length?cfg.fleet:defaultFleet;
  const models=[...new Set(fleet.map(s=>s.model))];
  const lastModel=this._lastFreeArrModel;
  const modelPool=models.length>1?models.filter(m=>m!==lastModel):models;
  const chosenModel=pick(modelPool);
  this._lastFreeArrModel=chosenModel;
  const jetDests=[{zh:'台北松山',en:'Songshan',code:'RCSS'},{zh:'高雄',en:'Kaohsiung',code:'RCKH'},{zh:'台中',en:'Taichung',code:'RCMQ'}];
  const allDests=[...jetDests,{zh:'嘉義',en:'Chiayi',code:'RCKU'},{zh:'台南',en:'Tainan',code:'RCNN'},{zh:'澎湖',en:'Penghu',code:'RCQC'}];
  const spec=pick(fleet.filter(s=>s.model===chosenModel)),prop=spec.model==='ATR 72-600',pool=prop?allDests:jetDests;
  const orig=pick(pool),canOvernight=cfg.allowOvernight!==false,hasReturn=!(allowOvernight&&canOvernight&&Math.random()<0.35);
  const ret=hasReturn?(Math.random()<0.75?orig:pick(pool)):null;
  const id=this.nextFreeCallsign(spec);
  const priority=cfg.allowMedevac!==false&&Math.random()<0.12;
  const lastArr=[...this.planes].reverse().find(p=>p.kind==='arrival'&&['arrival','holding','approach'].includes(p.phase)&&!(p.spawnAt&&p.spawnAt>this.time));
  const altStep=lastArr?(lastArr.approachAltitude===4000?false:true):(this._freeAltToggle++%2===0);
  const alt=altStep?7500:8500,appAlt=altStep?4000:5000;
  const posNm=[39+Math.round(Math.random()*70)/10,-(34+Math.round(Math.random()*70)/10)];
  const callSim=Math.max(this.time+12,(this.chBusy.APP||0)+4);
  const schedSim=this.time+(prop?215:185);
  const atisCode=String.fromCharCode(65+(this.atisCodeIdx%26));
  const zh=priority
   ?'高雄近場，醫療後送優先航班，自'+orig.zh+'起飛，CUBON 1C 到場，高度 '+alt+' 呎，請求優先進場，'+id+'。'
   :'高雄近場，自'+orig.zh+'起飛，CUBON 1C 到場，高度 '+alt+' 呎，已抄收資訊 '+atisCode+'，請求進場指示，'+id+'。';
  const en=priority
   ?'Kaohsiung Approach, '+id+', MEDEVAC priority flight from '+orig.en+' on CUBON 1C arrival, '+alt+' feet, request priority approach.'
   :'Kaohsiung Approach, '+id+' from '+orig.en+' on CUBON 1C arrival, '+alt+' feet, Information '+natoAlpha(this.atisCodeIdx)+', request approach.';
  const f={
   id,model:spec.model,livery:spec.livery,airline:spec.airline,variant:spec.variant,kind:'arrival',priority,
   route:'自 '+orig.zh+' ('+orig.code+')',returnRoute:ret?'往 '+ret.zh+' ('+ret.code+')':'',returnDestZh:ret?ret.zh:'',returnDestEn:ret?ret.en:'',
   owner:'APP',radio:'APP',phase:'arrival',position:mapFix(posNm,alt/sceneFeet),altitude:alt,approachAltitude:appAlt,
   sched:schedSim,actualTime:null,heading:0,pitch:0,bank:0,gear:0,path:[],busy:0,reported:false,
   last:priority?'醫療後送優先進場':'CUBON 1C 至 SPICA',handoff:null,wait:0,idleWait:0,held:false,slowed:false,spawnAt:0,firstCallAt:callSim
  };
  this.route(f,'arrival',buildAirLegs(f,f.position,[[mapFix(fixes.CUBON,Math.max(6500,alt-1000)/sceneFeet),'arrival'],[mapFix(fixes.SPICA,appAlt/sceneFeet),'arrival']]));
  this.planes.push(f);
  this.pendingRadio.push({at:callSim,channel:'APP',who:id,zh,en,dur:radioDur(zh)});
 }
 tickFreeMode(){
  if(this.runwayClosedUntil&&this.time>=this.runwayClosedUntil){
   this.runwayClosedUntil=0;
   this.airportStatus='';
   this.atisKey='';this.updateAtis();
   this.note('TWR','塔臺','跑道巡檢與驅鳥完成，06／24 跑道恢復開放作業。','Runway inspection complete, Runway 06/24 reopened.');
  }
  const rawMin=typeof kinmenMinutes==='function'?kinmenMinutes(this.time,this.weather,this.startMinutes):560+this.time*gameClockScale/60;
  const localMin=((rawMin%1440)+1440)%1440;
  const isDusk=localMin>=1010&&localMin<1105,isNight=localMin>=1105||localMin<345;
  const isDeepNight=localMin>=1290||localMin<390; // 21:30 - 06:30
  const isPeak=(localMin>=450&&localMin<=630)||(localMin>=990&&localMin<=1170); // 07:30-10:30, 16:30-19:30
  const cfg=this.freeConfig||{};
  const dynWx=cfg.dynamicWeather!==false;
  const allowClosure=cfg.allowClosure!==false;
  if(dynWx){
   if(isDusk&&this.weather==='morning'){this.weather='dusk';this.atisKey='';this.updateAtis();}
   else if(isNight&&this.weather==='dusk'){this.weather='night';this.atisKey='';this.updateAtis();}
   else if(!isDusk&&!isNight&&this.weather==='night'){this.weather='morning';this.atisKey='';this.updateAtis();}
  }
  if(this.time>=this._nextFreeWeatherAt){
   this._nextFreeWeatherAt=this.time+240+Math.random()*180;
   const bw=this.baseWind||this.wind;
   const prevWx=this.weather,prevDir=bw.dir,prevSpd=bw.spd,prevRain=this.rain;
   let nextWx=this.weather,nextDir=bw.dir,nextSpd=bw.spd,nextRain=this.rain,noteZh='';
   const r=Math.random();
   if(allowClosure&&!this.runwayClosedUntil&&!this.runway&&r<0.12&&!this.planes.some(p=>p.phase==='approach'&&(p.land||this.eta(p)<30))){
    this.runwayClosedUntil=this.time+75;
    this.airportStatus='跑道巡檢／驅鳥中（暫停起降）';
    this.atisKey='';this.updateAtis();
    this.raiseConflict(this.t('⚠ 跑道巡檢／驅鳥中，暫停起降 5 分鐘（遊戲時間）','⚠ Runway inspection / bird sweep in progress (5 min)'),6);
    this.note('TWR','塔臺','通報：跑道巡檢與驅鳥作業中，暫停起降約 5 分鐘（遊戲時間）。','Advisory: runway inspection and bird sweep in progress, runway closed for 5 minutes.');
   }else if(dynWx&&!isDusk&&!isNight&&r<0.40){
    if(this.weather==='fog'){nextWx='morning';nextDir=50+Math.floor(Math.random()*30);nextSpd=9+Math.floor(Math.random()*6);nextRain=0;noteZh='氣象通報：濃霧逐漸消散，能見度轉佳。';}
    else if(this.weather==='crosswind'){nextWx='morning';nextDir=45+Math.floor(Math.random()*30);nextSpd=10+Math.floor(Math.random()*6);if(this.rain>0)nextRain=-1;noteZh='氣象通報：強側風減弱，風勢趨穩。';}
    else if(localMin<=660&&Math.random()<0.45){nextWx='fog';nextDir=60+Math.floor(Math.random()*70);nextSpd=4+Math.floor(Math.random()*4);nextRain=0;noteZh='氣象通報：平流霧移入，能見度降至 550 公尺，注意低能見度重飛風險。';}
    else{nextWx='crosswind';nextDir=330+Math.floor(Math.random()*25);nextSpd=19+Math.floor(Math.random()*7);nextRain=Math.random()<0.45?0.38:0;noteZh='氣象通報：東北強側風增強，請留意進場側風重飛風險。';}
   }else if(dynWx&&r<0.60){
    if(this.rain>0){nextRain=-1;noteZh='氣象通報：雨勢停歇，跑道維持雨後濕滑狀態。';}
    else if(this.rain<0){nextRain=0;noteZh='氣象通報：跑道已乾燥恢復正常煞車效能。';}
    else if(this.weather!=='fog'&&Math.random()<0.35){nextRain=Math.random()<0.65?0.38:1;noteZh=nextRain>=1?'氣象通報：機場降下大雨，跑道濕滑，落地滾行距離增加。':'氣象通報：機場開始下小雨，注意濕滑跑道。';}
    else if(Math.random()<0.25){
     nextDir=(this.wind.dir<150?220:45)+Math.floor(Math.random()*30);
     nextSpd=9+Math.floor(Math.random()*8);
     noteZh='氣象通報：風場轉換，請評估目前使用跑道。';
    }else{
     nextDir=(this.wind.dir+Math.round((Math.random()*2-1)*20)+360)%360;
     nextSpd=Math.max(4,Math.min(26,this.wind.spd+Math.round((Math.random()*2-1)*4)));
    }
   }
   if(nextWx!==prevWx||nextRain!==prevRain||Math.abs(nextDir-prevDir)>=12||Math.abs(nextSpd-prevSpd)>=3){
    this.weather=nextWx;this.rain=nextRain;this.setBaseWind(nextDir,nextSpd,nextSpd>=22?Math.round(nextSpd*1.48):0);
    this.atisKey='';this.updateAtis();
    const wDir=String(nextDir).padStart(3,'0');
    const msg=noteZh||(nextSpd>=18?'氣象通報：地面陣風增強至 '+wDir+'° '+nextSpd+' 浬。':'氣象通報：地面風更新為 '+wDir+'° '+nextSpd+' 浬。');
    this.note('TWR','氣象',msg,'Weather update: wind '+wDir+' at '+nextSpd+' knots.');
   }
  }
  const wxSevere=this.weather==='fog'||(this.weather==='crosswind'&&this.wind.spd>=22)||this.rain>=1;
  if(!wxSevere){
   for(const p of this.planes){
    if(p.phase==='parked'&&!p.returnRoute&&!p._turnedAround&&!p.turnaroundAt&&p.completedAt!==undefined&&this.time-p.completedAt>=240){
     const prop=isProp(p);
     const dests=prop
      ?[{zh:'台北松山',en:'Songshan',code:'RCSS'},{zh:'高雄',en:'Kaohsiung',code:'RCKH'},{zh:'台中',en:'Taichung',code:'RCMQ'},{zh:'嘉義',en:'Chiayi',code:'RCKU'},{zh:'台南',en:'Tainan',code:'RCNN'},{zh:'澎湖',en:'Penghu',code:'RCQC'}]
      :[{zh:'台北松山',en:'Songshan',code:'RCSS'},{zh:'高雄',en:'Kaohsiung',code:'RCKH'},{zh:'台中',en:'Taichung',code:'RCMQ'}];
     const ret=dests[Math.floor(Math.random()*dests.length)];
     p.returnRoute='往 '+ret.zh+' ('+ret.code+')';
     p.returnDestZh=ret.zh;
     p.returnDestEn=ret.en;
     p.turnaroundAt=this.time+15;
     this.note('GND',p.id,'天候轉佳，準備整備離場前往'+ret.zh+'。','Weather improved, preparing departure to '+ret.en+', '+p.id+'.');
    }
   }
  }
  const stopSpawnForEnd=this.freeShiftEndSim>0&&this.time>=this.freeShiftEndSim-90;
  if(!stopSpawnForEnd&&this.time>=this._nextFreeSpawnAt){
   const busy=cfg.busy||'normal';
   const caps={calm:[2,3],normal:[4,5],busy:[5,6],extreme:[6,7]}[busy]||[4,5];
   const airCount=this.planes.filter(p=>!(p.spawnAt&&p.spawnAt>this.time)&&['arrival','holding','approach','missed'].includes(p.phase)).length;
   const groundCount=this.planes.filter(p=>!(p.spawnAt&&p.spawnAt>this.time)&&['gate','cleared','pushback','ready','parking','parked','vacated','exit','roll'].includes(p.phase)).length;
   const overnightCount=this.planes.filter(p=>p.phase==='parked'&&!p.returnRoute).length;
   if(airCount>=caps[0]||groundCount+airCount>=caps[1]){
    this._nextFreeSpawnAt=this.time+25;
   }else{
    const entryRef=mapFix([42,-37],8000/sceneFeet);
    const activeArrs=this.planes.filter(p=>p.kind==='arrival'&&!(p.spawnAt&&p.spawnAt>this.time)&&p.phase==='arrival');
    const tooClose=activeArrs.some(p=>{
     const dNm=Math.hypot(p.position[0]-entryRef[0],p.position[1]-entryRef[1])/nmPixels;
     // If a slow prop is ahead on arrival, require extra horizontal lead (~18 NM) so a trailing fast jet won't overtake it.
     return dNm<(isProp(p)?18:10);
    });
    if(tooClose){
     this._nextFreeSpawnAt=this.time+20;
    }else{
     this.spawnFreeArrival(wxSevere&&overnightCount<2);
     const mult={calm:1.55,normal:1,busy:0.68,extreme:0.48}[busy]||1;
     const baseInt=isDeepNight?(160+Math.random()*60):isPeak?(65+Math.random()*35):(85+Math.random()*40);
     this._nextFreeSpawnAt=this.time+baseInt*mult;
    }
   }
  }
 }
}
