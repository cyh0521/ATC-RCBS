module.exports=async function review(){
 globalThis.tyreContactHeight=0;
 const c=document.getElementById('scene'),draw=createAirportRenderer(c),out=document.createElement('canvas'),w=340,h=194;
 const ctx=out.getContext('2d');out.width=w*8;out.height=h*7;
 let time=1000;
 Object.defineProperty(performance,'now',{configurable:true,value:()=>time});
 for(const variant of ['standard','winglet']){
 const f={...fleetCatalog.find(v=>v.model==='A321-200'),livery:'eva',variant};
 await FleetLoader.ensure(f);
 let n=0;


 const views=[[1.41,.18,-.15,.52,1.38,2.65],[-1.12,.70,-.3,.52,1.18,2.15],[1.78,-.32,.4,.49,-.88,1.38],[1.1,.46,-.32,.73,2.24,1.32]];
 for(const [degrees,aileron,roll,steps] of [[0,0,false,1],[10,.38,false,2],[14,.32,false,5],[25,-.38,false,7],[25,0,true,10],[0,0,false,8],[0,0,false,16]]){
  for(const [yaw,pitch,x,y,z,span] of views){
   const item={airframe:f,mesh:f.cleanMesh,rotors:f.rotors,surfaces:f.surfaces,gears:f.gears,x:0,y:20,z:0,gear:1,engineRpm:0,previewLights:false,groundContact:roll,flight:{phase:roll?'roll':'air'},surfaceAngles:{flap:degrees*Math.PI/180,elevator:0,rudder:0,aileron}};
   for(let i=0;i<(n%4===0?steps:1);i++){
    await new Promise(requestAnimationFrame);
    if(n%4===0)time+=100;
    draw([item],{x,y:20+y,z,yaw,pitch,clay:false,perspective:false},w,h,w/span,1,time/1000,'morning');
   }
   const left=(n%4+(variant==="standard"?0:4))*w,top=Math.floor(n/4)*h;
   ctx.fillStyle='#638d93';ctx.fillRect(left,top,w,h);ctx.drawImage(c,left,top,w,h);n++;
  }
 }
 }
 await fetch('/sheet',{method:'POST',body:out.toDataURL()});
 await fetch('/result',{method:'POST',body:'done'});
}
