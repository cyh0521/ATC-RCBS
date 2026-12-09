const projectRoot=require('node:path').resolve(__dirname,'..');
require('node:fs').mkdirSync(require('node:path').join(__dirname,'generated'),{recursive:true});
// Offline geometry preview, not a replacement for WebGL livery/animation review.
const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),THREE=require('../vendor/three.min.js');
const c=vm.createContext({atob});for(const n of ['airport-landscape','airport-region','airport-site','airport-geometry'])vm.runInContext(fs.readFileSync(`${projectRoot}/js/${n}.js`,'utf8'),c);
const f=vm.runInContext('flights[4]',c),W=1600,H=1200;
function render(file,ref=false){
 const buf=Buffer.alloc(W*H*4),depth=new Float32Array(W*H).fill(-Infinity);for(let i=0;i<buf.length;i+=4){buf[i]=220;buf[i+1]=230;buf[i+2]=235;buf[i+3]=255;}
 const views=[[0,0],[Math.PI/2,0],[0,Math.PI/2],[.8,.4]];
 function triangle(a,b,c,col){
  const edge=(p,q,x,y)=>(x-p[0])*(q[1]-p[1])-(y-p[1])*(q[0]-p[0]);const area=edge(a,b,...c);if(Math.abs(area)<1e-8)return;
  for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));x<=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0])));x++){
   const u=edge(b,c,x,y)/area,v=edge(c,a,x,y)/area,w=1-u-v;if(u<0||v<0||w<0)continue;const z=u*a[2]+v*b[2]+w*c[2],idx=y*W+x;if(z<depth[idx])continue;depth[idx]=z;let i=idx*4;buf[i]=col[0];buf[i+1]=col[1];buf[i+2]=col[2];
  }
 }
 views.forEach(([yaw,pitch],n)=>{
  let polys;
  if(ref){const {parts}=require('./measure-md82.cjs');polys=[];for(const p of parts.filter(p=>!['interior','lav','curtain'].includes(p.material)))for(let i=0;i<p.idx.length;i+=3)polys.push({vertices:p.idx.slice(i,i+3).map(j=>p.pts[j]),color:p.material==='window'?'#172635':p.material==='rubber'?'#293337':'#b6c5cd'});}
  else{polys=[...f.cleanMesh,...f.gears.flatMap(g=>g.mesh),...f.rotors.flatMap(g=>g.mesh)];for(const s of f.surfaces){const angle=n===3?({flap:.45,elevator:.2,aileron:-.15*s.side,rudder:.15}[s.type]):0,pivot=new THREE.Vector3(...s.pivot),q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...(s.hingeAxis||[0,1,0])),angle);for(const p of s.mesh)polys.push({...p,vertices:p.vertices.map(v=>new THREE.Vector3(...v).sub(pivot).applyQuaternion(q).add(pivot).toArray())});}}
  for(const p of polys){
   const vv=p.vertices.map(([x,y,z])=>{const xx=x*Math.cos(yaw)-z*Math.sin(yaw),zz=x*Math.sin(yaw)+z*Math.cos(yaw);return [n%2*800+400+xx*105,Math.floor(n/2)*600+410-(y*Math.cos(pitch)-zz*Math.sin(pitch))*105,y*Math.sin(pitch)+zz*Math.cos(pitch)];});
   const col=p.color.match(/^#([0-9a-f]{6})$/i);let rgb=col?[0,2,4].map(i=>parseInt(col[1].slice(i,i+2),16)):[180,190,190];
   // Diffuse shading makes section shape readable without canvas/WebGL.
   const a=p.vertices[0],b=p.vertices[1],d=p.vertices[2],u=b.map((v,i)=>v-a[i]),v=d.map((v,i)=>v-a[i]),norm=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...norm)||1;
   const light=.60+.40*Math.abs((norm[0]*.3+norm[1]*.8+norm[2]*.5)/len);rgb=rgb.map(v=>Math.round(v*light));
   for(let j=1;j<vv.length-1;j++)triangle(vv[0],vv[j],vv[j+1],rgb);
  }
 });
 function crc(b){let c=0xffffffff;for(const v of b){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
 function chunk(t,b){const name=Buffer.from(t),len=Buffer.alloc(4),sum=Buffer.alloc(4);len.writeUInt32BE(b.length);sum.writeUInt32BE(crc(Buffer.concat([name,b])));return Buffer.concat([len,name,b,sum]);}
 const hdr=Buffer.alloc(13);hdr.writeUInt32BE(W);hdr.writeUInt32BE(H,4);hdr[8]=8;hdr[9]=6;const raw=Buffer.alloc((W*4+1)*H);for(let y=0;y<H;y++)buf.copy(raw,y*(W*4+1)+1,y*W*4,(y+1)*W*4);fs.writeFileSync(`${__dirname}/generated/${file}`,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));
}
render('md82-review.png');render('md82-reference.png',true);
