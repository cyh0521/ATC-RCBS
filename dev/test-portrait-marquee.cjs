const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/airport-console.js'),'utf8');

function fixture(){
 const game={time:10,rate:1};
 const context=vm.createContext({game,matchMedia:()=>({matches:true})});
 vm.runInContext(source.slice(0,source.indexOf('function restorePortraitMessages')),context);
 const animations=[];
 const element={
  parentElement:{clientWidth:150},scrollWidth:600,dataset:{},textContent:'',
  getAnimations:()=>animations.filter(a=>!a.cancelled),
  animate(frames,options){
   const animation={frames,options,currentTime:0,paused:false,cancelled:false,
    pause(){this.paused=true;},cancel(){this.cancelled=true;}};
   animations.push(animation);return animation;
  }
 };
 return {game,element,animations,scroll:timing=>context.scrollPortraitMessage(element,'AE102 回滑至 06 跑道頭',timing)};
}

test('portrait message reaches its end at the radio duration and persists',()=>{
 const {game,scroll,animations}=fixture(),timing={id:1,start:10,dur:3};
 scroll(timing);const a=animations[0];
 assert.equal(a.options.duration,3000);assert.equal(a.currentTime,0);assert.equal(a.paused,true);
 game.time=11.5;scroll(timing);assert.equal(a.currentTime,1500);
 game.time=13;scroll(timing);assert.equal(a.currentTime,3000);
 game.time=20;scroll(timing);assert.equal(a.currentTime,3000);assert.equal(animations.length,1);
});

test('speed changes and pause follow elapsed simulation time without restarting',()=>{
 const {game,scroll,animations}=fixture(),timing={id:2,start:10,dur:8};
 scroll(timing);game.time+=1;scroll(timing);assert.equal(animations[0].currentTime,1000);
 game.rate=4;game.time+=1*game.rate;scroll(timing);assert.equal(animations[0].currentTime,5000);
 scroll(timing);assert.equal(animations[0].currentTime,5000);
 game.rate=.5;game.time+=1*game.rate;scroll(timing);assert.equal(animations[0].currentTime,5500);
 assert.equal(animations.length,1);
});

test('a repeated radio message starts again while resize preserves timing',()=>{
 const {game,element,scroll,animations}=fixture();
 scroll({id:1,start:10,dur:3});game.time=20;
 scroll({id:2,start:20,dur:6});assert.equal(animations.length,2);assert.equal(animations[1].currentTime,0);
 game.time=22;element.parentElement.clientWidth=200;
 scroll({id:2,start:20,dur:6});assert.equal(animations.length,3);assert.equal(animations[2].currentTime,2000);
});
