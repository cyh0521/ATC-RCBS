// Load a published mission, or a validated editor preview in this browser tab.
(()=>{
 if(globalThis.ATC_MISSION_LOADING)return;
 globalThis.ATC_MISSION_LOADING=true;
 const params=new URLSearchParams(location.search);
 if(params.get('preview')==='1'){
  try{
   const raw=sessionStorage.getItem('atc-mission-preview-1');
   if(!raw)throw Error('找不到試玩草稿，請返回任務編輯室重新啟動。');
   const mission=MissionFormat.parse(raw),errors=MissionFormat.validate(mission);
   if(errors.length)throw Error(errors.join('；'));
   globalThis.ATC_MISSION=mission;
   document.addEventListener('DOMContentLoaded',()=>{const link=document.createElement('a');link.href='mission-editor.html';link.textContent='← 返回編輯 · '+mission.title;link.style.cssText='position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:10000;max-width:60vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:8px 16px;border:1px solid #e9c775;border-radius:5px;background:#15333eee;color:#e9c775;font:700 12px system-ui;text-decoration:none';document.body.append(link);});
  }catch(error){globalThis.ATC_MISSION_PREVIEW_ERROR=error.message;document.addEventListener('DOMContentLoaded',()=>{const panel=document.createElement('div');panel.style.cssText='position:fixed;inset:0;z-index:100000;background:#15333e;color:#edf4f1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:30px;font:16px system-ui';const text=document.createElement('p');text.textContent=error.message;const back=document.createElement('a');back.href='mission-editor.html';back.textContent='返回任務編輯室';back.style.color='#e9c775';panel.append(text,back);document.body.append(panel);});}
  return;
 }
 const id=params.get('mission')||'introductory';
 if(id==='free'){
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const periodParam=params.get('period')||'random';
  const rawStart=params.get('startMin');
  const parsedStart=rawStart!==null&&rawStart!==''?Number(rawStart):NaN;
  const pickPeriodStart=(p)=>{
   if(p==='day')return 420+Math.floor(Math.random()*109)*5; // 07:00 - 16:00
   if(p==='dusk')return 990+Math.floor(Math.random()*21)*5; // 16:30 - 18:10
   if(p==='night')return 1110+Math.floor(Math.random()*49)*5; // 18:30 - 22:30
   return 420+Math.floor(Math.random()*163)*5; // 07:00 - 20:30
  };
  const startMin=Number.isFinite(parsedStart)&&parsedStart>=0&&parsedStart<1440
   ?Math.floor(parsedStart)
   :pickPeriodStart(periodParam);
  const rawDur=params.get('durationMin');
  const parsedDur=rawDur!==null&&rawDur!==''?Number(rawDur):0;
  const durationMin=Number.isFinite(parsedDur)&&parsedDur>0?Math.min(720,Math.floor(parsedDur)):0;

  const hh=String(Math.floor(startMin/60)%24).padStart(2,'0'),mm=String(startMin%60).padStart(2,'0');
  const wxParam=params.get('wx')||'random';
  const rwyParam=params.get('rwy')||'auto';
  const dynWx=params.get('dynWx')!=='0';
  const busyParam=params.get('busy')||'normal';
  const busyLevel=busyParam==='random'?pick(['calm','normal','busy','extreme']):(['calm','normal','busy','extreme'].includes(busyParam)?busyParam:'normal');
  const allowClosure=true;
  const allowMedevac=true;
  const allowOvernight=true;

  const pickWindDir=(preferRwy)=>{
   if(preferRwy==='06')return 40+Math.floor(Math.random()*35);
   if(preferRwy==='24')return 220+Math.floor(Math.random()*35);
   return Math.random()<0.7?40+Math.floor(Math.random()*35):220+Math.floor(Math.random()*35);
  };

  let preset='morning',dir=60,spd=12,gust=0,rain=0;
  const isDuskTime=startMin>=990&&startMin<=1095;
  const isNightTime=startMin>1095||startMin<345;
  const timePreset=isDuskTime?'dusk':(isNightTime?'night':'morning');

  if(wxParam==='clear'){
   preset=timePreset;
   dir=pickWindDir(rwyParam);
   spd=6+Math.floor(Math.random()*9);
  }else if(wxParam==='light-rain'){
   preset=timePreset;
   dir=pickWindDir(rwyParam);
   spd=10+Math.floor(Math.random()*8);
   rain=0.38;
  }else if(wxParam==='heavy-rain'){
   preset=timePreset;
   dir=pickWindDir(rwyParam);
   spd=13+Math.floor(Math.random()*9);
   rain=1;
  }else if(wxParam==='fog'){
   preset='fog';
   dir=rwyParam==='24'?210+Math.floor(Math.random()*40):50+Math.floor(Math.random()*60);
   spd=4+Math.floor(Math.random()*5);
  }else if(wxParam==='crosswind'){
   preset='crosswind';
   dir=330+Math.floor(Math.random()*25);
   spd=21+Math.floor(Math.random()*6);
   gust=Math.round(spd*1.48);
   rain=Math.random()<0.35?0.38:0;
  }else{
   // random
   if(isDuskTime){preset='dusk';dir=rwyParam==='06'?45+Math.floor(Math.random()*30):220+Math.floor(Math.random()*36);spd=9+Math.floor(Math.random()*8);}
   else if(isNightTime){preset='night';dir=pickWindDir(rwyParam);spd=6+Math.floor(Math.random()*9);}
   else{
    const r=Math.random();
    if(r<0.20&&startMin<=660){preset='fog';dir=rwyParam==='24'?210+Math.floor(Math.random()*40):50+Math.floor(Math.random()*80);spd=4+Math.floor(Math.random()*5);}
    else if(r<0.40){preset='crosswind';dir=330+Math.floor(Math.random()*25);spd=19+Math.floor(Math.random()*7);gust=spd>=22?Math.round(spd*1.48):0;}
    else{preset='morning';dir=pickWindDir(rwyParam);spd=8+Math.floor(Math.random()*9);if(r>0.82)rain=0.38;}
   }
  }

  const selAirlines=params.get('airlines')?new Set(params.get('airlines').split(',').filter(Boolean)):null;
  const selModels=params.get('models')?new Set(params.get('models').split(',').filter(Boolean)):null;
  const buildFleet=()=>{
   const out=[];
   const catalog=(globalThis.FleetPaints&&globalThis.FleetPaints.models)||{};
   for(const [model,paints] of Object.entries(catalog)){
    if(selModels&&selModels.size&&!selModels.has(model))continue;
    for(const p of paints){
     if(selAirlines&&selAirlines.size&&!selAirlines.has(p.airlineId))continue;
     out.push({model,livery:p.id,airline:p.airline,airlineId:p.airlineId,variant:'standard'});
     if(model==='A321-200')out.push({model,livery:p.id,airline:p.airline,airlineId:p.airlineId,variant:'winglet'});
    }
   }
   if(out.length)return out;
   return [
    {model:'B737-800',livery:'mandarin',airline:'華信航空',airlineId:'mandarin',variant:'standard'},
    {model:'B737-800',livery:'mandarin-ci',airline:'華信航空',airlineId:'mandarin',variant:'standard'},
    {model:'A321-200',livery:'eva',airline:'長榮航空',airlineId:'eva',variant:'standard'},
    {model:'A321-200',livery:'eva',airline:'長榮航空',airlineId:'eva',variant:'winglet'},
    {model:'A321-100',livery:'transasia',airline:'復興航空',airlineId:'transasia',variant:'standard'},
    {model:'ATR 72-600',livery:'uni',airline:'立榮航空',airlineId:'uni',variant:'standard'},
    {model:'ATR 72-600',livery:'mandarin',airline:'華信航空',airlineId:'mandarin',variant:'standard'},
    {model:'ATR 72-600',livery:'transasia',airline:'復興航空',airlineId:'transasia',variant:'standard'},
    {model:'ATR 72-600',livery:'fat',airline:'遠東航空',airlineId:'fat',variant:'standard'},
    {model:'MD-82',livery:'fat',airline:'遠東航空',airlineId:'fat',variant:'standard'},
    {model:'MD-82',livery:'uland',airline:'瑞聯航空',airlineId:'uland',variant:'standard'}
   ];
  };

  const activeFleet=buildFleet();
  const pickBalanced=(pool,excludeModel)=>{
   const models=[...new Set(pool.map(s=>s.model))];
   const cand=models.length>1&&excludeModel?models.filter(m=>m!==excludeModel):models;
   const m=pick(cand);
   return pick(pool.filter(s=>s.model===m));
  };
  const jetFleet=activeFleet.filter(f=>f.model!=='ATR 72-600');
  const propFleet=activeFleet.filter(f=>f.model==='ATR 72-600');
  const pickJet=()=>pickBalanced(jetFleet.length?jetFleet:activeFleet);
  const pickProp=()=>pickBalanced(propFleet.length?propFleet:activeFleet);
  const pickAny=excludeModel=>pickBalanced(activeFleet,excludeModel);

  const k=993/1852,stands=Array.from({length:6},(_,i)=>[1506+(2.5-i)*40*k,i<2?391.9:398.5-(5-i)*1.64,0]);
  const jetDests=[{zh:'台北松山',en:'Songshan',code:'RCSS'},{zh:'高雄',en:'Kaohsiung',code:'RCKH'},{zh:'台中',en:'Taichung',code:'RCMQ'}];
  const allDests=[...jetDests,{zh:'嘉義',en:'Chiayi',code:'RCKU'},{zh:'台南',en:'Tainan',code:'RCNN'},{zh:'澎湖',en:'Penghu',code:'RCQC'}];
  const used=new Set();
  const nextId=spec=>FleetPaints.nextCallsign(spec,used);
  const activeRwy=rwyParam==='24'?'24':(rwyParam==='06'?'06':(preset==='dusk'||Math.cos((dir-60)*Math.PI/180)<0?'24':'06'));
  const makeDep=(spec,bay,callAt,sched,initialStage='gate')=>{
   const isProp=spec.model==='ATR 72-600';
   const dest=pick(isProp?allDests:jetDests),id=nextId(spec);
   return {id,model:spec.model,livery:spec.livery,airline:spec.airline,route:'往 '+dest.zh+' ('+dest.code+')',kind:'departure',initialStage,rwy:activeRwy,position:[...stands[bay]],altitude:0,sched,enterAt:0,callAt,returnRoute:'',returnDestZh:'',returnDestEn:'',callZh:'金門地面，'+(bay+1)+' 號停機位，已抄收資訊 A，往'+dest.zh+'，申請 IFR 離場許可，'+id+'。',callEn:'Kinmen Ground, '+id+' at Bay '+(bay+1)+', Information Alpha, destination '+dest.en+', request IFR clearance.',approachAltitude:4000,variant:spec.variant};
  };
  const makeArr=(spec,pos,alt,appAlt,enterAt,callAt,sched,initialStage='arrival')=>{
   const isProp=spec.model==='ATR 72-600',pool=isProp?allDests:jetDests;
   const orig=pick(pool),ret=Math.random()<0.75?orig:pick(pool),id=nextId(spec);
   return {id,model:spec.model,livery:spec.livery,airline:spec.airline,route:'自 '+orig.zh+' ('+orig.code+')',kind:'arrival',initialStage,rwy:activeRwy,position:pos,altitude:alt,sched,enterAt,callAt,returnRoute:'往 '+ret.zh+' ('+ret.code+')',returnDestZh:ret.zh,returnDestEn:ret.en,callZh:'高雄近場，自'+orig.zh+'起飛，CUBON 1C 到場，高度 '+alt+' 呎，已抄收資訊 A，請求進場指示，'+id+'。',callEn:'Kaohsiung Approach, '+id+' from '+orig.en+' on CUBON 1C arrival, '+alt+' feet, Information Alpha, request approach.',approachAltitude:appAlt,variant:spec.variant};
  };

  const flights=[];
  const dep1Stage=pick(['gate','ready','hold']);
  const dep1Spec=pickJet(),dep1Bay=dep1Spec.model==='ATR 72-600'?(2+Math.floor(Math.random()*4)):(Math.random()<0.5?0:1);
  flights.push(makeDep(dep1Spec,dep1Bay,dep1Stage==='gate'?40:12,780,dep1Stage));
  if(busyLevel!=='calm'){
   const dep2Stage=dep1Stage==='hold'?pick(['gate','ready']):pick(['gate','gate','ready']);
   const dep2Spec=pickProp(),dep2Bay=dep2Spec.model==='ATR 72-600'?(2+Math.floor(Math.random()*4)):(dep1Bay===0?1:0);
   flights.push(makeDep(dep2Spec,dep2Bay,dep2Stage==='gate'?(busyLevel==='extreme'?90:144):28,1140,dep2Stage));
  }
  const arr1Stage=pick(['arrival','spica','approach']);
  const arr1Spec=pickAny();
  flights.push(makeArr(arr1Spec,[38,-33.7],7500,4000,0,arr1Stage==='arrival'?(busyLevel==='calm'?200:240):20,1440,arr1Stage));
  if(busyLevel!=='calm'){
   const arr2Spec=pickAny(arr1Spec.model);
   const slowAheadFastBehind=arr1Stage==='arrival'&&arr1Spec.model==='ATR 72-600'&&arr2Spec.model!=='ATR 72-600';
   const arr2Enter=slowAheadFastBehind?360:(busyLevel==='extreme'?160:240);
   flights.push(makeArr(arr2Spec,[42,-37.5],8500,5000,arr2Enter,arr2Enter+140,1920,'arrival'));
  }
  if(busyLevel==='extreme'){
   const arr3Spec=pickAny(flights[flights.length-1]?.model);
   flights.push(makeArr(arr3Spec,[46,-41.2],7500,4000,420,520,2280,'arrival'));
  }

  const wxZh={morning:'晴朗',fog:'濃霧',crosswind:'側風',dusk:'黃昏',night:'夜晚'}[preset]||'晴朗';
  const rainTag=rain>=1?' · 大雨':rain>0?' · 小雨':'';
  const busyZh={calm:'悠閒',normal:'標準',busy:'尖峰繁忙',extreme:'極限挑戰'}[busyLevel]||'標準';
  const durTag=durationMin>0?('時長 '+Math.floor(durationMin/60)+'h'+String(durationMin%60).padStart(2,'0')+'m'):'無盡值班';
  const title=durationMin>0?('自由模式 · '+Math.floor(durationMin/60)+'小時'+String(durationMin%60).padStart(2,'0')+'分'):'自由模式 · 無盡值班';
  globalThis.ATC_MISSION={
   version:1,id:'free',freeMode:true,startMinutes:startMin,divertOnGoAround:0,
   freeConfig:{
    durationMin,busy:busyLevel,dynamicWeather:dynWx,runwayPrefer:rwyParam,
    allowClosure,allowMedevac,allowOvernight,fleet:activeFleet
   },
   title,
   description:'本次值班自金門當地時間 '+hh+':'+mm+' 展開（'+durTag+' · '+busyZh+'節奏 · 初始天候：'+wxZh+rainTag+'，風向 '+String(dir).padStart(3,'0')+'° '+spd+' 浬）。航班將依塔台作業規則持續隨機進離場。',
   weather:{preset,dir,spd,gust,rain},
   flights,
   events:[],
   briefing:{objective:durationMin>0?'限時自由值班：在設定時段內安全維持單跑道起降秩序、停機位週轉與進離場交接。':'無盡值班模式：安全維持單跑道起降秩序、6 個停機位週轉與進離場交接。',focus:'留意天候與風向變化（強側風可能導致進場重飛），並隨時保留至少 1 個空機位避免死鎖。'}
  };
  return;
 }
 if(!/^[a-z0-9-]+$/.test(id))throw new Error('Invalid mission ID');
 document.write('<script src="missions/'+id+'.js?v='+Date.now()+'"><\/script>');
})();
