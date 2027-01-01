// Measured fixed body/fairing controls; no GLB mesh in runtime.
const A321V2BodyControls=__BODY_CONTROLS__;
let a321V2LegacyFairingRows;
function a321V2BodySection(x){const rows=A321V2BodyControls.sections;let k=rows.findIndex(s=>s.x>=x);if(k===0)return rows[0];if(k<0)return rows.at(-1);const a=rows[k-1],b=rows[k],h=b.x-a.x,t=(x-a.x)/h;
 function slope(i,j){if(i===0)return (rows[1].coeff[j]-rows[0].coeff[j])/(rows[1].x-rows[0].x);if(i===rows.length-1)return (rows[i].coeff[j]-rows[i-1].coeff[j])/(rows[i].x-rows[i-1].x);const h0=rows[i].x-rows[i-1].x,h1=rows[i+1].x-rows[i].x,d0=(rows[i].coeff[j]-rows[i-1].coeff[j])/h0,d1=(rows[i+1].coeff[j]-rows[i].coeff[j])/h1;if(d0*d1<=0)return 0;const w0=2*h1+h0,w1=h1+2*h0;return (w0+w1)/(w0/d0+w1/d1);}
 return {coeff:a.coeff.map((v,j)=>(2*t*t*t-3*t*t+1)*v+(t*t*t-2*t*t+t)*h*slope(k-1,j)+(-2*t*t*t+3*t*t)*b.coeff[j]+(t*t*t-t*t)*h*slope(k,j))};}
function a321V2LegacyBelly(x,angle,base,offset){
 if(!a321V2LegacyFairingRows)a321V2LegacyFairingRows=refineFairingStations([[.165,.03,.279],[.110,.20,.249],[.030,.30,.240],[-.070,.30,.240],[-.135,.20,.254],[-.175,.04,.284]]);
 const rows=a321V2LegacyFairingRows;let k=rows.findIndex(r=>r[0]*6.18<=x);if(k<=0)return base;const a=rows[k-1],b=rows[k],t=(x-a[0]*6.18)/((b[0]-a[0])*6.18),w=a[1]*(1-t)+b[1]*t,yb=a[2]*(1-t)+b[2]*t,hy=.4-yb,dy=.575-.4,c=Math.cos(angle),s=Math.sin(angle),A=c*c/(hy*hy)+s*s/(w*w),B=2*dy*c/(hy*hy),C=dy*dy/(hy*hy)-1,D=B*B-4*A*C;
 if(D<0)return base;const r=(-B+Math.sqrt(D))/(2*A),p=[x,.575+(r+offset)*c,(r+offset)*s];return r>0&&p[1]<=.40000001&&Math.abs(p[2])<=w+1e-8?p:base;
}
function a321V2BodyShell(u,angle,offset,base){const c=A321V2BodyControls,x=u*6.18;if(x<=c.start||x>=c.end)return base;const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},s=a321V2BodySection(x),r=Math.max(.1,s.coeff.reduce((v,k,j)=>v+k*Math.cos(j*angle),0))+offset,w=smooth((x-c.start)/(c.fullStart-c.start))*(1-smooth((x-c.fullEnd)/(c.end-c.fullEnd))),target=[x,c.centerY+r*Math.cos(angle),r*Math.sin(angle)],p=target.map((v,j)=>base[j]*(1-w)+v*w),b=c.protectedBay,protect=smooth((x-b.x0+b.fade)/b.fade)*(1-smooth((x-b.x1)/b.fade))*(1-smooth((Math.cos(angle)-b.fullCos)/(b.zeroCos-b.fullCos)));
 if(!protect)return p;const old=a321V2LegacyBelly(x,angle,base,offset+(b.clearanceMargin||0));return p.map((v,j)=>v*(1-protect)+old[j]*protect);
}
function a321V2CombinedShell(u,a,offset,base){return u*6.18>=2.12?a321V2NoseShell(u,a,offset,base):a321V2BodyShell(u,a,offset,base);}
function buildA321V2Body(f,options){
 // Establish the existing procedural mechanical rig once at build time.
 const reference={...f};buildA321Airframe(reference,{...options,rootPoint:undefined,rootStations:undefined});
 const settings={...options,bodyRefinement:true,noseShell:a321V2CombinedShell,noseNormal:a321V2NoseNormal,noseStations:options.noseStations.concat(A321V2BodyControls.sections.map(s=>s.x/6.18),[-.32,-.20,.05,.17].map(x=>x/6.18)).filter((u,i,rows)=>rows.findIndex(v=>Math.abs(v-u)<1e-10)===i),fairing:()=>{}};
 buildA321Airframe(f,settings);
 let generated=f.gears;
 // Inner loft subdivision must not redefine existing wheel-bay closure patches.
 if(options.closureRootPoint){const closed={...f};buildA321Airframe(closed,{...settings,rootPoint:options.closureRootPoint,rootStations:undefined});generated=closed.gears;}
 f.gears=reference.gears.map((g,i)=>({...g,closedSkin:generated[i].closedSkin,stowedLegCover:generated[i].stowedLegCover}));
 // Fixed collars connect the new skin rim to the unchanged straight hinges.
 f.cleanMesh=f.cleanMesh.map(p=>{if(p.gearPart!=='baySeal')return p;const z=p.vertices[0][2],door=f.gears.flatMap(g=>g.doors).find(d=>Math.abs(d.pivot[2]-z)<1e-8&&p.vertices.every(v=>v[0]>=d.hingeEnds[0][0]-1e-8&&v[0]<=d.hingeEnds[1][0]+1e-8));if(!door)return p;const [a,b]=door.hingeEnds;return {...p,vertices:p.vertices.map((v,i)=>i<2?v:[v[0],a[1]+(b[1]-a[1])*(v[0]-a[0])/(b[0]-a[0]),v[2]])};});
 if(options.finish)options.finish(f);
 return f.cleanMesh.concat(f.rotors.flatMap(r=>r.mesh),f.surfaces.flatMap(s=>s.mesh),landingGearMesh(f,1));
}



