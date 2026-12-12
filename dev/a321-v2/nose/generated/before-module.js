// A321-200 v2: procedural engine refinement. GLB is development-only.
// Controls: radial section cosine coefficients, not reference vertices/triangles.
const A321V2EngineControls={"version":1,"outer":[{"x":0.42,"cy":0.33035,"coeff":[0.11780023,-0.0184189,0.00052877,0.00001602,-0.00070424]},{"x":0.44,"cy":0.32965,"coeff":[0.12333888,-0.01864544,0.00066972,0.00005531,-0.00079217]},{"x":0.47,"cy":0.3286,"coeff":[0.1303457,-0.01768804,0.00050882,0.00015881,-0.00078342]},{"x":0.51,"cy":0.3272,"coeff":[0.13912567,-0.01650406,0.00035001,0.00024152,-0.000874]},{"x":0.55,"cy":0.3258,"coeff":[0.14575484,-0.01574325,0.00029864,0.00032101,-0.00098417]},{"x":0.59,"cy":0.3244,"coeff":[0.15021207,-0.01505823,0.00025366,0.0003584,-0.0010652]},{"x":0.63,"cy":0.323,"coeff":[0.15306039,-0.01431218,0.00025631,0.00037763,-0.00112064]},{"x":0.67,"cy":0.3216,"coeff":[0.15388677,-0.01306269,0.00019311,0.00038408,-0.00113728]},{"x":0.71,"cy":0.3202,"coeff":[0.15282751,-0.01164011,-0.00019091,0.00016604,-0.00098559]},{"x":0.75,"cy":0.3188,"coeff":[0.14752357,-0.00990208,-0.00026161,0.00046093,-0.00113319]},{"x":0.78,"cy":0.31775,"coeff":[0.14291375,-0.00825455,-0.00048243,0.00058138,-0.00115465]},{"x":0.8,"cy":0.31705,"coeff":[0.13880992,-0.00645828,-0.00013506,0.00007978,-0.00041356]},{"x":0.815,"cy":0.316525,"coeff":[0.13549135,-0.00561475,-0.00061363,0.00009862,-0.00109034]},{"x":0.825,"cy":0.316175,"coeff":[0.13231045,-0.00409104,-0.00052166,0.00033757,-0.00095539]}],"inner":[{"x":0.77,"cy":0.3181,"coeff":[0.09770709,-0.00545851,-0.00006352,-0.00128705,-0.0009611]},{"x":0.79,"cy":0.3174,"coeff":[0.10121237,-0.00829555,0.00009699,0.00011981,-0.00052952]},{"x":0.81,"cy":0.3167,"coeff":[0.10151923,-0.0076023,0.0000522,0.00011877,-0.00053746]},{"x":0.825,"cy":0.316175,"coeff":[0.10199344,-0.00747198,0.00016817,0.00012201,-0.00058183]}],"core":[],"lip":{"x":[0.84494568,0.00721201,-0.00019051,-0.00001015,0.00002282],"radius":[0.11284818,-0.00627369,0.00019755,0.00031505,-0.00052669]},"axis":{"y":0.316,"z":0.91698,"slope":0.035,"referenceX":0.83},"fan":{"x":0.779,"radius":0.09},"sourceSha256":"1665494e63c366759d80e35aa4d583f45f77ee0147a2dc49f4065130ae357983"};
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
