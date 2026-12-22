// Compact-only batches. Source nodes stay in the hierarchy so animations and
// full-quality material updates continue to use their original references.
function createCompactBatches(T,scene,terminal,west,signs,structures){
 const sources=new Map(),drawables=[],updates=[];
 function add(mesh,objects){
  for(const obj of objects)sources.set(obj,obj.layers.mask);
  drawables.push(mesh);
  mesh.visible=false;
  scene.add(mesh);
 }
 function boxes(objects,moving){
  const buckets=new Map();
  for(const obj of objects){
   const g=obj.geometry,m=obj.material;
   if(!obj.isMesh||!m.isMeshStandardMaterial||m.map||m.transparent||!obj.visible)continue;
   const cylinder=g.type==='CylinderGeometry';
   if(!cylinder&&g.type!=='BoxGeometry')continue;
   const p=g.parameters;
   if(cylinder&&(p.radiusTop!==p.radiusBottom||p.openEnded||p.thetaLength!==Math.PI*2))continue;
   const key=[cylinder?p.radialSegments:0,m.roughness,m.metalness,m.side].join('/');
   if(!buckets.has(key))buckets.set(key,[]);
   buckets.get(key).push(obj);
  }
  for(const group of buckets.values()){
   if(group.length<2)continue;
   const sample=group[0],p=sample.geometry.parameters;
   const unit=sample.geometry.type==='BoxGeometry'?new T.BoxGeometry():new T.CylinderGeometry(1,1,1,p.radialSegments);
   const material=sample.material.clone();
   material.color.setScalar(1);
   const total=group.reduce((n,o)=>n+(o.isInstancedMesh?o.count:1),0);
   const batch=new T.InstancedMesh(unit,material,total);
   batch.frustumCulled=false;
   const matrix=new T.Matrix4(),scale=new T.Vector3();
   function sync(){
    let index=0,changed=false;
    for(const obj of group){
     const dims=obj.geometry.parameters;
     if(obj.geometry.type==='BoxGeometry')scale.set(dims.width,dims.height,dims.depth);
     else scale.set(dims.radiusTop,dims.height,dims.radiusBottom);
     for(let i=0;i<(obj.isInstancedMesh?obj.count:1);i++){
      if(obj.isInstancedMesh){
       obj.getMatrixAt(i,matrix);
       matrix.premultiply(obj.matrixWorld);
      }else matrix.copy(obj.matrixWorld);
      matrix.scale(scale);
      const data=batch.instanceMatrix.array;
      for(let k=0;k<16;k++){
       if(data[index*16+k]===Math.fround(matrix.elements[k]))continue;
       batch.setMatrixAt(index,matrix);
       changed=true;
       break;
      }
      index++;
     }
    }
    if(changed)batch.instanceMatrix.needsUpdate=true;
   }
   let j=0;
   for(const obj of group)for(let i=0;i<(obj.isInstancedMesh?obj.count:1);i++)batch.setColorAt(j++,obj.material.color);
   sync();
   if(moving)updates.push(sync);
   add(batch,group);
  }
 }
 // Pack illuminated signs with a gutter. Close views use the original textures.
 function panels(list){
  const groups=new Map();
  for(const obj of list){
   const mat=obj.material;
   if(!obj.visible||obj.isInstancedMesh||obj.geometry.type!=='PlaneGeometry'||!mat.isMeshBasicMaterial||!mat.map||mat.polygonOffset)continue;
   const key=[mat.transparent,mat.depthWrite,mat.alphaTest,mat.toneMapped,mat.side,mat.map.encoding].join('/');
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(obj);
  }
  for(const objects of groups.values()){
   if(objects.length<2)continue;
   const sheet=document.createElement('canvas');
   const cols=Math.ceil(Math.sqrt(objects.length/2)),rows=Math.ceil(objects.length/cols);
   sheet.width=1024;sheet.height=1024;
   const ctx=sheet.getContext('2d'),positions=[],uv=[],colors=[];
   const point=new T.Vector3();
   objects.forEach((obj,i)=>{
    const x=Math.floor(i%cols*1024/cols)+3,y=Math.floor(i/cols)*Math.floor(1024/rows)+3;
    const w=Math.floor(1024/cols)-6,h=Math.floor(1024/rows)-6;
    ctx.drawImage(obj.material.map.image,x,y,w,h);
    const g=obj.geometry;
    for(const j of g.index.array){
     point.fromBufferAttribute(g.attributes.position,j).applyMatrix4(obj.matrixWorld);
     positions.push(point.x,point.y,point.z);
     uv.push((x+w*g.attributes.uv.getX(j))/1024,1-(y+h*(1-g.attributes.uv.getY(j)))/1024);
     colors.push(1,1,1);
    }
   });
   const geom=new T.BufferGeometry();
   geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   const tint=new T.Float32BufferAttribute(colors,3);
   geom.setAttribute('color',tint);
   const mat=objects[0].material.clone();
   mat.vertexColors=true;
   mat.color.setScalar(1);
   mat.map=new T.CanvasTexture(sheet);
   mat.map.encoding=objects[0].material.map.encoding;
   updates.push(()=>{
    objects.forEach((obj,i)=>{
     const c=obj.material.color;
     if(tint.getX(i*6)===Math.fround(c.r)&&tint.getY(i*6)===Math.fround(c.g)&&tint.getZ(i*6)===Math.fround(c.b))return;
     for(let j=i*6;j<i*6+6;j++)tint.setXYZ(j,c.r,c.g,c.b);
     tint.needsUpdate=true;
    });
   });
   add(new T.Mesh(geom,mat),objects);
  }
 }
 // These groups contain non-indexed, world-space site faces only.
 const faces=new Map();
 for(const root of structures){
  for(const mesh of root.children){
   const geo=mesh.geometry;
   if(!mesh.isMesh||!mesh.visible||geo.index||mesh.material.transparent)continue;
   const key=mesh.material.id+'-'+Object.keys(geo.attributes).join(',');
   if(!faces.has(key))faces.set(key,[]);
   faces.get(key).push(mesh);
  }
 }
 for(const list of faces.values()){
  if(list.length<2)continue;
  const geometry=new T.BufferGeometry();
  for(const [name,attr] of Object.entries(list[0].geometry.attributes)){
   const values=new Float32Array(list.reduce((sum,m)=>sum+m.geometry.attributes[name].array.length,0));
   let offset=0;
   for(const mesh of list){
    const src=mesh.geometry.attributes[name].array;
    values.set(src,offset);
    offset+=src.length;
   }
   geometry.setAttribute(name,new T.BufferAttribute(values,attr.itemSize));
  }
  add(new T.Mesh(geometry,list[0].material),list);
 }
 terminal.updateWorldMatrix(true,true);
 const hall=[];
 terminal.traverse(obj=>{if(obj.isMesh&&!obj.isInstancedMesh)hall.push(obj);});
 boxes(hall,true);
 panels(hall);
 if(west){
  west.updateWorldMatrix(true,true);
  panels(west.children.filter(o=>o.isMesh&&!o.isInstancedMesh));
  boxes(west.children.filter(o=>o.isInstancedMesh),false);
 }
 for(const obj of signs)obj.updateWorldMatrix(true,false);
 boxes(signs,false);
 panels(signs);
 // Combine visible patches without submitting instances outside the original frustum.
 const pools=new Map();
 const patches=scene.children.filter(o=>o.isInstancedMesh&&['Windbreak crowns','Infield tussocks'].includes(o.name));
 function poolVisible(frustum){
  for(const entry of pools.values())entry.list.length=0;
  for(const patch of patches){
   if(!patch.visible||!frustum.intersectsObject(patch))continue;
   const key=patch.name+patch.material.id;
   if(!pools.has(key)){
    const capacity=patches.filter(p=>p.name===patch.name).reduce((n,p)=>n+p.instanceMatrix.count,0);
    const mesh=new T.InstancedMesh(patch.geometry,patch.material,capacity);
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
    mesh.frustumCulled=false;
    mesh.receiveShadow=true;
    mesh.name='Compact '+patch.name;
    add(mesh,[]);
    mesh.visible=true;
    pools.set(key,{mesh,list:[],signature:''});
   }
   pools.get(key).list.push(patch);
  }
  for(const entry of pools.values()){
   const {mesh,list}=entry;
   mesh.visible=list.length>0;
   const signature=list.map(p=>p.id+':'+p.count).join(',');
   if(entry.signature===signature)continue;
   entry.signature=signature;
   let index=0;
   for(const patch of list){
    mesh.instanceMatrix.array.set(patch.instanceMatrix.array.subarray(0,patch.count*16),index*16);
    mesh.instanceColor.array.set(patch.instanceColor.array.subarray(0,patch.count*3),index*3);
    index+=patch.count;
   }
   mesh.count=index;
   mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
  }
 }
 for(const patch of patches)sources.set(patch,patch.layers.mask);
 let active=false;
 return (enabled,frustum)=>{
  if(enabled!==active){
   active=enabled;
   for(const [obj,mask] of sources)obj.layers.mask=active?0:mask;
   for(const obj of drawables)obj.visible=active;
  }
  if(!active)return;
  poolVisible(frustum);
  terminal.updateWorldMatrix(true,true);
  for(const update of updates)update();
 };
}