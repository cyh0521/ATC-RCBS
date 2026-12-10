from pathlib import Path
import json,math
r=Path(__file__).resolve().parent.parent
code=(r/'tools/measure-b738-v2.py').read_text(encoding='utf-8');exec(code[:code.index('old=[[')].replace('r=Path(__file__).resolve().parent.parent;',''))
def meshtris(mi,components):
 pp=acc(d['meshes'][mi]['primitives'][0]['attributes']['POSITION']);points=[((x+.525)*scale,(y+1.622)*scale,(z-.0145)*scale) for z,x,y in pp];out=[]
 for p in parts:
  if p['mesh']==mi and p['component'] in components:
   ids=p['indices'];out.extend([[points[j] for j in ids[i:i+3]] for i in range(0,len(ids),3)])
 return out
# Slice the original triangles in span or height, then resample upper/lower surface by chord fraction.
def contours(ts,axis,q):
 out=[];other=[i for i in range(3) if i!=axis]
 for tri in ts:
  hits=[]
  for A,B in zip(tri,tri[1:]+tri[:1]):
   if min(A[axis],B[axis])<=q<max(A[axis],B[axis]):
    t=(q-A[axis])/(B[axis]-A[axis]);hits.append(tuple(A[k]+t*(B[k]-A[k]) for k in other))
  if len(hits)==2:out.append(hits)
 return out
fractions=[(1-math.cos(j*math.pi/32))/2 for j in range(33)]
wingGuide=[(.18,.766,-.201,.417,.135),(.30,.687,-.200,.429,.123),(.50,.549,-.200,.448,.093),(1,.254,-.278,.495,.049),(1.4,.040,-.385,.535,.042),(1.8,-.174,-.512,.575,.033),(2.2,-.388,-.646,.614,.024),(2.4,-.497,-.715,.633,.020),(2.44,-.520,-.730,.637,.018)]
def clipwing(q,A,B):
 i=next((i for i,v in enumerate(wingGuide) if v[0]>=q),len(wingGuide)-1);i=max(1,i);P,Q=wingGuide[i-1:i+1];t=(q-P[0])/(Q[0]-P[0]);le,te,cy,th=[P[j]*(1-t)+Q[j]*t for j in range(1,5)];bounds=[(te-.015,le+.015),(cy-max(.018,th*.75),cy+max(.018,th*.75))];low,high=0,1
 for k,(mn,mx) in enumerate(bounds):
  delta=B[k]-A[k]
  if abs(delta)<1e-12:
   if not mn<=A[k]<=mx:return None
  else:
   a,b=(mn-A[k])/delta,(mx-A[k])/delta;low=max(low,min(a,b));high=min(high,max(a,b))
 if low>high:return None
 return (tuple(A[k]+(B[k]-A[k])*low for k in range(2)),tuple(A[k]+(B[k]-A[k])*high for k in range(2)))

def profile(ts,axis,lo,hi,N,filterfn=None,clipfn=None):
 rows=[]
 for i in range(N):
  q=lo+(hi-lo)*i/(N-1);seg=contours(ts,axis,q)
  if clipfn:seg=[v for A,B in seg if (v:=clipfn(q,A,B)) is not None]
  if filterfn:seg=[(A,B) for A,B in seg if filterfn(q,A) and filterfn(q,B)]
  pts=[p for s in seg for p in s]
  if not pts:continue
  te=min(p[0] for p in pts);le=max(p[0] for p in pts)
  if le-te<.0001:continue
  lower=[];upper=[]
  for f in fractions:
   x=le+(te-le)*max(.00001,min(.99999,f));vals=[]
   for A,B in seg:
    if min(A[0],B[0])<=x<=max(A[0],B[0]) and abs(B[0]-A[0])>1e-10:
     t=(x-A[0])/(B[0]-A[0]);vals.append(A[1]+t*(B[1]-A[1]))
   if not vals:vals=[min(pts,key=lambda p:abs(p[0]-x))[1]]
   lower.append(min(vals));upper.append(max(vals))
  rows.append(dict(q=q,le=le,te=te,lower=lower,upper=upper))
 return rows
wing=meshtris(10,[0,1,2,3,4,16,23,24,25,26])+meshtris(9,[i for i in range(14,38) if i not in [16,21,28,33]])
horizontal=meshtris(10,[28,29])+meshtris(9,[38,39,40,41])
winglet=meshtris(8,[50,51])
fin=meshtris(8,[0]);rudder=meshtris(8,[47])
data=dict(fractions=fractions,
 wing=profile(wing,2,.26,2.439,85,clipfn=clipwing),
 horizontal=profile(horizontal,2,.054,1.023,97),
 winglet=profile(winglet,1,.637,.974,49,lambda q,p:p[1]>2.4),
 fixedFin=profile(fin,1,.70,1.804,205,lambda q,p:p[0]<-1 and abs(p[1])<.25),
 fin=profile(fin+rudder,1,.765,1.804,65,lambda q,p:p[0]<-1 and abs(p[1])<.25),
 rudder=profile(rudder,1,.783,1.773,49))
# Extend the hidden root from valid span stations, rather than reproducing the open attachment boundary.
for key,minq,root in [('wing',.28,.18)]:
 rows=data[key];rows[:]=[v for v in rows if v['q']>=minq];A,B=rows[:2];t=(root-A['q'])/(B['q']-A['q']);R=dict(q=root,le=A['le']+(B['le']-A['le'])*t,te=A['te']+(B['te']-A['te'])*t,upper=[a+(b-a)*t for a,b in zip(A['upper'],B['upper'])],lower=[a+(b-a)*t for a,b in zip(A['lower'],B['lower'])]);rows.insert(0,R)
# Stabilize the dorsal/body junction and small source panel seams only.
for key in ['wing','horizontal','fin','rudder','winglet']:
 rows=data[key]
 for iteration in range(2):
  prior=[dict(v,upper=v['upper'][:],lower=v['lower'][:]) for v in rows]
  for i in range(1,len(rows)-1):
   for field in ['le','te']:
    if key=='fin' and rows[i]['q']<.9:rows[i][field]=(prior[i-1][field]+2*prior[i][field]+prior[i+1][field])/4
   for field in ['upper','lower']:
    for j in range(33):rows[i][field][j]=(prior[i-1][field][j]+2*prior[i][field][j]+prior[i+1][field][j])/4
for i,row in enumerate(data['fin']):
 if i:row['le']=min(row['le'],data['fin'][i-1]['le'])
 for j in range(33):row['upper'][j]=min(.05,row['upper'][j]);row['lower'][j]=max(-.05,row['lower'][j])
# Remove material-panel seams from the continuous aerodynamic surface, without moving outline vertices.
for key in ['wing','horizontal','fixedFin']:
 rows=data[key]
 for iteration in range(4):
  old=[dict(v,upper=v['upper'][:],lower=v['lower'][:]) for v in rows]
  for i in range(len(rows)):
   for field in ['upper','lower']:
    for j in range(1,32):
     if key=='fixedFin' and rows[i]['q']<.92:continue
     rows[i][field][j]=sum(old[max(0,min(len(rows)-1,i+di))][field][j+dj]*wx*wc for di,wx in [(-1,1),(0,2),(1,1)] for dj,wc in [(-1,1),(0,2),(1,1)])/16
# Stabilize small chord-end changes at the original material/component seams.
for key in ['wing']:
 rows=data[key]
 for iteration in range(3):
  old=[dict(v) for v in rows]
  for i in range(1,len(rows)-1):
   for field in ['le','te']:rows[i][field]=(old[i-1][field]+2*old[i][field]+old[i+1][field])/4
# Bound material-boundary scallops by the independently established reference chord landmarks.
for row in data['wing']:
 q=row['q'];i=next((i for i,v in enumerate(wingGuide) if v[0]>=q),len(wingGuide)-1);i=max(1,i);A,B=wingGuide[i-1:i+1];t=(q-A[0])/(B[0]-A[0]);te=A[2]*(1-t)+B[2]*t
 row['te']=max(te-.004,min(te+.004,row['te']))
p=r/'js/b738-v2-wing-measurements.js';p.write_text('// Offline resampled GLB wing and tail cross-sections, not original triangle meshes.\nconst B738_V2_WINGS='+json.dumps(data,separators=(',',':'))+';\n',encoding='utf-8')
print({k:len(v) for k,v in data.items()});print('bounds',[(k,[(round(v[0]['q'],4),round(v[0]['le'],4),round(v[0]['te'],4)),(round(v[-1]['q'],4),round(v[-1]['le'],4),round(v[-1]['te'],4))]) for k,v in data.items() if k!='fractions'])


