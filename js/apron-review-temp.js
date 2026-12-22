// Right-handed world coordinates: x follows the runway, y is elevation, z points seaward.
const canvas = document.querySelector('#view');
const ctx = canvas.getContext('2d');
const get = id => document.getElementById(id);
const classicTowerEye = {x:siteX(1302.5), y:6.0, z:siteZ(268)};
let drawLitScene;
try { drawLitScene=createAirportRenderer(get('lit-scene')); }
catch(error){console.warn('Airport lighting unavailable',error)}
const terminalVersion=get('terminal-version');
terminalVersion.disabled=!drawLitScene || typeof kinmenExterior!=='function';
terminalVersion.value='classic';
function previewTowerEye(){
 const {x,z,h}=KINMEN_MAIN_TOWER,{metresToMap:k,facade}=KINMEN_TERMINAL_LAYOUT;
 return {x:siteX(1425+(x+5.5)*k),y:.055+(h+1)*k*siteScale,z:siteZ(facade+(z+5.5)*k)};
}
terminalVersion.onchange=()=>render();
const runway06View={viewMode:3,tracking:false,yaw:-1.68,pitch:.085,zoom:3.55,x:-86,y:0,z:12,plan:false,perspective:true};
const runway24View={viewMode:4,tracking:false,yaw:1.46,pitch:.085,zoom:3.55,x:85,y:0,z:10,plan:false,perspective:true};
const runwayWest=siteX(27),runwayEast=siteX(1642);
const planView={viewMode:5,tracking:false,yaw:0,pitch:Math.PI/2,zoom:1,x:(runwayEast+runwayWest)/2,y:0,z:siteZ(455),plan:true,perspective:false};
const camera = {...planView,manualOrbit:false,clay:location.hash==='#clay'};
let game=new AirportSession(),previous=null,hits=[],scale=1,camAnim=null;
function worldPoint(p){return [siteX(p[0]),p[2]+.072,siteZ(p[1])]}
function planeInScene(f){return Math.hypot(f.position[0]-836,f.position[1]-471)<=75000}
function viewPose(mode,w,h){
 if(mode===3)return {...runway06View};
 if(mode===4)return {...runway24View};
 if(mode===5)return {...planView,zoom:Math.max(1,(w*.96/(runwayEast-runwayWest))/Math.min(w/285,h/137))};
 const subject=game.planes[game.selected];
 if(!planeInScene(subject))return viewPose(5,w,h);
 const [px,py,pz]=worldPoint(subject.position);
 if(mode===1){
  const towerEye=terminalVersion.value==='preview'?previewTowerEye():classicTowerEye;
  const dx=px-towerEye.x,dz=pz-towerEye.z;
  return {viewMode:1,tracking:true,x:px,y:py,z:pz,yaw:Math.hypot(dx,dz)>.5?Math.atan2(dx,dz):camera.yaw,pitch:.22,zoom:14,plan:false,perspective:true};
 }
 const towerEye=terminalVersion.value==='preview'?previewTowerEye():classicTowerEye;
 const vx=towerEye.x-px,vz=towerEye.z-pz,vy=towerEye.y-py,horiz=Math.max(1,Math.hypot(vx,vz));
 return {
  viewMode:2,tracking:true,x:px,y:py,z:pz,yaw:Math.atan2(vx,vz),
  pitch:clamp(Math.atan2(vy,horiz),-.6,1.2),
  zoom:clamp((h*1.02)/(Math.hypot(horiz,vy)*Math.min(w/285,h/137)),.08,14),
  plan:false,perspective:true
 };
}
function setView(mode){
 const w=canvas.clientWidth||800,h=canvas.clientHeight||500;
 const subject=game.planes[game.selected];
 if((mode===1||mode===2)&&!planeInScene(subject))return;
 camera.manualOrbit=false;
 const startZoom=camera.plan?scale/Math.min(w/285,h/137):camera.zoom;
 camAnim={
  mode,startTime:performance.now(),duration:550,
  from:{x:camera.x,y:camera.y||0,z:camera.z,yaw:camera.yaw,pitch:camera.pitch,zoom:startZoom}
 };
 camera.viewMode=mode;
 render();
}
function render(){
 if(typeof GameGeometryInitialized!=='undefined'&&!GameGeometryInitialized)return;
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,2);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);if(!drawLitScene){ctx.fillStyle='#aec7bd';ctx.fillRect(0,0,w,h)}
 updateConsole();
 drawRadar();
 const subject=game.planes[game.selected];
 const inScene=planeInScene(subject);
 get('view-1').disabled=!inScene;
 get('view-2').disabled=!inScene;
 if(camAnim){
  const t=clamp((performance.now()-camAnim.startTime)/camAnim.duration,0,1);
  const e=1-(1-t)**3;
  const to=viewPose(camAnim.mode,w,h),f=camAnim.from;
  const dyaw=((to.yaw-f.yaw+Math.PI*3)%(Math.PI*2))-Math.PI;
  camera.x=f.x+(to.x-f.x)*e;
  camera.y=f.y+((to.y||0)-f.y)*e;
  camera.z=f.z+(to.z-f.z)*e;
  camera.yaw=f.yaw+dyaw*e;
  camera.pitch=f.pitch+(to.pitch-f.pitch)*e;
  camera.zoom=f.zoom+(to.zoom-f.zoom)*e;
  camera.plan=false;camera.perspective=true;
  if(t>=1){
   camAnim=null;
   if(to.viewMode===5)Object.assign(camera,planView);
   else Object.assign(camera,to);
  }
 }else if(camera.viewMode===1||camera.viewMode===2){
  if(inScene){
   const pose=viewPose(camera.viewMode,w,h);
   camera.x=pose.x;camera.y=pose.y;camera.z=pose.z;camera.plan=false;camera.perspective=true;
   if(camera.viewMode===2||!camera.manualOrbit){camera.yaw=pose.yaw;camera.pitch=pose.pitch}
   if(camera.viewMode===2)camera.zoom=pose.zoom;
  }else Object.assign(camera,planView);
 }
 // Two percent of the canvas width remains beyond each runway end.
 scale=(camera.plan ? w*.96/(runwayEast-runwayWest) : Math.min(w/285,h/137))*camera.zoom;
 // Fit the viewport itself inside the modeled region, including tall or ultrawide displays.
 if(camera.plan){
  scale=Math.max(scale,w/845,h/750);
  camera.x=clamp(camera.x,siteX(-2350)+w/(2*scale),siteX(4020)-w/(2*scale));
  camera.z=clamp(camera.z,siteZ(-2250)+.52*h/scale,siteZ(3200)-.48*h/scale);
 }else{
  if(!camera.perspective)scale=Math.max(scale,Math.hypot(w,h/Math.sin(camera.pitch))/540);
  if(!camera.tracking){camera.x=clamp(camera.x,-145,145);camera.z=clamp(camera.z,-76,75)}
 }
 const cy=Math.cos(camera.yaw),sy=Math.sin(camera.yaw),cp=Math.cos(camera.pitch),sp=Math.sin(camera.pitch);
 function project([x,y,z]){x-=camera.x;y-=camera.y||0;z-=camera.z;const depth=z*cy+x*sy;const forward=depth*cp+y*sp;
 const lens=camera.perspective?1-forward*scale/(h*1.02):1;
 return [w/2+(x*cy-z*sy)*scale/Math.max(.01,lens),h*.52+(depth*sp-y*cp)*scale/Math.max(.01,lens),forward,lens]}
 const queue=[];
 function add(vertices,color,layer){const pts=vertices.map(project);if(pts.some(p=>p[3]<=.02))return;queue.push({pts,color,layer,depth:pts.reduce((sum,p)=>sum+p[2],0)/pts.length})}
 const items=[...siteGroups,...apronTraffic(game.time).filter(item=>!item.name.includes('Gate 1'))];
 const audioSources=[];
 hits=[];
 game.planes.forEach((f,i)=>{
  if((f.spawnAt&&f.spawnAt>game.time)||Math.hypot(f.position[0]-836,f.position[1]-471)>75000)return;
  const [x,y,z]=worldPoint(f.position);
  const leg=f.path&&f.path[0],legT=leg&&leg.duration?clamp(leg.elapsed/leg.duration,0,1):0;
  const altFt=f.position[2]*sceneFeet;
  let engineRpm=0;
  if(f.phase==='pushback')engineRpm=legT>.35?6.5:0;
  else if(['ready','hold','lined','vacated'].includes(f.phase))engineRpm=7.5;
  else if(['taxi','backtrack','turn','exit','parking'].includes(f.phase))engineRpm=(f.path?.length&&!f.held)?9.5:7.5;
  else if(f.phase==='takeoff')engineRpm=7.5+5.9*clamp(legT/.15,0,1);
  else if(f.phase==='roll')engineRpm=12.5-3.0*legT;
  else if(f.phase==='missed')engineRpm=11.5+2.6*clamp(legT/.28,0,1);
  else if(['air','departed'].includes(f.phase))engineRpm=altFt<1500?13.4:13.4-.5*clamp((altFt-1500)/2500,0,1);
  else if(['approach','arrival','holding'].includes(f.phase))engineRpm=11.5;
  const gear=f.gear??(f.position[2]>4?0:1);
  const groundContact=f.position[2]<.3&&gear>.98;
  audioSources.push({id:f.id,model:f.model,x,y,z,rpm:engineRpm,phase:f.phase,legT,groundContact,gear});
  // Compute physically accurate control surface deflections (flaps, elevators, rudder, ailerons).
  let flap=0;
  if(['taxi','hold','backtrack','turn','lined','takeoff'].includes(f.phase))flap=.42;
  else if(['air','missed','departed'].includes(f.phase))flap=altFt<1200?.42*clamp(1-(altFt-400)/800,0,1):0;
  else if(f.phase==='approach')flap=altFt<2200?.30+.32*clamp(1-altFt/1800,0,1):.18;
  else if(f.phase==='roll')flap=.62;
  else if(['exit','vacated','parking'].includes(f.phase))flap=.22*(1-legT);
  const prevH=f._prevH??f.heading;
  let dh=f.heading-prevH;
  if(dh>Math.PI)dh-=2*Math.PI;if(dh<-Math.PI)dh+=2*Math.PI;
  f._prevH=f.heading;
  const yawRate=clamp(dh*18,-1,1);
  const elevator=clamp(-(f.pitch||0)*1.6-(f.phase==='takeoff'&&legT>.45?.18:0)-(f.phase==='approach'&&altFt<120?.22:0),-.38,.38);
  const rudder=clamp(yawRate*.42+(f.bank||0)*.55,-.42,.42);
  const aileron=clamp((f.bank||0)*1.35,-.38,.38);
  items.push({flight:f,airframe:flights[i],mesh:drawLitScene?flights[i].cleanMesh:[...flights[i].cleanMesh,...flights[i].rotors.flatMap(r=>r.mesh),...flights[i].surfaces.flatMap(s=>s.mesh),...landingGearMesh(flights[i],f.gear??1)],gears:flights[i].gears,rotors:flights[i].rotors,surfaces:flights[i].surfaces,surfaceAngles:{flap,elevator,rudder,aileron},engineRpm,groundContact,motionTime:game.time,gear:f.gear??(f.position[2]>4?0:1),x,y,z,angle:f.heading,pitch:f.pitch||0,bank:f.bank||0});
  const [sx,sy,,lens]=project([x,y+1,z]);
  if(lens>.03&&sx>0&&sx<w&&sy>0&&sy<h)hits.push({x:sx,y:sy,i});
 });
 if(drawLitScene){try{drawLitScene(items,camera,w,h,scale,dpr,game.time,game.weather,game.paused)}catch(e){console.error(e);drawLitScene=null;terminalVersion.value='classic';terminalVersion.disabled=true}}
 globalThis.AirportAudio?.setMusicWeather?.(game.weather);
 globalThis.AirportAudio?.update(audioSources,camera,w,h,scale,game.paused||game.done,game.time);
 if(!drawLitScene){
  for(const item of items){
   const c=Math.cos(item.angle||0),s=Math.sin(item.angle||0),cp2=Math.cos(item.pitch||0),sp2=Math.sin(item.pitch||0),cb=Math.cos(item.bank||0),sb=Math.sin(item.bank||0);
   for(const m of item.mesh)add(m.vertices.map(([x,y,z])=>{
    const ry=y*cb-z*sb,rz=y*sb+z*cb,px=x*cp2-ry*sp2,py=x*sp2+ry*cp2;
    return [(item.x||0)+px*c-rz*s,(item.y||0)+py,(item.z||0)+px*s+rz*c];
   }),m.color,m.layer);
  }
  queue.sort((a,b)=>a.layer-b.layer||a.depth-b.depth);
  for(const q of queue){ctx.beginPath();q.pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=q.color;ctx.fill()}
 }
 // Airport runway, taxiway, approach, PAPI and apron floodlight halos in night/fog.
 if(game.weather==='night'||game.weather==='fog'){
  const rwC=x=>544.3-x*.0062,lMul=game.weather==='night'?1:.7;
  const ptHalo=(px,py,pz,r,col,a)=>{
   const p=project([siteX(px),py,siteZ(pz)]);
   if(p[3]<=.03||p[0]<-20||p[0]>w+20||p[1]<-20||p[1]>h+20)return;
   const rad=clamp(r*scale*.12,1.8,r*2.2);
   const g=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],rad);
   g.addColorStop(0,`rgba(${col},${a*lMul})`);g.addColorStop(1,`rgba(${col},0)`);
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(p[0],p[1],rad,0,Math.PI*2);ctx.fill();
  };
  for(let x=39;x<1635;x+=24)for(const s of [-1,1]){
   ptHalo(x,.26,rwC(x)+s*28.2,3.4,x<286?'232,124,102':x>1300?'255,205,110':'255,244,195',.78);
  }
  for(let s=-24;s<=24;s+=8){
   ptHalo(286,.16,rwC(286)+s,3.2,'110,242,158',.85);
   ptHalo(1639,.16,rwC(1639)+s,3.2,Math.abs(s)<=18?'110,242,158':'242,107,99',.85);
  }
  for(const [px,reds] of [[445,2],[1475,2]]){
   const pz=rwC(px)-32;
   for(let i=0;i<4;i++)ptHalo(px,.42,pz-i*4.2,3.6,i<reds?'245,90,78':'255,246,214',.9);
  }
  for(let x=60;x<=260;x+=40){
   const z=rwC(x);
   for(const s of [-4,0,4])ptHalo(x,.15,z+s,3.5,'255,244,204',.8);
  }
  const rabbit=Math.floor(game.time*12)%6;
  ptHalo(60+rabbit*40,.2,rwC(60+rabbit*40),5.5,'255,255,240',.95);
  for(let x=1665;x<=1785;x+=30){
   const z=rwC(x);
   for(const s of (x===1725?[-6,0,6]:[0]))ptHalo(x,.35,z+s,3.5,'255,244,204',.8);
  }
  for(let x=755;x<1600;x+=27){
   if([780,1027,1410].some(c=>Math.abs(c-x)<34))continue;
   for(const s of [-1,1])ptHalo(x,.25,395-x*.0058+s*16,2.8,'90,175,255',.78);
  }
  for(const [tx,tz] of [[851,288],[994,289],[1071,311],[1224,311],[1287,319],[1554,314]]){
   ptHalo(tx,4.9,tz,14,'255,235,180',game.weather==='night'?.52:.25);
  }
  if(Math.sin(game.time*4)>.2){
   if(terminalVersion.value==='preview'){
    const {x,z,h}=KINMEN_MAIN_TOWER,{metresToMap:k,facade}=KINMEN_TERMINAL_LAYOUT;
    ptHalo(1425+x*k,.055+(h+3.3)*k*siteScale,facade+z*k,4.2,'255,70,60',.9);
   }else ptHalo(1302.5,6.8,268,4.2,'255,70,60',.9);
  }
 }
 // Aircraft navigation/strobe/landing lights and touchdown tire smoke.
 for(let i=0;i<game.planes.length;i++){
  const f=game.planes[i];
  if((f.moveAfter&&f.moveAfter>game.time)||Math.hypot(f.position[0]-836,f.position[1]-471)>75000)continue;
  const [wx,wy,wz]=worldPoint(f.position),ca=Math.cos(f.heading),sa=Math.sin(f.heading),cb=Math.cos(f.bank||0),sb=Math.sin(f.bank||0);
  const halfSpan=flights[i].span*.5,halfLen=flights[i].length*.45;
  const pt=(lx,ly,lz)=>{const ry=ly*cb-lz*sb,rz=ly*sb+lz*cb;return project([wx+lx*ca-rz*sa,wy+ry,wz+lx*sa+rz*ca])};
  const glow=(p,r,col,alpha)=>{
   if(p[3]<=.03||p[0]<-20||p[0]>w+20||p[1]<-20||p[1]>h+20)return;
   const pr=Math.max(.8,r*clamp(p[3],.2,1));
   const g=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],pr);
   g.addColorStop(0,`rgba(${col},${alpha})`);g.addColorStop(1,`rgba(${col},0)`);
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(p[0],p[1],pr,0,Math.PI*2);ctx.fill();
  };
  const nightOrFog=game.weather==='night'||game.weather==='fog';
  const rScale=clamp(scale*.032,1.1,4.0)*(nightOrFog?1.25:.75);
  const navAlpha=nightOrFog?.58:.26;
  const [navX,navY,navZ]=flights[i].model==='A321-200'
   ?(flights[i].variant==='winglet'?[-.451,.619,2.582]:[-.474,.617,2.577])
   :[-halfLen*.25,.42,halfSpan];
  glow(pt(navX,navY,-navZ),rScale,'255,90,80',navAlpha);
  glow(pt(navX,navY,navZ),rScale,'90,245,150',navAlpha);
  if(!['gate','parked'].includes(f.phase)&&Math.sin(game.time*7+i*2.1)>.62)glow(pt(0,.82,0),rScale*1.15,'255,95,70',nightOrFog?.68:.35);
  if(['takeoff','approach','roll','backtrack','taxi'].includes(f.phase)){
   glow(pt(halfLen,.18,0),rScale*1.3,'255,244,205',['approach','takeoff'].includes(f.phase)?(nightOrFog?.80:.42):(nightOrFog?.42:.22));
  }
  if(f.phase==='roll'&&f.path[0]&&f.path[0].elapsed<3.2){
   const k=f.path[0].elapsed/3.2;
   for(let p=0;p<4;p++){
    const pk=clamp((k-p*.08)/.76,0,1);
    if(pk<=0||pk>=1)continue;
    const a=(1-pk)*(1-pk)*.72;
    for(const s of [-.36,.36])glow(pt(-halfLen*.16-pk*4.5-p*.45,.10+pk*.65,s*(1+pk*.8)),rScale*(2.0+pk*4.6),'240,244,242',a);
   }
  }
 }
 if(game.weather==='fog'){
  ctx.save();
  const fogGrad=ctx.createRadialGradient(w*.5,h*.5,Math.min(w,h)*.12,w*.5,h*.5,Math.max(w,h)*.72);
  fogGrad.addColorStop(0,camera.plan?'rgba(205,216,220,0.34)':'rgba(205,216,220,0.18)');
  fogGrad.addColorStop(1,camera.plan?'rgba(205,216,220,0.52)':'rgba(205,216,220,0.44)');
  ctx.fillStyle=fogGrad;ctx.fillRect(0,0,w,h);
  ctx.restore();
 }
 function drawPath3D(origin,legs,color,dashed,width,leg0Start=null){
  if(!legs?.length)return;
  ctx.save();
  const pathPt=([x,z])=>[siteX(x),.12,siteZ(z)];
  const worldPts=[[origin[0],origin[1]]];
  for(let idx=0;idx<legs.length;idx++){
   const leg=legs[idx],to=leg.to||leg[0],ctrl=leg.control!==undefined?leg.control:leg[2];
   const prev=idx===0&&leg0Start?leg0Start:worldPts[worldPts.length-1];
   if(ctrl){
    let p0=0;
    if(idx===0&&leg.duration){
     const t=clamp(leg.elapsed/leg.duration,0,1);
     p0=leg.easing==='accelerate'?t*t:leg.easing==='brake'?t*(2-t):t;
    }
    for(let k=1;k<=12;k++){
     const p=p0+(1-p0)*(k/12),a=1-p;
     worldPts.push([a*a*prev[0]+2*a*p*ctrl[0]+p*p*to[0],a*a*prev[1]+2*a*p*ctrl[1]+p*p*to[1]]);
    }
   }else worldPts.push([to[0],to[1]]);
  }
  ctx.lineCap='round';ctx.lineJoin='round';
  if(dashed){ctx.setLineDash([6,5]);ctx.lineDashOffset=-game.time*16;}
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
  worldPts.forEach((pt,idx)=>{const [sx,sy]=project(pathPt(pt));idx?ctx.lineTo(sx,sy):ctx.moveTo(sx,sy);});
  ctx.stroke();ctx.setLineDash([]);
  // Perspective-correct 3D chevrons lying flat and compact on the centerline.
  let acc=18,chevIdx=0;
  for(let k=1;k<worldPts.length;k++){
   const [x0,z0]=worldPts[k-1],[x1,z1]=worldPts[k],dx=x1-x0,dz=z1-z0,seg=Math.hypot(dx,dz);
   if(seg<.5)continue;
   const ux=dx/seg,uz=dz/seg,nx=-uz,nz=ux;
   let d=acc;
   while(d<seg){
    const cx=x0+ux*d,cz=z0+uz*d;
    const tip=project(pathPt([cx+ux*3.2,cz+uz*3.2]));
    const left=project(pathPt([cx-ux*2.2+nx*2.4,cz-uz*2.2+nz*2.4]));
    const right=project(pathPt([cx-ux*2.2-nx*2.4,cz-uz*2.2-nz*2.4]));
    if(tip[3]>.03&&left[3]>.03&&right[3]>.03){
     const wave=.45+.55*Math.max(0,Math.sin(game.time*5-chevIdx*.85));
     ctx.strokeStyle=`rgba(110,242,184,${dashed?.85:(.35+.5*wave)})`;
     ctx.lineWidth=camera.plan?1.8:2.2;
     ctx.beginPath();ctx.moveTo(left[0],left[1]);ctx.lineTo(tip[0],tip[1]);ctx.lineTo(right[0],right[1]);ctx.stroke();
    }
    chevIdx++;
    d+=36;
   }
   acc=d-seg;
  }
  const [ex,ey]=project(pathPt(worldPts[worldPts.length-1]));
  ctx.fillStyle='rgba(110,242,184,0.18)';
  ctx.beginPath();ctx.arc(ex,ey,dashed?7:5.5,0,2*Math.PI);ctx.fill();
  ctx.strokeStyle='#6ef2b8';ctx.lineWidth=1.8;ctx.beginPath();ctx.arc(ex,ey,dashed?7:5.5,0,2*Math.PI);ctx.stroke();
  ctx.globalCompositeOperation='destination-out';
  const clearR=Math.max(18,scale*1.15);
  for(const h0 of hits){ctx.beginPath();ctx.arc(h0.x,h0.y,clearR,0,2*Math.PI);ctx.fill();}
  ctx.restore();
 }
 if(typeof previewRoute!=='undefined'&&previewRoute?.legs?.length){
  drawPath3D(previewRoute.origin,previewRoute.legs,'#6ef2b8',true,camera.plan?2.4:3);
 }
 // Floating 3D aircraft callsign labels & urgent status bubbles.
 const subjectAirborne=!camera.plan&&subject&&subject.position[2]*sceneFeet>=50;
 const subjectGround=!camera.plan&&subject&&subject.position[2]*sceneFeet<50;
 for(const h0 of hits){
  const f=game.planes[h0.i];
  if(subjectAirborne&&h0.i!==game.selected)continue;
  if(subjectGround&&f.position[2]*sceneFeet>=50)continue;
  const sel=h0.i===game.selected;
  const isDep=f.id==='AE102'||f.id==='B7306'||['gate','cleared','pushback','ready','taxi','hold','backtrack','turn','lined','takeoff','air','departed'].includes(f.phase);
  const urgent=typeof isUrgent==='function'&&isUrgent(f);
  const talking=f.busy>game.time;
  const altFt=Math.round(f.position[2]*sceneFeet/100)*100;
  const subText=altFt<=0?'':(altFt+'ft');
  const clearY=Math.max(28,Math.min(58,scale*2.2));
  const lx=h0.x,ly=h0.y-clearY;
  ctx.save();
  ctx.font='bold 11px Consolas,monospace';
  const idW=ctx.measureText(f.id).width;
  ctx.font='10.5px Consolas,monospace';
  const subW=subText?ctx.measureText(subText).width+8:0;
  const badgeW=(urgent||talking)?24:10;
  const bw=12+idW+subW+badgeW,bh=21;
  const bx=clamp(lx-bw/2,6,w-bw-6);
  let by=ly-bh;
  if(by<6){
   const below=h0.y+Math.max(24,Math.min(48,scale*1.7));
   by=below+bh<=h-6?below:6;
  }
  const anchorY=by+bh<h0.y?by+bh:by;
  ctx.strokeStyle=sel?'#ffd891':urgent?'#f0b965':'rgba(129,201,180,0.45)';
  ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(h0.x,h0.y+(by+bh<h0.y?-10:10));ctx.lineTo(bx+bw/2,anchorY);ctx.stroke();
  ctx.fillStyle=sel?'rgba(24,48,50,0.92)':'rgba(13,26,30,0.84)';
  ctx.beginPath();ctx.rect(bx,by,bw,bh);ctx.fill();
  ctx.fillStyle=isDep?'#38bdf8':'#f59e0b';
  ctx.fillRect(bx,by,6,bh);
  ctx.fillStyle=sel?'#ffd891':'#eef7f4';
  ctx.font='bold 11px Consolas,monospace';ctx.textAlign='left';
  ctx.fillText(f.id,bx+12,by+14);
  if(subText){
   ctx.fillStyle='#a8d0c5';ctx.font='10.5px Consolas,monospace';
   ctx.fillText(subText,bx+12+idW+8,by+14);
  }
  if(talking){
   const cx=bx+bw-13,cy=by+bh/2;
   ctx.fillStyle='#7ed8ff';
   ctx.beginPath();ctx.moveTo(cx-4,cy-2);ctx.lineTo(cx-2,cy-2);ctx.lineTo(cx+1,cy-4.5);ctx.lineTo(cx+1,cy+4.5);ctx.lineTo(cx-2,cy+2);ctx.lineTo(cx-4,cy+2);ctx.closePath();ctx.fill();
   ctx.strokeStyle='#7ed8ff';ctx.lineWidth=1.2;
   ctx.beginPath();ctx.arc(cx+1,cy,3,-.7,.7);ctx.stroke();
   ctx.beginPath();ctx.arc(cx+1,cy,5.5,-.65,.65);ctx.stroke();
  }else if(urgent){
   const pulse=.65+.35*Math.sin(performance.now()*.008);
   ctx.fillStyle=`rgba(255,209,102,${pulse})`;
   ctx.beginPath();ctx.arc(bx+bw-12,by+bh/2,5,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#1a2426';ctx.font='bold 9px Consolas,monospace';ctx.textAlign='center';
   ctx.fillText('!',bx+bw-12,by+bh/2+3);
  }
  h0.lx=bx;h0.ly=by;h0.lw=bw;h0.lh=bh;
  ctx.restore();
 }
 if(camera.plan){
  ctx.font='bold 12px Consolas,monospace';ctx.textAlign='center';
  for(const [name,u,v] of [['D',D,460],['C',1027,460],['B',B,460],['A',1623,460],['N',1000,387]]){
   const [x,y]=project([siteX(u),.2,siteZ(v)]);
   ctx.fillStyle='#293631';ctx.fillRect(x-8,y-8,16,16);ctx.fillStyle='#f3d48a';ctx.fillText(name,x,y+4);
  }
 }
 for(let m=1;m<=5;m++)get('view-'+m).setAttribute('aria-pressed',camera.viewMode===m);
}
function select(i){
 if(i<0)return;
 game.selected=i;
 if(planeInScene(game.planes[i]))setView(camera.viewMode===2?2:1);else render();
}
let drag=null,pinchDist=0;
const pointers=new Map();
canvas.style.touchAction='none';
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size===1){
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,distance:0,pan:camera.plan||e.shiftKey||e.button===2};
  pinchDist=0;
 }else if(pointers.size===2){
  const [p1,p2]=[...pointers.values()];
  pinchDist=Math.hypot(p1.x-p2.x,p1.y-p2.y);
  drag=null;camAnim=null;
 }
};
canvas.onpointermove=e=>{
 if(!pointers.has(e.pointerId))return;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size===2){
  const [p1,p2]=[...pointers.values()];
  const d=Math.hypot(p1.x-p2.x,p1.y-p2.y);
  if(pinchDist>4&&d>4)zoom(d/pinchDist);
  pinchDist=d;
  return;
 }
 if(!drag||drag.id!==e.pointerId)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 drag.distance+=Math.hypot(dx,dy);drag.x=e.clientX;drag.y=e.clientY;
 if(drag.distance>3)camAnim=null;
 if(drag.pan){camera.tracking=false;camera.viewMode=0;const du=dx/scale,dv=dy/(scale*Math.sin(camera.pitch));camera.x-=du*Math.cos(camera.yaw)+dv*Math.sin(camera.yaw);camera.z-=-du*Math.sin(camera.yaw)+dv*Math.cos(camera.yaw)}
 else{if(camera.viewMode===1&&(dx||dy))camera.manualOrbit=true;if(camera.viewMode===2)camera.viewMode=0;camera.yaw-=dx*.006;camera.pitch=clamp(camera.pitch+dy*.005,.055,Math.PI/2)}
 render();
};
const endPointer=e=>{
 pointers.delete(e.pointerId);
 if(pointers.size<2)pinchDist=0;
 if(drag&&drag.id===e.pointerId){
  if(drag.distance<5){const r=canvas.getBoundingClientRect(),cx=e.clientX-r.left,cy=e.clientY-r.top;const hit=hits.find(p=>(Math.abs(p.x-cx)<34&&Math.abs(p.y-10-cy)<22)||(p.lw&&cx>=p.lx&&cx<=p.lx+p.lw&&cy>=p.ly&&cy<=p.ly+p.lh));if(hit)select(hit.i);}
  drag=null;
 }
};
canvas.onpointerup=endPointer;
canvas.onpointercancel=endPointer;
function zoom(k){if(camera.viewMode===2)return;camera.zoom=clamp(camera.zoom*k,camera.plan?.66:1,camera.tracking?36:9);render()}
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015))},{passive:false});
if(get('plus'))get('plus').onclick=()=>zoom(1.4);if(get('minus'))get('minus').onclick=()=>zoom(1/1.4);
for(let m=1;m<=5;m++)get('view-'+m).onclick=()=>setView(m);
window.addEventListener('keydown',e=>{
 if(e.target.tagName==='SELECT'||e.target.tagName==='INPUT')return;
 if((e.key==='p'||e.key==='P')&&!game.done){game.paused=!game.paused;previous=null;render();return;}
 const m=Number(e.key);if(m>=1&&m<=5)setView(m);
});
const radarCanvas=get('radar-view');
if(radarCanvas)radarCanvas.onpointerup=e=>{const r=radarCanvas.getBoundingClientRect(),hit=radarHits.find(p=>Math.hypot(p.x-(e.clientX-r.left),p.y-(e.clientY-r.top))<22);if(hit)select(hit.i)};
window.addEventListener('resize',render);
function frame(now){
 if(previous===null)previous=now;
 const dt=(now-previous)/1000;
 if(dt>=1/30){previous=now;game.advance(Math.min(dt,1));render()}
 requestAnimationFrame(frame);
}
let sceneReady=false;
async function startAirportScene(){
 const loadingStatus=get('ld-status');if(loadingStatus)loadingStatus.textContent='還原機體與遠距模型…';
 try{if(typeof GameGeometryReady!=='undefined')await GameGeometryReady;}
 catch(error){console.error('Aircraft loading failed',error);if(loadingStatus)loadingStatus.textContent='機體載入失敗：'+error.message;return;}
 initConsole();
document.addEventListener('visibilitychange',()=>{previous=null});
const ldScreen=get('loading-screen'),ldFill=get('ld-fill'),ldStatus=get('ld-status');
if(ldFill)ldFill.style.width='65%';
if(ldStatus)ldStatus.textContent='編譯 3D 著色器與上傳地形網格…';
sceneReady=!ldScreen;
function finishLoading(){
 if(sceneReady)return;
 sceneReady=true;
 if(ldFill)ldFill.style.width='100%';
 if(ldStatus)ldStatus.textContent='載入完成，進入塔台席位…';
 previous=null;
 setTimeout(()=>{if(ldScreen){ldScreen.classList.add('done');setTimeout(()=>ldScreen.remove(),380)}},80);
 try{render()}catch(e){console.error(e)}
}
setTimeout(finishLoading,2500);
function bootFrame(now){
 requestAnimationFrame(bootFrame);
 if(!sceneReady){
  const satOk=!drawLitScene||!drawLitScene.isReady||drawLitScene.isReady();
  if(satOk||now>3000)finishLoading();
  return;
 }
 if(previous===null)previous=now;
 const dt=(now-previous)/1000;
 if(dt>=1/30){
  previous=now;
  if(!game.paused||camAnim||drag){
   game.advance(Math.min(dt,1));
   try{render()}catch(e){console.error(e)}
  }
 }
}
try{render()}catch(e){console.error(e)}
requestAnimationFrame(bootFrame);

}
startAirportScene().catch(error=>{console.error('Scene startup failed',error);const status=get('ld-status');if(status)status.textContent='場景載入失敗：'+error.message;});

setInterval(()=>{camera.manualOrbit=true;camera.tracking=false;camAnim=null;Object.assign(camera,{viewMode:5,plan:true,perspective:false,x:siteX(1410),z:siteZ(323),zoom:5});terminalVersion.value='preview';render();},500);
