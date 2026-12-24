// Verify actual entry navigation and mission initialization before GPU startup.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const http=require('node:http');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function main(){
 const server=http.createServer((request,response)=>{
  const url=new URL(request.url,'http://localhost');
  const name=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
  if(!name.startsWith(root+path.sep)){response.writeHead(403).end();return;}
  fs.readFile(name,(error,data)=>{
   if(error){response.writeHead(404).end();return;}
   const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
   response.setHeader('Content-Type',types[path.extname(name)]||'application/octet-stream');response.end(data);
  });
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'rcbs-entry-'));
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
  await page('Page.enable');await page('Runtime.enable');
  await page('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  // Stop through the application's diagnostic hook after console/mission initialization.
  await page('Page.addScriptToEvaluateOnNewDocument',{source:`if(location.pathname.endsWith('/scene-v2.html')){const url=new URL(location.href);url.searchParams.set('diagnostics','1');url.searchParams.set('stop','webgl');history.replaceState(null,'',url);}`});
  const evaluate=async expression=>{
   const result=await page('Runtime.evaluate',{expression,returnByValue:true});
   if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));
   return result.result.value;
  };
  const waitFor=async expression=>{
   for(let i=0;i<240;i++){
    try{if(await evaluate(expression))return;}catch{}
    await delay(100);
   }
   throw Error('Wait failed '+expression);
  };
  const report=[];
  const verifyScene=async label=>{
   await waitFor(`typeof game!=='undefined' && game.mission?.id==='introductory' && !!document.getElementById('strip-0')`);
   const result=await evaluate(`({url:location.pathname,mission:game.mission.id,flights:game.planes.length,first:game.planes[0].id,preview:new URLSearchParams(location.search).get('preview')})`);
   assert.equal(result.url,'/scene-v2.html');assert.equal(result.first,'AE102');assert.equal(result.flights,5);
   report.push({label,...result});console.log(JSON.stringify(report.at(-1)));
  };
  await page('Page.navigate',{url:base+'/index.html'});
  await waitFor(`document.querySelectorAll('a.mission-launch').length>0`);
  const labels=await evaluate(`Array.from(document.getElementById('scene-mode').options,o=>o.textContent)`);
  assert.ok(labels.every(text=>!text.includes('擬真')&&!text.includes('經典')));
  await evaluate(`ATCMenuDialog.open();document.querySelector('a.mission-launch').click();`);
  await verifyScene('homepage');
  await page('Page.navigate',{url:base+'/index.html?mission=introductory&quality=lite'});
  await verifyScene('direct link');
  await page('Page.navigate',{url:base+'/scene.html?mission=introductory&quality=lite'});
  await verifyScene('legacy link');
  await page('Page.navigate',{url:base+'/mission-editor.html'});
  await waitFor(`document.querySelectorAll('#flights .flight-card').length===5`);
  await evaluate(`document.getElementById('play').click()`);
  await verifyScene('editor preview');
  assert.equal(report.at(-1).preview,'1');
  const directory=path.join(root,'dev/generated');fs.mkdirSync(directory,{recursive:true});
  fs.writeFileSync(path.join(directory,'mission-entry-browser.json'),JSON.stringify({passed:true,labels,scope:'Navigation and real mission initialization, diagnostic stop before WebGL',cases:report},null,2));
  console.log('All 4 actual entry flows initialized the Ultra mission');
 }finally{
  if(send)await send('Browser.close').catch(()=>{});
  socket?.close();child.kill();server.close();
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
