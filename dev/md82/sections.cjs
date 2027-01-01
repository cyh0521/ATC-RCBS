const {parts}=require('./twa.cjs');
function slice(x){
 const lines=[];
 for(const {pts,ix,id} of parts)if((id>=779&&id<=816)||[833,834,835,836,840,842].includes(id)){
 for(let i=0;i<ix.length;i+=3){
  const ends=[];
  for(let k=0;k<3;k++){
   const [a,y,z]=pts[ix[i+k]],[b,h,w]=pts[ix[i+(k+1)%3]];
   if((a>x)===(b>x))continue;
   const t=(x-a)/(b-a);ends.push([y+t*(h-y),z+t*(w-z)]);
  }
  if(ends.length===2)lines.push([...ends,id]);
 }}
 return lines;
}

const xs=[-2.57,-2.55,-2.53,-2.5,-2.45,-2.4,-2.35,-2.3,-2.25,-2.2,-2.15,-2.1,-2.05,-2,-1.95,-1.9,-1.85,-1.8,-1.75,-1.7,-1.65,-1.6,-1.55,-1.5,-1.45,-1.4,-1.35,-1.3,-1.25,-1.2,-1.15,-1.1,-1,1,2.4,2.42,2.45,2.5,2.55,2.6,2.65,2.7,2.725,2.75,2.775,2.8,2.825,2.85,2.875,2.9,2.925,2.95,2.975,3,3.025,3.05,3.075,3.1,3.11,3.115,3.12,3.124,3.1248];

// Intersect each transverse slice with rays from its maximum beam.
// Keep the measured upper and lower arcs separate, mirroring only across Z.
function ring(x){
 const lines=slice(x);
 const points=lines.flatMap(t=>t.slice(0,2)).filter(([y,z])=>y<.72&&z>=-1e-7);
 const [cy,width]=points.sort((a,b)=>b[1]-a[1])[0];
 const crown=lines.filter(([[y,z],[h,w],id])=>z*w<=0&&z!==w&&id===(x< -2.22?840:835))
  .map(([[y,z],[h,w]])=>y+(h-y)*z/(z-w)).filter(y=>y>cy&&y<.72);
 const hi=x< -1.6?Math.min(...crown):Math.max(...points.map(v=>v[0]));
 // Fair across the forward wheel well using intact adjacent keel stations.
 const lo=x>2.75&&x<2.875?.1611+(x-2.75)*.0904:Math.min(...points.map(v=>v[0]));
 const radii=Array.from({length:33},(_,i)=>{
  if(!i)return hi-cy;
  if(i===16)return width;
  if(i===32)return cy-lo;
  const a=i*Math.PI/32,c=Math.cos(a),s=Math.sin(a);
  let r=0;
  for(const [[y,z],[h,w]] of lines){
   const t=((y-cy)*s-z*c)/((w-z)*c-(h-y)*s);
   if(!(t>=0&&t<=1))continue;
   const yy=y+t*(h-y),zz=z+t*(w-z);
   if(yy<=hi+.00001&&yy>=lo-.00001&&zz>=0)r=Math.max(r,zz/s);
  }
  // Fill only openings where no exterior triangle spans the ray.
  const e=1/Math.hypot(c/(c>0?hi-cy:cy-lo),s/width);
  return r>.79*e&&r<1.22*e?r:null;
 });
 for(let i=1;i<32;i++)if(!radii[i]){
  let j=i+1;while(!radii[j])j++;
  radii[i]=radii[i-1]+(radii[j]-radii[i-1])/(j-i+1);
 }
 if(![cy,...radii].every(Number.isFinite))throw Error('Invalid station '+x);
 return [x/6.25,cy,...radii].map(v=>+v.toFixed(8));
}
const barrel=ring(1);
const rings=xs.map(x=>x>=-1.1&&x<=2.4?
 [x/6.25,barrel[1]+(1-x)*Math.tan(.8*Math.PI/180),...barrel.slice(2)]:ring(x));
rings.push([.5,.29165,...Array(33).fill(.00018)]);
module.exports=rings;
