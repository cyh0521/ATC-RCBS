// EVA Air B-16227. The white airframe is complete before any paint is applied.
const a321V2Paints = {
 eva: {
  green:'#009448',orange:'#f26722',belly:'#0b6042',registration:'B-16227',
  configureCabin(mat){
   const paint=new THREE.Color(this.belly).convertSRGBToLinear();
   mat.customProgramCacheKey=()=> 'eva-root-3';
   mat.onBeforeCompile=shader=>{
    // Use the same spanwise paint boundary across the fairing and inboard closure.
    // The white wing starts just outside the cabin radius (~0.298) on both sides.
    shader.vertexShader='varying vec3 evaLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\nevaLocal=position;');
    shader.fragmentShader='varying vec3 evaLocal;\n'+shader.fragmentShader.replace('#include <map_fragment>',[
     '#include <map_fragment>',
     'float span=abs(evaLocal.z);',
     'if(span>0.305 && span<0.362 && evaLocal.x> -0.35 && evaLocal.x<0.86 && evaLocal.y<0.58){',
     ' float edge=0.310+0.052*smoothstep(0.60,0.786,evaLocal.x);',
     ' float wingWhite=smoothstep(edge-0.001,edge+0.001,span)*smoothstep(0.435,0.465,evaLocal.y);',
     ' diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.9131,0.9216,0.8963),wingWhite);',
     '}'
    ].join('\n'));
    shader.uniforms.bellyPaint={value:paint};
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
     '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,0.99,1.0-smoothstep(0.012,0.052,distance(diffuseColor.rgb,bellyPaint)));');
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
     '#include <lights_fragment_end>\nreflectedLight.directSpecular*=mix(0.18,1.0,smoothstep(0.012,0.052,distance(diffuseColor.rgb,bellyPaint)));');
    shader.fragmentShader='uniform vec3 bellyPaint;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',[
     'float bellyMask=1.0-smoothstep(0.012,0.052,distance(diffuseColor.rgb,bellyPaint));',
     'float shade=0.072/(0.072+gl_FragColor.g);',
     'gl_FragColor.rgb+=bellyMask*shade*vec3(0.003,0.022,0.015);',
     '#include <tonemapping_fragment>'
    ].join('\n'));
   };
  },
  apply(f){
   const key='eva|a321|cabinV2';
   // Reproject only the lower aft band. Door and window coordinates stay fixed.
   const stripeHeight=x=>.459+.041*(x+1.3)+.123*(x+1.3)**2;
   const blend=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
   for(const p of new Set([...f.cleanMesh,...f.stowedExterior,...f.surfaces.flatMap(s=>s.mesh)])){
    if(p.texKey==='white|a321|cabinV2'){
     p.texKey=key;
     // Pad both atlas rows so mip filtering cannot carry belly paint onto the crown.
     const start=p.uvs.reduce((s,v)=>s+v[1],0)/p.uvs.length>.75?.75:.5;
     if(p.airframePart==='a321Fillet'){
      // Sample the same continuous stripe as the adjacent body, on each side.
      p.uvs=p.vertices.map(([x,y,z])=>[.5+Math.sign(z)*x/6.18,(z>0?.5:.75)+(116+(y-.545)*400)/1024]);
     }else p.uvs=p.uvs.map(([u,v],i)=>{
      const [x,y]=p.vertices[i],pixel=256-(v-start)*1024;
      const fade=blend((x+2.75)/.6)*blend((-x-1.05)/.43)*blend((pixel-147)/30)*blend((251-pixel)/32);
      const target=184+(stripeHeight(x)-y)*440;
      // Align the stripe across the transition from fairing to fuselage.
      const root=blend((x+.54)/.31)*blend((1.06-x)/.21)*blend((pixel-108)/22)*blend((166-pixel)/18);
      const aligned=140+(.545-y)*400;
      v+=(fade*(pixel-target)+root*(pixel-aligned))/1024;
      return [Math.max(.002,Math.min(.998,u)),Math.max(start+.004,Math.min(start+.246,v))];
     });
    }
    // Inboard closure ends at the fairing rim. Keep the outer wing and flaps white.
    if(p.airframePart==='fixed'&&p.vertices.every(([x,y,z])=>x>-.35&&x<.23&&Math.abs(z)<.361&&y>.32&&y<.54)){
     p.texKey=key;
     delete p.finish; // White enamel would override the cabin texture.
     p.uvs=p.vertices.map(()=>[.5,.53]);
    }
    if(['a321Fin','a321Rudder'].includes(p.airframePart)){
     delete p.finish;
     p.texKey=key;
     p.uvs=p.vertices.map(([x,y])=>[(-1.8-x)/1.15,.49*(y-.75)/.93]);
    }
    if(p.airframePart==='a321WingFence'){
     p.texKey=key;
     p.uvs=p.vertices.map(([x,y])=>[.012+.055*(-x-.515)/.208,.05+.2*(y-.5549)/.123]);
    }
   }
   for(const g of f.gears)for(const p of [...g.doors.flatMap(d=>d.mesh),...(g.closedSkin||[]),...(g.stowedLegCover||[])])
    if(p.vertices.every(v=>Math.abs(v[2])<.32))p.color=this.belly;
  },
  body(g,px,y0,isPort){
   const X=x=>px(x/6.18);
   g.save();g.translate(0,y0);
   // Swept green aft section, then a separate orange waterline.
   g.fillStyle=this.green;g.beginPath();g.moveTo(X(-3.12),-5);
   g.lineTo(X(-1.969),-5);g.bezierCurveTo(X(-1.86),54,X(-1.46),140,X(-1.10),169);
   g.lineTo(X(-3.12),270);g.fill();
   g.fillStyle=this.belly;g.beginPath();g.moveTo(X(-3.12),208);
   // Long tangent-matched sweep across both wing roots.
   g.bezierCurveTo(X(-2.72),207,X(-2.52),183,X(-2.15),178);
   g.bezierCurveTo(X(-1.41),168,X(-.56),136,X(.32),136);
   g.bezierCurveTo(X(1.20),136,X(1.97),173,X(2.38),192);
   g.bezierCurveTo(X(2.79),211,X(2.86),246,X(2.94),269);
   g.lineTo(X(-3.12),270);g.closePath();g.fill();
   g.strokeStyle=this.orange;g.lineWidth=6.5;g.stroke();
   g.restore();
   drawA321V2Cabin(g,px,y0,isPort,true);
   g.save();g.translate(0,y0);
   g.fillStyle=this.green;
   // Block lettering on the same baseline on both sides.
   g.save();g.translate(X(1.35),21);g.scale(.91,1.12);g.translate(-161,0);
   const letters=['M0 0H47V10H17V14H47V24H17V28H47V38H0Z',
   'M52 0H71L84 25L97 0H116L95 38H73Z',
   'M106 38L128 0H149L171 38H152L149 32H128L125 38ZM133 23H144L138.5 12Z',
   'M174 38L196 0H217L239 38H220L217 32H196L193 38ZM201 23H212L206.5 12Z',
   'M242 0H259V38H242Z',
   'M266 0H302Q319 0 319 12Q319 19 312 20Q319 22 319 30V38H302V30Q302 25 296 25H283V38H266ZM283 10V16H298Q304 16 302 12Q302 10 298 10Z'];
   for(const d of letters){if(d.startsWith('M174'))g.translate(3,0);g.fill(new Path2D(d),'evenodd');}
   g.restore();
   g.textAlign='center';g.font='bold 17px Arial';g.fillStyle='#222a30';
   g.fillText(this.registration,X(2.12),143);
   g.fillStyle='white';g.fillText(this.registration,X(-1.615),145);
   g.font='italic bold 8px Arial';g.fillText('AIRBUS A321',X(-1.25),185);
   g.save();g.translate(X(2.52),79);
   for(let i=0;i<5;i++){g.rotate(2*Math.PI/5);g.fillStyle='#667175';g.fill(new Path2D('M-4 -7L0 -13L4 -7L1 -4Z'));g.fillStyle='#bac1c1';g.fill(new Path2D('M0 -13L4 -7L1 -4Z'));}
   g.restore();g.restore();
  },
  fin(g){
   g.fillStyle=this.green;g.fillRect(0,512,2048,512);
   // Physical coordinates span both the fin and the deflecting rudder.
   g.save();g.translate((2.446-1.8)*2048/1.15,1024-(1.215-.75)*1024*.49/.93);
   g.scale(.273*2048/1.15,.273*1024*.49/.93);
   const ellipse=(rx,ry)=>{g.beginPath();g.ellipse(0,0,rx,ry,0,0,Math.PI*2);};
   ellipse(1,1);g.fillStyle='white';g.fill();g.strokeStyle='#dd581b';g.lineWidth=.055;g.stroke();g.clip();
   g.lineWidth=.027;
   for(const width of [.34,.68]){ellipse(width,1);g.stroke();}
   for(const y of [-.81,-.38,.38,.81]){
    g.beginPath();g.moveTo(-1,y*1.34);g.quadraticCurveTo(0,y*.66,1,y*1.34);g.stroke();
   }
   g.beginPath();g.moveTo(-1,0);g.lineTo(1,0);g.moveTo(0,-1);g.lineTo(0,1);g.stroke();
   g.beginPath();for(let i=0;i<16;i++){
    const t=i*Math.PI/8,r=i%2?.225:i%4?.41:i%8?.54:.65;
    g.lineTo(Math.sin(t)*r,-Math.cos(t)*r);
   }
   g.closePath();g.strokeStyle='white';g.lineWidth=.058;g.stroke();g.fillStyle=this.green;g.fill();g.restore();
   // Small dorsal wedge only, ending below the globe.
   g.save();g.translate(0,1024);g.scale(2048/1.15,-1024*.49/.93);
   g.beginPath();g.moveTo(.06,.05);g.lineTo(.104,.05);
   g.lineTo(.267,.25);g.lineTo(.06,.25);
   g.closePath();g.fillStyle='#f5f6f3';g.fill();g.restore();
   // Fence stripe rises slightly aft. Leave bleed around both lower corners.
   g.beginPath();g.moveTo(0,955);g.lineTo(156,929);
   g.lineTo(156,1024);g.lineTo(0,1024);g.closePath();
   g.fillStyle=this.belly;g.fill();
   g.beginPath();g.moveTo(0,955);g.lineTo(156,929);
   g.lineWidth=15;g.strokeStyle=this.orange;g.stroke();
  }
 }
};
