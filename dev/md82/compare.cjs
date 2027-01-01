// From project root: node dev/md82/compare.cjs
const fs=require('fs'),path=require('path'),http=require('http'),os=require('os'),{spawn}=require('child_process');
const uncapped=process.argv.includes('--uncapped');
const root=process.cwd(),session=fs.mkdtempSync(path.join(os.tmpdir(),'md82-bench-'));
async function benchmark(){
 const c=document.getElementById('scene'),draw=createAirportRenderer(c),out=document.createElement('canvas'),W=720,H=290;
 const views=[[1.415,-.017,0,.61,3.94],[0,0,0,.58,6.7],[.15,.04,1.45,.43,2.28],[-.32,.14,-1.23,.52,2.15],[.36,-.37,0,.31,3.1],[.1,.02,1.48,.43,2.25,true]];
 out.width=W*2;out.height=H*views.length+30;
 const g=out.getContext('2d');g.fillStyle='#162637';g.fillRect(0,0,out.width,out.height);g.font='bold 17px Arial';g.fillStyle='white';
 const paints=['fat','uland'];
 for(let i=0;i<2;i++){
 const f={...flights.find(x=>x.model==='MD-82'&&x.livery===paints[i]),variant:'standard'};await FleetLoader.ensure(f);
 g.fillText(i?'U-Land Airlines':'Far Eastern Air Transport',i*W+15,21);
 for(const [j,[yaw,pitch,x,y,w,clay]] of views.entries()){
 await new Promise(requestAnimationFrame);
 draw([{airframe:f,mesh:f.cleanMesh,rotors:f.rotors,surfaces:f.surfaces,gears:f.gears,x:0,y:20,z:0,gear:1,engineRpm:0,previewLights:false,groundContact:false}],{x,y:20+y,z:0,yaw,pitch,clay:!!clay,perspective:false},W,H,W/w,2,1,'morning');
 g.drawImage(c,i*W,30+j*H,W,H);
 }}
 await fetch('/sheet',{method:'POST',body:out.toDataURL()});
 await fetch('/result',{method:'POST',body:'{}'});
}
let child;
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 if(req.method==='POST'){
 let data='';req.on('data',b=>data+=b);req.on('end',()=>{
 if(name==='/sheet')fs.writeFileSync(path.join(__dirname,'seam.png'),Buffer.from(data.split(',')[1],'base64'));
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

