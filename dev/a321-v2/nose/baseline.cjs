const a=require('../audit-lib.cjs'),out=a.path.join(__dirname,'generated');a.fs.mkdirSync(out,{recursive:true});
if(a.fs.existsSync(a.path.join(out,'baseline.json')))throw Error('Nose baseline already exists; do not overwrite prior-stage geometry.');
const {flights:[old,before]}=a.load(['A321-200','A321-200 v2']);
a.fs.writeFileSync(a.path.join(out,'baseline.json.gz'),a.zlib.gzipSync(JSON.stringify({old,before})));
a.fs.copyFileSync(a.path.join(a.root,'js/aircraft/a321-v2.js'),a.path.join(out,'before-module.js'));
const hash=f=>a.hash(JSON.stringify({polys:a.polys(f),surfaces:f.surfaces,gears:f.gears,rotors:f.rotors,stowed:f.stowedExterior}));
a.fs.writeFileSync(a.path.join(out,'baseline.json'),JSON.stringify({date:new Date().toISOString(),old:hash(old),before:hash(before),module:a.hash(a.fs.readFileSync(a.path.join(a.root,'js/aircraft/a321-v2.js'))),reference:a.reference().sha256},null,2));console.log('Saved nose-stage baseline.');
