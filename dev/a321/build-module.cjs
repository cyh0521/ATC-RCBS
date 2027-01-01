const a=require('./audit-lib.cjs'),controls=JSON.parse(a.fs.readFileSync(a.path.join(a.out,'engine-controls.json')));
let source=`// A321-200 v2: procedural refinements. GLB is development-only.
// Controls: radial section cosine coefficients, not reference vertices/triangles.
const A321V2EngineControls=${JSON.stringify(controls)};
function a321V2(f){
 const name=f.model;f.model='A321-200';
 try{return a321(f,{engine:buildA321V2Engine});}finally{f.model=name;}
}
function buildA321V2Engine(f,side,spec){
 const controls=A321V2EngineControls,N=80,{nz,ny,nFront}=spec;
 const value=(c,a)=>c.reduce((sum,x,k)=>sum+x*Math.cos(k*a),0);
 const axis=x=>controls.axis.y+(controls.axis.referenceX-x)*controls.axis.slope;
 const radial=(x,r,a)=>[x,axis(x)+r*Math.cos(a),nz+side*r*Math.sin(a)];
 const circle=(c,a)=>.25*(c[0]+c[1]*Math.cos(a))+.75*value(c,a);
 const point=(s,a)=>radial(s.x,s.coeff[0]<.11?circle(s.coeff,a):value(s.coeff,a),a);
 function strip(a,b,color,part){for(let j=0;j<N;j++){const t=j*Math.PI*2/N,u=(j+1)*Math.PI*2/N,vertices=[a(t),b(t),b(u),a(u)];if(side>0)vertices.reverse();face(vertices,color,3,3,{smooth:true,airframePart:part});}}
 const outer=controls.outer;
 for(let i=1;i<outer.length;i++)strip(a=>point(outer[i-1],a),a=>point(outer[i],a),'#ecefe8','a321V2NacelleOuter');
 const last=outer.at(-1),inner=controls.inner.at(-1);
 const lipPoint=(t,inside,a)=>{const x=value(controls.lip.x,a),r=circle(controls.lip.radius,a),k=t*Math.PI/2;
  return inside?radial(x-(x-inner.x)*(1-Math.cos(k)),r-(r-circle(inner.coeff,a))*Math.sin(k)**.60,a):radial(last.x+(x-last.x)*Math.sin(k),r+(value(last.coeff,a)-r)*Math.max(0,Math.cos(k))**1.60,a);
 };
 for(let i=0;i<8;i++)strip(a=>lipPoint(i/8,false,a),a=>lipPoint((i+1)/8,false,a),'#cbd3d5','a321V2IntakeLip');
 for(let i=0;i<6;i++)strip(a=>lipPoint(i/6,true,a),a=>lipPoint((i+1)/6,true,a),'#9eabad','a321V2IntakeLip');
 for(let i=controls.inner.length-1;i>0;i--)strip(a=>point(controls.inner[i],a),a=>point(controls.inner[i-1],a),'#38464d','a321V2IntakeInner');
 ${a.fs.readFileSync(a.path.join(__dirname,'power/core.js'),'utf8')}
 f.rotors.push({mesh:rotor,pivot:[nFront,ny,nz],dir:1});
}
`;
const noseControls=a.path.join(__dirname,'front/controls.json');
if(a.fs.existsSync(noseControls)&&!process.argv.includes('--engine-only')){const controls=JSON.parse(a.fs.readFileSync(noseControls));source=source.replace('{engine:buildA321V2Engine}','{engine:buildA321V2Engine,noseShell:a321V2NoseShell,noseNormal:a321V2NoseNormal,noseStations:A321V2NoseControls.sections.filter(s=>s.x===2.12||s.x>2.70).map(s=>s.x/6.18).concat(.5),noseCap:buildA321V2NoseCap,cockpit:buildA321V2Cockpit}');source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'nose/runtime.js'),'utf8').replace('__NOSE_CONTROLS__',JSON.stringify(controls));}
const bodyControls=a.path.join(__dirname,'body/generated/body-controls.json');
if(a.fs.existsSync(bodyControls)&&!process.argv.includes('--engine-only')&&!process.argv.includes('--nose-only')){source=source.replace('return a321(f,','return buildA321V2Body(f,');source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'body/runtime.js'),'utf8').replace('__BODY_CONTROLS__',JSON.stringify(JSON.parse(a.fs.readFileSync(bodyControls))));}
const rootControls=a.path.join(__dirname,'root/generated/root-controls.json');
if(a.fs.existsSync(rootControls)&&!process.argv.includes('--engine-only')&&!process.argv.includes('--nose-only')&&!process.argv.includes('--body-only')){source=source.replace('{engine:buildA321V2Engine,','{engine:buildA321V2Engine,rootPoint:a321V2RootPoint,');source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'root/runtime.js'),'utf8').replace('__ROOT_CONTROLS__',JSON.stringify(JSON.parse(a.fs.readFileSync(rootControls))));}
const junctionControls=a.path.join(__dirname,'junction/generated/junction-controls.json');
if(process.argv.includes('--experimental-junction')&&a.fs.existsSync(junctionControls)&&!['--engine-only','--nose-only','--body-only','--root-only'].some(flag=>process.argv.includes(flag))){source=source.replace('rootPoint:a321V2RootPoint,','rootPoint:a321V2JunctionPoint,closureRootPoint:a321V2RootPoint,rootStations:A321V2JunctionControls.stations,finish:finishA321V2Junction,');source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'junction/runtime.js'),'utf8').replace('__JUNCTION_CONTROLS__',JSON.stringify(JSON.parse(a.fs.readFileSync(junctionControls))));}
if(!['--engine-only','--nose-only','--body-only','--root-only','--experimental-junction'].some(flag=>process.argv.includes(flag))){source=source.replace('function a321V2(f){','function buildA321V2Unpainted(f){');source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'evapaint/livery.js'),'utf8')+a.fs.readFileSync(a.path.join(__dirname,'finalshade/runtime.js'),'utf8')+a.fs.readFileSync(a.path.join(__dirname,'aftlight/runtime.js'),'utf8')+a.fs.readFileSync(a.path.join(__dirname,'legclear/runtime.js'),'utf8')+a.fs.readFileSync(a.path.join(__dirname,'fair/runtime.js'),'utf8')+a.fs.readFileSync(a.path.join(__dirname,'white/runtime.js'),'utf8')+'\nfunction a321V2(f){const mesh=buildA321V2Unpainted(f);applyA321V2White(f);fairA321Skin(f);clearA321MainLegs(f);smoothA321AftSkin(f);smoothA321Belly(f);a321V2Paints[f.livery]?.apply(f);return a321Devices(f,mesh);}\n';}
if(source.includes('function buildA321V2Unpainted')&&!process.argv.includes('--white-only')){
 source=source.replace('rootPoint:a321V2RootPoint,','rootPoint:a321OuterWing,finish:finishA321Wing,');
 source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'wing/runtime.js'),'utf8').replace('__WING__',a.fs.readFileSync(a.path.join(__dirname,'wing/generated/sections.json'),'utf8'));
}
if(source.includes('finish:finishA321Wing')&&!process.argv.includes('--wing-only')){
 source=source.replace('finish:finishA321Wing','finish:finishA321Tail');
 source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'tail/runtime.js'),'utf8');
}
if(source.includes('finish:finishA321Tail')&&!process.argv.includes('--tail-only')){
 const tracks=JSON.parse(a.fs.readFileSync(a.path.join(__dirname,'underwing/generated/tracks.json'))).filter(r=>r.at(-1)[0]-r[0][0]>.3);
 source=source.replace('finish:finishA321Tail','finish:finishA321Underwing');
 source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'underwing/runtime.js'),'utf8').replace('__TRACKS__',JSON.stringify(tracks));
}
if(source.includes('finish:finishA321Underwing')&&!process.argv.includes('--underwing-only')){
 source=source.replace('finish:finishA321Underwing','finish:finishA321Gear');
 source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'gear/runtime.js'),'utf8');
}
if(source.includes('finish:finishA321Gear')&&!process.argv.includes('--gear-only')){
 source=source.replace('finish:finishA321Gear','finish:finishA321Bays');
 source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'bays/runtime.js'),'utf8');
}
if(source.includes('finish:finishA321Bays')&&!process.argv.includes('--bays-only')){
 source=source.replaceAll("'white|a321'","'white|a321|cabinV2'");
 source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'cabin/runtime.js'),'utf8').replace('__CABIN__',a.fs.readFileSync(a.path.join(__dirname,'cabin/generated/layout.json'),'utf8'));
}
if(source.includes('finish:finishA321Bays')&&!process.argv.includes('--cabin-only')&&!process.argv.includes('--bays-only')){
 source=source.replace('finish:finishA321Bays','finish:finishA321Clearance');
 source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'clearance/runtime.js'),'utf8');
}
if(source.includes('finish:finishA321Clearance')&&!process.argv.includes('--clearance-only')){
 source=source.replace('finish:finishA321Clearance','finish:finishA321Rudder');
 source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'rudder/runtime.js'),'utf8');
}
if(source.includes('finish:finishA321Rudder')&&!process.argv.includes('--rudder-only')){
 source=source.replace('finish:finishA321Rudder','finish:finishA321Flaps');
 source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'flaps/runtime.js'),'utf8');
}
if(source.includes('finish:finishA321Flaps')&&!process.argv.includes('--flaps-only')){
 source=source.replace('finish:finishA321Flaps','finish:finishA321Belly');
 source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'belly/runtime.js'),'utf8');
}
if(source.includes('finish:finishA321Belly')&&!process.argv.includes('--belly-only')){
 source=source.replace('finish:finishA321Belly','finish:finishA321OuterCover');
 source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'outercover/runtime.js'),'utf8');
}
if(source.includes('finish:finishA321OuterCover')&&!process.argv.includes('--outercover-only')){
 source=source.replace('finish:finishA321OuterCover','finish:finishA321Controls');
 source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'controls/runtime.js'),'utf8');
}
if(source.includes('finish:finishA321Controls')&&!process.argv.includes('--controls-only')){
 source=source.replace('finish:finishA321Controls','finish:finishA321Fillet');
 source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'blend/fillet.js'),'utf8').replace('__FIT__',a.fs.readFileSync(a.path.join(__dirname,'blend/fit.json'),'utf8'));
}
source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'winglet/runtime.js'),'utf8');

source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'devices.js'),'utf8')+'\n'+a.fs.readFileSync(a.path.join(__dirname,'transasia.js'),'utf8');
a.fs.writeFileSync(a.path.join(a.root,'js/aircraft/a321-200/a321-200.js'),source);console.log('Built procedural v2 module; no reference mesh data.');
