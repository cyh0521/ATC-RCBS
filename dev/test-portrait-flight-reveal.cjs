const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/airport-console.js'),'utf8');
const start=source.indexOf('function revealSelectedPortraitFlight()');
const end=source.indexOf('\nfunction ',start+1);

function fixture(){
 const calls=[];
 const list={id:'roster-dep',clientWidth:300,scrollLeft:0,
  getBoundingClientRect:()=>({left:70,right:370}),scrollTo(options){calls.push(options);this.scrollLeft=options.left;}};
 const strip={parentElement:list,getBoundingClientRect:()=>({left:400,right:530,width:130})};
 const context=vm.createContext({game:{selected:3},portraitSceneLayout:{matches:true},
  get:()=>strip,matchMedia:()=>({matches:false})});
 vm.runInContext('let portraitStripRevealKey=null;'+source.slice(start,end),context);
 return {context,list,strip,calls,reveal:()=>context.revealSelectedPortraitFlight()};
}

test('selection reveals an offscreen flight horizontally',()=>{
 const {reveal,calls}=fixture();reveal();
 assert.equal(calls.length,1);assert.equal(calls[0].left,160);assert.equal(calls[0].behavior,'smooth');
});
test('ordinary updates preserve the user horizontal scroll position',()=>{
 const {reveal,list,calls}=fixture();reveal();list.scrollLeft=20;reveal();
 assert.equal(calls.length,1);assert.equal(list.scrollLeft,20);
});
test('hidden rosters defer revealing until the list returns',()=>{
 const {reveal,list,calls}=fixture();list.clientWidth=0;reveal();assert.equal(calls.length,0);
 list.clientWidth=300;reveal();assert.equal(calls.length,1);
});
test('a flight changing roster is revealed and landscape does not scroll',()=>{
 const {context,reveal,list,calls}=fixture();reveal();list.id='roster-arr';reveal();
 assert.equal(calls.length,2);context.portraitSceneLayout.matches=false;reveal();assert.equal(calls.length,2);
});
