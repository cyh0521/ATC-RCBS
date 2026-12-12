const a=require('./nose-lib.cjs'),assert=require('node:assert/strict');
const read=f=>JSON.parse(a.fs.readFileSync(a.path.join(a.out,f))),v=read('validation.json'),rt=read('runtime-validation.json'),w=read('webgl-validation.json'),end=read('final-validation.json'),sil=read('silhouette-errors.json'),worst=read('worst-points.json').worst[0],baseline=JSON.parse(a.zlib.gunzipSync(a.fs.readFileSync(a.path.join(a.out,'baseline.json.gz')))),current=JSON.parse(a.zlib.gunzipSync(a.fs.readFileSync(a.path.join(a.out,'after.json.gz'))));
assert.ok(v.passed&&rt.passed&&w.passed&&end.passed);assert.equal(v.moduleSha256,w.moduleSha256);assert.equal(v.moduleSha256,end.moduleSha256);
const degenerate=f=>a.tris(a.polys(f)).filter(t=>new a.THREE.Triangle(...t.v.map(p=>new a.THREE.Vector3(...p))).getArea()<1e-14).length;end.degenerateTrianglesBefore=degenerate(baseline.before);end.degenerateTrianglesAfter=degenerate(current);assert.ok(end.degenerateTrianglesAfter<=end.degenerateTrianglesBefore);a.fs.writeFileSync(a.path.join(a.out,'final-validation.json'),JSON.stringify(end,null,2));
const runtimeHash=a.hash(JSON.stringify({mesh:a.polys(current),gears:current.gears,surfaces:current.surfaces,stowed:current.stowedExterior,rotors:current.rotors}));assert.equal(runtimeHash,rt.hashes['js/airport-geometry.js'][1]);
// Preserve all material/attachment exclusions as well as the radial-mask exclusions.
const classification=JSON.parse(a.zlib.gunzipSync(a.fs.readFileSync(a.path.join(a.out,'classification.json.gz')))),reference=JSON.parse(a.zlib.gunzipSync(a.fs.readFileSync(a.path.join(a.out,'comparison.json.gz')))).reference,key=t=>[t.mesh,t.primitive,t.triangle].join(':'),candidateKeys=new Set([...classification.accepted,...classification.excluded].map(key));
const outside=reference.filter(t=>{const p=a.center(t);return p[0]>2.07&&p[0]<3.091&&p[1]>-.01&&p[1]<.96&&Math.abs(p[2])<.335&&!candidateKeys.has(key(t));}).map(t=>({...t,reason:t.material===18||a.center(t)[1]<.24?'gear-or-low-attachment-candidate':t.material===13?'wheelwell-or-door-material-candidate':'other-material-or-volume-exclusion'}));
classification.outsideCandidates=outside;classification.notes='Heuristic development segmentation. Labels for noncandidate materials are candidates, not certified semantic roles. Raw triangles and provenance are retained.';a.fs.writeFileSync(a.path.join(a.out,'classification.json.gz'),a.zlib.gzipSync(JSON.stringify(classification)));
const roles=Object.fromEntries(Object.entries(Object.groupBy(outside,t=>t.reason)).map(([k,ts])=>[k,ts.length]));a.fs.writeFileSync(a.path.join(a.out,'classification-summary.json'),JSON.stringify({...v.classification,outsideCandidates:outside.length,outsideReasons:roles,glassComponentCount:6},null,2));
const fmt=x=>x.toFixed(6),pct=x=>(x*100).toFixed(2)+'%',reduction=(a,b)=>((1-b/a)*100).toFixed(1)+'%';
function table(s){return '| 方向 | 精修前平均 | 精修後平均 | 精修前 P95 | 精修後 P95 | 精修前取樣最大 | 精修後取樣最大 |\n|---|---:|---:|---:|---:|---:|---:|\n'+[['GLB→模型',s.referenceToBefore,s.referenceToAfter],['模型→GLB',s.beforeToReference,s.afterToReference]].map(([name,b,n])=>`| ${name} | ${fmt(b.mean)} | ${fmt(n.mean)} | ${fmt(b.p95)} | ${fmt(n.p95)} | ${fmt(b.max)} | ${fmt(n.max)} |`).join('\n');}
const silhouetteTable='| 視圖 | 外輪廓 IoU 前→後 | 玻璃可見投影 IoU 前→後 |\n|---|---:|---:|\n'+Object.entries(sil).map(([name,s])=>`| ${name} | ${pct(s.before.iou)} → ${pct(s.after.iou)} | ${pct(s.glassBefore.iou)} → ${pct(s.glassAfter.iou)} |`).join('\n');
const first=a.tris(a.polys(baseline.old)).length,delta=((v.triangles.after/v.triangles.before-1)*100).toFixed(1),total=((v.triangles.after/first-1)*100).toFixed(1);
const md=`# A321-200 v2：第二輪機鼻／駕駛艙精修

日期：2026-12-12（Asia/Taipei）。本輪只精修 v2 機鼻及駕駛艙玻璃貼合；原版與遊戲預設機隊維持原狀。前一輪短艙、轉子、機翼與控制面保留。

## 完成內容

- 由 GLB 密集截線建立 35 個機鼻截面，每站 128 個角向量測，使用 9 個餘弦控制係數表達非橢圓截面。缺失交點保留缺失，不製造參考點。
- 截面係數採受限三次插值；從 X=2.12 至 2.32 平順接回原曲面。沿用原有網格截面，在 X>2.70 的鼻尖及曲率轉折處增加截面。
- 前輪艙附近的下腹設保護帶，保留原曲面與原有截面，避免改變門板鉸鏈。保護帶在 X=2.20–2.65、底部約 ±53° 完全生效，外圍平順混合至 X=2.75。
- GLB 玻璃候選分出 6 個位置連通群。由右側 3 片的 YZ 外緣建立少量輪廓控制，再鏡像另一側；兩側全部玻璃都納入驗證。
- 玻璃與窗框投影到實際生成的鼻部三角形，並沿 X 保留小量間距。用既有 depthBias 避免大深度範圍下的閃爍；沒有更動全遊戲渲染設定。
- 鼻尖封口改用與外皮相同的 64 點邊界，中心高度取自 GLB 最前端點，Z 維持程序化對稱中心線；補上有限差分平滑法線。GLB、來源三角形與量測工具都不加入遊戲載入。

## 獨立誤差結果

機鼻量測區的 GLB→模型 P95 下降 ${reduction(v.surface.referenceToBefore.p95,v.surface.referenceToAfter.p95)}，玻璃區下降 ${reduction(v.glass.referenceToBefore.p95,v.glass.referenceToAfter.p95)}。單位均為 game unit，不是毫米，也不是全機改善率。

### 機鼻徑向有效外層

${table(v.surface)}

每方向 18,000 個面積分層隨機曲面點。來源與目標各自以徑向最外層條件篩選；主比較依三角形重心 X=2.34–3.087，包含輪艙附近未修改的保護區，排除銜接帶及最末鼻尖小封口。分區邊界三角形仍可能跨出此範圍。

### 駕駛艙玻璃

${table(v.glass)}

每方向 6,000 個曲面點，獨立比較 GLB 的 6 片玻璃與程序化黑色玻璃面；窗框不混入玻璃成績。取樣不使用擬合截面點，但仍是同一 GLB 的額外取樣，不是另一套參考資料。

## 未改善的最大點

GLB→模型取樣最大仍為 ${fmt(v.surface.referenceToAfter.max)}，沒有改善。最差點約 [${worst.p.map(fmt).join(', ')}]，來源 mesh ${worst.mesh}／triangle ${worst.triangle}，落在前輪艙保護區／開口附近。此處需要另查表面角色與姿態；本輪沒有為了降低分數封掉輪艙或移動鉸鏈。

[最差點與來源編號](worst-points.json) · [完整分類與排除三角形](classification.json.gz) · [獨立曲面誤差報告](surface-errors.html)

## 同鏡頭 GLB 對照與截面

三欄依序為精修前、GLB、精修後；四列為側面、正面、俯視、斜前。使用同一正交鏡頭、比例、裁切與面光。GLB 玻璃以深色診斷標示，不是其最終透明材質；開放裁切口不是模型缺陷。

![精修前／GLB／精修後](nose-comparison.png)

${silhouetteTable}

俯視外輪廓 IoU 從 ${pct(sil.top.before.iou)} 微降至 ${pct(sil.top.after.iou)}（約 -0.013 個百分點）；本輪沒有宣稱所有視圖都進步。投影 IoU 受像素、附件、裁切與遮擋影響，不能取代曲面距離。

![代表截面：灰前、青 GLB、桃紅後](nose-sections.svg)

保存了 195 個間隔 0.005 的 X 截面，範圍 2.12–3.09；原始交線不補洞：[dense-sections.json.gz](dense-sections.json.gz)。圖中各格使用不同標示比例，以便檢查最末鼻尖。

## 實際遊戲 WebGL 預覽

![素模／航空塗裝／收輪對照](webgl-comparison.png)

以現有 createAirportRenderer 完成 12 個前後對照畫面，以及 3 組收輪／控制面／風扇運轉渲染姿態。使用 Edge／SwiftShader；這是渲染與姿態冒煙檢查，不是硬體效能或連續碰撞認證。

## 保留與驗證

- 原 A321-200 的幾何與動畫資料快照雜湊完全一致，預設 fleetCatalog 未變。
- 短艙固定多邊形與兩個轉子資料完全一致；9 個控制面資料完全一致。
- 3 個輪架的支點、腿架、輪子，以及門板鉸鏈數值完全一致。輪艙覆蓋貼皮／法線仍由既有框架重算，讓相鄰外皮保持連接。
- X<2.1 的其餘固定外型維持在裁切數值容差內；最大數值差為 ${v.aftMaximumNumericDifference.toExponential(3)}，沒有重新擬合主機身、翼根或尾翼。
- 起落架 0／0.25／0.5／0.75／1 五姿態座標有限；顯式鉸鏈端點最大位移 ${v.maxHingeMotion.toExponential(3)}。
- 玻璃與窗框各 6,000 個取樣點均位於實際外皮外側；最小 X 間距分別為 ${fmt(end.cockpitSkinGaps.a321V2CockpitGlass.minimum)} 與 ${fmt(end.cockpitSkinGaps.a321V2CockpitFrame.minimum)}。
- 鼻尖封口最大接合差 ${end.noseCapMaximumGap.toExponential(3)}。原有 124 個退化三角形未增加；沒有自動清理既有模型。
- source、game runtime、機庫三份生成結果一致；機庫兩版本的選擇、延遲建立與快取通過。遊戲沒有新增 GLB 載入。

驗證：[曲面／連接](validation.json) · [三份執行來源／機庫](runtime-validation.json) · [玻璃貼合／封口](final-validation.json) · [WebGL](webgl-validation.json)。

## 成本與下一階段

全機三角形：原版 ${first.toLocaleString()} → 短艙版 ${v.triangles.before.toLocaleString()} → 本輪 ${v.triangles.after.toLocaleString()}。本輪較上一版增加 ${delta}%，較原版增加 ${total}%。新增量主要來自鼻尖、玻璃貼合與窗框；尚未做 LOD 或硬體 FPS 驗收。

本輪保留主機身與翼腹整流罩設計，沒有處理翼根、翼端帆與尾翼。下一階段可整理主機身有效外皮與翼腹整流罩接合，再延伸精修；輪艙最大點應先獨立確認角色與姿態，不宜直接以填面消除誤差。

[上一輪短艙報告](../../generated/index.html) · [機庫：A321-200 v2](../../../../fleet-viewer/index.html?model=A321-200%20v2)
`;
const error=`# A321-200 v2：機鼻／駕駛艙獨立曲面誤差報告

日期：2026-12-12（Asia/Taipei）。所有距離為 game unit。GLB SHA256：${v.sourceSha256}。模組 SHA256：${v.moduleSha256}。

## 對齊與獨立性的定義

保持上一輪的單一座標轉換，移除 Sketchfab_model 展示姿態；沒有 ICP、逐件平移或非等比縮放。

    s=6.18/757.2308
    [X,Y,Z]=[(raw.y+170.0646)*s,(raw.z+100.921)*s,(raw.x+7.544)*s]

獨立指誤差點不使用擬合切線／控制點的位置。來源仍為同一份 GLB，也共用解析器與三角形函式庫，不宣稱不同資料集或不同實作的交叉認證。沒有把距離換算成缺乏單位依據的毫米。

## 分區與排除

候選機鼻曲面以面重心的 X=2.07–3.091、Y=0.24–0.92、|Z|<0.335，及材質 7／12／14／15／19 建立，共 ${v.classification.candidateTriangles} 個三角形。候選含外皮、玻璃及可能的內部層，並非直接當外殼。

徑向判定使用固定中心線近似 cy=0.575-(X-2.12)/0.97×0.086。對每個候選面重心，要求法線具有至少 0.03 的徑向分量，且距 GLB 自己同站同角的最外交點 <0.0002；保留 ${v.classification.outerAccepted} 面，排除 ${v.classification.excluded} 面。其中橫向／非徑向 ${v.classification.excludedReasons['transverse-or-nonradial']} 面，遮擋／開口相關 ${v.classification.excludedReasons['radially-occluded-or-open']} 面。

另保存鼻部較大體積中、因材質或高度等條件未入候選的 ${outside.length} 面，包含輪架／下方附件及其他材質候選；這些角色只是開發標記，不等於已完成人工語意分類。玻璃由 mesh14 的 6 個位置連通群另行驗證。

分類前提是機鼻截面可用徑向最外層描述，不能保證對所有凹陷、開口與內壁都正確。特別是輪艙附近，最外交點仍可能看到開口內部。完整三角形、來源 mesh／primitive／triangle／material、排除理由都保存在 classification.json.gz；沒有刪除高誤差點後宣稱全機正確。

## 取樣與最近曲面

面積分層隨機重心點，固定 PRNG seed；採 BVH 加速的點至三角形精確最近距離，不是最近頂點。主外層每方向 18,000 點，玻璃每方向 6,000 點；正向點集兩版共用，反向依各版面積獨立取樣。來源與模型的徑向有效層各自建立。

主外層報表以三角形重心 X=2.34–3.087 限定，包含輪艙保護帶，不含銜接帶與最末小封口；邊界三角形可跨區。保護帶不是事後依誤差篩點，而是為保留輪艙連接所設的幾何限制。取樣最大不是連續 Hausdorff 上界；距離無號，也不能證明接縫切線連續或沒有穿插。

## 機鼻有效外層

${table(v.surface)}

GLB→模型最大仍為 ${fmt(v.surface.referenceToAfter.max)}。最差點 [${worst.p.map(fmt).join(', ')}]、mesh ${worst.mesh}／triangle ${worst.triangle}，位於輪艙保護區附近。角色與姿態仍待機械專項確認，不能據此任意封閉輪艙。其他最差點保留於 worst-points.json。

## 玻璃

${table(v.glass)}

6 片 GLB 玻璃全部參與驗證；模型使用右側輪廓控制鏡像，並非逐片複製來源三角形。玻璃由生成外皮投影，帶有小量幾何間距及 depthBias，故不預期逐點為零。

## 輪廓與截面

${silhouetteTable}

同一 600×400 正交鏡頭、裁切盒 X=2.12–3.095、Y=0.24–0.92、Z=±0.34。玻璃為深色診斷面；GLB 材質透明度與貼圖不在此軟體預覽中重現。IoU 為投影像素交集／聯集，受遮擋與取樣解析度影響。俯視外輪廓微降約 0.013 個百分點，如實保留，不宣稱全面改善。

195 個精確平面截線保存在 dense-sections.json.gz，缺口不補線；代表圖見 nose-sections.svg。鏡頭參數與像素數見 silhouette-errors.json。

## 貼合、動畫與限制

玻璃／窗框各 6,000 點對實際鼻部外皮的最小 X 間距均為正；鼻尖 64 點邊界最大接合差 ${end.noseCapMaximumGap.toExponential(3)}。這些為有限取樣與端點檢查，沒有認證完整連續碰撞或掃掠體積。

原版、短艙、轉子、控制面、輪架與門板鉸鏈的保留結果見 validation.json。WebGL 完成 12 個對照畫面與 3 組運動姿態；5 個起落架姿態數值有限。沒有完整動畫穿插、LOD 或硬體效能驗收。

[主報告](index.html) · [原始統計](validation.json) · [分類摘要](classification-summary.json) · [完整分類](classification.json.gz) · [最差點](worst-points.json) · [最終貼合驗證](final-validation.json)
`;
a.fs.writeFileSync(a.path.join(a.out,'report.md'),md);a.fs.writeFileSync(a.path.join(a.out,'surface-errors.md'),error);
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),inline=s=>esc(s).replace(/!\[([^\]]*)\]\(([^)]+)\)/g,'<a href="$2"><img loading="lazy" alt="$1" src="$2"></a>').replace(/\[([^\]]*)\]\(([^)]+)\)/g,'<a href="$2">$1</a>');
function html(md){let s='',table=false,list=false,header=false;for(const line of md.split('\n')){if(line.startsWith('|')){if(!table){s+='<div class="scroll"><table>';table=true;header=true;}if(/^\|[-: |]+\|$/.test(line))continue;const tag=header?'th':'td';s+='<tr>'+line.slice(1,-1).split('|').map(v=>`<${tag}>${inline(v.trim())}</${tag}>`).join('')+'</tr>';header=false;continue;}if(table){s+='</table></div>';table=false;}if(line.startsWith('- ')){if(!list){s+='<ul>';list=true;}s+='<li>'+inline(line.slice(2))+'</li>';continue;}if(list){s+='</ul>';list=false;}const h=line.match(/^(#{1,3}) (.*)$/);if(h)s+=`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`;else if(line.trim())s+='<p>'+inline(line)+'</p>';}return s+(table?'</table></div>':'')+(list?'</ul>':'');}
const style='<style>body{margin:0;background:#edf2f7;color:#183043;font:16px/1.7 system-ui,"Microsoft JhengHei",sans-serif}main{max-width:1500px;margin:auto;padding:25px 40px;background:white}h1{font-size:30px}h2{border-top:2px solid #d7e2eb;padding-top:20px;margin-top:35px}a{color:#0876af}img{max-width:100%;height:auto;display:block;margin:18px auto}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:10px;border:1px solid #cbd7e1;text-align:left}th{background:#eaf1f7}nav{position:sticky;top:0;background:#14334b;padding:12px 25px;z-index:1}nav a{color:#bce5ff;margin-right:20px}p{max-width:125ch}@media(max-width:700px){main{padding:16px}h1{font-size:23px}}</style>';
function page(title,body){return '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title>'+style+'</head><body><nav><a href="index.html">機鼻精修成果</a><a href="surface-errors.html">獨立曲面誤差</a><a href="../../../../fleet-viewer/index.html?model=A321-200%20v2">開啟 v2 機庫</a><a href="webgl-comparison.png">WebGL 對照</a></nav><main>'+body+'</main></body></html>';}
a.fs.writeFileSync(a.path.join(a.out,'index.html'),page('A321-200 v2 機鼻精修',html(md)));a.fs.writeFileSync(a.path.join(a.out,'surface-errors.html'),page('A321-200 v2 機鼻獨立誤差',html(error)));
for(const file of ['index.html','surface-errors.html'])for(const match of a.fs.readFileSync(a.path.join(a.out,file),'utf8').matchAll(/(?:href|src)="([^"]+)"/g))assert.ok(a.fs.existsSync(a.path.resolve(a.out,match[1].split('?')[0])),'Missing local link '+match[1]);console.log('Reports, source classifications and all local links verified.');
