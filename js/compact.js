// Compact assets are built lazily. Full-quality meshes remain available for live switching.
globalThis.RCBSCompact=(()=>{
 function panorama(T){
  const canvas=document.createElement('canvas');
  canvas.width=512;
  canvas.height=128;
  const c=canvas.getContext('2d');
  const sky=c.createLinearGradient(0,0,0,128);
  sky.addColorStop(0,'#466782');
  sky.addColorStop(.52,'#c2d4dd');
  sky.addColorStop(.57,'#87948b');
  sky.addColorStop(1,'#444d52');
  c.fillStyle=sky;
  c.fillRect(0,0,512,128);
  for(let x=0;x<512;x++){
   const y=65+4*Math.sin(x*.12)+3*Math.sin(x*.036)+2*Math.cos(x*.34);
   c.fillStyle='#50645e';
   c.fillRect(x,y,1,77-y);
  }
  for(const x of [30,150,320,435]){
   c.fillStyle='#80898a';
   c.fillRect(x,61,38,14);
   c.fillStyle='#465866';
   c.fillRect(x,64,38,4);
  }
  const tex=new T.CanvasTexture(canvas);
  tex.wrapS=T.RepeatWrapping;
  return tex;
 }
 // Project fixed building footprints onto the airfield once, then soften their edges.
 function bake(T,terminal,sites){
  const sheet=document.createElement('canvas');
  sheet.width=512;
  sheet.height=192;
  const c=sheet.getContext('2d');
  // Keep world-to-UV coverage while reducing compact-only texture storage.
  c.scale(.25,.25);
  c.translate(1024,470.5);
  c.scale(1/siteScale,1/siteScale);
  function point(v,first){
   const h=Math.max(0,v.y-.06);
   c[first?'moveTo':'lineTo'](v.x+.82*h,v.z+.55*h);
  }
  const v=new T.Vector3();
  for(const item of sites){
   if(!/Airfield building|west airfield buildings|Ground equipment shelters/i.test(item.name))continue;
   for(const face of item.mesh){
    c.beginPath();
    face.vertices.forEach((p,i)=>point(v.fromArray(p),i===0));
    c.fill();
   }
  }
  terminal.updateWorldMatrix(true,true);
  const matrix=new T.Matrix4();
  terminal.traverse(mesh=>{
   if(!mesh.isInstancedMesh||!mesh.castShadow||mesh.geometry.type!=='BoxGeometry')return;
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);
    matrix.premultiply(mesh.matrixWorld);
    if(matrix.getMaxScaleOnAxis()<.5)continue;
    for(const y of [-.5,.5]){
     c.beginPath();
     point(v.set(-.5,y,-.5).applyMatrix4(matrix),true);
     point(v.set(.5,y,-.5).applyMatrix4(matrix));
     point(v.set(.5,y,.5).applyMatrix4(matrix));
     point(v.set(-.5,y,.5).applyMatrix4(matrix));
     c.fill();
    }
   }
  });
  const soft=sheet.cloneNode();
  const ctx=soft.getContext('2d');
  ctx.filter='blur(.5px)';
  ctx.drawImage(sheet,0,0);
  sheet.width=sheet.height=0;
  const texture=new T.CanvasTexture(soft);
  texture.flipY=false;
  return texture;
 }
 // Cluster the regular terrain grid. Preserve the shared shoreline and apron boundary.
 function simplify(T,source,regional,mainland){
  const pos=source.attributes.position,k=siteScale/.16;
  const cells=new Map(),indices=[];
  function vertex(i){
   const x=pos.getX(i),z=pos.getZ(i);
   const border=regional&&x>-240*k&&x<252*k&&z>-82*k&&z<130*k;
   // Keep all survey points along the shared water edge (including the western beach up to z~114).
   if(!regional&&z>27.9*k&&z<126*k){
    const shore=siteZ(RCBSCoast.shoreline(x/siteScale+836));
    if(z<=shore+.1*k)return i;
   }
   const step=(mainland?64:regional?(border?3.84:13):z<28*k?3.6:1.92)*k;
   const row=!regional&&z>28*k&&z<65*k?Math.round(z*4/k):Math.round(z/step);
   const key=step+':'+Math.round(x/step)+':'+row;
   if(!cells.has(key))cells.set(key,i);
   return cells.get(key);
  }
  for(let i=0;i<pos.count;i+=3){
   const a=vertex(i),b=vertex(i+1),c=vertex(i+2);
   if(a!==b&&a!==c&&b!==c)indices.push(a,b,c);
  }
  const geo=new T.BufferGeometry();
  for(const [name,attr] of Object.entries(source.attributes))geo.setAttribute(name,attr);
  geo.setIndex(indices);
  return geo;
 }
 function install(T,terminal,sites,materials){
  const environment=panorama(T),shadow=bake(T,terminal,sites);
  const strength={value:.32},wet={value:0};
  const parts=[],groups=new WeakSet();
  const basic=new Map();
  // Low-poly 20-face crown hull for Lite/Mobile (4x fewer triangles than detail=1).
  const lowCrown=new T.IcosahedronGeometry(1,0);
  {
   const pos=lowCrown.attributes.position,tint=[];
   for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const k=.76+.23*Math.sin(9*x+5*z)*Math.cos(8*y-3*z);
    pos.setXYZ(i,x*k,y*k,z*k);
    const top=Math.max(0,Math.min(1,.5+.5*y));
    const ripple=.09*Math.sin(16*z+11*x);
    tint.push(Math.max(.46,.52+.58*top+ripple),Math.max(.56,.64+.50*top+ripple),Math.max(.40,.44+.48*top+ripple));
   }
   lowCrown.setAttribute('color',new T.Float32BufferAttribute(tint,3));
   lowCrown.computeVertexNormals();
  }
  function simple(mat){
   if(basic.has(mat))return basic.get(mat);
   const m=new T.MeshLambertMaterial({color:mat.color,side:mat.side,vertexColors:mat.vertexColors});
   basic.set(mat,m);
   return m;
  }
  function ground(mat,position){
   if(basic.has(mat))return basic.get(mat);
   const m=mat.clone();
   m.customProgramCacheKey=()=>mat.customProgramCacheKey()+'-compact';
   m.onBeforeCompile=s=>{
    mat.onBeforeCompile.call(mat,s);
    s.uniforms.bakedShade={value:shadow};
    s.uniforms.bakedStrength=strength;
    s.uniforms.staticSky={value:environment};
    s.uniforms.staticWet=wet;
    s.fragmentShader='uniform sampler2D bakedShade,staticSky; uniform float bakedStrength,staticWet;\n'+s.fragmentShader.replace('#include <fog_fragment>',`
     vec2 groundUV=${position}.xz/${siteScale.toFixed(6)}+vec2(1024.,470.5);
     float shade=texture2D(bakedShade,groundUV/vec2(2048.,768.)).a;
     ${mat===materials[10]?'':`if(staticWet>.0){
       vec3 reflectedSky=texture2D(staticSky,vec2(groundUV.x*.002,.46+.08*normal.y)).rgb;
       gl_FragColor.rgb=mix(gl_FragColor.rgb,reflectedSky,.18*staticWet);
     }`}
     gl_FragColor.rgb*=1.-shade*bakedStrength;
     #include <fog_fragment>
    `);
   };
   basic.set(mat,m);
   return m;
  }
  function register(group,name){
   if(groups.has(group))return;
   groups.add(group);
   const forest=/Solid forest trees|Western woodland/.test(name);
   group.traverse(obj=>{
    if(!obj.isMesh)return;
    const mat=obj.material,geo=obj.geometry;
    let low=mat,shape=geo,alwaysShape=false;
    if(mat===materials[7]||name==='Coastal relief'){shape=simplify(T,geo,mat===materials[7],name.startsWith('Xiamen'));alwaysShape=mat===materials[7];}
    if(obj.name==='Windbreak crowns'){shape=lowCrown;alwaysShape=true;}
    if([materials[10],materials[13],materials[1],materials[5]].includes(mat))
     low=ground(mat,mat===materials[1]?'vCPos':mat===materials[5]?'vRPos':'vGPos');
    else if((forest||/Airfield building|shelters/.test(name))&&mat.isMeshStandardMaterial&&!mat.map)low=simple(mat);
    if(forest||low!==mat||shape!==geo)parts.push({obj,mat,geo,low,shape,forest,alwaysShape});
   });
  }
  terminal.traverse(obj=>{
   if(!obj.isInstancedMesh||!obj.userData.staticTerminal)return;
   const mat=obj.material,geo=obj.geometry;
   const glass=mat.customProgramCacheKey().endsWith('-glass');
   const low=glass?new T.MeshBasicMaterial({map:environment,color:0xc3d2da,side:mat.side}):simple(mat);
   if(glass)low.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(map,vec2(vUv.x,.32+.4*vUv.y)).rgb,.64);');
   };
   let shape=geo;
   if(geo.type==='CylinderGeometry')shape=new T.CylinderGeometry(1,1,1,5);
   parts.push({obj,mat,geo,low,shape});
  });
  let wasEnabled=false;
  return {register,update(enabled,overview,daylight){
   if(!enabled&&!wasEnabled)return;
   wasEnabled=enabled;
   strength.value=.32*daylight;
   wet.value=daylight*Math.min(1,Math.abs(Number(document.getElementById('ultra-rain').value)));
   for(const {obj,mat,geo,low,shape,forest,alwaysShape} of parts){
    if(enabled)obj.material=low;
    else if(obj.material===low)obj.material=mat;
    obj.geometry=enabled&&(overview||alwaysShape)?shape:geo;
    if(forest)obj.visible=!(enabled&&overview);
    if(low.isMeshBasicMaterial&&low.map===environment)low.color.setHex(0xc3d2da).multiplyScalar(.12+.88*daylight);
   }
  }};
 }
 return {install};
})();