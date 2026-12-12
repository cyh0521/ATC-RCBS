'use strict';
(() => {
 const el=id=>document.getElementById(id);
 const canvas=el('scene'), views=el('views'), query=new URLSearchParams(location.search);
 const names={eva:'長榮航空',uni:'立榮航空',mandarin:'華信航空', 'mandarin-ci':'中華航空（第二組參考塗裝）',fat:'遠東航空'};
 const paintName=f=>f.model==='B737-800'?(f.livery==='mandarin'?'第一組 · 華信航空':'第二組 · 華航參考塗裝'):names[f.livery];
 const presets={'斜前':[.82,.28],'正面':[Math.PI/2,0],'側面':[0,0],'俯視':[0,Math.PI/2],'機腹':[0,-Math.PI/2],'斜下':[1.15,-.3]};
 let selectionVersion=0;
 let aircraft, yaw, pitch, zoom=1, drag=null, extension=1, direction=0, last=null;
 const model=el('model'),paint=el('paint'),focus=el('focus');
 function setView(name){
  if(name)[yaw,pitch]=presets[name];
  for(const button of views.children)button.setAttribute('aria-pressed',String(button.textContent===name));
 }
 function reset(){zoom=1;setView(focus.value==='all'?'斜前':'斜下');}
 for(const name of Object.keys(presets)){
  const button=document.createElement('button');
  button.textContent=name;button.onclick=()=>setView(name);views.append(button);
 }
 async function selectPaint(){
  const f=flights.find(f=>f.model===model.value&&f.livery===paint.value),version=++selectionVersion;
  aircraft=null;el('name').textContent=f.model;el('airline').textContent=names[f.livery];
  el('load-status').textContent='正在載入 '+f.model+'…';canvas.setAttribute('aria-busy','true');
  try{await FleetLoader.ensure(f);if(version!==selectionVersion)return;aircraft=f;el('load-status').textContent='';canvas.setAttribute('aria-busy','false');}
  catch(error){if(version!==selectionVersion)return;el('load-status').textContent=error.message+'；請重新選擇重試。';canvas.setAttribute('aria-busy','false');}
 }
 function selectModel(){
  paint.replaceChildren();
  for(const f of flights.filter(f=>f.model===model.value))paint.add(new Option(paintName(f),f.livery));
  selectPaint();reset();
 }
 for(const name of new Set(flights.map(f=>f.model)))model.add(new Option(name,name));
 const requestedModel=query.get('model');
 if(flights.some(f=>f.model===requestedModel))model.value=requestedModel;
 if(['nose','main'].includes(query.get('focus')))focus.value=query.get('focus');
 model.onchange=selectModel;paint.onchange=selectPaint;focus.onchange=reset;selectModel();
 if([...paint.options].some(o=>o.value===query.get('livery'))){paint.value=query.get('livery');selectPaint();}
 function displayGear(){
  el('gear').value=extension*100;el('percent').value=Math.round(extension*100)+'%';
 }
 el('gear').oninput=()=>{direction=0;extension=Number(el('gear').value)/100;displayGear();};
 el('up').onclick=()=>direction=-1;el('down').onclick=()=>direction=1;
 el('pause').onclick=()=>direction=0;
 el('loop').onchange=()=>{direction=el('loop').checked?(extension===0?1:-1):0;};
 function magnify(factor){zoom=Math.max(.35,Math.min(5,zoom*factor));}
 el('plus').onclick=()=>magnify(1.2);el('minus').onclick=()=>magnify(1/1.2);el('home').onclick=reset;
 function orbit(dx,dy){yaw+=dx;pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,pitch+dy));setView(null);}
 canvas.onpointerdown=e=>{
  if(drag)return;
  canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
 };
 canvas.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  orbit((drag.x-e.clientX)*.006,(e.clientY-drag.y)*.005);drag.x=e.clientX;drag.y=e.clientY;
 };
 canvas.onlostpointercapture=()=>drag=null;
 canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0015));};
 canvas.onkeydown=e=>{
  const turns={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]};
  if(turns[e.key])orbit(...turns[e.key]);
  else if(['+','=','-'].includes(e.key))magnify(e.key==='-'?1/1.2:1.2);
  else return;
  e.preventDefault();
 };
 el('light').onchange=()=>canvas.parentElement.classList.toggle('night',el('light').value==='night');
 const draw=createAirportRenderer(canvas);
 if(!draw){el('error').hidden=false;return;}
 document.addEventListener('visibilitychange',()=>last=null);
 function frame(ms){
  if(!aircraft){requestAnimationFrame(frame);last=null;return;}
  const f=aircraft,dt=last===null?0:(ms-last)/1000;last=ms;
  if(direction){
   extension=Math.max(0,Math.min(1,extension+direction*dt*Number(el('speed').value)/landingGearSpecs[f.model.replace(/ v2$/,'')].seconds));
   if(extension===0||extension===1)direction=el('loop').checked?-direction:0;
   displayGear();
  }
  const nose=focus.value==='nose',all=focus.value==='all',g=f.gears[nose?0:1];
  const centre=all?[0,.55,0]:[nose?g.wheels[0].centre[0]+.07:g.pivot[0],g.pivot[1]*.65,0];
  const span=all?Math.max(f.length,f.span)*1.35:nose?.85:Math.max(1.3,Math.abs(g.wheels[0].centre[2])*3.6);
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const scale=Math.min(w/span,h/(all?span*.82:span*.85))*zoom;
  const phase=el('controls').checked?Math.sin(ms*.0015):0;
  const closedExterior=extension<=.001 && f.stowedExterior;
  draw([{mesh:f.model==='ATR 72-600'?f.cleanMesh:closedExterior || f.cleanMesh,gears:closedExterior&&f.model!=='ATR 72-600' ? [] : f.gears,rotors:f.rotors,surfaces:f.surfaces,x:0,y:20,z:0,gear:extension,
   engineRpm:el('engine').checked?1:0,surfaceAngles:{flap:Math.abs(phase)*.6,elevator:phase*.3,rudder:phase*.35,aileron:phase*.2}}],
   {x:centre[0],y:20+centre[1],z:centre[2],yaw,pitch,perspective:false,depthRange:f.model==='ATR 72-600'?32:undefined,clay:el('material').selectedIndex===1},
   w,h,scale,Math.min(devicePixelRatio,2),ms/1000,el('light').value);
  requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
})();
