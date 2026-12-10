from pathlib import Path
import json,math,statistics
r=Path(__file__).resolve().parent.parent
code=(r/'tools/measure-b738-v2.py').read_text(encoding='utf-8');exec(code[:code.index('old=[[')].replace('r=Path(__file__).resolve().parent.parent;',''))
def meshtris(mi,components=None):
 pp=acc(d['meshes'][mi]['primitives'][0]['attributes']['POSITION']);points=[((x+.525)*scale,(y+1.622)*scale,(z-.0145)*scale) for z,x,y in pp];out=[]
 for p in parts:
  if p['mesh']==mi and (components is None or p['component'] in components):
   ids=p['indices'];out.extend([[points[j] for j in ids[i:i+3]] for i in range(0,len(ids),3)])
 return out
p=r/'js/b738-v2-measurements.js';s=p.read_text();data=json.loads(s[s.index('=')+1:].strip().rstrip(';'))
# Bottom silhouette measured adjacent to the source nose-wheel opening, excluding upper skin.
bottom=[]
for i in range(81):
 u=.30+i*.199/80;cy=next(row[1] for row in data['bodyRows'] if row[0]>=u);seg=section(meshtris(8,[0]),u*5.48);vals=[]
 for a in [math.pi-.24,math.pi-.16,math.pi-.08,math.pi,math.pi+.08,math.pi+.16,math.pi+.24]:
  rr=radial(seg,cy,0,a)
  if rr is not None and .01<rr<.34:
   candidate=cy-rr;ref=next(row for row in data['bodyRows'] if row[0]>=u);expected=ref[1]-ref[2+48]
   if abs(candidate-expected)<.035:vals.append(candidate)
 if len(vals)>=3:bottom.append([u,statistics.median(vals)])
# Reject closed upper-shell hits; the lower envelope must rise smoothly toward the radome tip.
for i in range(1,len(bottom)-1):
 if abs(bottom[i][1]-(bottom[i-1][1]+bottom[i+1][1])/2)>.025:bottom[i][1]=(bottom[i-1][1]+bottom[i+1][1])/2
# Exhaust components are separate from the outer nacelle in the source mesh.
cores=[]
for side,ids in [(-1,[12,13]),(1,[19,20])]:
 profiles=[]
 for ci in ids:
  ts=meshtris(10,[ci]);vv=[p for t in ts for p in t];lo=[min(p[k] for p in vv) for k in range(3)];hi=[max(p[k] for p in vv) for k in range(3)];cy=(lo[1]+hi[1])/2;cz=(lo[2]+hi[2])/2;rows=[]
  for i in range(1,40):
   x=lo[0]+(hi[0]-lo[0])*i/40;seg=section(ts,x);rr=[]
   for j in range(64):
    a=j*math.pi/32;hit=radial(seg,cy+.3*math.cos(a),cz+.3*math.sin(a),a+math.pi);rr.append(.3-hit if hit is not None else None)
   if all(v is not None for v in rr):rows.append([x,*rr])
  profiles.append(dict(cy=cy,cz=cz,rows=rows,bounds=[lo,hi]))
 cores.append(profiles)
# Cross-section hulls of the source inboard attachment, from cowl into wing underside.
source=meshtris(8,[36,38])+meshtris(10,[0,1,2,23])
def hull(points):
 pts=sorted(set((round(y,7),round(z,7)) for y,z in points));cross=lambda o,a,b:(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);lo=[];hi=[]
 for p in pts:
  while len(lo)>=2 and cross(lo[-2],lo[-1],p)<=0:lo.pop()
  lo.append(p)
 for p in reversed(pts):
  while len(hi)>=2 and cross(hi[-2],hi[-1],p)<=0:hi.pop()
  hi.append(p)
 return lo[:-1]+hi[:-1]
pylons=[]
for side in [-1,1]:
 rows=[]
 for i in range(31):
  x=.35+i*.45/30;segments=section(source,x);pts=[]
  for A,B in segments:
   for j in range(9):
    t=j/8;y=A[0]+t*(B[0]-A[0]);z=(A[1]+t*(B[1]-A[1]))*side
    if .39<=y<=.455 and .50<=z<=.66:pts.append((y,z))
  ring=hull(pts)
  if len(ring)<3:continue
  cy=sum(p[0] for p in ring)/len(ring);cz=sum(p[1] for p in ring)/len(ring)
  segs=list(zip(ring,ring[1:]+ring[:1]));radii=[radial(segs,cy,cz,j*math.pi/16) for j in range(32)]
  if all(v is not None for v in radii):rows.append([x,cy,cz,*radii])
 pylons.append(dict(side=side,rows=rows))
# Smooth the sampled attachment envelope to avoid triangulation ridges between source cuts.
for profile in pylons:
 rows=profile['rows']
 for iteration in range(4):
  prev=[v[:] for v in rows]
  for i,row in enumerate(rows):
   for j in range(1,35):
    if j<3:row[j]=sum(prev[max(0,min(len(rows)-1,i+di))][j]*w for di,w in [(-2,1),(-1,4),(0,6),(1,4),(2,1)])/16
    else:row[j]=sum(prev[max(0,min(len(rows)-1,i+di))][3+(j-3+dj)%32]*w*wa for di,w in [(-1,1),(0,2),(1,1)] for dj,wa in [(-1,1),(0,2),(1,1)])/16
for profiles in cores:
 for p in profiles:
  rows=p['rows'];prev=[v[:] for v in rows]
  for i,row in enumerate(rows):
   for j in range(1,65):row[j]=sum(prev[max(0,min(len(rows)-1,i+di))][j]*w for di,w in [(-1,1),(0,2),(1,1)])/4
data['noseBottom']=bottom;data['exhaustProfiles']=cores;data['pylonProfiles']=pylons
(r/'js/b738-v2-measurements.js').write_text('// Offline GLB measurements; no runtime GLB mesh.\nconst B738_V2_MEASUREMENTS='+json.dumps(data,separators=(',',':'))+';\n',encoding='utf-8')
print(json.dumps(dict(noseBottomStations=len(bottom),exhaustStations=[[len(v['rows']) for v in c] for c in cores],pylonStations=[len(p['rows']) for p in pylons])))

