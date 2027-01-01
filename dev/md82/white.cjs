// From project root: node dev/md82/white.cjs D:/image.jpg
const fs=require('fs'),path=require('path'),http=require('http'),os=require('os'),{spawn}=require('child_process');
const uncapped=process.argv.includes('--uncapped');
const root=process.cwd(),session=fs.mkdtempSync(path.join(os.tmpdir(),'md82-bench-'));
async function benchmark(){
 const canvas=document.getElementById('scene'),draw=createAirportRenderer(canvas);
 const photo=new Image();photo.src='/photo';await photo.decode();
 const f={...flights.find(x=>x.model==='MD-82'),variant:'standard',livery:'white',color:'#f5f6f3',accent:'#fff'};
 await FleetLoader.ensure(f);
 for(const g of f.gears)for(const d of g.doors)for(const p of d.mesh)p.color='#f5f6f3';
 const out=document.createElement('canvas');out.width=1800;out.height=960;
 const ctx=out.getContext('2d');ctx.fillStyle='#172737';ctx.fillRect(0,0,1800,960);
 ctx.font='bold 21px Arial';ctx.fillStyle='#fff';
 ctx.fillText('PHOTO',20,31);ctx.fillText('MD-82   /   WHITE',920,31);
 const render=async()=>{
 await new Promise(requestAnimationFrame);
 draw([{airframe:f,mesh:f.cleanMesh,rotors:f.rotors,surfaces:f.surfaces,gears:f.gears,x:0,y:20,z:0,gear:1,engineRpm:0,previewLights:false}],{x:-.145,y:20.412,z:0,yaw:1.401,pitch:.005,perspective:true},2000,1333,610,1.5,1,'morning');
 ctx.drawImage(canvas,0,0,canvas.width,canvas.height,900,46,900,600);
 ctx.drawImage(canvas,700*1.5,590*1.5,500*1.5,170*1.5,900,654,900,306);
 };
 ctx.drawImage(photo,0,46,900,600);
 ctx.drawImage(photo,700,590,500,170,0,654,900,306);
 await render();
 await fetch('/sheet',{method:'POST',body:out.toDataURL()});
 await fetch('/result',{method:'POST',body:'{}'});
}
let child;
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 if(name==='/photo'){res.setHeader('Content-Type','image/jpeg');fs.createReadStream(process.argv[2]).pipe(res);return}
 // Only the photo test uses the long lens and directional key light.
 if(name==='/js/airport-lighting.js'){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync('js/airport-lighting.js','utf8').replace('scale / (h * 1.02)','0.019').replace(/const shadowSunVec=computeKinmenSunDir.*;/,'const shadowSunVec=[.28,.36,.9];'));return}
 if(req.method==='POST'){
 let data='';req.on('data',b=>data+=b);req.on('end',()=>{
 if(name==='/sheet')fs.writeFileSync(path.join(__dirname,'white.png'),Buffer.from(data.split(',')[1],'base64'));
 else console.log(name,data);
 
 res.end('ok');if(name==='/result'||name==='/error'){if(name==='/error')process.exitCode=1;child.kill();server.close();clearTimeout(timeout)}
 });return}
 if(name==='/viewer/check'){
 const html=fs.readFileSync('viewer/index.html','utf8').replace(/<script[^>]+src="(?:hangar.js|[^"]*fleet-paint-editor.js)[^"]*"[^>]*><\/script>/g,'');
 res.setHeader('Content-Type','text/html;charset=utf-8');res.end(html+'<script>('+benchmark+')().catch(e=>fetch("/error",{method:"POST",body:e.stack}))</script>');return}
 const p=path.resolve(root,'.'+decodeURIComponent(name));
 if(!p.startsWith(root+path.sep)||!/[.](js|css|png|jpg|webp|svg)$/i.test(p)){res.writeHead(404).end();return}
 if(p.endsWith('.js'))res.setHeader('Content-Type','text/javascript');
 fs.readFile(p,(err,b)=>err?res.writeHead(404).end():res.end(b))
});
const timeout=setTimeout(()=>{child.kill();server.close();process.exitCode=1},240000);
server.listen(0,'127.0.0.1',()=>{
 child=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new',...(uncapped?['--disable-frame-rate-limit','--disable-gpu-vsync']:[]),'--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking','--user-data-dir='+session,'http://127.0.0.1:'+server.address().port+'/viewer/check'+(uncapped?'?free=1':'')],{windowsHide:true,stdio:'ignore'})
});


