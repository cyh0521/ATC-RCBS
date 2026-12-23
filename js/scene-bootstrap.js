// Keep classic-script globals, and yield between startup modules.
(async()=>{
 const diagnostics=globalThis.ATCDiagnostics;
 try{
  await globalThis.RCBSOrientation?.waitForLandscape();
  const sources=JSON.parse(document.getElementById('scene-scripts').textContent);
  for(const src of sources){
   await globalThis.RCBSOrientation?.waitForLandscape();
   if(src.startsWith('js/airport-3d.js')&&diagnostics?.stop('modules')){
    diagnostics.stopped('modules');return;
   }
   diagnostics?.record('script:'+src);
   await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.async=false;script.src=src;
    script.onload=resolve;script.onerror=()=>reject(new Error('無法載入 '+src));
    document.body.append(script);
   });
   diagnostics?.record('script:'+src,'end');
   await new Promise(resolve=>setTimeout(resolve,16));
  }
 }catch(error){
  diagnostics?.fail(error);
  const status=document.getElementById('ld-status');
  if(status)status.textContent='載入失敗：'+error.message;
  console.error('Scene bootstrap failed',error);
 }
})();
