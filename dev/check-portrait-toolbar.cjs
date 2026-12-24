// Render the actual scene toolbar and shared CSS without loading the 3D scene.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function main(){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'rcbs-toolbar-'));
 const child=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',[
  '--headless=new','--no-first-run','--no-default-browser-check','--remote-debugging-port=0',
  '--user-data-dir='+profile,'about:blank'
 ],{windowsHide:true,stdio:'ignore'});
 let socket,send;
 try{
  const file=path.join(profile,'DevToolsActivePort');
  for(let i=0;i<150&&!fs.existsSync(file);i++)await delay(100);
  const [port,endpoint]=fs.readFileSync(file,'utf8').trim().split('\n');
  socket=new WebSocket('ws://127.0.0.1:'+port+endpoint);
  await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
  const pending=new Map();let id=0;
  socket.onmessage=event=>{
   const message=JSON.parse(event.data),entry=pending.get(message.id);
   if(entry){pending.delete(message.id);clearTimeout(entry.timer);message.error?entry.reject(message.error):entry.resolve(message.result);}
  };
  send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{
   const key=++id,timer=setTimeout(()=>reject(Error('Timeout '+method)),15000);
   pending.set(key,{resolve,reject,timer});socket.send(JSON.stringify({id:key,method,params,sessionId}));
  });
  const target=await send('Target.createTarget',{url:'about:blank'});
  const {sessionId}=await send('Target.attachToTarget',{targetId:target.targetId,flatten:true});
  const page=(method,params)=>send(method,params,sessionId);
  await page('Page.enable');
  await page('Emulation.setDeviceMetricsOverride',{width:375,height:556,deviceScaleFactor:1,mobile:true});
  await page('Emulation.setTouchEmulationEnabled',{enabled:true});
  const source=read('js/airport-console.js');
  const setup=source.slice(source.indexOf('function setupPortraitRail('),source.indexOf('\nfunction initConsole'));
  const symbols=source.slice(source.indexOf(" const toolbar=document.querySelector('.topbar');"),source.indexOf(' setupPortraitRail(toolbar);'));
  const radarBinding=source.slice(source.indexOf(' const mobileRadars='),source.indexOf(' if(rFold)',source.indexOf(' const mobileRadars=')));
  const scene=read('scene-v2.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'');
  const html=scene.replace('</head>','<style>'+read('css/scene-mobile.css')+'</style></head>');
  const {frameTree}=await page('Page.getFrameTree');
  await page('Page.setDocumentContent',{frameId:frameTree.frame.id,html});
  const evaluate=async expression=>{
   const result=await page('Runtime.evaluate',{expression,returnByValue:true});
   if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));
   return result.result.value;
  };
  await evaluate(`const get=id=>document.getElementById(id);const portraitSceneLayout=matchMedia('(orientation:portrait) and (pointer:coarse) and (max-width:600px)');let radarMode='tma';const syncSmallModeUi=()=>{};const drawRadar=()=>{};${setup}\n${symbols}\nsetupPortraitRail(toolbar);${radarBinding}\ndocument.getElementById('loading-screen')?.remove();`);
  const state=await evaluate(`(()=>{const b=get('mobile-rate'),s=b.querySelector('svg'),text=b.querySelector('span'),r=s.getBoundingClientRect(),t=text.getBoundingClientRect(),p=get('pause').getBoundingClientRect();return {portrait:portraitSceneLayout.matches,fill:getComputedStyle(s).fill,width:r.width,height:r.height,offset:Math.abs(r.y+r.height/2-t.y-t.height/2),display:getComputedStyle(get('pause')).display,pauseY:p.y};})()`);
  assert.equal(state.portrait,true);assert.equal(state.fill,'none');assert.equal(state.width,20);assert.equal(state.height,20);assert.ok(state.offset<1);assert.ok(['flex','inline-flex'].includes(state.display));
  await page('DOM.enable');await page('CSS.enable');
  const {root:documentRoot}=await page('DOM.getDocument');
  const {nodeId}=await page('DOM.querySelector',{nodeId:documentRoot.nodeId,selector:'#pause'});
  await page('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:['active']});
  assert.equal(await evaluate("get('pause').getBoundingClientRect().y"),state.pauseY);
  await page('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:[]});
  const radarState=await evaluate(`(()=>{const opener=document.querySelector('.rail-open');opener.click();const radar=document.querySelector('[data-radar="tma"]');radar.click();const opened=get('radar-panel').classList.contains('mobile-open');radar.click();const closed=!get('radar-panel').classList.contains('mobile-open');const expanded=get('portrait-rail').classList.contains('expanded');return {opened,closed,expanded,label:opener.getAttribute('aria-label')};})()`);
  assert.equal(radarState.opened,true);assert.equal(radarState.closed,true);assert.equal(radarState.expanded,true);assert.equal(radarState.label,'收合工具列');
  await evaluate("document.querySelectorAll('.show').forEach(el=>el.classList.remove('show'));get('mobile-rate').classList.add('active');get('mobile-rate').querySelector('span').textContent='2x';");
  const capture=await page('Page.captureScreenshot',{format:'png',clip:{x:0,y:0,width:375,height:110,scale:2}});
  const out=path.join(root,'dev/generated');fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'portrait-toolbar.png'),Buffer.from(capture.data,'base64'));
  console.log(JSON.stringify({passed:true,...state,radar:radarState}));
 }finally{
  if(send)await send('Browser.close').catch(()=>{});
  socket?.close();child.kill();
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
