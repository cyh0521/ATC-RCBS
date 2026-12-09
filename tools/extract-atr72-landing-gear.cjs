const projectRoot=require('node:path').resolve(__dirname,'..');
// User requested exact deployed geometry, replacing previous procedural fits.
// Offline extraction only; no runtime GLB loader or network dependency.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {parts}=require('./measure-atr72.cjs');
const chosen=parts.filter(p=>/^(nose(Gear|Strut|Yaw|SpringTop|SpringBottom|Suspension|Wheel|DoorL1|DoorR1|DoorL2|DoorR2)|(?:left|right)(Gear|Strut|Suspension|Wheel|Door1|Door2))$/.test(p.name));
const data=chosen.map(p=>({name:p.name,material:p.material,points:p.pts,indices:p.idx}));
const source=path.join(projectRoot,'glb/ATR 72-600/source/ATR 72-600.glb');
const hash=crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex');
const begin='// BEGIN EXACT ATR LANDING GEAR DATA',end='// END EXACT ATR LANDING GEAR DATA';
const block=begin+'\n// Source SHA256: '+hash+'\nconst atr72ExactGearParts='+JSON.stringify(data)+';\n'+end;
const file=path.join(projectRoot,'js/airport-geometry.js');let s=fs.readFileSync(file,'utf8');if(s.includes(begin))s=s.slice(0,s.indexOf(begin))+block+s.slice(s.indexOf(end)+end.length);else s=block+'\n'+s;fs.writeFileSync(file,s);
console.log(JSON.stringify({sourceSHA256:hash,parts:chosen.map(p=>p.name),triangles:chosen.reduce((n,p)=>n+p.idx.length/3,0)}));
