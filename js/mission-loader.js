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
  const startMin=420+Math.floor(Math.random()*163)*5; // 07:00 - 20:30 in 5-min steps
  const hh=String(Math.floor(startMin/60)%24).padStart(2,'0'),mm=String(startMin%60).padStart(2,'0');
  let preset='morning',dir=60,spd=12;
  if(startMin>=990&&startMin<=1095){preset='dusk';dir=220+Math.floor(Math.random()*36);spd=9+Math.floor(Math.random()*8);}
  else if(startMin>1095){preset='night';dir=Math.random()<0.65?40+Math.floor(Math.random()*35):220+Math.floor(Math.random()*35);spd=6+Math.floor(Math.random()*9);}
  else{
   const r=Math.random();
   if(r<0.20&&startMin<=660){preset='fog';dir=50+Math.floor(Math.random()*80);spd=4+Math.floor(Math.random()*5);}
   else if(r<0.40){preset='crosswind';dir=330+Math.floor(Math.random()*25);spd=19+Math.floor(Math.random()*7);}
   else{preset='morning';dir=Math.random()<0.7?40+Math.floor(Math.random()*35):220+Math.floor(Math.random()*35);spd=8+Math.floor(Math.random()*9);}
  }
  const stands=[[1510,307.6,0],[1476,307.6,0],[1442,310.2,0],[1408,312.8,0],[1374,315.4,0],[1340,318,0]];
  const jetFleet=[
   {model:'B737-800',livery:'mandarin',airline:'華信航空',prefix:'AE',variant:'standard'},
   {model:'B737-800',livery:'mandarin-ci',airline:'華信航空',prefix:'AE',variant:'standard'},
   {model:'A321-200',livery:'eva',airline:'立榮航空',prefix:'B7',variant:'standard'},
   {model:'A321-200',livery:'eva',airline:'立榮航空',prefix:'B7',variant:'winglet'},
   {model:'MD-82',livery:'fat',airline:'遠東航空',prefix:'FE',variant:'standard'}
  ];
  const propFleet=[
   {model:'ATR 72-600',livery:'uni',airline:'立榮航空',prefix:'B7',variant:'standard'},
   {model:'ATR 72-600',livery:'mandarin',airline:'華信航空',prefix:'AE',variant:'standard'}
  ];
  const jetDests=[{zh:'台北松山',en:'Songshan',code:'RCSS'},{zh:'高雄',en:'Kaohsiung',code:'RCKH'},{zh:'台中',en:'Taichung',code:'RCMQ'}];
  const allDests=[...jetDests,{zh:'嘉義',en:'Chiayi',code:'RCKU'},{zh:'台南',en:'Tainan',code:'RCNN'},{zh:'澎湖',en:'Penghu',code:'RCQC'}];
  const used=new Set();
  const nextId=prefix=>{
   for(let t=0;t<60;t++){
    const num=prefix==='B7'?8800+Math.floor(Math.random()*190):prefix==='AE'?1200+Math.floor(Math.random()*95):prefix==='FE'?3010+Math.floor(Math.random()*85):100+Math.floor(Math.random()*800);
    const idA=prefix+num,idB=prefix+(num+1);
    if(!used.has(idA)&&!used.has(idB)){used.add(idA);used.add(idB);return idA;}
   }
   return prefix+Math.floor(1000+Math.random()*8999);
  };
  const dep1Spec=pick(jetFleet),dep1Bay=Math.random()<0.5?0:1,dep1Dest=pick(jetDests),dep1Id=nextId(dep1Spec.prefix);
  const dep2Spec=pick(propFleet),dep2Bay=2+Math.floor(Math.random()*4),dep2Dest=pick(allDests),dep2Id=nextId(dep2Spec.prefix);
  const arr1Spec=pick([...jetFleet,...propFleet]),arr1IsProp=arr1Spec.model==='ATR 72-600',arr1Orig=pick(arr1IsProp?allDests:jetDests),arr1Ret=Math.random()<0.75?arr1Orig:pick(arr1IsProp?allDests:jetDests),arr1Id=nextId(arr1Spec.prefix);
  const arr2Spec=pick([...jetFleet,...propFleet]),arr2IsProp=arr2Spec.model==='ATR 72-600',arr2Orig=pick(arr2IsProp?allDests:jetDests),arr2Ret=Math.random()<0.75?arr2Orig:pick(arr2IsProp?allDests:jetDests),arr2Id=nextId(arr2Spec.prefix);
  const wxZh={morning:'晴朗日間',fog:'金門濃霧',crosswind:'強側風',dusk:'黃昏暮色',night:'晴朗夜景'}[preset]||'晴朗';
  globalThis.ATC_MISSION={
   version:1,id:'free',freeMode:true,startMinutes:startMin,
   title:'自由模式 · 無盡值班',
   description:'本次值班自金門當地時間 '+hh+':'+mm+' 展開（初始天候：'+wxZh+'，風向 '+String(dir).padStart(3,'0')+'° '+spd+' 浬）。航班將依塔台作業規則持續隨機進離場，天候與日夜也會隨時間自然演變，無結束時間限制。',
   weather:{preset,dir,spd},
   flights:[
    {id:dep1Id,model:dep1Spec.model,livery:dep1Spec.livery,airline:dep1Spec.airline,route:'往 '+dep1Dest.zh+' ('+dep1Dest.code+')',kind:'departure',position:[...stands[dep1Bay]],altitude:0,sched:780,enterAt:0,callAt:40,returnRoute:'',returnDestZh:'',returnDestEn:'',callZh:'金門地面，'+(dep1Bay+1)+' 號停機位，已抄收資訊 A，往'+dep1Dest.zh+'，申請 IFR 離場許可，'+dep1Id+'。',callEn:'Kinmen Ground, '+dep1Id+' at Bay '+(dep1Bay+1)+', Information Alpha, destination '+dep1Dest.en+', request IFR clearance.',approachAltitude:4000,variant:dep1Spec.variant},
    {id:dep2Id,model:dep2Spec.model,livery:dep2Spec.livery,airline:dep2Spec.airline,route:'往 '+dep2Dest.zh+' ('+dep2Dest.code+')',kind:'departure',position:[...stands[dep2Bay]],altitude:0,sched:1140,enterAt:0,callAt:144,returnRoute:'',returnDestZh:'',returnDestEn:'',callZh:'金門地面，'+(dep2Bay+1)+' 號停機位，已抄收資訊 A，往'+dep2Dest.zh+'，申請 IFR 離場許可，'+dep2Id+'。',callEn:'Kinmen Ground, '+dep2Id+' at Bay '+(dep2Bay+1)+', Information Alpha, destination '+dep2Dest.en+', request IFR clearance.',approachAltitude:4000,variant:dep2Spec.variant},
    {id:arr1Id,model:arr1Spec.model,livery:arr1Spec.livery,airline:arr1Spec.airline,route:'自 '+arr1Orig.zh+' ('+arr1Orig.code+')',kind:'arrival',position:[38,-33.7],altitude:7500,sched:1440,enterAt:0,callAt:240,returnRoute:'往 '+arr1Ret.zh+' ('+arr1Ret.code+')',returnDestZh:arr1Ret.zh,returnDestEn:arr1Ret.en,callZh:'高雄近場，自'+arr1Orig.zh+'起飛，CUBON 1C 到場，高度 7500 呎，已抄收資訊 A，請求進場指示，'+arr1Id+'。',callEn:'Kaohsiung Approach, '+arr1Id+' from '+arr1Orig.en+' on CUBON 1C arrival, 7500 feet, Information Alpha, request approach.',approachAltitude:4000,variant:arr1Spec.variant},
    {id:arr2Id,model:arr2Spec.model,livery:arr2Spec.livery,airline:arr2Spec.airline,route:'自 '+arr2Orig.zh+' ('+arr2Orig.code+')',kind:'arrival',position:[42,-37.5],altitude:8500,sched:1920,enterAt:240,callAt:380,returnRoute:'往 '+arr2Ret.zh+' ('+arr2Ret.code+')',returnDestZh:arr2Ret.zh,returnDestEn:arr2Ret.en,callZh:'高雄近場，自'+arr2Orig.zh+'起飛，CUBON 1C 到場，高度 8500 呎，已抄收資訊 A，請求進場指示，'+arr2Id+'。',callEn:'Kaohsiung Approach, '+arr2Id+' from '+arr2Orig.en+' on CUBON 1C arrival, 8500 feet, Information Alpha, request approach.',approachAltitude:5000,variant:arr2Spec.variant}
   ],
   events:[],
   briefing:{objective:'無盡值班模式：安全維持單跑道起降秩序、6 個停機位週轉與進離場交接。',focus:'留意天候與風向變化（強側風可能導致進場重飛），並隨時保留至少 1 個空機位避免死鎖。'}
  };
  return;
 }
 if(!/^[a-z0-9-]+$/.test(id))throw new Error('Invalid mission ID');
 document.write('<script src="missions/'+id+'.js?v='+Date.now()+'"><\/script>');
})();
