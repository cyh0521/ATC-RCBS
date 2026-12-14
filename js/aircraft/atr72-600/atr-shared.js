// Material-only ATR variants. Numeric geometry is immutable and shared; animation wrappers are private.
const AtrShared=(()=>{
 const fields=['color','texKey','material','airframePart','gearPart','interior'];
 const signature=p=>JSON.stringify(fields.map(k=>p[k]??null));
 function variant(template,requested,palette){
  const memo=new WeakMap();
  function copy(value){
   if(!value||typeof value!=='object')return value;
   if(memo.has(value))return memo.get(value);
   if(value.vertices){
    const out={...value};memo.set(value,out);
    if(requested.livery==='uni'){
     const paint=palette[signature(value)];if(paint)Object.assign(out,paint);
     if(requested.model==='ATR 72-600'){
      const sponson=value.airframePart==='fairing'&&!value.interior&&value.gearPart!=='bay'&&value.vertices.every(v=>v[0]<.65);
      if(sponson){out.color='#009342';delete out.texKey;}
      else if(value.uvs||value.gearPart==='door'||value.airframePart==='atrV2nacelle'||value.airframePart==='fairing')paintUni(out);
      if(/^atrV2wing$/.test(value.airframePart||'')&&value.color==='#222b2d')out.color='#252e30';
     }
    }
    if(requested.livery==='mandarin'&&requested.model==='ATR 72-600'){
     const neutral=palette[signature(value)];if(neutral&&(!value.texKey||value.uvs))Object.assign(out,neutral);
     if(value.uvs||value.airframePart==='fairing'||value.gearPart==='door'){paintUni(out);if(out.texKey?.startsWith('uni|atr|'))out.texKey=out.texKey.replace('uni|atr|','mandarin|atr|');}
     if(value.airframePart==='fairing'&&!value.interior&&value.gearPart!=='bay'&&value.vertices.every(v=>v[0]<.65)){out.color='#d5d7d6';delete out.texKey;}
     if(/^atrV2wing$/.test(value.airframePart||'')&&value.color==='#222b2d')out.color='#252e30';
    }
    return out;
   }
   // Coordinate, UV and hinge vectors are read-only renderer inputs.
   if(Array.isArray(value)&&value.every(v=>typeof v==='number'))return value;
   const out=Array.isArray(value)?[]:{};memo.set(value,out);for(const key of Object.keys(value))out[key]=copy(value[key]);return out;
  }
  return Object.assign(copy(template),requested);
 }
 // A physical-height projection keeps the ribbons aligned across the joined
 // fuselage, sponsons and moving bay doors. Geometry and normals stay shared.
 function paintUni(p){
  if(p.interior||p.gearPart==='bay')return;
  if(p.airframePart==='atrV2nacelle'){
   const port=p.vertices.reduce((s,v)=>s+v[2],0)<0;p.color='#ffffff';p.texKey='uni|atr|engine-'+(port?'port':'starboard');
   p.uvs=p.vertices.map(([x,y])=>[port?(.565-x)/.451:(x-.114)/.451,(y-.343)/.202]);return;
  }
  if(!p.texKey&&!['fairing'].includes(p.airframePart)&&p.gearPart!=='door')return;
  p.texKey='uni|atr|skin';p.color='#ffffff';
  const port=p.vertices.reduce((s,v)=>s+v[2],0)<0;
  // The complete fuselage and fin share one atlas: no material/chart boundary
  // can splice the orange ribbon, including triangles across the old aft cut.
  p.uvs=p.vertices.map(([x,y])=>{const u=(1.90-x)/3.84;return [port?u:1-u,(port?.5:0)+(y-.10)*.5];});
 }
 return {variant,signature};
})();
