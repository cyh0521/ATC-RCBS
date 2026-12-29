// Geometry collected while the normal site builder evaluates the forest layout.
globalThis.RCBSVegetation=(()=>{
 const crowns=[];
 function crown(x,z,y,rx,rz,ry,color){
   crowns.push({x,z,y,rx,rz,ry,color});
 }
 function install(scene){
   if(globalThis.ATCDiagnostics?.disabled('vegetation')){
     const contact=new THREE.DataTexture(new Uint8Array([0,0,0,0]),1,1,THREE.RGBAFormat);
     contact.needsUpdate=true;
     return {wind:{value:0},contact,quality(){}};
   }
   let seed=918273;
   const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
   // Grow the lower layer inside existing stands, away from paved strips.
   const forest=crowns.slice();
   for(const tree of forest){
     if(tree.y<.5||tree.z>480||tree.x<0||tree.x>1672||random()>.36)continue;
     const x=tree.x+random()*5-2.5,z=tree.z+random()*5-2.5;
     const h=.31+random()**2*1.14;
     crown(x,z,terrainHeight(x,z)+h*.67,2+random()*4,2+random()*3,h,
       random()<.6?'#4d6d52':'#5b7a44');
   }
   const wind={value:0};
   const pose=new THREE.Object3D(), color=new THREE.Color();
   function batch(name,geometry,material,count,cast){
     const mesh=new THREE.InstancedMesh(geometry,material,count);
     mesh.name=name;
     mesh.receiveShadow=true;
     mesh.castShadow=cast;
     mesh.frustumCulled=false; // r128 bounds omit instance transforms
     scene.add(mesh);
     return mesh;
   }
   function place(mesh,i,x,y,z,w,h,d,angle,tint,tilt=0){
     pose.position.set(x,y,z);
     pose.scale.set(w,h,d);
     pose.rotation.set(tilt,angle,0,'YXZ');
     pose.updateMatrix();
     mesh.setMatrixAt(i,pose.matrix);
     mesh.setColorAt(i,tint);
   }
   // Dense interior and a loose fringe of sunlit twigs. Only the interior
   // writes to the shadow atlas so moving tips do not invalidate its cache.
   const hull=new THREE.IcosahedronGeometry(1,RCBSQuality.compact?0:1);
   const pos=hull.attributes.position, tint=[];
   for(let i=0;i<pos.count;i++){
     const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
     const k=.76+.23*Math.sin(9*x+5*z)*Math.cos(8*y-3*z);
     pos.setXYZ(i,x*k,y*k,z*k);
     const top=Math.max(0,Math.min(1,.5+.5*y));
     const ripple=.09*Math.sin(16*z+11*x);
     // Warm sunlit upper crown vs cool sage-green shaded underside (authentic coastal Casuarina).
     const r=Math.max(.46,.52+.58*top+ripple);
     const g=Math.max(.56,.64+.50*top+ripple);
     const b=Math.max(.50,.58+.38*top+ripple*.7);
     tint.push(r,g,b);
   }
   hull.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
   const cores=batch('Windbreak crowns',hull,new THREE.MeshLambertMaterial({vertexColors:true}),crowns.length,true);
   // Subtle cool-sage ambient scatter in daylight only (scaled by sunlight factor so trees never glow at night).
   const coreEmissive=new THREE.Color(.020,.038,.022);
   const sprayEmissive=new THREE.Color(.016,.032,.018);
   const cardEmissive=new THREE.Color(.018,.034,.020);
   const grassEmissive=new THREE.Color(.024,.028,.009);
   let dayFactor=0;
   cores.material.emissive.setRGB(0,0,0);
   const atlas=document.createElement('canvas');
   atlas.width=atlas.height=512;
   const g=atlas.getContext('2d');
   // Pass 1: slender woody twigs radiating from the lower center.
   for(let b=0;b<28;b++){
     const a=b*2.39996,r=85+135*random(),dx=Math.cos(a)*r,dy=Math.sin(a)*r;
     g.strokeStyle='#685c4b';g.lineWidth=2.5+random()*2.2;
     g.beginPath();g.moveTo(256,296);g.lineTo(256+dx,256+dy);g.stroke();
   }
   // Pass 2: shaded back-layer feathery foliage volume (cool sage tint, kept bright for instanceColor tinting).
   for(let c=0;c<32;c++){
     const a=c*2.39996+random()*.35,rad=Math.sqrt(random())*170;
     const cx=256+Math.cos(a)*rad,cy=260+Math.sin(a)*rad*.92;
     for(let j=0;j<9;j++){
       const lx=cx+(random()-.5)*46,ly=cy+(random()-.5)*42;
       const l=Math.floor(40+random()*14);
       g.fillStyle='hsl('+(124+Math.floor(random()*16))+',15%,'+l+'%)';
       g.beginPath();
       g.ellipse(lx,ly,11+random()*13,6+random()*8,random()*Math.PI,0,Math.PI*2);
       g.fill();
     }
   }
   // Pass 3: drooping feathery Casuarina needle sprays + fine broadleaf clusters.
   for(let c=0;c<58;c++){
     const a=c*2.39996+random()*.45,rad=Math.sqrt(random())*186;
     const cx=256+Math.cos(a)*rad,cy=244+Math.sin(a)*rad*.90;
     const l=Math.floor(56+random()*18);
     g.strokeStyle='hsl('+(116+Math.floor(random()*20))+',17%,'+l+'%)';
     g.lineWidth=1.4+random()*1.4;
     for(let k=0;k<11;k++){
       const fan=(k/10-.5)*2.1+(random()-.5)*.35;
       const len=18+random()*24;
       const ex=cx+Math.sin(fan)*len,ey=cy+Math.abs(Math.cos(fan*.7))*len*.85+6;
       g.beginPath();
       g.moveTo(cx+(random()-.5)*14,cy+(random()-.5)*12);
       g.quadraticCurveTo((cx+ex)*.5,cy+len*.25,ex,ey);
       g.stroke();
     }
     // Small mixed broadleaf tufts between needle sprays.
     g.fillStyle='hsl('+(102+Math.floor(random()*18))+',18%,'+(l+4)+'%)';
     for(let j=0;j<5;j++){
       g.beginPath();
       g.ellipse(cx+(random()-.5)*34,cy+(random()-.5)*30,7+random()*8,3.5+random()*4.5,random()*Math.PI,0,Math.PI*2);
       g.fill();
     }
   }
   // Pass 4: sunlit warm olive-gold needle tips & leaf highlights biased toward upper crown.
   for(let c=0;c<40;c++){
     const a=c*2.39996+random()*.5,rad=Math.sqrt(random())*174;
     const cx=256+Math.cos(a)*rad,cy=212+Math.sin(a)*rad*.80;
     const l=Math.floor(74+random()*18);
     g.strokeStyle='hsl('+(84+Math.floor(random()*18))+',22%,'+l+'%)';
     g.lineWidth=1.2+random()*1.1;
     for(let k=0;k<7;k++){
       const fan=(k/6-.5)*1.9;
       const len=12+random()*16;
       g.beginPath();
       g.moveTo(cx+(random()-.5)*18,cy+(random()-.5)*14);
       g.lineTo(cx+Math.sin(fan)*len,cy+Math.abs(Math.cos(fan*.7))*len*.8+3);
       g.stroke();
     }
     g.fillStyle='hsl('+(82+Math.floor(random()*16))+',22%,'+l+'%)';
     for(let j=0;j<4;j++){
       g.beginPath();
       g.ellipse(cx+(random()-.5)*28,cy+(random()-.5)*24,5+random()*7,3+random()*4,random()*Math.PI,0,Math.PI*2);
       g.fill();
     }
   }
   const leafMap=new THREE.CanvasTexture(atlas);
   cores.material.onBeforeCompile=s=>{
     s.uniforms.sprays={value:leafMap};
     s.fragmentShader='uniform sampler2D sprays; varying vec3 crownLocal;\n'+s.fragmentShader;
     s.vertexShader='varying vec3 crownLocal;\n'+s.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       crownLocal=position+instanceMatrix[3].xyz;
     `);
     s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       vec2 leafUV=crownLocal.xy+vec2(.46,-.52)*crownLocal.z;
       vec4 bract=texture2D(sprays,fract(leafUV*.78));
       vec4 detail=texture2D(sprays,fract(leafUV*2.1+.37));
       diffuseColor.rgb*=.68+bract.g*bract.a*.76+.52*detail.g*detail.a;
     `);
   };
   function sway(mat,amount){
     mat.customProgramCacheKey=()=> 'rcbs-wind-'+amount;
     mat.onBeforeCompile=s=>{
       s.uniforms.windTime=wind;
       s.vertexShader='uniform float windTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
         #include <begin_vertex>
         vec2 root=instanceMatrix[3].xz;
         ${amount>.1?'transformed*=1.-smoothstep(25.,82.,distance(cameraPosition.xz,root));':''}
         float phase=dot(root,vec2(.68,.32))+windTime;
         transformed.x+=${amount}*uv.y*uv.y*(sin(phase)+.42*sin(phase*2.3));
       `);
       s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`
         #include <alphatest_fragment>
         diffuseColor.a=1.;
       `);
     };
     return mat;
   }
   // Keep the small shared leaf atlas for crowns, but allocate fringe instances on demand.
   const crownSeed=seed;
   const sprayLayers=4;
   function populateCrowns(twigs){
    const crownBoost=1.4,crownUnit=.16*crownBoost;
    crowns.forEach(({x,z,y,rx,rz,ry,color:hex},i)=>{
     const w=rx*crownUnit,d=rz*crownUnit,angle=random()*6.28;
     color.set(hex).convertSRGBToLinear().multiplyScalar(.82+random()*.42);
     const crownHeight=ry*crownBoost*(.86+.28*random());
     if(!twigs)place(cores,i,siteX(x),y,siteZ(z),w,crownHeight,d,angle,color);
     color.multiplyScalar(1.65);
     // Keep leaf spray cards near-square so foliage puffs never stretch into vertical strips.
     const leafW=w*2.15;
     const leafH=Math.min(leafW*1.12,Math.max(leafW*.82,crownHeight*2.05));
     for(let j=0;j<3;j++){
       const u=angle+j*2.094;
       if(twigs)place(twigs,j*crowns.length+i,siteX(x)+.46*w*Math.sin(u),y+.10*crownHeight,siteZ(z)+.46*d*Math.cos(u),
         leafW,leafH*(.92+.18*random()),d,u,color,-.14);
     }
     // Fourth layer: tilted upper crown cap visible from elevated takeoff/landing angles and apron close-ups.
     if(twigs){
       color.multiplyScalar(1.10);
       place(twigs,3*crowns.length+i,siteX(x),y+.48*crownHeight,siteZ(z),
         leafW*1.04,leafW*.96,d,angle+1.05,color,-.54);
     }
    });
   }
   populateCrowns(null);
   function contactImage(width){
     const sheet=document.createElement('canvas');
     sheet.width=width;sheet.height=width*768/2048;
     const c=sheet.getContext('2d');
     c.scale(width/2048,width/2048);
     const stamp=c.createRadialGradient(0,0,0,0,0,1);
     stamp.addColorStop(0,'rgba(0,0,0,.53)');stamp.addColorStop(1,'rgba(0,0,0,0)');
     c.fillStyle=stamp;
     for(const {x,z,rx,rz} of crowns){
       c.save();c.translate(x+256,z);c.scale(rx*1.45,rz*1.45);c.fillRect(-1,-1,2,2);c.restore();
     }
     return sheet;
   }
   const contact=new THREE.CanvasTexture(contactImage(RCBSQuality.compact?512:2048));
   contact.flipY=false;
   function buildFoliage(){
     const sprayMat=sway(new THREE.MeshLambertMaterial({map:leafMap,alphaTest:.34,side:THREE.DoubleSide}),.036);
     sprayMat.emissive.copy(sprayEmissive).multiplyScalar(dayFactor);
     globalThis.RCBSCoast?.applyAerial?.(sprayMat);
     const twigs=batch('Leaf sprays',new THREE.PlaneGeometry(1,1),sprayMat,crowns.length*sprayLayers,false);
     const previousSeed=seed;
     seed=crownSeed;
     populateCrowns(twigs);
     seed=previousSeed;
     const result=patches(twigs,64*(siteScale/.16),5);
     twigs.geometry.dispose();
     return result;
   }
   function buildGrass(grassCapacity){
   // Rasterize the actual airfield polygons with a shoulder allowance.
   const mask=document.createElement('canvas');
   mask.width=2048;mask.height=768;
   const ctx=mask.getContext('2d',{willReadFrequently:true});
   ctx.lineWidth=4;
   for(const group of siteGroups){
     if(group.name==='Coastal relief'||/forest|woodland|village/i.test(group.name))continue;
     for(const f of group.mesh){
       if(f.material!==13&&f.material!==5&&f.material!==1)continue;
       ctx.beginPath();
       for(const [x,,z] of f.vertices)ctx.lineTo(x/siteScale+836,z/siteScale+470.5);
       ctx.closePath();ctx.fill();ctx.stroke();
     }
   }
   const blocked=ctx.getImageData(0,0,2048,768).data;
   mask.width=mask.height=0;
   const blades=[],tones=[];
   for(let i=0;i<7;i++){
     const a=2.39996*i,x=.56*Math.cos(a),z=.56*Math.sin(a),h=.52+.54*random();
     const dx=.32*Math.sin(a),dz=.32*Math.cos(a);
     blades.push(x-dx,0,z+dz,x+dx,0,z-dz,x*1.58+.14,h,z*1.58);
     tones.push(.42,.48,.32,.48,.55,.36,1.22,1.28,.96);
   }
   const tuft=new THREE.BufferGeometry();
   tuft.setAttribute('position',new THREE.Float32BufferAttribute(blades,3));
   tuft.setAttribute('color',new THREE.Float32BufferAttribute(tones,3));
   tuft.setAttribute('uv',new THREE.Float32BufferAttribute(Array.from({length:7},()=>[0,0,1,0,.5,1]).flat(),2));
   tuft.computeVertexNormals();
   const straw=new THREE.Color(.38,.30,.13);
   const grassMat=sway(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),.32);
   globalThis.RCBSCoast?.applyAerial?.(grassMat);
   const grass=batch('Infield tussocks',tuft,grassMat,grassCapacity,false);
   let n=0;
   const priorityCount=Math.floor(grassCapacity*.72);
   for(let i=0;i<26000&&n<grassCapacity;i++){
     // Focus 72% of tufts near apron, parallel taxiway N, links A-D, and runway shoulders.
     const nearOps=n<priorityCount;
     const cx=nearOps?(680+random()*970):(30+random()*1600);
     const cz=nearOps?(245+random()*355):(339+random()*296);
     for(let j=0;j<6&&n<grassCapacity;j++){
       const x=cx+random()*4,z=cz+random()*3;
       if(blocked[4*(Math.floor(z)*2048+Math.floor(x))+3]||Math.abs(z-544.3+.0062*x)<17||
          (z>566&&(x<150||x>1510))||(x<740&&z<443)||(z>575&&x>1320&&x<1490))continue;
       const h=(.024+.034*random()**2)*(1+.18*Math.sin(cx*.34+cz*.28));
       color.setRGB(.12,.15,.052).lerp(straw,.42+.30*Math.sin(cx*.054+cz*.09)+random()*.16);
       place(grass,n++,siteX(x),terrainHeight(x,z)-.002,siteZ(z),.068,h,.062,random()*6.28,color);
     }
   }
   grass.count=n;
   grass.material.emissive.copy(grassEmissive).multiplyScalar(dayFactor);
   const patchesBuilt=patches(grass,16*(siteScale/.16),.15);
   grass.geometry.dispose();
   return patchesBuilt;
   }
   // r128 does not compute aggregate instance bounds. Group nearby instances
   // so each camera and shadow pass can reject whole patches before drawing.
   function patches(source,size,padding){
     const bins=new Map(),matrix=new THREE.Matrix4(),point=new THREE.Vector3();
     for(let i=0;i<source.count;i++){
       source.getMatrixAt(i,matrix);
       point.setFromMatrixPosition(matrix);
       const key=Math.floor(point.x/size)+','+Math.floor(point.z/size);
       if(!bins.has(key))bins.set(key,{indices:[],box:new THREE.Box3()});
       const bin=bins.get(key);
       bin.indices.push(i);
       bin.box.expandByPoint(point);
     }
     scene.remove(source);
     return Array.from(bins.values(),({indices,box})=>{
       const geometry=source.geometry.clone();
       geometry.boundingSphere=box.expandByScalar(padding).getBoundingSphere(new THREE.Sphere());
       const mesh=batch(source.name,geometry,source.material,indices.length,source.castShadow);
       mesh.frustumCulled=true;
       indices.forEach((i,j)=>{
         source.getMatrixAt(i,matrix);
         source.getColorAt(i,color);
         mesh.setMatrixAt(j,matrix);
         mesh.setColorAt(j,color);
       });
       return mesh;
     });
   }
   // Preserve the same world bounds and instance colours for both crown meshes.
   const stands=patches(cores,64*(siteScale/.16),4);
   const distant=new THREE.IcosahedronGeometry(.85,0);
   const farTint=[];
   const vertices=distant.attributes.position;
   for(let i=0;i<vertices.count;i++){
     const shade=.72+.34*vertices.getY(i);
     farTint.push(shade,shade,shade);
   }
   distant.setAttribute('color',new THREE.Float32BufferAttribute(farTint,3));
   const eye=new THREE.Vector3();
   for(const mesh of stands){
     const low=distant.clone();
     low.boundingSphere=mesh.geometry.boundingSphere;
     mesh.userData.nearCrown=mesh.geometry;
     mesh.userData.farCrown=low;
   }
   // Estimate pixels per scene unit, keeping the foreground edge of a patch detailed.
   function density(mesh,camera,scale,height){
     if(camera.isOrthographicCamera)return scale;
     const sphere=mesh.geometry.boundingSphere;
     const distance=Math.max(1,eye.distanceTo(sphere.center)-sphere.radius*.55);
     return height*1.02/distance;
   }
   // Distant crowns share a single camera-facing organic leafy cutout in compact modes.
   const sprite=new THREE.PlaneGeometry(1.92,1.92);
   const stampMap=document.createElement('canvas');
   stampMap.width=stampMap.height=256;
   const brush=stampMap.getContext('2d');
   brush.drawImage(atlas,0,0,256,256);
   brush.globalCompositeOperation='source-atop';
   const light=brush.createLinearGradient(0,18,0,238);
   light.addColorStop(0,'rgba(255,255,245,0.42)');
   light.addColorStop(0.55,'rgba(255,255,255,0.12)');
   light.addColorStop(1,'rgba(24,36,24,0.38)');
   brush.fillStyle=light;
   brush.fillRect(0,0,256,256);
   brush.globalCompositeOperation='source-over';
   const card=new THREE.MeshLambertMaterial({map:new THREE.CanvasTexture(stampMap),alphaTest:.34});
   card.emissive.setRGB(0,0,0);
   card.onBeforeCompile=shader=>{
     shader.vertexShader=shader.vertexShader
       .replace('#include <defaultnormal_vertex>',`
       #include <defaultnormal_vertex>
       transformedNormal=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));
     `)
       .replace('#include <project_vertex>',`
       vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
       mvPosition.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
       gl_Position=projectionMatrix*mvPosition;
     `);
     shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
       #include <alphatest_fragment>
       diffuseColor.a=1.;
     `);
   };
   for(const mesh of stands){
     const plane=sprite.clone();
     plane.boundingSphere=mesh.geometry.boundingSphere;
     mesh.userData.card=plane;
   }
   let foliage=null;
   function releasePatches(meshes){
     const material=meshes?.[0]?.material;
     for(const mesh of meshes||[]){
       scene.remove(mesh);
       mesh.dispose?.();
       mesh.geometry.dispose();
     }
     material?.dispose();
   }
   function updateFoliage(q){
     if(q.leaves>0&&!foliage)foliage=buildFoliage();
     if(!q.leaves&&foliage){releasePatches(foliage);foliage=null;}
     const width=RCBSQuality.compact?512:2048;
     if(contact.image.width!==width){
       const previous=contact.image;
       contact.dispose();
       contact.image=contactImage(width);
       contact.needsUpdate=true;
       previous.width=previous.height=0;
     }
   }
   let turf=null, turfCapacity=0;
   function updateGrass(q){
     const capacity=q.grass>0?(RCBSQuality.compact?6500:48000):0;
     if(capacity!==turfCapacity){
       // Release the old allocation before building its replacement.
       const material=turf?.[0]?.material;
       for(const mesh of turf||[]){
         scene.remove(mesh);
         mesh.dispose?.();
         mesh.geometry.dispose();
       }
       material?.dispose();
       turf=null;
       turfCapacity=0;
       if(capacity){
         turf=buildGrass(capacity);
         turfCapacity=capacity;
       }
     }
     const fraction=Math.min(1,q.grass/(RCBSQuality.compact?10:100));
     for(const mesh of turf||[]){
       mesh.count=Math.round(mesh.instanceMatrix.count*fraction);
       mesh.visible=mesh.count>0;
     }
   }
   function setDaylight(factor){
     dayFactor=Math.max(0,Math.min(1,factor));
     cores.material.emissive.copy(coreEmissive).multiplyScalar(dayFactor);
     card.emissive.copy(cardEmissive).multiplyScalar(dayFactor);
     if(foliage?.[0]?.material)foliage[0].material.emissive.copy(sprayEmissive).multiplyScalar(dayFactor);
     if(turf?.[0]?.material)turf[0].material.emissive.copy(grassEmissive).multiplyScalar(dayFactor);
   }
   return {wind,contact,daylight:setDaylight,quality(q,camera,scale,height){
     if(globalThis.RCBSCoast?.applyAerial&&!card.userData?.__rcbsAerialApplied){
       globalThis.RCBSCoast.applyAerial(card);
     }
     eye.setFromMatrixPosition(camera.matrixWorld);
     for(const mesh of stands){
       const data=mesh.userData;
       const pixels=density(mesh,camera,scale,height);
       // Hysteresis prevents repeated mesh switches while panning.
       const compact=RCBSQuality.compact;
       if(compact&&pixels<(mesh.geometry===data.card?19:16)){
         mesh.geometry=data.card;
         mesh.material=card;
       }else{
         mesh.material=cores.material;
         if(compact||pixels<8)mesh.geometry=data.farCrown;
         else if(pixels>9.5||mesh.geometry===data.card)mesh.geometry=data.nearCrown;
       }
     }
     // Layer-major leaf order keeps coverage uniform across every stand.
     // Layer 4 (angled upper crown cap) only activates at close range on high leaf settings.
     updateFoliage(q);
     const maxLayers=q.leaves>=3?sprayLayers:q.leaves;
     for(const mesh of foliage||[]){
       const pixels=density(mesh,camera,scale,height);
       const layers=pixels<5?1:pixels<9?2:pixels<14?3:4;
       mesh.count=Math.round(mesh.instanceMatrix.count*Math.min(maxLayers,layers)/sprayLayers);
       mesh.visible=mesh.count>0;
     }
     updateGrass(q);
   }};
 }
 return {install,crown};
})();
