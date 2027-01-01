const fs=require('fs'),assert=require('node:assert/strict'),{Vector3}=require('../../vendor/three.min.js');
const read=p=>fs.readFileSync(p,'utf8');
const angle=new Function(read('js/airport-lighting.js').split('// Three.js WebGL')[0]+';return b738DeviceAngle')();
const rad=Math.PI/180;
for(const path of ['viewer/assets/geometry-core.js','js/airport-geometry-runtime.js']){
 const src=['js/fleet-variants.js',path,'js/aircraft/b737-800/b737-800.js'].map(read).join('\n');
 const f=new Function('buildSite','module',src+`
 const f={...fleetCatalog.find(v=>v.model==='B737-800'),variant:'standard'};
 aircraft(f);return f;`)(()=>{});
 assert.equal(f.surfaces.length,33);
 for(const side of [-1,1])for(const [type,count] of Object.entries({slat:4,krueger:2,flightSpoiler:4,groundSpoiler:2})){
  const panels=f.surfaces.filter(s=>s.type===type&&s.side===side);
  assert.equal(panels.length,count);
  for(const s of panels){
   const axis=new Vector3(...s.hingeAxis),origin=new Vector3(...s.pivot);
   assert(Math.abs(axis.length()-1)<1e-8 && s.mesh.length);
   const pts=s.mesh.flatMap(p=>p.vertices);
   assert(pts.flat().every(Number.isFinite));
   const edge=new Vector3(...pts.reduce((a,b)=>a[0]<b[0]?a:b));
   s.group={position:origin.clone()};
   for(const flap of [0,1,2,5,7,10,15,30,40,5,0])for(const roll of [-20,-5,-2,0,2,5,20]){
    const a=angle(s,{flap:flap*rad,aileron:roll*rad,liftDump:0});
    const pos=edge.clone().sub(origin).applyAxisAngle(axis,a).add(s.group.position);
    if(type==='slat'){
     assert(Math.abs(a/rad+(flap===0?0:flap<=5?14:flap>=10?25:18.4))<1e-8);
     assert(flap?s.group.position.x>origin.x&&s.group.position.y<origin.y:s.group.position.equals(origin));
    }else if(type==='krueger')assert(flap?pos.y<edge.y:a===0);
    else if(type==='flightSpoiler'&&roll*side>2)assert(pos.y>edge.y);
    else assert.equal(Math.abs(a),0);
   }
   if(type.endsWith('Spoiler'))assert(angle(s,{flap:.6,aileron:0,liftDump:1})<0);
  }
 }
 console.log(path,'OK');
}
