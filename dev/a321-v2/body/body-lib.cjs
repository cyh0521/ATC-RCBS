const a=require('../audit-lib.cjs'),out=a.path.join(__dirname,'generated');a.fs.mkdirSync(out,{recursive:true});
const center=t=>[0,1,2].map(k=>t.v.reduce((s,p)=>s+p[k]/3,0));
const read=f=>JSON.parse(a.fs.readFileSync(a.path.join(out,f))),gz=f=>JSON.parse(a.zlib.gunzipSync(a.fs.readFileSync(a.path.join(out,f))));
function slicer(ts){const bins=new Map();for(const t of ts){const lo=Math.floor(Math.min(...t.v.map(p=>p[0]))*50),hi=Math.floor(Math.max(...t.v.map(p=>p[0]))*50);for(let i=lo;i<=hi;i++){if(!bins.has(i))bins.set(i,[]);bins.get(i).push(t);}}return x=>a.cut(bins.get(Math.floor(x*50))||[],0,x);}
function vertical(segments,z,lo=.18,hi=.58){const ys=[];for(const s of segments){const [a,b]=s.points;if((a[2]<=z&&b[2]>z)||(b[2]<=z&&a[2]>z)){const t=(z-a[2])/(b[2]-a[2]),y=a[1]+(b[1]-a[1])*t;if(y>lo&&y<hi)ys.push({y,mesh:s.mesh,triangle:s.triangle});}}return ys.sort((a,b)=>a.y-b.y);}
module.exports={...a,out,center,read,gz,slicer,vertical};
