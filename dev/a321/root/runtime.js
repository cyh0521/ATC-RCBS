// Compact measured root sections. Only fixed wing skin changes; hinge chord is exact.
const A321V2RootControls=__ROOT_CONTROLS__;
function a321V2RootPoint(ws,q,cy,side,base){
 const z=ws.z;if(z<=.34||z>=.8||q>=.75)return base;
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},weight=smooth((z-.34)/.06)*(1-smooth((z-.5)/.3))*(1-smooth((q-.55)/.20));if(!weight)return base;
 const rows=A321V2RootControls.rows;let k=rows.findIndex(r=>r.z>=z);if(k<=0)return base;const a=rows[k-1],b=rows[k],t=(z-a.z)/(b.z-a.z),le=a.le*(1-t)+b.le*t,te=a.te*(1-t)+b.te*t;
 const value=(r,key)=>{const j=Math.min(31,Math.floor(q*32)),u=q*32-j,p=r.profiles[j],n=r.profiles[j+1];return p[key]===null||n[key]===null?null:p[key]*(1-u)+n[key]*u;},key=cy>=.08*Math.sin(Math.PI*q)?'high':'low',ya=value(a,key),yb=value(b,key);if(ya===null||yb===null)return base;
 // Both sides of the leading edge meet on the same measured centre point.
 const center=r=>(r.profiles[0].low+r.profiles[0].high)/2,leadBlend=1-smooth(q/.05),y=(ya*(1-t)+yb*t)*(1-leadBlend)+(center(a)*(1-t)+center(b)*t)*leadBlend;
 return [base[0]+(le+(te-le)*q-base[0])*weight,base[1]+(y-base[1])*weight,side*z];
}
