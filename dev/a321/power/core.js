 // Aft bypass duct, core nozzle and centre plug. Stations are x, height and radius.
 const aft=([x,y,r],a)=>[x,y+r*Math.cos(a),nz+side*r*Math.sin(a)];
 function lathe(rows,part){
  for(let i=1;i<rows.length;i++)strip(a=>aft(rows[i-1],a),a=>aft(rows[i],a),rows[i][3],part);
 }
 const exit=[.413,.310,.115];
 strip(a=>point(outer[0],a),a=>aft(exit,a),'#8a9192','a321V2NacelleRear');
 lathe([exit,[.414,.310,.108,'#879092'],[.43,.310,.105,'#42494d'],[.46,.310,.102,'#303739'],[.46,.310,.071,'#141a1c']],'a321V2NacelleRear');
 lathe([[.46,.310,.071],[.42,.309,.069,'#53595b'],[.37,.308,.065,'#656969'],[.31,.307,.055,'#787c7b'],[.28,.306,.048,'#6a706f'],[.249,.305,.041,'#747a79'],[.203,.304,.040,'#939796'],[.202,.304,.037,'#545859'],[.27,.305,.035,'#24282b'],[.27,.305,.022,'#161a1b'],[.2,.304,.024,'#555b5d'],[.181,.303,.019,'#4e5456'],[.166,.303,.001,'#41484a']],'a321V2RetainedExhaust');
 const rotor=[],fanX=controls.fan.x,radius=.091;
 const fanPoint=(r,a,x=fanX)=>[x,ny+r*Math.cos(a),nz+r*Math.sin(a)];
 face(Array.from({length:64},(_,j)=>fanPoint(.109,j*Math.PI/32,.769)),'#10171b',3,3,{airframePart:'a321V2FanBacking'});
 const blade=[[.023,0,.048,.777],[.041,.021,.060,.7795],[.074,.072,.068,.7813],[radius,.125,.063,.7817]];
 // CFM56-5B fan. Preserve angular coverage as blade count changes.
 const bladeCount=36;
 for(let j=0;j<bladeCount;j++){
  const a=j*2*Math.PI/bladeCount;
  const rows=blade.map(([r,t,width,x])=>{const w=width*64/bladeCount;return [fanPoint(r,a+t,x),fanPoint(r,a+t+w*.35,x-.0005),fanPoint(r,a+t+w,.7755)]});
  for(let k=1;k<rows.length;k++)for(let h=0;h<2;h++){
   const p=rows[k-1],q=rows[k];
   rotor.push({vertices:[p[h],q[h],q[h+1],p[h+1]],color:h?'#475057':'#879197',layer:3,material:3,smooth:true});
  }
 }
 const spinner=[[.7744,.0275],[.7906,.024],[.8044,.017],[.8136,.009],[.81684,0]];
 for(let j=0;j<32;j++){
  const a=j*Math.PI/16,b=(j+1)*Math.PI/16;
  for(let k=1;k<spinner.length;k++){
   const [x,r]=spinner[k-1],[u,v]=spinner[k];
   const vertices=[fanPoint(r,a,x),fanPoint(r,b,x),fanPoint(v,b,u)];
   if(v)vertices.push(fanPoint(v,a,u));
   rotor.push({vertices,color:'#4b5358',layer:3,material:3,smooth:true});
  }
 }
