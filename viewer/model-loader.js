// Load source data once per model family, and build only the selected model/paint.
const FleetLoader=(()=>{
 const bundles=new Map(),built=new WeakMap(),loadedScripts=new Map();
 let atrTemplate;
 const scripts=['b738-v2-measurements','b738-v2-wing-measurements','b738-v2-wing-surfaces','b738-v2-detail-measurements','b738-v2'];
 function script(name,url='../js/aircraft/b737-800/'+name+'.js?v=20261212-tail-root-1'){if(loadedScripts.has(name))return loadedScripts.get(name);const promise=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('無法載入模型程式：'+name));};document.head.append(s);});loadedScripts.set(name,promise);promise.catch(()=>loadedScripts.delete(name));return promise;}
 function data(family){if(!bundles.has(family)){
  const task=(async()=>{if(family==='a321'){await script('a321-v2','../js/aircraft/a321-200/a321-v2.js?v=winglet-2');return;}if(family==='atr'){await script('atr-archive','../js/aircraft/atr72-600/atr-archive.js?v=atr-game-1');await script('atr-shared','../js/aircraft/atr72-600/atr-shared.js?v=20261212-fleet-paints-6');}await script('data-'+family,(family==='atr'?'../js/aircraft/atr72-600/atr-detail.js':'../js/aircraft/'+(family==='b738'?'b737-800/b738':'md-82/md82')+'.js')+'?v=atr-game-1');if(family==='b738')for(const name of scripts)await script(name);if(family==='atr'){await script('atr-palette','../js/aircraft/atr72-600/atr-palette.js?v=atr-game-1');atrTemplate=await AtrArchiveCodec.decode(AtrArchive);}})();
  bundles.set(family,task);task.catch(()=>bundles.delete(family));
 }return bundles.get(family);}
 async function ensure(f){
  if(!FleetVariants.get(f.model,f.variant))throw Error("外型版本無效");
  if(!built.has(f)){const task=(async()=>{const family=f.model.startsWith('B737')?'b738':f.model.startsWith('ATR')?'atr':f.model==='MD-82'?'md82':f.model==='A321-200'?'a321':null;if(family)await data(family);
   // Allow the loading message to paint before synchronous geometry generation.
   await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
   if(f.model==='ATR 72-600'){
    if(!atrTemplate)throw Error('ATR 完整模型尚未載入');
    const v=FleetVariants.get(f.model,f.variant);
    if(v.builder==='atr72')Object.assign(f,AtrShared.variant(atrTemplate,f,AtrPalette));else f.mesh=aircraft(f);
   }else f.mesh=aircraft(f);return f;})();built.set(f,task);task.catch(()=>built.delete(f));}
  return built.get(f);
 }
 return {ensure};
})();

