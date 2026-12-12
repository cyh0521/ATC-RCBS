// Optional fixed stations preserve original moving-boundary interpolation.
require('./refine-fixed.cjs');require('./sync-call.cjs');
const a=require('../audit-lib.cjs');for(const file of ['scene.html','fleet-viewer/index.html']){const p=a.path.join(a.root,file);a.fs.writeFileSync(p,a.fs.readFileSync(p,'utf8').replaceAll('20261212-a321-v2-root-1','20261212-a321-v2-junction-1'));}
