'use strict';
(() => {
 const el=id=>document.getElementById(id);
 const canvas=el('scene'), views=el('views'), query=new URLSearchParams(location.search);
 const names={transasia:'復興航空',eva:'長榮航空',uni:'立榮航空',mandarin:'華信航空', 'mandarin-ci':'華信航空（華航塗裝）',fat:'遠東航空',uland:'瑞聯航空'};
 const paintName=f=>f.livery==='white'?'全白基礎版':f.model==='B737-800'?(f.livery==='mandarin'?'華信航空 · 標準塗裝':'華信航空 · 華航塗裝'):(FleetPaints.get(f.model,f.livery)?.airline||names[f.livery]);
 const modelName=name=>name;
 const presets={'斜前':[.82,.28],'正面':[Math.PI/2,0],'側面':[0,0],'俯視':[0,Math.PI/2],'機腹':[0,-Math.PI/2],'斜下':[1.15,-.3]};
 let selectionVersion=0, draw=null;
 let aircraft, yaw, pitch, zoom=1, drag=null, extension=1, direction=0, last=null;
 const model=el('model'),paint=el('paint'),focus=el('focus'),operator=el('operator'),variant=el('variant');
 const compareNames=(a,b)=>a.localeCompare(b,'zh-Hant',{numeric:true});
 const paintLabel=f=>(FleetPaints.get(f.model,f.livery)?.name||'全白基礎版').replace(/\s*[（(]?B-\d+[）)]?/gi,'').trim();
 function sortOptions(select){const options=[...select.options].sort((a,b)=>compareNames(a.text,b.text));select.replaceChildren(...options);}
 const variantFlights=new WeakMap();
 function selectedVariant(f){let cache=variantFlights.get(f);if(!cache){cache=new Map();variantFlights.set(f,cache);}if(!cache.has(variant.value))cache.set(variant.value,{...f,variant:variant.value});return cache.get(variant.value);}
 function setView(name){
  if(name)[yaw,pitch]=presets[name];
  for(const button of views.children)button.setAttribute('aria-pressed',String(button.textContent===name));
 }
 function reset(){zoom=1;if(focus.value==='exhaust'){yaw=-.48;pitch=.12;setView(null);return;}setView(focus.value==='all'?'斜前':'斜下');}
 for(const name of Object.keys(presets)){
  const button=document.createElement('button');
  button.textContent=name;button.onclick=()=>setView(name);views.append(button);
 }
 async function selectPaint(){
  const base=flights.find(f=>f.model===model.value&&f.livery===(paint.value==='clay'?paint.options[0].value:paint.value)),version=++selectionVersion;
  const f=base&&selectedVariant(base);
  if(!f)return;
  el('empty-state').hidden=true;
  if(!draw){draw=createAirportRenderer(canvas);if(!draw){el('error').hidden=false;return;}}
  aircraft=null;el('name').textContent=modelName(f.model,f.variant);el('airline').textContent=paint.value==='clay'?'素模':f.livery==='white'?'全白基礎版':names[f.livery];
  el('load-status').textContent='正在載入 '+modelName(f.model,f.variant)+'…';canvas.setAttribute('aria-busy','true');
  try{await FleetLoader.ensure(f);if(version!==selectionVersion)return;if(f.tailArtwork)base.tailArtwork=f.tailArtwork;aircraft=f;el('load-status').textContent='';canvas.setAttribute('aria-busy','false');}
  catch(error){if(version!==selectionVersion)return;el('load-status').textContent=error.message+'；請重新選擇重試。';canvas.setAttribute('aria-busy','false');}
 }
 let reverse=0;
 el('reverse').onchange=()=>{
  if(el('reverse').checked){
   el('engine').checked=true;el('heat').checked=true;
   el('thrust').value='13.4';
  }
 };
 function selectModel(){
  el('reverse-focus').hidden=model.value!=='MD-82';
  if(model.value!=='MD-82'&&focus.value==='exhaust')focus.value='all';
  reverse=0;el('reverse').checked=false;
  el('reverse-row').style.display=model.value==='MD-82'?'flex':'none';
  el('reverse-row').hidden=model.value!=='MD-82';
  operator.replaceChildren();
  operator.disabled=paint.disabled=variant.disabled=!model.value;
  variant.replaceChildren();
  const versions=FleetLoader.variants(model.value);
  for(const v of [...versions].sort((a,b)=>compareNames(a.name,b.name)))variant.add(new Option(v.name,v.id));
  if(versions.some(v=>v.id===query.get('variant')))variant.value=query.get('variant');
  if(!model.value){paint.replaceChildren();return;}
  const variants=flights.filter(f=>f.model===model.value);
  for(const airline of FleetPaints.airlines(model.value)){
   if(variants.some(f=>FleetPaints.get(f.model,f.livery)?.airlineId===airline.id))
    operator.add(new Option(airline.name,airline.id));
  }
  if(variants.some(f=>f.livery==='white'))operator.add(new Option('全白基礎版','white'));
  sortOptions(operator);
  selectOperator();
 }
 function selectOperator(){
  paint.replaceChildren();
  for(const f of flights.filter(f=>f.model===model.value&&(f.livery==='white'?operator.value==='white':FleetPaints.get(f.model,f.livery)?.airlineId===operator.value)))paint.add(new Option(paintLabel(f),f.livery));
  sortOptions(paint);
  if(paint.options.length){paint.add(new Option('素模','clay'));selectPaint();reset();}
 }
 window.addEventListener('fleet-paints-changed',()=>{
 for(const [m,ps] of Object.entries(FleetPaints.models))for(const p of ps)if(p.baseLivery&&!flights.some(f=>f.model===m&&f.livery===p.id)){
 const base=flights.find(f=>f.model===m&&f.livery===p.baseLivery);if(base)flights.push({...base,livery:p.id,mesh:undefined,cleanMesh:undefined});
 }
 selectModel();
});
 operator.onchange=selectOperator;variant.onchange=()=>{selectPaint();reset();};
 const placeholder=new Option('請選擇機型','',true,true);placeholder.disabled=true;model.add(placeholder);
 for(const name of [...new Set(flights.map(f=>f.model))].sort(compareNames))model.add(new Option(name,name));
 const requestedModel=FleetVariants.normalizeModel(query.get('model'));
 if(flights.some(f=>f.model===requestedModel))model.value=requestedModel;
 if(['nose','main'].includes(query.get('focus')))focus.value=query.get('focus');
 model.onchange=selectModel;paint.onchange=selectPaint;focus.onchange=reset;selectModel();
 if(model.value&&query.get('livery')){const p=FleetPaints.get(model.value,query.get('livery'));operator.value=p?.airlineId||(query.get('livery')==='white'?'white':operator.value);selectOperator();}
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
 reset();
 document.addEventListener('visibilitychange',()=>last=null);
 function frame(ms){
  if(!aircraft){requestAnimationFrame(frame);last=null;return;}
  const f=aircraft,dt=last===null?0:(ms-last)/1000;last=ms;
  if(direction){
   extension=Math.max(0,Math.min(1,extension+direction*dt*Number(el('speed').value)/landingGearSpecs[f.model.replace(/ v2$/,'')].seconds));
   if(extension===0||extension===1)direction=el('loop').checked?-direction:0;
   displayGear();
  }
  if(!el('engine').checked||extension<.98)el('reverse').checked=false;
  el('reverse').disabled=extension<.98;
  reverse=Math.max(0,Math.min(1,reverse+(el('reverse').checked?1:-1)*Math.min(dt,.25)*Number(el('speed').value)/1.55));
  const nose=focus.value==='nose',all=focus.value==='all',g=f.gears[nose?0:1];
  const centre=focus.value==='exhaust'?[-2,.47,.383]:all?[0,.55,0]:[nose?g.wheels[0].centre[0]+.07:g.pivot[0],g.pivot[1]*.65,0];
  const span=focus.value==='exhaust'?.72:all?Math.max(f.length,f.span)*1.35:nose?.85:Math.max(1.3,Math.abs(g.wheels[0].centre[2])*3.6);
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const scale=Math.min(w/span,h/(all?span*.82:span*.85))*zoom;
  const phase=el('controls').checked?Math.sin(ms*.0015):0;
  const closedExterior=extension<=.001 && f.stowedExterior;
  draw([{airframe:f,mesh:f.model==='ATR 72-600'?f.cleanMesh:closedExterior || f.cleanMesh,gears:closedExterior&&f.model!=='ATR 72-600' ? [] : f.gears,rotors:f.rotors,surfaces:f.surfaces,x:0,y:20,z:0,gear:extension,
   reverse,engineRpm:el('engine').checked?Number(el('thrust').value):0,
   previewNose:el('nose-light').value,previewHeat:el('engine').checked&&el('heat').checked,previewLights:el('warning-lights').checked,surfaceAngles:{flap:Math.abs(phase)*(f.maxFlapAngle??.6),elevator:phase*.3,rudder:phase*.35,aileron:phase*.2}}],
   {x:centre[0],y:20+centre[1],z:centre[2],yaw,pitch,perspective:false,depthRange:f.model==='ATR 72-600'?32:undefined,clay:paint.value==='clay'},
   w,h,scale,Math.min(devicePixelRatio,2),ms/1000,el('light').value);
  requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
})();



