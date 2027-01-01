// Right-handed world coordinates: x follows the runway, y is elevation, z points seaward.
const canvas = document.querySelector('#view');
const ctx = canvas.getContext('2d');
const get = id => document.getElementById(id);
let litCanvas = get('lit-scene');
let airportRenderer;
let drawLitScene,initializing=true,preparingScene=false,preparedItems=null,firstFrameSubmitted=false;
const startupDiagnostics=globalThis.ATCDiagnostics;
const startupPause=async()=>{
 await new Promise(resolve=>setTimeout(resolve,16));
 await globalThis.RCBSOrientation?.waitForLandscape();
};
let contextLost=false, renderRetryTimer=0, renderRetryCount=0;
let renderRecoveryPaused=false;
const renderStatus=document.createElement('div');
renderStatus.setAttribute('role','status');
const renderStatusText=document.createElement('span');const renderRetryBtn=document.createElement('button');renderRetryBtn.type='button';renderRetryBtn.textContent='嘗試恢復 3D';renderRetryBtn.style.cssText='margin-left:10px;padding:3px 9px;border-radius:4px;border:1px solid #81c9b4;background:#25544d;color:#eefbf6;font:600 12px system-ui;cursor:pointer';renderRetryBtn.hidden=true;renderStatus.style.cssText='position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:12;padding:8px 12px;border-radius:6px;background:#142d35;color:white;font:14px system-ui;display:flex;align-items:center;pointer-events:auto';renderStatus.append(renderStatusText,renderRetryBtn);
renderStatus.hidden=true;
document.body.append(renderStatus);
function showRenderStatus(message,allowRetry=false){
 renderStatusText.textContent=message;renderRetryBtn.hidden=!allowRetry;
 renderStatus.hidden=!message;
}
litCanvas.addEventListener('webglcontextlost',event=>{
 event.preventDefault();
 startupDiagnostics?.record('webgl-context','lost',event.statusMessage);
 contextLost=true;
 game.paused=true;
 renderRecoveryPaused=true;
 previous=null;
 globalThis.RCBSQuality?.recover?.();
 clearTimeout(renderRetryTimer);
 drawLitScene=null;
  showRenderStatus('繪圖中斷，模擬已暫停，等待恢復');if(litCanvas.style)litCanvas.style.visibility='hidden';
 console.warn('Airport WebGL context lost',event.statusMessage);if(typeof setTimeout==='function'){renderRetryTimer=setTimeout(()=>{if(!contextLost)return;contextLost=false;renderRecoveryPaused=false;cameraDirty=true;showRenderStatus('3D 繪圖中斷，已切換至 2D 備援畫面（可按繼續）',true);},2500);}
 cameraDirty=true;
});
litCanvas.addEventListener('webglcontextrestored',async()=>{
 // Run after Three.js has processed the same restoration event.
 await Promise.resolve();
 startupDiagnostics?.record('webgl-context','restored');clearTimeout(renderRetryTimer);
 if(!contextLost&&drawLitScene)return;
 try{airportRenderer?.restore?.();}catch(error){contextLost=false;recoverRenderError(error);return;}
 contextLost=false;
 renderRetryCount=0;
 if(litCanvas.style)litCanvas.style.visibility='';drawLitScene=airportRenderer;
 previous=null;
 showRenderStatus('繪圖已恢復，已降低負載，請按繼續');
 cameraDirty=true;
});
function recoverRenderError(error){
 startupDiagnostics?.fail(error);
 console.error('Airport 3D render failed',error,{
  time:game.time,flight:game.planes[game.selected]?.id,view:camera.viewMode
 });
 drawLitScene=null;
 if(contextLost)return;
 if(renderRetryCount>=3){
  showRenderStatus('3D 繪圖未能恢復，雷達與管制介面仍可操作');
  return;
 }
 showRenderStatus('3D 繪圖中斷，正在嘗試恢復');
 renderRetryCount++;
 renderRetryTimer=setTimeout(()=>{
  if(contextLost)return;
  if(litCanvas.style)litCanvas.style.visibility='';drawLitScene=airportRenderer;
  cameraDirty=true;
 },1000*renderRetryCount);
}
function bindLitCanvasEvents(target){target.addEventListener('webglcontextlost',event=>{event.preventDefault();startupDiagnostics?.record('webgl-context','lost',event.statusMessage);contextLost=true;game.paused=true;renderRecoveryPaused=true;previous=null;globalThis.RCBSQuality?.recover?.();clearTimeout(renderRetryTimer);drawLitScene=null;if(target.style)target.style.visibility='hidden';showRenderStatus('繪圖中斷，模擬已暫停，等待恢復');console.warn('Airport WebGL context lost',event.statusMessage);if(typeof setTimeout==='function'){renderRetryTimer=setTimeout(()=>{if(!contextLost)return;contextLost=false;renderRecoveryPaused=false;cameraDirty=true;showRenderStatus('3D 繪圖中斷，已切換至 2D 備援畫面（可按繼續）',true);},2500);}cameraDirty=true;});target.addEventListener('webglcontextrestored',async()=>{await Promise.resolve();startupDiagnostics?.record('webgl-context','restored');clearTimeout(renderRetryTimer);if(!contextLost&&drawLitScene)return;try{airportRenderer?.restore?.();}catch(error){contextLost=false;recoverRenderError(error);return;}contextLost=false;renderRetryCount=0;if(target.style)target.style.visibility='';drawLitScene=airportRenderer;previous=null;showRenderStatus('繪圖已恢復，已降低負載，請按繼續');cameraDirty=true;});}renderRetryBtn.onclick=()=>{if(drawLitScene)return;try{const nextCanvas=document.createElement('canvas');nextCanvas.id='lit-scene';nextCanvas.setAttribute('aria-hidden','true');litCanvas.replaceWith(nextCanvas);litCanvas=nextCanvas;bindLitCanvasEvents(litCanvas);const nextRenderer=createAirportRenderer(litCanvas);if(!nextRenderer)throw new Error('WebGL context unavailable');airportRenderer=nextRenderer;drawLitScene=nextRenderer;contextLost=false;renderRetryCount=0;renderRecoveryPaused=false;previous=null;cameraDirty=true;showRenderStatus('3D 繪圖已恢復（已降載）');render();}catch(err){console.warn('Manual 3D recovery failed',err);showRenderStatus('暫時無法重建 3D，可繼續以 2D 遊玩或稍後再試',true);}};function previewTowerEye(){
 const {x,z,h}=KINMEN_MAIN_TOWER,{metresToMap:k,facade}=KINMEN_TERMINAL_LAYOUT;
 return {x:siteX(RCBS_LAYOUT.terminalX+(x+5.5)*k),y:.055+(h+1)*k*siteScale,z:siteZ(facade+(z+5.5)*k)};
}

const runway06View={viewMode:3,tracking:false,yaw:-1.68,pitch:.085,zoom:3.55,x:siteX(300),y:0,z:siteZ(545),plan:false,perspective:true};
const runway24View={viewMode:4,tracking:false,yaw:1.46,pitch:.085,zoom:3.55,x:siteX(1580),y:0,z:siteZ(534),plan:false,perspective:true};
const runwayTrackPhases=new Set(['approach','roll','missed','takeoff','air']);
function isRunwayTracking(subject){
 return !!subject&&runwayTrackPhases.has(subject.phase)&&planeInScene(subject);
}
function isFixedEyeTracking(){
 return camera.viewMode===2||(camera.tracking&&(camera.viewMode===3||camera.viewMode===4||camera.viewMode===5));
}
function poseEye(pose,w,h){
 const baseScale=Math.min(w/285,h/137);
 const d=(h*1.02)/(baseScale*pose.zoom);
 const cp=Math.cos(pose.pitch);
 return {
  x:pose.x+d*Math.sin(pose.yaw)*cp,
  y:(pose.y||0)+d*Math.sin(pose.pitch),
  z:pose.z+d*Math.cos(pose.yaw)*cp
 };
}
function fixedEyePose(base,eye,yaw,pitch,w,h,viewMode=base.viewMode,tracking=true){
 const baseScale=Math.min(w/285,h/137);
 const d=(h*1.02)/(baseScale*base.zoom);
 const cp=Math.cos(pitch);
 return {
  viewMode,tracking,
  x:eye.x-d*Math.sin(yaw)*cp,
  y:eye.y-d*Math.sin(pitch),
  z:eye.z-d*Math.cos(yaw)*cp,
  yaw,pitch,zoom:base.zoom,
  plan:false,perspective:true
 };
}
function lookAtPose(eye,target,zoom,w,h,viewMode=5,tracking=true){
 const vx=eye.x-target.x,vz=eye.z-target.z,vy=eye.y-target.y,horiz=Math.max(1e-3,Math.hypot(vx,vz));
 const yaw=Math.atan2(vx,vz),pitch=clamp(Math.atan2(vy,horiz),-1.45,1.45);
 const baseScale=Math.min(w/285,h/137);
 const dist=Math.max(.5,Math.hypot(horiz,vy));
 const fitZoom=zoom??Math.max(1e-4,(h*1.02)/(dist*baseScale));
 return fixedEyePose({viewMode,zoom:fitZoom},eye,yaw,pitch,w,h,viewMode,tracking);
}
function bellyPose(subject,dir,w,h){
 if(!subject||subject.position[2]<1.5)return null;
 const spec=landingGearSpecs[subject.model];
 if(!spec)return null;
 const noseX=spec.nose.axle[0],mainX=spec.main.axle[0],span=Math.max(1.2,noseX-mainX);
 const localX=dir==='aft'?noseX+1.45:mainX-span*.95;
 const localY=-.95;
 const [wx,wy,wz]=worldPoint(subject.position);
 const c=Math.cos(subject.heading||0),s=Math.sin(subject.heading||0);
 const cp=Math.cos(subject.pitch||0),sp=Math.sin(subject.pitch||0);
 const cb=Math.cos(subject.bank||0),sb=Math.sin(subject.bank||0);
 const ry=localY*cb,rz=localY*sb;
 const px=localX*cp-ry*sp,py=localX*sp+ry*cp;
 const eye={x:wx+px*c-rz*s,y:wy+py,z:wz+px*s+rz*c};
 const tx=dir==='aft'?mainX-1.5:noseX+1.2,ty=.05;
 const try_=ty*cb,trz=ty*sb;
 const tpx=tx*cp-try_*sp,tpy=tx*sp+try_*cp;
 const target={x:wx+tpx*c-trz*s,y:wy+tpy,z:wz+tpx*s+trz*c};
 return lookAtPose(eye,target,null,w,h,6,true);
}
function tugPose(subject,variant,w,h){
 const job=subject.tug;
 if(!job)return null;
 if(job.release!==undefined&&game.time-job.release>2.5)return null;
 const spec=landingGearSpecs[subject.model];
 const axle=spec?spec.nose.axle[0]:2.1;
 const [sx,sz]=job.stand||subject.origin||subject.position;
 const standX=siteX(sx),standZ=siteZ(sz);
 // Keep clear of the jetbridges on the west side of Stands 1-2.
 const jetbridgeStand=sx>=1459;
 const sideSign=jetbridgeStand?1:(subject.pushFacing==='east'?-1:1);
 const [px,,pz]=worldPoint(subject.position);
 if(variant==='tug-follow'){
  const angle=job.release!==undefined?job.heading:subject.heading;
  const dx=Math.cos(angle),dz=Math.sin(angle);
  const noseX=px+axle*dx,noseZ=pz+axle*dz;
  const eye={
   x:noseX+dx*3.2-dz*sideSign*3.4,
   y:tyreContactHeight+.55,
   z:Math.max(siteZ(288),noseZ+dz*3.2+dx*sideSign*3.4)
  };
  const target={x:(px+noseX)*.5,y:tyreContactHeight+.34,z:(pz+noseZ)*.5};
  return lookAtPose(eye,target,null,w,h,6,true);
 }
 // Stationary ground-crew viewpoint at the stand service lane, safely outside the terminal and clear of the nose cone.
 const eye={
  x:standX+sideSign*2.6,
  y:tyreContactHeight+.45,
  z:Math.max(siteZ(290),standZ-axle-1.6)
 };
 const target={x:px,y:tyreContactHeight+.36,z:pz};
 return lookAtPose(eye,target,null,w,h,6,true);
}
function marshallerPose(subject,w,h){
 const arriving=subject.phase==='parking'&&subject.path?.length;
 const stopped=subject.phase==='parked'&&game.time-(subject.completedAt??-99)<=18;
 if(!arriving&&!stopped)return null;
 const spec=landingGearSpecs[subject.model];
 const axle=spec?spec.nose.axle[0]:2.1;
 const [x,z]=arriving?subject.path[subject.path.length-1].to:subject.position;
 const gx=siteX(x),gy=tyreContactHeight,standZ=siteZ(z);
 // Starboard (east) apron side stays clear of jetbridges on Stands 1-2 and keeps comfortable distance from the radome.
 const eye={
  x:gx+2.3,
  y:gy+.42,
  z:Math.max(siteZ(286),standZ-axle-1.8)
 };
 const [px,,pz]=worldPoint(subject.position);
 const target={x:px,y:gy+.36,z:pz};
 return lookAtPose(eye,target,null,w,h,6,true);
}
const director={flightIdx:-1,phase:'',shot:'',variant:0,phaseStartedAt:0,takeCount:0};
function directorChooseVariant(subject,phaseKey){
 director.takeCount++;
 return (director.takeCount+game.selected)%3;
}
function directorTargetShot(subject){
 if(!subject||!planeInScene(subject))return 'v5';
 const phase=subject.phase;
 const altFt=subject.position[2]*sceneFeet;
 const rwy=subject.rwy||'06';
 const rwyEnd=rwy==='24'?'v4':'v3';
 const oppEnd=rwy==='24'?'v3':'v4';
 const leg=subject.path?.[0];
 const legT=leg&&leg.duration?clamp(leg.elapsed/leg.duration,0,1):0;
 const elapsedSec=(performance.now()-director.phaseStartedAt)/1000;
 const canAdvance=elapsedSec>=7.5;
 const v=director.variant;
 if(phase==='pushback'){
  if(canAdvance&&legT>.72)return v===1?'v2':'v1';
  return v===1?'tug-follow':'tug-pov';
 }
 if(phase==='takeoff'){
  if(v===1)return oppEnd;
  if(v===2)return 'v2';
  return rwyEnd;
 }
 if(phase==='air'||phase==='missed'){
  if(v===0)return canAdvance&&altFt>=200?'belly-aft':rwyEnd;
  if(v===1)return altFt<1400?oppEnd:'belly-aft';
  return canAdvance&&altFt>500?'v1':'v2';
 }
 if(phase==='approach'){
  if(altFt>1100){
   if(v===0)return 'v1';
   if(v===1)return 'v2';
   return rwyEnd;
  }
  if(v===1&&altFt>=180)return 'belly-fwd';
  return rwyEnd;
 }
 if(phase==='roll'){
  if(v===1)return 'v2';
  if(v===2)return 'v1';
  return rwyEnd;
 }
 if(phase==='parking'){
  const finalBay=subject.path?.length<=1;
  if(!finalBay)return v===1?'v2':'v1';
  return 'marsh-pov';
 }
 if(phase==='parked'){
  if(game.time-(subject.completedAt??-99)<=18)return 'marsh-pov';
  return 'v2';
 }
 if(['taxi','backtrack','turn','exit'].includes(phase))return v===1?'v2':'v1';
 return 'v2';
}
function directorPose(w,h){
 const subject=game.planes[game.selected];
 if(!subject||!planeInScene(subject)){
  director.flightIdx=game.selected;director.phase=subject?.phase||'';director.shot='v5';
  return {...viewPose(6,w,h),viewMode:5};
 }
 const phase=subject.phase;
 const changedSubject=director.flightIdx!==game.selected;
 const changedPhase=director.phase!==phase;
 const isContinuation=!changedSubject&&((director.phase==='takeoff'&&phase==='air')||(director.phase==='approach'&&phase==='roll')||(director.phase==='parking'&&phase==='parked'));
 if(changedSubject||(changedPhase&&!isContinuation)){
  director.flightIdx=game.selected;
  director.phase=phase;
  director.variant=directorChooseVariant(subject,phase);
  director.phaseStartedAt=performance.now();
 }else if(isContinuation){
  director.phase=phase;
 }
 let shot=directorTargetShot(subject);
 let pose=null;
 if(shot==='belly-fwd')pose=bellyPose(subject,'fwd',w,h);
 else if(shot==='belly-aft')pose=bellyPose(subject,'aft',w,h);
 else if(shot==='tug-pov'||shot==='tug-follow')pose=tugPose(subject,shot,w,h);
 else if(shot==='marsh-pov')pose=marshallerPose(subject,w,h);
 if(!pose){
  const m=shot==='v1'?1:shot==='v2'?2:shot==='v3'?3:shot==='v4'?4:shot==='v5'?6:2;
  if(m===3||m===4){
   const base=m===3?runway06View:runway24View;
   if(isRunwayTracking(subject)){
    const [px,py,pz]=worldPoint(subject.position);
    const eye=poseEye(base,w,h);
    pose=lookAtPose(eye,{x:px,y:py,z:pz},base.zoom,w,h,5,true);
   }else{
    pose={...base,viewMode:5};
   }
  }else{
   pose={...viewPose(m,w,h),viewMode:5};
  }
 }
 director.shot=shot;
 pose.directorShot=shot;
 return pose;
}
const runwayWest=siteX(27),runwayEast=siteX(1642);
const planView={viewMode:6,tracking:false,yaw:0,pitch:Math.PI/2,zoom:1,x:(runwayEast+runwayWest)/2,y:0,z:siteZ(455),plan:true,perspective:false};
const camera = {...viewPose(6),manualOrbit:false,clay:location.hash==='#clay'};
let lastPlanPortrait=null;
let game=new AirportSession(),previous=null,hits=[],scale=1,camAnim=null;
function worldPoint(p){return [siteX(p[0]),p[2]+tyreContactHeight,siteZ(p[1])]}
function planeInScene(f){return Math.hypot(f.position[0]-836,f.position[1]-471)<=75000}
const followBodyCenters=new WeakMap();
function followBodyHeight(airframe){
 if(!airframe?.cleanMesh?.length)return 0;
 if(!followBodyCenters.has(airframe)){
  let low=Infinity,high=-Infinity;
  for(const face of airframe.cleanMesh)for(const vertex of face.vertices){
   low=Math.min(low,vertex[1]);high=Math.max(high,vertex[1]);
  }
  followBodyCenters.set(airframe,Number.isFinite(low)?(low+high)/2:0);
 }
 return followBodyCenters.get(airframe);
}
function viewPose(mode,w,h,followZoom){
 if(mode===5)return directorPose(w,h);
 if(mode===6)return {...planView,yaw:portraitSceneLayout.matches?Math.PI/2:0,x:portraitSceneLayout.matches?(siteX(D-70)+siteX(1710))/2:planView.x};
 const subject=game.planes[game.selected];
 if(mode===3||mode===4){
  const base=mode===3?runway06View:runway24View;
  if(!isRunwayTracking(subject))return {...base};
  const [px,py,pz]=worldPoint(subject.position);
  const eye=poseEye(base,w,h);
  const vx=eye.x-px,vz=eye.z-pz,vy=eye.y-py,horiz=Math.max(1e-3,Math.hypot(vx,vz));
  const yaw=Math.atan2(vx,vz),pitch=clamp(Math.atan2(vy,horiz),-1.45,1.45);
  return fixedEyePose(base,eye,yaw,pitch,w,h);
 }
 if(!planeInScene(subject))return viewPose(6,w,h);
 const [px,py,pz]=worldPoint(subject.position);
 const shiftPx=(!portraitSceneLayout.matches&&(w>768||mobileSceneLayout.matches))?Math.min(w*.085,130):0;
 const baseScale=Math.min(w/285,h/137);
 if(mode===1){
  const towerEye=previewTowerEye();
  const dx=px-towerEye.x,dz=pz-towerEye.z;
  const yaw=camera.manualOrbit?camera.yaw:(Math.hypot(dx,dz)>.5?Math.atan2(dx,dz):camera.yaw);
  const zoom=followZoom??(portraitSceneLayout.matches?(FleetVariants.size(subject.model,game.mission?.modelSettings)==='small'?36:30):(FleetVariants.size(subject.model,game.mission?.modelSettings)==='small'?22:15));
  const offset=shiftPx/Math.max(1,baseScale*zoom);
  const pitch=.22;
  // Aim at the airframe center and compensate for the projection's 52% baseline.
  const bodyHeight=portraitSceneLayout.matches
   ?followBodyHeight(flights[game.selected])-.02*h/Math.max(1,baseScale*zoom*Math.cos(pitch)):0;
  return {viewMode:1,tracking:true,x:px-Math.cos(yaw)*offset,y:py+bodyHeight,z:pz+Math.sin(yaw)*offset,yaw,pitch,zoom,plan:false,perspective:true};
 }
 const towerEye=previewTowerEye();
 return lookAtPose(towerEye,{x:px,y:py,z:pz},null,w,h,2,true);
}
function setView(mode){
 const w=canvas.clientWidth||800,h=canvas.clientHeight||500;
 const subject=game.planes[game.selected];
 if((mode===1||mode===2)&&!planeInScene(subject))return;
 camera.manualOrbit=false;
 if(mode===5){
  camAnim=null;
  director.flightIdx=-1;
  camera.viewMode=5;
  Object.assign(camera,directorPose(w,h));
  render();
  return;
 }
 const startZoom=camera.plan?scale/Math.min(w/285,h/137):camera.zoom;
 camAnim={
  mode,startTime:performance.now(),duration:550,
  from:{x:camera.x,y:camera.y||0,z:camera.z,yaw:camera.yaw,pitch:camera.pitch,zoom:startZoom}
 };
 camera.viewMode=mode;
 render();
}
function render(){
 if(initializing||globalThis.RCBSOrientation?.blocked||startupDiagnostics?.disabled('draw'))return;
 if(contextLost)game.paused=true;
 const ua=navigator.userAgent||'';
 const isPhone=/iPhone|iPod/i.test(ua)||(/Android/i.test(ua)&&/Mobile/i.test(ua));
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,isPhone?1.35:2);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);if(!drawLitScene){ctx.fillStyle='#aec7bd';ctx.fillRect(0,0,w,h)}
 updateConsole();
 drawRadar(false);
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
  if(camAnim.pivotEye){
   const baseScale=Math.min(w/285,h/137),d=(h*1.02)/(baseScale*camera.zoom),cp=Math.cos(camera.pitch);
   camera.x=camAnim.pivotEye.x-d*Math.sin(camera.yaw)*cp;
   camera.y=camAnim.pivotEye.y-d*Math.sin(camera.pitch);
   camera.z=camAnim.pivotEye.z-d*Math.cos(camera.yaw)*cp;
  }
  camera.plan=false;camera.perspective=true;
  if(t>=1){
   camAnim=null;
   if(to.viewMode===6)Object.assign(camera,to);
   else Object.assign(camera,to);
  }
 }else if(camera.viewMode===1||camera.viewMode===2){
  if(inScene){
   const pose=viewPose(camera.viewMode,w,h,camera.zoom);
   camera.x=pose.x;camera.y=pose.y;camera.z=pose.z;camera.plan=false;camera.perspective=true;
   if(camera.viewMode===2||!camera.manualOrbit){camera.yaw=pose.yaw;camera.pitch=pose.pitch}
   if(camera.viewMode===2)camera.zoom=pose.zoom;
  }else Object.assign(camera,planView);
 }else if(camera.viewMode===5){
  Object.assign(camera,directorPose(w,h));
 }else if(camera.viewMode===3||camera.viewMode===4){
  const pose=viewPose(camera.viewMode,w,h);
  if(pose.tracking!==camera.tracking){
   const base=camera.viewMode===3?runway06View:runway24View;
   camAnim={
    mode:camera.viewMode,startTime:performance.now(),duration:550,
    pivotEye:poseEye(base,w,h),
    from:{x:camera.x,y:camera.y||0,z:camera.z,yaw:camera.yaw,pitch:camera.pitch,zoom:base.zoom}
   };
   camera.tracking=pose.tracking;
  }else if(pose.tracking){
   camera.x=pose.x;camera.y=pose.y;camera.z=pose.z;camera.plan=false;camera.perspective=true;
   camera.yaw=pose.yaw;camera.pitch=pose.pitch;camera.zoom=pose.zoom;
  }
 }
 if(camera.manualOrbit&&camera.viewMode===1&&camera.y<.5)camera.pitch=Math.max(.13,camera.pitch);
 if(camera.plan){
  const portrait=portraitSceneLayout.matches;
  if(portrait!==lastPlanPortrait){const pose=viewPose(6,w,h);camera.yaw=pose.yaw;camera.x=pose.x;lastPlanPortrait=portrait;}
 }
 // Two percent of the canvas width remains beyond each runway end.
 scale=(camera.plan ? (portraitSceneLayout.matches?Math.min(h*.90/(siteX(1710)-siteX(D-70)),w*.90/90):w*.96/(runwayEast-runwayWest)) : Math.min(w/285,h/137))*camera.zoom;
 // Fit the viewport itself inside the modeled region, including tall or ultrawide displays.
 if(camera.plan){
  scale=Math.max(scale,w/1370,h/1215);
  const halfX=(portraitSceneLayout.matches?h:w)/(2*scale);
  camera.x=clamp(camera.x,siteX(-2350)+halfX,siteX(4020)-halfX);
  const extentZ=portraitSceneLayout.matches?w:h;
  camera.z=clamp(camera.z,siteZ(-2250)+.52*extentZ/scale,siteZ(3200)-.48*extentZ/scale);
 }else{
  if(!camera.perspective)scale=Math.max(scale,Math.hypot(w,h/Math.sin(camera.pitch))/875);
  if(!camera.tracking&&!camAnim){camera.x=clamp(camera.x,-235,235);camera.z=clamp(camera.z,-125,125)}
 }
 const cy=Math.cos(camera.yaw),sy=Math.sin(camera.yaw),cp=Math.cos(camera.pitch),sp=Math.sin(camera.pitch);
 function project([x,y,z]){x-=camera.x;y-=camera.y||0;z-=camera.z;const depth=z*cy+x*sy;const forward=depth*cp+y*sp;
 const lens=camera.perspective?1-forward*scale/(h*1.02):1;
 return [w/2+(x*cy-z*sy)*scale/Math.max(.01,lens),h*.52+(depth*sp-y*cp)*scale/Math.max(.01,lens),forward,lens]}
 const queue=[];
 function add(vertices,color,layer){const pts=vertices.map(project);if(pts.some(p=>p[3]<=.02))return;queue.push({pts,color,layer,depth:pts.reduce((sum,p)=>sum+p[2],0)/pts.length})}
 const items=[...siteGroups];
 const audioSources=[];
 hits=[];
 game.planes.forEach((f,i)=>{
  if(startupDiagnostics?.disabled('aircraft'))return;
  if((f.spawnAt&&f.spawnAt>game.time)||Math.hypot(f.position[0]-836,f.position[1]-471)>75000)return;
  ensureFlightEntry(f,i);
  ensureAirframe(flights[i]);
  const [x,baseY,z]=worldPoint(f.position);
  // Pitch and residual bank during touchdown can lower one main wheel.
  const spec=landingGearSpecs[f.model],pitch=f.pitch||0,bank=f.bank||0;
  let y=baseY;
  if(spec&&f.position[2]<.3&&(f.gear??1)>.98){
   for(const wheel of [spec.nose,spec.main]){
    const [ax,ay,az]=wheel.axle;
    const low=ax*Math.sin(pitch)+(ay*Math.cos(bank)-(Math.abs(az)+wheel.spacing)*Math.abs(Math.sin(bank)))*Math.cos(pitch);
    y=Math.max(y,tyreContactHeight+wheel.radius-low);
   }
  }
  const leg=f.path&&f.path[0],legT=leg&&leg.duration?clamp(leg.elapsed/leg.duration,0,1):0;
  const altFt=f.position[2]*sceneFeet;
  let engineRpm=0;
  if(f.phase==='gate'||f.phase==='cleared'){f._engineStartedAt=null;f._engineStoppedAt=null;engineRpm=0;}
  else if(f.phase==='parked'){
   if(f._engineStartedAt!=null&&f._engineStoppedAt==null)f._engineStoppedAt=game.time;
   engineRpm=0;
  }else if(f.phase==='pushback'){
   f._engineStoppedAt=null;
   if(f._engineStartedAt==null&&(legT>.35||!f.path||f.path.length<=1))f._engineStartedAt=game.time;
   engineRpm=f._engineStartedAt!=null?6.5:0;
  }else{
   f._engineStoppedAt=null;
   if(f._engineStartedAt==null)f._engineStartedAt=game.time-10;
   if(['ready','hold','lined','vacated'].includes(f.phase))engineRpm=7.5;
   else if(['taxi','backtrack','turn','exit','parking'].includes(f.phase))engineRpm=(f.path?.length&&!f.held)?9.5:7.5;
   else if(f.phase==='takeoff')engineRpm=7.5+5.9*clamp(legT/.15,0,1);
   else if(f.phase==='roll')engineRpm=12.5-3.0*legT;
   else if(f.phase==='missed')engineRpm=11.5+2.6*clamp(legT/.28,0,1);
   else if(['air','departed'].includes(f.phase))engineRpm=altFt<1500?13.4:13.4-.5*clamp((altFt-1500)/2500,0,1);
   else if(['approach','arrival','holding'].includes(f.phase))engineRpm=11.5;
  }
  let engineRpms=null;
  if(isProp(f)){
   if(f.phase==='parked'&&f._engineStoppedAt!=null){
    const stopAge=game.time-f._engineStoppedAt;
    engineRpms=[stopAge>=1.0?0:5.5,0];
   }else if(engineRpm>0&&f._engineStartedAt!=null){
    const startAge=game.time-f._engineStartedAt;
    engineRpms=[startAge>=3.2?engineRpm:0,engineRpm];
   }else{
    engineRpms=[0,0];
   }
  }
  const gear=f.gear??(f.position[2]>4?0:1);
  const groundContact=f.position[2]<.3&&gear>.98;
  // Use rollout time so pause, replay speed and camera switches keep the same pose.
  let reverse=0;
  if(f.model==='MD-82'&&groundContact&&f.phase==='roll'&&leg?.duration){
   // Seconds since main gear touchdown. Leave time for taxi on short rollouts.
   const stowAt=Math.min(15,leg.duration-5);
   reverse=clamp((leg.elapsed-2.4)/1.55,0,1)*clamp((stowAt+3-leg.elapsed)/3,0,1);
  }
  audioSources.push({reverse,id:f.id,model:f.model,x,y,z,rpm:engineRpm,rpms:engineRpms,phase:f.phase,legT,groundContact,gear});
  // Compute physically accurate control surface deflections (flaps, elevators, rudder, ailerons).
  let flap=0;
  if(['taxi','hold','backtrack','turn','lined','takeoff'].includes(f.phase))flap=.42;
  else if(['air','missed','departed'].includes(f.phase))flap=altFt<1200?.42*clamp(1-(altFt-400)/800,0,1):0;
  else if(f.phase==='approach')flap=altFt<2200?.30+.32*clamp(1-altFt/1800,0,1):.18;
  else if(f.phase==='roll')flap=.62;
  else if(['exit','vacated','parking'].includes(f.phase))flap=.22*(1-legT);
  // MD-82 takeoff schedule keeps the slats at MID until landing flap selection.
  if(flights[i].model==='MD-82'&&['taxi','hold','backtrack','turn','lined','takeoff','air','missed','departed'].includes(f.phase))flap*=11*Math.PI/180/.42;
  if(flights[i].model==='A321-200'){
   const takeoff=['taxi','hold','backtrack','turn','lined','takeoff','air','missed','departed'].includes(f.phase);
   flap*=Math.PI/180*(takeoff?14/.42:25/.62);
  }
  if(flights[i].maxFlapAngle)flap=Math.min(flap,flights[i].maxFlapAngle);
  const prevH=f._prevH??f.heading;
  let dh=f.heading-prevH;
  if(dh>Math.PI)dh-=2*Math.PI;if(dh<-Math.PI)dh+=2*Math.PI;
  f._prevH=f.heading;
  const yawRate=clamp(dh*18,-1,1);
  const elevator=clamp(-(f.pitch||0)*1.6-(f.phase==='takeoff'&&legT>.45?.18:0)-(f.phase==='approach'&&altFt<120?.22:0),-.38,.38);
  const rudder=clamp(yawRate*.42+(f.bank||0)*.55,-.42,.42);
  const aileron=clamp((f.bank||0)*1.35,-.38,.38);
  items.push({flight:f,altFt,airframe:flights[i],mesh:drawLitScene?flights[i].cleanMesh:[...flights[i].cleanMesh,...flights[i].rotors.flatMap(r=>r.mesh),...flights[i].surfaces.flatMap(s=>s.mesh),...landingGearMesh(flights[i],f.gear??1)],gears:flights[i].gears,rotors:flights[i].rotors,surfaces:flights[i].surfaces,surfaceAngles:{flap,elevator,rudder,aileron},engineRpm,engineRpms,reverse,groundContact,motionTime:game.time,gear:f.gear??(f.position[2]>4?0:1),x,y,z,angle:f.heading,pitch:f.pitch||0,bank:f.bank||0});
  const [sx,sy,,lens]=project([x,y+1,z]);
  if(lens>.03&&sx>0&&sx<w&&sy>0&&sy<h)hits.push({x:sx,y:sy,i});
 });
 if(preparingScene){preparedItems=items;return;}
 if(drawLitScene){
  try{
   if(!firstFrameSubmitted)startupDiagnostics?.record('first-frame');
   drawLitScene(items,camera,w,h,scale,dpr,game.time,game.weather,game.paused);
   if(!firstFrameSubmitted){startupDiagnostics?.record('first-frame','end');firstFrameSubmitted=true;}
   if(!contextLost&&(!renderStatus.hidden||renderRetryCount)&&!(renderRecoveryPaused&&game.paused)){
    renderRetryCount=0;
    renderRecoveryPaused=false;
    showRenderStatus('');
   }
  }catch(error){recoverRenderError(error)}
 }
 globalThis.AirportAudio?.setMusicWeather?.(game.weather);
 globalThis.AirportAudio?.update(audioSources,camera,w,h,scale,game.paused||game.done,game.time);
 if(!drawLitScene){
  for(const item of items){
   // After a WebGL failure, keep aircraft visible without sorting the full terrain on the CPU.
   if(airportRenderer&&!item.flight)continue;
   const c=Math.cos(item.angle||0),s=Math.sin(item.angle||0),cp2=Math.cos(item.pitch||0),sp2=Math.sin(item.pitch||0),cb=Math.cos(item.bank||0),sb=Math.sin(item.bank||0);
   for(const m of item.mesh)add(m.vertices.map(([x,y,z])=>{
    const ry=y*cb-z*sb,rz=y*sb+z*cb,px=x*cp2-ry*sp2,py=x*sp2+ry*cp2;
    return [(item.x||0)+px*c-rz*s,(item.y||0)+py,(item.z||0)+px*s+rz*c];
   }),m.color,item.flight?Math.max(4,m.layer||0):m.layer);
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
   const inv=1/Math.max(.25,p[3]);
   const rad=clamp(r*scale*.12*clamp(inv,.08,1),1.0,r*2.0);
   const fade=a*clamp(inv*1.35,.04,1);
   const g=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],rad);
   g.addColorStop(0,`rgba(${col},${fade*lMul})`);g.addColorStop(1,`rgba(${col},0)`);
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(p[0],p[1],rad,0,Math.PI*2);ctx.fill();
  };
  if(!drawLitScene)for(const lamp of fieldLights){
   const gain=fieldLightGain(lamp,game.time);
   if(!gain)continue;
   const c=sy>0?lamp.b:lamp.a;
   if(c)ptHalo(lamp.x,lamp.y,lamp.z,3*Math.sqrt(gain),[(c>>16),(c>>8)&255,c&255].join(','),.9);
  }
  if(!drawLitScene&&Math.sin(game.time*4)>.2){
   if(true){
    const {x,z,h}=KINMEN_MAIN_TOWER,{metresToMap:k,facade}=KINMEN_TERMINAL_LAYOUT;
    ptHalo(RCBS_LAYOUT.terminalX+x*k,.055+(h+3.3)*k*siteScale,facade+z*k,2.4,'255,70,60',.58);
   }else ptHalo(1302.5,6.8,268,4.2,'255,70,60',.9);
  }
 }
 // Aircraft navigation/strobe/landing lights and touchdown tire smoke.
 for(let i=0;i<game.planes.length;i++){
  const f=game.planes[i];
  if((f.moveAfter&&f.moveAfter>game.time)||Math.hypot(f.position[0]-836,f.position[1]-471)>75000)continue;


  const [wx,wy,wz]=worldPoint(f.position),ca=Math.cos(f.heading),sa=Math.sin(f.heading),cp2=Math.cos(f.pitch||0),sp2=Math.sin(f.pitch||0),cb=Math.cos(f.bank||0),sb=Math.sin(f.bank||0);
  const af=flights[i];if(!af)continue;
  const halfSpan=af.span*.5,halfLen=af.length*.45;
  const pt=(lx,ly,lz)=>{const ry=ly*cb-lz*sb,rz=ly*sb+lz*cb,px=lx*cp2-ry*sp2,py=lx*sp2+ry*cp2;return project([wx+px*ca-rz*sa,wy+py,wz+px*sa+rz*ca])};
  if(!af._beaconPos){
   let best=null;
   for(const poly of af.cleanMesh||[]){
    if(poly.airframePart!=='beacon'&&poly.color!=='#671d24')continue;
    let sx=0,sy=0,sz=0,n=poly.vertices.length;
    for(const v of poly.vertices){sx+=v[0];sy+=v[1];sz+=v[2];}
    if(n&&sy/n>.35&&(!best||sy/n>best[1]))best=[sx/n,sy/n,sz/n];
   }
   af._beaconPos=best||[0,af.model?.startsWith('ATR')?.67:.85,0];
  }
  const glow=(p,r,col,alpha)=>{
   if(p[3]<=.03||p[0]<-20||p[0]>w+20||p[1]<-20||p[1]>h+20)return;
   const inv=1/Math.max(.25,p[3]);
   const pr=Math.max(.6,r*clamp(inv,.12,1));
   const fade=alpha*clamp(inv*1.4,.06,1);
   const g=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],pr);
   g.addColorStop(0,`rgba(${col},${fade})`);g.addColorStop(1,`rgba(${col},0)`);
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(p[0],p[1],pr,0,Math.PI*2);ctx.fill();
  };
  const nightOrFog=game.weather==='night'||game.weather==='fog';
  const rScale=clamp(scale*.032,1.1,4.0)*(nightOrFog?1.25:.75);
  const navAlpha=nightOrFog?.58:.26;
  if(!af._navPos){
   if(af.model.startsWith('A321')){
    af._navPos=af.variant==='winglet'?[-.451,.619,2.582]:[-.474,.617,2.577];
   }else{
    let tip=null;
    for(const poly of af.cleanMesh||[]){
     if(poly.airframePart==='v2Winglet')continue;
     for(const v of poly.vertices){
      if(v[2]>=halfSpan*.90&&(!tip||v[2]>tip[2]+.02||(Math.abs(v[2]-tip[2])<=.02&&v[0]>tip[0])))tip=[v[0],v[1],v[2]];
     }
    }
    af._navPos=tip||[-halfLen*.25,.42,halfSpan];
   }
  }
  const [navX,navY,navZ]=af._navPos;
  if(!(globalThis.RCBSAircraft&&drawLitScene)){
   glow(pt(navX,navY,-navZ),rScale,'255,90,80',navAlpha);
   glow(pt(navX,navY,navZ),rScale,'90,245,150',navAlpha);
   if(!['gate','parked'].includes(f.phase)&&Math.sin(game.time*7+i*2.1)>.62)glow(pt(...af._beaconPos),rScale*1.15,'255,95,70',nightOrFog?.68:.35);
   if(['takeoff','approach','roll','backtrack','taxi'].includes(f.phase)){
    glow(pt(halfLen,.18,0),rScale*1.3,'255,244,205',['approach','takeoff'].includes(f.phase)?(nightOrFog?.80:.42):(nightOrFog?.42:.22));
   }
  }
  if(!(globalThis.RCBSAircraft&&drawLitScene)&&f.phase==='roll'&&f.path[0]&&f.path[0].elapsed<3.2){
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
 // Floating 3D aircraft callsign labels (Option B: frosted glass bubble + DEP/ARR badge, no leader line).
 const hideLabels=camera.viewMode===6;
 const focusSelectedOnly=camera.viewMode===1||camera.viewMode===2||camera.viewMode===5;
 const labelRect=(x,y,rw,rh,r)=>{
  ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+rw,y,x+rw,y+rh,r);ctx.arcTo(x+rw,y+rh,x,y+rh,r);ctx.arcTo(x,y+rh,x,y,r);ctx.arcTo(x,y,x+rw,y,r);ctx.closePath();
 };
 const orderedHits=[...hits].sort((a,b)=>(a.i===game.selected?1:0)-(b.i===game.selected?1:0));
 for(const h0 of orderedHits){
  const sel=h0.i===game.selected;
  if(hideLabels||(focusSelectedOnly&&!sel)){delete h0.lw;continue;}
  const f=game.planes[h0.i];
  const isDep=isDepFlight(f);
  const urgent=typeof isUrgent==='function'&&isUrgent(f);
  const talking=f.busy>game.time;
  const altFt=Math.round(f.position[2]*sceneFeet/100)*100;
  const subText=altFt<=0?'':(altFt+'ft');
  const clearY=Math.max(20,Math.min(44,scale*1.75));
  const lx=h0.x,ly=h0.y-clearY;
  ctx.save();
  if(!sel)ctx.globalAlpha=0.76;
  ctx.font='bold 11.5px Consolas,monospace';
  const idW=ctx.measureText(f.id).width;
  ctx.font='600 10.5px Consolas,monospace';
  const subW=subText?ctx.measureText(subText).width+6:0;
  const capW=28,statusW=(urgent||talking)?22:8;
  const bw=capW+10+idW+subW+statusW,bh=24;
  const bx=clamp(lx-bw/2,6,w-bw-6);
  let by=ly-bh;
  if(by<6){
   const below=h0.y+Math.max(18,Math.min(38,scale*1.45));
   by=below+bh<=h-6?below:6;
  }
  const accent=isDep?'rgba(2,132,199,0.92)':'rgba(217,119,6,0.92)';
  ctx.shadowColor='rgba(0,0,0,0.28)';ctx.shadowBlur=9;ctx.shadowOffsetY=2;
  labelRect(bx,by,bw,bh,7);
  ctx.fillStyle=sel?'rgba(20,38,52,0.78)':'rgba(20,32,44,0.66)';
  ctx.fill();
  ctx.shadowColor='transparent';ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  ctx.lineWidth=sel?1.6:1.1;
  ctx.strokeStyle=accent;
  ctx.stroke();
  labelRect(bx+3,by+3,capW-2,bh-6,4.5);
  ctx.fillStyle=accent;
  ctx.fill();
  ctx.fillStyle=isDep?'#f0f9ff':'#fffbeb';
  ctx.font='bold 9.5px Consolas,monospace';ctx.textAlign='center';
  ctx.fillText(isDep?'DEP':'ARR',bx+3+(capW-2)/2,by+15.2);
  ctx.fillStyle=sel?'#ffffff':'#f5f9fc';
  ctx.font='bold 11.5px Consolas,monospace';ctx.textAlign='left';
  ctx.fillText(f.id,bx+capW+7,by+15.8);
  if(subText){
   ctx.fillStyle='#a8cad8';ctx.font='600 10.5px Consolas,monospace';
   ctx.fillText(subText,bx+capW+7+idW+6,by+15.8);
  }
  if(talking){
   const cx=bx+bw-12,cy=by+bh/2;
   ctx.fillStyle='#7ed8ff';
   ctx.beginPath();ctx.moveTo(cx-4,cy-2);ctx.lineTo(cx-2,cy-2);ctx.lineTo(cx+1,cy-4.5);ctx.lineTo(cx+1,cy+4.5);ctx.lineTo(cx-2,cy+2);ctx.lineTo(cx-4,cy+2);ctx.closePath();ctx.fill();
   ctx.strokeStyle='#7ed8ff';ctx.lineWidth=1.2;
   ctx.beginPath();ctx.arc(cx+1,cy,3,-.7,.7);ctx.stroke();
   ctx.beginPath();ctx.arc(cx+1,cy,5.5,-.65,.65);ctx.stroke();
  }else if(urgent){
   const pulse=.65+.35*Math.sin(performance.now()*.008);
   ctx.fillStyle=`rgba(251,191,36,${pulse})`;
   ctx.beginPath();ctx.arc(bx+bw-12,by+bh/2,5.5,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#11161d';ctx.font='bold 9.5px Consolas,monospace';ctx.textAlign='center';
   ctx.fillText('!',bx+bw-12,by+bh/2+3.2);
  }
  h0.lx=bx;h0.ly=by;h0.lw=bw;h0.lh=bh;
  ctx.restore();
 }
 if(camera.plan){
  ctx.font='bold 12px Consolas,monospace';ctx.textAlign='center';
  for(const [name,u,v] of [['D',D,492],['C',C,492],['B',B,492],['A',A,492],['N',920,444]]){
   const [x,y]=project([siteX(u),.2,siteZ(v)]);
   ctx.fillStyle='#293631';ctx.fillRect(x-8,y-8,16,16);ctx.fillStyle='#f3d48a';ctx.fillText(name,x,y+4);
  }
 }
 for(let m=1;m<=6;m++)get('view-'+m)?.setAttribute('aria-pressed',camera.viewMode===m);
 const mobileView=get('mobile-view');
 if(mobileView){
  mobileView.querySelectorAll('[data-requires-aircraft]').forEach(option=>{option.disabled=!inScene});
  mobileView.value=String(camera.viewMode);
  if(mobileView.selectedIndex<0)mobileView.selectedIndex=0;
 }
}
function select(i){
 if(i<0)return;
 game.selected=i;
 if(game.actions(game.planes[i]).some(([key])=>previewLegsFor(game.planes[i],key)?.length)){
  if(savedViewBeforeHold===null)savedViewBeforeHold=camera.viewMode;
  return setView(6);
 }
 if(camera.viewMode===5)setView(5);
 else if(planeInScene(game.planes[i]))setView(camera.viewMode===2?2:1);else render();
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
  if(pinchDist>4&&d>4&&d!==pinchDist){
   if(isFixedEyeTracking()){camera.viewMode=0;camera.tracking=false;}
   zoom(d/pinchDist,.08);
  }
  pinchDist=d;
  return;
 }
 if(!drag||drag.id!==e.pointerId)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(e.pointerType==='touch'&&drag.distance===0&&Math.hypot(dx,dy)<5)return;
 drag.distance+=Math.hypot(dx,dy);drag.x=e.clientX;drag.y=e.clientY;
 if(drag.distance>3)camAnim=null;
 if(drag.pan){camera.tracking=false;camera.viewMode=0;const du=dx/scale,dv=dy/(scale*Math.sin(camera.pitch));camera.x-=du*Math.cos(camera.yaw)+dv*Math.sin(camera.yaw);camera.z-=-du*Math.sin(camera.yaw)+dv*Math.cos(camera.yaw)}
 else{if(camera.viewMode===1&&(dx||dy))camera.manualOrbit=true;if(isFixedEyeTracking()){camera.viewMode=0;camera.tracking=false;}camera.yaw-=dx*.006;camera.pitch=clamp(camera.pitch+dy*.005,.055,Math.PI/2)}
 cameraDirty=true;
};
const endPointer=e=>{
 pointers.delete(e.pointerId);
 if(pointers.size<2)pinchDist=0;
 if(drag&&drag.id===e.pointerId){
  if(e.type==='pointerup'&&drag.distance<5&&(e.pointerType!=='touch'||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)){
   const r=canvas.getBoundingClientRect(),cx=e.clientX-r.left,cy=e.clientY-r.top;
   const onLabel=p=>p.lw&&cx>=p.lx&&cx<=p.lx+p.lw&&cy>=p.ly&&cy<=p.ly+p.lh;
   const onPlane=p=>Math.abs(p.x-cx)<34&&Math.abs(p.y-10-cy)<22;
   let hit;
   if(e.pointerType==='touch'){
    hit=hits.find(onLabel);
    if(!hit){
     let nearest=Infinity;
     for(const p of hits){
      if(!onPlane(p))continue;
      const distance=Math.hypot(p.x-cx,p.y-10-cy);
      if(distance>=nearest)continue;
      hit=p;
      nearest=distance;
     }
    }
   }else hit=hits.find(p=>onPlane(p)||onLabel(p));
   if(hit)select(hit.i);
  }
  drag=null;
 }
};
canvas.onpointerup=endPointer;
canvas.onpointercancel=endPointer;
canvas.onlostpointercapture=endPointer;
function zoom(k,minZoom=1){
 if(isFixedEyeTracking())return;
 camera.zoom=clamp(camera.zoom*k,camera.plan?.66:minZoom,camera.tracking?36:9);
 cameraDirty=true;
}
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015))},{passive:false});
if(get('plus'))get('plus').onclick=()=>zoom(1.4);if(get('minus'))get('minus').onclick=()=>zoom(1/1.4);
for(let m=1;m<=6;m++)if(get('view-'+m))get('view-'+m).onclick=()=>setView(m);
const mobileViewSelect=get('mobile-view');
if(mobileViewSelect)mobileViewSelect.onchange=()=>setView(Number(mobileViewSelect.value));
window.addEventListener('keydown',e=>{
 if(globalThis.RCBSOrientation?.blocked)return;
 if(e.target.tagName==='SELECT'||e.target.tagName==='INPUT')return;
 if((e.key==='p'||e.key==='P')&&!game.done){game.paused=!game.paused;previous=null;render();return;}
 const m=Number(e.key);if(m>=1&&m<=6)setView(m);
});
const radarCanvas=get('radar-view');
if(radarCanvas)radarCanvas.onpointerup=e=>{const r=radarCanvas.getBoundingClientRect(),hit=radarHits.find(p=>Math.hypot(p.x-(e.clientX-r.left),p.y-(e.clientY-r.top))<22);if(hit)select(hit.i)};
window.addEventListener('resize',()=>{drawRadar();render()});
window.addEventListener('rcbsorientationchange',()=>{previous=null;cameraDirty=true;render()});
let cameraDirty=false;
function ensureFlightEntry(f,i){
 if(!flights[i]&&typeof availableFleet!=='undefined'){
  const selected=typeof FleetVariants!=='undefined'?FleetVariants.normalizeFlight(f):f;
  const base=availableFleet.find(t=>t.model===selected.model&&t.livery===selected.livery)||availableFleet.find(t=>t.model===selected.model)||availableFleet[0];
  if(base)flights[i]={...base,id:selected.id,variant:selected.variant};
 }
 return flights[i];
}
const airframeTemplateCache=new Map();
function airframeTemplateKey(flight){
 return [flight.model||'',flight.livery||'',flight.variant||'',flight.color||''].join('|');
}
function ensureAirframe(flight){
 if(!flight||startupDiagnostics?.disabled('aircraft'))return;
 if(!flight.mesh){
  const key=airframeTemplateKey(flight);
  let tpl=airframeTemplateCache.get(key);
  if(!tpl){
   const phase='airframe:'+flight.id+':'+flight.model;
   startupDiagnostics?.record(phase);
   const built={...flight};
   built.mesh=aircraft(built);
   airframeTemplateCache.set(key,built);
   tpl=built;
   startupDiagnostics?.record(phase,'end');
  }
  for(const k of Object.keys(tpl)){
   if(k==='id'||k==='callsign')continue;
   if(flight[k]===undefined||k==='mesh'||k==='cleanMesh'||k==='stowedExterior'||k==='gears'||k==='rotors'||k==='surfaces'||k==='tailArtwork'||k==='length'||k==='maxFlapAngle'||k==='tailLamp')flight[k]=tpl[k];
  }
 }
}
function warmAirframes(queue){
 if(!queue.length)return;
 const isPhone=/iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent);
 const seen=new Set(airframeTemplateCache.keys());
 const unique=[];
 for(const f of queue){
  if(!f)continue;
  const key=airframeTemplateKey(f);
  if(seen.has(key))continue;
  seen.add(key);
  unique.push(f);
 }
 if(!unique.length)return;
 const prepare=()=>{
  const next=unique.shift();
  if(next)ensureAirframe(next);
  if(!unique.length)return;
  if(!isPhone&&window.requestIdleCallback)window.requestIdleCallback(prepare,{timeout:1500});
  else setTimeout(prepare,isPhone?650:150);
 };
 if(!isPhone&&window.requestIdleCallback)window.requestIdleCallback(prepare,{timeout:1500});
 else setTimeout(prepare,isPhone?650:150);
}
let sceneReady=false;
async function startAirportScene(){
 await globalThis.RCBSOrientation?.waitForLandscape();
 const ldScreen=get('loading-screen'),ldFill=get('ld-fill'),ldStatus=get('ld-status');
 const setProgress=(pct,text)=>{if(ldFill)ldFill.style.width=pct+'%';if(ldStatus&&text)ldStatus.textContent=text;};
 setProgress(62,'初始化管制席與任務航班…');
 startupDiagnostics?.record('console');
 initConsole();
 startupDiagnostics?.record('console','end');
 await startupPause();
 if(startupDiagnostics?.stop('webgl')){startupDiagnostics.stopped('webgl');return;}
 setProgress(70,'建立 WebGL 渲染器與光影系統…');
 startupDiagnostics?.record('renderer');
 airportRenderer=createAirportRenderer(litCanvas);
 if(!airportRenderer)throw new Error('WebGL renderer 無法建立');
 if(litCanvas.style)litCanvas.style.visibility='';drawLitScene=airportRenderer;
 startupDiagnostics?.record('renderer','end');
 await startupPause();
 if(startupDiagnostics?.stop('renderer')){startupDiagnostics.stopped('renderer');return;}
 const pending=[];
 const activeTotal=Math.max(1,flights.filter((_,idx)=>!(game.planes[idx].spawnAt>game.time)).length);
 let builtCount=0;
 for(let index=0;index<flights.length;index++){
  const flight=flights[index];
  if(game.planes[index].spawnAt>game.time)pending.push(flight);
  else{
   ensureAirframe(flight);
   builtCount++;
   setProgress(Math.round(70+(builtCount/activeTotal)*12),'建立航機 3D 模型…');
   await startupPause();
  }
 }
 if(startupDiagnostics?.stop('airframes')){startupDiagnostics.stopped('airframes');return;}
 if(startupDiagnostics?.disabled('draw')){startupDiagnostics.stopped('draw');return;}
 initializing=false;
 setProgress(86,'上傳 3D 網格與編譯著色器…');
 startupDiagnostics?.record('scene-items');
 preparingScene=true;
 render();
 startupDiagnostics?.record('scene-items','end');
 await airportRenderer.prepare?.(preparedItems||[]);
 await startupPause();
 if(startupDiagnostics?.stop('meshes')){startupDiagnostics.stopped('meshes');return;}
 preparingScene=false;
 preparedItems=null;
document.addEventListener('visibilitychange',()=>{previous=null});
setProgress(93,'載入衛星圖資與首幀渲染…');
sceneReady=!ldScreen;
function finishLoading(){
 if(sceneReady)return;
 sceneReady=true;
 startupDiagnostics?.complete();
 if(ldFill)ldFill.style.width='100%';
 if(ldStatus)ldStatus.textContent='載入完成，進入塔台席位…';
 previous=null;
 setTimeout(()=>{
  if(ldScreen)ldScreen.classList.add('done');
  setTimeout(()=>{
   ldScreen?.remove();
   for(const [src,getModel] of [
    ['js/marshaller-model.js?v=rig1',()=>typeof marshallerModel!=='undefined'?marshallerModel:null],
    ['js/tug-model.js?v=rig1',()=>typeof tugModel!=='undefined'?tugModel:null]
   ]){
    if(document.querySelector(`script[src="${src}"]`))continue;
    const s=document.createElement('script');s.async=true;s.src=src;
    s.onload=()=>{const m=getModel();if(m)globalThis.warmGroundCrewModel?.(m);};
    document.body.append(s);
   }
   warmAirframes(pending);
  },380);
 },80);
 try{render()}catch(e){console.error(e)}
}
// Readiness follows the first returned frame and satellite loading, without a fixed timeout.
let interval=1000/30;
let nextFrame=0;
function bootFrame(now){
 requestAnimationFrame(bootFrame);
 if(globalThis.RCBSOrientation?.blocked){previous=null;return;}
 if(!sceneReady){
  const satOk=!drawLitScene||!drawLitScene.isReady||drawLitScene.isReady();
  if(firstFrameSubmitted&&satOk)finishLoading();
  else if(!firstFrameSubmitted&&cameraDirty){cameraDirty=false;render();}
  return;
 }
 const targetInterval=globalThis.RCBSPerf?.interval??1000/30;
 if(interval!==targetInterval){
  interval=targetInterval;
  nextFrame=now;
 }
 if(previous===null){
  previous=now;
  nextFrame=now+interval;
 }
 // Keep the deadline aligned despite rounded rAF timestamps. Skip missed slots.
 const due=now+0.5>=nextFrame;
 if(due){
  if(interval)nextFrame+=interval*(1+Math.floor((now+0.5-nextFrame)/interval));
  if(!game.paused&&!contextLost)game.advance(Math.min((now-previous)/1000,1));
  previous=now;
 }
 if(cameraDirty||due&&(!game.paused||camAnim||drag)){
  cameraDirty=false;
  try{render()}catch(e){console.error(e)}
 }
}
try{render()}catch(e){console.error(e)}
requestAnimationFrame(bootFrame);

}
startAirportScene().catch(error=>{startupDiagnostics?.fail(error);console.error('Scene startup failed',error);const status=get('ld-status');if(status)status.textContent='場景載入失敗：'+error.message;});
