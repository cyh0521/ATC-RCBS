const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const site=read('js/airport-site.js'),details=read('js/airport-details.js'),geo=read('js/airport-geometry-runtime.js');
const lines=[],shots={};
let top=0;
const context={console,shots,lines,siteGroup:(name,build)=>build(),face:pts=>{for(const p of pts)top=Math.max(top,p[1])}};
vm.runInNewContext([
 site.slice(0,site.indexOf('const siteGroups')),site.slice(site.indexOf('function linkHoldZ')),
 read('viewer/exterior.js').match(/const KINMEN_TERMINAL_LAYOUT=.*;/)[0],
 geo.match(/const landingGearSpecs=\{[\s\S]*?\n\};/)[0],
 details.slice(0,details.indexOf(' airside=false')).replace('if(l<.001)return;',
 'if(l<.001)return;if((c===yellow||c===runwayYellow)&&[.4,.79,.85,.9].includes(width))lines.push([a,b,width])'),
 '}buildAirportDetails();',read('js/airport-session.js'),
 '('+run.toString()+')()'
].join('\n'),context);
console.log({top,contact:shots.contact});
if(top>=shots.contact)throw Error('Ground detail intersects wheels');
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(shots));
function run(){
 const t=new AirportSession(),base=t.planes[0],stats={};
 t.note=()=>{};t.runMissionEvents=()=>{};
 shots.contact=tyreContactHeight;
 lines.push([[286,rx(286)],[1639,rx(1639)],1.15]);
 const grid=new Map();
 for(const [[x,z],[u,v],width] of lines){
  for(let k=Math.floor((Math.min(x,u)-3)/12);k<=Math.floor((Math.max(x,u)+3)/12);k++){
   if(!grid.has(k))grid.set(k,[]);
   grid.get(k).push([x,z,u-x,v-z,(u-x)**2+(v-z)**2,width/2]);
  }
 }
 function inspect(f){
  const {axle:[a,,b]}=landingGearSpecs[f.model].nose,c=Math.cos(f.heading),s=Math.sin(f.heading);
  const x=f.position[0]+(a*c-b*s)/siteScale,z=f.position[1]+(a*s+b*c)/siteScale;
  let min=Infinity,half;
  for(const [u,v,dx,dz,l,h] of grid.get(Math.floor(x/12))||[]){
   const p=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/l)),d=Math.hypot(x-u-dx*p,z-v-dz*p);
   if(d<min){min=d;half=h}
  }
  const r=stats[f.phase]??={samples:0,max:0,out:0};
  r.samples++;if(min>r.max)Object.assign(r,{max:min,at:[f.model,x,z]});
  if(!(min<=half))r.out++;
 }
 let departures=0,arrivals=0;
 for(const [i,model] of [[0,'B737-800'],[1,'A321-200'],[2,'ATR 72-600'],[4,'MD-82']])for(let n=1;n<=6;n++)for(const rwy of ['06','24']){
  const east=rwy==='24',gx=1340+34*(6-n),park=n<=2?307.6:318-(6-n)*2.6;
  for(const name of east?['A']:['B','C','D']){
   const f={...base,model,position:[gx,park,0],heading:-Math.PI/2,spawnAt:0,moveAfter:0,gear:1,rwy,pushFacing:east?'east':'west',holdX:{A,B,C,D}[name],holdName:name,returnRoute:null};
   reset(f);
   advance(f,'pushback','push'+rwy,'ready');advance(f,'taxi','taxi'+name,'hold');
   advance(f,east?'turn':'backtrack','lineup','lined');advance(f,'takeoff','takeoff','air');departures++;
  }
  for(const name of east?['C','D']:['A','B']){
   const f={...base,model,heading:east?Math.PI:0,position:[0,0,0],path:[],phase:'holding',spawnAt:0,moveAfter:0,gear:1,rwy,exitName:name,exitX:{A,B,C,D}[name],land:true,returnRoute:null};
   reset(f);
   const legs=t.actionLegs(f,east?'ils24':'ils');
   f.position=legs.at(-2)[0];advance(f,'approach',null,'vacated',[legs.at(-1)]);
   advance(f,'parking','stand'+n,'parked');arrivals++;
   if(Math.hypot(f.position[0]-gx,f.position[1]-park)>.01)throw Error('stand');
  }
  function reset(f){t.planes=[f];t.paused=t.done=false;t.time=0;t.runway=null}
  function advance(f,phase,id,end,legs){
   t.route(f,phase,legs||t.actionLegs(f,id));
   for(let k=0;k<7000;k++){
    t.tick(.05);
    if(Math.abs(f.position[2])<1e-6&&f.phase!=='approach')inspect(f);
    if(i===2&&n===4&&phase==='pushback'&&k===192)shots.push=[i,{...pose(f)}];
    if(i===1&&n===2&&phase==='taxi'&&f.phase==='hold')shots.hold=[i,pose(f)];
    if(i===4&&n===1&&phase==='parking'&&f.phase==='parked')shots.park=[i,pose(f)];
    if(f.phase===end)return;
   }
   throw Error([id,f.phase,end]);
  }
  function pose(f){return {position:[...f.position],heading:f.heading,phase:f.phase,pitch:0,bank:0,gear:1,spawnAt:0}}
 }
 console.log(JSON.stringify({departures,arrivals,stats}));
 for(const key of ['pushback','taxi','hold','backtrack','turn','lined','takeoff','roll','exit','parking','parked'])if(!stats[key]?.samples)throw Error(key);
 if(Object.values(stats).some(r=>r.out))throw Error('Nose outside centreline');
}
