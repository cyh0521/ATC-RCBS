// Blender coordinates in metres. Keep one shared geometry per moving assembly.
const crewMeshFactories = new WeakMap();
function groundCrewMeshes(model) {
 if (crewMeshFactories.has(model)) return crewMeshFactories.get(model);
 const parts = new Map();

 const material = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72});

 const uniform = new THREE.MeshStandardMaterial({
  vertexColors:true,roughness:.91,side:THREE.DoubleSide
 });

 const skinMaterial=uniform.clone();
 skinMaterial.skinning=true;

 function decodePart(name) {
  const source = model[name];
  if (!source || !source.vertices || parts.has(name)) return;
  const rawV = atob(source.vertices);
  const bytes = new Uint8Array(rawV.length);
  for (let i=0; i<rawV.length; i++) bytes[i] = rawV.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  const positions = new Float32Array(bytes.length/4);
  const normals = new Int8Array(positions.length);
  const colors = new Uint8Array(positions.length);
  for (let i=0; i<positions.length; i++) {
   const start = Math.floor(i/3)*12, axis = i%3;
   positions[i] = view.getInt16(start+2*axis,true)/5000;
   normals[i] = view.getInt8(start+6+axis);
   colors[i] = bytes[start+9+axis];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3,true));
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3,true));
  const rawI = atob(source.indices);
  const indices = new Uint8Array(rawI.length);
  for (let i=0; i<rawI.length; i++) indices[i] = rawI.charCodeAt(i);
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices.buffer),1));
  if (source.weights) {
   const rawW = atob(source.weights);
   const weights = new Uint8Array(rawW.length);
   for (let i=0; i<rawW.length; i++) weights[i] = rawW.charCodeAt(i);
   const skinIndices = new Uint16Array(weights.length*4);
   const skinWeights = new Float32Array(weights.length*4);
   for (let i=0; i<weights.length; i++) {
    skinIndices[i*4+1]=1;
    skinWeights[i*4+1]=weights[i]/255;
    skinWeights[i*4]=1-skinWeights[i*4+1];
   }
   geometry.setAttribute('skinIndex',new THREE.BufferAttribute(skinIndices,4));
   geometry.setAttribute('skinWeight',new THREE.BufferAttribute(skinWeights,4));
  }
  // Free the large Base64 payloads as soon as BufferGeometry is built.
  source.vertices = '';
  source.indices = '';
  if (source.weights) source.weights = '';
  parts.set(name,geometry);
 }

 function mesh(name) {
  const source = model[name];
  if (!source.vertices && !parts.has(name)) {
   const pivot=new THREE.Group();
   pivot.position.fromArray(source.origin);
   return pivot;
  }
  decodePart(name);
  const person = ['Driver','HeadPivot','Eyes'].includes(name) || model.Guide;
  const obj = parts.get(name)?.attributes?.skinWeight
   ? new THREE.SkinnedMesh(parts.get(name),skinMaterial)
   : new THREE.Mesh(parts.get(name),person ? uniform : material);
  obj.position.fromArray(model[name].origin);
  obj.castShadow = obj.receiveShadow = true;
  return obj;
 }
 let warming = false;
 mesh.warm = () => {
  if (warming) return;
  warming = true;
  const pending = Object.keys(model).filter(k => model[k]?.vertices && !parts.has(k));
  const step = () => {
   const start = performance.now();
   while (pending.length && performance.now() - start < 4) decodePart(pending.shift());
   if (pending.length) setTimeout(step, 32);
  };
  if (pending.length) setTimeout(step, 32);
 };
 crewMeshFactories.set(model, mesh);
 return mesh;
}
globalThis.warmGroundCrewModel = model => {
 if (model && typeof THREE !== 'undefined') groundCrewMeshes(model).warm();
};

function bindCrewArm(mesh,side,body,upper,lower) {
 const arm=mesh('ArmSkin'+side);
 const shoulderBone=new THREE.Bone(), elbowBone=new THREE.Bone();
 upper.add(shoulderBone);
 lower.add(elbowBone);
 body.add(arm);
 body.updateWorldMatrix(true,true);
 arm.bind(new THREE.Skeleton([shoulderBone,elbowBone]));
 arm.frustumCulled=false;
}

function crewHead(mesh,body) {
 const head=mesh('HeadPivot'), eyes=mesh('Eyes');
 const rest=head.position.z;
 body.add(head);
 head.add(eyes);
 return (time,yaw,pitch)=>{
  head.position.z=rest+.005*Math.sin(time*2);
  head.rotation.z=yaw;
  head.rotation.y=pitch;
  eyes.visible=time%4.37>.13;
 };
}

function buildGroundTug(scene,mesh,scale) {
  const vehicle = new THREE.Group();
  vehicle.name = 'Pushback tug';
  vehicle.scale.setScalar(scale);
  const body = mesh('Tug root'), bar = mesh('Towbar');
  body.rotation.x = -Math.PI/2;
  const controls=mesh('Steering');
  body.add(bar,mesh('Driver'),controls);
  for (const side of [-1,1]) bindCrewArm(mesh,side,body,body,controls);
  const look=crewHead(mesh,body);
  const wheels = ['Steer','Steer.001','Axle','Axle.001'].map(mesh);
  for(const wheel of wheels) wheel.rotation.order='ZYX';
  body.add(...wheels);
  vehicle.add(body);
  scene.add(vehicle);
  return {vehicle,bar,wheels,controls,look};
}

function createPushbackFleet(scene) {
 const vehicles = new Map();
 const column=new THREE.Vector3(Math.sin(.48),0,Math.cos(.48));
 const unit = 1/7.2;
 let mesh = null;
 function place(truck,flight,time,inView) {
  const job = flight.tug;
  const released = job.release !== undefined;
  const [px,pz] = released ? job.end : flight.position;
  const angle = released ? job.heading : flight.heading;
  const [ax,ay,az] = landingGearSpecs[flight.model].nose.axle;
  const dx=Math.cos(angle), dz=Math.sin(angle);
  const noseX=siteX(px)+ax*dx-az*dz, noseZ=siteZ(pz)+ax*dz+az*dx;
  const {vehicle,bar,wheels}=truck;
  const ease=t=>THREE.MathUtils.smoothstep(t,0,1);
  const elapsed=time-job.start;
  const age=released ? time-job.release : 0;
  const approach=1-ease(elapsed/4);
  const clearance=ease(age/4);
  const barHeading=released ? angle : (flight.towBarHeading ?? angle);
  const reach=(2.815+3*approach+10*clearance)*unit;
  const hitchX=noseX+Math.cos(barHeading)*reach,hitchZ=noseZ+Math.sin(barHeading)*reach;
  let yaw=truck.coupledYaw??angle;
  if (!released && truck.hitchX!==undefined && approach===0) {
   // The fixed axle trails the hitch during pushback and rolls along the
   // tug's centreline. Integrate the heading as the hitch moves.
   const mx=hitchX-truck.hitchX,mz=hitchZ-truck.hitchZ;
   const axleReach=(1.94+1.19)*unit;
   const steps=Math.max(1,Math.ceil(Math.hypot(mx,mz)/(axleReach*.15)));
   for(let i=0;i<steps;i++){
    const turn=(mx*Math.sin(yaw)-mz*Math.cos(yaw))/(axleReach*steps);
    yaw+=(mx*Math.sin(yaw+turn/2)-mz*Math.cos(yaw+turn/2))/(axleReach*steps);
   }
  }
  if (released) {
   const turn=angle-yaw;
   yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*clearance;
  } else {
   truck.coupledYaw=yaw;
   truck.hitchX=hitchX;
   truck.hitchZ=hitchZ;
  }
  let x=hitchX+Math.cos(yaw)*1.94*unit;
  let z=hitchZ+Math.sin(yaw)*1.94*unit;
  const returning=released&&age>=6;
  if (returning) {
   // Reverse outward away from the aircraft nose & engine ingestion zone, then clear into the apron.
   const sign=dx>0 ? 1 : -1;
   const turn=ease((age-6)/6)*Math.PI/2;
   const radius=.95;
   x+=sign*radius*Math.sin(turn);
   z-=radius*(1-Math.cos(turn));
   yaw-=sign*turn;
   const home=ease((age-12)/16);
   z+=(siteZ(job.stand[1]+9)-z)*home;
  }
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const frontX=x-1.19*unit*c,frontZ=z-1.19*unit*s;
  let steering=truck.steering??0;
  if (truck.lastTime !== undefined && time>truck.lastTime) {
   const travel=(x-vehicle.position.x)*c+(z-vehicle.position.z)*s;
   const fx=frontX-truck.frontX,fz=frontZ-truck.frontZ;
   const forward=fx*c+fz*s;
   const target=Math.abs(forward)>1e-6
    ? THREE.MathUtils.clamp(Math.atan((fx*s-fz*c)/forward),-.65,.65) : 0;
   steering+=(target-steering)*Math.min(1,(time-truck.lastTime)*8);
   for (const wheel of wheels) wheel.rotation.y+=travel/(unit*.37);
  }
  truck.lastTime=time;
  truck.frontX=frontX;
  truck.frontZ=frontZ;
  truck.steering=steering;
  wheels[0].rotation.z=wheels[1].rotation.z=steering;
  truck.controls.quaternion.setFromAxisAngle(column,steering*.64);
  if(!inView||inView(x,tyreContactHeight,z,1))truck.look(elapsed,.27*Math.sin(elapsed*1.04)+steering,-.045);
  vehicle.position.set(x,tyreContactHeight,z);
  vehicle.rotation.y=-yaw;
  flight._tugPos={x,z,yaw};
  // Adjust the fork height about the hitch, keeping the pin on the axle.
  bar.matrixAutoUpdate=false;
  bar.matrix.makeRotationZ(returning?0:yaw-barHeading)
   .setPosition(-1.94,0,.35);
  if (!released) {
   bar.matrix.elements[2]=(.35-ay/unit)*(1-approach)/2.815;
  } else if (!returning) {
   // Leave the disconnected bar beside the nose until the crew recouples it.
   const bx=noseX+dx*2.815*unit-x,bz=noseZ+dz*2.815*unit-z;
   bar.matrix.setPosition((bx*c+bz*s)/unit,(bx*s-bz*c)/unit,.20);
  }
  bar.matrixWorldNeedsUpdate=true;
 }
 return (items,time,inView)=>{
  if (!mesh) {
   if (typeof tugModel === 'undefined') return;
   mesh = groundCrewMeshes(tugModel);
  }
  const active=new Set();
  for (const {flight} of items) {
   if (!flight?.tug) continue;
   active.add(flight);
   if (!vehicles.has(flight)) vehicles.set(flight,buildGroundTug(scene,mesh,unit));
   place(vehicles.get(flight),flight,time,inView);
  }
  for (const [flight,truck] of vehicles) {
   if (active.has(flight)) continue;
   scene.remove(truck.vehicle);
   delete flight._tugPos;
   vehicles.delete(flight);
  }
 };
}

