(()=>{
'use strict';
const requested=new URLSearchParams(location.search).get('mission');
if(requested){location.replace('scene.html'+location.search+location.hash);return;}
const dialog=document.getElementById('mission-dialog');
// Integration point for the future opening screen; closing preserves the selected page.
window.ATCMenuDialog=Object.freeze({
 open(){if(!dialog.open)dialog.showModal();},
 close(){dialog.close();}
});
// Mission selection is opened by the start screen; Escape returns there.


const grid=document.getElementById('mission-grid'),message=document.getElementById('menu-message');
const detailOverlay=document.getElementById('mission-detail-overlay');
const detailCover=document.getElementById('detail-cover'),detailTitle=document.getElementById('detail-title');
const detailDesc=document.getElementById('detail-description'),detailBottom=document.getElementById('detail-bottom');
const closeDetailBtn=document.getElementById('close-mission-detail');
const mobileQuery=matchMedia('(max-width:767px),(max-width:1049px) and (max-height:540px)');
const pageSize=4,minimumSlots=8;
let page=0,missions=[],detailOpener=null;
const totalPages=()=>Math.ceil(Math.max(minimumSlots,missions.length)/pageSize);
const paragraph=text=>(text||'').trim().split(/\r?\n\s*\r?\n/)[0];
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function takeoffIcon(){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('class','launch-icon');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 path.setAttribute('d','M2.5 19h19v2h-19v-2zM22.07 9.64c-.21-.8-1.04-1.28-1.84-1.06l-5.31 1.42L8.02 3.5l-1.93.51 4.14 7.17-4.97 1.33-1.97-1.54-1.45.39 2.59 4.49 16.57-4.44c.81-.22 1.28-1.04 1.07-1.84z');
 svg.append(path);return svg;
}
const mode=document.getElementById('scene-mode');
function missionLink(id){
 const params=new URLSearchParams({mission:id});
 if(mode.value!=='scene.html')params.set('quality',mode.selectedOptions[0].dataset.quality||'ultra');
 return (mode.value==='scene.html'?'scene.html':'scene-v2.html')+'?'+params;
}
mode.addEventListener('change',()=>{
 for(const link of document.querySelectorAll('a.mission-launch')){
  link.href=missionLink(new URL(link.href).searchParams.get('mission'));
 }
});
function createLaunchLink(m){
 const link=el('a','mission-launch','選擇此任務');
 link.href=missionLink(m.id);
 link.setAttribute('aria-label','選擇任務：'+m.title);
 link.append(takeoffIcon());
 link.addEventListener('click',()=>{link.textContent='正在載入場景…';});
 return link;
}
function openDetail(m,number,opener=null){
 if(!detailOverlay)return;
 detailOpener=opener;
 detailCover.className='mission-cover';
 detailCover.replaceChildren();
 if(m.image){
  const img=el('img');img.src=m.image;img.alt=m.title+'遊戲場景截圖';img.decoding='async';
  img.onerror=()=>{img.hidden=true;detailCover.classList.add('image-unavailable');};
  detailCover.append(img);
 }else{detailCover.classList.add('image-unavailable');}
 const badge=el('span','mission-number',number);badge.setAttribute('aria-label','任務 '+number);
 detailTitle.replaceChildren(badge,el('span','mission-title-text',m.title));
 detailDesc.textContent=(m.description||'').trim();
 detailBottom.replaceChildren(createLaunchLink(m));
 document.querySelector('.menu-shell').inert=true;
 dialog.classList.add('detail-open');
 detailOverlay.hidden=false;
 closeDetailBtn?.focus({preventScroll:true});
}
function closeDetail(){
 if(!detailOverlay||detailOverlay.hidden)return;
 detailOverlay.hidden=true;
 document.querySelector('.menu-shell').inert=false;
 dialog.classList.remove('detail-open');
 detailOpener?.focus({preventScroll:true});
 detailOpener=null;
}
closeDetailBtn?.addEventListener('click',closeDetail);
detailOverlay?.addEventListener('click',e=>{if(e.target===detailOverlay)closeDetail();});
dialog.addEventListener('cancel',e=>{if(detailOverlay&&!detailOverlay.hidden){e.preventDefault();e.stopImmediatePropagation();closeDetail();}},true);
mobileQuery.addEventListener?.('change',e=>{if(!e.matches)closeDetail();});
function draw(){
 closeDetail();
 grid.replaceChildren();
 const selected=missions.slice(page*pageSize,page*pageSize+pageSize);
 for(let i=0;i<pageSize;i++){
  const m=selected[i],number=String(page*pageSize+i+1).padStart(2,'0');
  const card=el('article','mission-card'+(m?' available':' upcoming'));
  const cover=el('div','mission-cover');
  if(m){
   if(m.image){const img=el('img');img.src=m.image;img.alt=m.title+'遊戲場景截圖';img.decoding='async';img.onerror=()=>{img.hidden=true;cover.classList.add('image-unavailable');};cover.append(img);}else{cover.classList.add('image-unavailable');}
   cover.addEventListener('click',()=>{if(mobileQuery.matches)openDetail(m,number,cover);});
  }else{
   const runway=el('div','runway-symbol');runway.setAttribute('aria-hidden','true');cover.append(runway,el('span','future-cover-label','NEXT OPERATION'));
  }
  card.append(cover);
  const content=el('div','mission-content'),title=el('h2','mission-title');
  const badge=el('span','mission-number',number);badge.setAttribute('aria-label','任務 '+number);
  title.append(badge,el('span','mission-title-text',m?m.title:'未來任務'));content.append(title);
  content.append(el('p','mission-description',m?paragraph(m.description):'更多場景即將在此展開。'));
  const bottom=el('div','card-bottom');
  if(m){bottom.append(createLaunchLink(m));}
  else{const button=el('button','mission-launch','尚未開放');button.disabled=true;bottom.append(button);}
  content.append(bottom);card.append(content);grid.append(card);
 }
 const pages=totalPages(),buttons=document.getElementById('page-buttons');buttons.replaceChildren();
 document.getElementById('menu-pagination').hidden=pages<=1;
 for(let i=0;i<pages;i++){
  const button=el('button','page-number');
  const first=String(i*pageSize+1).padStart(2,'0'),last=String((i+1)*pageSize).padStart(2,'0');
  button.append(el('span','route-node',String(i+1).padStart(2,'0')));
  button.setAttribute('aria-label','第 '+(i+1)+' 頁，任務 '+first+' 至 '+last);if(i===page)button.setAttribute('aria-current','page');
  button.onclick=()=>goTo(i,true);buttons.append(button);
 }
 document.getElementById('page-prev').disabled=page===0;
 document.getElementById('page-next').disabled=page===pages-1;
 grid.setAttribute('aria-label','遊戲任務，第 '+(page+1)+' 頁');
}
function goTo(next,focusNumber=false){
 if(next<0||next>=totalPages()||next===page)return;
 page=next;draw();
 message.textContent='第 '+(page+1)+' 頁，任務 '+(page*pageSize+1)+' 至 '+((page+1)*pageSize);message.classList.add('sr-only');
 if(focusNumber)document.querySelector('.page-number[aria-current="page"]').focus({preventScroll:true});
 else if(document.activeElement?.disabled)document.querySelector('.page-number[aria-current="page"]').focus({preventScroll:true});
}
async function boot(){
 try{
  const catalog=window.ATC_MISSION_CATALOG||[];
  let entries=[...catalog];
  // The local game server also lists missions from the mission directory.
  try{const r=await fetch('api/missions');if(r.ok){const items=await r.json();if(Array.isArray(items))for(const m of items)if(/^[a-z0-9-]{1,64}$/.test(m.id)&&!entries.some(e=>e.id===m.id))entries.push(m);}}catch{}
  const results=await Promise.allSettled(entries.map(async entry=>{
   if(!/^[a-z0-9-]{1,64}$/.test(entry.id))throw Error('任務代碼無效');
   const r=await fetch('missions/'+entry.id+'.js');if(!r.ok)throw Error('無法讀取任務');
   const m=MissionFormat.parse(await r.text());return {...m,...entry,title:m.title,description:m.description};
  }));
  missions=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
  if(!missions.length)throw Error('目前無法讀取任務資料，請確認遊戲透過本機伺服器開啟。');
  draw();
  const failed=results.filter(r=>r.status==='rejected').length;
  message.textContent=failed?failed+' 個任務讀取失敗，其他任務仍可選擇。':'';
  message.classList.toggle('sr-only',!failed);
 }catch(e){message.textContent='任務載入失敗';const box=el('div','menu-error');box.append(el('p','',e.message));const retry=el('button','','重新載入');retry.onclick=()=>location.reload();box.append(retry);grid.replaceChildren(box);}
}
document.getElementById('page-prev').onclick=()=>goTo(page-1);
document.getElementById('page-next').onclick=()=>goTo(page+1);
boot();
})();


