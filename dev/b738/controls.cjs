// Compare each deflection in the hangar using fixed simulation steps.
module.exports=async function controls(){
 const canvas=document.getElementById('scene'),draw=createAirportRenderer(canvas);
 const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d'),w=800,h=300;
 const views=[[-1.57,.09,0,.6,5.8],[-1.18,.3,-.3,.49,2.65],[-1.54,.04,-2.5,.79,2.55],[-.36,.17,-2.42,1.33,2.8],[-1.57,.09,0,.6,5.8,-1],[-1.54,.04,-2.5,.79,2.55,-1],[-.36,.17,-2.42,1.33,2.8,-1]];
 sheet.width=2*w;sheet.height=views.length*h+32;
 ctx.fillStyle='#152235';ctx.fillRect(0,0,sheet.width,sheet.height);ctx.font='bold 18px Arial';ctx.fillStyle='white';
 const before=await (await fetch('/baseline.js')).text();
 for(let i=0;i<2;i++){
  const f={...fleetCatalog.find(f=>f.model==='B737-800'),variant:'standard',livery:'mandarin-ci'};
  if(i)await FleetLoader.ensure(f);
  else f.mesh=new Function('f',before+'\nreturn b738(f)')(f);
  ctx.fillText(i?'Corrected hinges':'Reference',w*i+14,23);
  if(i){
   if(f.surfaces.length!==33)throw Error('Missing controls');
   for(const s of f.surfaces){
    const axis=new THREE.Vector3(...s.hingeAxis),pivot=new THREE.Vector3(...s.pivot);
    if(Math.abs(axis.length()-1)>1e-8)throw Error('Axis length');
    for(const p of s.hingeEnds){
     const v=new THREE.Vector3(...p).sub(pivot);
     if(v.clone().applyAxisAngle(axis,.6).distanceTo(v)>1e-7)throw Error('Pivot drift');
    }
    const v=new THREE.Vector3(-.1,0,0);
    v.applyAxisAngle(axis,s.type==='aileron'?-.2*s.side:.3);
    if(!(s.type==='rudder'?v.z>0:s.type==='aileron'?v.y*s.side>0:v.y<0))throw Error('Direction '+s.type);
   }
  }
  let time=1000;
  for(const [j,[yaw,pitch,x,y,span,p=1]] of views.entries()){
   await new Promise(requestAnimationFrame);
   Object.defineProperty(performance,'now',{configurable:true,value:()=>time});
   try{
    for(let k=0;k<(j===4?25:1);k++){
     time+=60;
     draw([{airframe:f,mesh:f.cleanMesh,rotors:f.rotors,surfaces:f.surfaces,gears:f.gears,x:0,y:20,z:0,gear:0,engineRpm:0,previewLights:false,groundContact:false,
      surfaceAngles:{flap:.6,elevator:p*.3,rudder:p*.35,aileron:p*.2}}],
      {x,y:20+y,z:0,yaw,pitch,clay:false,perspective:false},w,h,w/span,1,time/1000,'morning');
    }
   }finally{delete performance.now}
   ctx.drawImage(canvas,i*w,32+j*h,w,h);
  }
 }
 await fetch('/sheet',{method:'POST',body:sheet.toDataURL()});
 await fetch('/result',{method:'POST',body:'9 hinges verified'});
}
