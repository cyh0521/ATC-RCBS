(function(root){
const models={
  "B737-800": [
    {
      "id": "mandarin",
      "airlineId": "mandarin",
      "airline": "華信航空",
      "name": "標準塗裝"
    },
    {
      "id": "mandarin-ci",
      "airlineId": "mandarin",
      "airline": "華信航空",
      "name": "華航塗裝"
    }
  ],
  "A321-200": [
    {
      "id": "eva",
      "airlineId": "eva",
      "airline": "長榮航空",
      "name": "標準塗裝"
    }
  ],
  "A321-100": [
    {
      "id": "transasia",
      "airlineId": "transasia",
      "airline": "復興航空",
      "name": "標準塗裝 B-22606"
    }
  ],
  "ATR 72-600": [
    {
      "id": "uni",
      "airlineId": "uni",
      "airline": "立榮航空",
      "name": "標準塗裝"
    },
    {
      "id": "mandarin",
      "airlineId": "mandarin",
      "airline": "華信航空",
      "name": "標準塗裝"
    },
    {"id":"transasia","airlineId":"transasia","airline":"復興航空","name":"標準塗裝 B-22818"},
    {"id":"fat","airlineId":"fat","airline":"遠東航空","name":"標準塗裝 B-28066"}
  ],
  "MD-82": [
    {
      "id": "fat",
      "airlineId": "fat",
      "airline": "遠東航空",
      "name": "標準塗裝"
    },
    {
      "id": "uland",
      "airlineId": "uland",
      "airline": "瑞聯航空",
      "name": "標準塗裝 B-88898"
    }
  ]
};
const builtins=JSON.parse(JSON.stringify(models)),key='atc-fleet-paints-1';
function merge(rows){for(const [model,ps] of Object.entries(rows||{})){
 if(!builtins[model]||!Array.isArray(ps))continue;
 for(const p of ps)if(p&&/^[a-z0-9-]+$/.test(p.id)&&!builtins[model].some(b=>b.id===p.id)&&builtins[model].some(b=>b.id===p.baseLivery)&&p.airlineId&&p.airline&&p.name){
 const existing=models[model].findIndex(b=>b.id===p.id);
 const value={id:p.id,airlineId:String(p.airlineId),airline:String(p.airline),name:String(p.name),baseLivery:p.baseLivery};
 if(existing<0)models[model].push(value);else models[model][existing]=value;
 }
}}
try{merge(JSON.parse(root.localStorage?.getItem(key)||'{}'));}catch{}
function custom(){return Object.fromEntries(Object.entries(models).map(([m,ps])=>[m,ps.filter(p=>p.baseLivery)]));}
function save(){root.localStorage.setItem(key,JSON.stringify(custom()));root.dispatchEvent(new Event('fleet-paints-changed'));}
function add(model,p){if(!builtins[model]||models[model].some(b=>b.id===p.id))throw Error('塗裝代碼已存在或機型無效');merge({[model]:[p]});if(!models[model].some(b=>b.id===p.id))throw Error('請填完整設定，代碼只能使用小寫英文、數字與連字號');save();}
const get=(model,id)=>models[model]?.find(p=>p.id===id);
const airlineCodes={mandarin:'AE',uni:'B7',eva:'B7',fat:'FE',transasia:'GE',uland:'UL'};
function airlineCode(target){
 if(!target)return 'AE';
 if(typeof target==='string'){
  if(airlineCodes[target])return airlineCodes[target];
  if(/立榮|長榮|UNI|EVA/i.test(target))return 'B7';
  if(/復興|TransAsia|^GE$/i.test(target))return 'GE';
  if(/遠東|FAT/i.test(target))return 'FE';
  if(/瑞聯|U-?Land|^UL$/i.test(target))return 'UL';
  if(/華信|中華|Mandarin/i.test(target))return 'AE';
  const m=target.match(/^(B7|AE|FE|GE|UL|[A-Z]{2})(?=\d)/i);
  return m?m[1].toUpperCase():'AE';
 }
 if(target.airlineCode)return String(target.airlineCode).toUpperCase();
 const paint=target.model&&target.livery?get(target.model,target.livery):null;
 const aid=paint?.airlineId||target.airlineId;
 if(aid&&airlineCodes[aid])return airlineCodes[aid];
 if(target.airline)return airlineCode(String(target.airline));
 if(target.id)return airlineCode(String(target.id));
 return 'AE';
}
function nextCallsign(target,used){
 const prefix=airlineCode(target);
 const set=used instanceof Set?used:new Set();
 for(let t=0;t<80;t++){
  let numStr;
  if(prefix==='B7'){
   const n=Math.random()<0.3?((Math.random()<0.5?350:860)+Math.floor(Math.random()*39)):(8800+Math.floor(Math.random()*189));
   numStr=String(n);
  }else if(prefix==='AE'){
   const n=Math.random()<0.35?((Math.random()<0.5?350:760)+Math.floor(Math.random()*39)):((Math.random()<0.5?1200:2600)+Math.floor(Math.random()*98));
   numStr=String(n);
  }else if(prefix==='FE'){
   const n=Math.random()<0.4?(301+Math.floor(Math.random()*88)):(3010+Math.floor(Math.random()*88));
   numStr=String(n);
  }else{
   numStr=String(100+Math.floor(Math.random()*898));
  }
  const a=prefix+numStr,b=prefix+(Number(numStr)+1);
  if(!set.has(a)&&!set.has(b)){set.add(a);set.add(b);return a;}
 }
 const fallback=prefix+(100+Math.floor(Math.random()*898));
 set.add(fallback);
 return fallback;
}
const api={models,get,builtins,add,custom,merge,airlineCodes,airlineCode,nextCallsign,airlines:model=>[...new Map((models[model]||[]).map(p=>[p.airlineId,{id:p.airlineId,name:p.airline}])).values()],paints:(model,airlineId)=>(models[model]||[]).filter(p=>p.airlineId===airlineId)};
if(typeof module!=='undefined')module.exports=api;else root.FleetPaints=api;
})(globalThis);
