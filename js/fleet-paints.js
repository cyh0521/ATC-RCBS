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
      "airlineId": "china-airlines",
      "airline": "中華航空",
      "name": "參考塗裝"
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
    }
  ],
  "MD-82": [
    {
      "id": "fat",
      "airlineId": "fat",
      "airline": "遠東航空",
      "name": "標準塗裝"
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
const api={models,get,builtins,add,custom,merge,airlines:model=>[...new Map((models[model]||[]).map(p=>[p.airlineId,{id:p.airlineId,name:p.airline}])).values()],paints:(model,airlineId)=>(models[model]||[]).filter(p=>p.airlineId===airlineId)};
if(typeof module!=='undefined')module.exports=api;else root.FleetPaints=api;
})(globalThis);
