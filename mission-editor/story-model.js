(function(root){
 function clock(value){const ticks=Math.round((Number.isFinite(value)?Math.max(0,value):0)*100),seconds=ticks%6000/100;return Math.floor(ticks/6000).toString().padStart(2,'0')+':'+(seconds<10?'0':'')+seconds;}
 function parseClock(value){const m=/^(\d{1,4}):([0-5]?\d(?:\.\d{1,2})?)$/.exec(value.trim());if(!m)return null;const n=Number(m[1])*60+Number(m[2]);return n<=86400?n:null;}
 function scenes(m){
  const timed=new Map([[0,{key:'opening',at:0,items:[],opening:true}]]),conditions=[];
  const group=t=>{t=Number.isFinite(t)?Math.max(0,t):0;if(!timed.has(t))timed.set(t,{key:'time-'+t,at:t,items:[]});return timed.get(t);};
  m.flights.forEach((f,i)=>group(f.enterAt).items.push({type:'flight',index:i}));
  m.events.forEach((e,i)=>{if(e.trigger==='phase')conditions.push({key:'condition-'+i,items:[{type:'event',index:i}],condition:e});else group(e.at).items.push({type:'event',index:i});});
  return [...timed.values()].sort((a,b)=>a.at-b.at).concat(conditions);
 }
 function shift(m,scene,next){
  if(scene.opening||scene.condition||!Number.isFinite(next)||next<0||next>86400)return false;
  const delta=next-scene.at;
  if(scene.items.some(x=>{if(x.type!=='flight')return false;const f=m.flights[x.index];return [f.enterAt,f.callAt,f.sched].some(t=>t+delta<0||t+delta>86400);} ))return false;
  for(const x of scene.items){if(x.type==='flight'){const f=m.flights[x.index];for(const k of ['enterAt','callAt','sched'])f[k]+=delta;}else m.events[x.index].at=next;}return true;
 }
 const api={clock,parseClock,scenes,shift};if(typeof module!=='undefined')module.exports=api;else root.StoryModel=api;
})(globalThis);
