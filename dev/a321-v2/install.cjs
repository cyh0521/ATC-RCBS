// Apply the same narrow variant hook to source and the two existing runtime copies.
const a=require('./audit-lib.cjs');
for(const file of ['js/airport-geometry.js','js/airport-geometry-runtime.js','fleet-viewer/assets/geometry-core.js']){
 let s=a.fs.readFileSync(a.path.join(a.root,file),'utf8');if(s.includes("model:'A321-200 v2'")){console.log(file,'already integrated');continue;}
 const replace=(old,next)=>{if(!s.includes(old))throw Error('Missing integration anchor in '+file+': '+old);s=s.replace(old,next);};
 replace('const fleetGeometryVariants=[];',"const fleetGeometryVariants=[{...fleetCatalog[1],id:'B7205V2',model:'A321-200 v2'}];");
 replace('function a321(f){','function a321(f, refinement=null){');
 replace('  const nSec=[[0,.86]',"  if(refinement?.engine){refinement.engine(f,side,{nz,ny,nr,nFront,nLen});}else{\n  const nSec=[[0,.86]");
 replace('  // Aerodynamic engine pylon.','  }\n  // Aerodynamic engine pylon.');
 replace(" if(f.model==='A321-200')return a321(f);"," if(f.model==='A321-200 v2')return a321V2(f);\n if(f.model==='A321-200')return a321(f);");
 a.fs.writeFileSync(a.path.join(a.root,file),s);console.log('Integrated',file);
}
for(const file of ['scene.html','index.html','fleet-viewer/index.html']){
 let s=a.fs.readFileSync(a.path.join(a.root,file),'utf8');if(s.includes('a321-v2.js'))continue;
 const viewer=file.startsWith('fleet-viewer/'),anchor=viewer?'<script src="assets/geometry-core.js':'<script defer src="js/airport-geometry-runtime.js';
 if(!s.includes(anchor)){if(file==='index.html')continue;throw Error('Missing HTML anchor '+file);}
 s=s.replace(anchor,(viewer?'<script src="../js/aircraft/a321-v2.js?v=20261212-a321-v2-1"></script>':'<script defer src="js/aircraft/a321-v2.js?v=20261212-a321-v2-1"></script>')+anchor);
 s=s.replace(/(geometry-core\.js|airport-geometry-runtime\.js)\?v=[^" ]+/g,'$1?v=20261212-a321-v2-1');a.fs.writeFileSync(a.path.join(a.root,file),s);console.log('Wired',file);
}
