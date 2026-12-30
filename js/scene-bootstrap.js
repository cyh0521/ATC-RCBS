// Keep classic-script globals, preload in parallel, and yield only when frame budget is spent.
(async()=>{
 const diagnostics=globalThis.ATCDiagnostics;
 try{
  await globalThis.RCBSOrientation?.waitForLandscape();
  const sources=JSON.parse(document.getElementById('scene-scripts').textContent);
  const preloadFrag=document.createDocumentFragment();
  for(const src of sources){
   const link=document.createElement('link');
   link.rel='preload';link.as='script';link.href=src;
   preloadFrag.append(link);
  }
  const isPhone=/iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent);
  const satSuffix=(globalThis.RCBSQuality?globalThis.RCBSQuality.compact:isPhone)?'-compact':'';
  for(const name of ['region-sat-outer','kinmen-sat-hd']){
   const link=document.createElement('link');
   link.rel='preload';link.as='image';link.href='assets/'+name+satSuffix+'.jpg?v=sat-memory1';
   preloadFrag.append(link);
  }
  document.head.append(preloadFrag);
  const ldFill=document.getElementById('ld-fill'),ldStatus=document.getElementById('ld-status');
  const scriptLabel=src=>{
   if(src.includes('three'))return '載入 3D 渲染引擎…';
   if(/airport-(site|details|landscape|region)|exterior|coast/i.test(src))return '載入機場地形與場站圖資…';
   if(/aircraft|geometry|fleet/i.test(src))return '載入航機幾何與塗裝資料…';
   if(src.includes('airport-lighting'))return '載入 3D 燈光與著色器…';
   if(/session|console|mission/i.test(src))return '載入航管邏輯與任務系統…';
   if(src.includes('airport-3d'))return '啟動 3D 塔台場景…';
   return '載入系統模組…';
  };
  let lastYield=performance.now();
  for(let i=0;i<sources.length;i++){
   const src=sources[i];
   await globalThis.RCBSOrientation?.waitForLandscape();
   if(src.startsWith('js/airport-3d.js')&&diagnostics?.stop('modules')){
    diagnostics.stopped('modules');return;
   }
   if(ldStatus)ldStatus.textContent=scriptLabel(src);
   diagnostics?.record('script:'+src);
   await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.async=false;script.src=src;
    script.onload=resolve;script.onerror=()=>reject(new Error('無法載入 '+src));
    document.body.append(script);
   });
   diagnostics?.record('script:'+src,'end');
   if(ldFill)ldFill.style.width=Math.round(12+((i+1)/sources.length)*46)+'%';
   if(performance.now()-lastYield>=14){
    await new Promise(resolve=>setTimeout(resolve,0));
    lastYield=performance.now();
   }
  }
 }catch(error){
  diagnostics?.fail(error);
  const status=document.getElementById('ld-status');
  if(status)status.textContent='載入失敗：'+error.message;
  console.error('Scene bootstrap failed',error);
 }
})();
