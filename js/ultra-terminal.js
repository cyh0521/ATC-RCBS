// Ultra terminal. Building dimensions are metres in the exterior model.
// Pavement coordinates follow the 1672 x 941 airfield survey.
globalThis.RCBSTerminal=(()=>{
 const apron=`
   vec2 panelUV=(wearP-vec2(1422.,372.))/vec2(7.5,5.7);
   vec2 jointDist=abs(fract(panelUV+.5)-.5)*vec2(7.5,5.7);
   vec2 pixelSize=max(fwidth(wearP),vec2(.001));
   vec2 joints=1.-smoothstep(vec2(.008),.026+pixelSize,jointDist);
   float seal=max(joints.x*min(1.,.075/pixelSize.x),joints.y*min(1.,.075/pixelSize.y));
   float lip=1.-smoothstep(.04,.23,min(jointDist.x,jointDist.y));
   float mottling=kNoise(wearP*.67);
   float flakes=smoothstep(.52,.8,mottling)*lip;
   float slabTone=kHash(floor(panelUV))-.5;
   float standNo=clamp(floor((wearP.x-1452.38)/21.447+.5),0.,5.);
   vec2 bay=wearP-vec2(1452.38+21.447*standNo,max(391.9,398.5-1.64*standNo));
   float parkedArea=smoothstep(-3.,0.,bay.y)*(1.-smoothstep(9.,21.,bay.y));
   float axle=abs(bay.x+.08*sin(bay.y*.46));
   float wheelPath=abs(axle-1.56);
   float tracks=exp(-10.*wheelPath*wheelPath)*parkedArea;
   float engines=length(vec2(abs(bay.x)-2.8,bay.y-5.2)*vec2(.77,.5));
   float leaks=exp(-engines*engines*.66)+.8*exp(-.41*dot(bay,bay));
   vec2 service=bay-vec2(3.2,5.8);
   float fineOil=kNoise(wearP*3.7);
   float spots=smoothstep(.72,.86,fineOil)*exp(-.081*dot(service,service));
   float stains=.4*spots+leaks*(.32+.68*smoothstep(.28,.73,mottling+.23*aggregate));
   float turn=abs(length(vec2(axle-8.2,bay.y-16.4))-6.6);
   float scrub=(1.-smoothstep(.05,.72,turn))*smoothstep(15.,19.,bay.y)*(1.-smoothstep(6.,9.,axle));
   float taxi=abs(wearP.y-(450.2-.0058*wearP.x));
   float laneTrack=exp(-1.32*pow(abs(taxi-1.54),2.));
   float rubberFilm=(tracks+.48*scrub+.64*laneTrack)*(.54+.46*mottling);
   float cornerD=abs(jointDist.x+jointDist.y-.98-.29*(mottling-.5)-.09*(fineOil-.5));
   float fracture=(1.-smoothstep(.008,.026+length(pixelSize),cornerD))*min(1.,.055/length(pixelSize));
   fracture*=smoothstep(.27,.4,slabTone);
   diffuseColor.rgb*=1.-.54*fracture+.095*slabTone-.36*seal-.095*flakes-.17*rubberFilm;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.048,.036,.024),.58*stains);
   roughnessFactor=clamp(roughnessFactor-.35*stains-.1*rubberFilm+.08*flakes,.24,.97);
 `;
 const runway=`
   float centre=wearP.y-(544.3-.0062*wearP.x);
   float crossing=1.-smoothstep(7.,12.,abs(centre));
   float strip=abs(fract((centre+.06*sin(wearP.x*.05))/2.9+.5)-.5);
   float binder=(1.-smoothstep(.008,.034,strip))*groundDetail(wearP*.64);
   float tireFilm=0.;
   for(int i=0;i<12;i++){
     float seed=float(i)+1.;
     float fromEnd=mix(wearP.x,1640.-wearP.x,step(820.,wearP.x));
     float start=108.+kHash(vec2(seed,3.))*296.;
     float span=fromEnd-start;
     float touch=smoothstep(0.,2.5,span)*(1.-smoothstep(9.,68.+seed*4.,span));
     float offset=(kHash(vec2(seed,9.))-.5)*4.4;
     float wheelD=abs(abs(centre-offset-.004*span)-1.56);
     float widthPx=max(.18,fwidth(centre));
     tireFilm+=touch*(1.-smoothstep(.04,.15+widthPx,wheelD))*min(1.,.32/widthPx);
   }
   float repairPatch=smoothstep(.81,.92,kHash(floor(wearP/vec2(19.,5.))));
   float scuff=clamp(tireFilm*.51,0.,.72)*crossing;
   // Retain some aggregate under the original broad rubber deposit.
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.047,.048,.047),.58*rubber);
   diffuseColor.rgb*=1.-.11*binder-.12*repairPatch-.58*scuff;
   roughnessFactor=clamp(roughnessFactor-.18*scuff+.047*repairPatch,.39,.98);
 `;
 function wear(shader,asphalt){
   shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
     vec2 wearP=ultraP+vec2(836.,470.5);
     ${asphalt?runway:apron}
     #include <metalnessmap_fragment>
   `);
 }

 // Repeated service details share geometry, materials and shadow draw calls.
 function equipment(root,T){
   const groups=new Map(),pose=new T.Object3D();
   const box=new T.BoxGeometry(),ring=new T.TorusGeometry(1,.019,5,36);
   const hub=new T.CylinderGeometry(1,1,1,20);
   function piece(geo,hex,x,y,z,w,h,d,angle=0){
     const key=geo.uuid+hex;
     if(!groups.has(key))groups.set(key,{geo,hex,poses:[]});
     pose.position.set(x,y,z);pose.scale.set(w,h,d);
     pose.rotation.set(geo===ring?Math.PI/2:0,angle,0);
     pose.updateMatrix();groups.get(key).poses.push(pose.matrix.clone());
   }
   for(const cx of [-66,56,86]){
     for(const dx of [-4,0,4]){
       const x=cx+dx;
       for(const dz of [-2,2]){
         const z=-15+dz;
         piece(hub,0x222c30,x,13.79,z,1.19,.025,1.19);
         for(let i=0;i<7;i++){
           const a=i*Math.PI*2/7;
           piece(box,0x657176,x+.64*Math.cos(a),13.82,z+.64*Math.sin(a),.91,.045,.28,-a+.27);
         }
         piece(hub,0xa9aaa1,x,13.88,z,.25,.18,.25);
         for(const radius of [.43,.69,.95,1.24])piece(ring,0xabb3b2,x,13.96,z,radius,radius,1);
         for(let i=0;i<4;i++)piece(box,0x899291,x,13.98,z,2.47,.035,.037,i*Math.PI/4);
       }
       for(let j=0;j<7;j++)piece(box,0x566166,x,12.78+j*.115,-10.98,3.1,.052,.066);
     }
     for(const side of [-1,1]){
       const z=-15+side*4.94;
       piece(box,0x909b9a,cx,12.93,z,14,.18,.19);
       for(let j=-6;j<=6;j+=3)piece(box,0x535d5e,cx+j,12.73,z,.14,.41,.32);
     }
   }
   for(const {geo,hex,poses} of groups.values()){
     const mat=new T.MeshStandardMaterial({color:new T.Color(hex).convertSRGBToLinear(),metalness:.32,roughness:.54});
     const mesh=new T.InstancedMesh(geo,mat,poses.length);
     poses.forEach((m,i)=>mesh.setMatrixAt(i,m));
     mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
     root.add(mesh);
   }
 }
 const glassColors=new Set([0x41575d,0x394d54,0x586a6d,0x283944,0x43515b,0x354a50,0x364952,0x30444c,0x52616a]);
 const wallColors=new Set([0xb8b5a9,0xe9e9de,0x995842,0x696e73,0xbbbdb7]);
 const pvColors=new Set([0x535969,0x35465c,0x29384f]);
 // Merge fixed, opaque instances only within a single parent coordinate system.
 function batchStructure(parent,T){
   const buckets=new Map(),identity=new T.Matrix4();
   for(const mesh of parent.children){
     const mat=mesh.material;
     if(!mesh.isInstancedMesh||!mesh.castShadow||!mesh.receiveShadow||
        !mat.isMeshStandardMaterial||mat.map||mat.transparent||mesh.instanceColor||
        mesh.geometry.type!=='BoxGeometry'&&mesh.geometry.type!=='CylinderGeometry')continue;
     mesh.updateMatrix();
     if(!mesh.matrix.equals(identity))continue;
     const key=[mesh.geometry.id,mat.customProgramCacheKey(),mat.side,mat.roughness,mat.metalness].join('|');
     if(!buckets.has(key))buckets.set(key,[]);
     buckets.get(key).push(mesh);
   }
   for(const group of buckets.values()){
     if(group.length<2)continue;
     const first=group[0],source=first.material;
     const mat=source.clone();
     mat.onBeforeCompile=source.onBeforeCompile;
     mat.customProgramCacheKey=source.customProgramCacheKey;
     mat.color.setScalar(1);
     const merged=new T.InstancedMesh(first.geometry,mat,group.reduce((sum,m)=>sum+m.count,0));
     const pose=new T.Matrix4();
     let index=0;
     for(const mesh of group){
       for(let i=0;i<mesh.count;i++){
         mesh.getMatrixAt(i,pose);
         merged.setMatrixAt(index,pose);
         merged.setColorAt(index++,mesh.material.color);
       }
       parent.remove(mesh);
     }
     merged.castShadow=merged.receiveShadow=true;
     merged.userData.staticTerminal=true;
     parent.add(merged);
   }
 }
 function install(root,sky,noise){
   const T=THREE;
   const reflection={value:null},valid={value:0},projector={value:new T.Matrix4()};
   const common={apronImage:reflection,apronReady:valid,mirrorVP:projector,
     interiorLight:sky.uniforms.nightMix||{value:0},terminalSky:sky.uniforms.zenithCol,terminalHorizon:sky.uniforms.horizonCol};
   let hall=root;
   root.traverse(mesh=>{
     if(!mesh.isInstancedMesh||!mesh.material.isMeshStandardMaterial||mesh.material.map)return;
     const mat=mesh.material,hex=mat.color.clone().convertLinearToSRGB().getHex();
     if(hex===0x283944)hall=mesh.parent;
     const glass=glassColors.has(hex),pv=pvColors.has(hex);
     if(!glass&&!pv&&!wallColors.has(hex))return;
     const kind=glass?'glass':pv?'solar':hex===0x995842?'brick':'wall';
     mat.roughness=glass?.16:pv?.29:.83;
     mat.metalness=glass?.14:pv?.24:0;
     mat.customProgramCacheKey=()=> 'terminal-v1-'+kind;
     mat.onBeforeCompile=s=>{
       Object.assign(s.uniforms,common);
       const vars='varying vec3 buildingPos; varying vec4 apronUV;\n';
       s.vertexShader=vars+'uniform mat4 mirrorVP;\n'+s.vertexShader.replace('#include <worldpos_vertex>',`
         #include <worldpos_vertex>
         vec4 localPart=instanceMatrix*vec4(transformed,1.);
         buildingPos=localPart.xyz;
         apronUV=mirrorVP*modelMatrix*localPart;
       `);
       s.fragmentShader=vars+noise+`
         uniform sampler2D apronImage;
         uniform float apronReady,interiorLight;
         uniform vec3 terminalSky,terminalHorizon;
       `+s.fragmentShader;
       if(glass){
         s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
           vec2 pane=floor(buildingPos.xy/vec2(1.25,3.1));
           float variation=kHash(pane);
           float f=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
           vec3 ray=reflect(-inverseTransformDirection(normalize(vViewPosition),viewMatrix),inverseTransformDirection(normal,viewMatrix));
           vec3 env=mix(terminalHorizon,terminalSky,smoothstep(.0,.76,ray.y));
           env*=mix(.38,1.,smoothstep(-.075,.045,ray.y));
           vec2 uvGlass=.5+.5*apronUV.xy/max(.001,apronUV.w);
           uvGlass+=.0016*(variation-.5);
           if(apronReady>.5&&apronUV.w>0.&&all(lessThan(abs(uvGlass-.5),vec2(.5))))
             env=texture2D(apronImage,uvGlass).rgb;
           float film=.85+.12*variation-.06*kNoise(buildingPos.xy*vec2(6.,.35));
           gl_FragColor.rgb=mix(gl_FragColor.rgb,env*vec3(.72,.9,.96)*film,.41+.45*f);
           float rooms=smoothstep(.22,.42,kHash(floor(pane*vec2(.33,1.))));
           float blinds=.73+.27*smoothstep(.32,.54,variation);
           gl_FragColor.rgb+=vec3(.45,.305,.15)*interiorLight*rooms*blinds*(1.-f);
           #include <fog_fragment>
         `);
       }else{
         s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
           #include <color_fragment>
           vec2 faceUV=buildingPos.xy+buildingPos.z*vec2(.31,1.);
           float patina=kNoise(faceUV*vec2(2.7,.18));
           float grain=kNoise(faceUV*8.);
           float runOff=smoothstep(.52,.91,patina)*(.62+.38*grain);
           diffuseColor.rgb*=1.-.14*runOff+.055*(grain-.5);
           ${pv||kind==='brick'?`
             vec2 units=${pv?'buildingPos.xz/vec2(.985,1.71)':'faceUV/vec2(.32,.105)'};
             vec2 px=max(fwidth(units),vec2(.0001));
             vec2 seam=abs(fract(units+.5)-.5)/px;
             float grout=(1.-smoothstep(.04,.88,min(seam.x,seam.y)))*(1.-smoothstep(.14,.78,max(px.x,px.y)));
             diffuseColor.rgb+=grout*${pv?'.058':'.083'};
             diffuseColor.rgb*=.945+.11*kHash(floor(units));
           `:''}
         `);
       }
     };
   });
   batchStructure(root,T);
   if(hall!==root)batchStructure(hall,T);
   const towers=root.getObjectByName('Kinmen control towers');
   if(towers)batchStructure(towers,T);
   equipment(hall,T);
   return mirrorPass(root,T,reflection,valid,projector,hall.scale.z);
 }

 // Mirror the world across the curtain wall. The second X flip preserves
 // winding. Projective UVs handle the off-centre tower camera.
 function mirrorPass(root,T,reflection,valid,projector,depth,ground=false){
   const eye=new T.Camera(),vp=new T.Matrix4(),frustum=new T.Frustum();
   const z=ground?.082:root.position.z+.41*root.scale.z*depth;
   const bounds=new T.Box3(new T.Vector3(-123,3,.2),new T.Vector3(123,12,.6*depth));
   if(!ground){root.updateMatrix();bounds.applyMatrix4(root.matrix);}
   const flip=new T.Matrix4().makeScale(-1,1,1);
   const mirror=ground?new T.Matrix4().makeScale(1,-1,1).setPosition(0,2*z,0):new T.Matrix4().makeScale(1,1,-1).setPosition(0,0,2*z);
   const plane=new T.Plane(),clip=new T.Vector4(),corner=new T.Vector4();
   const origin=new T.Vector3();
   let target,lastKey=null,lastRefresh=-Infinity;
   const previousView=new T.Matrix4(),previousProjection=new T.Matrix4();
   return (renderer,scene,camera,sky,perspective,stillKey=null)=>{
     valid.value=0;
     const resolution=ground?RCBSQuality.current.puddles:RCBSQuality.current.glass;
     const width=512*resolution,height=Math.round(width*896/1536);
     if(target&&target.width!==width){
       reflection.value=null;target.dispose();target=null;lastKey=null;
     }
     if(!resolution)return;
     if(!perspective||camera.matrixWorld.elements[ground?13:14]<z+.05)return;
     vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
     if(!ground&&!frustum.setFromProjectionMatrix(vp).intersectsBox(bounds))return;
     const now=performance.now();
     const steady=previousView.equals(camera.matrixWorld)&&previousProjection.equals(camera.projectionMatrix);
     const refreshMs=stillKey===null?(ground?1000/15:100):2000;
     if(target&&steady&&stillKey===lastKey&&now-lastRefresh<refreshMs){
       reflection.value=target.texture;
       valid.value=1;
       return;
     }
     if(!target){
       target=new T.WebGLRenderTarget(width,height,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
       target.texture.encoding=T.sRGBEncoding;
       reflection.value=target.texture;
     }
     eye.matrixWorldInverse.copy(flip).multiply(camera.matrixWorldInverse).multiply(mirror);
     eye.matrixWorld.copy(eye.matrixWorldInverse).invert();
     eye.matrixAutoUpdate=false;
     eye.matrix.copy(eye.matrixWorld);
     eye.projectionMatrix.copy(camera.projectionMatrix);
     // Oblique near plane keeps landside objects out of the reflection.
     plane.setComponents(0,ground?1:0,ground?0:1,-z).applyMatrix4(eye.matrixWorldInverse);
     clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
     const m=eye.projectionMatrix.elements;
     eye.projectionMatrix.multiplyScalar(-1/m[11]);
     eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
     corner.set(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(eye.projectionMatrixInverse);
     const denom=clip.dot(corner);
     if(denom<.0001)return;
     clip.multiplyScalar(2/denom);
     m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w;
     eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
     projector.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
     // Only fragments inside the projected window band can sample this reflection.
     if(!ground){
       const region=bounds.clone().expandByScalar(.12).applyMatrix4(projector.value);
       const y0=Math.max(0,Math.floor((region.min.y+1)*height*.5)-6);
       const y1=Math.min(height,Math.ceil((region.max.y+1)*height*.5)+6);
       target.scissorTest=y1>y0&&region.min.z>=-2;
       target.scissor.set(0,y0,width,Math.max(0,y1-y0));
     }
     const old=renderer.getRenderTarget(),shadow=renderer.shadowMap;
     const auto=shadow.autoUpdate,needs=shadow.needsUpdate,shown=root?.visible;
     origin.copy(sky.position);
     try{
       sky.position.setFromMatrixPosition(eye.matrixWorld);
       if(root)root.visible=false;
       reflection.value=null;
       shadow.autoUpdate=shadow.needsUpdate=false;
       renderer.setRenderTarget(target);
       renderer.render(scene,eye);
       lastKey=stillKey;
       lastRefresh=now;
       previousView.copy(camera.matrixWorld);
       previousProjection.copy(camera.projectionMatrix);
       globalThis.RCBSPerf?.reflection(ground);
       reflection.value=target.texture;
       valid.value=1;
     }finally{
       renderer.setRenderTarget(old);
       shadow.autoUpdate=auto;shadow.needsUpdate=needs;
       if(root)root.visible=shown;sky.position.copy(origin);
     }
   };
 }
 return {install,wear,groundMirror:(tex,valid,vp)=>mirrorPass(null,THREE,tex,valid,vp,1,true)};
})();
