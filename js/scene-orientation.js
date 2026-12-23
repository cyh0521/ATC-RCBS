// Layout changes preserve the scene, selection and simulation pause state.
(()=>{
 'use strict';
 const portrait=matchMedia('(orientation: portrait) and (pointer: coarse) and (max-width: 600px)');
 globalThis.RCBSOrientation={get blocked(){return false;},waitForLandscape(){return Promise.resolve();}};
 const notice=document.getElementById('landscape-notice');
 notice?.remove();
 const atis=document.getElementById('atis-bar'),home=atis?.parentElement;
 function synchronize(){
  document.documentElement.classList.toggle('phone-portrait',portrait.matches);
  const comms=document.getElementById('comms-panel');
  if(atis&&comms){
   if(portrait.matches)comms.prepend(atis);else home.append(atis);
  }
  dispatchEvent(new Event('rcbsorientationchange'));
 }
 portrait.addEventListener('change',synchronize);
 synchronize();
})();
