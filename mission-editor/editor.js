'use strict';
const $=id=>document.getElementById(id),F=MissionFormat,S=StoryModel;
const labels={morning:'晴朗早班',fog:'濃霧',crosswind:'東北強風',dusk:'黃昏',night:'夜間',eva:'長榮航空',uni:'立榮航空',mandarin:'華信航空',fat:'遠東航空',time:'指定時間',phase:'航班階段',message:'通報',weather:'天候變化',goAround:'重飛',arrival:'來機',departure:'離場',gate:'停機位準備',holding:'等待進場',approach:'進場中',roll:'落地滑跑',parked:'已停妥',takeoff:'起飛滑跑',air:'離場爬升',departed:'離場完成',missed:'重飛爬升'};
let mission,revision=null,dirty=false,selection={type:'mission'},filter='all',composeAt=0;
function ask(title,message,input=false){
 const dialog=$('decision-dialog');$('decision-title').textContent=title;$('decision-message').textContent=message;$('decision-label').hidden=!input;$('decision-value').value='';$('decision-value').required=input;$('decision-value').disabled=!input;dialog.returnValue='';
 return new Promise(resolve=>{dialog.onclose=()=>resolve(dialog.returnValue==='accept'?(input?$('decision-value').value:true):null);$('decision-cancel').onclick=()=>dialog.close('cancel');dialog.showModal();});
}
function status(text){$('status').textContent=text;}
function node(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
function button(host,text,fn,cls){const b=node('button',cls,text);b.type='button';b.onclick=fn;host.append(b);return b;}
function changed(){dirty=true;refresh();}
function field(host,obj,key,label,type='text',options){
 const l=node('label','',label),input=node(options?'select':type==='textarea'?'textarea':'input');
 if(options)for(const v of options)input.add(new Option(labels[v]||v,v));else if(type==='textarea')input.rows=4;else input.type=type;
 if(type==='number'){input.step='any';input.min='0';}
 input.value=obj[key]??'';input.onchange=()=>{const old=obj[key];obj[key]=type==='number'?Number(input.value):input.value;
  if(key==='id'&&obj!==mission){for(const e of mission.events)if(e.flight===old)e.flight=obj[key];}
  changed();
 };
 if(type==='textarea')input.oninput=input.onchange;l.append(input);host.append(l);return input;
}
function weatherFields(host,w){field(host,w,'preset','天候','text',F.presets);field(host,w,'dir','風向（0–359°）','number');field(host,w,'spd','風速（KT）','number');}
function pick(type,index,key){document.body.classList.add('inspecting');selection={type,index,key};renderInspector();renderStory();renderRoster();}
function eventName(e,i){return '事件 '+(i+1)+' · '+(labels[e.action]||e.action);}

function group(host,title){const section=node('section','form-section');section.append(node('h3','',title));const grid=node('div','form-grid');section.append(grid);host.append(section);return grid;}
function timeField(host,obj,key,label){
 const input=field(host,obj,key,label);input.value=S.clock(obj[key]);input.placeholder='分:秒，例如 03:00';input.inputMode='decimal';input.onchange=()=>{const t=S.parseClock(input.value);if(t===null){input.setCustomValidity('請使用分:秒，時間範圍為 00:00 至 1440:00');input.reportValidity();return;}input.setCustomValidity('');if(key==='enterAt'){const delta=t-obj[key];if([obj.callAt,obj.sched].some(v=>v+delta<0||v+delta>86400)){input.setCustomValidity('調整後的呼叫或起降時間超出範圍');input.reportValidity();return;}obj.callAt+=delta;obj.sched+=delta;}obj[key]=t;changed();if(key==='enterAt')renderInspector();};input.oninput=()=>input.setCustomValidity('');return input;
}
function syncInspector(){document.querySelector('.inspector').inert=matchMedia('(max-width:1100px)').matches&&!document.body.classList.contains('inspecting');}
window.addEventListener('resize',syncInspector);
function renderInspector(){
 syncInspector();
 const host=$('inspector-fields'),actions=$('inspector-actions');host.replaceChildren();actions.replaceChildren();
 const heading=(kind,title,hint)=>{$('inspector-kind').textContent=kind;$('inspector-title').textContent=title;$('inspector-hint').textContent=hint;};
 if(selection.type==='mission'){
  heading('MISSION BRIEFING','任務簡介','為這場任務設定背景，讓玩家知道自己即將面對什麼。');mission.briefing||={};
  const meta=group(host,'基本資料');field(meta,mission,'id','任務 ID').readOnly=true;field(meta,mission,'title','任務名稱');
  const prose=group(host,'開場簡報');field(prose,mission,'description','情境背景','textarea');field(prose,mission.briefing,'objective','執勤目標','textarea');field(prose,mission.briefing,'focus','管制重點','textarea');
 }else if(selection.type==='weather'){
  heading('OPENING CONDITIONS','開場天候','任務一開始就會套用這組天候。');weatherFields(group(host,'氣象條件'),mission.weather);
 }else if(selection.type==='scene'){
  const scene=S.scenes(mission).find(s=>s.key===selection.key);if(!scene)return pick('mission');
  heading('SCENE TIMING','劇情發生時機','修改此段時間，會同步移動段內航班的呼叫、預定起降與定時事件。');
  const g=group(host,'開始後多久發生？');const proxy={at:scene.at};const input=timeField(g,proxy,'at','任務經過時間（分:秒）');input.onchange=()=>{const t=S.parseClock(input.value);if(t===null||!S.shift(mission,scene,t)){input.setCustomValidity('時間無效，或調整後的航班時間超出一天');input.reportValidity();return;}input.setCustomValidity('');selection={type:'scene',key:t===0?'opening':'time-'+t};changed();renderInspector();};input.disabled=scene.opening;
  host.append(node('p','field-note',scene.opening?'開場固定於任務開始；個別航班可以改成稍後出場。':'同一時間的內容會自動整理成一段劇情。'));
 }else if(selection.type==='flight'){
  const f=mission.flights[selection.index];if(!f)return pick('mission');heading('FLIGHT DETAILS',f.id,'航班名冊與劇情共用這份設定，修改後會同步更新。');
  const identity=group(host,'01　身分與外觀');field(identity,f,'id','班號');field(identity,f,'airline','航空公司');
  const model=field(identity,f,'model','機型','text',Object.keys(F.pairs));model.onchange=()=>{f.model=model.value;f.livery=F.pairs[f.model][0];changed();renderInspector();};field(identity,f,'livery','塗裝','text',F.pairs[f.model]);
  const role=group(host,'02　飛行任務');const kind=field(role,f,'kind','航班角色','text',['departure','arrival']);kind.onchange=()=>{f.kind=kind.value;f.position=f.kind==='arrival'?[38,-33.7]:[1476,310,0];f.altitude=f.kind==='arrival'?7500:0;changed();renderInspector();};field(role,f,'route','航線（出發地／目的地）');
  const timing=group(host,'03　出場安排');const mode=node('label','','何時加入任務？'),select=node('select');select.add(new Option('開場就在場','opening'));select.add(new Option('任務開始一段時間後','later'));select.value=f.enterAt===0?'opening':'later';mode.append(select);timing.append(mode);select.onchange=()=>{const next=select.value==='opening'?0:180,delta=next-f.enterAt;if(Math.max(f.callAt,f.sched)+delta>86400)return;f.enterAt=next;f.callAt+=delta;f.sched+=delta;changed();renderInspector();};
  if(f.enterAt!==0)timeField(timing,f,'enterAt','進入／開始準備（分:秒）');timeField(timing,f,'callAt','首次呼叫（分:秒）');timeField(timing,f,'sched',f.kind==='arrival'?'預定抵達（分:秒）':'預定起飛（分:秒）');timing.append(node('p','field-note','時間由任務開始時計算。實際起降仍由玩家的管制操作決定。'));
  const advanced=node('details','advanced');advanced.append(node('summary','','進階：位置、返程與通話'));host.append(advanced);const grid=group(advanced,'初始位置');field(grid,f,'altitude','高度（呎）','number');if(f.kind==='arrival')field(grid,f,'approachAltitude','SPICA 進場高度（呎）','number');f.position.forEach((v,i)=>field(grid,f.position,i,(f.kind==='arrival'?['機場東向距離（海浬）','機場北向距離（海浬）']:['停機位置 X','停機位置 Y','地面高度'])[i],'number').removeAttribute('min'));
  const ret=group(advanced,'返程與通話');for(const [k,l] of [['returnRoute','返程航線（留空不返程）'],['returnDestZh','返程目的地中文'],['returnDestEn','返程目的地英文'],['callZh','開場中文通話（空白自動生成）'],['callEn','開場英文通話']])field(ret,f,k,l);
  button(actions,'刪除此航班',async()=>{const refs=mission.events.filter(e=>e.flight===f.id&&(e.trigger==='phase'||e.action==='goAround'));if(refs.length&&!await ask('刪除航班','此航班有 '+refs.length+' 個關聯事件，刪除後也一併移除？'))return;mission.events=mission.events.filter(e=>!refs.includes(e));mission.flights.splice(selection.index,1);selection={type:'mission'};changed();renderInspector();},'danger');
 }else{
  const e=mission.events[selection.index];if(!e)return pick('mission');heading('STORY EVENT',labels[e.action]||'特殊事件','先決定什麼時候發生，再設定事件內容。');
  const when=group(host,'01　什麼時候發生？');const trigger=field(when,e,'trigger','發生時機','text',['time','phase']);trigger.addEventListener('change',renderInspector);
  if(e.trigger==='time')timeField(when,e,'at','任務經過時間（分:秒）');
  if(e.trigger==='phase'||e.action==='goAround')field(when,e,'flight','目標航班','text',mission.flights.map(f=>f.id));
  if(e.trigger==='phase')field(when,e,'phase','當航班到達這個階段','text',['gate','arrival','holding','approach','roll','parked','takeoff','air','departed','missed']);
  const what=group(host,'02　發生什麼事？');const action=field(what,e,'action','事件內容','text',['message','weather','goAround']);action.addEventListener('change',renderInspector);if(e.action==='weather')weatherFields(what,e);if(e.action==='message')field(what,e,'message','通報內容','textarea');
  if(e.action==='goAround')what.append(node('p','field-note','重飛會在目標航班處於來機、等待或進場階段時執行。'));
  button(actions,'刪除此事件',()=>{mission.events.splice(selection.index,1);selection={type:'mission'};changed();renderInspector();},'danger');
 }
}
function renderRoster(){
 const host=$('roster');host.replaceChildren();const q=$('flight-search').value.trim().toLowerCase();let count=0;
 mission.flights.forEach((f,i)=>{if(filter!=='all'&&f.kind!==filter)return;if(q&&![f.id,f.airline,f.model,f.route].join(' ').toLowerCase().includes(q))return;count++;
  const b=node('button','flight-card'+(selection.type==='flight'&&selection.index===i?' selected':''));b.setAttribute('aria-label','編輯航班 '+f.id);b.setAttribute('aria-pressed',String(selection.type==='flight'&&selection.index===i));
  const top=node('div','flight-card-top');top.append(node('strong','',f.id),node('span','role-tag '+f.kind,labels[f.kind]));b.append(top,node('span','flight-airline',f.airline+' · '+f.model),node('span','flight-route',f.route),node('span','flight-entry',f.enterAt===0?'開場就在場':S.clock(f.enterAt)+' 加入任務'));b.onclick=()=>pick('flight',i);host.append(b);
 });if(!count)host.append(node('p','empty-state','沒有符合的航班。'));$('flight-count').textContent=mission.flights.length+' 架航班';
 for(const b of $('roster-filters').children)b.setAttribute('aria-pressed',String(b.dataset.filter===filter));
}
function addStory(at=180,flightsOnly=false){if(!mission)return;composeAt=at;$('compose-title').textContent=flightsOnly?'加入一班飛機':'接下來，發生什麼事？';for(const b of $('compose-options').children)b.hidden=flightsOnly&&!['arrival','departure'].includes(b.dataset.type);$('compose-dialog').showModal();}
function storyText(item){
 if(item.type==='flight'){const f=mission.flights[item.index];return {symbol:f.kind==='arrival'?'↘':'↗',title:f.id+' '+(f.kind==='arrival'?'加入進場序列':'開始離場準備'),detail:f.airline+' · '+f.model+' · '+f.route,extra:f.kind==='arrival'?'進入高度 '+f.altitude.toLocaleString()+' 呎':'在機坪等待放行',tone:f.kind};}
 const e=mission.events[item.index];if(e.action==='weather')return {symbol:'☀',title:'天候轉為'+labels[e.preset],detail:'地面風 '+String(e.dir).padStart(3,'0')+'° · '+e.spd+' KT',extra:'更新機場氣象資訊',tone:'weather'};
 if(e.action==='goAround')return {symbol:'↶',title:e.flight+' 執行重飛',detail:'中止目前進場，重新加入進場順序。',extra:'特殊事件',tone:'event'};
 return {symbol:'≋',title:'塔臺收到通報',detail:e.message||'尚未填寫通報內容',extra:'特殊事件',tone:'event'};
}
function renderStory(){
 const host=$('story-flow');host.replaceChildren();const scenes=S.scenes(mission);
 scenes.forEach((scene,index)=>{
  if(scene.condition&&(index===0||!scenes[index-1].condition)){const divider=node('div','condition-divider');divider.append(node('strong','','隨進度發生的劇情'),node('span','','以下事件在條件達成時發生，順序取決於玩家操作。'));host.append(divider);}
  const selected=selection.type==='scene'&&selection.key===scene.key;const card=node('section','scene-card'+(scene.condition?' conditional':'')+(selected?' selected':''));const header=node('div','scene-header');
  const number=node('span','scene-number',String(index+1).padStart(2,'0'));const titles=node('div','scene-titles');
  titles.append(node('span','scene-kicker',scene.opening?'OPENING':scene.condition?'CONDITION':'NEXT SCENE'),node('h2','',scene.opening?'開場，開始執勤':scene.condition?'當 '+scene.condition.flight+' '+labels[scene.condition.phase]+' 時':'任務開始後 '+S.clock(scene.at)));
  header.append(number,titles);if(!scene.opening&&!scene.condition)button(header,'修改時間',()=>pick('scene',null,scene.key),'scene-time');if(scene.condition)header.append(node('span','condition-badge','條件觸發'));card.append(header);
  if(scene.opening){const weather=button(card,'',()=>pick('weather'),'story-item weather-item'+(selection.type==='weather'?' selected':''));weather.append(node('span','item-symbol weather','☀'));const text=node('span','item-copy');text.append(node('strong','',labels[mission.weather.preset]),node('span','','地面風 '+String(mission.weather.dir).padStart(3,'0')+'° · '+mission.weather.spd+' KT'));weather.append(text,node('span','item-arrow','›'));}
  for(const item of scene.items){const data=storyText(item),b=button(card,'',()=>pick(item.type,item.index),'story-item'+(selection.type===item.type&&selection.index===item.index?' selected':''));const text=node('span','item-copy');text.append(node('strong','',data.title),node('span','',data.detail),node('small','',data.extra));b.append(node('span','item-symbol '+data.tone,data.symbol),text,node('span','item-arrow','›'));}
  if(scene.opening&&!scene.items.length)card.append(node('p','empty-state','開場尚未安排航班，可由左側新增。'));
  host.append(card);const next=scene.condition?180:Math.min(86400,scene.at+60);const between=node('div','add-between');button(between,'＋ 加入劇情',()=>addStory(next));host.append(between);
 });
}
function refresh(){
 $('source').textContent=F.serialize(mission);$('mission-name').textContent=mission.title||'未命名任務';$('mission-description').textContent=mission.description||'替這個任務寫一段開場介紹，讓故事從這裡開始。';renderRoster();renderStory();
 const errors=F.validate(mission);status(errors.length?'待修正：\n'+errors.join('\n'):dirty?'有尚未儲存的變更':'所有變更已儲存');$('status').classList.toggle('has-errors',errors.length>0);if(selection.type==='flight'&&mission.flights[selection.index])$('inspector-title').textContent=mission.flights[selection.index].id;
}
function addFlight(kind='departure',at=0){
 let n=1;while(mission.flights.some(f=>f.id==='NEW'+n))n++;mission.flights.push({id:'NEW'+n,model:'ATR 72-600',livery:'uni',airline:'立榮航空',route:kind==='arrival'?'自 台北松山 (TSA)':'往 台北松山 (TSA)',kind,position:kind==='arrival'?[38,-33.7]:[1476,310,0],altitude:kind==='arrival'?7500:0,enterAt:at,callAt:Math.min(86400,at+30),sched:Math.min(86400,at+600),returnRoute:''});selection={type:'flight',index:mission.flights.length-1};document.body.classList.add('inspecting');changed();renderInspector();
}
function addEvent(action,at){mission.events.push({trigger:'time',at,action,message:'請注意機場作業狀況',flight:(mission.flights.find(f=>f.kind==='arrival')||mission.flights[0])?.id||'',phase:'approach',preset:'fog',dir:50,spd:6});selection={type:'event',index:mission.events.length-1};document.body.classList.add('inspecting');changed();renderInspector();}
for(const [type,symbol,title,detail] of [['arrival','↘','加入一架來機','安排來機進入管制區的時間與初始狀態。'],['departure','↗','準備一班離場','讓航班在停機位開始準備，等待玩家放行。'],['weather','☀','天候發生變化','改變能見度、風向與風速。'],['message','≋','發出特殊通報','用通報推進故事，提醒玩家新的狀況。'],['goAround','↶','安排重飛事件','指定航班重新加入進場順序。']]){
 const b=button($('compose-options'),'',()=>{$('compose-dialog').close();if(type==='arrival'||type==='departure')addFlight(type,composeAt);else addEvent(type,composeAt);},'compose-option');const copy=node('span');copy.append(node('strong','',title),node('span','',detail));b.dataset.type=type;b.append(node('span','compose-symbol',symbol),copy,node('span','item-arrow','›'));
}
$('close-inspector').onclick=()=>{document.body.classList.remove('inspecting');syncInspector();};
$('compose-close').onclick=()=>$('compose-dialog').close();
async function api(url,options){const r=await fetch(url,options),data=await r.json();if(!r.ok)throw Error(data.error||'讀取失敗');return data;}
async function list(){const items=await api('/api/missions');$('missions').replaceChildren();for(const m of items)$('missions').add(new Option(m.title,m.id));}
async function open(){if(dirty&&!await ask('開啟任務','捨棄尚未儲存的變更？'))return;const data=await api('/api/missions/'+$('missions').value);mission=data.mission;revision=data.revision;dirty=false;selection={type:'mission'};renderInspector();refresh();}
async function save(){const errors=F.validate(mission);if(errors.length)throw Error(errors.join('\n'));const result=await api('/api/missions/'+mission.id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({mission,revision})});revision=result.revision;dirty=false;await list();$('missions').value=mission.id;refresh();status('已儲存任務 · 舊版已自動備份');}
const handle=fn=>async()=>{try{await fn();}catch(e){status(e.message);}};
$('open').onclick=handle(open);$('save').onclick=handle(save);$('edit-mission').onclick=()=>pick('mission');$('add-flight').onclick=()=>addStory(0,true);
$('flight-search').oninput=()=>{if(mission)renderRoster();};for(const b of $('roster-filters').children)b.onclick=()=>{filter=b.dataset.filter;if(mission)renderRoster();};
$('new').onclick=async()=>{if(!mission)return;const id=await ask('複製為新任務','使用小寫英文、數字與連字號建立新任務 ID。',true);if(!id)return;mission=structuredClone(mission);mission.id=id;mission.title+='（副本）';revision=null;dirty=true;selection={type:'mission'};renderInspector();refresh();};
$('play').onclick=handle(async()=>{await save();location.href='../?mission='+encodeURIComponent(mission.id);});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});handle(async()=>{await list();await open();})();
