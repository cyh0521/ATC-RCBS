// A321-200 v2: procedural refinements. GLB is development-only.
// Controls: radial section cosine coefficients, not reference vertices/triangles.
const A321V2EngineControls={"version":1,"outer":[{"x":0.42,"cy":0.33035,"coeff":[0.11780023,-0.0184189,0.00052877,0.00001602,-0.00070424]},{"x":0.44,"cy":0.32965,"coeff":[0.12333888,-0.01864544,0.00066972,0.00005531,-0.00079217]},{"x":0.47,"cy":0.3286,"coeff":[0.1303457,-0.01768804,0.00050882,0.00015881,-0.00078342]},{"x":0.51,"cy":0.3272,"coeff":[0.13912567,-0.01650406,0.00035001,0.00024152,-0.000874]},{"x":0.55,"cy":0.3258,"coeff":[0.14575484,-0.01574325,0.00029864,0.00032101,-0.00098417]},{"x":0.59,"cy":0.3244,"coeff":[0.15021207,-0.01505823,0.00025366,0.0003584,-0.0010652]},{"x":0.63,"cy":0.323,"coeff":[0.15306039,-0.01431218,0.00025631,0.00037763,-0.00112064]},{"x":0.67,"cy":0.3216,"coeff":[0.15388677,-0.01306269,0.00019311,0.00038408,-0.00113728]},{"x":0.71,"cy":0.3202,"coeff":[0.15282751,-0.01164011,-0.00019091,0.00016604,-0.00098559]},{"x":0.75,"cy":0.3188,"coeff":[0.14752357,-0.00990208,-0.00026161,0.00046093,-0.00113319]},{"x":0.78,"cy":0.31775,"coeff":[0.14291375,-0.00825455,-0.00048243,0.00058138,-0.00115465]},{"x":0.8,"cy":0.31705,"coeff":[0.13880992,-0.00645828,-0.00013506,0.00007978,-0.00041356]},{"x":0.815,"cy":0.316525,"coeff":[0.13549135,-0.00561475,-0.00061363,0.00009862,-0.00109034]},{"x":0.825,"cy":0.316175,"coeff":[0.13231045,-0.00409104,-0.00052166,0.00033757,-0.00095539]}],"inner":[{"x":0.77,"cy":0.3181,"coeff":[0.09770709,-0.00545851,-0.00006352,-0.00128705,-0.0009611]},{"x":0.79,"cy":0.3174,"coeff":[0.10121237,-0.00829555,0.00009699,0.00011981,-0.00052952]},{"x":0.81,"cy":0.3167,"coeff":[0.10151923,-0.0076023,0.0000522,0.00011877,-0.00053746]},{"x":0.825,"cy":0.316175,"coeff":[0.10199344,-0.00747198,0.00016817,0.00012201,-0.00058183]}],"core":[],"lip":{"x":[0.84494568,0.00721201,-0.00019051,-0.00001015,0.00002282],"radius":[0.11284818,-0.00627369,0.00019755,0.00031505,-0.00052669]},"axis":{"y":0.316,"z":0.91698,"slope":0.035,"referenceX":0.83},"fan":{"x":0.779,"radius":0.09},"sourceSha256":"1665494e63c366759d80e35aa4d583f45f77ee0147a2dc49f4065130ae357983"};
function buildA321V2Unpainted(f){
 const name=f.model;f.model='A321-200';
 try{return buildA321V2Body(f,{engine:buildA321V2Engine,rootPoint:a321OuterWing,finish:finishA321Fillet,noseShell:a321V2NoseShell,noseNormal:a321V2NoseNormal,noseStations:A321V2NoseControls.sections.filter(s=>s.x===2.12||s.x>2.70).map(s=>s.x/6.18).concat(.5),noseCap:buildA321V2NoseCap,cockpit:buildA321V2Cockpit});}finally{f.model=name;}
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
  // Aft bypass duct, core nozzle and centre plug. Stations are x, height and radius.
 const aft=([x,y,r],a)=>[x,y+r*Math.cos(a),nz+side*r*Math.sin(a)];
 function lathe(rows,part){
  for(let i=1;i<rows.length;i++)strip(a=>aft(rows[i-1],a),a=>aft(rows[i],a),rows[i][3],part);
 }
 const exit=[.413,.310,.115];
 strip(a=>point(outer[0],a),a=>aft(exit,a),'#8a9192','a321V2NacelleRear');
 lathe([exit,[.414,.310,.108,'#879092'],[.43,.310,.105,'#42494d'],[.46,.310,.102,'#303739'],[.46,.310,.071,'#141a1c']],'a321V2NacelleRear');
 lathe([[.46,.310,.071],[.42,.309,.069,'#53595b'],[.37,.308,.065,'#656969'],[.31,.307,.055,'#787c7b'],[.28,.306,.048,'#6a706f'],[.249,.305,.041,'#747a79'],[.203,.304,.040,'#939796'],[.202,.304,.037,'#545859'],[.27,.305,.035,'#24282b'],[.27,.305,.022,'#161a1b'],[.2,.304,.024,'#555b5d'],[.181,.303,.019,'#4e5456'],[.166,.303,.001,'#41484a']],'a321V2RetainedExhaust');
 const rotor=[],fanX=controls.fan.x,radius=.091;
 const fanPoint=(r,a,x=fanX)=>[x,ny+r*Math.cos(a),nz+r*Math.sin(a)];
 face(Array.from({length:64},(_,j)=>fanPoint(.109,j*Math.PI/32,.769)),'#10171b',3,3,{airframePart:'a321V2FanBacking'});
 const blade=[[.023,0,.048,.777],[.041,.021,.060,.7795],[.074,.072,.068,.7813],[radius,.125,.063,.7817]];
 // CFM56-5B fan. Preserve angular coverage as blade count changes.
 const bladeCount=36;
 for(let j=0;j<bladeCount;j++){
  const a=j*2*Math.PI/bladeCount;
  const rows=blade.map(([r,t,width,x])=>{const w=width*64/bladeCount;return [fanPoint(r,a+t,x),fanPoint(r,a+t+w*.35,x-.0005),fanPoint(r,a+t+w,.7755)]});
  for(let k=1;k<rows.length;k++)for(let h=0;h<2;h++){
   const p=rows[k-1],q=rows[k];
   rotor.push({vertices:[p[h],q[h],q[h+1],p[h+1]],color:h?'#475057':'#879197',layer:3,material:3,smooth:true});
  }
 }
 const spinner=[[.7744,.0275],[.7906,.024],[.8044,.017],[.8136,.009],[.81684,0]];
 for(let j=0;j<32;j++){
  const a=j*Math.PI/16,b=(j+1)*Math.PI/16;
  for(let k=1;k<spinner.length;k++){
   const [x,r]=spinner[k-1],[u,v]=spinner[k];
   const vertices=[fanPoint(r,a,x),fanPoint(r,b,x),fanPoint(v,b,u)];
   if(v)vertices.push(fanPoint(v,a,u));
   rotor.push({vertices,color:'#4b5358',layer:3,material:3,smooth:true});
  }
 }

 f.rotors.push({mesh:rotor,pivot:[nFront,ny,nz],dir:1});
}

// Development-generated section controls; no GLB mesh is loaded at runtime.
const A321V2NoseControls={"version":1,"start":2.12,"blendEnd":2.32,"end":3.09,"sections":[{"x":2.12,"cy":0.575,"coeff":[0.306457765,0.002206311,0.008054893,-0.00110193,-0.002945838,-0.002176426,-0.0008786,0.00028921,0.000784613,0,0,0,0,0,0,0]},{"x":2.16,"cy":0.571453608,"coeff":[0.30637306,0.005770147,0.008146913,-0.00088026,-0.002717812,-0.00233256,-0.00118967,-0.000014018,0.000549528,0,0,0,0,0,0,0]},{"x":2.2,"cy":0.567907216,"coeff":[0.30596008,0.009753099,0.008208037,-0.000981868,-0.002240899,-0.002439933,-0.001370676,-0.000192137,0.000355437,0,0,0,0,0,0,0]},{"x":2.24,"cy":0.564360825,"coeff":[0.305293444,0.013792716,0.007557979,-0.000806514,-0.002014544,-0.002431747,-0.001997718,0.000525867,0.000210019,0,0,0,0,0,0,0]},{"x":2.28,"cy":0.560814433,"coeff":[0.27941889,0.065854349,-0.038841971,0.040411196,-0.037807992,0.026992549,-0.02454315,0.01503488,-0.007056076,0,0,0,0,0,0,0]},{"x":2.32,"cy":0.557268041,"coeff":[0.277633777,0.068620228,-0.038703864,0.040390691,-0.037138318,0.026822761,-0.024768371,0.014622558,-0.00718926,0,0,0,0,0,0,0]},{"x":2.36,"cy":0.553721649,"coeff":[0.299713027,0.023263203,0.007052538,-0.000365861,-0.00125831,-0.002552305,-0.003317132,-0.000051073,-0.000177576,0,0,0,0,0,0,0]},{"x":2.4,"cy":0.550175258,"coeff":[0.297047269,0.025784813,0.007350251,0.000181959,-0.001002325,-0.002654601,-0.003841676,-0.000503187,-0.000693317,0,0,0,0,0,0,0]},{"x":2.44,"cy":0.546628866,"coeff":[0.294138483,0.027761823,0.007892308,0.000493527,-0.00048816,-0.003188642,-0.003707927,-0.000728988,-0.000540672,0,0,0,0,0,0,0]},{"x":2.48,"cy":0.543082474,"coeff":[0.290321351,0.029409516,0.008440722,0.001457218,-0.000438903,-0.003614382,-0.003517943,-0.000483662,-0.000290722,0,0,0,0,0,0,0]},{"x":2.52,"cy":0.539536082,"coeff":[0.285920027,0.031092037,0.009097541,0.002409091,-0.000384566,-0.003612919,-0.003335607,-0.000487618,-0.000437233,0,0,0,0,0,0,0]},{"x":2.56,"cy":0.535989691,"coeff":[0.279471782,0.030789819,0.009132335,0.002719642,0.000143445,-0.003341187,-0.002964533,-0.001160924,-0.000760672,0,0,0,0,0,0,0]},{"x":2.6,"cy":0.532443299,"coeff":[0.27143532,0.030000852,0.009149198,0.003413605,0.000781759,-0.002477375,-0.002408529,-0.001172007,-0.001343934,0.00048493,-0.000007747,0.000096401,-0.000142055,-0.000084347,0.00028699,-0.000251017]},{"x":2.63,"cy":0.529783505,"coeff":[0.264756441,0.02842978,0.010209311,0.004415742,0.001354128,-0.002651204,-0.002594958,-0.001228336,-0.001242183,0.001122852,0.000081601,0.000351182,-0.000431551,-0.00039306,0.000371117,-0.000254685]},{"x":2.66,"cy":0.527123711,"coeff":[0.257471012,0.026112001,0.010302447,0.004870951,0.002230619,-0.002022315,-0.002129315,-0.001511826,-0.001510763,0.000796227,0.000210468,0.000601195,-0.000149741,-0.000161246,0.000121181,-0.000348361]},{"x":2.69,"cy":0.524463918,"coeff":[0.249284877,0.023552643,0.010080821,0.005643911,0.002765635,-0.001505041,-0.001647502,-0.001767662,-0.001383573,0.000449544,0.000388748,0.000410964,0.000026097,0.000052709,-0.000013064,-0.000176119]},{"x":2.72,"cy":0.521804124,"coeff":[0.240474845,0.02018933,0.009703189,0.006736415,0.003826929,-0.000390091,-0.001521157,-0.002650947,-0.001748364,0.000289071,0.001067634,0.000620447,0.000421115,0.000069388,-0.000147269,-0.000156943]},{"x":2.75,"cy":0.51914433,"coeff":[0.230815026,0.015101555,0.008082705,0.006660796,0.004114637,0.000451485,-0.001399935,-0.002879392,-0.002209667,0.000252962,0.00129873,0.000826405,0.00059749,0.000112671,-0.000161468,-0.000178718]},{"x":2.78,"cy":0.516484536,"coeff":[0.220504398,0.010104592,0.005833393,0.006050276,0.003295374,0.00048887,-0.000617488,-0.00190575,-0.001101378,0.000692072,0.00147603,0.000771762,0.000626247,0.000188855,-0.000073076,-0.000210763]},{"x":2.81,"cy":0.513824742,"coeff":[0.208659897,0.003467251,0.001435524,0.00306755,0.00212798,0.001051993,0.001551316,0.000617982,0.000491503,0.001393074,0.001126788,0.000061229,0.000052279,-0.000368231,-0.000419758,-0.0003285]},{"x":2.84,"cy":0.511164948,"coeff":[0.194824629,-0.005646265,-0.004261754,-0.000264753,0.001246242,0.002483508,0.003855343,0.002874513,0.001129084,0.000962501,0.000290768,-0.000350637,0.000301604,0.000399473,0.000372582,0.000294751]},{"x":2.87,"cy":0.508505155,"coeff":[0.18041247,-0.014105563,-0.008570407,-0.003384749,-0.001029577,0.001260314,0.003023425,0.002528391,0.001046792,0.000525567,0.000041246,-0.000097937,0.000714388,0.00099406,0.000563877,0.000408837]},{"x":2.9,"cy":0.505845361,"coeff":[0.168852696,-0.015613991,-0.007641669,-0.003910744,-0.002889329,0.00013111,0.001448906,0.001482053,0.000404075,0.000164423,-0.000315148,-0.000308412,0.00009228,0.000490179,0.000187671,0.000182571]},{"x":2.93,"cy":0.503185567,"coeff":[0.156648035,-0.014427913,-0.006417426,-0.002795736,-0.003013544,-0.000346458,0.001162375,0.000703088,0.000372445,0.000227393,-0.000221524,-0.000064315,0.000157389,0.000325908,0.00019203,0.000172044]},{"x":2.96,"cy":0.500525773,"coeff":[0.143595967,-0.01314303,-0.005161593,-0.002323784,-0.001979322,-0.000428323,0.001029081,0.000152027,0.000087354,0.000403527,-0.000125201,-0.000013599,0.000119088,0.000026241,0.000065415,0.000087651]},{"x":2.98,"cy":0.498752577,"coeff":[0.134426311,-0.012688105,-0.003841592,-0.001753461,-0.001452795,-0.000295317,0.001099359,0.000017855,-0.000042835,0.000448276,0.000028177,0.000023956,0.000219562,-0.000091841,0.000083293,0.000044034]},{"x":3,"cy":0.496979381,"coeff":[0.124488413,-0.011896535,-0.003216187,-0.000641333,-0.001416424,0.000151577,0.00088234,0.000043978,-0.000190552,0.000188225,-0.000024756,-0.00002553,0.000230687,-0.000213334,0.000055195,0.000187514]},{"x":3.02,"cy":0.495206186,"coeff":[0.112415184,-0.009415942,-0.003148642,-0.000048019,-0.000574621,0.000218143,0.000882351,0.000042145,-0.000179702,0.000261998,-0.000223254,-0.000142381,0.000125363,-0.000281722,-0.000016943,0.000089823]},{"x":3.04,"cy":0.49343299,"coeff":[0.09869982,-0.007928996,-0.004141941,-0.000384799,-0.000575739,0.000312343,0.000224227,-0.000192432,-0.000172329,0.000314573,-0.000022082,-0.000238341,0.000119768,-0.000307266,-0.000119132,-0.000027422]},{"x":3.055,"cy":0.492103093,"coeff":[0.084189422,-0.007021659,-0.003785573,0.000181802,-0.000404115,0.000138865,0.000322997,-0.000044613,-0.00031568,0.000200147,-0.000040502,-0.000073689,0.000178543,-0.000122087,-0.000016425,0.000025629]},{"x":3.067,"cy":0.491039175,"coeff":[0.07159861,-0.005548491,-0.003482895,0.001747268,-0.000742422,0.000118677,0.000273644,0.000254478,-0.000211476,0.000046616,0.000038943,-0.00006745,0.000139415,-0.000017235,-0.00001395,0.000025014]},{"x":3.077,"cy":0.490152577,"coeff":[0.054687452,-0.005271839,-0.003996386,0.001757707,-0.000219651,0.000026679,0.00045785,0.000469941,-0.000117704,0.000022153,0.000037527,-0.0000031,0.000051623,-0.000004054,0.000002787,0.000012372]},{"x":3.083,"cy":0.489620619,"coeff":[0.04130087,-0.003345825,-0.005116587,0.002356057,0.000009379,0.00004324,0.000614775,0.000393116,0.000108818,0.000004533,0.000014393,-6.89e-7,0.00001422,-0.000002805,0.000003004,0.000002823]},{"x":3.087,"cy":0.489265979,"coeff":[0.026007909,-0.001707626,-0.005082263,0.002599455,-0.000615089,0.000117079,0.000450503,-0.00005104,0.000127664,0,0,0,0,0,0,0]},{"x":3.089,"cy":0.48908866,"coeff":[0.009349217,-0.002686322,-0.001673722,0.001454572,-0.000210111,0.000073108,0.000178826,-0.000008346,0.000027196,0,0,0,0,0,0,0]}],"panes":[[[0.0042694,0.658541,2.8827178],[0.1319482,0.658541,2.8273115],[0.1237654,0.6895748,2.8034398],[0.1148617,0.7194365,2.7800228],[0.1051746,0.7199562,2.7882534],[0.0822091,0.719082,2.799298],[0.0527779,0.7170032,2.8158987],[0.0065477,0.7129329,2.8377934],[0.0043398,0.6895748,2.8558733]],[[0.1259752,0.7196564,2.7707964],[0.1342365,0.6895748,2.79538],[0.1440347,0.6578571,2.8209714],[0.1694936,0.6456593,2.7660581],[0.1893755,0.6450458,2.7300667],[0.2075591,0.6469501,2.696894],[0.186824,0.6895748,2.6975579],[0.1706499,0.7194625,2.6971538]],[[0.1756413,0.7194346,2.6882883],[0.1915073,0.6895748,2.6879178],[0.2147185,0.6469501,2.6879178],[0.2325353,0.6468397,2.6394745],[0.2386425,0.6469501,2.61536],[0.2196194,0.6895748,2.6149343],[0.2096828,0.7099587,2.6279561],[0.2034197,0.719442,2.6338922]],[[0.1135802,0.7194365,2.7812831],[0.1038931,0.7199571,2.7883664],[0.0802946,0.719082,2.7996517],[0.0302773,0.7147593,2.8250097],[0.0052656,0.7121664,2.8387675],[0.0027178,0.6895748,2.8571842],[0.0026467,0.658541,2.8810727],[0.0992485,0.658541,2.8407494],[0.1336704,0.658542,2.8285767]],[[0.186324,0.6895748,2.6975579],[0.169651,0.7194625,2.6971538],[0.1250274,0.7196564,2.7736441],[0.1327524,0.6895748,2.7962844],[0.1445999,0.6578571,2.8203628],[0.1679801,0.6469501,2.7660581],[0.2068359,0.6469511,2.6988664]],[[0.2198822,0.6895748,2.6180683],[0.2012033,0.719443,2.6338922],[0.174086,0.7194346,2.6882883],[0.2108493,0.6469511,2.6879178],[0.2350839,0.6469501,2.618494],[0.2363313,0.6499968,2.6177364]]],"tip":{"x":3.09,"y":0.485793537,"z":0,"radius":0.0002},"referenceSha256":"1665494e63c366759d80e35aa4d583f45f77ee0147a2dc49f4065130ae357983"};
const A321V2NoseRows=A321V2NoseControls.sections.concat({x:3.09,cy:A321V2NoseControls.tip.y,coeff:A321V2NoseControls.sections[0].coeff.map((_,i)=>i?0:A321V2NoseControls.tip.radius)});
// Hand-faired longitudinal profiles: x, radius/sqrt(distance to tip),
// centre height and three low-order terms for the windshield shoulder.
const noseProfile=[
 [2.52,.379,.540,.031,.009,.002],
 [2.60,.387,.532,.030,.009,.003],
 [2.69,.394,.524,.023,.010,.006],
 [2.76,.397,.518,.013,.007,.005],
 [2.82,.396,.513,0,0,.002],
 [2.88,.389,.508,-.012,-.006,-.002],
 [2.94,.402,.502,-.014,-.006,-.002],
 [3.00,.414,.497,-.011,-.004,-.001],
 [3.05,.424,.491,-.005,-.002,0],
 [3.09,.43,A321V2NoseControls.tip.y,0,0,0]
];
// Natural cubic spline. Factor out the vertical tangent at the nose tip.
const noseCurvature=noseProfile.map(r=>r.map(()=>0));
for(let j=1;j<=5;j++){
 const r=noseProfile,d=noseCurvature,u=[];
 for(let i=1;i<r.length-1;i++){
  const a=r[i][0]-r[i-1][0],b=r[i+1][0]-r[i][0];
  const p=2*(a+b)-a*(u[i-1]||0);
  u[i]=b/p;
  d[i][j]=(6*((r[i+1][j]-r[i][j])/b-(r[i][j]-r[i-1][j])/a)-a*d[i-1][j])/p;
 }
 for(let i=r.length-2;i>0;i--)d[i][j]-=u[i]*d[i+1][j];
}
function a321V2NoseSection(x){
 if(x<2.76)return originalNoseSection(x);
 const r=noseProfile,d=noseCurvature,i=r.findLastIndex(row=>row[0]<Math.min(x,3.09));
 const h=r[i+1][0]-r[i][0],b=(Math.min(x,3.09)-r[i][0])/h,a=1-b;
 const sample=j=>a*r[i][j]+b*r[i+1][j]+h*h/6*((a*a*a-a)*d[i][j]+(b*b*b-b)*d[i+1][j]);
 const s={cy:sample(2),coeff:[Math.sqrt(Math.max(0,3.09-x))*sample(1),sample(3),sample(4),sample(5)]};
 if(x>=2.93)return s;
 const old=originalNoseSection(x),t=(x-2.76)/.17,w=t*t*(3-2*t);
 return {cy:old.cy+w*(s.cy-old.cy),coeff:old.coeff.map((v,j)=>v+w*((s.coeff[j]||0)-v))};
}
// Bridge the two noisy door stations with the same monotone Hermite
// tangents used on the adjacent sections. Keep the original mesh stations.
const fairDoorRows=A321V2NoseRows.filter(row=>row.x<=2.24||row.x>=2.36);
function originalNoseSection(x){
 const rows=fairDoorRows;
 let k=rows.findIndex(s=>s.x>=x);if(k===0)return rows[0];
 if(k<0)return rows.at(-1);
 const a=rows[k-1],b=rows[k],h=b.x-a.x,t=(x-a.x)/h;
 function slope(i,j){if(i===0)return (rows[1].coeff[j]-rows[0].coeff[j])/(rows[1].x-rows[0].x);if(i===rows.length-1)return (rows[i].coeff[j]-rows[i-1].coeff[j])/(rows[i].x-rows[i-1].x);const h0=rows[i].x-rows[i-1].x,h1=rows[i+1].x-rows[i].x,d0=(rows[i].coeff[j]-rows[i-1].coeff[j])/h0,d1=(rows[i+1].coeff[j]-rows[i].coeff[j])/h1;if(d0*d1<=0)return 0;const w0=2*h1+h0,w1=h1+2*h0;return (w0+w1)/(w0/d0+w1/d1);}
 return {cy:a.cy*(1-t)+b.cy*t,coeff:a.coeff.map((v,j)=>(2*t*t*t-3*t*t+1)*v+(t*t*t-2*t*t+t)*h*slope(k-1,j)+(-2*t*t*t+3*t*t)*b.coeff[j]+(t*t*t-t*t)*h*slope(k,j))};
}
function a321V2NoseShell(u,angle,offset,base){
 const x=u*6.18,c=A321V2NoseControls;if(x<=c.start)return base;
 const s=a321V2NoseSection(x),r=Math.max(c.tip.radius,s.coeff.reduce((v,k,j)=>v+k*Math.cos(j*angle),0))+offset,t=Math.min(1,(x-c.start)/(c.blendEnd-c.start)),smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},protectX=smooth((x-2.12)/.08)*(1-smooth((x-2.65)/.10)),protectAngle=1-smooth((Math.cos(angle)+.6)/.45),w=t*t*(3-2*t)*(1-protectX*protectAngle),p=[x,s.cy+r*Math.cos(angle),Math.abs(Math.sin(angle))<1e-12?0:r*Math.sin(angle)];
 if(w===0)return base;
 return p.map((v,j)=>base[j]*(1-w)+v*w);
}
// Cache by shell and station. Evaluate on the continuous surface so a
// clipped wheel bay cannot bias the average toward its remaining edges.
const noseLightCache=new WeakMap();
function a321V2NoseNormal(u,a,shell){
 const x=u*6.18;
 if(x<=2.12||x>=3.08999)return rawA321NoseNormal(u,a,shell);
 if(!noseLightCache.has(shell))noseLightCache.set(shell,new Map());
 const cache=noseLightCache.get(shell),key=x+':'+a;
 if(cache.has(key))return cache.get(key);
 const t=Math.min(1,(x-2.12)/.14),fade=t*t*(3-2*t);
 const dx=Math.min(.064,(3.09-x)*.45)/6.18;
 const sum=[0,0,0];
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const n=rawA321NoseNormal(u+i*dx,a+j*.21,shell);
  const weight=fade*(i?1:2)*(j?1:2)/16+(i||j?0:1-fade);
  for(let k=0;k<3;k++)sum[k]+=weight*n[k];
 }
 if(Math.abs(Math.sin(a))<1e-9)sum[2]=0;
 const len=Math.hypot(...sum),hint=sum.map(v=>v/len).concat(1);
 cache.set(key,hint);
 return hint;
}
function rawA321NoseNormal(u,a,shell){
 const x=u*6.18;
 if(x<2.48){
  // Widen the tangent sample only along the cylindrical cabin.
  const cabin=Math.max(0,Math.min(1,(x+1.05)*3,(2.4-x)*3));
  return a321SectionNormal(u,a,shell,.0008+.009*cabin,.12);
 }
 if(x>=3.08999)return [-1,0,0,1];
 const t=Math.min(1,(x-2.48)/.18),w=t*t*(3-2*t);
 const du=Math.min(.0008+.003*w,(.5-u)*.36);
 return a321SectionNormal(u,a,shell,du,.12+.06*w);
}
function a321SectionNormal(u,a,shell,du,da){const lo=Math.min(u-du,.5-du),hi=Math.min(u+du,.5),p=shell(lo,a),q=shell(hi,a),r=shell(u,a-da),s=shell(u,a+da),v=q.map((x,k)=>x-p[k]),w=s.map((x,k)=>x-r[k]),n=[v[1]*w[2]-v[2]*w[1],v[2]*w[0]-v[0]*w[2],v[0]*w[1]-v[1]*w[0]],length=Math.hypot(...n)||1;return n.map(x=>x/length).concat(1);}
function buildA321V2NoseCap(shell,f){
 const n=64,ring=Array.from({length:n},(_,j)=>shell(.5,j*Math.PI*2/n)),tip=[3.09,A321V2NoseControls.tip.y,0];
 for(let j=0;j<n;j++)face([ring[j],tip,ring[(j+1)%n]],'#f4f5f0',3,3,{texKey:f.livery+'|a321',smooth:true,airframePart:'a321V2NoseCap',normalHintsOriented:true,normalHints:[[-1,0,0,1],[-1,0,0,1],[-1,0,0,1]],uvs:[[.99,.625],[1,.625],[.99,.625]]});
}
function buildA321V2Cockpit(f,side,shell){
 const cache=new Map(),hints=new WeakMap(),grid=new Map(),cell=.02;
 for(const poly of target.filter(p=>p.texKey===f.livery+'|a321'&&p.vertices.some(v=>v[0]>2.1)))for(let j=1;j<poly.vertices.length-1;j++){const ids=[0,j,j+1],v=ids.map(i=>poly.vertices[i]),ys=v.map(v=>v[1]),zs=v.map(v=>v[2]),row={v,hints:ids.map(i=>poly.normalHints?.[i])};for(let y=Math.floor((Math.min(...ys)-1e-8)/cell);y<=Math.floor((Math.max(...ys)+1e-8)/cell);y++)for(let z=Math.floor((Math.min(...zs)-1e-8)/cell);z<=Math.floor((Math.max(...zs)+1e-8)/cell);z++){const key=y+','+z;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(row);}}
 function point(y,z,lift){const key=[y,z,lift].map(v=>v.toFixed(9)).join(',');if(cache.has(key))return cache.get(key);const zz=side*z;let x=-Infinity,hint;
  for(const {v:[a,b,c],hints:ns} of grid.get(Math.floor(y/cell)+','+Math.floor(zz/cell))||[]){const d=(b[2]-c[2])*(a[1]-c[1])+(c[1]-b[1])*(a[2]-c[2]);if(Math.abs(d)<1e-14)continue;const u=((b[2]-c[2])*(y-c[1])+(c[1]-b[1])*(zz-c[2]))/d,v=((c[2]-a[2])*(y-c[1])+(a[1]-c[1])*(zz-c[2]))/d,w=1-u-v;if(u<-1e-8||v<-1e-8||w<-1e-8)continue;const xx=u*a[0]+v*b[0]+w*c[0];if(xx>x){x=xx;if(ns.every(Boolean)){const n=[0,1,2].map(k=>ns[0][k]*u+ns[1][k]*v+ns[2][k]*w),length=Math.hypot(...n)||1;hint=n.map(v=>v/length).concat(1);}else hint=null;}}
  if(!Number.isFinite(x))throw Error('Cockpit control outside generated nose skin');const p=[x+lift,y,zz];cache.set(key,p);if(hint)hints.set(p,hint);return p;
 }
 const mix=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t);
 const startPane=side>0?0:3;
 for(const [index,controls] of A321V2NoseControls.panes.slice(startPane,startPane+3).entries()){
  // Project side-window corners onto the skin along the local lateral direction.
  const project=([z,y,x])=>{
   if(index===0)return [z,y];
   let lo=z-.008,hi=z+.008;
   for(let k=0;k<10;k++){
    const mid=(lo+hi)/2;
    if(point(y,mid,.0009)[0]>x)lo=mid;else hi=mid;
   }
   return [(lo+hi)/2,y];
  };
  const outline=controls.map(project);
  const center=outline[0].map((_,k)=>outline.reduce((s,p)=>s+p[k]/outline.length,0));
  const edge=[];
  for(let i=0;i<outline.length;i++){
   const p=outline[i],q=outline[(i+1)%outline.length],prev=outline[(i+outline.length-1)%outline.length];
   const trim=(a,b)=>mix(a,b,Math.min(.13,.00145/Math.hypot(a[0]-b[0],a[1]-b[1])));
   const start=trim(p,q),end=trim(q,p);
   edge.push(mix(mix(trim(p,prev),p,.5),mix(p,start,.5),.5));
   // Subdivide in side elevation so the pillars follow straight measured edges.
   for(let j=0;j<=6;j++){
    const yz=mix(start,end,j/6);
    if(index===0||Math.max(p[0],q[0])<.16){edge.push(yz);continue;}
    const t=Math.hypot(yz[0]-p[0],yz[1]-p[1])/Math.hypot(q[0]-p[0],q[1]-p[1]);
    const x=controls[i][2]+(controls[(i+1)%controls.length][2]-controls[i][2])*t;
    edge.push(project([...yz,x]));
   }
  }
  const ring=(t,h)=>edge.map(p=>{const [z,y]=mix(p,center,t);return point(y,z,h);});
  function band(a,b,color,part){
   for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length;
    const vertices=b?[a[i],a[j],b[j],b[i]]:[a[i],a[j],point(center[1],center[0],.0009)];
    if(side<0)vertices.reverse();
    const ns=vertices.map(p=>hints.get(p));
    face(vertices,color,3,3,{smooth:true,airframePart:part,...(part.endsWith('Frame')===false?{depthBias:true}:{}),...(ns.every(Boolean)?{normalHints:ns,normalHintsOriented:true}:{})});
   }
  }
  const inset=[.006,.003,.001][index],glass=ring(inset,.0009);
  const rim=ring(inset-.022,.00165);
  band(ring(inset-.043,.00035),rim,'#f5f6f3','a321V2CockpitFrame');
  band(rim,glass,'#35434b','a321V2CockpitSeal');
  let outer=glass;
  for(let i=1;i<=6;i++){
   const inner=i===6?null:ring(inset+(1-inset)*i/6,.0009);
   band(outer,inner,['#101a23','#15232e','#1b2b37'][index],'a321V2CockpitGlass');
   outer=inner;
  }
 }
}

// Measured fixed body/fairing controls; no GLB mesh in runtime.
const A321V2BodyControls={"version":1,"centerY":0.575,"start":-1.05,"fullStart":-0.85,"fullEnd":1.9,"end":2.05,"sections":[{"x":-1.05,"coeff":[0.302934177,0.003482526,0.003760184,0.000035719,-0.00271646,-0.001772257,-0.000723726,0.000856783,-0.000248178]},{"x":-0.95,"coeff":[0.30464069,0.00187614,0.005716888,-0.000469429,-0.002458784,-0.001512354,-0.000791336,0.001065857,-0.00011054]},{"x":-0.85,"coeff":[0.306380907,0.00032675,0.007745683,-0.00087343,-0.002183924,-0.001314278,-0.000827227,0.001228636,0.00002644]},{"x":-0.75,"coeff":[0.308287625,-0.002153761,0.008615663,0.000083321,-0.003121398,-0.001197549,-0.000167707,0.000430231,0.000689417]},{"x":-0.65,"coeff":[0.310364252,-0.005278872,0.008820387,0.001763289,-0.004716918,-0.000855196,0.001028325,-0.00097427,0.00184918]},{"x":-0.55,"coeff":[0.314664823,-0.011511665,0.009136646,0.00597743,-0.009502815,0.001562146,0.002074371,-0.003521677,0.004143475]},{"x":-0.45,"coeff":[0.319821716,-0.019135224,0.01070203,0.009988871,-0.015682256,0.00630313,0.000304043,-0.004165764,0.005394054]},{"x":-0.35,"coeff":[0.324673493,-0.026044039,0.012605412,0.012932399,-0.01974889,0.009198815,-0.000717497,-0.003773182,0.005199779]},{"x":-0.25,"coeff":[0.326547415,-0.028915952,0.013149198,0.013921484,-0.021003134,0.00882121,-0.000038567,-0.004191014,0.004202796]},{"x":-0.15,"coeff":[0.326707498,-0.029141531,0.013522136,0.013969307,-0.021395578,0.008800307,0.000284955,-0.004386748,0.003716511]},{"x":-0.05,"coeff":[0.325982751,-0.028708299,0.015457513,0.012001226,-0.021178979,0.010505262,-0.001599425,-0.003549076,0.004193997]},{"x":0.05,"coeff":[0.322999275,-0.02607676,0.018595038,0.006937019,-0.020265084,0.013955667,-0.004803286,-0.0048908,0.007067938]},{"x":0.15,"coeff":[0.326908506,-0.029192484,0.013712856,0.0136068,-0.021051812,0.008837527,-0.00074329,-0.003696173,0.003736706]},{"x":0.25,"coeff":[0.326897136,-0.028927054,0.01342211,0.013516393,-0.020762082,0.008764711,-0.000994798,-0.003553156,0.003789772]},{"x":0.35,"coeff":[0.326853511,-0.028779058,0.013226369,0.013626056,-0.02060175,0.008468611,-0.000958306,-0.003471943,0.003827997]},{"x":0.45,"coeff":[0.326956049,-0.028679432,0.012723122,0.014084439,-0.020508046,0.007893634,-0.000487919,-0.003584748,0.003660232]},{"x":0.55,"coeff":[0.327028735,-0.028593297,0.012432878,0.014218636,-0.020352909,0.007620552,-0.000378215,-0.003366198,0.003230754]},{"x":0.65,"coeff":[0.329111674,-0.02965486,0.008555378,0.018161316,-0.019573713,0.003916846,0.000998784,-0.001144597,0.00073285]},{"x":0.75,"coeff":[0.326481873,-0.026147939,0.008461679,0.016282824,-0.017994554,0.00327954,0.001460957,-0.001818085,0.001222017]},{"x":0.85,"coeff":[0.322109093,-0.020395406,0.008542113,0.012760153,-0.014804598,0.001817119,0.0021578,-0.002567224,0.001517239]},{"x":0.95,"coeff":[0.31369505,-0.008968273,0.008230208,0.00580051,-0.008356053,-0.000522636,0.002170453,-0.002679543,0.001834482]},{"x":1.05,"coeff":[0.306161727,0.001431463,0.007839665,-0.001117053,-0.001613771,-0.002305131,-0.000289029,0.000106508,0.000886082]},{"x":1.15,"coeff":[0.30627774350000003,0.0022537125,0.0076571885,-0.0008585235,-0.0023671359999999997,-0.002146053,-0.000156553,0.000389002,0.0007010059999999999]},{"x":1.9,"coeff":[0.30627774350000003,0.0022537125,0.0076571885,-0.0008585235,-0.0023671359999999997,-0.002146053,-0.000156553,0.000389002,0.0007010059999999999]},{"x":2.05,"coeff":[0.30627774350000003,0.0022537125,0.0076571885,-0.0008585235,-0.0023671359999999997,-0.002146053,-0.000156553,0.000389002,0.0007010059999999999]}],"protectedBay":{"x0":-0.2,"x1":0.05,"fade":0.12,"fullCos":-0.65,"zeroCos":-0.55,"clearanceMargin":0.0015},"sourceSha256":"1665494e63c366759d80e35aa4d583f45f77ee0147a2dc49f4065130ae357983"};
let a321V2LegacyFairingRows;
function a321V2BodySection(x){const rows=A321V2BodyControls.sections;let k=rows.findIndex(s=>s.x>=x);if(k===0)return rows[0];if(k<0)return rows.at(-1);const a=rows[k-1],b=rows[k],h=b.x-a.x,t=(x-a.x)/h;
 function slope(i,j){if(i===0)return (rows[1].coeff[j]-rows[0].coeff[j])/(rows[1].x-rows[0].x);if(i===rows.length-1)return (rows[i].coeff[j]-rows[i-1].coeff[j])/(rows[i].x-rows[i-1].x);const h0=rows[i].x-rows[i-1].x,h1=rows[i+1].x-rows[i].x,d0=(rows[i].coeff[j]-rows[i-1].coeff[j])/h0,d1=(rows[i+1].coeff[j]-rows[i].coeff[j])/h1;if(d0*d1<=0)return 0;const w0=2*h1+h0,w1=h1+2*h0;return (w0+w1)/(w0/d0+w1/d1);}
 return {coeff:a.coeff.map((v,j)=>(2*t*t*t-3*t*t+1)*v+(t*t*t-2*t*t+t)*h*slope(k-1,j)+(-2*t*t*t+3*t*t)*b.coeff[j]+(t*t*t-t*t)*h*slope(k,j))};}
function a321V2LegacyBelly(x,angle,base,offset){
 if(!a321V2LegacyFairingRows)a321V2LegacyFairingRows=refineFairingStations([[.165,.03,.279],[.110,.20,.249],[.030,.30,.240],[-.070,.30,.240],[-.135,.20,.254],[-.175,.04,.284]]);
 const rows=a321V2LegacyFairingRows;let k=rows.findIndex(r=>r[0]*6.18<=x);if(k<=0)return base;const a=rows[k-1],b=rows[k],t=(x-a[0]*6.18)/((b[0]-a[0])*6.18),w=a[1]*(1-t)+b[1]*t,yb=a[2]*(1-t)+b[2]*t,hy=.4-yb,dy=.575-.4,c=Math.cos(angle),s=Math.sin(angle),A=c*c/(hy*hy)+s*s/(w*w),B=2*dy*c/(hy*hy),C=dy*dy/(hy*hy)-1,D=B*B-4*A*C;
 if(D<0)return base;const r=(-B+Math.sqrt(D))/(2*A),p=[x,.575+(r+offset)*c,(r+offset)*s];return r>0&&p[1]<=.40000001&&Math.abs(p[2])<=w+1e-8?p:base;
}
function a321V2BodyShell(u,angle,offset,base){const c=A321V2BodyControls,x=u*6.18;if(x<=c.start||x>=c.end)return base;const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},s=a321V2BodySection(x),r=Math.max(.1,s.coeff.reduce((v,k,j)=>v+k*Math.cos(j*angle),0))+offset,w=smooth((x-c.start)/(c.fullStart-c.start))*(1-smooth((x-c.fullEnd)/(c.end-c.fullEnd))),target=[x,c.centerY+r*Math.cos(angle),r*Math.sin(angle)],p=target.map((v,j)=>base[j]*(1-w)+v*w),b=c.protectedBay,protect=smooth((x-b.x0+b.fade)/b.fade)*(1-smooth((x-b.x1)/b.fade))*(1-smooth((Math.cos(angle)-b.fullCos)/(b.zeroCos-b.fullCos)));
 if(!protect)return p;const old=a321V2LegacyBelly(x,angle,base,offset+(b.clearanceMargin||0));return p.map((v,j)=>v*(1-protect)+old[j]*protect);
}
function a321V2CombinedShell(u,a,offset,base){return u*6.18>=2.12?a321V2NoseShell(u,a,offset,base):a321V2BodyShell(u,a,offset,base);}
function buildA321V2Body(f,options){
 // Establish the existing procedural mechanical rig once at build time.
 const reference={...f};buildA321Airframe(reference,{...options,rootPoint:undefined,rootStations:undefined});
 const settings={...options,bodyRefinement:true,noseShell:a321V2CombinedShell,noseNormal:a321V2NoseNormal,noseStations:options.noseStations.concat(A321V2BodyControls.sections.map(s=>s.x/6.18),[-.32,-.20,.05,.17].map(x=>x/6.18)).filter((u,i,rows)=>rows.findIndex(v=>Math.abs(v-u)<1e-10)===i),fairing:()=>{}};
 buildA321Airframe(f,settings);
 let generated=f.gears;
 // Inner loft subdivision must not redefine existing wheel-bay closure patches.
 if(options.closureRootPoint){const closed={...f};buildA321Airframe(closed,{...settings,rootPoint:options.closureRootPoint,rootStations:undefined});generated=closed.gears;}
 f.gears=reference.gears.map((g,i)=>({...g,closedSkin:generated[i].closedSkin,stowedLegCover:generated[i].stowedLegCover}));
 // Fixed collars connect the new skin rim to the unchanged straight hinges.
 f.cleanMesh=f.cleanMesh.map(p=>{if(p.gearPart!=='baySeal')return p;const z=p.vertices[0][2],door=f.gears.flatMap(g=>g.doors).find(d=>Math.abs(d.pivot[2]-z)<1e-8&&p.vertices.every(v=>v[0]>=d.hingeEnds[0][0]-1e-8&&v[0]<=d.hingeEnds[1][0]+1e-8));if(!door)return p;const [a,b]=door.hingeEnds;return {...p,vertices:p.vertices.map((v,i)=>i<2?v:[v[0],a[1]+(b[1]-a[1])*(v[0]-a[0])/(b[0]-a[0]),v[2]])};});
 if(options.finish)options.finish(f);
 return f.cleanMesh.concat(f.rotors.flatMap(r=>r.mesh),f.surfaces.flatMap(s=>s.mesh),landingGearMesh(f,1));
}




// Compact measured root sections. Only fixed wing skin changes; hinge chord is exact.
const A321V2RootControls={"source":"1665494e63c366759d80e35aa4d583f45f77ee0147a2dc49f4065130ae357983","rows":[{"z":0.3,"le":0.2510703426851805,"te":-0.215,"profiles":[{"q":0,"low":0.3548922132938622,"high":0.3548922132938622},{"q":0.03125,"low":0.3548786716194684,"high":0.3548786716194684},{"q":0.0625,"low":0.35502716770275367,"high":0.35502716770275367},{"q":0.09375,"low":0.35516511757963565,"high":0.35516511757963565},{"q":0.125,"low":0.3549657897471758,"high":0.3549657897471758},{"q":0.15625,"low":0.3552192102049621,"high":0.3552192102049621},{"q":0.1875,"low":0.3555900248677925,"high":0.3555900248677925},{"q":0.21875,"low":0.35611168041675345,"high":0.35611168041675345},{"q":0.25,"low":0.35663333596571434,"high":0.35663333596571434},{"q":0.28125,"low":0.3571549915146753,"high":0.3571549915146753},{"q":0.3125,"low":0.3576766470636362,"high":0.3576766470636362},{"q":0.34375,"low":0.3581983026125971,"high":0.3581983026125971},{"q":0.375,"low":0.35871995816155805,"high":0.35871995816155805},{"q":0.40625,"low":0.359241613710519,"high":0.359241613710519},{"q":0.4375,"low":0.3597632692594799,"high":0.3597632692594799},{"q":0.46875,"low":0.3602849248084408,"high":0.3602849248084408},{"q":0.5,"low":0.36080658035740176,"high":0.36080658035740176},{"q":0.53125,"low":0.36132823590636265,"high":0.36132823590636265},{"q":0.5625,"low":0.3618498914553236,"high":0.3618498914553236},{"q":0.59375,"low":null,"high":null},{"q":0.625,"low":null,"high":null},{"q":0.65625,"low":null,"high":null},{"q":0.6875,"low":null,"high":null},{"q":0.71875,"low":0.3957981380861614,"high":0.3957981380861614},{"q":0.75,"low":0.37360110246809913,"high":0.4017483066797756},{"q":0.78125,"low":null,"high":null},{"q":0.8125,"low":null,"high":null},{"q":0.84375,"low":null,"high":null},{"q":0.875,"low":null,"high":null},{"q":0.90625,"low":null,"high":null},{"q":0.9375,"low":null,"high":null},{"q":0.96875,"low":null,"high":null},{"q":1,"low":null,"high":null}]},{"z":0.32,"le":0.6440351280635309,"te":-0.215,"profiles":[{"q":0,"low":0.4121295213918468,"high":0.4121295213918468},{"q":0.03125,"low":0.3999619963419111,"high":0.3999619963419111},{"q":0.0625,"low":0.3930282153925412,"high":0.3930282153925412},{"q":0.09375,"low":0.38619795421001757,"high":0.38619795421001757},{"q":0.125,"low":0.3793676930274939,"high":0.3793676930274939},{"q":0.15625,"low":0.37253743184497023,"high":0.37253743184497023},{"q":0.1875,"low":0.3657071706624466,"high":0.3657071706624466},{"q":0.21875,"low":0.3634503435645833,"high":0.3634503435645833},{"q":0.25,"low":0.3638623843672446,"high":0.3638623843672446},{"q":0.28125,"low":0.3635626940740669,"high":0.3635626940740669},{"q":0.3125,"low":0.3631953040163831,"high":0.3631953040163831},{"q":0.34375,"low":0.36282791395869934,"high":0.36282791395869934},{"q":0.375,"low":0.3624605239010155,"high":0.3624605239010155},{"q":0.40625,"low":0.36209313384333175,"high":0.36209313384333175},{"q":0.4375,"low":0.361725743785648,"high":0.361725743785648},{"q":0.46875,"low":0.3613583537279642,"high":0.3613583537279642},{"q":0.5,"low":0.3609909636702804,"high":0.3609909636702804},{"q":0.53125,"low":0.36064623513171823,"high":0.36064623513171823},{"q":0.5625,"low":0.3611905447627628,"high":0.3611905447627628},{"q":0.59375,"low":0.3617345707328308,"high":0.3617345707328308},{"q":0.625,"low":0.3622785967028988,"high":0.3622785967028988},{"q":0.65625,"low":0.36282262267296683,"high":0.36282262267296683},{"q":0.6875,"low":0.36336664864303486,"high":0.36336664864303486},{"q":0.71875,"low":0.36419810514135353,"high":0.36419810514135353},{"q":0.75,"low":0.3651595918532626,"high":0.3651595918532626},{"q":0.78125,"low":0.43711452173475196,"high":0.43711452173475196},{"q":0.8125,"low":0.4291361727314326,"high":0.4291361727314326},{"q":0.84375,"low":0.3957074333845095,"high":0.433510194928383},{"q":0.875,"low":0.3806144479626065,"high":0.4285063191549058},{"q":0.90625,"low":0.3853024859453107,"high":0.4222542800857712},{"q":0.9375,"low":0.39256109214039514,"high":0.39256109214039514},{"q":0.96875,"low":0.39727859707470436,"high":0.39727859707470436},{"q":1,"low":null,"high":null}]},{"z":0.34,"le":0.6992702627115034,"te":-0.215,"profiles":[{"q":0,"low":0.4678195999842401,"high":0.4678195999842401},{"q":0.03125,"low":0.42999182000487796,"high":0.4943480186571686},{"q":0.0625,"low":0.419381511467633,"high":0.5026401586993967},{"q":0.09375,"low":0.4106201778800589,"high":0.5074517844992668},{"q":0.125,"low":0.40228411559900507,"high":0.5076988009249224},{"q":0.15625,"low":0.3939480533179513,"high":0.5079458173505779},{"q":0.1875,"low":0.38561199103689753,"high":0.5081928337762334},{"q":0.21875,"low":0.37727592875584376,"high":0.5084398502018889},{"q":0.25,"low":0.36893986647478993,"high":0.5073254031672325},{"q":0.28125,"low":0.367844819518334,"high":0.50497122747887},{"q":0.3125,"low":0.36745380663238447,"high":0.5026170517905074},{"q":0.34375,"low":0.3670627937464349,"high":0.5002628761021449},{"q":0.375,"low":0.3666717808604854,"high":0.49790870041378243},{"q":0.40625,"low":0.36628076797453585,"high":0.49555452472541994},{"q":0.4375,"low":0.36588975508858634,"high":0.4932003490370574},{"q":0.46875,"low":0.3654987422026368,"high":0.4908461733486949},{"q":0.5,"low":0.3651077293166873,"high":0.4884919976603324},{"q":0.53125,"low":0.3647167164307377,"high":0.48613782197196986},{"q":0.5625,"low":0.364259213848228,"high":0.4839012977373622},{"q":0.59375,"low":0.3689976327295671,"high":0.479706915383015},{"q":0.625,"low":0.3707818783651238,"high":0.4753427659100648},{"q":0.65625,"low":0.37106452396934714,"high":0.470553793556749},{"q":0.6875,"low":0.3714247137736604,"high":0.4650992810049583},{"q":0.71875,"low":0.37178490357797356,"high":0.45964476845316765},{"q":0.75,"low":0.3721450933822868,"high":0.45419025590137696},{"q":0.78125,"low":0.3723538651921881,"high":0.44873574334958627},{"q":0.8125,"low":0.43413927970207056,"high":0.44331191404507625},{"q":0.84375,"low":0.4258408279086047,"high":0.4381213096116847},{"q":0.875,"low":0.3819786638882898,"high":0.43185691007784444},{"q":0.90625,"low":0.3871992343005637,"high":0.4249928610683156},{"q":0.9375,"low":0.3940683568610309,"high":0.41877621075343374},{"q":0.96875,"low":0.40437071713680073,"high":0.41333665140596465},{"q":1,"low":0.40511053356167653,"high":0.4052021852325019}]},{"z":0.36,"le":0.6879058087725856,"te":-0.215,"profiles":[{"q":0,"low":0.4714052828424026,"high":0.4714052828424026},{"q":0.03125,"low":0.43057820935982843,"high":0.495429371366873},{"q":0.0625,"low":0.4206852340754323,"high":0.503618439432019},{"q":0.09375,"low":0.41215328118547423,"high":0.5081054610224851},{"q":0.125,"low":0.40392083683851365,"high":0.5083494070138216},{"q":0.15625,"low":0.395688392491553,"high":0.508593353005158},{"q":0.1875,"low":0.38745594814459244,"high":0.5088372989964944},{"q":0.21875,"low":0.3792235037976318,"high":0.5090812449878309},{"q":0.25,"low":0.3717541057821119,"high":0.5083096900169333},{"q":0.28125,"low":0.3709503793099368,"high":0.5059847769243979},{"q":0.3125,"low":0.370564226746053,"high":0.5036598638318626},{"q":0.34375,"low":0.3701780741821692,"high":0.5013349507393272},{"q":0.375,"low":0.3697919216182854,"high":0.49901003764679186},{"q":0.40625,"low":0.3694057690544016,"high":0.4966851245542565},{"q":0.4375,"low":0.3690196164905178,"high":0.49436021146172116},{"q":0.46875,"low":0.368633463926634,"high":0.4920352983691858},{"q":0.5,"low":0.3682473113627502,"high":0.48971038527665045},{"q":0.53125,"low":0.3678611587988664,"high":0.4873854721841151},{"q":0.5625,"low":0.3672951132232882,"high":0.4854470118350023},{"q":0.59375,"low":0.37560480963150555,"high":0.4812045711393882},{"q":0.625,"low":0.37764724690074886,"high":0.47689466840035316},{"q":0.65625,"low":0.37944854373103953,"high":0.4719275632920057},{"q":0.6875,"low":0.3999601571810381,"high":0.4665408507761368},{"q":0.71875,"low":0.3806029506896845,"high":0.46115413826026797},{"q":0.75,"low":0.3810451745122603,"high":0.45576742574439905},{"q":0.78125,"low":0.44136534456410303,"high":0.4503807132285302},{"q":0.8125,"low":0.4330298079594612,"high":0.4450446189229079},{"q":0.84375,"low":0.4281274798006716,"high":0.43991853412600046},{"q":0.875,"low":0.3848640398290224,"high":0.43363084158567894},{"q":0.90625,"low":0.3900197181252504,"high":0.4268521132652119},{"q":0.9375,"low":0.39695502267220234,"high":0.4212074330695152},{"q":0.96875,"low":0.40700011250610657,"high":0.4158054675750309},{"q":1,"low":0.407751670626538,"high":0.4078355309676601}]},{"z":0.4,"le":0.6682603258131654,"te":-0.215,"profiles":[{"q":0,"low":0.4730458915611865,"high":0.4730458915611865},{"q":0.03125,"low":0.4332061752992062,"high":0.4967251406509224},{"q":0.0625,"low":0.4243284282123719,"high":0.5047360304436902},{"q":0.09375,"low":0.41603478834036556,"high":0.5093886548652785},{"q":0.125,"low":0.4079814660497271,"high":0.5096272930639646},{"q":0.15625,"low":0.3999281437590887,"high":0.5098659312626506},{"q":0.1875,"low":0.39187482146845026,"high":0.5101045694613366},{"q":0.21875,"low":0.38382149917781183,"high":0.5103784421312841},{"q":0.25,"low":0.37810168248973786,"high":0.5104688136911303},{"q":0.28125,"low":0.3771918292618288,"high":0.5081944862079661},{"q":0.3125,"low":0.37681407863039446,"high":0.505920158724802},{"q":0.34375,"low":0.3764363279989601,"high":0.5036458312416378},{"q":0.375,"low":0.37605857736752574,"high":0.5013715037584736},{"q":0.40625,"low":0.3756808267360914,"high":0.4990971762753094},{"q":0.4375,"low":0.375303076104657,"high":0.4968228487921452},{"q":0.46875,"low":0.37492532547322266,"high":0.4945485213089811},{"q":0.5,"low":0.3745475748417883,"high":0.4922741938258169},{"q":0.53125,"low":0.37416982421035394,"high":0.4899998663426527},{"q":0.5625,"low":0.37341047283139683,"high":0.48859141844683557},{"q":0.59375,"low":0.38387256782404655,"high":0.48439122088236947},{"q":0.625,"low":0.3902488780420415,"high":0.48017509328576224},{"q":0.65625,"low":0.39288815086978257,"high":0.47497651843503813},{"q":0.6875,"low":0.3963563715426548,"high":0.46960794664525995},{"q":0.71875,"low":0.44465488391574814,"high":0.46433843856855805},{"q":0.75,"low":0.4463816085840746,"high":0.4590689304918562},{"q":0.78125,"low":0.4423758168526074,"high":0.4537994224151543},{"q":0.8125,"low":0.43758015386682836,"high":0.44861506220993047},{"q":0.84375,"low":0.40966761942249613,"high":0.4435815301697385},{"q":0.875,"low":0.3905643651088399,"high":0.4372713020776978},{"q":0.90625,"low":0.3956078658233881,"high":0.4306400657662669},{"q":0.9375,"low":0.4026644908415526,"high":0.42610739149501414},{"q":0.96875,"low":0.41225643981840365,"high":0.4207706305338712},{"q":1,"low":0.41303394475626093,"high":0.41310222243797656}]},{"z":0.45,"le":0.6437034721138902,"te":-0.215,"profiles":[{"q":0,"low":0.4750966524596664,"high":0.4750966524596664},{"q":0.03125,"low":0.4364911327234284,"high":0.49834485225598424},{"q":0.0625,"low":0.4288824208835462,"high":0.5061330192082792},{"q":0.09375,"low":0.4208866722839797,"high":0.5109926471687704},{"q":0.125,"low":0.413057252563744,"high":0.5112246506266434},{"q":0.15625,"low":0.40522783284350833,"high":0.5114566540845163},{"q":0.1875,"low":0.3973984131232726,"high":0.5116886575423895},{"q":0.21875,"low":0.3895689934030369,"high":0.5124944413903094},{"q":0.25,"low":0.38603615337427044,"high":0.5131677182838765},{"q":0.28125,"low":0.38499364170169387,"high":0.5109566228124264},{"q":0.3125,"low":0.38462639348582134,"high":0.5087455273409761},{"q":0.34375,"low":0.38425914526994875,"high":0.506534431869526},{"q":0.375,"low":0.3838918970540762,"high":0.5043233363980758},{"q":0.40625,"low":0.38352464883820364,"high":0.5021122409266255},{"q":0.4375,"low":0.38315740062233106,"high":0.49990114545517533},{"q":0.46875,"low":0.38279015240645853,"high":0.4976900499837251},{"q":0.5,"low":0.38242290419058594,"high":0.4954789545122749},{"q":0.53125,"low":0.38192119162244287,"high":0.49357578151466686},{"q":0.5625,"low":0.38105467234153256,"high":0.4924734417296687},{"q":0.59375,"low":0.3905702811485163,"high":0.4883745330610961},{"q":0.625,"low":0.4446319345061948,"high":0.4842756243925235},{"q":0.65625,"low":0.44471905812248863,"high":0.4788796964048528},{"q":0.6875,"low":0.4458539094089209,"high":0.473441816481664},{"q":0.71875,"low":0.44753262679805705,"high":0.46831881395392083},{"q":0.75,"low":0.4492113441871933,"high":0.46319581142617766},{"q":0.78125,"low":0.4479304177705531,"high":0.4580728088984345},{"q":0.8125,"low":0.44326808625103725,"high":0.4530781163187086},{"q":0.84375,"low":0.4075764233797544,"high":0.44817947442875244},{"q":0.875,"low":0.3976897717086119,"high":0.4418218776927214},{"q":0.90625,"low":0.40259305044606025,"high":0.4355869688338864},{"q":0.9375,"low":0.4097480002680943,"high":0.4321714485195007},{"q":0.96875,"low":0.4188268489587749,"high":0.4269770842324216},{"q":1,"low":0.4196367874184146,"high":0.41968558677587214}]},{"z":0.5,"le":0.619146618414615,"te":-0.215,"profiles":[{"q":0,"low":0.4771474133581463,"high":0.4771474133581463},{"q":0.03125,"low":0.4397760901476506,"high":0.499964563861046},{"q":0.0625,"low":0.43343641355472057,"high":0.5075300079728682},{"q":0.09375,"low":0.4257385562275939,"high":0.5125966394722622},{"q":0.125,"low":0.4181330390777609,"high":0.5128220081893222},{"q":0.15625,"low":0.4105275219279279,"high":0.5130473769063822},{"q":0.1875,"low":0.4029220047780949,"high":0.5132727456234423},{"q":0.21875,"low":0.39670721863197267,"high":0.5146618750695273},{"q":0.25,"low":0.3939706242588029,"high":0.5158666228766228},{"q":0.28125,"low":0.3927954541415589,"high":0.5137187594168866},{"q":0.3125,"low":0.39243870834124817,"high":0.5115708959571503},{"q":0.34375,"low":0.3920819625409374,"high":0.509423032497414},{"q":0.375,"low":0.39172521674062666,"high":0.5072751690376779},{"q":0.40625,"low":0.39136847094031585,"high":0.5051273055779416},{"q":0.4375,"low":0.3910117251400051,"high":0.5029794421182054},{"q":0.46875,"low":0.39065497933969434,"high":0.5008315786584692},{"q":0.5,"low":0.3902982335393836,"high":0.49868371519873295},{"q":0.53125,"low":0.3895406107655486,"high":0.4974761520671294},{"q":0.5625,"low":0.3886988718516683,"high":0.4963395349803607},{"q":0.59375,"low":0.39726799447298605,"high":0.49235784523982273},{"q":0.625,"low":0.40523980328401976,"high":0.48837615549928476},{"q":0.65625,"low":0.44871335861769984,"high":0.4827828743746674},{"q":0.6875,"low":0.4494191427220615,"high":0.47727568631806805},{"q":0.71875,"low":0.450410369680366,"high":0.47229918933928355},{"q":0.75,"low":0.4520410797903119,"high":0.4673226923604991},{"q":0.78125,"low":0.4534850186884988,"high":0.4623461953817147},{"q":0.8125,"low":0.4489560186352462,"high":0.45753783645555623},{"q":0.84375,"low":0.40498307717314,"high":0.4526349595965856},{"q":0.875,"low":0.4048151783083838,"high":0.44637245330774505},{"q":0.90625,"low":0.40932605571588493,"high":0.44068441129391017},{"q":0.9375,"low":0.41670182561927255,"high":0.43775460692206075},{"q":0.96875,"low":0.42539725809914625,"high":0.433183537930972},{"q":1,"low":0.42623963008056825,"high":0.42626895111376767}]},{"z":0.6,"le":0.5700329110160647,"te":-0.215,"profiles":[{"q":0,"low":0.48124893515510614,"high":0.48124893515510614},{"q":0.03125,"low":0.446346004996095,"high":0.5032039870711695},{"q":0.0625,"low":0.4425443988970693,"high":0.5098840922203208},{"q":0.09375,"low":0.43544232411482214,"high":0.5155834359741671},{"q":0.125,"low":0.42828461210579466,"high":0.5160167233146797},{"q":0.15625,"low":0.4211269000967671,"high":0.5162288225501137},{"q":0.1875,"low":0.4149904989684648,"high":0.5165038091760975},{"q":0.21875,"low":0.41241503249816636,"high":0.5189967424279631},{"q":0.25,"low":0.409839566027868,"high":0.5212644320621153},{"q":0.28125,"low":0.40839907902128897,"high":0.519243032625807},{"q":0.3125,"low":0.4080633380521018,"high":0.5172216331894987},{"q":0.34375,"low":0.4077275970829146,"high":0.5152002337531904},{"q":0.375,"low":0.40739185611372747,"high":0.5131788343168822},{"q":0.40625,"low":0.4070561151445403,"high":0.5111574348805739},{"q":0.4375,"low":0.40672037417535317,"high":0.5091360354442656},{"q":0.46875,"low":0.4063638054114006,"high":0.5072037765041596},{"q":0.5,"low":0.4055716272315803,"high":0.506240334838107},{"q":0.53125,"low":0.40477944905176005,"high":0.5052768931720545},{"q":0.5625,"low":0.40398727087193975,"high":0.5040717214817446},{"q":0.59375,"low":0.4106634211219256,"high":0.500324469597276},{"q":0.625,"low":0.41579989826590424,"high":0.49604450499621144},{"q":0.65625,"low":0.45670270385748,"high":0.49058923031429663},{"q":0.6875,"low":0.4573661878598042,"high":0.4851339556323819},{"q":0.71875,"low":0.4580304161114861,"high":0.48025994011000905},{"q":0.75,"low":0.4586946443631679,"high":0.475576454229142},{"q":0.78125,"low":0.4593588726148498,"high":0.47089296834827504},{"q":0.8125,"low":0.46033188340366404,"high":0.4664039499077942},{"q":0.84375,"low":0.41458337870177886,"high":0.46136738080404244},{"q":0.875,"low":0.4190659915079278,"high":0.45597199703115027},{"q":0.90625,"low":0.4225784842995493,"high":0.4508792962139576},{"q":0.9375,"low":0.4306094763216289,"high":0.44892092372718106},{"q":0.96875,"low":0.43853807637988884,"high":0.44559644532807274},{"q":1,"low":null,"high":null}]},{"z":0.7,"le":0.5209192036175142,"te":-0.215,"profiles":[{"q":0,"low":0.485350456952066,"high":0.485350456952066},{"q":0.03125,"low":0.45291591984453944,"high":0.5064434102812932},{"q":0.0625,"low":0.45165238423941806,"high":0.5122152038961415},{"q":0.09375,"low":0.4451460920020504,"high":0.5175579818327308},{"q":0.125,"low":0.43843618513382837,"high":0.5192114384400374},{"q":0.15625,"low":0.4329515234992142,"high":0.5194102681938453},{"q":0.1875,"low":0.4305371849317871,"high":0.5207321748537735},{"q":0.21875,"low":0.42812284636436004,"high":0.523331609786399},{"q":0.25,"low":0.425708507796933,"high":0.5259310447190245},{"q":0.28125,"low":0.424002703901019,"high":0.5247673058347275},{"q":0.3125,"low":0.4236879677629555,"high":0.5228723704218471},{"q":0.34375,"low":0.42337323162489193,"high":0.5209774350089668},{"q":0.375,"low":0.42305849548682833,"high":0.5190824995960864},{"q":0.40625,"low":0.4227437593487648,"high":0.517187564183206},{"q":0.4375,"low":0.4222461396752524,"high":0.5157871330011629},{"q":0.46875,"low":0.4215035222294921,"high":0.5148839667597684},{"q":0.5,"low":0.4207609047837318,"high":0.513980800518374},{"q":0.53125,"low":0.42001828733797153,"high":0.5130776342769796},{"q":0.5625,"low":0.41927566989221127,"high":0.5118039079831286},{"q":0.59375,"low":0.42405884777086517,"high":0.5082910939547293},{"q":0.625,"low":0.4263599932477887,"high":0.5035095647166039},{"q":0.65625,"low":0.42236365326434167,"high":0.4983955862539259},{"q":0.6875,"low":0.42410646010669345,"high":0.49328160779124797},{"q":0.71875,"low":0.42584926694904524,"high":0.4882206908807345},{"q":0.75,"low":0.42759207379139696,"high":0.4838302160977849},{"q":0.78125,"low":0.42933488063374875,"high":0.4795539435313933},{"q":0.8125,"low":0.42932224541221936,"high":0.4753135871170685},{"q":0.84375,"low":0.4291146358555224,"high":0.47062235746409015},{"q":0.875,"low":0.43273900940790555,"high":0.4658482692990476},{"q":0.90625,"low":0.4358309128832136,"high":0.46107418113400506},{"q":0.9375,"low":0.4445171270239852,"high":0.4600872405323013},{"q":0.96875,"low":0.4510663459308916,"high":0.4579267425987378},{"q":1,"low":null,"high":null}]},{"z":0.8,"le":0.4718054962189638,"te":-0.215,"profiles":[{"q":0,"low":0.48945197874902585,"high":0.48945197874902585},{"q":0.03125,"low":0.4594858346929839,"high":0.5095601034526301},{"q":0.0625,"low":0.46076036958176686,"high":0.5145463155719623},{"q":0.09375,"low":0.45484985988927873,"high":0.5195325276912944},{"q":0.125,"low":0.45059029222422087,"high":0.522406153565395},{"q":0.15625,"low":0.4483370815596652,"high":0.5229466400584828},{"q":0.1875,"low":0.4460838708951094,"high":0.5252405230590944},{"q":0.21875,"low":0.44383066023055373,"high":0.5276664771448348},{"q":0.25,"low":0.44157744956599804,"high":0.5300924312305753},{"q":0.28125,"low":0.4396063287807491,"high":0.5302915790436479},{"q":0.3125,"low":0.43931259747380913,"high":0.5285231076541955},{"q":0.34375,"low":0.4390188661668692,"high":0.5267546362647432},{"q":0.375,"low":0.43872240918268446,"high":0.5250928294655864},{"q":0.40625,"low":0.4380293524709842,"high":0.5242499386488502},{"q":0.4375,"low":0.4373362957592839,"high":0.5234070478321138},{"q":0.46875,"low":0.4366432390475836,"high":0.5225641570153774},{"q":0.5,"low":0.43595018233588334,"high":0.5217212661986411},{"q":0.53125,"low":0.435257125624183,"high":0.5208783753819047},{"q":0.5625,"low":0.4345640689124827,"high":0.5195360944845124},{"q":0.59375,"low":0.4374542744198047,"high":0.5157473066804373},{"q":0.625,"low":0.4369200882296732,"high":0.5109746244369963},{"q":0.65625,"low":0.4373971737449283,"high":0.5062019421935552},{"q":0.6875,"low":0.4390236693062499,"high":0.501429259950114},{"q":0.71875,"low":0.4404657703464697,"high":0.49665657770667293},{"q":0.75,"low":0.4402135234724524,"high":0.4925807666611176},{"q":0.78125,"low":0.4399612765984351,"high":0.4881163438878916},{"q":0.8125,"low":0.44072113477796265,"high":0.4840775307690542},{"q":0.84375,"low":0.4433122288496733,"high":0.47962025744715},{"q":0.875,"low":0.4461977851582756,"high":0.4753683456835554},{"q":0.90625,"low":0.45008759551194316,"high":0.47193085742148466},{"q":0.9375,"low":0.4576055812396723,"high":0.47090921902788263},{"q":0.96875,"low":0.45942275735391014,"high":0.46712740146746823},{"q":1,"low":null,"high":null}]}]};
function a321V2RootPoint(ws,q,cy,side,base){
 const z=ws.z;if(z<=.34||z>=.8||q>=.75)return base;
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},weight=smooth((z-.34)/.06)*(1-smooth((z-.5)/.3))*(1-smooth((q-.55)/.20));if(!weight)return base;
 const rows=A321V2RootControls.rows;let k=rows.findIndex(r=>r.z>=z);if(k<=0)return base;const a=rows[k-1],b=rows[k],t=(z-a.z)/(b.z-a.z),le=a.le*(1-t)+b.le*t,te=a.te*(1-t)+b.te*t;
 const value=(r,key)=>{const j=Math.min(31,Math.floor(q*32)),u=q*32-j,p=r.profiles[j],n=r.profiles[j+1];return p[key]===null||n[key]===null?null:p[key]*(1-u)+n[key]*u;},key=cy>=.08*Math.sin(Math.PI*q)?'high':'low',ya=value(a,key),yb=value(b,key);if(ya===null||yb===null)return base;
 // Both sides of the leading edge meet on the same measured centre point.
 const center=r=>(r.profiles[0].low+r.profiles[0].high)/2,leadBlend=1-smooth(q/.05),y=(ya*(1-t)+yb*t)*(1-leadBlend)+(center(a)*(1-t)+center(b)*t)*leadBlend;
 return [base[0]+(le+(te-le)*q-base[0])*weight,base[1]+(y-base[1])*weight,side*z];
}

// EVA Air B-16227. The white airframe is complete before any paint is applied.
const a321V2Paints = {
 eva: {
  green:'#009448',orange:'#f26722',belly:'#0b6042',registration:'B-16227',
  configureCabin(mat){
   const paint=new THREE.Color(this.belly).convertSRGBToLinear();
   mat.customProgramCacheKey=()=> 'eva-root-3';
   mat.onBeforeCompile=shader=>{
    // Use the same spanwise paint boundary across the fairing and inboard closure.
    // The white wing starts just outside the cabin radius (~0.298) on both sides.
    shader.vertexShader='varying vec3 evaLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\nevaLocal=position;');
    shader.fragmentShader='varying vec3 evaLocal;\n'+shader.fragmentShader.replace('#include <map_fragment>',[
     '#include <map_fragment>',
     'float span=abs(evaLocal.z);',
     'if(span>0.305 && span<0.362 && evaLocal.x> -0.35 && evaLocal.x<0.86 && evaLocal.y<0.58){',
     ' float edge=0.310+0.052*smoothstep(0.60,0.786,evaLocal.x);',
     ' float wingWhite=smoothstep(edge-0.001,edge+0.001,span)*smoothstep(0.435,0.465,evaLocal.y);',
     ' diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.9131,0.9216,0.8963),wingWhite);',
     '}'
    ].join('\n'));
    shader.uniforms.bellyPaint={value:paint};
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
     '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,0.99,1.0-smoothstep(0.012,0.052,distance(diffuseColor.rgb,bellyPaint)));');
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
     '#include <lights_fragment_end>\nreflectedLight.directSpecular*=mix(0.18,1.0,smoothstep(0.012,0.052,distance(diffuseColor.rgb,bellyPaint)));');
    shader.fragmentShader='uniform vec3 bellyPaint;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',[
     'float bellyMask=1.0-smoothstep(0.012,0.052,distance(diffuseColor.rgb,bellyPaint));',
     'float shade=0.072/(0.072+gl_FragColor.g);',
     'gl_FragColor.rgb+=bellyMask*shade*vec3(0.003,0.022,0.015);',
     '#include <tonemapping_fragment>'
    ].join('\n'));
   };
  },
  apply(f){
   const key='eva|a321|cabinV2';
   // Reproject only the lower aft band. Door and window coordinates stay fixed.
   const stripeHeight=x=>.459+.041*(x+1.3)+.123*(x+1.3)**2;
   const blend=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
   for(const p of new Set([...f.cleanMesh,...f.stowedExterior,...f.surfaces.flatMap(s=>s.mesh)])){
    if(p.texKey==='white|a321|cabinV2'){
     p.texKey=key;
     // Pad both atlas rows so mip filtering cannot carry belly paint onto the crown.
     const start=p.uvs.reduce((s,v)=>s+v[1],0)/p.uvs.length>.75?.75:.5;
     if(p.airframePart==='a321Fillet'){
      // Sample the same continuous stripe as the adjacent body, on each side.
      p.uvs=p.vertices.map(([x,y,z])=>[.5+Math.sign(z)*x/6.18,(z>0?.5:.75)+(116+(y-.545)*400)/1024]);
     }else p.uvs=p.uvs.map(([u,v],i)=>{
      const [x,y]=p.vertices[i],pixel=256-(v-start)*1024;
      const fade=blend((x+2.75)/.6)*blend((-x-1.05)/.43)*blend((pixel-147)/30)*blend((251-pixel)/32);
      const target=184+(stripeHeight(x)-y)*440;
      // Align the stripe across the transition from fairing to fuselage.
      const root=blend((x+.54)/.31)*blend((1.06-x)/.21)*blend((pixel-108)/22)*blend((166-pixel)/18);
      const aligned=140+(.545-y)*400;
      v+=(fade*(pixel-target)+root*(pixel-aligned))/1024;
      return [Math.max(.002,Math.min(.998,u)),Math.max(start+.004,Math.min(start+.246,v))];
     });
    }
    // Inboard closure ends at the fairing rim. Keep the outer wing and flaps white.
    if(p.airframePart==='fixed'&&p.vertices.every(([x,y,z])=>x>-.35&&x<.23&&Math.abs(z)<.361&&y>.32&&y<.54)){
     p.texKey=key;
     delete p.finish; // White enamel would override the cabin texture.
     p.uvs=p.vertices.map(()=>[.5,.53]);
    }
    if(['a321Fin','a321Rudder'].includes(p.airframePart)){
     delete p.finish;
     p.texKey=key;
     p.uvs=p.vertices.map(([x,y])=>[(-1.8-x)/1.15,.49*(y-.75)/.93]);
    }
    if(p.airframePart==='a321WingFence'){
     p.texKey=key;
     p.uvs=p.vertices.map(([x,y])=>[.012+.055*(-x-.515)/.208,.05+.2*(y-.5549)/.123]);
    }
   }
   for(const g of f.gears)for(const p of [...g.doors.flatMap(d=>d.mesh),...(g.closedSkin||[]),...(g.stowedLegCover||[])])
    if(p.vertices.every(v=>Math.abs(v[2])<.32))p.color=this.belly;
  },
  body(g,px,y0,isPort){
   const X=x=>px(x/6.18);
   g.save();g.translate(0,y0);
   // Swept green aft section, then a separate orange waterline.
   g.fillStyle=this.green;g.beginPath();g.moveTo(X(-3.12),-5);
   g.lineTo(X(-1.969),-5);g.bezierCurveTo(X(-1.86),54,X(-1.46),140,X(-1.10),169);
   g.lineTo(X(-3.12),270);g.fill();
   g.fillStyle=this.belly;g.beginPath();g.moveTo(X(-3.12),208);
   // Long tangent-matched sweep across both wing roots.
   g.bezierCurveTo(X(-2.72),207,X(-2.52),183,X(-2.15),178);
   g.bezierCurveTo(X(-1.41),168,X(-.56),136,X(.32),136);
   g.bezierCurveTo(X(1.20),136,X(1.97),173,X(2.38),192);
   g.bezierCurveTo(X(2.79),211,X(2.86),246,X(2.94),269);
   g.lineTo(X(-3.12),270);g.closePath();g.fill();
   g.strokeStyle=this.orange;g.lineWidth=6.5;g.stroke();
   g.restore();
   drawA321V2Cabin(g,px,y0,isPort,true);
   g.save();g.translate(0,y0);
   g.fillStyle=this.green;
   // Block lettering on the same baseline on both sides.
   g.save();g.translate(X(1.35),21);g.scale(.91,1.12);g.translate(-161,0);
   const letters=['M0 0H47V10H17V14H47V24H17V28H47V38H0Z',
   'M52 0H71L84 25L97 0H116L95 38H73Z',
   'M106 38L128 0H149L171 38H152L149 32H128L125 38ZM133 23H144L138.5 12Z',
   'M174 38L196 0H217L239 38H220L217 32H196L193 38ZM201 23H212L206.5 12Z',
   'M242 0H259V38H242Z',
   'M266 0H302Q319 0 319 12Q319 19 312 20Q319 22 319 30V38H302V30Q302 25 296 25H283V38H266ZM283 10V16H298Q304 16 302 12Q302 10 298 10Z'];
   for(const d of letters){if(d.startsWith('M174'))g.translate(3,0);g.fill(new Path2D(d),'evenodd');}
   g.restore();
   g.textAlign='center';g.font='bold 17px Arial';g.fillStyle='#222a30';
   g.fillText(this.registration,X(2.12),143);
   g.fillStyle='white';g.fillText(this.registration,X(-1.615),145);
   g.font='italic bold 8px Arial';g.fillText('AIRBUS A321',X(-1.25),185);
   g.save();g.translate(X(2.52),79);
   for(let i=0;i<5;i++){g.rotate(2*Math.PI/5);g.fillStyle='#667175';g.fill(new Path2D('M-4 -7L0 -13L4 -7L1 -4Z'));g.fillStyle='#bac1c1';g.fill(new Path2D('M0 -13L4 -7L1 -4Z'));}
   g.restore();g.restore();
  },
  fin(g){
   g.fillStyle=this.green;g.fillRect(0,512,2048,512);
   // Physical coordinates span both the fin and the deflecting rudder.
   g.save();g.translate((2.446-1.8)*2048/1.15,1024-(1.215-.75)*1024*.49/.93);
   g.scale(.273*2048/1.15,.273*1024*.49/.93);
   const ellipse=(rx,ry)=>{g.beginPath();g.ellipse(0,0,rx,ry,0,0,Math.PI*2);};
   ellipse(1,1);g.fillStyle='white';g.fill();g.strokeStyle='#dd581b';g.lineWidth=.055;g.stroke();g.clip();
   g.lineWidth=.027;
   for(const width of [.34,.68]){ellipse(width,1);g.stroke();}
   for(const y of [-.81,-.38,.38,.81]){
    g.beginPath();g.moveTo(-1,y*1.34);g.quadraticCurveTo(0,y*.66,1,y*1.34);g.stroke();
   }
   g.beginPath();g.moveTo(-1,0);g.lineTo(1,0);g.moveTo(0,-1);g.lineTo(0,1);g.stroke();
   g.beginPath();for(let i=0;i<16;i++){
    const t=i*Math.PI/8,r=i%2?.225:i%4?.41:i%8?.54:.65;
    g.lineTo(Math.sin(t)*r,-Math.cos(t)*r);
   }
   g.closePath();g.strokeStyle='white';g.lineWidth=.058;g.stroke();g.fillStyle=this.green;g.fill();g.restore();
   // Small dorsal wedge only, ending below the globe.
   g.save();g.translate(0,1024);g.scale(2048/1.15,-1024*.49/.93);
   g.beginPath();g.moveTo(.06,.05);g.lineTo(.104,.05);
   g.lineTo(.267,.25);g.lineTo(.06,.25);
   g.closePath();g.fillStyle='#f5f6f3';g.fill();g.restore();
   // Fence stripe rises slightly aft. Leave bleed around both lower corners.
   g.beginPath();g.moveTo(0,955);g.lineTo(156,929);
   g.lineTo(156,1024);g.lineTo(0,1024);g.closePath();
   g.fillStyle=this.belly;g.fill();
   g.beginPath();g.moveTo(0,955);g.lineTo(156,929);
   g.lineWidth=15;g.strokeStyle=this.orange;g.stroke();
  }
 }
};

// Relax shading across the belly and fairing without moving the skin.
function smoothA321Belly(f){
 const points=new Map(),clamp=t=>Math.max(0,Math.min(1,t));
 const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);};
 const mix=(a,b,t)=>unit(a.map((v,i)=>v+(b[i]-v)*t));
 for(const p of new Set([...f.cleanMesh,...f.stowedExterior])){
  if(!['a321V2BodySkin','a321Fillet'].includes(p.airframePart)||!p.normalHintsOriented)continue;
  if(!p.vertices.some(([x,y])=>x> -1.05&&x<1.9&&y<.63))continue;
  const row=p.vertices.map((v,i)=>{
   const key=v.map(x=>Math.round(x*1e7)).join();
   if(!points.has(key)){
    const [x,y,z]=v;
    const w=clamp((x+1.05)/.37)*clamp((1.9-x)/.28)*clamp((.63-y)/.105)*clamp((.360339-Math.abs(z))/.029);
    points.set(key,{w,n:unit(p.normalHints[i].slice(0,3)),refs:[],edges:new Set()});
   }
   const a=points.get(key);a.refs.push([p,i]);return a;
  });
  row.forEach((a,i)=>{const b=row[(i+1)%row.length];a.edges.add(b);b.edges.add(a);});
 }
 for(let pass=0;pass<4;pass++){
  for(const a of points.values())if(a.w){
   const sum=[0,0,0];
   for(const b of a.edges)for(let j=0;j<3;j++)sum[j]+=b.n[j];
   a.next=mix(a.n,unit(sum),.48*a.w);
  }
  for(const a of points.values())if(a.next)a.n=a.next;
 }
 for(const a of points.values())if(a.w){
  const hint=a.n.concat(1);
  for(const [p,i] of a.refs)p.normalHints[i]=hint;
 }
}
// Smooth final shell positions after the tail reshaping pass. Keep the
// exhaust, doors, root fillet and the already finished nose independent.
function smoothA321AftSkin(f){
 const points=new Map(),panels=new Set([...f.cleanMesh,...f.stowedExterior]);
 const key=v=>v.map(x=>Math.round(x*1e7)).join(',');
 const unit=v=>{const length=Math.hypot(...v);return v.map(x=>x/length);};
 const mix=(a,b,w)=>unit(a.map((x,i)=>x+w*(b[i]-x)));
 for(const p of panels){
  if(!p.texKey||!p.smooth||p.vertices.length!==4||
     (p.airframePart&&p.airframePart!=='a321V2BodySkin')||p.vertices[0][0]>=1.9)continue;
  const row=p.vertices.map(v=>{
   const id=key(v);
   if(!points.has(id))points.set(id,{v,refs:[],neighbors:new Set(),faces:[]});
   return points.get(id);
  });
  for(let i=0;i<4;i++){
   const a=row[i],b=row[(i+1)%4],c=row[(i+3)%4];
   a.refs.push([p,i]);a.neighbors.add(b);a.neighbors.add(c);
   const [x,y,z]=b.v.map((t,j)=>t-a.v[j]),[u,v,w]=c.v.map((t,j)=>t-a.v[j]);
   const n=[y*w-z*v,z*u-x*w,x*v-y*u];
   if(Math.hypot(...n)>1e-12)a.faces.push(unit(n));
   if(p.normalHints)a.original=p.normalHints[i].slice(0,3);
  }
 }
 for(const a of points.values()){
  const [x,y]=a.v;
  const sum=a.faces.reduce((s,n)=>s.map((v,i)=>v+n[i]),[0,0,0]);
  a.n=x>-1.05&&a.original?a.original:unit(sum);
  const fade=Math.min(1,Math.max(0,(y-.57)/.13));
  a.weight=x<=-1.05?1:Math.min(1,Math.max(0,(1.15-x)/.28),Math.max(fade,Math.min(1,(-.33-x)/.36)));
 }
 // Symmetric passes suppress station-to-station changes without weighting
 // long panels more heavily. Pin the existing lower fairing normals.
 for(let pass=0;pass<4;pass++){
  for(const a of points.values()){
   if(!a.weight)continue;
   const s=[0,0,0];
   for(const b of a.neighbors)for(let j=0;j<3;j++)s[j]+=b.n[j];
   a.next=mix(a.n,unit(s),.56*a.weight);
  }
  for(const a of points.values())if(a.next)a.n=a.next;
 }
 for(const a of points.values()){
  if(!a.weight)continue;
  const hint=a.n.concat(1);
  for(const [p,i] of a.refs){
   if(!p.normalHints)p.normalHints=[];
   p.normalHintsOriented=true;p.normalHints[i]=hint;
  }
 }
}
// Keep the axle and retraction axis. Rake the top of the strut forward
// into the fixed wing, including the cross tube and its upper cover mount.
function clearA321MainLegs(f){
 const mains=f.gears.filter(g=>g.side);
 // Route the narrow service line on the outboard face of both struts.
 const lines=side=>mains.find(g=>g.side===side).mesh.filter(p=>p.color==='#43535c');
 const right=lines(1);
 lines(-1).forEach((p,i)=>{
  p.vertices=right[i].vertices.map(([x,y,z])=>[x,y,-z]).reverse();
 });
 for(const g of mains){
  const move=([x,y,z])=>[x+.143*Math.max(0,(y-.145)/(g.pivot[1]-.145)),y,z];
  for(const p of g.mesh){
   if(p.gearPart==='tire'||p.gearPart==='hub')continue;
   p.vertices=p.vertices.map(move);
   // The seated guard is interpolated in folded-leg coordinates. Its
   // outboard end must stay ahead of the flap even with the gear parked.
   if(p.seat)p.seat=p.seat.map(([x,y,z])=>{
    const t=Math.min(1,Math.max(0,(y+.28)/.085));
    return [x+.045+.133*t,y,z];
   });
  }
  const [inner,outer]=g.braces;
  inner.fixed=[.044,.452,g.side*.409];
  outer.fixed=[.078,.457,g.side*.721];
  inner.fold=[.036,-.018,-g.side*.025];
  outer.fold=[.021,-.012,g.side*.017];
  for(const b of g.braces)b.moving=move(b.moving);
 }
}


// Fair interior strips only. Keep all open edges, non-quad junctions and
// shared seams fixed. Work from the original coordinates on each pass.
function fairA321Skin(f){
 const parts=new Set(['a321V2NacelleOuter','fixed','a321Fillet']);
 const meshes=[...new Set([...f.cleanMesh,...f.stowedExterior])];
 const key=q=>q.map(x=>Math.round(x*1e7)).join(',');
 const points=new Map(),locked=new Set();
 for(const s of f.surfaces)for(const p of s.mesh)for(const q of p.vertices)locked.add(key(q));
 for(const p of meshes){
  const part=p.airframePart,v=p.vertices;
  if((part==='fixed'||part==='a321Fillet')&&!p.texKey&&p.color==='#f5f6f3')p.finish='enamel';
  if(!parts.has(part)||!p.smooth||v.length!==4){
   for(const q of v)locked.add(key(q));
   continue;
  }
  const ids=v.map(key);
  ids.forEach((id,i)=>{
   if(!points.has(id))points.set(id,{part,q:v[i],links:new Set(),refs:[]});
   const a=points.get(id);
   if(a.part!==part)locked.add(id);
   a.refs.push([p,i]);
   a.links.add(ids[(i+1)%4]);a.links.add(ids[(i+3)%4]);
  });
 }
 const clamp=(x,t)=>Math.max(-t,Math.min(t,x));
 for(const [id,a] of points){
  if(locked.has(id)||a.links.size!==4)continue;
  const [x,y,z]=a.q,wing=a.part==='fixed',root=a.part==='a321Fillet';
  if(wing&&Math.abs(z)<.48||root&&(y<.47||Math.abs(z)<.295))continue;
  const axis=wing?2:0;
  const neighbors=Array.from(a.links,k=>points.get(k)).sort((b,c)=>b.q[axis]-c.q[axis]);
  const l=neighbors[0],r=neighbors[3],u=a.q[axis]-l.q[axis],v=r.q[axis]-a.q[axis];
  if(Math.min(u,v)<.003||Math.max(u,v)>4*Math.min(u,v))continue;
  if(root&&Math.max(...neighbors.slice(1,3).map(b=>Math.abs(b.q[0]-x)))>.45*Math.min(u,v))continue;
  const mid=(b,c)=>(b*v+c*u)/(u+v);
  const limit=wing ? .0019 : root ? .0012 : .00085;
  const q=a.q.map((t,i)=>i===1||(!wing&&!root&&i===2)?t+clamp(.38*(mid(l.q[i],r.q[i])-t),limit):t);
  const hint=b=>b.refs[0][0].normalHints?.[b.refs[0][1]];
  const n=hint(a),left=hint(l),right=hint(r);
  let normal;
  if(n&&left&&right){
   const d=n.slice(0,3).map((t,i)=>.52*t+.48*mid(left[i],right[i]));
   const len=Math.hypot(...d);
   if(len>.94)normal=d.map(t=>t/len).concat(n[3]);
  }
  a.update={q,normal};
 }
 for(const a of points.values())if(a.update)for(const [p,i] of a.refs){
  p.vertices[i]=a.update.q;
  if(a.update.normal&&p.normalHints)p.normalHints[i]=a.update.normal;
 }

 // Match the fixed upper skin to the inboard flap at its neutral stop.
 // Apply the same ordinate to all copies of a station, including end caps.
 for(const p of meshes)if(p.airframePart==='fixed'){
  p.vertices=p.vertices.map(q=>{
   const [x,y,z]=q,s=Math.abs(z);
   if(y<.48||x<.025||x>.12)return q;
   if(Math.abs(s-.360339)<1e-7)return [x,x>.07 ? .4940 : .4960,z];
   if(Math.abs(s-.5)<1e-7)return [x,.4993-.007*(x+.006),z];
   return q;
  });
 }

 // Share the tangent along the rounded front rim across material batches.
 const rim=new Map();
 for(const p of meshes)if(p.airframePart==='a321Fillet')
  p.vertices.forEach((q,i)=>{
   if(q[0]>.55&&Math.abs(Math.abs(q[2])-.360339)<1e-7)
    rim.set(key(q),p.normalHints[i]);
  });
 for(const p of meshes)if(p.airframePart==='fixed'&&p.smooth&&p.vertices.some(q=>rim.has(key(q))))
  p.normalHints=p.vertices.map((q,i)=>rim.get(key(q))||p.normalHints?.[i]||null);
}
// White inspection finish. Keep geometry, glazing, lights and mechanical materials.
function applyA321V2White(f){
 const internal=new Set((f.rotors||[]).flatMap(r=>r.mesh)),seen=new Set(),meshes=[f.mesh,f.cleanMesh,f.stowedExterior,...(f.surfaces||[]).map(s=>s.mesh),...(f.rotors||[]).map(r=>r.mesh)];
 for(const g of f.gears||[]){meshes.push(g.mesh,g.closedSkin,g.stowedLegCover);for(const d of g.doors||[])meshes.push(d.mesh);}
 for(const ps of meshes)for(const p of ps||[]){if(seen.has(p)||internal.has(p))continue;seen.add(p);const part=p.airframePart||'';
  if(p.texKey){
   // Use physical height around the end doors instead of varying fuselage radius.
   if(p.uvs)p.uvs=p.uvs.map(([u,v],i)=>{
    const [x,y,z]=p.vertices[i],front=x>0,d=Math.abs(x-(front?2.342:-1.906));
    // Keep the nose centreline away from adjoining atlas rows at lower mip levels.
    if(part==='a321V2NoseSkin'&&x>2.48){
     const base=p.uvs.reduce((sum,uv)=>sum+uv[1],0)/p.uvs.length>.75?.75:.5;
     const inset=.012*Math.min(1,(x-2.48)/.14);
     return [u,Math.max(base+inset,Math.min(base+.25-inset,v))];
    }
    const base=z>0?.5:.75,px=(v-base)*1024;
    if(d>.22||Math.abs(z)<.12||px<20||px>246)return [u,v];
    const w=Math.min(1,(.22-d)/.09,(px-20)/28,(246-px)/25);
    const target=front?98.76+(y-.501)*114.1/.276:61.45+(y-.488)*139.9/.276;
    return [u,v+w*(target-px)/1024];
   });
   if(part==='a321V2NoseSkin')p.satinCabin=true;
   p.texKey='white|a321|cabinV2';p.color='#f5f6f3';continue;}
  if(/CockpitSeal|CockpitGlass|Intake|Fan|RetainedExhaust|NacelleRear/.test(part)||part==='beacon'||p.material===6)continue;
  if(p.gearPart){if(/door|closedSkin|stowedLegCover|baySeal/i.test(p.gearPart))p.color='#f5f6f3';continue;}
  if(p.material===3||/^a321V2(Nose|CockpitFrame|Nacelle)/.test(part)||['#00843d','#159950','#e85a1b'].includes(p.color))p.color='#f5f6f3';
 }
 finishWhiteSurfaces(f);

}

// Keep glass reflections planar and avoid weighting short curved strips
// less than adjoining long panels. Never weld vertices or change pivots.
function finishWhiteSurfaces(f){
 const groups=new Map(),panes=new Map();
 const sub=(a,b)=>a.map((x,i)=>x-b[i]);
 const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
 const add=(a,b)=>a.map((x,i)=>x+b[i]);
 const unit=a=>{const len=Math.hypot(...a)||1;return a.map(x=>x/len);};
 for(const p of new Set([...f.cleanMesh,...f.stowedExterior])){
  const part=p.airframePart,v=p.vertices;
  if(part==='a321V2CockpitGlass'){
   const key=p.color+Math.sign(v[0][2]);
   if(!panes.has(key))panes.set(key,{faces:[],sum:[0,0,0]});
   const pane=panes.get(key);
   for(let i=2;i<v.length;i++)pane.sum=add(pane.sum,cross(sub(v[i-1],v[0]),sub(v[i],v[0])));
   pane.faces.push(p);
   continue;
  }
  if(!['a321Fin','a321Stab','a321V2NacelleOuter','a321V2IntakeLip'].includes(part))continue;
  if(p.color==='#f5f6f3'&&!p.texKey)p.finish='enamel';
  if(!p.smooth||v.length!==4)continue;
  const key=part.includes('V2')?'cowl':part;
  if(!groups.has(key))groups.set(key,new Map());
  const points=groups.get(key),n=unit(cross(sub(v[2],v[0]),sub(v[3],v[1])));
  p.normalHints=[];
  v.forEach((q,i)=>{
   const id=q.map(x=>x.toFixed(6)).join();
   if(!points.has(id))points.set(id,[]);
   points.get(id).push({p,i,n});
  });
 }
 for(const {faces,sum} of panes.values()){
  const hint=unit(sum).concat(1);
  for(const p of faces){p.color='#101820';p.material=6;p.smooth=false;p.normalHintsOriented=false;p.normalHints=p.vertices.map(()=>hint);}
 }
 for(const points of groups.values())for(const faces of points.values()){
  for(const {p,i,n} of faces){
   let sum=[0,0,0];
   for(const {n:m} of faces)if(n[0]*m[0]+n[1]*m[1]+n[2]*m[2]>.4)sum=add(sum,m);
   p.normalHints[i]=unit(sum).concat(1);
  }
 }
 for(const s of f.surfaces)if(s.type==='rudder'||s.type==='elevator')
  for(const p of s.mesh)if(p.color==='#f5f6f3'&&!p.texKey)p.finish='enamel';
}

function a321V2(f){const mesh=buildA321V2Unpainted(f);applyA321V2White(f);fairA321Skin(f);clearA321MainLegs(f);smoothA321AftSkin(f);smoothA321Belly(f);a321V2Paints[f.livery]?.apply(f);return a321Devices(f,mesh);}

const A321WingSections=[{"z":1,"profile":[[0.4797,0.4797],[0.479373,0.484952],[0.478401,0.500578],[0.476809,0.526195],[0.474634,0.532932],[0.471931,0.536145],[0.468766,0.539908],[0.466611,0.540126],[0.465322,0.538538],[0.463966,0.536866],[0.462575,0.535152],[0.46121,0.527198],[0.460704,0.517731],[0.460223,0.508736],[0.465054,0.502085]]},{"z":1.3,"profile":[[0.505429,0.505429],[0.50514,0.51008],[0.504279,0.52392],[0.502868,0.546042],[0.500942,0.549835],[0.498548,0.552681],[0.495745,0.556013],[0.493764,0.555771],[0.492623,0.554364],[0.491422,0.552883],[0.49019,0.551709],[0.487955,0.543113],[0.487506,0.535973],[0.487379,0.530837],[0.494594,0.525104]]},{"z":1.6,"profile":[[0.531158,0.531158],[0.530906,0.535209],[0.530157,0.547261],[0.528928,0.563044],[0.527251,0.566738],[0.525166,0.569217],[0.522059,0.572349],[0.520918,0.571415],[0.519924,0.57019],[0.518877,0.568901],[0.515765,0.566514],[0.514699,0.559028],[0.514309,0.555252],[0.516844,0.552477],[0.524134,0.548011]]},{"z":1.9,"profile":[[0.556887,0.556887],[0.556672,0.560337],[0.556034,0.570603],[0.554988,0.580047],[0.553559,0.583641],[0.551572,0.585752],[0.548853,0.588023],[0.548071,0.58706],[0.547225,0.586016],[0.544779,0.585773],[0.541785,0.58132],[0.541444,0.576755],[0.543553,0.576474],[0.547936,0.574508],[0.553011,0.571346]]},{"z":2.2,"profile":[[0.582616,0.582616],[0.582439,0.58547],[0.581911,0.59255],[0.581045,0.59706],[0.579578,0.600549],[0.577315,0.602496],[0.575867,0.603496],[0.575221,0.602708],[0.572258,0.602738],[0.568943,0.601353],[0.568667,0.597303],[0.571127,0.597493],[0.572267,0.597061],[0.575942,0.575942],[0.578494,0.578494]]},{"z":2.45,"profile":[[0.604057,0.604057],[0.60391,0.605247],[0.603234,0.607535],[0.602125,0.611285],[0.600611,0.614783],[0.598847,0.616669],[0.596767,0.61686],[0.59435,0.616883],[0.591731,0.616846],[0.591353,0.616017],[0.5915,0.615265],[0.591646,0.614513],[0.593967,0.593967],[0.596179,0.596179],[0.598219,0.598219]]},{"z":2.55,"profile":[[0.624162,0.624162],[0.624188,0.624188],[0.613433,0.624263],[0.612934,0.624349],[0.611449,0.623987],[0.609602,0.623431],[0.60744,0.62278],[0.605087,0.62205],[0.604583,0.621475],[0.604798,0.621173],[0.605019,0.620862],[0.605445,0.620549],[0.607643,0.62023],[0.60964,0.619926],[0.611484,0.619646]]}];
// Upper envelope constrained by aligned GLB cuts, sampled at the cosine foil nodes.
const a321Shoulder=[
 [.360339,.466,.482,.495,.503,.508,.510,.509,.506,.502,.497,.493,.491,.490],
 [.5,.483,.495,.504,.510,.513,.515,.514,.511,.507,.502,.498,.494,.491],
 [.8,.494,.506,.516,.523,.527,.530,.531,.529,.526,.523,.519,.515,.512],
 [1,.499,.510,.523,.531,.536,.540,.541,.540,.538,.535,.530,.526,.525]
];
function a321OuterWing(ws,q,cy,side,base){
 const p=a321WingBase(ws,q,cy,side,base),z=ws.z;
 if(z<.36||z>1||q<=0||q>=.75||cy<=.08*Math.sin(Math.PI*q))return p;
 const j=Math.round(Math.acos(1-2*q)*20/Math.PI);
 const i=Math.max(1,a321Shoulder.findIndex(r=>r[0]>=z));
 const lo=a321Shoulder[i-1],hi=a321Shoulder[i];
 const t=clamp((z-lo[0])/(hi[0]-lo[0]),0,1);
 const h=lo[j]+t*(hi[j]-lo[j]);
 // Fade into the original hinge section; do not move its vertices.
 const u=clamp((.75-q)/.105,0,1);
 return [p[0],p[1]+(h-p[1])*u*u*(3-2*u),p[2]];
}
function a321WingBase(ws,q,cy,side,base){
 const z=ws.z;
 if(z<=.8)return a321V2RootPoint(ws,q,cy,side,base);
 if(q>=.75||z>=2.57)return base;
 const rows=A321WingSections,k=Math.max(1,rows.findIndex(r=>r.z>=z));
 const j=Math.round(Math.acos(1-2*q)*20/Math.PI),upper=cy>=.08*Math.sin(Math.PI*q)?1:0;
 const a=rows[k-1],b=rows[k],t=clamp((z-a.z)/(b.z-a.z),0,1);
 const y=a.profile[j][upper]*(1-t)+b.profile[j][upper]*t;
 const smooth=v=>v*v*(3-2*v);
 const w=smooth(clamp((z-.8)/.2,0,1))*smooth(clamp((.75-q)/.22,0,1))*smooth(clamp((2.57-z)/.12,0,1));
 return [base[0],base[1]+w*(y-base[1]),base[2]];
}
function finishA321Wing(f){
 // Horizontal fence cuts: height, aft edge, leading edge, half thickness.
 const cuts=[[.5549,-.6743,-.6552,.00035],[.59,-.6745,-.5602,.0028],
 [.6064,-.6747,-.5157,.0042],[.616,-.675,-.515,.0048],
 [.6234,-.686,-.5155,.004],[.63,-.7009,-.5388,.0026],
 [.65,-.7228,-.6093,.0018],[.67,-.716,-.6798,.00065],[.6778,-.7162,-.705,.00035]];
 const panels=[];
 for(const side of [-1,1]){
  const rings=cuts.map(([y,a,b,h])=>[[a,-h],[b,-h],[b,h],[a,h]].map(([x,d])=>[x,y,side*(2.5695+d)]));
  const add=vertices=>panels.push({vertices:side>0?vertices:vertices.slice().reverse(),color:'#f5f6f3',material:3,layer:3,airframePart:'a321WingFence'});
  add(rings[0]);
  for(let i=1;i<rings.length;i++)for(let j=0;j<4;j++){
   const k=(j+1)%4;
   add([rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k]]);
  }
  add(rings.at(-1).slice().reverse());
 }
 const replace=ps=>ps.filter(p=>p.airframePart||p.material===6||!p.vertices.every(v=>Math.abs(v[2])>2.57)).concat(panels);
 f.cleanMesh=replace(f.cleanMesh);
 f.stowedExterior=replace(f.stowedExterior);
 seatA321TipLights(f);
}

// Replace only the two legacy raised wingtip light cards, before the combined mesh is assembled.
function seatA321TipLights(f){
 const lenses=[];
 for(const side of [-1,1]){
  const rim=(scale,z)=>Array.from({length:12},(_,i)=>{
   const t=i*Math.PI/6;
   return [-.474+.014*scale*Math.cos(t),.617+.007*scale*Math.sin(t),side*z];
  });
  const base=rim(1,2.569),edge=rim(.85,2.572);
  const face=(vertices,color)=>lenses.push({vertices,color,layer:3,material:6,airframePart:'a321NavLens'});
  for(let i=0;i<12;i++){
   const j=(i+1)%12;
   face([base[i],base[j],edge[j],edge[i]],'#273139');
   face([edge[i],edge[j],[-.474,.617,side*2.577]],side<0?'#ef5350':'#4ce08a');
  }
 }
 for(const k of ['cleanMesh','stowedExterior']){
  f[k]=f[k].filter(p=>!(p.material===6&&p.vertices.every(v=>Math.abs(v[2])>=2.569))).concat(lenses);
 }
}

// Section dimensions in game axes. Preserve the elevator edge.
// Regression through the aligned GLB groove at y=1.0 to 1.6.
function a321FinSeam(y){return -2.088376-.4451404*y;}
function finishA321Tail(f){
 finishA321Wing(f);
 const mix=(a,b,t)=>a+(b-a)*t;
 function section(rows,x){
  const i=rows.findIndex(r=>r[0]>=x);
  if(i<=0)return rows[i===0?0:rows.length-1];
  const a=rows[i-1],b=rows[i];
  return a.map((v,k)=>mix(v,b[k],(x-a[0])/(b[0]-a[0])));
 }
 const cone=[[-3.073,.728,.048,.041],[-3,.71865,.06775,.056],[-2.9,.70615,.09475,.096],[-2.8,.69415,.11935,.133],[-2.6,.682,.151,.170],[-2.4,.6667,.1813,.210],[-2.2,.64735,.21025,.232]];
 const horizontal=[[.25,-2.4439,.70585,.0357],[.4,-2.5285,.71705,.0283],[.6,-2.6413,.73205,.0185],[.8,-2.7541,.74705,.0085],[.9,-2.8134,.7547,.004]];
 // Half breadths at 4, 12, 27, 52, 78 and 100 percent of the fixed chord.
 const fin=[
  [.76,-1.823,240,405,460,420,370,342],[.85,-1.858,165,270,330,338,330,322],
  [.89,-1.936,110,191,252,285,286,312],[.95,-2.0285,84,132,214,267,268,278],
  [1,-2.0824,70,121,224,257,258,266],[1.2,-2.2501,66,111,196,216,221,219],
  [1.4,-2.4157,61,97,163,174,183,172],[1.6,-2.5813,54,83,130,137,144,125],
  [1.65,-2.6279,50,81,122,128,133,113],[1.664,-2.6639,32,54,56,61,66,90],
  [1.668,-2.675,18,30,36,40,45,52]];
 const rings=fin.map(([y,le,...widths])=>{
  const half=[0,.04,.12,.27,.52,.78,1].map((q,i)=>[mix(le,a321FinSeam(y),q),y,i?widths[i-1]*.0001:0]);
  return half.concat(half.slice(1).reverse().map(([x,y,z])=>[x,y,-z]));
 });
 const panels=[],add=(vertices,smooth=true)=>panels.push({vertices,smooth,color:'#f5f6f3',material:3,layer:3,airframePart:'a321Fin'});
 for(let i=1;i<rings.length;i++)for(let j=0;j<rings[i].length;j++){
  const k=(j+1)%rings[i].length;
  add([rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k]],j!==6);
 }
 add(rings.at(-1).slice().reverse(),false);
 function stabilizer([x,y,z]){
  const d=Math.abs(z),t=(d-.04)/.95,le=mix(-2.30,-2.86,t),te=mix(-2.78,-3,t),q=(x-le)/(te-le);
  if(q>=.74-1e-8||d<=.04||d>=.99)return [x,y,z];
  const [,front,mid,th]=section(horizontal,d),w=clamp((d-.04)/.21,0,1)*clamp((.99-d)/.12,0,1)*clamp((.74-q)/.30,0,1);
  return [x+(front-le)*w,mix(y,mid+th*((y-mix(.68,.76,t))/mix(.045,.012,t)-.16),w),z];
 }
 function rebuild(ps){
  const extents=new Map();
  for(const p of ps)if(p.texKey)for(const [x,y,z]of p.vertices)if(x< -2.16&&y<.89){
   const r=extents.get(x)||[Infinity,-Infinity,0];r[0]=Math.min(r[0],y);r[1]=Math.max(r[1],y);r[2]=Math.max(r[2],Math.abs(z));extents.set(x,r);
  }
  const out=[];
  for(const p of ps){
   const vs=p.vertices;
   if(vs.some(v=>v[1]>1.5)||vs.every(v=>v[0]<-1.8&&(v[1]===.76||v[1]===.85))&&p.texKey)continue;
   if(p.airframePart==='fixed'&&vs.length===4&&vs.every(v=>v[0]<-2.25)&&Math.abs(vs[1][2]-vs[0][2])>.9){
    const at=(a,b,d)=>stabilizer(a.map((v,k)=>mix(v,b[k],(d-.04)/.95)));
    const ds=[.04,.25,.4,.6,.8,.9,.99];
    for(let i=1;i<ds.length;i++){
     const a=ds[i-1],b=ds[i];
     out.push({...p,vertices:[at(vs[0],vs[1],a),at(vs[0],vs[1],b),at(vs[3],vs[2],b),at(vs[3],vs[2],a)]});
    }
   }else if(p.texKey&&vs.some(v=>v[0]<-2.2))out.push({...p,vertices:vs.map(v=>{
    const [x,y,z]=v,r=extents.get(x);
    if(!r||x>=-2.2||x<=-3.089||!r[2]||r[1]<=r[0])return v;
    const [,cy,h,b]=section(cone,x),w=clamp((-2.2-x)/.18,0,1)*clamp((3.09+x)/.045,0,1);
    return [x,mix(y,cy+h*(2*y-r[0]-r[1])/(r[1]-r[0]),w),mix(z,z*b/r[2],w)];
   })});
   else out.push(p);
  }
  return out.concat(panels);
 }
 f.cleanMesh=rebuild(f.cleanMesh);f.stowedExterior=rebuild(f.stowedExterior);
}

function finishA321Underwing(f){
 finishA321Tail(f);
 const tracks=[[[-0.579138,0.543196,0.552733,1.870897,0.002142],[-0.557111,0.532717,0.554731,1.870896,0.007474],[-0.509052,0.521126,0.556977,1.870897,0.014847],[-0.440968,0.517707,0.557577,1.870896,0.018241],[-0.36087,0.518534,0.557139,1.870897,0.016963],[-0.280772,0.526252,0.558301,1.870826,0.012731],[-0.220699,0.53895,0.558594,1.871,0.006768],[-0.192665,0.546936,0.558572,1.871099,0.00321],[-0.182652,0.549789,0.558564,1.87113,0.001943]],[[-0.413455,0.48021,0.489968,1.241738,0.002235],[-0.387335,0.468412,0.492222,1.241738,0.008324],[-0.330346,0.456709,0.494487,1.241738,0.016184],[-0.249611,0.454914,0.494759,1.241738,0.018214],[-0.154629,0.455469,0.494448,1.241738,0.017339],[-0.059647,0.460684,0.49513,1.241731,0.014027],[0.011589,0.474337,0.495801,1.241746,0.00767],[0.044833,0.483499,0.495774,1.241933,0.003492],[0.056705,0.486882,0.495765,1.24197,0.00199]],[[-0.318167,0.441083,0.450947,0.80325,0.002243],[-0.290198,0.430387,0.455431,0.803249,0.008766],[-0.229175,0.420798,0.460959,0.80325,0.016447],[-0.142725,0.419378,0.461712,0.803249,0.018205],[-0.041019,0.420034,0.460152,0.803249,0.017416],[0.060687,0.421707,0.4568,0.803247,0.014483],[0.136967,0.430064,0.452076,0.803203,0.008025],[0.172564,0.437054,0.449441,0.803451,0.003575],[0.185277,0.439691,0.448501,0.80348,0.001989]]];
 const panels=[];
 const skin=landingGearVerticalRay(f.cleanMesh.filter(p=>p.airframePart==='fixed'));
 function loft(side,rows,part,n,power){
  const add=(vertices,smooth=true)=>panels.push({vertices:side>0?vertices:vertices.slice().reverse(),airframePart:part,smooth,material:3,color:'#f5f6f3',layer:3});
  const shape=u=>Math.sign(u)*Math.pow(Math.abs(u),power);
  const rings=rows.map(([x,lo,hi,z,w])=>Array.from({length:n},(_,j)=>{
   const t=2*Math.PI*j/n;
   return [x,(hi+lo)/2+(hi-lo)*shape(Math.cos(t))/2,side*(z+w*shape(Math.sin(t)))];
  }));
  add(rings[0].slice().reverse(),false);
  for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){
   const k=(j+1)%n;
   add([rings[i-1][j],rings[i-1][k],rings[i][k],rings[i][j]]);
  }
  add(rings.at(-1),false);
 }
 for(const side of [-1,1]){
  // Blend the measured belly of each track into the existing fixed wing.
  for(const rows of tracks)loft(side,rows.map(([x,lo,hi,z,w])=>{
   const hit=skin(x,side*z);
   return [x,lo,hit?Math.min(hit[1]-.001,Math.max(hi,hit[0]+.004)):hi,z,w];
  }),'a321Track',12,.8);
  const pylon=[[-.17,.455,.462,.002],[-.12,.429,.471,.005],[-.05,.395,.47,.01],[.05,.353,.472,.016],[.14,.34,.473,.019],[.24,.35,.478,.021],[.32,.385,.481,.022],[.38,.398,.48,.024],[.43,.406,.471,.025],[.5,.432,.473,.026],[.6,.445,.479,.025],[.69,.446,.474,.019],[.755,.444,.464,.012],[.785,.44,.449,.003]];
  loft(side,pylon.map(([x,lo,hi,w])=>[x,lo,hi,.91698,w]),'a321Pylon',16,.64);
 }
 const replace=ps=>{
  const keep=ps.filter(p=>!(!p.airframePart&&!p.gearPart&&p.material===3&&['#9aa8a8','#9dabac'].includes(p.color)&&p.vertices.every(([x,y,z])=>x>-.98&&x<.8&&Math.abs(z)>.5)));
  if(ps.length-keep.length!==196)throw Error('Unexpected A321 underwing layout '+(ps.length-keep.length));
  return keep.concat(panels);
 };
 f.cleanMesh=replace(f.cleanMesh);f.stowedExterior=replace(f.stowedExterior);
}


function finishA321Gear(f){
 finishA321Underwing(f);
 for(const g of f.gears){
  const main=g.kind==='main', w=g.wheels[0], r=w.radius;
  const axle=w.centre.map((v,k)=>(v+g.wheels[1].centre[k])/2);
  const at=(t,x=0,z=0)=>axle.map((v,k)=>v+(g.pivot[k]-v)*t+[x,0,z][k]);
  const mesh=g.mesh.filter(p=>p.gearPart==='legDoor');
  const tube=(a,b,d,c='#abbac1')=>mesh.push(...landingGearTube(a,b,d,c));
  const pin=(a,width,d)=>tube([a[0],a[1],a[2]-width],[a[0],a[1],a[2]+width],d,'#74858d');
  const D=main?.015:.011;
  pin(axle,(g.wheels[1].centre[2]-w.centre[2])/2,r*.195);
  tube(axle,at(.34),D*.69,'#e4efef');
  tube(at(.31),g.pivot,D);
  for(const t of [.32,.42,.86,.96])tube(at(t-.018),at(t+.018),D*1.19,'#84959b');
  const joint=at(.26,main?.043:-.036);
  pin(joint,D*.92,D*.39);
  for(const s of [-1,1]){
   const k=at(.26,main?.043:-.036,s*D*.58);
   tube(at(.095,0,s*D*.45),k,D*.26);
   tube(k,at(.42,0,s*D*.58),D*.29,'#87999f');
  }
  const line=[at(.03,0,D*.84),at(.31,-D*.75,D),at(.85,-D*.75,D)];
  tube(line[0],line[1],.0016,'#43535c');tube(line[1],line[2],.0016,'#43535c');
  for(const {centre:[x,y,z],halfWidth:h} of g.wheels){
   const ring=(rad,d)=>Array.from({length:32},(_,i)=>[x+r*rad*Math.cos(i*Math.PI/16),y+r*rad*Math.sin(i*Math.PI/16),z+d*h]);
   const band=(a,b,color,gearPart='tire')=>{
    for(let i=0;i<32;i++){
     const j=(i+1)%32;
     mesh.push({vertices:b?[a[i],a[j],b[j],b[i]]:[a[i],a[j],[x,y,a[i][2]]],color,gearPart,layer:3,material:gearPart==='hub'?2:3,smooth:gearPart==='tire'});
    }
   };
   const tread=[[-1,.51],[-.98,.79],[-.76,.95],[-.44,1],[.44,1],[.76,.95],[.98,.79],[1,.51]].map(([d,q])=>ring(q,d));
   for(let i=1;i<tread.length;i++)band(tread[i-1],tread[i],i===4?'#22292e':'#30363c');
   for(const s of [-1,1]){
    const face=(q,d)=>{const a=ring(q,d*s);return s<0?a.reverse():a;};
    const lip=face(.43,1),well=face(.38,.72),cap=face(.16,.98);
    band(face(.51,1),lip,'#cad4d8','hub');
    band(lip,well,'#657681','hub');
    band(well,cap,'#94a4ae','hub');
    band(cap,null,'#d3dce0','hub');
   }
  }
  g.mesh=mesh;
 }
}

function finishA321Bays(f){
 finishA321Gear(f);
 const panel=(vertices,color,gearPart='wellTrim')=>({vertices,color,gearPart,material:3,layer:3});
 const mix=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t);
 const quad=(a,b,c,d)=>[a,b,c,d];
 for(const g of f.gears){
  for(const door of g.doors){
   // Keep the straight hinge and meeting edge. Blend the sampled wheel envelope.
   const grid=Array.from({length:13},(_,i)=>Array.from({length:9},(_,j)=>
    door.mesh[Math.min(i,11)*8+Math.min(j,7)].vertices[i===12?(j===8?2:1):(j===8?3:0)]));
   if(g.side&&Math.abs(door.pivot[2])>.25)for(const row of grid)
    for(let j=1;j<8;j++)row[j]=mix(row[0],row[8],j/8);
   const ps=[],inner=v=>[v[0],v[1]+.0035,v[2]];
   for(let i=0;i<12;i++)for(let j=0;j<8;j++){
    const face=quad(grid[i][j],grid[i+1][j],grid[i+1][j+1],grid[i][j+1]);
    ps.push(panel(face,'#f5f6f3','door'));
    const frame=i===0||i===11||j===0||j===7||i===4||i===8;
    ps.push(panel(face.map(inner).reverse(),frame?'#b9c6ca':'#82949c','leafLiner'));
    [j===0,i===11,j===7,i===0].forEach((edge,k)=>{
     if(edge){const a=face[k],b=face[(k+1)%4];ps.push(panel([b,a,inner(a),inner(b)],'#c6d0d3','leafEdge'));}
    });
   }
   door.mesh=ps;
  }
  if(!g.side)continue;
  // Chamfer the axle end and taper the moving guard within its original footprint.
  const guard=g.mesh.find(p=>p.gearPart==='legDoor'),[a,b,c,d]=guard.vertices;
  const rows=[[0,.58],[.028,.85],[.24,1],[.92,1],[1,.84]].map(([t,width])=>{
   const l=mix(a,d,t),r=mix(b,c,t);
   return [mix(l,r,(1-width)/2),mix(l,r,(1+width)/2)];
  });
  const back=v=>[v[0],v[1],v[2]-g.side*.003];
  g.mesh=g.mesh.filter(p=>p!==guard);
  for(let i=1;i<rows.length;i++){
   const [l,r]=rows[i-1],[u,v]=rows[i],face=[l,r,v,u];
   g.mesh.push(panel(face,'#f5f6f3','legDoor'),panel(face.map(back).reverse(),'#96a8ae','guardLiner'));
   [i===1,true,i===rows.length-1,true].forEach((edge,k)=>{
    if(edge){const x=face[k],y=face[(k+1)%4];g.mesh.push(panel([y,x,back(x),back(y)],'#c4ced2','guardEdge'));}
   });
  }
 }
 // Shallow ribs follow the existing lining, including the sloped lower rim.
 f.cleanMesh=f.cleanMesh.flatMap(p=>{
  if(p.gearPart!=='bay')return [p];
  const [a,b,c,d]=p.vertices,roof=a[1]===c[1],out=[p];
  const mid=mix(a,c,.5),bay=f.gears.find(g=>g.bay.outline.some(([x,z])=>Math.abs(a[0]-x)<1e-7&&Math.abs(a[2]-z)<1e-7)).bay;
  const offset=roof?[0,-.002,0]:[0,1,2].map(k=>k===1?0:Math.abs(b[k]-a[k])<1e-7?.0018*Math.sign(bay.centre[k]-mid[k]):0);
  const pt=(u,v)=>mix(mix(a,b,u),mix(d,c,u),v);
  for(const t of [.15,.38,.62,.85]){
   const q=[pt(t-.015,.05),pt(t+.015,.05),pt(t+.015,.95),pt(t-.015,.95)];
   const top=q.map(v=>v.map((x,k)=>x+offset[k]));
   out.push(panel(top,'#88999f'));
   q.forEach((v,i)=>{const j=(i+1)%4;out.push(panel([v,q[j],top[j],top[i]],'#61737d'));});
  }
  return out;
 });
}

function drawA321V2Cabin(g,px,y0,isPort,painted=false,maskOnly=false){
 const {windows,doors}=[{"windows":[[-1.7324,160.58,25.55],[-1.6606,162.21,25.03],[-1.585,163.79,24.61],[-1.5152,165.02,24.28],[-1.4442,165.98,23.99],[-1.3683,166.7,23.72],[-1.2982,167.22,23.49],[-1.2231,167.72,23.22],[-1.1518,168.12,22.96],[-1.0804,168.45,22.72],[-1.0092,169.15,22.52],[-0.9386,170.29,22.47],[-0.8634,171.27,22.49],[-0.7924,171.31,22.53],[-0.7151,171.33,22.58],[-0.6398,171.34,22.64],[-0.5674,171.36,22.8],[-0.2882,171.38,22.84],[-0.2166,171.29,22.74],[-0.1379,171.27,22.7],[-0.0677,171.32,22.77],[0.0096,171.27,23.05],[0.0863,171.4,23.13],[0.1576,171.33,22.76],[0.2313,171.32,22.79],[0.3015,171.33,22.82],[0.4271,171.35,22.79],[0.536,171.32,22.74],[0.6074,171.39,22.63],[0.6858,171.38,22.49],[0.7559,171.37,22.52],[0.8338,171.35,22.53],[0.9097,171.31,22.56],[0.9809,171.31,22.63],[1.2888,171.29,22.48],[1.3593,171.29,22.48],[1.4369,171.29,22.48],[1.513,171.29,22.48],[1.584,171.29,22.48],[1.664,171.29,22.48],[1.7412,171.29,22.48],[1.8177,171.29,22.48],[1.8885,171.29,22.48],[1.9664,170.69,22.2],[2.0427,169.93,22.17],[2.1193,169.87,22.17],[2.1905,171.33,22.31]],"doors":[[-1.906,0.16,201.36,61.47,156.1],[-0.424,0.135,206.88,92.32,171.4],[1.134,0.135,206.58,91.68,171.31],[2.342,0.158,212.88,98.73,179.18]]},{"windows":[[-1.7324,160.57,25.54],[-1.6606,162.17,25.03],[-1.585,163.76,24.62],[-1.5152,165.02,24.28],[-1.4442,165.97,23.98],[-1.3683,166.69,23.73],[-1.2982,167.19,23.5],[-1.2231,167.69,23.23],[-1.1518,168.06,22.98],[-1.0804,168.41,22.73],[-1.0092,169.12,22.48],[-0.9386,170.3,22.42],[-0.8634,171.27,22.49],[-0.7924,171.32,22.52],[-0.7151,171.34,22.58],[-0.6398,171.36,22.66],[-0.5674,171.38,22.81],[-0.2882,171.34,22.87],[-0.2166,171.28,22.75],[-0.1379,171.27,22.69],[-0.0677,171.33,22.76],[0.0096,171.41,23.12],[0.0863,171.27,23.07],[0.1576,171.33,22.76],[0.2313,171.32,22.8],[0.3015,171.34,22.8],[0.4271,171.35,22.8],[0.536,171.31,22.74],[0.6074,171.32,22.55],[0.6858,171.39,22.5],[0.7559,171.37,22.52],[0.8338,171.35,22.54],[0.9097,171.32,22.59],[0.9809,171.32,22.6],[1.2888,171.29,22.48],[1.3593,171.29,22.48],[1.4369,171.29,22.48],[1.513,171.29,22.48],[1.584,171.29,22.48],[1.664,171.29,22.48],[1.7412,171.29,22.48],[1.8177,171.29,22.48],[1.8885,171.29,22.48],[1.9664,170.6,22.51],[2.0427,169.92,22.2],[2.1193,169.87,22.17],[2.1905,171.36,22.19]],"doors":[[-1.906,0.16,201.31,61.42,156.04],[-0.424,0.135,206.88,92.29,171.39],[1.134,0.135,206.57,91.68,171.29],[2.342,0.158,212.83,98.8,179.22]]}][isPort?1:0];
 const X=x=>px(x/6.18),Y=v=>y0+256-v;
 function rounded(x,y,w,h,r,fill,stroke,line){
  g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,r);
  if(fill){g.fillStyle=fill;g.fill();}
  if(stroke){g.lineWidth=line;g.strokeStyle=stroke;g.stroke();}
 }
 // Match the inner edge of the glass stroke. Doors and trim stay dark.
 if(maskOnly){
  for(const [x,v,h] of windows)rounded(X(x),Y(v),10.45,h-3.75,4.575,'#fff');
  return;
 }
 // ATR 72-600 painted cabin palette, scaled to the A321 window height.
 function glass(y,h){
  const gradient=g.createLinearGradient(0,y-h/2,0,y+h/2);
  gradient.addColorStop(0,'#143849');
  gradient.addColorStop(1,'#5a8391');
  return gradient;
 }
 for(const [x,v,h] of windows){
  rounded(X(x),Y(v),13.6,h,6,'#8c9fa1','#8c9fa1',.8);
  rounded(X(x),Y(v),11.3,h-2.9,5,glass(Y(v),h-2.9),'#8c9fa1',.85);
 }
 for(const [i,[x,w,top,bottom,v]] of doors.entries()){
  const cx=X(x),cy=Y((top+bottom)/2),width=w*2048/6.18,h=top-bottom;
  rounded(cx,cy,width,h,8,painted?null:'#f5f6f3',painted&&x< -1?'#cbd5d1':'#657479',1.6);
  rounded(cx,cy,width-4,h-5,7,null,'#c1cbcc',.9);
  rounded(cx,Y(v),10,14,4,glass(Y(v),14),'#8c9fa1',1.4);
  const hand=X(x+.016),level=cy+9;
  rounded(hand,level,15,5,2,'#d8dfe0','#92a1a6',.9);
  rounded(hand,level,10,1.8,.9,'#68777e');
  if(i===1||i===2)rounded(cx,cy+h/2-9,14,2,1,'#849397');
 }
}

function finishA321Clearance(f){
 finishA321Bays(f);
 for(const g of f.gears){
  if(g.kind!=='main')continue;
  // The outboard hinge intersected the wheel sweep. Both skin panels now
  // travel as one rigid leaf about the existing inboard hinge.
  const inner=g.doors.reduce((a,b)=>Math.abs(a.pivot[2])<Math.abs(b.pivot[2])?a:b);
  for(const door of g.doors){
   door.axis=inner.axis.slice();
   door.pivot=inner.pivot.slice();
   door.hingeEnds=inner.hingeEnds.map(v=>v.slice());
   door.angle=g.side*100*Math.PI/180;
  }
 }
}

function finishA321Rudder(f){
 finishA321Clearance(f);
 const s=f.surfaces.find(p=>p.type==='rudder');
 const hinge=y=>[a321FinSeam(y),y,0];
 const ends=[hinge(.854),hinge(1.666)];
 const delta=ends[1].map((x,i)=>x-ends[0][i]);
 s.hingeEnds=ends;s.hingeAxis=delta.map(x=>x/Math.hypot(...delta));
 s.pivot=ends[0].map((x,i)=>(x+ends[1][i])/2);
 const panel=vertices=>({vertices,layer:3,material:3,color:'#f5f6f3',airframePart:'a321Rudder'});
 // The fixed fin ends on the sloped hinge plane. Relieve the shoulders
 // so the swept nose clears this plane at both deflection limits.
 function ring(y,te,moving){
  const x=a321FinSeam(y),w=Math.min(.034,.026875-.023812*(y-1))*(y>1.65?1-(y-1.65)*26:1);
  // Clearance behind the inclined hinge plane at +/-0.42 radians.
  const nose=moving?.00065:0;
  const half=[[x-nose,y,0],[x-nose-(moving?.24*w:0),y,.46*w],
   [x-nose-(moving?.52*w:0),y,.99*w]];
  const start=half[2][0];
  for(const [t,h] of [[.32,.82],[.70,.52],[.955,.0051/w],[.99,.004/w],[1,.0019/w]]){
   half.push([start+(te-start)*t,y,Math.min(h*w,.99*w)]);
  }
  return half.concat(half.slice(1).reverse().map(([x,y,z])=>[x,y,-z]));
 }
 function loft(rows,moving){
  const rings=rows.map(([y,x])=>ring(y,x,moving)),out=[],count=rings[0].length;
  for(let i=1;i<rings.length;i++)for(let j=0;j<count;j++){
   const k=(j+1)%count;
   out.push({...panel([rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k]]),smooth:true});
  }
  for(const r of [rings[0],rings.at(-1).slice().reverse()]){
   const center=r.reduce((p,v)=>v.map((x,i)=>p[i]+x/count),[0,0,0]);
   r.forEach((v,i)=>out.push(panel([center,v,r[(i+1)%count]])));
  }
  return out;
 }
 // Section aft extrema measured in aligned A321 GLB coordinates.
 s.mesh=loft([[.854,-2.7100],[1.15,-2.78666],[1.55,-2.89026],[1.65,-2.91616],[1.66,-2.914],[1.666,-2.895]],true);
 const fillet=loft([[.785,-2.692],[.846,-2.708]],false);
 for(const key of ['cleanMesh','stowedExterior'])f[key].push(...fillet);
}

function finishA321Flaps(f){
 finishA321Rudder(f);
 const mix=(a,b,t)=>a+(b-a)*t;
 for(const g of f.gears.filter(g=>g.side)){
  const side=g.side,axle=g.wheels[0].centre.map((x,i)=>(x+g.wheels[1].centre[i])/2);
  // Reference the outer sidewall, including the liner thickness, on either side.
  const outer=Math.max(...g.wheels.map(w=>side*w.centre[2]+w.halfWidth));
  const bottom=.146,guardZ=t=>outer+.014+.012*t;
  const upright=([x,y,z])=>[x,y,z+side*(Math.abs(axle[2])-Math.abs(g.pivot[2]))*Math.max(0,Math.min((y-axle[1])/(g.pivot[1]-axle[1]),1))];
  for(const p of g.mesh){
   if(!p.gearPart)p.vertices=p.vertices.map(upright);
   if(['legDoor','guardLiner','guardEdge'].includes(p.gearPart))p.vertices=p.vertices.map(([x,y,z])=>{
    const t=(y-axle[1])/(g.pivot[1]-axle[1]);
    return [axle[0]+(x-axle[0])*(1.42+1.15*t),mix(bottom,g.pivot[1],t),side*guardZ(t)+(z-side*mix(.7453583728987518,.564,t))];
   });
  }
  const head=upright(g.pivot);
  g.mesh.push(...landingGearTube([head[0],.213,head[2]],[head[0],.213,side*(guardZ((.213-bottom)/(head[1]-bottom))-.002)],.006));
  g.mesh.push(...landingGearTube(g.pivot,head,.016),...landingGearTube(head,[head[0],head[1],side*(guardZ(1)-.002)],.01));
  const b=g.braces[0];b.moving=upright(b.moving);b.fixed=[-.14,.442,side*.406];b.radius=.007;
  g.braces.push({...b,fixed:[.013,.44,side*.702],moving:[head[0],.234,head[2]],fold:[-.036,0,side*.017],radius:.006});
 }
 const flaps=f.surfaces.filter(s=>s.type==='flap');
 const datum=(s,z)=>{
  const [a,b]=s.hingeEnds,t=(z-a[2])/(b[2]-a[2]);
  return [mix(a[0],b[0],t),mix(a[1],b[1],t)];
 };
 for(const s of flaps){
  const [a,b]=s.hingeEnds;
  for(const p of s.mesh)p.vertices=p.vertices.map(([x,y,z])=>{
   const [hx,hy]=datum(s,z),d=Math.max(0,hx-x);
   const end=z===a[2]?.005:z===b[2]?-(.005+.063*d):0;
   return [Math.min(x,hx-.0025-.78*Math.max(0,hy-y)),y,z+s.side*end];
  });
 }
 function split(ps,attach){
  const tracks=ps.filter(p=>p.airframePart==='a321Track'),keep=ps.filter(p=>p.airframePart!=='a321Track');
  for(let i=0;i<tracks.length;i+=98){
   const group=tracks.slice(i,i+98),z=group[0].vertices[0][2];
   const s=flaps.find(s=>s.side*z>0&&Math.abs(z)<Math.abs(s.hingeEnds[1][2]));
   if(!s){keep.push(...group);continue;}
   const rear=group.slice(0,49),front=group.slice(49),seam=Math.min(...front[0].vertices.map(v=>v[0]));
   const cut=front.slice(0,12).map(p=>p.vertices.find(v=>v[0]===seam));
   // Recess the joint under the flap skin, tapering into the fixed housing.
   const gap=.009;
   for(const poly of front)poly.vertices=poly.vertices.map(([x,y,z])=>[x,y-gap*Math.max(0,1-(x-seam)/.045),z]);
   const fixed=cut.map(([x,y,z])=>[x,y-gap,z]);
   const cap={...group[0],vertices:fixed};
   const adjust=([x,y,z])=>{
    const [hx,hy]=datum(s,z);
    return [x===seam?hx-.003-.8*Math.max(0,hy-y):x,y-gap,z];
   };
   if(attach){
    s.fowlerTravel=[-.064,-.016,0];
    s.trackJoint={fixed,moving:cut.map(adjust)};
   }
   if(attach)for(const p of [...rear,{...cap,vertices:cut.slice().reverse()}])s.mesh.push({...p,vertices:p.vertices.map(adjust)});
   keep.push(...front,cap);
  }
  return keep;
 }
 f.cleanMesh=split(f.cleanMesh,true);f.stowedExterior=split(f.stowedExterior,false);
}

function finishA321Belly(f){
 finishA321Flaps(f);
 const skin=landingGearVerticalRay(f.stowedExterior.filter(p=>p.airframePart==='a321V2BodySkin'));
 for(const g of f.gears){
  if(!g.side)continue;
  g.downCoverLift=.15;
  for(const door of g.doors){
   const base=new Map(),key=([x,,z])=>x+','+z;
   for(const p of door.mesh)if(p.gearPart==='door')for(const v of p.vertices)base.set(key(v),v[1]);
   for(const p of door.mesh){
    p.downVertices=p.vertices.map(v=>{
     const [x,y,z]=v,h=base.get(key(v)),hit=skin(x,z);
     if(!hit||h===undefined)throw Error('A321 belly panel outside reference skin');
     const weight=Math.min(1,Math.abs(z-door.pivot[2])/.018);
     return [x,y+weight*(hit[0]-h),z];
    });
    if(p.gearPart==='door')p.smooth=true;
   }
  }
 }
 // The outer edges now meet the shell directly. Keep only the inner hinge seals.
 f.cleanMesh=f.cleanMesh.filter(p=>p.gearPart!=='baySeal'||Math.abs(p.vertices[0][2])<.25);
}

function finishA321OuterCover(f){
 finishA321Belly(f);
 const skin=landingGearVerticalRay(f.stowedExterior.concat(f.surfaces.filter(s=>s.type==='flap').flatMap(s=>s.mesh)));
 for(const g of f.gears.filter(g=>g.side)){
  const cx=g.pivot[0],side=g.side;
  for(const p of g.mesh.filter(p=>['legDoor','guardLiner','guardEdge'].includes(p.gearPart))){
   // Broader shoulder and chamfered lower corners, clear of the outer tire.
   p.vertices=p.vertices.map(([x,y,z])=>{
    const t=(y-.146)/(g.pivot[1]-.146);
    return [cx+(x-cx)*(1.48-.14*t),y,z];
   });
   // Only the cover seats after the leg reaches its original stop. Targets
   // are in the folded leg's local coordinates, with a thin shell allowance.
   p.seat=p.vertices.map(([x,y,z])=>{
    const t=(y-.146)/(g.pivot[1]-.146),span=.28+.28*t;
    // Keep the whole panel below the curved channel, including its
    // lateral edges and the short transition from body to wing.
    const heights=[-.055,0,.055].map(dx=>skin(cx+dx,side*span)?.[0]??.42);
    const underside=Math.min(...heights,span<.32?.326:.42);
    const inner=side*z<.731113+.012*t-.001;
    const floor=underside-(inner?.006:.009);
    return [x-cx,span-g.pivot[2]*side,side*(g.pivot[1]-floor)];
   });
  }
 }
}

function finishA321Controls(f){
 finishA321OuterCover(f);
 const fixed=[],mix=(a,b,t)=>a+(b-a)*t;
 function loft(dst,rings,part,side){
  const add=(vertices,smooth=true)=>dst.push({vertices:side>0?vertices:vertices.slice().reverse(),smooth,color:'#f5f6f3',airframePart:part,layer:3,material:3});
  for(let i=1;i<rings.length;i++)rings[i].forEach((v,j)=>{
   const k=(j+1)%rings[i].length;
   add([rings[i-1][j],v,rings[i][k],rings[i-1][k]]);
  });
  add(rings[0].slice().reverse(),false);add(rings.at(-1),false);
 }
 function hinge(s,a,b){
  const d=b.map((v,i)=>v-a[i]),n=Math.hypot(...d);
  s.hingeEnds=[a,b];s.hingeAxis=d.map(v=>v*s.side/n);
  s.pivot=a.map((v,i)=>(v+b[i])/2);
 }
 for(const s of f.surfaces){
  const side=s.side;
  if(s.type==='elevator'){
   // Aligned GLB cuts: span, nose, trailing edge, mid height, half thickness.
   const rows=[[.04,-2.324,-2.780,.689,.022],[.19,-2.410,-2.815,.701,.0195],[.25,-2.4439,-2.829,.70585,.01785],[.4,-2.5285,-2.8643,.71705,.01415],[.6,-2.6413,-2.9113,.73205,.00925],[.8,-2.7541,-2.9583,.74705,.00425],[.89,-2.8052,-2.9795,.754,.0023],[.90,-2.8134,-2.9818,.7547,.002],[.905,-2.8288,-2.983,.755,.0017],[.910,-2.8921,-2.9331,.7552,.0015]];
   const axis=z=>[-2.641-.321*z,.686+.076*z,side*z];
   hinge(s,axis(.194),axis(.886));
   const foil=([z,le,te,y,h],mode)=>{
    const [x,cy]=axis(z),w=h*.67;
    const front=[[le,y,side*z],...[.035,.12,.32,.52].map((q,i)=>[mix(le,te,q),y+h*[.5,.82,1,.9][i],side*z])];
    const upper=mode==='move'?[[x-.001,cy,side*z],[x-.0015-w*.47,cy+w*.91,side*z],[mix(x,te,.48),cy+w*.49,side*z],[te,cy-.001,side*z]]:
     mode==='full'?[...front,[mix(le,te,.74),y+h*.6,side*z],[te,y-.001,side*z]]:[...front,[x,cy+w,side*z]];
    const lower=upper.slice(1,mode==='fixed'?undefined:-1).reverse().map(([u,v,d])=>[u,2*(mode==='move'||u===x?cy:y)-v,d]);
    return upper.concat(lower);
   };
   loft(fixed,rows.slice(0,8).map(r=>foil(r,'fixed')),'a321Stab',side);
   for(const pair of [rows.slice(0,2),rows.slice(6,8)]){
    loft(fixed,pair.map(([z,l,t,y,h])=>{
     const [x,c]=axis(z);return [[x,c+h*.67,side*z],[t,c-.001,side*z],[x,c-h*.67,side*z]];
    }),'a321Stab',side);
   }
   loft(fixed,rows.slice(7).map(r=>foil(r,'full')),'a321Stab',side);
   s.mesh=[];
   loft(s.mesh,rows.slice(1,7).map(([z,...r],i)=>foil([i===0?.194:i===5?.886:z,...r],'move')),'moving',side);
  }
  if(s.type==='aileron'){
   const [a,b]=s.hingeEnds,at=z=>a.map((v,k)=>mix(v,b[k],(side*z-a[2])/(b[2]-a[2])));
   // Leave the existing outboard fairing under a stationary strip.
   const rings=[0,15,30].map(i=>s.mesh.slice(i,i+15).map(p=>p.vertices[0]));
   rings.push(s.mesh.slice(30,45).map(p=>p.vertices[1]));
   loft(fixed,rings.slice(0,2),'a321AileronEnd',side);
   hinge(s,at(1.905),at(2.439));
   s.mesh=[];
   loft(s.mesh,rings.slice(1).map((row,i)=>row.map(([x,y,z])=>{
    const span=i===0?1.905:i===2?2.439:Math.abs(z),[hx,hy]=at(span);
    return [Math.min(x,hx-.0016-.52*Math.abs(y-hy)),y,side*span];
   })),'moving',side);
  }
 }
 for(const key of ['cleanMesh','stowedExterior'])f[key]=f[key].filter(p=>!(p.airframePart==='fixed'&&p.vertices.some(v=>v[0]<-2.25))).concat(fixed);
}

function finishA321Fillet(f){
 finishA321Controls(f);
 function rebuild(ps,stowed=false){
  const remove=new Set(),out=[];
  for(const side of [-1,1]){
   const body=ps.filter(p=>p.airframePart==='a321V2BodySkin'&&p.vertices.every(([x,y,z])=>x>=.14999&&x<=.85001&&y>.325&&y<.58&&z*side>.24));
   const wing=ps.filter(p=>p.airframePart==='fixed'&&p.vertices.every(([x,y,z])=>x>.16&&side*z>=.199&&side*z<.361)&&p.vertices.some(v=>side*v[2]<.21)&&p.vertices.some(v=>side*v[2]>.36));
   for(const p of [...body,...wing])remove.add(p);
   const unique=polys=>[...new Map(polys.flatMap(p=>p.vertices).map(v=>[v.join(),v])).values()];
   const B=unique(body),W=unique(wing).filter(v=>side*v[2]>.36);
   const order=(a,b)=>a[0]-b[0];
   const top=B.filter(v=>v[1]>.56).sort(order),bottom=B.filter(v=>v[1]<.355).sort(order).reverse();
   const front=B.filter(v=>v[0]>.84&&v[1]>.355&&v[1]<.56).sort((a,b)=>b[1]-a[1]);
   const outer=[...top,...front,...bottom];
   const inner=[];
   // Sort along the foil perimeter, including the nose station only once.
   const tip=W.reduce((a,b)=>a[0]>b[0]?a:b);
   inner.splice(0,inner.length,...W.filter(v=>v!==tip&&v[1]>.452).sort(order),tip,...W.filter(v=>v!==tip&&v[1]<=.452).sort(order).reverse());
   inner.splice(11,0,tip);if(inner.length!==24||outer.length!==24)throw Error('root '+[inner.length,outer.length,body.length,top.length,bottom.length]);
   const ring=t=>inner.map((p,i)=>{
    const b=outer[i],u=1-t;
    return [b[0]+(p[0]-b[0])*(1-u*u),b[1]+(p[1]-b[1])*(1-u*u),b[2]+(p[2]-b[2])*t*t];
   });
   const caps=[];
   for(const p of ps)if(p.airframePart==='fixed'&&p.vertices.length>6&&p.vertices.every(v=>Math.abs(v[2]*side-.360339)<1e-6)&&p.vertices.some(v=>v[0]>.3)){
    remove.add(p);
    const vertices=p.vertices.filter(v=>v[0]<=inner[0][0]+1e-7);
    if(vertices.length>=3)caps.push({...p,vertices});
   }
   // With gear up the full cap already spans the partial wheel-bay cap.
   const hasFullCap=stowed&&caps.some(p=>p.vertices.length===19);
   for(const cap of caps)if(!(hasFullCap&&cap.vertices.length===8))out.push(cap);
   const rows=[outer,ring(.28),ring(.55),ring(.8),inner];
   const fit=[[[0.00007,0.00018,-0.00452],[0.00002,0.00016,-0.00398],[0.00002,0.00017,-0.00421],[0.00002,0.00016,-0.00409],[0,0.00003,-0.00411],[0,0.00003,-0.0041],[0,0.00005,-0.0066],[0.00001,0.00005,-0.00576],[-0.00003,-0.00177,-0.0038],[0.00012,0.0007,0.0017],[0.00069,0.00251,0.00613],[0.00153,0.00115,0.00965],[0.00063,-0.00204,0.00743],[0.0005,-0.00097,0.00665],[0.00022,-0.00247,0.00738],[0.00109,-0.0057,0.01378],[0.00042,-0.00285,0.00751],[-0.00001,-0.001,0.0028],[-0.00001,-0.00113,0.00318],[-0.00005,-0.00053,0.0015],[0.00001,0.00011,-0.00031],[0.00002,-0.00003,-0.00187],[0.00002,-0.00004,-0.0029],[-0.00002,-0.00003,-0.00198]],[[0.00029,0.00075,-0.01858],[0.00007,0.00072,-0.01793],[0.00007,0.00072,-0.01795],[0.00007,0.00072,-0.01775],[0.00007,0.00071,-0.01749],[-0.00013,-0.00979,-0.01045],[-0.00015,-0.00916,-0.00927],[-0.00012,-0.00625,-0.00596],[-0.00041,-0.00349,-0.00336],[0.00127,0.00113,0.00328],[0.00054,0.00036,0.00473],[0.00033,-0.00098,0.00337],[0.0001,-0.00029,0.00099],[-0.00002,0.00018,-0.0007],[0.00062,-0.00077,0.00261],[0.00059,-0.00399,0.01006],[-0.00002,-0.00082,0.00228],[0.00001,0.00104,-0.00289],[0.00001,0.00127,-0.00352],[0.00018,0.00192,-0.0054],[0.00035,0.00056,-0.0076],[0.00077,-0.00436,-0.01128],[0.0012,-0.00969,-0.01502],[-0.00141,-0.01205,-0.01592]],[[0.00458,-0.02996,0.0033],[0.00255,-0.031,0.00261],[0.00252,-0.03061,0.00258],[0.00232,-0.02818,0.00238],[0.00194,-0.0236,0.00199],[-0.00016,-0.01862,0.00053],[-0.00012,-0.01337,0.00038],[-0.00005,-0.00591,0.00017],[-0.00082,-0.00282,-0.0003],[0.00176,0.00627,0.00087],[-0.00032,0.00011,-0.00038],[-0.0047,0.00444,-0.00582],[-0.00518,0.0049,-0.00642],[-0.00609,0.00575,-0.00754],[-0.00416,0.00386,-0.00437],[-0.00294,0.00579,-0.00243],[-0.00146,0.00565,-0.00461],[-0.00044,0.00152,-0.00034],[0.00216,-0.00739,0.00168],[0.00023,-0.01714,0.00276],[0.00026,-0.0189,0.00304],[0.0003,-0.02169,0.00349],[0.00034,-0.02515,0.00405],[-0.00317,-0.02564,0.00678]]];
   for(let k=1;k<4;k++)for(let i=0;i<24;i++){
    const base=.82+.12*Math.min(1,Math.max(0,Math.abs(i-11.5)-3)/3);
    const front=Math.max(0,Math.min(1,(i-10)/3,(19-i)/3));
    const p=rows[k][i],v=fit[k-1]?.[i].map(x=>x*(base+(1-base)*front));
    if(v)rows[k][i]=[p[0]+v[0],p[1]+v[1],p[2]+side*v[2]];
   }
   for(let k=1;k<4;k++)for(let i=0;i<24;i++){
    const q=rows[k][i],u=[0,.28,.55,.8,1][k];
    const t=Math.min(1,i/3,(23-i)/3),fade=t*t*(3-2*t);
    const z=outer[i][2]+(inner[i][2]-outer[i][2])*u*u*u;
    // Preserve measured offsets through the aft shoulder, easing only at the cap.
    q[2]=z+(q[2]-z)*(t<1?.92+.08*fade:1);
   }
   // Round the last upper section without overshooting the wing station.
   const end=rows[3][0];
   end[0]=.5*(rows[2][0][0]+inner[0][0]);
   end[1]=inner[0][1]+.16*(rows[2][0][1]-inner[0][1]);
   // Re-anchor the upper shoulder to the new wing section. The old fitted
   // offsets produced a trough immediately inboard of the shared rim.
   for(let i=0;i<=8;i++){
    const rim=inner[i],mid=rows[2][i],near=rows[3][i];
    const t=Math.min(1,(9-i)/2);
    const height=rim[1]+[.0018,.0007,.0003,.0002,.0002,.0003,.0005,.0009,.0012][i];
    near[1]+=t*(height-near[1]);
    const gap=.012+.002*Math.cos(i*Math.PI/4);
    mid[1]+=t*(rim[1]+gap-mid[1]);
    mid[2]+=t*(side*(.301+.0015*Math.max(0,i-3))-mid[2]);
    near[2]+=t*(side*(.328+.001*Math.max(0,i-3))-near[2]);
   }
   const hints=new Map(),uv=new Map(),byPosition=new Map(B.map(v=>[v.join(),v]));
   for(let k=0;k<5;k++)for(let i=0;i<24;i++){
    const a=inner[Math.max(0,i-1)],b=inner[Math.min(23,i+1)],x=a[1]-b[1],y=b[0]-a[0],n=Math.hypot(x,y)||1;
    const t=[0,.07,.42,.84,1][k];
    hints.set(rows[k][i],[-side*t*x/n,-side*(t*y/n-(1-t)*(i<11?.06:.3)),-(1-t+.075),1]);
   }
   for(const p of body)p.vertices.forEach((v,i)=>{
    const n=p.normalHints?.[i];
    const q=byPosition.get(v.join());
    uv.set(q,p.uvs[i]);
    if(n)hints.set(q,[n[0]*side,n[1]*side,n[2]*side,1]);
   });
   // Blend the lower shoulder into the cabin normal, keeping both seam rings intact.
   for(let k=1;k<=3;k++){
    const normals=rows[k].map(q=>hints.get(q));
    for(let i=11;i<=18;i++){
     const weight=Math.min(1,(i-10)/3,(19-i)/3);
     const cabin=hints.get(outer[i]),n=normals[i];
     const smooth=n.slice(0,3).map((x,j)=>{
      const arc=(normals[i-1][j]+2*x+normals[i+1][j])/4;
      return x+weight*(arc-x+[0,.65,.22,.04][k]*(cabin[j]-arc));
     });
     hints.set(rows[k][i],[...smooth,1]);
    }
   }
   // Ease the highlight towards the cabin over the last three stations.
   for(const i of [0,1,2,21,22,23]){
    const cabin=hints.get(outer[i]);
    for(let k=1;k<=3;k++){
     const w=(1-Math.min(i,23-i)/3)*[0,.72,.48,.12][k];
     const n=hints.get(rows[k][i]);
     for(let j=0;j<3;j++)n[j]+=w*(cabin[j]-n[j]);
    }
   }
   // Rotate the normal from cabin to wing without the old aft-facing crease.
   for(let i=0;i<=7;i++){
    const cabin=hints.get(outer[i]),wingNormal=hints.get(inner[i]);
    const w=Math.min(1,(8-i)/2);
    for(let k=1;k<=3;k++){
     const n=hints.get(rows[k][i]),t=[0,.06,.38,.94][k];
     for(let j=0;j<3;j++)n[j]+=w*((1-t)*cabin[j]+t*wingNormal[j]-n[j]);
    }
   }
   // Rebuild the underside with a quadratic transition. End tangents
   // follow the cabin vertically and flatten at the wing. Keep the cap,
   // the leading edge and both perimeter curves untouched.
   for(let i=13;i<=22;i++){
    const a=outer[i],b=inner[i],weight=Math.min(1,(i-12)*.86,(23-i)*.82);
    for(let k=1;k<=3;k++){
     const t=[0,.265,.51,.755][k],q=rows[k][i];
     const target=[a[0]+(b[0]-a[0])*t*(2-t),
      a[1]+(b[1]-a[1])*t*(2-t),a[2]+(b[2]-a[2])*t*t];
     for(let j=0;j<3;j++)q[j]+=weight*(target[j]-q[j]);
     const n=hints.get(q),c=hints.get(a),w=hints.get(b);
     const fraction=2*Math.atan2(t*Math.abs(b[2]-a[2]),(1-t)*(b[1]-a[1]))/Math.PI;
     const d=n.slice(0,3).map((x,j)=>x+weight*((1-fraction)*c[j]+fraction*w[j]-x));
     const len=Math.hypot(...d)||1;
     hints.set(q,d.map(x=>x/len).concat(1));
    }
   }
   // Both rim samples at the leading edge share one tangent.
   for(const i of [11,12])hints.set(inner[i],[-side,0,-.075,1]);
   // Ease the leading shoulder into the fixed wing. The two stations
   // at the nose meet the same rim point, so keep their interior paths apart.
   for(let i=8;i<=12;i++)for(let k=1;k<4;k++){
    const t=[0,.265,.51,.755][k],q=rows[k][i],a=outer[i],b=inner[i];
    const weight=[.35,.65,.82,.85,.85][i-8];
    for(let j=0;j<3;j++){
     const f=j===2?t*t:t*(2-t);
     q[j]+=weight*(a[j]+(b[j]-a[j])*f-q[j]);
    }
    const c=hints.get(a),n=hints.get(b),w=[0,.12,.39,.79][k];
    const v=c.slice(0,3).map((x,j)=>x+w*(n[j]-x));
    const len=Math.hypot(...v);
    hints.set(q,v.map(x=>x/len).concat(1));
   }
   // Round the nose of the fillet. Interpolate the two paths converging
   // on the same leading point as one arc, with a finite vertical tangent.
   for(let k=1;k<=3;k++){
    const row=rows[k],span=row[10][1]-row[13][1];
    const top=row[10],bottom=row[13],mid=(top[1]+bottom[1])/2;
    const reach=Math.max(row[11][0],row[12][0]);
    for(const i of [11,12]){
     const sign=i===11?1:-1;
     const q=row[i],t=[0,.265,.51,.755][k];
     q[1]=mid+sign*span*.162;
     q[0]=reach+sign*(top[0]-bottom[0])*.162;
     q[2]=side*(Math.abs(outer[i][2])*(1-t*t)+.360339*t*t);
    }
    // Rotate across the arc instead of repeating the same face normal.
    const ns=row.map(v=>hints.get(v));
    for(let i=8;i<=12;i++){
     const v=ns[i].slice(0,3).map((x,j)=>(ns[i-1][j]+2*x+ns[i+1][j])/4);
     const len=Math.hypot(...v);
     hints.set(row[i],v.map(x=>x/len).concat(1));
    }
   }
   function add(v,cap=false){v=[...new Set(v)];
    if(!cap&&v.length===3&&v.some(q=>q[0]===.15)){
     const [a,b,c]=v;
     const n=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
     const ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
     if(n+side*ny*(a[1]>.47?1:-1)>0)v.reverse();
    }
    // Match the cabin winding on both sides without changing the quad diagonal.
    if(side<0)v=[v[0],...v.slice(1).reverse()];
    out.push({vertices:v,texKey:body[0].texKey,
     uvs:v.map(q=>uv.get(q)||[.5+side*q[0]/6.18,(side>0?.625:.875)+(q[1]-.575)*.4]),
     normalHintsOriented:true,normalHints:v.map(q=>{const [x,y,z]=hints.get(q);return [side*x,side*y,side*z,1]}),color:'#f5f6f3',layer:3,material:3,smooth:true,airframePart:'a321Fillet'});}
   for(let i=1;i<rows.length;i++)for(let j=1;j<inner.length;j++)add([rows[i-1][j-1],rows[i-1][j],rows[i][j],rows[i][j-1]]);
   const aft=B.filter(v=>v[0]<.16).sort((a,b)=>b[1]-a[1]);
   for(const j of [0,inner.length-1]){
    const k=j===0?1:-1,start=k===1?0:aft.length-1;
    for(let i=1;i<rows.length-1;i++)add([aft[start+2*k],i===1?aft[start+k]:rows[i-1][j],rows[i][j]]);
    add([aft[start],aft[start+k],rows[1][j]]);
   }
   // Two internal rails replace the long diagonal across the aft closure.
   const spine=aft.slice(2,-2),hi=inner[0],lo=inner.at(-1);
   const capRails=[];
   let prev=spine;
   for(const t of [.42,.78]){
    const rail=spine.map((p,i)=>{
     const u=i/(spine.length-1),q=p.map((x,j)=>x+((1-u)*hi[j]+u*lo[j]-x)*(j===2?t*t:t*(1.72-.72*t)));
     const n=hints.get(p);
     const edge=2*u-1,round=t*(1-.66*edge*edge);
     const v=[n[0]*(1-t)+side*round,n[1]*(1-t)+side*t*edge,n[2]*(1-t)-.12*t];
     const len=Math.hypot(...v);
     hints.set(q,v.map(x=>x/len).concat(1));
     return q;
    });
    for(let i=1;i<rail.length;i++){
     add([prev[i-1],rail[i-1],rail[i]],true);
     add([prev[i-1],rail[i],prev[i]],true);
    }
    capRails.push(rail);prev=rail;
   }
   for(let i=1;i<prev.length;i++)add([prev[i-1],i===1?hi:lo,prev[i]],true);
   add([prev[1],hi,lo],true);
   for(const [j,idx] of [[0,0],[23,spine.length-1]]){
    const tip=inner[j],base=spine[idx];
    const rails=capRails.map(r=>r[idx]);
    const above=j===0;
    const strip=[base,...rails,tip];
    for(let i=1;i<strip.length;i++){
     const tri=[strip[i-1],rows[3][j],strip[i]];
     add(above?tri:tri.reverse(),true);
    }
   }
  }
  const clean=[];
  for(const p of ps){
   if(remove.has(p))continue;
   const v=p.vertices;
   if(v.length===4&&(p.airframePart==='fixed'||p.airframePart==='beacon')){
    const same=(a,b)=>a.every((x,i)=>Math.abs(x-b[i])<1e-12);
    // Keep the surviving triangle in the renderer's original fan order.
    const first=same(v[0],v[1])||same(v[1],v[2])||same(v[0],v[2]);
    const last=same(v[0],v[2])||same(v[2],v[3])||same(v[0],v[3]);
    if(first&&last)continue;
    if(first||last){clean.push({...p,vertices:first?[v[0],v[2],v[3]]:v.slice(0,3)});continue;}
   }
   clean.push(p);
  }
  return clean.concat(out);
 }
 f.cleanMesh=rebuild(f.cleanMesh);f.stowedExterior=rebuild(f.stowedExterior,true);
}


// A320 tip rise and cant, faired to the A321's existing end section.
function a321Winglet(f){
 const full=a321V2(f),out=[],white='#f5f6f3';
 const emit=(vertices,color,smooth=true,material=3)=>out.push({vertices,color,material,layer:3,smooth,airframePart:'a321Winglet'});
 for(const side of [-1,1]){
  const points=new Map();
  for(const p of f.cleanMesh)if(p.airframePart==='fixed')for(const v of p.vertices)
   if(Math.abs(v[2]*side-2.57)<1e-6)points.set(v.join(),v);
  const ring=[...points.values()].sort((a,b)=>Math.atan2(a[1]-.617,a[0]+.55)-Math.atan2(b[1]-.617,b[0]+.55));
  const rows=[[0,0,0,0],[.002,.019,.004,.26],[.008,.036,.012,.52],[.018,.051,.023,.77],[.032,.063,.036,.98],[.05,.072,.05,1.2],[.068,.078,.064,1.32],[.08,.081,.073,1.4],[.12,.087,.104,1.43],[.18,.094,.151,1.45],[.25,.102,.206,1.46],[.32,.109,.261,1.47],[.342,.111,.279,1.47],[.35,.112,.289,1.47],[.354,.1124,.3,1.47]];
  let last=ring;
  for(const [h,z,sweep,angle] of rows.slice(1)){
   const chord=.217-.32*h-.018*(1-Math.exp(-h*16))-Math.max(0,h-.342)*.95;
   const row=ring.map(([x,y])=>{
    const t=(-.458-x)/.217,dy=(y-.616)*chord/.217;
    return [-.458-sweep-t*chord,.616+h+dy*Math.cos(angle),side*(2.57+z-dy*Math.sin(angle))];
   });
   for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length,front=(ring[i][0]+ring[j][0])/2>-.488;
    const color=f.livery==='white'||front||h<=.032?white:h<=.068?'#0b6042':h<=.08?'#f26722':'#009448';
    const face=[last[i],last[j],row[j],row[i]];
    emit(side>0?face:face.reverse(),color);
   }
   last=row;
  }
  const center=last.reduce((a,v)=>a.map((n,i)=>n+v[i]/last.length),[0,0,0]);
  last.forEach((v,i)=>emit([center,v,last[(i+1)%last.length]],f.livery==='white'?white:'#009448',false));
  // Seat the lens on the swept leading edge of the bend.
  const lens=Array.from({length:12},(_,i)=>{
   const t=i*Math.PI/6;
   return [-.459+.006*Math.cos(t),.618+.006*Math.cos(t)+.002*Math.sin(t),side*(2.58+.012*Math.sin(t))];
  });
  lens.forEach((v,i)=>emit([v,lens[(i+1)%12],[-.451,.619,side*2.582]],side<0?'#ef5350':'#4ce08a',false,6));
 }
 const replace=ps=>ps.filter(p=>!['a321WingFence','a321NavLens'].includes(p.airframePart)).concat(out);
 f.cleanMesh=replace(f.cleanMesh);
 f.stowedExterior=replace(f.stowedExterior);
 return replace(full);
}

function a321Devices(f,full){
 if(!f.model.startsWith('A321'))return full;
 f.maxFlapAngle=25*Math.PI/180;
 // Sample the intact belly skin before the wheel wells were cut.
 const belly=f.stowedExterior.filter(p=>p.airframePart==='a321V2BodySkin'&&p.texKey&&p.uvs&&
  p.vertices.some(([x,y])=>x>-.32&&x<.16&&y<.36));
 const samples=belly.flatMap(p=>p.vertices.map((v,i)=>({v,uv:p.uvs[i],n:p.normalHints?.[i]})));
 const splitRoot=p=>{
  if(p.airframePart!=='fixed'||!p.smooth||!p.vertices.every(([x,y,z])=>x<.17&&y>.39&&Math.abs(z)<.361))return [p];
  let pieces=[p];
  for(const q of [.301,.316,.335])pieces=pieces.flatMap(face=>{
   const v=face.vertices,d=v.map(a=>Math.abs(a[2])-q);
   if(Math.min(...d)>=0||Math.max(...d)<=0)return [face];
   return [-1,1].map(s=>{
    const vertices=[];
    v.forEach((a,i)=>{
     const j=(i+1)%v.length;
     if(s*d[i]>=0)vertices.push(a);
     if(d[i]*d[j]<0)vertices.push(a.map((x,k)=>x+(v[j][k]-x)*d[i]/(d[i]-d[j])));
    });
    return {...face,vertices,normalHints:null};
   });
  });
  return pieces;
 };
 f.cleanMesh=f.cleanMesh.flatMap(splitRoot);
 f.stowedExterior=f.stowedExterior.flatMap(splitRoot);
 for(const p of new Set([...f.cleanMesh,...f.stowedExterior])){
  if(p.airframePart==='a321V2BodySkin'&&p.uvs&&p.vertices.some(([,y,z])=>y<.34&&Math.abs(z)<.11)){
   const base=p.vertices.some(v=>v[2]<-.00001)?.75:.5;
   p.uvs=p.uvs.map(([u,v])=>[u,Math.max(base+.009,v)]);
  }
  if(!belly.length||p.airframePart!=='fixed'||!p.smooth||!p.vertices.every(([x,y,z])=>x<.17&&y>.39&&Math.abs(z)<.361))continue;
  p.texKey=belly[0].texKey;
  p.uvs=p.vertices.map(([x,y,z])=>[.5+Math.sign(z)*x/6.18,(z>0?.5:.75)+.036]);
  const side=Math.sign(p.vertices[0][2]);
  const area=p.vertices.reduce((s,[x,,z],i)=>{
   const [u,,w]=p.vertices[(i+1)%p.vertices.length];
   return s+z*u-x*w;
  },0);
  if(Math.abs(area)<1e-9)continue;
  // Keep the same normal at shared stations regardless of polygon width.
  p.normalHintsOriented=true;
  const upper=p.vertices.reduce((s,[x,y])=>s+y-.432-.09*x,0)>0;
  p.normalHints=p.vertices.map(([x,y,z],i)=>{
   const t=Math.min(1,Math.max(0,(.345-Math.abs(z))/.043));
   const sign=Math.sign(area)*(upper?1:-1);
   return [0,sign*((upper?1:-1)*(1-t)-(upper?.09:.48)*t),sign*side*t,1];
  });
 }
 for(const g of f.gears)if(g.side&&samples.length)for(const d of g.doors)
  for(const p of d.mesh)if(p.gearPart==='door'&&p.downVertices&&!p.texKey){
   p.texKey=belly[0].texKey;
   p.normalHints=p.downVertices.map(([x,y,z])=>{
    const sum=[0,0,0];
    for(const {v,n} of samples)if(n&&z*v[2]>0){
     const w=1/(.00015+.12*(x-v[0])**2+(y-v[1])**2+(z-v[2])**2)**2;
     for(let k=0;k<3;k++)sum[k]+=w*n[k];
    }
    const len=Math.hypot(...sum);
    return len?sum.map(v=>v/len).concat(1):null;
   });
   p.uvs=p.downVertices.map(([x,y,z])=>{
    let best=Infinity,uv;
    for(const {v,uv:t} of samples){
     const dist=(x-v[0])**2+(y-v[1])**2+(z-v[2])**2;
     if(dist<best){best=dist;uv=t;}
    }
    return uv;
   });
  }
 const remove=new Set(),fixed=[],moving=[];
 const key=p=>p.vertices.map(v=>v.join()).join('|');
 const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 const poly=(vertices,color='#cbd5d6')=>({vertices,color,material:3,layer:3,smooth:true,airframePart:'a321Device'});
 for(const side of [-1,1]){
  // The cosine loft runs from the nose around the upper skin and back below.
  const bands=new Map();
  for(const p of f.cleanMesh){
   if(p.airframePart!=='fixed')continue;
   const zs=p.vertices.map(v=>v[2]*side),a=Math.min(...zs),b=Math.max(...zs);
   if(a<.36||b>2.446||p.vertices.some(v=>v[0]<-1))continue;
   if(a===b){
    if(a>.8&&a<2.44&&p.vertices.length>=29){
     remove.add(key(p));
     // Keep the exposed aft rib between adjacent trailing-edge panels.
     if(p.vertices.length===40){
      const xs=p.vertices.map(v=>v[0]),cut=Math.max(...xs)*.25+Math.min(...xs)*.75;
      const cap=[];
      for(let k=0;k<40;k++){
       const v=p.vertices[k],w=p.vertices[(k+1)%40];
       if(v[0]<=cut)cap.push(v);
       if((v[0]<=cut)!==(w[0]<=cut))cap.push(mix(v,w,(cut-v[0])/(w[0]-v[0])));
      }
      fixed.push(poly(cap,'#a5b2b4'));
     }
    }
    continue;
   }
   if(!bands.has(a))bands.set(a,{a,b,faces:[]});
   bands.get(a).faces.push(p);
  }
  const rows=[...bands.values()].sort((a,b)=>a.a-b.a);
  for(const r of rows){
   const ps=r.faces;
   if(![29,40].includes(ps.length))throw Error('Unexpected A321 section '+r.a+' '+ps.length);
   r.at=(q,j)=>{
    const v=ps[j%ps.length].vertices;
    return mix(v[0],v[1],(q-r.a)/(r.b-r.a));
   };
  }
  const band=q=>rows.find(r=>q>=r.a&&q<=r.b);
  const devices=[];
  function panel(type,id,a,b){
   const sl=type==='slat',j=sl?4:11;
   const hinge=q=>{
    const r=band(q),p=r.at(q,j);
    return sl?mix(p,r.at(q,r.faces.length-j),.5):p;
   };
   const A=hinge(a),B=hinge(b),delta=B.map((v,k)=>side*(v-A[k]));
   const mid=(a+b)/2,r=band(mid);
   const s={type,side,a321:true,panel:id,axis:'z',smooth:true,mesh:[],trackJoints:[],
    chord:(r.at(mid,0)[0]-r.at(mid,10)[0])*2,hingeEnds:[A,B],
    pivot:mix(A,B,.5),hingeAxis:delta.map(x=>x/Math.hypot(...delta))};
   devices.push({a,b,s,sl});f.surfaces.push(s);
  }
  panel('slat',1,.401,.782);
  const tips=[1.024,1.365,1.72,2.07,2.426];
  for(let i=1;i<tips.length;i++)panel('slat',i+1,tips[i-1],tips[i]);
  const spoilers=[[.435,.856],[.95,1.135],[1.14,1.335],[1.34,1.54],[1.545,1.738]];
  spoilers.forEach(([a,b],i)=>panel(i?'flightSpoiler':'groundSpoiler',i+1,a,b));
  for(const r of rows){
   const n=r.faces.length;
   const cuts=[r.a,...new Set(devices.flatMap(d=>[d.a,d.b]).filter(q=>q>r.a&&q<r.b)),r.b].sort((a,b)=>a-b);
   for(let j=0;j<n;j++)if(j<4||j>=n-4||j===11||j===12)remove.add(key(r.faces[j]));
   const cap=q=>[r.at(q,4),r.at(q,n-4)];
   for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i],mid=(a+b)/2;
    const active=devices.filter(d=>mid>d.a&&mid<d.b);
    const sl=active.find(d=>d.sl),sp=active.find(d=>!d.sl);
    const fit=(d,v)=>{
     const q=v[2]*side,t=(q-d.a)/(d.b-d.a);
     const u=d.sl?.0017:.003;
     const dz=(1-t)*(d.sl&&[1,2].includes(d.s.panel)?.006:u)-t*(d.sl&&[1,5].includes(d.s.panel)?(d.s.panel===1?.011:.006):u);
     const [A,B]=d.s.hingeEnds;
     return v.map((x,k)=>x+(B[k]-A[k])*dz/(d.b-d.a)+(k===0&&d.sl?.00065:0)+(k===1&&!d.sl?.0005:0));
    };
    if(sl){
     const wall=[...cap(a),...cap(b).reverse()];
     fixed.push(poly(wall,'#859698'));
     sl.s.mesh.push(poly(wall.map(v=>fit(sl,v)),'#919fa0'));
     for(const t of [.24,.76]){
      const q=sl.a+(sl.b-sl.a)*t;
      if(q<a||q>=b)continue;
      const ring=[-1,1,1,-1].map((sign,k)=>{
       const p=mix(...cap(q+.002*sign),k<2?.43:.57);p[0]+=.00007;return p;
      });
      sl.s.trackJoints.push({fixed:ring,moving:ring.map(p=>fit(sl,p))});
     }
    }
    for(const j of [0,1,2,3,n-4,n-3,n-2,n-1,11,12]){
     const v=[r.at(a,j),r.at(b,j),r.at(b,j+1),r.at(a,j+1)];
     // Preserve the loft's finish and vertex normals on stationary strips.
     if((j===11||j===12)?!sp:!sl){
      const src=r.faces[j],piece={...src,vertices:v,airframePart:'a321Device'};
      for(const attr of ['normalHints','uvs']){
       const h=src[attr];
       if(!h)continue;
       const at=(q,l,m)=>h[l]&&h[m]?mix(h[l],h[m],(q-r.a)/(r.b-r.a)):h[q===r.b?m:l];
       piece[attr]=[at(a,0,1),at(b,0,1),at(b,3,2),at(a,3,2)];
      }
      fixed.push(piece);
      continue;
     }
     if(j===11||j===12){
      const lower=h=>v.map(([x,y,z])=>[x,y-h,z]);
      fixed.push(poly(lower(.003),'#87969a'));
      const top=v.map(p=>fit(sp,p));
      for(const k of j===11?[0,1]:[2,3])top[k][0]+=j===11?-.0026:.001;
      const back=top.map(([x,y,z])=>[x,y-.0016,z]);
      sp.s.mesh.push(poly(top,'#e3e9e9'),poly(back,'#939fa3'));
      for(let k=0;k<4;k++)if([j===11,b===sp.b,j===12,a===sp.a][k]){
       const h=(k+1)%4;sp.s.mesh.push(poly([top[k],top[h],back[h],back[k]],'#86979b'));
      }
      if(j===11)for(const t of [.2,.8]){
       const q=sp.a+(sp.b-sp.a)*t;
       if(q<a||q>=b)continue;
       const ring=vs=>[-1,1,1,-1].map((sg,k)=>{
        const u=clamp((q-a+sg*.003)/(b-a),.01,.99),v=k<2?.22:.38;
        const [A,B,C,D]=vs;
        return A.map((x,i)=>x+Math.min(u,v)*(C[i]-x)+Math.max(0,u-v)*(B[i]-x)+Math.max(0,v-u)*(D[i]-x));
       });
       sp.s.trackJoints.push({fixed:ring(lower(.0029)),moving:ring(back)});
      }
     }else sl.s.mesh.push(poly(v.map(p=>fit(sl,p)),j<4?'#c6d1d2':'#a5b2b4'));
    }
    for(const q of [a,b])if(sl&&(q===sl.a||q===sl.b)){
     for(let k=0;k<4;k++){
      const end=[k,k+1,n-k-1,n-k].map(j=>r.at(q,j));
      sl.s.mesh.push(poly(end.map(p=>fit(sl,p)),'#94a4a6'));
      if([.401,.782,1.024,2.426].includes(q))fixed.push(poly(end,'#849699'));
     }
    }
   }
  }
  for(const d of devices)moving.push(...d.s.mesh);
 }
 const replace=list=>list.filter(p=>p.airframePart!=='fixed'||!remove.has(key(p))).concat(fixed);
 f.cleanMesh=replace(f.cleanMesh);f.stowedExterior=replace(f.stowedExterior);
 return replace(full).concat(moving);
}

// TransAsia A321-100 B-22607
a321V2Paints.transasia={
 apply(f){
  const key='transasia|a321|cabinV2';
  for(const p of new Set([...f.cleanMesh,...f.stowedExterior,...f.surfaces.flatMap(s=>s.mesh)])){
   if(p.texKey?.startsWith('white|a321')){
    p.texKey=key;
    // Reserve an atlas gutter above both halves of the crown for mip filtering.
    if(p.uvs&&p.vertices.some(([x,y])=>x<-.4&&x>-1.81&&y>.64)){
     const top=p.uvs.reduce((s,v)=>s+v[1],0)/p.uvs.length>.75?1:.75;
     p.uvs=p.uvs.map(([u,v],i)=>{
      const [x,y]=p.vertices[i],row=(top-v)*1024;
      // A common physical baseline prevents taper across the aft title.
      if(x< -1.30&&x> -1.81&&row>25&&row<81){
       const w=Math.min(1,(row-25)/15,(81-row)/12);
       return [u,v+w*(row-69-(.73-y)*410)/1024];
      }
      const pad=Math.min(1,Math.max(0,(x+1.39)/.16),Math.max(0,(-x-.4)/.15));
      return [u,v-12/1024*Math.max(0,1-row/70)*pad];
     });
    }
   }
   if(['a321Fin','a321Rudder'].includes(p.airframePart)){
    delete p.finish;
    p.texKey=key;
    p.uvs=p.vertices.map(([x,y])=>[(-1.8-x)/1.15,.49*(y-.75)/.93]);
   }
   if(p.airframePart==='a321WingFence'){
    delete p.finish;delete p.texKey;p.color='#eb261c';
   }
  }
 },
 body(g,px,y0,isPort){
  const X=x=>px(x/6.18);
  g.fillStyle='#f5f6f3';g.fillRect(0,y0,2048,256);
  g.fillStyle='#201d25';g.textAlign='center';
  // Rectified contours from the full-aircraft livery close-up.
  g.save();g.translate(X(1.76)-94,y0+19);g.scale(.91,.98);
  // Remove residual camera shear about each glyph's centre, keeping its advance.
  function character(shear,bottom,path){
   g.save();g.transform(1,0,-shear,1,21*shear,41-bottom);
   g.fill(new Path2D(path),'evenodd');g.restore();
  }
  character(0.16,43.5,'M4 11.5Q4 10.5 5 10 5.5 9 6 8 7 6.5 7 5.5 7.5 4 8 4 9 3.5 9.5 4.5 10.5 5 11 6 11.5 7 11.5 7.5 11.5 8.5 11 9 10 9.5 9 10.5 8.5 11 7.5 12 6.5 13 6 13 5 13.5 4.5 13 3.5 12.5 4 11.5ZM5 26Q5 26 5.5 25 6 24 7 23 7.5 22 8 21 8.5 20 9 19 9.5 18 10 16.5 10 15 11 14 11.5 13 12.5 13 13 13.5 13 14.5 13.5 16 13 17.5 12.5 19 12 20 11.5 21 12 22 12 23 12.5 24 13 25 13.5 26 14 27 14 28 14.5 29 15 30 15 31 15 32.5 15.5 33.5 15.5 34.5 15.5 36 16 37 16 38 16 39 16 40.5 15.5 41 14.5 41.5 14 41 13 40.5 13 39.5 12.5 38.5 12.5 37 12 36 12 35 12 33.5 11.5 32.5 11.5 31 11.5 30 11 29 11 28 10.5 27 10 26 9 25.5 8.5 26 7.5 27 6.5 27.5 5.5 28 5 27.5 4.5 26.5 5 26ZM17 8Q17 7.5 17 6.5 17.5 5.5 17.5 4 18 2.5 18.5 1 19 0 19.5 1 20.5 1.5 20.5 2.5 21 3.5 21.5 4.5 22 5 23.5 5 24.5 4.5 25.5 4 26.5 3.5 28 3.5 29 3 30 3 31 3 31.5 4 31.5 5 30.5 5.5 29 6 28 6 27 6.5 26 7 25 7 23.5 7.5 22 7.5 21 8 20 8 19 8.5 17.5 9 17 8ZM21.5 13Q21.5 12 22.5 11 23.5 10.5 24 11 24.5 12 24 12.5 24 13.5 24 14.5 24.5 15.5 25 16.5 25.5 17.5 25.5 18.5 25.5 20 26 20.5 26.5 21 27.5 20.5 28.5 20.5 29.5 20 30.5 19.5 30.5 18 31 16.5 30 16.5 29 16.5 28.5 16 27.5 16 28 15.5 29 15 30 14 30.5 13.5 30 12 29.5 11 29.5 10.5 29.5 10 30.5 9.5 31.5 9 32.5 9.5 33.5 10 33.5 11.5 34 12.5 34 13.5 34 14.5 34.5 15.5 34.5 17 35 18 35 19.5 34 21 33.5 22 32 21.5 31 21.5 30.5 21.5 29.5 22 28.5 22.5 28 23.5 28 24.5 28.5 25.5 28.5 26.5 29 27.5 29.5 28.5 30 29.5 31 29.5 32 29.5 32 29 32.5 28.5 32 27.5 31.5 26.5 31 25.5 31 24.5 32 24 32.5 23.5 33.5 23.5 34.5 24 35 25 36 26 36 27 36 28 35.5 29 35.5 30 35 31 35 32.5 35.5 33.5 36 34.5 36.5 35 37.5 36 38 36.5 39 37 40 37.5 41 38 42 38.5 43 39 44 39.5 45.5 39.5 46.5 40 47.5 40.5 48 41 48.5 42 48 42.5 47.5 43.5 46 43.5 44.5 43.5 43 43.5 41.5 43 40.5 42.5 39.5 42 38.5 41 38 40.5 37 40 36 39.5 35.5 38.5 34.5 38 33.5 38 32.5 37.5 31.5 38.5 31 39 30 39.5 29 40 28 40.5 27 40.5 26 40 25.5 39 26 38 26.5 37.5 27.5 36.5 28.5 36 29.5 35.5 30 34.5 30 33.5 29.5 32.5 29 31.5 28.5 31 27.5 31.5 26.5 32 25.5 33 25 34 24.5 34.5 23.5 35.5 22.5 36 22 37 21 37.5 20 38 19.5 37.5 18.5 36.5 19.5 35.5 20 34.5 20.5 33.5 21.5 33 22 32 22.5 31 23 30 24 29 24 27.5 24.5 26 25 25 25.5 24 25 23 25 22.5 24 21.5 23.5 21 23 20 22.5 19 22 18 22 16.5 22 15.5 22 14.5 21.5 13Z');
  character(0.12,41,'M59.5 7Q60 5.5 61 5 62.5 4.5 63 5.5 64 6 64 7 64 8 63.5 9.5 63 10.5 64 11 64.5 12 65.5 12 67 12 67.5 11.5 68.5 11 68 10 68 9 67.5 8 67.5 7 67 6 67 5 67.5 4 68.5 3 69.5 3 70.5 3 71.5 2.5 73 2 74 2 75.5 2 77 2.5 78.5 2.5 79 3 80 3.5 81 4 82 4 83.5 3.5 84.5 3.5 85.5 3.5 86.5 3 87.5 3.5 88.5 3.5 89 4.5 89.5 5.5 89.5 7 89.5 8.5 89.5 9.5 89.5 10.5 89.5 12 89.5 13.5 90 14.5 90 15.5 90.5 16.5 90.5 17.5 90.5 19 90.5 20.5 91 21.5 91 22.5 92.5 23 93.5 23.5 95 24 96 24 97 24.5 98 25 98 26 98 27 97 27.5 96.5 28 95.5 28 94.5 28 93 27.5 92 27.5 90.5 27.5 89 27 87.5 27 86 27 84.5 27 83 27 82 27 80.5 27 79.5 27.5 78 27.5 77 28 75.5 28.5 74.5 28.5 73.5 28.5 72 29 71 29.5 69.5 29.5 68.5 30 67.5 30 66.5 30.5 65 30.5 64 31 62.5 31 61.5 31 60.5 30.5 60 29.5 60.5 28.5 61 27.5 62.5 27.5 63.5 27 64 26 64.5 25 64 24 64 23 63.5 21.5 63.5 20.5 63 19.5 62.5 18.5 62.5 17.5 62.5 16.5 62 15.5 61.5 14 61.5 13 61 12 60.5 11 60 10 60 9 59.5 8 59.5 7ZM65.5 16Q65.5 15 66.5 14 67 13.5 68 14 68.5 14.5 69 15.5 69.5 16.5 69.5 17.5 69 18.5 67.5 18 66.5 18 66 17.5 65.5 16.5 65.5 16ZM67 22.5Q67 22 68.5 22 69.5 21.5 70.5 22.5 71 23.5 70.5 24.5 70 25.5 68.5 25.5 67 25.5 67 24.5 66.5 23 67 22.5ZM71 7.5Q70.5 6 71.5 5.5 72.5 5 74 5 75 5 76 5.5 77 6 77 7.5 77 8.5 76 9 74.5 9.5 73.5 9.5 72.5 10 71.5 9 71 8.5 71 7.5ZM66.5 38Q67 37 67.5 36.5 68.5 35.5 69 35 70 34 70.5 33 71.5 32.5 72.5 32 73.5 31.5 74 32 74.5 32.5 74 34 73.5 35.5 73 36 72.5 37 71.5 38 71 38.5 70 39.5 69 40 68 39.5 66.5 39 66.5 38ZM72 13.5Q72 12.5 73 12 74 12 75.5 11.5 76.5 11.5 77.5 12 78 12 78.5 13.5 78.5 14.5 78.5 15.5 78.5 16.5 78 16.5 77.5 16 78 15.5 78 14.5 77.5 14 76.5 13.5 75.5 13.5 75 14 74 15 73.5 16 72.5 15 72 14.5 72 13.5ZM73.5 19Q74 17.5 74.5 17.5 75.5 18 75.5 19 76 20.5 76.5 20.5 77.5 21 78.5 20 79 19.5 80 20 81 20.5 81 21.5 81 23 80 23.5 79 24 78 24.5 76.5 24.5 75.5 24.5 75 24.5 74.5 23.5 73.5 22.5 73.5 21.5 73 20.5 73.5 19ZM81 8.5Q80.5 8 81 7 81.5 6 83 6 84 6 85 6.5 86 7 86 8 86.5 9 86.5 9.5 86.5 10 86.5 11 86.5 12.5 86 13.5 85.5 14.5 84.5 15 83.5 15.5 83 15 82 14.5 82 13 82 12 81.5 10.5 81.5 9.5 81 8.5ZM84 18.5Q84 18.5 85 18 86.5 18 87 18.5 87.5 19.5 87.5 20.5 88 21.5 87 22.5 86.5 23 86 23 85 23 84.5 22 84 21.5 84 20 84 19 84 18.5ZM86.5 32Q86.5 31.5 88 31.5 89 31 90 31.5 91 32 92 33 93 33.5 94 34 94.5 34.5 95 35.5 96 36.5 96 37.5 96.5 38.5 96 39.5 95.5 41 94.5 40.5 93.5 40 93 39 92.5 38 92 37.5 91 36.5 90.5 36 89.5 35.5 89 34.5 88 34 87.5 33 86.5 32.5 86.5 32Z');
  character(0.13,40.5,'M111.5 24Q111.5 23.5 112 22.5 113 22 114 22 115.5 21.5 116.5 21 117.5 20.5 118 20 118.5 19 117.5 18 117 17.5 117 16.5 116.5 15.5 116 14.5 115.5 13.5 115 12.5 115 11.5 115.5 10 116 9 116 7.5 116.5 6.5 116.5 5 116.5 4 116.5 3 117 2 118 2 119.5 2 119.5 3.5 120 4.5 119.5 6 119 7.5 119 8 118.5 9 118.5 10 119 11.5 119 12.5 119 14 119.5 15 120 16 120 17 120 18.5 120.5 18.5 121.5 18.5 122.5 18 123 17 123.5 16 123.5 15.5 123.5 14 123.5 13 123 12 122 11.5 122 10.5 121.5 9.5 122 9 122.5 8.5 124 8.5 125 9 126 9.5 126.5 10.5 126.5 12 126.5 13 127 14 127 15 127 16.5 127.5 17.5 127.5 18.5 128 19.5 128.5 20.5 128.5 21.5 129 23 129 24.5 129 25.5 129.5 26.5 129.5 27.5 130 28.5 130 30 130.5 31 130.5 32 130.5 33.5 131 34.5 131 35.5 132 36 133 36 133.5 35 134.5 34 134.5 32.5 135 31 135 29.5 135 28 134.5 27 134.5 26 134 25 134 24 133.5 22.5 133.5 21.5 133.5 20.5 134 19 135 19 136 18.5 137.5 18 138.5 18 140 17.5 141.5 17.5 143 17.5 144 18 144.5 18.5 145 19.5 144.5 20.5 144.5 21.5 144.5 22.5 144.5 24 144.5 25 145 26 145 27.5 145.5 28.5 145.5 29.5 145.5 31 146 32 146.5 33 147 33.5 147.5 34.5 148.5 35 149.5 35.5 151 35.5 152 35 152.5 33.5 153 32.5 153.5 31.5 154.5 31 155 31.5 155.5 32.5 156 33.5 156 34.5 156.5 35.5 156.5 36.5 156.5 38 156 39.5 155 40 154 40.5 153 40.5 152 40.5 150.5 40 149 40 148 39.5 147 39 146.5 38.5 145.5 38 145 37 144.5 36.5 144 35.5 143 34.5 143 33.5 142.5 32.5 142.5 31.5 142.5 30 142 29 141.5 28 141.5 27 141 25.5 141 24.5 141 23.5 140.5 22.5 139.5 21.5 138.5 21.5 137 22 137 23.5 137 24.5 137 26 137.5 27 137.5 28.5 137.5 30 137.5 31 137.5 32 137 33.5 137 35 136.5 36 136 37 135 38 134.5 39 133.5 39.5 132.5 40 131.5 40 130 40 129 39.5 128.5 38.5 127.5 38 127 37 126.5 36 126.5 35.5 126.5 34 127 33 127 32 127 31 126 30.5 124.5 30.5 124 29.5 123.5 28.5 123 28 122.5 27 123.5 26 124 25.5 125 26.5 125.5 27 126 27.5 126.5 28.5 127 27.5 127 26.5 126.5 25.5 126.5 24.5 126 23.5 125.5 22.5 124.5 22 124 21.5 123 22 121.5 22.5 121 23.5 120.5 24 120 25 120 26 120.5 27 121 28 121 29.5 121 31 121 32.5 120.5 34 120 35 119.5 36.5 118.5 37 117.5 37.5 117 37 116.5 36.5 117 35 117 33.5 117.5 32 118 30.5 118 29 118 28 118 27 117.5 26 116.5 25.5 115.5 25.5 114.5 26 113 26 112 25 111.5 24.5 111.5 24ZM130.5 14Q130.5 13.5 131.5 12.5 132 12 133 11.5 134.5 11.5 135.5 11 136.5 10.5 137.5 10.5 138.5 10 140 9.5 141.5 9.5 142.5 9 143.5 9 144.5 9.5 145 10.5 144.5 11.5 144 12.5 143 13 142 13.5 140.5 13.5 139 14 138 14 137 14.5 135.5 14.5 134.5 15 133.5 15.5 132.5 15.5 131.5 15.5 131 15 130.5 14ZM133.5 3.5Q133.5 3.5 134 3 134.5 2.5 135.5 3 136 3.5 137 4 137.5 5 138 5.5 138 6.5 137 7 136 7 135 6.5 134.5 6 134 5 133.5 4 133.5 3.5Z');
  character(0.08,41,'M166 11Q166 10 167 10 168.5 10 169 10.5 169.5 11.5 170 12.5 170 13.5 170 14.5 170 16 169 16.5 168.5 17 167.5 16.5 167 16 166.5 15 166 14 166 13 165.5 12 166 11ZM173 10Q173 9.5 174 9 175 8.5 176.5 8 177.5 8 178.5 7.5 180 7 181 7 182 6.5 183.5 6.5 185 6.5 186 6 187 5.5 188.5 5.5 189.5 5.5 190.5 5.5 191.5 5.5 192.5 6 193.5 6.5 194.5 7.5 195 8 195.5 9 196.5 9.5 197 10.5 197 12 197 12.5 196.5 13 195.5 13 194 13.5 193.5 12.5 192.5 12 192.5 11 192 10 191.5 9 190.5 8.5 189.5 8.5 188.5 8.5 187 9 185.5 9 184.5 9.5 183.5 9.5 182.5 10 181.5 10.5 180 10.5 178.5 10.5 177.5 11 177 12 175.5 12 174.5 12 173.5 11 173 10.5 173 10ZM175.5 1Q175.5 0.5 176.5 0.5 178 0.5 179 1 179.5 1.5 180.5 2 181 3 180.5 4 180 5.5 179 5 178 4.5 177 4 176.5 3.5 175.5 2.5 175 1.5 175.5 1ZM175.5 15Q175.5 14.5 176 14 177 13.5 177.5 14.5 178 15 178.5 16 179 16.5 179 18 179.5 19 179 20 178.5 21 177.5 21.5 176.5 22.5 176 21.5 175 20.5 175 19 175.5 17.5 175.5 16.5 175.5 15.5 175.5 15ZM175 38Q175 37 176 36.5 177.5 36 178.5 36 179.5 36 181 36 182.5 35.5 183.5 35 184 34.5 184.5 33 185 31.5 184.5 30.5 184.5 29 183 28.5 181.5 28.5 180.5 28 179.5 28 179 27 178.5 26 179.5 25.5 180.5 25 181.5 25 183 25 184.5 25 186 24.5 187 24 188 23.5 189 23.5 190 24 190 24.5 190.5 25.5 189.5 26.5 189 27 188.5 28.5 188 29.5 188.5 30.5 188.5 31.5 189 33 189 34 190.5 34.5 191.5 34.5 193 35 194.5 35 196 35 197.5 35 198.5 35.5 199.5 36 200 37 201 37.5 201 38.5 201 39.5 200.5 40 199.5 41 198.5 40.5 197.5 40.5 196.5 40 195 39.5 193.5 39.5 192 39.5 190.5 39.5 189 39.5 187.5 39.5 186 39.5 185 39.5 184 39.5 182.5 40 181 40 180 40.5 179 40.5 177.5 40.5 176 40.5 175.5 39.5 174.5 38.5 175 38ZM184.5 15Q184.5 13.5 185.5 13.5 186.5 13.5 187 14.5 187.5 15 188 16 188.5 16.5 190 17 191.5 17 192.5 17.5 193.5 18 193 19 192.5 20 191.5 20.5 190.5 21 189.5 20.5 189 20.5 188 20 187 19 186 18.5 185.5 18 185 17 184 16 184.5 15Z');
  g.restore();
  // Letter outlines in the supplied wordmark's coordinate system.
  const glyph={
   T:'M46 133H206L199 166H139L96 342H54L97 166H38Z',
   r:'M198 187H234L226 220Q251 178 289 185L280 225C241 213 222 242 214 283L200 342H160Z',
   a:'M316 196C367 174 435 178 426 233L403 342H368L372 319C335 359 265 354 274 301C281 260 320 244 388 246C397 204 349 209 309 230ZM381 270C344 269 316 273 313 300C311 323 366 326 381 270Z',
   n:'M478 187H516L511 209C548 169 626 172 605 247L582 342H542L565 244C574 197 512 209 501 264L481 342H440Z',
   s:'M758 190L747 220C717 208 689 212 686 231C682 252 754 238 739 297C729 341 677 354 619 339L629 306C659 322 693 318 697 297C702 269 630 288 644 230C654 190 700 175 758 190Z',
   A:'M742 342L874 133H921L951 342H904L899 294H815L785 342ZM835 261H895L886 175Z',
   i:'M1165 122H1205L1195 161H1155ZM1148 188H1188L1150 342H1110Z',
   w:'M0 188H40L43 297L98 188H143L146 297L200 188H242L157 342H109L106 236L53 342H6Z',
   y:'M0 188H42L54 299L114 188H158L54 365Q30 418 -26 400L-17 369Q12 379 25 345Z'
  };
  g.save();g.translate(X(.52)-177,y0+16);g.scale(354/2554,.155);g.translate(-38,-122);
  for(const [letter,offset] of [['T',0],['r',0],['a',0],['n',0],['s',0],['A',0],['s',354],['i',0],['a',921],
   ['A',668],['i',538],['r',1574],['w',1870],['a',1800],['y',2244],['s',1761]]){
   g.save();g.translate(offset,0);
   const outline=new Path2D(glyph[letter]);
   g.fill(outline,'evenodd');
   g.strokeStyle='#f5f6f3';g.lineJoin='round';g.lineWidth=10;
   g.stroke(outline);g.restore();
  }
  g.restore();
  for(const [i,color] of ['#e73327','#d4ad32','#233a72'].entries()){
   const x=-.623-i*.151;
   g.fillStyle=color;g.beginPath();
   const end=q=>y0+66.5+Math.max(0,-q-.8)*9;
   g.moveTo(X(x+.04),end(x+.04));g.lineTo(X(x-.04),end(x-.04));
   g.bezierCurveTo(X(x-.09),y0+42,X(x-.21),y0+16,X(x-.25),y0+12);
   g.lineTo(X(x-.25),y0);
   g.lineTo(X(x-.17),y0);
   g.lineTo(X(x-.17),y0+12);
   g.bezierCurveTo(X(x-.13),y0+16,X(x-.01),y0+42,X(x+.04),end(x+.04));
   g.fill();
  }
  g.font='bold 22px Arial';g.fillStyle='#211e25';
  for(const [x,base] of [[2.09,135],[-1.56,64]]){
   g.save();g.translate(X(x),y0+base);g.scale(.91,1.07);
   g.fillText('B-22607',0,0);g.restore();
  }
  g.font='bold 10px Arial';g.fillText('AIRBUS A321',X(-1.56),y0+128);
  drawA321V2Cabin(g,px,y0,isPort);
 },
 fin(g){
  g.fillStyle='#ed3824';g.fillRect(0,512,2048,512);
  // Project the reference onto the fin and rudder in one continuous plane.
  g.save();g.translate((2.515-1.8)*2048/1.15,1024-(1.15-.75)*1024*.49/.93);
  g.scale(2.24,.66);g.translate(-398,-434);
  const fill=(color,d)=>{g.fillStyle=color;g.fill(new Path2D(d));};
  fill('#b4bec5','M65 515L443 73L464 89L91 520Z');
  fill('#d8ae55','M258 435C258 352 317 291 397 291C479 291 525 352 525 433C525 521 468 590 396 587C316 584 258 520 258 435Z');
  const purple='#332852';
  fill(purple,'M333 368C311 391 267 388 284 347C312 284 392 263 459 295Q498 313 520 356L549 375C545 328 582 339 572 369Q561 380 563 357C555 346 550 372 564 390Q571 411 551 400L536 392C544 470 518 530 474 564C458 575 513 579 504 605C493 631 424 617 444 597Q459 589 463 604Q448 613 472 611C511 605 481 573 424 594Q395 600 412 581C369 579 344 556 334 540Q319 542 316 524Q311 507 281 513Q279 478 264 463Q259 443 280 434Q294 439 271 455Q268 459 278 468Q287 476 289 497L324 500C337 470 382 474 380 452C378 434 340 432 326 449L317 440Q327 441 334 434L352 428C330 430 308 408 323 399Q323 416 351 419Q352 408 363 414L375 413C392 434 436 427 429 403Q443 398 435 418Q428 433 401 433C422 446 454 432 446 416Q460 411 450 433Q438 452 404 446C411 490 354 475 361 519C369 564 471 548 493 455C511 378 483 348 431 360Q403 330 376 342Q404 353 389 359C343 342 384 312 430 340L468 337C412 274 311 308 295 359Q288 384 333 368Z');
  g.restore();
 }
};
