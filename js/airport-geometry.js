const clamp = (x,min,max) => Math.max(min,Math.min(max,x));
const meshes = [];
let target = meshes;
function face(vertices,color,layer=3,material=0){target.push({vertices,color,layer,material})}
function slab(x,z,w,d,color,layer=1,y=0){
 face([[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]],color,layer);
}
function box(x,z,w,d,h,colors,base=0){
 const [roof,front,side]=colors;
 slab(x,z,w,d,roof,3,base+h);
 for(const end of [z,z+d])face([[x,base,end],[x+w,base,end],[x+w,base+h,end],[x,base+h,end]],front);
 for(const end of [x,x+w])face([[end,base,z],[end,base,z+d],[end,base+h,z+d],[end,base+h,z]],side);
}
buildSite();
const flights=[
 {id:'NB102',model:'B737-800',length:5.48,span:4.97,color:'#257b82'},
 {id:'NB205',model:'A321-200',length:6.18,span:4.97,color:'#b65344'},
 {id:'NB306',model:'ATR 72-600',length:3.77,span:3.76,color:'#c79045'},
 {id:'NB208',model:'B737-800',length:5.48,span:4.97,color:'#3e6c8a'}
];
// Local X points through the nose; stations are fractions of fuselage length.
function aircraft(f){
 const saved=target;target=[];f.rotors=[];
 const L=f.length,S=f.span,atr=f.model.startsWith('ATR 72'),boeing=f.model==='B737-800';
 const radius=atr?.20:boeing?.261:.275, axis=atr?.28:boeing?.50:.52;
 const stations=atr
  ?[[-.5,.04,.34],[-.46,.28,.26],[-.40,.62,.14],[-.31,.92,.02],[-.24,1,0],[.28,1,0],[.35,.94,-.01],[.40,.78,-.06],[.46,.46,-.18],[.488,.22,-.24],[.5,.04,-.26]]
  :boeing
  ?[[-.5,.035,.35],[-.47,.26,.27],[-.42,.59,.15],[-.33,.91,.03],[-.27,1,0],[.29,1,0],[.36,.94,-.02],[.42,.68,-.12],[.47,.32,-.24],[.5,.025,-.30]]
  :[[-.5,.035,.35],[-.47,.26,.27],[-.42,.59,.15],[-.33,.91,.03],[-.27,1,0],[.31,1,0],[.38,.97,-.02],[.435,.78,-.09],[.48,.40,-.18],[.5,.04,-.22]];
 function shell(u,a,offset=0){
  const i=stations.findIndex(row=>row[0]>=u);
  const b=stations[i],c=stations[Math.max(0,i-1)],t=(u-c[0])/(b[0]-c[0]||1);
  const r=radius*(c[1]+(b[1]-c[1])*t)+offset;
  return [u*L,axis+radius*(c[2]+(b[2]-c[2])*t)+r*Math.cos(a),r*Math.sin(a)];
 }
 const facets=32, step=2*Math.PI/facets;
 for(let i=1;i<stations.length;i++)for(let j=0;j<facets;j++){
  const a=j*step,b=(j+1)*step,u=stations[i-1][0],v=stations[i][0];
  const band=Math.cos((a+b)/2);
  face([shell(u,a),shell(v,a),shell(v,b),shell(u,b)],band<-.54?'#aab9bc':band<-.32?f.color:'#ecefe8',3,3);
 }
 const apu=Array.from({length:12},(_,j)=>shell(-.502,j*Math.PI/6,.004));
 face(apu,'#2a3437',3,3);
 if(!atr){
  for(const side of [-1,1])box(-L*.15,side*radius*.36,L*.31,radius*.66,.11,['#d7dedb','#aebbbd','#9aa8a8'],axis-radius-.02);
 }else{
  for(const side of [-1,1]){
   const z0=side>0?radius*.55:-radius*.55-.11;
   box(-L*.11,z0,L*.20,.11,.15,['#cfd6d3','#aab7b7','#8b999a'],.15);
  }
 }
 function skin(points,side,color,lift=.004,material=0){
  face(points.map(([u,a])=>shell(u,side*a,lift)),color,3,material);
 }
 // Loft a hollow nacelle from lip to exhaust, including its dark intake and fan.
 function nacelle(side){
  const z=side*S*(atr?.215:.184),y=atr?.42:boeing?.22:.23,r=atr?.088:boeing?.156:.166;
  const front=L*(atr?.21:boeing?.165:.145),depth=L*(atr?.24:boeing?.172:.158);
  const sections=[[0,.87],[.055,.99],[.22,1.02],[.7,.91],[1,.63],[.99,.48],[.68,.45]];
  const point=(d,scale,a)=>[front-depth*d,y+r*scale*(boeing?Math.max(-.84,Math.cos(a)):Math.cos(a)),z+r*scale*Math.sin(a)];
  for(let i=1;i<sections.length;i++)for(let j=0;j<24;j++){
   const a=j*Math.PI/12,b=(j+1)*Math.PI/12;
   face([point(...sections[i-1],a),point(...sections[i],a),point(...sections[i],b),point(...sections[i-1],b)],['#cbd4d4',f.color,'#d3dad7','#a9b8ba','#495659','#242e30'][i-1],3,3);
  }
  const fan=d=>Array.from({length:24},(_,j)=>point(d,.87,j*Math.PI/12));
  face(fan(.005),'#202a30');
  if(atr)box(front-depth*.22,z-.036,depth*.18,.072,.045,['#9aa8a8','#242e30','#7e8d8e'],y-r*.98);
  const rotorTarget=[];
  const rFace=(vertices,color,layer=3,material=3)=>rotorTarget.push({vertices,color,layer,material});
  if(atr){
   for(let j=0;j<6;j++){
    const a=j*Math.PI/3;
    const blade=(length,angle)=>[front+.038,y+length*Math.cos(angle),z+length*Math.sin(angle)];
    rFace([blade(.025,a-.20),blade(.235,a-.12),blade(.273,a+.03),blade(.245,a+.12),blade(.04,a+.24)],'#2a3335');
    rFace([blade(.232,a-.11),blade(.268,a-.01),blade(.254,a+.09),blade(.228,a+.08)],'#e8daba');
   }
  }else{
   for(let j=0;j<16;j++){const a=j*Math.PI/8;rFace([point(-.002,.13,a),point(-.002,.81,a+.26),point(-.002,.81,a+.36)],'#657377',3,3)}
  }
  const hub=Array.from({length:12},(_,j)=>point(-.012,atr?.36:.22,j*Math.PI/6));
  for(let i=0;i<hub.length;i++)rFace([hub[i],hub[(i+1)%hub.length],[front+(atr?.105:.038),y,z]],'#bec7c4',3,3);
  f.rotors.push({mesh:rotorTarget,pivot:[front,y,z],dir:side});
  const top=atr?.465:boeing?.40:.42;
  for(const offset of [-.027,.027]){
   face([[front-depth*.19,y+r*.78,z+offset],[front-depth*.39,top,z+offset],[front-depth*.88,top,z+offset],[front-depth*.69,y+r*.73,z+offset]],'#9dabac',3,3);
  }
 }
 for(const side of [-1,1]){
  const doors=atr?[-.29,.26]:boeing?[-.29,.29]:[-.29,-.11,.13,.29];
  for(const u of doors){
   for(let j=0;j<8;j++){
    const a=1.05+j*.115,b=a+.115;
    for(const edge of [u-.012,u+.011])skin([[edge,a],[edge+.0015,a],[edge+.0015,b],[edge,b]],side,'#718380',.006);
   }
   for(const a of [1.05,1.95])skin([[u-.012,a],[u+.012,a],[u+.012,a+.024],[u-.012,a+.024]],side,'#718380',.006);
   skin([[u-.003,1.22],[u+.003,1.22],[u+.003,1.36],[u-.003,1.36]],side,'#354c53',.007);
  }
  const rows=atr?22:boeing?37:44;
  for(let i=0;i<rows;i++){
   const u=-.265+.555*i/(rows-1);
   if(doors.some(d=>Math.abs(u-d)<.016))continue;
   skin([[u-.004,1.13],[u+.003,1.13],[u+.005,1.18],[u+.005,1.32],[u-.004,1.34],[u-.006,1.29],[u-.006,1.17]],side,'#213c4a',.008);
  }
  const cockpit=atr?[[.37,.41,1.02,.76],[.412,.445,.76,.46]]:[[.35,.389,1.15,.86],[.391,.424,.86,.62],[.426,.45,.62,.35]];
  for(const [u,v,a,b] of cockpit){
   skin([[u,a],[v,b],[v-.006,b+.36],[u-.004,a+.30]],side,'#243e49',.008);
  }
  const rootY=atr?.46:boeing?.38:.40, tipY=rootY+(atr?.02:.20);
  const leRoot=atr?.085:.135, leTip=atr?.05:-.15, teTip=atr?-.005:-.213, teRoot=atr?-.085:-.198;
  const wing=[
   [L*leRoot,rootY,side*radius*.7],
   [L*leTip,tipY,side*S*.5],
   [L*teTip,tipY,side*S*.496],
   [-L*(atr?.075:.165),rootY+.022,side*S*.19],
   [L*teRoot,rootY,side*radius*.7]
  ];
  face(wing,'#c8d2d3',3,3);
  const underside=wing.map(([x,y,z])=>[x,y-.034,z]);
  face(underside,'#9babab');
  wing.forEach((v,i)=>face([v,wing[(i+1)%5],underside[(i+1)%5],underside[i]],i===0?'#e0e5df':'#849394',3,3));
  const wingPoint=(span,chord)=>{
   const xFront=L*(leRoot+(leTip-leRoot)*span),xBack=L*(teRoot+(teTip-teRoot)*span);
   return [xFront+(xBack-xFront)*chord,rootY+(tipY-rootY)*span+.024,side*(radius*.7+(S*.5-radius*.7)*span)];
  };
  for(const [a,b] of [[.16,.43],[.45,.69],[.72,.94]]){
   face([wingPoint(a,.76),wingPoint(b,.76),wingPoint(b,.78),wingPoint(a,.78)],'#748486');
  }
  if(!atr){
   for(const s of [.24,.40,.58,.75]){
    const [fx,fy,fz]=wingPoint(s,.70);
    box(fx-.18,fz-.02,.28,.04,.045,['#9aa8a8','#7d8b8b','#6f7d7e'],fy-.075);
   }
   const [x,y,z]=wing[1];
   if(boeing){
    face([wing[1],wing[2],[x-L*.055,y+.30,z+side*.085],[x-L*.030,y+.31,z+side*.085]],f.color);
   }else{
    face([[x+.02,y+.08,z],[x-.14,y+.07,z],[x-.16,y-.08,z],[x+.01,y-.06,z]],f.color);
   }
  }
  // Wingtip navigation light lens (port red, starboard green).
  const [wx,wy,wz]=wing[1];
  face([[wx+.015,wy+.01,wz],[wx-.03,wy+.01,wz],[wx-.03,wy+.035,wz+side*.022],[wx+.015,wy+.035,wz+side*.022]],side<0?'#ef5350':'#4ce08a',3,6);
  const tailY=atr?1.05:boeing?.67:.69;
  face([[-L*.31,tailY,0],[-L*.447,tailY+(atr?.01:.065),side*S*(atr?.195:.186)],[-L*.488,tailY+(atr?.01:.065),side*S*(atr?.188:.18)],[-L*.448,tailY,0]],'#b8c8c9',3,3);
  const finTop=atr?1.06:boeing?1.74:1.63;
  const fin=[[-L*.293,axis+.14,side*.04],[-L*.419,finTop,side*.017],[-L*.478,finTop,side*.016],[-L*.466,axis+.13,side*.04]];
  face(fin,f.color,3,3);
  if(boeing||atr){
   face([[-L*.22,axis+radius*.9,side*.018],[-L*.31,axis+.28,side*.026],[-L*.31,axis+.12,side*.038],[-L*.22,axis+radius*.75,side*.03]],f.color,3,3);
  }
  const blend=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v));
  face([blend(fin[0],fin[1],.59),blend(fin[0],fin[1],.70),blend(fin[3],fin[2],.88),blend(fin[3],fin[2],.77)].map(([x,y,z])=>[x,y,z+side*.004]),'#e1e6db');
  nacelle(side);
 }
 if(atr)box(-L*.47,-.032,.36,.064,.062,['#ced6d3','#9dabac','#849394'],1.03);
 // Top fuselage anti-collision beacon.
 face([[-.04*L,axis+radius+.012,-.025],[.02*L,axis+radius+.012,-.025],[.02*L,axis+radius+.012,.025],[-.04*L,axis+radius+.012,.025]],'#ff6347',3,6);
 f.cleanMesh=target.slice();
 for(const r of f.rotors)target.push(...r.mesh);
 f.gears=[];
 function wheel(x,z,r,width){
  const p=(a,d,scale=1)=>[x+Math.cos(a)*r*scale,r+Math.sin(a)*r*scale,z+d];
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6,b=(j+1)*Math.PI/6;
   face([p(a,-width),p(a,width),p(b,width),p(b,-width)],'#273032');
   for(const sign of [-1,1]){
    face([p(a,sign*width),p(b,sign*width),p(b,sign*width,.47),p(a,sign*width,.47)],'#364042');
    face([p(a,sign*width,.47),p(b,sign*width,.47),[x,r,z+sign*width]],'#a3afaf');
   }
  }
 }
 const mainZ=atr?.24:.36;
 for(const [x,z,r] of [[L*.323,0,.062],[-L*.043,-mainZ,.092],[-L*.043,mainZ,.092]]){
  const startIdx=target.length;
  box(x-.026,z-.023,.052,.046,axis-r,['#ced5d2','#a6b4b3','#829393'],r);
  for(const side of [-1,1])wheel(x,z+side*r*.54,r,r*.35);
  f.gears.push({
   mesh:target.slice(startIdx),
   pivot:[x,axis,z],
   axis:z===0?'z':'x',
   dir:z===0?1:(z<0?-1:1)
  });
 }
 const result=target;target=saved;return result;
}
flights.forEach(f=>f.mesh=aircraft(f));
function state(index,t){
 if(index===0){const p=clamp(t/4.8,0,1);return {x:-111+268*p**1.7,y:Math.max(0,p-.59)*37,z:runwayZ(-111+268*p**1.7),dir:1,phase:p===1?'已離場':p>.59?'爬升':'起飛滑跑',visible:p<1}}
 if(index===1){const p=clamp((t-4.8)/5.2,0,1);return {x:-145+217*(1-(1-p)**1.55),y:Math.max(0,1-p*3.7)*6,z:runwayZ(-145+217*(1-(1-p)**1.55)),dir:1,phase:t<4.8?'等待進場':p<.27?'進場':'落地滑跑',visible:t>=4.8}}
 return {x:60-t*5.6,y:0,z:taxiwayZ(60-t*5.6),dir:-1,phase:'平行滑行道滑行',visible:true};
}
target=[];
for(const offset of [0,-1.06,-2.12]){
 box(offset,-.21,.80,.42,.19,offset===0?['#dab059','#aa7f3c','#997238']:['#c5ccc5','#879594','#718584'],.11);
 for(const x of [.12,.65])for(const z of [-.24,.18])box(offset+x,z,.15,.06,.17,['#354043','#293235','#293235'],.01);
 if(offset===0){
  box(.24,-.17,.34,.34,.27,['#dedac8','#63848a','#5f7a80'],.30);
 }else{
  box(offset+.05,-.19,.7,.38,.32,['#bdc2b8','#a7b4ab','#96a39c'],.3);
  box(offset+.80,-.022,.27,.044,.04,['#899895','#899895','#899895'],.16);
 }
}
const baggageTrain=target;target=meshes;

function apronTraffic(seconds){
 const a=seconds*.055;
 return [
  {name:"Gate 1 · B737-800",mesh:flights[0].mesh,x:siteX(1348),z:siteZ(313),angle:-1.65},
  {name:"Gate 6 · A321-200",mesh:flights[1].mesh,x:siteX(1517),y:.072,z:siteZ(301),angle:-1.65},
  {name:"Baggage train",mesh:baggageTrain,x:siteX(1420+70*Math.sin(a)),z:siteZ(340-3*Math.cos(a)),angle:Math.atan2(3*Math.sin(a),70*Math.cos(a))}];
}

