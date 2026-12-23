(()=>{
 'use strict';
 const get=id=>document.getElementById(id);
 const tests=[['完整載入',{}],['停在模組載入後',{stop:'modules'}],['停在 WebGL 建立前',{stop:'webgl'}],
  ['停在 renderer 初始化後',{stop:'renderer'}],['停在機體建立後',{stop:'airframes'}],['停在首幀繪圖前',{stop:'meshes'}],
  ['停用衛星影像',{isolate:'satellite'}],['停用額外植被',{isolate:'vegetation'}],['停用航廈',{isolate:'terminal'}],
  ['停用機體',{isolate:'aircraft'}],['停用天候與機體特效',{isolate:'effects'}]];
 let runs=[];
 function links(){
  get('tests').replaceChildren();
  for(const [label,options] of tests){
   const link=document.createElement('a');
   link.href='scene-v2.html?'+new URLSearchParams({mission:'introductory',quality:get('quality').value,diagnostics:'1',...options});
   link.textContent=label;get('tests').append(link);
  }
 }
 function read(){
  try{runs=ATCDiagnostics.readHistory();}
  catch{runs=[];get('message').textContent='無法讀取本機紀錄，請確認使用同一瀏覽器並允許網站儲存資料。';}
  get('runs').replaceChildren();
  if(!runs.length)get('runs').textContent='尚無初始化紀錄。';
  for(const run of [...runs].reverse()){
   const details=document.createElement('details'),summary=document.createElement('summary'),pre=document.createElement('pre');
   const entries=run.entries||[],last=entries[entries.length-1];
   summary.textContent=new Date(run.id).toLocaleString()+' · '+(run.complete?'已進入場景':run.entries?.some(e=>e.state==='stopped')?'診斷指定停止':'載入未完成')+' · '+(run.active?.join(' → ')||last?.stage||'');
   pre.textContent=JSON.stringify(run,null,2);details.append(summary,pre);get('runs').append(details);
   if(run===runs[runs.length-1])details.open=true;
  }
 }
 get('quality').onchange=links;get('refresh').onclick=read;
 get('copy').onclick=async()=>{
  read();const text=JSON.stringify(runs,null,2);
  try{await navigator.clipboard.writeText(text);get('message').textContent='紀錄已複製。';}
  catch{get('manual-copy').hidden=false;get('manual-copy').value=text;get('manual-copy').select();get('message').textContent='請複製已選取的紀錄文字。';}
 };
 get('save').onclick=()=>{
  read();const blob=new Blob([JSON.stringify(runs,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download='rcbs-startup.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 links();read();
})();
