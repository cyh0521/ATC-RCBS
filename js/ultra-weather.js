// Ultra only. Precipitation is an optical layer; mission weather remains authoritative.
globalThis.RCBSWeather=(()=>{
 const volume=`
 uniform sampler2D vapor;
 uniform float cloudSteps;
 uniform float shower,nightMix;
 // Trilinear value noise from two adjacent slices packed in RG.
 float vaporNoise(vec3 p){
   vec3 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   vec2 uv=(i.xy+vec2(37.,17.)*i.z+f.xy+.5)/256.;
   vec2 pair=texture2D(vapor,uv).rg;
   return mix(pair.x,pair.y,f.z);
 }
 float mass(vec3 p){
   return .54*vaporNoise(p)+.28*vaporNoise(p*2.13+11.)+
          .13*vaporNoise(p*4.43)+.05*vaporNoise(p*9.1);
 }
 vec3 cloudLayer(vec3 air,vec3 ray,float h,float mu){
   vec3 result=air;
   if(cloudSteps<1.){
     vec2 q=ray.xz*2.35/(h+.055)+vec2(drift,.32*drift);
     float coverage=smoothstep(.39,.74,noiseSky(q)*.68+noiseSky(q*2.7)*.32+cover+.28*shower);
     result=mix(air,horizonCol*(1.08-.44*shower),coverage*smoothstep(.018,.17,h));
   }else{
   float trans=1.;
   vec3 sum=vec3(0.);
   vec3 stepRay=ray/(h+.065);
   float jitter=vaporNoise(stepRay*3.15);
   for(int i=0;i<16;i++){
     if(float(i)>=cloudSteps)break;
     float z=(float(i)+.5+.57*(jitter-.5))/cloudSteps;
     vec3 p=stepRay*(1.85+z*.49)+vec3(drift,0.,drift*.32);
     p.y=z*1.17;
     float shape=smoothstep(.0,.22,z)*(1.-smoothstep(.56,1.,z));
     float d=max(0.,mass(p)-.565+cover*.6+shower*.245)*shape;
     if(d>.001){
       float lit=clamp(.56+2.4*(d+.51-mass(p+sunDir*.24))+.32*z,0.,1.);
       float a=1.-exp(-d*1.84*(16./cloudSteps)/(.56+h));
       vec3 shade=mix(horizonCol*.51,horizonCol*.99+sunCol*.59,lit);
       shade+=sunCol*pow(mu,12.)*.38;
       shade*=1.-.34*shower;
       sum+=trans*a*shade;
       trans*=1.-a;
     }
     if(trans<.015)break;
   }
   result=mix(air,air*trans+sum,smoothstep(.033,.155,h));
   }
   return result;
 }
 `;
 function clouds(T,sky,u){
   let seed=28472;
   const a=new Uint8Array(256*256*4);
   for(let i=0;i<a.length;i+=4){
     seed=(Math.imul(1664525,seed)+1013904223)>>>0;
     a[i]=seed>>>24;a[i+3]=255;
   }
   for(let y=0;y<256;y++)for(let x=0;x<256;x++)
     a[(y*256+x)*4+1]=a[(((y+17)&255)*256+((x+37)&255))*4];
   const tex=new T.DataTexture(a,256,256,T.RGBAFormat);
   tex.wrapS=tex.wrapT=T.RepeatWrapping;
   tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
   Object.assign(sky.uniforms,{vapor:{value:tex},cloudSteps:{value:16},shower:u.shower,nightMix:u.nightMix});
   sky.fragmentShader=sky.fragmentShader.replace('void main(){',volume+'\nvoid main(){')
     .replace(/float density=cloud\(uv\);[\s\S]*?air=mix\(air,base,mask\*\.94\);/,'air=cloudLayer(air,ray,h,mu);');
 }
 function wetSurface(mat,pos,u){
   const old=mat.onBeforeCompile,key=mat.customProgramCacheKey();
   mat.customProgramCacheKey=()=>key+'-wet1';
   mat.onBeforeCompile=s=>{
     old.call(mat,s);
     Object.assign(s.uniforms,u);
     s.fragmentShader=`
       uniform mat4 puddleVP;
       uniform sampler2D puddleMap;
       uniform float wetness,shower,wetReady,seconds,nightMix;
       
     `+s.fragmentShader.replace('#include <metalnessmap_fragment>',`
       #include <metalnessmap_fragment>
       vec2 wetP=${pos}.xz;
       float pooling=smoothstep(.41,.74,.64*kNoise(wetP*.52)+.36*kNoise(wetP*2.3));
       float filmDepth=wetness*(.47+.53*pooling);
       diffuseColor.rgb*=1.-filmDepth*.44;
       roughnessFactor=mix(roughnessFactor,.145,filmDepth);
     `).replace('#include <fog_fragment>',`
       if(wetReady>.5){
         vec4 imagePoint=puddleVP*vec4(wetP.x,.082,wetP.y,1.);
         vec2 q=.5+.5*imagePoint.xy/max(.001,imagePoint.w);
         vec2 grainUV=wetP*6.1;
         vec2 ring=fract(grainUV)-.5;
         float cycle=fract(seconds*1.8+kHash(floor(grainUV)));
         float ripples=sin(58.*(length(ring)-cycle*.5))*(1.-cycle)*(1.-smoothstep(.28,.5,length(ring)));
         vec2 warp=vec2(kNoise(wetP*4.2),kNoise(wetP*5.9+2.))-.5;
         q+=warp*(.004+.014*(1.-pooling))+ring*ripples*shower*.021;
         float spread=.002+.012*(1.-pooling);
         vec3 mirrorColor=texture2D(puddleMap,q).rgb*.42;
         mirrorColor+=.19*(texture2D(puddleMap,q+vec2(0.,spread)).rgb+texture2D(puddleMap,q-vec2(0.,spread)).rgb);
         mirrorColor+=.1*(texture2D(puddleMap,q+vec2(.002,spread*2.)).rgb+texture2D(puddleMap,q-vec2(.002,spread*2.)).rgb);
         float grazing=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
         float reflectivity=(.17+.58*grazing+.13*nightMix)*filmDepth;
         gl_FragColor.rgb=mix(gl_FragColor.rgb,mirrorColor,reflectivity);
       }
       #include <fog_fragment>
     `);
   };
 }
 const finish=`
 varying vec2 uvScreen;
 uniform sampler2D picture,depthMap;
 uniform vec2 texel;
 uniform float seconds,shower,nightMix;
 uniform mat4 invLens;
 uniform float aoSteps,edgeAA,glowOn;
 float hashRain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
 vec3 pointAt(vec2 q){
   float d=texture2D(depthMap,q).r;
   vec4 h=invLens*vec4(q*2.-1.,d*2.-1.,1.);
   return h.xyz/max(.000001,h.w);
 }
 float rain(vec2 p,float speed){
   p.x+=p.y*.91;
   float column=hashRain(vec2(floor(p.x),speed));
   p.y+=seconds*speed*(.84+.28*column)+17.*column;
   vec2 id=floor(p),f=fract(p);
   float r=hashRain(id);
   float band=abs(f.x-.12-.76*fract(78.41*r));
   return step(1.-.21*shower,r)*(1.-smoothstep(.002,.041,band))*smoothstep(.0,.23,f.y)*(1.-smoothstep(.23,.57,f.y));
 }
 void main(){
   vec2 uv=uvScreen;
   vec3 base=texture2D(picture,uv).rgb;
   vec3 pos=pointAt(uv);
   if(edgeAA>.5){
   vec3 west=texture2D(picture,uv-vec2(texel.x,0.)).rgb;
   vec3 east=texture2D(picture,uv+vec2(texel.x,0.)).rgb;
   vec3 north=texture2D(picture,uv+vec2(0.,texel.y)).rgb;
   vec3 south=texture2D(picture,uv-vec2(0.,texel.y)).rgb;
   vec3 luma=vec3(.299,.587,.114);
   vec2 gradient=vec2(dot(east-west,luma),dot(north-south,luma));
   vec2 along=vec2(gradient.y,-gradient.x)/max(.001,length(gradient));
   vec2 span=along*texel*.68;
   vec3 edge=.5*(texture2D(picture,uv+span).rgb+texture2D(picture,uv-span).rgb);
   // Filter low-contrast distant shorelines along the edge.
   float farWeight=smoothstep(1200.,4500.,abs(pos.z));
   vec2 thresholds=mix(vec2(.058,.22),vec2(.014,.085),farWeight);
   base=mix(base,edge,.65*smoothstep(thresholds.x,thresholds.y,length(gradient)));
   }

   vec3 n=cross(dFdx(pos),dFdy(pos));
   n/=max(.0000001,length(n));
   if(n.z<0.)n=-n;
   float ao=0.;
   vec3 halo=vec3(0.);
   vec2 dir=vec2(.91,.414);
   float reach=clamp(335./max(1.,-pos.z),2.,21.);
   for(int i=0;i<16;i++){
     if(float(i)>=aoSteps&&nightMix*glowOn<.01)break;
     float r=(float(i)+.5)/16.;
     dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
     if(float(i)<aoSteps&&-pos.z<210.){
       float ar=(float(i)+.5)/aoSteps;
       vec3 delta=pointAt(uv+texel*dir*(1.3+reach*ar*ar))-pos;
       float d=length(delta);
       ao+=max(0.,dot(n,delta)/max(.0001,d)-.085)*(1.-smoothstep(.04,1.05,d));
     }
     if(nightMix*glowOn>.01){
       vec3 bright=texture2D(picture,uv+texel*dir*(1.+r*r*14.)).rgb;
       halo+=bright*smoothstep(.46,.95,max(max(bright.r,bright.g),bright.b))*(1.-r);
     }
   }
   base*=1.-min(.39,ao*.069*16./max(aoSteps,1.));
   base+=halo*(.024*nightMix)*(1.-.68*base);
   if(shower>.001){
     float streak=rain(uv*vec2(79.,14.),11.)+.58*rain(uv*vec2(142.,24.)+9.,16.);
     base=mix(base,vec3(.79,.87,.92),streak*(.23-.12*nightMix));
   }
   gl_FragColor=vec4(base,1.);
 }
 `;
 function install(renderer,scene,sky,materials,aircraft){
   const T=THREE,choice=document.getElementById('ultra-rain');
   const u={seconds:{value:0},nightMix:{value:0},wetness:{value:0},shower:{value:0},
     puddleMap:{value:null},puddleVP:{value:new T.Matrix4()},wetReady:{value:0}};
   aircraft?.weather(u);
   const mirror=RCBSTerminal.groundMirror(u.puddleMap,u.wetReady,u.puddleVP);
   clouds(T,sky,u);
   for(const [i,v] of [[5,'vRPos'],[13,'vGPos'],[12,'vGPos'],[14,'vGPos'],[11,'vGPos']]){
     wetSurface(materials[i],v,u);
   }
   const depthOK=renderer.capabilities.isWebGL2||renderer.extensions.has('WEBGL_depth_texture');
   const Target=renderer.capabilities.isWebGL2?T.WebGLMultisampleRenderTarget:T.WebGLRenderTarget;
   const target=new Target(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
   target.samples=4;
   const single=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
   single.texture.encoding=T.sRGBEncoding;
   single.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
   target.texture.encoding=T.sRGBEncoding;
   target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
   const post=new T.Scene(),flatCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
   const params={aoSteps:{value:16},edgeAA:{value:1},glowOn:{value:1},picture:{value:target.texture},depthMap:{value:target.depthTexture},
     invLens:{value:new T.Matrix4()},texel:{value:new T.Vector2()},seconds:u.seconds,shower:u.shower,nightMix:u.nightMix};
   const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
     uniforms:params,depthTest:false,depthWrite:false,toneMapped:false,
     vertexShader:'varying vec2 uvScreen;void main(){uvScreen=uv;gl_Position=vec4(position.xy,0.,1.);}',
     fragmentShader:aircraft?aircraft.heat(finish,params):finish
   }));
   quad.frustumCulled=false;post.add(quad);
   const gray=new T.Vector3(.42,.49,.55);
   const stamp=document.createElement('canvas');
   stamp.width=stamp.height=64;
   const ctx=stamp.getContext('2d');
   const falloff=ctx.createRadialGradient(32,32,0,32,32,32);
   falloff.addColorStop(0,'rgba(0,0,0,1)');
   falloff.addColorStop(.38,'rgba(0,0,0,.58)');
   falloff.addColorStop(1,'rgba(0,0,0,0)');
   ctx.fillStyle=falloff;
   ctx.fillRect(0,0,64,64);
   const contactMaterial=new T.MeshBasicMaterial({
     map:new T.CanvasTexture(stamp),transparent:true,depthWrite:false,
     polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5
   });
   const contactBatch=new T.InstancedMesh(
     new T.PlaneGeometry().rotateX(-Math.PI/2),contactMaterial,Math.max(16,flights.length*16)
   );
   contactBatch.instanceMatrix.setUsage(T.DynamicDrawUsage);
   contactBatch.frustumCulled=false;
   contactBatch.count=0;
   contactBatch.renderOrder=1;
   scene.add(contactBatch);
   const pose=new T.Object3D();
   // Parked aircraft reuse their instance matrices. Upload only slots that
   // changed, including when aircraft enter or leave the batch.
   const cached=new Float32Array(contactBatch.instanceMatrix.count*6);
   cached.fill(NaN);
   let firstDirty=Infinity,lastDirty=-1;
   function stampContact(mask,item,x,z,length,width){
     const i=contactBatch.count;
     if(i>=contactBatch.instanceMatrix.count)return;
     const c=Math.cos(item.angle),s=Math.sin(item.angle);
     const px=Math.fround(item.x+x*c-z*s);
     const py=Math.fround(mask.position.y);
     const pz=Math.fround(item.z+x*s+z*c);
     const yaw=Math.fround(-item.angle);
     length=Math.fround(length);
     width=Math.fround(width);
     const j=i*6;
     if(cached[j]!==px||cached[j+1]!==py||cached[j+2]!==pz||
        cached[j+3]!==yaw||cached[j+4]!==length||cached[j+5]!==width){
       cached[j]=px;
       cached[j+1]=py;
       cached[j+2]=pz;
       cached[j+3]=yaw;
       cached[j+4]=length;
       cached[j+5]=width;
       pose.position.set(px,py,pz);
       pose.rotation.y=yaw;
       pose.scale.set(length,1,width);
       pose.updateMatrix();
       contactBatch.setMatrixAt(i,pose.matrix);
       firstDirty=Math.min(firstDirty,i);
       lastDirty=Math.max(lastDirty,i);
     }
     contactBatch.count++;
   }
   choice.addEventListener('change',()=>render());
   return {
     batchedContacts:true,
     resetContacts(){contactBatch.count=0;},
     contact(frame,mask,item){
       if(!RCBSQuality.current.contact)return;
       const spec=landingGearSpecs[frame.model];
       for(const gear of item.gears||[]){
         const fallbackWidth=gear.kind==='nose'?spec?.nose.width:spec?.main.width;
         for(const {centre,radius,halfWidth} of gear.wheels){
           stampContact(mask,item,centre[0],centre[2],radius*4.5,(halfWidth??fallbackWidth??radius*.35)*4+radius);
         }
       }
       if(spec){
         const x=spec.main.axle[0];
         const clearance=Math.max(0,item.y-tyreContactHeight);
         if(clearance<.22)
           stampContact(mask,item,x,0,frame.length*.34,Math.abs(spec.main.axle[2])*.95);
       }
     },
     update(dt,dark,perspective,sun,hemi,lamps){
       const q=RCBSQuality.current;
       sky.uniforms.cloudSteps.value=q.clouds;
       params.aoSteps.value=q.ao;
       params.edgeAA.value=q.aa;
       params.glowOn.value=q.glow;
       const rain=Math.max(0,Number(choice.value));
       u.seconds.value+=dt;
       u.shower.value=rain;u.nightMix.value=dark;
       u.wetness.value=perspective?(choice.value==='-1'?.81:Math.sqrt(rain)):0;
       u.wetReady.value=0;
       sun.intensity*=1.-.78*rain;
       hemi.intensity*=1.+.13*rain+.35*dark;
       for(const lamp of lamps){
         lamp.color.setHex(lamp.isSpotLight?0xffe3bf:0xbad9ff);
         lamp.intensity*=lamp.isSpotLight?.86:.46;
       }
       const air=sky.uniforms;
       air.zenithCol.value.lerp(gray,rain*.85*(1.-dark));
       air.horizonCol.value.multiplyScalar(1.-.27*rain);
       air.sunCol.value.multiplyScalar(1.-.98*rain);
     },
     draw(cam,dome,perspective,stillKey){
       if(lastDirty>=0){
         const matrices=contactBatch.instanceMatrix;
         matrices.updateRange.offset=firstDirty*16;
         matrices.updateRange.count=(lastDirty-firstDirty+1)*16;
         matrices.needsUpdate=true;
         firstDirty=Infinity;
         lastDirty=-1;
       }
       contactMaterial.opacity=.28+.05*u.nightMix.value;
       const q=RCBSQuality.current;
       mirror(renderer,scene,cam,dome,perspective&&u.wetness.value>0,stillKey);
       if(!q.ao&&!q.aa&&!q.heat&&!(q.glow&&u.nightMix.value>0)&&!u.shower.value){
         if(target.width>1)target.setSize(1,1);
         if(single.width>1)single.setSize(1,1);
         renderer.render(scene,cam);return;
       }
       if(!perspective||!depthOK){renderer.render(scene,cam);return;}
       const {width,height}=renderer.domElement;
       const output=q.aa&&q.scale>=100?target:single;
       const unused=output===target?single:target;
       if(unused.width>1)unused.setSize(1,1);
       output.setSize(width,height);
       params.picture.value=output.texture;
       params.depthMap.value=output.depthTexture;
       params.texel.value.set(1/width,1/height);
       params.invLens.value.copy(cam.projectionMatrix).invert();
       const old=renderer.getRenderTarget();
       try{
         renderer.setRenderTarget(output);
         renderer.render(scene,cam);
       }finally{renderer.setRenderTarget(old);}
       renderer.render(post,flatCam);
     }
   };
 }
 return {install};
})();

