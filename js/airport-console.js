const simClock=t=>Math.floor(t/60).toString().padStart(2,'0')+':'+Math.floor(t%60).toString().padStart(2,'0');
const wallClock=t=>{const m=9*60+20+Math.floor(t/60);return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');};
const uiCache=new Map(),radarTrails=new Map();
let soundOn=true,atcLang='zh',audioCtx=null,lastEventCount=0,lastMarqueeIdx=0,lastScoreCount=0,lastAlertMsg='',resultShown=false,previewRoute=null,savedViewBeforeHold=null,wasPausedBeforeTools=false;
const marqueeQueue={TWR:[],GND:[],APP:[],ACFT:[]},marqueePlaying={TWR:false,GND:false,APP:false,ACFT:false},marqueeHideTimer={TWR:null,GND:null,APP:null,ACFT:null};
let atisBarTimer=null;
function showAtisBar(text,durSec){
 const bar=get('atis-bar'),el=get('atis-bar-msg');
 if(!bar||!el||!text)return;
 clearTimeout(atisBarTimer);atisBarTimer=null;
 bar.classList.add('show');
 el.textContent=text;
 el.getAnimations?.().forEach(a=>a.cancel());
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
  if(marqueeQueue[ch].length){playNextMarquee(ch);return}
  marqueeHideTimer[ch]=setTimeout(()=>{
   el.closest('.ch-row')?.classList.remove('active');
   el.textContent='';
   marqueeHideTimer[ch]=null;
  },5000);
 };
 const anim=el.animate?.([{transform:`translateX(${trackW}px)`},{transform:`translateX(${endX}px)`}],{duration:dur,easing:'linear',fill:'forwards'});
 if(anim)anim.onfinish=finish;
 else finish();
}
function placeRadarTag(rCtx,x,y,w,h,vx,vy,id){
 rCtx.font='bold 11px Consolas,monospace';
 const tw=rCtx.measureText(id).width+2;
 const candidates=[[x+12,y-10],[x-12-tw,y-10],[x+12,y+14],[x-12-tw,y+14]];
 const score=([bx,by])=>{
  if(bx<6||bx+tw>w-6||by-11<6||by+6>h-18)return 1e9;
  const cx=bx+tw/2,cy=by;
  const distSym=Math.hypot(cx-x,cy-y);
  const dotVec=vx||vy?(cx-x)*vx+(cy-y)*vy:0;
  return (dotVec>0?40:0)-distSym;
 };
 candidates.sort((a,b)=>score(a)-score(b));
 const [bx,by]=candidates[0];
 return [clamp(bx,6,Math.max(6,w-tw-6)),clamp(by,14,Math.max(14,h-20)),tw];
}
function previewLegsFor(f,key){
 if(!f||f.position[2]*sceneFeet>=50)return null;
 if(key.startsWith('taxi')||key.startsWith('stand')||key==='lineup'||key==='lineupInt')return game.actionLegs(f,key);
 return null;
}
function ping(freq,dur=.07,vol=.04){
 if(!soundOn)return;
 try{
  audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
  const o=audioCtx.createOscillator(),g=audioCtx.createGain();
  o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(vol,audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+dur);
  o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+dur);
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
 if(game.done)return '關卡完成 · NB102、NB306 已離場交接，NB205、NB208 已停妥。';
 if(game.paused)return '模擬已暫停，可切席查看。';
 const h=f.handoff;
 if(h){
  const station=seats[h.to];
  if(h.stage==='tuning')return '機組正在轉至'+station.label+' '+station.freq+'，可切至該席等候報到。';
  return '機組已在 '+station.freq+' 呼叫，請由'+station.label+'接收報到。';
 }
 if(f.busy>game.time)return '無線電覆誦中…';
 if(game.seat!==f.owner)return '此機由 '+seats[f.owner].label+' 管制，可切席處理。';
 if(f.phase==='hold'&&game.seat==='TWR'&&game.planes[1].land)return 'NB205 已獲落地許可。等待其脫離，再給 NB102 回滑許可。';
 if(f.phase==='approach'&&game.seat==='TWR'&&game.runway)return '跑道由 '+game.runway+' 占用。等待釋放，或指示重飛。';
 if(f.phase==='hold'&&game.seat==='TWR'&&game.actions(f).length)return '回滑、迴轉與起飛至少占用跑道 75 模擬秒。請對照進場時間再決定。';
 if(game.actions(f).length)return '選擇指令；如要等待，可先處理另一班。';
 return {pushback:'正在後推至 N 滑行道，完成後請求滑行。',taxi:'滑行許可止於 '+(f.holdName||'D')+' 外；抵達後才可協調移交。',approach:f.land?'已核發落地許可。':'進場中，通過 '+(f.rwy==='24'?'INDOK':'SKIRT')+' 後開放移交塔臺。',backtrack:'正在滑行至 '+(f.rwy||'06')+' 跑道頭，迴轉對正後待命起飛。',turn:'正在對正 '+(f.rwy||'06')+' 跑道頭，對正後請核發起飛許可。',takeoff:'離地後請移交高雄近場。',roll:'落地滑跑，預計由 '+f.exitName+' 脫離。',exit:'機尾通過等待位置後才釋放跑道。',parking:'依指定路線滑回機位。',missed:'近場重新排序中。',departed:'離場任務完成。',parked:'抵達任務完成。'}[f.phase]||'依最後許可執行。';
}
function restartSession(){
 game=new AirportSession();
 game.setLang(atcLang);
 if(game.events[0]?.who==='ATIS')game.events[0].text=game.lastAtisText;
 game.rate=Number(get('rate')?.value||1);
 game.setWeather(get('weather')?.value||'morning');
 Object.assign(camera,planView);savedViewBeforeHold=null;previous=null;uiCache.clear();radarTrails.clear();
 lastEventCount=game.events.length;lastMarqueeIdx=0;lastScoreCount=0;lastAlertMsg='';resultShown=false;
 get('result-modal')?.classList.remove('show');
 get('tools-modal')?.classList.remove('show');
 get('alert-banner')?.classList.remove('show');
 if(get('score-toast'))get('score-toast').replaceChildren();
 game.planes.forEach((_,i)=>{const b=get('strip-'+i);if(b){b.classList.remove('retiring');b.dataset.retired='';b.dataset.shown='';b.style.display=''}});
 clearTimeout(atisBarTimer);atisBarTimer=null;get('atis-bar')?.classList.remove('show');if(get('atis-bar-msg'))get('atis-bar-msg').textContent='';
 for(const ch of ['TWR','GND','APP','ACFT']){clearTimeout(marqueeHideTimer[ch]);marqueeHideTimer[ch]=null;marqueeQueue[ch].length=0;marqueePlaying[ch]=false;const el=get('ch-msg-'+ch);if(el){el.closest('.ch-row')?.classList.remove('active');el.getAnimations?.().forEach(a=>a.cancel());el.style.transform='';el.textContent=''}}
 render();
}
function isDepFlight(p){
 return p.id==='NB102'||p.id==='NB306'||['gate','cleared','pushback','ready','taxi','hold','backtrack','turn','lined','takeoff','air','departed'].includes(p.phase);
}
function initConsole(){
 game.planes.forEach((f,i)=>{
  const b=document.createElement('button');b.id='strip-'+i;b.onpointerdown=()=>select(i);b.onclick=()=>select(i);
  (get(isDepFlight(f)?'roster-dep':'roster-arr')||get('roster'))?.append(b);
 });
 if(get('briefing-modal')?.classList.contains('show'))game.paused=true;
 get('start-shift')?.addEventListener('click',()=>{get('briefing-modal')?.classList.remove('show');game.paused=false;previous=null;ping(660,.07);render()});
 get('res-again')?.addEventListener('click',restartSession);
 get('weather')?.addEventListener('change',e=>{game.setWeather(e.target.value);render()});
 get('atis-btn')?.addEventListener('click',()=>{
  if(!game.lastAtisText)return;
  showAtisBar(game.lastAtisText,Math.max(3,game.lastAtisText.length*.09));
  ping(740,.06,.03);
 });
 get('rate').onchange=()=>{game.rate=Number(get('rate').value);previous=null;render()};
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
 window.addEventListener('keydown',e=>{if(e.key==='Escape')closeTools();});
 if(get('sound'))get('sound').onclick=()=>{soundOn=!soundOn;get('sound').setAttribute('aria-pressed',soundOn);get('sound').textContent=soundOn?'音效開':'靜音';if(soundOn)ping(660,.06)};
 const setAtcLang=lang=>{
  atcLang=lang==='en'?'en':'zh';
  get('lang-zh')?.setAttribute('aria-pressed',atcLang==='zh');
  get('lang-en')?.setAttribute('aria-pressed',atcLang==='en');
  game.setLang(atcLang);
  if(get('atis-bar')?.classList.contains('show')&&game.lastAtisText)showAtisBar(game.lastAtisText,Math.max(3,game.lastAtisText.length*.09));
  ping(680,.05,.025);
 };
 get('lang-zh')?.addEventListener('click',()=>setAtcLang('zh'));
 get('lang-en')?.addEventListener('click',()=>setAtcLang('en'));
 const rc=get('radar-view');
 if(rc){
  rc.onpointermove=e=>{const r=rc.getBoundingClientRect();radarHover={x:e.clientX-r.left,y:e.clientY-r.top};updateRadarTip()};
  rc.onpointerleave=()=>{radarHover=null;updateRadarTip()};
 }
 const rNav=get('radar-nav'),rMode=get('radar-mode'),rTitle=get('radar-title'),rFold=get('radar-fold');
 if(rNav)rNav.onclick=()=>{radarShowNav=!radarShowNav;rNav.setAttribute('aria-pressed',radarShowNav);drawRadar()};
 if(rMode)rMode.onclick=()=>{
  radarMode=radarMode==='tma'?'smr':'tma';
  const smr=radarMode==='smr';
  rMode.setAttribute('aria-pressed',smr);
  if(rNav)rNav.disabled=smr;
  if(rTitle)rTitle.textContent=smr?'地面雷達 · RCBS SMR':'終端雷達 · KINMEN TMA';
  drawRadar();
 };
 if(rFold)rFold.onclick=()=>{
  const p=get('radar-panel');
  const folded=p.classList.toggle('folded');
  rFold.textContent=folded?'展開':'收合';
  if(!folded)drawRadar();
 };
}
 let radarHits=[],radarHover=null,radarShowNav=true,radarMode='tma';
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
 const panel=get('radar-panel');
 const pw=panel.clientWidth,ph=panel.clientHeight,tw=tip.offsetWidth||180,th=tip.offsetHeight||78;
 const left=clamp(hit.x+rc.offsetLeft+14,8,Math.max(8,pw-tw-8));
 const top=clamp(hit.y+rc.offsetTop-th/2,36,Math.max(36,ph-th-8));
 tip.style.left=left+'px';tip.style.top=top+'px';
}
 function isUrgent(p){
  if(!p.reported||p.busy>game.time||game.done)return false;
  if(p.handoff)return p.handoff.stage!=='tuning';
  return !!(game.targetSeat(p)||['ready','holding','arrival','lined'].includes(p.phase)||
   (p.owner==='TWR'&&(p.phase==='hold'||p.phase==='approach'&&!p.land))||
   (p.phase==='air'&&p.owner==='APP')||(p.phase==='vacated'&&p.owner==='GND'));
 }
 function stripSchedule(p,isDep){
  if(isDep)return p.actualTime!==null?'起飛時間：'+simClock(p.actualTime):'預計起飛：'+simClock(p.sched);
  return p.actualTime!==null?'抵達時間：'+simClock(p.actualTime):'預計抵達：'+simClock(p.sched);
 }
 function stripMeta(p,isDep){
  if(p.held)return '原地等待中';
  if(isDep)return 'CUBON 1A';
  if(p.phase==='approach')return (p.slowed?'減速 ':'')+(p.rwy==='24'?'RWY 24':'ILS 06');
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
 function updateConsole(){
  const f=game.planes[game.selected];
  if(f){
   game.seat=destinationFor(f);
  }
  let visDep=0,visArr=0;
  game.planes.forEach((p,i)=>{
   const b=get('strip-'+i);
   if(!b)return;
   const isDep=isDepFlight(p);
   const retired=p.completedAt!==undefined&&game.time-p.completedAt>=10;
   if(retired){
    if(!b.dataset.retired){
     b.dataset.retired='1';
     b.classList.add('retiring');
     setTimeout(()=>{if(b.dataset.retired==='1')b.style.display='none'},360);
    }
    return;
   }
   const notYet=!p.reported&&p.firstCallAt!==undefined&&game.time<p.firstCallAt-10;
   if(notYet){
    b.dataset.retired='';b.dataset.shown='';b.style.display='none';
    return;
   }
   if(isDep)visDep++;else visArr++;
   b.dataset.retired='';b.style.display='';
   if(!b.dataset.shown){
    b.dataset.shown='1';
    b.animate?.([{opacity:0,transform:'translateX(-28px)'},{opacity:1,transform:'translateX(0)'}],{duration:350,easing:'cubic-bezier(.22,1,.36,1)'});
   }
   const phaseText=p.held?'原地等待':p.phase==='exit'?'由 '+p.exitName+' 脫離':p.phase==='holding'?(p.holdFix||'SPICA')+' '+(p.holdAltFt||(p.holdFix==='SANDY'?3000:4000))+'\'':phaseLabel(p);
   const tx=p.busy>game.time;
   const seatText=tx?'通話':p.handoff?(p.owner+'→'+p.handoff.to):p.owner;
   const shortModel=p.model.replace('B737-800','B738').replace('A321-200','A321').replace('ATR 72-600','AT72');
   const shortRoute=isDep?'松山 TSA':'小港 KHH';
   const fixText=isDep
    ?(p.holdName?(p.rwy||'06')+'/'+p.holdName:(p.rwy?'RWY '+p.rwy:'CUBON 1A'))
    :(p.phase==='holding'?(p.holdFix||'SPICA'):p.phase==='approach'?(p.rwy==='24'?'RWY 24':'ILS 06'):p.exitName&&['roll','exit','vacated','parking','parked'].includes(p.phase)?(p.rwy||'06')+'/'+p.exitName:'CUBON 1C');
   const alert=isUrgent(p);
   const bar=stripProgress(p);
   const sig=[isDep,phaseText,seatText,shortModel,shortRoute,fixText,alert,tx,game.selected===i].join('|');
   if(changed('strip-'+i,sig)){
    b.className='strip '+(isDep?'dep':'arr')+(alert?' alert':'')+(tx?' talking':'');
    b.setAttribute('aria-pressed',game.selected===i);
    b.innerHTML=`<span class="efsts-cell efsts-call"><span class="efsts-id-row"><span class="strip-id">${p.id}</span><span class="strip-model">${shortModel}</span></span><span class="strip-route">${shortRoute}</span></span><span class="efsts-cell efsts-fix"><span class="efsts-fix-main">${fixText}</span></span><span class="efsts-cell efsts-stat"><span class="efsts-stat-top"><span class="strip-phase">${phaseText}</span><span class="strip-seat s-${p.owner}">${seatText}</span></span></span><span class="strip-track"><span class="strip-fill ${bar.cls}" style="width:${bar.pct}%"></span></span>`;
   }else{
    const fill=b.querySelector('.strip-fill');
    if(fill){fill.className='strip-fill '+bar.cls;fill.style.width=bar.pct+'%'}
   }
  });
  const depCol=get('roster-dep')?.closest('.strip-col'),arrCol=get('roster-arr')?.closest('.strip-col');
  if(depCol)depCol.style.display=visDep?'':'none';
  if(arrCol)arrCol.style.display=visArr?'':'none';
  const inbound=game.planes.find(p=>p.phase==='approach')||game.planes[1], eta=inbound.phase==='approach'?Math.ceil(game.eta(inbound)):null;
  get('clock').textContent=wallClock(game.time);
  const wind=game.wind||{dir:60,spd:12};
  if(get('wind-text'))get('wind-text').textContent=String(wind.dir).padStart(3,'0')+'° '+wind.spd+'KT';
  const rwyOk=hdg=>Math.cos((wind.dir-hdg)*Math.PI/180)*wind.spd>=-5;
  const r06=get('rwy-06'),r24=get('rwy-24');
  if(r06)r06.className='status'+(rwyOk(63)?(game.runway?' rwy-busy':inbound.land?' rwy-app':' rwy-open'):'');
  if(r24)r24.className='status'+(rwyOk(243)?(game.runway?' rwy-busy':inbound.land?' rwy-app':' rwy-open'):'');
  const totalWait=game.planes.reduce((n,p)=>n+p.wait,0);
  const eff=clamp(Math.round(100-game.misses*15-Math.max(0,totalWait-120)/8),0,100);
  if(get('eff-fill'))get('eff-fill').style.width=eff+'%';
  if(get('eff-val'))get('eff-val').textContent=eff+'%';
  if(get('score-val'))get('score-val').textContent=game.score;
  const banner=get('alert-banner');
  if(banner){
   const msg=game.conflict?game.conflict.msg:'';
   if(msg){
    banner.textContent=msg;banner.classList.add('show');
    if(msg!==lastAlertMsg){lastAlertMsg=msg;ping(320,.14,.06)}
   }else{banner.classList.remove('show');lastAlertMsg=''}
  }
  while(lastScoreCount<game.scoreEvents.length){
   const ev=game.scoreEvents[lastScoreCount++];
   const toastBox=get('score-toast');
   if(toastBox){
    const div=document.createElement('div');
    div.className='toast-item'+(ev.delta<0?' neg':'');
    div.textContent=(ev.delta>=0?'+':'')+ev.delta+'  '+ev.label;
    toastBox.append(div);
    setTimeout(()=>div.remove(),2450);
   }
  }
  if(game.done&&!resultShown){
   resultShown=true;
   const rank=game.misses===0&&eff>=90?'S':game.misses===0&&eff>=75?'A':game.misses<=1&&eff>=55?'B':'C';
   const comments={S:'完美調度，塔台傳奇表現！',A:'流程順暢，安全準點達成！',B:'順利完班，仍有優化空間。',C:'驚險過關，請多留意跑道間隔。'};
   if(get('res-rank'))get('res-rank').textContent=rank;
   if(get('res-comment'))get('res-comment').textContent=comments[rank];
   if(get('res-score'))get('res-score').textContent=game.score+' pts';
   if(get('res-eff'))get('res-eff').textContent=eff+'%';
   if(get('res-time'))get('res-time').textContent=simClock(game.time);
   if(get('res-misses'))get('res-misses').textContent=game.misses+' 次';
   get('result-modal')?.classList.add('show');
  }
  get('pause').textContent=game.paused?'繼續':'暫停';get('pause').disabled=game.done;
  get('radar-panel').classList.toggle('active',game.seat==='APP');
 const actions=game.actions(f);
 const busy=game.isChannelBusy(game.seat,f);
 const actBox=get('actions'),selStrip=get('strip-'+game.selected);
 if(actBox&&selStrip&&selStrip.style.display!=='none'){
  actBox.style.top=selStrip.offsetTop+'px';
 }
 if(changed('actions',[game.selected,game.seat,busy,...actions.map(a=>a[0])].join('|'))){
  previewRoute=null;
  if(!busy&&actions.some(([k])=>k.startsWith('taxi'))&&typeof setView==='function'){
   if(savedViewBeforeHold===null&&typeof camera!=='undefined')savedViewBeforeHold=camera.viewMode;
   if(camera.viewMode!==5)setView(5);
  }
  get('actions').replaceChildren();
  const actClass={
   clearance:'act-go',takeoff:'act-go',assume:'act-go',release:'act-go',
   land:'act-land',landA:'act-land',landB:'act-land',landC:'act-land',landD:'act-land',
   holdGround:'act-warn',menuSpica:'act-warn',menuSandy:'act-warn',holdSpica4000:'act-warn',holdSpica5000:'act-warn',holdSpica6000:'act-warn',holdSandy3000:'act-warn',holdSandy4000:'act-warn',holdSandy5000:'act-warn',altSPICA4000:'act-cmd',altSPICA5000:'act-cmd',altSPICA6000:'act-cmd',altSANDY3000:'act-cmd',altSANDY4000:'act-cmd',altSANDY5000:'act-cmd',slow:'act-warn',missed:'act-warn',waitTakeoff:'act-warn',climb3000:'act-warn',climb6000:'act-go'
  };
  for(const [key,label] of actions){
   const isHold=key.startsWith('taxi');
   const cls=isHold?'act-cmd act-hold':(actClass[key]||'act-cmd');
   const b=document.createElement('button');b.className=cls;b.textContent=label;b.disabled=busy;
   if(busy)b.title='無線電頻道占用中，請稍候';
   else if(isHold)b.title='經 N 滑行至 '+label+' 等待';
   b.onmouseenter=()=>{
    if(busy)return;
    const legs=previewLegsFor(f,key);
    previewRoute=legs?{i:game.selected,legs,origin:[...f.position]}:null;
    if(game.paused)render();else drawRadar();
   };
   b.onmouseleave=()=>{
    if(previewRoute){previewRoute=null;if(game.paused)render();else drawRadar();}
   };
   b.onclick=()=>{
    if(busy)return;
    previewRoute=null;
    if(isHold&&savedViewBeforeHold!==null){
     const restore=savedViewBeforeHold;savedViewBeforeHold=null;
     if(typeof setView==='function'&&typeof camera!=='undefined'&&restore!==camera.viewMode)setView(restore);
    }
    if(key==='offer')f.autoAssume=true;
    if(game.issue(key))ping(520,.05);
    render();
   };
   get('actions').append(b);
  }
 }
 if(game.events.length>lastEventCount){
  const newest=game.events[game.events.length-1];
  if(newest&&newest.who!==game.seat&&newest.channel!=='協調')ping(newest.text.includes('報到')?880:740,.08,.035);
  lastEventCount=game.events.length;
 }
 if(changed('log',game.events.length)){
  for(let idx=lastMarqueeIdx;idx<game.events.length;idx++){
   const e=game.events[idx];
   if(e.channel==='協調')continue;
   if(e.who==='ATIS'){showAtisBar(e.text,e.dur);continue;}
   const ch=(e.who==='TWR'||e.who==='GND'||e.who==='APP')?e.who:'ACFT';
   marqueeQueue[ch].push({text:e.text,dur:e.dur});
   playNextMarquee(ch);
  }
  lastMarqueeIdx=game.events.length;
 }
}
function drawRadar(){
 const rc=get('radar-view');
 if(!rc)return;
 const w=rc.clientWidth,h=rc.clientHeight;
 if(!w||!h)return;
 const dpr=Math.min(devicePixelRatio,2);
 if(rc.width!==Math.round(w*dpr)||rc.height!==Math.round(h*dpr)){rc.width=Math.round(w*dpr);rc.height=Math.round(h*dpr)}
 const rCtx=rc.getContext('2d');
 rCtx.setTransform(dpr,0,0,dpr,0,0);
 rCtx.clearRect(0,0,w,h);
 if(radarMode==='smr'){
  const sk=Math.min((w-24)/1720,(h-36)/560),ox=w/2-840*sk,oy=h/2-420*sk;
  const sp=([x,z])=>[ox+x*sk,oy+z*sk];
  const sPoly=(pts,fill,stroke)=>{
   rCtx.beginPath();pts.forEach((p,i)=>i?rCtx.lineTo(...sp(p)):rCtx.moveTo(...sp(p)));rCtx.closePath();
   if(fill){rCtx.fillStyle=fill;rCtx.fill()}if(stroke){rCtx.strokeStyle=stroke;rCtx.stroke()}
  };
  // Coastline south of airfield.
  rCtx.strokeStyle='#15472b';rCtx.lineWidth=1;rCtx.beginPath();
  for(let x=0;x<=1672;x+=40){const [sx,sy]=sp([x,coastLine(x)]);x?rCtx.lineTo(sx,sy):rCtx.moveTo(sx,sy)}
  rCtx.stroke();
  // Aprons, terminal & runway 06-24 + taxiways.
  sPoly([[856,279],[991,276],[998,389],[851,391]],'#0b2416','#1d5e3a');
  sPoly([[1075,327],[1105,280],[1195,279],[1224,329],[1224,389],[1075,389]],'#0b2416','#1d5e3a');
  sPoly([[1290,270],[1547,252],[1555,316],[1596,329],[1633,374],[1636,389],[1253,391],[1253,349],[1290,327]],'#0b2416','#1d5e3a');
  sPoly([[1324,236],[1524,208],[1534,262],[1323,282]],'#103220','#29784c');
  sPoly([[742,375],[1608,371],[1613,404],[742,405]],'#0d2b1b','#216840');
  for(const tx of [780,1027,1410,1623]){
   sPoly([[tx-14,388],[tx+14,388],[tx+14,536],[tx-14,536]],'#0d2b1b','#216840');
  }
  sPoly([[29,515],[1638,505],[1642,558],[27,574]],'#0f3320','#34d399');
  rCtx.strokeStyle='#4ade80';rCtx.setLineDash([6,5]);rCtx.beginPath();
  rCtx.moveTo(...sp([286,rx(286)]));rCtx.lineTo(...sp([1639,rx(1639)]));rCtx.stroke();rCtx.setLineDash([]);
  rCtx.fillStyle='#6ee7b7';rCtx.font='bold 10px Consolas,monospace';rCtx.textAlign='center';
  for(const [lbl,lx,lz] of [['06',312,rx(312)+4],['24',1612,rx(1612)+4],['N',1000,368],['D',780,452],['C',1027,452],['B',1410,452],['A',1623,452]]){
   rCtx.fillText(lbl,...sp([lx,lz]));
  }
  rCtx.textAlign='left';
  {
   const p=game.planes[game.selected];
   if(p&&p.path.length&&['pushback','taxi','backtrack','parking'].includes(p.phase)){
    rCtx.save();rCtx.strokeStyle='rgba(110,242,184,0.78)';rCtx.lineWidth=2;
    rCtx.beginPath();rCtx.moveTo(...sp([p.position[0],p.position[1]]));
    for(const l of p.path){
     const [tx,ty]=sp([l.to[0],l.to[1]]);
     if(l.control){const [cx,cy]=sp([l.control[0],l.control[1]]);rCtx.quadraticCurveTo(cx,cy,tx,ty);}
     else rCtx.lineTo(tx,ty);
    }
    rCtx.stroke();rCtx.restore();
   }
  }
  if(previewRoute?.legs?.length){
   rCtx.save();rCtx.strokeStyle='#6ef2b8';rCtx.lineWidth=2.2;rCtx.setLineDash([5,4]);rCtx.lineDashOffset=-game.time*18;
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
   rCtx.fillStyle='rgba(110,242,184,0.22)';rCtx.beginPath();rCtx.arc(ex,ey,6,0,2*Math.PI);rCtx.fill();
   rCtx.strokeStyle='#6ef2b8';rCtx.lineWidth=1.5;rCtx.beginPath();rCtx.arc(ex,ey,6,0,2*Math.PI);rCtx.stroke();
   rCtx.restore();
  }
  radarHits=[];
  game.planes.forEach((p,i)=>{
   const [px0,py0,pz0]=p.position;
   if(px0<-200||px0>1900||py0<100||py0>720)return;
   const [x,y]=sp([px0,py0]);
   const altFt=Math.max(0,Math.round(pz0*sceneFeet/50)*50);
   const code=String(Math.max(0,Math.round(pz0*sceneFeet/100))).padStart(3,'0');
   radarHits.push({x,y,i,altFt,code});
   const col=i===game.selected?'#ffd891':'#4ade80';
   rCtx.strokeStyle=col;rCtx.lineWidth=1.6;
   rCtx.beginPath();rCtx.moveTo(x,y);rCtx.lineTo(x+Math.cos(p.heading)*13,y+Math.sin(p.heading)*13);rCtx.stroke();
   rCtx.fillStyle=col;rCtx.beginPath();rCtx.arc(x,y,3.5,0,2*Math.PI);rCtx.fill();rCtx.lineWidth=1;
   const altText=altFt<50?'GND':altFt+' ft';
   const [bx,by]=placeRadarTag(rCtx,x,y,w,h,Math.cos(p.heading),Math.sin(p.heading),p.id);
   rCtx.fillStyle=col;rCtx.font='bold 11px Consolas,monospace';rCtx.fillText(p.id,bx,by);
  });
  updateRadarTip();
  rCtx.fillStyle='#34d399';rCtx.font='10px Consolas,monospace';
  rCtx.fillText('RCBS SMR · 機場地面監視雷達',10,h-10);
  return;
 }
 const k=Math.min((w-28)/44,(h-38)/40);
 const px=([e,n])=>[w/2+(e-11.5)*k,h/2-(n+11.5)*k];
 const [ox,oy]=px([0,0]);
 function poly(points,fill,stroke){
  rCtx.beginPath();points.forEach((p,i)=>i?rCtx.lineTo(...px(p)):rCtx.moveTo(...px(p)));rCtx.closePath();
  if(fill){rCtx.fillStyle=fill;rCtx.fill()}if(stroke){rCtx.strokeStyle=stroke;rCtx.stroke()}
 }
 // Kinmen TMA boundary & SMAC sectors (Style C: Phosphor Green).
 rCtx.lineWidth=1;rCtx.setLineDash([7,5]);
 poly([[-14,-4],[-6,8],[6,8],[28,-6],[16,-24],[-8,-17]],null,'#175232');
 rCtx.setLineDash([]);
 rCtx.strokeStyle='#144229';
 for(let r=10;r<=40;r+=10){
  rCtx.beginPath();rCtx.arc(ox,oy,k*r,0,2*Math.PI);rCtx.stroke();
  rCtx.fillStyle='#2f855a';rCtx.font='10px Consolas,monospace';rCtx.fillText(r+'NM',ox+k*r*.71+3,oy-k*r*.71);
 }
 // Mainland China (Xiamen/Fujian) coastal silhouette from DEM.
 if(typeof KINMEN_DEM!=='undefined'){
  const {e0,n0,de,dn,cols,rows,data}=KINMEN_DEM;
  rCtx.fillStyle='#092114';
  for(let r=0;r<rows-1;r++)for(let c=0;c<cols-1;c++){
   const e=e0+c*de,n=n0+r*dn;
   if(e>=-7.8&&e<=5.6&&n>=-1.8&&n<=3.9)continue;
   if(data[r*cols+c]<=.5)continue;
   const [x0,y0]=px([e,n+dn]),[x1,y1]=px([e+de,n]);
   rCtx.beginPath();rCtx.moveTo(x0,y0);rCtx.lineTo(...px([e+de,n+dn]));rCtx.lineTo(x1,y1);rCtx.lineTo(...px([e,n]));rCtx.closePath();rCtx.fill();
  }
 }
 // Kinmen Island & Lieyu coastline (real OSM vectors when available) + RCBS runway axis.
 const radarCoasts=typeof KINMEN_OSM!=='undefined'&&KINMEN_OSM.radarIslands?.length
  ?KINMEN_OSM.radarIslands
  :[
   [[-4.8,.2],[-2.5,2.8],[-.2,3.2],[3.6,3.6],[4.2,1.8],[2.2,.3],[.4,-.3],[-1.2,-.7]],
   [[-6.8,-1.3],[-5.2,-1.6],[-5.5,-.3],[-6.7,-.4]]
  ];
 for(const coast of radarCoasts)poly(coast,'#0c2a1a','#1e663f');
 rCtx.strokeStyle='#1b5e3a';rCtx.beginPath();rCtx.arc(...px([0,1.0]),k*4.2,0,2*Math.PI);rCtx.stroke();
 rCtx.fillStyle='#349965';rCtx.font='10px Consolas,monospace';
 rCtx.fillText('2000',ox-12,oy-k*2.4);rCtx.fillText('1500',ox-k*6.5,oy+k*4.5);
 function path(points,color,dashed){
  rCtx.strokeStyle=color;rCtx.setLineDash(dashed?[4,5]:[]);rCtx.beginPath();
  points.forEach((p,i)=>i?rCtx.lineTo(...px(p)):rCtx.moveTo(...px(p)));rCtx.stroke();rCtx.setLineDash([]);
 }
 path([[-14,-5.9],[4,1.7]],'#267349',false);
 if(radarShowNav){
  // ILS 06 approach corridor cone & 45s Tower handoff threshold marker.
  rCtx.fillStyle='rgba(74,222,128,0.07)';rCtx.beginPath();
  rCtx.moveTo(...px([-.61,-.31]));rCtx.lineTo(...px([-8.5,-3.0]));rCtx.lineTo(...px([-7.6,-5.1]));rCtx.closePath();rCtx.fill();
  const [gx,gy]=px([-8.33,-3.48]);
  rCtx.strokeStyle='#4ade80';rCtx.beginPath();rCtx.arc(gx,gy,6,0,2*Math.PI);rCtx.stroke();
  rCtx.fillStyle='#6ee7b7';rCtx.font='9px Consolas,monospace';rCtx.fillText('TWR 交接',gx-22,gy-9);
  path([fixes.CUBON,fixes.SPICA,fixes.SKIRT,fixes.RCBS],'#2d8a5b',true);
  path([fixes.RCBS,[16.72,-7.77],[27.12,-19.66],fixes.CUBON],'#226643',true);
  // North-side terrain obstacles (per 120-ILS RWY06 / 180-SMAC).
  rCtx.font='9px Consolas,monospace';
  for(const [oe,on,elev] of [[1.3,1.2,"445'"],[1.9,1.8,"551'"],[2.3,2.3,"932'"]]){
   const [x,y]=px([oe,on]);rCtx.strokeStyle='#52a878';
   rCtx.beginPath();rCtx.moveTo(x-3,y+2);rCtx.lineTo(x,y-3);rCtx.lineTo(x+3,y+2);rCtx.stroke();
   rCtx.fillStyle='#4ade80';rCtx.fillText(elev,x+4,y+2);
  }
  rCtx.font='10px Consolas,monospace';rCtx.textAlign='left';
  for(const [name,p] of Object.entries({...fixes,FAP_06:[-3.49,-1.75],BS001:[16.72,-7.77],INDIA:[27.12,-19.66]})){
   const [x,y]=px(p);rCtx.strokeStyle='#4ade80';rCtx.beginPath();rCtx.moveTo(x,y-4);rCtx.lineTo(x-4,y+3);rCtx.lineTo(x+4,y+3);rCtx.closePath();rCtx.stroke();
   rCtx.fillStyle='#6ee7b7';rCtx.fillText(name,x+6,y+10);
  }
 }
 if(previewRoute?.legs?.length){
  rCtx.save();rCtx.strokeStyle='#6ef2b8';rCtx.lineWidth=2;rCtx.setLineDash([5,4]);rCtx.lineDashOffset=-game.time*18;
  rCtx.beginPath();rCtx.moveTo(...px(radarPoint(...previewRoute.origin)));
  let lastPt=previewRoute.origin;
  for(const l of previewRoute.legs){
   rCtx.lineTo(...px(radarPoint(...l[0])));
   lastPt=l[0];
  }
  rCtx.stroke();rCtx.setLineDash([]);
  const [ex,ey]=px(radarPoint(...lastPt));
  rCtx.strokeStyle='#6ef2b8';rCtx.lineWidth=1.5;rCtx.beginPath();rCtx.arc(ex,ey,5,0,2*Math.PI);rCtx.stroke();
  rCtx.restore();
 }
 radarHits=[];
 game.planes.forEach((p,i)=>{
  if(!['arrival','holding','approach','missed','air'].includes(p.phase)&&!(p.phase==='departed'&&p.path.length))return;
  const pos=radarPoint(...p.position),[x,y]=px(pos);
  const altFt=Math.max(0,Math.round(p.position[2]*sceneFeet/50)*50);
  const code=String(Math.max(0,Math.round(p.position[2]*sceneFeet/100))).padStart(3,'0');
  if(p.phase!=='departed')radarHits.push({x,y,i,altFt,code});
  let trail=radarTrails.get(p.id);
  if(!trail){trail=[];radarTrails.set(p.id,trail)}
  if(!trail.length||game.time-trail[trail.length-1].t>=2){
   trail.push({pos,t:game.time});if(trail.length>5)trail.shift();
  }
  trail.slice(0,-1).forEach((pt,idx)=>{
   const [tx,ty]=px(pt.pos);rCtx.fillStyle=`rgba(74,222,128,${.14+.12*idx})`;
   rCtx.beginPath();rCtx.arc(tx,ty,1.3+idx*.25,0,2*Math.PI);rCtx.fill();
  });
  let vx=0,vy=0;
  // Velocity vector toward next waypoint.
  if(p.path.length){
   const next=radarPoint(...p.path[0].to),dx=next[0]-pos[0],dy=next[1]-pos[1],d=Math.hypot(dx,dy);
   if(d>.01){vx=dx/d;vy=dy/d;rCtx.strokeStyle=i===game.selected?'#ffd891':'#4ade80';rCtx.beginPath();rCtx.moveTo(x,y);rCtx.lineTo(x+vx*20,y-vy*20);rCtx.stroke()}
  }
  const urgent=p.handoff?.stage==='reported'||(p.phase==='approach'&&p.owner==='APP'&&p.path.length<=2);
  if(urgent){rCtx.strokeStyle='#f0b965';rCtx.beginPath();rCtx.arc(x,y,9,0,2*Math.PI);rCtx.stroke()}
  rCtx.strokeStyle=i===game.selected?'#ffd891':'#4ade80';rCtx.lineWidth=1.5;
  rCtx.beginPath();rCtx.moveTo(x,y-4);rCtx.lineTo(x+4,y);rCtx.lineTo(x,y+4);rCtx.lineTo(x-4,y);rCtx.closePath();rCtx.stroke();rCtx.lineWidth=1;
  const [bx,by,tw]=placeRadarTag(rCtx,x,y,w,h,vx,-vy,p.id);
  const lx=bx>x?bx-2:bx+tw+2;
  rCtx.strokeStyle='#2d8a5b';rCtx.beginPath();rCtx.moveTo(x+(bx>x?4:-4),y);rCtx.lineTo(lx,by-3);rCtx.stroke();
  rCtx.fillStyle=i===game.selected?'#ffd891':'#86efac';rCtx.font='bold 11px Consolas,monospace';
  rCtx.fillText(p.id,bx,by);
 });
 updateRadarTip();
 rCtx.fillStyle='#34d399';rCtx.font='10px Consolas,monospace';
 rCtx.fillText('N ↑　KINMEN TMA · SMAC (ft) · 10 NM',10,h-10);
}
