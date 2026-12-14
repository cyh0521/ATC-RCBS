// Load a published mission, or a validated editor preview in this browser tab.
(()=>{
 if(globalThis.ATC_MISSION_LOADING)return;
 globalThis.ATC_MISSION_LOADING=true;
 const params=new URLSearchParams(location.search);
 if(params.get('preview')==='1'){
  try{
   const raw=sessionStorage.getItem('atc-mission-preview-1');
   if(!raw)throw Error('找不到試玩草稿，請返回任務編輯室重新啟動。');
   const mission=MissionFormat.parse(raw),errors=MissionFormat.validate(mission);
   if(errors.length)throw Error(errors.join('；'));
   globalThis.ATC_MISSION=mission;
   document.addEventListener('DOMContentLoaded',()=>{const link=document.createElement('a');link.href='mission-editor.html';link.textContent='← 返回編輯 · '+mission.title;link.style.cssText='position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:10000;max-width:60vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:8px 16px;border:1px solid #e9c775;border-radius:5px;background:#15333eee;color:#e9c775;font:700 12px system-ui;text-decoration:none';document.body.append(link);});
  }catch(error){globalThis.ATC_MISSION_PREVIEW_ERROR=error.message;document.addEventListener('DOMContentLoaded',()=>{const panel=document.createElement('div');panel.style.cssText='position:fixed;inset:0;z-index:100000;background:#15333e;color:#edf4f1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:30px;font:16px system-ui';const text=document.createElement('p');text.textContent=error.message;const back=document.createElement('a');back.href='mission-editor.html';back.textContent='返回任務編輯室';back.style.color='#e9c775';panel.append(text,back);document.body.append(panel);});}
  return;
 }
 const id=params.get('mission')||'introductory';
 if(!/^[a-z0-9-]+$/.test(id))throw new Error('Invalid mission ID');
 document.write('<script src="missions/'+id+'.js?v='+Date.now()+'"><\/script>');
})();
