// Load source data once per model family, and build only the selected model/paint.
const FleetLoader=(()=>{
 const bundles=new Map(),built=new WeakMap(),loadedScripts=new Map();
 let atrTemplate;
 const scripts=['b738-v2-measurements','b738-v2-wing-measurements','b738-v2-wing-surfaces','b738-v2-detail-measurements','b738-v2'];
 function script(name,url='../js/'+name+'.js?v=20261212-tail-root-1'){if(loadedScripts.has(name))return loadedScripts.get(name);const promise=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('無法載入模型程式：'+name));};document.head.append(s);});loadedScripts.set(name,promise);promise.catch(()=>loadedScripts.delete(name));return promise;}
 function data(family){if(!bundles.has(family)){
  const task=(async()=>{await script('data-'+family,(family==='atr'?'../js/aircraft/atr-detail.js':'assets/'+family+'.js')+'?v=atr-game-1');if(family==='b738')for(const name of scripts)await script(name);if(family==='atr'){await script('atr-palette','../js/aircraft/atr-palette.js?v=atr-game-1');atrTemplate=await AtrArchiveCodec.decode(AtrArchive);}})();
  bundles.set(family,task);task.catch(()=>bundles.delete(family));
 }return bundles.get(family);}
 async function ensure(f){
  if(!built.has(f)){const task=(async()=>{const family=f.model.startsWith('B737')?'b738':f.model.startsWith('ATR')?'atr':f.model==='MD-82'?'md82':null;if(family)await data(family);
   // Allow the loading message to paint before synchronous geometry generation.
   await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
   if(f.model==='ATR 72-600'){
    if(!atrTemplate)throw Error('ATR 完整模型尚未載入');
    Object.assign(f,AtrShared.variant(atrTemplate,f,AtrPalette));
   }else f.mesh=aircraft(f);return f;})();built.set(f,task);task.catch(()=>built.delete(f));}
  return built.get(f);
 }
 return {ensure};
})();
