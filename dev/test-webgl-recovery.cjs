const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../js',name),'utf8');

function contextFixture(fail=false){
 const source=read('airport-3d.js'),listeners={},state={quality:0,restores:0,native:false,error:null};
 const c=vm.createContext({
  litCanvas:{addEventListener:(name,callback)=>listeners[name]=callback},
  game:{paused:false},previous:20,cameraDirty:false,renderRetryTimer:0,renderRetryCount:2,
  contextLost:false,renderRecoveryPaused:false,drawLitScene:()=>{},
  airportRenderer:Object.assign(()=>{},{restore(){assert.equal(state.native,true);state.restores++;if(fail)throw Error('retry');}}),
  startupDiagnostics:{record(){}},RCBSQuality:{recover(){state.quality++;}},
  clearTimeout(){},showRenderStatus(message){state.message=message;},
  recoverRenderError(error){state.error=error;},console:{warn(){}}
 });
 vm.runInContext(source.slice(source.indexOf("litCanvas.addEventListener('webglcontextlost'"),source.indexOf('function recoverRenderError')),c);
 return {c,listeners,state};
}

test('context loss pauses simulation and lowers quality before recovery',()=>{
 const {c,listeners,state}=contextFixture();let prevented=false;
 listeners.webglcontextlost({preventDefault(){prevented=true;},statusMessage:'GPU reset'});
 assert.equal(prevented,true);assert.equal(c.game.paused,true);assert.equal(c.contextLost,true);
 assert.equal(c.drawLitScene,null);assert.equal(c.previous,null);assert.equal(state.quality,1);
});

test('restoration waits for native renderer, retains pause and resets timing',async()=>{
 const {c,listeners,state}=contextFixture();
 listeners.webglcontextlost({preventDefault(){}});
 const pending=listeners.webglcontextrestored();
 assert.equal(state.restores,0);
 state.native=true;await pending;
 assert.equal(state.restores,1);assert.equal(c.contextLost,false);
 assert.equal(c.drawLitScene,c.airportRenderer);assert.equal(c.game.paused,true);
 assert.equal(c.previous,null);assert.equal(c.cameraDirty,true);
});

test('failed application recovery allows the existing retry path',async()=>{
 const {c,listeners,state}=contextFixture(true);
 listeners.webglcontextlost({preventDefault(){}});state.native=true;
 await listeners.webglcontextrestored();
 assert.equal(c.contextLost,false);assert.ok(state.error);assert.equal(c.game.paused,true);
});

test('renderer invalidates shadow caches and reuploads only source-backed textures',()=>{
 const source=read('airport-lighting.js');
 const canvasTexture={isTexture:true,image:{getContext(){}}};
 const satellite={isTexture:true,image:{naturalWidth:1024}};
 const renderTarget={isTexture:true,image:{width:512,height:512}};
 const objects=[{isLight:true,castShadow:true},{material:{map:canvasTexture,uniforms:{sat:{value:satellite},reflection:{value:renderTarget}}}}];
 const c=vm.createContext({draw(){},recoveryPixelLimit:Infinity,lastDrawTime:1,
  previousShadowState:[1],previousShadowCoverage:[1],previousShadowSun:{},previousShadowUpdate:1,
  renderer:{shadowMap:{enabled:true}},scene:{traverse:callback=>objects.forEach(callback)},firstGPUFrame:false});
 vm.runInContext(source.slice(source.indexOf(' draw.restore=()=>{'),source.lastIndexOf(' return draw;')),c);
 c.draw.restore();
 assert.equal(c.recoveryPixelLimit,921600);assert.equal(c.lastDrawTime,null);
 assert.equal(c.renderer.shadowMap.enabled,false);assert.equal(objects[0].castShadow,false);
 assert.equal(c.previousShadowState.length,0);assert.equal(c.previousShadowCoverage.length,0);
 assert.equal(canvasTexture.needsUpdate,true);assert.equal(satellite.needsUpdate,true);
 assert.equal(renderTarget.needsUpdate,undefined);assert.equal(c.firstGPUFrame,true);
});
