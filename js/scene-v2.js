/* Optional Ultra pass for the RCBS tower. All coordinates follow the site survey. */
globalThis.RCBSUltra = (() => {
 const sky = `
 uniform vec3 sunDir, zenithCol, horizonCol, sunCol;
 uniform float drift, cover;
 varying vec3 vDir;
 float hashSky(vec2 p){
   vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
   q+=dot(q,q.yzx+33.33);
   return fract((q.x+q.y)*q.z);
 }
 float noiseSky(vec2 p){
   vec2 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(hashSky(i),hashSky(i+vec2(1,0)),f.x),
              mix(hashSky(i+vec2(0,1)),hashSky(i+1.),f.x),f.y);
 }
 float cloud(vec2 p){
   float a=.51,s=0.;
   for(int i=0;i<6;i++){
     s+=a*noiseSky(p);
     p=mat2(1.64,1.23,-1.23,1.64)*p+13.7;
     a*=.5;
   }
   return s;
 }
 void main(){
   vec3 ray=normalize(vDir);
   float h=max(ray.y,0.);
   float mu=clamp(dot(ray,sunDir),0.,1.);
   vec3 air=mix(horizonCol,zenithCol,1.-exp(-3.3*h));
   air+=sunCol*(.28*pow(mu,7.)+.48*pow(mu,95.)+.7*pow(mu,1900.));
   air+=sunCol*2.8*smoothstep(.999979,.999996,mu);
   if(h>.007){
     vec2 uv=ray.xz*2.35/(h+.055)+vec2(drift,.32*drift);
     float cirrus=cloud(uv*vec2(.65,2.8)+18.);
     air=mix(air,horizonCol*1.14,.21*smoothstep(.46,.75,cirrus)*smoothstep(.03,.3,h));
     float density=cloud(uv);
     float shade=cloud(uv+sunDir.xz*.23);
     float mask=smoothstep(.48,.66,density+cover)*smoothstep(.007,.145,h);
     float rim=clamp(.62+2.8*(density-shade)-.65*shade,0.,1.);
     vec3 base=mix(horizonCol*.76, horizonCol*1.08+sunCol*.44,rim);
     base+=sunCol*pow(mu,14.)*(1.-mask)*.8;
     air=mix(air,base,mask*.94);
   }
   gl_FragColor=vec4(air,1.);
 }`;

 // Append after the shared wear, rubber and paint passes. Filter fine details
 // by their projected pixel footprint to avoid shimmer while panning.
 function surface(mat,pos,kind,env){
   const compile=mat.onBeforeCompile;
   const key=mat.customProgramCacheKey();
   mat.customProgramCacheKey=()=>key+'-ultra1';
   mat.onBeforeCompile=shader=>{
     compile.call(mat,shader);
     const field=kind==='field';
     const asphalt=kind==='asphalt';
     shader.uniforms.canopyAO={value:env.contact};
     shader.uniforms.lightDrift=env.drift;
     shader.uniforms.cloudStrength=env.strength;
     shader.fragmentShader='uniform sampler2D canopyAO; uniform float lightDrift,cloudStrength;\n'+shader.fragmentShader;
     const detail=field ? `
       vec2 canopyUV=(ultraP+vec2(1092.,470.5))/vec2(2048.,768.);
       float turfMask=keepField*(1.-beachMask);
       diffuseColor.rgb*=1.-.54*texture2D(canopyAO,canopyUV).a*(1.-.65*beachMask);
       vec2 turf=mat2(.91,-.41,.41,.91)*ultraP;
       float thatch=.19*groundGrain(turf*vec2(.54,1.13))+.25*groundGrain(turf*vec2(1.89,3.8));
       diffuseColor.rgb*=1.+thatch*turfMask;
       float undulate=(kNoise(turf*.038+patchTone*1.4)-.5)*.08;
       float ultraDry=smoothstep(.40,.80,patchTone+.15*aggregate);
       vec3 turfTint=mix(vec3(.92,.98,.86),vec3(1.16,1.06,.82),ultraDry);
       diffuseColor.rgb*=mix(vec3(1.),turfTint*(.98+undulate+.15*aggregate),turfMask);
     ` : `
       float streak=kNoise(ultraP*vec2(.11,1.9));
       diffuseColor.rgb*=.93+.14*patchTone+.19*aggregate;
       diffuseColor.rgb*=mix(vec3(.96,.99,1.03),vec3(1.045,1.,.95),patchTone);
       ${asphalt ? 'diffuseColor.rgb*=.92+.16*streak;' : ''}
     `;
     shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
       #include <roughnessmap_fragment>
       vec2 ultraP=${pos}.xz/${siteScale.toFixed(6)};
       float patchTone=.68*kNoise(ultraP*.046)+.32*kNoise(ultraP*.32);
       float ultraFade=1.-smoothstep(.025,.18,length(fwidth(ultraP)));
       float aggregate=(kNoise(ultraP*5.6)-.5)*ultraFade;
       vec2 skyPatch=ultraP*.0035+vec2(lightDrift,.32*lightDrift);
       float filteredSun=smoothstep(.42,.79,.7*kNoise(skyPatch)+.3*kNoise(skyPatch*2.3));
       diffuseColor.rgb*=1.-filteredSun*cloudStrength;
       ${detail}
       roughnessFactor=clamp(${field?' .96':asphalt?' .71':' .62'}+.2*patchTone+.13*aggregate,.48,1.);
     `);
     if(kind==='asphalt'||kind==='apron'){
       globalThis.RCBSTerminal?.wear(shader,asphalt);
     }
     if(!field){
       shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
         #include <normal_fragment_maps>
         normal=groundNormal(normal,ultraP*1.38,${asphalt?'.105':'.066'});
         normal=groundNormal(normal,ultraP*5.6,${asphalt?'.23':'.12'});
       `);
     }
   };
 }
 function install(mat,materials,scene,sun,hemi,id){
   if(id!=='lit-scene')return;
   const env=RCBSVegetation.install(scene);
   env.strength={value:0};
   const warm=new THREE.Color(0xffbb84);
   const skyFill=new THREE.Color(0xc7e0ff);
   const bounce=new THREE.Color(0x87775b);
   const originalSky=hemi.color.clone(),originalGround=hemi.groundColor.clone();
   mat.fragmentShader=sky;
   mat.uniforms.drift={value:0};
   mat.uniforms.cover={value:0};
   env.drift=mat.uniforms.drift;
   surface(materials[10],'vGPos','field',env);
   surface(materials[13],'vGPos','apron',env);
   surface(materials[1],'vCPos','slab',env);
   surface(materials[5],'vRPos','asphalt',env);
   return (dt,weather,elevation,direct,camera,scale,height)=>{
     env.quality(RCBSQuality.current,camera,scale,height);
     env.daylight?.(weather==='night'?0:direct);
     const low=1-THREE.MathUtils.smoothstep(elevation,.03,.55);
     const haze=weather==='fog';
     env.wind.value+=dt*(weather==='crosswind'?3.2:1.42);
     env.strength.value=direct*(haze?.025:weather==='crosswind'?.21:.12);
     hemi.color.copy(originalSky).lerp(skyFill,.76*direct);
     hemi.groundColor.copy(originalGround).lerp(bounce,.68*direct);
     if(!haze&&weather!=='night'){
       sun.color.lerp(warm,low*.66*direct);
       sun.intensity*=1+.075*direct;
     }
     mat.uniforms.drift.value+=dt*(weather==='crosswind'?.019:.006);
     mat.uniforms.cover.value=weather==='fog'?.22:weather==='crosswind'?.085:0;
   };
 }
 return {install};
})();

