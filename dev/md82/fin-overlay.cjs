// From project root: node dev/md82/tail.cjs
const fs=require('fs'),path=require('path'),http=require('http'),os=require('os'),{spawn}=require('child_process');
const uncapped=process.argv.includes('--uncapped');
const root=process.cwd(),session=fs.mkdtempSync(path.join(os.tmpdir(),'md82-bench-'));

function finOutline(){
 const parts=require('./twa.cjs').parts.filter(p=>[836,840,843,844].includes(p.id));
 const rows=[];
 for(let k=680;k<=1248;k++){
  const y=k/1000,xs=[];
  for(const {pts,ix} of parts)for(let i=0;i<ix.length;i++){
   const a=pts[ix[i]],b=pts[ix[i%3===2?i-2:i+1]],t=(y-a[1])/(b[1]-a[1]),x=a[0]+t*(b[0]-a[0]);
   if(t>=0&&t<=1&&x<-1.5)xs.push(x);
  }
  if(xs.length)rows.push([y,Math.max(...xs),Math.min(...xs)]);
 }
 return rows;
}
async function benchmark(rows){
 const c=document.getElementById('scene'),draw=createAirportRenderer(c),out=document.createElement('canvas'),W=650,H=470;
 const views=[[Math.PI,0,-2.23,.91,1.91]];
 out.width=W*2;out.height=H*views.length+30;
 const g=out.getContext('2d');g.fillStyle='#162637';g.fillRect(0,0,out.width,out.height);g.font='bold 17px Arial';g.fillStyle='white';
 const paints=['fat','fat'];
 for(let i=0;i<2;i++){
 const f={...flights.find(x=>x.model==='MD-82'&&x.livery===paints[i]),variant:'standard'};await FleetLoader.ensure(f);
 g.fillText(i?'MD-82 + TWA GLB outline':'MD-82 FAT',i*W+15,21);
 for(const [j,[yaw,pitch,x,y,w,clay]] of views.entries()){
 await new Promise(requestAnimationFrame);
 draw([{airframe:f,mesh:f.cleanMesh,rotors:f.rotors,surfaces:f.surfaces,gears:f.gears,x:0,y:20,z:0,gear:1,engineRpm:0,previewLights:false,groundContact:false}],{x,y:20+y,z:0,yaw,pitch,clay:!!clay,perspective:false},W,H,W/w,2,1,'morning');
 g.drawImage(c,i*W,30+j*H,W,H);
 if(i){
  g.strokeStyle='#0effda';g.lineWidth=1.7;
  for(const k of [1,2]){
   g.beginPath();
   for(const row of rows)g.lineTo(W*1.5-(row[k]-x)*W/w,30+H*.52-(row[0]-y)*W/w);
   g.stroke();
  }
 }
 }}
 await fetch('/sheet',{method:'POST',body:out.toDataURL()});
 await fetch('/result',{method:'POST',body:'{}'});
}
let child;
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 if(req.method==='POST'){
 let data='';req.on('data',b=>data+=b);req.on('end',()=>{
 if(name==='/sheet')fs.writeFileSync(path.join(__dirname,'fin-overlay.png'),Buffer.from(data.split(',')[1],'base64'));
 else console.log(name,data);
 
 res.end('ok');if(name==='/result'||name==='/error'){if(name==='/error')process.exitCode=1;child.kill();server.close();clearTimeout(timeout)}
 });return}
 if(name==='/viewer/check'){
 const html=fs.readFileSync('viewer/index.html','utf8').replace(/<script[^>]+src="(?:hangar.js|[^"]*fleet-paint-editor.js)[^"]*"[^>]*><\/script>/g,'');
 res.setHeader('Content-Type','text/html;charset=utf-8');res.end(html+'<script>('+benchmark+')('+JSON.stringify(finOutline())+').catch(e=>fetch("/error",{method:"POST",body:e.stack}))</script>');return}
 const p=path.resolve(root,'.'+decodeURIComponent(name));
 if(!p.startsWith(root+path.sep)||!/[.](js|css|png|jpg|webp|svg)$/i.test(p)){res.writeHead(404).end();return}
 if(p.endsWith('.js'))res.setHeader('Content-Type','text/javascript');
 fs.readFile(p,(err,b)=>err?res.writeHead(404).end():res.end(b))
});
const timeout=setTimeout(()=>{child.kill();server.close();process.exitCode=1},240000);
server.listen(0,'127.0.0.1',()=>{
 child=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new',...(uncapped?['--disable-frame-rate-limit','--disable-gpu-vsync']:[]),'--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking','--user-data-dir='+session,'http://127.0.0.1:'+server.address().port+'/viewer/check'+(uncapped?'?free=1':'')],{windowsHide:true,stdio:'ignore'})
});


