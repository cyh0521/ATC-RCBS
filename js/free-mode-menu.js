(()=>{
'use strict';
const form=document.getElementById('free-mode-form');
if(!form)return;

const AIRLINES=[
 {id:'mandarin',name:'華信航空'},
 {id:'uni',name:'立榮航空'},
 {id:'eva',name:'長榮航空'},
 {id:'fat',name:'遠東航空'},
 {id:'transasia',name:'復興航空'},
 {id:'uland',name:'瑞聯航空'}
];

const MODELS=[
 'B737-800',
 'A321-200',
 'A321-100',
 'MD-82',
 'ATR 72-600'
];

const periodEl=document.getElementById('free-period');
const wxEl=document.getElementById('free-weather');
const rwyEl=document.getElementById('free-runway');
const busyEl=document.getElementById('free-busy');
const airlinesBox=document.getElementById('free-airlines-box');
const modelsBox=document.getElementById('free-models-box');
const fleetWarnEl=document.getElementById('free-fleet-warning');
const launchBtn=document.getElementById('free-launch-btn');

function buildChips(){
 for(const a of AIRLINES){
  const label=document.createElement('label');
  label.className='free-chip';
  label.innerHTML=`<input type="checkbox" name="airline" value="${a.id}"><span>${a.name}</span>`;
  airlinesBox.append(label);
 }
 for(const m of MODELS){
  const label=document.createElement('label');
  label.className='free-chip';
  label.innerHTML=`<input type="checkbox" name="model" value="${m}"><span>${m}</span>`;
  modelsBox.append(label);
 }
}

function radioVal(name){
 return form.querySelector(`input[name="${name}"]:checked`)?.value||'';
}

function setRadio(name,val){
 const input=form.querySelector(`input[name="${name}"][value="${val}"]`);
 if(input)input.checked=true;
}

function checkedValues(name){
 return [...form.querySelectorAll(`input[name="${name}"]:checked`)].map(el=>el.value);
}

function getFleetMatches(){
 const selA=checkedValues('airline');
 const selM=checkedValues('model');
 const aSet=selA.length?new Set(selA):null;
 const mSet=selM.length?new Set(selM):null;
 const catalog=(globalThis.FleetPaints&&globalThis.FleetPaints.models)||{};
 let count=0;
 for(const [model,paints] of Object.entries(catalog)){
  if(mSet&&!mSet.has(model))continue;
  for(const p of paints){
   if(aSet&&!aSet.has(p.airlineId))continue;
   count++;
  }
 }
 return {count,selA,selM};
}

function syncUI(){
 const {count}=getFleetMatches();
 const valid=count>0;
 fleetWarnEl.hidden=valid;
 launchBtn.disabled=!valid;
}

function resetDefaults(){
 periodEl.value='random';
 wxEl.value='random';
 rwyEl.value='auto';
 setRadio('dynWx','1');
 busyEl.value='normal';
 form.querySelectorAll('input[name="airline"],input[name="model"]').forEach(i=>{i.checked=false;});
 syncUI();
}

function launchFreeMode(){
 const {count,selA,selM}=getFleetMatches();
 if(count===0)return;
 const q=document.getElementById('scene-mode')?.value||'auto';
 const params=new URLSearchParams();
 params.set('mission','free');
 params.set('quality',q);
 params.set('period',periodEl.value);
 params.set('wx',wxEl.value);
 params.set('rwy',rwyEl.value);
 params.set('dynWx',radioVal('dynWx'));
 params.set('busy',busyEl.value);
 if(selA.length)params.set('airlines',selA.join(','));
 if(selM.length)params.set('models',selM.join(','));

 location.href='scene.html?'+params.toString();
}

buildChips();
form.addEventListener('change',syncUI);
document.getElementById('free-reset')?.addEventListener('click',resetDefaults);
launchBtn?.addEventListener('click',launchFreeMode);
syncUI();
})();
