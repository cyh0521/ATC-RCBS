// Launch a disposable introductory mission and exercise the real scene renderer.
const fs=require('fs'),path=require('path'),http=require('http'),os=require('os'),{spawn}=require('child_process');
const root=process.cwd(),profile=fs.mkdtempSync(path.join(os.tmpdir(),'b738-airport-'));
async function verify(){
 const post=(name,body)=>fetch('/'+name,{method:'POST',body});
 const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
 for(let i=0;!globalThis.firstGameFrame;i++){
  if(i%40===0)await post('progress',document.getElementById('ld-status')?.textContent||'waiting');
  if(i>600)throw Error(document.getElementById('ld-status')?.textContent||'Startup timeout');
  await new Promise(r=>setTimeout(r,250));
 }
 await post('progress','Scene ready'); game.paused=true;
 const index=game.planes.findIndex(p=>p.model==='B737-800'),plane=game.planes[index];
 assert(plane,'Missing B737-800');
 const files=[...document.scripts].map(s=>s.src).filter(p=>p.includes('b737-800/'));
 assert(files.length===1&&files[0].includes('/b737-800.js?'),files.join(','));
 const W=860,H=415,sheet=document.createElement('canvas');
 sheet.width=W*2;sheet.height=H*5;
 const ctx=sheet.getContext('2d');
 const views=[
  ['Mandarin', 'taxi',1,0,.4,.22,7,'morning'],
  ['China Airlines','taxi',1,0,-.24,.18,7,'morning'],
  ['Night taxi','taxi',1,0,-.78,.16,8.5,'night'],
  ['Night approach','approach',1,2,.95,.08,8.8,'night'],
  ['Landing gear down','approach',1,3,.48,.035,7.4,'morning'],
  ['Retracting','air',.5,4,.48,.035,7.4,'morning'],
  ['Gear up','air',0,5,.48,.035,7.4,'morning'],
  ['Flight controls','approach',1,4,-1.38,.14,8.4,'morning'],
  ['Fan A','takeoff',1,0,Math.PI/2,.015,.8,'morning'],
  ['Fan B','takeoff',1,0,Math.PI/2,.015,.8,'morning']
 ];
 const seen=[],spin=[],gear=[],angles=[];
 for(const [i,[name,phase,extension,alt,yaw,pitch,span,weather]] of views.entries()){
  if(i<2){
   const livery=i?'mandarin-ci':'mandarin';
   const base=availableFleet.find(x=>x.model==='B737-800'&&x.livery===livery);
   assert(base,'Missing '+livery);
   await post('progress','Build '+livery);
   flights[index]={...base,id:plane.id,variant:'standard'};
   plane.livery=livery;
  }
  Object.assign(plane,{phase,spawnAt:0,position:[1490,phase==='taxi'?454:535,alt],heading:0,gear:extension,bank:i===7?.16:0,pitch:i===7?.08:0,_prevH:i===7?-.04:0});
  if(i<2){plane.moveAfter=0;render()}
  preparingScene=true;render();preparingScene=false;
  const item=preparedItems.find(t=>t.flight===plane);
  assert(item?.airframe.surfaces.length===33&&item.rotors.length===2&&item.gears.length===3,'Missing gear or controls');
  assert(item.surfaces.filter(s=>s.type==="flap").flatMap(s=>s.trackJoints||[]).length===6,'Old aircraft loaded');
  const cam={x:item.x+(i>=8?.8:0),y:item.y+(i>=8?.32217:.75),z:item.z+(i>=8?.69189:0),yaw,pitch,perspective:true,zoom:5};
  for(let n=0;n<(i===7?7:2);n++){
   await new Promise(r=>setTimeout(r,68));
   airportRenderer(preparedItems,cam,W,H,W/span,1,(weather==='night'?300:0)+i*.21+n*.07,weather,false);
  }
  const group=globalThis.inspectedGroup;
  assert(group,'Aircraft group missing');
  const d=group.userData;
  seen.push(!!d.nightLights?.tail.visible);
  if(i===3||i===6)await post('progress',JSON.stringify({nav:item.airframe._navPos,nose:globalThis.fxProbe?.nose?.[0]?.lens.visible,lights:globalThis.fxProbe?.lights.map(l=>l.visible)}));
  gear.push(d.lastExtension);
  spin.push(d.rotors.map(r=>r.rotorAngle));
  angles.push(d.surfaces.map(s=>s.group.quaternion.w));
  const x=i%2*W,y=Math.floor(i/2)*H;
  ctx.drawImage(litCanvas,x,y,W,H);ctx.fillStyle='#102130cc';ctx.fillRect(x,y,211,31);
  ctx.fillStyle='#ffffff';ctx.font='bold 16px Arial';ctx.fillText(name,x+10,y+21);
  await post('progress',JSON.stringify([name,item.engineRpm,seen.at(-1),gear.at(-1),spin.at(-1)]));
 }
 await post('sheet',sheet.toDataURL());
 assert(seen[2]&&!seen[3]&&!seen[0],'Night lights');
 assert(gear[4]===1&&gear[5]===.5&&gear[6]===0,'Gear travel');
 assert(spin[8].every((v,k)=>v!==spin[9][k]),'Rotor stopped');
 assert(angles[7].every(v=>v<.9999999),'Control did not deflect');
 await post('result','Passed');
}
let child;
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 if(/scene.html|airport-3d|b737-800.js|viewer\/check|hangar.js/.test(name))console.log('Loading',name);
 if(req.method==='POST'){
  let data='';req.on('data',b=>data+=b);req.on('end',()=>{
   if(name==='/sheet')fs.writeFileSync(path.join(__dirname,'airport.png'),Buffer.from(data.split(',')[1],'base64'));
   else console.log(name,data.slice(0,750));
   res.end('ok');
   if(['/result','/error'].includes(name)){if(name==='/error')process.exitCode=1;child.kill();server.close();clearTimeout(timeout)}
  });return;
 }
 const p=path.resolve(root,'.'+decodeURIComponent(name));
 if(!p.startsWith(root+path.sep)||!/[.](html|js|json|css|png|jpg|webp|svg|woff2|mp3|wav|ogg)$/i.test(p)||!fs.existsSync(p)){res.writeHead(404).end();return}
 if(name==='/scene.html'){
  res.setHeader('Content-Type','text/html;charset=utf-8');
  return res.end(fs.readFileSync(p,'utf8').replace('<head>',`<head><script>onerror=(message,url,line)=>fetch('/progress',{method:'POST',body:message+' '+url+' '+line})</script>`)+'<script>('+verify+')().catch(e=>fetch("/error",{method:"POST",body:String(e)+" "+e.stack}))</script>');
 }
 if(p.endsWith('.js'))res.setHeader('Content-Type','text/javascript');
 // Expose read-only probes in the test response only.
 if(name==='/js/airport-3d.js')return res.end(fs.readFileSync(p,'utf8').replace('const setProgress=(pct,text)=>{',"const setProgress=(pct,text)=>{fetch('/progress',{method:'POST',body:text});").replace('startAirportScene().catch','startAirportScene().then(()=>globalThis.firstGameFrame=true).catch').replace("startupDiagnostics?.fail(error);console.error('Scene startup", "fetch('/error',{method:'POST',body:error.stack});startupDiagnostics?.fail(error);console.error('Scene startup"));
 if(name==='/js/ultra-aircraft.js')return res.end(fs.readFileSync(p,'utf8').replace('const state=states.get(af),spec=landingGearSpecs[af.model];',"const state=states.get(af),spec=landingGearSpecs[af.model];if(af.model==='B737-800')globalThis.fxProbe=state;"));
 if(name==='/js/airport-lighting.js')return res.end(fs.readFileSync(p,'utf8').replace('if (grp.userData.rotors) {',"if(item.airframe?.model==='B737-800')globalThis.inspectedGroup=grp; if (grp.userData.rotors) {"));
 fs.createReadStream(p).pipe(res);
});
const timeout=setTimeout(()=>{child.kill();server.close();process.exitCode=1},360000);
server.listen(0,'127.0.0.1',()=>{
 child=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--disable-renderer-backgrounding','--disable-background-timer-throttling','--window-size=960,620','--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking','--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port+'/scene.html?mission=introductory&quality=lite'],{windowsHide:true,stdio:'ignore'});child.once('exit',code=>{if(server.listening){console.error('Early exit',code);process.exitCode=1;server.close();clearTimeout(timeout)}});
});
