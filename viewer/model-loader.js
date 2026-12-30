// Load source data once per model family, and build only the selected model/paint.
const FleetLoader=(()=>{
 const bundles=new Map(),built=new WeakMap(),loadedScripts=new Map();
 const atrVariants=[{id:'standard',name:'標準版'}];
 const variants=model=>model==='ATR 72-600'?atrVariants:FleetVariants.list(model);
 const scripts=['b738-v2-measurements','b738-v2-wing-measurements','b738-v2-wing-surfaces','b738-v2-detail-measurements','b738-v2'];
 function script(name,url='../js/aircraft/b737-800/'+name+'.js?v=20261212-tail-root-1'){if(loadedScripts.has(name))return loadedScripts.get(name);const promise=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('無法載入模型程式：'+name));};document.head.append(s);});loadedScripts.set(name,promise);promise.catch(()=>loadedScripts.delete(name));return promise;}
 function data(family){if(!bundles.has(family)){
  const task=(async()=>{
   if(family==='a321')return script('a321-v2','../js/aircraft/a321-200/a321-v2.js?v=ge-a321-4');
   if(family==='atr'){
    const root='../js/aircraft/atr72-600/';
    const files=['atr-v2'];
    await Promise.all(files.map(name=>script(name,root+name+'.js?v=ge-atr1')));
    return;
   }
   const source=family==='b738'?'b737-800/b738':'md-82/md82';
   await script('data-'+family,'../js/aircraft/'+source+'.js?v=atr-game-1');
   if(family==='b738')for(const name of scripts)await script(name);
  })();
  bundles.set(family,task);task.catch(()=>bundles.delete(family));
 }return bundles.get(family);}
 async function ensure(f){
  if(!variants(f.model).some(v=>v.id===(f.variant??'standard')))throw Error("外型版本無效");
  if(!built.has(f)){const task=(async()=>{
   const family=f.model.startsWith('B737')?'b738':f.model.startsWith('ATR')?'atr':f.model==='MD-82'?'md82':f.model.startsWith('A321')?'a321':null;
   const template=family?await data(family):null;
   // Allow the loading message to paint before synchronous geometry generation.
   await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
   f.mesh=aircraft(f);
   return f;})();built.set(f,task);task.catch(()=>built.delete(f));}
  return built.get(f);
 }
 return {ensure,variants};
})();

