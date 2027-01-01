// From project root: node dev/md82/benchmark.cjs
const fs=require('fs'),path=require('path'),http=require('http'),os=require('os'),{spawn}=require('child_process');
const uncapped=process.argv.includes('--uncapped');
const root=process.cwd(),session=fs.mkdtempSync(path.join(os.tmpdir(),'md82-bench-'));
async function benchmark(){
 const canvas=document.getElementById('scene'),draw=createAirportRenderer(canvas),gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
 const ext=gl.getExtension('WEBGL_debug_renderer_info'),gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown';
 const sheet=document.createElement('canvas');sheet.width=1440;sheet.height=4*202;
 const ctx=sheet.getContext('2d');ctx.fillStyle='#455361';ctx.fillRect(0,0,sheet.width,sheet.height);
 const frame=()=>new Promise(r=>requestAnimationFrame(r));
 const send=(k,data)=>fetch('/'+k,{method:'POST',body:data});
 const reports=[],list=[];
 for(const livery of ['fat','uland']){
  const f={...flights.find(x=>x.model==='MD-82'&&x.livery===livery),variant:'standard'};
  await FleetLoader.ensure(f);list.push(f);
 }
 function render(f,wx,t,n,detail){
  const gear=(1+Math.cos(2*Math.PI*t))/2,phase=Math.sin(t*Math.PI*2),lift=1-gear;
  const x=2*t,y=20+lift,bank=detail?0:phase*.42,pitch=detail?0:.17*lift;
  const closed=gear<=.001&&f.stowedExterior;
  draw([{airframe:f,mesh:closed||f.cleanMesh,gears:closed?[]:f.gears,rotors:f.rotors,surfaces:f.surfaces,x,y,z:0,gear,angle:detail?0:phase*.25,bank,pitch,
   engineRpm:7.5+5.9*lift,previewLights:true,previewHeat:true,surfaceAngles:{flap:gear*.46,elevator:phase*.25,rudder:phase*.28,aileron:phase*.18}}],
   detail?{x:x+detail[0],y:y+detail[1],z:0,yaw:.18,pitch:-.65,perspective:false}:{x,y:y+.55,z:0,yaw:.24+.5*lift,pitch:.14-.45*lift,perspective:false},1280,720,detail?620:172,1,performance.now()/1000,wx);
 }
 // Read the actual airframe transform after Three.js has composed the scene.
 const poseChecks=[];
 for(const f0 of list.slice(0,2)){
 const roof=x=>Math.max(...f0.cleanMesh.filter(p=>p.airframePart==='fuselage').flatMap(p=>p.vertices).filter(p=>Math.abs(p[0]-x)<1e-6).map(p=>p[1]));
 const back=new THREE.Vector3(-1,roof(-1),0),front=new THREE.Vector3(2,roof(2),0);
 for(const input of [0,5,-3]){
  let actual;
  const update=THREE.Group.prototype.updateMatrixWorld;
  THREE.Group.prototype.updateMatrixWorld=function(force){
   const result=update.call(this,force);
   if(this.userData.airframe===f0){
    const v=front.clone().applyMatrix4(this.matrixWorld).sub(back.clone().applyMatrix4(this.matrixWorld));
    actual=Math.atan2(v.y,v.x)*180/Math.PI;
   }
   return result;
  };
  try{
   await frame();
   draw([{airframe:f0,mesh:f0.cleanMesh,gears:f0.gears,rotors:f0.rotors,surfaces:f0.surfaces,x:0,y:20,z:0,gear:1,pitch:input*Math.PI/180}],
    {x:0,y:20.55,z:0,yaw:0,pitch:0,perspective:false},1280,720,172,1,performance.now()/1000,'morning');
  }finally{THREE.Group.prototype.updateMatrixWorld=update}
  if(!Number.isFinite(actual)||Math.abs(actual-input)>.0001)throw Error('Rendered pitch '+input+' => '+actual);
  poseChecks.push({variant:f0.variant,input,actual});
 }
 }
 await send('log',JSON.stringify(poseChecks));
 let tick=0;
 for(const wx of ['morning','night'])for(const f of list){
  const row=reports.length;
  for(const [col,t] of [0,.25,.5].entries()){
   await frame();render(f,wx,t,tick++);ctx.drawImage(canvas,col*480,row*202,480,202);
   ctx.fillStyle='white';ctx.font='13px Arial';ctx.fillText([f.variant,f.livery,wx,[100,50,0][col]+'%'].join(' / '),col*480+8,row*202+16);
  }
  reports.push({variant:f.variant,livery:f.livery,wx,runs:[]});
  await send('log',JSON.stringify(reports.at(-1)));
 }
 await send('sheet',sheet.toDataURL());
 sheet.width=1600;sheet.height=900;ctx.fillStyle='#455361';ctx.fillRect(0,0,1600,900);
 for(const [row,f] of list.entries())for(const [k,centre] of [[2.6,.23],[0,.25]].entries())for(const [col,t] of [0,.25,.4,.5].entries()){
  await frame();render(f,'morning',t,tick++,centre);ctx.drawImage(canvas,col*400,(row*2+k)*225,400,225);
 }
 await send('gear',sheet.toDataURL());
 for(let pass=0;pass<2;pass++)for(const r of pass?[...reports].reverse():reports){
  const f=list.find(f=>f.variant===r.variant&&f.livery===r.livery);
  for(let i=0;i<6;i++){await frame();render(f,r.wx,i/6,tick++)}
  await frame();const start=performance.now(),frames=location.search?240:90;
  for(let i=0;i<frames;i++){render(f,r.wx,i/frames,tick++);await frame()}
  const ms=performance.now()-start;
  r.runs.push({frames,ms,fps:+(1000*frames/ms).toFixed(2)});
  if(gl.isContextLost()||gl.getError())throw Error('WebGL failure');
  await send('log',JSON.stringify(r));
 }
 await send('result',JSON.stringify({gpu,poseChecks,width:canvas.width,height:canvas.height,browser:navigator.userAgent,reports},null,2));
}
let child;
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 if(req.method==='POST'){
 let data='';req.on('data',b=>data+=b);req.on('end',()=>{
 if(name==='/sheet'||name==='/gear'){if(!uncapped)fs.writeFileSync(path.join(__dirname,name==='/gear'?'gear-level.png':'flight-level.png'),Buffer.from(data.split(',')[1],'base64'));}
 else console.log(name,data);
 if(name==='/result')fs.writeFileSync(path.join(__dirname,uncapped?'fps-level-uncapped.json':'fps-level.json'),data);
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
