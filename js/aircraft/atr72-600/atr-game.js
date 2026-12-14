// Shared full-detail ATR plus the original game LOD. Only runtime geometry is loaded.
const AtrGameRuntime=(()=>{
 let task,detail,lod;
 function ready(){if(!task){task=Promise.all([AtrArchiveCodec.decode(AtrArchive),AtrArchiveCodec.decode(AtrLodArchive)]).then(models=>{[detail,lod]=models;});}return task;}
 function identity(f){const out={};for(const key of ['id','model','livery','length','span','color','accent','gold'])if(Object.hasOwn(f,key))out[key]=f[key];return out;}
 function create(f){
  if(!detail||!lod)throw Error('ATR detail/LOD data is not ready');
  const requested=identity(f),full=AtrShared.variant(detail,requested,AtrPalette),far=AtrShared.variant(lod,{...requested,renderLod:true},AtrLodPalette);
  // Preserve the original game contract: LOD uses the detail landing gear rig.
  far.gears=full.gears;full.lod=far;Object.assign(f,full);return f.mesh;
 }
 return {ready,create};
})();
