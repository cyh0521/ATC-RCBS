// RCBS Ultra: map units, aerial perspective and the southern tidal shelf.
globalThis.RCBSCoast=(()=>{
 // Project the georeferenced samples onto the runway axis once. The CPU
 // mesh and GPU use identical piecewise linear interpolation.
 const bearing=63.36*Math.PI/180;
 const samples=RCBS_SHORE_NM.map(([e,n])=>538.3+993*(e*Math.cos(bearing)-n*Math.sin(bearing)));
 // Soften single surf crests without moving either island tie point.
 // User image rotated 26.64 degrees, doubled, with (466,256) at
 // (700,180). Register the threshold bars to existing runway coordinates.
 const scale=(1639-286)/(1280-205);
 const center=x=>544.3-.0062*x;
 const fromPhoto=([u,v])=>{
   const x=286+(u-205)*scale;
   return [x,center(x)+(v-177-(u-205)*13/1075)*scale];
 };
 const waterTrace=[
  [0,441],[40,422],[70,417],[100,404],[150,395],[180,384],[220,373],
  [270,362],[300,363],[350,341],[390,341],[440,340],[480,323],[510,325],
  [560,321],[580,316],[640,314],[700,310],[760,308],[810,306],[870,306],
  [930,303],[980,300],[1030,305],[1090,305],[1140,308],[1190,310],
  [1240,313],[1280,319],[1330,327],[1399,338]
 ].map(fromPhoto);
 // Keep the service compound inside the perimeter and clear the turn pad.
 const fence=[[140,634],...[ [205,251],[350,252],[510,251],[590,233],
   [790,234],[980,236] ].map(fromPhoto),[1310,630],[1490,630],
   [1540,606],[1650,605],[1706,608]];
 function sampleLine(points,x){
   const i=points.findIndex(p=>p[0]>=x);
   if(i<=0)return points[i===0?0:points.length-1][1];
   const [a,b]=points[i-1],[c,d]=points[i];
   return b+(d-b)*(x-a)/(c-a);
 }
 const blend=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
 function sandStart(x,line){
   const edge=sampleLine(fence,x)+3.5;
   const west=blend((x-140)/490);
   const back=Math.max(edge,line-101-14*west);
   return back+(line-42-back)*(1-blend(Math.min(x+240,2060-x)/400));
 }
 const rawProfile=samples.map((v,i)=>{
   const radius=Math.min(i,samples.length-1-i,4);
   let sum=0;
   for(let j=-radius;j<=radius;j++)sum+=samples[i+j]*(radius+1-Math.abs(j));
   const base=sum/((radius+1)**2),x=i*4-600;
   const left=waterTrace[0],right=waterTrace[waterTrace.length-1];
   const observed=sampleLine(waterTrace,x);
   // Continue the offset outside the photograph, tapering to the OSM joins.
   const delta=x<left[0]?left[1]-samples[Math.round((left[0]+600)/4)]:
     x>right[0]?right[1]-samples[Math.round((right[0]+600)/4)]:observed-base;
   return base+delta*blend(Math.min(x+600,2352-x)/480);

 });
 // Round survey corners while keeping both joins fixed. Mesh and texture use the same samples.
 const profile=rawProfile.map((z,i,src)=>{
   const weight=blend(Math.min(i,src.length-1-i)/10);
   let sum=0;
   for(let j=-5;j<=5;j++)sum+=(6-Math.abs(j))*src[Math.max(0,Math.min(src.length-1,i+j))];
   const x=i*4-600;
   return z+weight*(sum/36-z+.82*Math.sin(.14*x)+.34*Math.sin(.32*x+.8));
 });
 function shoreline(x){
   const u=Math.min(profile.length-1,Math.max(0,(x+600)/4));
   const i=Math.min(profile.length-2,Math.floor(u));
   return profile[i]+(profile[i+1]-profile[i])*(u-i);
 }
 function makeProfile(){
   const bytes=new Uint8Array(profile.length*4);
   profile.forEach((v,i)=>{
     const h=Math.round(v*32);
     const back=Math.round(sandStart(i*4-600,v)*32);
     bytes.set([h>>8,h&255,back>>8,back&255],4*i);
   });
   const map=new THREE.DataTexture(bytes,profile.length,1,THREE.RGBAFormat);
   map.minFilter=map.magFilter=THREE.LinearFilter;
   map.needsUpdate=true;
   return map;
 }
 const shoreGLSL=`
   vec4 coastData=texture2D(coastProfile,vec2(((x+600.)*.25+.5)/${profile.length}.,.5));
   float line=dot(coastData.rg,vec2(256.,1.))*(255./32.);
 `;
 // RCBS AD 2.2 airport elevation anchors the existing flight coordinates.
 const airportElevationFeet=56;
 const summit={east:3.075,north:2.175,metres:253};
 function height(metres){
   const coastalHeight=metres*(993*siteScale/1852)-1.29;
   const flightHeight=(metres*3.281-airportElevationFeet)/sceneFeet;
   // Preserve the engineered coastal grade while transitioning inland.
   const inland=blend((metres-17)/45);
   return coastalHeight+(flightHeight-coastalHeight)*inland;
 }
 // Interpolate DEM samples without adding artificial ridges at cell boundaries.
 function cubic(a,b,c,d,t){
   return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
 }
 function row(data,w,j,x,t){
   const i=j*w+x;
   return cubic(data[x?i-1:i],data[i],data[i+1],data[x+2<w?i+2:i+1],t);
 }
 function sample({data,cols:w,rows},x,y,u,v){
   const a=row(data,w,Math.max(0,y-1),x,u),b=row(data,w,y,x,u);
   const c=row(data,w,y+1,x,u),d=row(data,w,Math.min(rows-1,y+2),x,u);
   return Math.max(0,cubic(a,b,c,d,v));
 }

 const common=`
 uniform vec3 coastSun, coastLight, coastHorizon;
 uniform float coastHaze, coastTime, coastWind;
 `;
 const relief=`
   vec2 px=vWorldPos.xz/${siteScale.toFixed(6)}+vec2(836.,470.5);
   vec2 axis=(px-vec2(963.,538.3))/993.;
   vec2 nm=mat2(.89384,.44838,.44838,-.89384)*axis;
   vec2 uvOut=(vec2(nm.x,-nm.y)+vec2(18.0,12.5))/vec2(32.0,19.0);
   vec2 oBorder=min(uvOut,1.-uvOut);
   float outCov=max(0.,hasOuter)*smoothstep(0.,.03,min(oBorder.x,oBorder.y));
   vec3 raw=texture2D(satOuter,clamp(uvOut,.001,.999)).rgb;
   vec2 uvMap=(vec2(nm.x,-nm.y)+vec2(12.2,6.4))/vec2(20.4,9.8);
   vec2 border=min(uvMap,1.-uvMap);
   float mapCov=max(0.,hasSat)*smoothstep(0.,.03,min(border.x,border.y));
   if(mapCov>.001)raw=mix(raw,texture2D(satMap,clamp(uvMap,.001,.999)).rgb,mapCov);
   vec2 uvNear=(vec2(nm.x,-nm.y)+vec2(2.6,2.6))/vec2(5.2,4.8);
   vec2 nBorder=min(uvNear,1.-uvNear);
   float nearCov=max(0.,hasNear)*smoothstep(0.,.06,min(nBorder.x,nBorder.y));
   if(nearCov>.001)raw=mix(raw,texture2D(satNear,clamp(uvNear,.001,.999)).rgb,nearCov);
   float coverage=max(outCov,max(mapCov,nearCov));
   // r128 only decodes built-in color samplers. This satellite sampler is custom.
   vec3 albedo=sRGBToLinear(vec4(raw,1.)).rgb;
   float luma=dot(albedo,vec3(.2126,.7152,.0722));
   vec2 ground=vWorldPos.xz;
   float heightM=vWorldPos.y;
   // Water uses polygon offset, so clip submerged terrain at the regional sea datum.
   if(heightM < -1.55)discard;
   float grade=1.-abs(normalize(vWorldNrm).y);
   float ridge=kNoise(ground*.047);
   float grove=kNoise(ground*.24+ridge*2.);
   float grit=kNoise(ground*1.1);
   float closeUp=1.-smoothstep(.35,1.9,length(fwidth(ground)));
   float canopy=grove*.6+ridge*.4+(grit-.5)*.38*closeUp;
   vec3 woods=mix(vec3(.035,.061,.026),vec3(.142,.182,.085),canopy);
   vec3 soil=mix(vec3(.116,.082,.047),vec3(.26,.184,.092),grove);
   float farm=(1.-smoothstep(.4,5.,heightM))*smoothstep(.45,.72,ridge);
   vec3 cover=mix(woods,soil,farm);
   float rock=smoothstep(.045,.225,grade+.08*(grove-.5));
   cover=mix(cover,vec3(.21,.192,.154)*(.68+.6*grove),rock);
   float hills=smoothstep(1.,10.,heightM);
   vec3 observed=mix(vec3(luma),albedo,1.10);
   observed=clamp(observed,vec3(.008),vec3(.68));
   vec3 land=mix(cover,observed,coverage*(.95-.22*hills));
   land*=.92+.16*canopy;
   float beach=1.-smoothstep(-1.22,-.78,heightM+.13*(grove-.5));
   vec3 sand=mix(vec3(.21,.16,.10),vec3(.47,.37,.24),smoothstep(-1.29,-.97,heightM));
   // Average subpixel soil, canopy and sand variations on distant shores.
   float distant=smoothstep(900.,4000.,distance(cameraPosition,vWorldPos));
   // Preserve broad hillside shading when one pixel spans many fields.
   float upland=smoothstep(.5,24.,heightM);
   vec3 regional=mix(vec3(.082,.124,.063),vec3(.029,.061,.036),upland);
   regional=mix(regional,observed,coverage*.28);
   land=mix(land,regional,distant);
   diffuseColor.rgb*=mix(land,sand,beach*(1.-.95*distant));
 `;
 function install({skyMat,terrainMat,waterMat,farSeaMat,materials,scene,uniforms,noiseGLSL,calmSea}){
   // Match the two materials at the waterline before atmospheric fog.
   const waterline=(pos,distance)=>`
     vec2 lipUV=${pos};
     // The shoreline profile clamps at its endpoints. Fade the sand tint
     // before those samples can extend a straight stripe across the sea.
     float lipCoverage=smoothstep(-600.,-552.,lipUV.x)*(1.-smoothstep(2304.,2352.,lipUV.x));
     float lipDistance=abs(${distance});
     if(lipCoverage>0.&&lipDistance<24.){
       float lipNoise=kNoise(lipUV*vec2(.21,.47))-.5;
       float lipWidth=mix(10.,19.,.5+lipNoise);
       float lipMix=lipCoverage*(1.-smoothstep(.5,lipWidth,lipDistance));
       // Use sky brightness without passing its blue-green tint into the wet sand.
       float lipLight=dot(coastHorizon,vec3(.2126,.7152,.0722));
       vec3 lipCol=lipLight*vec3(.77,.66,.51)*(.98+.14*lipNoise);
       gl_FragColor.rgb=mix(gl_FragColor.rgb,lipCol,lipMix);
     }
   `;
   const waves=`
     float seaTick=coastTime*coastWind;
     ${calmSea}
     float x=seaUV.x/${siteScale.toFixed(6)}+836.;
     ${shoreGLSL}
     float shore=seaUV.y/${siteScale.toFixed(6)}+470.5-line;
     float south=smoothstep(-420.,0.,x)*(1.-smoothstep(1700.,2300.,x))*smoothstep(-8.,0.,shore);
     float shelf=south*(1.-smoothstep(0.,235.,shore+42.*(seaTint-.5)));
     vec3 shoal=mix(vec3(.080,.164,.154),vec3(.129,.184,.155),shelf*shelf);
     diffuseColor.rgb=mix(seaDeep,shoal,shelf);
     vec3 nw=normalize(vec3(-seaSlope.x*coastWind,1.,-seaSlope.y*coastWind));
     vec3 eye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
     vec3 reflected=reflect(-eye,nw);
     float fres=pow(1.-clamp(dot(nw,eye),0.,1.),4.);
     vec3 sky=mix(coastHorizon,coastZenith,smoothstep(0.,.68,reflected.y));
     float sunPath=.16*pow(clamp(dot(reflected,coastSun),0.,1.),76.);
   `;
   const sky=skyMat.uniforms;
   const coastProfile={value:makeProfile()};
   const shared={coastSun:sky.sunDir,coastLight:sky.sunCol,coastHorizon:sky.horizonCol,
     coastZenith:sky.zenithCol,coastTime:{value:0},coastWind:{value:1},coastHaze:{value:0}};
   // Keep mission visibility fog as the last stage, including in dense mist.
   function aerial(mat){
     if(!mat||mat.userData?.__rcbsAerialApplied)return mat;
     mat.userData=mat.userData||{};
     mat.userData.__rcbsAerialApplied=true;
     const original=mat.onBeforeCompile,key=mat.customProgramCacheKey();
     mat.customProgramCacheKey=()=>key+'-coast1';
     mat.onBeforeCompile=s=>{
       original.call(mat,s);
       Object.assign(s.uniforms,shared);
       s.fragmentShader=common+s.fragmentShader.replace('#include <fog_fragment>',`
         #ifdef USE_FOG
          float pathKm=max(0.,fogDepth-52.)*.01166;
          vec3 optical=vec3(.062,.085,.124)*pathKm*coastHaze;
          vec3 transmission=exp(-optical);
          gl_FragColor.rgb=mix(coastHorizon,gl_FragColor.rgb,transmission);
         #endif
         #include <fog_fragment>
       `);
     };
     return mat;
   }
   globalThis.RCBSCoast.applyAerial=aerial;
   terrainMat.customProgramCacheKey=()=> 'rcbs-relief-3';
   terrainMat.onBeforeCompile=s=>{
     s.uniforms.satOuter=uniforms.satOuter;
     s.uniforms.hasOuter=uniforms.hasOuter;
     s.uniforms.satMap=uniforms.satMap;
     s.uniforms.hasSat=uniforms.hasSat;
     s.uniforms.satNear=uniforms.satNear;
     s.uniforms.hasNear=uniforms.hasNear;
     const vary='varying vec3 vWorldPos,vWorldNrm;\n';
     s.vertexShader=vary+s.vertexShader.replace('#include <worldpos_vertex>',`
       #include <worldpos_vertex>
       vWorldPos=(modelMatrix*vec4(transformed,1.)).xyz;
       vWorldNrm=mat3(modelMatrix)*objectNormal;
     `);
     s.fragmentShader=vary+noiseGLSL+'uniform sampler2D satOuter,satMap,satNear; uniform float hasOuter,hasSat,hasNear;\n'+
       s.fragmentShader.replace('#include <map_fragment>',relief).replace('#include <normal_fragment_maps>',`
         #include <normal_fragment_maps>
         vec2 grad=grit-vec2(kNoise(ground*1.1+vec2(.4,0.)),kNoise(ground*1.1+vec2(0.,.4)));
         normal=normalize(normal+mat3(viewMatrix)*vec3(grad.x,0.,grad.y)*closeUp*(.19+.31*rock));
       `);
   };
   for(const mat of [waterMat,farSeaMat]){
     mat.customProgramCacheKey=()=>'rcbs-strait-calm-1';
     mat.onBeforeCompile=s=>{
       s.uniforms.coastProfile=coastProfile;
       s.vertexShader='varying vec3 vWPos;\n'+s.vertexShader.replace('#include <worldpos_vertex>',`
         #include <worldpos_vertex>
         vWPos=(modelMatrix*vec4(transformed,1.)).xyz;
       `);
       s.fragmentShader='uniform sampler2D coastProfile; varying vec3 vWPos; uniform vec3 coastZenith;\n'+noiseGLSL+
         s.fragmentShader.replace('#include <color_fragment>',waves)
         .replace('#include <normal_fragment_maps>','normal=normalize(mat3(viewMatrix)*nw);')
         .replace('#include <fog_fragment>',`
           gl_FragColor.rgb=mix(gl_FragColor.rgb,sky,min(.84,fres*.62));
           
           gl_FragColor.rgb+=sunPath*coastLight*(.31+.69*fres);
           ${waterline(`seaUV/${siteScale.toFixed(6)}+vec2(836.,470.5)`,"shore")}
           #include <fog_fragment>
         `);
     };
   }
   // The meadow, paint and apron inherit the grass shader at compile time.
   // Patch dune albedo after the meadow pass, without applying aerial fog twice.
   const meadow=materials[10],compileMeadow=meadow.onBeforeCompile;
   meadow.onBeforeCompile=s=>{
     compileMeadow.call(meadow,s);
     s.uniforms.coastProfile=coastProfile;
     s.fragmentShader='uniform sampler2D coastProfile;\n'+s.fragmentShader;
     s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
       // One world-space material across the meadow and beach mesh.
       float x=p.x;
       ${shoreGLSL}
       float outer=max(1.-smoothstep(-400.,220.,x),smoothstep(1650.,2080.,x));
       float back=dot(coastData.ba,vec2(256.,1.))*(255./32.);
       float shoreOffset=p.y-back;
       float sandCover=0.,tide=0.,film=0.;
       vec2 grainSlope=vec2(0.);
       // No beach noise over the infield. Pixel derivatives are computed before branching.
       if(shoreOffset > -11.){
         float drift=kNoise(p*vec2(.023,.048)+broad)-.5;
         float fringe=shoreOffset+9.*drift+4.*(fleck-.5);
         sandCover=smoothstep(-4.,7.,fringe);
         float across=(shoreOffset+3.*drift)/max(1.,line-back);
         float strand=across+.065*drift+.038*mottling;
         tide=smoothstep(.48,.94,strand);
         film=smoothstep(.83,1.01,strand);
         float band=1.-smoothstep(.012,.055+fieldPixel*.025,abs(strand-.62));
         vec3 drySand=mix(vec3(.56,.387,.211),vec3(.76,.60,.379),.5+.66*drift+.25*(broad-.5));
         vec3 wetSand=mix(vec3(.445,.313,.193),vec3(.233,.176,.122),film);
         // Variations follow the strand. Keep metre-scale deposits even when individual grains vanish.
         vec2 strandUV=vec2(x,p.y-line);
         float deposit=kNoise(strandUV*vec2(.078,.39)+drift)-.5;
         float ridge=kNoise(strandUV*vec2(.28,.94)+deposit)-.5;
         float ridgeFade=1.-smoothstep(.32,1.7,fieldPixel);
         float sandGrain=1.+(.27*deposit-.09*band)*patchFade+.25*ridge*ridgeFade;
         grainSlope=vec2(deposit*patchFade,ridge*ridgeFade);
         if(bladeFade>0.){
           vec2 mineral=mat2(.8,.6,-.6,.8)*p;
           float ripple=kNoise(vec2(x*.19,(p.y-line)*1.35+drift*4.))-.5;
           float grit=kNoise(mineral*5.)-.5;
           float fine=1.-smoothstep(.025,.15,fieldPixel);
           grainSlope+=vec2(grit*fine,ripple*bladeFade);
           sandGrain+=(.115*ripple*bladeFade+.23*grit*fine)*(1.-.72*film);
         }
         vec3 beach=mix(drySand,wetSand,tide)*sandGrain;
         diffuseColor.rgb=mix(mix(diffuseColor.rgb,satColEdge,outer*satAvail),beach,sandCover);
         beachMask=max(beachMask,sandCover);
       }
       // Match the regional satellite/DEM shader where the detailed strip ends.
       float join=max(1.-smoothstep(-600.,-410.,x),smoothstep(2130.,2352.,x));
       float rim=1.-smoothstep(-1.22,-.78,vGPos.y);
       vec3 rimSand=mix(vec3(.21,.16,.10),vec3(.47,.37,.24),smoothstep(-1.29,-.97,vGPos.y));
       diffuseColor.rgb=mix(diffuseColor.rgb,mix(satColEdge,rimSand,rim),join*satAvail);
       #include <roughnessmap_fragment>
       roughnessFactor=mix(roughnessFactor,.88-.26*film,tide*sandCover);
     `).replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       grainSlope+=(blades*.62+vec2(mottling,broad-.5)*patchFade*.43)*(1.-sandCover);
       normal=normalize(normal+mat3(viewMatrix)*vec3(grainSlope.x,0.,grainSlope.y)*(.23-.16*tide)*(1.-join));
     `).replace('#include <fog_fragment>',`
       ${waterline("p","p.y-line")}
       #include <fog_fragment>
     `);
   };
   // fieldMaterial calls materials[0].onBeforeCompile at compile time and inherits aerial fog.
   for(const m of [terrainMat,waterMat,farSeaMat,materials[0],materials[9]])aerial(m);
   const foliageMaterials=new Set();
   for(const mesh of scene.children){
     if(['Windbreak crowns','Leaf sprays','Infield tussocks'].includes(mesh.name))foliageMaterials.add(mesh.material);
   }
   for(const material of foliageMaterials)aerial(material);
   skyMat.fragmentShader=skyMat.fragmentShader.replace('gl_FragColor=vec4(air,1.);',`
     float airMass=1./max(.07,h+.058);
     vec3 rayleigh=vec3(.006,.014,.031);
     vec3 scatter=1.-exp(-rayleigh*airMass);
     float mie=.21/pow(max(.045,1.68-1.63*mu),1.25);
     air+=sunCol*(scatter*(.27+.28*mu*mu)+.055*mie);
     air=mix(horizonCol,air,smoothstep(0.,.052,h));
     gl_FragColor=vec4(air,1.);
   `);
   return (dt,wx,day,direct,perspective)=>{
     shared.coastTime.value+=dt;
     shared.coastWind.value=wx==='crosswind'?1.58:wx==='fog'?.57:1;

     const haze=perspective&&wx!=='night'&&wx!=='fog'?(.77+.32*(1-direct))*day:0;
     shared.coastHaze.value=wx==='morning'?haze*.075:haze;
   };
 }
 return {height,sample,install,shoreline,fence,sandStart,summit};
})();

