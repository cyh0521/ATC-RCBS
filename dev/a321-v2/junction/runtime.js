// Measured wing/body envelope; only fixed inner wing vertices use these controls.
const A321V2JunctionControls=__JUNCTION_CONTROLS__;
function a321V2JunctionPoint(ws,q,cy,side,base){
 const p=a321V2RootPoint(ws,q,cy,side,base),c=A321V2JunctionControls,z=ws.z,x=p[0];if(q>=.75||z<=.24||z>=.5||x<=.02||x>=.75)return p;
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},weight=smooth((x-.02)/.10)*(1-smooth((x-.60)/.15))*smooth((z-.24)/.04)*(1-smooth((z-.34)/.16))*(1-smooth((q-.55)/.20));if(!weight)return p;
 const iz=c.zs.findIndex(v=>v>=z),ix=c.xs.findIndex(v=>v>=x);if(iz<=0||ix<=0)return p;const u=(x-c.xs[ix-1])/(c.xs[ix]-c.xs[ix-1]),v=(z-c.zs[iz-1])/(c.zs[iz]-c.zs[iz-1]),key=cy>=.08*Math.sin(Math.PI*q)?1:0,values=[c.profiles[iz-1][ix-1][key],c.profiles[iz-1][ix][key],c.profiles[iz][ix-1][key],c.profiles[iz][ix][key]];if(values.some(y=>y===null))return p;
 const y=(values[0]*(1-u)+values[1]*u)*(1-v)+(values[2]*(1-u)+values[3]*u)*v;return [p[0],p[1]+(y-p[1])*weight,p[2]];
}
function finishA321V2Junction(f){
 const ray=landingGearVerticalRay(f.cleanMesh.filter(p=>p.airframePart==='a321V2BodySkin'));
 const root=p=>p.airframePart==='fixed'&&p.vertices.every(v=>Math.abs(v[2])>=.199&&Math.abs(v[2])<=.501&&v[1]>.24&&v[1]<.90);
 function finish(p){if(!root(p))return p;const vertices=p.vertices.map(v=>{if(Math.abs(v[2])>.290000001||Math.abs(v[2])<.239999999||v[0]<=.02||v[0]>=.75)return v;const hit=ray(v[0],v[2]);if(!hit||hit[1]-hit[0]<.012)return v;return [v[0],Math.max(hit[0]+.003,Math.min(hit[1]-.003,v[1])),v[2]];});return {...p,vertices};}
 const area=p=>{let sum=0;const a=p.vertices[0];for(let i=1;i<p.vertices.length-1;i++){const u=p.vertices[i].map((x,k)=>x-a[k]),v=p.vertices[i+1].map((x,k)=>x-a[k]);sum+=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])*.5;}return sum;};
 const apply=ps=>ps.map(finish).filter(p=>!root(p)||area(p)>=1e-14);f.cleanMesh=apply(f.cleanMesh);f.stowedExterior=apply(f.stowedExterior);
}
