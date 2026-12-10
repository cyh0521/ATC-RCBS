const fs=require('node:fs'),path=require('node:path');
(async()=>{
 const target=await fetch('http://127.0.0.1:9229/json/new?about:blank',{method:'PUT'}).then(r=>r.json());
 const ws=new WebSocket(target.webSocketDebuggerUrl),pending=new Map();let seq=0;
 await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}};
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
 const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value};
 try{
 await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'http://127.0.0.1:8091/scene.html?mission=introductory'});
 let ready=false;for(let i=0;i<150;i++){if(await evaluate('typeof sceneReady!=="undefined" && sceneReady && !document.getElementById("loading-screen")')){ready=true;break}await new Promise(r=>setTimeout(r,200))}
 if(!ready)throw Error('Scene not ready');
 await evaluate(`document.head.appendChild(Object.assign(document.createElement('style'),{textContent:'.hud-layer,.modal-backdrop,#alert-banner,#score-toast,#view{visibility:hidden!important}'}));game.paused=true;game.planes[0].position=[95,rx(95),0];game.planes[0].heading=Math.atan2(rx(96)-rx(95),1);game.planes[0].gear=1;setView(3);`);
 await new Promise(r=>setTimeout(r,1800));await evaluate('render()');
 const shot=await send('Page.captureScreenshot',{format:'jpeg',quality:91});
 fs.writeFileSync(path.join(__dirname,'../assets/ui/loading-runway-aircraft.jpg'),Buffer.from(shot.data,'base64'));
 console.log('Captured 1920x1080 gameplay background');
 }finally{await send('Page.close');ws.close()}
})().catch(e=>{console.error(e);process.exitCode=1});



