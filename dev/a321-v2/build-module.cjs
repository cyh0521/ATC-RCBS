const a=require('./audit-lib.cjs'),controls=JSON.parse(a.fs.readFileSync(a.path.join(a.out,'engine-controls.json')));
let source=`// A321-200 v2: procedural refinements. GLB is development-only.
// Controls: radial section cosine coefficients, not reference vertices/triangles.
const A321V2EngineControls=${JSON.stringify(controls)};
function a321V2(f){
 const name=f.model;f.model='A321-200';
 try{return a321(f,{engine:buildA321V2Engine});}finally{f.model=name;}
}
function buildA321V2Engine(f,side,spec){
 const controls=A321V2EngineControls,N=64,{nz,ny,nFront,nLen}=spec;
 const value=(c,a)=>c.reduce((sum,x,k)=>sum+x*Math.cos(k*a),0);
 const axis=x=>controls.axis.y+(controls.axis.referenceX-x)*controls.axis.slope;
 const radial=(x,r,a)=>[x,axis(x)+r*Math.cos(a),nz+side*r*Math.sin(a)];
 const point=(s,a)=>radial(s.x,value(s.coeff,a),a);
 function strip(a,b,color,part){for(let j=0;j<N;j++){const t=j*Math.PI*2/N,u=(j+1)*Math.PI*2/N,vertices=[a(t),b(t),b(u),a(u)];if(side>0)vertices.reverse();face(vertices,color,3,3,{smooth:true,airframePart:part});}}
 const outer=controls.outer;
 for(let i=1;i<outer.length;i++)strip(a=>point(outer[i-1],a),a=>point(outer[i],a),'#ecefe8','a321V2NacelleOuter');
 const last=outer.at(-1),inner=controls.inner.at(-1);
 const lipPoint=(t,inside,a)=>{const x=value(controls.lip.x,a),r=value(controls.lip.radius,a),k=t*Math.PI/2;
  return inside?radial(x-(x-inner.x)*(1-Math.cos(k)),r-(r-value(inner.coeff,a))*Math.sin(k),a):radial(last.x+(x-last.x)*Math.sin(k),r+(value(last.coeff,a)-r)*Math.cos(k),a);
 };
 for(let i=0;i<8;i++)strip(a=>lipPoint(i/8,false,a),a=>lipPoint((i+1)/8,false,a),'#cbd3d5','a321V2IntakeLip');
 for(let i=0;i<6;i++)strip(a=>lipPoint(i/6,true,a),a=>lipPoint((i+1)/6,true,a),'#9eabad','a321V2IntakeLip');
 for(let i=controls.inner.length-1;i>0;i--)strip(a=>point(controls.inner[i],a),a=>point(controls.inner[i-1],a),'#38464d','a321V2IntakeInner');
 // Close the aft cowling to the retained exhaust assembly, without rebuilding the pylon.
 const nPt=(d,sc,a)=>[nFront-nLen*d,ny+nLen*d*.035+.161*sc*Math.cos(a),nz+.154*sc*Math.sin(a)];
 const first=outer[0],rear=a=>{const j=a/(Math.PI/8),i=Math.floor(j),t=j-i,p=nPt(.78,.50,i*Math.PI/8),q=nPt(.78,.50,(i+1)*Math.PI/8);return p.map((v,k)=>v+(q[k]-v)*t);};
 strip(a=>point(first,a),rear,'#6d7b80','a321V2NacelleRear');
 for(let j=0;j<16;j++){const a=j*Math.PI/8,b=(j+1)*Math.PI/8;
  face([nPt(.78,.50,a),nPt(1.14,.28,a),nPt(1.14,.28,b),nPt(.78,.50,b)],'#6d7b80',3,2,{airframePart:'a321V2RetainedExhaust'});
  face([nPt(1.04,.30,a),[nFront-nLen*1.22,ny,nz],nPt(1.04,.30,b)],'#4f5b5e',3,2,{airframePart:'a321V2RetainedExhaust'});
 }
 // Keep the existing rotor pivot and direction; resize blades inside the measured intake.
 const rotor=[],fanX=controls.fan.x,radius=controls.fan.radius;
 const fanPoint=(r,a,x=fanX)=>[x,ny+r*Math.cos(a),nz+r*Math.sin(a)];
 face(Array.from({length:64},(_,j)=>fanPoint(.093,j*Math.PI/32,fanX-.006)),'#121d23',3,3,{airframePart:'a321V2FanBacking'});
 for(let j=0;j<20;j++){const a=j*Math.PI/10;rotor.push({vertices:[fanPoint(.018,a),fanPoint(radius,a+.16,fanX-.001),fanPoint(radius,a+.26,fanX+.001),fanPoint(.026,a+.18,fanX+.002)],color:'#718087',layer:3,material:3,smooth:true});}
 for(let j=0;j<24;j++){const a=j*Math.PI/12,b=(j+1)*Math.PI/12;rotor.push({vertices:[fanPoint(.021,a),fanPoint(.021,b),[.839,ny,nz]],color:'#c5cecb',layer:3,material:3,smooth:true});}
 f.rotors.push({mesh:rotor,pivot:[nFront,ny,nz],dir:1});
}
`;
const noseControls=a.path.join(__dirname,'nose/generated/nose-controls.json');
if(a.fs.existsSync(noseControls)&&!process.argv.includes('--engine-only')){const controls=JSON.parse(a.fs.readFileSync(noseControls));source=source.replace('{engine:buildA321V2Engine}','{engine:buildA321V2Engine,noseShell:a321V2NoseShell,noseNormal:a321V2NoseNormal,noseStations:A321V2NoseControls.sections.filter(s=>s.x===2.12||s.x>2.70).map(s=>s.x/6.18).concat(.5),noseCap:buildA321V2NoseCap,cockpit:buildA321V2Cockpit}');source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'nose/runtime.js'),'utf8').replace('__NOSE_CONTROLS__',JSON.stringify(controls));}
const bodyControls=a.path.join(__dirname,'body/generated/body-controls.json');
if(a.fs.existsSync(bodyControls)&&!process.argv.includes('--engine-only')&&!process.argv.includes('--nose-only')){source=source.replace('return a321(f,','return buildA321V2Body(f,');source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'body/runtime.js'),'utf8').replace('__BODY_CONTROLS__',JSON.stringify(JSON.parse(a.fs.readFileSync(bodyControls))));}
const rootControls=a.path.join(__dirname,'root/generated/root-controls.json');
if(a.fs.existsSync(rootControls)&&!process.argv.includes('--engine-only')&&!process.argv.includes('--nose-only')&&!process.argv.includes('--body-only')){source=source.replace('{engine:buildA321V2Engine,','{engine:buildA321V2Engine,rootPoint:a321V2RootPoint,');source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'root/runtime.js'),'utf8').replace('__ROOT_CONTROLS__',JSON.stringify(JSON.parse(a.fs.readFileSync(rootControls))));}
const junctionControls=a.path.join(__dirname,'junction/generated/junction-controls.json');
if(a.fs.existsSync(junctionControls)&&!['--engine-only','--nose-only','--body-only','--root-only'].some(flag=>process.argv.includes(flag))){source=source.replace('rootPoint:a321V2RootPoint,','rootPoint:a321V2JunctionPoint,closureRootPoint:a321V2RootPoint,rootStations:A321V2JunctionControls.stations,finish:finishA321V2Junction,');source+='\n'+a.fs.readFileSync(a.path.join(__dirname,'junction/runtime.js'),'utf8').replace('__JUNCTION_CONTROLS__',JSON.stringify(JSON.parse(a.fs.readFileSync(junctionControls))));}
a.fs.writeFileSync(a.path.join(a.root,'js/aircraft/a321-v2.js'),source);console.log('Built procedural v2 module; no reference mesh data.');


