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
       random()<.5?'#667544':'#50633e');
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
   function place(mesh,i,x,y,z,w,h,d,angle,tint){
     pose.position.set(x,y,z);
     pose.scale.set(w,h,d);
     pose.rotation.set(0,angle,0);
     pose.updateMatrix();
     mesh.setMatrixAt(i,pose.matrix);
     mesh.setColorAt(i,tint);
   }
   // Dense interior and a loose fringe of sunlit twigs. Only the interior
   // writes to the shadow atlas so moving tips do not invalidate its cache.
   const hull=new THREE.IcosahedronGeometry(1,1);
   const pos=hull.attributes.position, tint=[];
   for(let i=0;i<pos.count;i++){
     const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
     const k=.78+.21*Math.sin(9*x+5*z)*Math.cos(8*y-3*z);
     pos.setXYZ(i,x*k,y*k,z*k);
     const v=.72+.29*y+.09*Math.sin(16*z+11*x);
     tint.push(v,v,v);
   }
   hull.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
   const cores=batch('Windbreak crowns',hull,new THREE.MeshLambertMaterial({vertexColors:true}),crowns.length,true);
   // Break up the solid silhouette with the same spray texture as the fringe.
   cores.material.emissive.setRGB(.009,.014,.005);
   const atlas=document.createElement('canvas');
   atlas.width=atlas.height=256;
   const g=atlas.getContext('2d');
   for(let b=0;b<42;b++){
     const a=b*2.4,r=48+73*random(),dx=Math.cos(a)*r,dy=Math.sin(a)*r;
     g.strokeStyle='#696b52';g.lineWidth=2;
     g.beginPath();g.moveTo(128,146);g.lineTo(128+dx,128+dy);g.stroke();
     for(let j=0;j<24;j++){
       const t=.27+random()*.73;
       const l=Math.floor(43+random()*47);
       g.fillStyle='hsl(78,18%,'+l+'%)';
       g.beginPath();
       g.ellipse(128+dx*t+random()*24-12,128+dy*t+random()*24-12,4+random()*7,2+random()*3,a+(j%2?1:-1)*.72,0,Math.PI*2);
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
       vec4 bract=texture2D(sprays,fract(leafUV*.87));
       vec4 detail=texture2D(sprays,fract(leafUV*2.35+.37));
       diffuseColor.rgb*=.68+bract.g*bract.a+.78*detail.g*detail.a;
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
   function populateCrowns(twigs){
    crowns.forEach(({x,z,y,rx,rz,ry,color:hex},i)=>{
     const w=rx*siteScale,d=rz*siteScale,angle=random()*6.28;
     color.set(hex).convertSRGBToLinear().multiplyScalar(.82+random()*.46);
     const crownHeight=ry*(.87+.29*random());
     if(!twigs)place(cores,i,siteX(x),y,siteZ(z),w,crownHeight,d,angle,color);
     color.multiplyScalar(2.05);
     for(let j=0;j<3;j++){
       const u=angle+j*2.094,leafHeight=ry*(2.05+random()*.58);
       if(twigs)place(twigs,j*crowns.length+i,siteX(x)+.41*w*Math.sin(u),y+.16*ry,siteZ(z)+.41*d*Math.cos(u),
         w*2.47,leafHeight,d,u,color);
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
       c.save();c.translate(x+256,z);c.scale(rx*1.65,rz*1.65);c.fillRect(-1,-1,2,2);c.restore();
     }
     return sheet;
   }
   const contact=new THREE.CanvasTexture(contactImage(RCBSQuality.compact?512:2048));
   contact.flipY=false;
   function buildFoliage(){
     const twigs=batch('Leaf sprays',new THREE.PlaneGeometry(1,1),
       sway(new THREE.MeshLambertMaterial({map:leafMap,alphaTest:.46,side:THREE.DoubleSide}),.036),crowns.length*3,false);
     const previousSeed=seed;
     seed=crownSeed;
     populateCrowns(twigs);
     seed=previousSeed;
     const result=patches(twigs,64,5);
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
   for(let i=0;i<9;i++){
     const a=2.4*i,x=.63*Math.cos(a),z=.63*Math.sin(a),h=.48+.52*random();
     const dx=.29*Math.sin(a),dz=.29*Math.cos(a); blades.push(x-dx,0,z+dz,x+dx,0,z-dz,x*1.52+.16,h,z*1.52);
     tones.push(.53,.57,.40,.62,.68,.46,1.34,1.32,1.04);
   }
   const tuft=new THREE.BufferGeometry();
   tuft.setAttribute('position',new THREE.Float32BufferAttribute(blades,3));
   tuft.setAttribute('color',new THREE.Float32BufferAttribute(tones,3));
   tuft.setAttribute('uv',new THREE.Float32BufferAttribute(Array.from({length:9},()=>[0,0,1,0,.5,1]).flat(),2));
   tuft.computeVertexNormals();
   const straw=new THREE.Color(.42,.32,.135);
   const grass=batch('Infield tussocks',tuft,sway(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),.32),grassCapacity,false);
   let n=0;
   for(let i=0;i<26000&&n<grassCapacity;i++){
     const cx=30+random()*1600,cz=339+random()*296;
     for(let j=0;j<6&&n<grassCapacity;j++){
       const x=cx+random()*4,z=cz+random()*3;
       if(blocked[4*(Math.floor(z)*2048+Math.floor(x))+3]||Math.abs(z-544.3+.0062*x)<36||
          (z>566&&(x<150||x>1510))||(x<740&&z<443)||(z>575&&x>1320&&x<1490))continue;
       const h=(.025+.036*random()**2)*(1+.18*Math.sin(cx*.34+cz*.28));
       color.setRGB(.14,.19,.061).lerp(straw,.45+.32*Math.sin(cx*.054+cz*.09)+random()*.17);
       place(grass,n++,siteX(x),terrainHeight(x,z)-.002,siteZ(z),.064,h,.059,random()*6.28,color);
     }
   }
   grass.count=n;
   grass.material.emissive.setRGB(.033,.037,.011);
   const patchesBuilt=patches(grass,16,.15);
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
   const stands=patches(cores,64,4);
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
   // Distant crowns share a single camera-facing cutout in compact modes.
   const sprite=new THREE.PlaneGeometry(1.84,1.84);
   const stampMap=document.createElement('canvas');
   stampMap.width=stampMap.height=128;
   const brush=stampMap.getContext('2d');
   const light=brush.createLinearGradient(0,0,0,128);
   light.addColorStop(0,'#ffffff');
   light.addColorStop(1,'#777777');
   brush.fillStyle=light;
   brush.beginPath();
   brush.arc(64,64,51,0,Math.PI*2);
   brush.fill();
   brush.drawImage(atlas,0,0,128,128);
   const card=new THREE.MeshLambertMaterial({map:new THREE.CanvasTexture(stampMap),alphaTest:.43});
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
     const capacity=q.grass>0?(RCBSQuality.compact?8500:85000):0;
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
   return {wind,contact,quality(q,camera,scale,height){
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
     updateFoliage(q);
     for(const mesh of foliage||[]){
       const pixels=density(mesh,camera,scale,height);
       const layers=pixels<5?1:pixels<9?2:3;
       mesh.count=Math.round(mesh.instanceMatrix.count*Math.min(q.leaves,layers)/3);
       mesh.visible=mesh.count>0;
     }
     updateGrass(q);
   }};
 }
 return {install,crown};
})();
