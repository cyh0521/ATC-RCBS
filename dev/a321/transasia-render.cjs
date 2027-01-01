module.exports=async function review(){
 globalThis.tyreContactHeight=0;
 const c=document.getElementById('scene'),draw=createAirportRenderer(c),out=document.createElement('canvas'),w=500,h=260;
 const roots=location.search.includes('roots');
 const ctx=out.getContext('2d');out.width=w*4;out.height=h*2;
 let time=1000;
 Object.defineProperty(performance,'now',{configurable:true,value:()=>time});
 for(const variant of ['standard']){
 const f={...fleetCatalog.find(v=>v.model==='A321-200'),model:'A321-100',livery:'transasia',variant};
 await FleetLoader.ensure(f);
 let n=0;


 const views=roots?[[-.45,.8,-.24,.47,.36,.82],[0,1.35,.24,.46,.4,1.25],[.45,-1,-.09,.3,.22,.75],[0,-1.52,.1,.4,.3,1.55]]:[[Math.PI,0,1.16,.65,0,3.12],[Math.PI,.04,0,.81,0,6.35],[0,1.569,-.88,.8,0,1.22],[.34,1.19,-.88,.87,0,1.22]];
 for(const [degrees,aileron,roll,steps] of roots?[[0,0,false,1],[25,0,true,15]]:[[0,0,false,1],[25,0,true,15]]){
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
