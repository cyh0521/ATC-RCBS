// Browser integration review against a dedicated headless Edge CDP endpoint.
// Start tools/mission-server.cjs and Edge --headless=new --remote-debugging-port=9229 first.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),base=process.env.ATC_TEST_URL||'http://127.0.0.1:8091';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const target=await fetch('http://127.0.0.1:9229/json/new?about:blank',{method:'PUT'}).then(r=>r.json());
 if(!target)throw Error('No dedicated review tab');
 const ws=new WebSocket(target.webSocketDebuggerUrl),pending=new Map();let seq=0;
 await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail;});
 const errors=[];ws.onmessage=event=>{const m=JSON.parse(event.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+': '+m.params.exceptionDetails.exception?.description);};
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const wait=async expression=>{for(let i=0;i<160;i++){if(await evaluate(expression))return;await delay(200);}throw Error('Timed out: '+expression);};
 const size=async(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
 const navigate=async url=>{await send('Page.navigate',{url});await wait('document.readyState==="complete"');};
 const shot=async file=>{const {data}=await send('Page.captureScreenshot',{format:file.endsWith('.jpg')?'jpeg':'png',quality:file.endsWith('.jpg')?88:undefined});fs.writeFileSync(file,Buffer.from(data,'base64'));};
 try{
  await send('Page.enable');await send('Runtime.enable');
  if(process.argv.includes('--capture')){
   await size(1280,720);await navigate(base+'/scene.html?mission=introductory');
   await wait('typeof game!=="undefined" && typeof sceneReady!=="undefined" && sceneReady && !document.getElementById("loading-screen")');
   await evaluate(`document.head.appendChild(Object.assign(document.createElement('style'),{textContent:'.hud-layer,.modal-backdrop,#alert-banner,#score-toast{visibility:hidden!important}'}));setView(1);`);
   await delay(2200);await evaluate('render()');await shot(path.join(root,'assets/missions/introductory.jpg'));console.log('Captured actual game scene');
  }else{
   fs.mkdirSync(path.join(__dirname,'generated'),{recursive:true});
   await size(1440,900);await evaluate('window.scrollTo(0,0);document.getElementById("mission-dialog")?.scrollTo(0,0)');await navigate(base+'/');await wait('document.querySelectorAll(".mission-card").length===4');
   assert.equal(await evaluate('document.getElementById("mission-dialog").matches(":modal")'),true,'mission menu is a native modal');
   assert.equal(await evaluate('document.getElementById("mission-dialog").contains(document.activeElement)'),true,'focus stays inside dialog');
   assert.equal(await evaluate('getComputedStyle(document.querySelector(".mission-launch")).boxShadow'),'none','flat mission button');
   assert.equal(await evaluate('getComputedStyle(document.querySelector(".mission-launch")).backgroundImage'),'none','no button gradient');
   await evaluate('ATCMenuDialog.close()');assert.equal(await evaluate('document.getElementById("mission-dialog").open'),false);
   await evaluate('ATCMenuDialog.open()');assert.equal(await evaluate('document.getElementById("mission-dialog").matches(":modal")'),true);
   assert.equal(await evaluate('typeof THREE'),'undefined','menu must not load 3D engine');
   assert.equal(await evaluate('typeof ATC_MISSION'),'undefined','menu must not execute scene data');
   assert.equal(await evaluate('document.querySelectorAll(".mission-card.available").length'),1);
   assert.equal(await evaluate('document.querySelector(".mission-description").textContent'),await evaluate('fetch("missions/introductory.js").then(r=>r.text()).then(s=>MissionFormat.parse(s).description.split(/\\n\\s*\\n/)[0])'));
   await wait('document.querySelector(".mission-cover img").complete');
   assert.equal(await evaluate('document.querySelector(".mission-cover img").naturalWidth>0'),true);
   for(const [w,h] of [[1920,1080],[1440,900],[1366,768],[1280,720],[1024,768],[390,844],[390,664]]){
    await size(w,h);await delay(120);
    const d=await evaluate(`({width:innerWidth,scroll:document.documentElement.scrollWidth,bottom:Math.max(...[...document.querySelectorAll('.mission-card')].map(e=>e.getBoundingClientRect().bottom)),height:innerHeight})`);
    const ratios=await evaluate('[...document.querySelectorAll(".mission-cover")].map(e=>{const r=e.getBoundingClientRect();return r.width/r.height;})');
    assert.ok(ratios.every(r=>Math.abs(r-16/9)<.01),JSON.stringify({w,h,ratios}));
    {const modal=await evaluate('(()=>{const m=document.getElementById("mission-dialog"),r=m.getBoundingClientRect();return {top:r.top,bottom:r.bottom,scroll:m.scrollHeight,client:m.clientHeight}})()');assert.ok(modal.top>=0&&modal.bottom<=h,JSON.stringify(modal));assert.ok(modal.scroll<=modal.client+1,JSON.stringify({w,h,...modal}));}
    const visible=await evaluate('(()=>{const r=document.getElementById("mission-dialog").getBoundingClientRect();return [...document.querySelectorAll(".mission-card,.mission-launch,#menu-pagination")].every(e=>{const b=e.getBoundingClientRect();return b.top>=r.top&&b.bottom<=r.bottom&&b.left>=r.left&&b.right<=r.right;});})()');
    assert.ok(visible,JSON.stringify({w,h,issue:'card or control clipped'}));
    assert.equal(await evaluate('getComputedStyle(document.getElementById("mission-menu-title")).outlineStyle'),'none','no focus frame on title');
    assert.ok(d.scroll<=d.width,JSON.stringify(d));if(w>=1280){assert.ok(d.bottom<=h,JSON.stringify(d));const bottom=await evaluate('document.getElementById("menu-pagination").getBoundingClientRect().bottom');assert.ok(bottom<=h,JSON.stringify({w,h,bottom}));}
   }
   assert.equal(await evaluate('document.querySelectorAll(".section-bar,.cover-tag,.card-meta,.mission-status,.menu-footer").length'),0,'removed redundant labels');
   assert.equal(await evaluate('document.querySelector(".mission-title-text").textContent'),'初階管制');
   assert.equal(await evaluate('document.querySelector(".brand-mark img").complete && document.querySelector(".brand-mark img").naturalWidth>0'),true,'generated ATR icon loads');
   await size(1440,900);await evaluate('window.scrollTo(0,0);document.getElementById("mission-dialog")?.scrollTo(0,0)');
   assert.equal(await evaluate('parseFloat(getComputedStyle(document.querySelector(".mission-description")).fontSize)>=16'),true,'larger mission text');
   assert.equal(await evaluate('document.querySelector(".page-number[aria-current=page] .route-node").textContent'),'01');
   const firstPageLayout=await evaluate(`({heights:[...document.querySelectorAll('.mission-card')].map(e=>e.getBoundingClientRect().height),nav:document.getElementById('menu-pagination').getBoundingClientRect().top,bottom:document.querySelector('.mission-card').getBoundingClientRect().bottom})`);
   assert.equal(new Set(firstPageLayout.heights).size,1,'all mission cards have same fixed height');
   assert.ok(firstPageLayout.nav-firstPageLayout.bottom<=48,'pagination has a modest gap below cards');
   assert.equal(await evaluate('document.querySelector(".brand-mark img").getBoundingClientRect().width>=150'),true,'larger ATR icon');
   await evaluate('document.getElementById("page-next").click()');
   const secondPageLayout=await evaluate(`({heights:[...document.querySelectorAll('.mission-card')].map(e=>e.getBoundingClientRect().height),nav:document.getElementById('menu-pagination').getBoundingClientRect().top})`);
   assert.deepEqual(secondPageLayout.heights,firstPageLayout.heights,'short descriptions do not shrink cards');
   assert.equal(secondPageLayout.nav,firstPageLayout.nav,'pagination stays in place across pages');
   assert.deepEqual(await evaluate('[...document.querySelectorAll(".mission-number")].map(n=>n.textContent)'),['05','06','07','08']);
   assert.equal(await evaluate('document.querySelectorAll(".available").length'),0);
   assert.equal(await evaluate('document.getElementById("page-next").disabled'),true);
   await evaluate('window.scrollTo(0,0);document.getElementById("mission-dialog")?.scrollTo(0,0)');await delay(120);await shot(path.join(__dirname,'generated/mission-menu-page-2.png'));
   await evaluate('document.querySelector(".page-number").click()');
   assert.deepEqual(await evaluate('[...document.querySelectorAll(".mission-number")].map(n=>n.textContent)'),['01','02','03','04']);
   console.log('PASS: eight numbered positions, page buttons and boundaries, simplified labels, larger text, generated ATR');
   await size(1440,900);await evaluate('window.scrollTo(0,0);document.getElementById("mission-dialog")?.scrollTo(0,0)');await shot(path.join(__dirname,'generated/mission-menu.png'));
   await evaluate('document.querySelector(".mission-launch").click()');
   await wait('location.pathname.endsWith("scene.html") && typeof game!=="undefined" && !document.getElementById("loading-screen")');
   assert.equal(await evaluate('game.paused'),true);assert.equal(await evaluate('game.time'),0);
   assert.equal(await evaluate('document.querySelectorAll("#briefing-modal .brief-flights").length'),0);
   assert.equal(await evaluate('document.getElementById("brief-rwy").textContent.includes("undefined")'),false);
   for(const [w,h] of [[1440,900],[1366,768],[1280,720],[1024,768]]){
    await size(w,h);await delay(120);const d=await evaluate(`(()=>{const c=document.querySelector('#briefing-modal .modal-card'),r=c.getBoundingClientRect();return {top:r.top,bottom:r.bottom,scroll:c.scrollHeight,client:c.clientHeight,overflow:getComputedStyle(c).overflowY}})()`);
    assert.ok(d.top>=0&&d.bottom<=h,JSON.stringify({w,h,...d}));assert.ok(d.scroll<=d.client+1,JSON.stringify(d));
   }
   await size(1440,900);await evaluate('window.scrollTo(0,0);document.getElementById("mission-dialog")?.scrollTo(0,0)');await shot(path.join(__dirname,'generated/mission-briefing.png'));
   await evaluate('document.getElementById("start-shift").click()');assert.equal(await evaluate('game.paused'),false);await wait('game.time>0');
   console.log('PASS: four cards, lazy 3D loading, actual thumbnail, first paragraph, responsive layout, non-scrolling briefing, paused briefing, start simulation');
   // Static hosting has no mission API: the published catalog must still work.
   const fallback=await send('Page.addScriptToEvaluateOnNewDocument',{source:String.raw`const originalFetch=window.fetch.bind(window);window.fetch=(input,...args)=>String(input)==='api/missions'?Promise.resolve(new Response('',{status:404})):originalFetch(input,...args);`});
   await navigate(base+'/');await wait('document.querySelectorAll(".mission-card").length===4');assert.equal(await evaluate('document.querySelectorAll(".available").length'),1);
   await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:fallback.identifier});
   // Five authored missions exercise the next/previous page rather than clipping cards.
   const multi=await send('Page.addScriptToEvaluateOnNewDocument',{source:String.raw`const originalFetch=window.fetch.bind(window);window.fetch=async(input,...args)=>{const url=String(input);if(url==='api/missions')return new Response(JSON.stringify(Array.from({length:4},(_,i)=>({id:'extra-'+i,title:'額外任務'}))));if(/^missions\/extra-[0-3]\.js$/.test(url)){const source=await originalFetch('missions/introductory.js').then(r=>r.text());return new Response(source.replace('"id": "introductory"','"id": "'+url.split('/')[1].replace('.js','')+'"'));}return originalFetch(input,...args);};`});
   await navigate(base+'/');await wait('document.querySelectorAll(".available").length===4');
   assert.equal(await evaluate('document.getElementById("menu-pagination").hidden'),false);
   await evaluate('document.getElementById("page-next").click()');assert.equal(await evaluate('document.querySelectorAll(".available").length'),1);assert.equal(await evaluate('document.getElementById("page-next").disabled'),true);
   await evaluate('document.getElementById("page-prev").click()');assert.equal(await evaluate('document.querySelectorAll(".available").length'),4);
   await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:multi.identifier});console.log('PASS: static hosting catalog fallback and five-mission pagination');
   await navigate(base+'/?mission=introductory');await wait('location.pathname.endsWith("scene.html")&&typeof game!=="undefined"');assert.equal(await evaluate('game.mission.id'),'introductory');
   assert.deepEqual(errors,[],'browser runtime exceptions');console.log('PASS: editor preview URL compatibility; zero runtime exceptions');
  }
 }finally{await send('Target.closeTarget',{targetId:target.id});ws.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
