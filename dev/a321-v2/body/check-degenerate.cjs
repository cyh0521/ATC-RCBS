const a=require('./body-lib.cjs');for(const[name,f]of[['before',a.gz('baseline.json.gz').before],['after',a.gz('after.json.gz')]]){const ts=a.tris(a.polys(f)).filter(t=>new a.THREE.Triangle(...t.v.map(p=>new a.THREE.Vector3(...p))).getArea()<1e-14);console.log(name,ts.length,JSON.stringify(Object.fromEntries(Object.entries(Object.groupBy(ts,t=>t.part)).map(([k,v])=>[k,v.length]))));}

console.log(a.tris(a.polys(a.gz('after.json.gz'))).filter(t=>t.part==='a321V2BodySkin'&&new a.THREE.Triangle(...t.v.map(p=>new a.THREE.Vector3(...p))).getArea()<1e-14).slice(0,2));
