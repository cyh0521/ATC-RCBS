const projectRoot=require('node:path').resolve(__dirname,'..');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function setup(){
 const elements=new Map();
 const element=id=>{if(!elements.has(id))elements.set(id,{clientWidth:1000,clientHeight:700,style:{},setAttribute(){},addEventListener(){},getContext:()=>({setTransform(){},clearRect(){},fillRect(){}}),setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0})});return elements.get(id)};
 const c=vm.createContext({document:{querySelector:()=>element('view'),getElementById:element},window:{addEventListener(){}},location:{hash:''},devicePixelRatio:1,performance:{now:()=>c.now},now:0,console,createAirportRenderer:()=>()=>{},siteX:x=>x/10,siteZ:z=>z/10,clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),updateConsole(){},drawRadar(){},radarHits:[{i:0,x:10,y:10}],AirportSession:class{constructor(){this.selected=0;this.planes=[{position:[1400,400,0]},{position:[1500,500,20]}]}}});
 const src=fs.readFileSync(`${projectRoot}/js/airport-3d.js`,'utf8');
 // Run the production camera update and input handlers; omit scene drawing and
 // the animation loop so tests need neither WebGL nor browser timing.
 const prefix=src.slice(0,src.indexOf(' // Two percent of the canvas width'))+'}';
 const handlers=src.slice(src.indexOf('function select(i){'),src.indexOf('function frame(now){'));
 vm.runInContext(prefix+'\n'+handlers,c);
 return {c,run:s=>vm.runInContext(s,c),element,finish:()=>{c.now+=600;vm.runInContext('render()',c)}};
}
test('view 1 keeps aircraft and tower horizontally aligned as aircraft moves',()=>{
 const h=setup();h.run('setView(1)');h.finish();
 h.run('game.planes[0].position=[900,1000,15];render()');
 assert.ok(h.run('Math.abs(camera.yaw-viewPose(1,1000,700).yaw)<1e-12'));
 assert.equal(h.run('camera.x'),90);assert.equal(h.run('camera.z'),100);
});
test('manual orbit stays available, reselecting the same aircraft resets pose and zoom',()=>{
 const h=setup();h.run('setView(1)');h.finish();
 h.run('canvas.onpointerdown({pointerId:1,clientX:0,clientY:0,button:0});canvas.onpointermove({pointerId:1,clientX:100,clientY:20})');
 assert.equal(h.run('camera.manualOrbit'),true);
 const yaw=h.run('camera.yaw');h.run('game.planes[0].position=[900,1000,15];render()');assert.equal(h.run('camera.yaw'),yaw);
 h.run('zoom(1.4);select(0)');h.finish();
 assert.equal(h.run('camera.manualOrbit'),false);
 assert.ok(h.run('Math.abs(camera.yaw-viewPose(1,1000,700).yaw)<1e-12'));
 assert.equal(h.run('camera.pitch'),.22);assert.equal(h.run('camera.zoom'),14);
});
test('radar and label clicks reset the same selected aircraft',()=>{
 for(const source of ['radar','label']){
  const h=setup();h.run('setView(1)');h.finish();h.run('camera.manualOrbit=true;camera.yaw=2;camera.pitch=.9');
  if(source==='radar')h.run("radarCanvas.onpointerup({clientX:10,clientY:10})");
  else h.run('hits=[{i:0,x:100,y:100,lx:120,ly:80,lw:80,lh:25}];canvas.onpointerdown({pointerId:1,clientX:150,clientY:90,button:0});canvas.onpointerup({pointerId:1,clientX:150,clientY:90})');
  h.finish();assert.equal(h.run('camera.manualOrbit'),false);assert.ok(h.run('Math.abs(camera.yaw-viewPose(1,1000,700).yaw)<1e-12'));
 }
});
test('selection from a panned camera restores view 1 and view 2 retains its mode',()=>{
 const h=setup();h.run('camera.viewMode=0;camera.tracking=false;select(1)');h.finish();assert.equal(h.run('camera.viewMode'),1);assert.equal(h.run('camera.tracking'),true);
 h.run('setView(2)');h.finish();h.run('select(1)');h.finish();assert.equal(h.run('camera.viewMode'),2);
});
