module.exports=async function review(){
 const c=document.getElementById('scene'),draw=createAirportRenderer(c),out=document.createElement('canvas'),w=520,h=300;
 const ctx=out.getContext('2d');out.width=w*2;out.height=h*5;
 const f={...fleetCatalog.find(v=>v.model==='B737-800'),livery:'mandarin-ci',variant:'standard'};
 await FleetLoader.ensure(f);
 let n=0,time=1000;
 Object.defineProperty(performance,'now',{configurable:true,value:()=>time});
 for(const [yaw,pitch,x,y,z,span,flap,gear] of [
 [1.57,0,0,.47,.52,1.04,0,1],[1.57,0,0,.47,.52,1.04,.6,1],
 [1.57,0,0,.77,0,5.6,.6,1],[0,0,0,.87,0,6,.6,1],
 [.78,.35,0,.75,0,7,.6,1],[-1.95,-.24,0,.78,0,6.8,.6,1],
 [1.85,-.19,.54,.4,.48,1.06,.6,1],[1.57,0,0,.36,.69,.54,.6,1],
 [0,-1.57,0,0,0,9.5,0,0],[1.57,.04,0,.55,0,2.8,0,0]]){
  const item={airframe:f,mesh:f.cleanMesh,rotors:f.rotors,surfaces:f.surfaces,gears:f.gears,x:0,y:20,z:0,gear,engineRpm:0,previewLights:false,groundContact:false,surfaceAngles:{flap,elevator:0,rudder:0,aileron:flap*.3}};
  for(let i=0;i<(n===1||n===8?14:1);i++){
   await new Promise(requestAnimationFrame);time+=200;
   draw([item],{x,y:20+y,z,yaw,pitch,clay:false,perspective:false},w,h,w/span,1,performance.now()/1000,'morning');
  }
  ctx.fillStyle="#638d93";ctx.fillRect(n%2*w,Math.floor(n/2)*h,w,h);ctx.drawImage(c,n%2*w,Math.floor(n/2)*h,w,h);n++;
 }
 await fetch('/sheet',{method:'POST',body:out.toDataURL()});
 await fetch('/result',{method:'POST',body:'done'});
}
