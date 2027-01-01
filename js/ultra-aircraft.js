// Scene-local aircraft rendering. Source geometry, UVs, textures and animations stay shared.
globalThis.RCBSAircraft=(()=>{
 function install(scene,sky,viewer=false){
   const T=THREE,coats=new WeakMap(),lit=[],states=new Map(),puffs=[],jets=[];
   const rain={value:0},wet={value:0},night={value:0};
   const env={airTop:sky.uniforms.zenithCol,airRim:sky.uniforms.horizonCol,
     airLight:sky.uniforms.sunCol,airSun:sky.uniforms.sunDir,airWet:wet,airRain:rain,airNight:night};
   let wx,cam,eye,now=0;
   const airShader=`
     varying vec3 skinXYZ;
     uniform vec3 airTop,airRim,airLight,airSun;
     uniform float airWet,airRain,airNight;
     float skinHash(vec2 q){
       vec3 p=fract(q.xyx*vec3(.1031,.11369,.13787));
       p+=dot(p,p.yzx+19.19);
       return fract((p.x+p.y)*p.z);
     }
   `;
   function windshield(p){
     return ['glazing','b738Glazing'].includes(p.finish)||p.airframePart==='a321V2CockpitGlass'||
       (p.airframePart==='cockpit'&&(!p.measuredPane||p.material===6));
   }
   function finish(source,poly,m,paint,smooth){
     const glass=windshield(poly);
     if(source.transparent||(!glass&&(!source.isMeshStandardMaterial||poly.depthBias)))return source;
     const metal=!paint&&m===2;
     if(!glass&&!metal&&!paint&&poly.finish!=='enamel'&&!(smooth&&m===3))return source;
     if(!glass&&coats.has(source))return coats.get(source);
     const mat=source.isMeshStandardMaterial?source.clone():new T.MeshStandardMaterial({
       color:source.color,vertexColors:source.vertexColors,side:source.side,polygonOffset:source.polygonOffset,
       polygonOffsetFactor:source.polygonOffsetFactor,polygonOffsetUnits:source.polygonOffsetUnits
     });
     // Preserve livery-specific shader changes and copy only the changing lamp intensity.
     const base=source.onBeforeCompile,key=source.customProgramCacheKey();
     const kind=glass?'canopy':metal?'alloy':'enamel';
     mat.customProgramCacheKey=()=>key+'-air-v1-'+kind;
     mat.roughness=glass?.115:metal?.275:.355;
     mat.metalness=glass?.055:metal?.68:.028;
     mat.onBeforeCompile=s=>{
       base.call(source,s);
       Object.assign(s.uniforms,env);
       s.vertexShader='varying vec3 skinXYZ;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nskinXYZ=position;');
       s.fragmentShader=airShader+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
         #include <roughnessmap_fragment>
         vec2 sheet=vec2(skinXYZ.x*4.5,(skinXYZ.y+.4*abs(skinXYZ.z))*6.);
         vec2 coverage=max(fwidth(sheet),vec2(.0001));
         vec2 gap=abs(fract(sheet+.5)-.5)/coverage;
         float resolve=1.-smoothstep(.05,.29,max(coverage.x,coverage.y));
         float line=resolve*(1.-smoothstep(.04,.74,min(gap.x,gap.y)));
         float fastener=resolve*(1.-smoothstep(.04,.25,abs(fract(sheet.y*12.)-.5)))*(1.-smoothstep(.01,.045,abs(fract(sheet.x)-.048)));
         vec2 bead=sheet*vec2(11.,6.);
         float seed=skinHash(floor(bead));
         float drop=airWet*resolve*smoothstep(.61,.89,seed)*(1.-smoothstep(.02,.22,length(fract(bead)-.5)));
         roughnessFactor=clamp(roughnessFactor*(1.-.44*airWet)+.04*seed*resolve-.09*drop,.08,.85);
         ${!glass&&!metal?'diffuseColor.rgb*=1.-.045*line-.072*fastener;':''}
       `).replace('#include <fog_fragment>',`
         vec3 airV=normalize(vViewPosition);
         vec3 reflectedAir=inverseTransformDirection(reflect(-airV,normal),viewMatrix);
         float rim=pow(1.-clamp(abs(dot(normal,airV)),0.,1.),4.);
         vec3 skyColor=mix(airRim,airTop,smoothstep(.0,.88,reflectedAir.y));
         vec2 vaporUV=reflectedAir.xz/(.23+max(.0,reflectedAir.y));
         float bank=sin(vaporUV.x*6.+sin(vaporUV.y*4.))+sin(vaporUV.y*8.-vaporUV.x*3.);
         skyColor=mix(skyColor,airRim*1.12,.38*smoothstep(.2,1.7,bank)*(1.-airNight));
         float skyBreak=smoothstep(-.10,.07,reflectedAir.y);
         vec3 surfaceLight=mix(airRim*vec3(.47,.45,.38),skyColor,skyBreak);
         surfaceLight*=1.-.22*airRain;
         float spec=pow(max(0.,dot(reflectedAir,airSun)),${glass?'460.':'165.'});
         float amount=${glass?'.36+.43*rim':metal?'.19+.38*rim':'.028+.24*rim'}+.056*airWet;
         gl_FragColor.rgb=mix(gl_FragColor.rgb,surfaceLight,amount);
         gl_FragColor.rgb+=airLight*spec*(.31+.29*rim)+vec3(drop*.095);
         #include <fog_fragment>
       `);
     };
     if(source.emissiveMap||source.isMeshStandardMaterial&&glass)lit.push([mat,source]);
     if(!glass)coats.set(source,mat);
     return mat;
   }

   // Rotor centres follow each airframe variant. Use measured exhaust faces when available.
   function anchors(frame){
     const exits=frame.rotors.map(({pivot:[x,y,z]})=>{
       let aft=Infinity,low=Infinity,high=-Infinity;
       for(const p of frame.cleanMesh){
         if(!/exhaust|nacelleRear|coreNozzle/i.test(p.airframePart||''))continue;
         for(const v of p.vertices)if(v[2]*z>0&&Math.abs(v[2]-z)<.28){
           aft=Math.min(aft,v[0]);low=Math.min(low,v[1]);high=Math.max(high,v[1]);
         }
       }
       if(frame.model==='MD-82')return [-2.036,.468,z];
       if(frame.model.startsWith('A321'))return [.245,.305,z];
       return Number.isFinite(aft)?[aft,(low+high)*.5,z]:[x-(frame.model==='ATR 72-600'?.76:.63),y,z];
     });
     return {exits,last:null,roll:false,lights:[]};
   }
   const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
   const c=canvas.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
   for(const [r,a] of [[0,1],[.09,.86],[.24,.38],[.58,.09],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')');
   c.fillStyle=g;c.fillRect(0,0,128,128);
   const glow=new T.CanvasTexture(canvas);
   function lamp(state,i,local,grp,color,size,opacity){
     let light=state.lights[i];
     if(!light){
       light=new T.Sprite(new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
       light.name='Ultra aircraft light';scene.add(light);state.lights[i]=light;
     }
     light.material.color.setHex(color);
     light.material.opacity=opacity;
     light.position.fromArray(local).applyMatrix4(grp.matrix);
     light.scale.setScalar(size);
     light.visible=true;
   }
   // Feathered spill on the local runway datum. The lamp itself follows pitch,
   // but the projected footprint must remain parallel to the pavement.
   const spillGeo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
   // Extended gear coordinates, lens radius, downward and lateral aim (degrees).
   // Photo-based approximations in model units, not photometric specifications.
   const pair=(x,y,z,r,down,out)=>[-1,1].map(side=>[x,y,z*side,r,down,out*side]);
   const fixtures={
     'B737-800':[[2.225,.207,0,.013,5,0]],
     'A321-200':[[2.327,.182,.004,.011,5,0],[2.327,.208,.004,.011,2.8,0,'runway'],
       ...pair(2.322,.176,.028,.009,7,32).map(p=>p.concat('turn'))],
     'ATR 72-600':pair(1.678,.111,.013,.009,4.6,4),
     'MD-82':pair(2.844,.148,.016,.011,4,3)
   };
   const axis=new T.Vector3(0,0,1),aim=new T.Vector3(),toward=new T.Vector3();
   const lensGeo=new T.CircleGeometry(1,16);
   const mountGeo=new T.BoxGeometry(1,1,1),mountMat=new T.MeshStandardMaterial({color:0x657178});
   function noseLights(state,grp,item,mode){
     const af=item.airframe,gear=af.gears?.[0],extension=item.gear??1;
     const lamps=fixtures[af.model==='A321-100'?'A321-200':af.model];
     if(!lamps||!gear||extension<=.75||landingGearPose(gear,extension).travel>.001)return;
     const runway=mode==='runway',dark=night.value;
     state.nose??=[];
     lamps.forEach(([x,y,z,r,down,out,role],i)=>{
       if(role==='runway'&&!runway||role==='turn'&&runway)return;
       let light=state.nose[i];
       if(!light){
         const lens=new T.Mesh(lensGeo,new T.MeshBasicMaterial({color:0xfff6df,toneMapped:false}));
         lens.name='Nose gear light';scene.add(lens);
         const mount=new T.Mesh(mountGeo,mountMat);
         mount.name='Nose light bracket';scene.add(mount);
         light=state.nose[i]={lens,mount};
       }
       const {lens}=light,az=out*Math.PI/180,tilt=down*Math.PI/180;
       const point=gearTransformPoint(gear,[x,y,z],extension);
       lens.position.fromArray(point).applyMatrix4(grp.matrix);
       aim.set(Math.cos(az),-Math.tan(tilt),Math.sin(az)).transformDirection(grp.matrix);
       lens.quaternion.setFromUnitVectors(axis,aim);
       lens.scale.setScalar(r);lens.visible=true;
       const depth=Math.max(.023,x-gear.wheels[0].centre[0]+.004);
       light.mount.position.set(point[0]-depth/2-.005,point[1],point[2]/2).applyMatrix4(grp.matrix);
       light.mount.quaternion.setFromRotationMatrix(grp.matrix);
       light.mount.scale.set(depth,r*1.35,Math.abs(z)+r*1.3);
       light.mount.visible=true;
       if(cam.perspective)toward.setFromMatrixPosition(eye.matrixWorld).sub(lens.position).normalize();
       else toward.setFromMatrixColumn(eye.matrixWorld,2);
       const facing=Math.max(0,toward.dot(aim));
       if(facing>.05)lamp(state,6+i,point,grp,0xffedc3,r*(13+9*dark),(.34+.36*dark)*facing**3);
       if(dark<.01||(!viewer&&!item.groundContact)||aim.y>=-.015)return;
       if(!light.pool){
         light.pool=new T.Mesh(spillGeo,new T.MeshBasicMaterial({
          map:glow,color:0xffe8c1,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
          toneMapped:false,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-6
         }));
         light.pool.name='Taxi light pool';scene.add(light.pool);
       }
       const pool=light.pool,ground=(viewer?item.y:tyreContactHeight)+.001;
       const distance=(ground-lens.position.y)/aim.y;
       if(distance<=0||distance>9)return;
       pool.position.copy(lens.position).addScaledVector(aim,distance);
       pool.rotation.y=-Math.atan2(aim.z,aim.x);
       pool.scale.set(distance*2,1,distance*(role==='turn'?1.15:.76));
       pool.material.opacity=dark*(runway?.61:.45)*(lamps.length===1?1:.65);
       pool.visible=true;
     });
   }
   // Transient smoke and spray stay at the wheel contact point in world coordinates.
   const pool=[];
   function emit(p,side,heading,spray){
     const r=Math.random,life=spray?.38+r()*.48:1.05+r()*.93;
     const speed=spray?.68+r()*1.56:.2+r()*.52;
     const lateral=side*(.06+r()*.32);
     if(puffs.length>=256)return;
     puffs.push({start:now,life,p,spray,r:r(),v:new T.Vector3(
       -Math.cos(heading)*speed-Math.sin(heading)*lateral,
       spray?.2+r()*.55:.28+r()*.52,
       -Math.sin(heading)*speed+Math.cos(heading)*lateral)});
   }
   // Both JT8D trails share a single batch of camera-facing, soft-edged quads.
   function makeSoot(exits){
     const pos=[],uv=[],idx=[],seed=[];
     const count=40;
     for(const [x,y,z] of exits)for(let i=0;i<count;i++){
       const k=pos.length/3;
       for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
         pos.push(x,y,z);uv.push(u,v);seed.push(i/count);
       }
       idx.push(k,k+1,k+2,k,k+2,k+3);
     }
     const geo=new T.BufferGeometry();
     geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
     geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
     geo.setAttribute('seed',new T.Float32BufferAttribute(seed,1));
     geo.setIndex(idx);
     const mat=new T.ShaderMaterial({
       transparent:true,depthWrite:false,
       uniforms:{clock:{value:0},opacityScale:{value:0}},
       vertexShader:`
         attribute float seed;
         uniform float clock,opacityScale;
         varying vec2 q;
         varying float alpha;
         void main(){
           float t=fract(seed+clock*.68);
           float d=t*(3.7+6.3*t);
           float phase=seed*150.79645+position.z*13.;
           vec3 p=position+vec3(-d,.36*t*t+.11*t*sin(phase),.17*t*cos(phase*2.));
           vec4 mv=modelViewMatrix*vec4(p,1.);
           mv.xy+=uv*(.136+1.24*t);
           gl_Position=projectionMatrix*mv;
           q=uv;
           alpha=opacityScale*smoothstep(0.,.05,t)*pow(1.-t,1.6)
             *(.82+.18*sin(phase+clock*3.));
         }`,
       fragmentShader:`
         varying vec2 q;
         varying float alpha;
         void main(){
           float f=max(0.,1.-dot(q,q));
           gl_FragColor=vec4(.013,.012,.011,alpha*f*f);
           #include <encodings_fragment>
         }`
     });
     const mesh=new T.Mesh(geo,mat);
     mesh.name='MD-82 JT8D exhaust';mesh.matrixAutoUpdate=false;
     geo.computeBoundingSphere();geo.boundingSphere.radius+=12;
     scene.add(mesh);
     return mesh;
   }
   function soot(grp,item,state){
     if(item.airframe.model!=='MD-82')return;
     const rpm=item.engineRpm||0,phase=item.flight?.phase;
     const dt=now-state.sootTime;
     // A lagging RPM reference detects spool-up without depending on frame rate.
     if(!(dt>=0&&dt<1))state.slowRpm=rpm;
     else state.slowRpm+=(rpm-state.slowRpm)*(1-Math.exp(-dt/1.1));
     state.sootTime=now;
     if(cam.clay||item.reverse>0||rpm<=10)return;
     if(!viewer&&(!RCBSQuality.current.particles||!['takeoff','air','missed'].includes(phase)))return;
     const power=T.MathUtils.smoothstep(rpm,10,13.4);
     const surge=T.MathUtils.smoothstep(rpm-state.slowRpm,.25,2.5);
     const climb=viewer?1:1-T.MathUtils.smoothstep(item.altFt,400,2500);
     const strength=power*(.135*climb+.14*surge);
     if(strength<.001)return;
     const mesh=state.soot??=makeSoot(state.exits);
     mesh.visible=true;mesh.matrix.copy(grp.matrix);mesh.matrixWorldNeedsUpdate=true;
     mesh.material.uniforms.clock.value=now;
     mesh.material.uniforms.opacityScale.value=strength*(1-.78*night.value);
   }
   function particles(){
     for(let i=puffs.length-1;i>=0;i--){
       const age=now-puffs[i].start;
       if(age<0||age>puffs[i].life)puffs.splice(i,1);
     }
     for(const sprite of pool)sprite.visible=false;
     puffs.forEach(({start,life,p,v,spray,r},i)=>{
       let sprite=pool[i];
       if(!sprite){
         sprite=new T.Sprite(new T.SpriteMaterial({map:glow,depthWrite:false,transparent:true}));
         sprite.name='Ultra wheel mist';scene.add(sprite);pool.push(sprite);
       }
       const age=now-start,t=age/life;
       sprite.visible=cam.perspective&&!cam.clay;
       sprite.position.copy(p).addScaledVector(v,age);
       if(spray)sprite.position.y-=.28*age*age;
       const size=(.11+Math.sqrt(t)*(.78+r))*(spray?.56:1);
       sprite.scale.set(size*1.48,size,size);
       sprite.material.color.setScalar((spray?.78:.91)*(1.-.59*night.value));
       sprite.material.opacity=(spray?.29:.43)*(1.-t)**1.6;
     });
   }
   function begin(time,dark,view,camera){
     if(time<now)puffs.length=0;
     now=time;cam=view;eye=camera;night.value=dark;
     wet.value=wx?.wetness.value||0;rain.value=wx?.shower.value||0;
     for(const [copy,original] of lit)copy.emissiveIntensity=original.emissiveIntensity;
     jets.length=0;
     if(!viewer&&!RCBSQuality.current.particles)puffs.length=0;
     for(const s of states.values()){
       if(s.soot)s.soot.visible=false;
       if(s.nose)for(const n of s.nose)if(n){n.mount.visible=n.lens.visible=false;if(n.pool)n.pool.visible=false;}
       for(const l of s.lights)if(l)l.visible=false;
     }
   }
   function track(grp,item){
     const af=item.airframe,f=item.flight;
     if(!states.has(af))states.set(af,anchors(af));
     const state=states.get(af),spec=landingGearSpecs[af.model];
     const dt=state.last?now-state.last.time:0;
     const distance=state.last?Math.hypot(item.x-state.last.x,item.z-state.last.z):0;
     const rolling=item.groundContact&&f.phase==='roll';
     const touchdown=rolling&&!state.roll&&(f.path?.[0]?.elapsed??0)<.7;
     state.roll=rolling;state.last={x:item.x,z:item.z,time:now};
     if(!cam.perspective||cam.clay||!spec)return;
     soot(grp,item,state);
     const active=!['gate','parked'].includes(f.phase);
     const flash=active&&Math.sin(now*7+flights.indexOf(af)*2.1)>.62;
     const strobe=grp.userData.strobeOn;
     if(af._navPos){
       const [x,y,z]=af._navPos;
       for(const side of [-1,1])lamp(state,side<0?0:1,[x,y,z*side],grp,
         strobe?0xffffff:side<0?0xff3423:0x22ff89,strobe?.46:.205,strobe?1:.27+.54*night.value);
     }
     if(flash&&af._beaconPos)lamp(state,2,af._beaconPos,grp,0xff3618,.36,.68+.28*night.value);
     if(['taxi','approach','roll','takeoff','backtrack'].includes(f.phase)&&item.gear>.75){
       noseLights(state,grp,item,['taxi','backtrack'].includes(f.phase)?'taxi':'runway');
     }
     const moving=dt>0&&dt<1&&distance>.17*dt&&distance<12*dt;
     const spray=moving&&item.groundContact&&wet.value>.1&&distance/dt>.52;
     const density=RCBSQuality.current.particles;
     if(density&&(spray||touchdown)){
       const [x,,z]=spec.main.axle;
       for(const side of [-1,1]){
         const p=new T.Vector3(x,0,z*side).applyMatrix4(grp.matrix);
         p.y=tyreContactHeight+.035;
         if(touchdown)for(let j=0;j<density*5;j++)emit(p,side,item.angle,wet.value>.55);
         if(spray)for(let j=0;j<Math.min(density*3,Math.floor(distance*14.5*density*wet.value+Math.random()));j++)emit(p,side,item.angle,true);
       }
     }
     if(!RCBSQuality.current.heat||item.engineRpm<5)return;
     if(spray&&density&&item.reverse>.85)for(const exit of state.exits){
       const side=Math.sign(exit[2]);
       const p=new T.Vector3(exit[0]+.42,.015,exit[2]+side*.32).applyMatrix4(grp.matrix);
       for(let j=0;j<Math.min(4,Math.floor(distance*24*density*wet.value+Math.random()));j++)
        emit(p,side,item.angle-side*.68,true);
     }
     queueExhaust(grp,item,state);
   }
   function queueExhaust(grp,item,state){
     const af=item.airframe;
     const thrust=T.MathUtils.smoothstep(item.engineRpm,7.2,13.4);
     const plumeLength=T.MathUtils.lerp(.68,1.95,thrust);
     const power=(.14+.86*thrust)*(af.model==='ATR 72-600'?.52:1);
     const deflect=T.MathUtils.smoothstep(item.reverse||0,.45,1);
     for(const exit of state.exits)for(const side of deflect?[-1,1]:[1]){
       const a=new T.Vector3(...exit).applyMatrix4(grp.matrix).applyMatrix4(eye.matrixWorldInverse);
       const b=new T.Vector3(exit[0]+plumeLength*(1.55*deflect-1),exit[1]+plumeLength*(.06+side*.62*deflect),exit[2]+Math.sign(exit[2])*.25*deflect).applyMatrix4(grp.matrix).applyMatrix4(eye.matrixWorldInverse);
       const depth=-a.z;
       const endDepth=-b.z;
       if(!viewer&&(depth<.5||depth>95||endDepth<.35))continue;
       a.applyMatrix4(eye.projectionMatrix);b.applyMatrix4(eye.projectionMatrix);
       if(Math.abs(a.x)>1.3||Math.abs(a.y)>1.3)continue;
       jets.push({a,b,depth,endDepth,power});
     }
   }
   const axes=Array.from({length:4},()=>new T.Vector4()),info=Array.from({length:4},()=>new T.Vector4());
   function end(){
     particles();
     jets.sort((a,b)=>a.depth-b.depth);
     for(let i=0;i<4;i++){
       if(!jets[i]){info[i].set(0,0,0,0);continue;}
       const {a,b,depth,endDepth,power}=jets[i];
       axes[i].set(.5+.5*a.x,.5+.5*a.y,.5+.5*b.x,.5+.5*b.y);
       info[i].set(depth,power,viewer?Math.min(.065,.092*Math.abs(eye.projectionMatrix.elements[5])):Math.min(.027,.105/depth),endDepth);
     }
   }
   function heat(code,params){
     params.exhaustAxis={value:axes};params.exhaustData={value:info};
     return `
       uniform vec4 exhaustAxis[4],exhaustData[4];
       float plumeHash(vec2 p){
         vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
         q+=dot(q,q.yzx+33.33);
         return fract((q.x+q.y)*q.z);
       }
       float plumeNoise(vec2 p){
         vec2 i=floor(p),f=fract(p);
         f=f*f*(3.-2.*f);
         return mix(mix(plumeHash(i),plumeHash(i+vec2(1,0)),f.x),
                    mix(plumeHash(i+vec2(0,1)),plumeHash(i+1.),f.x),f.y);
       }
     `+code.replace('vec2 uv=uvScreen;',`
       vec2 uv=uvScreen,offset=vec2(0.);
       vec2 aspect=vec2(texel.y/texel.x,1.);
       for(int j=0;j<4;j++){
         vec4 jet=exhaustData[j];
         if(jet.y<=0.)continue;
         vec4 ends=exhaustAxis[j];
         vec2 axis=(ends.zw-ends.xy)*aspect;
         float axisLength=length(axis);
         if(axisLength<.001)continue;
         vec2 forward=axis/axisLength,side=vec2(-forward.y,forward.x);
         vec2 local=(uvScreen-ends.xy)*aspect;
         float t=dot(local,forward)/axisLength;
         if(t<=0.||t>=1.)continue;
         float radius=jet.z*(.55+.85*t);
         float crossPlume=dot(local,side)/radius;
         float weight=(1.-smoothstep(.15,1.,abs(crossPlume)))*
           smoothstep(0.,.10,t)*(1.-smoothstep(.18,1.,t))*${viewer?'1.':'exp(-jet.x*.022)'};
         float plumeDepth=mix(jet.x,jet.w,t);
         if(weight>.001&&-pointAt(uvScreen).z>plumeDepth-.035){
           vec2 flow=vec2(t*5.-seconds*(1.8+2.6*jet.y),crossPlume*2.);
           flow+=float(j)*vec2(9.71,4.23);
           vec2 turbulence=vec2(plumeNoise(flow)+.4*plumeNoise(flow*2.19+7.),
             plumeNoise(flow+19.5)+.4*plumeNoise(flow*2.43-11.))-.7;
           offset+=(side*turbulence.x+forward*turbulence.y*.42)*
             weight*jet.y*min(.0034,jet.z*.25)/aspect;
         }
       }
       uv=clamp(uv+offset,vec2(0.),vec2(1.));
     `);

   }
   function preview(grp,item){
     const frame=item.airframe;
     if(!states.has(frame))states.set(frame,anchors(frame));
     const state=states.get(frame);
     soot(grp,item,state);
     if(item.previewHeat&&item.engineRpm>=5)queueExhaust(grp,item,state);
     if(item.previewNose&&item.previewNose!=='off')noseLights(state,grp,item,item.previewNose);
     if(!item.previewLights)return;
     if(!state.tip){
       const half=frame.span*.5;
       let tip,beacon;
       for(const face of frame.cleanMesh){
         if(face.airframePart!=='v2Winglet')for(const vertex of face.vertices){
           if(vertex[2]>=half*.9&&(!tip||vertex[2]>tip[2]+.02||(Math.abs(vertex[2]-tip[2])<=.02&&vertex[0]>tip[0])))tip=vertex;
         }
         if(face.airframePart==='beacon'||face.color==='#671d24')for(const vertex of face.vertices){
           if(vertex[1]>.35&&Math.abs(vertex[2])<.15&&(!beacon||vertex[1]>beacon[1]))beacon=vertex;
         }
       }
       state.tip=frame.model.startsWith('A321')?(frame.variant==='winglet'?[-.451,.619,2.582]:[-.474,.617,2.577]):
         tip||[-frame.length*.12,.42,half];
       state.beacon=beacon||[0,frame.model==='ATR 72-600'?.67:.85,0];
     }
     const [x,y,z]=state.tip;
     lamp(state,0,[x,y,-z],grp,0xff3423,.18,.75);
     lamp(state,1,[x,y,z],grp,0x22ff89,.18,.75);
     if(grp.userData.strobeOn){
       lamp(state,2,[x-.055,y,-z],grp,0xffffff,.4,.92);
       lamp(state,3,[x-.055,y,z],grp,0xffffff,.4,.92);
     }
     if(now%1.02<.19)lamp(state,4,state.beacon,grp,0xff351e,.32,.86);
   }
   function release(af){
     const state=states.get(af);
     if(!state)return;
     if(state.nose)for(const n of state.nose)if(n){scene.remove(n.mount);for(const obj of [n.lens,n.pool])if(obj){scene.remove(obj);obj.material.dispose();}}
     for(const l of state.lights){if(l){scene.remove(l);l.material?.dispose?.();}}
     if(state.soot){scene.remove(state.soot);state.soot.geometry.dispose();state.soot.material.dispose();}
     states.delete(af);
   }
   return {glass:windshield,finish,begin,track,end,heat,preview,release,hasHeat:()=>jets.length>0,weather:uniforms=>{wx=uniforms;}};
 }
 return {install};
})();
