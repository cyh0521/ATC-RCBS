const simClock=t=>Math.floor(t/60).toString().padStart(2,'0')+':'+Math.floor(t%60).toString().padStart(2,'0');
const wallClock=t=>{const m=Math.floor(kinmenMinutes(t,game.weather));return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');};
const uiCache=new Map(),radarTagOffset=new Map();
let soundOn=true,atcLang='zh',audioCtx=null,lastEventCount=0,lastMarqueeIdx=0,lastScoreCount=0,lastAlertMsg='',resultShown=false,previewRoute=null,savedViewBeforeHold=null,wasPausedBeforeTools=false;
const marqueeQueue={TWR:[],GND:[],APP:[]},marqueePlaying={TWR:false,GND:false,APP:false},marqueeHideTimer={TWR:null,GND:null,APP:null};
let atisBarTimer=null,pendingPortraitTaxi=null,portraitActionsFlight=null,windDialAngle=null,windArrowAngle=null;
let commandFeedback=null,commandFeedbackTimer=null;
let portraitStripRevealKey=null,lastRadarAutoSelected=null,syncSmallModeUi=()=>{};
function syncPortraitRadarToFlight(p){
 if(!mobileGlassHud()||!get('radar-panel')?.classList.contains('mobile-open')||!p)return;
 const airborne=['arrival','holding','approach','missed','air'].includes(p.phase)||(p.phase==='departed'&&p.path?.length);
 const nextMode=airborne?'tma':'smr';
 if(radarMode!==nextMode){
  radarMode=nextMode;
  document.querySelectorAll('button[data-portrait-radar]').forEach(btn=>btn.setAttribute('aria-expanded',String(btn.dataset.portraitRadar===radarMode)));
  document.querySelectorAll('button[data-radar]').forEach(btn=>btn.setAttribute('aria-expanded',String(btn.dataset.radar===radarMode)));
  syncSmallModeUi();
  drawRadar(true);
 }
}
const persistentMessages={TWR:'',GND:'',APP:''};
const portraitMessageTiming={TWR:null,GND:null,APP:null};
const portraitRadioVisibleUntil={TWR:0,GND:0,APP:0};
const portraitRadioTimers={TWR:null,GND:null,APP:null};
const portraitRadioFadeTimers={TWR:null,GND:null,APP:null};
const portraitAnimations=new WeakMap();
const requiredFlightActions=new Set([
 'clearance','push06','push24','menuPush06','menuPush24','push06W','push06E','push24E','push24W','taxiA','taxiB','taxiC','taxiD',
 'lineup','lineupInt','takeoff','offer','assume','resumeGround',
 'ils','ils24','vis06','vis24','land','landA','landB','landC','landD',
 'stand1','stand2','stand3','stand4','stand5','stand6','release'
]);
const portraitSceneLayout=matchMedia('(orientation: portrait) and (pointer: coarse) and (max-width: 600px)');
const mobileSceneLayout=matchMedia('(orientation: landscape) and (pointer: coarse) and (max-height: 600px)');
const mobileGlassHud=()=>portraitSceneLayout.matches||mobileSceneLayout.matches;
function scrollPortraitMessage(el,text,timing){
 const width=el.parentElement.clientWidth;
 const signature=text+'|'+width+'|'+(timing?.id??'');
 if(el.dataset.portraitMarquee!==signature||el.textContent!==text){
  el.getAnimations().forEach(animation=>animation.cancel());
  portraitAnimations.delete(el);
  el.textContent=text;
  el.dataset.portraitMarquee=signature;
  if(text==='—')return;
  const endX=Math.min(0,width-el.scrollWidth);
  const duration=Math.max(1,(timing?.dur??radioDur(text))*1000);
  const animation=el.animate([
   {transform:'translateX('+width+'px)'},
   {transform:'translateX('+endX+'px)'}
  ],{duration,iterations:1,easing:'linear',fill:'forwards'});
  animation.pause();
  portraitAnimations.set(el,{animation,duration,start:timing?.start??game.time});
 }
 const state=portraitAnimations.get(el);
 if(state)state.animation.currentTime=Math.min(state.duration,Math.max(0,(game.time-state.start)*1000));
}
function restorePortraitMessages(){
 const glassHud=mobileGlassHud();
 for(const ch of ['TWR','GND','APP']){const label=get('ch-msg-'+ch)?.closest('.ch-row')?.querySelector('.ch');const title=glassHud?({TWR:'塔臺',GND:'地面',APP:'近場'}[ch]):ch;if(label&&label.textContent!==title)label.textContent=title;}
 if(!glassHud){
  document.querySelectorAll('[data-portrait-marquee]').forEach(el=>{
   el.getAnimations().forEach(animation=>animation.cancel());
   delete el.dataset.portraitMarquee;
   portraitAnimations.delete(el);
  });
  for(const ch of ['TWR','GND','APP']){
   get('ch-msg-'+ch)?.closest('.ch-row')?.classList.remove('portrait-live','portrait-fading');
  }
  return;
 }
 const now=performance.now();
 for(const ch of Object.keys(persistentMessages)){
  const el=get('ch-msg-'+ch);
  const row=el?.closest('.ch-row');
  if(!el||!row)continue;
  const text=persistentMessages[ch]||'';
  const live=!!text&&(now<portraitRadioVisibleUntil[ch]||row.classList.contains('portrait-fading'));
  row.classList.toggle('portrait-live',live);
  row.classList.toggle('active',live);
  if(live)scrollPortraitMessage(el,text,portraitMessageTiming[ch]);
 }
}

function revealSelectedPortraitFlight(){
 if(!portraitSceneLayout.matches){portraitStripRevealKey=null;return;}
 const strip=get('strip-'+game.selected),list=strip?.parentElement;
 if(!strip||!list||!list.clientWidth||!strip.getBoundingClientRect().width)return;
 const key=game.selected+'|'+list.id+'|'+list.clientWidth;
 if(portraitStripRevealKey===key)return;
 portraitStripRevealKey=key;
 const bounds=list.getBoundingClientRect(),flight=strip.getBoundingClientRect();
 const delta=flight.left<bounds.left?flight.left-bounds.left:flight.right>bounds.right?flight.right-bounds.right:0;
 if(delta)list.scrollTo({left:list.scrollLeft+delta,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}

function showAtisBar(text,durSec){
 const bar=get('atis-bar'),el=get('atis-bar-msg');
 if(!bar||!el||!text)return;
 clearTimeout(atisBarTimer);atisBarTimer=null;
 bar.classList.add('show');
 el.textContent=text;
 el.getAnimations?.().forEach(a=>a.cancel());
 if(mobileGlassHud()){
  atisBarTimer=setTimeout(()=>{
   bar.classList.remove('show');
   el.textContent='';
   atisBarTimer=null;
  },10000);
  return;
 }
 const trackW=el.parentElement?.clientWidth||320,textW=el.scrollWidth;
 const endX=Math.min(0,trackW-textW);
 const targetMs=durSec?(durSec*1000)/Math.max(1,game.rate):Math.max(2200,(trackW-endX)*12);
 const dur=Math.min(6000,Math.max(1800,targetMs));
 const finish=()=>{
  atisBarTimer=setTimeout(()=>{bar.classList.remove('show');el.textContent='';atisBarTimer=null;},5000);
 };
 const anim=el.animate?.([{transform:`translateX(${trackW}px)`},{transform:`translateX(${endX}px)`}],{duration:dur,easing:'linear',fill:'forwards'});
 if(anim)anim.onfinish=finish;
 else finish();
}
function playNextMarquee(ch){
 if(mobileGlassHud()){
  marqueeQueue[ch].length=0;marqueePlaying[ch]=false;
  restorePortraitMessages();return;
 }
 if(marqueePlaying[ch]||!marqueeQueue[ch].length)return;
 const el=get('ch-msg-'+ch);
 if(!el){marqueeQueue[ch].length=0;return}
 clearTimeout(marqueeHideTimer[ch]);marqueeHideTimer[ch]=null;
 el.closest('.ch-row')?.classList.add('active');
 const item=marqueeQueue[ch].shift();
 const text=typeof item==='string'?item:item.text;
 marqueePlaying[ch]=true;
 el.textContent=text;
 el.getAnimations?.().forEach(a=>a.cancel());
 const trackW=el.parentElement?.clientWidth||260,textW=el.scrollWidth;
 const endX=Math.min(0,trackW-textW);
 const targetMs=typeof item==='object'&&item.dur?(item.dur*1000)/Math.max(1,game.rate):Math.max(1800,(trackW-endX)*12);
 const dur=Math.min(5600,Math.max(1400,targetMs));
 const finish=()=>{
  marqueePlaying[ch]=false;
  globalThis.AirportAudio?.playSquelchTail();
  if(marqueeQueue[ch].length){playNextMarquee(ch);return}
  marqueeHideTimer[ch]=setTimeout(()=>{
   if(!mobileGlassHud()){el.closest('.ch-row')?.classList.remove('active');el.textContent='';}
   marqueeHideTimer[ch]=null;
  },5000);
 };
 const anim=el.animate?.([{transform:`translateX(${trackW}px)`},{transform:`translateX(${endX}px)`}],{duration:dur,easing:'linear',fill:'forwards'});
 if(anim)anim.onfinish=finish;
 else finish();
}
function placeRadarTag(rCtx,x,y,w,h,vx,vy,id,symbols=[],placed=[],tagMem=radarTagOffset,extraH=0){
 rCtx.font='bold 11px Consolas,monospace';
 const tw=rCtx.measureText(id).width+4;
 const boxOf=(bx,by)=>[bx-2,by-10,bx+tw+2,by+3+extraH];
 const hitsRect=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
 const candidates=[];
 const rings=[
  [10,-8],[-(10+tw),-8],[10,12],[-(10+tw),12],
  [-tw/2,-13],[-tw/2,16],[12,2],[-(12+tw),2],
  [18,-12],[-(18+tw),-12],[18,16],[-(18+tw),16]
 ];
 const prev=tagMem.get(id);
 for(let idx=0;idx<rings.length;idx++){
  const [dx,dy]=rings[idx];
  candidates.push({bx:x+dx,by:y+dy,idx});
 }
 const score=({bx,by,idx})=>{
  if(bx<4||bx+tw>w-4||by-11<4||by+3+extraH>h-14)return 1e9;
  const r=boxOf(bx,by);
  let pen=0;
  for(const s of symbols){
   if(hitsRect(r,[s.x-10,s.y-10,s.x+10,s.y+10]))pen+=1e6;
   if(s.vx||s.vy){
    const mx=s.x+s.vx*12,my=s.y-s.vy*12;
    if(hitsRect(r,[mx-6,my-6,mx+6,my+6]))pen+=3e5;
   }
  }
  for(const p of placed){
   if(hitsRect(r,p))pen+=1e4;
  }
  const cx=bx+tw/2,cy=by+extraH/2-3;
  const distSym=Math.hypot(cx-x,cy-y);
  const dotVec=vx||vy?(cx-x)*vx+(cy-y)*vy:0;
  const sticky=prev===idx?-24:0;
  return pen+Math.max(0,dotVec)*1.2+distSym+sticky;
 };
 candidates.sort((a,b)=>score(a)-score(b));
 const best=candidates[0];
 tagMem.set(id,best.idx);
 const fx=clamp(best.bx,4,Math.max(4,w-tw-4)),fy=clamp(best.by,13,Math.max(13,h-15-extraH));
 placed.push(boxOf(fx,fy));
 return [fx,fy,tw];
}
function previewLegsFor(f,key){
 if(!f||f.position[2]*sceneFeet>=50)return null;
 if(key.startsWith('taxi')||key.startsWith('stand')||key==='lineup'||key==='lineupInt')return game.actionLegs(f,key);
 return null;
}
function ping(freq,dur=.07,vol=.04){
 if(!soundOn)return;
 try{
  audioCtx=globalThis.AirportAudio?.getContext?.()||audioCtx||new (window.AudioContext||window.webkitAudioContext)();
  if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});
  const o=audioCtx.createOscillator(),g=audioCtx.createGain();
  o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(vol,audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+dur);
  o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+dur);
 }catch{}
}
function playStripSlideSound(kind='in'){
 if(!soundOn)return;
 try{
  audioCtx=globalThis.AirportAudio?.getContext?.()||audioCtx||new (window.AudioContext||window.webkitAudioContext)();
  if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});
  const t=audioCtx.currentTime;
  const dur=kind==='shift'?.26:.32;
  const bufSize=Math.max(1,Math.floor(audioCtx.sampleRate*dur));
  const buf=audioCtx.createBuffer(1,bufSize,audioCtx.sampleRate);
  const data=buf.getChannelData(0);
  for(let i=0;i<bufSize;i++)data[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/bufSize);
  const noise=audioCtx.createBufferSource();noise.buffer=buf;
  const flt=audioCtx.createBiquadFilter();flt.type='bandpass';flt.Q.value=1.8;
  const ng=audioCtx.createGain();
  if(kind==='in'){flt.frequency.setValueAtTime(650,t);flt.frequency.exponentialRampToValueAtTime(1250,t+dur);}
  else if(kind==='out'){flt.frequency.setValueAtTime(1100,t);flt.frequency.exponentialRampToValueAtTime(480,t+dur);}
  else{flt.frequency.setValueAtTime(420,t);flt.frequency.exponentialRampToValueAtTime(620,t+dur);}
  ng.gain.setValueAtTime(.0001,t);ng.gain.linearRampToValueAtTime(kind==='shift'?.028:.035,t+.05);ng.gain.exponentialRampToValueAtTime(.0001,t+dur);
  noise.connect(flt);flt.connect(ng);ng.connect(audioCtx.destination);
  noise.start(t);noise.stop(t+dur);
  const o=audioCtx.createOscillator(),og=audioCtx.createGain();
  o.type='triangle';
  if(kind==='in'){o.frequency.setValueAtTime(440,t);o.frequency.exponentialRampToValueAtTime(660,t+.14);}
  else if(kind==='out'){o.frequency.setValueAtTime(520,t);o.frequency.exponentialRampToValueAtTime(310,t+.16);}
  else{o.frequency.setValueAtTime(180,t);o.frequency.exponentialRampToValueAtTime(240,t+.12);}
  og.gain.setValueAtTime(.0001,t);og.gain.linearRampToValueAtTime(.022,t+.02);og.gain.exponentialRampToValueAtTime(.0001,t+.18);
  o.connect(og);og.connect(audioCtx.destination);o.start(t);o.stop(t+.19);
 }catch{}
}
function changed(key,value){if(uiCache.get(key)===value)return false;uiCache.set(key,value);return true}
function switchSeat(seat){
 game.seat=seat;
 const needs=game.planes.findIndex(f=>destinationFor(f)===seat);
 if(needs>=0&&destinationFor(game.planes[game.selected])!==seat)game.selected=needs;
 render();
}
function destinationFor(f){
 return f.handoff?.to??f.owner;
}
function nextInstruction(f){
 if(game.done)return '關卡完成 · 全數航班已完成離到場與返程交接。';
 if(game.paused)return '模擬已暫停，可切席查看。';
 const h=f.handoff;
 if(h){
  const station=seats[h.to];
  if(h.stage==='tuning')return '機組正在轉至'+station.label+' '+station.freq+'，可切至該席等候報到。';
  return '機組已在 '+station.freq+' 呼叫，請由'+station.label+'接收報到。';
 }
 if(f.busy>game.time)return '無線電覆誦中…';
 if(game.seat!==f.owner)return '此機由 '+seats[f.owner].label+' 管制，可切席處理。';
 const landing=game.planes.find(p=>p.phase==='approach'&&p.land);
 if(f.phase==='hold'&&game.seat==='TWR'&&landing)return landing.id+' 已獲落地許可。等待其脫離，再給 '+f.id+' 回滑許可。';
 if(f.phase==='approach'&&game.seat==='TWR'&&game.runway)return '跑道由 '+game.runway+' 占用。等待釋放，或指示重飛。';
 if(f.phase==='hold'&&game.seat==='TWR'&&game.actions(f).length)return '回滑、迴轉與起飛至少占用跑道 75 模擬秒。請對照進場時間再決定。';
 if(game.actions(f).length)return '選擇指令；如要等待，可先處理另一班。';
 return {pushback:'正在後推至 N 滑行道，完成後請求滑行。',taxi:'滑行許可止於 '+(f.holdName||'D')+' 外；抵達後才可協調移交。',approach:f.land?'已核發落地許可。':'進場中，通過 '+(f.rwy==='24'?'INDOK':'SKIRT')+' 後開放移交塔臺。',backtrack:'正在滑行至 '+(f.rwy||'06')+' 跑道頭，迴轉對正後待命起飛。',turn:'正在對正 '+(f.rwy||'06')+' 跑道頭，對正後請核發起飛許可。',takeoff:'離地後請移交高雄近場。',roll:'落地滑跑，預計由 '+f.exitName+' 脫離。',exit:'機尾通過等待位置後才釋放跑道。',parking:'依指定路線滑回機位。',missed:'近場重新排序中。',departed:'離場任務完成。',parked:'抵達任務完成。'}[f.phase]||'依最後許可執行。';
}
function restartSession(){
 portraitActionsFlight=null;
 pendingPortraitTaxi=null;previewRoute=null;
 portraitStripRevealKey=null;lastRadarAutoSelected=null;
 commandFeedback=null;clearTimeout(commandFeedbackTimer);commandFeedbackTimer=null;
 for(const ch of Object.keys(persistentMessages)){
  persistentMessages[ch]='';
  portraitMessageTiming[ch]=null;
  portraitRadioVisibleUntil[ch]=0;
  clearTimeout(portraitRadioTimers[ch]);portraitRadioTimers[ch]=null;
  clearTimeout(portraitRadioFadeTimers[ch]);portraitRadioFadeTimers[ch]=null;
  const el=get('ch-msg-'+ch);
  el?.closest('.ch-row')?.classList.remove('portrait-live','portrait-fading');
  if(el){el.textContent='—';delete el.dataset.portraitMarquee;el.getAnimations().forEach(a=>a.cancel());}
 }
 get('radar-panel')?.classList.remove('mobile-open');
 document.querySelectorAll('button[data-portrait-radar],button[data-radar]').forEach(b=>b.setAttribute('aria-expanded','false'));
 get('actions')?.classList.remove('taxi-confirm-page','taxi-options');
 if(get('roster-dep'))get('roster-dep').scrollLeft=0;
 if(get('roster-arr'))get('roster-arr').scrollLeft=0;
 if(get('rate'))get('rate').value='1';
 if(get('desktop-rate')){get('desktop-rate').textContent='1x';get('desktop-rate').classList.remove('active');}
 if(get('mobile-rate')){get('mobile-rate').classList.remove('active');const sp=get('mobile-rate').querySelector('span');if(sp)sp.textContent='1x';}
 if(get('mobile-view'))get('mobile-view').value='6';
 get('pause')?.classList.remove('paused');
 globalThis.AirportAudio?.reset();
 if(game?.freeMode){location.reload();return;}
 game=new AirportSession();
 game.setLang(atcLang);
 if(game.events[0]?.who==='ATIS')game.events[0].text=game.lastAtisText;
 game.rate=1;
 if(!game.mission)game.setWeather(get('weather')?.value||'morning');
 Object.assign(camera,viewPose(6));camAnim=null;lastPlanPortrait=null;camera.manualOrbit=false;savedViewBeforeHold=null;previous=null;uiCache.clear();radarTagOffset.clear();
 lastEventCount=game.events.length;lastMarqueeIdx=0;lastScoreCount=0;lastAlertMsg='';resultShown=false;
 get('result-modal')?.classList.remove('show');
 get('tools-modal')?.classList.remove('show');
 get('radar-modal')?.classList.remove('show');
 get('alert-banner')?.classList.remove('show');
 if(get('score-toast'))get('score-toast').replaceChildren();
 game.planes.forEach((_,i)=>{const b=get('strip-'+i);if(b){b.classList.remove('retiring');b.dataset.retired='';b.dataset.shown='';b.style.display=''}});
 clearTimeout(atisBarTimer);atisBarTimer=null;get('atis-bar')?.classList.remove('show');if(get('atis-bar-msg'))get('atis-bar-msg').textContent='';
 for(const ch of ['TWR','GND','APP']){clearTimeout(marqueeHideTimer[ch]);marqueeHideTimer[ch]=null;marqueeQueue[ch].length=0;marqueePlaying[ch]=false;const el=get('ch-msg-'+ch);if(el){el.closest('.ch-row')?.classList.remove('active');el.getAnimations?.().forEach(a=>a.cancel());el.style.transform='';el.textContent=''}}
 render();
}
function isDepFlight(p){
 return !p.diverted&&['gate','cleared','pushback','ready','taxi','hold','backtrack','turn','lined','takeoff','air','departed'].includes(p.phase);
}
let lastLandscapeScrollKey='';
function positionStripActions(){
 const actions=get('actions'),strip=get('strip-'+game.selected),dockEl=get('strip-dock');
 if(!actions)return;
 if(mobileSceneLayout.matches){
  actions.classList.remove('outside-roster');
  actions.style.left='';actions.style.top='';actions.style.maxHeight='';actions.style.overflowY='';
  if(strip&&strip.style.display!=='none'){
   if(actions.previousElementSibling!==strip)strip.after(actions);
   const scrollKey=game.selected+'|'+actions.children.length;
   if(actions.children.length&&lastLandscapeScrollKey!==scrollKey){
    lastLandscapeScrollKey=scrollKey;
    actions.scrollIntoView({block:'nearest',behavior:'smooth'});
   }
  }else if(dockEl&&actions.parentElement!==dockEl){
   dockEl.append(actions);
  }
  return;
 }
 lastLandscapeScrollKey='';
 if(dockEl&&actions.parentElement!==dockEl)dockEl.append(actions);
 if(portraitSceneLayout.matches){actions.classList.remove('outside-roster');return;}
 if(!strip||strip.style.display==='none')return;
 const rosters=get('strip-rosters');
 const stripRect=strip.getBoundingClientRect();
 const dock=actions.parentElement.getBoundingClientRect();
 const hud=document.querySelector('.hud-layer').getBoundingClientRect();
 if(rosters&&rosters.scrollHeight>rosters.clientHeight+1){
  const rr=rosters.getBoundingClientRect();
  if(stripRect.bottom<=rr.top+4||stripRect.top>=rr.bottom-4){
   actions.classList.add('outside-roster');
   return;
  }
 }
 actions.classList.remove('outside-roster');
 const available=Math.max(1,hud.bottom-hud.top);
 // Measure the buttons, excluding the floating connector and current scroll position.
 let contentTop=Infinity,contentBottom=-Infinity;
 for(const button of actions.children){
  const rect=button.getBoundingClientRect();
  contentTop=Math.min(contentTop,rect.top);
  contentBottom=Math.max(contentBottom,rect.bottom);
 }
 const contentHeight=Math.max(0,contentBottom-contentTop)+12;
 const visibleHeight=Math.min(contentHeight,available);
 const anchorTop=stripRect.top;
 const top=Math.max(hud.top,Math.min(anchorTop,hud.bottom-visibleHeight));
 const anchorOffset=Math.max(0,Math.min(anchorTop-top,Math.max(0,visibleHeight-28)));
 actions.style.maxHeight=available+'px';
 actions.style.overflowY=contentHeight>available?'auto':'visible';
 actions.style.top=(top-dock.top)+'px';
 actions.style.setProperty('--action-anchor-offset',anchorOffset+'px');
}
function setupPortraitRail(toolbar){
 const hudLayer=document.querySelector('.hud-layer');
 const controls=get('mobile-controls'),camera=controls?.querySelector('.mobile-camera');
 const rwyGroup=toolbar.querySelector('.rwy-group'),windPill=get('wind-pill');
 const clockEl=get('clock'),pauseEl=get('pause'),rateEl=get('mobile-rate'),settingsEl=get('tools-btn');
 const envPill=document.createElement('div');envPill.id='portrait-env-pill';envPill.className='portrait-only';
 const capsule=document.createElement('div');capsule.id='portrait-tools-capsule';capsule.className='portrait-only';
 const fabStack=document.createElement('div');fabStack.id='portrait-fab-stack';fabStack.className='portrait-only';

 const tmaFab=document.createElement('button');
 tmaFab.id='portrait-tma-fab';tmaFab.type='button';tmaFab.className='icon-btn portrait-fab';tmaFab.dataset.portraitRadar='tma';
 tmaFab.setAttribute('aria-label','空中雷達');tmaFab.setAttribute('aria-controls','radar-panel');tmaFab.setAttribute('aria-expanded','false');
 tmaFab.innerHTML='<svg class="portrait-symbol" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5" opacity=".75"/><path d="M12 12l6.5-6.5M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/></svg>';

 const smrFab=document.createElement('button');
 smrFab.id='portrait-smr-fab';smrFab.type='button';smrFab.className='icon-btn portrait-fab';smrFab.dataset.portraitRadar='smr';
 smrFab.setAttribute('aria-label','地面雷達');smrFab.setAttribute('aria-controls','radar-panel');smrFab.setAttribute('aria-expanded','false');
 smrFab.innerHTML='<svg class="portrait-symbol" aria-hidden="true" viewBox="0 0 24 24"><path d="M7.5 3.5h9l3.5 17H4Z"/><path d="M12 6.5v2.2m0 3v2.2m0 3v2.2M7.5 7h2m5 0h2"/></svg>';

 const camWrap=document.createElement('div');
 camWrap.id='portrait-cam-wrap';camWrap.className='portrait-cam-wrap';
 const camFab=document.createElement('button');
 camFab.id='portrait-cam-fab';camFab.type='button';camFab.className='icon-btn portrait-fab';
 camFab.setAttribute('aria-label','切換視角');camFab.setAttribute('aria-controls','portrait-view-tray');camFab.setAttribute('aria-expanded','false');
 camFab.title='切換視角';
 camFab.innerHTML='<svg class="portrait-symbol" aria-hidden="true" viewBox="0 0 24 24"><rect x="2.5" y="6.5" width="13.5" height="11" rx="2.2"/><path d="M16 10.5l5.5-3.2v9.4L16 13.5Z"/></svg>';
 const viewTray=document.createElement('div');
 viewTray.id='portrait-view-tray';viewTray.className='portrait-view-tray';
 viewTray.setAttribute('role','group');viewTray.setAttribute('aria-label','視角選單');
 const viewSpecs=[
  [1,'航機與塔台延伸跟隨','<svg class="portrait-symbol" aria-hidden="true" viewBox="0 0 24 24"><path d="M20.5 15.2v-1.7l-7.2-4.4V4a1.3 1.3 0 0 0-2.6 0v5.1l-7.2 4.4v1.7l7.2-2.2v4.8l-2 1.3v1.4l3.3-.9 3.3.9v-1.4l-2-1.3V13z"/></svg>'],
  [2,'塔台望向鎖定航機','<svg class="portrait-symbol" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2v2.5M6 5h12l-1.5 4.5h-9Z"/><path d="M8.5 9.5h7M9.6 9.5L8.5 21M14.4 9.5L15.5 21M6 21h12"/></svg>'],
  [3,'06 跑道端（起降跟隨）','<svg class="portrait-symbol" aria-hidden="true" viewBox="0 0 24 24"><path d="M3.5 20.5L6.8 3.5M20.5 20.5L17.2 3.5M9.2 19.5v-2.2M12 19.5v-2.2M14.8 19.5v-2.2"/><text x="12" y="13.8" text-anchor="middle" font-family="Consolas,monospace" font-weight="800" font-size="9.5" fill="currentColor" stroke="none">06</text></svg>'],
  [4,'24 跑道端（起降跟隨）','<svg class="portrait-symbol" aria-hidden="true" viewBox="0 0 24 24"><path d="M3.5 20.5L6.8 3.5M20.5 20.5L17.2 3.5M9.2 19.5v-2.2M12 19.5v-2.2M14.8 19.5v-2.2"/><text x="12" y="13.8" text-anchor="middle" font-family="Consolas,monospace" font-weight="800" font-size="9.5" fill="currentColor" stroke="none">24</text></svg>'],
  [5,'導演模式（自動運鏡）','<svg class="portrait-symbol" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 9h16v9.5A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5Z"/><path d="M4 9l1.5-4h13L20 9M9.2 5L7.8 9M14.8 5L13.4 9"/><path d="M10.2 12.2l4.2 2.3-4.2 2.3Z"/></svg>'],
  [6,'機場全景俯視','<svg class="portrait-symbol" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><path d="M7.5 15.5l9-7" stroke-width="2.1"/><path d="M10.2 10.2l3.6-2.8" stroke-width="1.4"/></svg>']
 ];
 const setViewTrayOpen=open=>{
  camWrap.classList.toggle('open',open);
  camFab.setAttribute('aria-expanded',String(open));
 };
 for(const [mode,title,icon] of viewSpecs){
  const vb=document.createElement('button');
  vb.type='button';vb.className='portrait-view-btn';vb.dataset.view=String(mode);
  vb.title=title;vb.setAttribute('aria-label',title);vb.setAttribute('aria-pressed','false');
  vb.innerHTML=icon;
  vb.onclick=()=>{
   if(vb.disabled)return;
   if(typeof setView==='function')setView(mode);
   const mv=get('mobile-view');if(mv)mv.value=String(mode);
   setViewTrayOpen(false);
   if(globalThis.AirportAudio?.playUiClick)globalThis.AirportAudio.playUiClick('ui');else ping(660,.05,.025);
  };
  viewTray.append(vb);
 }
 camFab.onclick=e=>{
  e.stopPropagation();
  setViewTrayOpen(!camWrap.classList.contains('open'));
  if(globalThis.AirportAudio?.playUiClick)globalThis.AirportAudio.playUiClick('ui');else ping(620,.04,.02);
 };
 document.addEventListener('pointerdown',e=>{
  if(camWrap.classList.contains('open')&&!camWrap.contains(e.target))setViewTrayOpen(false);
 });
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&camWrap.classList.contains('open'))setViewTrayOpen(false);});
 camWrap.append(viewTray,camFab);

 // Populate matching slide-out camera tray for desktop toolbar
 const dCamWrap=get('desktop-cam-wrap'),dCamBtn=get('desktop-cam-btn'),dViewTray=get('desktop-view-tray');
 if(dCamWrap&&dCamBtn&&dViewTray&&!dViewTray.children.length){
  const setDesktopTrayOpen=open=>{
   dCamWrap.classList.toggle('open',open);
   dCamBtn.setAttribute('aria-expanded',String(open));
  };
  for(const [mode,title,icon] of viewSpecs){
   const vb=document.createElement('button');
   vb.type='button';vb.className='desktop-view-btn';vb.dataset.view=String(mode);
   vb.title=title+' (快捷鍵 '+mode+')';vb.setAttribute('aria-label',title);vb.setAttribute('aria-pressed','false');
   vb.innerHTML=icon;
   vb.onclick=()=>{
    if(vb.disabled)return;
    if(typeof setView==='function')setView(mode);
    setDesktopTrayOpen(false);
    if(globalThis.AirportAudio?.playUiClick)globalThis.AirportAudio.playUiClick('ui');else ping(660,.05,.025);
   };
   dViewTray.append(vb);
  }
  dCamBtn.onclick=e=>{
   e.stopPropagation();
   setDesktopTrayOpen(!dCamWrap.classList.contains('open'));
   if(globalThis.AirportAudio?.playUiClick)globalThis.AirportAudio.playUiClick('ui');else ping(620,.04,.02);
  };
  document.addEventListener('pointerdown',e=>{
   if(dCamWrap.classList.contains('open')&&!dCamWrap.contains(e.target))setDesktopTrayOpen(false);
  });
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&dCamWrap.classList.contains('open'))setDesktopTrayOpen(false);});
 }

 const chips=document.createElement('div');
 chips.id='portrait-radar-chips';chips.className='portrait-only';chips.setAttribute('role','group');chips.setAttribute('aria-label','雷達圖層開關');
 for(const [srcId,label] of [['big-show-routes','航路'],['big-show-fixes','航點']]){
  const chip=document.createElement('button');
  chip.type='button';chip.className='portrait-radar-chip';chip.dataset.source=srcId;
  chip.textContent=label;
  chip.setAttribute('aria-pressed',String(get(srcId)?.checked??true));
  chip.onclick=()=>{
   const src=get(srcId);
   if(!src)return;
   src.checked=!src.checked;
   chip.setAttribute('aria-pressed',String(src.checked));
   src.dispatchEvent(new Event('change'));
  };
  chips.append(chip);
 }

 const anchored=[rwyGroup,windPill,clockEl,pauseEl,rateEl,settingsEl].filter(Boolean).map(element=>{
  const anchor=document.createComment('portrait-anchor');
  element.before(anchor);
  return {element,anchor};
 });

 function layout(){
  if(mobileGlassHud()){
   toolbar.prepend(envPill,capsule);
   if(rwyGroup)envPill.append(rwyGroup);
   if(windPill)envPill.append(windPill);
   if(clockEl)capsule.append(clockEl);
   if(pauseEl)capsule.append(pauseEl);
   if(rateEl)capsule.append(rateEl);
   if(settingsEl)capsule.append(settingsEl);
   if(hudLayer&&!fabStack.isConnected)hudLayer.append(fabStack,chips);
   if(!camWrap.isConnected)fabStack.prepend(camWrap);
   if(!tmaFab.isConnected)fabStack.append(tmaFab,smrFab);
  }else if(envPill.isConnected||capsule.isConnected||fabStack.isConnected){
   setViewTrayOpen(false);
   for(const {element,anchor} of anchored)anchor.after(element);
   const comms=get('comms-panel');
   if(comms){for(const ch of ['TWR','GND','APP']){const r=get('ch-msg-'+ch)?.closest('.ch-row');if(r)comms.append(r);}}
   envPill.remove();capsule.remove();fabStack.remove();chips.remove();
  }
 }
 portraitSceneLayout.addEventListener('change',layout);
 mobileSceneLayout.addEventListener('change',layout);
 layout();
}

function initConsole(){
 const toolbar=document.querySelector('.topbar');
 const symbols={
  '#pause':'<path class="pause-mark" stroke-width="2.4" d="M9 5v14M15 5v14"/><path class="resume-mark" d="M7 4l12 8-12 8Z"/>',
  '.mobile-camera':'<rect x="2.5" y="6.5" width="13.5" height="11" rx="2.2"/><path d="M16 10.5l5.5-3.2v9.4L16 13.5Z"/>',
  '[data-radar="tma"]':'<circle cx="12" cy="12" r="10"/><path d="M12 12l7-7M12 2v3m0 14v3M2 12h3m14 0h3M16 10a4.5 4.5 0 1 1-5-2.5"/><circle cx="12" cy="12" r="1"/>',
  '[data-radar="smr"]':'<path d="M7 3h10l4 18H3ZM12 6v2m0 3v2m0 3v2M7 6h2m6 0h2"/>',
  '#tools-btn':'<circle cx="12" cy="12" r="3.6"/><path d="M10 2h4l.6 2.5 2 .9L19 4l2 3-1.4 2.1.6 1.4L22 11v3l-2.2.6-.8 1.8 1 2.2-2.6 2-2-1.3-1.4.6-.5 2.1h-3l-.6-2.1-1.6-.7-2 1.2-2.5-2.5 1.1-2-.8-1.6L2 14v-4l2.2-.6.7-1.6-1.1-2L6.4 3.5l2.1 1.2 1-.4Z"/>'
 };
 for(const [selector,paths] of Object.entries(symbols)){
  toolbar.querySelector(selector).insertAdjacentHTML('afterbegin',`<svg class="portrait-only portrait-symbol" aria-hidden="true" viewBox="0 0 24 24">${paths}</svg>`);
 }

 setupPortraitRail(toolbar);
 const badge=document.createElement('div');badge.id='portrait-camera-label';badge.className='portrait-only';document.querySelector('.hud-layer').append(badge);

 const detail=document.createElement('div');detail.id='portrait-selected';detail.className='portrait-only';get('strip-dock').insertBefore(detail,get('actions'));
 portraitSceneLayout.addEventListener('change',()=>{restorePortraitMessages();render();});
 mobileSceneLayout.addEventListener('change',()=>{restorePortraitMessages();render();});
 if(game.mission){
  get('brief-title').textContent=game.mission.title;
  get('brief-description').textContent=game.mission.description||'';
  get('brief-focus').textContent=game.mission.briefing?.focus||'確認跑道占用與航班間隔，並完成席位交接。';
  get('weather').value=game.weather;

 }

 game.planes.forEach((f,i)=>{
  const b=document.createElement('button');b.id='strip-'+i;b.onclick=()=>{
   if(mobileGlassHud()){portraitStripRevealKey=null;syncPortraitRadarToFlight(f);}
   select(i);
  };
  (get(isDepFlight(f)?'roster-dep':'roster-arr')||get('roster'))?.append(b);
 });
 get('strip-rosters')?.addEventListener('scroll',positionStripActions);
 if(get('briefing-modal')?.classList.contains('show'))game.paused=true;
 get('start-shift')?.addEventListener('click',()=>{get('briefing-modal')?.classList.remove('show');game.paused=false;previous=null;globalThis.AirportAudio?.unlock();if(globalThis.AirportAudio?.playUiClick)globalThis.AirportAudio.playUiClick('start');else ping(660,.07);render()});
 get('res-again')?.addEventListener('click',restartSession);
 get('weather')?.addEventListener('change',e=>{game.setWeather(e.target.value);render()});
 get('ultra-rain')?.addEventListener('change',e=>{game.rain=Number(e.target.value)||0;game.atisKey='';game.updateAtis();render()});
 get('atis-btn')?.addEventListener('click',()=>{
  if(!game.lastAtisText)return;
  showAtisBar(game.lastAtisText,Math.max(3,game.lastAtisText.length*.09));
  if(globalThis.AirportAudio?.playUiClick)globalThis.AirportAudio.playUiClick('atis');else ping(740,.06,.03);
 });
 const rateSelect=get('rate'),mobileRate=get('mobile-rate'),desktopRate=get('desktop-rate');
 rateSelect.onchange=()=>{
  game.rate=Number(rateSelect.value);
  const label=rateSelect.selectedOptions[0].textContent;
  if(desktopRate){
   desktopRate.textContent=label;
   desktopRate.setAttribute('aria-label','時間倍率 '+label+'，點選切換');
   desktopRate.classList.toggle('active',game.rate!==1);
  }
  if(mobileRate){
   mobileRate.querySelector('span').textContent=label;
   mobileRate.setAttribute('aria-label','時間倍率 '+label+'，點選切換');
   mobileRate.classList.toggle('active',game.rate!==1);
  }
  previous=null;render();
 };
 if(desktopRate)desktopRate.onclick=()=>{
  rateSelect.selectedIndex=(rateSelect.selectedIndex+1)%rateSelect.options.length;
  rateSelect.onchange();
  if(globalThis.AirportAudio?.playUiClick)globalThis.AirportAudio.playUiClick('ui');else ping(640,.04,.02);
 };
 if(mobileRate)mobileRate.onclick=()=>{
  rateSelect.selectedIndex=(rateSelect.selectedIndex+1)%rateSelect.options.length;
  rateSelect.onchange();
 };
 get('pause').onclick=()=>{game.paused=!game.paused;previous=null;render()};
 get('again').onclick=restartSession;
 const toolsModal=get('tools-modal');
 const closeTools=()=>{
  if(!toolsModal?.classList.contains('show'))return;
  toolsModal.classList.remove('show');
  game.paused=wasPausedBeforeTools;
  previous=null;render();
 };
 get('tools-btn')?.addEventListener('click',()=>{
  wasPausedBeforeTools=game.paused;
  game.paused=true;
  toolsModal?.classList.add('show');
  previous=null;render();
 });
 get('tools-close')?.addEventListener('click',closeTools);
 toolsModal?.addEventListener('click',e=>{if(e.target===toolsModal)closeTools();});
 window.addEventListener('keydown',e=>{
  if(globalThis.RCBSOrientation?.blocked)return;
  if(e.key==='Escape'){closeTools();get('radar-modal')?.classList.remove('show');return;}
  if(mobileGlassHud())return;
  const tag=e.target?.tagName;
  if(tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA')return;
  const modalOpen=!!document.querySelector('.modal-backdrop.show, dialog[open]');
  if(e.key===' '&&!modalOpen&&!game.done){
   e.preventDefault();
   game.paused=!game.paused;previous=null;render();
   return;
  }
  if(modalOpen)return;
  if(e.key==='Tab'){
   e.preventDefault();
   const visible=game.planes.map((p,i)=>({p,i,el:get('strip-'+i)})).filter(x=>x.el&&x.el.style.display!=='none'&&!x.el.classList.contains('retiring'));
   if(!visible.length)return;
   const ready=visible.filter(x=>x.el.dataset.flightStatus==='ready');
   const pool=ready.length?ready:visible;
   const curIdx=pool.findIndex(x=>x.i===game.selected);
   const next=pool[(curIdx+1)%pool.length];
   if(next&&typeof select==='function')select(next.i);
   return;
  }
  const k=e.key.toLowerCase();
  if(k==='r'){
   const rp=get('radar-panel');
   rp?.classList.remove('desktop-hidden','folded');
   radarMode=radarMode==='smr'?'tma':'smr';
   syncSmallModeUi();drawRadar(true);
  }else if(k==='m'){
   const rm=get('radar-modal');
   if(rm?.classList.contains('show'))rm.classList.remove('show');
   else{bigRadarMode=radarMode;syncBigModeUi();rm?.classList.add('show');drawRadar();}
  }else if(k==='a'){
   get('atis-btn')?.click();
  }
 });
 if(get('sound'))get('sound').onclick=()=>{soundOn=!soundOn;globalThis.AirportAudio?.setEnabled(soundOn);get('sound').setAttribute('aria-pressed',soundOn);get('sound').textContent=soundOn?'音效開':'靜音';if(soundOn){if(globalThis.AirportAudio?.playUiClick)globalThis.AirportAudio.playUiClick('ui');else ping(660,.06)}};
 if(get('music-btn'))get('music-btn').onclick=()=>{const next=!(globalThis.AirportAudio?.isMusicEnabled?.()??true);globalThis.AirportAudio?.setMusicEnabled?.(next);get('music-btn').setAttribute('aria-pressed',next);get('music-btn').textContent=next?'配樂開':'配樂關';if(next)globalThis.AirportAudio?.playUiClick?.('ui')};
 const setAtcLang=lang=>{
  atcLang=lang==='en'?'en':'zh';
  get('lang-zh')?.setAttribute('aria-pressed',atcLang==='zh');
  get('lang-en')?.setAttribute('aria-pressed',atcLang==='en');
  game.setLang(atcLang);
  if(get('atis-bar')?.classList.contains('show')&&game.lastAtisText){
   if(mobileGlassHud())get('atis-bar-msg').textContent=game.lastAtisText;
   else showAtisBar(game.lastAtisText,Math.max(3,game.lastAtisText.length*.09));
  }
  if(globalThis.AirportAudio?.playUiClick)globalThis.AirportAudio.playUiClick('lang');else ping(680,.05,.025);
 };
 get('lang-zh')?.addEventListener('click',()=>setAtcLang('zh'));
 get('lang-en')?.addEventListener('click',()=>setAtcLang('en'));
 const rc=get('radar-view');
 if(rc){
  rc.onpointermove=e=>{const r=rc.getBoundingClientRect();radarHover={x:e.clientX-r.left,y:e.clientY-r.top};updateRadarTip()};
  rc.onpointerleave=()=>{radarHover=null;updateRadarTip()};
 }
 const rExpand=get('radar-expand'),rMode=get('radar-mode'),rTitle=get('radar-title'),rFold=get('radar-fold');
 const rModal=get('radar-modal'),rClose=get('radar-close'),rBig=get('radar-big-view'),rBigInfo=get('radar-big-info'),rBigMode=get('big-radar-mode'),rBigTitle=get('radar-modal-title'),rLeg=get('radar-route-legend');
 const routeIds=['rt-arr06','rt-arr24','rt-dep06','rt-dep24','rt-ga06','rt-ga24'];
 const radarFooter=document.createElement('div');radarFooter.className='mobile-radar-footer';
 const layers=document.createElement('div');layers.className='mobile-radar-layers';
 for(const [id,text] of [['big-show-routes','航線'],['big-show-fixes','航點'],['big-show-planes','航班']]){
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='checkbox';input.checked=get(id).checked;input.dataset.source=id;
  input.onchange=()=>{get(id).checked=input.checked;get(id).dispatchEvent(new Event('change'));};
  label.append(input,text);layers.append(label);
 }
 radarFooter.append(layers);
 const mobileLegend=rLeg.cloneNode(true);mobileLegend.removeAttribute('id');
 mobileLegend.querySelectorAll('input').forEach(input=>{
  const source=get(input.id);input.dataset.source=input.id;input.removeAttribute('id');
  input.onchange=()=>{source.checked=input.checked;source.dispatchEvent(new Event('change'));};
 });
 radarFooter.append(mobileLegend);
 const description=document.createElement('div');description.className='mobile-radar-description';
 description.textContent='N ↑　KINMEN TMA · SMAC (ft) · 10 NM';
 radarFooter.append(description);get('radar-panel').append(radarFooter);
 const syncSwitch=(el,mode)=>{
  el?.querySelectorAll('button[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
 };
 syncSmallModeUi=()=>{
  const smr=radarMode==='smr';
  const rp=get('radar-panel');
  rp?.classList.toggle('tma',!smr);
  syncSwitch(rMode,radarMode);
  document.querySelectorAll('[data-portrait-radar-mode]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.portraitRadarMode===radarMode)));
  const desktopOpen=!rp?.classList.contains('desktop-hidden')&&!rp?.classList.contains('folded');
  document.querySelectorAll('button[data-desktop-radar]').forEach(btn=>btn.setAttribute('aria-pressed',String(desktopOpen&&btn.dataset.desktopRadar===radarMode)));
  if(rTitle)rTitle.textContent=smr?'地面雷達 · RCBS SMR':'終端雷達 · KINMEN TMA';
 };
 const syncBigModeUi=()=>{
  const smr=bigRadarMode==='smr';
  syncSwitch(rBigMode,bigRadarMode);
  if(rBigTitle)rBigTitle.textContent=smr?'地面雷達放大檢視 · RCBS SMR':'終端雷達放大檢視 · KINMEN TMA';
  if(get('big-show-routes'))get('big-show-routes').disabled=smr;
  if(get('big-show-fixes'))get('big-show-fixes').disabled=smr;
  rLeg?.classList.toggle('hidden',smr);
 };
 const updateBigInfo=()=>{
  if(!rBigInfo)return;
  if(!bigRadarHover){rBigInfo.textContent='點選航機可切換管制，滑鼠移至目標可檢視高度與席位。';return}
  const hit=bigRadarHits.find(h=>Math.hypot(h.x-bigRadarHover.x,h.y-bigRadarHover.y)<22);
  if(!hit){rBigInfo.textContent='點選航機可切換管制，滑鼠移至目標可檢視高度與席位。';if(rBig)rBig.style.cursor='default';return}
  if(rBig)rBig.style.cursor='pointer';
  const p=game.planes[hit.i],altText=hit.altFt<50?'地面 (GND)':hit.altFt+' ft (A'+hit.code+')';
  rBigInfo.textContent=`${p.id} · ${p.model} ｜ ${p.airline} ${p.route} ｜ 高度：${altText} ｜ 席位：${p.owner}${p.handoff?'→'+p.handoff.to:''} · ${phaseLabel(p)}`;
 };
 const openBigRadar=()=>{bigRadarMode=radarMode;syncBigModeUi();rModal?.classList.add('show');drawRadar();};
 if(rExpand)rExpand.onclick=openBigRadar;
 if(get('radar-expand-float'))get('radar-expand-float').onclick=openBigRadar;
 rBigMode?.querySelectorAll('button[data-mode]').forEach(btn=>{
  btn.onclick=()=>{
   const next=btn.dataset.mode==='smr'?'smr':'tma';
   if(bigRadarMode===next)return;
   bigRadarMode=next;syncBigModeUi();drawRadar();
  };
 });
 if(rClose)rClose.onclick=()=>rModal?.classList.remove('show');
 rModal?.addEventListener('click',e=>{if(e.target===rModal)rModal.classList.remove('show');});
 get('big-show-routes')?.addEventListener('change',e=>{
  const on=e.target.checked;
  for(const id of routeIds){const el=get(id);if(el)el.checked=on;}
  drawRadar();
 });
 for(const id of routeIds){
  get(id)?.addEventListener('change',()=>{
   const master=get('big-show-routes');
   if(master)master.checked=routeIds.some(rid=>get(rid)?.checked);
   drawRadar();
  });
 }
 for(const id of ['big-show-fixes','big-show-planes']){
  get(id)?.addEventListener('change',()=>drawRadar());
 }
 if(rBig){
  rBig.onpointermove=e=>{const r=rBig.getBoundingClientRect();bigRadarHover={x:e.clientX-r.left,y:e.clientY-r.top};updateBigInfo()};
  rBig.onpointerleave=()=>{bigRadarHover=null;updateBigInfo()};
  rBig.onpointerup=e=>{
   const r=rBig.getBoundingClientRect();
   const hit=bigRadarHits.find(h=>Math.hypot(h.x-(e.clientX-r.left),h.y-(e.clientY-r.top))<22);
   if(hit&&typeof select==='function')select(hit.i);
  };
 }
 rMode?.querySelectorAll('button[data-mode]').forEach(btn=>{
  btn.onclick=()=>{
   const next=btn.dataset.mode==='smr'?'smr':'tma';
   if(radarMode===next)return;
   radarMode=next;syncSmallModeUi();drawRadar();
  };
 });
 const mobileRadars=toolbar.querySelectorAll('button[data-radar]');
 const portraitRadars=document.querySelectorAll('button[data-portrait-radar]');
 const radarPanel=get('radar-panel');
 const showMobileRadar=mode=>{
  if(!radarPanel)return;
  radarPanel.classList.toggle('mobile-open',!!mode);
  mobileRadars?.forEach(button=>button.setAttribute('aria-expanded',button.dataset.radar===mode));
  portraitRadars?.forEach(button=>button.setAttribute('aria-expanded',String(button.dataset.portraitRadar===mode)));
  lastRadarAutoSelected=mode?game?.selected??null:null;
  if(!mode)return;
  radarMode=mode;
  syncSmallModeUi();
  drawRadar();
 };
 if(mobileRadars?.length&&radarPanel){
  mobileRadars.forEach(button=>button.onclick=()=>{
   showMobileRadar(button.getAttribute('aria-expanded')==='true'?'':button.dataset.radar);
  });
 }
 if(portraitRadars?.length&&radarPanel){
  portraitRadars.forEach(button=>button.onclick=()=>{
   showMobileRadar(button.getAttribute('aria-expanded')==='true'?'':button.dataset.portraitRadar);
  });
 }
 document.querySelectorAll('button[data-desktop-radar]').forEach(btn=>{
  btn.onclick=()=>{
   const rp=get('radar-panel');
   if(!rp)return;
   const target=btn.dataset.desktopRadar==='smr'?'smr':'tma';
   const isOpen=!rp.classList.contains('desktop-hidden')&&!rp.classList.contains('folded');
   if(isOpen&&radarMode===target){
    rp.classList.add('desktop-hidden');
   }else{
    rp.classList.remove('desktop-hidden','folded');
    radarMode=target;
   }
   syncSmallModeUi();
   if(!rp.classList.contains('desktop-hidden'))drawRadar(true);
   if(globalThis.AirportAudio?.playUiClick)globalThis.AirportAudio.playUiClick('ui');else ping(640,.04,.02);
  };
 });
 if(rFold)rFold.onclick=()=>{
  const p=get('radar-panel');
  const folded=p.classList.toggle('folded');
  rFold.textContent=folded?'展開':'收合';
  syncSmallModeUi();
  if(!folded)drawRadar();
 };
 syncSmallModeUi();
}
 let radarHits=[],bigRadarHits=[],radarHover=null,bigRadarHover=null,radarMode='tma',bigRadarMode='tma';
 const bigRadarTagOffset=new Map();
function updateRadarTip(){
 const tip=get('radar-tip'),rc=get('radar-view');
 if(!tip||!rc||!radarHover){if(tip)tip.style.display='none';return}
 const hit=radarHits.find(h=>Math.hypot(h.x-radarHover.x,h.y-radarHover.y)<22);
 if(!hit){tip.style.display='none';rc.style.cursor='default';return}
 rc.style.cursor='pointer';
 const p=game.planes[hit.i];
 const altText=hit.altFt<50?'地面 (GND)':hit.altFt+' ft (A'+hit.code+')';
 tip.innerHTML=`<strong>${p.id} · ${p.model}</strong><br>${p.airline} · ${p.route}<br>高度：${altText}<br>席位：${p.owner}${p.handoff?'→'+p.handoff.to:''} · ${phaseLabel(p)}`;
 tip.style.display='block';
}
 function isUrgent(p){
  if(!p.reported||p.busy>game.time||game.done)return false;
  if(p.handoff)return p.handoff.stage!=='tuning';
  return !!(game.targetSeat(p)||['gate','cleared','ready','holding','arrival','lined'].includes(p.phase)||
   (p.owner==='TWR'&&(p.phase==='hold'||p.phase==='approach'&&!p.land))||
   (p.phase==='air'&&p.owner==='APP')||(p.phase==='vacated'&&p.owner==='GND'));
 }
 function stripSchedule(p,isDep){
  if(isDep)return p.actualTime!=null?'起飛時間：'+wallClock(p.actualTime):'預計起飛：'+wallClock(p.sched??0);
  return p.actualTime!=null?'抵達時間：'+wallClock(p.actualTime):'預計抵達：'+wallClock(p.sched??0);
 }
 const iataToIcao={TSA:'RCSS',KHH:'RCKH',RMQ:'RCMQ',CYI:'RCKU',TNN:'RCNN',TPE:'RCTP',KNH:'RCBS',MZG:'RCQC',HUN:'RCYU',TTT:'RCFN'};
 function stripRouteParts(p,isDep){
  const raw=String(p.route||'').trim();
  if(!raw)return {dir:isDep?'往':'自',city:isDep?'松山':'高雄',code:isDep?'RCSS':'RCKH'};
  const m=raw.match(/\(([A-Z]{3,4})\)/);
  const code=m?(iataToIcao[m[1]]||m[1]):(isDep?'RCSS':'RCKH');
  const dirMatch=raw.match(/^([自往])\s*/);
  const dir=dirMatch?dirMatch[1]:(isDep?'往':'自');
  const city=raw.replace(/^[自往]\s*/,'').replace(/\s*\([A-Z]{3,4}\)\s*$/,'').replace(/^台北松山$/,'松山').trim()||(isDep?'松山':'高雄');
  return {dir,city,code};
 }
 function stripMeta(p,isDep){
  if(p.held)return '原地等待中';
  if(isDep)return 'CUBON 1A';
  if(p.phase==='approach')return (p.slowed?'減速 ':'')+(p.visualApproach?'VIS '+(p.rwy||'06'):(p.rwy==='24'?'ILS 24':'ILS 06'));
  if(p.exitName&&['roll','exit','vacated','parking','parked'].includes(p.phase))return p.exitName+' 脫離';
  return 'CUBON 1C';
 }
 function stripProgress(p){
  if(p.busy>game.time)return {pct:Math.round((1-(p.busy-game.time)/1.8)*100),cls:'tx'};
  if(p.phase==='approach'){
   const eta=game.eta(p),pct=clamp(Math.round((1-eta/180)*100),8,100);
   return {pct,cls:eta<=40&&!p.land?'crit':p.path.length<=2?'warn':'ok'};
  }
  if(p.held||['hold','lined','vacated','holding'].includes(p.phase)){
   return {pct:clamp(Math.round(p.wait/45*100),18,100),cls:p.wait>25?'crit':'warn'};
  }
  if(p.path.length){
   const total=p.path.reduce((s,l)=>s+l.duration,0),rem=game.eta(p);
   return {pct:clamp(Math.round((1-rem/Math.max(1,total))*100),8,100),cls:'ok'};
  }
  return {pct:p.phase==='departed'||p.phase==='parked'?100:0,cls:'ok'};
 }
 function snapshotStripTops(exclude){
  const tops=new Map();
  document.querySelectorAll('.strip-dock .strip-hdr, .strip-dock .strip').forEach(el=>{
   if(el===exclude||el.style.display==='none')return;
   const r=el.getBoundingClientRect();
   if(r.height>0)tops.set(el,r.top);
  });
  return tops;
 }
 function snapshotStripLayout(exclude){
  const map=new Map();
  document.querySelectorAll('.strip-dock .strip-hdr, .strip-dock .strip').forEach(el=>{
   if(el===exclude||el.style.display==='none')return;
   const r=el.getBoundingClientRect();
   if(r.height>0)map.set(el,{top:r.top,height:r.height});
  });
  return map;
 }
 function animateStripFlip(beforeTops,duration=240){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return false;
  let moved=false;
  beforeTops.forEach((first,el)=>{
   if(el.style.display==='none')return;
   const firstTop=typeof first==='number'?first:first.top;
   const lastTop=el.getBoundingClientRect().top;
   const dy=firstTop-lastTop;
   if(Math.abs(dy)>0.5){
    moved=true;
    el.animate?.([{transform:`translateY(${dy}px)`},{transform:'translateY(0)'}],{duration,easing:'cubic-bezier(.22,1,.36,1)'});
   }
  });
  return moved;
 }
 function animateLandscapeActionsStretch(actBox){
  if(!actBox||!mobileSceneLayout.matches||!actBox.children.length||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const h=actBox.getBoundingClientRect().height;
  if(h<=0)return;
  actBox.animate?.(
   [{maxHeight:'0px',opacity:0,transform:'translateY(-4px)',overflow:'hidden'},{maxHeight:h+'px',opacity:1,transform:'translateY(0)',overflow:'hidden'}],
   {duration:240,easing:'cubic-bezier(.22,1,.36,1)'}
  );
 }
 let lastAnimatedSelected=-1,lastLandscapeActionsKey='';
 function updateConsole(){
  const f=game.planes[game.selected];
  if(f){
   game.seat=destinationFor(f);
  }
  const prevSelected=lastAnimatedSelected;
  const selectionChanged=prevSelected!==game.selected;
  const selectFlipLayout=selectionChanged&&mobileSceneLayout.matches?snapshotStripLayout():null;
  let visDep=0,visArr=0,beforeTops=null;
  const enteringStrips=[];
  game.planes.forEach((p,i)=>{
   let b=get('strip-'+i);
   if(!b){
    b=document.createElement('button');b.id='strip-'+i;b.onclick=()=>{
     if(portraitSceneLayout.matches){portraitStripRevealKey=null;syncPortraitRadarToFlight(p);}
     select(i);
    };
    (get(isDepFlight(p)?'roster-dep':'roster-arr')||get('roster'))?.append(b);
   }
   if(p.spawnAt&&p.spawnAt>game.time){b.style.display='none';return;}
   const isDep=isDepFlight(p);
   const targetList=get(isDep?'roster-dep':'roster-arr');
   const retired=p.completedAt!==undefined&&(p.phase==='departed'||p.phase==='parked')&&game.time-p.completedAt>=15;
   if(retired){
    if(!b.dataset.retired){
     b.dataset.retired='1';
     b.classList.add('retiring');
     playStripSlideSound('out');
     setTimeout(()=>{
      if(b.dataset.retired!=='1')return;
      const tops=snapshotStripTops(b);
      b.style.display='none';
      const col=b.closest('.strip-col'),list=b.parentElement;
      if(col&&list&&[...list.querySelectorAll('.strip')].every(c=>c.style.display==='none')){
       if(portraitSceneLayout.matches)col.classList.add('is-empty');
       else col.style.display='none';
      }
      if(animateStripFlip(tops,340))playStripSlideSound('shift');
     },420);
    }
    if(b.style.display!=='none'){if(isDep)visDep++;else visArr++;}
    return;
   }
   const notYet=!p.reported&&p.firstCallAt!==undefined&&game.time<p.firstCallAt-10;
   if(notYet){
    b.dataset.retired='';b.dataset.shown='';b.style.display='none';
    return;
   }
   if(isDep)visDep++;else visArr++;
   const isEntering=!b.dataset.shown||(targetList&&b.parentElement!==targetList);
   if(isEntering){
    if(!beforeTops)beforeTops=snapshotStripTops();
    if(targetList)targetList.append(b);
    enteringStrips.push(b);
   }
   b.classList.remove('retiring');b.dataset.retired='';b.style.display='';
   if(!b.dataset.shown)b.dataset.shown='1';
   const phaseText=p.held?'原地等待':p.phase==='exit'?'由 '+p.exitName+' 脫離':p.phase==='holding'?(p.holdFix||'SPICA')+' '+(p.holdAltFt||(p.holdFix==='SANDY'?3000:4000))+'\'':phaseLabel(p);
   const tx=p.busy>game.time;
   const seatText=tx?'通話':p.handoff?(p.owner+'→'+p.handoff.to):p.owner;
   const modelText=p.model;
   const route=stripRouteParts(p,isDep);
   const fixText=isDep
    ?(p.phase==='gate'?'待放行':(p.holdName?(p.rwy||'06')+'/'+p.holdName:(p.rwy?'RWY '+p.rwy:'CUBON 1A')))
    :(p.phase==='holding'?(p.holdFix||'SPICA'):p.phase==='approach'?(p.visualApproach?'VIS '+(p.rwy||'06'):(p.rwy==='24'?'ILS 24':'ILS 06')):p.exitName&&['roll','exit','vacated','parking','parked'].includes(p.phase)?(p.rwy||'06')+'/'+p.exitName:'CUBON 1C');
   const fixTimeText=`${p.actualTime!==null?(isDep?'ATD':'ATA'):(isDep?'ETD':'ETA')} ${wallClock(p.actualTime!==null?p.actualTime:(p.sched??0))}`;
   const alert=isUrgent(p);
   const bar=stripProgress(p);
   const ready=!tx&&!game.isChannelBusy(destinationFor(p),p)&&game.actions(p,destinationFor(p)).some(([key])=>requiredFlightActions.has(key));
   b.dataset.flightStatus=tx?'talking':ready?'ready':'';

   const sig=[isDep,phaseText,seatText,modelText,route.dir,route.city,route.code,fixText,fixTimeText,alert,tx,game.selected===i].join('|');
   if(changed('strip-'+i,sig)){
    b.className='strip '+(isDep?'dep':'arr')+(alert?' alert':'')+(tx?' talking':'');
    b.setAttribute('aria-pressed',game.selected===i);
    b.setAttribute('aria-label',p.id+' '+route.code);
    b.innerHTML=`<span class="efsts-cell efsts-call"><span class="efsts-id-row"><span class="strip-id">${p.id}</span><span class="strip-model">${modelText}</span></span><span class="strip-route"><span class="strip-dir">${route.dir}</span><span class="strip-city">${route.city}</span><span class="strip-icao">${route.code}</span></span></span><span class="efsts-cell efsts-fix"><span class="efsts-fix-main">${fixText}</span><span class="efsts-fix-time">${fixTimeText}</span></span><span class="efsts-cell efsts-stat"><span class="efsts-stat-top"><span class="strip-phase">${phaseText}</span><span class="strip-seat s-${p.owner}">${seatText}</span></span></span><span class="strip-track"><span class="strip-fill ${bar.cls}" style="width:${bar.pct}%"></span></span>`;
   }else{
    const fill=b.querySelector('.strip-fill');
    if(fill){fill.className='strip-fill '+bar.cls;fill.style.width=bar.pct+'%'}
   }
   let indicator=b.querySelector('.flight-status-indicator');
   if(!indicator){indicator=document.createElement('span');indicator.className='flight-status-indicator';indicator.setAttribute('aria-hidden','true');b.append(indicator);}
   if(indicator.dataset.status!==b.dataset.flightStatus){indicator.dataset.status=b.dataset.flightStatus;indicator.innerHTML=tx?'<svg viewBox="0 0 16 16"><path d="M3 6v4M6 3v10M10 5v6M13 6v4"/></svg>':'';}
   b.setAttribute('aria-label',p.id+' '+route.code+(tx?'，通話中':ready?'，可下達指令':''));
  });
  const depCol=get('roster-dep')?.closest('.strip-col'),arrCol=get('roster-arr')?.closest('.strip-col');
  if(depCol){
   depCol.classList.toggle('is-empty',!visDep);
   depCol.style.display=portraitSceneLayout.matches||visDep?'':'none';
  }
  if(arrCol){
   arrCol.classList.toggle('is-empty',!visArr);
   arrCol.style.display=portraitSceneLayout.matches||visArr?'':'none';
  }
  if(beforeTops){
   const moved=animateStripFlip(beforeTops,360);
   if(moved)playStripSlideSound('shift');
   const delay=moved?220:0;
   if(!portraitSceneLayout.matches){
    for(const b of enteringStrips){
     const slide=mobileSceneLayout.matches?'translateX(-100%)':'translateX(-28px)';
     b.animate?.([{opacity:0,transform:slide},{opacity:1,transform:'translateX(0)'}],{duration:380,delay,fill:'backwards',easing:'cubic-bezier(.22,1,.36,1)'});
    }
   }
   if(delay)setTimeout(()=>playStripSlideSound('in'),delay);
   else playStripSlideSound('in');
  }
  const inbound=game.planes.find(p=>p.phase==='approach')||game.planes[1]||game.planes[0], eta=inbound?.phase==='approach'?Math.ceil(game.eta(inbound)):null;
  get('clock').textContent=wallClock(game.time);
  if(get('weather')&&get('weather').value!==game.weather)get('weather').value=game.weather;
  if(get('ultra-rain')&&Number(get('ultra-rain').value)!==(game.rain||0))get('ultra-rain').value=String(game.rain||0);
  const stepAngle=(cur,target)=>{
   if(cur===null)return target;
   const delta=((target-cur)%360+540)%360-180;
   return cur+delta;
  };
  const wind=game.wind||{dir:60,spd:12};
  const wDirStr=String(wind.dir).padStart(3,'0');
  if(get('wind-text'))get('wind-text').textContent=wDirStr+'° '+wind.spd+'KT';
  if(get('wind-arrow')){
   windArrowAngle=stepAngle(windArrowAngle,(wind.dir+180)%360);
   get('wind-arrow').style.transform='rotate('+windArrowAngle+'deg)';
  }
  if(get('wind-pill')){
   get('wind-pill').classList.toggle('wind-severe',wind.spd>=24);
   get('wind-pill').classList.toggle('wind-strong',wind.spd>=18&&wind.spd<24);
  }
  const dial=get('mobile-wind-dial');
  if(dial){
   if(get('mobile-wind-spd'))get('mobile-wind-spd').textContent=String(wind.spd);
   if(get('mobile-wind-ring')){
    windDialAngle=stepAngle(windDialAngle,wind.dir);
    get('mobile-wind-ring').style.transform='rotate('+windDialAngle+'deg)';
   }
   dial.classList.toggle('wind-severe',wind.spd>=24);
   dial.classList.toggle('wind-strong',wind.spd>=18&&wind.spd<24);
   dial.setAttribute('aria-label','地面風向 '+wDirStr+' 度，風速 '+wind.spd+' 浬');
  }
  const rwyWind=game.baseWind||wind;
  const rwyOk=hdg=>Math.cos((rwyWind.dir-hdg)*Math.PI/180)*rwyWind.spd>=-5;
  const rwyState=hdg=>rwyOk(hdg)?(game.runway?'rwy-busy':inbound?.land?'rwy-app':'rwy-open'):'';
  const st06=rwyState(63),st24=rwyState(243);
  const r06=get('rwy-06'),r24=get('rwy-24');
  if(r06)r06.className='status'+(st06?' '+st06:'');
  if(r24)r24.className='status'+(st24?' '+st24:'');
  const d06=get('dial-rwy-06'),d24=get('dial-rwy-24');
  if(d06)d06.setAttribute('class','dial-rwy'+(st06?' '+st06:''));
  if(d24)d24.setAttribute('class','dial-rwy'+(st24?' '+st24:''));
  if(get('score-val'))get('score-val').textContent=game.score;
  const banner=get('alert-banner');
  if(banner){
   const msg=game.conflict?game.conflict.msg:'';
   if(msg){
    banner.textContent=msg;banner.classList.add('show');
    if(msg!==lastAlertMsg){lastAlertMsg=msg;if(globalThis.AirportAudio?.playAlert)globalThis.AirportAudio.playAlert();else ping(320,.14,.06)}
   }else{banner.classList.remove('show');lastAlertMsg=''}
  }
  while(lastScoreCount<game.scoreEvents.length){
   const ev=game.scoreEvents[lastScoreCount++];
   const toastBox=get('score-toast');
   if(toastBox&&!mobileSceneLayout.matches){
    globalThis.AirportAudio?.playScore(ev.delta);
    const div=document.createElement('div');
    div.className='toast-item'+(ev.delta<0?' neg':'');
    div.textContent=(ev.delta>=0?'+':'')+ev.delta+'  '+ev.label;
    toastBox.append(div);
    setTimeout(()=>div.remove(),2450);
   }
  }
  if(game.done&&!resultShown){
   resultShown=true;
   const rank=game.crash?'F':(game.misses===0&&game.score>=1400?'S':game.misses===0&&game.score>=1100?'A':game.misses<=1&&game.score>=800?'B':'C');
   const comments={S:'完美調度，塔台傳奇表現！',A:'流程順暢，安全準點達成！',B:'順利完班，仍有優化空間。',C:'驚險過關，請多留意無線電回應與間隔。',F:game.crash||'發生嚴重飛安碰撞事故，執勤中止。'};
   const resTitle=get('res-title'),resBadge=document.querySelector('#result-modal .modal-badge');
   if(resTitle)resTitle.textContent=game.crash?'飛安事故 · 任務結束':'班後結算評價 · RCBS 塔台';
   if(resBadge)resBadge.textContent=game.crash?'COLLISION':'SHIFT COMPLETE';
   if(get('res-rank'))get('res-rank').textContent=rank;
   if(get('res-comment'))get('res-comment').textContent=comments[rank];
   if(get('res-score'))get('res-score').textContent=game.score+' pts';
   if(get('res-time'))get('res-time').textContent=simClock(game.time*(typeof GAME_CLOCK_SCALE==='number'?GAME_CLOCK_SCALE:4));
   if(get('res-misses'))get('res-misses').textContent=game.misses+' 次';
   get('result-modal')?.classList.add('show');
  }
  const pause=get('pause'),pauseLabel=get('pause-label');
  const pauseText=game.paused?'繼續':'暫停';
  (pauseLabel||pause).textContent=pauseText;
  if(pauseLabel){
   pause.setAttribute('aria-label',pauseText);
   pause.classList.toggle('paused',game.paused);
  }
  pause.disabled=game.done;
  get('radar-panel').classList.toggle('active',game.seat==='APP');
 const actions=game.actions(f);
 const busy=game.isChannelBusy(game.seat,f);
 const actBox=get('actions');
 const feedbackHold=!!commandFeedback&&commandFeedback.flight===game.selected&&performance.now()<commandFeedback.until&&!actions.length;
 let actionsUpdated=false;
 const actionsFlipTops=mobileSceneLayout.matches&&!selectFlipLayout?snapshotStripTops():null;
 const actionsContentKey=game.selected+'|'+actions.map(a=>a[0]).join(',');
 if(!feedbackHold&&changed('actions',[portraitSceneLayout.matches,mobileGlassHud(),game.selected,game.seat,busy,...actions.map(a=>a[0])].join('|'))){
  actionsUpdated=true;
  previewRoute=null;pendingPortraitTaxi=null;
  if(actBox){actBox.classList.remove('taxi-confirm-page');actBox.classList.toggle('cols-4',!mobileGlassHud()&&actions.some(([k])=>k.startsWith('taxi')));actBox.classList.toggle('taxi-options',mobileGlassHud()&&actions.some(([k])=>k.startsWith('taxi')));}
  if(!busy&&actions.some(([k])=>previewLegsFor(f,k)?.length)&&typeof setView==='function'){
   if(savedViewBeforeHold===null&&typeof camera!=='undefined')savedViewBeforeHold=camera.viewMode;
   if(camera.viewMode!==6)setView(6);
  }
  get('actions').replaceChildren();
  actBox.setAttribute('aria-label',f.id+' 航機指令');
  const actClass={
   clearance:'act-go',takeoff:'act-go',assume:'act-go',release:'act-go',
   land:'act-land',landA:'act-land',landB:'act-land',landC:'act-land',landD:'act-land',
   holdGround:'act-warn',menuSpica:'act-warn',menuSandy:'act-warn',holdSpica4000:'act-warn',holdSpica5000:'act-warn',holdSpica6000:'act-warn',holdSandy3000:'act-warn',holdSandy4000:'act-warn',holdSandy5000:'act-warn',altSPICA4000:'act-cmd',altSPICA5000:'act-cmd',altSPICA6000:'act-cmd',altSANDY3000:'act-cmd',altSANDY4000:'act-cmd',altSANDY5000:'act-cmd',slow:'act-warn',missed:'act-warn',waitTakeoff:'act-warn',climb3000:'act-warn',climb6000:'act-go'
  };
  for(const [key,label] of actions){
   const isHold=key.startsWith('taxi');
   const needsRouteConfirm=isHold||key.startsWith('stand');
   const cls=isHold?'act-cmd act-hold':(actClass[key]||'act-cmd');
   const b=document.createElement('button');b.className=cls;b.textContent=isHold&&mobileGlassHud()?'滑行到 '+label.replace(/[A-D]/g,c=>String.fromCharCode(c.charCodeAt(0)+0xfee0)):label;b.disabled=busy;b.dataset.label=b.textContent;b.dataset.key=key;
   if(busy)b.title='無線電頻道占用中，請稍候';
   else if(isHold)b.title='經 N 滑行至 '+label+' 等待';
   b.onmouseenter=()=>{
    if(busy||pendingPortraitTaxi)return;
    const legs=previewLegsFor(f,key);
    if(legs){
     if(savedViewBeforeHold===null)savedViewBeforeHold=camera.viewMode;
     if(camera.viewMode!==6)setView(6);
    }
    previewRoute=legs?{i:game.selected,legs,origin:[...f.position]}:null;
    if(game.paused)render();else drawRadar();
   };
   b.onpointerdown=e=>{if(e.pointerType==='touch')b.onmouseenter();};
   b.onpointercancel=()=>b.onmouseleave();
   b.onmouseleave=()=>{
    if(pendingPortraitTaxi)return;
    if(previewRoute){previewRoute=null;if(game.paused)render();else drawRadar();}
   };
   const chooseTaxi=(confirmed=false,clickedBtn=b)=>{
    if(busy||b.disabled)return;
    if(needsRouteConfirm&&mobileGlassHud()&&!confirmed){
     const legs=previewLegsFor(f,key);
     if(!legs?.length)return;
     if(savedViewBeforeHold===null)savedViewBeforeHold=camera.viewMode;
     if(camera.viewMode!==6)setView(6);
     pendingPortraitTaxi=key;
     previewRoute={i:game.selected,legs,origin:[...f.position]};
     actBox.classList.remove('taxi-options');
     actBox.classList.add('taxi-confirm-page');
     actBox.dataset.count='2';
     const confirm=document.createElement('button');
     confirm.className='taxi-confirm';confirm.textContent='確認'+b.dataset.label;
     confirm.onclick=()=>chooseTaxi(true,confirm);
     const cancel=document.createElement('button');
     cancel.className='taxi-cancel';cancel.textContent='取消';
     cancel.onclick=()=>{
      pendingPortraitTaxi=null;previewRoute=null;
      actBox.classList.remove('taxi-confirm-page');
      uiCache.delete('actions');
      render();
     };
     actBox.replaceChildren(confirm,cancel);
     animateLandscapeActionsStretch(actBox);
     render();return;
    }
    pendingPortraitTaxi=null;
    previewRoute=null;
    const routeSelected=!!previewLegsFor(f,key)?.length;
    if(key==='offer')f.autoAssume=true;
    if(game.issue(key)){
     if(!game.actions(f).length){
      clearTimeout(commandFeedbackTimer);
      commandFeedback={flight:game.selected,until:performance.now()+2000};
      for(const button of actBox.children)button.disabled=true;
      commandFeedbackTimer=setTimeout(()=>{commandFeedback=null;commandFeedbackTimer=null;uiCache.delete('actions');render();},2000);
     }
     if(routeSelected&&savedViewBeforeHold!==null){
      const restore=savedViewBeforeHold;savedViewBeforeHold=null;
      if(restore!==camera.viewMode)setView(restore);
     }
     if(globalThis.AirportAudio?.playPttTx)globalThis.AirportAudio.playPttTx();else ping(520,.05);
    }
    render();
   };
   b.onclick=()=>chooseTaxi(false,b);
   get('actions').append(b);
  }
  if(portraitSceneLayout.matches){
   actBox.dataset.count=String(actions.length);
   if(!actions.length){
    const idle=document.createElement('div');
    idle.className='portrait-actions-idle';
    idle.textContent=f.busy>game.time?'無線電通話中，請稍候…':'目前無待執行指令';
    actBox.append(idle);
   }
  }else{
   delete actBox.dataset.count;
  }
 }
 const selected=get('portrait-selected');
 if(selected&&f){
  const dep=isDepFlight(f),route=stripRouteParts(f,dep),phase=f.held?'原地等待':f.phase==='exit'?'由 '+f.exitName+' 脫離':f.phase==='holding'?(f.holdFix||'SPICA')+' '+(f.holdAltFt||(f.holdFix==='SANDY'?3000:4000))+'\'':phaseLabel(f);
  const tx=f.busy>game.time;
  const seatText=tx?'通話':f.handoff?(f.owner+'→'+f.handoff.to):f.owner;
  const modelText=f.model;
  const fixText=dep
   ?(f.phase==='gate'?'待放行':(f.holdName?(f.rwy||'06')+'/'+f.holdName:(f.rwy?'RWY '+f.rwy:'CUBON 1A')))
   :(f.phase==='holding'?(f.holdFix||'SPICA'):f.phase==='approach'?(f.visualApproach?'VIS '+(f.rwy||'06'):(f.rwy==='24'?'ILS 24':'ILS 06')):f.exitName&&['roll','exit','vacated','parking','parked'].includes(f.phase)?(f.rwy||'06')+'/'+f.exitName:'CUBON 1C');
  const fixTimeText=`${f.actualTime!==null?(dep?'ATD':'ATA'):(dep?'ETD':'ETA')} ${wallClock(f.actualTime!==null?f.actualTime:(f.sched??0))}`;
  const signature=[f.id,dep,modelText,route.city,route.code,fixText,fixTimeText,phase,seatText,f.owner,tx].join('|');
  if(selected.dataset.signature!==signature){
   selected.dataset.signature=signature;
   selected.className='portrait-only efsts-card '+(dep?'dep':'arr')+(tx?' talking':'');
   selected.innerHTML=`<div class="efsts-cell efsts-call"><div class="efsts-id-row"><strong class="strip-id">${f.id}</strong><span class="strip-model">${modelText}</span></div><div class="strip-route"><span class="strip-dir">${dep?'往':'自'}</span><span class="strip-city">${route.city}</span><span class="strip-icao">${route.code}</span></div></div><div class="efsts-cell efsts-fix"><div class="efsts-fix-main">${fixText}</div><div class="efsts-fix-time">${fixTimeText}</div></div><div class="efsts-cell efsts-stat"><div class="strip-phase">${phase}</div><span class="strip-seat s-${f.owner}">${seatText}</span></div>`;
  }
 }
 const badge=get('portrait-camera-label');
 if(badge){const label='視角 '+camera.viewMode+'|'+(f?.id||'');if(badge.dataset.label!==label){badge.dataset.label=label;badge.replaceChildren();for(const text of ['視角 '+camera.viewMode,f?.id||'']){const el=document.createElement('span');el.textContent=text;badge.append(el);}}}
 const viewTray=get('portrait-view-tray');
 const curViewMode=typeof camera!=='undefined'?camera.viewMode:0;
 for(const tray of [viewTray,get('desktop-view-tray')]){
  if(!tray)continue;
  for(const vb of tray.querySelectorAll('button[data-view]')){
   const m=Number(vb.dataset.view);
   vb.setAttribute('aria-pressed',String(curViewMode===m));
   if(m===1||m===2)vb.disabled=!!get('view-'+m)?.disabled;
  }
 }
 get('strip-dock').classList.remove('portrait-actions-open');
 if(mobileGlassHud()&&get('radar-panel')?.classList.contains('mobile-open')&&f&&lastRadarAutoSelected!==game.selected){
  lastRadarAutoSelected=game.selected;
  syncPortraitRadarToFlight(f);
 }
 revealSelectedPortraitFlight();
 positionStripActions();
 if(selectFlipLayout){
  animateStripFlip(selectFlipLayout,260);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   for(const idx of [prevSelected,game.selected]){
    const el=get('strip-'+idx);
    const prevRect=el&&selectFlipLayout.get(el);
    if(!el||!prevRect||el.style.display==='none')continue;
    const nextH=el.getBoundingClientRect().height;
    if(Math.abs(nextH-prevRect.height)>1){
     el.animate?.(
      [{height:prevRect.height+'px',minHeight:prevRect.height+'px',overflow:'hidden'},{height:nextH+'px',minHeight:nextH+'px',overflow:'hidden'}],
      {duration:260,easing:'cubic-bezier(.22,1,.36,1)'}
     );
    }
   }
  }
  animateLandscapeActionsStretch(actBox);
  lastLandscapeActionsKey=actions.length?actionsContentKey:'';
 }else if(actionsUpdated&&actionsFlipTops){
  animateStripFlip(actionsFlipTops,240);
  if(actions.length&&actionsContentKey!==lastLandscapeActionsKey){
   animateLandscapeActionsStretch(actBox);
  }
  lastLandscapeActionsKey=actions.length?actionsContentKey:'';
 }
 lastAnimatedSelected=game.selected;
 if(game.events.length>lastEventCount){
  const newest=game.events[game.events.length-1];
  if(newest&&newest.who!==game.seat&&newest.channel!=='協調'){
   const checkIn=newest.text.includes('報到')||newest.text.includes('請求')||newest.text.includes('申請')||newest.text.includes('request');
   if(globalThis.AirportAudio?.playRadioRx)globalThis.AirportAudio.playRadioRx(newest.channel,checkIn);
   else ping(newest.text.includes('報到')?880:740,.08,.035);
  }
  lastEventCount=game.events.length;
 }
 if(changed('log',game.events.length)){
  for(let idx=lastMarqueeIdx;idx<game.events.length;idx++){
   const e=game.events[idx];
   if(e.channel==='協調')continue;
   if(e.who==='ATIS'){showAtisBar(e.text,e.dur);continue;}
   const ch=['TWR','GND','APP'].includes(e.channel)?e.channel:(e.who==='TWR'||e.who==='GND'||e.who==='APP'?e.who:null);
   if(!ch)continue;
   persistentMessages[ch]=e.text;
   portraitMessageTiming[ch]={id:idx,start:e.simTime??e.time??game.time,dur:e.dur??radioDur(e.text)};
   const visMs=Math.max(4800,((e.dur??radioDur(e.text))*1000)/Math.max(1,game.rate)+3200);
   portraitRadioVisibleUntil[ch]=performance.now()+visMs;
   clearTimeout(portraitRadioTimers[ch]);portraitRadioTimers[ch]=null;
   clearTimeout(portraitRadioFadeTimers[ch]);portraitRadioFadeTimers[ch]=null;
   const chRow=get('ch-msg-'+ch)?.closest('.ch-row');
   if(chRow){
    const wasHidden=!chRow.classList.contains('portrait-live')||chRow.classList.contains('portrait-fading');
    chRow.classList.remove('portrait-fading');
    if(mobileGlassHud()&&wasHidden)chRow.parentElement?.prepend(chRow);
   }
   portraitRadioTimers[ch]=setTimeout(()=>{
    portraitRadioTimers[ch]=null;
    const row=get('ch-msg-'+ch)?.closest('.ch-row');
    if(!row||!mobileGlassHud()){restorePortraitMessages();return;}
    row.classList.add('portrait-fading');
    portraitRadioFadeTimers[ch]=setTimeout(()=>{
     portraitRadioFadeTimers[ch]=null;
     row.classList.remove('portrait-fading');
     restorePortraitMessages();
    },440);
   },visMs);
   marqueeQueue[ch].push({text:e.text,dur:e.dur});
   playNextMarquee(ch);
  }
  lastMarqueeIdx=game.events.length;
 }
 restorePortraitMessages();
}
function drawSmrScope(rCtx,w,h,{showPlanes,hitsOut,tagMem,compact=false,portrait=false}){
 const padding=compact?12:24;
 const topPad=portrait?(portraitSceneLayout.matches?46:18):padding,botPad=portrait?18:padding+12;
 // In portrait, gently compress the empty western half of RWY 06 (x < 720) so terminal/aprons/taxiways are ~33% larger.
 const mapX=x=>portrait&&x<720?720-(720-x)*0.45:x;
 const xSpan=portrait?1290:1720,xMid=portrait?1024:840;
 const sk=portrait?Math.min((w-padding*2)/540,(h-topPad-botPad)/xSpan):Math.min((w-padding)/1720,(h-padding-12)/560);
 const yCenter=portrait?topPad+(h-topPad-botPad)/2:h/2;
 const sp=([x,z])=>portrait
  ?[w/2-(z-415)*sk,yCenter+(mapX(x)-xMid)*sk]
  :[w/2+(x-840)*sk,h/2+(z-420)*sk];
 const sPoly=(pts,fill,stroke)=>{
  rCtx.beginPath();pts.forEach((p,i)=>i?rCtx.lineTo(...sp(p)):rCtx.moveTo(...sp(p)));rCtx.closePath();
  if(fill){rCtx.fillStyle=fill;rCtx.fill()}if(stroke){rCtx.strokeStyle=stroke;rCtx.stroke()}
 };
 const sLine=(points,color,width=1,dash=[])=>{
  rCtx.save();rCtx.strokeStyle=color;rCtx.lineWidth=width;rCtx.setLineDash(dash);
  rCtx.beginPath();points.forEach((point,i)=>i?rCtx.lineTo(...sp(point)):rCtx.moveTo(...sp(point)));
  rCtx.stroke();rCtx.restore();
 };
 const sLabel=(text,point,color='#b7d6dc',background='#102a33',fontSize=10)=>{
  rCtx.save();rCtx.font='bold '+fontSize+'px Consolas,monospace';rCtx.textAlign='center';
  const width=rCtx.measureText(text).width+10;
  const [sx,sy]=sp(point),x=Math.max(width/2+3,Math.min(w-width/2-3,sx)),y=Math.max(12,Math.min(h-12,sy));
  rCtx.fillStyle=background;rCtx.fillRect(x-width/2,y-9,width,16);
  rCtx.fillStyle=color;rCtx.fillText(text,x,y+3);rCtx.restore();
 };
 rCtx.fillStyle='#081822';rCtx.fillRect(0,0,w,h);
 const shore=[];
 for(let x=-1200;x<=3200;x+=40)shore.push([x,coastLine(x)]);
 sPoly([[-1200,-2000],[3200,-2000],...shore.slice().reverse()],'#15302a',null);
 // Technical radar grid subtly overlaid on both sea and land
 rCtx.save();rCtx.strokeStyle='rgba(105,190,180,.08)';rCtx.lineWidth=.6;
 for(let x=24;x<w;x+=30){rCtx.beginPath();rCtx.moveTo(x,0);rCtx.lineTo(x,h);rCtx.stroke();}
 for(let y=24;y<h;y+=30){rCtx.beginPath();rCtx.moveTo(0,y);rCtx.lineTo(w,y);rCtx.stroke();}
 rCtx.restore();
 // Extended continuous coastline from top edge to bottom edge
 rCtx.strokeStyle='#32756a';rCtx.lineWidth=1.3;rCtx.beginPath();
 for(let i=0;i<shore.length;i++){const [sx,sy]=sp(shore[i]);i?rCtx.lineTo(sx,sy):rCtx.moveTo(sx,sy)}
 rCtx.stroke();
 // Aprons, terminal & runway 06-24 + taxiways.
 sPoly([[1068,376],[1236,375],[1240,443],[1064,444]],'#142e38','#2f5e69');
 sPoly([[1268,404],[1288,375],[1365,374],[1386,404],[1386,442],[1268,443]],'#142e38','#2f5e69');
 sPoly([[1422,368],[1586,357],[1592,396],[1612,405],[1634,432],[1636,441],[1400,442],[1400,416],[1422,404]],'#142e38','#2f5e69');
 sPoly([[1442,350],[1570,332],[1576,366],[1441,378]],'#224958','#6295a3');
 sPoly([[762,437],[1618,432],[1622,450],[762,455]],'#183843','#386e78');
 for(const tx of [780,1027,1409,1628]){
  sPoly([[tx-8,443],[tx+8,443],[tx+8,536],[tx-8,536]],'#183843','#386e78');
 }
 const runwayStart=29,runwayEnd=1640;
 const runwaySlope=(rx(runwayEnd)-rx(runwayStart))/(runwayEnd-runwayStart);
 const normalLength=Math.hypot(runwaySlope,1);
 const runwayEdge=(x,side)=>[x-side*13*runwaySlope/normalLength,rx(x)+side*13/normalLength];
 const rwyBusy=!!game.runway;
 const rwyApp=!rwyBusy&&game.planes.some(p=>p.phase==='approach'&&p.land);
 const rwyActive=rwyBusy||rwyApp;
 rCtx.save();
 if(rwyActive){
  rCtx.shadowColor=rwyBusy?'rgba(255,82,82,.75)':'rgba(247,165,56,.75)';
  rCtx.shadowBlur=14;
 }
 rCtx.lineWidth=rwyActive?2:1.2;
 sPoly([runwayEdge(runwayStart,-1),runwayEdge(runwayEnd,-1),runwayEdge(runwayEnd,1),runwayEdge(runwayStart,1)],'#223842',rwyBusy?'#ff6b6b':rwyApp?'#f7a538':'#98b8be');
 rCtx.restore();
 rCtx.strokeStyle='#a2ddd2';rCtx.lineWidth=1.2;rCtx.setLineDash([6,5]);rCtx.beginPath();
 rCtx.moveTo(...sp([286,rx(286)]));rCtx.lineTo(...sp([1639,rx(1639)]));rCtx.stroke();rCtx.setLineDash([]);
 sLine([[762,446],[1618,441]],'#bda775',1.1);
 for(const tx of [780,1027,1409,1628]){
  sLine([[tx,444],[tx,rx(tx)-21]],'#bda775',1);
  if(rwyActive){
   rCtx.save();rCtx.shadowColor='#ff4d4f';rCtx.shadowBlur=7;
   sLine([[tx-9,rx(tx)-28],[tx+9,rx(tx)-28]],'#ff5252',2.4);
   rCtx.restore();
  }else{
   for(const dz of [-2,2])sLine([[tx-8,rx(tx)-28+dz],[tx+8,rx(tx)-28+dz]],'#e7bb65',1.2);
  }
 }
 for(const tx of [286,1590]){
  for(const offset of [-9,-4.5,4.5,9]){
   sLine([[tx-6,rx(tx)+offset],[tx+6,rx(tx)+offset]],'#d1e1df',Math.max(1,sk*2));
  }
  sLine([[tx,rx(tx)-12],[tx,rx(tx)+12]],'#d1e1df',1);
 }
 for(let stand=1;stand<=6;stand++){
  const x=RCBS_LAYOUT.standX(stand),z=RCBS_LAYOUT.standParkZ(stand);
  sLine([[x+11,442],[x,426],[x,z]],'#698b8f',.9);
  sLine([[x-5,z],[x+5,z]],'#a8bdb5',1);
  rCtx.save();rCtx.fillStyle='#d1e4e7';rCtx.font='bold 9px Consolas,monospace';rCtx.textAlign='center';rCtx.textBaseline='middle';
  rCtx.fillText(String(stand),...sp([x,362-(x-1442)*.117]));rCtx.restore();
 }
 sLabel('06',[170,rx(170)+48],'#f4f6e7','#243b45',11);
 sLabel('24',[1545,rx(1545)+48],'#f4f6e7','#243b45',11);
 if(!portrait){
  rCtx.save();
  const compassX=w-25,compassY=26;
  rCtx.strokeStyle='#8ebbc2';rCtx.fillStyle='#b6d7dc';rCtx.lineWidth=1.2;
  rCtx.beginPath();rCtx.moveTo(compassX,compassY+6);rCtx.lineTo(compassX,compassY-6);rCtx.stroke();
  rCtx.beginPath();rCtx.moveTo(compassX,compassY-8);rCtx.lineTo(compassX-3,compassY-2);rCtx.lineTo(compassX+3,compassY-2);rCtx.closePath();rCtx.fill();
  rCtx.font='bold 10px Consolas,monospace';rCtx.textAlign='center';rCtx.fillText('N',compassX,compassY+18);
  rCtx.restore();
 }
 if(previewRoute?.legs?.length){
  rCtx.save();rCtx.strokeStyle='#4af1c6';rCtx.lineWidth=2.3;rCtx.setLineDash([6,4]);rCtx.lineDashOffset=-game.time*18;
  rCtx.beginPath();rCtx.moveTo(...sp([previewRoute.origin[0],previewRoute.origin[1]]));
  let lastPt=previewRoute.origin;
  for(const l of previewRoute.legs){
   const [tx,ty]=sp([l[0][0],l[0][1]]);
   if(l[2]){const [cx,cy]=sp([l[2][0],l[2][1]]);rCtx.quadraticCurveTo(cx,cy,tx,ty);}
   else rCtx.lineTo(tx,ty);
   lastPt=l[0];
  }
  rCtx.stroke();rCtx.setLineDash([]);
  const [ex,ey]=sp([lastPt[0],lastPt[1]]);
  rCtx.fillStyle='rgba(74,241,198,0.24)';rCtx.beginPath();rCtx.arc(ex,ey,6,0,2*Math.PI);rCtx.fill();
  rCtx.strokeStyle='#4af1c6';rCtx.lineWidth=1.5;rCtx.beginPath();rCtx.arc(ex,ey,6,0,2*Math.PI);rCtx.stroke();
  rCtx.restore();
 }
 for(const [label,x,z] of [['N',920,425],['D',780,488],['C',1027,488],['B',1409,488],['A',1628,488]])sLabel(label,[x,z],'#f4ce77','#0f232c');
 if(!compact){
  rCtx.fillStyle='#5e999e';rCtx.font='10px Consolas,monospace';
  rCtx.fillText('RCBS SMR · 機場地面監視雷達',10,h-10);
 }
 hitsOut.length=0;
 if(showPlanes){
  const smrPlanes=[];
  game.planes.forEach((p,i)=>{
   if(p.moveAfter&&p.moveAfter>game.time)return;
   const {position,heading}=radarTracks[i];
   const [px0,py0,pz0]=position;
   if(px0<-200||px0>1900||py0<100||py0>720)return;
   const [x,y]=sp([px0,py0]);
   const altFt=Math.max(0,Math.round(pz0*sceneFeet/100)*100);
   const code=String(Math.max(0,Math.round(pz0*sceneFeet/100))).padStart(3,'0');
   hitsOut.push({x,y,i,altFt,code});
   const dep=isDepFlight(p);
   const col=dep?'#38bdf8':'#f7ba46';
   const suffix=p.holdName?(' · '+p.holdName):(p.exitName&&['roll','exit','vacated','parking'].includes(p.phase)?(' · '+p.exitName):'');
   smrPlanes.push({p,i,x,y,col,label:p.id+suffix,vx:portrait?-Math.sin(heading):Math.cos(heading),vy:portrait?Math.cos(heading):Math.sin(heading)});
  });
  for(const {p,i,x,y,col,vx,vy} of smrPlanes){
   if(i===game.selected){
    rCtx.save();rCtx.strokeStyle='#eef8ff';rCtx.lineWidth=1.4;rCtx.beginPath();rCtx.arc(x,y,7.5,0,2*Math.PI);rCtx.stroke();rCtx.restore();
   }
   rCtx.strokeStyle=col;rCtx.lineWidth=1.6;
   rCtx.beginPath();rCtx.moveTo(x,y);rCtx.lineTo(x+vx*13,y+vy*13);rCtx.stroke();
   rCtx.fillStyle=col;rCtx.beginPath();rCtx.arc(x,y,3.8,0,2*Math.PI);rCtx.fill();rCtx.lineWidth=1;
  }
  const smrPlaced=[];
  for(const {p,i,x,y,col,label,vx,vy} of smrPlanes){
   const sel=i===game.selected;
   const [bx,by]=placeRadarTag(rCtx,x,y,w,h,vx,vy,label,smrPlanes,smrPlaced,tagMem);
   rCtx.save();
   rCtx.font=(sel?'bold ':'600 ')+'10.5px Consolas,monospace';
   const tw=rCtx.measureText(label).width;
   const lx=bx+(bx>x?-3:tw+3),ly=by-3,ld=Math.hypot(lx-x,ly-y);
   if(ld>9){
    rCtx.strokeStyle='rgba(200,228,236,.32)';rCtx.lineWidth=0.8;
    rCtx.beginPath();rCtx.moveTo(x+(lx-x)*7/ld,y+(ly-y)*7/ld);rCtx.lineTo(lx,ly);rCtx.stroke();
   }
   rCtx.lineWidth=3;rCtx.strokeStyle='rgba(9,24,32,.9)';rCtx.lineJoin='round';
   rCtx.strokeText(label,bx,by);
   rCtx.fillStyle=sel?'#fff8e1':col;rCtx.fillText(label,bx,by);
   rCtx.restore();
  }
 }
}
let radarSession,radarTracks=[],nextRadarSample=0,radarDisplayState;
function radarUrgent(plane){
 return plane.handoff?.stage==='reported'||(plane.phase==='approach'&&plane.owner==='APP'&&plane.path.length<=2);
}
function drawRadar(force=true){
 const now=performance.now();
 const newSession=radarSession!==game;
 const sample=newSession||(!game.paused&&now>=nextRadarSample);
 if(sample){
  radarSession=game;
  radarTracks=game.planes.map(p=>({
   position:p.position.slice(),heading:p.heading,next:p.path[0]?.to?.slice()
  }));
  nextRadarSample=now+1000;
 }
 const state=[game.selected,game.conflict?.msg,...game.planes.map(radarUrgent)].join('|');
 if(!force&&!sample&&state===radarDisplayState)return;
 radarDisplayState=state;
 drawSmallRadar();
 drawBigRadar();
}
function drawSmallRadar(){
 const rc=get('radar-view');
 if(!rc)return;
 const w=rc.clientWidth,h=rc.clientHeight;
 if(!w||!h)return;
 const dpr=Math.min(devicePixelRatio,2);
 if(rc.width!==Math.round(w*dpr)||rc.height!==Math.round(h*dpr)){rc.width=Math.round(w*dpr);rc.height=Math.round(h*dpr)}
 const rCtx=rc.getContext('2d');
 rCtx.setTransform(dpr,0,0,dpr,0,0);
 rCtx.clearRect(0,0,w,h);
 const mobileRadar=(mobileSceneLayout.matches||portraitSceneLayout.matches)&&!!get('mobile-controls');
 if(radarMode==='smr'){
  drawSmrScope(rCtx,w,h,{showPlanes:true,hitsOut:radarHits,tagMem:radarTagOffset,compact:true,portrait:!mobileSceneLayout.matches});
 }else{
  const routes={arr06:get('rt-arr06').checked,arr24:get('rt-arr24').checked,dep06:get('rt-dep06').checked,dep24:get('rt-dep24').checked,ga06:get('rt-ga06').checked,ga24:get('rt-ga24').checked};
  get('radar-panel').querySelectorAll('input[data-source]').forEach(input=>{input.checked=get(input.dataset.source).checked;});
  drawTmaScope(rCtx,w,h,{showRoutes:mobileRadar&&get('big-show-routes').checked?routes:false,showFixes:mobileRadar&&get('big-show-fixes').checked,showPlanes:!mobileRadar||get('big-show-planes').checked,hitsOut:radarHits,tagMem:radarTagOffset,compact:false,showDescription:false,fullWindow:mobileRadar,fadeMainland:true});
 }
 updateRadarTip();
}
function drawBigRadar(){
 const modal=get('radar-modal'),rc=get('radar-big-view');
 if(!modal?.classList.contains('show')||!rc)return;
 const w=rc.clientWidth,h=rc.clientHeight;
 if(!w||!h)return;
 const dpr=Math.min(devicePixelRatio,2);
 if(rc.width!==Math.round(w*dpr)||rc.height!==Math.round(h*dpr)){rc.width=Math.round(w*dpr);rc.height=Math.round(h*dpr)}
 const bCtx=rc.getContext('2d');
 bCtx.setTransform(dpr,0,0,dpr,0,0);
 bCtx.clearRect(0,0,w,h);
 const showPlanes=get('big-show-planes')?.checked??true;
 if(bigRadarMode==='smr'){
  drawSmrScope(bCtx,w,h,{showPlanes,hitsOut:bigRadarHits,tagMem:bigRadarTagOffset});
 }else{
  drawTmaScope(bCtx,w,h,{
   showRoutes:{
    arr06:get('rt-arr06')?.checked??true,
    arr24:get('rt-arr24')?.checked??true,
    dep06:get('rt-dep06')?.checked??true,
    dep24:get('rt-dep24')?.checked??true,
    ga06:get('rt-ga06')?.checked??true,
    ga24:get('rt-ga24')?.checked??true
   },
   showFixes:get('big-show-fixes')?.checked??true,
   showPlanes,
   hitsOut:bigRadarHits,
   tagMem:bigRadarTagOffset
  });
 }
}
let radarTerrainLayer;
function drawTmaScope(rCtx,w,h,{showRoutes,showFixes,showPlanes,hitsOut,tagMem,compact=false,showDescription=true,fullWindow=false,fadeMainland=false}){
 const portraitShift=fullWindow&&portraitSceneLayout.matches;
 const k=portraitShift?Math.min((w-36)/48,(h-116)/40):fullWindow?Math.min((w-40)/48,(h-40)/40):compact?Math.min((w-18)/48,(h-24)/43):Math.min((w-28)/44,(h-38)/40);
 const centerNorth=compact?-16.5:-11.5;
 const originX=fullWindow?w-45-fixes.CUBON[0]*k:w/2-11.5*k;
 const originY=portraitShift?h-82+fixes.CUBON[1]*k:fullWindow?h-40+fixes.CUBON[1]*k:h/2+centerNorth*k;
 const px=([e,n])=>[originX+e*k,originY-n*k];
 const [ox,oy]=px([0,0]);
 function poly(points,fill,stroke,ctx=rCtx){
  ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...px(p)):ctx.moveTo(...px(p)));ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}
 }
 // Kinmen TMA boundary & SMAC sectors (Teal Glass).
 rCtx.lineWidth=1;rCtx.setLineDash([6,4]);
 poly([[-14,-4],[-6,8],[6,8],[28,-6],[16,-24],[-8,-17]],null,'#2c5d66');
 rCtx.setLineDash([]);
 rCtx.strokeStyle='#254f59';
 for(let r=10;r<=40;r+=10){
  rCtx.beginPath();rCtx.arc(ox,oy,k*r,0,2*Math.PI);rCtx.stroke();
 }
 // Mainland China (Xiamen, Dadeng, Xiaodeng, Weitou, Wuyu) real OSM vectors when available.
 if(typeof KINMEN_OSM!=='undefined'&&KINMEN_OSM.radarMainland?.length){
  if(compact||fullWindow||fadeMainland){
   radarTerrainLayer??=document.createElement('canvas');
   const {a:dpr}=rCtx.getTransform();
   radarTerrainLayer.width=Math.round(w*dpr);
   radarTerrainLayer.height=Math.round(h*dpr);
   const terrain=radarTerrainLayer.getContext('2d');
   terrain.setTransform(dpr,0,0,dpr,0,0);
   for(const ml of KINMEN_OSM.radarMainland)poly(ml,'#17353e','#244e59',terrain);
   // Fade only mainland polygons at the vector dataset's clipped edges.
   const horizontal=terrain.createLinearGradient(px([-25,0])[0],0,px([20,0])[0],0);
   const vertical=terrain.createLinearGradient(0,px([0,18])[1],0,px([0,-13])[1]);
   terrain.globalCompositeOperation='destination-in';
   for(const [mask,start,end] of [[horizontal,.12,.88],[vertical,.15,.9]]){
    mask.addColorStop(0,'transparent');
    mask.addColorStop(start,'black');
    mask.addColorStop(end,'black');
    mask.addColorStop(1,'transparent');
    terrain.fillStyle=mask;
    terrain.fillRect(0,0,w,h);
   }
   rCtx.drawImage(radarTerrainLayer,0,0,w,h);
  }else{
   for(const ml of KINMEN_OSM.radarMainland)poly(ml,'#17353e','#244e59');
  }
 }else if(typeof KINMEN_DEM!=='undefined'){
  const {e0,n0,de,dn,cols,rows,data}=KINMEN_DEM;
  rCtx.fillStyle='#17353e';
  for(let r=0;r<rows-1;r++)for(let c=0;c<cols-1;c++){
   const e=e0+c*de,n=n0+r*dn;
   if(e>=-12.0&&e<=8.2&&n>=-3.3&&n<=6.2&&!(e<-8.5&&n>-0.4)&&!(e>-4.0&&n>6.0))continue;
   if(data[r*cols+c]<=.5)continue;
   const [x0,y0]=px([e,n+dn]),[x1,y1]=px([e+de,n]);
   rCtx.beginPath();rCtx.moveTo(x0,y0);rCtx.lineTo(...px([e+de,n+dn]));rCtx.lineTo(x1,y1);rCtx.lineTo(...px([e,n]));rCtx.closePath();rCtx.fill();
  }
  // Seamless Fujian coastal extension beyond KINMEN_DEM bounds (preserving Xiamen as an island separated by Xiamen West Harbor).
  poly([[13.8,6.6],[15.2,6.8],[16.6,8.2],[18.5,7.6],[20.2,6.4],[22.0,7.4],[24.5,9.8],[28.5,13.5],[36.0,18.5],[46.0,22.0],[-28.0,22.0],[-28.0,11.8],[13.8,11.8]],'#17353e',null);
  poly([[-15.8,0.8],[-16.8,1.6],[-16.8,3.8],[-15.8,4.8]],'#17353e',null);
  poly([[-15.8,8.4],[-18.2,7.6],[-18.6,2.8],[-18.2,1.2],[-16.0,-1.8],[-17.5,-2.5],[-19.0,-5.5],[-21.5,-9.5],[-24.5,-14.5],[-28.0,-19.0],[-28.0,12.0],[-15.8,12.0]],'#17353e',null);
 }
 // Kinmen Island & Lieyu coastline (real OSM vectors when available) + RCBS runway axis.
 const radarCoasts=typeof KINMEN_OSM!=='undefined'&&KINMEN_OSM.radarIslands?.length
  ?KINMEN_OSM.radarIslands
  :[
   [[-4.8,.2],[-2.5,2.8],[-.2,3.2],[3.6,3.6],[4.2,1.8],[2.2,.3],[.4,-.3],[-1.2,-.7]],
   [[-6.8,-1.3],[-5.2,-1.6],[-5.5,-.3],[-6.7,-.4]]
  ];
 for(const coast of radarCoasts)poly(coast,'#1d444d','#4ea899');
 rCtx.strokeStyle='#2c5d66';rCtx.beginPath();rCtx.arc(...px([0,1.0]),k*4.2,0,2*Math.PI);rCtx.stroke();
 if(!compact&&!fullWindow){
  rCtx.fillStyle='#5e999e';rCtx.font='10px Consolas,monospace';
  rCtx.fillText('2000',ox-12,oy-k*2.4);rCtx.fillText('1500',ox-k*6.5,oy+k*4.5);
 }
 function path(points,color,dashed){
  rCtx.strokeStyle=color;rCtx.setLineDash(dashed?[4,4]:[]);rCtx.beginPath();
  points.forEach((p,i)=>i?rCtx.lineTo(...px(p)):rCtx.moveTo(...px(p)));rCtx.stroke();rCtx.setLineDash([]);
 }
 rCtx.lineWidth=2.2;path([[-0.85,-0.42],[0.75,0.38]],'#b4ebe0',false);rCtx.lineWidth=1;
 // Final Approach Course with 5NM & 10NM distance ticks for active RWY 06
 rCtx.save();
 rCtx.strokeStyle='rgba(247,186,70,.42)';rCtx.lineWidth=1.1;rCtx.setLineDash([5,4]);
 rCtx.beginPath();rCtx.moveTo(...px([-0.85,-0.42]));rCtx.lineTo(...px([-11.5,-5.75]));rCtx.stroke();rCtx.setLineDash([]);
 for(const nm of [5,10]){
  const [tx,ty]=px([-nm*0.894,-nm*0.447]);
  rCtx.strokeStyle='rgba(247,186,70,.75)';rCtx.lineWidth=1.2;
  rCtx.beginPath();rCtx.moveTo(tx-3,ty+5);rCtx.lineTo(tx+3,ty-5);rCtx.stroke();
  rCtx.fillStyle='rgba(255,215,130,.82)';rCtx.font='bold 8.5px Consolas,monospace';
  rCtx.fillText(nm+'NM',tx-12,ty+14);
 }
 rCtx.restore();
 if(showRoutes){
  const rt=typeof showRoutes==='object'?showRoutes:{arr06:true,arr24:true,dep06:true,dep24:true,ga06:true,ga24:true};
  const curve=(pts,col)=>{
   rCtx.strokeStyle=col;rCtx.setLineDash([4,4]);rCtx.beginPath();
   rCtx.moveTo(...px(pts[0]));
   for(let i=1;i<pts.length;i++){
    const pt=pts[i];
    if(pt.ctrl)rCtx.quadraticCurveTo(...px(pt.ctrl),...px(pt.to));
    else rCtx.lineTo(...px(pt));
   }
   rCtx.stroke();rCtx.setLineDash([]);
  };
  if(rt.arr06){
   rCtx.fillStyle='rgba(94,234,212,0.08)';rCtx.beginPath();
   rCtx.moveTo(...px([-.61,-.31]));rCtx.lineTo(...px([-8.5,-3.0]));rCtx.lineTo(...px([-7.6,-5.1]));rCtx.closePath();rCtx.fill();
   curve([fixes.CUBON,fixes.SPICA,{to:fixes.SKIRT,ctrl:[-10.2,-5.5]},fixes.RCBS],'rgba(94,234,212,0.58)');
  }
  if(rt.arr24){
   curve([fixes.CUBON,fixes.POSTY,fixes.MELOG,{to:fixes.INDOK,ctrl:[8.8,0.6]},fixes.RCBS],'rgba(56,189,248,0.58)');
   path([fixes.SANDY,fixes.AMTIK,fixes.MELOG],'rgba(56,189,248,0.32)',true);
  }
  if(rt.dep06){
   curve([[0.75,0.38],{to:[16.72,-7.77],ctrl:[5.5,2.2]},[27.12,-19.66],fixes.CUBON],'rgba(251,191,36,0.52)');
  }
  if(rt.dep24){
   curve([[-0.85,-0.42],{to:[-4.64,-8.09],ctrl:[-4.5,-2.2]},fixes.SANDY,fixes.CUBON],'rgba(251,146,60,0.52)');
  }
  if(rt.ga06){
   curve([[0.75,0.38],[2.5,1.1],{to:fixes.SANDY,ctrl:[8,1]},fixes.SPICA,{to:fixes.SKIRT,ctrl:[-10.2,-5.5]},fixes.RCBS],'rgba(251,113,133,0.62)');
  }
  if(rt.ga24){
   curve([[-0.85,-0.42],[-2.2,-1.0],{to:fixes.SANDY,ctrl:[-4.2,-5.8]},fixes.AMTIK,fixes.MELOG,{to:fixes.INDOK,ctrl:[8.8,0.6]},fixes.RCBS],'rgba(192,132,252,0.62)');
  }
 }
 if(showFixes){
  // North-side terrain obstacles (per 120-ILS RWY06 / 180-SMAC).
  rCtx.font='9px Consolas,monospace';
  if(!fullWindow){
   for(const [oe,on,elev] of [[1.3,1.2,"445'"],[1.9,1.8,"551'"],[2.3,2.3,"932'"]]){
    const [x,y]=px([oe,on]);rCtx.strokeStyle='#68b0a8';
    rCtx.beginPath();rCtx.moveTo(x-3,y+2);rCtx.lineTo(x,y-3);rCtx.lineTo(x+3,y+2);rCtx.stroke();
    rCtx.fillStyle='#8fd4c6';rCtx.fillText(elev,x+4,y+2);
   }
  }
  rCtx.font='10px Consolas,monospace';rCtx.textAlign='left';
  for(const [name,p] of Object.entries({...fixes,FAP_06:[-3.49,-1.75],FAP_24:[3.25,1.33],BS001:[16.72,-7.77],BS002:[-4.64,-8.09],INDIA:[27.12,-19.66]})){
   const [x,y]=px(p);rCtx.strokeStyle='#68b0a8';rCtx.beginPath();rCtx.moveTo(x,y-4);rCtx.lineTo(x-4,y+3);rCtx.lineTo(x+4,y+3);rCtx.closePath();rCtx.stroke();
   rCtx.fillStyle='#a7dad4';
   if(fullWindow&&name==='RCBS')continue;
   if(name==='AMTIK')rCtx.fillText(name,x+6,y-2);
   else if(name==='MELOG')rCtx.fillText(name,x-36,y+11);
   else rCtx.fillText(name,x+6,y+10);
  }
 }
 if(previewRoute?.legs?.length){
  rCtx.save();rCtx.strokeStyle='#5eead4';rCtx.lineWidth=2;rCtx.setLineDash([5,4]);rCtx.lineDashOffset=-game.time*18;
  rCtx.beginPath();rCtx.moveTo(...px(radarPoint(...previewRoute.origin)));
  let lastPt=previewRoute.origin;
  for(const l of previewRoute.legs){
   rCtx.lineTo(...px(radarPoint(...l[0])));
   lastPt=l[0];
  }
  rCtx.stroke();rCtx.setLineDash([]);
  const [ex,ey]=px(radarPoint(...lastPt));
  rCtx.strokeStyle='#5eead4';rCtx.lineWidth=1.5;rCtx.beginPath();rCtx.arc(ex,ey,5,0,2*Math.PI);rCtx.stroke();
  rCtx.restore();
 }
 if(!compact){
  rCtx.save();rCtx.font='10px Consolas,monospace';rCtx.textAlign='left';
  rCtx.lineWidth=3;rCtx.strokeStyle='#122a32';rCtx.fillStyle='#8bbfc2';
  for(let radius=10;radius<=40;radius+=10){
   const candidates=fullWindow
    ?[-Math.PI/4,Math.PI/4,Math.PI/2,0,-Math.PI/2,Math.PI,3*Math.PI/4].map(angle=>[ox+Math.cos(angle)*k*radius+3,oy+Math.sin(angle)*k*radius])
    :[[ox+k*radius*.71+3,oy-k*radius*.71]];
   const point=candidates.find(([x,y])=>x>=5&&x+32<=w-5&&y>=12&&y<=h-8);
   if(!point)continue;
   rCtx.strokeText(radius+'NM',...point);rCtx.fillText(radius+'NM',...point);
  }
  rCtx.restore();
 }
 if(!compact&&showDescription){
  rCtx.fillStyle='#5e999e';rCtx.font='10px Consolas,monospace';
  rCtx.fillText('N ↑　KINMEN TMA · SMAC (ft) · 10 NM',10,h-10);
 }
 hitsOut.length=0;
 if(showPlanes){
  const tmaPlanes=[];
  game.planes.forEach((p,i)=>{
   if(p.moveAfter&&p.moveAfter>game.time)return;
   if(!['arrival','holding','approach','missed','air'].includes(p.phase)&&!(p.phase==='departed'&&p.path.length))return;
   const {position,next:waypoint}=radarTracks[i];
   const pos=radarPoint(...position),[x,y]=px(pos);
   if(x<0||x>w||y<0||y>h)return;
   const altFt=Math.max(0,Math.round(position[2]*sceneFeet/100)*100);
   const code=String(Math.max(0,Math.round(position[2]*sceneFeet/100))).padStart(3,'0');
   hitsOut.push({x,y,i,altFt,code});
   const dep=isDepFlight(p);
   const col=dep?'#38bdf8':'#f7ba46';
   let vx=0,vy=0,trend='';
   if(p.path.length){
    const next=radarPoint(...p.path[0].to),dx=next[0]-pos[0],dy=next[1]-pos[1],d=Math.hypot(dx,dy);
    if(d>.01){vx=dx/d;vy=dy/d;rCtx.strokeStyle=col;rCtx.lineWidth=1.3;rCtx.beginPath();rCtx.moveTo(x,y);rCtx.lineTo(x+vx*18,y-vy*18);rCtx.stroke()}
    const dz=(p.path[0].to[2]-position[2])*sceneFeet;
    if(dz>80)trend='↑';else if(dz<-80)trend='↓';
   }
   const urgent=radarUrgent(p);
   if(urgent){rCtx.save();rCtx.strokeStyle='#ff5a5a';rCtx.lineWidth=1.5;rCtx.beginPath();rCtx.arc(x,y,10.5,0,2*Math.PI);rCtx.stroke();rCtx.restore();}
   if(i===game.selected){rCtx.save();rCtx.strokeStyle='#fff4cc';rCtx.lineWidth=1.3;rCtx.beginPath();rCtx.arc(x,y,7,0,2*Math.PI);rCtx.stroke();rCtx.restore();}
   rCtx.fillStyle=col;
   rCtx.beginPath();rCtx.moveTo(x,y-4.2);rCtx.lineTo(x+4.2,y);rCtx.lineTo(x,y+4.2);rCtx.lineTo(x-4.2,y);rCtx.closePath();rCtx.fill();
   tmaPlanes.push({p,i,x,y,vx,vy,col,line2:altFt>=100?(altFt+"'"+trend):'GND'});
  });
  const tmaPlaced=[];
  for(const {p,i,x,y,vx,vy,col,line2} of tmaPlanes){
   const sel=i===game.selected;
   const [bx,by]=placeRadarTag(rCtx,x,y,w,h,vx,-vy,p.id,tmaPlanes,tmaPlaced,tagMem,12);
   rCtx.save();
   rCtx.font=(sel?'bold ':'600 ')+'10.5px Consolas,monospace';
   const tw=Math.max(rCtx.measureText(p.id).width,rCtx.measureText(line2).width);
   const tx=Math.max(4,Math.min(w-tw-4,bx)),ty=Math.max(12,Math.min(h-18,by));
   const lx=tx+(tx>x?-2:tw+2),ly=ty+1,ld=Math.hypot(lx-x,ly-y);
   if(ld>8){
    rCtx.strokeStyle='rgba(200,228,236,.32)';rCtx.lineWidth=0.8;
    rCtx.beginPath();rCtx.moveTo(x+(lx-x)*6/ld,y+(ly-y)*6/ld);rCtx.lineTo(lx,ly);rCtx.stroke();
   }
   rCtx.lineWidth=3;rCtx.strokeStyle='rgba(9,24,32,.9)';rCtx.lineJoin='round';
   rCtx.strokeText(p.id,tx,ty);
   rCtx.fillStyle=sel?'#fff8e1':col;rCtx.fillText(p.id,tx,ty);
   rCtx.font='600 9.5px Consolas,monospace';
   rCtx.strokeText(line2,tx,ty+11);
   rCtx.fillStyle='rgba(195,218,228,.85)';rCtx.fillText(line2,tx,ty+11);
   rCtx.restore();
  }
 }
}
