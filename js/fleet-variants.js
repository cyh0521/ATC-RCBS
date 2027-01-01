(function(root){
 // Add an appearance here with its own builder; model remains the displayed aircraft name.
 const models={
  'B737-800':[{id:'standard',name:'標準版',builder:'b738'}],
  'A321-200':[{id:'standard',name:'鯊鰭小翼版',builder:'a321V2'},{id:'winglet',name:'翼端帆版',builder:'a321Winglet'}],
  'A321-100':[{id:'standard',name:'鯊鰭小翼版',builder:'a321V2'}],
  'ATR 72-600':[{id:'standard',name:'標準版',builder:'atr72'}],
  'MD-82':[{id:'standard',name:'標準版',builder:'md82V2'}]
 };
 const normalizeModel=model=>model==='A321-200 v2'?'A321-200':model==='ATR 72-600 v2'?'ATR 72-600':model;
 // Project-owned aircraft settings. C-130 has no model builder yet.
 const aircraftSettings={
  'B737-800':{size:'large'},
  'A321-200':{size:'large'},
  'A321-100':{size:'large'},
  'ATR 72-600':{size:'small'},
  'MD-82':{size:'large'},
  'C-130':{size:'large'}
 };
 let settings=structuredClone(aircraftSettings);
 const sizeDefaults=Object.fromEntries(Object.entries(aircraftSettings).map(([model,value])=>[model,value.size]));
 const validSize=value=>value==='large'||value==='small';
 function size(model,missionSettings){
  model=normalizeModel(model);
  const value=missionSettings?.[model]?.size||settings[model]?.size;
  return validSize(value)?value:(sizeDefaults[model]||'large');
 }
 function setSize(model,value){
  if(!validSize(value))throw Error('機體大小設定無效');
  const next={...settings,[normalizeModel(model)]:{size:value}};
  settings=next;
 }
 function modelSettings(){return Object.fromEntries([...new Set([...Object.keys(sizeDefaults),...Object.keys(models),...Object.keys(settings)])].map(model=>[model,{size:size(model)}]));}
 const list=model=>models[normalizeModel(model)]||[];
 // Existing missions may still request the former level or v2 identifiers.
 const variantId=(model,id)=>normalizeModel(model)==='MD-82'&&['level','v2'].includes(id)?'standard':id??'standard';
 const get=(model,id)=>list(model).find(v=>v.id===variantId(model,id));
 function normalizeFlight(f){return {...f,model:normalizeModel(f.model),variant:variantId(f.model,f.variant)};}
 function normalizeMission(m){return m&&Array.isArray(m.flights)?{...m,flights:m.flights.map(normalizeFlight)}:m;}
 function build(f,builders){const v=get(f.model,f.variant);if(!v)throw Error('無效外型版本：'+f.model+' / '+f.variant);const build=builders[v.builder];if(!build)throw Error('外型版本建構器未載入：'+v.builder);return build(f);}
 const api={aircraftSettings,sizeDefaults,size,setSize,modelSettings,models,list,get,normalizeModel,normalizeFlight,normalizeMission,build};
 if(typeof module!=='undefined')module.exports=api;else root.FleetVariants=api;
})(globalThis);
