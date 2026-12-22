(function(root){
 // Add an appearance here with its own builder; model remains the displayed aircraft name.
 const models={
  'B737-800':[{id:'standard',name:'標準版',builder:'b738v2'}],
  'A321-200':[{id:'standard',name:'鯊鰭小翼版',builder:'a321V2'},{id:'winglet',name:'翼端帆版',builder:'a321Winglet'}],
  'ATR 72-600':[{id:'standard',name:'標準版',builder:'atr72'}],
  'MD-82':[{id:'standard',name:'標準版',builder:'md82'}]
 };
 const normalizeModel=model=>model==='A321-200 v2'?'A321-200':model==='ATR 72-600 v2'?'ATR 72-600':model;
 const list=model=>models[normalizeModel(model)]||[];
 const get=(model,id)=>list(model).find(v=>v.id===(id??'standard'));
 function normalizeFlight(f){return {...f,model:normalizeModel(f.model),variant:f.variant??'standard'};}
 function normalizeMission(m){return m&&Array.isArray(m.flights)?{...m,flights:m.flights.map(normalizeFlight)}:m;}
 function build(f,builders){const v=get(f.model,f.variant);if(!v)throw Error('無效外型版本：'+f.model+' / '+f.variant);const build=builders[v.builder];if(!build)throw Error('外型版本建構器未載入：'+v.builder);return build(f);}
 const api={models,list,get,normalizeModel,normalizeFlight,normalizeMission,build};
 if(typeof module!=='undefined')module.exports=api;else root.FleetVariants=api;
})(globalThis);
