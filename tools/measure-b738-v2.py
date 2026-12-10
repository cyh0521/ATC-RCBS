from pathlib import Path
import json,struct,math,bisect,hashlib,ast,re,statistics
r=Path(__file__).resolve().parent.parent;raw=(r/'_Data/glb/B737-800.glb').read_bytes();n=struct.unpack_from('<I',raw,12)[0];d=json.loads(raw[20:20+n]);off=n+28;scale=5.48/38.916
parts=json.loads((r/'tools/generated/b738-source-components.json').read_text())
def acc(i):
 a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];k={'VEC3':3,'SCALAR':1}[a['type']];f={5126:'f',5125:'I',5123:'H'}[a['componentType']];stride=v.get('byteStride',struct.calcsize(f)*k)
 return [struct.unpack_from('<'+f*k,raw,off+v.get('byteOffset',0)+a.get('byteOffset',0)+j*stride) for j in range(a['count'])]
prim=d['meshes'][8]['primitives'][0];pos=[((x+.525)*scale,(y+1.622)*scale,(z-.0145)*scale) for z,x,y in acc(prim['attributes']['POSITION'])]
def triangles(component):
 ids=next(p['indices'] for p in parts if p['mesh']==8 and p['component']==component)
 return [[pos[j] for j in ids[i:i+3]] for i in range(0,len(ids),3)]
def section(tris,x):
 out=[]
 for tri in tris:
  hits=[]
  for a,b in zip(tri,tri[1:]+tri[:1]):
   if (a[0]<=x<b[0]) or (b[0]<=x<a[0]):
    t=(x-a[0])/(b[0]-a[0]);hits.append((a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])))
  if len(hits)==2:out.append(hits)
 return out
# Intersect rays with the actual triangle-plane section, rather than fitting ellipses.
def radial(segments,cy,cz,a,expected=None):
 dy,dz=math.cos(a),math.sin(a);hits=[]
 for A,B in segments:
  ay,az=A[0]-cy,A[1]-cz;ey,ez=B[0]-A[0],B[1]-A[1];det=dy*ez-dz*ey
  if abs(det)<1e-12:continue
  t=(ay*ez-az*ey)/det;q=(ay*dz-az*dy)/det
  if t>0 and -.000001<=q<=1.000001:hits.append(t)
 return (min(hits,key=lambda v:abs(v-expected)) if expected is not None else min(hits)) if hits else None
old=[[-.465,.704],[-.45,.692],[-.43,.660],[-.40,.650],[-.36,.623],[-.32,.607],[-.28,.589],[-.24,.577],[-.2,.566],[.2,.566],[.3,.568],[.35,.563],[.37,.560],[.39,.555],[.41,.553],[.43,.546],[.45,.523],[.47,.504],[.48,.505],[.49,.506],[.495,.505],[.499,.504],[.5,.504]]
def axis(u):
 i=max(1,min(len(old)-1,bisect.bisect_left([a[0] for a in old],u)));a,b=old[i-1:i+1];t=(u-a[0])/(b[0]-a[0]);return a[1]+t*(b[1]-a[1])
source=(r/'js/airport-geometry.js').read_text(encoding='utf-8');a=source.index(' const stations=refineStations([',source.index('function b738(f){'));b=source.index(' ]);',a);profile=ast.literal_eval(source[a+len(' const stations=refineStations('):b+2].replace('axis','.566'))
def expected_radius(u,a):
 i=max(1,min(len(profile)-1,bisect.bisect_left([p[0] for p in profile],u)));A,B=profile[i-1:i+1];t=(u-A[0])/(B[0]-A[0]);sw=A[1]*(1-t)+B[1]*t;sh=A[2]*(1-t)+B[2]*t;ca=math.cos(a);sa=math.sin(a);rx=max(.0001,.261*sw*(1-.035*max(0,-ca)));ry=max(.0001,(.284 if ca>=0 else .282)*sh);return 1/math.sqrt((ca/ry)**2+(sa/rx)**2)
body=triangles(0);rows=[];missing=0
# Concentrate station density at the nose and tail, while preserving a regular cabin grid.
us=sorted(set([round(-.464+i*(.9638)/180,7) for i in range(181)]+[round(.35+i*.1498/80,7) for i in range(81)]))
for u in us:
 cy=axis(u);seg=section(body,u*5.48);rr=[radial(seg,cy,0,j*math.pi*2/96,expected_radius(u,j*math.pi*2/96)) for j in range(96)]
 for j,value in enumerate(rr):
  expected=expected_radius(u,j*math.pi*2/96)
  if value is not None and not expected*.72<value<expected*1.28+.003:rr[j]=None
 # Small source openings (windows/seams) are filled circumferentially between measured neighbours.
 good=[j for j,v in enumerate(rr) if v is not None and v<.55]
 if len(good)<6:continue
 for j,v in enumerate(rr):
  if v is None or v>=.55:
   missing+=1;left=min(good,key=lambda k:(j-k)%96);right=min(good,key=lambda k:(k-j)%96);dist=(right-left)%96;t=((j-left)%96)/dist if dist else 0;rr[j]=expected_radius(u,j*math.pi*2/96)
 rows.append([u,cy,*[round(v,7) for v in rr]])
engines=[]
for component in [36,38]:
 ts=triangles(component);vv=[p for t in ts for p in t];xmin,xmax=min(p[0] for p in vv),max(p[0] for p in vv);cy=(min(p[1] for p in vv)+max(p[1] for p in vv))/2;cz=(min(p[2] for p in vv)+max(p[2] for p in vv))/2
 erows=[]
 for i in range(1,64):
  x=xmin+(xmax-xmin)*i/64;seg=section(ts,x);radii=[radial(seg,cy,cz,j*math.pi*2/64) for j in range(64)]
  # Engine section may intersect the inner duct: outermost shell is required.
  # Recover outer radius by reversing rays from outside and intersecting the same segments.
  outer=[]
  for j in range(64):
   a=j*math.pi*2/64;dy,dz=math.cos(a),math.sin(a);t=radial(seg,cy+dy*.5,cz+dz*.5,a+math.pi);outer.append(.5-t if t is not None else None)
  if all(v is not None and v>0 for v in outer):erows.append([x,*[round(v,7) for v in outer]])
 engines.append(dict(cy=cy,cz=cz,rows=erows,xmin=xmin,xmax=xmax))
# Robust residual smoothing removes source cutout seams without forcing an ellipse.
original=[row[:] for row in rows]
for i,row in enumerate(rows):
 for j in range(96):
  residuals=[]
  for k in range(max(0,i-3),min(len(rows),i+4)):
   for dj in [-1,0,1]:
    jj=(j+dj)%96;residuals.append(original[k][2+jj]-expected_radius(original[k][0],jj*math.pi/48))
  correction=statistics.median(residuals)
  row[2+j]=round(max(.0001,expected_radius(row[0],j*math.pi/48)+correction),7)
# Remove alternating station errors while preserving the underlying reference-derived profile.
for iteration in range(4):
 previous=[row[:] for row in rows]
 for i,row in enumerate(rows):
  for j in range(96):
   total=0;weight=0
   for di,wx in [(-2,1),(-1,4),(0,6),(1,4),(2,1)]:
    k=max(0,min(len(rows)-1,i+di))
    for dj,wa in [(-1,1),(0,2),(1,1)]:
     jj=(j+dj)%96;w=wx*wa;total+=w*(previous[k][2+jj]-expected_radius(previous[k][0],jj*math.pi/48));weight+=w
   row[2+j]=round(max(.0001,expected_radius(row[0],j*math.pi/48)+total/weight),7)
for e in engines:
 oldrows=[v[:] for v in e['rows']]
 for i,row in enumerate(e['rows']):
  for j in range(64):row[1+j]=round(statistics.median(oldrows[k][1+(j+dj)%64] for k in range(max(0,i-1),min(len(oldrows),i+2)) for dj in [-1,0,1]),7)
baselineErrors=[original[i][2+j]-expected_radius(row[0],j*math.pi/48) for i,row in enumerate(rows) for j in range(96)]
v2Errors=[row[2+j]-original[i][2+j] for i,row in enumerate(rows) for j in range(96)]
metrics={'baselineRMS':math.sqrt(sum(v*v for v in baselineErrors)/len(baselineErrors)),'v2RMS':math.sqrt(sum(v*v for v in v2Errors)/len(v2Errors)),'scope':'Filtered measured radial samples including filled source openings; not whole-aircraft surface distance'}
print('Radial comparison',metrics)
data=dict(radialComparison=metrics,sourceSHA256=hashlib.sha256(raw).hexdigest(),bodyFacets=96,bodyRows=rows,engineFacets=64,engines=engines,interpolatedSamples=missing)
(r/'js/b738-v2-measurements.js').write_text('// Offline GLB section measurements only; no original mesh is loaded at runtime.\nconst B738_V2_MEASUREMENTS='+json.dumps(data,separators=(',',':'))+';\n',encoding='utf-8')
print(json.dumps(dict(bodyStations=len(rows),radialSamples=len(rows)*96,interpolated=missing,engineStations=[len(e['rows']) for e in engines],engineCenters=[[e['cy'],e['cz']] for e in engines])))
