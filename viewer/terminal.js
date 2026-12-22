(()=>{
 const T=THREE, canvas=document.querySelector('#building');
 let renderer;
 try{renderer=new T.WebGLRenderer({canvas,antialias:true})}
 catch{document.querySelector('#error').hidden=false;return}
 renderer.outputEncoding=T.sRGBEncoding;
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.2,1800);
 scene.background=new T.Color(0xaecfe7);
 scene.fog=new T.FogExp2(0xbad4e4,.00085);
 scene.add(kinmenExterior(T),new T.HemisphereLight(0xfffaff,0xc7b59e,.68));
 const sun=new T.DirectionalLight(0xfff1d9,.87);
 sun.position.set(-110,180,105);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-178,right:178,top:135,bottom:-135,far:450});
 sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.075;sun.shadow.bias=-.00032;
 scene.add(sun);
 const views={'機坪全景':[-45,7,4,370,.12,.17],'航站立面':[0,10,2,146,.035,.072],'格柵細節':[4,10,2,43,.42,.045],'陸側外觀':[11,7,-34,82,3.76,-.056],'登機廊道':[-48,3,13,51,.65,.24],'空橋':[72,4,8,78,.4,.19],'塔台':[-189,15,23,78,-.42,.18],'鳥瞰配置':[-45,0,5,375,0,1.44],'陸側入口':[4,7.7,-35,43,2.62,-.127],'落客區':[21,5,-34,38,4.11,-.085]};
 let target,yaw,pitch,width,zoom,drag;
 function render(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  camera.aspect=w/h;camera.updateProjectionMatrix();
  const r=width*zoom/(.68*Math.min(camera.aspect,2.9));
  camera.position.setFromSphericalCoords(r,Math.PI/2-pitch,yaw).add(target);
  camera.position.y=Math.max(1.1,camera.position.y);camera.lookAt(target);renderer.render(scene,camera);
 }
 const angles=document.querySelector('#angles');
 for(const [name,[x,y,z,size,a,b]] of Object.entries(views)){
  const button=document.createElement('button');button.textContent=name;angles.append(button);
  button.onclick=()=>{
   for(const item of angles.children)item.classList.toggle('active',item===button);
   target=new T.Vector3(x,y,z);yaw=a;pitch=b;width=size;zoom=1;render();
  };
 }
 function move(dx,dy,factor=1){
  yaw+=dx;pitch=T.MathUtils.clamp(pitch+dy,-.4,1.55);
  zoom=T.MathUtils.clamp(zoom*factor,6/width,480/width);render();
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e};
 canvas.onlostpointercapture=()=>drag=null;
 canvas.onpointermove=e=>{
  if(!drag)return;
  const dx=e.clientX-drag.clientX,dy=e.clientY-drag.clientY;drag=e;
  if(e.shiftKey||e.buttons===2){
   const scale=width*zoom/canvas.clientWidth;
   target.x-=scale*(dx*Math.cos(yaw)+dy*Math.sin(yaw));
   target.z+=scale*(dx*Math.sin(yaw)-dy*Math.cos(yaw));render();
  }else move(-dx*.006,dy*.006);
 };
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.onwheel=e=>{e.preventDefault();move(0,0,Math.exp(.001*e.deltaY))};
 document.querySelector('#plus').onclick=()=>move(0,0,.8);
 document.querySelector('#minus').onclick=()=>move(0,0,1.25);
 document.querySelector('#home').onclick=()=>angles.firstChild.click();
 (angles.children[Number(location.hash.slice(1))] || angles.firstChild).click();
 new ResizeObserver(()=>{renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);render()}).observe(canvas);
})();





