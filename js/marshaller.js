// Joint angles measured from vertical in the marshaller's frontal plane.
function buildGroundMarshaller(scene,mesh,signal,scale) {
  const person = new THREE.Group();
  person.name = 'Stand marshaller';
  person.scale.setScalar(scale);
  person.rotation.y = Math.PI/2;
  const body = mesh('Guide');
  body.rotation.x = -Math.PI/2;
  body.position.z = -.26;
  person.add(body);
  const arms = [-1,1].map(side=>{
   const upper = mesh('Upper'+side);
   const lower = mesh('Lower'+side);
   const wand = mesh('Wand'+side);
   wand.material = signal;
   body.add(upper);
   upper.add(lower);
   lower.add(wand);
   bindCrewArm(mesh,side,body,upper,lower);
   return {side,upper,lower,wand};
  });
  scene.add(person);
  return {person,arms,look:crewHead(mesh,body)};
}

function createMarshallers(scene) {
 let mesh = null;
 const guides = new Map();
 const signal = new THREE.MeshStandardMaterial({color:0xff4512,emissive:0xff2600,emissiveIntensity:.78});
 function pose(flight,time) {
  const horizontal = Math.PI/2;
  if (flight.phase==='parked') {
   const lower = THREE.MathUtils.smoothstep(time-flight.completedAt,18,19.5);
   return [.26+lower*2.71,.15+lower*2.82,.8*(1-lower)];
  }
  if (flight.held) return [3*Math.PI/4,3*Math.PI/4];
  if (flight.path.length>1) return [Math.PI/2,Math.PI/2];
  const leg = flight.path[0];
  const t = leg.elapsed/leg.duration;
  const wave = .5-.5*Math.cos(time*2*Math.PI/1.65);
  const slow = THREE.MathUtils.smoothstep(t,.42,.69);
  const arm = (1.62-.43*wave)*(1-slow)+2.93*slow;
  const forearm = (1.67-1.48*wave)*(1-slow)+2.93*slow;
  const stretch = THREE.MathUtils.smoothstep(t,.67,.75);
  const raise = THREE.MathUtils.smoothstep(t,.75,1);
  return [arm+stretch*(horizontal-(horizontal-.26)*raise-arm),
   forearm+stretch*(horizontal-(horizontal-.15)*raise-forearm),.8*THREE.MathUtils.smoothstep(t,.86,1)];
 }
 return (items,time,darkness=0,inView)=>{
  if (!mesh) {
   if (typeof marshallerModel === 'undefined') return;
   mesh = groundCrewMeshes(marshallerModel);
  }
  signal.emissiveIntensity=.58+darkness*1.6;
  const active = new Set();
  for (const {flight:f} of items) {
   if (!f) continue;
   const arriving = f.phase==='parking' && f.path.length;
   const stopped = f.phase==='parked' && time-f.completedAt<=20;
   if (!arriving && !stopped) continue;
   const [x,z] = arriving ? f.path[f.path.length-1].to : f.position;
   if (!guides.has(f)) guides.set(f,buildGroundMarshaller(scene,mesh,signal,1/7.2));
   active.add(f);
   const {person,arms,look} = guides.get(f);
   const axle = landingGearSpecs[f.model].nose.axle[0];
   const {facade,crossing,metresToMap}=KINMEN_TERMINAL_LAYOUT;
   const apronLine=siteZ(facade+crossing*metresToMap);
   const clearance=z<=308?1.9:1.1;
   const minZ=z<=308?siteZ(facade+3.5):-Infinity;
   const guideZ=Math.max(minZ,Math.min(apronLine-.9*siteScale/metresToMap,siteZ(z)-axle-clearance));
   person.position.set(siteX(x),tyreContactHeight,guideZ);
   const lateral=siteX(f.position[0])-person.position.x;
   const distance=siteZ(f.position[1])-person.position.z;
   const bearing=Math.atan2(lateral,distance);
   person.rotation.y=Math.PI/2+bearing;
   if(inView&&!inView(person.position.x,person.position.y,person.position.z,.5))continue;
   look(time+.8,0,Math.atan2(.42,Math.max(.5,Math.hypot(lateral,distance)-axle)));
   const turn=f.path.length===2 ? f.path[0] : null;
   const turnFromX=f.origin?.[0]??x;
   const turnHand=turn?.control&&!f.held ? Math.sign(turnFromX-x) : 0;
   const turnWave=.5-.5*Math.cos(time*2*Math.PI);
   const [pitch,bend,cross=0] = pose(f,time);
   for (const {side,upper,lower,wand} of arms) {
    if(turnHand){
     // The pilot's turn side determines the marshaller's beckoning hand.
     const beckon=side===turnHand;
     upper.rotation.order='YXZ';
     upper.rotation.set(beckon?0:-side*Math.PI/2,beckon?-1.46:0,0);
     lower.rotation.set(0,beckon?.25+1.17*turnWave:0,0);
     wand.rotation.set(0,0,0);
     continue;
    }
    const arm=pitch;
    const forearm=bend;
    upper.rotation.order='YXZ';
    upper.rotation.y=0;
    lower.rotation.y=0;
    // Keep the extended wand above the apron as the shorter figure lowers its arms.
    const wristHeight = 1.006 + .285*Math.cos(arm) + .35*Math.cos(forearm);
    const limit = Math.acos(THREE.MathUtils.clamp((.06-wristHeight)/.628,-1,1));
    wand.rotation.x = side*Math.max(cross,forearm-limit);
    upper.rotation.x = -side*arm;
    lower.rotation.x = -side*(forearm-arm);
   }
  }
  for (const [flight,guide] of guides) {
   if (active.has(flight)) continue;
   scene.remove(guide.person);
   guides.delete(flight);
  }
 };
}
