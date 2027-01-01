// Binary arithmetic coding. Use the same model updates during build and load.
// A context records how many zero and one bits have occurred so far.
function stream(input){
 const out=[],counts=new Uint32Array(1<<18);
 let low=0,high=0xffffffff,value=0,pos=0;
 function shift(){
  if(input)value=((value<<8)|input[pos++])>>>0;
  else out.push(low>>>24);
  low=(low<<8)>>>0;high=((high<<8)|255)>>>0;
 }
 if(input)for(let i=0;i<4;i++)value=((value<<8)|input[pos++])>>>0;
 function bit(ctx,b){
  const i=2*ctx,a=counts[i]+1,n=a+counts[i+1]+1;
  const mid=low+Math.min(high-low,Math.max(1,Math.floor((high-low+1)*a/n)));
  if(input)b=+(value>=mid);
  if(b)low=mid;else high=mid-1;
  if(++counts[i+b]>8192){counts[i]>>=1;counts[i+1]>>=1}
  while((low>>>24)===(high>>>24))shift();
  return b;
 }
 function fixed(ctx,width,x=0){
  let n=1;
  for(let k=width-1;k>=0;k--)n=n*2+bit(ctx+n,(x>>>k)&1);
  return n-(1<<width);
 }
 // Encode the bit length first, then the remaining bits after the leading one.
 function uint(ctx,x=0){
  const size=32-Math.clz32(x);
  let w=0;
  while(bit(8192+ctx*32+w,+(w<size)))w++;
  if(!w)return 0;
  let n=1;
  for(let j=w-2;j>=0;j--)n=n*2+bit(65536+ctx*32+j,(x>>>j)&1);
  return n;
 }
 return {fixed,uint,finish(){for(let i=0;i<4;i++)shift();return out}};
}
// Predict from adjacent samples, the previous row, or the opposite side
// of a 96-sample fuselage ring. Always encode the exact residual.
function predict(mode,r,p,i){
 const a=r[i-1]||0,b=r[i-2]||0,c=p[i]||0,d=p[i-1]||0;
 return [a,2*a-b,c,c+a-d,3*a-3*b+(r[i-3]||0),i>50?r[100-i]||0:2*a-b][mode];
}
function pack(root){
 const coder=stream(),{fixed,uint}=coder,dict=[],lookup=new Map(),history=new Map();
 const buf=Buffer.alloc(8),floats=new Map();
 function symbol(s){
  if(!lookup.has(s)){lookup.set(s,dict.length);dict.push(s)}
  uint(1,lookup.get(s));
 }
 function numeric(row){
  uint(0,row.length);
  const tag=[1,1e5,1e7].findIndex(s=>row.every(x=>Math.round(x*s)/s===x&&Math.abs(x*s)<1e8));
  fixed(16,2,tag+1);
  if(tag<0){
   for(const x of row){
    uint(2,floats.get(x)||0);
    if(floats.has(x))continue;
    floats.set(x,floats.size+1);
    buf.writeDoubleLE(x);
    for(let i=0;i<8;i++)fixed(512+i*256,8,buf[i]);
   }
   return;
  }
  const key=row.length*3+tag,p=history.get(key)||[];
  const r=row.map(x=>Math.round(x*[1,1e5,1e7][tag]));
  let best=Infinity,mode;
  for(let m=0;m<(r.length===98?6:5);m++){
   let cost=0;
   for(let i=0;i<r.length;i++)cost+=Math.log2(1+Math.abs(r[i]-predict(m,r,p,i)));
   if(cost<best){mode=m;best=cost}
  }
  fixed(32,3,mode);
  let last=0;
  for(let i=0;i<r.length;i++){
   const d=r[i]-predict(mode,r,p,i),z=d<0?-2*d-1:2*d;
   if(z>=0x80000000)throw RangeError("Residual exceeds coding range");
   uint(16+tag*192+mode*32+(i<3?24+i:last),z);
   last=Math.min(23,32-Math.clz32(z));
  }
  history.set(key,r);
 }
 function emit(x){
  if(Array.isArray(x)){
   if(x.every(n=>typeof n==='number')){fixed(0,3,0);numeric(x);return}
   fixed(0,3,1);uint(3,x.length);for(const v of x)emit(v);
  }else if(x&&typeof x==='object'){
   fixed(0,3,2);uint(4,Object.keys(x).length);
   for(const [k,v] of Object.entries(x)){symbol(k);emit(v)}
  }else if(typeof x==='number'&&Math.round(x*1e5)/1e5===x){
   fixed(0,3,4);numeric([x]);
  }else{fixed(0,3,3);symbol(x)}
 }
 emit(root);
 return [dict,Buffer.from(coder.finish()).toString('base64')];
}
function unpack([dict,b64]){
 const {fixed,uint}=stream(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)));
 const history=new Map(),buf=new DataView(new ArrayBuffer(8)),floats=[0];
 function numeric(){
  const length=uint(0),tag=fixed(16,2)-1,r=[];
  if(tag<0){
   for(let j=0;j<length;j++){
    const id=uint(2);
    if(id){r.push(floats[id]);continue}
    for(let i=0;i<8;i++)buf.setUint8(i,fixed(512+i*256,8));
    const x=buf.getFloat64(0,true);r.push(x);floats.push(x);
   }
   return r;
  }
  const key=length*3+tag,p=history.get(key)||[],mode=fixed(32,3);
  let last=0;
  for(let i=0;i<length;i++){
   const z=uint(16+tag*192+mode*32+(i<3?24+i:last));
   last=Math.min(23,32-Math.clz32(z));
   r.push(predict(mode,r,p,i)+(z%2?-(z+1)/2:z/2));
  }
  history.set(key,r);
  return r.map(x=>x/[1,1e5,1e7][tag]);
 }
 function read(){
  switch(fixed(0,3)){
   case 0:return numeric();
   case 1:return Array.from({length:uint(3)},read);
   case 2:{
    const obj={},length=uint(4);
    for(let i=0;i<length;i++)obj[dict[uint(1)]]=read();
    return obj;
   }
   case 3:return dict[uint(1)];
   case 4:return numeric()[0];
  }
 }
 return read();
}
module.exports={stream,predict,pack,unpack};
