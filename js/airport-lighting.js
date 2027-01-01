// A321-200 normal flap detents. The game supplies a continuous flap angle.
function a321DeviceAngle(s,st){
 const deg=Math.PI/180,unit=x=>Math.max(0,Math.min(1,x));
 if(s.type==='slat'){
  const f=st.flap/deg;
  const angle=18*unit(f/10)+4*unit((f-10)/4)+5*unit((f-21)/4);
  const t=angle/27,[x,y,z]=s.pivot,c=s.chord;
  s.group.position.set(x+c*.038*t,y-c*(.009+.009*t)*t,z+s.side*c*.002*t);
  return -angle*deg;
 }
 const roll=s.panel>1?unit((st.aileron*s.side-.035)/.345):0;
 return -deg*Math.max(35*roll,50*st.liftDump);
}

// MD-82: interpolate between UP, MID (through 11) and EXT (15 and above).
function md82DeviceAngle(s,st){
 const deg=Math.PI/180,unit=x=>Math.min(1,Math.max(0,x));
 if(s.type==='slat'){
  const mid=unit(st.flap/deg),full=unit((st.flap/deg-11)/4);
  const [x,y,z]=s.pivot,c=s.chord;
  s.group.position.set(x+c*(.021*mid+.02*full),y-c*(.012*mid+.017*full),z+s.side*c*(.005*mid+.004*full));
  return -(12*mid+12*full)*deg;
 }
 const roll=s.type==='flightSpoiler'?unit((s.side*st.aileron-.04)/.34):0;
 return -60*deg*Math.max(roll,st.liftDump);
}

// 737NG normal flap schedule. Travel and wheel-to-aileron mapping are visual approximations.
function b738DeviceAngle(s,st){
 const deg=Math.PI/180,unit=x=>Math.max(0,Math.min(1,x));
 const flap=st.flap/deg,extend=unit(flap),full=unit((flap-5)/5);
 if(s.type==='krueger'){
  // Lower the carrier out of the recessed skin before the panel swings forward.
  const [x,y,z]=s.pivot;
  s.group.position.set(x,y-.0025*unit(extend*8),z);
  // Delay unfolding until the nose has cleared its pocket.
  const travel=unit((extend-.19)/.78);
  if(s.fold)s.fold(115*deg*travel*travel*(3-2*travel));
  return 142*deg*extend;
 }
 if(s.type==='slat'){
  const [x,y,z]=s.pivot;
  s.group.position.set(x+s.chord*(.019*extend+.017*full),y-s.chord*(.009*extend+.012*full),z+s.side*s.chord*(.004*extend+.003*full));
  return -(14*extend+11*full)*deg;
 }
 if(s.type==='groundSpoiler')return -60*deg*st.liftDump;
 // Approximate 10 degrees of wheel travel on an 85 degree wheel range.
 const roll=unit((st.aileron*s.side/(20*deg)*85-10)/75);
 return -deg*Math.max(30*roll,40*st.liftDump);
}

// Three.js WebGL renderer for the airport and Kinmen regional terrain.
// Preserves exact camera projection alignment with airport-3d.js 2D overlays and hit-testing.
// Cabin centers measured in the supplied B-18601 illustration. Four centers
// hidden behind the winglet continue the adjacent pitch; the two real gaps stay.
const B738_CI_CABIN={"nose":215,"tail":2018,"doors":[460.5,1756],"exits":[1023.5,1070.5],"windows":[540,564,589,613.5,637.5,661.5,687,714,740.5,767.5,796.5,821,846.5,874.5,900.5,951.5,975.5,999.5,1023.5,1070.5,1099,1127.5,1152.5,1178.5,1204.5,1228.5,1253.5,1278.5,1304.5,1330,1356,1382,1408,1436.5,1462,1486.5,1510.5,1534.5,1559.5,1584,1608.5,1632.5,1657],"inferred":[1330,1356,1382,1408],"glassWidth":10.5,"glassHeight":23,"windowCa":0.24};
function createAirportRenderer(surface) {
 if (typeof THREE === 'undefined') return null;
 const diagnostics=surface.id==='lit-scene'?globalThis.ATCDiagnostics:null;
 const ua = navigator.userAgent || '';
 const isIPad = /iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
 const isPhone = /iPhone|iPod/i.test(ua) || (/Android/i.test(ua) && /Mobile/i.test(ua));
 const isTablet = isIPad || (/Android/i.test(ua) && !/Mobile/i.test(ua));
 const isMobile = isPhone || isTablet;
 const texMaxW = isPhone ? 1024 : 2048;
 function makeCanvasTex(cv, maxW = texMaxW) {
  let target = cv;
  if (cv.width > maxW) {
   const sc = maxW / cv.width;
   target = document.createElement('canvas');
   target.width = Math.max(1, Math.round(cv.width * sc));
   target.height = Math.max(1, Math.round(cv.height * sc));
   target.getContext('2d').drawImage(cv, 0, 0, target.width, target.height);
   cv.width = 0; cv.height = 0;
  }
  return new THREE.CanvasTexture(target);
 }
 let renderer, lastError;
 try {
  diagnostics?.record('webgl-create');
  const attempts = [
   { canvas: surface, antialias: !isPhone, alpha: true, powerPreference: 'high-performance' },
   { canvas: surface, antialias: false, alpha: true },
   { canvas: surface, antialias: false, alpha: true, failIfMajorPerformanceCaveat: false }
  ];
  for (const opts of attempts) {
   try {
    renderer = new THREE.WebGLRenderer(opts);
    if (renderer) break;
   } catch (err) {
    lastError = err;
   }
  }
  if (!renderer) throw lastError || new Error('WebGL context creation returned null');
  diagnostics?.record('webgl-create','end');
 } catch (e) {
  console.error('WebGLRenderer creation failed:', e);
  diagnostics?.record('webgl-create','error',e.message);
  return null;
 }
 renderer.shadowMap.enabled = !isPhone;
 renderer.shadowMap.type = THREE.PCFSoftShadowMap;
 renderer.outputEncoding = THREE.sRGBEncoding;
 renderer.toneMapping = THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure = 0.95;
 renderer.setClearColor(0x000000, 0);

 const scene = new THREE.Scene();
 const updateGuides = typeof createMarshallers==='function' ? createMarshallers(scene) : null;
 const updateTugs = typeof createPushbackFleet==='function' ? createPushbackFleet(scene) : null;
 const illuminatedSigns=[];
 const signStart=scene.children.length;
 if(surface.id==='lit-scene'){
  const signUnit=.16;
  const panel=new THREE.PlaneGeometry(3.6*signUnit,.22);
  for(const [letter,x,runway] of runwaySigns)for(const inbound of [true,false]){
   const canvas=document.createElement('canvas');
   canvas.width=512;canvas.height=256;
   const ctx=canvas.getContext('2d');
   ctx.fillStyle='#ffcf23';ctx.fillRect(0,0,512,256);
   if(inbound){
    ctx.fillStyle='#171914';ctx.fillRect(8,8,124,240);
    ctx.fillStyle='#bd2026';ctx.fillRect(140,0,372,256);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 158px Arial';
    ctx.fillStyle='#ffcf23';ctx.fillText(letter,70,136,106);
    ctx.fillStyle='#fff';ctx.fillText(runway,326,136,344);
   }else{
    // Runway boundary pictogram, viewed while vacating.
    ctx.fillStyle='#161815';
    for(const u of [142,206])ctx.fillRect(u,20,36,216);
    for(const u of [270,334])for(let v=20;v<236;v+=60)ctx.fillRect(u,v,36,36);
   }
   const map=new THREE.CanvasTexture(canvas);
   map.encoding=THREE.sRGBEncoding;
   const face=new THREE.Mesh(panel,new THREE.MeshBasicMaterial({map,toneMapped:false}));
   face.rotation.y=inbound?Math.PI:0;
   face.position.set(siteX(x+16.65),.17,siteZ(linkHoldZ(x)-(inbound?2.52:2.04)));
   scene.add(face);illuminatedSigns.push(face.material);
  }
 }

 if(surface.id==='lit-scene')for(const sign of taxiGuidance){
  const signUnit=.16;
  const width=sign.cells.length===2?3.8:7.6;
  const image=document.createElement('canvas');image.width=Math.round(width*120);image.height=180;
  const c=image.getContext('2d');
  let cursor=0;
  for(const [kind,text,arrow] of sign.cells){
   const location=kind==='location',destination=kind==='destination';
   const w=location?150:destination?460:250;
   const total=sign.cells.reduce((sum,[k])=>sum+(k==='location'?150:k==='destination'?460:250),0);
   const left=cursor/total*image.width,cw=w/total*image.width;
   c.fillStyle=location?'#111714':destination?'#111714':'#ffcf23';c.fillRect(left,0,cw,180);
   c.strokeStyle=location?'#ffcf23':'#111714';c.lineWidth=6;c.strokeRect(left+4,4,cw-8,172);
   c.fillStyle=location?'#ffcf23':destination?'#fff':'#111714';
   c.textAlign='center';c.textBaseline='middle';c.font=destination?'bold 66px Arial':'bold 116px Arial';
   const aw=arrow?cw*.22:0,tx=arrow==='left'?aw:0;
   c.fillText(text,left+(cw-aw)/2+tx,98,cw-aw-16);
   if(arrow){
    c.save();c.translate(left+(arrow==='left'?aw*.5:cw-aw*.5),90);
    if(arrow==='ahead')c.rotate(-Math.PI/2);
    if(arrow==='left')c.rotate(Math.PI);
    c.lineWidth=9;c.lineCap='square';c.strokeStyle=c.fillStyle;
    c.beginPath();c.moveTo(-20,0);c.lineTo(20,0);c.moveTo(2,-19);c.lineTo(22,0);c.lineTo(2,19);c.stroke();c.restore();
   }
   cursor+=w;
  }
  const map=new THREE.CanvasTexture(image);map.encoding=THREE.sRGBEncoding;
  const board=new THREE.Mesh(new THREE.BoxGeometry(width*signUnit,.22,.07),new THREE.MeshStandardMaterial({color:0x313831,roughness:.9}));
  board.position.set(siteX(sign.x),.16,siteZ(sign.z));scene.add(board);
  const front=new THREE.Mesh(new THREE.PlaneGeometry(width*signUnit,.20),new THREE.MeshBasicMaterial({map,toneMapped:false}));
  illuminatedSigns.push(front.material);
  front.position.copy(board.position);front.position.z+=.037;scene.add(front);
  for(const dx of [-.18,.18]){
   const leg=new THREE.Mesh(new THREE.BoxGeometry(.02,.06,.025),new THREE.MeshStandardMaterial({color:0x858b7e}));
   leg.position.set(board.position.x+dx,.03,board.position.z);scene.add(leg);
  }
 }
 // Remaining-distance boards use 1000 ft intervals from each physical runway end (left side of runway).
 if(surface.id==='lit-scene'){
  const unit=1610/3004;
  const boardH=.35,boardW=.35,boardD=.06,faceSize=.32,centerY=.245;
  for(const dir of [1,-1])for(let n=1;n<=9;n++){
   if(dir>0&&n===8)continue;
   const x=dir>0?1639-n*304.8*unit:29+n*304.8*unit;
   const z=544.3-x*.0062-dir*20;
   const cv=document.createElement('canvas');cv.width=cv.height=256;
   const g=cv.getContext('2d');g.fillStyle='#101311';g.fillRect(0,0,256,256);
   g.fillStyle='#eeeeda';g.textAlign='center';g.textBaseline='middle';
   g.font='bold 214px Arial';g.fillText(String(n),128,141);
   const map=new THREE.CanvasTexture(cv);map.encoding=THREE.sRGBEncoding;
   const body=new THREE.Mesh(new THREE.BoxGeometry(boardD,boardH,boardW),new THREE.MeshStandardMaterial({color:0x252a25,roughness:1}));
   body.position.set(siteX(x),centerY,siteZ(z));scene.add(body);
   const face=new THREE.Mesh(new THREE.PlaneGeometry(faceSize,faceSize),new THREE.MeshBasicMaterial({map,toneMapped:false}));
   face.rotation.y=dir>0?-Math.PI/2:Math.PI/2;
   face.position.set(siteX(x)-dir*(boardD*.5+.001),centerY,siteZ(z));
   scene.add(face);illuminatedSigns.push(face.material);
  }
 }
 const signMeshes=scene.children.slice(signStart);
 let compactBatches;
 const structures=new Set();
 const westApron=surface.id==='lit-scene'&&typeof westApronBuildings==='function'&&westApronBuildings(THREE);
 if(westApron){
  westApron.scale.setScalar(.16);
  westApron.position.set(siteX(1120),.055,siteZ(376));
  westApron.rotation.y=Math.atan2(5,106);
  scene.add(westApron);
 }
 const tarRadar=surface.id==='lit-scene'&&typeof kinmenTarRadar==='function'&&kinmenTarRadar(THREE);
 if(tarRadar){
  const tarScale=siteScale*(typeof KINMEN_TERMINAL_LAYOUT!=='undefined'?KINMEN_TERMINAL_LAYOUT.metresToMap:RCBS_METRES_TO_MAP);
  const tarBase=typeof terrainHeight==='function'?Math.max(.055,terrainHeight(815,360)):.055;
  tarRadar.scale.setScalar(tarScale);
  tarRadar.position.set(siteX(815),tarBase,siteZ(360));
  tarRadar.rotation.y=Math.atan2(5,106);
  tarRadar.updateMatrixWorld(true);
  scene.add(tarRadar);
 }
 // The lead-ins run along Z. Only the stop bars are staggered.
 const doorCache=new WeakMap(),upAxis=new THREE.Vector3(0,1,0);
 let terminal, reflectApron, compactAssets;
 function showTerminal(){
  if(diagnostics?.disabled('terminal'))return false;
  if(surface.id!=="lit-scene")return false;
  if(!terminal){
   try{
    const {metresToMap,facade}=KINMEN_TERMINAL_LAYOUT;
    diagnostics?.record('terminal');
    const model=kinmenExterior(THREE,{gameMode:true});
    model.scale.setScalar(siteScale*metresToMap);
    model.position.set(siteX(RCBS_LAYOUT.terminalX),.055,siteZ(facade));
    model.name='RCBS terminal preview';
    scene.add(model);
    terminal=model;
    reflectApron=globalThis.RCBSTerminal?.install(model,skyMat,noiseGLSL);
    diagnostics?.record('terminal','end');
   }catch(error){
    console.error('Terminal preview unavailable',error);

    return false;
   }
  }
  terminal.visible=true;
  return true;
 }
 scene.fog = new THREE.FogExp2(0xb8d0de, 0.00011);

 const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x1e3a1f, 0.55);
 scene.add(hemiLight);

 // Kinmen Shangyi Airport (RCBS) physical solar position: 24°25'44"N 118°21'40"E, UTC+8, RWY 06 true bearing 063.36°.
 const RCBS_LAT = (24 + 25 / 60 + 44 / 3600) * Math.PI / 180;
 const RCBS_LON = 118 + 21 / 60 + 40 / 3600;
 const RCBS_TZ = 8;
 const RCBS_RWY_BRG = 63.36 * Math.PI / 180;
 function computeKinmenSunDir(localHour, dayOfYear = 90) {
  const gamma = (2 * Math.PI / 365) * (dayOfYear - 1 + (localHour - 12) / 24);
  const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
  const decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
  const trueSolarMin = ((localHour * 60 + eqTime + 4 * (RCBS_LON - 15 * RCBS_TZ)) % 1440 + 1440) % 1440;
  const hourAngle = (trueSolarMin / 4 - 180) * Math.PI / 180;
  const sinAlt = Math.sin(RCBS_LAT) * Math.sin(decl) + Math.cos(RCBS_LAT) * Math.cos(decl) * Math.cos(hourAngle);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const cosAlt = Math.cos(alt);
  const cosAz = cosAlt > 1e-6 ? Math.max(-1, Math.min(1, (Math.sin(decl) - Math.sin(RCBS_LAT) * Math.sin(alt)) / (Math.cos(RCBS_LAT) * cosAlt))) : 0;
  const az = hourAngle > 0 ? 2 * Math.PI - Math.acos(cosAz) : Math.acos(cosAz);
  const relAz = az - RCBS_RWY_BRG;
  return [cosAlt * Math.cos(relAz), Math.sin(alt), cosAlt * Math.sin(relAz)];
 }
 const localMinutes=typeof kinmenMinutes==="function"?kinmenMinutes:t=>560+t/60;
 const initSunDir = computeKinmenSunDir(localMinutes(0,"morning")/60, 90);
 const SUN_DIST = 1200;

 const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.15);
 sunLight.position.set(initSunDir[0] * SUN_DIST, initSunDir[1] * SUN_DIST, initSunDir[2] * SUN_DIST);

 sunLight.castShadow = !isPhone;
 const ultra = globalThis.RCBSUltra;
 const quality=surface.id==="lit-scene"?globalThis.RCBSQuality:null;
 quality?.detect(renderer);
 const maxShadow=Math.min(renderer.capabilities.maxTextureSize,isPhone?0:isMobile?1024:4096);
 let shadowSize = ultra && !isMobile ? Math.min(4096,renderer.capabilities.maxTextureSize) : isMobile ? 1024 : Math.min(2048, renderer.capabilities.maxTextureSize || 2048);
 sunLight.shadow.mapSize.width = shadowSize;
 sunLight.shadow.mapSize.height = shadowSize;
 // Leave enough depth tolerance for the PCF taps at low sun angles.
 sunLight.shadow.bias = -0.00048;
 sunLight.shadow.normalBias = 0.04;
 sunLight.shadow.camera.near = 600;
 sunLight.shadow.camera.far = 1900;
 scene.add(sunLight);
 scene.add(sunLight.target);

 // Procedural sky dome with warm morning sun glow and soft high clouds.
 const skyGeo = new THREE.SphereGeometry(15000, 32, 18);
 const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
   sunDir: { value: new THREE.Vector3(...initSunDir).normalize() },
   zenithCol: { value: new THREE.Vector3(0.16, 0.38, 0.64) },
   horizonCol: { value: new THREE.Vector3(0.66, 0.78, 0.85) },
   sunCol: { value: new THREE.Vector3(0.65, 0.55, 0.38) }
  },
  vertexShader: 'varying vec3 vDir; void main(){ vDir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `
   uniform vec3 sunDir;
   uniform vec3 zenithCol;
   uniform vec3 horizonCol;
   uniform vec3 sunCol;
   varying vec3 vDir;
   float sh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+1.),f.x),f.y);}
   void main(){
    vec3 d=normalize(vDir);
    float h=clamp(d.y,0.,1.);
    vec3 col=mix(horizonCol,zenithCol,pow(h,.58));
    float sunDot=max(dot(d,sunDir),0.);
    col+=sunCol*.5*pow(sunDot,12.)+sunCol*pow(sunDot,180.);
    if(d.y>.02){
     vec2 cuv=d.xz/(d.y+.18)*1.8;
     float cl=sn(cuv)*.55+sn(cuv*2.3+3.1)*.30+sn(cuv*5.1)*.15;
     float cmask=smoothstep(.54,.82,cl)*smoothstep(.02,.22,d.y);
     col=mix(col,horizonCol*1.12,cmask*.42);
    }
    gl_FragColor=vec4(col,1.);
   }
  `
 });
 const skyMesh = new THREE.Mesh(skyGeo, skyMat);
 skyMesh.frustumCulled = false;
 skyMesh.renderOrder = -2;
 scene.add(skyMesh);

 const satTex = new THREE.DataTexture(new Uint8Array([80, 105, 72, 255]), 1, 1, THREE.RGBAFormat);
 satTex.needsUpdate = true;
 const uniforms = {
  satOuter: { value: satTex },
  hasOuter: { value: 0 },
  satMap: { value: satTex },
  hasSat: { value: 0 },
  satNear: { value: satTex },
  hasNear: { value: 0 },
  time: { value: 0 }
 };
 // Decode one satellite image at a time. Compact files prevent full-size decode peaks.
 const satelliteLayers=[
  ['region-sat-outer','satOuter','hasOuter',null],
  ['kinmen-sat-hd','satMap','hasSat','js/kinmen-sat.js'],
  ['kinmen-sat-near','satNear','hasNear',null]
 ];
 let satelliteMode=null,satelliteGeneration=0,pendingSatellite=null;
 function updateSatelliteQuality(){
  if(diagnostics?.disabled('satellite')){uniforms.hasSat.value=-1;return;}
  const mode=(quality?quality.compact:isPhone)?'compact':'full';
  if(mode===satelliteMode)return;
  satelliteMode=mode;
  const generation=++satelliteGeneration;
  if(pendingSatellite){
   pendingSatellite.onload=pendingSatellite.onerror=null;
   pendingSatellite.src='';pendingSatellite=null;
  }
  function loadLayer(index){
   if(generation!==satelliteGeneration||index>=satelliteLayers.length)return;
   const [name,targetKey,flagKey,fallback]=satelliteLayers[index];
   function load(src,fallbackSrc){
    const img=new Image();
    pendingSatellite=img;
    img.onload=()=>{
     if(generation!==satelliteGeneration)return;
     pendingSatellite=null;
     diagnostics?.record('satellite:'+name,'decoded',img.naturalWidth+'x'+img.naturalHeight);
     const tex=new THREE.Texture(img);
     tex.encoding=THREE.sRGBEncoding;
     tex.flipY=false;
     tex.generateMipmaps=true;
     tex.minFilter=THREE.LinearMipmapLinearFilter;
     tex.magFilter=THREE.LinearFilter;
     tex.anisotropy=Math.min(mode==='compact'?2:16,renderer.capabilities.getMaxAnisotropy());
     tex.needsUpdate=true;
     const previous=uniforms[targetKey].value;
     uniforms[targetKey].value=tex;
     uniforms[flagKey].value=1;
     if(typeof cameraDirty!=='undefined')cameraDirty=true;
     if(previous!==satTex){
      previous.dispose();
      if(previous.image instanceof HTMLImageElement)previous.image.src='';
     }
     loadLayer(index+1);
    };
    img.onerror=()=>{
     if(generation!==satelliteGeneration)return;
     pendingSatellite=null;
     if(fallbackSrc==='js/kinmen-sat.js'){
      if(typeof KINMEN_SAT!=='undefined'){load(KINMEN_SAT,null);return;}
      const sc=document.createElement('script');
      sc.src='js/kinmen-sat.js';
      sc.onload=()=>{if(generation===satelliteGeneration&&typeof KINMEN_SAT!=='undefined')load(KINMEN_SAT,null);else loadLayer(index+1);};
      sc.onerror=()=>{if(generation===satelliteGeneration){if(uniforms[targetKey].value===satTex)uniforms[flagKey].value=-1;loadLayer(index+1);}};
      document.head.append(sc);
     }else if(fallbackSrc)load(fallbackSrc,null);
     else{
      if(uniforms[targetKey].value===satTex)uniforms[flagKey].value=-1;
      console.warn('Satellite image unavailable',name,mode);
      loadLayer(index+1);
     }
    };
    diagnostics?.record('satellite:'+name,'request',mode);
    img.src=src;
   }
   load('assets/'+name+(mode==='compact'?'-compact':'')+'.jpg?v=sat-memory1',fallback);
  }
  loadLayer(0);
 }
 updateSatelliteQuality();

 const noiseGLSL = `
  float kHash(vec2 p){return fract(sin(dot(mod(p,256.),vec2(127.1,311.7)))*43758.5453);}
  float kNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(kHash(i),kHash(i+vec2(1,0)),f.x),mix(kHash(i+vec2(0,1)),kHash(i+1.),f.x),f.y);}
 `;

 const terrainMat = new THREE.MeshStandardMaterial({
  color: 0xffffff, roughness: 0.94, metalness: 0.01, side: THREE.DoubleSide
 });
 terrainMat.customProgramCacheKey = () => 'kinmen-terrain-v4';
 terrainMat.onBeforeCompile = shader => {
  shader.uniforms.satOuter = uniforms.satOuter;
  shader.uniforms.hasOuter = uniforms.hasOuter;
  shader.uniforms.satMap = uniforms.satMap;
  shader.uniforms.hasSat = uniforms.hasSat;
  shader.uniforms.satNear = uniforms.satNear;
  shader.uniforms.hasNear = uniforms.hasNear;
  shader.vertexShader = 'varying vec3 vWorldPos;\nvarying vec3 vWorldNrm;\n' + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace(
   '#include <worldpos_vertex>',
   '#include <worldpos_vertex>\nvWorldPos=(modelMatrix*vec4(transformed,1.0)).xyz;\nvWorldNrm=normalize(mat3(modelMatrix)*objectNormal);\n'
  );
  shader.fragmentShader = 'uniform sampler2D satOuter;\nuniform sampler2D satMap;\nuniform sampler2D satNear;\nuniform float hasOuter;\nuniform float hasSat;\nuniform float hasNear;\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNrm;\n' + noiseGLSL + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <map_fragment>',
   `
   float px=vWorldPos.x/${siteScale.toFixed(6)}+836.,pz=vWorldPos.z/${siteScale.toFixed(6)}+470.5;
   float a=(px-963.)/993.,r=(pz-538.3)/993.;
   float e=a*.89384+r*.44838,n=a*.44838-r*.89384;
   vec2 outUv=vec2((e+18.0)/32.0,(12.5-n)/19.0);
   vec2 satUv=vec2((e+12.2)/20.4,(6.4-n)/9.8);
   vec2 nearUv=vec2((e+2.6)/5.2,(2.6-n)/4.8);
   float n1=kNoise(vWorldPos.xz*.045),n2=kNoise(vWorldPos.xz*.19),n3=kNoise(vWorldPos.xz*.85),n4=kNoise(vWorldPos.xz*3.4),n5=kNoise(vWorldPos.xz*11.0);
   float fbm=n1*.42+n2*.28+n3*.16+n4*.09+n5*.05;
   float slope=1.-abs(vWorldNrm.y);
   vec3 sand=vec3(.58,.52,.40);
   vec3 forest=mix(vec3(.23,.32,.18),vec3(.33,.42,.24),clamp(n2*1.25-.1,0.,1.));
   vec3 laterite=mix(vec3(.42,.29,.19),vec3(.50,.37,.25),n3);
   vec3 lowland=mix(forest,laterite,smoothstep(.60,.82,n1*.6+n2*.4)*(1.-smoothstep(3.,10.,vWorldPos.y)));
   vec3 granite=mix(vec3(.30,.30,.28),vec3(.42,.40,.37),clamp(n3*.65+n4*.35,0.,1.));
   float rockMask=smoothstep(.14,.32,slope+(vWorldPos.y-14.)*.012+(n2-.5)*.16);
   vec3 land=mix(lowland,granite,rockMask*smoothstep(6.,18.,vWorldPos.y));
   land*=.80+.36*fbm;
   vec3 procTex=mix(sand,land,smoothstep(-1.15,-.55,vWorldPos.y+(n3-.5)*.22));
   vec3 texAlbedo=pow(clamp(procTex,0.,1.),vec3(2.2));
   float outMask=max(0.,hasOuter)*smoothstep(0.,.03,outUv.x)*smoothstep(1.,.97,outUv.x)*smoothstep(0.,.03,outUv.y)*smoothstep(1.,.97,outUv.y);
   float satMask=max(0.,hasSat)*smoothstep(0.,.04,satUv.x)*smoothstep(1.,.96,satUv.x)*smoothstep(0.,.04,satUv.y)*smoothstep(1.,.96,satUv.y);
   float nearMask=max(0.,hasNear)*smoothstep(0.,.06,nearUv.x)*smoothstep(1.,.94,nearUv.x)*smoothstep(0.,.06,nearUv.y)*smoothstep(1.,.94,nearUv.y);
   float totalCov=max(outMask,max(satMask,nearMask));
   if(totalCov>.001){
    vec3 sat=texture2D(satOuter,clamp(outUv,0.001,0.999)).rgb;
    if(satMask>.001)sat=mix(sat,texture2D(satMap,clamp(satUv,0.001,0.999)).rgb,satMask);
    if(nearMask>.001)sat=mix(sat,texture2D(satNear,clamp(nearUv,0.001,0.999)).rgb,nearMask);
    float lum=dot(sat,vec3(.299,.587,.114));
    sat=mix(vec3(lum),sat,1.12);
    sat=min(sat,vec3(.84));
    sat*=.94+.12*fbm;
    sat=mix(sat,pow(forest,vec3(2.2)),.08*(1.-rockMask)*smoothstep(-.5,6.,vWorldPos.y));
    sat=mix(sat,pow(granite,vec3(2.2)),rockMask*.35*smoothstep(4.,16.,vWorldPos.y));
    texAlbedo=mix(texAlbedo,sat,totalCov);
   }
   float valleyAO=mix(.78,1.,smoothstep(-1.2,7.,vWorldPos.y));
   diffuseColor.rgb*=texAlbedo*valleyAO;
   `
  );
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <normal_fragment_maps>',
   `#include <normal_fragment_maps>
   float slopeN=1.-abs(vWorldNrm.y);
   float strata=sin(vWorldPos.y*2.2+kNoise(vWorldPos.xz*.18)*4.5)*.18*slopeN;
   float hC=kNoise(vWorldPos.xz*.85)*.5+kNoise(vWorldPos.xz*3.4)*.32+kNoise(vWorldPos.xz*11.)*.18+strata;
   float hX=kNoise((vWorldPos.xz+vec2(.16,0.))*.85)*.5+kNoise((vWorldPos.xz+vec2(.16,0.))*3.4)*.32+kNoise((vWorldPos.xz+vec2(.16,0.))*11.)*.18+strata;
   float hZ=kNoise((vWorldPos.xz+vec2(0.,.16))*.85)*.5+kNoise((vWorldPos.xz+vec2(0.,.16))*3.4)*.32+kNoise((vWorldPos.xz+vec2(0.,.16))*11.)*.18+strata;
   vec3 bumpW=vec3(hC-hX,0.,hC-hZ)*mix(.55,1.25,slopeN);
   normal=normalize(normal+(viewMatrix*vec4(bumpW,0.)).xyz);
   `
  );
 };

 const calmSea=`
   vec2 seaUV=vWPos.xz;
   float seaTint=kNoise(seaUV*.011);
   vec2 seaSlope=vec2(0.);
   float seaDetail=1.-smoothstep(38.,210.,length(vViewPosition));
   if(seaDetail>0.){
     vec2 seaAxis=mat2(.8,-.6,.6,.8)*seaUV;
     vec2 drift=vec2(seaTick*.034,seaTick*.096);
     float longWave=kNoise(seaAxis*vec2(.14,.56)+drift);
     float shortWave=kNoise(seaAxis*vec2(.52,1.34)-drift.yx);
     seaSlope=(vec2(longWave,shortWave)-.5)*vec2(.085,.052)*seaDetail;
   }
   vec3 seaDeep=mix(vec3(.034,.084,.116),vec3(.057,.123,.144),seaTint);
 `;
 const waterMat = new THREE.MeshStandardMaterial({
  vertexColors: false, roughness: .43, metalness: .03, side: THREE.DoubleSide
 });
 waterMat.customProgramCacheKey = () => 'kinmen-calm-1';
 waterMat.onBeforeCompile = shader => {
  shader.uniforms.time = uniforms.time;
  shader.uniforms.horizonCol = skyMat.uniforms.horizonCol;
  shader.vertexShader = 'varying vec3 vWPos;\n' + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos=(modelMatrix*vec4(transformed,1.0)).xyz;\n');
  shader.fragmentShader = 'uniform float time;\nuniform vec3 horizonCol;\nvarying vec3 vWPos;\n' + noiseGLSL + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <color_fragment>',
   `
   float seaTick=time;
   ${calmSea}
   float shoalDist=length((seaUV-vec2(0.,50.))/vec2(270.,165.));
   float nearShore=1.-smoothstep(.38,1.18,shoalDist+.18*(seaTint-.5));
   diffuseColor.rgb=mix(seaDeep,vec3(.092,.173,.159),nearShore);
   `
  );
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <normal_fragment_maps>',
   `normal=normalize(mat3(viewMatrix)*vec3(-seaSlope.x,1.,-seaSlope.y));`
  );
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <fog_fragment>',
   `
   float fresnel=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.2);
   gl_FragColor.rgb=mix(gl_FragColor.rgb,horizonCol,fresnel*.38);
   #include <fog_fragment>
   `
  );
 };
 const farSeaGeo = new THREE.CircleGeometry(14800, 64);
 farSeaGeo.rotateX(-Math.PI / 2);
 const farSeaMat = waterMat.clone();
 farSeaMat.vertexColors = false;
 farSeaMat.color.set(0x154860).convertSRGBToLinear();
 farSeaMat.depthWrite = false;
 farSeaMat.depthTest = false;
 farSeaMat.customProgramCacheKey = waterMat.customProgramCacheKey;
 farSeaMat.onBeforeCompile = waterMat.onBeforeCompile;
 const farSeaMesh = new THREE.Mesh(farSeaGeo, farSeaMat);
 farSeaMesh.position.y = -1.6;
 farSeaMesh.frustumCulled = false;
 farSeaMesh.renderOrder = -1;
 scene.add(farSeaMesh);

 // Suppress relief when a pixel covers most of a noise cell, especially at grazing angles.
 const groundGLSL=noiseGLSL+`
 float groundDetail(vec2 p){
  vec2 pixel=fwidth(p);
  return 1.-smoothstep(.18,.82,max(pixel.x,pixel.y));
 }
 float groundGrain(vec2 p){
  return (kNoise(p)-.5)*groundDetail(p);
 }
 vec3 groundNormal(vec3 n,vec2 p,float strength){
  float center=kNoise(p);
  vec2 slope=center-vec2(kNoise(p+vec2(.75,0.)),kNoise(p+vec2(0.,.75)));
  vec3 bump=vec3(slope.x,0.,slope.y)*strength*groundDetail(p);
  return normalize(n+(viewMatrix*vec4(bump,0.)).xyz);
 }
`;
 // Shared rubber pattern for asphalt and the painted centreline.
 const rubberGLSL=`
 float deposits(vec2 p){
  float x=p.x,d=p.y-(544.3-.0062*x);
  float a=smoothstep(322.,488.,x)*(1.-smoothstep(553.,823.,x));
  float b=smoothstep(1108.,1360.,x)*(1.-smoothstep(1435.,1595.,x));
  float zone=a+.52*b;
  float line=kNoise(vec2(x*.012,d*3.8))*.55+kNoise(vec2(x*.052,d*1.75))*.45;
  float grit=kNoise(vec2(x*.58,d*4.8));
  float band=abs(d+.34*sin(x*.028));
  float spread=zone*(1.-smoothstep(3.4,11.2,band))*(.77+.23*smoothstep(.1,1.8,band));
  float marks=smoothstep(.76,1.03,spread*.79+line*.74+grit*.26);
  return clamp(.31*spread+.64*marks*smoothstep(.015,.31,spread),0.,.94);
 }
`;
 const runwayMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1.0, metalness: 0.0, side: THREE.DoubleSide });
 runwayMat.customProgramCacheKey = () => 'kinmen-runway-v6';
 runwayMat.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec3 vRPos;\n' + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRPos=(modelMatrix*vec4(transformed,1.0)).xyz;\n');
  shader.fragmentShader = 'varying vec3 vRPos;\n' + groundGLSL + rubberGLSL + '\n' + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <map_fragment>',
   `#include <map_fragment>
   // Coordinates follow the painted centreline in the airport reference frame.
   float u=vRPos.x/${siteScale.toFixed(6)}+836.;
   float d=vRPos.z/${siteScale.toFixed(6)}+470.5-(544.3-.0062*u);
   float rubber=deposits(vRPos.xz/${siteScale.toFixed(6)}+vec2(836.,470.5));
   float age=kNoise(vRPos.xz*.32)*.22+kNoise(vRPos.xz*2.3)*.12;
   float edge=smoothstep(10.,14.,abs(d));
   float base=1.04+age+.05*groundGrain(vRPos.xz*24.)-.18*edge;
   diffuseColor.rgb*=vec3(1.02,1.01,.99)*base*(1.-rubber*.88);
   `
  );
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <normal_fragment_maps>',
   `#include <normal_fragment_maps>
   normal=groundNormal(normal,vRPos.xz*32.,.085);
   `
  );
 };

 // Clean airfield grass & foliage micro-detail (mat 0).
 const grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1.0, metalness: 0.0, side: THREE.DoubleSide });
 grassMat.customProgramCacheKey = () => 'kinmen-grass-v3';
 grassMat.onBeforeCompile = (shader,fieldOnly=false) => {
  shader.vertexShader = 'varying vec3 vGPos;\n' + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGPos=(modelMatrix*vec4(transformed,1.0)).xyz;\n');
  shader.fragmentShader = 'varying vec3 vGPos;\n' + groundGLSL + shader.fragmentShader;
  if(fieldOnly===true)return;
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <map_fragment>',
   `#include <map_fragment>
   float gn1=groundGrain(vGPos.xz*9.);
   float gn2=groundGrain(vGPos.xz*34.);
   diffuseColor.rgb*=1.+gn1*.045+gn2*.03;
   `
  );
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <normal_fragment_maps>',
   `#include <normal_fragment_maps>
   normal=groundNormal(normal,vGPos.xz*24.,.065);
   `
  );
 };

 // Clean airport concrete apron & taxiway with subtle slab joints & fine grain (mat 1).
 const concreteMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1.0, metalness: 0.0, side: THREE.DoubleSide });
 concreteMat.extensions = { derivatives: true };
 concreteMat.customProgramCacheKey = () => 'kinmen-concrete-v3';
 concreteMat.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec3 vCPos;\nvarying vec3 vCNrm;\n' + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCPos=(modelMatrix*vec4(transformed,1.0)).xyz;\nvCNrm=normalize(mat3(modelMatrix)*objectNormal);\n');
  shader.fragmentShader = 'varying vec3 vCPos;\nvarying vec3 vCNrm;\n' + groundGLSL + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <map_fragment>',
   `#include <map_fragment>
   vec2 slab=vCPos.xz/2.4;
   vec2 grid=abs(fract(slab-.5)-.5)/max(fwidth(slab),vec2(.001));
   float joint=1.-min(min(grid.x,grid.y),1.);
   float slabTint=kHash(floor(slab))-.5;
   float grit=groundGrain(vCPos.xz*34.);
   float isFlat=step(.85,abs(vCNrm.y));
   diffuseColor.rgb*=1.+slabTint*.03*isFlat+grit*.025-joint*.08*isFlat;
   `
  );
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <normal_fragment_maps>',
   `#include <normal_fragment_maps>
   normal=groundNormal(normal,vCPos.xz*28.,.05);
   `
  );
 };

 // Separate ground and paint shaders keep wear off vehicles and apron graphics.
 function fieldMaterial(key,fragment,helpers=''){
  const mat=grassMat.clone();
  mat.customProgramCacheKey=()=>key;
  mat.onBeforeCompile=shader=>{
   grassMat.onBeforeCompile(shader,key==='rcbs-meadow-4');
   if(helpers===vergeGLSL){
    shader.uniforms.vergeMask={value:vergeMask};
    shader.uniforms.satMap=uniforms.satMap;
    shader.uniforms.hasSat=uniforms.hasSat;
    shader.uniforms.satNear=uniforms.satNear;
    shader.uniforms.hasNear=uniforms.hasNear;
    shader.uniforms.turfMap={value:turfTextures.map};
    shader.uniforms.turfNormal={value:turfTextures.normal};
   }
   shader.fragmentShader=shader.fragmentShader.replace(groundGLSL,groundGLSL+helpers+'\n');
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n'+fragment);
  };
  return mat;
 }
 // Blur the union of paved surfaces once, leaving internal joints clean.
 let vergeMask;
 function buildVergeMask(groups){
  const sheet=document.createElement('canvas');
  sheet.width=2048;sheet.height=512;
  const c=sheet.getContext('2d');
  c.fillStyle=c.strokeStyle='#fff';c.lineWidth=1;
  for(const group of groups)for(const face of group.mesh||[]){
   if(face.material!==13)continue;
   c.beginPath();
   for(const [x,,z] of face.vertices)c.lineTo(x/siteScale+836,z/siteScale+310.5);
   c.closePath();c.fill();c.stroke();
  }
  const soft=sheet.cloneNode();
  const ctx=soft.getContext('2d');
  ctx.filter='blur(2px)';ctx.drawImage(sheet,0,0);
  sheet.width=0;sheet.height=0;
  const mask=new THREE.CanvasTexture(soft);
  mask.flipY=false;
  return mask;
 }
 const vergeGLSL=`
 uniform sampler2D vergeMask,satMap,satNear,turfMap,turfNormal;
 uniform float hasSat,hasNear;
 float pavingCoverage(vec2 pos){
  return texture2D(vergeMask,(pos-vec2(0.,160.))/vec2(2048.,512.)).a;
 }
 vec3 vergeTint(vec2 pos){
  float mixDry=.35*kNoise(pos*.22)+.65*kNoise(pos*1.63);
  vec3 turfTex=texture2D(turfMap,pos*.09).rgb;
  return mix(vec3(.095,.122,.048),vec3(.34,.28,.165),mixDry)*(.82+.36*turfTex);
 }
 `;
 // Tileable 512x512 procedural turf albedo + tangent-space normal map for close-up detail.
 function makeTurfTextures(){
  const size=512;
  const alb=document.createElement('canvas');
  alb.width=alb.height=size;
  const g=alb.getContext('2d');
  g.fillStyle='#7e8c68';
  g.fillRect(0,0,size,size);
  const hgt=new Float32Array(size*size);
  let s=135791;
  const rnd=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
  // Soft organic soil/moss blotches wrapped across edges for seamless tiling.
  for(let i=0;i<240;i++){
   const x=rnd()*size,y=rnd()*size,r=14+rnd()*26;
   const l=42+Math.floor(rnd()*22),sat=16+Math.floor(rnd()*16),hue=74+Math.floor(rnd()*26);
   g.fillStyle=`hsla(${hue},${sat}%,${l}%,0.18)`;
   for(const ox of [-size,0,size])for(const oy of [-size,0,size]){
    if(x+ox+r<0||x+ox-r>size||y+oy+r<0||y+oy-r>size)continue;
    g.beginPath();g.arc(x+ox,y+oy,r,0,Math.PI*2);g.fill();
   }
  }
  // Multi-directional fine grass blades & thatch strokes.
  for(let i=0;i<4200;i++){
   const x=rnd()*size,y=rnd()*size,len=5+rnd()*10,ang=rnd()*Math.PI*2;
   const dx=Math.cos(ang)*len,dy=Math.sin(ang)*len;
   const hue=70+Math.floor(rnd()*34),sat=22+Math.floor(rnd()*26),lit=36+Math.floor(rnd()*34);
   g.strokeStyle=`hsla(${hue},${sat}%,${lit}%,0.55)`;
   g.lineWidth=1+rnd()*1.3;
   for(const ox of [-size,0,size])for(const oy of [-size,0,size]){
    const px=x+ox,py=y+oy;
    if(px+16<0||px-16>size||py+16<0||py-16>size)continue;
    g.beginPath();g.moveTo(px,py);g.lineTo(px+dx,py+dy);g.stroke();
   }
   // Stamp blade elevation into heightfield for matching normal map.
   const steps=6;
   for(let k=0;k<=steps;k++){
    const ix=((Math.round(x+dx*k/steps)%size)+size)%size;
    const iy=((Math.round(y+dy*k/steps)%size)+size)%size;
    hgt[iy*size+ix]=Math.min(1,hgt[iy*size+ix]+.28*(k/steps));
   }
  }
  const nrmCanvas=document.createElement('canvas');
  nrmCanvas.width=nrmCanvas.height=size;
  const ng=nrmCanvas.getContext('2d');
  const img=ng.createImageData(size,size),d=img.data;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const xm=(x-1+size)%size,xp=(x+1)%size,ym=(y-1+size)%size,yp=(y+1)%size;
   const gx=(hgt[y*size+xp]-hgt[y*size+xm])*1.65;
   const gy=(hgt[yp*size+x]-hgt[ym*size+x])*1.65;
   const inv=1/Math.hypot(gx,gy,1);
   const idx=4*(y*size+x);
   d[idx]=Math.round((-gx*inv*.5+.5)*255);
   d[idx+1]=Math.round((-gy*inv*.5+.5)*255);
   d[idx+2]=Math.round((inv*.5+.5)*255);
   d[idx+3]=255;
  }
  ng.putImageData(img,0,0);
  const map=new THREE.CanvasTexture(alb);
  const normal=new THREE.CanvasTexture(nrmCanvas);
  for(const t of [map,normal]){
   t.wrapS=t.wrapT=THREE.RepeatWrapping;
   t.anisotropy=4;
   t.needsUpdate=true;
  }
  return {map,normal};
 }
 const turfTextures=makeTurfTextures();
 const meadow=fieldMaterial('rcbs-meadow-4',`
  vec2 p=vGPos.xz/${siteScale.toFixed(6)}+vec2(836.,470.5);
  vec2 q=mat2(.83,.56,-.56,.83)*p;
  float broad=kNoise(q*.031+2.8*kNoise(p*.019));
  vec2 tuft=mat2(.57,.82,-.82,.57)*p;
  // Filter subpixel blades before evaluating the close-up noise.
  vec2 pixelSpan=fwidth(p);
  float fieldPixel=sqrt(pixelSpan.x*pixelSpan.y);
  float bladeFade=1.-smoothstep(.055,.36,fieldPixel);
  float patchFade=1.-smoothstep(.4,2.4,fieldPixel);
  float mottling=kNoise(q*.32)-.5;
  vec2 blades=vec2(0.);
  if(bladeFade>0.){
    blades=(vec2(kNoise(tuft*vec2(.86,1.85)+broad),kNoise(q*vec2(3.1,1.1)))-.5)*bladeFade;
  }
  float fleck=.5+.48*mottling*patchFade+dot(blades,vec2(.31,.21));
  float dry=broad*.45+kNoise(p*.103)*.34+fleck*.21;
  // Sample tileable turf texture at both mid-range and close-up scales so grass stays crisp from approach & apron.
  vec3 turfTexMid=texture2D(turfMap,(mat2(.8,.6,-.6,.8)*vGPos.xz)*.085).rgb;
  vec3 turfTexClose=texture2D(turfMap,vGPos.xz*.34).rgb;
  vec3 turfDetail=mix(turfTexMid,turfTexClose,.48*bladeFade+.22);
  vec3 sod=mix(vec3(.052,.086,.034),vec3(.125,.156,.062),smoothstep(.16,.56,dry));
  sod=mix(sod,vec3(.235,.210,.098),smoothstep(.50,.82,dry));
  sod*=mix(vec3(1.),.68+.68*turfDetail,max(patchFade,.45));
  float banks=exp(-pow(abs(p.y-492.)/14.,2.))*exp(-pow(abs(p.x-460.)/150.,2.))
             +exp(-pow(abs(p.y-594.)/16.,2.))*exp(-pow(abs(p.x-735.)/95.,2.));
  float west=1.-smoothstep(70.,280.,p.x);
  float bare=smoothstep(.66,.85,dry+.18*banks+.11*west+.11*(fleck-.5));
  sod=mix(sod,vec3(.275,.210,.122),bare*.62);
  float edge=smoothstep(358.,445.,p.y+26.*(broad-.5));
  sod=mix(sod*vec3(.79,.94,.74),sod,edge);
  float dune=smoothstep(646.,676.,p.y+(broad-.5)*24.+(fleck-.5)*10.);
  float beachMask=dune;
  // Shallow grass-lined drains. Break at each paved crossing.
  float crossDist=min(min(abs(p.x-780.),abs(p.x-1027.)),min(abs(p.x-1409.),abs(p.x-1628.)));
  float along=p.y+.0062*p.x;
  float northDrain=(1.-smoothstep(.2,2.2,abs(along-492.)))*smoothstep(20.,28.,crossDist)*smoothstep(180.,200.,p.x);
  float southDrain=(1.-smoothstep(.3,2.5,abs(along-600.)))*smoothstep(62.,90.,p.x);
  float moisture=max(northDrain,southDrain)*(1.-smoothstep(1560.,1580.,p.x));
  sod*=1.-moisture*(.04+.14*fleck);
  // Subtle irregular grass growth undulation instead of regular mowing stripes.
  float undul=(kNoise(q*.14+broad*2.1)-.5)*.045;
  float maintained=(1.-smoothstep(24.,55.,abs(along-544.3)))*(1.-bare);
  sod*=1.+undul*maintained*patchFade+.53*(fleck-.5)+.18*(blades.x-blades.y);
  sod=mix(sod,vec3(.057,.105,.042),moisture*.44);
  float pv=pavingCoverage(p);
  float margin=smoothstep(.015,.44,pv+.18*(fleck-.5));
  sod=mix(sod,vergeTint(p),margin);
  vec3 fieldCol=mix(sod,mix(vec3(.40,.318,.213),vec3(.59,.50,.365),broad)*(.94+.12*fleck),dune*${globalThis.RCBSCoast?'0.':'1.'});
  // Seamless noise-feathered blend into the surrounding HD satellite imagery near the airfield perimeter.
  vec2 axis=(p-vec2(963.,538.3))/993.;
  vec2 nm=mat2(.89384,.44838,.44838,-.89384)*axis;
  vec2 uvMap=(vec2(nm.x,-nm.y)+vec2(12.2,6.4))/vec2(20.4,9.8);
  vec2 uvNear=(vec2(nm.x,-nm.y)+vec2(2.6,2.6))/vec2(5.2,4.8);
  vec3 satColEdge=fieldCol;
  float satAvail=max(max(0.,hasNear),max(0.,hasSat));
  float keepField=1.;
  if(satAvail>.001){
   vec3 rawS=hasNear>.5?texture2D(satNear,clamp(uvNear,.001,.999)).rgb:texture2D(satMap,clamp(uvMap,.001,.999)).rgb;
   vec3 albS=sRGBToLinear(vec4(rawS,1.)).rgb;
   float lumS=dot(albS,vec3(.2126,.7152,.0722));
   vec3 satCol=clamp(mix(vec3(lumS),albS,1.10),vec3(.008),vec3(.68))*(.92+.16*broad);
   satColEdge=satCol;
   float nEdge=(broad-.5)*140.+(kNoise(p*.065)-.5)*65.;
   float keepW=smoothstep(-215.,125.,p.x+nEdge);
   float keepE=1.-smoothstep(1590.,1895.,p.x+nEdge);
   float keepN=smoothstep(45.,315.,p.y+nEdge);
   keepField=clamp(max(keepW*keepE*keepN,max(pv*1.4,dune)),0.,1.);
   // Harmonize infield turf progressively toward surrounding satellite tones.
   float satBlend=mix(.48,.24,smoothstep(.12,.80,keepField))*(1.-pv)*(1.-dune);
   vec3 harmonized=mix(fieldCol,satCol,satBlend);
   diffuseColor.rgb=mix(satCol,harmonized,keepField);
  }else{
   diffuseColor.rgb=fieldCol;
  }
 `,vergeGLSL);
 meadow.onBeforeCompile=(() => {
  const prev=meadow.onBeforeCompile;
  return s=>{
   prev.call(meadow,s);
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    if(bladeFade>.001&&keepField>.001){
     vec2 tN=texture2D(turfNormal,vGPos.xz*.38).xy*2.-1.;
     normal=normalize(normal+mat3(viewMatrix)*vec3(tN.x,0.,tN.y)*.28*bladeFade*keepField*(1.-pv)*(1.-dune));
    }
   `);
  };
 })();
 const wornPaint=fieldMaterial('rcbs-worn-1',`
  float pigment=kNoise(vGPos.xz*3.5)*.54+kNoise(vGPos.xz*17.)*.46;
  diffuseColor.rgb=mix(vec3(.083,.093,.098),diffuseColor.rgb,.28+.59*smoothstep(.22,.69,pigment));
 `);
 const stripe=fieldMaterial('rcbs-stripe-1',`
  vec2 p=vGPos.xz/${siteScale.toFixed(6)}+vec2(836.,470.5);
  diffuseColor.rgb*=1.-.84*deposits(p)-.11*kNoise(p*2.);
 `,rubberGLSL);
 const pavement=fieldMaterial('rcbs-pavement-2',`
  vec2 p=vGPos.xz/${siteScale.toFixed(6)}+vec2(836.,470.5);
  // Fade subpixel joints and vary the weathering continuously across slabs.
  vec2 cell=(p-vec2(1422.,372.))/vec2(7.5,5.7);
  vec2 footprint=max(fwidth(cell),vec2(.001));
  vec2 seam=abs(fract(cell+.5)-.5)/footprint;
  float detail=1.-smoothstep(.009,.033,max(footprint.x,footprint.y));
  float joint=detail*(1.-smoothstep(.05,1.05,min(seam.x,seam.y)));
  float tone=kHash(floor(cell))-.5;
  vec2 q=mat2(.8,.6,-.6,.8)*p;
  float repair=smoothstep(.82,.95,kNoise(floor(cell)*.39));
  float dirt=.15*(kNoise(q*.034)-.5)+.086*(kNoise(q*.115)-.5)+.06*(kNoise(p*.46)-.5);
  float lane=abs(p.y-(450.2-p.x*.0058));
  float scuff=exp(-.24*pow(abs(lane-1.4),2.))*smoothstep(762.,795.,p.x)*(1.-smoothstep(1590.,1628.,p.x));
  float stand=clamp(floor((p.x-1452.38)/21.447+.5),0.,5.);
  float dx=abs(p.x-1452.38-21.447*stand);
  float dz=p.y-max(391.9,398.5-stand*1.64)+1.3*(kNoise(p*.15)-.5);
  float wheel=exp(-.62*pow(abs(dx-1.45),2.))*smoothstep(-2.,2.,dz)*(1.-smoothstep(3.,24.,dz));
  float stain=exp(-.08*dx*dx-.032*dz*dz);
  float grain=kNoise(vec2(p.x*3.8,p.y*.18));
  diffuseColor.rgb*=.973+.045*tone+dirt-.096*joint-.08*repair-.12*scuff-wheel*(.09+.26*grain)-.15*stain;
  diffuseColor.rgb*=mix(vec3(1.),vec3(.97,.99,1.02),repair);
  float ragged=.24*groundGrain(q*.66)+.21*groundGrain(q*2.7)+.13*groundGrain(q*5.);
  float encroach=1.-smoothstep(.50,.81,pavingCoverage(p)+ragged);
  diffuseColor.rgb=mix(diffuseColor.rgb,vergeTint(p),encroach);
 `,vergeGLSL);
 // Opaque, world-anchored wear keeps the paint at the original depth.
 const apronInk=fieldMaterial('rcbs-apron-ink-1',`
  vec2 p=vGPos.xz/${siteScale.toFixed(6)}+vec2(836.,470.5);
  float fade=kNoise(p*.31);
  float chip=kNoise(p*3.9)*.62+kNoise(p*11.)*.38;
  float abrasion=smoothstep(.50,.78,.7*chip+.3*fade);
  float wearPatch=smoothstep(.34,.74,kNoise(p*.55)*.58+kNoise(p*2.15)*.42);
  vec3 ink=diffuseColor.rgb;
  bool hatch=ink.r>ink.g*2.;
  bool darkBorder=ink.r<.08;
  float loss=(darkBorder?.14:(hatch?.22:.16))+.20*fade+.46*abrasion+(darkBorder?.24*wearPatch:0.);
  vec3 substrate=vec3(.313,.323,.272)*(.88+.16*kNoise(p*.12));
  diffuseColor.rgb=mix(ink,substrate,min(loss,darkBorder?.62:.48));
 `);
 const bias=(mat,f,u=f)=>{mat.polygonOffset=true;mat.polygonOffsetFactor=f;mat.polygonOffsetUnits=u;return mat;};
 const materials = {
  14: bias(apronInk,-4),
  12: bias(stripe,-4),
  13: bias(pavement,-1),
  10: bias(meadow,2),
  11: bias(wornPaint,-4),
  0: bias(grassMat,2),
  1: bias(concreteMat,-1),
  2: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.65, side: THREE.DoubleSide }),
  3: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25, side: THREE.DoubleSide }),
  4: bias(waterMat,4),
  5: bias(runwayMat,-2),
  6: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  7: terrainMat,
  9: new THREE.MeshStandardMaterial({ vertexColors:true, roughness:1, metalness:0, side:THREE.DoubleSide }),
  8: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 })
 };
 diagnostics?.record('vegetation-install');
 const updateUltra = ultra?.install(skyMat, materials, scene, sunLight, hemiLight, surface.id);
 diagnostics?.record('vegetation-install','end');
 const updateCoast = surface.id==='lit-scene' ? globalThis.RCBSCoast?.install({
   skyMat,terrainMat,waterMat,farSeaMat,materials,scene,uniforms,noiseGLSL,calmSea
 }) : undefined;
 terrainMat.polygonOffset = true;
 terrainMat.polygonOffsetFactor = 2;
 terrainMat.polygonOffsetUnits = 2;
 const aircraftFX=diagnostics?.disabled('effects')?undefined:updateCoast&&globalThis.RCBSAircraft?.install(scene,skyMat);
 const viewerFX=surface.id==='scene'&&globalThis.ATC_FLEET_VIEWER ? globalThis.RCBSAircraft?.install(scene,skyMat,true) : undefined;
 let viewerPost;
 function renderViewer(camera,time){
  if(!viewerFX.hasHeat()||!(renderer.capabilities.isWebGL2||renderer.extensions.has('WEBGL_depth_texture'))){
   renderer.render(scene,camera);
   return;
  }
  if(!viewerPost){
   const target=new THREE.WebGLRenderTarget(1,1);
   target.texture.encoding=THREE.sRGBEncoding;
   target.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
   const uniforms={picture:{value:target.texture},depthMap:{value:target.depthTexture},
    invLens:{value:camera.projectionMatrixInverse},texel:{value:new THREE.Vector2()},seconds:{value:0}};
   const screen=new THREE.Scene(),screenCamera=new THREE.Camera();
   const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:'varying vec2 uvScreen;void main(){uvScreen=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:viewerFX.heat(`
     varying vec2 uvScreen;
     uniform sampler2D picture,depthMap;
     uniform vec2 texel;
     uniform float seconds;
     uniform mat4 invLens;
     vec3 pointAt(vec2 uv){
      return (invLens*vec4(uv*2.-1.,texture2D(depthMap,uv).r*2.-1.,1.)).xyz;
     }
     void main(){
      vec2 uv=uvScreen;
      vec4 model=texture2D(picture,uv);
      // Give refraction a visible reference in the otherwise flat viewer.
      vec2 tiles=uv/texel/24.;
      vec2 edge=abs(fract(tiles+.5)-.5);
      float grid=1.-smoothstep(.008,.046,min(edge.x,edge.y));
      vec3 chart=vec3(.055,.09,.11)+grid*vec3(.077,.095,.106);
      gl_FragColor=vec4(mix(chart,model.rgb,model.a),1.);
     }
    `,uniforms)
   }));
   quad.frustumCulled=false;
   screen.add(quad);
   viewerPost={target,uniforms,screen,screenCamera};
  }
  const {target,uniforms,screen,screenCamera}=viewerPost;
  target.setSize(surface.width,surface.height);
  uniforms.texel.value.set(1/surface.width,1/surface.height);
  uniforms.seconds.value=time;
  renderer.setRenderTarget(target);
  try{renderer.render(scene,camera);}
  finally{renderer.setRenderTarget(null);}
  renderer.render(screen,screenCamera);
 }
 const weatherFX=diagnostics?.disabled('effects')?undefined:updateCoast&&globalThis.RCBSWeather?.install(renderer,scene,skyMat,materials,aircraftFX);
 const lamps=surface.id==="lit-scene"?fieldLights.slice():[];
 if(lamps.length){
  const {x,z,h}=KINMEN_MAIN_TOWER,{metresToMap:k,facade}=KINMEN_TERMINAL_LAYOUT;
  let tarObs=[820,362,4.05];
  if(tarRadar?.userData?.mastTop){
   const mw=new THREE.Vector3(...tarRadar.userData.mastTop).applyMatrix4(tarRadar.matrixWorld);
   tarObs=[mw.x/siteScale+836,mw.z/siteScale+470.5,mw.y];
  }
  for(const [lx,lz,y] of [[RCBS_LAYOUT.terminalX+x*k,facade+z*k,.055+(h+3.3)*k*siteScale],tarObs])
   lamps.push({kind:'obstacle',x:lx,z:lz,y,a:0xff3024,b:0xff3024,seq:-1});
 }
 // Dim settlement lights sit on existing village frontages, never over water.
 let villageGlow;
 function lightVillages(darkness,dpr){
  if(!lamps.length)return;
  if(!villageGlow){
   const town=siteGroups.find(g=>g.name.includes('Minnan villages'));
   if(!town)return;
   const points=[];
   for(const f of town.mesh){
    if(f.vertices.length!==4)continue;
    if(f.color==='#d6d3c9'||f.color==='#c2c6c0'){
     // Stable lit windows on the existing Jincheng and Jinhu facades.
     const [a,b,top]=f.vertices,dx=b[0]-a[0],dz=b[2]-a[2];
     const len=Math.hypot(dx,dz);
     if(!len)continue;
     const seed=Math.abs(Math.floor(a[0]*31+a[2]*17));
     if(seed%4===0)continue;
     for(const t of seed%3?[.45]:[.22,.78]){
      points.push(a[0]+t*dx+.06*dz/len,a[1]+(.45+.09*(seed%5))*(top[1]-a[1]),a[2]+t*dz-.06*dx/len);
     }
     continue;
    }
    if(f.color!=='#c3b49e')continue;
    const [a,b]=f.vertices;
    if(b[0]<=a[0]||Math.abs(b[2]-a[2])>.01)continue;
    points.push((a[0]+b[0])/2,a[1]+.79,a[2]-.09);
   }
   const geo=new THREE.BufferGeometry();
   geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
   villageGlow=new THREE.Points(geo,new THREE.PointsMaterial({color:0xffcf92,transparent:true,depthWrite:false,sizeAttenuation:false,toneMapped:false}));
   scene.add(villageGlow);
  }
  villageGlow.visible=darkness>.01;
  villageGlow.material.opacity=.53*darkness;
  villageGlow.material.size=1.3;
 }
 const apronLights=(lamps.length?apronMasts:[]).map(([x,z])=>{
  const pl=new THREE.SpotLight(0xfff6ec,0,24,Math.PI*.18,1,1.8);
  const target=new THREE.Object3D();
  // Aim boundary masts into pavement, away from the grass outside each apron.
  const inward=x===1066?18:x===1236?-18:x===1268?22:x===1386?-18:x===1420?20:-20;
  target.position.set(siteX(x+inward),.09,siteZ(z+18));
  scene.add(target);pl.target=target;
  pl.position.set(siteX(x),4.9,siteZ(z));
  scene.add(pl);
  return pl;
 });
 // Overlapping spill from the terminal facade across the occupied stands.
 if(lamps.length)for(const x of [1452,1506,1560]){
  const fill=new THREE.PointLight(0xdceafa,0,17,1.55);
  fill.position.set(siteX(x),4.8,siteZ(394-(x-1452)*.046));
  scene.add(fill);apronLights.push(fill);
 }
 // Fixed pool of 4 tail-logo spotlights (nearest 2 aircraft x 2 sides) so aircraft spawns/departures never change NUM_SPOT_LIGHTS and trigger shader recompilation.
 const tailLightPool=Array.from({length:4},()=>{
  const light=new THREE.SpotLight(0xfff2df,0,5,.75,.88,1.6);
  const target=new THREE.Object3D();
  light.castShadow=false;
  scene.add(target);
  light.target=target;
  scene.add(light);
  return {light,target};
 });
 const tailLightPos=new THREE.Vector3(),tailLightAim=new THREE.Vector3(),camWorldPos=new THREE.Vector3();
 // One depth-tested draw call for all optical cores and their soft halos.
 const optics=new THREE.BufferGeometry();
 optics.setAttribute('position',new THREE.Float32BufferAttribute(lamps.flatMap(l=>[siteX(l.x),l.y,siteZ(l.z)]),3));
 const flux=new THREE.BufferAttribute(new Float32Array(lamps.length*4),4);
 optics.setAttribute('flux',flux);
 const bulbs=new THREE.Points(optics,new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending,
  vertexShader:`attribute vec4 flux;varying vec3 radiance;
   void main(){
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    gl_PointSize=flux.w; radiance=flux.rgb;
   }`,
  fragmentShader:`varying vec3 radiance;
   void main(){
    vec2 uv=gl_PointCoord-.5;
    float r=dot(uv,uv);
    gl_FragColor=vec4(radiance*(1.85*exp(-95.*r)+.34*exp(-16.*r)),1.);
   }`
 }));
 bulbs.frustumCulled=false;bulbs.renderOrder=4;
 scene.add(bulbs);
 function updateOptics(time,strength,cam,dpr){
  bulbs.visible=lamps.length>0&&strength>.005;
  if(!bulbs.visible)return;
  const eye=threeCam.matrixWorld.elements;
  lamps.forEach((l,i)=>{
   const dx=siteX(l.x)-eye[12],dz=siteZ(l.z)-eye[14];
   const dist=Math.hypot(dx,dz,eye[13]-l.y);
   const forward=cam.plan?Math.cos(cam.yaw)>=0:dx>=0;
   let rgb=l.kind==='taxi'?0x0436ff:(forward?l.a:l.b);
   if(l.kind==='papi'&&forward){
    const angle=Math.atan2(eye[13]-l.y,Math.hypot(dx,dz))*180/Math.PI;
    if(angle<[3.5,3.167,2.833,2.5][l.seq])rgb=0xff2920;
   }
   const flash=l.kind==='flash';
   const nearBoost=1+.75*Math.max(0,1-dist/90);
   const obsFade=l.kind==='obstacle'?Math.exp(-dist*.0018)*.65:1;
   const taxiFade=l.kind==='taxi'?.32*Math.exp(-dist*.0014):1;
   const farFade=cam.plan?1:(l.kind==='mast'||l.kind==='guard'?1/(1+Math.pow(dist/360,1.8)):1/(1+Math.pow(dist/520,1.55)));
   const cosRwy=Math.abs(dx)/(Math.hypot(dx,dz)||1);
   const dirFade=!cam.plan&&(l.kind==='approach'||flash||l.kind==='papi')?(.28+.72*cosRwy*cosRwy):1;
   const intensity=strength*fieldLightGain(l,time)*taxiFade*nearBoost*obsFade*farFade*dirFade;
   const size=cam.plan?Math.min(11,5+Math.sqrt(cam.zoom||1)*2):Math.min(26,1.35+260/(dist+12));
   const farScale=cam.plan?0:Math.min(1,dist/600);
   const kindScale=l.kind==='mast'?2.4-1.25*farScale:l.kind==='taxi'?1.35-.35*farScale:flash?2.2-.95*farScale:l.kind==='guard'?1.65-.65*farScale:l.kind==='obstacle'?.75:1;
   flux.setXYZW(i,(rgb>>16)*intensity/255,((rgb>>8)&255)*intensity/255,(rgb&255)*intensity/255,dpr*size*kindScale);
  });
  flux.needsUpdate=true;
 }
 const clayMat = new THREE.MeshStandardMaterial({ color: 0xb8bcb9, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide });
 const liveryMats = new Map();
 const b738NightMaterials=[];
 function getAircraftLiveryMat(texKey) {
  if (liveryMats.has(texKey)) return liveryMats.get(texKey);
  const [livery, acType = 'b738',tailSide] = texKey.split('|');
  const cv = document.createElement('canvas');
  const defW = Math.min(2048, texMaxW), defH = defW / 2;
  cv.width = defW; cv.height = defH;
  const g = cv.getContext('2d');
  if (defW !== 2048) g.scale(defW / 2048, defH / 1024);
  const artwork={"uni":{"h":208,"runs":[[80,6,2,2,"#ffffff"],[80,8,2,2,"#ffffff"],[80,10,2,2,"#ffffff"],[78,12,4,2,"#ffffff"],[78,14,4,2,"#ffffff"],[78,16,4,2,"#ffffff"],[78,18,6,2,"#ffffff"],[78,20,6,2,"#ffffff"],[78,22,6,2,"#ffffff"],[76,24,8,2,"#ffffff"],[76,26,8,2,"#ffffff"],[76,28,10,2,"#ffffff"],[76,30,10,2,"#ffffff"],[76,32,10,2,"#ffffff"],[76,34,10,2,"#ffffff"],[74,36,12,2,"#ffffff"],[74,38,12,2,"#ffffff"],[74,40,14,2,"#ffffff"],[74,42,14,2,"#ffffff"],[74,44,14,2,"#ffffff"],[72,46,16,2,"#ffffff"],[72,48,16,2,"#ffffff"],[72,50,18,2,"#ffffff"],[72,52,18,2,"#ffffff"],[72,54,18,2,"#ffffff"],[36,56,2,2,"#ffffff"],[72,56,18,2,"#ffffff"],[38,58,4,2,"#ffffff"],[70,58,20,2,"#ffffff"],[120,58,4,2,"#ffffff"],[38,60,8,2,"#ffffff"],[70,60,20,2,"#ffffff"],[116,60,6,2,"#ffffff"],[40,62,10,2,"#ffffff"],[70,62,22,2,"#ffffff"],[110,62,12,2,"#ffffff"],[40,64,14,2,"#ffffff"],[70,64,22,2,"#ffffff"],[106,64,14,2,"#ffffff"],[42,66,18,2,"#ffffff"],[70,66,22,2,"#ffffff"],[102,66,18,2,"#ffffff"],[42,68,22,2,"#ffffff"],[68,68,24,2,"#ffffff"],[98,68,20,2,"#ffffff"],[44,70,74,2,"#ffffff"],[44,72,74,2,"#ffffff"],[44,74,72,2,"#ffffff"],[46,76,70,2,"#ffffff"],[46,78,68,2,"#ffffff"],[48,80,66,2,"#ffffff"],[48,82,64,2,"#ffffff"],[50,84,62,2,"#ffffff"],[50,86,60,2,"#ffffff"],[50,88,62,2,"#ffffff"],[42,90,78,2,"#ffffff"],[34,92,94,2,"#ffffff"],[26,94,110,2,"#ffffff"],[18,96,126,2,"#ffffff"],[10,98,142,2,"#ffffff"],[4,100,154,2,"#ffffff"],[12,102,138,2,"#ffffff"],[20,104,122,2,"#ffffff"],[28,106,106,2,"#ffffff"],[36,108,90,2,"#ffffff"],[44,110,74,2,"#ffffff"],[50,112,60,2,"#ffffff"],[50,114,60,2,"#ffffff"],[50,116,62,2,"#ffffff"],[48,118,64,2,"#ffffff"],[48,120,66,2,"#ffffff"],[46,122,68,2,"#ffffff"],[46,124,70,2,"#ffffff"],[44,126,72,2,"#ffffff"],[44,128,74,2,"#ffffff"],[42,130,24,2,"#ffffff"],[68,130,24,2,"#ffffff"],[94,130,24,2,"#ffffff"],[42,132,20,2,"#ffffff"],[68,132,24,2,"#ffffff"],[98,132,22,2,"#ffffff"],[42,134,16,2,"#ffffff"],[70,134,22,2,"#ffffff"],[104,134,16,2,"#ffffff"],[40,136,14,2,"#ffffff"],[70,136,22,2,"#ffffff"],[108,136,14,2,"#ffffff"],[40,138,10,2,"#ffffff"],[70,138,22,2,"#ffffff"],[112,138,10,2,"#ffffff"],[38,140,8,2,"#ffffff"],[70,140,20,2,"#ffffff"],[116,140,6,2,"#ffffff"],[38,142,2,2,"#ffffff"],[70,142,20,2,"#ffffff"],[120,142,4,2,"#ffffff"],[72,144,18,2,"#ffffff"],[72,146,18,2,"#ffffff"],[72,148,18,2,"#ffffff"],[72,150,16,2,"#ffffff"],[72,152,16,2,"#ffffff"],[72,154,16,2,"#ffffff"],[74,156,14,2,"#ffffff"],[74,158,14,2,"#ffffff"],[74,160,14,2,"#ffffff"],[74,162,12,2,"#ffffff"],[74,164,12,2,"#ffffff"],[76,166,10,2,"#ffffff"],[76,168,10,2,"#ffffff"],[76,170,10,2,"#ffffff"],[76,172,10,2,"#ffffff"],[76,174,8,2,"#ffffff"],[76,176,8,2,"#ffffff"],[78,178,6,2,"#ffffff"],[78,180,6,2,"#ffffff"],[78,182,6,2,"#ffffff"],[78,184,4,2,"#ffffff"],[78,186,4,2,"#ffffff"],[80,188,2,2,"#ffffff"],[80,190,2,2,"#ffffff"],[80,192,2,2,"#ffffff"],[80,194,2,2,"#ffffff"]],"w":160},"eva":{"h":267,"runs":[[142,4,14,2,"#e85a1b"],[140,6,24,2,"#e85a1b"],[140,8,30,2,"#e85a1b"],[138,10,4,2,"#e85a1b"],[150,10,26,2,"#e85a1b"],[138,12,6,2,"#e85a1b"],[148,12,6,2,"#ffffff"],[160,12,20,2,"#e85a1b"],[134,14,2,2,"#e85a1b"],[142,14,6,2,"#e85a1b"],[150,14,12,2,"#ffffff"],[166,14,20,2,"#e85a1b"],[134,16,4,2,"#e85a1b"],[140,16,2,2,"#ffffff"],[144,16,8,2,"#e85a1b"],[154,16,14,2,"#ffffff"],[172,16,18,2,"#e85a1b"],[136,18,4,2,"#e85a1b"],[142,18,4,2,"#ffffff"],[148,18,6,2,"#e85a1b"],[156,18,16,2,"#ffffff"],[178,18,16,2,"#e85a1b"],[136,20,4,2,"#e85a1b"],[144,20,4,2,"#ffffff"],[150,20,6,2,"#e85a1b"],[160,20,18,2,"#ffffff"],[182,20,14,2,"#e85a1b"],[128,22,2,2,"#e85a1b"],[132,22,4,2,"#ffffff"],[138,22,4,2,"#e85a1b"],[144,22,8,2,"#ffffff"],[154,22,6,2,"#e85a1b"],[164,22,16,2,"#ffffff"],[186,22,14,2,"#e85a1b"],[126,24,4,2,"#e85a1b"],[132,24,6,2,"#ffffff"],[140,24,2,2,"#e85a1b"],[146,24,8,2,"#ffffff"],[156,24,6,2,"#e85a1b"],[166,24,20,2,"#ffffff"],[188,24,16,2,"#e85a1b"],[126,26,4,2,"#e85a1b"],[132,26,6,2,"#ffffff"],[140,26,4,2,"#e85a1b"],[146,26,8,2,"#ffffff"],[160,26,4,2,"#e85a1b"],[168,26,18,2,"#ffffff"],[188,26,18,2,"#e85a1b"],[124,28,2,2,"#ffffff"],[126,28,4,2,"#e85a1b"],[132,28,8,2,"#ffffff"],[142,28,4,2,"#e85a1b"],[146,28,14,2,"#ffffff"],[162,28,6,2,"#e85a1b"],[168,28,16,2,"#ffffff"],[186,28,4,2,"#e85a1b"],[196,28,12,2,"#e85a1b"],[122,30,4,2,"#ffffff"],[126,30,4,2,"#e85a1b"],[132,30,10,2,"#ffffff"],[142,30,4,2,"#e85a1b"],[148,30,14,2,"#ffffff"],[164,30,6,2,"#e85a1b"],[172,30,12,2,"#ffffff"],[184,30,6,2,"#e85a1b"],[192,30,4,2,"#ffffff"],[200,30,10,2,"#e85a1b"],[120,32,6,2,"#ffffff"],[126,32,4,2,"#e85a1b"],[132,32,10,2,"#ffffff"],[144,32,4,2,"#e85a1b"],[150,32,14,2,"#ffffff"],[166,32,6,2,"#e85a1b"],[174,32,8,2,"#ffffff"],[184,32,4,2,"#e85a1b"],[190,32,8,2,"#ffffff"],[202,32,12,2,"#e85a1b"],[120,34,6,2,"#ffffff"],[126,34,4,2,"#e85a1b"],[132,34,12,2,"#ffffff"],[144,34,4,2,"#e85a1b"],[150,34,16,2,"#ffffff"],[168,34,6,2,"#e85a1b"],[176,34,4,2,"#ffffff"],[180,34,6,2,"#e85a1b"],[188,34,14,2,"#ffffff"],[204,34,12,2,"#e85a1b"],[118,36,8,2,"#ffffff"],[126,36,4,2,"#e85a1b"],[132,36,12,2,"#ffffff"],[146,36,4,2,"#e85a1b"],[150,36,18,2,"#ffffff"],[170,36,6,2,"#e85a1b"],[178,36,6,2,"#e85a1b"],[186,36,18,2,"#ffffff"],[208,36,10,2,"#e85a1b"],[116,38,10,2,"#ffffff"],[126,38,4,2,"#e85a1b"],[132,38,14,2,"#ffffff"],[146,38,4,2,"#e85a1b"],[152,38,18,2,"#ffffff"],[172,38,10,2,"#e85a1b"],[184,38,24,2,"#ffffff"],[210,38,10,2,"#e85a1b"],[114,40,12,2,"#ffffff"],[126,40,4,2,"#e85a1b"],[132,40,14,2,"#ffffff"],[148,40,4,2,"#e85a1b"],[154,40,16,2,"#ffffff"],[174,40,6,2,"#e85a1b"],[182,40,28,2,"#ffffff"],[212,40,10,2,"#e85a1b"],[114,42,12,2,"#ffffff"],[126,42,4,2,"#e85a1b"],[132,42,16,2,"#ffffff"],[150,42,2,2,"#e85a1b"],[154,42,14,2,"#ffffff"],[172,42,8,2,"#e85a1b"],[184,42,28,2,"#ffffff"],[214,42,10,2,"#e85a1b"],[112,44,12,2,"#ffffff"],[126,44,4,2,"#e85a1b"],[132,44,16,2,"#ffffff"],[150,44,4,2,"#e85a1b"],[154,44,12,2,"#ffffff"],[168,44,6,2,"#e85a1b"],[178,44,4,2,"#e85a1b"],[184,44,30,2,"#ffffff"],[216,44,10,2,"#e85a1b"],[110,46,16,2,"#ffffff"],[130,46,18,2,"#ffffff"],[150,46,6,2,"#e85a1b"],[156,46,6,2,"#ffffff"],[166,46,6,2,"#e85a1b"],[174,46,4,2,"#ffffff"],[180,46,4,2,"#e85a1b"],[186,46,30,2,"#ffffff"],[218,46,10,2,"#e85a1b"],[108,48,42,2,"#ffffff"],[152,48,4,2,"#e85a1b"],[160,48,8,2,"#e85a1b"],[170,48,10,2,"#ffffff"],[182,48,4,2,"#e85a1b"],[188,48,30,2,"#ffffff"],[220,48,8,2,"#e85a1b"],[106,50,22,2,"#ffffff"],[130,50,20,2,"#ffffff"],[152,50,12,2,"#e85a1b"],[168,50,14,2,"#ffffff"],[182,50,6,2,"#e85a1b"],[190,50,30,2,"#ffffff"],[222,50,8,2,"#e85a1b"],[106,52,2,2,"#e85a1b"],[114,52,14,2,"#ffffff"],[130,52,14,2,"#ffffff"],[150,52,10,2,"#e85a1b"],[164,52,18,2,"#ffffff"],[184,52,4,2,"#e85a1b"],[190,52,32,2,"#ffffff"],[224,52,8,2,"#e85a1b"],[104,54,10,2,"#e85a1b"],[124,54,2,2,"#ffffff"],[130,54,2,2,"#ffffff"],[142,54,16,2,"#e85a1b"],[160,54,24,2,"#ffffff"],[186,54,4,2,"#e85a1b"],[192,54,32,2,"#ffffff"],[226,54,8,2,"#e85a1b"],[108,56,16,2,"#e85a1b"],[124,56,2,2,"#ffffff"],[130,56,2,2,"#ffffff"],[134,56,16,2,"#e85a1b"],[156,56,4,2,"#e85a1b"],[162,56,24,2,"#ffffff"],[188,56,4,2,"#e85a1b"],[194,56,30,2,"#ffffff"],[226,56,10,2,"#e85a1b"],[104,58,8,2,"#ffffff"],[120,58,2,2,"#e85a1b"],[124,58,2,2,"#ffffff"],[146,58,8,2,"#ffffff"],[156,58,4,2,"#e85a1b"],[162,58,26,2,"#ffffff"],[188,58,4,2,"#e85a1b"],[196,58,30,2,"#ffffff"],[228,58,8,2,"#e85a1b"],[98,60,2,2,"#e85a1b"],[102,60,24,2,"#ffffff"],[132,60,24,2,"#ffffff"],[156,60,4,2,"#e85a1b"],[162,60,26,2,"#ffffff"],[190,60,4,2,"#e85a1b"],[196,60,32,2,"#ffffff"],[230,60,8,2,"#e85a1b"],[98,62,2,2,"#e85a1b"],[100,62,26,2,"#ffffff"],[132,62,24,2,"#ffffff"],[158,62,4,2,"#e85a1b"],[162,62,28,2,"#ffffff"],[190,62,4,2,"#e85a1b"],[196,62,32,2,"#ffffff"],[230,62,10,2,"#e85a1b"],[96,64,2,2,"#e85a1b"],[100,64,26,2,"#ffffff"],[132,64,26,2,"#ffffff"],[158,64,4,2,"#e85a1b"],[164,64,26,2,"#ffffff"],[192,64,4,2,"#e85a1b"],[198,64,30,2,"#ffffff"],[232,64,8,2,"#e85a1b"],[94,66,4,2,"#e85a1b"],[100,66,24,2,"#ffffff"],[132,66,26,2,"#ffffff"],[158,66,4,2,"#e85a1b"],[164,66,28,2,"#ffffff"],[194,66,4,2,"#e85a1b"],[198,66,34,2,"#ffffff"],[234,66,8,2,"#e85a1b"],[94,68,4,2,"#e85a1b"],[98,68,26,2,"#ffffff"],[134,68,24,2,"#ffffff"],[160,68,4,2,"#e85a1b"],[164,68,28,2,"#ffffff"],[194,68,4,2,"#e85a1b"],[200,68,30,2,"#ffffff"],[234,68,10,2,"#e85a1b"],[90,70,2,2,"#ffffff"],[94,70,2,2,"#e85a1b"],[98,70,26,2,"#ffffff"],[134,70,26,2,"#ffffff"],[160,70,4,2,"#e85a1b"],[166,70,28,2,"#ffffff"],[196,70,4,2,"#e85a1b"],[202,70,26,2,"#ffffff"],[232,70,12,2,"#e85a1b"],[92,72,4,2,"#e85a1b"],[98,72,26,2,"#ffffff"],[134,72,26,2,"#ffffff"],[160,72,4,2,"#e85a1b"],[166,72,30,2,"#ffffff"],[196,72,4,2,"#e85a1b"],[202,72,22,2,"#ffffff"],[228,72,18,2,"#e85a1b"],[88,74,2,2,"#ffffff"],[92,74,4,2,"#e85a1b"],[96,74,4,2,"#ffffff"],[102,74,22,2,"#ffffff"],[134,74,26,2,"#ffffff"],[162,74,4,2,"#e85a1b"],[166,74,30,2,"#ffffff"],[198,74,4,2,"#e85a1b"],[202,74,18,2,"#ffffff"],[224,74,8,2,"#e85a1b"],[238,74,8,2,"#e85a1b"],[86,76,4,2,"#ffffff"],[92,76,2,2,"#e85a1b"],[96,76,26,2,"#ffffff"],[134,76,28,2,"#ffffff"],[162,76,4,2,"#e85a1b"],[166,76,32,2,"#ffffff"],[198,76,4,2,"#e85a1b"],[204,76,12,2,"#ffffff"],[220,76,8,2,"#e85a1b"],[230,76,6,2,"#ffffff"],[240,76,8,2,"#e85a1b"],[86,78,4,2,"#ffffff"],[90,78,4,2,"#e85a1b"],[96,78,26,2,"#ffffff"],[134,78,28,2,"#ffffff"],[162,78,4,2,"#e85a1b"],[168,78,30,2,"#ffffff"],[200,78,4,2,"#e85a1b"],[204,78,8,2,"#ffffff"],[216,78,8,2,"#e85a1b"],[228,78,10,2,"#ffffff"],[240,78,8,2,"#e85a1b"],[82,80,6,2,"#ffffff"],[90,80,4,2,"#e85a1b"],[96,80,26,2,"#ffffff"],[136,80,26,2,"#ffffff"],[164,80,2,2,"#e85a1b"],[168,80,30,2,"#ffffff"],[200,80,4,2,"#e85a1b"],[210,80,10,2,"#e85a1b"],[224,80,14,2,"#ffffff"],[242,80,8,2,"#e85a1b"],[82,82,6,2,"#ffffff"],[90,82,4,2,"#e85a1b"],[96,82,26,2,"#ffffff"],[136,82,26,2,"#ffffff"],[164,82,4,2,"#e85a1b"],[168,82,32,2,"#ffffff"],[200,82,14,2,"#e85a1b"],[218,82,22,2,"#ffffff"],[242,82,8,2,"#e85a1b"],[80,84,8,2,"#ffffff"],[90,84,2,2,"#e85a1b"],[96,84,26,2,"#ffffff"],[136,84,26,2,"#ffffff"],[164,84,4,2,"#e85a1b"],[170,84,24,2,"#ffffff"],[200,84,8,2,"#e85a1b"],[214,84,28,2,"#ffffff"],[244,84,8,2,"#e85a1b"],[78,86,10,2,"#ffffff"],[88,86,4,2,"#e85a1b"],[94,86,28,2,"#ffffff"],[136,86,28,2,"#ffffff"],[164,86,4,2,"#e85a1b"],[170,86,18,2,"#ffffff"],[194,86,12,2,"#e85a1b"],[208,86,34,2,"#ffffff"],[244,86,8,2,"#e85a1b"],[80,88,8,2,"#ffffff"],[88,88,4,2,"#e85a1b"],[92,88,28,2,"#ffffff"],[136,88,28,2,"#ffffff"],[166,88,2,2,"#e85a1b"],[170,88,10,2,"#ffffff"],[188,88,10,2,"#e85a1b"],[204,88,2,2,"#e85a1b"],[208,88,34,2,"#ffffff"],[244,88,8,2,"#e85a1b"],[74,90,4,2,"#e85a1b"],[86,90,2,2,"#ffffff"],[90,90,2,2,"#e85a1b"],[92,90,28,2,"#ffffff"],[136,90,28,2,"#ffffff"],[166,90,2,2,"#e85a1b"],[170,90,2,2,"#ffffff"],[180,90,12,2,"#e85a1b"],[196,90,6,2,"#ffffff"],[204,90,4,2,"#e85a1b"],[208,90,36,2,"#ffffff"],[246,90,8,2,"#e85a1b"],[74,92,12,2,"#e85a1b"],[88,92,2,2,"#ffffff"],[92,92,4,2,"#ffffff"],[98,92,22,2,"#ffffff"],[138,92,22,2,"#ffffff"],[162,92,8,2,"#ffffff"],[172,92,12,2,"#e85a1b"],[190,92,14,2,"#ffffff"],[204,92,4,2,"#e85a1b"],[210,92,34,2,"#ffffff"],[246,92,8,2,"#e85a1b"],[72,94,2,2,"#ffffff"],[82,94,4,2,"#e85a1b"],[88,94,2,2,"#ffffff"],[92,94,4,2,"#ffffff"],[116,94,4,2,"#ffffff"],[138,94,2,2,"#ffffff"],[162,94,2,2,"#ffffff"],[168,94,2,2,"#ffffff"],[170,94,6,2,"#e85a1b"],[182,94,22,2,"#ffffff"],[206,94,4,2,"#e85a1b"],[210,94,36,2,"#ffffff"],[246,94,8,2,"#e85a1b"],[70,96,12,2,"#ffffff"],[86,96,2,2,"#e85a1b"],[96,96,2,2,"#ffffff"],[102,96,14,2,"#e85a1b"],[138,96,2,2,"#ffffff"],[140,96,14,2,"#e85a1b"],[158,96,2,2,"#ffffff"],[166,96,2,2,"#ffffff"],[174,96,30,2,"#ffffff"],[206,96,4,2,"#e85a1b"],[210,96,36,2,"#ffffff"],[248,96,6,2,"#e85a1b"],[68,98,16,2,"#ffffff"],[86,98,2,2,"#e85a1b"],[100,98,4,2,"#ffffff"],[108,98,8,2,"#e85a1b"],[138,98,2,2,"#ffffff"],[140,98,6,2,"#e85a1b"],[154,98,2,2,"#ffffff"],[168,98,2,2,"#e85a1b"],[172,98,34,2,"#ffffff"],[206,98,4,2,"#e85a1b"],[212,98,34,2,"#ffffff"],[248,98,8,2,"#e85a1b"],[68,100,16,2,"#ffffff"],[86,100,4,2,"#e85a1b"],[90,100,2,2,"#ffffff"],[104,100,4,2,"#ffffff"],[116,100,2,2,"#ffffff"],[138,100,14,2,"#ffffff"],[168,100,4,2,"#e85a1b"],[172,100,34,2,"#ffffff"],[206,100,4,2,"#e85a1b"],[212,100,36,2,"#ffffff"],[248,100,8,2,"#e85a1b"],[66,102,18,2,"#ffffff"],[86,102,4,2,"#e85a1b"],[90,102,4,2,"#ffffff"],[110,102,8,2,"#ffffff"],[140,102,8,2,"#ffffff"],[164,102,2,2,"#ffffff"],[168,102,4,2,"#e85a1b"],[172,102,34,2,"#ffffff"],[208,102,4,2,"#e85a1b"],[212,102,36,2,"#ffffff"],[250,102,6,2,"#e85a1b"],[64,104,20,2,"#ffffff"],[86,104,4,2,"#e85a1b"],[90,104,4,2,"#ffffff"],[114,104,4,2,"#ffffff"],[140,104,4,2,"#ffffff"],[164,104,2,2,"#ffffff"],[168,104,4,2,"#e85a1b"],[172,104,34,2,"#ffffff"],[208,104,4,2,"#e85a1b"],[212,104,36,2,"#ffffff"],[250,104,6,2,"#e85a1b"],[64,106,20,2,"#ffffff"],[86,106,2,2,"#e85a1b"],[90,106,4,2,"#ffffff"],[162,106,6,2,"#ffffff"],[168,106,4,2,"#e85a1b"],[172,106,34,2,"#ffffff"],[208,106,4,2,"#e85a1b"],[212,106,36,2,"#ffffff"],[250,106,8,2,"#e85a1b"],[62,108,22,2,"#ffffff"],[84,108,4,2,"#e85a1b"],[90,108,6,2,"#ffffff"],[162,108,6,2,"#ffffff"],[168,108,4,2,"#e85a1b"],[174,108,34,2,"#ffffff"],[208,108,4,2,"#e85a1b"],[214,108,36,2,"#ffffff"],[250,108,8,2,"#e85a1b"],[60,110,24,2,"#ffffff"],[84,110,4,2,"#e85a1b"],[90,110,6,2,"#ffffff"],[160,110,8,2,"#ffffff"],[168,110,4,2,"#e85a1b"],[174,110,34,2,"#ffffff"],[210,110,2,2,"#e85a1b"],[214,110,36,2,"#ffffff"],[250,110,8,2,"#e85a1b"],[58,112,26,2,"#ffffff"],[84,112,4,2,"#e85a1b"],[90,112,6,2,"#ffffff"],[160,112,8,2,"#ffffff"],[168,112,4,2,"#e85a1b"],[174,112,34,2,"#ffffff"],[210,112,2,2,"#e85a1b"],[214,112,36,2,"#ffffff"],[252,112,6,2,"#e85a1b"],[56,114,26,2,"#ffffff"],[84,114,4,2,"#e85a1b"],[88,114,10,2,"#ffffff"],[158,114,10,2,"#ffffff"],[170,114,2,2,"#e85a1b"],[174,114,34,2,"#ffffff"],[210,114,4,2,"#e85a1b"],[214,114,36,2,"#ffffff"],[252,114,6,2,"#e85a1b"],[54,116,28,2,"#ffffff"],[84,116,4,2,"#e85a1b"],[88,116,12,2,"#ffffff"],[158,116,10,2,"#ffffff"],[170,116,2,2,"#e85a1b"],[174,116,34,2,"#ffffff"],[210,116,4,2,"#e85a1b"],[214,116,36,2,"#ffffff"],[252,116,8,2,"#e85a1b"],[54,118,28,2,"#ffffff"],[84,118,4,2,"#e85a1b"],[88,118,12,2,"#ffffff"],[156,118,12,2,"#ffffff"],[170,118,4,2,"#e85a1b"],[174,118,36,2,"#ffffff"],[210,118,4,2,"#e85a1b"],[216,118,36,2,"#ffffff"],[252,118,8,2,"#e85a1b"],[52,120,30,2,"#ffffff"],[84,120,4,2,"#e85a1b"],[88,120,12,2,"#ffffff"],[158,120,10,2,"#ffffff"],[170,120,4,2,"#e85a1b"],[174,120,36,2,"#ffffff"],[210,120,4,2,"#e85a1b"],[216,120,36,2,"#ffffff"],[252,120,8,2,"#e85a1b"],[50,122,32,2,"#ffffff"],[84,122,4,2,"#e85a1b"],[88,122,12,2,"#ffffff"],[158,122,10,2,"#ffffff"],[170,122,4,2,"#e85a1b"],[174,122,36,2,"#ffffff"],[210,122,4,2,"#e85a1b"],[216,122,36,2,"#ffffff"],[252,122,8,2,"#e85a1b"],[48,124,36,2,"#ffffff"],[88,124,4,2,"#ffffff"],[166,124,4,2,"#ffffff"],[174,124,34,2,"#ffffff"],[210,124,4,2,"#e85a1b"],[216,124,36,2,"#ffffff"],[252,124,8,2,"#e85a1b"],[48,126,36,2,"#ffffff"],[174,126,36,2,"#ffffff"],[210,126,4,2,"#e85a1b"],[216,126,36,2,"#ffffff"],[252,126,8,2,"#e85a1b"],[46,128,30,2,"#ffffff"],[182,128,28,2,"#ffffff"],[210,128,4,2,"#e85a1b"],[216,128,36,2,"#ffffff"],[252,128,8,2,"#e85a1b"],[44,130,2,2,"#e85a1b"],[58,130,8,2,"#ffffff"],[190,130,8,2,"#ffffff"],[210,130,4,2,"#e85a1b"],[252,130,8,2,"#e85a1b"],[42,132,16,2,"#e85a1b"],[194,132,4,2,"#ffffff"],[200,132,60,2,"#e85a1b"],[42,134,16,2,"#e85a1b"],[60,134,4,2,"#ffffff"],[194,134,4,2,"#ffffff"],[202,134,4,2,"#e85a1b"],[208,134,52,2,"#e85a1b"],[42,136,4,2,"#e85a1b"],[48,136,24,2,"#ffffff"],[186,136,14,2,"#ffffff"],[206,136,4,2,"#ffffff"],[210,136,4,2,"#e85a1b"],[216,136,36,2,"#ffffff"],[252,136,8,2,"#e85a1b"],[42,138,4,2,"#e85a1b"],[48,138,32,2,"#ffffff"],[178,138,32,2,"#ffffff"],[210,138,4,2,"#e85a1b"],[216,138,36,2,"#ffffff"],[252,138,8,2,"#e85a1b"],[36,140,4,2,"#ffffff"],[42,140,4,2,"#e85a1b"],[48,140,36,2,"#ffffff"],[86,140,2,2,"#ffffff"],[174,140,36,2,"#ffffff"],[210,140,4,2,"#e85a1b"],[216,140,36,2,"#ffffff"],[252,140,8,2,"#e85a1b"],[34,142,6,2,"#ffffff"],[42,142,4,2,"#e85a1b"],[48,142,36,2,"#ffffff"],[88,142,6,2,"#ffffff"],[162,142,6,2,"#ffffff"],[174,142,36,2,"#ffffff"],[210,142,4,2,"#e85a1b"],[216,142,36,2,"#ffffff"],[252,142,8,2,"#e85a1b"],[34,144,6,2,"#ffffff"],[42,144,4,2,"#e85a1b"],[48,144,34,2,"#ffffff"],[84,144,4,2,"#e85a1b"],[88,144,12,2,"#ffffff"],[156,144,12,2,"#ffffff"],[170,144,4,2,"#e85a1b"],[174,144,36,2,"#ffffff"],[210,144,4,2,"#e85a1b"],[216,144,36,2,"#ffffff"],[252,144,8,2,"#e85a1b"],[32,146,10,2,"#ffffff"],[44,146,2,2,"#e85a1b"],[48,146,34,2,"#ffffff"],[84,146,4,2,"#e85a1b"],[88,146,12,2,"#ffffff"],[156,146,12,2,"#ffffff"],[170,146,4,2,"#e85a1b"],[174,146,36,2,"#ffffff"],[210,146,4,2,"#e85a1b"],[216,146,36,2,"#ffffff"],[252,146,8,2,"#e85a1b"],[30,148,12,2,"#ffffff"],[44,148,2,2,"#e85a1b"],[48,148,34,2,"#ffffff"],[84,148,4,2,"#e85a1b"],[88,148,12,2,"#ffffff"],[156,148,12,2,"#ffffff"],[170,148,4,2,"#e85a1b"],[174,148,34,2,"#ffffff"],[210,148,4,2,"#e85a1b"],[216,148,34,2,"#ffffff"],[252,148,8,2,"#e85a1b"],[30,150,12,2,"#ffffff"],[44,150,4,2,"#e85a1b"],[48,150,34,2,"#ffffff"],[84,150,4,2,"#e85a1b"],[88,150,12,2,"#ffffff"],[158,150,10,2,"#ffffff"],[170,150,2,2,"#e85a1b"],[174,150,34,2,"#ffffff"],[210,150,4,2,"#e85a1b"],[214,150,36,2,"#ffffff"],[252,150,6,2,"#e85a1b"],[28,152,14,2,"#ffffff"],[44,152,4,2,"#e85a1b"],[48,152,34,2,"#ffffff"],[84,152,4,2,"#e85a1b"],[88,152,10,2,"#ffffff"],[160,152,8,2,"#ffffff"],[170,152,2,2,"#e85a1b"],[174,152,34,2,"#ffffff"],[210,152,4,2,"#e85a1b"],[214,152,36,2,"#ffffff"],[252,152,6,2,"#e85a1b"],[26,154,16,2,"#ffffff"],[44,154,4,2,"#e85a1b"],[48,154,36,2,"#ffffff"],[84,154,4,2,"#e85a1b"],[88,154,8,2,"#ffffff"],[160,154,8,2,"#ffffff"],[168,154,4,2,"#e85a1b"],[174,154,34,2,"#ffffff"],[210,154,2,2,"#e85a1b"],[214,154,36,2,"#ffffff"],[252,154,6,2,"#e85a1b"],[24,156,20,2,"#ffffff"],[44,156,4,2,"#e85a1b"],[50,156,34,2,"#ffffff"],[84,156,4,2,"#e85a1b"],[90,156,6,2,"#ffffff"],[160,156,8,2,"#ffffff"],[168,156,4,2,"#e85a1b"],[174,156,34,2,"#ffffff"],[208,156,4,2,"#e85a1b"],[214,156,34,2,"#ffffff"],[250,156,8,2,"#e85a1b"],[22,158,22,2,"#ffffff"],[44,158,4,2,"#e85a1b"],[50,158,34,2,"#ffffff"],[84,158,4,2,"#e85a1b"],[90,158,6,2,"#ffffff"],[162,158,6,2,"#ffffff"],[168,158,4,2,"#e85a1b"],[174,158,34,2,"#ffffff"],[208,158,4,2,"#e85a1b"],[214,158,34,2,"#ffffff"],[250,158,8,2,"#e85a1b"],[20,160,24,2,"#ffffff"],[46,160,2,2,"#e85a1b"],[50,160,34,2,"#ffffff"],[86,160,2,2,"#e85a1b"],[90,160,4,2,"#ffffff"],[164,160,2,2,"#ffffff"],[168,160,4,2,"#e85a1b"],[172,160,34,2,"#ffffff"],[208,160,4,2,"#e85a1b"],[214,160,34,2,"#ffffff"],[250,160,8,2,"#e85a1b"],[20,162,24,2,"#ffffff"],[46,162,4,2,"#e85a1b"],[50,162,34,2,"#ffffff"],[86,162,4,2,"#e85a1b"],[90,162,4,2,"#ffffff"],[112,162,4,2,"#ffffff"],[140,162,4,2,"#ffffff"],[164,162,2,2,"#ffffff"],[168,162,4,2,"#e85a1b"],[172,162,34,2,"#ffffff"],[208,162,4,2,"#e85a1b"],[214,162,34,2,"#ffffff"],[250,162,6,2,"#e85a1b"],[18,164,28,2,"#ffffff"],[46,164,4,2,"#e85a1b"],[52,164,32,2,"#ffffff"],[86,164,4,2,"#e85a1b"],[108,164,8,2,"#ffffff"],[138,164,12,2,"#ffffff"],[164,164,2,2,"#ffffff"],[168,164,4,2,"#e85a1b"],[172,164,34,2,"#ffffff"],[208,164,4,2,"#e85a1b"],[212,164,36,2,"#ffffff"],[248,164,8,2,"#e85a1b"],[16,166,30,2,"#ffffff"],[46,166,4,2,"#e85a1b"],[52,166,32,2,"#ffffff"],[86,166,2,2,"#e85a1b"],[102,166,4,2,"#ffffff"],[138,166,2,2,"#ffffff"],[152,166,2,2,"#ffffff"],[168,166,4,2,"#e85a1b"],[172,166,34,2,"#ffffff"],[206,166,4,2,"#e85a1b"],[212,166,34,2,"#ffffff"],[248,166,8,2,"#e85a1b"],[14,168,32,2,"#ffffff"],[46,168,4,2,"#e85a1b"],[52,168,28,2,"#ffffff"],[82,168,2,2,"#ffffff"],[86,168,2,2,"#e85a1b"],[98,168,2,2,"#ffffff"],[106,168,10,2,"#e85a1b"],[140,168,14,2,"#e85a1b"],[166,168,2,2,"#ffffff"],[172,168,34,2,"#ffffff"],[206,168,4,2,"#e85a1b"],[212,168,34,2,"#ffffff"],[248,168,8,2,"#e85a1b"],[14,170,32,2,"#ffffff"],[48,170,4,2,"#e85a1b"],[52,170,26,2,"#ffffff"],[88,170,2,2,"#ffffff"],[94,170,2,2,"#ffffff"],[100,170,12,2,"#e85a1b"],[138,170,2,2,"#ffffff"],[146,170,10,2,"#e85a1b"],[166,170,2,2,"#ffffff"],[178,170,26,2,"#ffffff"],[206,170,4,2,"#e85a1b"],[210,170,36,2,"#ffffff"],[248,170,6,2,"#e85a1b"],[12,172,34,2,"#ffffff"],[48,172,4,2,"#e85a1b"],[52,172,20,2,"#ffffff"],[78,172,8,2,"#e85a1b"],[88,172,6,2,"#ffffff"],[108,172,12,2,"#ffffff"],[138,172,16,2,"#ffffff"],[166,172,2,2,"#ffffff"],[170,172,10,2,"#e85a1b"],[186,172,18,2,"#ffffff"],[206,172,4,2,"#e85a1b"],[212,172,32,2,"#ffffff"],[246,172,8,2,"#e85a1b"],[10,174,2,2,"#e85a1b"],[12,174,34,2,"#ffffff"],[48,174,4,2,"#e85a1b"],[54,174,10,2,"#ffffff"],[70,174,14,2,"#e85a1b"],[86,174,2,2,"#ffffff"],[92,174,28,2,"#ffffff"],[138,174,24,2,"#ffffff"],[164,174,2,2,"#ffffff"],[174,174,14,2,"#e85a1b"],[194,174,10,2,"#ffffff"],[204,174,4,2,"#e85a1b"],[210,174,34,2,"#ffffff"],[246,174,8,2,"#e85a1b"],[8,176,4,2,"#e85a1b"],[14,176,34,2,"#ffffff"],[50,176,4,2,"#e85a1b"],[54,176,4,2,"#ffffff"],[62,176,14,2,"#e85a1b"],[80,176,8,2,"#ffffff"],[88,176,4,2,"#e85a1b"],[92,176,28,2,"#ffffff"],[138,176,26,2,"#ffffff"],[166,176,2,2,"#e85a1b"],[170,176,6,2,"#ffffff"],[182,176,12,2,"#e85a1b"],[200,176,2,2,"#ffffff"],[204,176,4,2,"#e85a1b"],[210,176,8,2,"#ffffff"],[220,176,24,2,"#ffffff"],[246,176,6,2,"#e85a1b"],[6,178,6,2,"#e85a1b"],[14,178,2,2,"#ffffff"],[18,178,30,2,"#ffffff"],[50,178,4,2,"#e85a1b"],[56,178,12,2,"#e85a1b"],[72,178,16,2,"#ffffff"],[88,178,4,2,"#e85a1b"],[94,178,26,2,"#ffffff"],[136,178,28,2,"#ffffff"],[164,178,4,2,"#e85a1b"],[170,178,12,2,"#ffffff"],[190,178,10,2,"#e85a1b"],[204,178,4,2,"#e85a1b"],[210,178,32,2,"#ffffff"],[244,178,8,2,"#e85a1b"],[6,180,8,2,"#e85a1b"],[16,180,30,2,"#ffffff"],[50,180,10,2,"#e85a1b"],[66,180,22,2,"#ffffff"],[88,180,4,2,"#e85a1b"],[94,180,28,2,"#ffffff"],[136,180,28,2,"#ffffff"],[164,180,4,2,"#e85a1b"],[170,180,22,2,"#ffffff"],[196,180,12,2,"#e85a1b"],[212,180,30,2,"#ffffff"],[244,180,8,2,"#e85a1b"],[6,182,8,2,"#e85a1b"],[16,182,26,2,"#ffffff"],[46,182,10,2,"#e85a1b"],[60,182,28,2,"#ffffff"],[90,182,2,2,"#e85a1b"],[94,182,28,2,"#ffffff"],[136,182,26,2,"#ffffff"],[164,182,4,2,"#e85a1b"],[170,182,28,2,"#ffffff"],[202,182,10,2,"#e85a1b"],[216,182,20,2,"#ffffff"],[238,182,2,2,"#ffffff"],[242,182,8,2,"#e85a1b"],[8,184,8,2,"#e85a1b"],[18,184,18,2,"#ffffff"],[40,184,10,2,"#e85a1b"],[52,184,4,2,"#e85a1b"],[58,184,30,2,"#ffffff"],[90,184,4,2,"#e85a1b"],[94,184,28,2,"#ffffff"],[136,184,26,2,"#ffffff"],[164,184,4,2,"#e85a1b"],[168,184,30,2,"#ffffff"],[202,184,4,2,"#e85a1b"],[208,184,8,2,"#e85a1b"],[222,184,18,2,"#ffffff"],[242,184,8,2,"#e85a1b"],[8,186,8,2,"#e85a1b"],[18,186,14,2,"#ffffff"],[36,186,8,2,"#e85a1b"],[48,186,2,2,"#ffffff"],[52,186,4,2,"#e85a1b"],[58,186,30,2,"#ffffff"],[90,186,4,2,"#e85a1b"],[96,186,26,2,"#ffffff"],[134,186,28,2,"#ffffff"],[162,186,4,2,"#e85a1b"],[168,186,32,2,"#ffffff"],[200,186,4,2,"#e85a1b"],[206,186,4,2,"#ffffff"],[214,186,6,2,"#e85a1b"],[226,186,12,2,"#ffffff"],[240,186,8,2,"#e85a1b"],[10,188,8,2,"#e85a1b"],[18,188,10,2,"#ffffff"],[32,188,8,2,"#e85a1b"],[44,188,8,2,"#ffffff"],[54,188,4,2,"#e85a1b"],[58,188,32,2,"#ffffff"],[90,188,4,2,"#e85a1b"],[96,188,26,2,"#ffffff"],[134,188,26,2,"#ffffff"],[162,188,4,2,"#e85a1b"],[168,188,30,2,"#ffffff"],[200,188,4,2,"#e85a1b"],[204,188,10,2,"#ffffff"],[218,188,8,2,"#e85a1b"],[230,188,8,2,"#ffffff"],[240,188,8,2,"#e85a1b"],[10,190,8,2,"#e85a1b"],[20,190,4,2,"#ffffff"],[28,190,8,2,"#e85a1b"],[40,190,12,2,"#ffffff"],[54,190,4,2,"#e85a1b"],[60,190,30,2,"#ffffff"],[92,190,4,2,"#e85a1b"],[98,190,26,2,"#ffffff"],[134,190,26,2,"#ffffff"],[162,190,4,2,"#e85a1b"],[166,190,32,2,"#ffffff"],[198,190,4,2,"#e85a1b"],[204,190,14,2,"#ffffff"],[222,190,8,2,"#e85a1b"],[232,190,6,2,"#ffffff"],[238,190,8,2,"#e85a1b"],[12,192,8,2,"#e85a1b"],[24,192,8,2,"#e85a1b"],[34,192,20,2,"#ffffff"],[56,192,4,2,"#e85a1b"],[62,192,28,2,"#ffffff"],[92,192,4,2,"#e85a1b"],[98,192,26,2,"#ffffff"],[134,192,26,2,"#ffffff"],[162,192,4,2,"#e85a1b"],[166,192,30,2,"#ffffff"],[198,192,4,2,"#e85a1b"],[202,192,22,2,"#ffffff"],[226,192,8,2,"#e85a1b"],[238,192,8,2,"#e85a1b"],[12,194,16,2,"#e85a1b"],[30,194,26,2,"#ffffff"],[56,194,4,2,"#e85a1b"],[62,194,30,2,"#ffffff"],[92,194,4,2,"#e85a1b"],[98,194,26,2,"#ffffff"],[134,194,24,2,"#ffffff"],[160,194,4,2,"#e85a1b"],[166,194,28,2,"#ffffff"],[196,194,4,2,"#e85a1b"],[202,194,26,2,"#ffffff"],[230,194,14,2,"#e85a1b"],[14,196,8,2,"#e85a1b"],[26,196,30,2,"#ffffff"],[58,196,4,2,"#e85a1b"],[62,196,30,2,"#ffffff"],[94,196,2,2,"#e85a1b"],[98,196,26,2,"#ffffff"],[134,196,24,2,"#ffffff"],[160,196,4,2,"#e85a1b"],[166,196,28,2,"#ffffff"],[196,196,4,2,"#e85a1b"],[200,196,32,2,"#ffffff"],[234,196,10,2,"#e85a1b"],[14,198,8,2,"#e85a1b"],[24,198,32,2,"#ffffff"],[58,198,4,2,"#e85a1b"],[64,198,28,2,"#ffffff"],[94,198,4,2,"#e85a1b"],[98,198,26,2,"#ffffff"],[132,198,26,2,"#ffffff"],[160,198,4,2,"#e85a1b"],[164,198,30,2,"#ffffff"],[194,198,4,2,"#e85a1b"],[200,198,34,2,"#ffffff"],[234,198,8,2,"#e85a1b"],[16,200,8,2,"#e85a1b"],[26,200,32,2,"#ffffff"],[60,200,4,2,"#e85a1b"],[66,200,26,2,"#ffffff"],[94,200,4,2,"#e85a1b"],[100,200,24,2,"#ffffff"],[132,200,26,2,"#ffffff"],[158,200,4,2,"#e85a1b"],[164,200,28,2,"#ffffff"],[194,200,4,2,"#e85a1b"],[198,200,34,2,"#ffffff"],[234,200,8,2,"#e85a1b"],[16,202,8,2,"#e85a1b"],[26,202,34,2,"#ffffff"],[60,202,4,2,"#e85a1b"],[66,202,28,2,"#ffffff"],[96,202,2,2,"#e85a1b"],[100,202,26,2,"#ffffff"],[132,202,24,2,"#ffffff"],[158,202,4,2,"#e85a1b"],[162,202,28,2,"#ffffff"],[192,202,4,2,"#e85a1b"],[198,202,32,2,"#ffffff"],[232,202,8,2,"#e85a1b"],[18,204,8,2,"#e85a1b"],[28,204,32,2,"#ffffff"],[62,204,4,2,"#e85a1b"],[68,204,26,2,"#ffffff"],[96,204,4,2,"#e85a1b"],[100,204,26,2,"#ffffff"],[132,204,24,2,"#ffffff"],[158,204,4,2,"#e85a1b"],[162,204,28,2,"#ffffff"],[190,204,6,2,"#e85a1b"],[196,204,32,2,"#ffffff"],[230,204,8,2,"#e85a1b"],[20,206,8,2,"#e85a1b"],[30,206,32,2,"#ffffff"],[64,206,4,2,"#e85a1b"],[68,206,26,2,"#ffffff"],[96,206,4,2,"#e85a1b"],[102,206,16,2,"#ffffff"],[124,206,2,2,"#ffffff"],[132,206,2,2,"#ffffff"],[140,206,16,2,"#ffffff"],[156,206,4,2,"#e85a1b"],[162,206,26,2,"#ffffff"],[190,206,4,2,"#e85a1b"],[196,206,32,2,"#ffffff"],[228,206,10,2,"#e85a1b"],[20,208,10,2,"#e85a1b"],[32,208,32,2,"#ffffff"],[64,208,4,2,"#e85a1b"],[70,208,26,2,"#ffffff"],[98,208,4,2,"#e85a1b"],[102,208,6,2,"#ffffff"],[114,208,10,2,"#e85a1b"],[124,208,2,2,"#ffffff"],[130,208,2,2,"#ffffff"],[134,208,8,2,"#e85a1b"],[150,208,4,2,"#ffffff"],[156,208,4,2,"#e85a1b"],[160,208,26,2,"#ffffff"],[188,208,4,2,"#e85a1b"],[196,208,30,2,"#ffffff"],[228,208,8,2,"#e85a1b"],[22,210,8,2,"#e85a1b"],[34,210,30,2,"#ffffff"],[66,210,4,2,"#e85a1b"],[72,210,24,2,"#ffffff"],[98,210,4,2,"#e85a1b"],[106,210,18,2,"#e85a1b"],[124,210,2,2,"#ffffff"],[134,210,18,2,"#e85a1b"],[154,210,4,2,"#e85a1b"],[160,210,24,2,"#ffffff"],[188,210,2,2,"#e85a1b"],[192,210,32,2,"#ffffff"],[226,210,8,2,"#e85a1b"],[24,212,8,2,"#e85a1b"],[34,212,32,2,"#ffffff"],[68,212,4,2,"#e85a1b"],[74,212,20,2,"#ffffff"],[98,212,14,2,"#e85a1b"],[118,212,10,2,"#ffffff"],[130,212,4,2,"#ffffff"],[146,212,12,2,"#e85a1b"],[162,212,22,2,"#ffffff"],[186,212,4,2,"#e85a1b"],[192,212,30,2,"#ffffff"],[224,212,10,2,"#e85a1b"],[26,214,8,2,"#e85a1b"],[36,214,30,2,"#ffffff"],[68,214,4,2,"#e85a1b"],[74,214,18,2,"#ffffff"],[96,214,8,2,"#e85a1b"],[110,214,18,2,"#ffffff"],[130,214,16,2,"#ffffff"],[152,214,10,2,"#e85a1b"],[164,214,18,2,"#ffffff"],[184,214,4,2,"#e85a1b"],[190,214,30,2,"#ffffff"],[222,214,10,2,"#e85a1b"],[28,216,8,2,"#e85a1b"],[38,216,30,2,"#ffffff"],[70,216,4,2,"#e85a1b"],[76,216,10,2,"#ffffff"],[92,216,12,2,"#e85a1b"],[106,216,44,2,"#ffffff"],[152,216,4,2,"#e85a1b"],[158,216,6,2,"#e85a1b"],[168,216,12,2,"#ffffff"],[182,216,4,2,"#e85a1b"],[188,216,30,2,"#ffffff"],[222,216,8,2,"#e85a1b"],[28,218,10,2,"#e85a1b"],[40,218,30,2,"#ffffff"],[72,218,4,2,"#e85a1b"],[78,218,8,2,"#ffffff"],[88,218,6,2,"#e85a1b"],[98,218,2,2,"#ffffff"],[102,218,4,2,"#e85a1b"],[106,218,44,2,"#ffffff"],[152,218,4,2,"#e85a1b"],[158,218,2,2,"#ffffff"],[162,218,8,2,"#e85a1b"],[172,218,6,2,"#ffffff"],[180,218,6,2,"#e85a1b"],[188,218,28,2,"#ffffff"],[220,218,8,2,"#e85a1b"],[30,220,10,2,"#e85a1b"],[42,220,30,2,"#ffffff"],[74,220,4,2,"#e85a1b"],[80,220,2,2,"#ffffff"],[84,220,6,2,"#e85a1b"],[94,220,8,2,"#ffffff"],[104,220,2,2,"#e85a1b"],[108,220,18,2,"#ffffff"],[132,220,18,2,"#ffffff"],[150,220,4,2,"#e85a1b"],[156,220,8,2,"#ffffff"],[166,220,6,2,"#e85a1b"],[174,220,2,2,"#ffffff"],[180,220,4,2,"#e85a1b"],[186,220,30,2,"#ffffff"],[218,220,8,2,"#e85a1b"],[32,222,10,2,"#e85a1b"],[44,222,28,2,"#ffffff"],[74,222,6,2,"#e85a1b"],[82,222,6,2,"#e85a1b"],[90,222,12,2,"#ffffff"],[104,222,4,2,"#e85a1b"],[108,222,18,2,"#ffffff"],[126,222,4,2,"#e85a1b"],[132,222,16,2,"#ffffff"],[150,222,4,2,"#e85a1b"],[154,222,12,2,"#ffffff"],[170,222,4,2,"#e85a1b"],[178,222,4,2,"#e85a1b"],[184,222,30,2,"#ffffff"],[216,222,8,2,"#e85a1b"],[34,224,10,2,"#e85a1b"],[46,224,28,2,"#ffffff"],[76,224,8,2,"#e85a1b"],[88,224,16,2,"#ffffff"],[104,224,4,2,"#e85a1b"],[110,224,16,2,"#ffffff"],[126,224,4,2,"#e85a1b"],[132,224,16,2,"#ffffff"],[148,224,4,2,"#e85a1b"],[154,224,16,2,"#ffffff"],[172,224,8,2,"#e85a1b"],[182,224,28,2,"#ffffff"],[214,224,8,2,"#e85a1b"],[36,226,10,2,"#e85a1b"],[48,226,26,2,"#ffffff"],[76,226,8,2,"#e85a1b"],[86,226,18,2,"#ffffff"],[106,226,4,2,"#e85a1b"],[110,226,16,2,"#ffffff"],[126,226,4,2,"#e85a1b"],[132,226,14,2,"#ffffff"],[148,226,4,2,"#e85a1b"],[154,226,18,2,"#ffffff"],[174,226,6,2,"#e85a1b"],[184,226,24,2,"#ffffff"],[212,226,10,2,"#e85a1b"],[38,228,10,2,"#e85a1b"],[50,228,20,2,"#ffffff"],[74,228,10,2,"#e85a1b"],[86,228,18,2,"#ffffff"],[106,228,4,2,"#e85a1b"],[112,228,14,2,"#ffffff"],[126,228,4,2,"#e85a1b"],[132,228,14,2,"#ffffff"],[146,228,4,2,"#e85a1b"],[152,228,18,2,"#ffffff"],[172,228,10,2,"#e85a1b"],[184,228,22,2,"#ffffff"],[208,228,10,2,"#e85a1b"],[40,230,10,2,"#e85a1b"],[54,230,16,2,"#ffffff"],[72,230,6,2,"#e85a1b"],[82,230,4,2,"#e85a1b"],[88,230,18,2,"#ffffff"],[108,230,4,2,"#e85a1b"],[114,230,12,2,"#ffffff"],[126,230,4,2,"#e85a1b"],[132,230,12,2,"#ffffff"],[146,230,4,2,"#e85a1b"],[152,230,14,2,"#ffffff"],[170,230,4,2,"#e85a1b"],[180,230,4,2,"#e85a1b"],[186,230,18,2,"#ffffff"],[206,230,10,2,"#e85a1b"],[42,232,12,2,"#e85a1b"],[56,232,14,2,"#ffffff"],[70,232,6,2,"#e85a1b"],[78,232,4,2,"#ffffff"],[84,232,4,2,"#e85a1b"],[90,232,16,2,"#ffffff"],[108,232,4,2,"#e85a1b"],[114,232,12,2,"#ffffff"],[126,232,4,2,"#e85a1b"],[132,232,10,2,"#ffffff"],[144,232,4,2,"#e85a1b"],[150,232,16,2,"#ffffff"],[168,232,4,2,"#e85a1b"],[176,232,4,2,"#ffffff"],[182,232,4,2,"#e85a1b"],[188,232,10,2,"#ffffff"],[204,232,10,2,"#e85a1b"],[44,234,12,2,"#e85a1b"],[60,234,8,2,"#ffffff"],[70,234,4,2,"#e85a1b"],[76,234,8,2,"#ffffff"],[86,234,6,2,"#e85a1b"],[94,234,14,2,"#ffffff"],[110,234,4,2,"#e85a1b"],[116,234,10,2,"#ffffff"],[126,234,4,2,"#e85a1b"],[132,234,10,2,"#ffffff"],[144,234,4,2,"#e85a1b"],[150,234,4,2,"#ffffff"],[156,234,8,2,"#ffffff"],[166,234,4,2,"#e85a1b"],[172,234,10,2,"#ffffff"],[184,234,4,2,"#e85a1b"],[190,234,8,2,"#ffffff"],[200,234,12,2,"#e85a1b"],[48,236,12,2,"#e85a1b"],[64,236,2,2,"#ffffff"],[68,236,4,2,"#e85a1b"],[74,236,12,2,"#ffffff"],[88,236,6,2,"#e85a1b"],[96,236,14,2,"#ffffff"],[110,236,4,2,"#e85a1b"],[116,236,10,2,"#ffffff"],[126,236,4,2,"#e85a1b"],[132,236,10,2,"#ffffff"],[142,236,4,2,"#e85a1b"],[148,236,14,2,"#ffffff"],[164,236,4,2,"#e85a1b"],[170,236,14,2,"#ffffff"],[186,236,4,2,"#e85a1b"],[194,236,2,2,"#ffffff"],[198,236,12,2,"#e85a1b"],[50,238,12,2,"#e85a1b"],[66,238,4,2,"#e85a1b"],[72,238,16,2,"#ffffff"],[90,238,6,2,"#e85a1b"],[98,238,12,2,"#ffffff"],[112,238,4,2,"#e85a1b"],[118,238,8,2,"#ffffff"],[126,238,4,2,"#e85a1b"],[132,238,8,2,"#ffffff"],[142,238,4,2,"#e85a1b"],[148,238,10,2,"#ffffff"],[162,238,4,2,"#e85a1b"],[168,238,18,2,"#ffffff"],[188,238,4,2,"#e85a1b"],[196,238,10,2,"#e85a1b"],[52,240,16,2,"#e85a1b"],[72,240,20,2,"#ffffff"],[92,240,6,2,"#e85a1b"],[100,240,12,2,"#ffffff"],[114,240,4,2,"#e85a1b"],[118,240,8,2,"#ffffff"],[126,240,4,2,"#e85a1b"],[132,240,6,2,"#ffffff"],[140,240,4,2,"#e85a1b"],[146,240,10,2,"#ffffff"],[158,240,6,2,"#e85a1b"],[166,240,20,2,"#ffffff"],[188,240,16,2,"#e85a1b"],[56,242,12,2,"#e85a1b"],[72,242,20,2,"#ffffff"],[96,242,4,2,"#e85a1b"],[104,242,8,2,"#ffffff"],[114,242,4,2,"#e85a1b"],[120,242,6,2,"#ffffff"],[126,242,4,2,"#e85a1b"],[132,242,4,2,"#ffffff"],[138,242,4,2,"#e85a1b"],[144,242,10,2,"#ffffff"],[156,242,6,2,"#e85a1b"],[164,242,20,2,"#ffffff"],[188,242,14,2,"#e85a1b"],[58,244,14,2,"#e85a1b"],[76,244,20,2,"#ffffff"],[98,244,6,2,"#e85a1b"],[106,244,8,2,"#ffffff"],[116,244,4,2,"#e85a1b"],[122,244,4,2,"#ffffff"],[126,244,4,2,"#e85a1b"],[132,244,4,2,"#ffffff"],[138,244,4,2,"#e85a1b"],[142,244,8,2,"#ffffff"],[152,244,6,2,"#e85a1b"],[160,244,22,2,"#ffffff"],[184,244,14,2,"#e85a1b"],[62,246,16,2,"#e85a1b"],[80,246,18,2,"#ffffff"],[100,246,6,2,"#e85a1b"],[110,246,6,2,"#ffffff"],[116,246,4,2,"#e85a1b"],[122,246,4,2,"#ffffff"],[126,246,4,2,"#e85a1b"],[132,246,2,2,"#ffffff"],[136,246,4,2,"#e85a1b"],[142,246,6,2,"#ffffff"],[150,246,6,2,"#e85a1b"],[158,246,18,2,"#ffffff"],[180,246,16,2,"#e85a1b"],[64,248,18,2,"#e85a1b"],[86,248,16,2,"#ffffff"],[104,248,6,2,"#e85a1b"],[112,248,2,2,"#ffffff"],[118,248,4,2,"#e85a1b"],[126,248,4,2,"#e85a1b"],[134,248,4,2,"#e85a1b"],[140,248,2,2,"#ffffff"],[148,248,6,2,"#e85a1b"],[156,248,10,2,"#ffffff"],[168,248,4,2,"#ffffff"],[176,248,16,2,"#e85a1b"],[70,250,16,2,"#e85a1b"],[92,250,12,2,"#ffffff"],[106,250,6,2,"#e85a1b"],[120,250,4,2,"#e85a1b"],[126,250,4,2,"#e85a1b"],[134,250,4,2,"#e85a1b"],[144,250,6,2,"#e85a1b"],[152,250,14,2,"#ffffff"],[170,250,18,2,"#e85a1b"],[74,252,18,2,"#e85a1b"],[100,252,8,2,"#ffffff"],[110,252,8,2,"#e85a1b"],[120,252,10,2,"#e85a1b"],[132,252,4,2,"#e85a1b"],[140,252,6,2,"#e85a1b"],[150,252,8,2,"#ffffff"],[164,252,20,2,"#e85a1b"],[78,254,22,2,"#e85a1b"],[114,254,30,2,"#e85a1b"],[158,254,20,2,"#e85a1b"],[82,256,30,2,"#e85a1b"],[116,256,26,2,"#e85a1b"],[146,256,28,2,"#e85a1b"],[88,258,80,2,"#e85a1b"],[96,260,64,2,"#e85a1b"],[104,262,48,2,"#e85a1b"],[122,264,12,2,"#e85a1b"]],"w":262},"fat":{"h":137,"runs":[[58,6,214,2,"#ffffff"],[314,6,94,2,"#ffffff"],[474,6,200,2,"#ffffff"],[58,8,212,2,"#ffffff"],[312,8,98,2,"#ffffff"],[472,8,202,2,"#ffffff"],[56,10,214,2,"#ffffff"],[310,10,100,2,"#ffffff"],[472,10,200,2,"#ffffff"],[56,12,212,2,"#ffffff"],[308,12,102,2,"#ffffff"],[470,12,202,2,"#ffffff"],[54,14,214,2,"#ffffff"],[306,14,106,2,"#ffffff"],[470,14,200,2,"#ffffff"],[54,16,212,2,"#ffffff"],[304,16,108,2,"#ffffff"],[470,16,200,2,"#ffffff"],[54,18,212,2,"#ffffff"],[304,18,108,2,"#ffffff"],[470,18,198,2,"#ffffff"],[52,20,212,2,"#ffffff"],[302,20,112,2,"#ffffff"],[468,20,200,2,"#ffffff"],[52,22,212,2,"#ffffff"],[300,22,114,2,"#ffffff"],[468,22,198,2,"#ffffff"],[52,24,210,2,"#ffffff"],[298,24,116,2,"#ffffff"],[468,24,198,2,"#ffffff"],[50,26,212,2,"#ffffff"],[296,26,120,2,"#ffffff"],[466,26,198,2,"#ffffff"],[50,28,210,2,"#ffffff"],[294,28,122,2,"#ffffff"],[466,28,198,2,"#ffffff"],[62,30,84,2,"#ffffff"],[232,30,28,2,"#ffffff"],[292,30,124,2,"#ffffff"],[466,30,22,2,"#ffffff"],[526,30,74,2,"#ffffff"],[636,30,26,2,"#ffffff"],[66,32,80,2,"#ffffff"],[232,32,26,2,"#ffffff"],[290,32,128,2,"#ffffff"],[464,32,24,2,"#ffffff"],[524,32,74,2,"#ffffff"],[636,32,26,2,"#ffffff"],[66,34,80,2,"#ffffff"],[230,34,28,2,"#ffffff"],[288,34,130,2,"#ffffff"],[464,34,24,2,"#ffffff"],[524,34,74,2,"#ffffff"],[634,34,26,2,"#ffffff"],[66,36,78,2,"#ffffff"],[230,36,26,2,"#ffffff"],[288,36,130,2,"#ffffff"],[464,36,22,2,"#ffffff"],[522,36,74,2,"#ffffff"],[634,36,26,2,"#ffffff"],[66,38,78,2,"#ffffff"],[230,38,26,2,"#ffffff"],[286,38,134,2,"#ffffff"],[462,38,24,2,"#ffffff"],[522,38,74,2,"#ffffff"],[632,38,26,2,"#ffffff"],[66,40,76,2,"#ffffff"],[228,40,26,2,"#ffffff"],[284,40,68,2,"#ffffff"],[354,40,66,2,"#ffffff"],[462,40,24,2,"#ffffff"],[520,40,76,2,"#ffffff"],[632,40,26,2,"#ffffff"],[66,42,76,2,"#ffffff"],[228,42,26,2,"#ffffff"],[282,42,68,2,"#ffffff"],[354,42,66,2,"#ffffff"],[462,42,22,2,"#ffffff"],[520,42,74,2,"#ffffff"],[630,42,26,2,"#ffffff"],[64,44,76,2,"#ffffff"],[226,44,26,2,"#ffffff"],[280,44,68,2,"#ffffff"],[354,44,68,2,"#ffffff"],[460,44,24,2,"#ffffff"],[520,44,74,2,"#ffffff"],[630,44,26,2,"#ffffff"],[64,46,76,2,"#ffffff"],[226,46,26,2,"#ffffff"],[278,46,68,2,"#ffffff"],[356,46,66,2,"#ffffff"],[518,46,74,2,"#ffffff"],[64,48,76,2,"#ffffff"],[276,48,68,2,"#ffffff"],[356,48,66,2,"#ffffff"],[518,48,74,2,"#ffffff"],[62,50,76,2,"#ffffff"],[178,50,16,2,"#ffffff"],[274,50,68,2,"#ffffff"],[356,50,68,2,"#ffffff"],[518,50,74,2,"#ffffff"],[62,52,76,2,"#ffffff"],[176,52,16,2,"#ffffff"],[272,52,70,2,"#ffffff"],[358,52,66,2,"#ffffff"],[516,52,74,2,"#ffffff"],[60,54,76,2,"#ffffff"],[174,54,18,2,"#ffffff"],[270,54,70,2,"#ffffff"],[358,54,66,2,"#ffffff"],[516,54,74,2,"#ffffff"],[60,56,76,2,"#ffffff"],[172,56,20,2,"#ffffff"],[270,56,68,2,"#ffffff"],[358,56,68,2,"#ffffff"],[514,56,74,2,"#ffffff"],[58,58,80,2,"#ffffff"],[168,58,22,2,"#ffffff"],[268,58,68,2,"#ffffff"],[358,58,68,2,"#ffffff"],[514,58,74,2,"#ffffff"],[58,60,132,2,"#ffffff"],[266,60,68,2,"#ffffff"],[360,60,66,2,"#ffffff"],[514,60,74,2,"#ffffff"],[58,62,130,2,"#ffffff"],[264,62,68,2,"#ffffff"],[360,62,68,2,"#ffffff"],[512,62,74,2,"#ffffff"],[56,64,132,2,"#ffffff"],[262,64,68,2,"#ffffff"],[360,64,68,2,"#ffffff"],[512,64,74,2,"#ffffff"],[56,66,132,2,"#ffffff"],[260,66,70,2,"#ffffff"],[360,66,68,2,"#ffffff"],[510,66,74,2,"#ffffff"],[54,68,132,2,"#ffffff"],[258,68,172,2,"#ffffff"],[510,68,74,2,"#ffffff"],[54,70,132,2,"#ffffff"],[256,70,174,2,"#ffffff"],[510,70,74,2,"#ffffff"],[52,72,132,2,"#ffffff"],[254,72,176,2,"#ffffff"],[508,72,74,2,"#ffffff"],[52,74,132,2,"#ffffff"],[254,74,178,2,"#ffffff"],[508,74,74,2,"#ffffff"],[50,76,132,2,"#ffffff"],[252,76,180,2,"#ffffff"],[506,76,74,2,"#ffffff"],[50,78,132,2,"#ffffff"],[250,78,182,2,"#ffffff"],[506,78,74,2,"#ffffff"],[50,80,76,2,"#ffffff"],[150,80,32,2,"#ffffff"],[248,80,186,2,"#ffffff"],[506,80,74,2,"#ffffff"],[48,82,78,2,"#ffffff"],[152,82,28,2,"#ffffff"],[246,82,188,2,"#ffffff"],[504,82,74,2,"#ffffff"],[48,84,76,2,"#ffffff"],[152,84,28,2,"#ffffff"],[244,84,68,2,"#ffffff"],[368,84,66,2,"#ffffff"],[504,84,74,2,"#ffffff"],[46,86,78,2,"#ffffff"],[154,86,24,2,"#ffffff"],[242,86,70,2,"#ffffff"],[368,86,68,2,"#ffffff"],[504,86,74,2,"#ffffff"],[46,88,78,2,"#ffffff"],[154,88,24,2,"#ffffff"],[240,88,70,2,"#ffffff"],[368,88,68,2,"#ffffff"],[502,88,74,2,"#ffffff"],[46,90,76,2,"#ffffff"],[152,90,26,2,"#ffffff"],[238,90,70,2,"#ffffff"],[370,90,66,2,"#ffffff"],[502,90,74,2,"#ffffff"],[44,92,78,2,"#ffffff"],[152,92,24,2,"#ffffff"],[238,92,68,2,"#ffffff"],[370,92,68,2,"#ffffff"],[500,92,74,2,"#ffffff"],[44,94,76,2,"#ffffff"],[152,94,18,2,"#ffffff"],[236,94,68,2,"#ffffff"],[370,94,68,2,"#ffffff"],[500,94,74,2,"#ffffff"],[42,96,78,2,"#ffffff"],[234,96,68,2,"#ffffff"],[372,96,66,2,"#ffffff"],[500,96,74,2,"#ffffff"],[42,98,78,2,"#ffffff"],[232,98,68,2,"#ffffff"],[372,98,68,2,"#ffffff"],[498,98,74,2,"#ffffff"],[40,100,78,2,"#ffffff"],[230,100,68,2,"#ffffff"],[372,100,68,2,"#ffffff"],[498,100,74,2,"#ffffff"],[40,102,78,2,"#ffffff"],[228,102,70,2,"#ffffff"],[372,102,68,2,"#ffffff"],[498,102,76,2,"#ffffff"],[38,104,80,2,"#ffffff"],[226,104,70,2,"#ffffff"],[374,104,68,2,"#ffffff"],[494,104,80,2,"#ffffff"],[20,106,120,2,"#ffffff"],[200,106,122,2,"#ffffff"],[342,106,120,2,"#ffffff"],[476,106,118,2,"#ffffff"],[20,108,118,2,"#ffffff"],[200,108,120,2,"#ffffff"],[340,108,120,2,"#ffffff"],[474,108,118,2,"#ffffff"],[18,110,120,2,"#ffffff"],[198,110,122,2,"#ffffff"],[340,110,120,2,"#ffffff"],[474,110,118,2,"#ffffff"],[16,112,120,2,"#ffffff"],[198,112,120,2,"#ffffff"],[338,112,120,2,"#ffffff"],[472,112,118,2,"#ffffff"],[16,114,120,2,"#ffffff"],[196,114,120,2,"#ffffff"],[338,114,120,2,"#ffffff"],[472,114,118,2,"#ffffff"],[14,116,120,2,"#ffffff"],[196,116,120,2,"#ffffff"],[336,116,120,2,"#ffffff"],[470,116,120,2,"#ffffff"],[14,118,120,2,"#ffffff"],[194,118,120,2,"#ffffff"],[336,118,120,2,"#ffffff"],[470,118,118,2,"#ffffff"],[12,120,120,2,"#ffffff"],[194,120,120,2,"#ffffff"],[334,120,120,2,"#ffffff"],[468,120,120,2,"#ffffff"],[10,122,120,2,"#ffffff"],[192,122,120,2,"#ffffff"],[334,122,120,2,"#ffffff"],[468,122,118,2,"#ffffff"],[10,124,120,2,"#ffffff"],[192,124,120,2,"#ffffff"],[332,124,120,2,"#ffffff"],[468,124,118,2,"#ffffff"],[8,126,120,2,"#ffffff"],[190,126,120,2,"#ffffff"],[332,126,120,2,"#ffffff"],[466,126,118,2,"#ffffff"],[8,128,120,2,"#ffffff"],[190,128,120,2,"#ffffff"],[330,128,120,2,"#ffffff"],[466,128,118,2,"#ffffff"]],"w":680},"mandarin":{"h":99,"runs":[[84,4,16,2,"#ffb400"],[80,6,24,2,"#ffb400"],[76,8,32,2,"#ffb400"],[74,10,34,2,"#ffb400"],[74,12,36,2,"#ffb400"],[72,14,40,2,"#ffb400"],[70,16,42,2,"#ffb400"],[42,18,8,2,"#ffb400"],[70,18,42,2,"#ffb400"],[22,20,10,2,"#ffb400"],[44,20,12,2,"#ffb400"],[70,20,44,2,"#ffb400"],[16,22,20,2,"#ffb400"],[46,22,12,2,"#ffb400"],[70,22,44,2,"#ffb400"],[14,24,26,2,"#ffb400"],[48,24,14,2,"#ffb400"],[68,24,46,2,"#ffb400"],[12,26,30,2,"#ffb400"],[50,26,14,2,"#ffb400"],[68,26,46,2,"#ffb400"],[10,28,34,2,"#ffb400"],[50,28,16,2,"#ffb400"],[68,28,6,2,"#ffb400"],[88,28,28,2,"#ffb400"],[8,30,36,2,"#ffb400"],[52,30,14,2,"#ffb400"],[68,30,4,2,"#ffb400"],[90,30,26,2,"#ffb400"],[6,32,40,2,"#ffb400"],[52,32,18,2,"#ffb400"],[92,32,24,2,"#ffb400"],[6,34,42,2,"#ffb400"],[54,34,16,2,"#ffb400"],[94,34,22,2,"#ffb400"],[4,36,44,2,"#ffb400"],[54,36,16,2,"#ffb400"],[96,36,20,2,"#ffb400"],[4,38,46,2,"#ffb400"],[54,38,16,2,"#ffb400"],[96,38,22,2,"#ffb400"],[4,40,36,2,"#ffb400"],[42,40,8,2,"#ffb400"],[54,40,16,2,"#ffb400"],[98,40,20,2,"#ffb400"],[4,42,30,2,"#ffb400"],[48,42,22,2,"#ffb400"],[98,42,20,2,"#ffb400"],[4,44,28,2,"#ffb400"],[50,44,22,2,"#ffb400"],[100,44,18,2,"#ffb400"],[4,46,26,2,"#ffb400"],[52,46,20,2,"#ffb400"],[100,46,20,2,"#ffb400"],[4,48,26,2,"#ffb400"],[52,48,22,2,"#ffb400"],[102,48,18,2,"#ffb400"],[4,50,24,2,"#ffb400"],[52,50,22,2,"#ffb400"],[102,50,18,2,"#ffb400"],[4,52,24,2,"#ffb400"],[52,52,24,2,"#ffb400"],[104,52,18,2,"#ffb400"],[6,54,22,2,"#ffb400"],[54,54,24,2,"#ffb400"],[104,54,18,2,"#ffb400"],[6,56,24,2,"#ffb400"],[54,56,24,2,"#ffb400"],[106,56,18,2,"#ffb400"],[8,58,22,2,"#ffb400"],[56,58,24,2,"#ffb400"],[108,58,16,2,"#ffb400"],[8,60,22,2,"#ffb400"],[56,60,26,2,"#ffb400"],[108,60,18,2,"#ffb400"],[10,62,22,2,"#ffb400"],[58,62,26,2,"#ffb400"],[110,62,16,2,"#ffb400"],[12,64,20,2,"#ffb400"],[58,64,28,2,"#ffb400"],[112,64,16,2,"#ffb400"],[12,66,22,2,"#ffb400"],[60,66,28,2,"#ffb400"],[114,66,16,2,"#ffb400"],[14,68,20,2,"#ffb400"],[62,68,28,2,"#ffb400"],[116,68,14,2,"#ffb400"],[16,70,20,2,"#ffb400"],[62,70,32,2,"#ffb400"],[118,70,14,2,"#ffb400"],[18,72,20,2,"#ffb400"],[64,72,32,2,"#ffb400"],[122,72,12,2,"#ffb400"],[20,74,20,2,"#ffb400"],[66,74,34,2,"#ffb400"],[126,74,10,2,"#ffb400"],[22,76,20,2,"#ffb400"],[68,76,34,2,"#ffb400"],[24,78,20,2,"#ffb400"],[70,78,36,2,"#ffb400"],[26,80,20,2,"#ffb400"],[72,80,38,2,"#ffb400"],[28,82,20,2,"#ffb400"],[74,82,36,2,"#ffb400"],[32,84,18,2,"#ffb400"],[76,84,28,2,"#ffb400"],[34,86,20,2,"#ffb400"],[80,86,18,2,"#ffb400"],[36,88,20,2,"#ffb400"],[84,88,8,2,"#ffb400"],[40,90,20,2,"#ffb400"],[44,92,20,2,"#ffb400"],[48,94,20,2,"#ffb400"],[56,96,10,2,"#ffb400"]],"w":138}};
   const mandarinBirdPath="M91,4 L97.5,4.188 L100,4.875 L100.375,5.688 L101.75,6 L103.375,6.188 L104,6.875 L104.375,7.688 L105.75,8 L107.375,8.375 L108,9.75 L108.188,11.375 L108.875,12 L109.688,12.188 L110,12.875 L110.188,13.688 L110.875,14 L111.688,14.563 L112,16.625 L112.188,19.063 L112.875,20 L113.688,20.75 L114,23.5 L114.188,26.75 L114.875,28 L115.688,28.938 L116,32.375 L116.188,36.438 L116.875,38 L117.688,38.75 L118,41.5 L118.188,44.75 L118.875,46 L119.688,46.563 L120,48.625 L120.188,51.063 L120.875,52 L121.688,52.375 L122,53.75 L122.188,55.375 L122.875,56 L123.688,56.375 L124,57.75 L124.188,59.375 L124.875,60 L125.688,60.375 L126,61.75 L126.188,63.375 L126.875,64 L127.688,64.188 L128,64.875 L128.188,65.688 L128.875,66 L129.688,66.375 L130,67.75 L130.188,69.375 L130.875,70 L131.688,70.188 L132,70.875 L132.188,71.688 L132.875,72 L133.688,72.188 L134,72.875 L134.188,73.688 L134.875,74 L135.688,74.188 L136,74.875 L135.063,75.688 L131.625,76 L127.563,75.813 L126,75.125 L125.625,74.313 L124.25,74 L122.625,73.813 L122,73.125 L121.625,72.313 L120.25,72 L118.625,71.813 L118,71.125 L117.813,70.313 L117.125,70 L116.313,69.813 L116,69.125 L115.813,68.313 L115.125,68 L114.313,67.813 L114,67.125 L113.813,66.313 L113.125,66 L112.313,65.813 L112,65.125 L111.813,64.313 L111.125,64 L110.313,63.813 L110,63.125 L109.813,62.313 L109.125,62 L108.313,61.625 L108,60.25 L107.813,58.625 L107.125,58 L106.313,57.813 L106,57.125 L105.813,56.313 L105.125,56 L104.313,55.625 L104,54.25 L103.813,52.625 L103.125,52 L102.313,51.625 L102,50.25 L101.813,48.625 L101.125,48 L100.313,47.625 L100,46.25 L99.813,44.625 L99.125,44 L98.313,43.625 L98,42.25 L97.813,40.625 L97.125,40 L96.313,39.625 L96,38.25 L95.813,36.625 L95.125,36 L94.313,35.813 L94,35.125 L93.813,34.313 L93.125,34 L92.313,33.813 L92,33.125 L91.813,32.313 L91.125,32 L90.313,31.813 L90,31.125 L89.813,30.313 L89.125,30 L88.313,29.813 L88,29.125 L86.688,28.313 L81.875,28 L76.188,28.188 L74,28.875 L73.813,29.688 L73.125,30 L72.313,30.188 L72,30.875 L71.813,31.688 L71.125,32 L70.313,33.125 L70,37.25 L70.188,42.125 L70.875,44 L71.688,44.375 L72,45.75 L72.188,47.375 L72.875,48 L73.688,48.375 L74,49.75 L74.188,51.375 L74.875,52 L75.688,52.188 L76,52.875 L76.188,53.688 L76.875,54 L77.688,54.375 L78,55.75 L78.188,57.375 L78.875,58 L79.688,58.188 L80,58.875 L80.188,59.688 L80.875,60 L81.688,60.188 L82,60.875 L82.188,61.688 L82.875,62 L83.688,62.188 L84,62.875 L84.188,63.688 L84.875,64 L85.688,64.188 L86,64.875 L86.188,65.688 L86.875,66 L87.688,66.188 L88,66.875 L88.188,67.688 L88.875,68 L89.688,68.188 L90,68.875 L90.375,69.688 L91.75,70 L93.375,70.188 L94,70.875 L94.188,71.688 L94.875,72 L95.688,72.188 L96,72.875 L96.375,73.688 L97.75,74 L99.375,74.188 L100,74.875 L100.188,75.688 L100.875,76 L101.688,76.188 L102,76.875 L102.375,77.688 L103.75,78 L105.375,78.188 L106,78.875 L106.375,79.688 L107.75,80 L109.375,80.375 L110,81.75 L109.438,83.375 L107.375,84 L104.938,84.188 L104,84.875 L103.438,85.688 L101.375,86 L98.938,86.188 L98,86.875 L97.438,87.688 L95.375,88 L92.938,88.188 L92,88.875 L91.25,89.688 L88.5,90 L85.25,89.813 L84,89.125 L83.625,88.313 L82.25,88 L80.625,87.813 L80,87.125 L79.625,86.313 L78.25,86 L76.625,85.813 L76,85.125 L75.813,84.313 L75.125,84 L74.313,83.813 L74,83.125 L73.813,82.313 L73.125,82 L72.313,81.813 L72,81.125 L71.813,80.313 L71.125,80 L70.313,79.813 L70,79.125 L69.813,78.313 L69.125,78 L68.313,77.813 L68,77.125 L67.813,76.313 L67.125,76 L66.313,75.813 L66,75.125 L65.813,74.313 L65.125,74 L64.313,73.813 L64,73.125 L63.813,72.313 L63.125,72 L62.313,71.625 L62,70.25 L61.813,68.625 L61.125,68 L60.313,67.813 L60,67.125 L59.813,66.313 L59.125,66 L58.313,65.625 L58,64.25 L57.813,62.625 L57.125,62 L56.313,61.625 L56,60.25 L55.813,58.625 L55.125,58 L54.313,57.625 L54,56.25 L53.813,54.625 L53.125,54 L52.313,53.25 L52,50.5 L51.813,47.25 L51.125,46 L50.313,45.813 L50,45.125 L49.813,44.313 L49.125,44 L48.313,43.813 L48,43.125 L47.438,42.313 L45.375,42 L42.938,41.813 L42,41.125 L41.813,40.313 L41.125,40 L40.313,40.188 L40,40.875 L39.438,41.688 L37.375,42 L34.938,42.188 L34,42.875 L33.813,43.688 L33.125,44 L32.313,44.188 L32,44.875 L31.813,45.688 L31.125,46 L30.313,46.375 L30,47.75 L29.813,49.375 L29.125,50 L28.313,50.563 L28,52.625 L28.188,55.063 L28.875,56 L29.688,56.563 L30,58.625 L30.188,61.063 L30.875,62 L31.688,62.375 L32,63.75 L32.188,65.375 L32.875,66 L33.688,66.375 L34,67.75 L34.188,69.375 L34.875,70 L35.688,70.188 L36,70.875 L36.188,71.688 L36.875,72 L37.688,72.188 L38,72.875 L38.188,73.688 L38.875,74 L39.688,74.188 L40,74.875 L40.188,75.688 L40.875,76 L41.688,76.188 L42,76.875 L42.188,77.688 L42.875,78 L43.688,78.188 L44,78.875 L44.188,79.688 L44.875,80 L45.688,80.188 L46,80.875 L46.188,81.688 L46.875,82 L47.688,82.188 L48,82.875 L48.188,83.688 L48.875,84 L49.688,84.188 L50,84.875 L50.375,85.688 L51.75,86 L53.375,86.188 L54,86.875 L54.188,87.688 L54.875,88 L55.688,88.188 L56,88.875 L56.375,89.688 L57.75,90 L59.375,90.188 L60,90.875 L60.375,91.688 L61.75,92 L63.375,92.188 L64,92.875 L64.375,93.688 L65.75,94 L67.375,94.188 L68,94.875 L67.813,95.688 L67.125,96 L66.313,96.188 L66,96.875 L65.063,97.688 L61.625,98 L57.563,97.813 L56,97.125 L55.25,96.313 L52.5,96 L49.25,95.813 L48,95.125 L47.625,94.313 L46.25,94 L44.625,93.813 L44,93.125 L43.625,92.313 L42.25,92 L40.625,91.813 L40,91.125 L39.625,90.313 L38.25,90 L36.625,89.813 L36,89.125 L35.813,88.313 L35.125,88 L34.313,87.813 L34,87.125 L33.813,86.313 L33.125,86 L32.313,85.813 L32,85.125 L31.625,84.313 L30.25,84 L28.625,83.813 L28,83.125 L27.813,82.313 L27.125,82 L26.313,81.813 L26,81.125 L25.813,80.313 L25.125,80 L24.313,79.813 L24,79.125 L23.813,78.313 L23.125,78 L22.313,77.813 L22,77.125 L21.813,76.313 L21.125,76 L20.313,75.813 L20,75.125 L19.813,74.313 L19.125,74 L18.313,73.813 L18,73.125 L17.813,72.313 L17.125,72 L16.313,71.813 L16,71.125 L15.813,70.313 L15.125,70 L14.313,69.813 L14,69.125 L13.813,68.313 L13.125,68 L12.313,67.625 L12,66.25 L11.813,64.625 L11.125,64 L10.313,63.813 L10,63.125 L9.813,62.313 L9.125,62 L8.313,61.625 L8,60.25 L7.813,58.625 L7.125,58 L6.313,57.625 L6,56.25 L5.813,54.625 L5.125,54 L4.313,52.313 L4,46.125 L4.188,38.813 L4.875,36 L5.688,35.625 L6,34.25 L6.188,32.625 L6.875,32 L7.688,31.813 L8,31.125 L8.188,30.313 L8.875,30 L9.688,29.813 L10,29.125 L10.188,28.313 L10.875,28 L11.688,27.813 L12,27.125 L12.188,26.313 L12.875,26 L13.688,25.813 L14,25.125 L14.188,24.313 L14.875,24 L15.688,23.813 L16,23.125 L16.563,22.313 L18.625,22 L21.063,21.813 L22,21.125 L22.938,20.313 L26.375,20 L30.438,20.188 L32,20.875 L32.375,21.688 L33.75,22 L35.375,22.188 L36,22.875 L36.375,23.688 L37.75,24 L39.375,24.188 L40,24.875 L40.188,25.688 L40.875,26 L41.688,26.188 L42,26.875 L42.188,27.688 L42.875,28 L43.688,28.375 L44,29.75 L44.188,31.375 L44.875,32 L45.688,32.188 L46,32.875 L46.188,33.688 L46.875,34 L47.688,34.375 L48,35.75 L48.188,37.375 L48.875,38 L49.688,38.375 L50,39.75 L50.375,41.375 L51.75,42 L53.375,41.25 L54,38.5 L53.813,35.25 L53.125,34 L52.313,33.625 L52,32.25 L51.813,30.625 L51.125,30 L50.313,29.625 L50,28.25 L49.813,26.625 L49.125,26 L48.313,25.813 L48,25.125 L47.813,24.313 L47.125,24 L46.313,23.813 L46,23.125 L45.813,22.313 L45.125,22 L44.313,21.813 L44,21.125 L43.813,20.313 L43.125,20 L42.313,19.813 L42,19.125 L42.75,18.313 L45.5,18 L48.75,18.188 L50,18.875 L50.563,19.688 L52.625,20 L55.063,20.188 L56,20.875 L56.188,21.688 L56.875,22 L57.688,22.188 L58,22.875 L58.375,23.688 L59.75,24 L61.375,24.188 L62,24.875 L62.188,25.688 L62.875,26 L63.688,26.188 L64,26.875 L64.188,27.688 L64.875,28 L65.688,28.375 L66,29.75 L66.188,31.375 L66.875,32 L67.688,31.25 L68,28.5 L68.188,25.25 L68.875,24 L69.688,23.25 L70,20.5 L70.188,17.25 L70.875,16 L71.688,15.813 L72,15.125 L72.188,14.313 L72.875,14 L73.688,13.625 L74,12.25 L74.188,10.625 L74.875,10 L75.688,9.813 L76,9.125 L76.375,8.313 L77.75,8 L79.375,7.813 L80,7.125 L80.375,6.313 L81.75,6 L83.375,5.813 L84,5.125 L85.5,4.313 Z";
   const mandarinTitles={"en":{"w":523,"h":31,"d":"M5,0 L6,0 L6,1 L7,1 L7,2 L9,2 L9,1 L11,1 L11,0 L37,0 L37,1 L39,1 L39,2 L40,2 L40,3 L41,3 L41,5 L42,5 L42,30 L41,30 L41,31 L35,31 L35,30 L34,30 L34,9 L33,9 L33,7 L26,7 L26,8 L25,8 L25,30 L24,30 L24,31 L18,31 L18,30 L17,30 L17,9 L16,9 L16,7 L9,7 L9,8 L8,8 L8,30 L7,30 L7,31 L0,31 L0,3 L1,3 L1,2 L2,2 L2,1 L5,1 ZM60,0 L68,0 L68,1 L69,1 L69,2 L70,2 L70,4 L71,4 L71,6 L72,6 L72,8 L73,8 L73,10 L74,10 L74,12 L75,12 L75,14 L76,14 L76,16 L77,16 L77,18 L78,18 L78,20 L79,20 L79,22 L80,22 L80,24 L81,24 L81,26 L82,26 L82,28 L83,28 L83,30 L82,30 L82,31 L75,31 L75,30 L74,30 L74,29 L73,29 L73,27 L72,27 L72,25 L71,25 L71,23 L70,23 L70,21 L69,21 L69,18 L68,18 L68,16 L67,16 L67,14 L66,14 L66,12 L65,12 L65,9 L64,9 L64,8 L63,8 L63,9 L62,9 L62,11 L61,11 L61,13 L60,13 L60,15 L59,15 L59,17 L58,17 L58,19 L67,19 L67,20 L68,20 L68,21 L67,21 L67,23 L66,23 L66,24 L65,24 L65,25 L54,25 L54,27 L53,27 L53,29 L52,29 L52,30 L51,30 L51,31 L45,31 L45,30 L44,30 L44,28 L45,28 L45,27 L46,27 L46,24 L47,24 L47,23 L48,23 L48,20 L49,20 L49,19 L50,19 L50,16 L51,16 L51,15 L52,15 L52,12 L53,12 L53,10 L54,10 L54,8 L55,8 L55,6 L56,6 L56,4 L57,4 L57,2 L58,2 L58,1 L60,1 ZM96,0 L108,0 L108,1 L110,1 L110,2 L111,2 L111,30 L110,30 L110,31 L105,31 L105,30 L104,30 L104,8 L103,8 L103,7 L94,7 L94,8 L93,8 L93,30 L92,30 L92,31 L86,31 L86,30 L85,30 L85,5 L86,5 L86,3 L87,3 L87,2 L88,2 L88,1 L96,1 ZM122,0 L124,0 L124,1 L125,1 L125,2 L127,2 L127,1 L129,1 L129,0 L141,0 L141,1 L143,1 L143,2 L145,2 L145,3 L146,3 L146,5 L147,5 L147,6 L148,6 L148,8 L149,8 L149,10 L150,10 L150,14 L151,14 L151,19 L150,19 L150,22 L149,22 L149,24 L148,24 L148,26 L147,26 L147,27 L146,27 L146,28 L145,28 L145,29 L143,29 L143,30 L142,30 L142,31 L118,31 L118,30 L117,30 L117,3 L118,3 L118,2 L119,2 L119,1 L122,1 ZM167,0 L175,0 L175,1 L176,1 L176,2 L177,2 L177,4 L178,4 L178,6 L179,6 L179,8 L180,8 L180,10 L181,10 L181,12 L182,12 L182,14 L183,14 L183,16 L184,16 L184,18 L185,18 L185,20 L186,20 L186,22 L187,22 L187,24 L188,24 L188,26 L189,26 L189,28 L190,28 L190,30 L189,30 L189,31 L182,31 L182,30 L181,30 L181,29 L180,29 L180,27 L179,27 L179,25 L178,25 L178,23 L177,23 L177,20 L175,20 L175,21 L174,21 L174,23 L173,23 L173,24 L172,24 L172,25 L161,25 L161,27 L160,27 L160,28 L159,28 L159,30 L158,30 L158,31 L152,31 L152,30 L151,30 L151,28 L152,28 L152,27 L153,27 L153,24 L154,24 L154,23 L155,23 L155,20 L156,20 L156,19 L157,19 L157,16 L158,16 L158,14 L159,14 L159,12 L160,12 L160,10 L161,10 L161,8 L162,8 L162,6 L163,6 L163,4 L164,4 L164,2 L165,2 L165,1 L167,1 ZM198,0 L200,0 L200,1 L202,1 L202,2 L203,2 L203,1 L205,1 L205,0 L219,0 L219,1 L221,1 L221,2 L222,2 L222,4 L223,4 L223,12 L222,12 L222,14 L221,14 L221,15 L220,15 L220,16 L215,16 L215,19 L216,19 L216,20 L217,20 L217,21 L218,21 L218,23 L219,23 L219,25 L220,25 L220,26 L221,26 L221,27 L222,27 L222,29 L223,29 L223,30 L222,30 L222,31 L215,31 L215,30 L214,30 L214,29 L213,29 L213,28 L212,28 L212,27 L211,27 L211,25 L210,25 L210,24 L209,24 L209,23 L208,23 L208,21 L207,21 L207,20 L206,20 L206,19 L205,19 L205,17 L204,17 L204,16 L203,16 L203,15 L202,15 L202,16 L201,16 L201,30 L200,30 L200,31 L195,31 L195,30 L194,30 L194,3 L195,3 L195,2 L196,2 L196,1 L198,1 ZM231,0 L235,0 L235,1 L236,1 L236,2 L237,2 L237,30 L236,30 L236,31 L229,31 L229,30 L228,30 L228,3 L229,3 L229,2 L230,2 L230,1 L231,1 ZM252,0 L265,0 L265,1 L266,1 L266,2 L267,2 L267,31 L260,31 L260,8 L259,8 L259,7 L249,7 L249,30 L248,30 L248,31 L242,31 L242,30 L241,30 L241,4 L242,4 L242,3 L243,3 L243,2 L244,2 L244,1 L249,1 L249,2 L250,2 L250,1 L252,1 ZM309,0 L318,0 L318,1 L319,1 L319,2 L320,2 L320,4 L321,4 L321,6 L322,6 L322,8 L323,8 L323,10 L324,10 L324,12 L325,12 L325,14 L326,14 L326,16 L327,16 L327,18 L328,18 L328,20 L329,20 L329,22 L330,22 L330,24 L331,24 L331,26 L332,26 L332,28 L333,28 L333,31 L325,31 L325,30 L324,30 L324,29 L323,29 L323,27 L322,27 L322,25 L321,25 L321,23 L320,23 L320,20 L319,20 L319,19 L318,19 L318,16 L317,16 L317,14 L316,14 L316,11 L315,11 L315,10 L314,10 L314,8 L313,8 L313,9 L312,9 L312,11 L311,11 L311,13 L310,13 L310,15 L309,15 L309,18 L308,18 L308,19 L317,19 L317,20 L318,20 L318,21 L317,21 L317,23 L316,23 L316,24 L314,24 L314,25 L304,25 L304,27 L303,27 L303,29 L302,29 L302,30 L301,30 L301,31 L295,31 L295,30 L294,30 L294,29 L295,29 L295,26 L296,26 L296,24 L297,24 L297,22 L298,22 L298,21 L299,21 L299,18 L300,18 L300,17 L301,17 L301,14 L302,14 L302,13 L303,13 L303,10 L304,10 L304,9 L305,9 L305,6 L306,6 L306,5 L307,5 L307,2 L308,2 L308,1 L309,1 ZM340,0 L344,0 L344,1 L345,1 L345,30 L344,30 L344,31 L337,31 L337,2 L338,2 L338,1 L340,1 ZM357,0 L359,0 L359,1 L360,1 L360,2 L361,2 L361,1 L363,1 L363,0 L378,0 L378,1 L379,1 L379,2 L380,2 L380,4 L381,4 L381,13 L380,13 L380,15 L378,15 L378,16 L373,16 L373,17 L374,17 L374,19 L375,19 L375,21 L376,21 L376,22 L377,22 L377,24 L378,24 L378,25 L379,25 L379,27 L380,27 L380,28 L381,28 L381,30 L380,30 L380,31 L373,31 L373,30 L372,30 L372,29 L371,29 L371,28 L370,28 L370,26 L369,26 L369,25 L368,25 L368,24 L367,24 L367,22 L366,22 L366,21 L365,21 L365,19 L364,19 L364,18 L363,18 L363,16 L362,16 L362,15 L361,15 L361,12 L372,12 L372,6 L360,6 L360,30 L359,30 L359,31 L354,31 L354,30 L352,30 L352,5 L353,5 L353,2 L354,2 L354,1 L357,1 ZM419,0 L423,0 L423,1 L424,1 L424,30 L423,30 L423,31 L416,31 L416,2 L417,2 L417,1 L419,1 ZM438,0 L439,0 L439,1 L440,1 L440,2 L442,2 L442,1 L444,1 L444,0 L456,0 L456,1 L458,1 L458,2 L459,2 L459,30 L458,30 L458,31 L452,31 L452,30 L451,30 L451,7 L441,7 L441,9 L440,9 L440,31 L434,31 L434,30 L433,30 L433,4 L434,4 L434,3 L435,3 L435,2 L436,2 L436,1 L438,1 ZM470,0 L471,0 L471,1 L472,1 L472,3 L473,3 L473,2 L474,2 L474,1 L476,1 L476,0 L489,0 L489,1 L490,1 L490,3 L489,3 L489,4 L488,4 L488,5 L487,5 L487,6 L472,6 L472,12 L490,12 L490,15 L489,15 L489,17 L487,17 L487,18 L472,18 L472,25 L490,25 L490,28 L489,28 L489,29 L488,29 L488,30 L487,30 L487,31 L465,31 L465,30 L464,30 L464,5 L465,5 L465,3 L466,3 L466,2 L467,2 L467,1 L470,1 ZM500,0 L522,0 L522,1 L523,1 L523,3 L522,3 L522,4 L521,4 L521,5 L520,5 L520,6 L503,6 L503,7 L502,7 L502,11 L503,11 L503,12 L504,12 L504,13 L520,13 L520,14 L522,14 L522,29 L521,29 L521,30 L520,30 L520,31 L496,31 L496,25 L515,25 L515,24 L516,24 L516,18 L498,18 L498,17 L496,17 L496,3 L497,3 L497,2 L498,2 L498,1 L500,1 ZM390,1 L395,1 L395,25 L410,25 L410,29 L408,29 L408,30 L407,30 L407,31 L388,31 L388,30 L387,30 L387,4 L388,4 L388,2 L390,2 ZM127,6 L126,6 L126,7 L125,7 L125,25 L138,25 L138,24 L139,24 L139,23 L140,23 L140,22 L141,22 L141,20 L142,20 L142,11 L141,11 L141,9 L140,9 L140,8 L139,8 L139,7 L137,7 L137,6 ZM203,6 L202,6 L202,7 L201,7 L201,11 L202,11 L202,12 L213,12 L213,11 L214,11 L214,7 L213,7 L213,6 ZM171,8 L170,8 L170,9 L169,9 L169,10 L168,10 L168,13 L167,13 L167,15 L166,15 L166,17 L165,17 L165,19 L174,19 L174,20 L175,20 L175,19 L176,19 L176,18 L175,18 L175,16 L174,16 L174,14 L173,14 L173,12 L172,12 L172,9 L171,9 Z"},"zh":{"w":520,"h":73,"d":"M11,0 L22,0 L22,1 L23,1 L23,2 L24,2 L24,3 L25,3 L25,4 L27,4 L27,5 L64,5 L64,3 L66,3 L66,2 L67,2 L67,1 L68,1 L68,0 L79,0 L79,2 L78,2 L78,5 L90,5 L90,6 L91,6 L91,7 L90,7 L90,8 L89,8 L89,9 L88,9 L88,10 L87,10 L87,11 L84,11 L84,12 L1,12 L1,11 L0,11 L0,9 L1,9 L1,7 L2,7 L2,6 L3,6 L3,5 L11,5 ZM198,0 L209,0 L209,5 L233,5 L233,7 L232,7 L232,9 L231,9 L231,10 L230,10 L230,11 L228,11 L228,12 L226,12 L226,13 L171,13 L171,12 L170,12 L170,10 L171,10 L171,8 L172,8 L172,7 L173,7 L173,5 L193,5 L193,4 L194,4 L194,3 L195,3 L195,2 L196,2 L196,1 L198,1 ZM470,0 L482,0 L482,3 L483,3 L483,4 L512,4 L512,5 L515,5 L515,6 L517,6 L517,7 L518,7 L518,8 L519,8 L519,9 L520,9 L520,19 L505,19 L505,13 L504,13 L504,12 L447,12 L447,13 L446,13 L446,17 L445,17 L445,19 L430,19 L430,7 L431,7 L431,6 L432,6 L432,5 L435,5 L435,4 L467,4 L467,3 L468,3 L468,2 L469,2 L469,1 L470,1 ZM160,1 L166,1 L166,2 L167,2 L167,3 L166,3 L166,5 L165,5 L165,7 L164,7 L164,10 L163,10 L163,12 L162,12 L162,72 L161,72 L161,73 L150,73 L150,72 L149,72 L149,31 L148,31 L148,30 L144,30 L144,29 L143,29 L143,28 L144,28 L144,27 L145,27 L145,25 L146,25 L146,22 L147,22 L147,20 L148,20 L148,17 L149,17 L149,15 L150,15 L150,12 L151,12 L151,10 L152,10 L152,8 L153,8 L153,7 L154,7 L154,5 L155,5 L155,4 L156,4 L156,3 L158,3 L158,2 L160,2 ZM297,1 L304,1 L304,2 L305,2 L305,5 L322,5 L322,6 L324,6 L324,7 L326,7 L326,8 L327,8 L327,10 L328,10 L328,32 L329,32 L329,33 L330,33 L330,34 L331,34 L331,35 L332,35 L332,40 L331,40 L331,42 L329,42 L329,44 L328,44 L328,73 L317,73 L317,72 L316,72 L316,43 L314,43 L314,42 L312,42 L312,44 L311,44 L311,60 L310,60 L310,62 L308,62 L308,63 L306,63 L306,43 L305,43 L305,42 L301,42 L301,44 L300,44 L300,69 L299,69 L299,71 L298,71 L298,72 L297,72 L297,73 L285,73 L285,69 L286,69 L286,68 L287,68 L287,65 L288,65 L288,43 L287,43 L287,42 L286,42 L286,41 L285,41 L285,34 L286,34 L286,33 L288,33 L288,9 L289,9 L289,6 L290,6 L290,5 L291,5 L291,4 L292,4 L292,3 L295,3 L295,2 L297,2 ZM350,1 L360,1 L360,2 L361,2 L361,6 L377,6 L377,10 L376,10 L376,11 L375,11 L375,12 L374,12 L374,13 L371,13 L371,14 L337,14 L337,13 L336,13 L336,10 L337,10 L337,9 L338,9 L338,7 L340,7 L340,6 L347,6 L347,5 L348,5 L348,4 L349,4 L349,2 L350,2 ZM301,15 L300,15 L300,33 L306,33 L306,20 L311,20 L311,32 L310,32 L310,33 L316,33 L316,15 ZM4,16 L91,16 L91,17 L92,17 L92,18 L91,18 L91,20 L90,20 L90,21 L89,21 L89,22 L88,22 L88,23 L86,23 L86,24 L53,24 L53,46 L55,46 L55,47 L92,47 L92,49 L91,49 L91,50 L90,50 L90,52 L88,52 L88,53 L87,53 L87,54 L53,54 L53,59 L54,59 L54,60 L92,60 L92,62 L91,62 L91,64 L90,64 L90,65 L89,65 L89,66 L87,66 L87,67 L54,67 L54,68 L53,68 L53,73 L38,73 L38,72 L37,72 L37,68 L36,68 L36,67 L0,67 L0,64 L1,64 L1,63 L2,63 L2,61 L4,61 L4,60 L36,60 L36,59 L37,59 L37,54 L0,54 L0,51 L1,51 L1,50 L2,50 L2,48 L4,48 L4,47 L35,47 L35,46 L37,46 L37,24 L0,24 L0,20 L1,20 L1,19 L2,19 L2,18 L3,18 L3,17 L4,17 ZM455,18 L470,18 L470,19 L471,19 L471,20 L469,20 L469,21 L468,21 L468,22 L467,22 L467,23 L466,23 L466,24 L464,24 L464,25 L463,25 L463,26 L462,26 L462,27 L461,27 L461,28 L460,28 L460,29 L459,29 L459,30 L457,30 L457,31 L456,31 L456,32 L455,32 L455,33 L454,33 L454,34 L437,34 L437,33 L435,33 L435,32 L436,32 L436,31 L438,31 L438,30 L439,30 L439,29 L441,29 L441,28 L442,28 L442,27 L443,27 L443,26 L445,26 L445,25 L446,25 L446,24 L448,24 L448,23 L449,23 L449,22 L450,22 L450,21 L452,21 L452,20 L454,20 L454,19 L455,19 ZM482,18 L495,18 L495,24 L496,24 L496,25 L497,25 L497,26 L520,26 L520,28 L519,28 L519,29 L518,29 L518,31 L517,31 L517,32 L516,32 L516,33 L514,33 L514,34 L512,34 L512,35 L484,35 L484,34 L483,34 L483,33 L482,33 L482,30 L481,30 L481,19 L482,19 ZM175,19 L233,19 L233,21 L232,21 L232,23 L231,23 L231,24 L230,24 L230,25 L229,25 L229,26 L171,26 L171,24 L172,24 L172,22 L173,22 L173,21 L174,21 L174,20 L175,20 ZM340,21 L366,21 L366,22 L370,22 L370,23 L371,23 L371,24 L372,24 L372,25 L373,25 L373,27 L374,27 L374,30 L375,30 L375,63 L376,63 L376,64 L379,64 L379,66 L380,66 L380,67 L379,67 L379,69 L378,69 L378,70 L377,70 L377,71 L375,71 L375,72 L374,72 L374,73 L361,73 L361,72 L360,72 L360,29 L350,29 L350,30 L349,30 L349,64 L348,64 L348,67 L347,67 L347,70 L346,70 L346,71 L345,71 L345,73 L332,73 L332,70 L333,70 L333,68 L334,68 L334,65 L335,65 L335,63 L336,63 L336,25 L337,25 L337,23 L338,23 L338,22 L340,22 ZM13,28 L24,28 L24,29 L25,29 L25,31 L26,31 L26,32 L27,32 L27,33 L28,33 L28,35 L29,35 L29,36 L30,36 L30,37 L31,37 L31,39 L32,39 L32,40 L33,40 L33,41 L34,41 L34,43 L23,43 L23,41 L22,41 L22,40 L21,40 L21,39 L19,39 L19,38 L18,38 L18,39 L17,39 L17,40 L16,40 L16,41 L15,41 L15,43 L3,43 L3,41 L4,41 L4,39 L5,39 L5,38 L6,38 L6,36 L7,36 L7,35 L8,35 L8,33 L9,33 L9,32 L10,32 L10,31 L11,31 L11,30 L12,30 L12,29 L13,29 ZM67,28 L77,28 L77,29 L78,29 L78,30 L79,30 L79,31 L80,31 L80,32 L81,32 L81,34 L82,34 L82,35 L83,35 L83,37 L84,37 L84,38 L85,38 L85,39 L86,39 L86,40 L87,40 L87,43 L77,43 L77,42 L76,42 L76,41 L75,41 L75,39 L73,39 L73,38 L72,38 L72,39 L70,39 L70,41 L69,41 L69,42 L68,42 L68,43 L57,43 L57,40 L58,40 L58,38 L59,38 L59,37 L60,37 L60,35 L61,35 L61,34 L62,34 L62,33 L63,33 L63,32 L64,32 L64,31 L65,31 L65,30 L66,30 L66,29 L67,29 ZM175,32 L233,32 L233,35 L232,35 L232,36 L231,36 L231,37 L230,37 L230,38 L229,38 L229,39 L225,39 L225,40 L173,40 L173,39 L171,39 L171,37 L172,37 L172,35 L173,35 L173,34 L174,34 L174,33 L175,33 ZM438,40 L519,40 L519,41 L520,41 L520,43 L519,43 L519,44 L518,44 L518,45 L517,45 L517,46 L516,46 L516,47 L515,47 L515,48 L512,48 L512,49 L484,49 L484,51 L483,51 L483,62 L484,62 L484,63 L519,63 L519,64 L520,64 L520,67 L519,67 L519,68 L518,68 L518,69 L517,69 L517,70 L516,70 L516,71 L514,71 L514,72 L513,72 L513,73 L434,73 L434,72 L433,72 L433,70 L434,70 L434,68 L435,68 L435,67 L436,67 L436,66 L437,66 L437,65 L438,65 L438,64 L440,64 L440,63 L468,63 L468,50 L467,50 L467,49 L434,49 L434,48 L433,48 L433,46 L434,46 L434,45 L435,45 L435,43 L436,43 L436,42 L437,42 L437,41 L438,41 ZM172,46 L229,46 L229,47 L231,47 L231,49 L232,49 L232,72 L231,72 L231,73 L172,73 L172,72 L171,72 L171,47 L172,47 ZM186,54 L185,54 L185,65 L217,65 L217,64 L218,64 L218,61 L219,61 L219,55 L218,55 L218,54 Z"}};
  function fatChinese(position,top,height,scale,red){
     // Source-pixel brush contours. Fit each glyph separately to the ATR artwork.
     const letters=[
      // 遠
      [38,30,110,65,[
       'M38 46Q45 43 57 40Q54 47 42 50Z M39 58L56 53Q55 59 43 63Z M41 72L59 65Q57 72 42 76Z',
       'M41 86Q50 83 59 77Q66 87 112 87Q137 88 148 82Q146 96 124 94Q76 93 60 85Q53 83 43 94Z',
       'M74 35L96 34L97 30L103 33Q113 34 125 32L120 37L101 38L100 43L132 39L129 44Q78 48 68 52L66 46L94 44L95 39L77 39Z',
       'M94 46L99 44L97 55Q107 52 113 46L117 50Q110 57 97 59L95 73L107 68Q98 79 82 82L81 78Q91 76 90 70L90 61L74 62Q76 57 91 56Z',
       'M65 69Q76 69 91 62L88 68Q74 78 65 69Z M118 59L124 53L128 56L123 63Z M103 65Q107 61 114 65Q130 73 139 66Q139 81 122 75Q112 69 103 65Z']],
      // 東
      [168,33,104,65,[
       'M189 39L216 38L218 33L224 38L253 39L250 44Q220 42 191 44Z',
       'M186 47Q220 50 253 47L250 70Q219 67 189 70Z M193 52L194 57L245 56L246 52Z M194 60L195 66L244 65L245 60Z',
       'M216 38L222 40L222 98Q211 97 201 91L216 92Z',
       'M204 68L211 69Q198 93 180 94Q172 94 168 86Q193 89 204 68Z M225 69L232 68Q254 87 272 85Q265 98 254 92Q245 88 225 69Z']],
      // 航
      [296,39,107,61,[
       'M308 45Q315 41 320 45L345 46Q342 50 315 51Z M310 57L346 56L342 100L334 90Q339 86 338 61L318 62Q316 92 300 98L296 90Q310 88 310 57Z',
       'M298 71L347 68L345 74L301 76Z','M323 60L329 60L327 92L321 86Z','M316 78L323 81L320 86L314 83Z',
       'M349 49L369 47L367 39L377 47L397 47L394 52Q371 51 350 55Z',
       'M354 62Q370 62 384 59Q378 101 403 86Q399 101 386 97Q374 94 378 66L361 67Q360 90 347 94Q356 81 354 62Z']],
      // 空
      [430,44,104,57,[
       'M441 63Q441 51 448 50L475 52L478 44L486 52L520 51Q527 53 520 65L515 58L450 56Z',
       'M430 67Q454 73 466 57L471 59Q451 87 430 67Z M489 62L494 60Q515 75 534 69Q530 83 507 74Q496 70 489 62Z',
       'M451 79Q474 75 513 79L508 83L486 82L485 92Q519 96 532 92Q529 103 513 100Q462 91 436 99Q439 89 478 91L478 82L454 83Z']],
      // 公
      [558,45,101,62,[
       'M558 66Q579 70 590 46Q596 43 599 47Q591 63 574 74Q563 74 558 66Z M617 50Q621 43 626 48Q629 68 659 68Q652 79 642 74Q621 63 617 50Z',
       'M585 89Q595 81 604 64Q610 61 610 68L594 89Q604 105 622 90L613 75L618 73Q633 87 630 93L608 107Q593 102 585 94Z']],
      // 司
      [682,50,91,57,[
       'M692 51Q731 50 773 55L766 98Q764 107 756 107Q748 105 741 95Q760 103 759 93L763 61Q752 55 695 59Z',
       'M682 66Q704 63 753 67L750 73L683 72Z M694 79L741 79L733 99L694 98Z M701 84L702 93L727 93L731 85Z']]
     ];
     const stations=[.194,.216,.2395,.264,.2875,.3085];
     letters.forEach(([x,y,w,h,strokes],i)=>{
      const width=[70,68,71,70,66,63][i]*scale;
      g.save();g.translate(position(stations[i])-width/2,top);
      g.scale(width/w,height/h);g.translate(-x,-y);g.fillStyle=red;
      for(const d of strokes)g.fill(new Path2D(d),'evenodd');
      g.restore();
     });
  }
  if(['uni','mandarin','fat','transasia'].includes(livery)&&acType==='atr'&&tailSide==='skin'){
   const atrW=Math.min(4096,texMaxW),atrH=atrW/2;
   cv.width=atrW;cv.height=atrH;
   g.setTransform(atrW/4096,0,0,atrH/2048,0,0);
   for(const port of [true,false]){
    const X=x=>{const u=(1.90-x)/3.84;return (port?u:1-u)*4096;},Y=y=>(port?0:1024)+(1.10-y)*1024,T=t=>1.885-3.77*t;
    const path=(color,commands)=>{g.fillStyle=color;g.beginPath();for(const [op,...v]of commands){const pts=[];for(let i=0;i<v.length;i+=2)pts.push(X(v[i]),Y(v[i+1]));g[op](...pts);}g.closePath();g.fill();};
    const bodyPath=(color,commands)=>path(color,commands.map(([op,...v])=>[op,...v.map((n,i)=>i%2?n:T(n))]));
    g.save();g.beginPath();g.rect(0,port?0:1024,4096,1024);g.clip();g.fillStyle='#f5f6f3';g.fillRect(0,port?0:1024,4096,1024);
    if(livery==='transasia'){
     // Keep the fin, dorsal fillet and rudder aligned across the skin atlas.
     path('#ef4018',[['moveTo',-1.94,.458],['lineTo',-1.10,.458],['lineTo',-.686,.493],['lineTo',-1.50,1.1],['lineTo',-1.94,1.1]]);
     path('#f5f6f3',[['moveTo',-1.675,1.08],['lineTo',-1.583,1.011],['lineTo',-1.47,1.011],['lineTo',-1.47,1.08]]);
     // Leave the separate dorsal fuselage UV island white.
     // One continuous strip per colour in the upper cabin's angular UV island.
     if(port)for(const [i,color] of ['#ef4931','#a18246','#331843'].entries()){
      const t=.567+i*.024;
      bodyPath(color,[
       ['moveTo',t,.665],['lineTo',t+.012,.665],
       ['bezierCurveTo',t+.023,.715,t+.046,.774,t+.046,.8],
       ['bezierCurveTo',t+.046,.826,t+.023,.885,t+.012,.935],
       ['lineTo',t,.935],
       ['bezierCurveTo',t+.011,.885,t+.0385,.826,t+.0385,.8],
       ['bezierCurveTo',t+.0385,.774,t+.011,.715,t,.665]
      ]);
     }
     // Trace in the port photograph's coordinates, reflecting only the emblem.
     g.save();g.translate(X(-1.585),Y(.721));g.scale(port?1.98:-1.98,1.78);g.translate(-223,-278);
     const emblem=d=>g.fill(new Path2D(d));
     g.fillStyle='#d8b55c';
     emblem('M152 276C153 227 181 193 216 193C262 193 284 232 281 278C279 323 250 352 214 350C173 348 149 316 152 276Z');
     g.fillStyle='#100d24';
     // Outer curl, hooked snout and the small spiral beside the rudder hinge.
     emblem('M181 237C173 248 158 253 163 235C171 208 191 188 217 190C243 190 259 203 271 223Q277 232 286 234C282 213 303 213 301 230Q300 239 296 233C295 230 299 224 294 222C288 222 290 236 296 242C303 253 295 256 282 245C287 289 278 316 255 337Q249 343 260 345C283 351 277 367 257 369Q235 370 238 359C241 352 256 355 250 363C260 366 269 357 258 353Q249 349 228 355Q220 358 218 348Q194 346 182 328L176 327Q173 311 161 315L157 298Q151 284 155 279L162 272Q164 277 159 282Q156 285 164 306Q173 304 177 308Q181 294 194 290C211 282 199 268 181 277L178 281Q172 277 178 271L180 274Q186 265 201 268Q215 268 214 280C214 295 192 297 194 313C195 328 217 331 230 324C258 310 275 259 249 229L225 230Q211 215 202 221Q211 226 207 231C195 232 194 216 207 215Q213 213 224 219L242 218C217 190 179 203 167 237Q165 246 177 238Z');
     emblem('M176 253Q180 265 188 261Q193 258 197 262Q200 259 204 264C214 269 229 260 224 254Q227 249 229 255C230 265 217 270 207 269C223 274 236 272 237 257Q241 258 238 265Q234 278 211 276L201 282Q201 270 185 269Q171 264 176 253Z');
     g.restore();
    }else if(livery==='fat'){
     // B-28066. Use the same projected heights for rudder, fin, belly and doors.
     const red='#ce1030',stripe=(a,b)=>{g.fillStyle=red;g.fillRect(0,Y(b),4096,Y(a)-Y(b));};
     stripe(.1,.166);stripe(.172,.178);stripe(.184,.187);
     stripe(.591,1.10);stripe(.578,.584);stripe(.568,.572);
     path('#f5f6f3',[['moveTo',-1.63,1.10],['lineTo',-1.58,1.006],['lineTo',-1.45,1.006],['lineTo',-1.45,1.10]]);
     for(const d of [0,.039])bodyPath(red,[
      ['moveTo',.520+d,.271],['bezierCurveTo',.620+d,.296,.611+d,.473,.711+d,.473],
      ['bezierCurveTo',.646+d,.473,.655+d,.296,.520+d,.271]]);
     // Slanted slab lettering on both faces, independent of UV handedness.
     g.save();g.translate(X(port?-1.410:-1.730),Y(.748));g.scale(.96,1.02);g.fillStyle='white';
     g.fill(new Path2D('M0 65L3 56H12L29 10H20L23 1H116L109 21H94L95 12H59L52 31H68L71 25H84L76 47H63L64 41H48L43 56H57L54 65Z'));g.translate(9,0);g.fill(new Path2D('M84 65L87 56H96L145 1H187L201 56H210L207 65H152L155 56H165L163 49H130L124 56H137L134 65Z M140 38H161L157 18Z'),'evenodd');g.translate(9,0);g.fill(new Path2D('M205 22L213 1H313L305 22H289L290 14H273L257 56H271L268 65H207L210 56H223L239 14H222L219 22Z'),'evenodd');g.restore();
    }else if(livery==='mandarin'){
     // B-16851: a narrow royal-blue cabin ribbon opens into the blue fin;
     // the sky-blue lower ribbon is separated by a fine white sweep.
     const blue='#193aa6',cyan='#50b8e6';
     const top=[['moveTo',T(.17),.300],['bezierCurveTo',T(.38),.283,T(.64),.295,T(.78),.375],['bezierCurveTo',T(.80),.386,-1.135,.422,-1.15948,.44078],['bezierCurveTo',-1.28,.55,-1.37,.68,-1.44686,.81353],['bezierCurveTo',-1.493,.90,-1.535,.955,-1.57436,1.01233],['bezierCurveTo',-1.59,1.036,-1.61,1.055,-1.626,1.067],['lineTo',-1.94,1.10],['lineTo',-1.94,.08],['lineTo',T(.17),.08]];path(blue,top);
     const stations=[[0,.370,.334],[.04,.377,.341],[.08,.375,.339],[.12,.352,.317],[.17,.315,.285],[.22,.292,.271],[.30,.284,.276],[.35,.282,.276],[.45,.280,.274],[.55,.282,.276],[.60,.283,.266],[.67,.285,.215],[.80,.318,.260],[1.02,.432,.385]];
     const at=t=>{let i=stations.findIndex(p=>p[0]>=t);i=Math.max(1,i);const a=stations[i-1],b=stations[i],prev=stations[Math.max(0,i-2)],next=stations[Math.min(stations.length-1,i+1)],d=b[0]-a[0],q=(t-a[0])/d,h=q*q*(3-2*q),ma=(b[1]-prev[1])/(b[0]-prev[0]),mb=(next[1]-a[1])/(next[0]-a[0]),upper=(2*q*q*q-3*q*q+1)*a[1]+(q*q*q-2*q*q+q)*d*ma+(-2*q*q*q+3*q*q)*b[1]+(q*q*q-q*q)*d*mb,wa=Math.max(0,a[1]-a[2]-.006),wb=Math.max(0,b[1]-b[2]-.006);return [upper,upper-.006-wa-(wb-wa)*h];};
     const mask=[],stripe=[];for(let i=0;i<=320;i++){const t=1.02*i/320,[upper]=at(t);mask.push([i?'lineTo':'moveTo',t,upper]);stripe.push([i?'lineTo':'moveTo',t,upper-.006]);}mask.push(['lineTo',1.02,.08],['lineTo',0,.08]);bodyPath('#f5f6f3',mask);
     for(let i=320;i>=0;i--){const t=1.02*i/320,[,lower]=at(t);stripe.push(['lineTo',t,lower]);}bodyPath(cyan,stripe);
     bodyPath('#d5d7d6',[['moveTo',0,.24],['bezierCurveTo',.25,.18,.53,.15,.76,.195],['bezierCurveTo',.88,.22,.97,.34,1.02,.385],['lineTo',1.02,.08],['lineTo',0,.08]]);
     path('#aeb2b1',[['moveTo',-1.626,1.067],['lineTo',-1.68,1.067],['lineTo',-1.57436,1.01233],['lineTo',-1.56686,1.01233]]);
     const art=artwork.mandarin,cx=-1.572,cy=.700,w=.315,h=w*art.h/art.w;
     // The paired golden birds keep their forward-facing orientation per side.
     g.save();g.translate(X(cx)-Math.abs(X(cx+w/2)-X(cx-w/2))/2,Y(cy+h/2));g.scale(Math.abs(X(cx+w/2)-X(cx-w/2))/art.w,h*1024/art.h);
     if(!port){g.translate(art.w,0);g.scale(-1,1);}g.fillStyle='#f3c326';g.fill(new Path2D(mandarinBirdPath));g.restore();
    }else{
    // Smooth Bezier fit of the measured reference boundary to the actual fin
    // chord. Avoid interpolating every sample, which adds unwanted inflections.
    const green=[['moveTo',T(.085),.137],['bezierCurveTo',T(.18),.13,T(.24),.18,T(.34),.205],['bezierCurveTo',T(.43),.225,T(.48),.19,-.5122,.1948]];
    green.push(['bezierCurveTo',-1.0226,.2519,-1.08,.37,-1.15948,.44078],['bezierCurveTo',-1.28,.55,-1.37,.68,-1.44686,.81353],['bezierCurveTo',-1.493,.90,-1.535,.955,-1.57436,1.01233],['bezierCurveTo',-1.59,1.036,-1.61,1.055,-1.626,1.067]);
    green.push(['lineTo',-1.94,1.10],['lineTo',-1.94,.08],['lineTo',1.90,.08]);path('#009342',green);
    bodyPath('#219447',[['moveTo',.10,.139],['bezierCurveTo',.22,.154,.27,.273,.395,.276],['bezierCurveTo',.34,.282,.29,.285,.245,.249],['bezierCurveTo',.19,.204,.16,.159,.10,.139]]);
    // One path across the entire body replaces the two mismatched ribbons.
    const ribbon=[[.246,.251,0],[.30,.320,.025],[.37,.355,.053],[.443,.333,.055],[.52,.285,.050],[.60,.235,.030],[.67,.241,.015],[.7367,.294,0]];
    const sample=t=>{let i=ribbon.findIndex(p=>p[0]>=t);i=Math.max(1,i);const a=ribbon[i-1],b=ribbon[i],d=b[0]-a[0],q=(t-a[0])/d,h=q*q*(3-2*q),prev=ribbon[Math.max(0,i-2)],next=ribbon[Math.min(ribbon.length-1,i+1)],ma=(b[1]-prev[1])/(b[0]-prev[0]),mb=(next[1]-a[1])/(next[0]-a[0]);return [(2*q*q*q-3*q*q+1)*a[1]+(q*q*q-2*q*q+q)*d*ma+(-2*q*q*q+3*q*q)*b[1]+(q*q*q-q*q)*d*mb,a[2]+(b[2]-a[2])*h];};
    const band=[];for(let i=0;i<=256;i++){const t=.246+(.7367-.246)*i/256,[c,w]=sample(t);band.push([i?'lineTo':'moveTo',t,c+w/2]);}for(let i=256;i>=0;i--){const t=.246+(.7367-.246)*i/256,[c,w]=sample(t);band.push(['lineTo',t,c-w/2]);}bodyPath('#eb5b0b',band);
    path('#f5f6f3',[['moveTo',-1.72,.45],['lineTo',-1.94,.45],['lineTo',-1.94,.08],['lineTo',-1.60,.08]]);
    const edge=[[1.067,-1.8941],[1.01233,-1.88434],[.93778,-1.85908],[.86323,-1.8344],[.81353,-1.82246],[.76383,-1.80866],[.68928,-1.78157],[.61473,-1.76068],[.56503,-1.74752],[.502905,-1.7274],[.45,-1.714],[.22955,-1.66756]];
    path('#ed6500',[...edge.map(([y,x],i)=>[i?'lineTo':'moveTo',x+.01856,y]),...[...edge].reverse().map(([y,x])=>['lineTo',x-.00464,y])]);
    // Grey leading-edge cap and compass are distinct from the white sweep.
    path('#aeb2b1',[['moveTo',-1.626,1.067],['lineTo',-1.699,1.067],['lineTo',-1.57436,1.01233],['lineTo',-1.56686,1.01233]]);
    g.save();g.translate(X(-1.5757),Y(.68928));g.scale(X(-1.5757-.002485)-X(-1.5757),Y(.68928-.002485)-Y(.68928));g.translate(-426,-250);
    g.fillStyle='#ffffff';g.fill(new Path2D('M426 179 L435 230 L458 218 L446 240 L483 250 L447 260 L459 282 L435 272 L426 322 L416 272 L393 283 L405 260 L368 250 L405 239 L393 218 L417 230 Z'));g.fillRect(412,190,29,1.5);g.restore();
    }
    const label=(s,t,y,w,h,c,font)=>{g.fillStyle=c;g.font=font;g.textAlign='center';g.textBaseline='alphabetic';g.save();g.translate(X(T(t)),Y(y));g.scale(w/2048*3.77/3.84*4096/g.measureText(s).width,h*.180334/128*1024/32);g.fillText(s,0,0);g.restore();};
    if(livery==='transasia'){
     const ink='#17171b';
     // Rectified TransAsia brush lettering, each glyph in a 100 x 60 box.
     const titles=[
      // 復
      'M5 14L25 1Q29 -1 39 0L20 14Z M0 32L22 16Q26 13 37 14L30 19V59H19V29L14 33Z M39 10L52 1H63L61 3H99V7H55L51 10H96V29H57L54 33H93Q101 34 95 39L80 49L99 59H83L72 54Q59 60 40 59V53Q54 53 63 49L50 42H64L72 46L84 37H50L46 40H33L47 26V10Z M58 14V18H86V14Z M58 21V25H86V21Z',
      // 興
      'M1 41H6V5Q6 0 13 0H25V6H16V12H24V18H16V24H25V30H16V41H30V0H68V41H82V30H74V24H82V18H74V12H82V6H74V0H92V41H98V48H81L96 59H79L65 48H37L24 59H7L21 48H1Z M40 5V10H51V15H40V19H52V34H40V41H59V5Z M40 23V30H45V23Z',
      // 航
      'M2 24H7V7Q7 2 13 2H20V0H30V2H41V24H46V30H41V59H24V52H31V30H17V59H7V30H2Z M17 7V24H31V7Z M21 11H29L26 19H18Z M22 34H30L27 44H19Z M47 2H64V0H75V2H94V7H47Z M53 59V18Q53 12 59 12H88V52H98V59H76V18H65V59Z',
      // 空
      'M1 17V6Q1 2 7 2H44V0H56V2H97V17H87V7H12V17Z M11 25Q25 18 29 10H41Q38 19 29 25Z M51 10H63L68 19H81V25H63Q58 25 56 21Z M7 30H91V36H55V51H99V58H2V51H44V36H7Z'
     ];
     g.fillStyle=ink;
     titles.forEach((d,i)=>{
      g.save();g.translate(X(T(.239+i*.026))-37,Y(.402)-44);
      g.scale(.74,44/60);g.fill(new Path2D(d),'evenodd');g.restore();
     });

     label('TransAsia Airways',.301,.263,284,41,ink,'italic bold 32px Arial');
     label('B-22818',.098,.225,115,37,ink,'bold 32px Arial');
     label('B-22818',.795,.311,99,30,ink,'bold 32px Arial');
     label('SIGMU',.643,.264,60,35,ink,'500 32px Arial');
     g.save();g.translate(X(-1.747),Y(1.032));g.scale(2.15,2.12);
     g.fill(new Path2D('M-30 8L-24 -7H-6V-3H-11V8H-15V-3H-21L-16 8H-21L-24 0L-26 8Z M-5 8V-7H5Q11 -6 7 0L4 2L9 8H3L-2 1V8Z M-2 -4V-1H3L4 -4Z M13 -7H24V-4L19 8H14L20 -3H13Z M25 -3Q25 -9 35 -7Q41 -2 30 4H37V8H25V4L33 -2Q33 -5 29 -3Z'),'evenodd');g.restore();
    }else if(livery==='fat'){
     const ink='#192133',red='#bf1636';
     // Match port glyph sampling at both atlas sizes, keeping each glyph upright.
     const matchPort=(x,left)=>{
      const pixel=4096/atrW;
      return port?x:left+Math.round((x-left)/pixel)*pixel;
     };
     fatChinese(t=>{const x=X(T(t));return matchPort(x,4096-x);},Y(.454),37.8,1,red);
     for(const [t,y] of [[port?.096:.109,.222],[.799,.267]])label('B-28066',t,y,103,39,ink,'bold 32px Arial');
     const title='Far Eastern Air Transport',font='32px Arial';
     g.font=font;
     const anchor=X(T(.277));
     g.save();g.translate(matchPort(anchor,4096-anchor)-anchor,0);
     const width=g.measureText(title).width;
     for(let i=0;i<title.length;i++){
      const a=g.measureText(title.slice(0,i)).width/width,b=g.measureText(title[i]).width/width;
      label(title[i],.277+(port?1:-1)*.137*(a+b/2-.5),.219,b*.137*2048,28,'FEAT'.includes(title[i])?red:ink,font);
     }
     g.restore();
     g.save();g.translate(X(T(.277+(port?-.077:.077))),Y(.259));g.strokeStyle=ink;g.lineWidth=2;
     g.stroke(new Path2D('M0 0L-10 10V28H10V10ZM0 0V28M-19 36H-6L0 32H14M-10 41H2L8 37H20'));g.restore();
    }else if(livery==='mandarin'){
     // Exact supplied lettering contours and native aspect ratios; never mirror text.
     const title=(key,t,top,width)=>{const a=mandarinTitles[key],height=width*a.h/a.w;g.save();g.translate(X(T(t))-width/3.84*4096/2,Y(top));g.scale(width/3.84*4096/a.w,height*1024/a.h);g.fillStyle='#075087';g.fill(new Path2D(a.d),'evenodd');g.restore();};
     title('zh',.248,.468,.350);title('en',.655,.438,.478);
     label('B-16851',.835,.393,98,19,'#ffffff','bold 32px Arial');
    }else{
    label('UNI AIR',.250,.430,240,32,'#198e42','italic 900 32px Arial');label('立榮航空',.158,.447,112,21,'#198e42','bold 32px "Microsoft JhengHei"');
    label('B-17001',.098,.208,120,26,'#64696b','500 32px Arial');label('B-17001',.802,.301,116,26,'#ffffff','bold 32px Arial');
    label('EVERGREEN',.704,.202,58,7,'#ffffff','bold 32px Arial');label('GROUP',.713,.191,33,7,'#ffffff','bold 32px Arial');
    }
    const sx=3.77/2048*4096/3.84,sy=.180334/128*1024;
    for(let i=0;i<25;i++){const x=X(T(.216+i*.48/24)),y=Y(.346);g.fillStyle='#8c9fa1';g.beginPath();g.roundRect(x-5.9*sx,y-14*sy,11.8*sx,28*sy,5*sx);g.fill();const glass=g.createLinearGradient(0,y-12*sy,0,y+12*sy);glass.addColorStop(0,'#143849');glass.addColorStop(1,'#5a8391');g.fillStyle=glass;g.beginPath();g.roundRect(x-4.6*sx,y-12.5*sy,9.2*sx,25*sy,4*sx);g.fill();}
    {
     // Local panel coordinates in atlas pixels, positive x toward the tail.
     g.save();g.translate(X(T(.216)),Y(.346));g.scale(port?1:-1,1);
     const red='#b51832',steel='#889195',ink='#41494d';
     const frame=(x,y,w,h,r,color=steel,line=2)=>{
      g.beginPath();g.roundRect(x,y,w,h,r);g.strokeStyle=color;g.lineWidth=line;g.stroke();
     };
     const placard=(x,y,color=red)=>{
      g.fillStyle=color;g.fillRect(x-6,y-6,12,12);
      g.fillStyle='white';g.fillRect(x-4,y-2,8,2);g.fillRect(x-3,y+2,6,1);
     };
     frame(-34,-58,68,140,16,'#9ca6ac',4);
     g.fillStyle=livery==='fat'?red:'#82898e';
     for(let i=-3;i<=3;i++)g.fillRect(i*5-1.5,-39,3,4);
     g.fillRect(-12,-32,24,2);placard(0,42);
     if(port){
      g.save();g.translate(X(T(.159))-X(T(.216)),0);
      frame(-100,-88,200,239,17,'#b6bbbc',1.5);
      frame(-91,-96,182,6,3);
      frame(-57,-61,10,24,5);frame(-47,63,27,16,4);
      frame(39,47,10,51,5);
      for(const x of [-69,-2,68])frame(x,111,9,16,4);
      g.fillStyle=ink;
      for(const [x,y] of [[58,66],[108,-8],[108,21]])
       for(const [i,w] of [26,21,24,12].entries())g.fillRect(x,y+i*4,w,2);
      g.restore();
     }
     g.save();g.translate((.743-.216)*3.77/3.84*4096,0);
     frame(-53,-29,106,204,16,livery==='fat'?'#939da2':'#bec6ca',4);
     placard(0,2,livery==='fat'?red:'#82898e');frame(-18,23,36,17,3);
     g.fillStyle='#646e75';g.fillRect(-16,25,32,13);
     g.strokeStyle=ink;g.lineWidth=3;g.beginPath();g.moveTo(-12,105);g.quadraticCurveTo(-12,81,12,81);g.stroke();
     for(const y of [58,64,116,122])g.fillRect(-10,y,20,2);
     g.restore();
     const fatPanel=livery==='fat',panelT=fatPanel?.068:.085;
     g.translate((panelT-.216)*3.77/3.84*4096,0);
     frame(-55,-11,110,76,7,fatPanel?'#b38384':'#81898d',1.5);
     for(const [x,y,w,h] of [[-11,9,42,22],[23,36,22,23]])
      frame(x-w/2,y-h/2,w,h,11,fatPanel?'#ac8484':'#737c80');
     g.fillStyle=fatPanel?'#b17e80':'#70787c';g.fillRect(-43,49,30,4);
     g.restore();
    }
    g.restore();
   }
   const mask=document.createElement('canvas');mask.width=atrW;mask.height=atrH;
   const m=mask.getContext('2d');m.setTransform(atrW/4096,0,0,atrH/2048,0,0);m.fillStyle='#000000';m.fillRect(0,0,4096,2048);
   for(const port of [true,false]){
    const X=x=>{const u=(1.90-x)/3.84;return (port?u:1-u)*4096;},Y=y=>(port?0:1024)+(1.10-y)*1024,T=t=>1.885-3.77*t;
    const sx=3.77/2048*4096/3.84,sy=.180334/128*1024;
    m.save();m.beginPath();m.rect(0,port?0:1024,4096,1024);m.clip();
    // 25 passenger cabin windows on both sides (emissive); vertical fin logo is lit by the T-tail SpotLights.
    m.fillStyle='#fff6dc';
    for(let i=0;i<25;i++){
     const x=X(T(.216+i*.48/24)),y=Y(.346);
     m.beginPath();m.roundRect(x-4.6*sx,y-12.5*sy,9.2*sx,25*sy,4*sx);m.fill();
    }
    m.restore();
   }
   const tex=makeCanvasTex(cv);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=isPhone?1:(isTablet?4:8);
   const mat=new THREE.MeshStandardMaterial({map:tex,emissiveMap:makeCanvasTex(mask),emissive:new THREE.Color(0xffdab0),emissiveIntensity:0,roughness:.65,metalness:.02,side:THREE.DoubleSide});
   b738NightMaterials.push(mat);liveryMats.set(texKey,mat);return mat;
  }
  if(['uni','fat'].includes(livery)&&acType==='atr'&&tailSide?.startsWith('engine-')){
   g.fillStyle='#f5f6f3';g.fillRect(0,0,2048,1024);g.fillStyle='#6b6e6d';g.textAlign='center';
   const cx=(tailSide==='engine-port'?.278:.722)*2048;
   if(livery==='fat'){
    g.fillStyle='#c51030';g.fillRect(0,690,2048,334);g.fillRect(0,624,2048,31);g.fillRect(0,575,2048,14);
    g.font='italic bold 140px Arial';g.fillText('ATR',cx-141,570,290);
    g.font='italic bold 102px Arial';g.fillText('72-600',cx+154,570,295);
   }else{
   g.font='italic 900 140px Arial';g.fillText('ATR',cx,465,440);
   g.font='900 165px Arial';g.fillText('600',cx,620,390);
   g.font='bold 55px Arial';g.fillText('72',cx+225,470);
   }
   const tex=makeCanvasTex(cv);if(THREE.SRGBColorSpace)tex.colorSpace=THREE.SRGBColorSpace;else tex.encoding=THREE.sRGBEncoding;tex.anisotropy=isPhone?1:(isTablet?4:8);
   const mat=new THREE.MeshStandardMaterial({map:tex,roughness:.65,metalness:.02,side:THREE.DoubleSide});liveryMats.set(texKey,mat);return mat;
  }
  // Top half (y: 0..512): Fuselage Port (0..256) & Starboard (256..512).
  // Bottom half (y: 512..1024): Vertical Tail Fin (true 2D side-view bounding box).
  // China Airlines plum-blossom vector outlines from its official 2024
  // Sustainability Report, PDF page 2. No downloaded model or runtime network asset.
  const plumPaths=[{"d":"M7.4900,0.0000 C7.6390,0.0000 7.7240,0.0640 7.8090,0.1060 C7.9790,0.1910 8.1070,0.2770 8.3410,0.2770 C8.4690,0.2770 8.5960,0.2980 8.7030,0.3400 C9.1070,0.5320 9.3410,1.2340 9.4260,1.6170 C9.4480,1.7450 9.4480,1.8940 9.4260,2.0210 C9.4050,2.1490 9.4050,2.2770 9.4260,2.3830 C9.4690,2.5750 9.5540,2.5750 9.5960,2.5750 C9.6390,2.5750 9.7030,2.5530 9.7670,2.5530 C9.8090,2.5530 9.8730,2.5320 9.9160,2.5320 C10.0220,2.5110 10.1500,2.5110 10.2560,2.5110 C10.4050,2.5110 10.5750,2.5320 10.7030,2.5750 C10.8520,2.6170 11.0010,2.6170 11.1500,2.6380 C11.2560,2.6380 11.3840,2.6600 11.5110,2.6810 C11.6390,2.7020 12.0430,2.7870 12.2990,2.8720 C12.4260,2.9360 12.5330,3.0210 12.6390,3.1070 C12.7240,3.1920 12.8090,3.2550 12.9160,3.3190 C13.5110,3.6380 13.6820,4.0000 13.5110,4.5960 C13.4900,4.6600 13.4690,4.7240 13.4480,4.7870 C13.3840,4.9790 13.3410,5.1920 13.2560,5.3830 C13.1710,5.6390 13.0430,5.7450 12.8940,5.8510 C12.8520,5.8940 12.8090,5.9360 12.7460,5.9790 C12.5970,6.1070 12.4900,6.2770 12.3840,6.4470 C12.2350,6.6810 12.0650,6.9360 11.8090,7.1070 C11.5970,7.2340 11.4050,7.2340 11.1920,7.2560 L11.1500,7.2560 C11.0430,7.2980 11.1500,7.5110 11.2350,7.6390 C11.2770,7.7020 11.3200,7.7880 11.3620,7.8940 C11.3840,7.9580 11.3840,8.0430 11.3840,8.1280 C11.3840,8.1920 11.3840,8.2560 11.4050,8.2980 C11.4050,8.3190 11.4480,8.3410 11.4690,8.3830 C11.5330,8.4260 11.5970,8.4900 11.6180,8.5750 C11.6820,8.8090 11.6600,9.2980 11.5970,9.4680 C11.5750,9.5110 11.5330,9.5750 11.4900,9.6170 C11.4480,9.6600 11.4050,9.7240 11.3840,9.7450 C11.3840,9.7880 11.3840,9.8300 11.3620,9.8940 C11.3410,9.9790 11.3200,10.0640 11.2770,10.1490 C11.0430,10.4900 10.5330,10.6600 10.1500,10.8090 C10.0430,10.8510 9.9580,10.8730 9.8730,10.9150 C9.7670,10.9580 9.6820,10.9790 9.5960,10.9790 C9.4900,10.9790 9.3840,10.9370 9.2990,10.8940 C9.2560,10.8730 9.1920,10.8510 9.1280,10.8300 C8.9580,10.7660 8.8090,10.7450 8.6180,10.7450 C8.5330,10.7450 8.4470,10.7240 8.3410,10.7240 C8.1500,10.7030 8.0220,10.6170 7.9160,10.5320 C7.8940,10.5320 7.8940,10.5110 7.8730,10.4900 L7.8520,10.4900 C7.6810,10.4900 7.5540,10.4470 7.4690,10.3830 C7.2770,10.6600 7.0010,10.8510 6.5750,11.0220 C6.2980,11.1710 6.0010,11.2340 5.7670,11.2980 C5.7030,11.3200 5.6390,11.3410 5.5960,11.3620 C5.3620,11.4260 5.1280,11.4690 4.8730,11.4690 C4.7880,11.4690 4.6810,11.4690 4.5960,11.4470 C4.2770,11.4470 4.0220,11.3620 3.8090,11.2340 C3.5960,11.1280 3.4050,10.9790 3.2350,10.8300 C3.0000,10.6810 2.7450,10.4900 2.6390,10.2340 C2.4900,9.9370 2.5750,9.8090 2.6600,9.6170 C2.6810,9.5750 2.7030,9.5110 2.7450,9.4680 C2.7450,9.4470 2.7660,9.4470 2.7660,9.4260 C2.9370,9.0430 2.9790,8.8730 3.0000,8.8090 C2.8090,8.7450 2.6390,8.5750 2.4900,8.2980 C2.4050,8.1490 2.3200,8.0000 2.2560,7.9360 C2.2130,7.8940 2.1710,7.8510 2.1280,7.7880 C2.0860,7.7450 2.0430,7.7240 2.0220,7.7020 C1.8510,7.5320 1.6390,7.4260 1.4260,7.3410 C1.2340,7.2560 1.0430,7.1490 0.8940,7.0220 C0.7880,6.9360 0.7030,6.8090 0.6170,6.6600 C0.3830,6.2770 0.1280,5.8940 0.0640,5.4900 C0.0000,5.1070 0.0850,4.8730 0.2130,4.6380 C0.2560,4.5530 0.2980,4.4680 0.3410,4.4040 L0.4050,4.2770 C0.4260,4.2130 0.4470,4.1700 0.4680,4.1280 C0.5110,3.9150 0.5320,3.8300 0.6600,3.7020 C0.8090,3.5320 0.9370,3.4470 1.1280,3.3620 C1.3200,3.2770 1.5320,3.2130 1.7030,3.1920 C1.7240,3.1920 1.8300,3.1700 1.8730,3.1920 C1.9150,3.1920 1.9580,3.2130 1.9790,3.2130 L2.0000,3.2130 C2.0430,3.2130 2.0860,3.1920 2.1070,3.1700 C2.1490,3.1490 2.2130,3.1280 2.2980,3.1280 L2.3200,3.1280 C2.5110,3.1280 3.1490,3.4680 3.3200,3.4680 L3.3830,3.4680 C3.4050,3.4680 3.4260,3.4470 3.4260,3.4470 C3.5110,3.3830 3.5750,3.2980 3.6180,3.1700 C3.6180,3.1700 3.6180,3.1490 3.6390,3.1490 C3.6390,3.1280 3.6600,3.1070 3.6600,3.0850 C3.6600,3.0640 3.6810,3.0430 3.6810,3.0210 C3.7240,2.8940 3.7450,2.7660 3.7660,2.6380 C3.7660,2.5960 3.7880,2.5750 3.7880,2.5320 L3.7880,2.5110 L3.7880,2.4680 L3.7880,2.4260 L3.7880,2.4040 L3.7880,2.3830 L3.7880,2.3620 L3.7880,2.3410 L3.7880,2.3190 L3.7880,2.2770 L3.7880,2.2550 L3.7880,2.2340 C3.7880,2.2340 3.7880,2.2130 3.8090,2.2130 C3.8090,2.1920 3.8090,2.1920 3.8300,2.1920 C3.8300,2.1920 3.8300,2.1700 3.8520,2.1700 C3.8520,2.1700 3.8520,2.1490 3.8730,2.1490 C3.9370,2.0210 3.9790,1.8510 4.0220,1.7020 C4.1070,1.3620 4.2130,1.0210 4.5110,0.8300 C4.6390,0.7450 4.7880,0.7450 4.9150,0.7230 C5.0220,0.7230 5.1280,0.7020 5.2350,0.6600 C5.3200,0.6170 5.3840,0.5530 5.4690,0.4890 C5.5750,0.4040 5.6810,0.3190 5.8300,0.2770 C5.8520,0.2770 5.8520,0.2770 5.8730,0.2550 L5.8940,0.2550 L5.9370,0.2550 L5.9790,0.2550 L6.0010,0.2550 L6.0430,0.2550 L6.0640,0.2550 L6.1070,0.2550 L6.1280,0.2550 L6.1710,0.2550 L6.1920,0.2550 L6.2130,0.2550 L6.2350,0.2550 L6.2560,0.2550 L6.2770,0.2550 L6.2980,0.2550 L6.3200,0.2550 L6.3410,0.2550 L6.3620,0.2550 L6.5110,0.2550 L6.5750,0.2550 L6.6390,0.2550 L6.7670,0.2550 C6.8940,0.2550 7.0010,0.2340 7.1280,0.2130 C7.2770,0.0210 7.4050,0.0000 7.4900,0.0000","color":"#d05362","rule":"evenodd"},{"d":"M5.0430,7.5535 C4.9150,7.4685 5.0430,7.1274 5.1920,6.9575 C5.3410,6.7875 5.5750,6.5104 5.5320,6.4894 C5.4690,6.4685 5.1920,6.5104 5.1070,6.4894 C5.0220,6.4685 5.5750,6.2345 5.6390,6.2134 C5.7030,6.1705 5.2340,6.0645 5.0860,6.0425 C4.9150,6.0215 4.5750,6.0645 4.6170,6.0005 C4.6390,5.9365 4.8520,5.8305 4.8940,5.7875 C4.9370,5.7445 4.6390,5.5955 4.6170,5.5104 C4.5960,5.4475 4.6810,5.3615 5.0000,5.4475 C5.3200,5.5104 5.5750,5.4894 5.7030,5.5104 C5.8300,5.5325 5.9150,5.5745 5.9580,5.5955 C6.0000,5.6385 6.0430,5.5104 6.0860,5.5325 C6.1280,5.5535 6.2350,5.6175 6.2350,5.5535 C6.2350,5.4894 6.1920,5.3835 6.1070,5.2985 C6.0220,5.2125 5.8940,5.0645 5.8730,5.0215 C5.8520,4.9575 5.7880,4.8295 5.8730,4.8085 C5.9580,4.7875 6.0220,4.8085 6.0640,4.7875 C6.1070,4.7665 6.1920,4.6595 6.2980,4.7025 C6.4050,4.7445 6.4690,4.7875 6.4900,4.8085 C6.5320,4.8295 6.5960,4.8514 6.6390,4.8295 C6.6810,4.8085 6.7660,4.7025 6.8730,4.7665 C6.9790,4.8295 7.1490,4.9575 7.2980,4.9365 C7.4470,4.8935 7.5540,4.8295 7.5960,4.7235 C7.6390,4.6385 7.7660,4.3405 7.8300,4.2765 C7.8940,4.2125 8.0220,4.1065 8.0010,4.1495 C7.9790,4.1915 7.8300,4.5104 7.8520,4.6595 C7.8520,4.8085 7.8300,4.8514 7.8730,4.8935 C7.9150,4.9365 7.9790,4.9155 8.0430,4.8935 C8.1070,4.8724 8.1920,4.8085 8.1920,4.8514 C8.2130,4.8935 7.8730,5.1065 7.7880,5.2125 C7.6810,5.2985 7.5960,5.4894 7.6390,5.5745 C7.6810,5.6595 7.8730,5.6175 7.9580,5.6175 C8.0430,5.6175 8.2560,5.6385 8.2350,5.6815 C8.1920,5.7445 7.8520,5.9575 7.8520,6.0005 C7.8520,6.0425 8.0640,6.1065 8.1710,6.1065 C8.2770,6.1065 8.5540,6.1495 8.6600,6.1705 C8.7670,6.1915 8.8520,6.1915 8.8730,6.2555 C8.8940,6.3195 8.9370,6.3615 8.8940,6.3615 C8.8520,6.3615 8.6180,6.3405 8.5540,6.2985 C8.4690,6.2765 8.0860,6.1705 7.9790,6.1915 C7.8940,6.1915 7.6180,6.1915 7.5750,6.2765 C7.5320,6.3615 7.7240,6.4255 7.7660,6.4685 C7.8090,6.5104 7.9580,6.6815 7.8730,6.6815 C7.7660,6.7025 7.7030,6.6175 7.6600,6.6175 C7.6180,6.5965 7.4690,6.4894 7.4260,6.4685 C7.3840,6.4475 7.2130,6.2555 7.1490,6.2765 C7.0640,6.2765 6.8940,6.3195 6.8090,6.3835 C6.7240,6.4475 6.6180,6.5535 6.5540,6.6175 C6.4900,6.6815 6.2770,6.8305 6.1710,6.8935 C6.0860,6.9795 5.5540,7.3835 5.4690,7.4475 C5.3830,7.5325 5.1490,7.6385 5.0430,7.5535","color":"#ffffff","rule":"evenodd"},{"d":"M6.5320,4.4895 C6.4890,4.4255 6.5110,4.2985 6.5320,4.2125 C6.5530,4.1495 6.7870,3.7445 7.0000,3.8085 C7.0850,3.8295 7.1490,3.8725 7.1700,3.9785 C7.2130,4.1495 7.2130,4.3835 7.1060,4.5105 C6.9580,4.7025 6.6380,4.6385 6.5320,4.4895","color":"#ab1f2b","rule":"evenodd"},{"d":"M5.4680,4.9789 C5.5320,4.9579 5.6170,4.8939 5.6380,4.8299 C5.6590,4.7449 5.8300,4.7449 5.8300,4.7019 C5.8300,4.6599 5.6590,4.2129 5.5530,4.1699 C5.4250,4.1279 5.4040,4.1919 5.2980,4.1919 C5.2130,4.1919 5.1490,4.1489 5.0850,4.2339 C5.0000,4.3619 4.8720,4.5529 4.9790,4.7019 C5.0850,4.8729 5.2550,5.0219 5.4680,4.9789","color":"#ab1f2b","rule":"evenodd"},{"d":"M8.0220,5.3406 C8.0010,5.3836 7.9160,5.4046 7.8730,5.3616 C8.0010,5.1916 8.1280,5.1496 8.2990,5.0216 C8.3620,4.9576 8.2990,4.6806 8.3410,4.5956 C8.3620,4.5106 8.6600,4.3196 8.7670,4.3836 C8.8310,4.4256 8.8940,4.4256 8.9370,4.4896 C9.0010,4.5956 9.0010,4.7666 9.0010,4.8516 C9.0010,4.9576 8.9370,5.0426 8.9160,5.1496 C8.8940,5.2556 8.7030,5.2346 8.6180,5.2346 C8.5110,5.2346 8.4050,5.1496 8.2990,5.2346 C8.2350,5.2556 8.0860,5.2976 8.0220,5.3406","color":"#ab1f2b","rule":"evenodd"},{"d":"M6.7880,5.7236 C6.8310,5.6596 6.7880,5.5536 6.7880,5.4896 C6.7880,5.4256 6.8090,5.3406 6.7450,5.3196 C6.7240,5.4466 6.7030,5.6176 6.7450,5.7446 C6.7670,5.7446 6.7880,5.7236 6.7880,5.7236","color":"#ab1f2b","rule":"evenodd"},{"d":"M4.2560,6.0853 C4.4050,5.8723 4.5540,5.8083 4.7450,5.7663 C4.7450,5.7452 4.7030,5.7233 4.6820,5.7233 C4.5540,5.7023 4.4470,5.6173 4.3620,5.5113 C4.1920,5.3193 4.1070,5.1493 3.8300,5.2343 C3.5540,5.3193 3.5330,5.7873 3.6180,6.0003 C3.7240,6.2983 4.0860,6.3193 4.2560,6.0853","color":"#ab1f2b","rule":"evenodd"},{"d":"M9.8300,5.7449 C10.1280,5.6389 10.3620,5.7879 10.2130,6.0219 C10.1490,6.1489 10.1700,6.2769 10.0850,6.4049 C10.0210,6.5109 9.8510,6.5539 9.7450,6.5109 C9.6390,6.4679 9.4900,6.4049 9.4040,6.3189 C9.3190,6.2339 9.2980,6.1489 9.1490,6.1069 C8.9150,6.0429 8.6600,6.1069 8.4260,6.0219 C8.6810,5.8939 9.0000,6.0429 9.2560,6.0219 C9.3620,6.0219 9.4470,5.8089 9.8300,5.7449","color":"#ab1f2b","rule":"evenodd"},{"d":"M8.4050,6.0215 C8.3410,5.9785 8.2560,5.9785 8.1920,6.0215 C8.2350,6.0425 8.3410,6.0425 8.4050,6.0215","color":"#ab1f2b","rule":"evenodd"},{"d":"M4.8300,6.8726 C4.5750,6.5537 4.0000,7.1496 3.9580,7.1916 C3.9150,7.2346 3.8090,7.3196 3.8090,7.3406 C3.7660,7.4686 4.0640,7.6386 4.1490,7.6816 C4.2770,7.7446 4.3620,7.9367 4.5320,7.8086 C4.6810,7.6816 4.7020,7.5747 4.7450,7.3836 C4.7870,7.2127 4.8510,7.0426 4.9790,6.9367 C5.1070,6.8086 5.2560,6.7236 5.3620,6.5957 C5.1280,6.5747 5.0210,6.7876 4.8300,6.8726","color":"#ab1f2b","rule":"evenodd"},{"d":"M8.7660,5.5108 C8.7230,5.2978 8.3620,5.5108 8.2770,5.5108 C8.3830,5.5318 8.5320,5.5318 8.6600,5.5538 C8.7020,5.5538 8.7870,5.5538 8.7660,5.5108","color":"#ab1f2b","rule":"evenodd"},{"d":"M7.2340,6.6598 C7.3400,6.7238 7.3620,6.8508 7.4680,6.9148 C7.5530,6.9578 7.6810,7.0428 7.7660,7.1068 C7.8080,7.1488 7.8720,7.3198 7.7870,7.3408 C7.6810,7.4048 7.6380,7.1708 7.5740,7.3618 C7.5110,7.5538 7.2980,7.6388 7.2550,7.8298 C7.2340,7.9578 7.1280,8.1488 7.2130,8.2978 C7.2340,8.3408 7.2770,8.3618 7.3400,8.3618 C7.4470,8.3828 7.4680,8.3618 7.5530,8.4258 C7.6600,8.4898 7.7660,8.5318 7.8940,8.4688 C8.0210,8.4048 8.1060,8.3198 8.1280,8.1918 C8.1060,8.0428 8.0640,7.8938 8.0640,7.7448 C8.0640,7.5958 8.1280,7.5108 8.0640,7.3618 C8.0000,7.2338 7.9570,7.1918 7.8510,7.1068 C7.7660,7.0428 7.7450,6.9368 7.6810,6.8508 C7.5960,6.7238 7.4040,6.5538 7.3620,6.4898 C7.2980,6.4258 7.2340,6.3828 7.1280,6.3828 C7.0210,6.3828 6.8720,6.4898 6.8080,6.5748 C6.7230,6.6808 6.5740,6.7448 6.4890,6.8508 C6.3830,6.9578 6.4040,7.1068 6.3400,7.2338 C6.2980,7.3408 6.2130,7.4688 6.1910,7.5958 C6.2550,7.5538 6.3190,7.4468 6.3620,7.3828 C6.4040,7.3408 6.4250,7.2768 6.4680,7.2338 C6.5110,7.1918 6.5740,7.1918 6.6170,7.1488 C6.7450,7.0218 6.7660,6.8728 6.8510,6.7238 C6.8940,6.6388 7.1280,6.6168 7.2340,6.6598","color":"#ab1f2b","rule":"evenodd"},{"d":"M9.6600,7.9152 C9.6600,7.8302 9.6170,7.7662 9.6390,7.6812 C9.6600,7.5752 9.6390,7.5112 9.5750,7.4042 C9.5110,7.2982 9.3410,7.0432 9.1920,7.1062 C9.1490,7.1282 9.0860,7.1922 9.0220,7.1492 C8.9370,7.1062 8.9150,7.0432 8.8300,7.0003 C8.7450,6.9793 8.6600,6.9583 8.5750,6.9362 C8.5110,6.9152 8.4680,6.9152 8.3830,6.8942 C8.4470,7.0212 8.6390,7.0852 8.7450,7.1702 C8.9580,7.3413 8.8510,7.5532 8.8510,7.7662 C8.8510,7.8302 8.8300,7.9362 8.8730,8.0003 C8.9150,8.0642 9.1070,8.0852 9.1490,8.1062 C9.1710,8.1282 9.3830,8.1922 9.4900,8.1492 C9.5750,8.1282 9.6600,7.9793 9.6600,7.9152","color":"#ab1f2b","rule":"evenodd"},{"d":"M7.2770,10.0004 C7.3410,9.9794 7.4260,10.0644 7.5750,10.1064 C7.7240,10.1704 7.8300,10.1914 7.9370,10.1914 C8.0430,10.1914 8.2560,10.3193 8.2980,10.4044 C8.3410,10.4894 8.3620,10.6814 8.2980,10.8094 C8.2340,10.9363 8.1280,11.0854 8.1710,11.3404 C8.2340,11.5964 8.3410,11.7024 8.1490,11.6814 C7.9580,11.6603 7.8090,11.5964 7.7030,11.5754 C7.5960,11.5324 7.4260,11.5324 7.3200,11.3834 C7.1920,11.2344 7.1280,11.2554 6.9370,11.1494 C6.7450,11.0214 6.6170,10.7874 6.7240,10.6814 C6.8300,10.5743 7.1280,10.2983 7.1490,10.2554 C7.1920,10.1704 7.2340,10.0004 7.2770,10.0004","color":"#ab1f2b","rule":"evenodd"},{"d":"M11.1280,8.4684 C11.1280,8.4044 11.2770,8.3194 11.2770,8.2774 C11.2770,8.2344 11.2980,8.0004 11.2560,7.9154 C11.2340,7.8084 11.2130,7.7024 11.2770,7.6594 C11.3410,7.6174 11.5540,7.5534 11.6810,7.5964 C11.8090,7.6384 11.8940,7.7024 12.0000,7.7454 C12.1070,7.7874 12.4050,7.9364 12.4470,8.0424 C12.4900,8.1494 12.5750,8.2554 12.4900,8.3834 C12.4050,8.4894 12.4050,8.5744 12.3620,8.6384 C12.2980,8.6814 12.1490,8.7874 12.0640,8.8944 C11.9790,9.0004 11.9150,9.2134 11.8300,9.2554 C11.7240,9.2984 11.5320,9.3624 11.4900,9.2984 C11.4260,9.2344 11.4050,9.0854 11.4260,9.0214 C11.4470,8.9574 11.5750,8.8514 11.5320,8.7454 C11.4900,8.6384 11.4050,8.6384 11.2980,8.5964 C11.2130,8.5534 11.1280,8.5114 11.1280,8.4684","color":"#ab1f2b","rule":"evenodd"},{"d":"M2.0220,9.3408 C1.9790,9.2768 1.9160,9.2348 1.9370,9.1708 C1.9580,9.1068 2.0220,9.0008 2.0430,8.8938 C2.0650,8.8088 2.0430,8.5748 2.0430,8.5108 C2.0430,8.4468 2.0860,8.3408 2.0860,8.2768 C2.1070,8.2128 2.0860,8.1068 2.1920,8.0639 C2.2990,8.0219 2.4260,8.0429 2.5330,8.0639 C2.6390,8.0858 2.8310,8.1278 2.8940,8.2348 C2.9580,8.3408 2.9790,8.4688 3.0430,8.5108 C3.1070,8.5538 3.3200,8.6388 3.3200,8.6809 C3.3200,8.7028 3.2770,8.7448 3.2140,8.8728 C3.1500,9.0008 3.1500,9.3198 3.1500,9.3618 C3.1500,9.4259 3.1500,9.6598 3.0650,9.7028 C2.9790,9.7448 2.8520,9.7028 2.7450,9.6388 C2.6390,9.5748 2.4690,9.5108 2.4050,9.4688 C2.3410,9.4049 2.3410,9.3408 2.2990,9.3198 C2.2770,9.3198 2.0860,9.3839 2.0220,9.3408","color":"#ab1f2b","rule":"evenodd"},{"d":"M6.2770,8.1918 C6.3200,8.2348 6.3410,8.3828 6.3410,8.4258 C6.3410,8.5108 6.3200,8.6388 6.2770,8.7028 C6.2340,8.7658 6.0860,8.8518 6.0220,8.8728 C5.9790,8.8938 5.8300,8.9368 5.7450,8.8728 C5.7030,8.8518 5.5960,8.7658 5.5540,8.6808 C5.5110,8.5958 5.4680,8.3198 5.6170,8.1708 C5.6810,8.0858 5.8090,8.0858 5.8940,8.0218 C5.9580,7.9578 6.0220,7.8938 6.1070,7.8518 C6.1070,7.9368 6.0430,8.0218 6.1070,8.0858 C6.1490,8.1278 6.2340,8.1488 6.2770,8.1918","color":"#ab1f2b","rule":"evenodd"},{"d":"M8.0640,6.4258 C7.9580,6.4048 7.9150,6.3828 7.8090,6.3828 C7.8730,6.4688 8.0210,6.4688 8.1280,6.4898 C8.1700,6.5108 8.2130,6.5318 8.2340,6.5538 C8.3410,6.6168 8.5530,6.6808 8.5750,6.7238 C8.5960,6.7658 8.8090,6.8518 8.8940,6.8088 C8.9360,6.7878 9.0210,6.7658 9.0000,6.7238 C8.9150,6.5538 8.6810,6.6168 8.5530,6.5318 C8.5110,6.5108 8.5110,6.4688 8.4470,6.4688 C8.3830,6.4468 8.3190,6.4688 8.2770,6.4468 C8.2130,6.4048 8.1280,6.4258 8.0640,6.4258","color":"#ab1f2b","rule":"evenodd"},{"d":"M6.8940,4.8725 C6.8940,4.8725 6.8940,4.8935 6.8730,4.9785 C6.8510,5.0425 6.8300,5.2125 6.8940,5.3405 C6.8940,5.3405 6.9370,5.2985 6.9150,5.1915 C6.9150,5.0855 6.9370,5.0635 6.9370,5.0215 C6.9370,4.9785 6.8940,4.8725 6.8940,4.8725","color":"#ab1f2b","rule":"evenodd"},{"d":"M6.4470,6.2343 C6.4900,6.2983 6.4260,6.3833 6.4040,6.4253 C6.3620,6.4683 6.2980,6.5113 6.1700,6.6383 C6.0430,6.7663 5.9150,6.9363 5.8730,6.9793 C5.8300,7.0213 5.7450,7.1493 5.7240,7.1283 C5.7020,7.1063 5.7870,6.9154 5.8090,6.8943 C5.8300,6.8513 5.9790,6.6603 6.0210,6.6383 C6.0640,6.5963 6.2980,6.3833 6.2770,6.3623 C6.2770,6.3403 6.1920,6.3403 6.1490,6.3403 C6.1070,6.3403 5.9360,6.4043 5.8730,6.4253 C5.8300,6.4473 5.7660,6.4043 5.8300,6.3403 C5.8940,6.2774 5.9150,6.2774 5.9580,6.2553 C6.0000,6.2553 6.1070,6.2343 6.1280,6.2133 C6.1490,6.1913 6.1490,6.1063 6.1280,6.1063 C6.1070,6.0853 6.0640,6.1063 6.0430,6.1063 C6.0210,6.1063 5.6380,6.0433 5.5750,6.0213 C5.5110,6.0003 5.1490,5.9154 5.1070,5.9154 C5.0430,5.8943 5.0430,5.8513 5.1280,5.8513 C5.2340,5.8513 5.4040,5.8943 5.4680,5.8943 C5.5320,5.8943 5.6170,5.8723 5.6810,5.8943 C5.7450,5.8943 5.9580,5.9363 6.0000,5.9154 C6.0640,5.8943 6.1490,5.8513 6.1490,5.8303 C6.1700,5.7873 6.1700,5.7453 6.1280,5.7023 C6.0850,5.6603 5.9360,5.5533 5.8940,5.4893 C5.8510,5.4043 5.8090,5.3193 5.7660,5.2983 C5.7240,5.2774 5.6600,5.2553 5.6170,5.2133 C5.5960,5.1703 5.5750,5.0643 5.6170,5.0853 C5.6810,5.1063 5.8300,5.1913 5.8510,5.2133 C5.8730,5.2343 5.9150,5.3193 5.9580,5.3833 C6.0000,5.4473 6.1070,5.5323 6.1490,5.5533 C6.1920,5.5743 6.2980,5.6603 6.3190,5.7023 L6.5960,5.7023 C6.7020,5.7023 6.8510,5.7233 6.8730,5.7453 C6.8940,5.7663 7.0000,5.8083 7.0430,5.7663 C7.0850,5.7233 7.1700,5.5323 7.2130,5.4683 C7.2560,5.4253 7.4260,5.1913 7.4680,5.1493 C7.5110,5.0853 7.7020,4.9154 7.7240,4.9363 C7.7450,4.9573 7.7870,4.9793 7.7020,5.0423 C7.6170,5.1063 7.4040,5.3193 7.3830,5.3833 C7.3620,5.4473 7.2340,5.6383 7.2130,5.6813 C7.1920,5.7233 7.1280,5.7663 7.1490,5.7873 C7.1700,5.8083 7.2980,5.8513 7.3190,5.8723 C7.3410,5.8943 7.4260,6.0433 7.3620,6.0853 C7.2980,6.1283 7.2340,6.0853 7.1920,6.0433 C7.1490,5.9793 7.1070,5.9363 7.0640,5.8943 C7.0000,5.8513 6.9360,5.8303 6.8510,5.8083 C6.7450,5.7663 6.5320,5.7663 6.4680,5.7873 C6.4040,5.8083 6.2770,5.8513 6.2770,5.9154 C6.2980,6.0003 6.3190,6.0853 6.4470,6.2343","color":"#ab1f2b","rule":"evenodd"},{"d":"M6.6170,5.5959 C6.5740,5.5959 6.4680,5.4899 6.4260,5.4049 C6.3830,5.3189 6.2980,5.1699 6.2770,5.1489 C6.2550,5.1069 6.2340,5.0429 6.2130,5.0219 C6.1910,4.9999 6.0640,4.8509 6.1060,4.8299 C6.1490,4.8089 6.2770,4.9359 6.2770,4.9789 C6.2980,5.0219 6.4260,5.1919 6.4470,5.2339 C6.4680,5.2769 6.5740,5.4259 6.5960,5.4679 C6.6170,5.4899 6.6600,5.5959 6.6170,5.5959","color":"#ab1f2b","rule":"evenodd"}];
  const drawPlumBlossom=(cx,cy,rx,ry)=>{
   g.save();g.translate(cx-rx,cy-ry);g.scale(rx*2/13.682,ry*2/11.703);
   for(let i=0;i<plumPaths.length;i++){
    const shape=plumPaths[i];
    if(i===0){
     const outline=new Path2D(shape.d);g.fillStyle='#f9e8ee';g.fill(outline,shape.rule);g.save();g.clip(outline,shape.rule);
     for(const [x,y]of [[7.0,2.0],[10.8,4.6],[9.1,9.0],[4.3,9.0],[2.6,5.1]]){const petal=g.createRadialGradient(x,y,.15,x,y,3.2);petal.addColorStop(0,'rgba(222,105,145,.85)');petal.addColorStop(.48,'rgba(239,155,184,.70)');petal.addColorStop(1,'rgba(246,201,217,0)');g.fillStyle=petal;g.fillRect(0,0,14,12);}
     g.restore();g.strokeStyle='#cf81a3';g.lineWidth=.075;g.stroke(outline);continue;
    }
    else g.fillStyle=shape.color;
    g.fill(new Path2D(shape.d),shape.rule);
   }
   g.restore();
  };
  // B-18659 reference: shared physical blue/white boundary, including the fin fillet.
  const maBezier=(a,b,c,d,t)=>(1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t*t*t*d;
  const maSegment=(u,a,b,c,d)=>{let lo=0,hi=1;for(let j=0;j<26;j++){const t=(lo+hi)/2;if(maBezier(a[0],b[0],c[0],d[0],t)<u)lo=t;else hi=t;}return maBezier(a[1],b[1],c[1],d[1],(lo+hi)/2);};
  const maLower=u=>maSegment(u,[-.5,.18],[-.30,-.77],[.08,-.79],[.5,.13]);
  // Side-reference landmarks: the blue edge meets the dorsal crown at
  // x=-1.67, y=.85, then passes aft cabin glazing before becoming the cheatline.
  // Both atlas regions project this one world-space Bezier, with no guessed seam.
  const maTailPoint=t=>[maBezier(-.9864,-1.42,-1.65,-1.67,t),maBezier(.560,.590,.730,.850,t)];
  const maTailBoundary=y=>{if(y>=.85)return -1.67+10*(y-.85)**2;let lo=0,hi=1;for(let k=0;k<26;k++){const t=(lo+hi)/2;if(maTailPoint(t)[1]<y)lo=t;else hi=t;}return maTailPoint((lo+hi)/2)[0];};
  const maUpper=u=>{if(u>=-.18)return maSegment(u,[-.18,-.02112676],[.02,-.27],[.23,-.18],[.325,maLower(.325)+.012]);const x=u*5.48;if(x<=-1.67)return 3;let lo=0,hi=1;for(let k=0;k<26;k++){const t=(lo+hi)/2;if(maTailPoint(t)[0]>x)lo=t;else hi=t;}return (maTailPoint((lo+hi)/2)[1]-.566)/.284;};
  const paint=tailSide==='cabinV2'&&acType==='a321'&&typeof a321V2Paints!=='undefined'?a321V2Paints[livery]:null;
  if(paint){const paintW=Math.min(4096,texMaxW);cv.width=paintW;cv.height=paintW/2;g.setTransform(paintW/2048,0,0,paintW/2048,0,0);}
  // One port-side drawing for both MD-82 atlases, including the dorsal sweep.
  function ulandBands(){
   for(const [color,path] of [
    ['#d9dfde','M0 201H2048V300H0Z'],
    ['#0b184b','M0 177H1030C1330 177 1630 163 1766 19Q1795 35 1900 35H2048V300H1780L1620 194L0 201Z'],
    ['#006440','M0 161H1030C1240 161 1410 144 1535 110C1615 88 1662 42 1678 3Q1682 -10 1669 -18C1702 -18 1738 -10 1730 6C1706 65 1647 99 1544 124C1396 160 1226 171 1030 171H0Z']
   ]){
    g.fillStyle=color;g.fill(new Path2D(path));
   }
  }
  const drawFuselage = (y0, isPort) => {
   g.save();
   g.beginPath(); g.rect(0, y0, 2048, 256); g.clip();
   g.fillStyle = '#f5f6f3'; g.fillRect(0, y0, 2048, 256);
   const px = u => (isPort ? (0.5 - u) : (u + 0.5)) * 2048;
   const py = ca => y0 + 128 * (1 - ca);
   // Fit the printed cap height separately from the width on the MD-82 atlas.
   function noseRegistration(text,u,baseline,width,height,font,ink){
    g.save();
    g.font=font;g.textAlign='center';g.textBaseline='alphabetic';
    const metrics=g.measureText(text);
    g.translate(px(u),y0+baseline);
    g.scale(width/metrics.width,height/(metrics.actualBoundingBoxAscent||46));
    g.fillStyle=ink;
    g.fillText(text,0,0);
    g.restore();
   }
   if(paint){paint.body(g,px,y0,isPort);g.restore();return;}
   if(livery==='uni'&&acType==='atr'){
    // B-17001: side-profile reference, with supplemental starboard/belly photos.
    // x is nose-to-tail fraction; y is physical height above the wheel datum.
    const X=t=>px(.5-t),Y=y=>py((y-.316835)/.180334);
    const path=(color,commands)=>{g.fillStyle=color;g.beginPath();for(const [op,...v]of commands){const pts=[];for(let i=0;i<v.length;i+=2)pts.push(X(v[i]),Y(v[i+1]));g[op](...pts);}g.closePath();g.fill();};
    path('#009342',[
     ['moveTo',0,.10],['lineTo',1,.10],['lineTo',1,.55],
     ['bezierCurveTo',.91,.56,.86,.49,.82,.405],
     ['bezierCurveTo',.76,.27,.71,.21,.65,.205],
     ['bezierCurveTo',.48,.19,.43,.225,.34,.205],
     ['bezierCurveTo',.24,.18,.18,.13,.085,.137]]);
    // Forward green ribbon, separated from the belly by a tapered white sweep.
    path('#219447',[
     ['moveTo',.10,.139],['bezierCurveTo',.22,.154,.27,.273,.395,.276],
     ['bezierCurveTo',.34,.282,.29,.285,.245,.249],
     ['bezierCurveTo',.19,.204,.16,.159,.10,.139]]);
    path('#eb5b0b',[
     ['moveTo',.246,.251],['bezierCurveTo',.30,.355,.37,.392,.443,.356],
     ['bezierCurveTo',.52,.317,.57,.234,.67,.243],
     ['bezierCurveTo',.71,.246,.735,.260,.754,.274],
     ['bezierCurveTo',.69,.222,.62,.209,.563,.244],
     ['bezierCurveTo',.44,.321,.34,.357,.246,.251]]);
    const label=(text,t,y,width,height,color,font)=>{
     g.fillStyle=color;g.font=font;g.textAlign='left';g.textBaseline='alphabetic';
     g.save();g.translate(X(t)-width/2,Y(y));g.scale(width/g.measureText(text).width,height/32);g.fillText(text,0,0);g.restore();
    };
    // Letter order differs on the two sides; text is never mirrored.
    label('UNI AIR',.250,.430,240,32,'#198e42','italic 900 32px Arial');
    label('立榮航空',.158,.447,112,21,'#198e42','bold 32px "Microsoft JhengHei"');
    label('B-17001',.098,.208,120,26,'#64696b','500 32px Arial');
    label('B-17001',.802,.301,116,26,'#ffffff','bold 32px Arial');
    label('EVERGREEN',.704,.202,58,7,'#ffffff','bold 32px Arial');
    label('GROUP',.713,.191,33,7,'#ffffff','bold 32px Arial');
    // Window positions are measured from the supplied orthographic side view.
    for(let i=0;i<25;i++){
     const t=.216+i*(.696-.216)/24,x=X(t),y=Y(.346);
     g.fillStyle='#8c9fa1';g.beginPath();g.roundRect(x-5.9,y-14,11.8,28,5);g.fill();
     const glass=g.createLinearGradient(0,y-12,0,y+12);glass.addColorStop(0,'#143849');glass.addColorStop(1,'#5a8391');
     g.fillStyle=glass;g.beginPath();g.roundRect(x-4.6,y-12.5,9.2,25,4);g.fill();
    }
    g.strokeStyle='#aeb5b4';g.lineWidth=1.2;
    for(const [t,w,top,bottom]of [[.159,102,.432,.199],[.743,62,.445,.197],[.216,38,.404,.267]]){
     const x=X(t)-w/2,y=Y(top),h=Y(bottom)-y;g.beginPath();g.roundRect(x,y,w,h,9);g.stroke();
    }
    g.restore();return;
   }
   const shade = g.createLinearGradient(0, y0, 0, y0 + 256);
   shade.addColorStop(0, 'rgba(255,255,255,0.12)');
   shade.addColorStop(0.55, 'rgba(0,0,0,0)');
   shade.addColorStop(1, 'rgba(0,0,0,0.15)');
   g.fillStyle = shade; g.fillRect(0, y0, 2048, 256);
   if (livery === 'white') {
    // Unpainted airframe: retain only the common windows, doors and panel lines.
   } else if (livery === 'eva') {
    // EVA Air: pearl white upper body, sweeping evergreen belly, crisp orange curve.
    g.fillStyle = acType === 'a321' ? '#159950' : '#00843d';
    g.beginPath();
    g.moveTo(px(-0.5), y0 + 256);
    g.lineTo(px(-0.5), y0 + 36);
    g.bezierCurveTo(px(-0.28), y0 + 112, px(-0.10), y0 + 186, px(0.5), y0 + 186);
    g.lineTo(px(0.5), y0 + 256);
    g.closePath(); g.fill();
    g.strokeStyle = '#e85a1b'; g.lineWidth = 8;
    g.beginPath();
    g.moveTo(px(-0.5), y0 + 36);
    g.bezierCurveTo(px(-0.28), y0 + 112, px(-0.10), y0 + 186, px(0.5), y0 + 186);
    g.stroke();
    g.fillStyle = '#00843d'; g.font = 'bold 42px "Segoe UI",Arial,sans-serif'; g.textAlign = 'center';
    g.fillText('EVA AIR', px(0.18), y0 + 50);
   } else if (livery === 'uni') {
    // UNI Air: clean white fuselage with green & orange aft swoosh rising to tail.
    g.fillStyle = '#00843d';
    g.beginPath();
    g.moveTo(px(-0.5), y0 + 256);
    g.lineTo(px(-0.5), y0 + 48);
    g.bezierCurveTo(px(-0.34), y0 + 138, px(-0.22), y0 + 225, px(-0.10), y0 + 256);
    g.closePath(); g.fill();
    g.strokeStyle = '#e85a1b'; g.lineWidth = 8;
    g.beginPath();
    g.moveTo(px(-0.5), y0 + 48);
    g.bezierCurveTo(px(-0.34), y0 + 138, px(-0.22), y0 + 225, px(-0.10), y0 + 256);
    g.stroke();
    g.fillStyle = '#00843d'; g.font = 'bold 34px "Microsoft JhengHei","Segoe UI",sans-serif'; g.textAlign = 'center';
    g.fillText('立榮航空  UNI AIR', px(0.10), y0 + 50);
   } else if (livery === 'fat') {
    // B-28027: the stripes stop behind the pale radome.
    const end = px(.472), aft = px(-.5);
    const band = (top, bottom, color) => {
     g.fillStyle = color;
     g.fillRect(Math.min(aft,end), y0+top, Math.abs(end-aft), bottom-top);
    };
    band(155,159,'#852738');
    band(162,175,'#861c30');
    band(175,186,'#f3edeb');
    band(186,256,'#78162a');
    g.textAlign = 'center';
    const red='#bf1636',ink='#192133';
    fatChinese(t=>px(.270)+(t-.25125)*1680,y0+28,25,.42,red);
    g.save();
    g.font='26px Arial';
    g.textAlign='left';
    const title='Far Eastern Air Transport',width=g.measureText(title).width;
    g.translate(px(.095)-157.5,y0+51);
    g.scale(315/width,1);
    for(let i=0;i<title.length;i++){
     g.fillStyle='FEAT'.includes(title[i])?red:ink;
     g.fillText(title[i],g.measureText(title.slice(0,i)).width,0);
    }
    g.restore();
    noseRegistration('B-28027',.404,145,93,24,'bold 64px Arial','#242634');
   } else if (livery === 'uland') {
    g.save();
    g.translate(px(.5),y0);
    g.scale(isPort?1:-1,1);
    ulandBands();
    g.restore();
    // Navy blue anti-glare panel flush below the forward windshield.
    g.fillStyle = '#102b59';
    g.beginPath();
    g.moveTo(px(0.492), y0 + 102);
    g.lineTo(px(0.436), y0 + 104);
    g.lineTo(px(0.448), y0 + 118);
    g.lineTo(px(0.492), y0 + 119);
    g.closePath();
    g.fill();
    // B-88898 titles. Keep lettering readable on either side of the cabin.
    g.fillStyle='#101b44';
    g.textAlign='center';
    g.save();
    // 瑞聯航空 — narrow, even strokes from the ticket-counter sign.
    g.translate(px(.283)-77,y0+23);
    g.scale(1,1.13);
    g.strokeStyle='#17223c';g.lineWidth=2.85;g.lineJoin='round';g.lineCap='round';
    const chinese=[
     'M1 3H9M5 3V24M1 13H9M1 26L9 22M13 3V8H30V3M21 1V8M11 12H32M21 12L19 17M12 30V17H31V29H28M18 17V29M24 17V29',
     'M0 2H12M3 2V26M10 2V31M3 10H10M3 18H10M0 27L10 24M17 1L13 7L17 8M21 4L13 14L21 13L20 10M27 1L23 7L27 8M31 4L23 14L31 13L30 10M14 18V23H20M20 17V23Q20 29 15 31M25 17V31M25 23H31V18',
     'M1 30Q3 27 3 20V5H14V28Q14 30 10 30M7 5L9 1M7 9L9 13M1 17L16 15M7 20L9 24M21 1L24 5M17 7H32M16 30Q20 27 20 20V12H28V27Q28 30 32 28V24',
     'M14 1L17 4M2 11V5H30V11M12 8Q10 15 2 16M20 8V13Q20 15 30 14M5 20H27M16 20V29M1 29H31'
    ];
    for(const glyph of chinese){g.stroke(new Path2D(glyph));g.translate(41,0);}
    g.restore();
    // Hairlines and tapered downstrokes are independent of installed fonts.
    g.save();
    const titleX=px(isPort?.133:.105);
    g.translate(titleX-149,y0+15);
    g.scale(3.31,4.61);
    g.strokeStyle=g.fillStyle='#101b44';
    g.lineWidth=.68;g.lineCap='round';
    const hairlines=[
     'M3 14C-2 17 1 0 7 1C10 1 9 4 8 7M3 27Q4 33 13 20',
     'M34 10C29 6 35 2 40 1M40 14C45 13 50 1 45 1M35 25C27 35 21 25 28 24C34 22 43 35 49 24',
     'M57 17C56 11 50 16 48 23C45 34 54 29 56 20M56 28Q57 32 63 22M65 20Q74 9 73 18M70 28Q71 31 76 24',
     'M83 17C82 11 76 16 74 23C71 34 80 29 82 20M82 28Q83 31 88 23'
    ];
    for(const d of hairlines)g.stroke(new Path2D(d));
    for(const d of [
     'M6 5Q8 0 9 3L4 26Q2 32 1 26Z M16 2L19 1L12 29L9 30Z M20 17H27L26 18.6H19Z',
     'M45 1C42 2 40 16 35 24L32 27C36 18 39 1 45 1Z M27 24C34 20 42 34 48 25C43 36 33 24 27 26Z',
     'M54 14C49 18 49 28 50 29C44 30 46 17 54 14Z M58 14H61L57 29H54Z',
     'M64 15L67 14L63 29L60 30Z M73 15Q75 15 73 21L71 29H68L72 16Z',
     'M80 14C75 18 75 28 76 29C70 30 72 17 80 14Z M87 2L90 1L83 29H80Z'
    ])g.fill(new Path2D(d));
    g.restore();
    g.font='25px "Times New Roman",serif';
    g.fillText('Group',titleX+190,y0+37,92);
    noseRegistration('B-88898',.400,140,82,23,'600 64px "Segoe UI",Arial,sans-serif','#18366b');
    // Aft registration above the rear cabin windows.
    g.textAlign = 'center';
    g.fillStyle = '#161d24';
    g.font = 'bold 14px "Segoe UI",Arial,sans-serif';
    g.fillText('B-88898', px(-0.115), y0 + 57, 72);
   } else if(livery === 'mandarin-ci' && acType === 'b738'){
    // Second scheme: the linked China Airlines aircraft, including titles and plum tail.
    // u increases towards the nose. Both sides keep readable, non-mirrored lettering.
    const blue='#18246c', pale='#9299c8';
    // Continuous surface-height curves, checked against real WebGL side/belly views.
    // ca is vertical position around the fuselage; same datum as the cabin UVs.
    const stations=[[-.5,-.72],[-.35,-.82],[-.12,-.84],[.02,-.87],[.10,-.78],[.20,-.53],[.30,-.28],[.38,-.02],[.44,.14],[.50,.12]];
    const curve=(rows,u)=>{let i=rows.findIndex(p=>p[0]>=u);if(i<1)return rows[0][1];const a=rows[i-1],b=rows[i],prev=rows[Math.max(0,i-2)],next=rows[Math.min(rows.length-1,i+1)],d=b[0]-a[0],t=(u-a[0])/d,ma=(b[1]-prev[1])/(b[0]-prev[0]),mb=(next[1]-a[1])/(next[0]-a[0]);return (2*t*t*t-3*t*t+1)*a[1]+(t*t*t-2*t*t+t)*d*ma+(-2*t*t*t+3*t*t)*b[1]+(t*t*t-t*t)*d*mb;};
    const upper=u=>curve(stations,u);
    const fillBand=(from,to,c,start=-.5)=>{
     g.fillStyle=c;g.beginPath();for(let i=0;i<=240;i++){const u=start+(.5-start)*i/240;const y=py(from(u));i?g.lineTo(px(u),y):g.moveTo(px(u),y);}
     for(let i=240;i>=0;i--){const u=start+(.5-start)*i/240;g.lineTo(px(u),py(to(u)));}g.closePath();g.fill();
    };
    fillBand(upper,()=>-1,pale);
    // White nose underside rises into the forward blue ribbon; aft belly stays lavender.
    const noseWhite=u=>curve([[.08,-1],[.15,-1],[.24,-.94],[.32,-.83],[.40,-.65],[.46,-.54],[.5,-.48]],u);
    fillBand(noseWhite,()=>-1,'#f5f6f3',.08);
    const navyTop=u=>curve([[.08,-1],[.15,-.96],[.24,-.80],[.32,-.55],[.40,-.31],[.46,-.18],[.5,-.20]],u);
    fillBand(navyTop,noseWhite,blue,.08);
    const center=px(.245),titleWidth=355;
    g.fillStyle='#172650';g.textAlign='center';g.font='italic 600 42px Arial,sans-serif';
    g.save();g.translate(center,y0+65);g.scale(titleWidth/g.measureText('CHINA AIRLINES').width,1);g.fillText('CHINA AIRLINES',0,0);g.restore();
    // The red oval seal follows the title; the forward emblem is SkyTeam.
    const seal=center+titleWidth/2+13;g.save();g.translate(seal,y0+49);g.rotate(-.25);g.fillStyle='#b5264c';g.beginPath();g.ellipse(0,0,8,16,0,0,Math.PI*2);g.fill();g.strokeStyle='#f7e3e7';g.lineWidth=.8;for(let j=-4;j<=4;j+=3){g.beginPath();g.moveTo(j,-10);g.quadraticCurveTo(j+4,-1,j-1,10);g.stroke();}g.restore();
    const skyX=px(.405),skyY=y0+60;g.strokeStyle='#26385a';g.lineWidth=1;g.beginPath();g.arc(skyX,skyY,13,0,Math.PI*2);g.stroke();for(let j=-1;j<=1;j++){g.beginPath();g.moveTo(skyX-8,skyY+j*4);g.bezierCurveTo(skyX-2,skyY+6+j*4,skyX+2,skyY-6+j*4,skyX+8,skyY+j*4);g.stroke();}
    g.fillStyle='#797b80';g.font='500 17px Arial,sans-serif';g.fillText('B-18601',px(.30),y0+137,88);g.fillText('B-18601',px(-.29),y0+76,88);
    g.fillStyle='#686c75';g.font='italic 600 10px Arial,sans-serif';g.fillText('BOEING 737-800',px(-.31),y0+144,120);
   } else if(acType === 'b738'){
    // B-18659: continuous royal-blue aft sweep, cyan nose and lower tail.
    const royal='#12469c',cyan='#68cbe5';
    // Cubic Bezier ribbon edges: one tangent through the whole fuselage,
    // rather than independently eased station segments (which made scallops).
    const bez=(a,b,c,d,t)=>(1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t*t*t*d;
    const segment=(u,a,b,c,d)=>{let lo=0,hi=1;for(let j=0;j<24;j++){const t=(lo+hi)/2;if(bez(a[0],b[0],c[0],d[0],t)<u)lo=t;else hi=t;}return bez(a[1],b[1],c[1],d[1],(lo+hi)/2);};
    const lower=maLower,upper=maUpper;
    const band=(top,bottom,color,start=-.5,end=.5)=>{g.fillStyle=color;g.beginPath();for(let i=0;i<=400;i++){const u=start+(end-start)*i/400;i?g.lineTo(px(u),py(top(u))):g.moveTo(px(u),py(top(u)));}for(let i=400;i>=0;i--){const u=start+(end-start)*i/400;g.lineTo(px(u),py(bottom(u)));}g.closePath();g.fill();};
    // Cyan wraps around the aft cone; its forward edge tapers below the nose band.
    const cyanTop=u=>u<=.325?lower(u):segment(u,[.325,lower(.325)],[.40,.07],[.455,.29],[.5,.26]);
    band(cyanTop,()=>-1,cyan);
    const tip=.325, gap=u=>.080*Math.max(0,Math.min(1,(tip-u)/.16));
    band(upper,u=>lower(u)+gap(u),royal,-.5,tip);
    band(u=>lower(u)+gap(u),lower,'#f5f6f3',-.5,tip);
    // Lower white boundary meets the upper edge smoothly at the nose.
    const belly=u=>segment(u,[-.5,-1.9],[-.17,-1.34],[.13,-.38],[.5,-.065]);
    band(belly,()=>-1,'#eef1f2');
    const title=(key,u,w,h)=>{const a=mandarinTitles[key];g.save();g.translate(px(u)-w/2,y0+44);g.scale(w/a.w,h/a.h);g.fillStyle='#075087';g.fill(new Path2D(a.d),'evenodd');g.restore();};
    // Anchor the nose-side edge of the Chinese title to the first cabin pane.
    const firstPaneU=.5-(B738_CI_CABIN.windows[0]-B738_CI_CABIN.nose)/(B738_CI_CABIN.tail-B738_CI_CABIN.nose);
    const titleLeading=firstPaneU+B738_CI_CABIN.glassWidth/4096;
    const zhCenter=titleLeading-168/4096;
    title('zh',zhCenter,168,29);title('en',zhCenter-(168/2+16+365/2)/2048,365,25);
    g.fillStyle='#315875';g.textAlign='center';g.font='500 17px Arial,sans-serif';
    g.fillText('B-18659',px(.300),y0+177,88);g.fillText('B-18659',px(-.245),y0+65,88);
   } else if (acType === 'atr') {
    // Mandarin Airlines ATR 72-600 (B-16867): sky-blue under-windshield band + deep navy swoosh to tail.
    const royalBlue = '#0c285e', skyBlue = '#5bc0eb';
    // Sky-blue wave ribbon hugging the windshield sill on the nose and sweeping to lower tailcone.
    g.fillStyle = skyBlue;
    g.beginPath();
    g.moveTo(px(0.50), y0);
    g.lineTo(px(0.455), y0);
    g.bezierCurveTo(px(0.43), y0 + 52, px(0.38), y0 + 96, px(0.24), y0 + 116);
    g.bezierCurveTo(px(0.08), y0 + 124, px(-0.12), y0 + 122, px(-0.26), y0 + 116);
    g.bezierCurveTo(px(-0.36), y0 + 110, px(-0.44), y0 + 104, px(-0.50), y0 + 100);
    g.lineTo(px(-0.50), y0 + 256);
    g.bezierCurveTo(px(-0.40), y0 + 230, px(-0.30), y0 + 195, px(-0.20), y0 + 168);
    g.bezierCurveTo(px(-0.08), y0 + 138, px(0.08), y0 + 136, px(0.24), y0 + 130);
    g.bezierCurveTo(px(0.38), y0 + 122, px(0.44), y0 + 92, px(0.50), y0 + 78);
    g.closePath();
    g.fill();
    // Deep navy upper swoosh tapering forward and rising into the tail fin.
    g.fillStyle = royalBlue;
    g.beginPath();
    g.moveTo(px(-0.50), y0);
    g.bezierCurveTo(px(-0.40), y0 + 28, px(-0.30), y0 + 64, px(-0.20), y0 + 86);
    g.bezierCurveTo(px(-0.08), y0 + 102, px(0.10), y0 + 112, px(0.30), y0 + 112);
    g.bezierCurveTo(px(0.16), y0 + 124, px(-0.02), y0 + 130, px(-0.20), y0 + 126);
    g.bezierCurveTo(px(-0.32), y0 + 122, px(-0.42), y0 + 110, px(-0.50), y0 + 100);
    g.closePath();
    g.fill();
    // Titles & registration (B-16867).
    g.fillStyle = royalBlue;
    g.textAlign = 'center';
    g.font = 'italic 700 34px "Microsoft JhengHei",sans-serif';
    g.fillText('華信航空', px(0.23), y0 + 54, 175);
    g.font = 'italic 700 26px "Segoe UI",Arial,sans-serif';
    g.fillText('MANDARIN AIRLINES', px(-0.10), y0 + 52, 260);
    g.font = 'italic 700 18px "Segoe UI",Arial,sans-serif';
    g.fillText('B-16867', px(-0.30), y0 + 70, 96);
   } else {
    // Mandarin Airlines: white fuselage, sky-blue wave ribbon rising into royal blue tail.
    g.fillStyle = '#00449e';
    g.beginPath();
    g.moveTo(px(-0.5), y0 + 256);
    g.lineTo(px(-0.5), y0 + 48);
    g.bezierCurveTo(px(-0.34), y0 + 120, px(-0.26), y0 + 190, px(-0.22), y0 + 256);
    g.closePath(); g.fill();
    g.strokeStyle = '#1b87d4'; g.lineWidth = 16;
    g.beginPath();
    g.moveTo(px(-0.5), y0 + 56);
    g.bezierCurveTo(px(-0.26), y0 + 162, px(-0.04), y0 + 212, px(0.45), y0 + 196);
    g.stroke();
    g.fillStyle = '#00449e'; g.font = 'bold 32px "Microsoft JhengHei","Segoe UI",sans-serif'; g.textAlign = 'center';
    g.fillText('華信航空  MANDARIN AIRLINES', px(0.11), y0 + 50);
   }
   g.strokeStyle = 'rgba(70,85,90,0.22)'; g.lineWidth = 1.6;
   const radomeU = acType === 'a321' ? 0.465 : 0.452;
   g.beginPath(); g.moveTo(px(radomeU), y0 + 48); g.lineTo(px(radomeU), y0 + 230); g.stroke();
   if(acType!=='md82')for (const su of [-0.24, -0.08, 0.08, 0.24]) {
    g.beginPath(); g.moveTo(px(su), y0 + 36); g.lineTo(px(su), y0 + 220); g.stroke();
   }
   if(acType==='b738'&&(livery==='mandarin-ci'||livery==='mandarin')){
    const layout=B738_CI_CABIN,u=x=>.5-(x-layout.nose)/(layout.tail-layout.nose),wy=py(layout.windowCa);
    const outline=(x,y,w,h,r)=>{g.beginPath();g.roundRect(x-w/2,y,w,h,r);g.strokeStyle='#eff0ef';g.lineWidth=2.6;g.stroke();g.strokeStyle='#aab0b5';g.lineWidth=.85;g.stroke();};
    const glass=x=>{const w=layout.glassWidth,h=layout.glassHeight;g.fillStyle='#c1c6ca';g.beginPath();g.roundRect(x-w/2-1,wy-h/2-1,w+2,h+2,4.1);g.fill();const shade=g.createLinearGradient(0,wy-h/2,0,wy+h/2);shade.addColorStop(0,'#20252b');shade.addColorStop(1,'#353b42');g.fillStyle=shade;g.beginPath();g.roundRect(x-w/2,wy-h/2,w,h,3.3);g.fill();};
    for(const center of layout.doors){
     const x=px(u(center)),top=py(.66),bottom=py(-.28);outline(x,top,44,bottom-top,7);
     // Small inspection aperture and latch, rather than a large blue rectangle.
     g.fillStyle='#b0b6ba';g.beginPath();g.ellipse(x,top+19,2.6,1.8,0,0,Math.PI*2);g.fill();
     g.strokeStyle='#8b9298';g.lineWidth=.8;g.beginPath();g.moveTo(x-5,top+44);g.lineTo(x+5,top+44);g.stroke();
    }
    for(const center of layout.windows)if(!layout.exits.includes(center))glass(px(u(center)));
    for(const center of layout.exits){
     const x=px(u(center)),top=py(.48),bottom=py(-.17);outline(x,top,32,bottom-top,7);glass(x);
     g.strokeStyle='#8b9298';g.lineWidth=.75;g.beginPath();g.moveTo(x-4,top+(bottom-top)*.76);g.lineTo(x+4,top+(bottom-top)*.76);g.stroke();
    }
    g.restore();return;
   }
   if(acType==='a321'&&tailSide==='cabinV2'&&typeof drawA321V2Cabin==='function'){
    drawA321V2Cabin(g,px,y0,isPort);
    g.restore();return;
   }
   const doors = acType === 'atr' ? [-0.224, 0.262] : acType === 'b738' ? [-0.353, 0.350] : acType === 'md82' ? [-0.180, 0.365] : [-0.340, -0.095, 0.160, 0.345];
   const doorW = acType === 'atr' ? 34 : acType === 'md82' ? 28 : 26;
   for (const du of doors) {
    const x0 = px(du) - doorW * 0.5, dy0 = py(0.52), dh = py(-0.25) - dy0;
    g.strokeStyle = acType === 'md82' ? (livery === 'uland' ? '#2a3946' : '#8b2933') : 'rgba(55,72,76,0.8)'; g.lineWidth = acType === 'md82' ? 1.8 : 2.6;
    if(acType === 'md82'){
     g.beginPath();g.roundRect(x0,dy0,doorW,dh,5);g.stroke();
     g.fillStyle='#38434a';
     g.beginPath();g.roundRect(x0+doorW*.38,dy0+14,doorW*.24,8,2);g.fill();
     g.fillRect(x0+doorW*.4,dy0+dh*.65,doorW*.2,2);
    }else{
     g.strokeRect(x0, dy0, doorW, dh);
     g.fillStyle = '#1f3947'; g.fillRect(x0 + doorW * 0.32, dy0 + 14, doorW * 0.36, 18);
    }
   }
   if (acType === 'b738' || acType === 'md82') {
    const exits = acType === 'md82' ? [-0.045, -0.010] : [0.022, 0.058];
    for (const eu of exits) {
     if (acType === 'b738') {
      // Overwing hatch surrounds a window on the same datum as the cabin row.
      const ex = px(eu) - 13, ey = py(0.42), eh = py(-0.10) - ey;
      g.strokeStyle = 'rgba(55,72,76,0.85)'; g.lineWidth = 2;
      g.strokeRect(ex, ey, 26, eh);
      g.fillStyle = '#1f3947';
      g.beginPath(); g.roundRect(px(eu) - 5.2, py(0.24) - 8.4, 10.4, 16.8, 4.4); g.fill();
      g.fillStyle = '#a8382e'; g.fillRect(ex + 8, ey + eh - 8, 10, 2);
     } else {
      const ex = px(eu) - 13, ey = py(0.60);
      // Wider than the old hatch, with its window on the cabin-window datum.
      g.strokeStyle = livery === 'uland' ? '#2a3946' : '#8b2933'; g.lineWidth = 1.8;
      g.beginPath();g.roundRect(ex,ey,26,48,5);g.stroke();
      g.fillStyle = '#1f3947';
      g.beginPath();g.roundRect(px(eu)-5.2,py(0.42)-8.4,10.4,16.8,4.4);g.fill();
     }
    }
   }
   const winCount = acType === 'atr' ? 20 : acType === 'b738' ? 34 : acType === 'md82' ? 44 : 42;
   const uStart = acType === 'atr' ? -0.19 : acType === 'b738' ? -0.295 : acType === 'md82' ? -0.220 : -0.315;
   const uEnd = acType === 'atr' ? 0.22 : acType === 'b738' ? 0.285 : acType === 'md82' ? 0.340 : 0.315;
   const wy = py(acType === 'b738' ? .24 : acType === 'atr' ? .26 : .42);
   for (let i = 0; i < winCount; i++) {
    const u = uStart + (uEnd - uStart) * i / (winCount - 1);
    if (doors.some(d => Math.abs(u - d) < 0.022)) continue;
    if (acType === 'b738' && (Math.abs(u - 0.022) < 0.014 || Math.abs(u - 0.058) < 0.014)) continue;
    if (acType === 'md82' && (Math.abs(u + 0.045) < 0.014 || Math.abs(u + 0.010) < 0.014)) continue;
    const wx = px(u);
    g.fillStyle = '#8fa4ab';
    g.beginPath(); g.roundRect(wx - 7.2, wy - 10.4, 14.4, 20.8, 5.5); g.fill();
    g.fillStyle = '#1b3544';
    g.beginPath(); g.roundRect(wx - 5.2, wy - 8.4, 10.4, 16.8, 4.4); g.fill();
   }
   g.restore();
  };
  drawFuselage(0, true);
  drawFuselage(256, false);
  // Bottom half (y: 512..1024): True-aspect Vertical Tail Fin (no sweep shear!).
  g.save();
  g.beginPath(); g.rect(0, 512, 2048, 512); g.clip();
  // Reference artwork traced into scanline shapes; no runtime image loading.
  artwork.mandarin={"h":101,"w":140,"runs":[[88,4,12,1,"#ffb400"],[85,5,18,1,"#ffb400"],[83,6,22,1,"#ffb400"],[81,7,26,1,"#ffb400"],[80,8,28,1,"#ffb400"],[78,9,31,1,"#ffb400"],[77,10,33,1,"#ffb400"],[76,11,35,1,"#ffb400"],[75,12,36,1,"#ffb400"],[75,13,37,1,"#ffb400"],[74,14,39,1,"#ffb400"],[73,15,40,1,"#ffb400"],[73,16,40,1,"#ffb400"],[72,17,42,1,"#ffb400"],[43,18,7,1,"#ffb400"],[72,18,42,1,"#ffb400"],[42,19,11,1,"#ffb400"],[71,19,44,1,"#ffb400"],[44,20,11,1,"#ffb400"],[71,20,44,1,"#ffb400"],[23,21,11,1,"#ffb400"],[46,21,11,1,"#ffb400"],[71,21,44,1,"#ffb400"],[20,22,17,1,"#ffb400"],[47,22,12,1,"#ffb400"],[71,22,44,1,"#ffb400"],[18,23,20,1,"#ffb400"],[48,23,12,1,"#ffb400"],[70,23,46,1,"#ffb400"],[16,24,24,1,"#ffb400"],[49,24,13,1,"#ffb400"],[70,24,46,1,"#ffb400"],[15,25,26,1,"#ffb400"],[50,25,13,1,"#ffb400"],[70,25,46,1,"#ffb400"],[14,26,28,1,"#ffb400"],[50,26,14,1,"#ffb400"],[70,26,46,1,"#ffb400"],[13,27,30,1,"#ffb400"],[51,27,14,1,"#ffb400"],[70,27,46,1,"#ffb400"],[12,28,32,1,"#ffb400"],[52,28,14,1,"#ffb400"],[70,28,9,1,"#ffb400"],[87,28,30,1,"#ffb400"],[11,29,34,1,"#ffb400"],[52,29,15,1,"#ffb400"],[70,29,6,1,"#ffb400"],[90,29,27,1,"#ffb400"],[10,30,36,1,"#ffb400"],[53,30,15,1,"#ffb400"],[70,30,5,1,"#ffb400"],[91,30,26,1,"#ffb400"],[9,31,37,1,"#ffb400"],[53,31,15,1,"#ffb400"],[70,31,4,1,"#ffb400"],[92,31,25,1,"#ffb400"],[9,32,38,1,"#ffb400"],[54,32,15,1,"#ffb400"],[70,32,3,1,"#ffb400"],[93,32,24,1,"#ffb400"],[8,33,40,1,"#ffb400"],[54,33,18,1,"#ffb400"],[94,33,23,1,"#ffb400"],[7,34,41,1,"#ffb400"],[54,34,18,1,"#ffb400"],[95,34,23,1,"#ffb400"],[7,35,42,1,"#ffb400"],[54,35,18,1,"#ffb400"],[96,35,22,1,"#ffb400"],[7,36,43,1,"#ffb400"],[55,36,16,1,"#ffb400"],[96,36,22,1,"#ffb400"],[6,37,44,1,"#ffb400"],[55,37,16,1,"#ffb400"],[97,37,21,1,"#ffb400"],[6,38,45,1,"#ffb400"],[55,38,16,1,"#ffb400"],[98,38,21,1,"#ffb400"],[6,39,45,1,"#ffb400"],[55,39,16,1,"#ffb400"],[98,39,21,1,"#ffb400"],[5,40,47,1,"#ffb400"],[55,40,17,1,"#ffb400"],[99,40,20,1,"#ffb400"],[5,41,47,1,"#ffb400"],[55,41,17,1,"#ffb400"],[99,41,20,1,"#ffb400"],[5,42,33,1,"#ffb400"],[47,42,6,1,"#ffb400"],[54,42,18,1,"#ffb400"],[100,42,20,1,"#ffb400"],[5,43,31,1,"#ffb400"],[49,43,4,1,"#ffb400"],[54,43,18,1,"#ffb400"],[100,43,20,1,"#ffb400"],[5,44,29,1,"#ffb400"],[50,44,3,1,"#ffb400"],[54,44,19,1,"#ffb400"],[101,44,19,1,"#ffb400"],[5,45,28,1,"#ffb400"],[51,45,22,1,"#ffb400"],[101,45,20,1,"#ffb400"],[5,46,28,1,"#ffb400"],[52,46,22,1,"#ffb400"],[102,46,19,1,"#ffb400"],[5,47,27,1,"#ffb400"],[52,47,22,1,"#ffb400"],[102,47,19,1,"#ffb400"],[5,48,26,1,"#ffb400"],[53,48,22,1,"#ffb400"],[102,48,20,1,"#ffb400"],[5,49,26,1,"#ffb400"],[53,49,22,1,"#ffb400"],[103,49,19,1,"#ffb400"],[6,50,25,1,"#ffb400"],[54,50,22,1,"#ffb400"],[103,50,19,1,"#ffb400"],[6,51,24,1,"#ffb400"],[54,51,22,1,"#ffb400"],[104,51,19,1,"#ffb400"],[6,52,24,1,"#ffb400"],[54,52,23,1,"#ffb400"],[104,52,19,1,"#ffb400"],[6,53,24,1,"#ffb400"],[54,53,23,1,"#ffb400"],[105,53,19,1,"#ffb400"],[6,54,24,1,"#ffb400"],[55,54,23,1,"#ffb400"],[106,54,18,1,"#ffb400"],[7,55,23,1,"#ffb400"],[55,55,24,1,"#ffb400"],[106,55,18,1,"#ffb400"],[7,56,23,1,"#ffb400"],[55,56,24,1,"#ffb400"],[107,56,18,1,"#ffb400"],[8,57,23,1,"#ffb400"],[56,57,24,1,"#ffb400"],[107,57,18,1,"#ffb400"],[8,58,23,1,"#ffb400"],[56,58,25,1,"#ffb400"],[108,58,18,1,"#ffb400"],[9,59,22,1,"#ffb400"],[57,59,25,1,"#ffb400"],[109,59,17,1,"#ffb400"],[9,60,23,1,"#ffb400"],[57,60,26,1,"#ffb400"],[109,60,18,1,"#ffb400"],[10,61,22,1,"#ffb400"],[58,61,26,1,"#ffb400"],[110,61,17,1,"#ffb400"],[10,62,22,1,"#ffb400"],[58,62,27,1,"#ffb400"],[111,62,17,1,"#ffb400"],[11,63,22,1,"#ffb400"],[59,63,27,1,"#ffb400"],[112,63,17,1,"#ffb400"],[12,64,21,1,"#ffb400"],[59,64,28,1,"#ffb400"],[112,64,17,1,"#ffb400"],[12,65,22,1,"#ffb400"],[60,65,28,1,"#ffb400"],[113,65,17,1,"#ffb400"],[13,66,21,1,"#ffb400"],[61,66,28,1,"#ffb400"],[114,66,16,1,"#ffb400"],[14,67,21,1,"#ffb400"],[61,67,29,1,"#ffb400"],[115,67,16,1,"#ffb400"],[15,68,21,1,"#ffb400"],[62,68,29,1,"#ffb400"],[116,68,16,1,"#ffb400"],[16,69,20,1,"#ffb400"],[63,69,30,1,"#ffb400"],[117,69,15,1,"#ffb400"],[17,70,20,1,"#ffb400"],[63,70,31,1,"#ffb400"],[118,70,15,1,"#ffb400"],[18,71,20,1,"#ffb400"],[64,71,31,1,"#ffb400"],[120,71,14,1,"#ffb400"],[19,72,20,1,"#ffb400"],[65,72,32,1,"#ffb400"],[121,72,13,1,"#ffb400"],[19,73,20,1,"#ffb400"],[66,73,32,1,"#ffb400"],[123,73,12,1,"#ffb400"],[20,74,20,1,"#ffb400"],[67,74,33,1,"#ffb400"],[125,74,11,1,"#ffb400"],[21,75,20,1,"#ffb400"],[68,75,33,1,"#ffb400"],[127,75,11,1,"#ffb400"],[22,76,20,1,"#ffb400"],[68,76,35,1,"#ffb400"],[24,77,19,1,"#ffb400"],[69,77,36,1,"#ffb400"],[25,78,19,1,"#ffb400"],[70,78,36,1,"#ffb400"],[26,79,19,1,"#ffb400"],[71,79,37,1,"#ffb400"],[27,80,19,1,"#ffb400"],[72,80,38,1,"#ffb400"],[28,81,20,1,"#ffb400"],[73,81,39,1,"#ffb400"],[29,82,20,1,"#ffb400"],[75,82,39,1,"#ffb400"],[30,83,20,1,"#ffb400"],[76,83,36,1,"#ffb400"],[31,84,20,1,"#ffb400"],[77,84,32,1,"#ffb400"],[33,85,20,1,"#ffb400"],[78,85,28,1,"#ffb400"],[34,86,20,1,"#ffb400"],[79,86,24,1,"#ffb400"],[35,87,20,1,"#ffb400"],[81,87,19,1,"#ffb400"],[37,88,20,1,"#ffb400"],[82,88,15,1,"#ffb400"],[38,89,20,1,"#ffb400"],[84,89,9,1,"#ffb400"],[40,90,20,1,"#ffb400"],[42,91,20,1,"#ffb400"],[43,92,20,1,"#ffb400"],[45,93,20,1,"#ffb400"],[47,94,20,1,"#ffb400"],[50,95,19,1,"#ffb400"],[53,96,18,1,"#ffb400"],[56,97,13,1,"#ffb400"]]};
  const art=artwork[livery]||artwork.mandarin;
  const modelKey={b738:'B737-800',a321:'A321-200',atr:'ATR 72-600',md82:'MD-82'}[acType];
  const layout=flights.find(f=>f.model===modelKey&&f.livery===livery)?.tailArtwork;
  const edgeAt=v=>{const rows=layout?.edges||[{v:0,le:0,te:1},{v:1,le:.7,te:1}];let i=rows.findIndex(r=>r.v>=v);if(i<1)i=1;const a=rows[i-1],b=rows[i],t=(v-a.v)/(b.v-a.v||1);return {le:a.le+(b.le-a.le)*t,te:a.te+(b.te-a.te)*t};};
  const fat82=acType==='md82'&&livery==='fat';
  function fatMark(ctx){
   // Map physical fin coordinates into the same UV space as the moving rudder.
   ctx.save();
   ctx.translate(0,1024);ctx.scale(2048/1.23,-512/.629987);
   const right=tailSide==='right';
   ctx.fillStyle='#fff';
   ctx.save();ctx.translate(.847,.345);ctx.scale((right?-1:1)*.001,-.001);
   ctx.transform(1,0,right?.37:-.37,1,0,0);
   const shapes=[
    'M-172 0H-61V30H-83V20H-126V36H-97V56H-126V72H-111V90H-172V72H-159V18H-172Z',
    'M-68 90V72H-56L-27 0H14L46 72H56V90H-6V72H7L3 62H-28L-32 72H-19V90ZM-21 44H-4L-13 20Z',
    'M51 0H172V34H151V19H129V72H144V90H79V72H94V19H72V34H51Z'
   ];
   for(const d of shapes)ctx.fill(new Path2D(d),'evenodd');
   ctx.restore();
   ctx.translate(.664,.212);ctx.scale(right?-.001:.001,-.001);
   ctx.font='500 49px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillText('B-28027',0,0,199);ctx.restore();
  }
  const drawULandLogo=(ctx,cx,cy,w,h,flipX,maskOnly)=>{
   if(acType==='md82'){
    cx=2048*.82/1.23;cy=1024-512*.386;
    h=512*.50;w=h*(100/116)*4*.629987/1.23;
   }
   ctx.save();
   ctx.translate(cx+(flipX?w/2:-w/2),cy-h/2);
   ctx.scale((flipX?-w:w)/100,h/116);
   // Outer deep-blue "U" shield with thick vertical pillars and semicircular bottom.
   ctx.fillStyle=maskOnly?'#01051c':'#0c216e';
   ctx.beginPath();
   ctx.moveTo(8,6);ctx.lineTo(8,66);ctx.arc(50,66,42,Math.PI,0,true);ctx.lineTo(92,6);
   ctx.lineTo(60,6);ctx.lineTo(60,60);ctx.arc(50,60,10,0,Math.PI,false);ctx.lineTo(40,6);
   ctx.closePath();ctx.fill();
   // 4-lobe Chinese auspicious knot (如意結) with crisp white outline separating it from the blue U.
   const knotLoops=new Path2D(
    'M 50,24 C 62,24 68,31 68,40 C 68,51 56,55 50,55 C 44,55 32,51 32,40 C 32,31 38,24 50,24 Z ' +
    'M 50,98 C 62,98 68,91 68,82 C 68,71 56,67 50,67 C 44,67 32,71 32,82 C 32,91 38,98 50,98 Z ' +
    'M 13,61 C 13,49 20,43 29,43 C 40,43 44,55 44,61 C 44,67 40,79 29,79 C 20,79 13,73 13,61 Z ' +
    'M 87,61 C 87,49 80,43 71,43 C 60,43 56,55 56,61 C 56,67 60,79 71,79 C 80,79 87,73 87,61 Z'
   );
   const knotInner=new Path2D('M 50,45 L 66,61 L 50,77 L 34,61 Z');
   ctx.lineCap='round';ctx.lineJoin='round';
   ctx.strokeStyle=maskOnly?'#141414':'#ffffff';ctx.lineWidth=13;ctx.stroke(knotLoops);ctx.stroke(knotInner);
   // A white emissive silhouette bleaches both colours under the tail spots.
   {
    ctx.strokeStyle=maskOnly?'#011809':'#007a3d';ctx.lineWidth=6.2;ctx.stroke(knotLoops);ctx.stroke(knotInner);
    ctx.strokeStyle=maskOnly?'#141414':'#ffffff';ctx.lineWidth=2.6;
    ctx.beginPath();ctx.arc(50,61,5.5,0,Math.PI*2);ctx.stroke();
   }
   ctx.restore();
  };
  if(fat82){
   g.fillStyle='#c81022';g.fillRect(0,512,2048,512);
   g.fillStyle='#f5f6f3';
   g.fillRect(0,936,2048,88);g.fillRect(0,916,2048,16);g.fillRect(0,884,2048,20);
   fatMark(g);
  }else if(paint){paint.fin(g);}else if(livery==='uland'){
   g.fillStyle='#f5f6f3';g.fillRect(0,512,2048,512);
   g.save();g.beginPath();g.rect(0,512,2048,512);g.clip();
   const sx=6.25/1.23,sy=1/.629987;
   g.translate(-(1024+1.58*2048/6.25)*sx,1024-(128+(.435-.62)*512)*sy);
   g.scale(sx,sy);ulandBands();g.restore();
   const v=.42,e=edgeAt(v),cx=(e.le+(e.te-e.le)*.51)*2048,cy=1024-v*512;
   const h=512*.47,w=h*(100/116)*4*(layout?layout.spanY/layout.spanX:1);
   drawULandLogo(g,cx,cy,w,h,tailSide==='right',false);
  }else if(livery==='uni'&&acType==='atr'){
   g.fillStyle='#009342';g.fillRect(0,512,2048,512);
   // Physical fin bounding box, including the long dorsal leading edge.
   const X=x=>(-.65976262-x)/1.24023738*2048,Y=y=>1024-(y-.450057)/.617036*512;
   g.fillStyle='#f5f6f3';g.beginPath();g.moveTo(X(-.659),Y(.45));g.lineTo(X(-1.37),Y(.76));g.bezierCurveTo(X(-1.29),Y(.57),X(-.96),Y(.49),X(-.659),Y(.45));g.closePath();g.fill();
   g.fillStyle='#ed6500';g.beginPath();g.moveTo(X(-1.875),Y(1.067));g.lineTo(X(-1.90),Y(1.067));g.lineTo(X(-1.715),Y(.45));g.lineTo(X(-1.692),Y(.45));g.closePath();g.fill();
   // Trace the distinctive eight-point compass, with elongated vertical points.
   const cx=X(-1.585),cy=Y(.775),sx=2048/1.24023738,sy=512/.617036;
   const outline=[[0,.157],[.016,.043],[.064,.070],[.045,.019],[.112,0],[.045,-.018],[.064,-.070],[.016,-.045],[0,-.157],[-.017,-.045],[-.064,-.070],[-.045,-.018],[-.112,0],[-.045,.019],[-.064,.070],[-.017,.043]];
   g.fillStyle='#ffffff';g.beginPath();outline.forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](cx+x*sx,cy-y*sy));g.closePath();g.fill();g.fillRect(cx-.031*sx,cy-.130*sy,.062*sx,.0025*sy);
  }else if(livery==='white'){
   g.fillStyle='#f5f6f3';g.fillRect(0,512,2048,512);
  }else if(livery==='mandarin'&&acType==='b738'){
   g.fillStyle='#12469c';g.fillRect(0,512,2048,512);
   // Trace the same boundary on the fin atlas, in world coordinates.
   // This is clipped to the atlas: it must never paint over the fuselage rows.
   g.save();g.beginPath();g.rect(0,512,2048,512);g.clip();
   if(typeof B738_V2_WINGS!=='undefined'&&layout){
    const rows=B738_V2_WINGS.fin,maxX=Math.max(...rows.map(r=>r.le)),minY=rows[0].q;
    const X=x=>(maxX-x)/layout.spanX*2048,Y=y=>1024-(y-minY)/layout.spanY*512;
    g.fillStyle='#f5f6f3';g.beginPath();g.moveTo(X(-.6),Y(.56));g.lineTo(X(-.6),Y(1.30));
    for(let j=0;j<=240;j++){const y=1.30-(1.30-.56)*j/240;g.lineTo(X(maTailBoundary(y)),Y(y));}
    g.closePath();g.fill();
   }
   g.restore();
   const v=.51,e=edgeAt(v),cx=(e.le+(e.te-e.le)*.52)*2048,cy=1024-v*512;
   const h=512*.32,w=h*(140/101)*4*(layout?layout.spanY/layout.spanX:1);
   g.save();g.translate(cx+(tailSide==='right'?w/2:-w/2),cy-h/2);g.scale((tailSide==='right'?-w:w)/140,h/101);g.fillStyle='#edbd43';g.fill(new Path2D(mandarinBirdPath),'evenodd');g.restore();
  }else if(livery==='mandarin-ci'){
   g.fillStyle='#f5f6f3';g.fillRect(0,512,2048,512);
   // Lavender-blue sweep at the fin root, white crown, large pink plum blossom.
   const wash=g.createLinearGradient(0,820,0,1024);wash.addColorStop(0,'#ecebf4');wash.addColorStop(1,'#aaa8cf');
   g.fillStyle=wash;g.beginPath();g.moveTo(0,980);g.bezierCurveTo(500,1000,1150,950,2048,820);g.lineTo(2048,1024);g.lineTo(0,1024);g.closePath();g.fill();
   const v=.35,e=edgeAt(v),cx=(e.le+(e.te-e.le)*.52)*2048,cy=1024-v*512;
   const ry=512*.225,rx=ry*1.169*4*(layout?layout.spanY/layout.spanX:1);
   drawPlumBlossom(cx,cy,rx,ry);
  }else{
  g.fillStyle=livery==='fat'?'#ed0016':livery==='eva'||livery==='uni'?'#009342':'#0c285e';g.fillRect(0,512,2048,512);
  if(livery==='uni'){
   // A narrow orange stripe follows the actual trailing edge, including rudder.
   g.fillStyle='#ed6500';g.beginPath();for(let i=0;i<=64;i++){const v=i/64,e=edgeAt(v);const x=e.te*2048-20,y=1024-v*512;i?g.lineTo(x,y):g.moveTo(x,y);}for(let i=64;i>=0;i--){const v=i/64;g.lineTo(edgeAt(v).te*2048+2,1024-v*512);}g.closePath();g.fill();
  }
  if(livery==='fat'){g.fillStyle='#ffffff';g.fillRect(0,925,2048,99);g.fillRect(0,903,2048,13);g.fillRect(0,867,2048,24);}
  const v=livery==='fat'?.40:.53,e=edgeAt(v);
  const cx=(e.le+(e.te-e.le)*(livery==='eva'?.37:.53))*2048,cy=1024-v*512;
  const h=512*(livery==='eva'?.66:livery==='uni'?.48:livery==='fat'?.15:.36);
  const w=h*(art.w/art.h)*4*(layout?layout.spanY/layout.spanX:1);
  g.save();g.translate(cx+(tailSide==='right'?w/2:-w/2),cy-h/2);g.scale((tailSide==='right'?-w:w)/art.w,h/art.h);
  for(const [x,y,width,height,color] of art.runs){g.fillStyle=color;g.fillRect(x,y,width,height+.2);}
  g.restore();
  }
  g.restore();
  const baseW = cv.width, baseH = cv.height;
  const tex = makeCanvasTex(cv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  else if(paint||(livery==='uni'&&acType==='atr')||livery==='mandarin-ci'||(livery==='mandarin'&&acType==='b738')||livery==='uland'||fat82)tex.encoding=THREE.sRGBEncoding;
  tex.anisotropy = isPhone ? 1 : (isTablet ? 4 : 8);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, metalness: 0.02, side: THREE.DoubleSide });
  // Backlight the tail artwork in night scenes. The mask follows the same
  // paint-canvas transform as the logo and stays dark during daytime.
  if(tailSide==='right'||tailSide==='left'){
   const mask=document.createElement('canvas');mask.width=baseW;mask.height=baseH;
   const m=mask.getContext('2d');m.setTransform(baseW/2048,0,0,baseH/1024,0,0);m.fillStyle='#000';m.fillRect(0,0,2048,1024);
   const v=livery==='fat'?.40:.53,e=edgeAt(v);
   const cx=(e.le+(e.te-e.le)*(livery==='eva'?.37:.53))*2048,cy=1024-v*512;
   const h=512*(livery==='eva'?.66:livery==='uni'?.48:livery==='fat'?.15:.36);
   const w=h*(art.w/art.h)*4*(layout?layout.spanY/layout.spanX:1);
   if(fat82){fatMark(m);}else if(livery==='uland'){
    const uv=.42,ue=edgeAt(uv),ucx=(ue.le+(ue.te-ue.le)*.51)*2048,ucy=1024-uv*512;
    const uh=512*.47,uw=uh*(100/116)*4*(layout?layout.spanY/layout.spanX:1);
    drawULandLogo(m,ucx,ucy,uw,uh,tailSide==='right',true);
   }else{
   m.save();m.translate(cx+(tailSide==='right'?w/2:-w/2),cy-h/2);m.scale((tailSide==='right'?-w:w)/art.w,h/art.h);
   for(const [x,y,width,height]of art.runs){m.fillStyle='#fff';m.fillRect(x,y,width,height+.2);}
   m.restore();}mat.emissiveMap=makeCanvasTex(mask);mat.emissive.setHex(0xffe6ad);mat.emissiveIntensity=0;b738NightMaterials.push(mat);
  }
  if(acType==='b738'&&(livery==='mandarin'||livery==='mandarin-ci')&&!tailSide){
   const mask=document.createElement('canvas');mask.width=baseW;mask.height=baseH;
   const m=mask.getContext('2d');m.setTransform(baseW/2048,0,0,baseH/1024,0,0);m.fillStyle='#000';m.fillRect(0,0,2048,1024);
   const layout=B738_CI_CABIN;m.fillStyle='#fff';
   for(const port of [true,false])for(const c of layout.windows){
    const u=.5-(c-layout.nose)/(layout.tail-layout.nose);
    const x=(port?.5-u:u+.5)*2048,y=(port?0:256)+128*(1-layout.windowCa);
    m.beginPath();m.roundRect(x-layout.glassWidth/2,y-layout.glassHeight/2,layout.glassWidth,layout.glassHeight,3.3);m.fill();
   }
   mat.emissiveMap=makeCanvasTex(mask);mat.emissive.setHex(0xffdab0);mat.emissiveIntensity=0;b738NightMaterials.push(mat);
  }
  if(acType==='md82'&&!tailSide){
   const mask=document.createElement('canvas');mask.width=baseW;mask.height=baseH;
   const m=mask.getContext('2d');m.setTransform(baseW/2048,0,0,baseH/1024,0,0);m.fillStyle='#000';m.fillRect(0,0,2048,1024);m.fillStyle='#fff';
   for(const port of [true,false]){
    const px=u=>(port?.5-u:u+.5)*2048,wy=(port?0:256)+128*(1-.42);
    const pane=u=>{m.beginPath();m.roundRect(px(u)-5.2,wy-8.4,10.4,16.8,4.4);m.fill();};
    for(let i=0;i<44;i++){
     const u=-.220+.560*i/43;
     if([-.180,.365].some(d=>Math.abs(u-d)<.022)||[-.045,-.010].some(d=>Math.abs(u-d)<.014))continue;
     pane(u);
    }
    pane(-.045);pane(-.010);
   }
   mat.emissiveMap=makeCanvasTex(mask);mat.emissive.setHex(0xffdab0);mat.emissiveIntensity=0;b738NightMaterials.push(mat);
  }
  if(acType==='a321'&&tailSide==='cabinV2'){
   const mask=document.createElement('canvas');mask.width=baseW;mask.height=baseH;
   const m=mask.getContext('2d');m.setTransform(baseW/2048,0,0,baseH/1024,0,0);m.fillStyle='#000';m.fillRect(0,0,2048,1024);
   for(const port of [true,false]){
    const px=u=>(port?.5-u:u+.5)*2048;
    drawA321V2Cabin(m,px,port?0:256,port,false,true);
   }
   mat.emissiveMap=makeCanvasTex(mask);mat.emissive.setHex(0xffdab0);mat.emissiveIntensity=0;
   b738NightMaterials.push(mat);
  }
  liveryMats.set(texKey, mat);
  return mat;
 }

 // Viewer material variants share immutable position/normal/UV buffers; colours remain private.
 const whiteEnamel=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.65,metalness:.02,side:THREE.DoubleSide});
 const cockpitGlazing=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.09,emissive:0x091420,side:THREE.DoubleSide});
 const atrLens=new THREE.MeshPhongMaterial({color:0xe2f0fa,specular:0xffffff,shininess:55,transparent:true,opacity:.19,depthWrite:false,side:THREE.FrontSide});
 atrLens.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_fragment>',`
   #include <envmap_fragment>
   float lensEdge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.2);
   outgoingLight += vec3(0.25, 0.34, 0.40) * lensEdge;
   diffuseColor.a += 0.58 * lensEdge;
  `);
 };
 const b738Glass=new THREE.MeshPhysicalMaterial({color:0x142028,roughness:.24,metalness:.08,clearcoat:.65,clearcoatRoughness:.16,emissive:0x000000,emissiveIntensity:0,side:THREE.DoubleSide});
 const satinCabins=new WeakMap();
 const viewerGeometryCache=new WeakMap();
 const staticGeoCache=new WeakMap();
 function buildGeometry(polys, smooth, matId = 0, shareable = true) {
  const first=globalThis.ATC_FLEET_VIEWER&&polys[0]?.vertices;
  const entries=first?viewerGeometryCache.get(first)||[]:[];
  const cached=entries.find(e=>e.smooth===smooth&&e.matId===matId&&e.polys.length===polys.length&&e.polys.every((p,i)=>p.vertices===polys[i].vertices&&p.uvs===polys[i].uvs&&p.normalHints===polys[i].normalHints&&p.normalHintsOriented===polys[i].normalHintsOriented&&p.layer===polys[i].layer));
  if(cached){
   const geo=new THREE.BufferGeometry();for(const name of ['position','normal','uv'])if(cached.geo.attributes[name])geo.setAttribute(name,cached.geo.attributes[name]);
   const colours=[],colour=new THREE.Color();for(const p of polys){colour.set(p.color).convertSRGBToLinear();for(let k=1;k<p.vertices.length-1;k++)for(let j=0;j<3;j++)colours.push(colour.r,colour.g,colour.b);}
   geo.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));return geo;
  }
  const shareKey=shareable&&!first&&polys.length?polys[0]:null;
  const shareBucket=shareKey?staticGeoCache.get(shareKey):null;
  if(shareBucket){
   const last=polys[polys.length-1];
   const hit=shareBucket.find(e=>e.smooth===smooth&&e.matId===matId&&e.len===polys.length&&e.last===last);
   if(hit)return hit.geo;
  }
  const pos = [], nrm = [], col = [], uvs = [];
  const hasUV = polys.some(p => p.uvs);
  const prec = smooth && !hasUV && matId > 6.5 ? 2 : 3;
  const vNorms = smooth ? new Map() : null;
  if (smooth) {
   for (const { vertices: v } of polys) {
    for (let i = 1; i < v.length - 1; i++) {
     const a = v[0], b = v[i], c = v[i + 1];
     const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
     const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
     const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
     const len = Math.hypot(nx, ny, nz) || 1;
     for (const p of [a, b, c]) {
      const key = p[0].toFixed(prec) + ',' + p[1].toFixed(prec) + ',' + p[2].toFixed(prec);
      let acc = vNorms.get(key);
      if (!acc) { acc = [0, 0, 0]; vNorms.set(key, acc); }
      // Aircraft wheel-well clipping creates tiny sliver triangles. Giving
      // each sliver a full unit-normal vote made bright diagonal streaks.
      // Area weighting keeps those cuts from dominating a curved surface.
      if(matId>6.5){acc[0]+=nx/len;acc[1]+=ny/len;acc[2]+=nz/len;}
      else{acc[0]+=nx;acc[1]+=ny;acc[2]+=nz;}
     }
    }
   }
  }
  const cObj = new THREE.Color();
  for (const { vertices: v, color, layer, uvs: pUv, normalHints, normalHintsOriented } of polys) {
   cObj.set(color).convertSRGBToLinear();
   for (let i = 1; i < v.length - 1; i++) {
    const idxs = [0, i, i + 1];
    const a = v[0], b = v[i], c = v[i + 1];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    const fn = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    const fl = Math.hypot(fn[0], fn[1], fn[2]) || 1;
    fn[0] /= fl; fn[1] /= fl; fn[2] /= fl;
    for (const k of idxs) {
     const p = v[k];
     let n = smooth ? vNorms.get(p[0].toFixed(prec) + ',' + p[1].toFixed(prec) + ',' + p[2].toFixed(prec)) || fn : fn;
     const hint=normalHints?.[k];
     if(hint?.[3]){const length=Math.hypot(...n)||1,sign=normalHintsOriented?1:n[0]*hint[0]+n[1]*hint[1]+n[2]*hint[2]<0?-1:1,w=hint[3];n=n.map((v,j)=>v/length*(1-w)+hint[j]*sign*w);}
     const nl = Math.hypot(n[0], n[1], n[2]) || 1;
     pos.push(p[0], p[1] + (layer < 3 ? layer * 0.032 : 0), p[2]);
     nrm.push(n[0] / nl, n[1] / nl, n[2] / nl);
     col.push(cObj.r, cObj.g, cObj.b);
     if (hasUV) {
      const uv = pUv ? pUv[k] : [0, 0];
      uvs.push(uv[0], uv[1]);
     }
    }
   }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (hasUV) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if(first){entries.push({smooth,matId,polys:polys.slice(),geo});viewerGeometryCache.set(first,entries);}
  else if(shareKey){
   const bucket=shareBucket||[];
   bucket.push({smooth,matId,len:polys.length,last:polys[polys.length-1],geo});
   if(!shareBucket)staticGeoCache.set(shareKey,bucket);
  }
  return geo;
 }

 // Ground traffic moves by less than a sun-map texel per frame. Share one
 // filtered silhouette texture/geometry per aircraft model+variant, and reuse
 // lightweight mesh instances per active airframe.
 const silhouetteTemplates=new Map();
 const contactMasks=new Map();
 function groundSilhouetteTemplate(frame){
  const key=(frame.model||'')+'|'+(frame.variant||'');
  if(silhouetteTemplates.has(key))return silhouetteTemplates.get(key);
  const size=isPhone?256:512,span=Math.max(frame.length,frame.span)*1.16;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  ctx.translate(size/2,size/2);ctx.scale(size/span,size/span);
  // Fill batches with consistent winding to avoid seams between adjacent faces.
  let count=0;ctx.beginPath();
  for(const {vertices:v} of frame.cleanMesh){
   if(v.length<3)continue;
   const a=v[0];
   for(let i=1;i<v.length-1;i++){
    let b=v[i],c=v[i+1];
    if((b[0]-a[0])*(c[2]-a[2])<(b[2]-a[2])*(c[0]-a[0]))[b,c]=[c,b];
    ctx.moveTo(a[0],a[2]);ctx.lineTo(b[0],b[2]);ctx.lineTo(c[0],c[2]);ctx.closePath();
    if(++count%512===0){ctx.fill();ctx.beginPath()}
   }
  }
  ctx.fill();
  const blur=document.createElement('canvas');blur.width=blur.height=size;
  const brush=blur.getContext('2d');brush.filter=isPhone?'blur(2px)':'blur(3px)';brush.drawImage(canvas,0,0);
  canvas.width=canvas.height=0;
  const mat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(blur),color:0x000000,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5});
  const geo=new THREE.PlaneGeometry(span,span).rotateX(-Math.PI/2);
  const tpl={geo,mat};
  silhouetteTemplates.set(key,tpl);
  return tpl;
 }
 function groundSilhouette(frame){
  if(contactMasks.has(frame))return contactMasks.get(frame);
  const tpl=groundSilhouetteTemplate(frame);
  const mask=new THREE.Mesh(tpl.geo,tpl.mat);
  mask.name='Ground aircraft shadow';mask.renderOrder=1;
  contactMasks.set(frame,mask);scene.add(mask);
  return mask;
 }
 const meshCache = new WeakMap();
 const ownerGroups = new WeakMap();
 let propBlurTex = null;
 function getPropBlurTexture() {
  if (propBlurTex) return propBlurTex;
  const size = 256, c = size / 2, cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(size, size), d = img.data;
  const rMax = c - 3;
  for (let y = 0; y < size; y++) {
   for (let x = 0; x < size; x++) {
    const dx = x + 0.5 - c, dy = y + 0.5 - c, r = Math.hypot(dx, dy) / rMax;
    if (r < 0.16 || r > 1.0) continue;
    const ang = Math.atan2(dy, dx);
    // Soft low-contrast 6-lobe radial blur (avoids harsh strobe/wobble at 30 fps).
    const lobe = 0.5 + 0.5 * Math.cos(ang * 6);
    const streak = 0.55 * lobe + 0.45 * (0.5 + 0.5 * Math.cos(ang * 6 + 0.45));
    const innerFade = Math.min(1, (r - 0.16) / 0.10);
    const outerFade = Math.min(1, (1.0 - r) / 0.05);
    const chordEnv = (0.35 + 0.65 * Math.sin(Math.min(1, (r - 0.16) / 0.78) * Math.PI)) * innerFade * outerFade;
    const tipBand = Math.exp(-Math.pow((r - 0.945) / 0.032, 2)) * (0.85 + 0.15 * lobe);
    const bodyAlpha = (0.11 + 0.13 * streak) * chordEnv;
    const tipAlpha = 0.42 * tipBand;
    const alpha = Math.min(0.55, bodyAlpha + tipAlpha);
    const tipMix = alpha > 1e-4 ? tipAlpha / (bodyAlpha + tipAlpha) : 0;
    const idx = (y * size + x) * 4;
    d[idx]     = Math.round(34 * (1 - tipMix) + 236 * tipMix);
    d[idx + 1] = Math.round(42 * (1 - tipMix) + 226 * tipMix);
    d[idx + 2] = Math.round(46 * (1 - tipMix) + 194 * tipMix);
    d[idx + 3] = Math.round(alpha * 255);
   }
  }
  ctx.putImageData(img, 0, 0);
  propBlurTex = new THREE.CanvasTexture(cv);
  propBlurTex.encoding = THREE.sRGBEncoding;
  return propBlurTex;
 }
 const gearMetalMat = new THREE.MeshStandardMaterial({color:0xaebdc1,metalness:.6,roughness:.3});
 const gearRubberMat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93,metalness:0,side:THREE.DoubleSide});
 const wheelShadowMat = new THREE.MeshBasicMaterial({color:0x101819,transparent:true,opacity:.24,depthWrite:false,side:THREE.DoubleSide});
 const _invM = new THREE.Matrix4(), _vA = new THREE.Vector3(), _vB = new THREE.Vector3(), _vD = new THREE.Vector3(), _vAxis = new THREE.Vector3(), _vEye = new THREE.Vector3(), _vDir = new THREE.Vector3(), _vTarget = new THREE.Vector3();
 function disposeGroupPrivate(grp) {
  const list = grp?.userData?.privateDisposables;
  if (!list) return;
  for (const item of list) {
   if (item?.isMaterial) {
    const idx = b738NightMaterials.indexOf(item);
    if (idx >= 0) b738NightMaterials.splice(idx, 1);
   }
   try { item?.dispose?.(); } catch {}
  }
  list.length = 0;
 }
 function getMeshGroup(mesh, gears, rotors, surfaces, definition) {
  const cacheOwner = definition || mesh;
  let ownerCache = meshCache.get(cacheOwner);
  if (!ownerCache) { ownerCache = new WeakMap(); meshCache.set(cacheOwner, ownerCache); }
  if (ownerCache.has(mesh)) return ownerCache.get(mesh);
  const group = new THREE.Group();
  const privateDisposables = [];
  group.userData.privateDisposables = privateDisposables;
  if (definition) {
   group.userData.airframe = definition;
   let list = ownerGroups.get(definition);
   if (!list) { list = []; ownerGroups.set(definition, list); }
   list.push(group);
  }
  const splitSkin=definition?.model==='ATR 72-600'&&definition.stowedExterior;
  let satinKey;
  const openSet=splitSkin?new Set(mesh):null,closedSet=splitSkin?new Set(definition.stowedExterior):null;
  if(splitSkin){group.userData.openSkin=[];group.userData.closedSkin=[];}
  const buckets = new Map();
  for (const poly of splitSkin?[...mesh,...definition.stowedExterior.filter(p=>!openSet.has(p))]:mesh) {
   const m = poly.material || 0;
   if(poly.satinCabin)satinKey=poly.texKey;
   const mode=splitSkin?(openSet.has(poly)?closedSet.has(poly)?'shared':'open':'closed'):'';
   const key = (poly.reverseDoor||0)+'|'+m + '|' + (poly.texKey || '') + '|' + (poly.smooth ? 1 : 0)+'|'+mode+'|'+!!poly.depthBias+'|'+(poly.finish||'')+(aircraftFX&&definition&&aircraftFX.glass(poly)?'|windshield':'');
   if (!buckets.has(key)) buckets.set(key, { m, texKey: poly.texKey || '', smooth: !!poly.smooth, depthBias:!!poly.depthBias, mode, polys: [] });
   buckets.get(key).polys.push(poly);
  }
  for (const { m, texKey, smooth, polys, mode, depthBias } of buckets.values()) {
   const isTerrain = m === 7 || m === 8;
   const geo = buildGeometry(polys, isTerrain || smooth, m);
   let mat = texKey ? getAircraftLiveryMat(texKey) : (materials[m] || materials[0]);
   if(texKey&&texKey===satinKey){
    if(!satinCabins.has(mat)){
     const satin=mat.clone();satin.roughness=.87;satin.metalness=0;
     if(texKey==='eva|a321|cabinV2'&&typeof a321V2Paints!=='undefined')a321V2Paints.eva.configureCabin?.(satin);
     if(satin.emissiveMap)b738NightMaterials.push(satin);
     satinCabins.set(mat,satin);
    }
    mat=satinCabins.get(mat);
   }
   if(polys.some(p=>['v2Fin','v2Rudder','v2FinRootClosure'].includes(p.airframePart))){
    if(!geo.userData.finNormalsFixed){
     const n=geo.attributes.normal,pos=geo.attributes.position;
     for(let i=0;i<n.count;i++)if(n.getZ(i)*pos.getZ(i)<0)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));
     n.needsUpdate=true;
     geo.userData.finNormalsFixed=true;
    }
    mat=mat.clone();mat.side=THREE.DoubleSide;mat.shadowSide=THREE.DoubleSide;
    privateDisposables.push(mat);
    if(mat.emissiveMap&&!b738NightMaterials.includes(mat))b738NightMaterials.push(mat);
   }
   if(polys[0].finish==='glazing')mat=cockpitGlazing;
   if(polys[0].finish==='atrLens')mat=atrLens;
   if(polys[0].finish==='b738Glazing')mat=b738Glass;
   if(polys[0].finish==='enamel')mat=whiteEnamel;
   if(depthBias){mat=mat.clone();mat.polygonOffset=true;mat.polygonOffsetFactor=-1;mat.polygonOffsetUnits=-2;privateDisposables.push(mat);}
    if(mat.emissiveMap&&!b738NightMaterials.includes(mat))b738NightMaterials.push(mat);
   const obj = new THREE.Mesh(geo, mat);
   obj.userData.origMat = mat;
   if(aircraftFX&&definition){
     obj.material=obj.userData.origMat=aircraftFX.finish(mat,polys[0],m,texKey,smooth);
   }
   // Paint must leave pavement depth intact for screen-space occlusion.
   // Draw after opaque surfaces while retaining depth testing and received shadows.
   if(!definition && [11,12,14].includes(m)){
    obj.material.depthWrite=false;
    obj.renderOrder=m===14?3:2;
   }
   const isFlatGround = polys.every(p => p.vertices.every(v => v[1] < 0.35));
   // The meadow mesh includes raised terrain. Its flat apron-side triangles
   // must not project a second striped surface onto themselves or the pavement.
   obj.castShadow = !isFlatGround && ![4,5,6,7,10,11,12,13,14].includes(m);
   obj.receiveShadow = m !== 6;
   if(['glazing','b738Glazing','atrLens'].includes(polys[0].finish))obj.castShadow=obj.receiveShadow=false;
   group.add(obj);
   if(polys[0].reverseDoor){
    (group.userData.reverseDoors??=[]).push({obj,sign:polys[0].reverseDoor});
   }
   if(mode==='open')group.userData.openSkin.push(obj);
   if(mode==='closed'){group.userData.closedSkin.push(obj);obj.visible=false;}
  }
  if (gears && gears.length) {
   const metal = gearMetalMat;
   group.userData.gears = gears.map(g => {
    const pivotGrp=new THREE.Group();pivotGrp.position.set(...g.pivot);
    const wheelParts=landingWheelPolygons(g),wheelPolys=new Set(wheelParts.flatMap(w=>w.polys));
    const shifted=g.mesh.filter(p=>!wheelPolys.has(p)&&!p.seat).map(p=>({...p,vertices:p.vertices.map(v=>v.map((x,k)=>x-g.pivot[k]))}));
    const rubber=gearRubberMat;
    const buckets=[{polys:shifted.filter(p=>p.gearPart==='tire'),mat:rubber},{polys:shifted.filter(p=>p.gearPart!=='tire'&&p.material===2),mat:materials[2]},{polys:shifted.filter(p=>p.gearPart!=='tire'&&p.material!==2),mat:materials[3]}];
    const leg=new THREE.Group();pivotGrp.add(leg);
    const covers=g.mesh.filter(p=>p.seat);
    let seatCover;
    if(covers.length){
     const local=covers.map(p=>({...p,vertices:p.vertices.map(v=>v.map((x,k)=>x-g.pivot[k]))}));
     const geo=buildGeometry(local,false,0,false),pos=geo.attributes.position,nrm=geo.attributes.normal,base=pos.array.slice(),baseNrm=nrm.array.slice();
     const targetGeo=buildGeometry(covers.map(p=>({...p,vertices:p.seat})),false,0,false);
     const target=targetGeo.attributes.position.array.slice(),targetNrm=targetGeo.attributes.normal.array.slice();
     targetGeo.dispose();
     privateDisposables.push(geo);
     const obj=new THREE.Mesh(geo,materials[3]);obj.userData.origMat=obj.material;
     obj.frustumCulled=false;obj.castShadow=true;obj.receiveShadow=true;pivotGrp.add(obj);
     let last=0;
     seatCover=t=>{
      if(last===t)return;
      last=t;
      for(let i=0;i<base.length;i++){
       pos.array[i]=base[i]+t*(target[i]-base[i]);
       nrm.array[i]=baseNrm[i]+t*(targetNrm[i]-baseNrm[i]);
      }
      pos.needsUpdate=true;nrm.needsUpdate=true;
     };
    }
    for(const {polys,mat} of buckets)if(polys.length){const obj=new THREE.Mesh(buildGeometry(polys,true),mat);obj.userData.origMat=mat;obj.castShadow=true;obj.receiveShadow=true;leg.add(obj);}group.add(pivotGrp);
    const braces=(g.braces||[]).map(b=>({definition:b,rods:[0,1].map(()=>{const rodGeo=new THREE.CylinderGeometry(b.radius,b.radius,1,12);privateDisposables.push(rodGeo);const rod=new THREE.Mesh(rodGeo,metal);rod.userData.origMat=metal;rod.castShadow=true;group.add(rod);return rod;})}));
    const doors=(g.doors||[]).map(d=>{
     const pg=new THREE.Group();pg.position.set(...d.pivot);const buckets=new Map();
     for(const p of d.mesh){const key=p.texKey||'';if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push({...p,vertices:p.vertices.map(v=>v.map((x,k)=>x-d.pivot[k]))});}
     for(const [key,polys] of buckets){const mat=key?getAircraftLiveryMat(key):materials[3],hasDoorFit=!!polys[0].downVertices,geo=buildGeometry(polys,false,0,!hasDoorFit);
      if(hasDoorFit){
       const down=buildGeometry(polys.map(p=>({...p,vertices:p.downVertices.map(v=>v.map((x,k)=>x-d.pivot[k]))})),false,0,false);
       geo.userData.doorFit={base:geo.attributes.position.array.slice(),target:down.attributes.position.array.slice(),baseNrm:geo.attributes.normal.array.slice(),targetNrm:down.attributes.normal.array.slice(),amount:0};
       down.dispose();
       privateDisposables.push(geo);
      }
      const obj=new THREE.Mesh(geo,mat);obj.userData.origMat=mat;if(hasDoorFit)obj.frustumCulled=false;obj.castShadow=true;obj.receiveShadow=true;pg.add(obj);}group.add(pg);return {group:pg,definition:d};
    });
    const wheels=wheelParts.map(w=>{
     const steer=new THREE.Group(),spin=new THREE.Group();steer.position.set(...w.centre.map((x,k)=>x-g.pivot[k]));steer.add(spin);pivotGrp.add(steer);
     const local=w.polys.map(p=>({...p,vertices:p.vertices.map(v=>v.map((x,k)=>x-w.centre[k]))}));
     for(const [polys,mat] of [[local.filter(p=>p.gearPart==='tire'||p.sourcePart&&p.color==='#242d31'),rubber],[local.filter(p=>!(p.gearPart==='tire'||p.sourcePart&&p.color==='#242d31')),materials[2]]])if(polys.length){const obj=new THREE.Mesh(buildGeometry(polys,true),mat);obj.userData.origMat=mat;obj.castShadow=true;obj.receiveShadow=true;spin.add(obj);}
     const shadowGeo=new THREE.CircleGeometry(w.wheel.radius,24);privateDisposables.push(shadowGeo);
     const shadow=new THREE.Mesh(shadowGeo,wheelShadowMat);shadow.rotation.x=-Math.PI/2;shadow.scale.set(1,.72,1);shadow.position.set(w.centre[0],.004,w.centre[2]);group.add(shadow);
     return {...w,steer,spin,shadow};
    });
    let fixedAssembly=null;if(g.fixedMesh?.length){fixedAssembly=new THREE.Mesh(buildGeometry(g.fixedMesh,true),materials[2]);fixedAssembly.userData.origMat=materials[2];fixedAssembly.castShadow=true;group.add(fixedAssembly);}
    let closedSkin=null;
    const panels=g.closedSkin||g.stowedLegCover;
    if(panels?.length){closedSkin=new THREE.Group();const map=new Map();for(const p of panels){const key=p.texKey||'';if(!map.has(key))map.set(key,[]);map.get(key).push(p);}for(const [key,polys] of map){const mat=key?getAircraftLiveryMat(key):materials[3],obj=new THREE.Mesh(buildGeometry(polys,true),mat);obj.userData.origMat=mat;obj.castShadow=true;obj.receiveShadow=true;closedSkin.add(obj);}closedSkin.visible=false;group.add(closedSkin);}
    return {leg,seatCover,group:pivotGrp,definition:g,axis:g.axis,dir:g.dir,braces,doors,wheels,closedSkin,fixedAssembly};
   });
  }
  if (rotors && rotors.length) {
   const isPropModel = /ATR|DH8|Q400|SF34|C[\s-]?130/i.test(definition?.model || '');
   group.userData.rotors = rotors.map(r => {
    const pivotGrp = new THREE.Group();
    pivotGrp.position.set(r.pivot[0], r.pivot[1], r.pivot[2]);
    const shifted = r.mesh.map(poly => ({
     ...poly,
     vertices: poly.vertices.map(v => [v[0] - r.pivot[0], v[1] - r.pivot[1], v[2] - r.pivot[2]])
    }));
    let maxR = 0;
    for (const poly of shifted) for (const v of poly.vertices) { const rr = Math.hypot(v[1], v[2]); if (rr > maxR) maxR = rr; }
    const usePropBlur = !!r.blurRadius || (isPropModel && maxR > 0.14);
    const blurRadius = r.blurRadius || (usePropBlur ? maxR : 0);
    let bladeMat = null, bladeObj = null, blurMat = null, tipBlurMat = null;
    if (usePropBlur) {
     const hubPolys = [], bladePolys = [];
     for (const poly of shifted) {
      let pr = 0;
      for (const v of poly.vertices) { const rr = Math.hypot(v[1], v[2]); if (rr > pr) pr = rr; }
      (pr > 0.058 ? bladePolys : hubPolys).push(poly);
     }
     if (hubPolys.length) {
      const hubGeo = buildGeometry(hubPolys, !!r.smooth);
      const hubObj = new THREE.Mesh(hubGeo, materials[0]);
      hubObj.userData.origMat = materials[0];
      hubObj.castShadow = true; hubObj.receiveShadow = true;
      pivotGrp.add(hubObj);
     }
     if (bladePolys.length) {
      const bladeGeo = buildGeometry(bladePolys, !!r.smooth);
      bladeMat = materials[0].clone();
      bladeMat.transparent = true; bladeMat.opacity = 1;
      privateDisposables.push(bladeMat);
      bladeObj = new THREE.Mesh(bladeGeo, bladeMat);
      bladeObj.userData.origMat = bladeMat;
      bladeObj.castShadow = true; bladeObj.receiveShadow = true;
      pivotGrp.add(bladeObj);
     }
    } else {
     const geo = buildGeometry(shifted, !!r.smooth);
     const rotorMat = materials[r.matteFan ? 9 : 0];
     const obj = new THREE.Mesh(geo, rotorMat);
     obj.userData.origMat = rotorMat;
     obj.castShadow = true;
     obj.receiveShadow = true;
     pivotGrp.add(obj);
    }
    if (blurRadius) {
     const discGeo = new THREE.CircleGeometry(blurRadius, 32);
     discGeo.rotateY(Math.PI / 2);
     blurMat = new THREE.MeshBasicMaterial({ map: getPropBlurTexture(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
     privateDisposables.push(discGeo, blurMat);
     const disc = new THREE.Mesh(discGeo, blurMat);
     disc.position.x = r.blurOffset || 0;
     pivotGrp.add(disc);
    }
    group.add(pivotGrp);
    return { group: pivotGrp, dir: r.dir || 1, bladeMat, bladeObj, blurMat };
   });
  }
  if (surfaces && surfaces.length) {
   group.userData.surfaces = surfaces.map(s => {
    const pivotGrp = new THREE.Group();
    pivotGrp.position.set(s.pivot[0], s.pivot[1], s.pivot[2]);
    const shifted = s.mesh.map(poly => ({
     ...poly,
     vertices: poly.vertices.map(v => [v[0] - s.pivot[0], v[1] - s.pivot[1], v[2] - s.pivot[2]])
    }));
    const trims=[];
    // A rudder can carry distinct port/starboard lettering in one moving group.
    const byTexture=new Map();
    for(const poly of shifted){const key=poly.texKey||'';if(!byTexture.has(key))byTexture.set(key,[]);byTexture.get(key).push(poly);}
    for(const [key,polys] of byTexture){
     const geo=buildGeometry(polys,!!s.smooth),sMat=key?getAircraftLiveryMat(key):polys[0]?.finish==='enamel'?whiteEnamel:materials[3];
     if(s.rootTrim){
      const pos=geo.attributes.position,points=[],v=new THREE.Vector3();
      for(let j=0;j<pos.count;j++){
       v.fromBufferAttribute(pos,j);
       if(Math.abs(v.z+s.pivot[2]-s.side*s.rootTrim.edge)<1e-6)points.push([j,v.clone()]);
      }
      const inverse=new THREE.Quaternion();
      let previous;
      trims.push(angle=>{
       if(previous===angle)return;
       previous=angle;
       inverse.copy(pivotGrp.quaternion).invert();
       for(const [j,base] of points){
        v.copy(base).applyQuaternion(pivotGrp.quaternion);
        v.z=s.side*(s.rootTrim.edge+s.rootTrim.clearance)-pivotGrp.position.z;
        v.applyQuaternion(inverse);
        pos.setXYZ(j,v.x,v.y,v.z);
       }
       pos.needsUpdate=true;
      });
      trims.at(-1)(0);
     }
     const obj=new THREE.Mesh(geo,sMat);obj.userData.origMat=sMat;
     obj.castShadow=true;obj.receiveShadow=true;pivotGrp.add(obj);
    }
    group.add(pivotGrp);
    let fold;
    if(s.bullnose){
     const {pivot,axis,mesh}=s.bullnose;
     const dir=new THREE.Vector3(...axis);
     const local=mesh.map(p=>({...p,vertices:p.vertices.map(v=>v.map((x,k)=>x-pivot[k]))}));
     const nose=new THREE.Mesh(buildGeometry(local,true),materials[3]);
     nose.position.set(...pivot.map((x,k)=>x-s.pivot[k]));
     nose.userData.origMat=nose.material;nose.castShadow=nose.receiveShadow=true;
     pivotGrp.add(nose);
     fold=angle=>nose.quaternion.setFromAxisAngle(dir,angle);
    }
    // Join the fixed and rotating track cross-sections without rotating the forward shell.
    const sleeves=(s.trackJoints||(s.trackJoint?[s.trackJoint]:[])).map(({fixed,moving})=>{
     const n=fixed.length,geo=new THREE.BufferGeometry(),indices=[];
     const pos=new THREE.BufferAttribute(new Float32Array(n*6),3);
     for(let i=0;i<n;i++){
      pos.setXYZ(i,...fixed[i]);
      const j=(i+1)%n;
      indices.push(i,j,n+j,i,n+j,n+i);
     }
     geo.setAttribute('position',pos);geo.setIndex(indices);
     const obj=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xc3cbcd,roughness:.65,side:THREE.DoubleSide}));
     obj.userData.origMat=obj.material;obj.castShadow=true;obj.receiveShadow=true;group.add(obj);
     const local=moving.map(v=>new THREE.Vector3(...v).sub(pivotGrp.position)),p=new THREE.Vector3();
     let last;
     const trackSleeve=angle=>{
      if(last===angle)return;
      last=angle;
      for(let i=0;i<n;i++){
       p.copy(local[i]).applyQuaternion(pivotGrp.quaternion).add(pivotGrp.position);
       pos.setXYZ(i+n,p.x,p.y,p.z);
      }
      pos.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
     };
     trackSleeve(0);
     return trackSleeve;
    });
    const trackSleeve=sleeves.length?angle=>{
     if(s.fowlerTravel){
      const t=Math.max(0,Math.min(1,angle/.6)),[dx,dy,dz]=s.fowlerTravel;
      pivotGrp.position.set(s.pivot[0]+dx*t,s.pivot[1]+dy*t,s.pivot[2]+dz*t);
     }
     for(const update of trims)update(angle);
     for(const update of sleeves)update(angle);
    }:null;
    return { group: pivotGrp, pivot:s.pivot, chord:s.chord, md82:s.md82, a321:s.a321, panel:s.panel, fold, trackSleeve, type: s.type, side: s.side || 0, axis: s.axis || 'z', hingeAxis: s.hingeAxis ? new THREE.Vector3(...s.hingeAxis) : null };
   });
  }
  ownerCache.set(mesh, group);
  return group;
 }

 const threeCam = new THREE.Camera();
 const viewVolume=new THREE.Frustum(),viewProjection=new THREE.Matrix4();
 const bounds=new THREE.Sphere();
 const inView=(x,y,z,radius)=>{
  bounds.center.set(x,y,z);
  bounds.radius=radius;
  return viewVolume.intersectsSphere(bounds);
 };
 const partCache=new WeakMap();
 threeCam.matrixAutoUpdate = false;
 threeCam.matrixWorldAutoUpdate = false;
 const rotM = new THREE.Matrix4();
 const tmpM = new THREE.Matrix4();
 const activeGroups = new Set();
 let lastDrawTime = null;

 const shadowProbe = sunLight.shadow.clone();
 let previousShadowState = [], previousShadowCoverage = [];
 let previousShadowSun, previousShadowUpdate = -Infinity;
 const cachedSpotShadows=new WeakMap();
 function updateUltraNightShadows(weather){
  // The global pass remains enabled. Three.js skips individual cached maps.
  updateDaylightShadow(weather);
  sunLight.shadow.autoUpdate=false;
  sunLight.shadow.needsUpdate=renderer.shadowMap.needsUpdate||!sunLight.shadow.map;
  const spots=[];
  const casters=[];
  scene.traverseVisible(object=>{
   if(!object.layers.test(threeCam.layers))return;
   if(object.isSpotLight&&object.castShadow){
    const shadow=object.shadow;
    shadow.autoUpdate=false;
    shadow.updateMatrices(object);
    const state=[...shadow.matrix.elements,shadow.mapSize.x,shadow.mapSize.y];
    spots.push({shadow,state,frustum:shadow.getFrustum()});
   }else if(object.castShadow&&object.geometry){
    casters.push(object);
   }
  });
  for(const object of casters){
   const affected=spots.filter(({frustum})=>!object.frustumCulled||frustum.intersectsObject(object));
   if(!affected.length)continue;
   const geometry=object.geometry;
   const materials=Array.isArray(object.material)?object.material:[object.material];
   const signature=[object.id,...object.matrixWorld.elements,geometry.id,geometry.index?.version,
    geometry.drawRange.start,geometry.drawRange.count,object.instanceMatrix?.version,
    object.customDepthMaterial?.id,object.customDepthMaterial?.version];
   for(const material of materials)signature.push(material.id,material.version,material.visible);
   for(const attribute of Object.values(geometry.attributes))signature.push(attribute.id,attribute.version);
   for(const {state} of affected)state.push(...signature);
  }
  for(const {shadow,state} of spots){
   const previous=cachedSpotShadows.get(shadow);
   shadow.needsUpdate=!shadow.map||!previous||state.length!==previous.length||
    state.some((value,index)=>!Object.is(value,previous[index]));
   if(shadow.needsUpdate)cachedSpotShadows.set(shadow,state);
  }
 }
 // Alternate buffers so cached shadow comparisons do not allocate an array per frame.
 let nextCasterState=[];
 function updateDaylightShadow(weather) {
  scene.updateMatrixWorld();
  sunLight.target.updateWorldMatrix(true, false);
  const shadow = sunLight.shadow;
  const coverage = [weather, ...sunLight.target.matrixWorld.elements,
   ...shadow.camera.projectionMatrix.elements, shadow.mapSize.x, shadow.mapSize.y];
  const changed = (next, previous) => next.length !== previous.length ||
   next.some((value, index) => !Object.is(value, previous[index]));
  const coverageChanged = changed(coverage, previousShadowCoverage);
  const now = performance.now();
  const sunMoved = !previousShadowSun || !sunLight.position.equals(previousShadowSun);
  const sunDue = sunMoved && now - previousShadowUpdate >= 1000;

  // Reuse the frustum of the rendered map until the sun or coverage needs an update.
  let frustum = shadow.getFrustum();
  if (coverageChanged || sunDue) {
   shadowProbe.camera.copy(shadow.camera);
   shadowProbe.updateMatrices(sunLight);
   frustum = shadowProbe.getFrustum();
  }
  const state=nextCasterState;
  state.length=0;
  scene.traverseVisible(obj => {
   if (!obj.castShadow || !obj.geometry || !obj.layers.test(threeCam.layers)) return;
   if (obj.frustumCulled && !frustum.intersectsObject(obj)) return;
   const geo = obj.geometry;
   // Forest patches and merged structural parts are immutable in world space.
   if(obj.userData.nearCrown||obj.userData.staticTerminal){
    state.push(obj.id,geo.id,obj.instanceMatrix.version,obj.count);
    return;
   }
   state.push(obj.id, ...obj.matrixWorld.elements, geo.id, geo.index?.version,
    obj.material.id, obj.material.version, obj.customDepthMaterial?.id, obj.instanceMatrix?.version);
   for (const attr of Object.values(geo.attributes)) state.push(attr.id, attr.version);
  });
  renderer.shadowMap.needsUpdate = coverageChanged || sunDue || changed(state, previousShadowState);
  if (renderer.shadowMap.needsUpdate) {
   nextCasterState=previousShadowState;
   previousShadowState = state;
   previousShadowCoverage = coverage;
   previousShadowSun = sunLight.position.clone();
   previousShadowUpdate = now;
  }
 }

 let firstGPUFrame=true,recoveryPixelLimit=Infinity;
 const draw = function draw(items, cam, w, h, scale, dpr, time = 0, weather = 'morning', paused = false) {
  if(renderer.getContext().isContextLost())return;
  if(lamps.length&&!vergeMask)vergeMask=buildVergeMask(typeof siteGroups==="undefined"?items:siteGroups);
  const frameStart=performance.now();
  const monitor=surface.id==='lit-scene'&&globalThis.RCBSPerf?.enabled;
  if(monitor){renderer.info.autoReset=false;renderer.info.reset();}
  const realNow = frameStart * 0.001;
  const dt = paused || lastDrawTime === null ? 0 : Math.max(0, Math.min(0.06, realNow - lastDrawTime));
  lastDrawTime = realNow;
  const q=quality?.current;
  updateSatelliteQuality();
  if(q){
   const size=Math.min(q.shadow,maxShadow);
   const enabled=size>0;
   if(shadowSize!==(size||1)||sunLight.castShadow!==enabled){
    shadowSize=size||1;
    sunLight.shadow.map?.dispose();
    sunLight.shadow.map=null;
    sunLight.shadow.mapSize.set(shadowSize,shadowSize);
    renderer.shadowMap.enabled=sunLight.castShadow=enabled;
    previousShadowCoverage=[];
    renderer.shadowMap.needsUpdate=enabled;
   }
  }
  const nativeDpr=isMobile?dpr:Math.min(dpr,ultra?2:1.5);
  const configuredDpr=q?Math.min(nativeDpr*q.scale/100,Math.sqrt(quality.pixelLimit/Math.max(1,w*h)),renderer.capabilities.maxTextureSize/Math.max(1,w,h)):nativeDpr;
  const useDpr=Math.min(configuredDpr,Math.sqrt(recoveryPixelLimit/Math.max(1,w*h)));
  if (renderer.getPixelRatio() !== useDpr) renderer.setPixelRatio(useDpr);
  const cw = Math.round(w), ch = Math.round(h);
  if (surface.width !== Math.floor(cw * useDpr) || surface.height !== Math.floor(ch * useDpr)) {
   renderer.setSize(cw, ch, false);
  }
  uniforms.time.value = time;

  // Match airport-3d.js view & projection matrix exactly.
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const camY = cam.y || 0;
  // Three.js lights in eye space, looking down -Z. Move the perspective
  // eye off the orbit target and compensate in projection to keep HUD alignment.
  const k = cam.perspective ? scale / (h * 1.02) : 0;
  threeCam.isOrthographicCamera = k === 0;
  const eyeDistance = k > 0 ? 1 / k : 0;
  // At grazing angles slope bias can push whole hills behind the sea.
  if (ultra) {
   const biasScale = k > 0 ? 1 - THREE.MathUtils.smoothstep(camY, 40, 120) : 1;
   terrainMat.polygonOffsetFactor = 2 * biasScale;
   terrainMat.polygonOffsetUnits = 2 * biasScale;
   terrainMat.polygonOffset = biasScale > 0;
  }
  const viewM = threeCam.matrixWorldInverse;
  viewM.set(
   cy, 0, -sy, -(cam.x * cy - cam.z * sy),
   -sy * sp, cp, -cy * sp, -(-cam.x * sy * sp + camY * cp - cam.z * cy * sp),
   sy * cp, sp, cy * cp, -(cam.x * sy * cp + camY * sp + cam.z * cy * cp) - eyeDistance,
   0, 0, 0, 1
  );
  threeCam.matrixWorld.copy(viewM).invert();


  const vx = 2 * scale / w, vy = 2 * scale / h;
  const projM = threeCam.projectionMatrix;
  if (k > 0) {
   let nearD = Math.min(12, (camY > 40 ? .45 : camY > 12 ? .28 : .12) / k);
   if (cam.viewMode === 2 || (cam.viewMode === 6 && !cam.plan) || (cam.tracking && (cam.viewMode === 3 || cam.viewMode === 4))) {
    // Keep the near plane in front of the runway foreground when the eye is low, and close enough for belly shots at altitude.
    const eyeClearance = threeCam.matrixWorld.elements[13] - tyreContactHeight;
    nearD = Math.min(nearD, Math.max(.025, eyeClearance * .45));
    if (cam.viewMode === 6 && (cam.directorShot === 'belly-fwd' || cam.directorShot === 'belly-aft')) nearD = Math.min(nearD, .12);
   }
   const farD = camY > 40 ? 22000 : 17000;
   const A = (farD + nearD) / (farD - nearD), B = (-2 * nearD * farD) / (farD - nearD);
   projM.set(
    vx, 0, 0, 0,
    0, vy, 0.04 * k, 0,
    0, 0, -A * k, B * k,
    0, 0, -k, 0
   );
  } else {
   projM.set(
    vx, 0, 0, 0,
    0, vy, 0, -0.04,
    0, 0, -1 / (cam.depthRange || (cam.plan ? 2400 : 9500)), 0,
    0, 0, 0, 1
   );
  }
  threeCam.projectionMatrixInverse.copy(projM).invert();

  // Stabilized directional shadow frustum (quantized reach + texel snapping).
  const kScale=siteScale/.16;
  let reach = Math.round(256*kScale), sx = 0, sz = 0;
  if (cam.tracking && (cam.viewMode === 1 || (cam.viewMode === 6 && (cam.directorShot === 'v1' || cam.directorShot === 'belly-fwd' || cam.directorShot === 'belly-aft'))) && (Math.abs(cam.x)>160*kScale || Math.abs(cam.z)>100*kScale || camY>40)) {
   const rawReach = Math.max(96, w / scale, h / (scale * Math.sin(Math.max(0.2, cam.pitch))));
   reach = Math.min(512, Math.pow(2, Math.ceil(Math.log2(rawReach))));
   const texel = (2 * reach) / shadowSize;
   sx = Math.round((cam.x - camY * 1.14) / texel) * texel;
   sz = Math.round((cam.z + camY * 0.58) / texel) * texel;
  }
  // Keep the solar projection fixed while following ground traffic.
  if(reach===Math.round(256*kScale) && sx===0 && sz===0)reach=Math.round(176*kScale);
  sunLight.target.position.set(sx, 0, sz);
  // sunLight.position is updated below from physical Kinmen solar position.
  sunLight.target.updateMatrixWorld();
  const sCam = sunLight.shadow.camera;
  sCam.left = -reach; sCam.right = reach;
  sCam.top = reach; sCam.bottom = -reach;
  sCam.updateProjectionMatrix();

  const wxCfg = {
   morning: { fogD: 0.00005, fogC: 0xb8d0de, sunC: 0xfff7ed, sunI: 1.15, hemiI: 0.55, zen: [0.16, 0.38, 0.64], hor: [0.66, 0.78, 0.85], sCol: [0.65, 0.55, 0.38], day: 90, exp: 0.95 },
   fog: { fogD: 0.0075, fogC: 0xcbd6da, sunC: 0xe2eaee, sunI: 0.55, hemiI: 0.75, zen: [0.66, 0.72, 0.75], hor: [0.80, 0.84, 0.86], sCol: [0.18, 0.19, 0.18], day: 90, exp: 0.92 },
   crosswind: { fogD: 0.00022, fogC: 0x9fb8c7, sunC: 0xf4f8fc, sunI: 1.05, hemiI: 0.58, zen: [0.14, 0.32, 0.52], hor: [0.58, 0.69, 0.77], sCol: [0.5, 0.48, 0.4], day: 90, exp: 0.95 },
   dusk: { fogD: 0.00032, fogC: 0xd19a78, sunC: 0xffa45b, sunI: 1.05, hemiI: 0.44, zen: [0.16, 0.18, 0.36], hor: [0.85, 0.52, 0.36], sCol: [0.95, 0.48, 0.2], day: 90, exp: 0.95 },
   night: { fogD: 0.0002, fogC: 0x0d1a29, sunC: 0x9bbce6, sunI: 0.045, hemiI: 0.068, zen: [0.020, 0.032, 0.062], hor: [0.088, 0.105, 0.145], sCol: [0.18, 0.24, 0.36], day: 90, exp: 0.92 }
  }[weather] || { fogD: 0.00005, fogC: 0xb8d0de, sunC: 0xfff7ed, sunI: 1.15, hemiI: 0.55, zen: [0.16, 0.38, 0.64], hor: [0.66, 0.78, 0.85], sCol: [0.65, 0.55, 0.38], day: 90, exp: 0.95 };
  renderer.toneMappingExposure = wxCfg.exp;
  scene.fog.color.setHex(wxCfg.fogC);
  scene.fog.density = k > 0 ? wxCfg.fogD : (weather === 'fog' ? 0.0025 : 0);
  const sunVec=computeKinmenSunDir(localMinutes(time,weather)/60,wxCfg.day);
  const elevation=sunVec[1];
  const daylight=weather==="night"?1:THREE.MathUtils.smoothstep(elevation,-.1,.12);
  const direct=THREE.MathUtils.smoothstep(elevation,0,.28);
  const moon=THREE.MathUtils.smoothstep(-elevation,0,.15);
  sunLight.color.setHex(elevation<0?0x9bbce6:wxCfg.sunC);
  sunLight.intensity=wxCfg.sunI*direct+(weather==="night"?0.16:0.06)*moon;
  hemiLight.intensity=(surface.id!=='lit-scene'?.085:.014)+(wxCfg.hemiI-(surface.id!=='lit-scene'?.085:.014))*daylight;
  const darkness=weather==="night"?1:1-daylight;
  lightVillages(darkness,dpr);
  if(tarRadar?.userData?.rotor)tarRadar.userData.rotor.rotation.y=time*1.25;
  updateOptics(time,Math.max(darkness,weather==="fog"?.68:0),cam,dpr);
  waterMat.roughness=farSeaMat.roughness=.43+.36*darkness;
  for(const material of illuminatedSigns)material.color.setScalar(.62+.24*darkness);
  b738Glass.emissiveIntensity=0;
  for(const material of b738NightMaterials)material.emissiveIntensity=.65*darkness;
  const apronI=2.15*darkness;
  for (const pl of apronLights) pl.intensity = apronI;
  updateUltra?.(dt, weather, elevation, direct,threeCam,scale,h);
  if(updateCoast)updateCoast(dt,weather,daylight,direct,cam.perspective);
  skyMesh.position.set(cam.x, 0, cam.z);
  farSeaMesh.position.set(cam.x, -1.6, cam.z);
  skyMat.uniforms.zenithCol.value.set(...wxCfg.zen);
  skyMat.uniforms.horizonCol.value.set(...wxCfg.hor);
  skyMat.uniforms.sunCol.value.set(...wxCfg.sCol);
  skyMat.uniforms.sunCol.value.multiplyScalar(direct);
  skyMat.uniforms.zenithCol.value.multiplyScalar(.12+.88*daylight);
  skyMat.uniforms.horizonCol.value.multiplyScalar(.16+.84*daylight);
  scene.fog.color.multiplyScalar(.16+.84*daylight);
  // Approximate night fill opposite the sun, fading through zero at sunset.
  // Quantize shadow light direction and clamp grazing elevation to prevent dusk shadow shimmer.
  const shadowSunVec=computeKinmenSunDir(Math.round(localMinutes(time,weather)*2)/120,wxCfg.day);
  const sElev=shadowSunVec[1],direction=sElev<0?-1:1;
  const lx=direction*shadowSunVec[0],ly=Math.max(.18,Math.abs(sElev)),lz=direction*shadowSunVec[2];
  const lLen = Math.hypot(lx, ly, lz) || 1;
  sunLight.position.set(sx + (lx / lLen) * SUN_DIST, (ly / lLen) * SUN_DIST, sz + (lz / lLen) * SUN_DIST);
  skyMat.uniforms.sunDir.value.set(sunVec[0], sunVec[1], sunVec[2]).normalize();

  weatherFX?.update(dt,darkness,cam.perspective,sunLight,hemiLight,apronLights);
  const preview=showTerminal();
  if(terminal?.userData.setNight)terminal.userData.setNight(darkness);
  if(preview){
   for(const [stand,move] of terminal.userData.bridges){
    const item=items.find(o=>o.flight&&bridgeStand(o.flight)===stand&&bridgeExtension(o.flight,time)>0);
    if(!item){move(0);continue}
    const {flight,airframe}=item;
    let door=doorCache.get(airframe);
    if(!door){
     const layout=B738_CI_CABIN;
     const ci=airframe.model==='B737-800'&&['mandarin','mandarin-ci'].includes(airframe.livery);
     const x=airframe.length*(ci?.5-(layout.doors[0]-layout.nose)/(layout.tail-layout.nose):bridgeDoors[airframe.model]);
     // Sample the port skin at the painted L1 station, once per airframe.
     let radius=0,height=0;
     for(const {vertices:v} of airframe.cleanMesh){
      for(let i=0;i<v.length;i++){
       const a=v[i],b=v[(i+1)%v.length];
       if((a[0]>x)===(b[0]>x))continue;
       const t=(x-a[0])/(b[0]-a[0]),r=-a[2]-t*(b[2]-a[2]);
       if(r>radius&&r<.34){radius=r;height=a[1]+t*(b[1]-a[1])}
      }
     }
     door=new THREE.Vector3(x,height||.52,-(radius||.25));
     doorCache.set(airframe,door);
    }
    const target=_vTarget.copy(door).applyAxisAngle(upAxis,-item.angle);
    target.add(_vA.set(item.x,item.y,item.z)).sub(terminal.position).divide(terminal.scale);
    move(bridgeExtension(flight,time),target);
   }
  }
  aircraftFX?.begin(time,darkness,cam,threeCam);
  viewerFX?.begin(time,darkness,cam,threeCam);
  weatherFX?.resetContacts();
  for(const mask of contactMasks.values())mask.visible=false;
  const compact=quality?.compact&&terminal;
  if(compact&&!compactAssets)compactAssets=globalThis.RCBSCompact.install(THREE,terminal,items,materials);
  const nextGroups = new Set();
  viewVolume.setFromProjectionMatrix(viewProjection.multiplyMatrices(projM,viewM));
  let visibleCount=0,totalCount=0;
  const tailLightCandidates=[];
  camWorldPos.setFromMatrixPosition(threeCam.matrixWorld);
  for (const item of items) {
   const definition=item.airframe||flights.find(f=>f.cleanMesh===item.mesh||f.mesh===item.mesh);
   const splitSkin=definition?.model==='ATR 72-600'&&definition.stowedExterior;
   const exterior=(item.gear??1)<=.001&&definition?.stowedExterior;
   const grp=getMeshGroup(splitSkin?definition.cleanMesh:exterior||item.mesh,
    !splitSkin&&exterior?[]:item.gears,item.rotors,item.surfaces,definition);
   if(splitSkin){
    for(const obj of grp.userData.openSkin)obj.visible=!exterior;
    for(const obj of grp.userData.closedSkin)obj.visible=!!exterior;
   }
   if(['B737-800','A321-200','A321-100','MD-82','ATR 72-600'].includes(item.airframe?.model)){
    const a321=item.airframe.model.startsWith('A321'),md82=item.airframe.model==='MD-82',atr=item.airframe.model==='ATR 72-600';
    if(!grp.userData.nightLights){
     const lamps=grp.userData.nightLights=[];
     const addLamp=(x,y,z,r,flash=false)=>{
      const lens=new THREE.SphereGeometry(r,16,10);
      const glass=new THREE.MeshStandardMaterial({color:0xbac7ce,roughness:.28});
      const bulb=new THREE.Mesh(lens,glass);
      bulb.position.set(x,y,z);
      grp.add(bulb);
      grp.userData.privateDisposables.push(lens,glass);
      if(!atr||flash){
       bulb.scale.x=.78;
       const base=new THREE.CylinderGeometry(r*1.5,r*1.24,r*2.5,16);
       const metal=new THREE.MeshStandardMaterial({color:0x626c70,metalness:.32});
       const socket=new THREE.Mesh(base,metal);
       socket.rotation.z=-Math.PI/2;
       socket.position.set(x+r*1.35,y,z);
       grp.add(socket);
       grp.userData.privateDisposables.push(base,metal);
      }
      lamps.push({bulb,flash});
     };
     if(atr){
      const {centre,radius}=item.airframe.tailLamp;
      addLamp(...centre,radius);
      addLamp(centre[0]-.012,centre[1]-.017,0,.006,true);
     }else if(a321){
      // Tail plate, recessed APU outlet and two separate glazed apertures.
      const part=(geometry,color,x,y)=>{
       const material=new THREE.MeshStandardMaterial({color,roughness:.44,side:THREE.DoubleSide});
       const mesh=new THREE.Mesh(geometry,material);
       mesh.position.set(x,y,0);
       grp.add(mesh);
       grp.userData.privateDisposables.push(geometry,material);
       return mesh;
      };
      part(new THREE.CylinderGeometry(.037,.036,.009,40),0x655f5b,-3.094,.726).rotation.z=Math.PI/2;
      part(new THREE.CylinderGeometry(.015,.015,.004,32),0x161313,-3.100,.728).rotation.z=Math.PI/2;
      part(new THREE.TorusGeometry(.015,.0016,8,32),0x98867a,-3.103,.728).rotation.y=Math.PI/2;
      for(const flash of [false,true]){
       const points=Array.from({length:17},(_,i)=>{
        const t=i/8-1;
        return new THREE.Vector3(0,flash?.754-.008*t*t:.703,t*(flash?.018:.011));
       });
       const curve=new THREE.CatmullRomCurve3(points);
       const r=flash?.0034:.0047;
       const tube=radius=>{
        const geo=new THREE.TubeGeometry(curve,16,radius,10,false);
        const index=Array.from(geo.index.array);
        for(let i=1;i<9;i++)index.push(0,i,i+1,176,177+i,176+i);
        geo.setIndex(index);
        return geo;
       };
       part(tube(r+.0015),0x302e2d,-3.099,0);
       const bulb=part(tube(r),0xc3cbcc,-3.102,0);
       lamps.push({bulb,flash,centre:curve.getPoint(.5).add(bulb.position)});
      }
     }
     else if(md82)for(const side of [-1,1])addLamp(-.837,.3693,side*2.274307,.008);
     else{
      for(const side of [-1,1])addLamp(-.752,.637,side*2.446,.008);
      addLamp(-2.521,.72083,0,.011,true);
     }
    }
    if(darkness>0&&inView(item.x,item.y,item.z,5)){
     const dx=item.x-camWorldPos.x,dy=item.y-camWorldPos.y,dz=item.z-camWorldPos.z;
     tailLightCandidates.push({grp,model:item.airframe.model,distSq:dx*dx+dy*dy+dz*dz});
    }
   }
   if(compact&&!item.airframe){
    compactAssets.register(grp,item.name);
    if(!compactBatches&&/^(Airfield building |Ground equipment shelters|Solar array |TAR radar)/.test(item.name))structures.add(grp);
   }
   nextGroups.add(grp);
   if (grp.parent !== scene) scene.add(grp);
   grp.matrixAutoUpdate = false;
   const ca = Math.cos(item.angle || 0), sa = Math.sin(item.angle || 0);
   const cp2 = Math.cos(item.pitch || 0), sp2 = Math.sin(item.pitch || 0);
   const cb = Math.cos(item.bank || 0), sb = Math.sin(item.bank || 0);
   // Compose T * Ry(-angle) * Rz(pitch) * Rx(roll) to match aircraft local coordinates.
   grp.matrix.makeTranslation(item.x || 0, item.y || 0, item.z || 0);
   rotM.set(ca, 0, -sa, 0, 0, 1, 0, 0, sa, 0, ca, 0, 0, 0, 0, 1);
   grp.matrix.multiply(rotM);
   rotM.set(cp2, -sp2, 0, 0, sp2, cp2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
   grp.matrix.multiply(rotM);
   rotM.set(1, 0, 0, 0, 0, cb, -sb, 0, 0, sb, cb, 0, 0, 0, 0, 1);
   grp.matrix.multiply(rotM);
   grp.matrixWorldNeedsUpdate = true;
   const strobes=viewerFX?item.previewLights:['air','takeoff','approach','roll','missed'].includes(item.flight?.phase);
   grp.userData.strobeOn=!!strobes&&time%1.18<.095;
   if(aircraftFX&&item.flight)aircraftFX.track(grp,item);
   viewerFX?.preview(grp,item);
   if (item.flight) grp.userData.flight = item.flight;
   if(grp.userData.nightLights){
    _invM.copy(grp.matrix).invert();
    const preview=!!viewerFX;
    for(const {bulb:tail,flash,centre} of grp.userData.nightLights){
     let aftCos;
     if(k>0){
      _vEye.setFromMatrixPosition(threeCam.matrixWorld).applyMatrix4(_invM).sub(centre||tail.position);
      aftCos=-_vEye.x/Math.max(.0001,_vEye.length());
     }else{
      _vDir.set(sy*cp,sp,cy*cp).transformDirection(_invM);
      aftCos=-_vDir.x;
     }
     const on=flash?grp.userData.strobeOn:!preview||item.previewLights;
     const gain=on?THREE.MathUtils.smoothstep(aftCos,Math.cos(70*Math.PI/180),.65):0;
     tail.material.emissive.setHex(flash?0xffffff:0xfff2da);
     tail.material.emissiveIntensity=gain*(flash?5:1.3);
     if(item.airframe.model==='ATR 72-600'&&!flash)tail.visible=gain>0;
    }
   }

   const detailed=!item.airframe||inView(item.x,item.y,item.z,5);
   if(item.airframe){totalCount++;if(detailed)visibleCount++;}
   if (grp.userData.gears) {
    const extension=Math.max(0,Math.min(1,item.gear??1));
    const defs=grp.userData.gears.map(g=>g.definition),wheelbase=Math.abs(defs[0].wheels[0].centre[0]-defs[1].wheels[0].centre[0]);
    grp.userData.wheelMotion=groundWheelMotion(grp.userData.wheelMotion,item,wheelbase);
    const motion=grp.userData.wheelMotion;
    if(detailed||grp.userData.lastExtension!==extension||grp.userData.lastContact!==item.groundContact)
    for(const g of grp.userData.gears){
     const pose=landingGearPose(g.definition,extension);
     if(g.definition.stowedLegCover){
      const parked=pose.travel===1;
      g.leg.visible=!parked;
      if(g.seatCover)g.seatCover(parked?1-pose.doorOpen:0);
      for(const brace of g.braces)for(const rod of brace.rods)rod.visible=!parked;
      if(g.closedSkin){
       const lift=g.definition.downCoverLift;
       g.closedSkin.visible=parked||!!lift&&pose.travel===0&&pose.doorOpen<1;
       if(lift)g.closedSkin.position.y=parked?0:lift*pose.doorOpen;
      }
      for(const w of g.wheels)w.steer.visible=!parked||g.definition.bay.exposed||pose.doorOpen>0;
     }else if(g.closedSkin){const stowed=extension<=.001;g.closedSkin.visible=stowed;g.group.visible=!stowed;if(g.fixedAssembly)g.fixedAssembly.visible=!stowed;for(const d of g.doors)d.group.visible=!stowed;}
     for(const w of g.wheels||[]){
      w.spin.rotation.z=-motion.travel/w.wheel.radius;
      const towHeading=item.flight?.towBarHeading;
      const towAngle=typeof towHeading==='number'?item.angle-towHeading:null;
      w.steer.rotation.y=g.definition.kind==='nose'
       ? (towAngle===null?motion.steer:Math.atan2(Math.sin(towAngle),Math.cos(towAngle))) : 0;
      w.steer.position.y=w.centre[1]-g.definition.pivot[1]-(item.groundContact?w.groundGap:0);
      w.shadow.visible=!!item.groundContact&&!weatherFX?.batchedContacts;
     }
     g.group.visible=!(g.definition.closedSkin&&extension<=.001);g.group.position.x=g.definition.pivot[0]+(g.definition.stowShiftX||0)*pose.travel;g.group.position.y=g.definition.pivot[1]+(g.definition.stowLift||0)*pose.travel;g.group.position.z=g.definition.pivot[2]+(g.definition.stowShiftZ||0)*pose.travel;g.group.rotation.set(0,0,0);g.group.rotation[g.axis]=pose.angle;
     for(const brace of g.braces){
      const points=gearBracePoints(g.definition,brace.definition,extension);
      for(let i=0;i<2;i++){
       _vA.fromArray(points[i]);_vB.fromArray(points[i+1]);_vD.copy(_vB).sub(_vA);
       const rod=brace.rods[i],dLen=_vD.length();
       rod.position.copy(_vA).add(_vB).multiplyScalar(.5);rod.scale.set(1,dLen,1);
       if(dLen>1e-6){_vD.divideScalar(dLen);rod.quaternion.setFromUnitVectors(upAxis,_vD);}
      }
     }
     for(const door of g.doors){
      const open=landingGearDoorOpen(g.definition,door.definition,extension);
      _vAxis.fromArray(door.definition.axis);
      door.group.quaternion.setFromAxisAngle(_vAxis,door.definition.angle*open);
      if(g.definition.downCoverLift)for(const obj of door.group.children){
       const geo=obj.geometry,fit=geo.userData.doorFit,amount=pose.travel===0?1-open:0;
       if(!fit||fit.amount===amount)continue;
       const pos=geo.attributes.position,nrm=geo.attributes.normal;
       for(let i=0;i<fit.base.length;i++){
        pos.array[i]=fit.base[i]+amount*(fit.target[i]-fit.base[i]);
        nrm.array[i]=fit.baseNrm[i]+amount*(fit.targetNrm[i]-fit.baseNrm[i]);
       }
       fit.amount=amount;pos.needsUpdate=true;nrm.needsUpdate=true;
      }
     }
     if(splitSkin){
      g.group.visible=!exterior||!!g.definition.exposedMain;
      if(g.definition.exposedMain)g.leg.visible=!exterior;
      if(g.fixedAssembly)g.fixedAssembly.visible=!exterior;for(const door of g.doors)door.group.visible=!exterior;for(const brace of g.braces)for(const rod of brace.rods)rod.visible=!exterior;}
    }
   }
   grp.userData.lastExtension=item.gear??1;
   grp.userData.lastContact=item.groundContact;
   if(grp.userData.reverseDoors){
    // Each opposed pair shares a hinge line along Z. Slide before rotating.
    const t=item.reverse??0,turn=THREE.MathUtils.smoothstep(t,.18,1);
    const aft=.054*THREE.MathUtils.smoothstep(t,0,.78);
    for(const {obj,sign} of grp.userData.reverseDoors){
     const a=sign===2?0:sign*turn*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
     obj.rotation.z=a;
     obj.position.set(-2.028*(1-c)+.467*s-aft,.467*(1-c)+2.028*s,0);
    }
   }
   if (grp.userData.rotors) {
    const fallbackRpm = item.engineRpm || 0;
    let maxRpm = 0;
    for (const r of grp.userData.rotors) {
     const rTarget = item.engineRpms ? (r.group.position.z < 0 ? item.engineRpms[0] : item.engineRpms[1]) : fallbackRpm;
     if (r.currentRpm === undefined || (rTarget === 0 && (item.flight?.phase === 'gate' || item.flight?.phase === 'cleared'))) r.currentRpm = rTarget;
     if (r.rotorAngle === undefined) r.rotorAngle = 0;
     const spoolRate = rTarget > r.currentRpm ? (r.currentRpm < 5 ? 1.1 : 2.2) : (rTarget <= 0.1 ? 0.42 : 1.5);
     r.currentRpm += (rTarget - r.currentRpm) * Math.min(1, dt * spoolRate);
     if (rTarget === 0 && r.currentRpm < 0.04) r.currentRpm = 0;
     const blurAlpha = Math.max(0, Math.min(1, (r.currentRpm - 3.5) / 5.0));
     const visualRpm = r.blurMat ? (r.currentRpm * (1 - blurAlpha) + Math.min(r.currentRpm, 3.8) * blurAlpha) : r.currentRpm;
     r.rotorAngle = (r.rotorAngle + dt * visualRpm) % (Math.PI * 2);
     if (r.currentRpm > maxRpm) maxRpm = r.currentRpm;
     if (detailed) {
      r.group.rotation.x = r.rotorAngle * r.dir;
      if (r.bladeMat) {
       const bladeOp = 1 - blurAlpha;
       r.bladeMat.opacity = bladeOp;
       r.bladeMat.depthWrite = bladeOp > 0.5;
       if (r.bladeObj) {
        r.bladeObj.visible = bladeOp > 0.04;
        r.bladeObj.castShadow = bladeOp > 0.4;
       }
      }
      if (r.blurMat) r.blurMat.opacity = blurAlpha * 0.95;
     }
    }
    grp.userData.currentRpm = maxRpm;
   }
   if (grp.userData.surfaces && item.surfaceAngles) {
    const tgt = item.surfaceAngles;
    if (!grp.userData.surfState) grp.userData.surfState = { ...tgt };
    const st = grp.userData.surfState, k = Math.min(1, dt * 4.5);
    const dump=item.groundContact&&item.flight?.phase==='roll'?1:0;
    st.liftDump=(st.liftDump??0)*(1-k)+dump*k;
    st.flap += (tgt.flap - st.flap) * k;
    st.elevator += (tgt.elevator - st.elevator) * k;
    st.rudder += (tgt.rudder - st.rudder) * k;
    st.aileron += (tgt.aileron - st.aileron) * k;
    if(detailed)for (const s of grp.userData.surfaces) {
     if (s.hingeAxis) {
      // ATR roll spoiler: 2.5 degrees up aileron starts travel, 14 gives 57 degrees.
      const angle = s.type === 'spoiler' ?
       -Math.min(57 * Math.PI / 180, Math.max(0, st.aileron * s.side - 2.5 * Math.PI / 180) * 57 / (14 - 2.5)) :
       s.type === 'aileron' ? -st.aileron * s.side :
       s.a321 ? a321DeviceAngle(s,st) :
       s.md82 ? md82DeviceAngle(s,st) :
       ['slat','krueger','flightSpoiler','groundSpoiler'].includes(s.type) ? b738DeviceAngle(s,st) : st[s.type];
      s.group.quaternion.setFromAxisAngle(s.hingeAxis, angle || 0);
      if(s.trackSleeve)s.trackSleeve(angle||0);
     }
     else if (s.type === 'flap') s.group.rotation.z = st.flap;
     else if (s.type === 'elevator') s.group.rotation.z = st.elevator;
     else if (s.type === 'rudder') s.group.rotation.y = st.rudder;
     else if (s.type === 'aileron') s.group.rotation.z = -st.aileron * s.side;
    }
   }

   const onGround=!!(item.airframe&&item.groundContact);
   if(onGround){
    const mask=groundSilhouette(item.airframe);
    const offset=(item.airframe.model==='ATR 72-600'?.34:.5)/Math.max(.28,ly);
    mask.position.set(item.x-lx*offset,tyreContactHeight-.001,item.z-lz*offset);
    mask.rotation.y=-item.angle;
    mask.material.opacity=Math.min(.38,sunLight.intensity*.34);
    if(weatherFX)weatherFX.contact(item.airframe,mask,item);
    mask.visible=true;
   }
   let parts=partCache.get(grp);
   if(!parts){
    parts={meshes:[]};
    grp.traverse(child=>{
     if(child.isMesh)parts.meshes.push({mesh:child,cast:child.castShadow});
    });
    partCache.set(grp,parts);
   }
   const castEnabled=!onGround||(darkness>.1&&['B737-800','A321-200','A321-100','MD-82'].includes(item.airframe.model));
   const clay=!!cam.clay;
   if(parts.castEnabled!==castEnabled||parts.clay!==clay){
    for(const {mesh,cast} of parts.meshes){
     if(item.airframe)mesh.castShadow=castEnabled&&cast;
     const original=mesh.userData.origMat;
     if(original)mesh.material=clay&&original!==materials[9]?clayMat:original;
    }
    parts.castEnabled=castEnabled;
    parts.clay=clay;
   }
  }
  tailLightCandidates.sort((a,b)=>a.distSq-b.distSq);
  let poolIdx=0;
  for(let ci=0;ci<tailLightCandidates.length&&poolIdx+1<tailLightPool.length;ci++){
   const {grp,model}=tailLightCandidates[ci];
   const a321=model.startsWith('A321'),md82=model==='MD-82',atr=model==='ATR 72-600';
   const dist=md82?5:3,angle=md82?.25:atr?.65:.75,penumbra=md82?.98:.88,intensity=darkness*(md82?3.8:atr?1.8:1.2);
   for(const side of [-1,1]){
    const slot=tailLightPool[poolIdx++];
    tailLightPos.set(atr?-1.52:md82?-.838:a321?-2.58:-2.43,atr?1.03:md82?.374:a321?.759:.84,side*(atr?.26:md82?2.265:.60)).applyMatrix4(grp.matrix);
    tailLightAim.set(atr?-1.57:md82?-2.36:a321?-2.49:-2.12,atr?.69:md82?1.04:a321?1.25:1.40,side*.035).applyMatrix4(grp.matrix);
    slot.light.position.copy(tailLightPos);
    slot.target.position.copy(tailLightAim);
    slot.target.updateMatrixWorld();
    slot.light.distance=dist;slot.light.angle=angle;slot.light.penumbra=penumbra;
    slot.light.intensity=intensity;
   }
  }
  for(;poolIdx<tailLightPool.length;poolIdx++)tailLightPool[poolIdx].light.intensity=0;
  compactAssets?.update(!!compact&&!cam.clay,cam.zoom<4,daylight);
  const batchEnabled=!!compact&&!cam.clay&&cam.zoom<4;
  if(batchEnabled&&!compactBatches)compactBatches=createCompactBatches(THREE,scene,terminal,westApron,signMeshes,structures);
  compactBatches?.(batchEnabled,viewVolume);
  aircraftFX?.end();
  viewerFX?.end();
  updateGuides?.(items,time,darkness,inView);
  updateTugs?.(items,time,inView);
  for (const prev of activeGroups) {
   if (!nextGroups.has(prev)) {
    scene.remove(prev);
    const af=prev.userData?.airframe,fl=prev.userData?.flight;
    if(af&&fl?.phase==='departed'){
     const mask=contactMasks.get(af);
     if(mask){scene.remove(mask);contactMasks.delete(af);}
     aircraftFX?.release?.(af);
     const all=ownerGroups.get(af);
     if(all){for(const g of all){if(g.parent===scene)scene.remove(g);disposeGroupPrivate(g);partCache.delete(g);}ownerGroups.delete(af);}
     else{disposeGroupPrivate(prev);partCache.delete(prev);}
     meshCache.delete(af);
     doorCache.delete(af);
    }
   }
  }
  activeGroups.clear();
  for (const g of nextGroups) activeGroups.add(g);

  // Keep the existing update cadence when aircraft spotlights can cast shadows.
  const cacheDaylightShadow = surface.id === 'lit-scene' && renderer.shadowMap.enabled && darkness === 0;
  renderer.shadowMap.autoUpdate = !cacheDaylightShadow;
  sunLight.shadow.autoUpdate=true;
  if (cacheDaylightShadow) updateDaylightShadow(weather);
  else if(weatherFX&&renderer.shadowMap.enabled)updateUltraNightShadows(weather);
  else previousShadowCoverage = [];
  // While paused, camera, weather and material readiness changes invalidate
  // both mirror views. A periodic refresh also picks up deferred assets.
  const stillKey=paused&&weatherFX?[
   time,weather,q?.puddles,q?.glass,q?.clouds,q?.leaves,q?.grass,q?.shadow,
   document.getElementById('ultra-rain').value,uniforms.hasSat.value,cam.clay,
   ...threeCam.matrixWorld.elements,...threeCam.projectionMatrix.elements
  ].join('|'):null;
  const sunUpdated=monitor&&renderer.shadowMap.enabled&&(renderer.shadowMap.needsUpdate||renderer.shadowMap.autoUpdate)&&(sunLight.shadow.autoUpdate||sunLight.shadow.needsUpdate);
  const query=monitor&&globalThis.RCBSPerf.begin(renderer);
  try{
  if(firstGPUFrame)diagnostics?.record('gpu-first-submit');
  reflectApron?.(renderer,scene,threeCam,skyMesh,cam.perspective,stillKey);
  if(weatherFX)weatherFX.draw(threeCam,skyMesh,cam.perspective,stillKey);
  else if(viewerFX)renderViewer(threeCam,time);
  else renderer.render(scene, threeCam);
  if(firstGPUFrame){diagnostics?.record('gpu-first-submit','end');firstGPUFrame=false;}
  }finally{
   if(monitor){
    renderer.info.autoReset=true;
    globalThis.RCBSPerf.finish(renderer,query);
   }
  }
  if(monitor){
   globalThis.RCBSPerf.sample(renderer,paused,performance.now()-frameStart,visibleCount,totalCount,sunUpdated);
  }
  quality?.sample(surface,paused,maxShadow,!!(camAnim||drag));
 };
 if(updateCoast)draw.isReady = () => uniforms.hasSat.value !== 0;
 draw.prepare=async items=>{
  await globalThis.RCBSOrientation?.waitForLandscape();
  diagnostics?.record('mesh-preparation');
  showTerminal();
  if(quality?.compact&&terminal&&!compactAssets){
   diagnostics?.record('compact-assets');
   compactAssets=globalThis.RCBSCompact.install(THREE,terminal,items,materials);
   diagnostics?.record('compact-assets','end');
  }
  let lastYield=performance.now();
  for(const item of items){
   await globalThis.RCBSOrientation?.waitForLandscape();
   const definition=item.airframe||flights.find(f=>f.cleanMesh===item.mesh||f.mesh===item.mesh);
   const splitSkin=definition?.model==='ATR 72-600'&&definition.stowedExterior;
   const exterior=(item.gear??1)<=.001&&definition?.stowedExterior;
   const phase='mesh:'+(item.name||item.airframe?.model||'aircraft');
   diagnostics?.record(phase);
   getMeshGroup(splitSkin?definition.cleanMesh:exterior||item.mesh,
    !splitSkin&&exterior?[]:item.gears,item.rotors,item.surfaces,definition);
   if(item.airframe){
    groundSilhouetteTemplate(definition);
    if(definition?.stowedExterior&&!splitSkin){
     // Pre-warm the alternate gear-up / gear-down shell so takeoff retraction and approach extension do not stall.
     if(exterior)getMeshGroup(item.mesh,item.gears,item.rotors,item.surfaces,definition);
     else getMeshGroup(definition.stowedExterior,[],item.rotors,item.surfaces,definition);
    }
   }
   diagnostics?.record(phase,'end');
   if(performance.now()-lastYield>=12){
    await new Promise(resolve=>setTimeout(resolve,0));
    lastYield=performance.now();
   }
  }
  diagnostics?.record('mesh-preparation','end');
 };
 draw.restore=()=>{
  recoveryPixelLimit=921600;
  lastDrawTime=null;
  previousShadowState=[];
  previousShadowCoverage=[];
  previousShadowSun=null;
  previousShadowUpdate=-Infinity;
  renderer.shadowMap.enabled=false;
  scene.traverse(object=>{if(object.isLight)object.castShadow=false;});
  const textures=new Set();
  const collect=value=>{
   const image=value?.image;
   const hasSource=image&&(image.data||typeof image.getContext==='function'||typeof image.naturalWidth==='number');
   if(value?.isTexture&&hasSource&&!value.isRenderTargetTexture)textures.add(value);
  };
  scene.traverse(object=>{
   for(const material of Array.isArray(object.material)?object.material:[object.material]){
    if(!material)continue;
    for(const value of Object.values(material))collect(value);
    for(const uniform of Object.values(material.uniforms||{}))collect(uniform.value);
   }
  });
  for(const texture of textures)texture.needsUpdate=true;
  firstGPUFrame=true;
 };
 return draw;
}
