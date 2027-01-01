const fs=require('fs'),path=require('path'),http=require('http'),os=require('os'),{spawn}=require('child_process');
const root=process.cwd(),session=fs.mkdtempSync(path.join(os.tmpdir(),'b738-render-'));
async function benchmark(){
 const c=document.getElementById('scene'),draw=createAirportRenderer(c),out=document.createElement('canvas'),W=500,H=245;
 const views=[[0,0,0,.89,6],[Math.PI/2,0,0,.89,6],[.8,.3,0,.94,6.9], [0,1.57,0,0,5.9,540],[0,-1.57,0,0,5.9,540],[.65,.05,2.1,.41,1.9],[-.55,.13,-1.95,1.12,3.2],[1.38,-.05,.48,.38,3.1],[.58,-.12,2.08,.44,1.95,245,0],[.82,.28,0,.93,6.7,290,1,false]];
 const titles=['B737-800'];
 out.width=W*titles.length;out.height=views.reduce((s,v)=>s+(v[5]||H),30);
 const ctx=out.getContext('2d');ctx.fillStyle='#162637';ctx.fillRect(0,0,out.width,out.height);ctx.font='bold 18px Arial';ctx.fillStyle='white';
 for(const [i,title] of titles.entries()){
 const f={...fleetCatalog.find(f=>f.model==='B737-800'),livery:'mandarin-ci',variant:'standard',rotors:[],gears:[],surfaces:[]};
 await FleetLoader.ensure(f);
 ctx.fillText(title,i*W+15,21);let top=30;
 for(const [yaw,pitch,x,y,w,h=H,gear=1,clay=true] of views){
 await new Promise(requestAnimationFrame);
 draw([{airframe:f,mesh:f.cleanMesh||f.mesh,rotors:f.rotors,surfaces:f.surfaces,gears:f.gears,x:0,y:20,z:0,gear,engineRpm:0,previewLights:false,groundContact:false}],{x,y:20+y,z:0,yaw,pitch,clay:clay||!i,perspective:false},W,h,W/w,1,1,'morning');
 ctx.drawImage(c,i*W,top,W,h);top+=h;
 }
 await fetch('/progress',{method:'POST',body:title});
 }
 await fetch('/sheet',{method:'POST',body:out.toDataURL()});
 await fetch('/result',{method:'POST',body:'{}'});
}
const ge=process.argv.includes('--ge');
const a321view=process.argv.includes('--a321');
const rootView=process.argv.includes('--mdroot');
const md82=process.argv.includes('--md82');
const krueger=process.argv.includes('--krueger');
const review=process.argv.includes('--review');
const tracks=process.argv.includes('--tracks');
const controls=process.argv.includes('--controls');
const optimized=controls||process.argv.includes('--optimized');
const previous=process.argv.find(a=>a.startsWith('--baseline='))?.slice(11);
const baseline=optimized?(previous?fs.readFileSync(previous,'utf8'):require('./reference.cjs')):null;
const live=process.argv.includes('--hangar');
async function capture(){
 const canvas=document.getElementById('scene');
 for(let i=0;i<600;i++){
  await new Promise(requestAnimationFrame);
  if(i%60===0)await fetch('/progress',{method:'POST',body:document.getElementById('load-status').textContent||'waiting'});
  if(canvas.getAttribute('aria-busy')!=='false')continue;
  const label=document.getElementById('name').textContent;
  const error=document.getElementById('load-status').textContent;
  if(error||label!=='B737-800')throw Error(error||label);
  await new Promise(requestAnimationFrame);
  await fetch('/sheet',{method:'POST',body:canvas.toDataURL()});
  await fetch('/result',{method:'POST',body:label});return;
 }
 throw Error('Hangar loading timed out');
}
let child;
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 if(/scene.html|airport-3d|b737-800.js|viewer\/check|hangar.js/.test(name))console.log('Loading',name);
 if(optimized&&name==='/baseline.js'){res.setHeader('Content-Type','text/javascript');res.end(baseline);return}
 if(req.method==='POST'){
 let data='';req.on('data',b=>data+=b);req.on('end',()=>{
 if(tracks&&name==='/motion')fs.writeFileSync(path.join(__dirname,'tracks.webp'),Buffer.from(data.split(',')[1],'base64'));
 else if(name==='/sheet')fs.writeFileSync(path.join(__dirname,process.argv.includes('--roots')?'../a321/roots.png':ge?'../a321/transasia.png':a321view?'../a321/devices.png':rootView?'../md82/root.png':md82?'../md82/devices.png':krueger?'krueger.png':review?'review.png':tracks?'tracks.png':controls?'controls.png':optimized?'optimized.png':live?'hangar.png':'comparison.png'),Buffer.from(data.split(',')[1],'base64'));
 else console.log(name,data);
 
 res.end('ok');if(name==='/result'||name==='/error'){if(name==='/error')process.exitCode=1;child.kill();server.close();clearTimeout(timeout)}
 });return}
 if(name==='/viewer/check'){
 const html=live?fs.readFileSync("viewer/index.html","utf8"):fs.readFileSync('viewer/index.html','utf8').replace(/<script[^>]+src="(?:hangar.js|[^"]*fleet-paint-editor.js)[^"]*"[^>]*><\/script>/g,'');
 res.setHeader('Content-Type','text/html;charset=utf-8');res.end(html.replace('<head>',`<head><script>onerror=(message,url,line)=>fetch('/progress',{method:'POST',body:message+' '+url+' '+line})</script>`)+'<script>'+(process.argv.includes('--roots')?'history.replaceState(null,"","?roots");':'')+'('+(ge?require('../a321/transasia-render.cjs'):a321view?require('../a321/devices.cjs'):rootView?require('../md82/root.cjs'):md82?require('../md82/devices.cjs'):krueger?require('./krueger.cjs'):review?require('./review.cjs'):tracks?require('./tracks.cjs'):controls?require('./controls.cjs'):optimized?require('./compare-packed.cjs'):live?capture:benchmark)+')().catch(e=>fetch("/error",{method:"POST",body:String(e)+" "+e.stack}))</script>');return}
 const p=path.resolve(root,'.'+decodeURIComponent(name));
 if(!p.startsWith(root+path.sep)||!/[.](glb|js|css|png|jpg|webp|svg)$/i.test(p)){res.writeHead(404).end();return}
 if(p.endsWith('.js'))res.setHeader('Content-Type','text/javascript');
 fs.readFile(p,(err,b)=>err?res.writeHead(404).end():res.end(b))
});
const timeout=setTimeout(()=>{child.kill();server.close();process.exitCode=1},240000);
server.listen(0,'127.0.0.1',()=>{
 child=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--use-angle=swiftshader','--disable-renderer-backgrounding','--disable-background-timer-throttling','--window-size=1440,950',...(process.argv.includes("--current")?['--disable-frame-rate-limit','--disable-gpu-vsync']:[]),'--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking','--user-data-dir='+session,'http://127.0.0.1:'+server.address().port+'/viewer/check'+(live?'?model=B737-800&livery=mandarin-ci':process.argv.includes("--current")?'?free=1':'')],{windowsHide:true,stdio:'ignore'});child.once('exit',code=>{if(server.listening){console.error('Early exit',code);process.exitCode=1;server.close();clearTimeout(timeout)}})
});


