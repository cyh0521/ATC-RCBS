(function(root){
 const catalog=typeof module!=='undefined'?require('./fleet-paints.js'):root.FleetPaints;
 const variants=typeof module!=='undefined'?require('./fleet-variants.js'):root.FleetVariants;
 const pairs={'B737-800':['mandarin','mandarin-ci'],'A321-200':['eva'],'A321-100':['transasia'],'ATR 72-600':['uni','mandarin','fat','transasia'],'MD-82':['fat','uland']};
 for(const [model,paints] of Object.entries(catalog.models))pairs[model]=paints.map(p=>p.id);
 const presets=['morning','fog','crosswind','dusk','night'];
 function validate(m){
  m=variants.normalizeMission(m);
  catalog.merge(m?.fleetPaints);
  const errors=[],num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
  if(!m||m.version!==1)return ['任務格式版本必須是 1'];
  if(!/^[a-z0-9-]{1,64}$/.test(m.id||''))errors.push('任務 ID 僅能使用小寫英文、數字與連字號');
  if(typeof m.title!=='string'||!m.title.trim())errors.push('請填任務名稱');
  if(m.description!==undefined&&typeof m.description!=='string')errors.push('情境背景必須是文字');
  if(m.briefing!==undefined&&(!m.briefing||Array.isArray(m.briefing)||typeof m.briefing!=='object'||['objective','focus'].some(k=>m.briefing[k]!==undefined&&typeof m.briefing[k]!=='string')))errors.push('任務簡介格式無效');
  const wx=w=>w&&presets.includes(w.preset)&&num(w.dir,0,359)&&num(w.spd,0,100);
  if(!wx(m.weather))errors.push('天候設定無效');
  if(!Array.isArray(m.flights)||!m.flights.length||m.flights.length>40)return [...errors,'航班數量須為 1–40'];
  const ids=new Set();
  for(const f of m.flights){
   if(!f||typeof f.id!=='string'){errors.push('缺少班號');continue;}
   if(!/^[A-Z0-9]{2,12}$/.test(f.id)||ids.has(f.id))errors.push('班號無效或重複：'+f.id);ids.add(f.id);
   if(!variants.get(f.model,f.variant))errors.push(f.id+'：外型版本無效');
   if(!catalog.get(f.model,f.livery))errors.push(f.id+'：此機型沒有指定塗裝');
   if(f.airlineId!==undefined&&catalog.get(f.model,f.livery)?.airlineId!==f.airlineId)errors.push(f.id+'：航空公司與塗裝不符');
   if(!['arrival','departure'].includes(f.kind))errors.push(f.id+'：航班類型無效');
   if(!num(f.enterAt,0,86400)||!num(f.callAt,f.enterAt,86400)||!num(f.sched,0,86400))errors.push(f.id+'：時間無效，呼叫時間必須晚於或等於進入時間');
   if(!Array.isArray(f.position)||f.position.length!==(f.kind==='arrival'?2:3)||!f.position.every(v=>num(v,-100000,100000))||!num(f.altitude,0,20000))errors.push(f.id+'：位置或高度無效');
   if(f.approachAltitude!==undefined&&!num(f.approachAltitude,0,20000))errors.push(f.id+'：進場高度無效');
   if(typeof f.airline!=='string'||typeof f.route!=='string')errors.push(f.id+'：航空公司或航線無效');
  }
  if(!Array.isArray(m.events))return [...errors,'事件必須是陣列'];
  for(const e of m.events){
   if(!e||!['time','phase'].includes(e.trigger)||!['weather','message','goAround','airportClose'].includes(e.action)){errors.push('事件類型無效');continue;}
   if(e.trigger==='time'&&!num(e.at,0,86400))errors.push('事件時間無效');
   if(e.trigger==='phase'&&(!ids.has(e.flight)||!['gate','arrival','holding','approach','roll','parked','takeoff','air','departed','missed'].includes(e.phase)))errors.push('事件目標或階段無效');
   if(e.action==='weather'&&!wx(e))errors.push('事件天候無效');
   if(e.action==='message'&&(typeof e.message!=='string'||!e.message.trim()))errors.push('事件通報不可空白');
   if(e.action==='goAround'&&!ids.has(e.flight))errors.push('重飛目標不存在');
  }return errors;
 }
 const api={pairs,presets,validate,serialize:m=>'window.ATC_MISSION = '+JSON.stringify({...variants.normalizeMission(m),fleetPaints:catalog.custom(),modelSettings:{...variants.modelSettings(),...m.modelSettings}},null,2)+';\n',normalize:variants.normalizeMission,parse:s=>variants.normalizeMission(JSON.parse(s.replace(/^\s*window\.ATC_MISSION\s*=\s*/,'').replace(/;\s*$/,'')))};
 if(typeof module!=='undefined')module.exports=api;else root.MissionFormat=api;
})(globalThis);
