// Local startup checkpoints survive a browser reload. No records leave this device.
(()=>{
 'use strict';
 const key='rcbs.startup.v1',params=new URLSearchParams(location.search);
 const inScene=/scene(?:-v2)?\.html$/.test(location.pathname);
 const allowed=['satellite','vegetation','terminal','aircraft','effects','draw'];
 const disabled=new Set(params.get('isolate')?.split(',').filter(v=>allowed.includes(v))||[]);
 const testing=params.get('diagnostics')==='1';
 const currentKey=key+'.current';
 function readHistory(){
  const archived=JSON.parse(localStorage.getItem(key))||[];
  const current=JSON.parse(localStorage.getItem(currentKey));
  const records=Array.isArray(archived)?archived.filter(value=>value&&Array.isArray(value.entries)):[];
  if(current&&Array.isArray(current.entries)&&!records.some(value=>value.id===current.id))records.push(current);
  return records.slice(-4);
 }
 let previous=[];
 try{previous=readHistory();}catch{}
 const run={id:Date.now(),url:location.pathname+location.search,userAgent:navigator.userAgent,
  viewport:[innerWidth,innerHeight,devicePixelRatio],entries:[],active:[],complete:false};
 const history=inScene?[...previous.slice(-3),run]:previous;
 if(inScene){try{localStorage.setItem(key,JSON.stringify(previous.slice(-3)));}catch{}}
 function record(stage,state='begin',detail=''){
  if(!inScene)return;
  if(state==='begin'&&!run.active.includes(stage))run.active.push(stage);
  if(['end','error','stopped'].includes(state))run.active=run.active.filter(value=>value!==stage);
  run.entries.push({ms:Math.round(performance.now()),stage,state,detail:String(detail).slice(0,700)});
  if(run.entries.length>220)run.entries.splice(0,run.entries.length-220);
  try{localStorage.setItem(currentKey,JSON.stringify(run));}catch{}
  const status=document.getElementById('ld-status');
  if(testing&&status)status.textContent=stage+' · '+state;
 }
 globalThis.ATCDiagnostics={record,history,readHistory,testing,
  disabled:name=>testing&&disabled.has(name),
  stop:name=>testing&&params.get('stop')===name,
  complete(){run.complete=true;run.active=[];record('ready','end');},
  fail(error){record('startup','error',error?.stack||error);},
  stopped(stage){run.active=[];record(stage,'stopped');const status=document.getElementById('ld-status');if(status)status.textContent='診斷已停在 '+stage+'，請返回診斷頁查看紀錄。';}
 };
 if(!inScene)return;
 const consoleError=console.error;
 console.error=function(...args){
  record('console','error',args.map(value=>value?.message||String(value)).join(' '));
  return consoleError.apply(this,args);
 };
 record('document');
 if(testing)document.addEventListener('DOMContentLoaded',()=>{
  const link=document.createElement('a');
  link.href='diagnostics.html';link.textContent='查看初始化紀錄';
  link.style.cssText='position:fixed;bottom:8px;right:8px;z-index:20000;padding:8px 12px;background:#15333e;color:#ffe398;border:1px solid #64766c;border-radius:6px;font:14px system-ui';
  document.body.append(link);
 });
 addEventListener('error',event=>{
  if(event.target!==window){record('resource','error',event.target.src||event.target.href||event.target.tagName);return;}
  record('javascript','error',(event.error?.stack||event.message)+' '+event.filename+':'+event.lineno);
 },true);
 addEventListener('unhandledrejection',event=>record('promise','error',event.reason?.stack||event.reason));
 document.addEventListener('visibilitychange',()=>record('visibility','event',document.visibilityState));
})();
