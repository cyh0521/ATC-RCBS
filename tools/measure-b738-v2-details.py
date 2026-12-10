from pathlib import Path
import json,math,bisect
r=Path(__file__).resolve().parent.parent
code=(r/'tools/measure-b738-v2-refinement.py').read_text(encoding='utf-8');exec(code[:code.index('p=r/\'js/b738-v2-measurements.js\'')])
s=(r/'js/b738-v2-measurements.js').read_text();base=json.loads(s[s.index('=')+1:].strip().rstrip(';'));body=meshtris(8,[0])
def hull(pts):
 pts=sorted(set(pts));cross=lambda o,a,b:(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);lo=[];hi=[]
 for p in pts:
  while len(lo)>1 and cross(lo[-2],lo[-1],p)<=0:lo.pop()
  lo.append(p)
 for p in reversed(pts):
  while len(hi)>1 and cross(hi[-2],hi[-1],p)<=0:hi.pop()
  hi.append(p)
 return lo[:-1]+hi[:-1]
# Forward portions of middle/outer canoes belong to the connected main-wing mesh.
ws=(r/'js/b738-v2-wing-measurements.js').read_text();wd=json.loads(ws[ws.index('=')+1:].strip().rstrip(';'))
def wingbottom(x,z):
 pp=wd['wing'];i=max(1,min(len(pp)-1,bisect.bisect_left([p['q'] for p in pp],abs(z))));A,B=pp[i-1:i+1];t=(abs(z)-A['q'])/(B['q']-A['q']);le=A['le']*(1-t)+B['le']*t;te=A['te']*(1-t)+B['te']*t;c=max(0,min(1,(x-le)/(te-le)));ff=wd['fractions'];j=max(1,min(len(ff)-1,bisect.bisect_left(ff,c)));v=(c-ff[j-1])/(ff[j]-ff[j-1]);return (A['lower'][j-1]*(1-v)+A['lower'][j]*v)*(1-t)+(B['lower'][j-1]*(1-v)+B['lower'][j]*v)*t
mainwing=meshtris(10,[0,1]);tracks=[]
for side in [-1,1]:
 for name,mi,ids in [('inner',10,[15,17] if side<0 else [22,27]),('middle',9,[16] if side<0 else [28]),('outer',9,[21] if side<0 else [33])]:
  ts=meshtris(mi,ids);vv=[p for t in ts for p in t];lo=[min(p[k] for p in vv) for k in range(3)];hi=[max(p[k] for p in vv) for k in range(3)];sourceBounds=[lo[:],hi[:]];rows=[];extend=name!='inner';cz=(lo[2]+hi[2])/2
  for i in range(1,48):
   x=lo[0]+(hi[0]-lo[0])*i/48;ring=hull([v for pair in section(ts,x) for v in pair])
   if len(ring)<3:continue
   cy=sum(v[0] for v in ring)/len(ring);zc=sum(v[1] for v in ring)/len(ring);segments=list(zip(ring,ring[1:]+ring[:1]));rr=[radial(segments,cy,zc,j*math.pi/16) for j in range(32)]
   if all(v is not None and v>=0 for v in rr):rows.append([x,cy,zc,*rr])
  patch=None
  if extend:
   xs=[hi[0]-.04+i*.29/64 for i in range(65)];zs=[cz-.065+i*.13/40 for i in range(41)];grid=[]
   for x in xs:
    seg=section(mainwing,x)+section(ts,x);line=[]
    for z in zs:
     vals=[]
     for A,B in seg:
      if min(A[1],B[1])<=z<=max(A[1],B[1]) and abs(B[1]-A[1])>1e-10:
       y=A[0]+(z-A[1])/(B[1]-A[1])*(B[0]-A[0])
       if .3<y<.65:vals.append(y)
     skinY=wingbottom(x,z);sample=min(vals) if vals else skinY+.0015;fade=min(1,(z-zs[0])/.012,(zs[-1]-z)/.012,(xs[-1]-x)/.025);line.append(skinY+.0015+min(0,sample-skinY-.0015)*max(0,fade))
    grid.append(line)
   # Smooth sampling discontinuities at source panel boundaries while retaining the measured bulge.
   offsets=[[grid[i][j]-wingbottom(x,z) for j,z in enumerate(zs)] for i,x in enumerate(xs)]
   for _ in range(3):
    old=[v[:] for v in offsets]
    for i in range(1,len(xs)-1):
     for j in range(1,len(zs)-1):offsets[i][j]=sum(old[i+di][j+dj]*wi*wj for di,wi in [(-1,1),(0,2),(1,1)] for dj,wj in [(-1,1),(0,2),(1,1)])/16
   grid=[[wingbottom(x,z)+offsets[i][j] for j,z in enumerate(zs)] for i,x in enumerate(xs)]
   patch=dict(xs=xs,zs=zs,lower=grid)
  tracks.append(dict(name=name,side=side,bounds=[lo,hi],sourceBounds=sourceBounds,rows=rows,frontPatch=patch))
baseRows=base['bodyRows'];us=[v[0] for v in baseRows]
def baseat(u):
 i=max(1,min(len(baseRows)-1,bisect.bisect_left(us,u)));A,B=baseRows[i-1:i+1];t=(u-A[0])/(B[0]-A[0]);return [u,*[a*(1-t)+b*t for a,b in zip(A[1:],B[1:])]]
rows=[];valid=0;missing=0
for i in range(111):
 u=-.25+i*.50/110;ref=baseat(u);cy=ref[1];seg=section(body,u*5.48);radii=[]
 for j in range(96):
  a=j*math.pi/48
  if math.cos(a)>=-.02:radii.append(ref[2+j]);continue
  hit=radial(seg,cy+.5*math.cos(a),.5*math.sin(a),a+math.pi);rad=.5-hit if hit is not None else None
  if rad is not None and .12<rad<.4:radii.append(rad);valid+=1
  else:radii.append(None);missing+=1
 rows.append([u,cy,*radii])
for j in range(96):
 good=[i for i,row in enumerate(rows) if row[2+j] is not None]
 for i,row in enumerate(rows):
  if row[2+j] is not None:continue
  left=max((k for k in good if k<i),default=None);right=min((k for k in good if k>i),default=None)
  if left is not None and right is not None:
   t=(i-left)/(right-left);row[2+j]=rows[left][2+j]*(1-t)+rows[right][2+j]*t
  else:row[2+j]=baseat(row[0])[2+j]
for _ in range(2):
 old=[v[:] for v in rows]
 for i in range(1,len(rows)-1):
  for j in range(96):
   if math.cos(j*math.pi/48)<-.02:rows[i][2+j]=sum(old[max(0,min(len(rows)-1,i+di))][2+(j+dj)%96]*wx*wa for di,wx in [(-1,1),(0,2),(1,1)] for dj,wa in [(-1,1),(0,2),(1,1)])/16
result=dict(tracks=tracks,bellyRows=rows,validBellySamples=valid,filledBellySamples=missing)
(r/'js/b738-v2-detail-measurements.js').write_text('// Offline reference profiles for flap-track fairings and lower fuselage.\nconst B738_V2_DETAILS='+json.dumps(result,separators=(',',':'))+';\n',encoding='utf-8')
print(dict(tracks=[(p['side'],p['name'],len(p['rows']),[round(v,4) for v in p['bounds'][0]],[round(v,4) for v in p['bounds'][1]]) for p in tracks],bellyStations=len(rows),valid=valid,filled=missing))



