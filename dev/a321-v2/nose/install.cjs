const a=require('../audit-lib.cjs');
for(const file of ['js/airport-geometry.js','js/airport-geometry-runtime.js','fleet-viewer/assets/geometry-core.js']){
 let all=a.fs.readFileSync(a.path.join(a.root,file),'utf8'),start=all.indexOf('function a321(f, refinement=null){'),end=all.indexOf('function md82(f)',start),s=all.slice(start,end);if(start<0||end<0)throw Error('Missing A321 block');
 if(s.includes('refinement?.noseShell')){if(!s.includes('refinement?.noseNormal')){s=s.replace("texKey:f.livery+'|a321',smooth:true,","texKey:f.livery+'|a321',smooth:true,...(refinement?.noseNormal&&v*L>2.12?{normalHints:[[u,a],[v,a],[v,b],[u,b]].map(([uu,aa])=>refinement.noseNormal(uu,aa,shell)),normalHintsOriented:true}:{}),");all=all.slice(0,start)+s+all.slice(end);a.fs.writeFileSync(a.path.join(a.root,file),all);}console.log(file,'nose hooks installed');continue;}
 const replace=(from,to)=>{if(!s.includes(from))throw Error('Missing nose anchor '+from);s=s.replace(from,to);};
 replace('  return [u*L,cy+(ry*sh+offset)*ca,(W*sw+offset)*sa];','  const base=[u*L,cy+(ry*sh+offset)*ca,(W*sw+offset)*sa];\n  return refinement?.noseShell?refinement.noseShell(u,a,offset,base):base;');
 replace(' const facets=64,step=2*Math.PI/facets;',' const facets=64,step=2*Math.PI/facets;\n const skinStations=refinement?.noseStations?[...stations,...refinement.noseStations.filter(u=>!stations.some(s=>Math.abs(s[0]-u)<1e-10)).map(u=>[u])].sort((a,b)=>a[0]-b[0]):stations;');
 replace(' for(let i=1;i<stations.length;i++)for(let j=0;j<facets;j++){',' for(let i=1;i<skinStations.length;i++)for(let j=0;j<facets;j++){');
 replace('u=stations[i-1][0],v=stations[i][0];','u=skinStations[i-1][0],v=skinStations[i][0];');
 replace('   texKey:f.livery+\'|a321\',smooth:true,','   texKey:f.livery+\'|a321\',smooth:true,...(refinement?.noseShell&&v*L>2.12?{airframePart:\'a321V2NoseSkin\'}:{}),');
 replace(" closeNoseCap(shell,.500,'#f4f5f0',f,f.livery+'|a321',.489);"," if(refinement?.noseCap)refinement.noseCap(shell,f);else closeNoseCap(shell,.500,'#f4f5f0',f,f.livery+'|a321',.489);");
 replace("  cockpitPane([[.006,.737]","  if(refinement?.cockpit){refinement.cockpit(f,side,shell);}else{\n  cockpitPane([[.006,.737]");
 replace('  // Swept wing with trailing-edge kink & airfoil cross-section.','  }\n  // Swept wing with trailing-edge kink & airfoil cross-section.');
 s=s.replace("texKey:f.livery+'|a321',smooth:true,","texKey:f.livery+'|a321',smooth:true,...(refinement?.noseNormal&&v*L>2.12?{normalHints:[[u,a],[v,a],[v,b],[u,b]].map(([uu,aa])=>refinement.noseNormal(uu,aa,shell)),normalHintsOriented:true}:{}),");
 all=all.slice(0,start)+s+all.slice(end);a.fs.writeFileSync(a.path.join(a.root,file),all);console.log('Installed nose hooks',file);
}
for(const file of ['scene.html','fleet-viewer/index.html']){let s=a.fs.readFileSync(a.path.join(a.root,file),'utf8');s=s.replace(/20261212-a321-v2(?:-nose)?-\d+/g,'20261212-a321-v2-nose-3');a.fs.writeFileSync(a.path.join(a.root,file),s);}
