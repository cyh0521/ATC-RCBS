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
