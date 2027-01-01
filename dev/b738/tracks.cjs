module.exports=async function tracks(){
 const c=document.getElementById('scene'),draw=createAirportRenderer(c);
 const f={...fleetCatalog.find(f=>f.model==='B737-800'),livery:'mandarin-ci',variant:'standard'};
 await FleetLoader.ensure(f);
 const views=[
  [-1.15,.26,-.24,.45,1.04,1.7],
  [-1.57,.03,-.26,.43,-1.04,1.66],
  [-.43,-.34,-.23,.42,1.04,1.3],
  [-1.55,-.9,-.25,.45,-1.05,1.72],
  [Math.PI/2,0,.78,.32217,.69189,.39]
 ];
 const W=460,H=254,out=document.createElement('canvas'),ctx=out.getContext('2d');
 out.width=W*views.length;out.height=H*9+32;
 ctx.fillStyle='#152535';ctx.fillRect(0,0,out.width,out.height);ctx.font='bold 17px Arial';ctx.fillStyle='white';
 ['Rear oblique','Opposite wing','Side / underside','Below','Fan'].forEach((s,i)=>ctx.fillText(s,i*W+10,22));
 // Save four synchronized views as an animated WebP.
 const frame=document.createElement('canvas'),g=frame.getContext('2d');
 frame.width=W*2;frame.height=H*2;
 const frames=[];
 const le=n=>[n&255,(n>>8)&255,(n>>16)&255,(n>>>24)&255];
 const u24=n=>le(n).slice(0,3);
 const chunk=(name,bytes)=>new Blob([name,new Uint8Array(le(bytes.size)),bytes,new Uint8Array(bytes.size%2)]);
 let time=1000,last=0;
 const item={airframe:f,mesh:f.cleanMesh,rotors:f.rotors,surfaces:f.surfaces,gears:f.gears,x:0,y:20,z:0,gear:0,engineRpm:3.02,previewLights:false,groundContact:false};
 for(let step=0;step<=64;step++){
  const angle=.6*(1-Math.abs(step-32)/32);
  await new Promise(requestAnimationFrame);
  Object.defineProperty(performance,'now',{configurable:true,value:()=>time});
  try{
   for(const [i,[yaw,pitch,x,y,z,span]] of views.entries()){
    time+=30;
    // Compensate for the renderer's 4.5/s filter to reach each sample exactly.
    item.surfaceAngles={flap:last+(angle-last)/.135,elevator:0,aileron:0,rudder:0};
    draw([item],{x,y:20+y,z,yaw,pitch,clay:false,perspective:false},W,H,W/span,1,time/1000,'morning');
    last=angle;
    if(step%8===0)ctx.drawImage(c,i*W,32+step/8*H,W,H);
    const index=[0,1,3,4].indexOf(i);
    if(index>=0)g.drawImage(c,index%2*W,Math.floor(index/2)*H,W,H);
   }
  }finally{delete performance.now}
  const image=await new Promise(resolve=>frame.toBlob(resolve,'image/webp',.95));
  const dims=[...u24(frame.width-1),...u24(frame.height-1)];
  const header=new Uint8Array([0,0,0,0,0,0,...dims,...u24(88),2]);
  const bytes=new DataView(await image.arrayBuffer());
  let offset=12;
  while(offset<bytes.byteLength&&bytes.getUint32(offset)!==0x56503820&&bytes.getUint32(offset)!==0x5650384c){
   const size=bytes.getUint32(offset+4,true);offset+=8+size+(size%2);
  }
  if(offset>=bytes.byteLength)throw Error('Missing WebP data');
  frames.push(chunk('ANMF',new Blob([header,image.slice(offset,offset+8+bytes.getUint32(offset+4,true)+(bytes.getUint32(offset+4,true)%2))])));
 }
 const extended=new Uint8Array([2,0,0,0,...u24(frame.width-1),...u24(frame.height-1)]);
 const riff=chunk('RIFF',new Blob(['WEBP',chunk('VP8X',new Blob([extended])),chunk('ANIM',new Blob([new Uint8Array(6)])),...frames]));
 const decoder=new ImageDecoder({type:'image/webp',data:await riff.arrayBuffer()});
 await decoder.tracks.ready;
 if(decoder.tracks.selectedTrack.frameCount!==frames.length)throw Error('Frame count mismatch');
 for(let i=0;i<frames.length;i++)(await decoder.decode({frameIndex:i})).image.close();
 decoder.close();
 const url=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(riff)});
 await fetch('/motion',{method:'POST',body:url});
 await fetch('/sheet',{method:'POST',body:out.toDataURL()});
 await fetch('/result',{method:'POST',body:'65 positions, 5 views'});
}
