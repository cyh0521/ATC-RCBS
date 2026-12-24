const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('homepage mission links preserve query parameters and hash when opening Ultra',()=>{
 const location={search:'?mission=introductory&quality=lite',hash:'#clay',replace(url){this.target=url;}};
 vm.runInNewContext(read('js/mission-menu.js'),{URLSearchParams,location});
 assert.equal(location.target,'scene-v2.html?mission=introductory&quality=lite#clay');
});

test('each homepage quality launches the selected mission in Ultra',()=>{
 const source=read('js/mission-menu.js');
 const code=source.slice(source.indexOf('function missionLink('),source.indexOf("mode.addEventListener('change'"));
 for(const quality of ['auto','ultra','medium','lite','mobile','custom']){
  const context=vm.createContext({URLSearchParams,mode:{value:quality}});
  vm.runInContext(code,context);
  const url=new URL(context.missionLink('introductory'),'https://example.test/');
  assert.equal(url.pathname,'/scene-v2.html');assert.equal(url.searchParams.get('mission'),'introductory');
  assert.equal(url.searchParams.get('quality'),quality);
 }
});

test('homepage quality options and saved quality contain no classic route',()=>{
 for(const saved of ['auto','ultra','medium','lite','mobile','unknown']){
  const options=[];
  const menu={options,add(option){options.push(option);},
   set value(value){this.selectedIndex=options.findIndex(o=>o.value===value);this.selected=value;},
   get value(){return this.selected;}};
  const Option=class{constructor(text,value){this.text=text;this.value=value;this.dataset={};}};
  vm.runInNewContext(read('js/quality.js'),{
   Option,document:{getElementById:()=>menu},
   localStorage:{getItem:()=>JSON.stringify({active:saved,adaptiveVersion:1})}
  });
  assert.ok(options.length>=5);assert.ok(options.every(o=>!o.value.includes('.html')));
  assert.ok(options.every(o=>!o.text.includes('擬真')));
  assert.equal(menu.value,saved==='unknown'?'auto':saved);
 }
 assert.ok(!read('index.html').includes('經典場景'));
});

test('old scene bookmarks redirect with their mission, preview and hash intact',()=>{
 const html=read('scene.html'),script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 for(const search of ['', '?mission=introductory', '?preview=1&quality=mobile']){
  const location={search,hash:'#clay',replace(url){this.target=url;}};
  vm.runInNewContext(script,{location});
  assert.equal(location.target,'scene-v2.html'+search+'#clay');
 }
 assert.ok(!html.includes('airport-geometry'));
});

test('editor preview opens Ultra and retains the preview data',()=>{
 const play={};const stored=new Map();
 const context=vm.createContext({
  el:()=>play,validForm:()=>true,validate:()=>[],save(){},say(){},
  mission:{id:'draft'},FleetPaints:{custom:()=>[]},FleetVariants:{modelSettings:()=>({})},
  sessionStorage:{setItem:(key,value)=>stored.set(key,value)},PREVIEW:'test-preview',location:{}
 });
 const handler=read('js/mission-editor.js').split('\n').find(line=>line.startsWith("el('play').onclick="));
 vm.runInContext(handler,context);play.onclick();
 assert.equal(context.location.href,'scene-v2.html?preview=1');
 assert.equal(JSON.parse(stored.get('test-preview')).id,'draft');
});
