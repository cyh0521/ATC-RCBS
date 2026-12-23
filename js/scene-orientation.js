// Phone gameplay requires landscape. Preserve the game's own pause state.
(()=>{
 'use strict';
 const notice=document.getElementById('landscape-notice');
 if(!notice)return;
 const portrait=matchMedia('(orientation: portrait)');
 const smallTouch=matchMedia('(pointer: coarse) and (max-width: 600px)');
 const phone=/iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent);
 const waiters=new Set();
 let lastBlocked=null,locking=false;
 const isPhone=()=>phone||smallTouch.matches;
 const blocked=()=>isPhone()&&portrait.matches;
 function synchronize(){
  const waiting=blocked();
  if(waiting&&!notice.open){
   if(notice.showModal)notice.showModal();else notice.setAttribute('open','');
  }else if(!waiting&&notice.open){
   if(notice.close)notice.close();else notice.removeAttribute('open');
  }
  if(waiting!==lastBlocked){
   lastBlocked=waiting;
   globalThis.ATCDiagnostics?.record('orientation','event',waiting?'portrait-paused':'landscape');
   dispatchEvent(new Event('rcbsorientationchange'));
  }
  if(!waiting){for(const resolve of waiters)resolve();waiters.clear();}
 }
 async function lockLandscape(event){
  if(!event.isTrusted||!isPhone()||locking||typeof screen.orientation?.lock!=='function')return;
  locking=true;
  try{
   if(!document.fullscreenElement){
    if(!document.documentElement.requestFullscreen)return;
    await document.documentElement.requestFullscreen();
   }
   await screen.orientation.lock('landscape');
  }catch(error){
   // Unsupported orientation locks use the same manual-rotation notice.
   globalThis.ATCDiagnostics?.record('orientation-lock','unavailable',error.name);
  }finally{locking=false;synchronize();}
 }
 globalThis.RCBSOrientation={get blocked(){return blocked();},
  waitForLandscape(){return blocked()?new Promise(resolve=>waiters.add(resolve)):Promise.resolve();}};
 notice.addEventListener('cancel',event=>{if(blocked())event.preventDefault();});
 const button=document.getElementById('landscape-lock');
 button.hidden=typeof screen.orientation?.lock!=='function'||!document.documentElement.requestFullscreen;
 button.addEventListener('click',lockLandscape);
 document.getElementById('start-shift')?.addEventListener('click',lockLandscape);
 portrait.addEventListener('change',synchronize);
 smallTouch.addEventListener('change',synchronize);
 addEventListener('resize',synchronize);
 synchronize();
})();
