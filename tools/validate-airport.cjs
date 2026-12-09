const projectRoot=require('node:path').resolve(__dirname,'..');
// Run with node validate-airport.cjs after exporting the scene.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const context=vm.createContext({atob});
for(const f of ['airport-landscape.js','airport-region.js','airport-site.js','airport-geometry.js','airport-details.js'])vm.runInContext(fs.readFileSync(path.join(projectRoot,'js',f),'utf8'),context,{filename:f});
const {siteGroups,flights,state}=vm.runInContext('({siteGroups,flights,state})',context);
let triangles=0;
for(const {name,mesh} of [...siteGroups,...flights])for(const f of mesh){
 assert.match(f.color,/^#[0-9a-f]{6}$/i,name);
 assert.ok(f.vertices.length>=3,name);
 for(const v of f.vertices)assert.ok(v.length===3&&v.every(Number.isFinite),name);
 triangles+=f.vertices.length-2;
}
for(let i=0;i<3;i++)for(let t=0;t<=10;t+=.1){const s=state(i,t);assert.ok([s.x,s.y,s.z].every(Number.isFinite));}
const b=fs.readFileSync(path.join(projectRoot,'coastal-airport.glb'));
assert.equal(b.toString('utf8',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);
const doc=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
for(const a of doc.accessors){assert.ok(a.count>0);if(a.min)assert.ok([...a.min,...a.max].every(Number.isFinite));}
for(const view of doc.bufferViews)assert.ok(view.byteOffset+view.byteLength<=doc.buffers[0].byteLength);
assert.ok(!doc.images?.length&&!doc.textures?.length,'GLB must contain no image textures');
for(const m of doc.meshes)for(const p of m.primitives)assert.ok(!('TEXCOORD_0' in p.attributes),'No photographic UVs');
assert.ok(!fs.readFileSync(path.join(projectRoot,'index.html'),'utf8').includes('site-texture.js'));
assert.ok(!fs.readFileSync(path.join(projectRoot,'js','airport-lighting.js'),'utf8').includes('siteMap'));
assert.equal(doc.animations[0].channels.length,6);
assert.ok(siteGroups.some(g=>g.name.includes('Jet bridge glazing')));
console.log(JSON.stringify({groups:siteGroups.length,triangles,glbBytes:b.length,animationChannels:6,validation:'passed'},null,2));


