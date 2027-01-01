// Run with node dev/b738/compare.cjs --optimized.
// The baseline is the original uncompressed serialization.
async function comparePacked(){
 const canvas=document.getElementById('scene'),draw=createAirportRenderer(canvas);
 const output=document.createElement('canvas'),ctx=output.getContext('2d',{willReadFrequently:true});
 const W=720,H=320;
 const views=[
  ['Port',0,0,0,.89,6],['Starboard',Math.PI,0,0,.89,6],
  ['Front',Math.PI/2,0,0,.89,6],['Rear',-Math.PI/2,0,0,.89,6],
  ['Top',0,1.57,0,0,5.9,700],['Belly',0,-1.57,0,0,5.9,700],
  ['Nose',.65,.05,2.1,.41,1.95],['Tail',-.55,.13,-1.95,1.12,3.6],
  ['Paint',.82,.28,0,.93,6.7,H,1,0,0,false],
  ['Gear down',.58,-.12,2.08,.44,2],['Gear moving',.58,-.12,2.08,.44,2,H,.5],
  ['Gear up',.58,-.12,2.08,.44,2,H,0],
  ['Main gear',-.4,-.19,-.23,.36,2.3,H,.55],
  ['Neutral',-.82,.3,0,.86,6.7,H,1,0,0,false],
  ['Deflected',-.82,.3,0,.86,6.7,H,1,1,0,false],
  ['Fan idle',1.53,0,.7,.33,2.25,H,1,1,0,false],
  ['Fan spinning',1.53,0,.7,.33,2.25,H,1,1,10,false]
 ];
 output.width=2*W;output.height=views.reduce((a,v)=>a+(v[6]||H),36);
 ctx.fillStyle='#142532';ctx.fillRect(0,0,output.width,output.height);ctx.font='bold 18px Arial';ctx.fillStyle='white';
 const before=await (await fetch('/baseline.js')).text();
 const changes={},poses={},frames=[];
 const capture=document.createElement('canvas');
 capture.width=W;capture.height=H;
 const buffer=capture.getContext('2d',{willReadFrequently:true});
 let checked=0;
 for(let i=0;i<2;i++){
  const f={...fleetCatalog.find(f=>f.model==='B737-800'),variant:'standard',livery:'mandarin-ci'};
  if(i)await FleetLoader.ensure(f);
  else f.mesh=new Function('f',before+'\nreturn b738(f)')(f);
  if(f.gears.length!==3||f.surfaces.length!==33||f.rotors.length!==2)throw Error('Incomplete assembly');
  let top=36,time=10000;
  const size=i?(await (await fetch('../js/aircraft/b737-800/b737-800.js')).arrayBuffer()).byteLength:new TextEncoder().encode(before).length;
  ctx.fillText('B737-800   /   '+(i?'Optimized':'Before')+'   ·   '+size.toLocaleString('en-US')+' bytes',W*i+14,24);
  for(const [label,yaw,pitch,x,y,w,h=H,gear=1,phase=0,rpm=0,clay=true] of views){
   await new Promise(requestAnimationFrame);
   const item={airframe:f,mesh:f.cleanMesh,rotors:f.rotors,surfaces:f.surfaces,gears:f.gears,x:0,y:20,z:0,gear,engineRpm:rpm,previewLights:false,groundContact:false,
    surfaceAngles:{flap:phase*.6,elevator:phase*.3,rudder:phase*.35,aileron:phase*.2}};
   // The renderer integrates fan speed and surface motion from performance.now().
   Object.defineProperty(performance,'now',{configurable:true,value:()=>time});
   try{
    for(let j=0;j<(rpm?9:phase?24:1);j++){
     time+=60;
     draw([item],{x,y:20+y,z:0,yaw,pitch,clay,perspective:false},W,h,W/w,1,time/1000,'morning');
     if(phase||rpm){
      buffer.drawImage(canvas,0,0,W,H);
      const pixels=new Uint32Array(buffer.getImageData(0,0,W,H).data.buffer);
      if(!i)frames.push(pixels);
      else{
       const ref=frames[checked++];
       if(pixels.some((p,k)=>p!==ref[k]))throw Error(label+' frame '+j+' mismatch');
      }
     }
    }
   }finally{delete performance.now}
   ctx.drawImage(canvas,i*W,top,W,h);
   if(i){
    const pixels=x=>new Uint32Array(ctx.getImageData(x,top,W,h).data.buffer);
    const a=pixels(0),b=pixels(W);
    changes[label]=a.reduce((n,p,j)=>n+(p!==b[j]),0);
    poses[label]=b;
   }
   top+=h;
  }
  await fetch('/progress',{method:'POST',body:i?'optimized':'before'});
 }
 const movement={};
 for(const [a,b] of [['Gear down','Gear moving'],['Gear moving','Gear up'],['Neutral','Deflected'],['Fan idle','Fan spinning']]){
  movement[b]=poses[b].reduce((n,p,j)=>n+(p!==poses[a][j]),0);
 }
 await fetch('/sheet',{method:'POST',body:output.toDataURL()});
 if(!checked||checked!==frames.length)throw Error('Missing animation frames');
 const report=JSON.stringify({changes,movement,checked});
 if(Object.values(changes).some(Boolean)||Object.values(movement).includes(0))throw Error(report);
 await fetch('/result',{method:'POST',body:report});
}
module.exports=comparePacked;
