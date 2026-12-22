(() => {
 const canvas=document.querySelector('#building');
 let renderer;
 try { renderer=new THREE.WebGLRenderer({canvas,antialias:true}); }
 catch { document.querySelector('#error').hidden=false; return; }
 renderer.outputEncoding=THREE.sRGBEncoding;
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 const scene=new THREE.Scene();
 scene.background=new THREE.Color(0x263945);
 const camera=new THREE.PerspectiveCamera(38,1,.03,100);
 const sun=new THREE.DirectionalLight(0xfff1d9,1.2);
 sun.position.set(-4,7,4);
 scene.add(sun,new THREE.HemisphereLight(0xf4faff,0xbfae99,.85));
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:0x53616a}));
 ground.rotation.x=-Math.PI/2;
 ground.position.y=-.015;
 scene.add(ground);

 const tug=buildGroundTug(scene,groundCrewMeshes(tugModel),1);
 const wand=new THREE.MeshStandardMaterial({color:0xff4512,emissive:0xff2600,emissiveIntensity:.6});
 const guide=buildGroundMarshaller(scene,groundCrewMeshes(marshallerModel),wand,1);
 guide.person.rotation.y=0;
 const model=document.querySelector('#crew-model');
 const action=document.querySelector('#crew-action');
 const play=document.querySelector('#crew-play');
 const target=new THREE.Vector3();
 const steeringAxis=new THREE.Vector3(Math.sin(.48),0,Math.cos(.48));
 let yaw,pitch,distance,drag;
 let time=.7,previous,playing=true;
 let selectedAction="steer";
 function resetView() {
  const driver=model.value==='tug';
  target.set(driver?-.6:0,driver?.95:1.1,driver?0:.26);
  yaw=driver?-1.02:-1.37;
  pitch=driver?.29:.09;
  distance=driver?8.5:4.9;
 }
 function render() {
  camera.position.setFromSphericalCoords(distance,Math.PI/2-pitch,yaw).add(target);
  camera.lookAt(target);
  renderer.render(scene,camera);
 }
 function selectModel() {
  const driver=model.value==='tug';
  tug.vehicle.visible=driver;
  guide.person.visible=!driver;
  const options=driver?[['steer','轉動方向盤']]:[['ahead','引導前進'],['stop','交叉停車']];
  selectedAction=options[0][0];
  action.replaceChildren(...options.map(([value,label])=>{
   const button=document.createElement('button');
   button.type='button';
   button.textContent=label;
   button.setAttribute('aria-pressed',String(value===selectedAction));
   button.onclick=()=>{
    selectedAction=value;
    for (const item of action.children) item.setAttribute('aria-pressed',String(item===button));
   };
   return button;
  }));
  resetView();
 }
 function frame(now) {
  if (playing&&previous!==undefined) time+=Math.min((now-previous)/1000,.1);
  previous=now;
  if (tug.vehicle.visible) {
   const steering=.34*Math.sin(time*1.5);
   tug.controls.quaternion.setFromAxisAngle(steeringAxis,steering*.64);
   for (const wheel of tug.wheels.slice(0,2)) wheel.rotation.z=steering;
   tug.look(time,.21*Math.sin(time),-.045);
  } else {
   const stop=selectedAction==='stop';
   const wave=.5-.5*Math.cos(time*2*Math.PI/1.65);
   const upper=stop?.26:1.62-.43*wave;
   const lower=stop?.15:1.67-1.48*wave;
   for (const arm of guide.arms) {
    arm.upper.rotation.x=-arm.side*upper;
    arm.lower.rotation.x=-arm.side*(lower-upper);
    arm.wand.rotation.x=stop?arm.side*.8:0;
   }
   guide.look(time+.8,0,.08);
  }
  render();
  requestAnimationFrame(frame);
 }
 model.onchange=selectModel;
 play.onclick=()=>{
  playing=!playing;
  play.textContent=playing?'暫停':'播放';
 };
 document.querySelector('#crew-reset').onclick=resetView;
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  drag=e;
 };
 canvas.onlostpointercapture=()=>drag=null;
 canvas.onpointermove=e=>{
  if (!drag) return;
  yaw-=(e.clientX-drag.clientX)*.007;
  pitch=THREE.MathUtils.clamp(pitch+(e.clientY-drag.clientY)*.007,-.1,1.4);
  drag=e;
 };
 canvas.onwheel=e=>{
  e.preventDefault();
  distance=THREE.MathUtils.clamp(distance*Math.exp(.001*e.deltaY),1.4,24);
 };
 new ResizeObserver(()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if (!w||!h) return;
  renderer.setSize(w,h,false);
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
 }).observe(canvas);
 selectModel();
 requestAnimationFrame(frame);
})();
