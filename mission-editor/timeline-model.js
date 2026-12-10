(function(root){
 const limit=86400;
 const time=t=>Number.isFinite(t)?Math.max(0,Math.min(limit,t)):0;
 const clock=t=>{t=time(t);return Math.floor(t/60).toString().padStart(2,'0')+':'+Math.floor(t%60).toString().padStart(2,'0');};
 function extent(m){const values=[...m.flights.flatMap(f=>[f.enterAt,f.callAt,f.sched]),...m.events.filter(e=>e.trigger==='time').map(e=>e.at)];return Math.min(limit,Math.max(900,Math.ceil((Math.max(0,...values.filter(Number.isFinite))+120)/300)*300));}
 function moveFlight(f,key,value){
  const next=Math.round(time(value)/5)*5;
  if(key==='enterAt'){const delta=Math.max(-f.enterAt,Math.min(next-f.enterAt,limit-Math.max(f.enterAt,f.callAt,f.sched)));f.enterAt+=delta;f.callAt+=delta;f.sched+=delta;}
  else if(key==='callAt')f.callAt=Math.max(f.enterAt,next);
  else if(key==='sched')f.sched=Math.max(f.enterAt,next);
 }
 const api={clock,extent,moveFlight,time};if(typeof module!=='undefined')module.exports=api;else root.TimelineModel=api;
})(globalThis);
