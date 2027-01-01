// Graphics settings are independent of mission state. Validate all stored options.
(()=>{
 'use strict';
 const key='rcbs.graphics.v1';
 const names={auto:'自動 Auto',ultra:'極致 Ultra',medium:'平衡 Balanced',lite:'輕量 Lite',mobile:'行動 Mobile',custom:'自訂'};
 const migrate=id=>({high:'medium',low:'lite',performance:'lite'})[id]||id;
 const notes={
   auto:'依裝置與遊戲實測速度選擇畫質，持續負載過高時逐級降低。',
   lite:'適合較舊的內顯。限制 3D 像素數，簡化樹林及光影。',
   mobile:'適合手機。降低像素與植被負擔，保留少量近景草叢。',
   ultra:'完整保留擬真場景的光影、反射、植被與飛機特效。',
   medium:'保留濕地反射與部分環境遮蔽，降低渲染比例。',
   custom:'可分項調整。套用後會記住這組自訂值。'
 };
 const pct=v=>v+'%',reflection=v=>['關閉','低 · 512','中 · 1024','高 · 1536'][v];
 const fields={
   scale:['3D 渲染比例',[50,60,70,75,80,85,90,100,110,125,150],pct],
   shadow:['動態陰影',[0,512,1024,2048,4096],v=>v?v+' px':'關閉'],
   grass:['立體草叢密度',[0,10,25,50,75,100],pct],
   leaves:['樹冠枝葉層數',[0,1,2,3],v=>v?v+' 層':'僅樹冠'],
   clouds:['體積雲',[0,4,8,12,16],v=>v?v+' 次取樣':'平面雲'],
   glass:['航廈即時反射',[0,1,2,3],reflection],
   puddles:['濕地即時反射',[0,1,2,3],reflection],
   ao:['環境遮蔽',[0,4,8,12,16],v=>v?v+' 次取樣':'關閉'],
   contact:['機身接觸陰影',[0,1]],
   aa:['後製抗鋸齒',[0,1]],
   glow:['夜間光暈',[0,1]],
   heat:['引擎熱氣',[0,1]],
   particles:['尾煙、胎煙與濺水',[0,1,2],v=>['關閉','簡化','完整'][v]]
 };
 const keys=Object.keys(fields);
 const profile=(...values)=>Object.freeze(Object.fromEntries(keys.map((k,i)=>[k,values[i]])));
 const presets={
   lite:  profile(70,0,0,0,0,0,0,0,1,0,0,0,1),
   mobile:profile(75,0,10,0,0,0,0,0,1,0,0,0,1),
   ultra:      profile(100,4096,100,3,16,3,3,16,1,1,1,1,2),
   medium:     profile( 85,1024, 50,1, 8,0,1, 8,1,1,1,0,1),
 };
 const valid=v=>keys.every(k=>fields[k][1].includes(v?.[k]));
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(key))||{};}catch{}
 let custom=valid(saved.custom)?saved.custom:null;
 const get=id=>document.getElementById(id);
 const selected=saved.adaptiveVersion===1?migrate(saved.active):'auto';
 const menu=get('scene-mode');
 if(menu){
   menu.options.length=0;
   for(const id of Object.keys(names)){
     if(id==='custom'&&!custom)continue;
     const option=new Option(names[id].split(' ')[0],id);
     option.dataset.quality=id;menu.add(option);
   }
   menu.value=selected;
   if(menu.selectedIndex<0)menu.value='auto';
   return;
 }
 const dialog=get('quality-dialog');
 if(!dialog)return;
 const allowed=id=>id==="auto"||Object.hasOwn(presets,id)||(id==='custom'&&custom);
 const url=new URL(location.href),requested=migrate(url.searchParams.get('quality'));
 let active=allowed(requested)?requested:allowed(selected)?selected:'auto';
 const phone=/iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent);
 const tiers=['lite','mobile','medium','ultra'];
 const ladder=tiers.filter(id=>id!==(phone?'lite':'mobile'));
 let adaptive=active==='auto'||(active===selected&&saved.adaptive===true);
 let detected=ladder.includes(migrate(saved.detected))?migrate(saved.detected):null;
 let retest=false;
 let current,level,ceiling,deviceStart=phone?'mobile':'medium';
 const toggle=get('quality-dynamic');
 function choose(id){
   level=id;
   current=id==='custom'?custom:presets[id];
 }
 function apply(){
   ceiling=active==='auto'?'ultra':active;
   choose(active==='auto'?detected||deviceStart:active);
 }
 apply();
 const preset=get('quality-preset'),open=get('quality-open'),form=get('quality-form');
 const stats=document.createElement('p');
 stats.id='quality-stats';
 get('quality-note').after(stats);
 let start=0,count=0,lastFPS=0,resolution='',limit=4096;
 let warmUntil=0,slow=0,fast=0,lastTarget=0;
 function restart(){
   start=count=slow=fast=0;
   warmUntil=performance.now()+2500;
 }
 function detect(renderer){
   const gl=renderer.getContext();
   const info=gl.getExtension('WEBGL_debug_renderer_info');
   const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'';
   if(!phone&&/Intel.*(Iris|HD Graphics|UHD)|SwiftShader|llvmpipe/i.test(gpu))deviceStart='lite';
   if(!phone&&renderer.capabilities.maxTextureSize<8192)deviceStart='lite';
   if(active==='auto'&&!detected)choose(deviceStart);
   if(active==='auto'&&deviceStart==='ultra'&&/GeForce RTX|Radeon RX/i.test(gpu)){
     try{
       if(localStorage.getItem('rcbs.frameLimit')===null){
         const fps=get('fps-limit');
         fps.value='60';
         fps.dispatchEvent(new Event('change'));
       }
     }catch{}
   }
   restart();
   sync();
 }
 function adjust(fps,seconds){
   if(!adaptive||active==='custom')return;
   const target=Number(get('fps-limit').value)||60;
   if(lastTarget!==target){slow=fast=0;lastTarget=target;}
   slow=fps<target*.87?slow+seconds:0;
   fast=fps>=target*.97?fast+seconds:0;
   const path=active==='auto'?ladder:tiers;
   const index=path.indexOf(level);
   let next=index;
   if(slow>=6&&index>0)next--;
   if(fast>=20&&index<path.indexOf(ceiling))next++;
   if(index!==next){
     const prevShadow=current?.shadow;
     choose(path[next]);
     // Avoid flipping shadowMap on/off mid-game, which triggers a full WebGL shader recompile stall.
     if(typeof prevShadow==='number'&&Boolean(current.shadow)!==Boolean(prevShadow)){
       current=Object.freeze({...current,shadow:prevShadow});
     }
     if(active==='auto')detected=level;
     restart();
     sync();
   }else if(active==='auto'&&!detected&&fast>=3){
     detected=level;
     sync();
   }
 }
 document.addEventListener('visibilitychange',restart);
 function sample(canvas,paused,maxShadow,moving){
   limit=maxShadow;
   resolution=canvas.width+' × '+canvas.height;
   if(paused||document.hidden||moving){restart();return;}
   const now=performance.now();
   if(now<warmUntil)return;
   if(!start){start=now;return;}
   count++;
   if(now-start>=1500){
     lastFPS=Math.round(count*10000/(now-start))/10;
     const seconds=(now-start)/1000;
     start=now;count=0;
     adjust(lastFPS,seconds);
   }
 }
 function sync(){
   open.textContent=active==='auto'?'自動 · '+names[level].split(' ')[0]:names[active];
   try{localStorage.setItem(key,JSON.stringify({active,custom,adaptive,detected,adaptiveVersion:1}));}
   catch{open.textContent+='（本次）';return;}
   if(url.searchParams.has('quality')){
     url.searchParams.delete('quality');
     try{history.replaceState(history.state,'',url.href);}catch{}
   }
 }
 for(const [id,label] of Object.entries(names))preset.add(new Option(label,id));
 const controls={};
 for(const [id,[text,values,label]] of Object.entries(fields)){
   const row=document.createElement('label'),input=document.createElement('select');
   row.textContent=text;input.id='quality-'+id;
   for(const value of [...values].reverse())input.add(new Option(label?label(value):value?'開啟':'關閉',value));
   input.onchange=()=>{preset.value='custom';toggle.checked=false;toggle.disabled=true;get('quality-note').textContent=notes.custom;};
   controls[id]=input;
   row.append(input);get('quality-fields').append(row);
 }
 function display(id,values){
   preset.value=id;
   toggle.checked=id==='auto'||(id===active&&adaptive);
   toggle.disabled=id==='auto'||id==='custom';
   if(id==='custom')toggle.checked=false;
   get('quality-note').textContent=notes[id];
   for(const k of keys)controls[k].value=String(values[k]);
 }
 preset.onchange=()=>display(preset.value,preset.value==='auto'?presets[detected||deviceStart]:preset.value==='custom'?custom||current:presets[preset.value]);
 open.onclick=()=>{
   retest=false;
   display(active,active==="auto"||active==="custom"?current:presets[active]);
   const lines=['目前 '+names[level]];
   if(resolution)lines.push('目前渲染 '+resolution);
   if(lastFPS)lines.push('最近遊玩 '+lastFPS+' FPS');
   if(limit<4096)lines.push(limit?'此裝置陰影上限 '+limit+' px':'此裝置停用動態陰影');
   stats.textContent=lines.join('　·　');
   controls.shadow.disabled=limit===0;
   dialog.showModal();dialog.querySelector('.quality-body').scrollTop=0;
 };
 get('quality-default').onclick=()=>{
   retest=true;
   display('auto',presets[deviceStart]);
   get('quality-note').textContent='套用後將重新偵測，開始遊玩後依實際幀率調整。';
 };
 get('quality-cancel').onclick=()=>dialog.close();
 dialog.addEventListener('keydown',e=>e.stopPropagation());
 form.onsubmit=e=>{
   e.preventDefault();
   const draft=Object.fromEntries(keys.map(k=>[k,Number(controls[k].value)]));
   if(!valid(draft))return;
   active=preset.value;
   if(retest&&active==="auto")detected=null;
   if(active==='custom')custom=draft;
   adaptive=active==='auto'||(active!=='custom'&&toggle.checked);
   apply();
   restart();
   lastFPS=0;sync();dialog.close();render();
 };
 function recover(){
   active=phone?'mobile':'lite';
   adaptive=false;
   apply();
   restart();
   sync();
 }
 globalThis.RCBSQuality={sample,detect,recover,get level(){return level;},
   get pixelLimit(){return level==='mobile'?750000:level==='lite'?921600:Infinity;},
   get compact(){return ['lite','mobile'].includes(level);},
   get current(){return current;}};
 sync();
})();
