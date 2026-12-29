const KINMEN_MAIN_TOWER={x:-174,z:22,h:28};
// Shared terminal layout in metres. +Z faces the apron.
const KINMEN_TERMINAL_LAYOUT={metresToMap:993/1852,facade:372,crossing:(294-276)/(34/40),walkwayOffset:11/(34/40)};
function kinmenExterior(T,{gameMode=false,apron=KINMEN_TERMINAL_LAYOUT}={}) {
 const root=new T.Group(), batches=new Map(), cube=new T.BoxGeometry(), rod=new T.CylinderGeometry(1,1,1,16);
 const concrete=0xb8b5a9, steel=0x727b7b, white=0xe9e9de, glass=0x325666, dark=0x29363b, gold=0xe7cb83;
 const nightWindows=[],nightSigns=[];
 root.userData.setNight=value=>{
  for(const mesh of nightWindows){mesh.visible=value>.01;mesh.material.opacity=.58*value}
  for(const mesh of nightSigns)mesh.material.color.setScalar(.32+.68*value);
 };
 function litPane(x,y,z,w,h,rotation=0){
  const m=surface(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:0xffdda2,transparent:true,opacity:0,depthWrite:false,toneMapped:false}),x,y,z);
  m.rotation.y=rotation;m.visible=false;nightWindows.push(m);
 }
 const up=new T.Vector3(0,1,0);
 function part(g,color,x,y,z,w,h,d,q){
  const key=g.uuid+color;
  if(!batches.has(key)) batches.set(key,{g,color,items:[]});
  batches.get(key).items.push(new T.Matrix4().compose(new T.Vector3(x,y,z),q||new T.Quaternion(),new T.Vector3(w,h,d)));
 }
 const box=(...args)=>part(cube,...args);
 function beam(c,a,b,w,d=w,g=cube){
  const u=new T.Vector3(...a),v=new T.Vector3(...b),dir=v.clone().sub(u);
  part(g,c,...u.lerp(v,.5).toArray(),w,dir.length(),d,new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
 }
 function surface(g,m,x,y,z){
  const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);root.add(mesh);return mesh;
 }
 function panel(x,y,z,w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=Math.round(w/h*180);canvas.height=180;
  draw(canvas.getContext('2d'),canvas.width);
  const map=new T.CanvasTexture(canvas);map.encoding=T.sRGBEncoding;map.anisotropy=4;
  return surface(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,alphaTest:.35}),x,y,z);
 }
 if(!gameMode){
 // Paving, service road and concrete joints
 box(0xb5afa3,0,-.19,10,390,.36,210);
 for(let i=-190;i<=190;i+=5)box(0x938f85,i,.002,10,.024,.006,210);
 for(let j=-90;j<=115;j+=5)box(0x938f85,0,.002,j,390,.006,.024);
 for(const z of [3,10])box(white,0,.012,z,260,.01,.13);
 for(let x=-136;x<130;x+=4)box(white,x,.012,6.5,2,.01,.12);
 }
 // Recessed apron facade. Central screen spans stands 4 and 3 only.
 const brick=0x995842, frame=0x989588, bronze=0x72554a;
 box(concrete,0,5.9,-16,246,11.8,30);
 box(dark,0,5.85,-.37,246,11.7,1.25);
 for(let x=-120;x<=120;x+=8){
  box(concrete,x,3,.63,.62,6,1.18);
  if(x<120){
   box(white,x+4,2.72,.53,7.36,1.18,.22);
   for(let j=1;j<6;j++)box(steel,x+.32+j*1.226,2.72,.65,.018,1.17,.02);
  }
 }
 for(let x=-122;x<=122;x+=1.25)box(steel,x,3,.41,.074,5.9,.15);
 box(concrete,0,6,.56,246,.35,1.76);
 // Tall rectangular window bays between terracotta spandrels.
 for(const side of [-1,1]){
  const mid=side*81.5;
  for(const y of [6.49,11.33])box(brick,mid,y,.52,83,.86,.5);
  for(const y of [6.94,10.88,11.91])box(white,mid,y,.64,83,.13,1.2);
  for(let i=0;i<10;i++){
   const x=side*(40+8.3*i);
   const center=x+side*4.15;
   box(i%3===1?0x41575d:0x394d54,center,8.94,.32,8.1,3.81,.09);
   box(0x586a6d,center,10.32,.385,8.1,.81,.04);
   box(0xb4ad99,center,9.89,.62,8.2,.095,.22);
   for(let j=1;j<5;j++)box(0xb07960,x+side*j*1.66,11.35,.78,.026,.78,.035);
   box(0x79776e,center,6.06,1.3,8.3,.13,.48);
   box(concrete,x,9,.74,.46,5.78,.69);
   for(let j=1;j<8;j++)box(frame,x+side*j*8.3/8,8.91,.5,.077,4,.18);
  }
  box(frame,mid,9.5,.56,83,.09,.18);
  box(white,mid,12.1,.1,83,.36,3);
 }
 // Central curtain wall, warm anodised frames and shaded glazing.
 const champagne=0xc2bda3;
 box(0x283944,0,9.12,.34,80,5.53,.12);
 box(0x43515b,0,11,.44,80,2.03,.08);
 for(let i=-39;i<40;i+=8)box(0x354a50,i+3,4.73,.31,7.3,2.02,.09);
 // Maintenance walkway, louvre clips and paired columns.
 box(steel,0,6.25,1.25,80.5,.27,3.25);
 for(const y of [6.47,9.83,12.12,14.36])box(0xaaa994,0,y,2.25,80.4,.15,.58);
 for(const y of [6.92,7.48])box(steel,0,y,2.83,80,.054,.055);
 for(let x=-40;x<=40;x+=2.5){
  box(champagne,x,10.28,2.25,.22,8,.27);
  box(white,x-.085,8.12,2.4,.054,3.33,.09);
  box(steel,x,7,2.83,.043,1.26,.053);
  box(bronze,x,11,2.64,.065,2.23,.06);
  beam(steel,[x,11.8,-1],[x,12.15,2.3],.084);
  if(x<40){
   box(x%5===0?0x364952:0x30444c,x+1.25,8.18,.42,2.4,3.12,.028);
   box(0x52616a,x+1.25,9.41,.45,2.38,.47,.035);
   box(frame,x+1.25,9.14,.55,2.44,.08,.12);
   for(const y of [10.1,11,11.86])box(0xafa48f,x, y,2.71,.15,.12,.12);
   for(const dx of [.03,1.25])box(champagne,x+dx,8.94,.52,.072,5.68,.14);
   box(steel,x+1.25,6.64,1.49,2.42,.11,2.08);
   box(bronze,x+1.25,11,2.64,.05,2.22,.05);
  }
  if(x%5===0){
   box(steel,x,5.98,1.54,.23,.29,2.61);
   beam(steel,[x,5.35,.75],[x,6.1,2.78],.16);
   box(steel,x,5.36,1.28,.19,.09,1.3);
  }
 }
 for(let i=0;i<9;i++)box(0x887972,0,9.98+i*.25,2.51,80,.07,.3,new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.29));
 for(const x of [-36,-12,12,36]){
  const path=[[x,0,1.23],[x,5.6,1.23],[x,5.94,1.55],[x,5.94,2.9],[x,6.15,3.04],[x,6.52,3.04],[x,6.63,2.88]];
  path.slice(1).forEach((b,i)=>beam(white,path[i],b,.061,.061,rod));
  for(const y of [1,3,5])part(rod,steel,x,y,1.23,.079,.08,.079);
 }
 for(const x of [-32,-23,25,35]){
  box(concrete,x,13.4,-10,4.4,3.2,5);
  box(steel,x,15.05,-10,4.88,.2,5.4);
  box(dark,x,14,-7.48,1.7,.47,.09);
  part(rod,steel,x,16,-10,.038,2,.038);
 }
 for(let i=-120;i<122;i+=12){
  box(steel,i,12.4,-21,4,1.2,3);
  for(let k=0;k<6;k++)box(dark,i,12+k*.15,-19.45,3.7,.06,.1);
 }
 for(const z of [-30.9,-1])box(concrete,0,12.15,z,246,.7,.3);
 // Landside: looking toward +Z, increasing X runs left along the curb.
 function curbLabel(x,y,z,width,height,label,ink,background){
  const face=panel(x,y,z,width,height,(c,w)=>{
   if(background){c.fillStyle=background;c.fillRect(0,0,w,180)}
   c.font='900 158px Arial';c.textAlign='center';c.fillStyle=ink;
   c.shadowOffsetY=4;c.shadowColor='#49301b';c.fillText(label,w/2,146,w-8);
  });
  face.rotation.y=Math.PI;
 }
 box(0x777878,0,.04,-47,268,.06,20);
 box(0x999890,0,.31,-33.3,246,.62,4.6);
 for(let i=0;i<4;i++)box(0x989790,0,.075*(4-i),-35.78-.35*i,246,.15*(4-i),.36);
 for(let x=-120;x<120;x+=8){
  box(white,x,.085,-48,3,.01,.11);
  box(white,x,.085,-39.1,.09,.01,3.9);
  box(0xeac353,x+4,.61,-35.87,.85,.025,.07);
  for(const dx of [-.48,.48]){
   const rail=x+dx;
   beam(steel,[rail,1.53,-35],[rail,.94,-37.06],.032,.032,rod);
   for(const [y,z] of [[1.53,-35],[.96,-36.96]])part(rod,steel,rail,y-.45,z,.029,.92,.029);
  }
 }
 // Recessed glazed entry grid and split door leaves.
 box(0x233232,0,3.45,-31.09,245,5.69,.15);
 for(let x=-122;x<=122;x++){
  box(dark,x,3.35,-31.28,.064,5.55,.11);
  if(x>=-12&&x<12){
   box([0x385458,0x476364,0x405c60][(x+12)%3],x+.5,3.3,-31.21,.96,5.3,.048);
  }
 }
 for(let i=0;i<7;i++)box(steel,0,.67+i*.86,-31.32,244,.054,.07);
 for(const [x,label] of [[4,'D'],[-4,'DR']]){
  box(0x1b2b2e,x,2.04,-31.39,3,2.86,.08);
  for(const dx of [-1.5,0,1.5])box(steel,x+dx,2.06,-31.45,.075,2.9,.07);
  box(steel,x,3.5,-31.45,3.12,.1,.1);
  curbLabel(x,3.97,-31.47,label==='D'?.84:1.42,.8,label,'#a5221b','#edece3');
 }
 // Tiled piers on stone plinths. Only the photographed bays are numbered.
 const tile=document.createElement('canvas');tile.width=128;tile.height=256;
 const tc=tile.getContext('2d');
 for(let j=0;j<40;j++)for(let k=0;k<5;k++){
  tc.fillStyle=['#96523a','#99593f','#935138'][(j+2*k)%3];
  tc.fillRect(k*25.6,j*6.4,25.6,6.4);
 }
 tc.fillStyle='#c99176';
 for(let j=0;j<40;j++)tc.fillRect(0,j*6.4,128,.55);
 for(let k=0;k<5;k++)tc.fillRect(k*25.6,0,.65,256);
 const tiles=new T.CanvasTexture(tile);tiles.encoding=T.sRGBEncoding;tiles.anisotropy=4;
 const piers=new T.InstancedMesh(new T.BoxGeometry(1.46,4.5,1.5),new T.MeshStandardMaterial({map:tiles}),31);
 piers.castShadow=piers.receiveShadow=true;root.add(piers);
 for(let x=-120;x<=120;x+=8){
  piers.setMatrixAt((x+120)/8,new T.Matrix4().makeTranslation(x,4.1,-34.72));
  box(0x888882,x,1.21,-34.72,1.52,1.32,1.56);
  if(x>=0&&x<=48)curbLabel(x,2.63,-35.49,1.08,.96,String(13+x/8),'#ffbc28');
  if(x<120)part(rod,white,x+4,5.79,-33.6,.2,.06,.2);
 }
 box(0x918979,0,6.06,-33.4,246,.5,4.9);
 box(0x81786a,4,5.8,-35.58,25,.71,.94);
 box(brick,0,7.46,-31.28,246,2.56,.48);
 for(const y of [6.61,8.86,12.42]){
  box(white,0,y,-33.63,246,.32,5.5);
  box(steel,0,y-.19,-36.34,246,.069,.15);
  for(let x=-122;x<=122;x+=2)box(frame,x,y,-36.394,.022,.32,.03);
 }
 for(let x=-120;x<=120;x+=2){
  beam(0xad7855,[x,9,-34.4],[x,12.3,-36],.23,.48);
  if(x%4===0){
   box(steel,x,7.74,-35.9,.24,2.13,.32);
   for(const dx of [-.64,.64])box(bronze,x+dx,7.74,-35.85,.065,2.13,.09);
  }
 }
 for(const x of [-8,-5,-2,1,4,7,10,13,16,18])box(steel,x,13.47,-36,.23,1.98,.22);
 // Reflected sky and distant treeline. Use separate panes for upper and lower floors.
 function windows(mid,width,y,height,tint){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;
  const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,0,256);
  g.addColorStop(0,'#14202b');g.addColorStop(.62,tint);g.addColorStop(.8,'#465c63');g.addColorStop(1,'#1e3138');
  c.fillStyle=g;c.fillRect(0,0,1024,256);
  for(let j=0;j<16;j++){
   c.fillStyle='rgba(197,221,234,'+((j*13%11)*.011)+')';c.fillRect(j*64,0,64,256);
  }
  c.fillStyle='rgba(13,36,35,.28)';
  for(let i=0;i<1024;i+=2)c.fillRect(i,175+8*Math.sin(i*.027)+4*Math.sin(i*2.37),2,96);
  const map=new T.CanvasTexture(canvas);map.encoding=T.sRGBEncoding;map.wrapS=T.RepeatWrapping;map.repeat.x=width/20;
  surface(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map}),mid,y,.362);
 }
 for(let i=0;i<60;i++)for(let row=0;row<2;row++){
  if((i*17+row*11)%13<4)litPane(-120+i*4.05,2.3+row*1.6,.375,2.7,1.18);
 }
 windows(0,244,3,5.86,'#284250');
 windows(0,80,9,5.8,'#374958');
 for(const x of [-81,81])windows(x,82,8.91,4,'#216580');
 for(const y of [1.83,4.93,7.58,9.31])box(steel,0,y,.45,y>6?80:244,.066,.12);
 for(let x=-16;x<=16;x+=4){
  beam(dark,[x,12.15,2.48],[x,12.41,3.13],.052);
  box(dark,x,12.43,3.13,.38,.24,.17);
  box(white,x,12.43,3.23,.29,.18,.04);
 }
 box(0x98a3a5,-48,4.05,1.95,135,.2,3.2);
 for(let x=-115;x<=19;x+=3){
  if([-108,-68,-28,12].every(center=>Math.abs(center-x)>2.1))box(white,x,2,3.42,.12,4,.12);
 }

 // Roof plan: west panel fields, light wells and east service deck.
 if(apron){
  box(0x696e73,0,11.97,-16,246,.12,29.6);
  for(const [cx,w] of [[-103,36],[-65,34],[-35,21],[36,22],[85,72]]){
   box(0xbbbdb7,cx,12.1,-16,w,.26,28);
   for(let row=0;row<5;row++){
    const z=-27+row*5.5;
    box(cx>48?0x535969:row%2?0x35465c:0x29384f,cx,12.29,z,w-1,.17,5.12);
    for(let dx=4;dx<w-1;dx+=4)box(0x74808c,cx-w/2+dx,12.39,z,.075,.04,5.1);
   }
  }
  for(const x of [-66,56,86]){
   box(0x404650,x,12.52,-15,13,.4,11);
   for(const dx of [-4,0,4]){
    box(0xbec2bc,x+dx,13.1,-15,3.5,1.1,8);
    for(const dz of [-2,2])part(rod,0x525c61,x+dx,13.7,-15+dz,1.28,.16,1.28);
   }
  }
  for(const side of [-1,1]){
   for(const z of [-29,-2])box(white,side*61,12.55,z,122,.4,.55);
   box(white,side*21,12.55,-15.5,.7,.6,27);
  }
 }
 // Open four-legged frame. Only the small crown is enclosed.
 for(const side of [-1,1])for(const depth of [-1,1]){
  beam(gold,[20*side,12,-15.5+12.5*depth],[2.1*side,21.62,-15.5+2.1*depth],1.38,1.32);
 }
 box(gold,0,21.62,-15.5,5.14,1.05,5.14);
 surface(new T.ConeGeometry(3.65,4,4),new T.MeshStandardMaterial({color:new T.Color(gold).convertSRGBToLinear()}),0,24,-15.5).rotation.y=Math.PI/4;
 part(rod,steel,0,26.9,-15.5,.06,2,.06);
 const sign=panel(0,13.27,2.68,25,2.08,(c,w)=>{
  c.fillStyle='#d63233';c.fillRect(0,15,230,150);c.fillStyle='#174887';c.fillRect(0,15,115,75);
  c.fillStyle='white';c.font='52px sans-serif';c.fillText('☀',29,70);
  c.fillStyle='#459fd4';c.shadowColor='#102737';c.shadowOffsetX=5;c.shadowOffsetY=6;
  c.font='bold 155px Microsoft JhengHei, sans-serif';c.fillText('金門航空站',260,145);
  c.font='bold 106px Arial';c.fillText('Kinmen Airport',1070,145,w-1080);
 });
 nightSigns.push(sign);
 const roadsideSign=sign.clone();roadsideSign.rotation.y=Math.PI;roadsideSign.position.set(4,13.98,-36.25);roadsideSign.scale.set(1.28,1.23,1);roadsideSign.material=sign.material.clone();roadsideSign.material.color.setHex(0x426cb9);roadsideSign.material.polygonOffset=true;roadsideSign.material.polygonOffsetFactor=-1;root.add(roadsideSign);
 const arch=new T.CylinderGeometry(3.2,3.2,1,24,1,true,-.68,1.36);
 const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2);
 const glazing=new T.MeshStandardMaterial({color:0x172d36,transparent:true,opacity:.33,depthWrite:false});
 function corridor(x,length){
  box(0xa7a9a4,x,.18,length/2,4.18,.25,length);
  for(let z=1;z<length;z+=3){
   box(0x737f7f,x,.314,z,4,.018,.033);
   box(0xeae6d0,x,3.18,z,1.27,.083,.23);
   box(steel,x,3.28,z,4.08,.1,.125);
  }
  for(const dx of [-2,2]){
   const side=Math.sign(dx);
   box(0x759392,x+dx,.65,length/2,.08,.56,length);
   box(steel,x+side*1.79,1.26,length/2,.062,.07,length);
   box(0x697e80,x+side*2.09,3.27,length/2,.2,.23,length);
   for(let z=1;z<length;z+=3){
    box(steel,x+side*1.79,.79,z,.054,.94,.054);
    box(steel,x+dx,.44,z,.25,.31,.26);
   }
   for(const z of [1,length-.3])part(rod,white,x+side*2.1,1.76,z,.07,3.1,.07);
   surface(new T.BoxGeometry(.05,3,length),glazing,x+dx,1.5,length/2);
   for(let z=1;z<=length;z+=3)box(white,x+dx,1.65,z,.15,3.3,.16);
   for(const y of [.15,2.5,3.25])box(white,x+dx,y,length/2,.15,.16,length);
  }
  part(arch,0x96a7aa,x,.76,length/2,1,length,1,turn);
  for(let z=.2;z<length;z+=.48)part(arch,0xbac5c6,x,.76,z,1.009,.045,1.009,turn);
  box(white,x,3.14,length,4.16,.33,.2);
  for(const side of [-1,1]){
   box(white,x+side*1.95,1.65,length,.2,3.2,.21);
   beam(steel,[x+side*1.95,2.48,length],[x+side*1.32,3.09,length],.073);
   box(0xebc04d,x+side*1.86,.58,length+.12,.16,.6,.12);
  }
  box(0xe3b849,x,.324,length-.12,3.75,.026,.16);
  if(apron)return; // Shared apron stripes are generated by airport-details.js.
  for(let i=0;i<11;i++)box(white,x,gameMode ? .46 : .02,length+1+i*.76,3,.02,.38);
 }
 root.userData.bridges=new Map();
 function bridge(x,n){
  // Park the articulated tunnel to the left of the lead-in.
  const a=x-14;
  box(white,a,5.8,4,3.4,3.5,8);
  for(const side of [-1,1]){
   box(glass,a+side*1.71,6.1,4,.06,1.1,7.8);
   for(let i=0;i<8;i++)box(frame,a+side*1.76,6.1,i+.5,.07,1.14,.075);
   box(steel,a+side*1.67,4.15,4,.25,.27,8);
  }
  for(let j=0;j<24;j++){
   const angle=j*Math.PI/12;
   part(rod,0x99a3a2,a+2.15*Math.sin(angle),5.9,9+2.15*Math.cos(angle),.045,3.64,.045);
  }
  box(glass,a,6.1,7.98,3,.95,.1);
  part(rod,steel,a,2,9,.74,4,.74);
  part(rod,white,a,5.9,9,2.15,3.9,2.15);
  for(const y of [4,7.8])part(rod,steel,a,y,9,2.24,.17,2.24);
  if(apron){
   const make=(color,w,h,d)=>{
    const mesh=surface(cube,new T.MeshStandardMaterial({color:new T.Color(color).convertSRGBToLinear()}),0,0,0);
    mesh.scale.set(w,h,d);mesh.castShadow=mesh.receiveShadow=true;
    return mesh;
   };
   const tunnel=make(0xc8d1d2,3,3,1),roof=make(white,3.25,.16,1);
   const cab=make(white,3,3.3,3.4),seal=make(dark,.5,3,2.7);
   // Carriage details move in metres, independently of the tunnel extension.
   const carriage=new T.Group();root.add(carriage);
   function fitting(color,x,y,z,w,h,d){
    const m=make(color,w,h,d);carriage.add(m);m.position.set(x,y,z);
   }
   fitting(steel,0,-1.65,0,3.12,.2,3.54);
   fitting(0xa9b4b3,0,1.68,0,3.14,.16,3.52);
   fitting(0x879692,-.3,1.91,0,1.3,.35,1.56);
   for(const side of [-1,1]){
    fitting(glass,.36,.35,side*1.714,1.94,1.08,.05);
    fitting(steel,.44,.35,side*1.748,.08,1.15,.06);
    fitting(0xe9b133,0,-1.4,side*1.72,2.96,.13,.055);
    for(let j=0;j<4;j++)fitting(0x535a58,1.54+j*.115,0,side*1.36,.059,2.95,.098);
   }
   const rails=[-1,1].map(side=>({side,window:make(glass,.048,.86,1),sill:make(steel,.14,.19,1)}));
   const joints=Array.from({length:3},()=>make(0x939f9e,3.14,3.14,.14));
   const ribs=new T.InstancedMesh(cube,new T.MeshStandardMaterial({color:new T.Color(0xa3adae).convertSRGBToLinear()}),96);
   ribs.frustumCulled=false;
   root.add(ribs);
   const ribMatrix=new T.Matrix4();
   let previousSpan=-1;
   const axle=make(steel,.45,.27,2.55);
   const legs=[-1,1].map(side=>{
    const wheel=new T.Group();root.add(wheel);
    for(const [radius,depth,color] of [[.44,.52,0x212729],[.235,.56,0x909897],[.09,.6,0x4b565b]]){
     const hub=surface(new T.CylinderGeometry(radius,radius,depth,20),new T.MeshStandardMaterial({color:new T.Color(color).convertSRGBToLinear()}),0,0,0);
     hub.rotation.x=Math.PI/2;wheel.add(hub);
    }
    return {side,strut:make(steel,.32,1,.32),wheel};
   });
   const move=(fraction,target)=>{
    const t=fraction*fraction*(3-2*fraction);
    const end=T.MathUtils.lerp(a+6,(target?.x??x)-2.01,t);
    const z=T.MathUtils.lerp(11,target?.z??11,t),y=T.MathUtils.lerp(5.4,target?.y??5.4,t);
    const run=Math.hypot(end-a,z-9);
    tunnel.scale.z=roof.scale.z=Math.hypot(run,5.9-y);
    tunnel.rotation.set(Math.atan2(5.9-y,run),Math.atan2(end-a,z-9),0,'YXZ');
    tunnel.position.set((a+end)/2,(5.9+y)/2,(9+z)/2);
    roof.quaternion.copy(tunnel.quaternion);
    roof.position.set(0,1.55,0).applyQuaternion(tunnel.quaternion).add(tunnel.position);
    cab.position.set(end,y,z);seal.position.set(end+1.75,y,z);
    carriage.position.copy(cab.position);
    function attach(m,dx,dy,dz){
     m.quaternion.copy(tunnel.quaternion);
     m.position.set(dx,dy,dz).applyQuaternion(tunnel.quaternion).add(tunnel.position);
    }
    for(const {side,window,sill} of rails){
     window.scale.z=sill.scale.z=tunnel.scale.z;
     attach(window,side*1.51,.31,0);attach(sill,side*1.5,-1.42,0);
    }
    joints.forEach((m,i)=>attach(m,0,0,(i-1)*tunnel.scale.z*.25));
    ribs.position.copy(tunnel.position);
    ribs.quaternion.copy(tunnel.quaternion);
    if(previousSpan!==tunnel.scale.z){
     previousSpan=tunnel.scale.z;
     const bays=Math.min(24,Math.max(2,Math.round(previousSpan/1.3)));
     ribs.count=0;
     for(const side of [-1,1])for(let i=1;i<bays;i++){
      const along=previousSpan*(i/bays-.5);
      ribs.setMatrixAt(ribs.count++,ribMatrix.makeScale(.054,2.82,.05).setPosition(side*1.535,0,along));
      ribs.setMatrixAt(ribs.count++,ribMatrix.makeScale(.08,.12,.12).setPosition(side*1.56,-1.26,along));
     }
     ribs.instanceMatrix.needsUpdate=true;
    }
    axle.position.set(end,.73,z);
    for(const {side,strut,wheel} of legs){
     wheel.position.set(end,gameMode?.59:.45,z+side);
     strut.scale.y=y-2.2;strut.position.set(end,.6+strut.scale.y/2,z+side);
    }
   };
   root.userData.bridges.set(n,move);
   move(0);
   return;
  }
  box(0xc8d1d2,a+3.6,5.65,9,6.4,3,2.8);
  box(white,a+7,5.65,9,4,3.25,3.1);
  for(let i=0;i<24;i++)box(steel,a+1.7+i*.3,5.65,10.44,.04,2.8,.08);
  for(const dx of [6,7.7]){
   part(rod,steel,a+dx,2.35,9,.17,4,.17);
   for(const z of [8.3,9.7])beam(dark,[a+dx-.25,.45,z],[a+dx+.25,.45,z],.45,.45,rod);
  }
  box(steel,a+7,.98,9,3,.33,2.6);
  box(white,a+9,5.55,9.4,2.7,3.4,3.4);
  box(dark,a+9,5.55,11.24,2.58,3.3,.55);
  box(0x526775,a+9,5.55,11.53,2.13,2.83,.07);
  for(let i=0;i<18;i++)box(steel,a+8-i*.29,4-i*.215,11.44,.32,.1,.85);
  for(const z of [11,11.86])beam(white,[a+8,5,z],[a+3,.97,z],.07);
 }
 if(apron){
  flushBatches();
  const hall=new T.Group();
  hall.add(...root.children.slice());
  hall.scale.z=1.45;
  root.add(hall);
 }
 for(let n=1;n<=6;n++){
  const x=140-40*n;
  const gatePanel=panel(x,7.62,3.07,5.8,2.5,(c,w)=>{
   c.fillStyle='#181d24';c.fillRect(0,0,w,180);c.fillStyle='#ffcf15';c.fillRect(0,0,160,180);
   c.font='bold 148px Arial';c.fillStyle='black';c.fillText(n,35,145);
   c.fillStyle='#ffd340';c.font='38px Arial';c.fillText('N 24°26.1′',173,70);c.fillText('E 118°22.1′',173,139);
  });
  nightSigns.push(gatePanel);
  if(n<=2)bridge(x,n);
  else if(!apron)corridor(x-8,22);
  else if(n===6)corridor(x-21,apron.crossing+5);
  else corridor(x-apron.walkwayOffset,apron.crossing-1.5);
  if(gameMode||apron)continue;
  box(0xe4af20,x,.025,60,.18,.02,74);
  for(const z of [23,25,28])box(0xf2b626,x,.025,z,3,.02,.16);
  for(const dx of [-18,18])box(0xa04e43,x+dx,.02,48,.12,.014,68);
 }
 flushBatches();
 const towerStart=root.children.length;
 // Warm concrete operations block and two distinct control towers.
 const towerWall=0xb5aa8b,towerTrim=0x858b7c,towerGlass=0x334e56;
 // Separate west-side blocks across the service lane from the terminal.
 function operationsBlock(x,z,w,d,h){
  box(towerWall,x,h/2,z,w,h,d);
  box(0xd0ccb7,x,h+.1,z,w+.6,.38,d+.6);
  for(const sign of [-1,1]){
   box(0x978f83,x+sign*w/2,h+.4,z,.24,.56,d);
   box(0x978f83,x,h+.4,z+sign*d/2,w,.56,.24);
   for(let j=-10;j<=10;j+=4){
    const sx=x+sign*(w/2+.08);
    box(0x455054,sx,3.15,z+j,.18,1.65,2.7);
    box(0xd1c7b4,sx,2.27,z+j,.42,.14,2.96);
    for(const dz of [-.7,.7])box(steel,sx+sign*.11,3.15,z+j+dz,.08,1.67,.09);
   }
   part(rod,steel,x+sign*(w/2-.4),h/2,z+d/2+.17,.12,h,.12);
  }
  for(let u=-w/2+2;u<w/2-1;u+=3.4){
   if(Math.abs(u)<3.5)continue;
   box(steel,x+u,h-1.7,z+d/2+.25,.09,1.38,.09);
   box(towerTrim,x+u,h-1.8,z+d/2+.06,2.5,1.65,.13);
   box(towerGlass,x+u,h-1.72,z+d/2+.16,2.16,1.3,.13);
   box(0xd4cfb8,x+u,h-2.62,z+d/2+.3,2.8,.18,.55);
  }
  const front=z+d/2;
  box(0x292e30,x,2.06,front+.1,7,4.12,.25);
  box(0xe1ded2,x,4.03,front+.26,7.6,1.65,.26);
  for(let i=0;i<9;i++)box(0xcac7bc,x,3.3+i*.18,front+.412,7.45,.024,.045);
  for(const side of [-1,1]){
   box(0x998d7f,x+side*3.67,1.65,front+.26,.32,3.3,.48);
   for(const u of [6,10]){
    box(0xbdbbb0,x+side*u,1.9,front+.26,1.32,.94,.55);
    beam(0x646967,[x+side*u,1.9,front+.54],[x+side*u,1.9,front+.6],.36,.36,rod);
    for(let k=-2;k<=2;k++)box(steel,x+side*u,1.9+k*.13,front+.62,.76,.032,.03);
   }
  }
  box(0x8a9189,x-w/3,h+.64,z-d/4,3.4,.8,3);
 }
 operationsBlock(-174,23,28,27,5.4);
 // Former tower above the garage, with a flat canopy and roof tank.
 const peach=0xd5bba6,oldX=-205,oldZ=20,lift=6;
 box(peach,oldX,8.4,oldZ,9,16.8,9);
 box(0x383d40,oldX,lift+10.5,oldZ,9.08,.64,9.08);
 box(peach,oldX,lift+11.35,oldZ,11,1.14,11);
 box(0x29363d,oldX,lift+12.75,oldZ,8.7,1.72,8.7);
 box(0xbfa593,oldX,lift+13.76,oldZ,10.3,.48,10.3);
 for(const dx of [-4,4])for(const dz of [-4,4]){
  box(peach,oldX+dx,lift+13,oldZ+dz,.64,2.72,.64);
  beam(steel,[oldX+dx,lift+14,oldZ+dz],[oldX+dx,lift+15.6,oldZ+dz],.06);
 }
 part(rod,0xb6bab8,oldX+1,lift+14.72,oldZ,1,1.48,1);
 for(const y of [14.18,14.72,15.28])part(rod,steel,oldX+1,lift+y,oldZ,1.03,.06,1.03);
 for(const side of [-1,1]){
  for(let u=-3;u<=3;u+=1.5){
   box(0x76716a,oldX+u,18.75,oldZ+side*4.38,.11,1.74,.14);
   box(0x76716a,oldX+side*4.38,18.75,oldZ+u,.14,1.74,.11);
  }
  box(0x393e39,oldX,14.2,oldZ+side*4.53,7.4,.35,.13);
  box(0x393e39,oldX+side*4.53,14.2,oldZ,.13,.35,7.4);
  for(let j=0;j<6;j++)part(rod,0xc3c1ba,oldX-3+j*.27,11.6,oldZ+side*4.65,.095,4.6,.095);
  box(towerGlass,oldX+1,11.8,oldZ+side*4.54,3,1.6,.12);
 }
 box(peach,-202,7.24,32,24,4.48,16);
 box(0x484644,-202,8.36,40.04,22,.32,.12);
 box(peach,-202,2.5,30,24,5,12);
 box(0xb8a594,-202,9.55,32,24.4,.22,16.35);
 box(0xaca497,-202,.12,38.45,24,.23,5);
 for(const side of [-1,1]){
  box(0x414746,-202+side*12.03,8.36,32,.1,.32,14);
  for(const z of [27,31,35]){
   box(0x35434a,-202+side*12.04,3.36,z,.14,1.45,2.32);
   box(0xb0a18f,-202+side*12.14,3.36,z,.1,1.49,.1);
  }
  box(peach,-202+side*12,2.5,38,.38,5,4);
 }
 for(let i=0;i<5;i++){
  const u=-211.6+4.8*i;
  box(0x3b403f,u,2.5,36.05,4.8,5,.16);
  const drop=[1.95,1.3,1,1.28,2.45][i];
  box(0xebe6db,u,5-drop/2,39.95,4.42,drop,.18);
  for(let j=.14;j<drop;j+=.16)box(0xbebbb3,u,5-j,40.055,4.4,.025,.038);
  box(steel,u,5-drop,40.06,4.43,.11,.11);
  for(const sign of [-1,1]){
   box(0x87857d,u+sign*2.13,2.5,39.77,.095,5,.14);
   box(0xb6a894,u+sign*2.14,6.7,40.06,.09,3.35,.12);
  }
  box(0x68655a,u,5.45,40.18,.76,.25,.46);
  box(0xe7debb,u,5.36,40.39,.62,.14,.13);
  box(peach,u-2.4,2.5,38,.42,5,4);
 }
 box(peach,-190,2.5,38,.42,5,4);
 for(let i=0;i<6;i++)part(rod,0xd1cec3,-214.15,4,37+i*.24,.095,8,.095);
 // Main tower with two clipped-corner galleries.
 function controlTower(x,z,h,w){
  box(0xc8b999,x,(h-1)/2,z,w,h-1,w);
  for(const side of [-1,1]){
   for(const u of [-3.8,-2,-.8,.8,2,3.8]){
    box(0xa6a18f,x+u,(h-5.6)/2,z+side*4.07,.27,h-5.6,.33);
    box(0xa6a18f,x+side*4.07,(h-5.6)/2,z+u,.33,h-5.6,.27);
   }
   for(let y=7;y<h-6;y+=3.25)for(const u of [-2.9,0,2.9]){
    box(towerGlass,x+u,y,z+side*4.02,.85,1.24,.12);
    box(towerGlass,x+side*4.02,y,z+u,.12,1.24,.85);
    for(const offset of [-.64,.64]){
     box(0x958f80,x+u,y+offset,z+side*4.12,1.03,.1,.23);
     box(0x958f80,x+side*4.12,y+offset,z+u,.23,.1,1.03);
    }
    box(0x78878b,x+u,y+.34,z+side*4.1,.83,.075,.07);
   }
   box(towerGlass,x,h-4.3,z+side*4.03,4.6,.83,.12);
   box(0x958d78,x+2.98,h-4.1,z+side*4.07,1.14,1.99,.14);
   box(0x3b4a51,x+2.98,h-3.9,z+side*4.16,.84,1.17,.06);
   box(0xd1c9b5,x+2.98,h-3.01,z+side*4.36,1.35,.12,.76);
   for(const u of [-3,-1.7,1.7])box(towerGlass,x+u,h-2.16,z+side*4.07,.38,.65,.16);
   box(towerGlass,x+side*4.03,h-2.5,z,.12,.53,5.6);
  }
  // Chamfered concrete galleries with continuous perimeter railings.
  const ring=(r,y,k=.61)=>[[-k,1],[k,1],[1,k],[1,-k],[k,-1],[-k,-1],[-1,-k],[-1,k]].map(([u,v])=>new T.Vector3(x+r*u,y,z+r*v));
  function deck(y,width,depth,k=.82){
   const outline=ring(width/2,0,k);
   const shape=new T.Shape(outline.map(v=>new T.Vector2(v.x-x,z-v.z)));
   const slab=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});
   const mesh=surface(slab,new T.MeshStandardMaterial({color:new T.Color(0xbcb9a9).convertSRGBToLinear()}),x,y-depth/2,z);
   mesh.rotation.x=-Math.PI/2;mesh.castShadow=mesh.receiveShadow=true;
   const floor=y+depth/2, rail=ring(width/2-.12,floor,k),height=y>h?.84:.45;
   rail.forEach((p,i)=>{
    const q=rail[(i+1)%8],raise=v=>[v.x,floor+height,v.z];
    beam(steel,raise(p),raise(q),.055);
    for(let j=0;j<Math.ceil(p.distanceTo(q)/1.5);j++){
     const v=p.clone().lerp(q,j/Math.ceil(p.distanceTo(q)/1.5));
     beam(steel,v.toArray(),raise(v),.055);
    }
   });
  }
  deck(h-5.6,11.3,1.2);deck(h-.78,11.8,1.26);
  for(const side of [-1,1]){
   for(let i=-2;i<=2;i++)box(steel,x+i*.83,h-4.3,z+side*4.12,.075,.86,.12);
   for(let i=-5;i<=5;i++)box(towerTrim,x+side*4.14,h-2.5,z+i*.5,.16,.61,.07);
   for(let y=6;y<h-6;y+=1.62)box(0xaa9e87,x,y,z+side*4.01,8,.028,.032);
  }
  const low=ring(4.05,h-.16),high=ring(4.55,h+1.85),panes=[];
  for(let i=0;i<8;i++){
   const j=(i+1)%8;
   panes.push(low[i],low[j],high[j],low[i],high[j],high[i]);
   for(let k=0;k<(i%2?2:4);k++){
    const t=k/(i%2?2:4);
    beam(0x66665d,low[i].clone().lerp(low[j],t).toArray(),high[i].clone().lerp(high[j],t).toArray(),.105);
   }
  }
  for(let i=0;i<8;i++){
   if(i%3===0)continue;
   const j=(i+1)%8,center=low[i].clone().lerp(low[j],.5);
   const direction=low[j].clone().sub(low[i]);
   const outward=new T.Vector3(direction.z,0,-direction.x).normalize();
   litPane(center.x+outward.x*.025,h+.72,center.z+outward.z*.025,direction.length()*.64,.92,Math.atan2(outward.x,outward.z));
  }
  const g=new T.BufferGeometry().setFromPoints(panes);g.computeVertexNormals();
  surface(g,new T.MeshStandardMaterial({color:new T.Color(0x203644).convertSRGBToLinear(),roughness:.24,side:T.DoubleSide}),0,0,0);
  deck(h+2.14,9.48,.66,.61);
  for(const [dx,dz,height] of [[-3,1,2],[-1,3,2.9],[3,-1,3.3],[-2,-2,2.5],[2,2,3.8],[2,-2,1.8]]){
   part(rod,steel,x+dx,h+2.3+height/2,z+dz,.065,height,.065);
   box(0xa9afa8,x+dx,h+2.8,z+dz,.45,.8,.35);
  }
  part(rod,steel,x,h+2.7,z,.18,.6,.18);
  part(rod,0xa94d37,x,h+3.1,z,.25,.4,.25);
 }
 controlTower(KINMEN_MAIN_TOWER.x,KINMEN_MAIN_TOWER.z,KINMEN_MAIN_TOWER.h,8);

 flushBatches();
 const towers=new T.Group();towers.name="Kinmen control towers";
 towers.add(...root.children.slice(towerStart));
 root.add(towers);
 if(!gameMode){
 // Low tree line behind the terminal, with a repeatable silhouette.
 box(0x687957,0,-.56,0,1550,.7,1550);
 const crown=new T.IcosahedronGeometry(1,1);
 for(let i=0;i<260;i++){
  const x=i*2-260,z=-215-(i*31%47),r=4+2*Math.sin(i*12.7);
  const h=8+4*Math.sin(x*.052)+2*Math.sin(i*5);
  part(crown,[0x405e45,0x587149,0x526a50][i%3],x,h*.52,z,r,h*.7,r);
 }
 }
 function flushBatches(){
 for(const {g,color,items} of batches.values()){
  const mesh=new T.InstancedMesh(g,new T.MeshStandardMaterial({color:new T.Color(color).convertSRGBToLinear(),roughness:color===glass ? .28:.78,side:g===arch?T.DoubleSide:T.FrontSide}),items.length);
  items.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
  mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
 }
 batches.clear();
 }
 flushBatches();
 return root;
}








// West apron, in map units relative to the hangar's front left corner.
function westApronBuildings(T){
 const root=new T.Group(),cube=new T.BoxGeometry(),batches=new Map();
 const wall=0xc3bfb3,trim=0xe0ded5,shade=0x363c3c;
 function box(c,x,y,z,w,h,d){
  if(!batches.has(c))batches.set(c,[]);
  batches.get(c).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
 }
 function panel(x,y,z,w,h,paint){
  const cv=document.createElement('canvas');cv.width=Math.min(4096,Math.round(180*w/h));cv.height=180;
  paint(cv.getContext('2d'),cv.width);
  const map=new T.CanvasTexture(cv);map.encoding=T.sRGBEncoding;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,alphaTest:.025}));
  mesh.position.set(x,y,z);root.add(mesh);
 }
 // Open shed, with a rear service wall and exposed roof trusses.
 box(wall,19.5,4.8,-15.7,39,9.6,.5);
 box(0xaca99c,19.5,.12,-8,39,.24,16);
 for(let i=0;i<4;i++){
  const x=5.1+i*9.6;
  // Raised shutters leave the work bays open to the apron.
  box(0x827e74,x,9,-.1,8.96,.74,.54);
  for(let j=0;j<4;j++)box(trim,x,8.72+j*.16,.19,8.9,.055,.08);
  box(0x445555,x,6.45,-15.38,7.4,1.7,.17);
  for(let j=-3;j<=3;j++)box(trim,x+j,6.45,-15.25,.075,1.72,.12);
  box(0x485450,x+2.7,1.91,-15.36,1.85,3.45,.23);
  box(0x929589,x+2.7,3.22,-15.21,1.57,.54,.09);
  for(const dx of [-4.35,4.35])box(0x85847c,x+dx,4.45,-.25,.14,8.85,.18);
  for(let j=0;j<3;j++)box(0x686d62,x-1,1+j*1.25,-12,5,.15,1.45);
  for(const dx of [-3.4,1.4])box(0x737b77,x+dx,1.91,-11.42,.11,3.63,.13);
  for(let j=0;j<5;j++)box(j%2?0x927c58:0x777e67,x-2.85+j*.88,1.43+(i%2)*1.25,-12,.79,.7,1.1);
  box(0xd9b54e,x,.255,-5,.1,.02,9);
  box(0x80847c,x,9.36,-8,.22,.28,16);
  box(0xffefc5,x,9.15,-3,2.7,.1,.26);
 }
 box(trim,19.5,10,-8,40,1,17);
 for(let i=0;i<=4;i++){
  box(wall,i*9.6+.3,4.8,0,.6,9.6,.8);
  box(0x8a4842,i*9.6+.3,.9,.01,.65,1.8,.86);
  box(wall,i*9.6+.3,4.8,-8,.6,9.6,.8);
  box(0x84857e,i*9.6+.3,9.1,-8,.42,.8,16);
 }
 // Meet the white hangar at its end column, keeping the eastern end fixed.
 const westEdge=39,eastEdge=105,span=eastEdge-westEdge,mid=(westEdge+eastEdge)/2;
 box(0x545e47,mid,4,-13,span,8,20);
 box(0x538166,mid,8.18,-13,span+1,.42,21);
 for(let x=eastEdge-2;x>=westEdge;x-=2)box(0x71977b,x,8.42,-13,.07,.08,20.8);

 // Faded finishes, water marks at the eaves and dirt along panel joints.
 function roofPatina(x,y,z,w,d,seed){
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(w*20);canvas.height=Math.round(d*20);
  const c=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<W*2;i++){
   const u=rand()*W,v=rand()*H,r=4+rand()*44;
   const stain=c.createRadialGradient(u,v,0,u,v,r);
   stain.addColorStop(0,i%3?'rgba(69,61,45,.085)':'rgba(249,238,195,.145)');
   stain.addColorStop(1,'rgba(94,88,69,0)');
   c.fillStyle=stain;c.fillRect(u-r,v-r,r*2,r*2);
  }
  for(let j=0;j<W;j+=40){
   c.fillStyle='rgba(52,51,40,.12)';c.fillRect(j,0,1,H);
  }
  for(let j=0;j<W;j+=2){
   c.fillStyle='rgba(58,56,45,.13)';
   c.fillRect(j,0,2,2+rand()*11);c.fillRect(j,H,2,-3-rand()*15);
  }
  const map=new T.CanvasTexture(canvas);map.encoding=T.sRGBEncoding;map.anisotropy=4;
  const top=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map,transparent:true,opacity:.46,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  top.rotation.x=-Math.PI/2;top.position.set(x,y,z);top.receiveShadow=true;root.add(top);
 }
 roofPatina(19.5,10.502,-8,40,17,123);
 roofPatina(mid,8.392,-13,span+1,21,711);

 panel(mid,4,-2.97,span,8,(c,w)=>{
  let seed=42;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  c.fillStyle='#455443';c.fillRect(0,0,w,180);
  for(let i=0;i<310;i++){
   const x=rand()*w,y=rand()*180;
   c.fillStyle=['#624c3f','#292e29','#56643f','#353c33'][i%4];
   c.beginPath();
   for(let j=0;j<10;j++){const a=j*Math.PI/5,r=13+rand()*30;c.lineTo(x+Math.cos(a)*r*1.38,y+Math.sin(a)*r)}
   c.closePath();c.fill();
  }
 });
 // Continuous low white facade, recessed windows and covered eastern arcade.
 box(0xd3cfc3,66,2.18,-.1,41,4.36,6.6);
 box(trim,66,4.55,.1,42,.96,7.9);
 for(const [a,b] of [[45.55,51.27],[52.73,72.89],[74.31,86.45]]){
  box(0x89877c,(a+b)/2,.41,3.26,b-a,.74,.18);
  box(trim,(a+b)/2,.82,3.4,b-a,.095,.34);
 }
 for(const x of [45.9,54,63.3,72.2,75.6,80.8,86.3])box(wall,x,2.04,3.6,.35,4.08,.42);
 box(0xbbb8a9,96,4.04,3.58,19.6,.22,.51);
 box(0x777568,96,1.9,-1.97,18.4,3.73,.12);
 box(0xaba99e,96,.15,1,19.1,.24,5.9);
 for(let i=0;i<4;i++){
  const u=89.25+i*4.5;
  box(0x363635,u,2.06,-1.53,3.81,2.48,.21);
  for(const dx of [-1,0,1])box(0x6b6860,u+dx,2.06,-1.38,.07,2.48,.08);
  box(0x827e74,u,2.77,-1.37,3.8,.07,.08);
 }
 box(0xa9a89d,66,4.14,3.6,41.8,.12,.82);
 for(let x=46;x<87;x+=3.5)box(0xb1afa7,x,4.55,4.065,.04,.7,.045);
 for(const [x,w] of [[48,1.9],[52,1.3],[59,7],[68.5,5.8],[73.6,1.25],[78.2,3.8],[82.4,1.5],[85,1.35]]){
  const door=x===52||x===73.6, y=door?1.63:2.12,h=door?3.2:2.06;
  box(0xa4a194,x,y,3.23,w+.24,h+.23,.12);
  box(0x283337,x,y,3.31,w,h,.11);
  for(let j=1;j<Math.ceil(w/1.3);j++)box(0x687274,x-w/2+j*w/Math.ceil(w/1.3),y,3.39,.062,h,.08);
  box(0x697374,x,2.55,3.39,w,.085,.08);
  if(!door)box(trim,x,1.03,3.45,w+.27,.12,.53);
 }
 for(const x of [50,62,66,81,84]){
  box(trim,x,3.7,3.46,.93,.64,.51);
  for(let i=0;i<5;i++)box(0x73746c,x,3.5+i*.09,3.73,.73,.04,.06);
 }
 box(trim,96,4.25,.1,19.6,.44,7.6);
 box(wall,96,2,-2.4,19,4,.7);
 for(let i=0;i<=4;i++){
  const x=87+i*4.5;
  box(wall,x,2,3,.32,4,.35);

  for(const side of [-1,1]){
   if(i===0&&side<0||i===4&&side>0)continue;
   const brace=new T.Matrix4().makeRotationZ(side*.51).scale(new T.Vector3(2.17,.1,.1)).setPosition(x+side*.94,3.4,3);
   batches.get(wall).push(brace);
  }
 }
 // Rain streaks accumulate below the roof edge, especially near the centre.
 panel(66,4.55,4.095,42,.72,(c,w)=>{
  let seed=137;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let j=0;j<460;j++){
   const x=w*(j<185?.51+.095*(rand()+rand()-1):rand());
   const h=20+rand()*163;
   const wash=c.createLinearGradient(0,0,0,h);
   wash.addColorStop(0,'rgba(59,57,49,.28)');
   wash.addColorStop(1,'rgba(81,79,72,0)');
   c.fillStyle=wash;c.fillRect(x,0,1+rand()*10,h);
  }
 });
 // Scuff only existing paint, leaving gaps in the mesh transparent.
 function fadeSign(c,w,index){
  let seed=311+index*53;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  c.save();c.globalCompositeOperation='source-atop';
  for(let j=0;j<1100;j++){
   c.fillStyle=j%3?'rgba(199,190,165,.24)':'rgba(45,40,34,.26)';
   c.fillRect(rand()*w,rand()*180,.5+rand()*2,.5+rand()*3);
  }
  for(let j=0;j<34;j++){
   c.fillStyle='rgba(59,49,38,.09)';
   c.fillRect(rand()*w,0,1+rand()*4,20+rand()*160);
  }
  c.restore();
 }
 // The inscription reads right to left from the apron.
 [...'軍民同心 建設金門'].forEach((ch,i)=>{
  const x=101-i*11.5,w=ch===' '?6:4.3;
  const y=12.7; // Common sign datum above both roof levels.
  for(const sign of [-1,1]){
   box(0xa9adb0,x+sign*w/2,y,-5,.065,4,.065);
   box(0xa9adb0,x,y+sign*2,-5,w,.065,.065);
   const roofTop=x<westEdge?10.5:8.39;
   box(0xa9adb0,x+sign*1.42,(roofTop+y-2)/2,-5,.075,y-2-roofTop,.075);
  }
  panel(x,y,-4.94,w,4,(c,width)=>{
   if(ch!==' '){
    c.fillStyle='rgba(180,186,192,.88)';
    for(let j=0;j<width;j+=8)c.fillRect(j,0,1.15,180);
    for(let j=0;j<180;j+=8)c.fillRect(0,j,width,1.15);
    c.font='167px "DFKai-SB","標楷體","KaiTi","Kaiti TC",serif';
    c.textAlign='center';c.textBaseline='middle';
    c.strokeStyle='#991d25';c.lineWidth=2;c.strokeText(ch,width/2,94);
    c.fillStyle='#ff4349';c.fillText(ch,width/2,94);fadeSign(c,width,i);return;
   }
   c.fillStyle='#9d4443';c.fillRect(0,0,width,180);
   c.fillStyle='#395278';c.fillRect(0,0,width/2,90);
   c.save();c.translate(width/4,45);
   c.fillStyle='#dad8c9';c.beginPath();
   for(let j=0;j<24;j++){
    const r=j%2?16:33.75;
    c.lineTo(Math.cos(j*Math.PI/12)*r,Math.sin(j*Math.PI/12)*r);
   }
   c.closePath();c.fill();
   for(const [r,color] of [[19,'#395278'],[16.875,'#dad8c9']]){
    c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.fill();
   }
   c.restore();fadeSign(c,width,i);
  });
 });
 for(const [color,items] of batches){
  const mesh=new T.InstancedMesh(cube,new T.MeshStandardMaterial({color:new T.Color(color).convertSRGBToLinear()}),items.length);
  items.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
 }
 return root;
}

// Kinmen Terminal Surveillance Radar (TAR) — red/white checkerboard 2-story equipment
// building with rooftop red safety railing, rotating red LVA SSR planar array, and steel lightning mast.
function kinmenTarRadar(T){
 const root=new T.Group(),cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(1,1,1,12),batches=new Map();
 root.name='Kinmen TAR radar';
 function box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  if(!batches.has(c))batches.set(c,[]);
  const m=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(w,h,d));
  batches.get(c).push(m);
 }
 function checkerMat(cols,rows,startRed=true,recess=false){
  const cv=document.createElement('canvas');
  cv.width=cols*64;cv.height=rows*64;
  const c=cv.getContext('2d');
  for(let r=0;r<rows;r++)for(let col=0;col<cols;col++){
   const isRed=((r+col)%2===0)===startRed;
   c.fillStyle=isRed?'#cc2420':'#f0f1ec';
   c.fillRect(col*64,r*64,64,64);
  }
  if(recess){
   // Dark recessed 1F entrance and 2F balcony alcove on front-right (cols 3..4).
   c.fillStyle='#2a3034';c.fillRect(3*64+6,2*64+10,2*64-24,2*64-10);
   c.fillStyle='#5c7480';c.fillRect(3*64+14,3*64+4,46,56);c.fillRect(4*64+2,3*64+4,38,56);
   c.fillStyle='#1f2529';c.fillRect(3*64+6,1*64+8,2*64-24,1*64-8);
   c.fillStyle='#6d8591';c.fillRect(3*64+16,1*64+16,42,46);c.fillRect(4*64+2,1*64+16,36,46);
  }
  const tex=new T.CanvasTexture(cv);tex.encoding=T.sRGBEncoding;tex.anisotropy=4;
  return new T.MeshStandardMaterial({map:tex,roughness:.76,metalness:.04});
 }
 // Concrete compound pad & dark grey plinth.
 box(0x9a9c95,0,.07,0,15.6,.14,11.6);
 box(0x4b5054,0,.48,0,11.4,.84,7.6);
 // Two-story 5x4 front/back, 3x4 side red-and-white checkerboard equipment building.
 const wallMats=[
  checkerMat(3,4,false,false), // +X right
  checkerMat(3,4,true,false),  // -X left
  new T.MeshStandardMaterial({color:new T.Color(0x888b88).convertSRGBToLinear(),roughness:.88}), // top
  new T.MeshStandardMaterial({color:new T.Color(0x4b5054).convertSRGBToLinear(),roughness:.9}),  // bottom
  checkerMat(5,4,true,true),   // +Z front (facing apron)
  checkerMat(5,4,false,false)  // -Z back
 ];
 const body=new T.Mesh(new T.BoxGeometry(11.0,8.2,7.2),wallMats);
 body.position.set(0,5.0,0);body.castShadow=body.receiveShadow=true;root.add(body);
 // 2F balcony slab, red-white canopy overhang & galvanized handrail on front-right bay.
 box(0xd8dad6,2.1,4.85,3.95,4.1,.28,1.1);
 box(0xcc2420,2.1,7.35,4.05,4.2,.55,1.25);
 box(0xf0f1ec,1.0,7.35,4.07,1.9,.55,1.26);
 for(const gx of [.2,1.15,2.1,3.05,4.0])box(0xaab1b5,gx,5.48,4.42,.06,1.0,.06);
 box(0xaab1b5,2.1,5.96,4.42,3.9,.06,.06);box(0xaab1b5,2.1,5.48,4.42,3.9,.05,.05);
 // Front accessible concrete ramp & galvanized pipe railings.
 box(0x949894,-.6,.42,4.35,8.8,.84,1.35);
 box(0x8a8e8a,-4.8,.22,4.35,1.6,.44,1.35);
 for(let rx=-4.6;rx<=3.8;rx+=1.2)box(0xb2b8bc,rx,1.35,4.96,.06,1.05,.06);
 box(0xb2b8bc,-.4,1.85,4.96,8.6,.06,.06);box(0xb2b8bc,-.4,1.35,4.96,8.6,.05,.05);
 // Rooftop raised radar pedestal room (red/white) + red tubular safety railing.
 const pedMats=[
  checkerMat(2,1,true,false),checkerMat(2,1,false,false),
  new T.MeshStandardMaterial({color:new T.Color(0x909490).convertSRGBToLinear(),roughness:.85}),
  new T.MeshStandardMaterial({color:new T.Color(0x4b5054).convertSRGBToLinear(),roughness:.9}),
  checkerMat(3,1,true,false),checkerMat(3,1,false,false)
 ];
 const ped=new T.Mesh(new T.BoxGeometry(4.8,1.8,4.2),pedMats);
 ped.position.set(0,10.0,0);ped.castShadow=ped.receiveShadow=true;root.add(ped);
 // Red rooftop safety railing around the radar platform.
 const rw=5.0,rd=4.4,ry=10.9;
 for(const sx of [-1,1]){
  box(0xc8231f,sx*rw/2,ry+1.15,0,.07,.07,rd);
  box(0xc8231f,sx*rw/2,ry+.62,0,.06,.06,rd);
  for(let z=-rd/2;z<=rd/2+.01;z+=rd/4)box(0xc8231f,sx*rw/2,ry+.6,z,.06,1.2,.06);
 }
 for(const sz of [-1,1]){
  box(0xc8231f,0,ry+1.15,sz*rd/2,rw,.07,.07);
  box(0xc8231f,0,ry+.62,sz*rd/2,rw,.06,.06);
  for(let x=-rw/2;x<=rw/2+.01;x+=rw/4)box(0xc8231f,x,ry+.6,sz*rd/2,.06,1.2,.06);
 }
 // Stout red cylindrical radar turntable base.
 const redMat=new T.MeshStandardMaterial({color:new T.Color(0xd2231e).convertSRGBToLinear(),roughness:.42,metalness:.28});
 const turret=new T.Mesh(rod,redMat);
 turret.scale.set(.68,1.55,.68);turret.position.set(0,11.68,0);turret.castShadow=true;root.add(turret);
 // Rotating red open-grid LVA SSR planar array antenna.
 const rotor=new T.Group();
 rotor.position.set(0,12.45,0);
 const hub=new T.Mesh(rod,redMat);hub.scale.set(.56,.38,.56);hub.position.y=.19;rotor.add(hub);
 const array=new T.Group();
 array.position.set(0,1.08,0);
 array.rotation.x=-.07; // Slight upward tilt matching real LVA antenna
 const aw=8.4,ah=1.55;
 const addBar=(w,h,d,x,y,z,rx=0,ry=0,rz=0)=>{
  const m=new T.Mesh(cube,redMat);
  m.scale.set(w,h,d);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=true;array.add(m);
 };
 addBar(aw,.11,.14,0,ah/2,0);
 addBar(aw,.11,.14,0,-ah/2,0);
 addBar(aw,.08,.12,0,0,-.06);
 for(let i=0;i<=24;i++)addBar(.075,ah,.10,-aw/2+aw*i/24,0,0);
 // Rear support truss struts from antenna back to turntable hub.
 for(const sx of [-1,1]){
  addBar(.09,1.25,.09,sx*1.35,-.62,-.42,.38,0,sx*.62);
  addBar(.09,1.45,.09,sx*2.65,-.45,-.48,.22,0,sx*1.02);
 }
 rotor.add(array);
 root.add(rotor);
 root.userData.rotor=rotor;
 // Front-left short lightning rod + rear-right tall galvanized steel lattice lightning mast.
 box(0xb8bec2,-5.1,10.2,3.2,.07,2.2,.07);
 const mx=4.5,mz=-2.5;
 for(const [lx,lz] of [[-.32,-.28],[.32,-.28],[0,.32]]){
  box(0xaeb5b8,mx+lx*.7,13.8,mz+lz*.7,.07,9.5,.07);
 }
 for(let y=10.2;y<=18.2;y+=1.6){
  const s=.64*(1-(y-9.1)/16);
  box(0xaeb5b8,mx,y,mz-s*.45,s,.06,.06);
  box(0xaeb5b8,mx-s*.25,y,mz+s*.15,.06,.06,s);
  box(0xaeb5b8,mx+s*.25,y,mz+s*.15,.06,.06,s);
 }
 box(0xcad0d4,mx,19.6,mz,.05,2.4,.05); // Top lightning spike
 const obsBulb=new T.Mesh(new T.SphereGeometry(.16,8,6),new T.MeshBasicMaterial({color:0xff3024,toneMapped:false}));
 obsBulb.position.set(mx,18.6,mz);root.add(obsBulb);
 root.userData.mastTop=[mx,18.6,mz];
 for(const [color,items] of batches){
  const mesh=new T.InstancedMesh(cube,new T.MeshStandardMaterial({color:new T.Color(color).convertSRGBToLinear(),roughness:.72,metalness:.18}),items.length);
  items.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
 }
 return root;
}

