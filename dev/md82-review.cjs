const fs=require('fs'),path=require('path');
const ref=require('./md82-v2/twa.cjs').parts.map(({pts,ix})=>[pts,ix]);
function render(ref){
 const T=THREE,renderer=new T.WebGLRenderer({antialias:true}),W=672,H=232;
 renderer.setSize(W,H);renderer.setClearColor(0x263344);
 const views=[
 [0,0,1,0,.57,6.6],[0,1,.001,0,.4,13.6],[1,.05,0,0,.55,5.2],
 [.75,.36,1,0,.58,7.4],[-.85,-.35,-1,0,.45,7.4],
 [.34,.1,1,2.67,.39,2.2],[-.24,.1,1,-2.11,.78,3.3],
 [1,.18,.55,-1.56,.49,1.6],[.22,-1,.45,0,.23,2.5]];
 const canvas=document.createElement('canvas');canvas.width=W*2;canvas.height=H*views.length+30;
 document.body.append(canvas);const ctx=canvas.getContext('2d');ctx.font='bold 18px Arial';
 function build(variant){
 const f={...fleetCatalog.find(f=>f.model==='MD-82'),variant};
 return aircraft(f).concat(...f.surfaces.map(s=>s.mesh),...f.rotors.map(s=>s.mesh),landingGearMesh(f,1));
 }
 if(Object.keys(FleetModelData).length)throw Error('Legacy data already loaded');
 const v2=build('standard');

 ['MD-82 v2','MD-82_TWA.glb'].forEach((label,col)=>{
 ctx.fillText(label,col*W+12,22);
 const scene=new T.Scene(),light=new T.DirectionalLight(0xffffff,.47);
 light.position.set(3,6,4);scene.add(light,new T.HemisphereLight(0xffffff,0xacbdd4,.45));
 const pos=[],idx=[],map=new Map();
 function id(p){let k=p.map(v=>v.toFixed(5)).join();if(!map.has(k)){map.set(k,pos.length/3);pos.push(...p)}return map.get(k)}
 if(col===1){for(const [p,indices] of ref){const base=pos.length/3;for(const v of p)pos.push(...v);for(const i of indices)idx.push(base+i)}}
 else{
 const polys=v2;
 for(const p of polys){const ids=p.vertices.map(id);for(let i=2;i<ids.length;i++)idx.push(ids[0],ids[i-1],ids[i])}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 scene.add(new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,color:0xc2c7cd,roughness:.68})));
 views.forEach(([a,b,c,x,y,w],row)=>{
 const h=w*H/W,cam=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.01,60);
 cam.position.set(x+12*a,y+12*b,12*c);cam.lookAt(x,y,0);renderer.render(scene,cam);
 ctx.drawImage(renderer.domElement,col*W,30+row*H);ctx.strokeStyle='#607080';ctx.strokeRect(col*W,30+row*H,W,H);
 });
 });
}
const scripts=['vendor/three.min.js','js/fleet-variants.js','viewer/assets/geometry-core.js','js/aircraft/md-82/md-82.js'];
fs.writeFileSync(path.join(process.env.TEMP,'md82-review.html'),'<body style="margin:0"><script>onerror=m=>document.body.append(m)</script>'+scripts.map(p=>'<script>'+fs.readFileSync(p,'utf8')+'</script>').join('')+'<script>('+render+')('+JSON.stringify(ref)+')</script>');
