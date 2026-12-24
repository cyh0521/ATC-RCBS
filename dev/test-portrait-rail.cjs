const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/airport-console.js'),'utf8');

function fixture(){
 const events=new Map(),timers=new Map(),nodes=new Map(),created=[];let nextTimer=0;
 function node(){
  const classes=new Set(),attributes=new Map();
  return {inert:false,isConnected:true,
   classList:{contains:key=>classes.has(key),toggle(key,on){on?classes.add(key):classes.delete(key);}},
   append(...children){children.forEach(child=>child.parentElement=this);},
   prepend(...children){this.append(...children);},
   before(){},after(child){child.parentElement=this.parentElement;},remove(){this.isConnected=false;},
   setAttribute(key,value){attributes.set(key,String(value));},getAttribute:key=>attributes.get(key),
   addEventListener(name,callback){events.set(this.id+'|'+name,callback);},
   querySelector(){return null;},focus(){}
  };
 }
 const controls=node(),camera=node(),radar=node(),settings=node(),toolbar=node(),tools=node();
 for(const id of ['pause','mobile-rate','radar-panel']){const item=node();item.id=id;item.parentElement=controls;nodes.set(id,item);}
 radar.parentElement=controls;radar.dataset={radar:'tma'};
 controls.querySelector=()=>camera;controls.querySelectorAll=()=>radar.parentElement===controls?[radar]:[];
 toolbar.querySelectorAll=()=>[radar];
 toolbar.querySelector=()=>tools;
 nodes.set('mobile-controls',controls);nodes.set('tools-btn',settings);
 const c=vm.createContext({get:id=>nodes.get(id),portraitSceneLayout:{matches:true,addEventListener(){}},
  document:{createElement(){const item=node();created.push(item);Object.defineProperty(item,'id',{set(id){this._id=id;nodes.set(id,this);},get(){return this._id;}});return item;},createComment:()=>node()},
  setTimeout(callback){const id=++nextTimer;timers.set(id,callback);return id;},clearTimeout:id=>timers.delete(id)});
 const start=source.indexOf('function setupPortraitRail('),end=source.indexOf('\nfunction initConsole',start);
 vm.runInContext(source.slice(start,end),c);c.setupPortraitRail(toolbar);
 c.toolbar=toolbar;c.drawRadar=()=>{};c.syncSmallModeUi=()=>{};
 const bindingStart=source.indexOf(' const mobileRadars=');
 const bindingEnd=source.indexOf(' if(rFold)',bindingStart);
 vm.runInContext(source.slice(bindingStart,bindingEnd),c);
 return {nodes,timers,radar,opener:created.find(item=>item.className==='icon-btn rail-open')};
}

test('manual opening keeps toolbar expanded without any auto-collapse timer',()=>{
 const {nodes,timers,opener}=fixture();opener.onclick();
 assert.equal(nodes.get('portrait-rail').classList.contains('expanded'),true);
 assert.equal(nodes.get('portrait-rail-items').inert,false);
 assert.equal(timers.size,0);
 assert.equal(opener.getAttribute('aria-label'),'收合工具列');
});

test('manual closing collapses toolbar and changes to the expand icon',()=>{
 const {nodes,timers,opener}=fixture();opener.onclick();opener.onclick();
 assert.equal(nodes.get('portrait-rail').classList.contains('expanded'),false);
 assert.equal(nodes.get('portrait-rail-items').inert,true);
 assert.equal(timers.size,0);
 assert.equal(opener.getAttribute('aria-expanded'),'false');
 assert.ok(opener.innerHTML.includes('M9 5'));
});

test('relocated radar buttons open and close radar without collapsing toolbar',()=>{
 const {nodes,radar,opener}=fixture();opener.onclick();
 assert.equal(typeof radar.onclick,'function');radar.onclick();
 assert.equal(nodes.get('radar-panel').classList.contains('mobile-open'),true);
 radar.onclick();
 assert.equal(nodes.get('radar-panel').classList.contains('mobile-open'),false);
 assert.equal(nodes.get('portrait-rail').classList.contains('expanded'),true);
});

test('pause, speed and rail share a single capsule',()=>{
 const {nodes}=fixture(),capsule=nodes.get('portrait-tools-capsule');
 for(const id of ['pause','mobile-rate','portrait-rail'])assert.equal(nodes.get(id).parentElement,capsule);
});
