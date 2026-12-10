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
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`document.addEventListener('DOMContentLoaded',()=>{window.loadingMarkup=document.getElementById('loading-screen')?.outerHTML})`});
 await send('Page.navigate',{url:'http://127.0.0.1:8091/scene.html?mission=introductory'});
 let ready=false;for(let i=0;i<150;i++){if(await evaluate('typeof sceneReady!=="undefined" && sceneReady && !document.getElementById("loading-screen")')){ready=true;break}await new Promise(r=>setTimeout(r,200))}
 if(!ready)throw Error('Scene not ready');
 const out=__dirname;fs.mkdirSync(out,{recursive:true});
 const save=async file=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,file),Buffer.from(r.data,'base64'))};
 await save('briefing-theme.png');
 console.log(await evaluate(`JSON.stringify({brief:getComputedStyle(document.querySelector('#briefing-modal .modal-card')).backgroundColor,button:getComputedStyle(document.getElementById('start-shift')).backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth})`));
 await evaluate(`document.body.insertAdjacentHTML('beforeend',window.loadingMarkup)`);
 await new Promise(r=>setTimeout(r,300));await save('loading-theme.png');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
 await save('loading-theme-mobile.png');
 await evaluate(`document.getElementById('loading-screen').remove()`);await save('briefing-theme-mobile.png');
 console.log('Saved desktop and mobile loading/briefing previews'); }finally{await send('Page.close');ws.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

