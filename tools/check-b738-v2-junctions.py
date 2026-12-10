from pathlib import Path
import json,bisect,statistics
r=Path(__file__).resolve().parent.parent
code=(r/'tools/measure-b738-v2-details.py').read_text(encoding='utf-8-sig');exec(code[:code.index('mainwing=')])
s=(r/'js/b738-v2-detail-measurements.js').read_text();details=json.loads(s[s.index('=')+1:].strip().rstrip(';'));main=meshtris(10,[0,1]);before=[];after=[]
for track in details['tracks']:
 patch=track['frontPatch']
 if patch is None:continue
 xs,zs=patch['xs'],patch['zs'];cz=(zs[0]+zs[-1])/2
 for k in range(11):
  # Half-grid positions are excluded from the baked sampling grid.
  x=track['sourceBounds'][1][0]+.0113+k*.0107;seg=section(main,x)
  for z in [cz-.0047,cz+.0017,cz+.0071]:
   vals=[]
   for A,B in seg:
    if min(A[1],B[1])<=z<=max(A[1],B[1]) and abs(B[1]-A[1])>1e-10:vals.append(A[0]+(z-A[1])/(B[1]-A[1])*(B[0]-A[0]))
   if len(vals)<2:continue
   ref=min(vals);i=max(1,min(len(xs)-1,bisect.bisect_left(xs,x)));j=max(1,min(len(zs)-1,bisect.bisect_left(zs,z)));tx=(x-xs[i-1])/(xs[i]-xs[i-1]);tz=(z-zs[j-1])/(zs[j]-zs[j-1]);g=patch['lower'];fit=(g[i-1][j-1]*(1-tz)+g[i-1][j]*tz)*(1-tx)+(g[i][j-1]*(1-tz)+g[i][j]*tz)*tx
   before.append(abs(wingbottom(x,z)-ref));after.append(abs(fit-ref))
result=dict(samples=len(after),meanBefore=statistics.mean(before),meanAfter=statistics.mean(after),maxAfter=max(after));print(json.dumps(result,indent=2));assert len(after)>100;assert result['meanAfter']<result['meanBefore']*.4
(r/'tools/generated/b738-v2-junction-errors.json').write_text(json.dumps(result,indent=2)+'\n')
