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
  const [livery, acType = 'b738'] = texKey.split('|');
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
  const star8 = (cx, cy, rL, rS, col) => {
   g.fillStyle = col; g.beginPath();
   for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, r = i % 2 === 0 ? rL : rS;
    const x = cx + r * Math.sin(a), y = cy - r * Math.cos(a);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
   }
   g.closePath(); g.fill();
  };
  if (livery === 'eva') {
   g.fillStyle = '#00843d'; g.fillRect(0, 512, 2048, 512);
   // A321 fin LE passes ~195px from (990, 770); R=255 clips the upper-left globe arc per 長榮尾翼.jpg.
   const cx = 990, cy = 770, R = 255;
   g.fillStyle = '#e85a1b'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
   g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, R * 0.91, 0, Math.PI * 2); g.fill();
   g.save(); g.beginPath(); g.arc(cx, cy, R * 0.91, 0, Math.PI * 2); g.clip();
   g.strokeStyle = '#e85a1b'; g.lineWidth = 7;
   for (const rx of [0.34, 0.68]) {
    g.beginPath(); g.ellipse(cx, cy, R * rx, R * 0.95, 0, 0, Math.PI * 2); g.stroke();
   }
   for (const ry of [-0.46, 0, 0.46]) {
    g.beginPath(); g.moveTo(cx - R, cy + R * ry); g.quadraticCurveTo(cx, cy + R * (ry * 1.15), cx + R, cy + R * ry); g.stroke();
   }
   g.restore();
   star8(cx, cy, R * 0.68, R * 0.25, '#00843d');
  } else if (livery === 'uni') {
   g.fillStyle = '#00843d'; g.fillRect(0, 512, 2048, 512);
   // Thin orange trailing-edge stripe directly on green fin (no white line).
   g.fillStyle = '#e85a1b';
   g.beginPath(); g.moveTo(1764, 1024); g.lineTo(1996, 512); g.lineTo(2048, 512); g.lineTo(2048, 1024); g.closePath(); g.fill();
   star8(1520, 745, 145, 52, '#ffffff');
  } else if (livery === 'fat') {
   // Far Eastern Air Transport tail (matches 遠東尾翼.png): white base, 2 red stripes, red upper tail + bold italic FAT.
   g.fillStyle = '#d91e26'; g.fillRect(0, 512, 2048, 512);
   g.fillStyle = '#f5f6f3'; g.fillRect(0, 902, 2048, 122);
   g.fillRect(0, 868, 2048, 16);
   g.fillRect(0, 822, 2048, 28);
   g.save();
   g.fillStyle = '#ffffff';
   g.font = 'italic 900 132px Georgia,"Times New Roman",serif';
   g.textAlign = 'center'; g.textBaseline = 'middle';
   g.fillText('F A T', 1240, 715);
   g.restore();
  } else {
   g.fillStyle = '#00449e'; g.fillRect(0, 512, 2048, 512);
   // Both B738 (mid-chord ~1500) and ATR (mid-chord ~1560) have dorsal fins; center "m" at x=1510, y=755.
   const ox = acType === 'atr' ? 1550 : 1495, oy = 755;
   const grad = g.createLinearGradient(ox - 240, oy - 80, ox + 240, oy + 100);
   grad.addColorStop(0, '#ffd000'); grad.addColorStop(1, '#f29f05');
   g.fillStyle = grad;
   // Left curl/wing.
   g.beginPath();
   g.moveTo(ox - 230, oy + 20);
   g.bezierCurveTo(ox - 270, oy - 55, ox - 150, oy - 75, ox - 95, oy + 5);
   g.bezierCurveTo(ox - 60, oy + 60, ox - 25, oy + 105, ox + 40, oy + 115);
   g.bezierCurveTo(ox - 50, oy + 135, ox - 125, oy + 95, ox - 170, oy + 45);
   g.bezierCurveTo(ox - 190, oy + 22, ox - 210, oy + 40, ox - 230, oy + 20);
   g.fill();
   // Center crest/wing.
   g.beginPath();
   g.moveTo(ox - 105, oy - 25);
   g.bezierCurveTo(ox - 50, oy - 85, ox + 40, oy - 40, ox + 80, oy + 38);
   g.bezierCurveTo(ox + 105, oy + 88, ox + 140, oy + 110, ox + 180, oy + 112);
   g.bezierCurveTo(ox + 90, oy + 132, ox + 40, oy + 88, ox - 5, oy + 22);
   g.bezierCurveTo(ox - 32, oy - 16, ox - 72, oy - 10, ox - 105, oy - 25);
   g.fill();
   // Right arch/wing.
   g.beginPath();
   g.moveTo(ox + 25, oy - 30);
   g.bezierCurveTo(ox + 95, oy - 100, ox + 200, oy - 55, ox + 220, oy + 28);
   g.bezierCurveTo(ox + 228, oy + 68, ox + 255, oy + 86, ox + 295, oy + 90);
   g.bezierCurveTo(ox + 210, oy + 108, ox + 155, oy + 72, ox + 125, oy + 15);
   g.bezierCurveTo(ox + 100, oy - 24, ox + 60, oy - 22, ox + 25, oy - 30);
   g.fill();
  }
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
      acc[0] += nx / len; acc[1] += ny / len; acc[2] += nz / len;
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
   group.userData.gears = gears.map(g => {
    const pivotGrp = new THREE.Group();
    pivotGrp.position.set(g.pivot[0], g.pivot[1], g.pivot[2]);
    const shifted = g.mesh.map(poly => ({
     ...poly,
     vertices: poly.vertices.map(v => [v[0] - g.pivot[0], v[1] - g.pivot[1], v[2] - g.pivot[2]])
    }));
    const geo = buildGeometry(shifted, false);
    const obj = new THREE.Mesh(geo, materials[0]);
    obj.userData.origMat = materials[0];
    obj.castShadow = true;
    obj.receiveShadow = true;
    pivotGrp.add(obj);
    group.add(pivotGrp);
    return { group: pivotGrp, axis: g.axis, dir: g.dir };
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
    const geo = buildGeometry(shifted, false);
    const sTex = s.mesh[0]?.texKey;
    const sMat = sTex ? getAircraftLiveryMat(sTex) : materials[3];
    const obj = new THREE.Mesh(geo, sMat);
    obj.userData.origMat = sMat;
    obj.castShadow = true;
    obj.receiveShadow = true;
    pivotGrp.add(obj);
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
    const t = 1 - Math.max(0, Math.min(1, item.gear ?? 1));
    const s = t * t * (3 - 2 * t);
    const ang = s * Math.PI * 0.52;
    for (const g of grp.userData.gears) {
     g.group.visible = s < 0.99;
     g.group.rotation.set(0, 0, 0);
     if (g.axis === 'z') g.group.rotation.z = ang * g.dir;
     else g.group.rotation.x = ang * g.dir;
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

   for (const child of grp.children) {
    if (child.isMesh && child.userData.origMat) {
     child.material = cam.clay ? clayMat : child.userData.origMat;
    }
   }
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
