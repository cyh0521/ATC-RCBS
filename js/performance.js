// Graphics cadence is independent of the mission clock.
globalThis.RCBSPerf=(()=>{
 const select=document.getElementById('fps-limit');
 const toggle=document.getElementById('fps-toggle');
 const panel=document.getElementById('fps-panel');
 const rates=[30,45,60,0];
 let rate=Number(select.value)||30;
 try{
  const saved=localStorage.getItem('rcbs.frameLimit');
  if(saved!==null&&rates.includes(Number(saved)))rate=Number(saved);
 }catch{}
 select.value=String(rate);
 let last=0,start=0,frames=[],cpu=0,glass=0,water=0,stats={};
 function reset(){
  last=start=frames.length=cpu=glass=water=shadows=0;
 }
 select.onchange=()=>{
  rate=Number(select.value);
  try{localStorage.setItem('rcbs.frameLimit',String(rate))}catch{}
  reset();
 };
 toggle.onclick=()=>{
  panel.hidden=!panel.hidden;
  toggle.setAttribute('aria-pressed',String(!panel.hidden));
  toggle.textContent=panel.hidden?'顯示監測':'隱藏監測';
  reset();
 };
 document.addEventListener('visibilitychange',reset);
 let timer,pending,gpuMs=null,shadows=0;
 function begin(renderer){
  const gl=renderer.getContext();
  if(timer===undefined)timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!timer)return;
  if(pending){
   const disjoint=gl.getParameter(timer.GPU_DISJOINT_EXT);
   if(!disjoint&&!gl.getQueryParameter(pending,gl.QUERY_RESULT_AVAILABLE))return;
   gpuMs=disjoint?null:gl.getQueryParameter(pending,gl.QUERY_RESULT)/1e6;
   gl.deleteQuery(pending);
   pending=null;
  }
  if(gl.getQuery(timer.TIME_ELAPSED_EXT,gl.CURRENT_QUERY))return;
  const query=gl.createQuery();
  if(!query)return;
  gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
  return query;
 }
 function finish(renderer,query){
  if(!query)return;
  renderer.getContext().endQuery(timer.TIME_ELAPSED_EXT);
  pending=query;
 }
 function sample(renderer,paused,elapsed,visible,total,sunUpdated){
  if(panel.hidden)return;
  if(paused||document.hidden){reset();return;}
  const now=performance.now();
  if(!last){start=last=now;return;}
  frames.push(now-last);
  last=now;
  cpu+=elapsed;
  if(sunUpdated)shadows++;
  const seconds=(now-start)/1000;
  if(seconds<1.5)return;
  const avg=frames.length/seconds;
  frames.sort((a,b)=>b-a);
  const worst=frames.slice(0,Math.ceil(frames.length*.01));
  const low=1000*worst.length/worst.reduce((a,b)=>a+b,0);
  const {calls,triangles}=renderer.info.render;
  stats={gpuMs,shadows:shadows/seconds,fps:avg,low,calls,triangles,visible,total,glass:glass/seconds,water:water/seconds};
  panel.textContent=[
   avg.toFixed(1)+' FPS   '+(1000/avg).toFixed(1)+' ms',
   '1% Low '+low.toFixed(1)+'   提交 '+(cpu/frames.length).toFixed(1)+' ms',
   'GPU '+(gpuMs===null?'—':gpuMs.toFixed(1)+' ms')+'   日照陰影／秒 '+stats.shadows.toFixed(1),
   '繪製 '+calls+' 次   三角形 '+triangles.toLocaleString(),
   '視野內飛機 '+visible+' / '+total,
   '反射／秒  玻璃 '+stats.glass.toFixed(1)+'  地面 '+stats.water.toFixed(1),
   renderer.domElement.width+' × '+renderer.domElement.height
  ].join('\n');
  reset();start=last=now;
 }
 return {begin,finish,get interval(){return rate?1000/rate:0;},get enabled(){return !panel.hidden;},
  reflection(ground){if(ground)water++;else glass++;},sample,snapshot:()=>stats};
})();