const projectRoot=require('node:path').resolve(__dirname,'..');
require('node:fs').mkdirSync(require('node:path').join(__dirname,'generated'),{recursive:true});
// Offline geometry preview, not a replacement for WebGL livery/animation review.
const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),THREE=require('../vendor/three.min.js');
const c=vm.createContext({atob});for(const n of ['airport-landscape','airport-region','airport-site','airport-geometry'])vm.runInContext(fs.readFileSync(`${projectRoot}/js/${n}.js`,'utf8'),c);
const game=vm.runInContext('flights[4]',c),reference=require('./measure-md82.cjs');
const raw=reference.parts.flatMap(p=>Array.from({length:p.idx.length/3},(_,i)=>({vertices:p.idx.slice(i*3,i*3+3).map(j=>p.pts[j]),color:'#b4bebe'})));
const original={...game,model:'GLB SOURCE',cleanMesh:raw,raw:true};const flights=[original,game,original,game],W=1600,H=1200;
function render(file,focus){
 let cellX=0,cellY=0;
 const buf=Buffer.alloc(W*H*4),depth=new Float32Array(W*H).fill(-Infinity);for(let i=0;i<buf.length;i+=4){buf[i]=220;buf[i+1]=230;buf[i+2]=235;buf[i+3]=255;}
 function triangle(a,b,c,col){
  const edge=(p,q,x,y)=>(x-p[0])*(q[1]-p[1])-(y-p[1])*(q[0]-p[0]);const area=edge(a,b,...c);if(Math.abs(area)<1e-8)return;
  for(let y=Math.max(cellY,Math.floor(Math.min(a[1],b[1],c[1])));y<=Math.min(cellY+299,Math.ceil(Math.max(a[1],b[1],c[1])));y++)for(let x=Math.max(cellX,Math.floor(Math.min(a[0],b[0],c[0])));x<=Math.min(cellX+399,Math.ceil(Math.max(a[0],b[0],c[0])));x++){
   const u=edge(b,c,x,y)/area,v=edge(c,a,x,y)/area,w=1-u-v;if(u<0||v<0||w<0)continue;const z=u*a[2]+v*b[2]+w*c[2],idx=y*W+x;if(z<depth[idx])continue;depth[idx]=z;let i=idx*4;buf[i]=col[0];buf[i+1]=col[1];buf[i+2]=col[2];
  }
 }
 const ext=[1,1,1,1];
 for(let row=0;row<4;row++)for(let col=0;col<4;col++){
  const f=flights[row],focus=row<2?'nose':'main';cellX=col*400;cellY=row*300;
  const g=f.gears[focus==='nose'?0:1],focusX=focus==='nose'?g.wheels[0].centre[0]+.07:g.pivot[0],focusY=g.pivot[1]*.63;
  const yaw=[0,.75,Math.PI/2,-.75][col],pitch=-.3,scale=focus==='nose'?850:550;
  c.f=f;c.ext=ext[col];const gear=vm.runInContext('landingGearMesh(f,ext)',c);
  const polys=f.raw?f.cleanMesh:[...f.cleanMesh,...gear];
  for(const p of polys){
   const vv=p.vertices.map(([x,y,z])=>{x-=focusX;y-=focusY;const xx=x*Math.cos(yaw)-z*Math.sin(yaw),zz=x*Math.sin(yaw)+z*Math.cos(yaw);return [cellX+200+xx*scale,cellY+170-(y*Math.cos(pitch)-zz*Math.sin(pitch))*scale,y*Math.sin(pitch)+zz*Math.cos(pitch)];});
   const col='#b4bebe'.match(/^#([0-9a-f]{6})$/i);let rgb=col?[0,2,4].map(i=>parseInt(col[1].slice(i,i+2),16)):[180,190,190];
   // Diffuse shading makes section shape readable without canvas/WebGL.
   const a=p.vertices[0],b=p.vertices[1],d=p.vertices[2],u=b.map((v,i)=>v-a[i]),v=d.map((v,i)=>v-a[i]),norm=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...norm)||1;
   const light=.60+.40*Math.abs((norm[0]*.3+norm[1]*.8+norm[2]*.5)/len);rgb=rgb.map(v=>Math.round(v*light));
   for(let j=1;j<vv.length-1;j++)triangle(vv[0],vv[j],vv[j+1],rgb);
  }
 }
 const glyph={G:'01110/10000/10000/10111/10001/10001/01110',L:'10000/10000/10000/10000/10000/10000/11111',N:'10001/11001/11001/10101/10011/10011/10001',O:'01110/10001/10001/10001/10001/10001/01110',S:'01111/10000/10000/01110/00001/00001/11110',E:'11111/10000/10000/11110/10000/10000/11111',I:'11111/00100/00100/00100/00100/00100/11111',
 '0':'01110/10001/10011/10101/11001/10001/01110','1':'00100/01100/00100/00100/00100/00100/01110','2':'01110/10001/00001/00010/00100/01000/11111','3':'11110/00001/00001/01110/00001/00001/11110','4':'00010/00110/01010/10010/11111/00010/00010','5':'11111/10000/10000/11110/00001/00001/11110','6':'01110/10000/10000/11110/10001/10001/01110','7':'11111/00001/00010/00100/01000/01000/01000','8':'01110/10001/10001/01110/10001/10001/01110','9':'01110/10001/10001/01111/00001/00001/01110','-':'00000/00000/00000/11111/00000/00000/00000','%':'11001/11010/00100/01000/10110/00110/00000','A':'01110/10001/10001/11111/10001/10001/10001','B':'11110/10001/10001/11110/10001/10001/11110','T':'11111/00100/00100/00100/00100/00100/00100','R':'11110/10001/10001/11110/10100/10010/10001','M':'10001/11011/10101/10101/10001/10001/10001','D':'11110/10001/10001/10001/10001/10001/11110'};
 function pixel(x,y,r,g,b){const i=(y*W+x)*4;buf[i]=r;buf[i+1]=g;buf[i+2]=b;}
 for(let row=0;row<4;row++)for(let col=0;col<4;col++){
  for(let y=row*300;y<row*300+26;y++)for(let x=col*400;x<(col+1)*400;x++)pixel(x,y,22,43,54);
  const title=['GLB NOSE','GAME NOSE','GLB MAIN','GAME MAIN'][row]+' '+[0,45,90,-45][col];let x=col*400+8;
  for(const ch of title){const bits=(glyph[ch]||'').split('/');bits.forEach((line,y)=>[...line].forEach((bit,k)=>{if(bit==='1')for(let a=0;a<2;a++)for(let b=0;b<2;b++)pixel(x+k*2+a,row*300+6+y*2+b,228,242,247);}));x+=12;}
 }
 function crc(b){let c=0xffffffff;for(const v of b){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
 function chunk(t,b){const name=Buffer.from(t),len=Buffer.alloc(4),sum=Buffer.alloc(4);len.writeUInt32BE(b.length);sum.writeUInt32BE(crc(Buffer.concat([name,b])));return Buffer.concat([len,name,b,sum]);}
 const hdr=Buffer.alloc(13);hdr.writeUInt32BE(W);hdr.writeUInt32BE(H,4);hdr[8]=8;hdr[9]=6;const raw=Buffer.alloc((W*4+1)*H);for(let y=0;y<H;y++)buf.copy(raw,y*(W*4+1)+1,y*W*4,(y+1)*W*4);fs.writeFileSync(`${__dirname}/generated/${file}`,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));
}
render('md82-source-versus-game.png','nose');
