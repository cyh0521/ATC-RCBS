module.exports=async function review(){
 globalThis.tyreContactHeight=0;
 const c=document.getElementById('scene'),draw=createAirportRenderer(c),out=document.createElement('canvas'),w=428,h=238;
 const ctx=out.getContext('2d');out.width=w*4;out.height=h*7;
 const f={...fleetCatalog.find(v=>v.model==='MD-82'),livery:'fat',variant:'standard'};
 await FleetLoader.ensure(f);
 let n=0,time=1000;
 Object.defineProperty(performance,'now',{configurable:true,value:()=>time});


 const views=[[-1.29,1.17,-.38,.25,.283,.46],[-1.03,.52,-.38,.265,.28,.48],[-1.95,.74,-.38,.26,-.28,.5],[-1.44,-.36,-.38,.26,.28,.52]];
 for(const [degrees,aileron,roll,steps] of [[0,0,false,1],[15,.38,false,1],[11,.32,false,5],[28,-.38,false,7],[35,0,true,10],[0,0,false,3],[0,0,false,16]]){
  for(const [yaw,pitch,x,y,z,span] of views){
   const item={airframe:f,mesh:f.cleanMesh,rotors:f.rotors,surfaces:f.surfaces,gears:f.gears,x:0,y:20,z:0,gear:1,engineRpm:0,previewLights:false,groundContact:roll,flight:{phase:roll?'roll':'air'},surfaceAngles:{flap:degrees*Math.PI/180,elevator:0,rudder:0,aileron}};
   for(let i=0;i<(n%4===0?steps:1);i++){
    await new Promise(requestAnimationFrame);
    if(n%4===0)time+=100;
    draw([item],{x,y:20+y,z,yaw,pitch,clay:false,perspective:false},w,h,w/span,1,time/1000,'morning');
   }
   const left=n%4*w,top=Math.floor(n/4)*h;
   ctx.fillStyle='#638d93';ctx.fillRect(left,top,w,h);ctx.drawImage(c,left,top,w,h);n++;
  }
 }
 await fetch('/sheet',{method:'POST',body:out.toDataURL()});
 await fetch('/result',{method:'POST',body:'done'});
}
