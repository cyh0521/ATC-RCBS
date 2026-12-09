const projectRoot=require('node:path').resolve(__dirname,'..');
// Offline connected-component measurements. Does not export GLB vertices to game.
const b=require('./measure-b738.cjs'),a=require('./measure-a321.cjs'),atr=require('./measure-atr72.cjs'),md=require('./measure-md82.cjs');
const triangles=p=>p.flatMap(p=>Array.from({length:p.idx.length/3},(_,i)=>p.idx.slice(i*3,i*3+3).map(j=>p.pts[j])));
const sources={b738:triangles(b.meshes.flat()),a321:triangles(a.meshes.flat()),atr72:triangles(atr.parts),md82:triangles(md.parts)};
function components(model,fn,includePoints=false){const nodes=[],ids=new Map(),parents=[];function id(v){const k=v.map(n=>n.toFixed(6)).join(',');if(!ids.has(k)){ids.set(k,nodes.length);parents.push(nodes.length);nodes.push(v);}return ids.get(k);}function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
 for(const t of sources[model])if(t.every(fn)){const ii=t.map(id);parents[root(ii[1])]=root(ii[0]);parents[root(ii[2])]=root(ii[0]);}
 const groups=new Map();nodes.forEach((v,i)=>{const k=root(i);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(v);});
 return [...groups.values()].map(v=>({count:v.length,...(includePoints?{points:v}:{}),bounds:[0,1,2].map(k=>[Math.min(...v.map(p=>p[k])),Math.max(...v.map(p=>p[k]))])})).sort((a,b)=>b.count-a.count);
}
const regions={b738:{nose:p=>p[0]>1.95&&p[0]<2.4&&Math.abs(p[2])<.15&&p[1]<.4,main:p=>p[0]>-.2&&p[0]<.2&&p[2]>.3&&p[2]<.6&&p[1]<.48},a321:{nose:p=>p[0]>2.1&&p[0]<2.65&&Math.abs(p[2])<.15&&p[1]<.4,main:p=>p[0]>-.3&&p[0]<.2&&p[2]>.3&&p[2]<.85&&p[1]<.5},atr72:{nose:p=>p[0]>1.55&&p[0]<1.8&&Math.abs(p[2])<.08&&p[1]<.20,main:p=>p[0]>0&&p[0]<.25&&p[2]>.22&&p[2]<.36&&p[1]<.22},md82:{nose:p=>p[0]>2.7&&p[0]<2.9&&Math.abs(p[2])<.08&&p[1]<.22,main:p=>p[0]>-.28&&p[0]<-.05&&p[2]>.22&&p[2]<.45&&p[1]<.33}};
function wheels(model,kind){return components(model,regions[model][kind]).filter(c=>{const [x,y,z]=c.bounds,dx=x[1]-x[0],dy=y[1]-y[0];return c.count>=30&&dx>.04&&dx<.22&&dy/dx>.85&&dy/dx<1.15&&y[0]<.05&&(z[1]-z[0])<.10;});}
if(require.main===module)for(const model of Object.keys(sources))for(const kind of ['nose','main'])console.log(model,kind,JSON.stringify(wheels(model,kind)));
module.exports={components,wheels,regions};
