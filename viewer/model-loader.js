// Load source data once per model family, and build only the selected model/paint.
const FleetLoader=(()=>{
 const bundles=new Map(),built=new WeakMap(),loadedScripts=new Map();
 const atrVariants=[{id:'standard',name:'標準版'}];
 const variants=model=>model==='ATR 72-600'?atrVariants:FleetVariants.list(model);
 function script(name,url){if(loadedScripts.has(name))return loadedScripts.get(name);const promise=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('無法載入模型程式：'+name));};document.head.append(s);});loadedScripts.set(name,promise);promise.catch(()=>loadedScripts.delete(name));return promise;}
 function data(family){if(!bundles.has(family)){
  const task=(async()=>{
   if(family==='a321')return script('a321-v2','../js/aircraft/a321-200/a321-200.js?v=a321night1');
   if(family==='atr'){
    const root='../js/aircraft/atr72-600/';
    const files=['atr72-600'];
    await Promise.all(files.map(name=>script(name,root+name+'.js?v=atrspoiler1')));
    return;
   }
   if(family==='md82-v2')return script('md82-v2','../js/aircraft/md-82/md-82.js?v=mdroot1');
   if(family==='b738')return script('b737-800','../js/aircraft/b737-800/b737-800.js?v=b738fold2');
  })();
  bundles.set(family,task);task.catch(()=>bundles.delete(family));
 }return bundles.get(family);}
 async function ensure(f){
  if(f.model==='MD-82')f.variant=FleetVariants.normalizeFlight(f).variant;
  if(!variants(f.model).some(v=>v.id===(f.variant??'standard')))throw Error("外型版本無效");
  if(!built.has(f)){const task=(async()=>{
   const family=f.model.startsWith('B737')?'b738':f.model.startsWith('ATR')?'atr':f.model==='MD-82'?'md82-v2':f.model.startsWith('A321')?'a321':null;
   const template=family?await data(family):null;
   // Allow the loading message to paint before synchronous geometry generation.
   await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
   f.mesh=aircraft(f);
   return f;})();built.set(f,task);task.catch(()=>built.delete(f));}
  return built.get(f);
 }
 return {ensure,variants};
})();

