// Three.js WebGL renderer for the airport and Kinmen regional terrain.
// Preserves exact camera projection alignment with airport-3d.js 2D overlays and hit-testing.
function createAirportRenderer(surface) {
 if (typeof THREE === 'undefined') return null;
 let renderer;
 try {
  renderer = new THREE.WebGLRenderer({ canvas: surface, antialias: true, alpha: true, powerPreference: 'high-performance' });
 } catch (e) {
  return null;
 }
 renderer.shadowMap.enabled = true;
 renderer.shadowMap.type = THREE.PCFSoftShadowMap;
 renderer.outputEncoding = THREE.sRGBEncoding;
 renderer.toneMapping = THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure = 0.95;
 renderer.setClearColor(0x000000, 0);

 const scene = new THREE.Scene();
 scene.fog = new THREE.FogExp2(0xb8d0de, 0.00011);

 const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x1e3a1f, 0.55);
 scene.add(hemiLight);

 const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.15);
 sunLight.position.set(-820, 720, 420);
 sunLight.castShadow = true;
 const shadowSize = Math.min(2048, renderer.capabilities.maxTextureSize || 2048);
 sunLight.shadow.mapSize.width = shadowSize;
 sunLight.shadow.mapSize.height = shadowSize;
 sunLight.shadow.bias = -0.0012;
 sunLight.shadow.normalBias = 0.03;
 sunLight.shadow.camera.near = 50;
 sunLight.shadow.camera.far = 3200;
 scene.add(sunLight);
 scene.add(sunLight.target);

 // Procedural sky dome with warm morning sun glow and soft high clouds.
 const skyGeo = new THREE.SphereGeometry(15000, 32, 18);
 const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
   sunDir: { value: new THREE.Vector3(-0.82, 0.48, 0.42).normalize() },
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
  satMap: { value: satTex },
  hasSat: { value: 0 },
  time: { value: 0 }
 };
 if (typeof KINMEN_SAT !== 'undefined') {
  const img = new Image();
  img.onload = () => {
   const tex = new THREE.Texture(img);
   tex.encoding = THREE.sRGBEncoding;
   tex.flipY = false;
   tex.generateMipmaps = true;
   tex.minFilter = THREE.LinearMipmapLinearFilter;
   tex.magFilter = THREE.LinearFilter;
   tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
   tex.needsUpdate = true;
   uniforms.satMap.value = tex;
   uniforms.hasSat.value = 1;
  };
  img.src = KINMEN_SAT;
 }

 const noiseGLSL = `
  float kHash(vec2 p){return fract(sin(dot(mod(p,256.),vec2(127.1,311.7)))*43758.5453);}
  float kNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(kHash(i),kHash(i+vec2(1,0)),f.x),mix(kHash(i+vec2(0,1)),kHash(i+1.),f.x),f.y);}
 `;

 const terrainMat = new THREE.MeshStandardMaterial({
  color: 0xffffff, roughness: 0.94, metalness: 0.01, side: THREE.DoubleSide
 });
 terrainMat.customProgramCacheKey = () => 'kinmen-terrain-v2';
 terrainMat.onBeforeCompile = shader => {
  shader.uniforms.satMap = uniforms.satMap;
  shader.uniforms.hasSat = uniforms.hasSat;
  shader.vertexShader = 'varying vec3 vWorldPos;\nvarying vec3 vWorldNrm;\n' + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace(
   '#include <worldpos_vertex>',
   '#include <worldpos_vertex>\nvWorldPos=(modelMatrix*vec4(transformed,1.0)).xyz;\nvWorldNrm=normalize(mat3(modelMatrix)*objectNormal);\n'
  );
  shader.fragmentShader = 'uniform sampler2D satMap;\nuniform float hasSat;\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNrm;\n' + noiseGLSL + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <map_fragment>',
   `
   float px=vWorldPos.x/.16+836.,pz=vWorldPos.z/.16+470.5;
   float a=(px-963.)/993.,r=(pz-538.3)/993.;
   float e=a*.89384+r*.44838,n=a*.44838-r*.89384;
   vec2 satUv=vec2((e+7.8)/13.4,(3.9-n)/5.7);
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
   float satMask=hasSat*smoothstep(0.,.08,satUv.x)*smoothstep(1.,.92,satUv.x)*smoothstep(0.,.08,satUv.y)*smoothstep(1.,.92,satUv.y);
   if(satMask>.001){
    vec3 sat=texture2D(satMap,clamp(satUv,0.002,0.998)).rgb;
    float lum=dot(sat,vec3(.299,.587,.114));
    sat=mix(vec3(lum),sat,1.16);
    sat=min(sat,vec3(.82));
    sat*=.90+.20*fbm;
    sat=mix(sat,pow(forest,vec3(2.2)),.14*(1.-rockMask)*smoothstep(-.5,6.,vWorldPos.y));
    sat=mix(sat,pow(granite,vec3(2.2)),rockMask*.42*smoothstep(4.,16.,vWorldPos.y));
    texAlbedo=mix(texAlbedo,sat,satMask);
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

 const waterMat = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.22, metalness: 0.28, side: THREE.DoubleSide
 });
 waterMat.customProgramCacheKey = () => 'kinmen-water-v3';
 waterMat.onBeforeCompile = shader => {
  shader.uniforms.time = uniforms.time;
  shader.uniforms.horizonCol = skyMat.uniforms.horizonCol;
  shader.vertexShader = 'varying vec3 vWPos;\n' + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos=(modelMatrix*vec4(transformed,1.0)).xyz;\n');
  shader.fragmentShader = 'uniform float time;\nuniform vec3 horizonCol;\nvarying vec3 vWPos;\n' + noiseGLSL + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <map_fragment>',
   `#include <map_fragment>
   float viewDist=length(vViewPosition);
   float patch1=kNoise(vWPos.xz*.007+vec2(time*.012,-time*.008));
   float patch2=kNoise(vWPos.xz*.028-vec2(time*.02,time*.015));
   float coastWarp=(kNoise(vWPos.xz*.008)-.5)*.28;
   float islandDist=length(vec2((vWPos.x+40.)/980.,(vWPos.z+90.)/520.))+coastWarp;
   float airportShoal=length(vec2(vWPos.x/260.,(vWPos.z-50.)/150.))+coastWarp*.6;
   float shelf=1.-smoothstep(.65,1.38,islandDist);
   float shallow=clamp(max(1.-smoothstep(.52,1.02,islandDist),1.-smoothstep(.45,1.05,airportShoal)),0.,1.);
   float swellH=kNoise(vWPos.xz*.065+vec2(time*.06,-time*.04))*.6+kNoise(vWPos.xz*.15-vec2(time*.08,time*.05))*.4;
   float foamFade=1.-smoothstep(900.,4800.,viewDist);
   float foam=smoothstep(.74,.93,swellH)*smoothstep(.42,.74,patch2)*foamFade;
   vec3 seaTone=mix(vec3(.78,.86,.95),vec3(1.10,1.22,1.16),patch1*.65+patch2*.35);
   diffuseColor.rgb*=seaTone;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.04,.22,.28),shelf*.45);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.36,.35),shallow*.62);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.86,.92),foam*.18);
   `
  );
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <normal_fragment_maps>',
   `#include <normal_fragment_maps>
   float hfFade=1.-smoothstep(140.,1400.,length(vViewPosition));
   float sX=kNoise((vWPos.xz+vec2(.35,0.))*.075+vec2(time*.06,-time*.04))-kNoise((vWPos.xz-vec2(.35,0.))*.075+vec2(time*.06,-time*.04));
   float sZ=kNoise((vWPos.xz+vec2(0.,.35))*.075+vec2(time*.06,-time*.04))-kNoise((vWPos.xz-vec2(0.,.35))*.075+vec2(time*.06,-time*.04));
   float w1=(kNoise(vWPos.xz*1.35+vec2(time*.35,-time*.22))-.5)*hfFade;
   float w2=(kNoise(vWPos.xz*2.8-vec2(time*.24,time*.31))-.5)*hfFade;
   vec3 waveW=vec3(w1*.16+sX*.28,0.,w2*.16+sZ*.28);
   normal=normalize(normal+(viewMatrix*vec4(waveW,0.)).xyz);
   `
  );
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <dithering_fragment>',
   `#include <dithering_fragment>
   float fresnel=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.2);
   gl_FragColor.rgb=mix(gl_FragColor.rgb,horizonCol,fresnel*.36);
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

 const runwayMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1.0, metalness: 0.0, side: THREE.DoubleSide });
 runwayMat.customProgramCacheKey = () => 'kinmen-runway-v4';
 runwayMat.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec3 vRPos;\n' + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRPos=(modelMatrix*vec4(transformed,1.0)).xyz;\n');
  shader.fragmentShader = 'varying vec3 vRPos;\n' + noiseGLSL + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <map_fragment>',
   `#include <map_fragment>
   float across=vRPos.z-(11.0-.0062*vRPos.x);
   float track=abs(across)-.37;
   float west=(vRPos.x+55.)/19.,east=(vRPos.x-96.)/18.;
   float tire=exp(-.65*track*track);
   float touchdown=exp(-west*west)+exp(-east*east);
   float g=kNoise(vRPos.xz*36.)-.5;
   float g2=kNoise(vRPos.xz*10.)-.5;
   diffuseColor.rgb*=1.+g*.10+g2*.06-.28*tire*touchdown+.02*sin(vRPos.z*6.5);
   `
  );
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <normal_fragment_maps>',
   `#include <normal_fragment_maps>
   float gC=kNoise(vRPos.xz*32.),gX=kNoise((vRPos.xz+vec2(.025,0.))*32.),gZ=kNoise((vRPos.xz+vec2(0.,.025))*32.);
   normal=normalize(normal+(viewMatrix*vec4((gC-gX)*.45,0.,(gC-gZ)*.45,0.)).xyz);
   `
  );
 };

 // Clean airfield grass & foliage micro-detail (mat 0).
 const grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1.0, metalness: 0.0, side: THREE.DoubleSide });
 grassMat.customProgramCacheKey = () => 'kinmen-grass-v3';
 grassMat.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec3 vGPos;\n' + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGPos=(modelMatrix*vec4(transformed,1.0)).xyz;\n');
  shader.fragmentShader = 'varying vec3 vGPos;\n' + noiseGLSL + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <map_fragment>',
   `#include <map_fragment>
   float gn1=kNoise(vGPos.xz*9.)-.5;
   float gn2=kNoise(vGPos.xz*34.)-.5;
   diffuseColor.rgb*=1.+gn1*.07+gn2*.09;
   `
  );
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <normal_fragment_maps>',
   `#include <normal_fragment_maps>
   float bC=kNoise(vGPos.xz*24.),bX=kNoise((vGPos.xz+vec2(.03,0.))*24.),bZ=kNoise((vGPos.xz+vec2(0.,.03))*24.);
   normal=normalize(normal+(viewMatrix*vec4((bC-bX)*.40,0.,(bC-bZ)*.40,0.)).xyz);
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
  shader.fragmentShader = 'varying vec3 vCPos;\nvarying vec3 vCNrm;\n' + noiseGLSL + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <map_fragment>',
   `#include <map_fragment>
   vec2 slab=vCPos.xz/2.4;
   vec2 grid=abs(fract(slab-.5)-.5)/max(fwidth(slab),vec2(.001));
   float joint=1.-min(min(grid.x,grid.y),1.);
   float slabTint=kHash(floor(slab))-.5;
   float grit=kNoise(vCPos.xz*34.)-.5;
   float isFlat=step(.85,abs(vCNrm.y));
   diffuseColor.rgb*=1.+slabTint*.03*isFlat+grit*.07-joint*.08*isFlat;
   `
  );
  shader.fragmentShader = shader.fragmentShader.replace(
   '#include <normal_fragment_maps>',
   `#include <normal_fragment_maps>
   float cC=kNoise(vCPos.xz*28.),cX=kNoise((vCPos.xz+vec2(.03,0.))*28.),cZ=kNoise((vCPos.xz+vec2(0.,.03))*28.);
   normal=normalize(normal+(viewMatrix*vec4((cC-cX)*.28,0.,(cC-cZ)*.28,0.)).xyz);
   `
  );
 };

 const materials = {
  0: grassMat,
  1: concreteMat,
  2: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.65, side: THREE.DoubleSide }),
  3: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25, side: THREE.DoubleSide }),
  4: waterMat,
  5: runwayMat,
  6: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  7: terrainMat,
  8: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
 };
 terrainMat.polygonOffset = true;
 terrainMat.polygonOffsetFactor = 1;
 terrainMat.polygonOffsetUnits = 1;
 const apronLights = [[-45, 5, -24], [0, 5, -24], [55, 5, -24]].map(([x, y, z]) => {
  const pl = new THREE.PointLight(0xffe6b3, 0, 95, 1.4);
  pl.position.set(x, y, z);
  scene.add(pl);
  return pl;
 });
 const clayMat = new THREE.MeshStandardMaterial({ color: 0xb8bcb9, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide });
 const liveryMats = new Map();
 function getAircraftLiveryMat(texKey) {
  if (liveryMats.has(texKey)) return liveryMats.get(texKey);
  const [livery, acType = 'b738',tailSide] = texKey.split('|');
  const cv = document.createElement('canvas');
  cv.width = 2048; cv.height = 1024;
  const g = cv.getContext('2d');
  // Top half (y: 0..512): Fuselage Port (0..256) & Starboard (256..512).
  // Bottom half (y: 512..1024): Vertical Tail Fin (true 2D side-view bounding box).
  const drawFuselage = (y0, isPort) => {
   g.save();
   g.beginPath(); g.rect(0, y0, 2048, 256); g.clip();
   g.fillStyle = '#f5f6f3'; g.fillRect(0, y0, 2048, 256);
   const px = u => (isPort ? (0.5 - u) : (u + 0.5)) * 2048;
   const py = ca => y0 + 128 * (1 - ca);
   const shade = g.createLinearGradient(0, y0, 0, y0 + 256);
   shade.addColorStop(0, 'rgba(255,255,255,0.12)');
   shade.addColorStop(0.55, 'rgba(0,0,0,0)');
   shade.addColorStop(1, 'rgba(0,0,0,0.15)');
   g.fillStyle = shade; g.fillRect(0, y0, 2048, 256);
   if (livery === 'eva') {
    // EVA Air: pearl white upper body, sweeping evergreen belly, crisp orange curve.
    g.fillStyle = '#00843d';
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
    // Far Eastern Air Transport: white upper fuselage, red belly + red/white cheatline stripes.
    g.fillStyle = '#d91e26'; g.fillRect(0, y0 + 186, 2048, 70);
    g.fillStyle = '#f5f6f3'; g.fillRect(0, y0 + 174, 2048, 12);
    g.fillStyle = '#d91e26'; g.fillRect(0, y0 + 162, 2048, 12);
    g.fillStyle = '#1b2631'; g.font = 'bold 28px "Microsoft JhengHei","Segoe UI",sans-serif'; g.textAlign = 'center';
    g.fillText('遠東航空公司  Far Eastern Air Transport', px(0.14), y0 + 48);
    g.font = 'bold 16px "Segoe UI",Arial,sans-serif';
    g.fillText('B-28031', px(0.36), y0 + 150);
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
   for (const su of [-0.24, -0.08, 0.08, 0.24]) {
    g.beginPath(); g.moveTo(px(su), y0 + 36); g.lineTo(px(su), y0 + 220); g.stroke();
   }
   const doors = acType === 'atr' ? [-0.224, 0.262] : acType === 'b738' ? [-0.325, 0.315] : acType === 'md82' ? [-0.180, 0.365] : [-0.340, -0.095, 0.160, 0.345];
   const doorW = acType === 'atr' ? 34 : 26;
   for (const du of doors) {
    const x0 = px(du) - doorW * 0.5, dy0 = py(0.52), dh = py(-0.25) - dy0;
    g.strokeStyle = 'rgba(55,72,76,0.8)'; g.lineWidth = 2.6;
    g.strokeRect(x0, dy0, doorW, dh);
    g.fillStyle = '#1f3947'; g.fillRect(x0 + doorW * 0.32, dy0 + 14, doorW * 0.36, 18);
   }
   if (acType === 'b738' || acType === 'md82') {
    const exits = acType === 'md82' ? [-0.045, -0.010] : [0.022, 0.058];
    for (const eu of exits) {
     if (acType === 'b738') {
      // Overwing hatch surrounds a window on the same datum as the cabin row.
      const ex = px(eu) - 13, ey = py(0.60), eh = py(0.08) - ey;
      g.strokeStyle = 'rgba(55,72,76,0.85)'; g.lineWidth = 2;
      g.strokeRect(ex, ey, 26, eh);
      g.fillStyle = '#1f3947';
      g.beginPath(); g.roundRect(px(eu) - 5.2, py(0.42) - 8.4, 10.4, 16.8, 4.4); g.fill();
      g.fillStyle = '#a8382e'; g.fillRect(ex + 8, ey + eh - 8, 10, 2);
     } else {
      const ex = px(eu) - 10, ey = py(0.45);
      g.strokeStyle = '#a8382e'; g.lineWidth = 2; g.strokeRect(ex, ey, 20, 34);
      g.fillStyle = '#1f3947'; g.fillRect(ex + 4, ey + 8, 12, 16);
     }
    }
   }
   const winCount = acType === 'atr' ? 20 : acType === 'b738' ? 34 : acType === 'md82' ? 44 : 42;
   const uStart = acType === 'atr' ? -0.19 : acType === 'b738' ? -0.295 : acType === 'md82' ? -0.220 : -0.315;
   const uEnd = acType === 'atr' ? 0.22 : acType === 'b738' ? 0.285 : acType === 'md82' ? 0.340 : 0.315;
   const wy = py(0.42);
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
  const artwork={"uni":{"h":208,"runs":[[80,6,2,2,"#ffffff"],[80,8,2,2,"#ffffff"],[80,10,2,2,"#ffffff"],[78,12,4,2,"#ffffff"],[78,14,4,2,"#ffffff"],[78,16,4,2,"#ffffff"],[78,18,6,2,"#ffffff"],[78,20,6,2,"#ffffff"],[78,22,6,2,"#ffffff"],[76,24,8,2,"#ffffff"],[76,26,8,2,"#ffffff"],[76,28,10,2,"#ffffff"],[76,30,10,2,"#ffffff"],[76,32,10,2,"#ffffff"],[76,34,10,2,"#ffffff"],[74,36,12,2,"#ffffff"],[74,38,12,2,"#ffffff"],[74,40,14,2,"#ffffff"],[74,42,14,2,"#ffffff"],[74,44,14,2,"#ffffff"],[72,46,16,2,"#ffffff"],[72,48,16,2,"#ffffff"],[72,50,18,2,"#ffffff"],[72,52,18,2,"#ffffff"],[72,54,18,2,"#ffffff"],[36,56,2,2,"#ffffff"],[72,56,18,2,"#ffffff"],[38,58,4,2,"#ffffff"],[70,58,20,2,"#ffffff"],[120,58,4,2,"#ffffff"],[38,60,8,2,"#ffffff"],[70,60,20,2,"#ffffff"],[116,60,6,2,"#ffffff"],[40,62,10,2,"#ffffff"],[70,62,22,2,"#ffffff"],[110,62,12,2,"#ffffff"],[40,64,14,2,"#ffffff"],[70,64,22,2,"#ffffff"],[106,64,14,2,"#ffffff"],[42,66,18,2,"#ffffff"],[70,66,22,2,"#ffffff"],[102,66,18,2,"#ffffff"],[42,68,22,2,"#ffffff"],[68,68,24,2,"#ffffff"],[98,68,20,2,"#ffffff"],[44,70,74,2,"#ffffff"],[44,72,74,2,"#ffffff"],[44,74,72,2,"#ffffff"],[46,76,70,2,"#ffffff"],[46,78,68,2,"#ffffff"],[48,80,66,2,"#ffffff"],[48,82,64,2,"#ffffff"],[50,84,62,2,"#ffffff"],[50,86,60,2,"#ffffff"],[50,88,62,2,"#ffffff"],[42,90,78,2,"#ffffff"],[34,92,94,2,"#ffffff"],[26,94,110,2,"#ffffff"],[18,96,126,2,"#ffffff"],[10,98,142,2,"#ffffff"],[4,100,154,2,"#ffffff"],[12,102,138,2,"#ffffff"],[20,104,122,2,"#ffffff"],[28,106,106,2,"#ffffff"],[36,108,90,2,"#ffffff"],[44,110,74,2,"#ffffff"],[50,112,60,2,"#ffffff"],[50,114,60,2,"#ffffff"],[50,116,62,2,"#ffffff"],[48,118,64,2,"#ffffff"],[48,120,66,2,"#ffffff"],[46,122,68,2,"#ffffff"],[46,124,70,2,"#ffffff"],[44,126,72,2,"#ffffff"],[44,128,74,2,"#ffffff"],[42,130,24,2,"#ffffff"],[68,130,24,2,"#ffffff"],[94,130,24,2,"#ffffff"],[42,132,20,2,"#ffffff"],[68,132,24,2,"#ffffff"],[98,132,22,2,"#ffffff"],[42,134,16,2,"#ffffff"],[70,134,22,2,"#ffffff"],[104,134,16,2,"#ffffff"],[40,136,14,2,"#ffffff"],[70,136,22,2,"#ffffff"],[108,136,14,2,"#ffffff"],[40,138,10,2,"#ffffff"],[70,138,22,2,"#ffffff"],[112,138,10,2,"#ffffff"],[38,140,8,2,"#ffffff"],[70,140,20,2,"#ffffff"],[116,140,6,2,"#ffffff"],[38,142,2,2,"#ffffff"],[70,142,20,2,"#ffffff"],[120,142,4,2,"#ffffff"],[72,144,18,2,"#ffffff"],[72,146,18,2,"#ffffff"],[72,148,18,2,"#ffffff"],[72,150,16,2,"#ffffff"],[72,152,16,2,"#ffffff"],[72,154,16,2,"#ffffff"],[74,156,14,2,"#ffffff"],[74,158,14,2,"#ffffff"],[74,160,14,2,"#ffffff"],[74,162,12,2,"#ffffff"],[74,164,12,2,"#ffffff"],[76,166,10,2,"#ffffff"],[76,168,10,2,"#ffffff"],[76,170,10,2,"#ffffff"],[76,172,10,2,"#ffffff"],[76,174,8,2,"#ffffff"],[76,176,8,2,"#ffffff"],[78,178,6,2,"#ffffff"],[78,180,6,2,"#ffffff"],[78,182,6,2,"#ffffff"],[78,184,4,2,"#ffffff"],[78,186,4,2,"#ffffff"],[80,188,2,2,"#ffffff"],[80,190,2,2,"#ffffff"],[80,192,2,2,"#ffffff"],[80,194,2,2,"#ffffff"]],"w":160},"eva":{"h":267,"runs":[[142,4,14,2,"#e85a1b"],[140,6,24,2,"#e85a1b"],[140,8,30,2,"#e85a1b"],[138,10,4,2,"#e85a1b"],[150,10,26,2,"#e85a1b"],[138,12,6,2,"#e85a1b"],[148,12,6,2,"#ffffff"],[160,12,20,2,"#e85a1b"],[134,14,2,2,"#e85a1b"],[142,14,6,2,"#e85a1b"],[150,14,12,2,"#ffffff"],[166,14,20,2,"#e85a1b"],[134,16,4,2,"#e85a1b"],[140,16,2,2,"#ffffff"],[144,16,8,2,"#e85a1b"],[154,16,14,2,"#ffffff"],[172,16,18,2,"#e85a1b"],[136,18,4,2,"#e85a1b"],[142,18,4,2,"#ffffff"],[148,18,6,2,"#e85a1b"],[156,18,16,2,"#ffffff"],[178,18,16,2,"#e85a1b"],[136,20,4,2,"#e85a1b"],[144,20,4,2,"#ffffff"],[150,20,6,2,"#e85a1b"],[160,20,18,2,"#ffffff"],[182,20,14,2,"#e85a1b"],[128,22,2,2,"#e85a1b"],[132,22,4,2,"#ffffff"],[138,22,4,2,"#e85a1b"],[144,22,8,2,"#ffffff"],[154,22,6,2,"#e85a1b"],[164,22,16,2,"#ffffff"],[186,22,14,2,"#e85a1b"],[126,24,4,2,"#e85a1b"],[132,24,6,2,"#ffffff"],[140,24,2,2,"#e85a1b"],[146,24,8,2,"#ffffff"],[156,24,6,2,"#e85a1b"],[166,24,20,2,"#ffffff"],[188,24,16,2,"#e85a1b"],[126,26,4,2,"#e85a1b"],[132,26,6,2,"#ffffff"],[140,26,4,2,"#e85a1b"],[146,26,8,2,"#ffffff"],[160,26,4,2,"#e85a1b"],[168,26,18,2,"#ffffff"],[188,26,18,2,"#e85a1b"],[124,28,2,2,"#ffffff"],[126,28,4,2,"#e85a1b"],[132,28,8,2,"#ffffff"],[142,28,4,2,"#e85a1b"],[146,28,14,2,"#ffffff"],[162,28,6,2,"#e85a1b"],[168,28,16,2,"#ffffff"],[186,28,4,2,"#e85a1b"],[196,28,12,2,"#e85a1b"],[122,30,4,2,"#ffffff"],[126,30,4,2,"#e85a1b"],[132,30,10,2,"#ffffff"],[142,30,4,2,"#e85a1b"],[148,30,14,2,"#ffffff"],[164,30,6,2,"#e85a1b"],[172,30,12,2,"#ffffff"],[184,30,6,2,"#e85a1b"],[192,30,4,2,"#ffffff"],[200,30,10,2,"#e85a1b"],[120,32,6,2,"#ffffff"],[126,32,4,2,"#e85a1b"],[132,32,10,2,"#ffffff"],[144,32,4,2,"#e85a1b"],[150,32,14,2,"#ffffff"],[166,32,6,2,"#e85a1b"],[174,32,8,2,"#ffffff"],[184,32,4,2,"#e85a1b"],[190,32,8,2,"#ffffff"],[202,32,12,2,"#e85a1b"],[120,34,6,2,"#ffffff"],[126,34,4,2,"#e85a1b"],[132,34,12,2,"#ffffff"],[144,34,4,2,"#e85a1b"],[150,34,16,2,"#ffffff"],[168,34,6,2,"#e85a1b"],[176,34,4,2,"#ffffff"],[180,34,6,2,"#e85a1b"],[188,34,14,2,"#ffffff"],[204,34,12,2,"#e85a1b"],[118,36,8,2,"#ffffff"],[126,36,4,2,"#e85a1b"],[132,36,12,2,"#ffffff"],[146,36,4,2,"#e85a1b"],[150,36,18,2,"#ffffff"],[170,36,6,2,"#e85a1b"],[178,36,6,2,"#e85a1b"],[186,36,18,2,"#ffffff"],[208,36,10,2,"#e85a1b"],[116,38,10,2,"#ffffff"],[126,38,4,2,"#e85a1b"],[132,38,14,2,"#ffffff"],[146,38,4,2,"#e85a1b"],[152,38,18,2,"#ffffff"],[172,38,10,2,"#e85a1b"],[184,38,24,2,"#ffffff"],[210,38,10,2,"#e85a1b"],[114,40,12,2,"#ffffff"],[126,40,4,2,"#e85a1b"],[132,40,14,2,"#ffffff"],[148,40,4,2,"#e85a1b"],[154,40,16,2,"#ffffff"],[174,40,6,2,"#e85a1b"],[182,40,28,2,"#ffffff"],[212,40,10,2,"#e85a1b"],[114,42,12,2,"#ffffff"],[126,42,4,2,"#e85a1b"],[132,42,16,2,"#ffffff"],[150,42,2,2,"#e85a1b"],[154,42,14,2,"#ffffff"],[172,42,8,2,"#e85a1b"],[184,42,28,2,"#ffffff"],[214,42,10,2,"#e85a1b"],[112,44,12,2,"#ffffff"],[126,44,4,2,"#e85a1b"],[132,44,16,2,"#ffffff"],[150,44,4,2,"#e85a1b"],[154,44,12,2,"#ffffff"],[168,44,6,2,"#e85a1b"],[178,44,4,2,"#e85a1b"],[184,44,30,2,"#ffffff"],[216,44,10,2,"#e85a1b"],[110,46,16,2,"#ffffff"],[130,46,18,2,"#ffffff"],[150,46,6,2,"#e85a1b"],[156,46,6,2,"#ffffff"],[166,46,6,2,"#e85a1b"],[174,46,4,2,"#ffffff"],[180,46,4,2,"#e85a1b"],[186,46,30,2,"#ffffff"],[218,46,10,2,"#e85a1b"],[108,48,42,2,"#ffffff"],[152,48,4,2,"#e85a1b"],[160,48,8,2,"#e85a1b"],[170,48,10,2,"#ffffff"],[182,48,4,2,"#e85a1b"],[188,48,30,2,"#ffffff"],[220,48,8,2,"#e85a1b"],[106,50,22,2,"#ffffff"],[130,50,20,2,"#ffffff"],[152,50,12,2,"#e85a1b"],[168,50,14,2,"#ffffff"],[182,50,6,2,"#e85a1b"],[190,50,30,2,"#ffffff"],[222,50,8,2,"#e85a1b"],[106,52,2,2,"#e85a1b"],[114,52,14,2,"#ffffff"],[130,52,14,2,"#ffffff"],[150,52,10,2,"#e85a1b"],[164,52,18,2,"#ffffff"],[184,52,4,2,"#e85a1b"],[190,52,32,2,"#ffffff"],[224,52,8,2,"#e85a1b"],[104,54,10,2,"#e85a1b"],[124,54,2,2,"#ffffff"],[130,54,2,2,"#ffffff"],[142,54,16,2,"#e85a1b"],[160,54,24,2,"#ffffff"],[186,54,4,2,"#e85a1b"],[192,54,32,2,"#ffffff"],[226,54,8,2,"#e85a1b"],[108,56,16,2,"#e85a1b"],[124,56,2,2,"#ffffff"],[130,56,2,2,"#ffffff"],[134,56,16,2,"#e85a1b"],[156,56,4,2,"#e85a1b"],[162,56,24,2,"#ffffff"],[188,56,4,2,"#e85a1b"],[194,56,30,2,"#ffffff"],[226,56,10,2,"#e85a1b"],[104,58,8,2,"#ffffff"],[120,58,2,2,"#e85a1b"],[124,58,2,2,"#ffffff"],[146,58,8,2,"#ffffff"],[156,58,4,2,"#e85a1b"],[162,58,26,2,"#ffffff"],[188,58,4,2,"#e85a1b"],[196,58,30,2,"#ffffff"],[228,58,8,2,"#e85a1b"],[98,60,2,2,"#e85a1b"],[102,60,24,2,"#ffffff"],[132,60,24,2,"#ffffff"],[156,60,4,2,"#e85a1b"],[162,60,26,2,"#ffffff"],[190,60,4,2,"#e85a1b"],[196,60,32,2,"#ffffff"],[230,60,8,2,"#e85a1b"],[98,62,2,2,"#e85a1b"],[100,62,26,2,"#ffffff"],[132,62,24,2,"#ffffff"],[158,62,4,2,"#e85a1b"],[162,62,28,2,"#ffffff"],[190,62,4,2,"#e85a1b"],[196,62,32,2,"#ffffff"],[230,62,10,2,"#e85a1b"],[96,64,2,2,"#e85a1b"],[100,64,26,2,"#ffffff"],[132,64,26,2,"#ffffff"],[158,64,4,2,"#e85a1b"],[164,64,26,2,"#ffffff"],[192,64,4,2,"#e85a1b"],[198,64,30,2,"#ffffff"],[232,64,8,2,"#e85a1b"],[94,66,4,2,"#e85a1b"],[100,66,24,2,"#ffffff"],[132,66,26,2,"#ffffff"],[158,66,4,2,"#e85a1b"],[164,66,28,2,"#ffffff"],[194,66,4,2,"#e85a1b"],[198,66,34,2,"#ffffff"],[234,66,8,2,"#e85a1b"],[94,68,4,2,"#e85a1b"],[98,68,26,2,"#ffffff"],[134,68,24,2,"#ffffff"],[160,68,4,2,"#e85a1b"],[164,68,28,2,"#ffffff"],[194,68,4,2,"#e85a1b"],[200,68,30,2,"#ffffff"],[234,68,10,2,"#e85a1b"],[90,70,2,2,"#ffffff"],[94,70,2,2,"#e85a1b"],[98,70,26,2,"#ffffff"],[134,70,26,2,"#ffffff"],[160,70,4,2,"#e85a1b"],[166,70,28,2,"#ffffff"],[196,70,4,2,"#e85a1b"],[202,70,26,2,"#ffffff"],[232,70,12,2,"#e85a1b"],[92,72,4,2,"#e85a1b"],[98,72,26,2,"#ffffff"],[134,72,26,2,"#ffffff"],[160,72,4,2,"#e85a1b"],[166,72,30,2,"#ffffff"],[196,72,4,2,"#e85a1b"],[202,72,22,2,"#ffffff"],[228,72,18,2,"#e85a1b"],[88,74,2,2,"#ffffff"],[92,74,4,2,"#e85a1b"],[96,74,4,2,"#ffffff"],[102,74,22,2,"#ffffff"],[134,74,26,2,"#ffffff"],[162,74,4,2,"#e85a1b"],[166,74,30,2,"#ffffff"],[198,74,4,2,"#e85a1b"],[202,74,18,2,"#ffffff"],[224,74,8,2,"#e85a1b"],[238,74,8,2,"#e85a1b"],[86,76,4,2,"#ffffff"],[92,76,2,2,"#e85a1b"],[96,76,26,2,"#ffffff"],[134,76,28,2,"#ffffff"],[162,76,4,2,"#e85a1b"],[166,76,32,2,"#ffffff"],[198,76,4,2,"#e85a1b"],[204,76,12,2,"#ffffff"],[220,76,8,2,"#e85a1b"],[230,76,6,2,"#ffffff"],[240,76,8,2,"#e85a1b"],[86,78,4,2,"#ffffff"],[90,78,4,2,"#e85a1b"],[96,78,26,2,"#ffffff"],[134,78,28,2,"#ffffff"],[162,78,4,2,"#e85a1b"],[168,78,30,2,"#ffffff"],[200,78,4,2,"#e85a1b"],[204,78,8,2,"#ffffff"],[216,78,8,2,"#e85a1b"],[228,78,10,2,"#ffffff"],[240,78,8,2,"#e85a1b"],[82,80,6,2,"#ffffff"],[90,80,4,2,"#e85a1b"],[96,80,26,2,"#ffffff"],[136,80,26,2,"#ffffff"],[164,80,2,2,"#e85a1b"],[168,80,30,2,"#ffffff"],[200,80,4,2,"#e85a1b"],[210,80,10,2,"#e85a1b"],[224,80,14,2,"#ffffff"],[242,80,8,2,"#e85a1b"],[82,82,6,2,"#ffffff"],[90,82,4,2,"#e85a1b"],[96,82,26,2,"#ffffff"],[136,82,26,2,"#ffffff"],[164,82,4,2,"#e85a1b"],[168,82,32,2,"#ffffff"],[200,82,14,2,"#e85a1b"],[218,82,22,2,"#ffffff"],[242,82,8,2,"#e85a1b"],[80,84,8,2,"#ffffff"],[90,84,2,2,"#e85a1b"],[96,84,26,2,"#ffffff"],[136,84,26,2,"#ffffff"],[164,84,4,2,"#e85a1b"],[170,84,24,2,"#ffffff"],[200,84,8,2,"#e85a1b"],[214,84,28,2,"#ffffff"],[244,84,8,2,"#e85a1b"],[78,86,10,2,"#ffffff"],[88,86,4,2,"#e85a1b"],[94,86,28,2,"#ffffff"],[136,86,28,2,"#ffffff"],[164,86,4,2,"#e85a1b"],[170,86,18,2,"#ffffff"],[194,86,12,2,"#e85a1b"],[208,86,34,2,"#ffffff"],[244,86,8,2,"#e85a1b"],[80,88,8,2,"#ffffff"],[88,88,4,2,"#e85a1b"],[92,88,28,2,"#ffffff"],[136,88,28,2,"#ffffff"],[166,88,2,2,"#e85a1b"],[170,88,10,2,"#ffffff"],[188,88,10,2,"#e85a1b"],[204,88,2,2,"#e85a1b"],[208,88,34,2,"#ffffff"],[244,88,8,2,"#e85a1b"],[74,90,4,2,"#e85a1b"],[86,90,2,2,"#ffffff"],[90,90,2,2,"#e85a1b"],[92,90,28,2,"#ffffff"],[136,90,28,2,"#ffffff"],[166,90,2,2,"#e85a1b"],[170,90,2,2,"#ffffff"],[180,90,12,2,"#e85a1b"],[196,90,6,2,"#ffffff"],[204,90,4,2,"#e85a1b"],[208,90,36,2,"#ffffff"],[246,90,8,2,"#e85a1b"],[74,92,12,2,"#e85a1b"],[88,92,2,2,"#ffffff"],[92,92,4,2,"#ffffff"],[98,92,22,2,"#ffffff"],[138,92,22,2,"#ffffff"],[162,92,8,2,"#ffffff"],[172,92,12,2,"#e85a1b"],[190,92,14,2,"#ffffff"],[204,92,4,2,"#e85a1b"],[210,92,34,2,"#ffffff"],[246,92,8,2,"#e85a1b"],[72,94,2,2,"#ffffff"],[82,94,4,2,"#e85a1b"],[88,94,2,2,"#ffffff"],[92,94,4,2,"#ffffff"],[116,94,4,2,"#ffffff"],[138,94,2,2,"#ffffff"],[162,94,2,2,"#ffffff"],[168,94,2,2,"#ffffff"],[170,94,6,2,"#e85a1b"],[182,94,22,2,"#ffffff"],[206,94,4,2,"#e85a1b"],[210,94,36,2,"#ffffff"],[246,94,8,2,"#e85a1b"],[70,96,12,2,"#ffffff"],[86,96,2,2,"#e85a1b"],[96,96,2,2,"#ffffff"],[102,96,14,2,"#e85a1b"],[138,96,2,2,"#ffffff"],[140,96,14,2,"#e85a1b"],[158,96,2,2,"#ffffff"],[166,96,2,2,"#ffffff"],[174,96,30,2,"#ffffff"],[206,96,4,2,"#e85a1b"],[210,96,36,2,"#ffffff"],[248,96,6,2,"#e85a1b"],[68,98,16,2,"#ffffff"],[86,98,2,2,"#e85a1b"],[100,98,4,2,"#ffffff"],[108,98,8,2,"#e85a1b"],[138,98,2,2,"#ffffff"],[140,98,6,2,"#e85a1b"],[154,98,2,2,"#ffffff"],[168,98,2,2,"#e85a1b"],[172,98,34,2,"#ffffff"],[206,98,4,2,"#e85a1b"],[212,98,34,2,"#ffffff"],[248,98,8,2,"#e85a1b"],[68,100,16,2,"#ffffff"],[86,100,4,2,"#e85a1b"],[90,100,2,2,"#ffffff"],[104,100,4,2,"#ffffff"],[116,100,2,2,"#ffffff"],[138,100,14,2,"#ffffff"],[168,100,4,2,"#e85a1b"],[172,100,34,2,"#ffffff"],[206,100,4,2,"#e85a1b"],[212,100,36,2,"#ffffff"],[248,100,8,2,"#e85a1b"],[66,102,18,2,"#ffffff"],[86,102,4,2,"#e85a1b"],[90,102,4,2,"#ffffff"],[110,102,8,2,"#ffffff"],[140,102,8,2,"#ffffff"],[164,102,2,2,"#ffffff"],[168,102,4,2,"#e85a1b"],[172,102,34,2,"#ffffff"],[208,102,4,2,"#e85a1b"],[212,102,36,2,"#ffffff"],[250,102,6,2,"#e85a1b"],[64,104,20,2,"#ffffff"],[86,104,4,2,"#e85a1b"],[90,104,4,2,"#ffffff"],[114,104,4,2,"#ffffff"],[140,104,4,2,"#ffffff"],[164,104,2,2,"#ffffff"],[168,104,4,2,"#e85a1b"],[172,104,34,2,"#ffffff"],[208,104,4,2,"#e85a1b"],[212,104,36,2,"#ffffff"],[250,104,6,2,"#e85a1b"],[64,106,20,2,"#ffffff"],[86,106,2,2,"#e85a1b"],[90,106,4,2,"#ffffff"],[162,106,6,2,"#ffffff"],[168,106,4,2,"#e85a1b"],[172,106,34,2,"#ffffff"],[208,106,4,2,"#e85a1b"],[212,106,36,2,"#ffffff"],[250,106,8,2,"#e85a1b"],[62,108,22,2,"#ffffff"],[84,108,4,2,"#e85a1b"],[90,108,6,2,"#ffffff"],[162,108,6,2,"#ffffff"],[168,108,4,2,"#e85a1b"],[174,108,34,2,"#ffffff"],[208,108,4,2,"#e85a1b"],[214,108,36,2,"#ffffff"],[250,108,8,2,"#e85a1b"],[60,110,24,2,"#ffffff"],[84,110,4,2,"#e85a1b"],[90,110,6,2,"#ffffff"],[160,110,8,2,"#ffffff"],[168,110,4,2,"#e85a1b"],[174,110,34,2,"#ffffff"],[210,110,2,2,"#e85a1b"],[214,110,36,2,"#ffffff"],[250,110,8,2,"#e85a1b"],[58,112,26,2,"#ffffff"],[84,112,4,2,"#e85a1b"],[90,112,6,2,"#ffffff"],[160,112,8,2,"#ffffff"],[168,112,4,2,"#e85a1b"],[174,112,34,2,"#ffffff"],[210,112,2,2,"#e85a1b"],[214,112,36,2,"#ffffff"],[252,112,6,2,"#e85a1b"],[56,114,26,2,"#ffffff"],[84,114,4,2,"#e85a1b"],[88,114,10,2,"#ffffff"],[158,114,10,2,"#ffffff"],[170,114,2,2,"#e85a1b"],[174,114,34,2,"#ffffff"],[210,114,4,2,"#e85a1b"],[214,114,36,2,"#ffffff"],[252,114,6,2,"#e85a1b"],[54,116,28,2,"#ffffff"],[84,116,4,2,"#e85a1b"],[88,116,12,2,"#ffffff"],[158,116,10,2,"#ffffff"],[170,116,2,2,"#e85a1b"],[174,116,34,2,"#ffffff"],[210,116,4,2,"#e85a1b"],[214,116,36,2,"#ffffff"],[252,116,8,2,"#e85a1b"],[54,118,28,2,"#ffffff"],[84,118,4,2,"#e85a1b"],[88,118,12,2,"#ffffff"],[156,118,12,2,"#ffffff"],[170,118,4,2,"#e85a1b"],[174,118,36,2,"#ffffff"],[210,118,4,2,"#e85a1b"],[216,118,36,2,"#ffffff"],[252,118,8,2,"#e85a1b"],[52,120,30,2,"#ffffff"],[84,120,4,2,"#e85a1b"],[88,120,12,2,"#ffffff"],[158,120,10,2,"#ffffff"],[170,120,4,2,"#e85a1b"],[174,120,36,2,"#ffffff"],[210,120,4,2,"#e85a1b"],[216,120,36,2,"#ffffff"],[252,120,8,2,"#e85a1b"],[50,122,32,2,"#ffffff"],[84,122,4,2,"#e85a1b"],[88,122,12,2,"#ffffff"],[158,122,10,2,"#ffffff"],[170,122,4,2,"#e85a1b"],[174,122,36,2,"#ffffff"],[210,122,4,2,"#e85a1b"],[216,122,36,2,"#ffffff"],[252,122,8,2,"#e85a1b"],[48,124,36,2,"#ffffff"],[88,124,4,2,"#ffffff"],[166,124,4,2,"#ffffff"],[174,124,34,2,"#ffffff"],[210,124,4,2,"#e85a1b"],[216,124,36,2,"#ffffff"],[252,124,8,2,"#e85a1b"],[48,126,36,2,"#ffffff"],[174,126,36,2,"#ffffff"],[210,126,4,2,"#e85a1b"],[216,126,36,2,"#ffffff"],[252,126,8,2,"#e85a1b"],[46,128,30,2,"#ffffff"],[182,128,28,2,"#ffffff"],[210,128,4,2,"#e85a1b"],[216,128,36,2,"#ffffff"],[252,128,8,2,"#e85a1b"],[44,130,2,2,"#e85a1b"],[58,130,8,2,"#ffffff"],[190,130,8,2,"#ffffff"],[210,130,4,2,"#e85a1b"],[252,130,8,2,"#e85a1b"],[42,132,16,2,"#e85a1b"],[194,132,4,2,"#ffffff"],[200,132,60,2,"#e85a1b"],[42,134,16,2,"#e85a1b"],[60,134,4,2,"#ffffff"],[194,134,4,2,"#ffffff"],[202,134,4,2,"#e85a1b"],[208,134,52,2,"#e85a1b"],[42,136,4,2,"#e85a1b"],[48,136,24,2,"#ffffff"],[186,136,14,2,"#ffffff"],[206,136,4,2,"#ffffff"],[210,136,4,2,"#e85a1b"],[216,136,36,2,"#ffffff"],[252,136,8,2,"#e85a1b"],[42,138,4,2,"#e85a1b"],[48,138,32,2,"#ffffff"],[178,138,32,2,"#ffffff"],[210,138,4,2,"#e85a1b"],[216,138,36,2,"#ffffff"],[252,138,8,2,"#e85a1b"],[36,140,4,2,"#ffffff"],[42,140,4,2,"#e85a1b"],[48,140,36,2,"#ffffff"],[86,140,2,2,"#ffffff"],[174,140,36,2,"#ffffff"],[210,140,4,2,"#e85a1b"],[216,140,36,2,"#ffffff"],[252,140,8,2,"#e85a1b"],[34,142,6,2,"#ffffff"],[42,142,4,2,"#e85a1b"],[48,142,36,2,"#ffffff"],[88,142,6,2,"#ffffff"],[162,142,6,2,"#ffffff"],[174,142,36,2,"#ffffff"],[210,142,4,2,"#e85a1b"],[216,142,36,2,"#ffffff"],[252,142,8,2,"#e85a1b"],[34,144,6,2,"#ffffff"],[42,144,4,2,"#e85a1b"],[48,144,34,2,"#ffffff"],[84,144,4,2,"#e85a1b"],[88,144,12,2,"#ffffff"],[156,144,12,2,"#ffffff"],[170,144,4,2,"#e85a1b"],[174,144,36,2,"#ffffff"],[210,144,4,2,"#e85a1b"],[216,144,36,2,"#ffffff"],[252,144,8,2,"#e85a1b"],[32,146,10,2,"#ffffff"],[44,146,2,2,"#e85a1b"],[48,146,34,2,"#ffffff"],[84,146,4,2,"#e85a1b"],[88,146,12,2,"#ffffff"],[156,146,12,2,"#ffffff"],[170,146,4,2,"#e85a1b"],[174,146,36,2,"#ffffff"],[210,146,4,2,"#e85a1b"],[216,146,36,2,"#ffffff"],[252,146,8,2,"#e85a1b"],[30,148,12,2,"#ffffff"],[44,148,2,2,"#e85a1b"],[48,148,34,2,"#ffffff"],[84,148,4,2,"#e85a1b"],[88,148,12,2,"#ffffff"],[156,148,12,2,"#ffffff"],[170,148,4,2,"#e85a1b"],[174,148,34,2,"#ffffff"],[210,148,4,2,"#e85a1b"],[216,148,34,2,"#ffffff"],[252,148,8,2,"#e85a1b"],[30,150,12,2,"#ffffff"],[44,150,4,2,"#e85a1b"],[48,150,34,2,"#ffffff"],[84,150,4,2,"#e85a1b"],[88,150,12,2,"#ffffff"],[158,150,10,2,"#ffffff"],[170,150,2,2,"#e85a1b"],[174,150,34,2,"#ffffff"],[210,150,4,2,"#e85a1b"],[214,150,36,2,"#ffffff"],[252,150,6,2,"#e85a1b"],[28,152,14,2,"#ffffff"],[44,152,4,2,"#e85a1b"],[48,152,34,2,"#ffffff"],[84,152,4,2,"#e85a1b"],[88,152,10,2,"#ffffff"],[160,152,8,2,"#ffffff"],[170,152,2,2,"#e85a1b"],[174,152,34,2,"#ffffff"],[210,152,4,2,"#e85a1b"],[214,152,36,2,"#ffffff"],[252,152,6,2,"#e85a1b"],[26,154,16,2,"#ffffff"],[44,154,4,2,"#e85a1b"],[48,154,36,2,"#ffffff"],[84,154,4,2,"#e85a1b"],[88,154,8,2,"#ffffff"],[160,154,8,2,"#ffffff"],[168,154,4,2,"#e85a1b"],[174,154,34,2,"#ffffff"],[210,154,2,2,"#e85a1b"],[214,154,36,2,"#ffffff"],[252,154,6,2,"#e85a1b"],[24,156,20,2,"#ffffff"],[44,156,4,2,"#e85a1b"],[50,156,34,2,"#ffffff"],[84,156,4,2,"#e85a1b"],[90,156,6,2,"#ffffff"],[160,156,8,2,"#ffffff"],[168,156,4,2,"#e85a1b"],[174,156,34,2,"#ffffff"],[208,156,4,2,"#e85a1b"],[214,156,34,2,"#ffffff"],[250,156,8,2,"#e85a1b"],[22,158,22,2,"#ffffff"],[44,158,4,2,"#e85a1b"],[50,158,34,2,"#ffffff"],[84,158,4,2,"#e85a1b"],[90,158,6,2,"#ffffff"],[162,158,6,2,"#ffffff"],[168,158,4,2,"#e85a1b"],[174,158,34,2,"#ffffff"],[208,158,4,2,"#e85a1b"],[214,158,34,2,"#ffffff"],[250,158,8,2,"#e85a1b"],[20,160,24,2,"#ffffff"],[46,160,2,2,"#e85a1b"],[50,160,34,2,"#ffffff"],[86,160,2,2,"#e85a1b"],[90,160,4,2,"#ffffff"],[164,160,2,2,"#ffffff"],[168,160,4,2,"#e85a1b"],[172,160,34,2,"#ffffff"],[208,160,4,2,"#e85a1b"],[214,160,34,2,"#ffffff"],[250,160,8,2,"#e85a1b"],[20,162,24,2,"#ffffff"],[46,162,4,2,"#e85a1b"],[50,162,34,2,"#ffffff"],[86,162,4,2,"#e85a1b"],[90,162,4,2,"#ffffff"],[112,162,4,2,"#ffffff"],[140,162,4,2,"#ffffff"],[164,162,2,2,"#ffffff"],[168,162,4,2,"#e85a1b"],[172,162,34,2,"#ffffff"],[208,162,4,2,"#e85a1b"],[214,162,34,2,"#ffffff"],[250,162,6,2,"#e85a1b"],[18,164,28,2,"#ffffff"],[46,164,4,2,"#e85a1b"],[52,164,32,2,"#ffffff"],[86,164,4,2,"#e85a1b"],[108,164,8,2,"#ffffff"],[138,164,12,2,"#ffffff"],[164,164,2,2,"#ffffff"],[168,164,4,2,"#e85a1b"],[172,164,34,2,"#ffffff"],[208,164,4,2,"#e85a1b"],[212,164,36,2,"#ffffff"],[248,164,8,2,"#e85a1b"],[16,166,30,2,"#ffffff"],[46,166,4,2,"#e85a1b"],[52,166,32,2,"#ffffff"],[86,166,2,2,"#e85a1b"],[102,166,4,2,"#ffffff"],[138,166,2,2,"#ffffff"],[152,166,2,2,"#ffffff"],[168,166,4,2,"#e85a1b"],[172,166,34,2,"#ffffff"],[206,166,4,2,"#e85a1b"],[212,166,34,2,"#ffffff"],[248,166,8,2,"#e85a1b"],[14,168,32,2,"#ffffff"],[46,168,4,2,"#e85a1b"],[52,168,28,2,"#ffffff"],[82,168,2,2,"#ffffff"],[86,168,2,2,"#e85a1b"],[98,168,2,2,"#ffffff"],[106,168,10,2,"#e85a1b"],[140,168,14,2,"#e85a1b"],[166,168,2,2,"#ffffff"],[172,168,34,2,"#ffffff"],[206,168,4,2,"#e85a1b"],[212,168,34,2,"#ffffff"],[248,168,8,2,"#e85a1b"],[14,170,32,2,"#ffffff"],[48,170,4,2,"#e85a1b"],[52,170,26,2,"#ffffff"],[88,170,2,2,"#ffffff"],[94,170,2,2,"#ffffff"],[100,170,12,2,"#e85a1b"],[138,170,2,2,"#ffffff"],[146,170,10,2,"#e85a1b"],[166,170,2,2,"#ffffff"],[178,170,26,2,"#ffffff"],[206,170,4,2,"#e85a1b"],[210,170,36,2,"#ffffff"],[248,170,6,2,"#e85a1b"],[12,172,34,2,"#ffffff"],[48,172,4,2,"#e85a1b"],[52,172,20,2,"#ffffff"],[78,172,8,2,"#e85a1b"],[88,172,6,2,"#ffffff"],[108,172,12,2,"#ffffff"],[138,172,16,2,"#ffffff"],[166,172,2,2,"#ffffff"],[170,172,10,2,"#e85a1b"],[186,172,18,2,"#ffffff"],[206,172,4,2,"#e85a1b"],[212,172,32,2,"#ffffff"],[246,172,8,2,"#e85a1b"],[10,174,2,2,"#e85a1b"],[12,174,34,2,"#ffffff"],[48,174,4,2,"#e85a1b"],[54,174,10,2,"#ffffff"],[70,174,14,2,"#e85a1b"],[86,174,2,2,"#ffffff"],[92,174,28,2,"#ffffff"],[138,174,24,2,"#ffffff"],[164,174,2,2,"#ffffff"],[174,174,14,2,"#e85a1b"],[194,174,10,2,"#ffffff"],[204,174,4,2,"#e85a1b"],[210,174,34,2,"#ffffff"],[246,174,8,2,"#e85a1b"],[8,176,4,2,"#e85a1b"],[14,176,34,2,"#ffffff"],[50,176,4,2,"#e85a1b"],[54,176,4,2,"#ffffff"],[62,176,14,2,"#e85a1b"],[80,176,8,2,"#ffffff"],[88,176,4,2,"#e85a1b"],[92,176,28,2,"#ffffff"],[138,176,26,2,"#ffffff"],[166,176,2,2,"#e85a1b"],[170,176,6,2,"#ffffff"],[182,176,12,2,"#e85a1b"],[200,176,2,2,"#ffffff"],[204,176,4,2,"#e85a1b"],[210,176,8,2,"#ffffff"],[220,176,24,2,"#ffffff"],[246,176,6,2,"#e85a1b"],[6,178,6,2,"#e85a1b"],[14,178,2,2,"#ffffff"],[18,178,30,2,"#ffffff"],[50,178,4,2,"#e85a1b"],[56,178,12,2,"#e85a1b"],[72,178,16,2,"#ffffff"],[88,178,4,2,"#e85a1b"],[94,178,26,2,"#ffffff"],[136,178,28,2,"#ffffff"],[164,178,4,2,"#e85a1b"],[170,178,12,2,"#ffffff"],[190,178,10,2,"#e85a1b"],[204,178,4,2,"#e85a1b"],[210,178,32,2,"#ffffff"],[244,178,8,2,"#e85a1b"],[6,180,8,2,"#e85a1b"],[16,180,30,2,"#ffffff"],[50,180,10,2,"#e85a1b"],[66,180,22,2,"#ffffff"],[88,180,4,2,"#e85a1b"],[94,180,28,2,"#ffffff"],[136,180,28,2,"#ffffff"],[164,180,4,2,"#e85a1b"],[170,180,22,2,"#ffffff"],[196,180,12,2,"#e85a1b"],[212,180,30,2,"#ffffff"],[244,180,8,2,"#e85a1b"],[6,182,8,2,"#e85a1b"],[16,182,26,2,"#ffffff"],[46,182,10,2,"#e85a1b"],[60,182,28,2,"#ffffff"],[90,182,2,2,"#e85a1b"],[94,182,28,2,"#ffffff"],[136,182,26,2,"#ffffff"],[164,182,4,2,"#e85a1b"],[170,182,28,2,"#ffffff"],[202,182,10,2,"#e85a1b"],[216,182,20,2,"#ffffff"],[238,182,2,2,"#ffffff"],[242,182,8,2,"#e85a1b"],[8,184,8,2,"#e85a1b"],[18,184,18,2,"#ffffff"],[40,184,10,2,"#e85a1b"],[52,184,4,2,"#e85a1b"],[58,184,30,2,"#ffffff"],[90,184,4,2,"#e85a1b"],[94,184,28,2,"#ffffff"],[136,184,26,2,"#ffffff"],[164,184,4,2,"#e85a1b"],[168,184,30,2,"#ffffff"],[202,184,4,2,"#e85a1b"],[208,184,8,2,"#e85a1b"],[222,184,18,2,"#ffffff"],[242,184,8,2,"#e85a1b"],[8,186,8,2,"#e85a1b"],[18,186,14,2,"#ffffff"],[36,186,8,2,"#e85a1b"],[48,186,2,2,"#ffffff"],[52,186,4,2,"#e85a1b"],[58,186,30,2,"#ffffff"],[90,186,4,2,"#e85a1b"],[96,186,26,2,"#ffffff"],[134,186,28,2,"#ffffff"],[162,186,4,2,"#e85a1b"],[168,186,32,2,"#ffffff"],[200,186,4,2,"#e85a1b"],[206,186,4,2,"#ffffff"],[214,186,6,2,"#e85a1b"],[226,186,12,2,"#ffffff"],[240,186,8,2,"#e85a1b"],[10,188,8,2,"#e85a1b"],[18,188,10,2,"#ffffff"],[32,188,8,2,"#e85a1b"],[44,188,8,2,"#ffffff"],[54,188,4,2,"#e85a1b"],[58,188,32,2,"#ffffff"],[90,188,4,2,"#e85a1b"],[96,188,26,2,"#ffffff"],[134,188,26,2,"#ffffff"],[162,188,4,2,"#e85a1b"],[168,188,30,2,"#ffffff"],[200,188,4,2,"#e85a1b"],[204,188,10,2,"#ffffff"],[218,188,8,2,"#e85a1b"],[230,188,8,2,"#ffffff"],[240,188,8,2,"#e85a1b"],[10,190,8,2,"#e85a1b"],[20,190,4,2,"#ffffff"],[28,190,8,2,"#e85a1b"],[40,190,12,2,"#ffffff"],[54,190,4,2,"#e85a1b"],[60,190,30,2,"#ffffff"],[92,190,4,2,"#e85a1b"],[98,190,26,2,"#ffffff"],[134,190,26,2,"#ffffff"],[162,190,4,2,"#e85a1b"],[166,190,32,2,"#ffffff"],[198,190,4,2,"#e85a1b"],[204,190,14,2,"#ffffff"],[222,190,8,2,"#e85a1b"],[232,190,6,2,"#ffffff"],[238,190,8,2,"#e85a1b"],[12,192,8,2,"#e85a1b"],[24,192,8,2,"#e85a1b"],[34,192,20,2,"#ffffff"],[56,192,4,2,"#e85a1b"],[62,192,28,2,"#ffffff"],[92,192,4,2,"#e85a1b"],[98,192,26,2,"#ffffff"],[134,192,26,2,"#ffffff"],[162,192,4,2,"#e85a1b"],[166,192,30,2,"#ffffff"],[198,192,4,2,"#e85a1b"],[202,192,22,2,"#ffffff"],[226,192,8,2,"#e85a1b"],[238,192,8,2,"#e85a1b"],[12,194,16,2,"#e85a1b"],[30,194,26,2,"#ffffff"],[56,194,4,2,"#e85a1b"],[62,194,30,2,"#ffffff"],[92,194,4,2,"#e85a1b"],[98,194,26,2,"#ffffff"],[134,194,24,2,"#ffffff"],[160,194,4,2,"#e85a1b"],[166,194,28,2,"#ffffff"],[196,194,4,2,"#e85a1b"],[202,194,26,2,"#ffffff"],[230,194,14,2,"#e85a1b"],[14,196,8,2,"#e85a1b"],[26,196,30,2,"#ffffff"],[58,196,4,2,"#e85a1b"],[62,196,30,2,"#ffffff"],[94,196,2,2,"#e85a1b"],[98,196,26,2,"#ffffff"],[134,196,24,2,"#ffffff"],[160,196,4,2,"#e85a1b"],[166,196,28,2,"#ffffff"],[196,196,4,2,"#e85a1b"],[200,196,32,2,"#ffffff"],[234,196,10,2,"#e85a1b"],[14,198,8,2,"#e85a1b"],[24,198,32,2,"#ffffff"],[58,198,4,2,"#e85a1b"],[64,198,28,2,"#ffffff"],[94,198,4,2,"#e85a1b"],[98,198,26,2,"#ffffff"],[132,198,26,2,"#ffffff"],[160,198,4,2,"#e85a1b"],[164,198,30,2,"#ffffff"],[194,198,4,2,"#e85a1b"],[200,198,34,2,"#ffffff"],[234,198,8,2,"#e85a1b"],[16,200,8,2,"#e85a1b"],[26,200,32,2,"#ffffff"],[60,200,4,2,"#e85a1b"],[66,200,26,2,"#ffffff"],[94,200,4,2,"#e85a1b"],[100,200,24,2,"#ffffff"],[132,200,26,2,"#ffffff"],[158,200,4,2,"#e85a1b"],[164,200,28,2,"#ffffff"],[194,200,4,2,"#e85a1b"],[198,200,34,2,"#ffffff"],[234,200,8,2,"#e85a1b"],[16,202,8,2,"#e85a1b"],[26,202,34,2,"#ffffff"],[60,202,4,2,"#e85a1b"],[66,202,28,2,"#ffffff"],[96,202,2,2,"#e85a1b"],[100,202,26,2,"#ffffff"],[132,202,24,2,"#ffffff"],[158,202,4,2,"#e85a1b"],[162,202,28,2,"#ffffff"],[192,202,4,2,"#e85a1b"],[198,202,32,2,"#ffffff"],[232,202,8,2,"#e85a1b"],[18,204,8,2,"#e85a1b"],[28,204,32,2,"#ffffff"],[62,204,4,2,"#e85a1b"],[68,204,26,2,"#ffffff"],[96,204,4,2,"#e85a1b"],[100,204,26,2,"#ffffff"],[132,204,24,2,"#ffffff"],[158,204,4,2,"#e85a1b"],[162,204,28,2,"#ffffff"],[190,204,6,2,"#e85a1b"],[196,204,32,2,"#ffffff"],[230,204,8,2,"#e85a1b"],[20,206,8,2,"#e85a1b"],[30,206,32,2,"#ffffff"],[64,206,4,2,"#e85a1b"],[68,206,26,2,"#ffffff"],[96,206,4,2,"#e85a1b"],[102,206,16,2,"#ffffff"],[124,206,2,2,"#ffffff"],[132,206,2,2,"#ffffff"],[140,206,16,2,"#ffffff"],[156,206,4,2,"#e85a1b"],[162,206,26,2,"#ffffff"],[190,206,4,2,"#e85a1b"],[196,206,32,2,"#ffffff"],[228,206,10,2,"#e85a1b"],[20,208,10,2,"#e85a1b"],[32,208,32,2,"#ffffff"],[64,208,4,2,"#e85a1b"],[70,208,26,2,"#ffffff"],[98,208,4,2,"#e85a1b"],[102,208,6,2,"#ffffff"],[114,208,10,2,"#e85a1b"],[124,208,2,2,"#ffffff"],[130,208,2,2,"#ffffff"],[134,208,8,2,"#e85a1b"],[150,208,4,2,"#ffffff"],[156,208,4,2,"#e85a1b"],[160,208,26,2,"#ffffff"],[188,208,4,2,"#e85a1b"],[196,208,30,2,"#ffffff"],[228,208,8,2,"#e85a1b"],[22,210,8,2,"#e85a1b"],[34,210,30,2,"#ffffff"],[66,210,4,2,"#e85a1b"],[72,210,24,2,"#ffffff"],[98,210,4,2,"#e85a1b"],[106,210,18,2,"#e85a1b"],[124,210,2,2,"#ffffff"],[134,210,18,2,"#e85a1b"],[154,210,4,2,"#e85a1b"],[160,210,24,2,"#ffffff"],[188,210,2,2,"#e85a1b"],[192,210,32,2,"#ffffff"],[226,210,8,2,"#e85a1b"],[24,212,8,2,"#e85a1b"],[34,212,32,2,"#ffffff"],[68,212,4,2,"#e85a1b"],[74,212,20,2,"#ffffff"],[98,212,14,2,"#e85a1b"],[118,212,10,2,"#ffffff"],[130,212,4,2,"#ffffff"],[146,212,12,2,"#e85a1b"],[162,212,22,2,"#ffffff"],[186,212,4,2,"#e85a1b"],[192,212,30,2,"#ffffff"],[224,212,10,2,"#e85a1b"],[26,214,8,2,"#e85a1b"],[36,214,30,2,"#ffffff"],[68,214,4,2,"#e85a1b"],[74,214,18,2,"#ffffff"],[96,214,8,2,"#e85a1b"],[110,214,18,2,"#ffffff"],[130,214,16,2,"#ffffff"],[152,214,10,2,"#e85a1b"],[164,214,18,2,"#ffffff"],[184,214,4,2,"#e85a1b"],[190,214,30,2,"#ffffff"],[222,214,10,2,"#e85a1b"],[28,216,8,2,"#e85a1b"],[38,216,30,2,"#ffffff"],[70,216,4,2,"#e85a1b"],[76,216,10,2,"#ffffff"],[92,216,12,2,"#e85a1b"],[106,216,44,2,"#ffffff"],[152,216,4,2,"#e85a1b"],[158,216,6,2,"#e85a1b"],[168,216,12,2,"#ffffff"],[182,216,4,2,"#e85a1b"],[188,216,30,2,"#ffffff"],[222,216,8,2,"#e85a1b"],[28,218,10,2,"#e85a1b"],[40,218,30,2,"#ffffff"],[72,218,4,2,"#e85a1b"],[78,218,8,2,"#ffffff"],[88,218,6,2,"#e85a1b"],[98,218,2,2,"#ffffff"],[102,218,4,2,"#e85a1b"],[106,218,44,2,"#ffffff"],[152,218,4,2,"#e85a1b"],[158,218,2,2,"#ffffff"],[162,218,8,2,"#e85a1b"],[172,218,6,2,"#ffffff"],[180,218,6,2,"#e85a1b"],[188,218,28,2,"#ffffff"],[220,218,8,2,"#e85a1b"],[30,220,10,2,"#e85a1b"],[42,220,30,2,"#ffffff"],[74,220,4,2,"#e85a1b"],[80,220,2,2,"#ffffff"],[84,220,6,2,"#e85a1b"],[94,220,8,2,"#ffffff"],[104,220,2,2,"#e85a1b"],[108,220,18,2,"#ffffff"],[132,220,18,2,"#ffffff"],[150,220,4,2,"#e85a1b"],[156,220,8,2,"#ffffff"],[166,220,6,2,"#e85a1b"],[174,220,2,2,"#ffffff"],[180,220,4,2,"#e85a1b"],[186,220,30,2,"#ffffff"],[218,220,8,2,"#e85a1b"],[32,222,10,2,"#e85a1b"],[44,222,28,2,"#ffffff"],[74,222,6,2,"#e85a1b"],[82,222,6,2,"#e85a1b"],[90,222,12,2,"#ffffff"],[104,222,4,2,"#e85a1b"],[108,222,18,2,"#ffffff"],[126,222,4,2,"#e85a1b"],[132,222,16,2,"#ffffff"],[150,222,4,2,"#e85a1b"],[154,222,12,2,"#ffffff"],[170,222,4,2,"#e85a1b"],[178,222,4,2,"#e85a1b"],[184,222,30,2,"#ffffff"],[216,222,8,2,"#e85a1b"],[34,224,10,2,"#e85a1b"],[46,224,28,2,"#ffffff"],[76,224,8,2,"#e85a1b"],[88,224,16,2,"#ffffff"],[104,224,4,2,"#e85a1b"],[110,224,16,2,"#ffffff"],[126,224,4,2,"#e85a1b"],[132,224,16,2,"#ffffff"],[148,224,4,2,"#e85a1b"],[154,224,16,2,"#ffffff"],[172,224,8,2,"#e85a1b"],[182,224,28,2,"#ffffff"],[214,224,8,2,"#e85a1b"],[36,226,10,2,"#e85a1b"],[48,226,26,2,"#ffffff"],[76,226,8,2,"#e85a1b"],[86,226,18,2,"#ffffff"],[106,226,4,2,"#e85a1b"],[110,226,16,2,"#ffffff"],[126,226,4,2,"#e85a1b"],[132,226,14,2,"#ffffff"],[148,226,4,2,"#e85a1b"],[154,226,18,2,"#ffffff"],[174,226,6,2,"#e85a1b"],[184,226,24,2,"#ffffff"],[212,226,10,2,"#e85a1b"],[38,228,10,2,"#e85a1b"],[50,228,20,2,"#ffffff"],[74,228,10,2,"#e85a1b"],[86,228,18,2,"#ffffff"],[106,228,4,2,"#e85a1b"],[112,228,14,2,"#ffffff"],[126,228,4,2,"#e85a1b"],[132,228,14,2,"#ffffff"],[146,228,4,2,"#e85a1b"],[152,228,18,2,"#ffffff"],[172,228,10,2,"#e85a1b"],[184,228,22,2,"#ffffff"],[208,228,10,2,"#e85a1b"],[40,230,10,2,"#e85a1b"],[54,230,16,2,"#ffffff"],[72,230,6,2,"#e85a1b"],[82,230,4,2,"#e85a1b"],[88,230,18,2,"#ffffff"],[108,230,4,2,"#e85a1b"],[114,230,12,2,"#ffffff"],[126,230,4,2,"#e85a1b"],[132,230,12,2,"#ffffff"],[146,230,4,2,"#e85a1b"],[152,230,14,2,"#ffffff"],[170,230,4,2,"#e85a1b"],[180,230,4,2,"#e85a1b"],[186,230,18,2,"#ffffff"],[206,230,10,2,"#e85a1b"],[42,232,12,2,"#e85a1b"],[56,232,14,2,"#ffffff"],[70,232,6,2,"#e85a1b"],[78,232,4,2,"#ffffff"],[84,232,4,2,"#e85a1b"],[90,232,16,2,"#ffffff"],[108,232,4,2,"#e85a1b"],[114,232,12,2,"#ffffff"],[126,232,4,2,"#e85a1b"],[132,232,10,2,"#ffffff"],[144,232,4,2,"#e85a1b"],[150,232,16,2,"#ffffff"],[168,232,4,2,"#e85a1b"],[176,232,4,2,"#ffffff"],[182,232,4,2,"#e85a1b"],[188,232,10,2,"#ffffff"],[204,232,10,2,"#e85a1b"],[44,234,12,2,"#e85a1b"],[60,234,8,2,"#ffffff"],[70,234,4,2,"#e85a1b"],[76,234,8,2,"#ffffff"],[86,234,6,2,"#e85a1b"],[94,234,14,2,"#ffffff"],[110,234,4,2,"#e85a1b"],[116,234,10,2,"#ffffff"],[126,234,4,2,"#e85a1b"],[132,234,10,2,"#ffffff"],[144,234,4,2,"#e85a1b"],[150,234,4,2,"#ffffff"],[156,234,8,2,"#ffffff"],[166,234,4,2,"#e85a1b"],[172,234,10,2,"#ffffff"],[184,234,4,2,"#e85a1b"],[190,234,8,2,"#ffffff"],[200,234,12,2,"#e85a1b"],[48,236,12,2,"#e85a1b"],[64,236,2,2,"#ffffff"],[68,236,4,2,"#e85a1b"],[74,236,12,2,"#ffffff"],[88,236,6,2,"#e85a1b"],[96,236,14,2,"#ffffff"],[110,236,4,2,"#e85a1b"],[116,236,10,2,"#ffffff"],[126,236,4,2,"#e85a1b"],[132,236,10,2,"#ffffff"],[142,236,4,2,"#e85a1b"],[148,236,14,2,"#ffffff"],[164,236,4,2,"#e85a1b"],[170,236,14,2,"#ffffff"],[186,236,4,2,"#e85a1b"],[194,236,2,2,"#ffffff"],[198,236,12,2,"#e85a1b"],[50,238,12,2,"#e85a1b"],[66,238,4,2,"#e85a1b"],[72,238,16,2,"#ffffff"],[90,238,6,2,"#e85a1b"],[98,238,12,2,"#ffffff"],[112,238,4,2,"#e85a1b"],[118,238,8,2,"#ffffff"],[126,238,4,2,"#e85a1b"],[132,238,8,2,"#ffffff"],[142,238,4,2,"#e85a1b"],[148,238,10,2,"#ffffff"],[162,238,4,2,"#e85a1b"],[168,238,18,2,"#ffffff"],[188,238,4,2,"#e85a1b"],[196,238,10,2,"#e85a1b"],[52,240,16,2,"#e85a1b"],[72,240,20,2,"#ffffff"],[92,240,6,2,"#e85a1b"],[100,240,12,2,"#ffffff"],[114,240,4,2,"#e85a1b"],[118,240,8,2,"#ffffff"],[126,240,4,2,"#e85a1b"],[132,240,6,2,"#ffffff"],[140,240,4,2,"#e85a1b"],[146,240,10,2,"#ffffff"],[158,240,6,2,"#e85a1b"],[166,240,20,2,"#ffffff"],[188,240,16,2,"#e85a1b"],[56,242,12,2,"#e85a1b"],[72,242,20,2,"#ffffff"],[96,242,4,2,"#e85a1b"],[104,242,8,2,"#ffffff"],[114,242,4,2,"#e85a1b"],[120,242,6,2,"#ffffff"],[126,242,4,2,"#e85a1b"],[132,242,4,2,"#ffffff"],[138,242,4,2,"#e85a1b"],[144,242,10,2,"#ffffff"],[156,242,6,2,"#e85a1b"],[164,242,20,2,"#ffffff"],[188,242,14,2,"#e85a1b"],[58,244,14,2,"#e85a1b"],[76,244,20,2,"#ffffff"],[98,244,6,2,"#e85a1b"],[106,244,8,2,"#ffffff"],[116,244,4,2,"#e85a1b"],[122,244,4,2,"#ffffff"],[126,244,4,2,"#e85a1b"],[132,244,4,2,"#ffffff"],[138,244,4,2,"#e85a1b"],[142,244,8,2,"#ffffff"],[152,244,6,2,"#e85a1b"],[160,244,22,2,"#ffffff"],[184,244,14,2,"#e85a1b"],[62,246,16,2,"#e85a1b"],[80,246,18,2,"#ffffff"],[100,246,6,2,"#e85a1b"],[110,246,6,2,"#ffffff"],[116,246,4,2,"#e85a1b"],[122,246,4,2,"#ffffff"],[126,246,4,2,"#e85a1b"],[132,246,2,2,"#ffffff"],[136,246,4,2,"#e85a1b"],[142,246,6,2,"#ffffff"],[150,246,6,2,"#e85a1b"],[158,246,18,2,"#ffffff"],[180,246,16,2,"#e85a1b"],[64,248,18,2,"#e85a1b"],[86,248,16,2,"#ffffff"],[104,248,6,2,"#e85a1b"],[112,248,2,2,"#ffffff"],[118,248,4,2,"#e85a1b"],[126,248,4,2,"#e85a1b"],[134,248,4,2,"#e85a1b"],[140,248,2,2,"#ffffff"],[148,248,6,2,"#e85a1b"],[156,248,10,2,"#ffffff"],[168,248,4,2,"#ffffff"],[176,248,16,2,"#e85a1b"],[70,250,16,2,"#e85a1b"],[92,250,12,2,"#ffffff"],[106,250,6,2,"#e85a1b"],[120,250,4,2,"#e85a1b"],[126,250,4,2,"#e85a1b"],[134,250,4,2,"#e85a1b"],[144,250,6,2,"#e85a1b"],[152,250,14,2,"#ffffff"],[170,250,18,2,"#e85a1b"],[74,252,18,2,"#e85a1b"],[100,252,8,2,"#ffffff"],[110,252,8,2,"#e85a1b"],[120,252,10,2,"#e85a1b"],[132,252,4,2,"#e85a1b"],[140,252,6,2,"#e85a1b"],[150,252,8,2,"#ffffff"],[164,252,20,2,"#e85a1b"],[78,254,22,2,"#e85a1b"],[114,254,30,2,"#e85a1b"],[158,254,20,2,"#e85a1b"],[82,256,30,2,"#e85a1b"],[116,256,26,2,"#e85a1b"],[146,256,28,2,"#e85a1b"],[88,258,80,2,"#e85a1b"],[96,260,64,2,"#e85a1b"],[104,262,48,2,"#e85a1b"],[122,264,12,2,"#e85a1b"]],"w":262},"fat":{"h":137,"runs":[[58,6,214,2,"#ffffff"],[314,6,94,2,"#ffffff"],[474,6,200,2,"#ffffff"],[58,8,212,2,"#ffffff"],[312,8,98,2,"#ffffff"],[472,8,202,2,"#ffffff"],[56,10,214,2,"#ffffff"],[310,10,100,2,"#ffffff"],[472,10,200,2,"#ffffff"],[56,12,212,2,"#ffffff"],[308,12,102,2,"#ffffff"],[470,12,202,2,"#ffffff"],[54,14,214,2,"#ffffff"],[306,14,106,2,"#ffffff"],[470,14,200,2,"#ffffff"],[54,16,212,2,"#ffffff"],[304,16,108,2,"#ffffff"],[470,16,200,2,"#ffffff"],[54,18,212,2,"#ffffff"],[304,18,108,2,"#ffffff"],[470,18,198,2,"#ffffff"],[52,20,212,2,"#ffffff"],[302,20,112,2,"#ffffff"],[468,20,200,2,"#ffffff"],[52,22,212,2,"#ffffff"],[300,22,114,2,"#ffffff"],[468,22,198,2,"#ffffff"],[52,24,210,2,"#ffffff"],[298,24,116,2,"#ffffff"],[468,24,198,2,"#ffffff"],[50,26,212,2,"#ffffff"],[296,26,120,2,"#ffffff"],[466,26,198,2,"#ffffff"],[50,28,210,2,"#ffffff"],[294,28,122,2,"#ffffff"],[466,28,198,2,"#ffffff"],[62,30,84,2,"#ffffff"],[232,30,28,2,"#ffffff"],[292,30,124,2,"#ffffff"],[466,30,22,2,"#ffffff"],[526,30,74,2,"#ffffff"],[636,30,26,2,"#ffffff"],[66,32,80,2,"#ffffff"],[232,32,26,2,"#ffffff"],[290,32,128,2,"#ffffff"],[464,32,24,2,"#ffffff"],[524,32,74,2,"#ffffff"],[636,32,26,2,"#ffffff"],[66,34,80,2,"#ffffff"],[230,34,28,2,"#ffffff"],[288,34,130,2,"#ffffff"],[464,34,24,2,"#ffffff"],[524,34,74,2,"#ffffff"],[634,34,26,2,"#ffffff"],[66,36,78,2,"#ffffff"],[230,36,26,2,"#ffffff"],[288,36,130,2,"#ffffff"],[464,36,22,2,"#ffffff"],[522,36,74,2,"#ffffff"],[634,36,26,2,"#ffffff"],[66,38,78,2,"#ffffff"],[230,38,26,2,"#ffffff"],[286,38,134,2,"#ffffff"],[462,38,24,2,"#ffffff"],[522,38,74,2,"#ffffff"],[632,38,26,2,"#ffffff"],[66,40,76,2,"#ffffff"],[228,40,26,2,"#ffffff"],[284,40,68,2,"#ffffff"],[354,40,66,2,"#ffffff"],[462,40,24,2,"#ffffff"],[520,40,76,2,"#ffffff"],[632,40,26,2,"#ffffff"],[66,42,76,2,"#ffffff"],[228,42,26,2,"#ffffff"],[282,42,68,2,"#ffffff"],[354,42,66,2,"#ffffff"],[462,42,22,2,"#ffffff"],[520,42,74,2,"#ffffff"],[630,42,26,2,"#ffffff"],[64,44,76,2,"#ffffff"],[226,44,26,2,"#ffffff"],[280,44,68,2,"#ffffff"],[354,44,68,2,"#ffffff"],[460,44,24,2,"#ffffff"],[520,44,74,2,"#ffffff"],[630,44,26,2,"#ffffff"],[64,46,76,2,"#ffffff"],[226,46,26,2,"#ffffff"],[278,46,68,2,"#ffffff"],[356,46,66,2,"#ffffff"],[518,46,74,2,"#ffffff"],[64,48,76,2,"#ffffff"],[276,48,68,2,"#ffffff"],[356,48,66,2,"#ffffff"],[518,48,74,2,"#ffffff"],[62,50,76,2,"#ffffff"],[178,50,16,2,"#ffffff"],[274,50,68,2,"#ffffff"],[356,50,68,2,"#ffffff"],[518,50,74,2,"#ffffff"],[62,52,76,2,"#ffffff"],[176,52,16,2,"#ffffff"],[272,52,70,2,"#ffffff"],[358,52,66,2,"#ffffff"],[516,52,74,2,"#ffffff"],[60,54,76,2,"#ffffff"],[174,54,18,2,"#ffffff"],[270,54,70,2,"#ffffff"],[358,54,66,2,"#ffffff"],[516,54,74,2,"#ffffff"],[60,56,76,2,"#ffffff"],[172,56,20,2,"#ffffff"],[270,56,68,2,"#ffffff"],[358,56,68,2,"#ffffff"],[514,56,74,2,"#ffffff"],[58,58,80,2,"#ffffff"],[168,58,22,2,"#ffffff"],[268,58,68,2,"#ffffff"],[358,58,68,2,"#ffffff"],[514,58,74,2,"#ffffff"],[58,60,132,2,"#ffffff"],[266,60,68,2,"#ffffff"],[360,60,66,2,"#ffffff"],[514,60,74,2,"#ffffff"],[58,62,130,2,"#ffffff"],[264,62,68,2,"#ffffff"],[360,62,68,2,"#ffffff"],[512,62,74,2,"#ffffff"],[56,64,132,2,"#ffffff"],[262,64,68,2,"#ffffff"],[360,64,68,2,"#ffffff"],[512,64,74,2,"#ffffff"],[56,66,132,2,"#ffffff"],[260,66,70,2,"#ffffff"],[360,66,68,2,"#ffffff"],[510,66,74,2,"#ffffff"],[54,68,132,2,"#ffffff"],[258,68,172,2,"#ffffff"],[510,68,74,2,"#ffffff"],[54,70,132,2,"#ffffff"],[256,70,174,2,"#ffffff"],[510,70,74,2,"#ffffff"],[52,72,132,2,"#ffffff"],[254,72,176,2,"#ffffff"],[508,72,74,2,"#ffffff"],[52,74,132,2,"#ffffff"],[254,74,178,2,"#ffffff"],[508,74,74,2,"#ffffff"],[50,76,132,2,"#ffffff"],[252,76,180,2,"#ffffff"],[506,76,74,2,"#ffffff"],[50,78,132,2,"#ffffff"],[250,78,182,2,"#ffffff"],[506,78,74,2,"#ffffff"],[50,80,76,2,"#ffffff"],[150,80,32,2,"#ffffff"],[248,80,186,2,"#ffffff"],[506,80,74,2,"#ffffff"],[48,82,78,2,"#ffffff"],[152,82,28,2,"#ffffff"],[246,82,188,2,"#ffffff"],[504,82,74,2,"#ffffff"],[48,84,76,2,"#ffffff"],[152,84,28,2,"#ffffff"],[244,84,68,2,"#ffffff"],[368,84,66,2,"#ffffff"],[504,84,74,2,"#ffffff"],[46,86,78,2,"#ffffff"],[154,86,24,2,"#ffffff"],[242,86,70,2,"#ffffff"],[368,86,68,2,"#ffffff"],[504,86,74,2,"#ffffff"],[46,88,78,2,"#ffffff"],[154,88,24,2,"#ffffff"],[240,88,70,2,"#ffffff"],[368,88,68,2,"#ffffff"],[502,88,74,2,"#ffffff"],[46,90,76,2,"#ffffff"],[152,90,26,2,"#ffffff"],[238,90,70,2,"#ffffff"],[370,90,66,2,"#ffffff"],[502,90,74,2,"#ffffff"],[44,92,78,2,"#ffffff"],[152,92,24,2,"#ffffff"],[238,92,68,2,"#ffffff"],[370,92,68,2,"#ffffff"],[500,92,74,2,"#ffffff"],[44,94,76,2,"#ffffff"],[152,94,18,2,"#ffffff"],[236,94,68,2,"#ffffff"],[370,94,68,2,"#ffffff"],[500,94,74,2,"#ffffff"],[42,96,78,2,"#ffffff"],[234,96,68,2,"#ffffff"],[372,96,66,2,"#ffffff"],[500,96,74,2,"#ffffff"],[42,98,78,2,"#ffffff"],[232,98,68,2,"#ffffff"],[372,98,68,2,"#ffffff"],[498,98,74,2,"#ffffff"],[40,100,78,2,"#ffffff"],[230,100,68,2,"#ffffff"],[372,100,68,2,"#ffffff"],[498,100,74,2,"#ffffff"],[40,102,78,2,"#ffffff"],[228,102,70,2,"#ffffff"],[372,102,68,2,"#ffffff"],[498,102,76,2,"#ffffff"],[38,104,80,2,"#ffffff"],[226,104,70,2,"#ffffff"],[374,104,68,2,"#ffffff"],[494,104,80,2,"#ffffff"],[20,106,120,2,"#ffffff"],[200,106,122,2,"#ffffff"],[342,106,120,2,"#ffffff"],[476,106,118,2,"#ffffff"],[20,108,118,2,"#ffffff"],[200,108,120,2,"#ffffff"],[340,108,120,2,"#ffffff"],[474,108,118,2,"#ffffff"],[18,110,120,2,"#ffffff"],[198,110,122,2,"#ffffff"],[340,110,120,2,"#ffffff"],[474,110,118,2,"#ffffff"],[16,112,120,2,"#ffffff"],[198,112,120,2,"#ffffff"],[338,112,120,2,"#ffffff"],[472,112,118,2,"#ffffff"],[16,114,120,2,"#ffffff"],[196,114,120,2,"#ffffff"],[338,114,120,2,"#ffffff"],[472,114,118,2,"#ffffff"],[14,116,120,2,"#ffffff"],[196,116,120,2,"#ffffff"],[336,116,120,2,"#ffffff"],[470,116,120,2,"#ffffff"],[14,118,120,2,"#ffffff"],[194,118,120,2,"#ffffff"],[336,118,120,2,"#ffffff"],[470,118,118,2,"#ffffff"],[12,120,120,2,"#ffffff"],[194,120,120,2,"#ffffff"],[334,120,120,2,"#ffffff"],[468,120,120,2,"#ffffff"],[10,122,120,2,"#ffffff"],[192,122,120,2,"#ffffff"],[334,122,120,2,"#ffffff"],[468,122,118,2,"#ffffff"],[10,124,120,2,"#ffffff"],[192,124,120,2,"#ffffff"],[332,124,120,2,"#ffffff"],[468,124,118,2,"#ffffff"],[8,126,120,2,"#ffffff"],[190,126,120,2,"#ffffff"],[332,126,120,2,"#ffffff"],[466,126,118,2,"#ffffff"],[8,128,120,2,"#ffffff"],[190,128,120,2,"#ffffff"],[330,128,120,2,"#ffffff"],[466,128,118,2,"#ffffff"]],"w":680},"mandarin":{"h":99,"runs":[[84,4,16,2,"#ffb400"],[80,6,24,2,"#ffb400"],[76,8,32,2,"#ffb400"],[74,10,34,2,"#ffb400"],[74,12,36,2,"#ffb400"],[72,14,40,2,"#ffb400"],[70,16,42,2,"#ffb400"],[42,18,8,2,"#ffb400"],[70,18,42,2,"#ffb400"],[22,20,10,2,"#ffb400"],[44,20,12,2,"#ffb400"],[70,20,44,2,"#ffb400"],[16,22,20,2,"#ffb400"],[46,22,12,2,"#ffb400"],[70,22,44,2,"#ffb400"],[14,24,26,2,"#ffb400"],[48,24,14,2,"#ffb400"],[68,24,46,2,"#ffb400"],[12,26,30,2,"#ffb400"],[50,26,14,2,"#ffb400"],[68,26,46,2,"#ffb400"],[10,28,34,2,"#ffb400"],[50,28,16,2,"#ffb400"],[68,28,6,2,"#ffb400"],[88,28,28,2,"#ffb400"],[8,30,36,2,"#ffb400"],[52,30,14,2,"#ffb400"],[68,30,4,2,"#ffb400"],[90,30,26,2,"#ffb400"],[6,32,40,2,"#ffb400"],[52,32,18,2,"#ffb400"],[92,32,24,2,"#ffb400"],[6,34,42,2,"#ffb400"],[54,34,16,2,"#ffb400"],[94,34,22,2,"#ffb400"],[4,36,44,2,"#ffb400"],[54,36,16,2,"#ffb400"],[96,36,20,2,"#ffb400"],[4,38,46,2,"#ffb400"],[54,38,16,2,"#ffb400"],[96,38,22,2,"#ffb400"],[4,40,36,2,"#ffb400"],[42,40,8,2,"#ffb400"],[54,40,16,2,"#ffb400"],[98,40,20,2,"#ffb400"],[4,42,30,2,"#ffb400"],[48,42,22,2,"#ffb400"],[98,42,20,2,"#ffb400"],[4,44,28,2,"#ffb400"],[50,44,22,2,"#ffb400"],[100,44,18,2,"#ffb400"],[4,46,26,2,"#ffb400"],[52,46,20,2,"#ffb400"],[100,46,20,2,"#ffb400"],[4,48,26,2,"#ffb400"],[52,48,22,2,"#ffb400"],[102,48,18,2,"#ffb400"],[4,50,24,2,"#ffb400"],[52,50,22,2,"#ffb400"],[102,50,18,2,"#ffb400"],[4,52,24,2,"#ffb400"],[52,52,24,2,"#ffb400"],[104,52,18,2,"#ffb400"],[6,54,22,2,"#ffb400"],[54,54,24,2,"#ffb400"],[104,54,18,2,"#ffb400"],[6,56,24,2,"#ffb400"],[54,56,24,2,"#ffb400"],[106,56,18,2,"#ffb400"],[8,58,22,2,"#ffb400"],[56,58,24,2,"#ffb400"],[108,58,16,2,"#ffb400"],[8,60,22,2,"#ffb400"],[56,60,26,2,"#ffb400"],[108,60,18,2,"#ffb400"],[10,62,22,2,"#ffb400"],[58,62,26,2,"#ffb400"],[110,62,16,2,"#ffb400"],[12,64,20,2,"#ffb400"],[58,64,28,2,"#ffb400"],[112,64,16,2,"#ffb400"],[12,66,22,2,"#ffb400"],[60,66,28,2,"#ffb400"],[114,66,16,2,"#ffb400"],[14,68,20,2,"#ffb400"],[62,68,28,2,"#ffb400"],[116,68,14,2,"#ffb400"],[16,70,20,2,"#ffb400"],[62,70,32,2,"#ffb400"],[118,70,14,2,"#ffb400"],[18,72,20,2,"#ffb400"],[64,72,32,2,"#ffb400"],[122,72,12,2,"#ffb400"],[20,74,20,2,"#ffb400"],[66,74,34,2,"#ffb400"],[126,74,10,2,"#ffb400"],[22,76,20,2,"#ffb400"],[68,76,34,2,"#ffb400"],[24,78,20,2,"#ffb400"],[70,78,36,2,"#ffb400"],[26,80,20,2,"#ffb400"],[72,80,38,2,"#ffb400"],[28,82,20,2,"#ffb400"],[74,82,36,2,"#ffb400"],[32,84,18,2,"#ffb400"],[76,84,28,2,"#ffb400"],[34,86,20,2,"#ffb400"],[80,86,18,2,"#ffb400"],[36,88,20,2,"#ffb400"],[84,88,8,2,"#ffb400"],[40,90,20,2,"#ffb400"],[44,92,20,2,"#ffb400"],[48,94,20,2,"#ffb400"],[56,96,10,2,"#ffb400"]],"w":138}};
  const art=artwork[livery]||artwork.mandarin;
  const modelKey={b738:'B737-800',a321:'A321-200',atr:'ATR 72-600',md82:'MD-82'}[acType];
  const layout=flights.find(f=>f.model===modelKey&&f.livery===livery)?.tailArtwork;
  const edgeAt=v=>{const rows=layout?.edges||[{v:0,le:0,te:1},{v:1,le:.7,te:1}];let i=rows.findIndex(r=>r.v>=v);if(i<1)i=1;const a=rows[i-1],b=rows[i],t=(v-a.v)/(b.v-a.v||1);return {le:a.le+(b.le-a.le)*t,te:a.te+(b.te-a.te)*t};};
  g.fillStyle=livery==='fat'?'#ed0016':livery==='eva'||livery==='uni'?'#009342':'#004ba5';g.fillRect(0,512,2048,512);
  if(livery==='uni'){
   // A narrow orange stripe follows the actual trailing edge, including rudder.
   g.fillStyle='#ed6500';g.beginPath();for(let i=0;i<=64;i++){const v=i/64,e=edgeAt(v);const x=e.te*2048-20,y=1024-v*512;i?g.lineTo(x,y):g.moveTo(x,y);}for(let i=64;i>=0;i--){const v=i/64;g.lineTo(edgeAt(v).te*2048+2,1024-v*512);}g.closePath();g.fill();
  }
  if(livery==='fat'){g.fillStyle='#ffffff';g.fillRect(0,925,2048,99);g.fillRect(0,903,2048,13);g.fillRect(0,867,2048,24);}
  const v=livery==='fat'?.40:.53,e=edgeAt(v);
  const cx=(e.le+(e.te-e.le)*(livery==='eva'?.37:.53))*2048,cy=1024-v*512;
  const h=512*(livery==='eva'?.66:livery==='uni'?.48:livery==='fat'?.15:.31);
  const w=h*(art.w/art.h)*4*(layout?layout.spanY/layout.spanX:1);
  g.save();g.translate(cx+(tailSide==='right'?w/2:-w/2),cy-h/2);g.scale((tailSide==='right'?-w:w)/art.w,h/art.h);
  for(const [x,y,width,height,color] of art.runs){g.fillStyle=color;g.fillRect(x,y,width,height+.2);}
  g.restore();
  g.restore();
  const tex = new THREE.CanvasTexture(cv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.36, metalness: 0.16, side: THREE.DoubleSide });
  liveryMats.set(texKey, mat);
  return mat;
 }

 function buildGeometry(polys, smooth, matId = 0) {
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
  for (const { vertices: v, color, layer, uvs: pUv } of polys) {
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
  return geo;
 }

 const meshCache = new WeakMap();
 function buildB738GlbGroup() {
  if (typeof B738_GLB_B64 === 'undefined') return null;
  const binStr = atob(B738_GLB_B64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
  const dv = new DataView(bytes.buffer);
  const jsonLen = dv.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLen)));
  const binOff = 20 + jsonLen + 8;
  const bv = i => {
   const v = gltf.bufferViews[i];
   return bytes.subarray(binOff + (v.byteOffset || 0), binOff + (v.byteOffset || 0) + v.byteLength);
  };
  const acc = i => {
   const a = gltf.accessors[i], sub = bv(a.bufferView), off = a.byteOffset || 0;
   const nComp = a.type === 'VEC3' ? 3 : a.type === 'VEC2' ? 2 : 1;
   const bpe = a.componentType === 5123 ? 2 : 4;
   const copy = sub.slice(off, off + a.count * nComp * bpe).buffer;
   if (a.componentType === 5123) return new Uint16Array(copy);
   if (a.componentType === 5125) return new Uint32Array(copy);
   return new Float32Array(copy);
  };
  const textures = (gltf.images || []).map(im => {
   const imgBytes = bv(im.bufferView);
   const texUrl = URL.createObjectURL(new Blob([imgBytes], { type: im.mimeType || 'image/png' }));
   const tex = new THREE.Texture();
   const img = new Image();
   img.onload = () => { tex.image = img; tex.needsUpdate = true; URL.revokeObjectURL(texUrl); };
   img.src = texUrl;
   tex.flipY = false;
   tex.wrapS = THREE.RepeatWrapping;
   tex.wrapT = THREE.RepeatWrapping;
   tex.encoding = THREE.sRGBEncoding;
   tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);
   return tex;
  });
  const mats = (gltf.materials || []).map(m => {
   const pbr = m.pbrMetallicRoughness || {};
   const cf = pbr.baseColorFactor || [1, 1, 1, 1];
   const texIdx = pbr.baseColorTexture ? gltf.textures[pbr.baseColorTexture.index]?.source : -1;
   const opts = {
    color: new THREE.Color(cf[0], cf[1], cf[2]),
    roughness: pbr.roughnessFactor !== undefined ? Math.max(0.25, pbr.roughnessFactor) : 0.45,
    metalness: pbr.metallicFactor !== undefined ? pbr.metallicFactor : 0.1,
    side: THREE.DoubleSide
   };
   if (texIdx >= 0 && textures[texIdx]) opts.map = textures[texIdx];
   if (m.alphaMode === 'BLEND' || cf[3] < 0.99) { opts.transparent = true; opts.opacity = cf[3]; }
   return new THREE.MeshStandardMaterial(opts);
  });
  const root = new THREE.Group();
  const inner = new THREE.Group();
  const s = 5.48 / 38.916;
  inner.scale.set(s, s, s);
  inner.rotation.order = 'YXZ';
  inner.rotation.set(-Math.PI / 2, -Math.PI / 2, 0);
  inner.position.set(0.525 * s, 1.622 * s, 0);
  const gearObjs = [];
  for (let mIdx = 0; mIdx < (gltf.meshes || []).length; mIdx++) {
   const meshDef = gltf.meshes[mIdx];
   for (const prim of meshDef.primitives || []) {
    if (prim.mode !== undefined && prim.mode !== 4) continue;
    const posArr = acc(prim.attributes.POSITION);
    const nrmArr = prim.attributes.NORMAL !== undefined ? acc(prim.attributes.NORMAL) : null;
    const uvArr = prim.attributes.TEXCOORD_0 !== undefined ? acc(prim.attributes.TEXCOORD_0) : null;
    const idxArr = prim.indices !== undefined ? acc(prim.indices) : null;
    const mat = mats[prim.material] || mats[0];
    if ((mIdx === 8 || mIdx === 9) && idxArr) {
     const vCnt = posArr.length / 3;
     const par = new Int32Array(vCnt);
     for (let v = 0; v < vCnt; v++) par[v] = v;
     const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
     const uni = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) par[rb] = ra; };
     for (let t = 0; t < idxArr.length; t += 3) { uni(idxArr[t], idxArr[t + 1]); uni(idxArr[t], idxArr[t + 2]); }
     const compBounds = new Map();
     for (let v = 0; v < vCnt; v++) {
      const r = find(v), z = posArr[v * 3 + 2];
      let b = compBounds.get(r);
      if (!b) { b = [z, z]; compBounds.set(r, b); }
      else { if (z < b[0]) b[0] = z; if (z > b[1]) b[1] = z; }
     }
     const bodyIdx = [], gearIdx = [];
     for (let t = 0; t < idxArr.length; t += 3) {
      const b = compBounds.get(find(idxArr[t]));
      const isGear = b && b[0] < -0.58 && b[1] < 1.2;
      (isGear ? gearIdx : bodyIdx).push(idxArr[t], idxArr[t + 1], idxArr[t + 2]);
     }
     for (const [subIdx, isG] of [[bodyIdx, false], [gearIdx, true]]) {
      if (!subIdx.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      if (nrmArr) geo.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
      else geo.computeVertexNormals();
      if (uvArr) geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
      geo.setIndex(subIdx);
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true; m.receiveShadow = true;
      inner.add(m);
      if (isG) gearObjs.push(m);
     }
    } else {
     const geo = new THREE.BufferGeometry();
     geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
     if (nrmArr) geo.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
     else geo.computeVertexNormals();
     if (uvArr) geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
     if (idxArr) geo.setIndex(new THREE.BufferAttribute(idxArr, 1));
     const m = new THREE.Mesh(geo, mat);
     m.castShadow = true; m.receiveShadow = true;
     inner.add(m);
    }
   }
  }
  root.add(inner);
  root.userData.glbGears = gearObjs;
  return root;
 }
 function getMeshGroup(mesh, gears, rotors, surfaces) {
  if (meshCache.has(mesh)) return meshCache.get(mesh);
  const group = new THREE.Group();
  const buckets = new Map();
  for (const poly of mesh) {
   const m = poly.material || 0;
   const key = m + '|' + (poly.texKey || '') + '|' + (poly.smooth ? 1 : 0);
   if (!buckets.has(key)) buckets.set(key, { m, texKey: poly.texKey || '', smooth: !!poly.smooth, polys: [] });
   buckets.get(key).polys.push(poly);
  }
  for (const { m, texKey, smooth, polys } of buckets.values()) {
   const isTerrain = m > 6.5;
   const geo = buildGeometry(polys, isTerrain || smooth, m);
   const mat = texKey ? getAircraftLiveryMat(texKey) : (materials[m] || materials[0]);
   const obj = new THREE.Mesh(geo, mat);
   obj.userData.origMat = mat;
   const isFlatGround = polys.every(p => p.vertices.every(v => v[1] < 0.35));
   obj.castShadow = !isFlatGround && m !== 4 && m !== 5 && m !== 6 && m !== 7;
   obj.receiveShadow = m !== 6;
   group.add(obj);
  }
  if (gears && gears.length) {
   const metal = new THREE.MeshStandardMaterial({color:0xaebdc1,metalness:.6,roughness:.3});
   group.userData.gears = gears.map(g => {
    const pivotGrp=new THREE.Group();pivotGrp.position.set(...g.pivot);
    const wheelParts=landingWheelPolygons(g),wheelPolys=new Set(wheelParts.flatMap(w=>w.polys));
    const shifted=g.mesh.filter(p=>!wheelPolys.has(p)).map(p=>({...p,vertices:p.vertices.map(v=>v.map((x,k)=>x-g.pivot[k]))}));
    const rubber=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93,metalness:0,side:THREE.DoubleSide});
    const buckets=[{polys:shifted.filter(p=>p.gearPart==='tire'),mat:rubber},{polys:shifted.filter(p=>p.gearPart!=='tire'&&p.material===2),mat:materials[2]},{polys:shifted.filter(p=>p.gearPart!=='tire'&&p.material!==2),mat:materials[3]}];
    for(const {polys,mat} of buckets)if(polys.length){const obj=new THREE.Mesh(buildGeometry(polys,true),mat);obj.userData.origMat=mat;obj.castShadow=true;obj.receiveShadow=true;pivotGrp.add(obj);}group.add(pivotGrp);
    const braces=(g.braces||[]).map(b=>({definition:b,rods:[0,1].map(()=>{const rod=new THREE.Mesh(new THREE.CylinderGeometry(b.radius,b.radius,1,12),metal);rod.userData.origMat=metal;rod.castShadow=true;group.add(rod);return rod;})}));
    const doors=(g.doors||[]).map(d=>{
     const pg=new THREE.Group();pg.position.set(...d.pivot);const buckets=new Map();
     for(const p of d.mesh){const key=p.texKey||'';if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push({...p,vertices:p.vertices.map(v=>v.map((x,k)=>x-d.pivot[k]))});}
     for(const [key,polys] of buckets){const mat=key?getAircraftLiveryMat(key):materials[3],obj=new THREE.Mesh(buildGeometry(polys,false),mat);obj.userData.origMat=mat;obj.castShadow=true;obj.receiveShadow=true;pg.add(obj);}group.add(pg);return {group:pg,definition:d};
    });
    const wheels=wheelParts.map(w=>{
     const steer=new THREE.Group(),spin=new THREE.Group();steer.position.set(...w.centre.map((x,k)=>x-g.pivot[k]));steer.add(spin);pivotGrp.add(steer);
     const local=w.polys.map(p=>({...p,vertices:p.vertices.map(v=>v.map((x,k)=>x-w.centre[k]))}));
     for(const [polys,mat] of [[local.filter(p=>p.gearPart==='tire'||p.sourcePart&&p.color==='#242d31'),rubber],[local.filter(p=>!(p.gearPart==='tire'||p.sourcePart&&p.color==='#242d31')),materials[2]]])if(polys.length){const obj=new THREE.Mesh(buildGeometry(polys,true),mat);obj.userData.origMat=mat;obj.castShadow=true;obj.receiveShadow=true;spin.add(obj);}
     const shadow=new THREE.Mesh(new THREE.CircleGeometry(w.wheel.radius,24),new THREE.MeshBasicMaterial({color:0x101819,transparent:true,opacity:.24,depthWrite:false,side:THREE.DoubleSide}));shadow.rotation.x=-Math.PI/2;shadow.scale.set(1,.72,1);shadow.position.set(w.centre[0],.004,w.centre[2]);group.add(shadow);
     return {...w,steer,spin,shadow};
    });
    let fixedAssembly=null;if(g.fixedMesh?.length){fixedAssembly=new THREE.Mesh(buildGeometry(g.fixedMesh,true),materials[2]);fixedAssembly.userData.origMat=materials[2];fixedAssembly.castShadow=true;group.add(fixedAssembly);}
    let closedSkin=null;
    if(g.closedSkin?.length){closedSkin=new THREE.Group();const map=new Map();for(const p of g.closedSkin){const key=p.texKey||'';if(!map.has(key))map.set(key,[]);map.get(key).push(p);}for(const [key,polys] of map){const mat=key?getAircraftLiveryMat(key):materials[3],obj=new THREE.Mesh(buildGeometry(polys,true),mat);obj.userData.origMat=mat;obj.castShadow=true;obj.receiveShadow=true;closedSkin.add(obj);}closedSkin.visible=false;group.add(closedSkin);}
    return {group:pivotGrp,definition:g,axis:g.axis,dir:g.dir,braces,doors,wheels,closedSkin,fixedAssembly};
   });
  }
  if (rotors && rotors.length) {
   group.userData.rotors = rotors.map(r => {
    const pivotGrp = new THREE.Group();
    pivotGrp.position.set(r.pivot[0], r.pivot[1], r.pivot[2]);
    const shifted = r.mesh.map(poly => ({
     ...poly,
     vertices: poly.vertices.map(v => [v[0] - r.pivot[0], v[1] - r.pivot[1], v[2] - r.pivot[2]])
    }));
    const geo = buildGeometry(shifted, false);
    const obj = new THREE.Mesh(geo, materials[0]);
    obj.userData.origMat = materials[0];
    obj.castShadow = true;
    obj.receiveShadow = true;
    pivotGrp.add(obj);
    let blurMat = null, tipBlurMat = null;
    if (r.blurRadius) {
     const discGeo = new THREE.RingGeometry(0.048, r.blurRadius * 0.90, 32);
     discGeo.rotateY(Math.PI / 2);
     blurMat = new THREE.MeshBasicMaterial({ color: 0xc8d0cc, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
     const disc = new THREE.Mesh(discGeo, blurMat);
     disc.position.x = r.blurOffset || 0;
     pivotGrp.add(disc);
     const tipGeo = new THREE.RingGeometry(r.blurRadius * 0.90, r.blurRadius, 32);
     tipGeo.rotateY(Math.PI / 2);
     tipBlurMat = new THREE.MeshBasicMaterial({ color: 0xeadcb8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
     const tipDisc = new THREE.Mesh(tipGeo, tipBlurMat);
     tipDisc.position.x = r.blurOffset || 0;
     pivotGrp.add(tipDisc);
    }
    group.add(pivotGrp);
    return { group: pivotGrp, dir: r.dir || 1, blurMat, tipBlurMat };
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
    // A rudder can carry distinct port/starboard lettering in one moving group.
    const byTexture=new Map();
    for(const poly of shifted){const key=poly.texKey||'';if(!byTexture.has(key))byTexture.set(key,[]);byTexture.get(key).push(poly);}
    for(const [key,polys] of byTexture){
     const geo=buildGeometry(polys,false),sMat=key?getAircraftLiveryMat(key):materials[3];
     const obj=new THREE.Mesh(geo,sMat);obj.userData.origMat=sMat;
     obj.castShadow=true;obj.receiveShadow=true;pivotGrp.add(obj);
    }
    group.add(pivotGrp);
    return { group: pivotGrp, type: s.type, side: s.side || 0, axis: s.axis || 'z', hingeAxis: s.hingeAxis ? new THREE.Vector3(...s.hingeAxis) : null };
   });
  }
  meshCache.set(mesh, group);
  return group;
 }

 const threeCam = new THREE.Camera();
 threeCam.matrixAutoUpdate = false;
 threeCam.matrixWorldAutoUpdate = false;
 const rotM = new THREE.Matrix4();
 const tmpM = new THREE.Matrix4();
 const activeGroups = new Set();
 let lastDrawTime = null;

 return function draw(items, cam, w, h, scale, dpr, time = 0, weather = 'morning', paused = false) {
  const realNow = performance.now() * 0.001;
  const dt = paused || lastDrawTime === null ? 0 : Math.max(0, Math.min(0.06, realNow - lastDrawTime));
  lastDrawTime = realNow;
  if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr);
  const cw = Math.round(w), ch = Math.round(h);
  if (surface.width !== Math.round(cw * dpr) || surface.height !== Math.round(ch * dpr)) {
   renderer.setSize(cw, ch, false);
  }
  uniforms.time.value = time;

  // Match airport-3d.js view & projection matrix exactly.
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const camY = cam.y || 0;
  const viewM = threeCam.matrixWorldInverse;
  viewM.set(
   cy, 0, -sy, -(cam.x * cy - cam.z * sy),
   -sy * sp, cp, -cy * sp, -(-cam.x * sy * sp + camY * cp - cam.z * cy * sp),
   -sy * cp, -sp, -cy * cp, -(-cam.x * sy * cp - camY * sp - cam.z * cy * cp),
   0, 0, 0, 1
  );
  threeCam.matrixWorld.copy(viewM).invert();

  const k = cam.perspective ? scale / (h * 1.02) : 0;
  const vx = 2 * scale / w, vy = 2 * scale / h;
  const projM = threeCam.projectionMatrix;
  if (k > 0) {
   const nearD = Math.max(2.0, Math.min(12.0, 0.05 / k)), farD = camY > 40 ? 22000 : 17000;
   const A = (farD + nearD) / (farD - nearD), B = (-2 * nearD * farD) / (farD - nearD);
   projM.set(
    vx, 0, 0, 0,
    0, vy, -0.04 * k, -0.04,
    0, 0, A * k, A + B * k,
    0, 0, k, 1
   );
  } else {
   projM.set(
    vx, 0, 0, 0,
    0, vy, 0, -0.04,
    0, 0, 1 / 9500, 0,
    0, 0, 0, 1
   );
  }
  threeCam.projectionMatrixInverse.copy(projM).invert();

  // Stabilized directional shadow frustum (quantized reach + texel snapping).
  let reach = 256, sx = 0, sz = 0;
  if (cam.tracking && cam.viewMode !== 2) {
   const rawReach = Math.max(96, w / scale, h / (scale * Math.sin(Math.max(0.2, cam.pitch))));
   reach = Math.min(512, Math.pow(2, Math.ceil(Math.log2(rawReach))));
   const texel = (2 * reach) / shadowSize;
   sx = Math.round((cam.x - camY * 1.14) / texel) * texel;
   sz = Math.round((cam.z + camY * 0.58) / texel) * texel;
  }
  sunLight.target.position.set(sx, 0, sz);
  sunLight.position.set(sx - 820, 720, sz + 420);
  sunLight.target.updateMatrixWorld();
  const sCam = sunLight.shadow.camera;
  sCam.left = -reach; sCam.right = reach;
  sCam.top = reach; sCam.bottom = -reach;
  sCam.updateProjectionMatrix();

  const wxCfg = {
   morning: { fogD: 0.00014, fogC: 0xb8d0de, sunC: 0xfff7ed, sunI: 1.15, hemiI: 0.55, zen: [0.16, 0.38, 0.64], hor: [0.66, 0.78, 0.85], sCol: [0.65, 0.55, 0.38], sDir: [-0.82, 0.48, 0.42], exp: 0.95 },
   fog: { fogD: 0.0075, fogC: 0xcbd6da, sunC: 0xe2eaee, sunI: 0.55, hemiI: 0.75, zen: [0.66, 0.72, 0.75], hor: [0.80, 0.84, 0.86], sCol: [0.18, 0.19, 0.18], sDir: [-0.6, 0.6, 0.4], exp: 0.92 },
   crosswind: { fogD: 0.00022, fogC: 0x9fb8c7, sunC: 0xf4f8fc, sunI: 1.05, hemiI: 0.58, zen: [0.14, 0.32, 0.52], hor: [0.58, 0.69, 0.77], sCol: [0.5, 0.48, 0.4], sDir: [-0.75, 0.52, 0.38], exp: 0.95 },
   dusk: { fogD: 0.00032, fogC: 0xd19a78, sunC: 0xffa45b, sunI: 1.05, hemiI: 0.44, zen: [0.16, 0.18, 0.36], hor: [0.85, 0.52, 0.36], sCol: [0.95, 0.48, 0.2], sDir: [0.85, 0.16, 0.45], exp: 0.95 },
   night: { fogD: 0.0002, fogC: 0x09111a, sunC: 0x6b84a8, sunI: 0.22, hemiI: 0.16, zen: [0.02, 0.04, 0.09], hor: [0.06, 0.10, 0.17], sCol: [0.12, 0.16, 0.24], sDir: [-0.5, 0.4, 0.3], exp: 0.80 }
  }[weather] || { fogD: 0.00014, fogC: 0xb8d0de, sunC: 0xfff7ed, sunI: 1.15, hemiI: 0.55, zen: [0.16, 0.38, 0.64], hor: [0.66, 0.78, 0.85], sCol: [0.65, 0.55, 0.38], sDir: [-0.82, 0.48, 0.42], exp: 0.95 };
  renderer.toneMappingExposure = wxCfg.exp;
  scene.fog.color.setHex(wxCfg.fogC);
  scene.fog.density = k > 0 ? wxCfg.fogD : (weather === 'fog' ? 0.0025 : 0);
  sunLight.color.setHex(wxCfg.sunC);
  sunLight.intensity = wxCfg.sunI;
  hemiLight.intensity = wxCfg.hemiI;
  const apronI = weather === 'night' ? 1.8 : 0;
  for (const pl of apronLights) pl.intensity = apronI;
  skyMesh.position.set(cam.x, 0, cam.z);
  farSeaMesh.position.set(cam.x, -1.6, cam.z);
  skyMat.uniforms.zenithCol.value.set(...wxCfg.zen);
  skyMat.uniforms.horizonCol.value.set(...wxCfg.hor);
  skyMat.uniforms.sunCol.value.set(...wxCfg.sCol);
  skyMat.uniforms.sunDir.value.set(...wxCfg.sDir).normalize();

  const nextGroups = new Set();
  for (const item of items) {
   const grp = getMeshGroup(item.mesh, item.gears, item.rotors, item.surfaces);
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

   if (grp.userData.glbGears) {
    const showGear = (item.gear ?? 1) > 0.25;
    for (const gm of grp.userData.glbGears) gm.visible = showGear;
   }
   if (grp.userData.glbGears) {
    const showGear = (item.gear ?? 1) > 0.25;
    for (const gm of grp.userData.glbGears) gm.visible = showGear;
   }
   if (grp.userData.gears) {
    const extension=Math.max(0,Math.min(1,item.gear??1));
    const defs=grp.userData.gears.map(g=>g.definition),wheelbase=Math.abs(defs[0].wheels[0].centre[0]-defs[1].wheels[0].centre[0]);
    grp.userData.wheelMotion=groundWheelMotion(grp.userData.wheelMotion,item,wheelbase);
    const motion=grp.userData.wheelMotion;
    for(const g of grp.userData.gears){
     const pose=landingGearPose(g.definition,extension);
     if(g.closedSkin){const stowed=extension<=.001;g.closedSkin.visible=stowed;g.group.visible=!stowed;if(g.fixedAssembly)g.fixedAssembly.visible=!stowed;for(const d of g.doors)d.group.visible=!stowed;}
     for(const w of g.wheels||[]){
      w.spin.rotation.z=-motion.travel/w.wheel.radius;
      w.steer.rotation.y=g.definition.kind==='nose'?motion.steer:0;
      w.steer.position.y=w.centre[1]-g.definition.pivot[1]-(item.groundContact?w.groundGap:0);
      w.shadow.visible=!!item.groundContact;
     }
     g.group.visible=!(g.closedSkin&&extension<=.001);g.group.position.y=g.definition.pivot[1]+(g.definition.stowLift||0)*pose.travel;g.group.position.z=g.definition.pivot[2]+(g.definition.stowShiftZ||0)*pose.travel;g.group.rotation.set(0,0,0);g.group.rotation[g.axis]=pose.angle;
     for(const brace of g.braces){
      const points=gearBracePoints(g.definition,brace.definition,extension);
      for(let i=0;i<2;i++){
       const a=new THREE.Vector3(...points[i]),b=new THREE.Vector3(...points[i+1]),d=b.clone().sub(a),rod=brace.rods[i];
       rod.position.copy(a).add(b).multiplyScalar(.5);rod.scale.set(1,d.length(),1);rod.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
      }
     }
     for(const door of g.doors)door.group.quaternion.setFromAxisAngle(new THREE.Vector3(...door.definition.axis),door.definition.angle*landingGearDoorOpen(g.definition,door.definition,extension));
    }
   }
   if (grp.userData.rotors) {
    const targetRpm = item.engineRpm || 0;
    if (grp.userData.currentRpm === undefined) grp.userData.currentRpm = targetRpm;
    if (grp.userData.rotorAngle === undefined) grp.userData.rotorAngle = 0;
    const spoolRate = targetRpm > grp.userData.currentRpm ? 2.2 : 1.5;
    grp.userData.currentRpm += (targetRpm - grp.userData.currentRpm) * Math.min(1, dt * spoolRate);
    if (targetRpm === 0 && grp.userData.currentRpm < 0.05) grp.userData.currentRpm = 0;
    grp.userData.rotorAngle = (grp.userData.rotorAngle + dt * grp.userData.currentRpm) % (Math.PI * 2);
    const blurAlpha = Math.max(0, Math.min(1, (grp.userData.currentRpm - 10) / 16));
    for (const r of grp.userData.rotors) {
     r.group.rotation.x = grp.userData.rotorAngle * r.dir;
     if (r.blurMat) r.blurMat.opacity = blurAlpha * 0.24;
     if (r.tipBlurMat) r.tipBlurMat.opacity = blurAlpha * 0.22;
    }
   }
   if (grp.userData.surfaces && item.surfaceAngles) {
    const tgt = item.surfaceAngles;
    if (!grp.userData.surfState) grp.userData.surfState = { ...tgt };
    const st = grp.userData.surfState, k = Math.min(1, dt * 4.5);
    st.flap += (tgt.flap - st.flap) * k;
    st.elevator += (tgt.elevator - st.elevator) * k;
    st.rudder += (tgt.rudder - st.rudder) * k;
    st.aileron += (tgt.aileron - st.aileron) * k;
    for (const s of grp.userData.surfaces) {
     if (s.hingeAxis) {
      const angle = s.type === 'aileron' ? -st.aileron * s.side : st[s.type];
      s.group.quaternion.setFromAxisAngle(s.hingeAxis, angle || 0);
     }
     else if (s.type === 'flap') s.group.rotation.z = st.flap;
     else if (s.type === 'elevator') s.group.rotation.z = st.elevator;
     else if (s.type === 'rudder') s.group.rotation.y = st.rudder;
     else if (s.type === 'aileron') s.group.rotation.z = -st.aileron * s.side;
    }
   }

   grp.traverse(child=>{
    if(child.isMesh&&child.userData.origMat)child.material=cam.clay?clayMat:child.userData.origMat;
   });
  }
  for (const prev of activeGroups) {
   if (!nextGroups.has(prev)) scene.remove(prev);
  }
  activeGroups.clear();
  for (const g of nextGroups) activeGroups.add(g);

  renderer.render(scene, threeCam);
 };
 draw.isReady = () => typeof KINMEN_SAT === 'undefined' || uniforms.hasSat.value > 0.5;
 return draw;
}
