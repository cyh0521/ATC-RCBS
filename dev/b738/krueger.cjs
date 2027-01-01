module.exports=async function review(){
 const c=document.getElementById('scene'),draw=createAirportRenderer(c),out=document.createElement('canvas'),w=410,h=254;
 const ctx=out.getContext('2d');out.width=w*3;out.height=h*6;
 const f={...fleetCatalog.find(v=>v.model==='B737-800'),livery:'mandarin-ci',variant:'standard'};
 await FleetLoader.ensure(f);
 let n=0,time=1000;
 Object.defineProperty(performance,'now',{configurable:true,value:()=>time});

 const views=[[1.57,0,.41],[1.96,-.48,.41],[1.22,-.14,-.41]];
 for(const [target,steps] of [[0,1],[1,1],[1,2],[5,1],[0,6],[0,14]]){
  for(const [yaw,pitch,z] of views){
   const flap=target*Math.PI/180;
   const item={airframe:f,mesh:f.cleanMesh,rotors:f.rotors,surfaces:f.surfaces,gears:f.gears,x:0,y:20,z:0,gear:1,engineRpm:0,previewLights:false,groundContact:false,surfaceAngles:{flap,elevator:0,rudder:0,aileron:0}};
   for(let i=0;i<(n%3===0?steps:1);i++){
    await new Promise(requestAnimationFrame);
    if(n%3===0)time+=100;
    draw([item],{x:.57,y:20.38,z,yaw,pitch,clay:false,perspective:false},w,h,w/.38,1,time/1000,'morning');
   }
   const x=n%3*w,y=Math.floor(n/3)*h;
   ctx.fillStyle='#638d93';ctx.fillRect(x,y,w,h);ctx.drawImage(c,x,y,w,h);n++;
  }
 }
 await fetch('/sheet',{method:'POST',body:out.toDataURL()});
 await fetch('/result',{method:'POST',body:'done'});
}
