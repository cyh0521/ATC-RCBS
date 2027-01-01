(()=>{
'use strict';
const missions=document.getElementById('mission-dialog');
const freeMode=document.getElementById('free-mode-dialog');
const tutorial=document.getElementById('tutorial-dialog');
const home=document.querySelector('.start-content');
const scene=document.querySelector('.start-screen');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let busy=false,active=null,opener=null;
async function slide(element,frames,duration){
 if(reduced.matches)return;
 const animation=element.animate(frames,{duration,easing:'cubic-bezier(.65,0,.35,1)',fill:'both'});
 try{await animation.finished;}finally{animation.cancel();}
}
const leaveHome=[{transform:'translateX(0)'},{transform:'translateX(-110vw)'}];
const enterPage=[{transform:'translateX(110vw)'},{transform:'translateX(0)'}];
const duration=560;
async function openPage(dialog){
 if(busy||active)return;
 busy=true;opener=document.activeElement;home.inert=true;
 try{
  dialog.showModal();active=dialog;scene.classList.add('scene-blurred');
  await Promise.all([
   slide(home,leaveHome,duration).then(()=>home.classList.add('home-away')),
   slide(dialog,enterPage,duration)
  ]);
 }finally{busy=false;if(!active){scene.classList.remove('scene-blurred');home.classList.remove('home-away');home.inert=false;}}
}
async function closePage(dialog,next=null){
 if(busy||active!==dialog)return;
 busy=true;
 try{
  if(next){
   next.classList.add('page-switch-in');next.showModal();active=next;
   await Promise.all([
    slide(dialog,leaveHome,duration).then(()=>dialog.close()),
    slide(next,enterPage,duration).then(()=>next.classList.remove('page-switch-in'))
   ]);
  }else{
   home.classList.remove('home-away');scene.classList.remove('scene-blurred');
   await Promise.all([
    slide(dialog,[...enterPage].reverse(),duration).then(()=>{dialog.close();active=null;}),
    slide(home,[...leaveHome].reverse(),duration)
   ]);
   home.inert=false;opener?.focus({preventScroll:true});
  }
 }finally{busy=false;}
}
for(const dialog of [missions,freeMode,tutorial].filter(Boolean)){
 dialog.addEventListener('cancel',event=>{event.preventDefault();closePage(dialog);});
 // Also restore the home screen when a caller closes the native dialog directly.
 dialog.addEventListener('close',()=>{
  if(!busy&&active===dialog){active=null;scene.classList.remove('scene-blurred');home.classList.remove('home-away');home.inert=false;opener?.focus({preventScroll:true});}
 });
}
document.getElementById('choose-mission').onclick=()=>openPage(missions);
document.getElementById('close-missions').onclick=()=>closePage(missions);
const freeBtn=document.getElementById('free-mode');
if(freeBtn&&freeMode)freeBtn.onclick=()=>openPage(freeMode);
document.getElementById('close-free-mode')?.addEventListener('click',()=>closePage(freeMode));
const tutBtn=document.getElementById('show-tutorial');
if(tutBtn)tutBtn.onclick=()=>openPage(tutorial);
document.getElementById('close-tutorial').onclick=()=>closePage(tutorial);
document.getElementById('tutorial-missions').onclick=()=>closePage(tutorial,missions);
})();




