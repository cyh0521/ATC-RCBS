const a=require('./audit-lib.cjs'),assert=require('node:assert/strict');const read=f=>JSON.parse(a.fs.readFileSync(a.path.join(a.out,f))),v=read('validation.json'),rt=read('runtime-validation.json'),w=read('webgl-validation.json'),end=read('final-validation.json'),lip=read('lip-errors.json');assert.ok(v.passed&&rt.passed&&w.passed&&end.passed);
const fmt=x=>x.toFixed(6),reduction=(old,now)=>((1-now/old)*100).toFixed(1)+'%',increase=((v.triangles.v2/v.triangles.old-1)*100).toFixed(1);
const rows=Object.entries(v.outerShellMetrics).map(([name,s])=>[name==='starboard'?'右短艙':'左短艙',fmt(s.referenceToOld.p95),fmt(s.referenceToV2.p95),reduction(s.referenceToOld.p95,s.referenceToV2.p95),fmt(s.oldToReference.p95),fmt(s.v2ToReference.p95)]);
const table='| 部位 | GLB→原版 P95 | GLB→v2 P95 | 降幅 | 原版→GLB P95 | v2→GLB P95 |\n|---|---:|---:|---:|---:|---:|\n'+rows.map(row=>'| '+row.join(' | ')+' |').join('\n');
const lips='| 進氣前唇區 | GLB→原版 P95 | GLB→v2 P95 |\n|---|---:|---:|\n'+Object.entries(lip.sides).map(([name,s])=>`| ${name==='starboard'?'右':'左'} | ${fmt(s.referenceToOld.p95)} | ${fmt(s.referenceToV2.p95)} |`).join('\n');
const md=`# A321-200 v2：第一輪短艙精修

日期：2026-12-12（Asia/Taipei）。已建立獨立的 A321-200 v2；機庫可切換原版／v2，遊戲預設任務與原版外型保持原狀。

## 本輪變更

- 短艙主外殼改用 14 個縱向截面、每截面 5 個角向餘弦控制係數，表達上下不同的收縮形狀；周向 64 面。
- 進氣前唇採量測的角向前緣位置與半徑，加密曲率轉折，連到內唇與進氣內壁。
- 風扇平面移至 X=0.779，縮至進氣口內，保留原本兩個 rotor 群組的 pivot 與 dir。葉片仍為程序化幾何。
- 保留原有排氣段，將新短艙後緣精確接上既有排氣段的分面邊界。
- 機鼻、機身、翼腹整流罩、主翼、翼端帆、吊架、尾翼、控制面、起落架與門板幾何本輪保留原版；它們仍是後續工作。
- GLB 僅由 dev/a321-v2 開發工具讀取。遊戲載入的是約 ${a.fs.statSync(a.path.join(a.root,'js/aircraft/a321-v2.js')).size} bytes 的程序化模組與截面係數，沒有 GLB loader 或來源網格。

## 主外殼獨立量測

${table}

單位是 game unit，非毫米。每方向／每側 12,000 個面積分層隨機曲面點；GLB 正向點集在原版與 v2 間共用，反向依各模型面積各自取樣。右側參考用於擬合，左側參考只用於驗證鏡像結果。這是同一 GLB 的額外取樣驗證，不是另一份未知參考資料。

**量測範圍限短艙主外殼 X=0.435–0.815，排除上方約 ±20° 的吊架扇區、內壁、前唇與排氣段。**來源外殼分區由 GLB 自己的最外徑向交點與面朝向決定，含所有材質，不以 v2 誤差大小篩點。不能把以上降幅當成全引擎或全機改善率。

${lips}

前唇表另用每側 6,000 個獨立 GLB 區域點，只列 GLB→模型；原版沒有相同的前唇分組，因此未捏造對等的反向零件指標。完整平均值、取樣最大與方法在 [validation.json](validation.json) 與 [lip-errors.json](lip-errors.json)。

## 同鏡頭對照

下圖由左至右為原版、GLB、v2；由上至下為右短艙側面、正面與斜前。相同正交鏡頭、比例與中性面光；裁切盒仍含少量相鄰結構，開放切口不是模型缺陷。

![原版／GLB／v2](engine-comparison.png)

![相同 X 截面：灰原版、青 GLB、桃紅 v2](engine-sections.svg)

## 遊戲實際 WebGL 預覽

![原版／v2 WebGL 對照](webgl-comparison.png)

透過遊戲的 createAirportRenderer，在 Edge／SwiftShader 完成 8 個同鏡頭畫面與 3 組收放／控制面／引擎運轉渲染姿態。這確認渲染路徑可執行，不代表已完成所有動畫掃掠碰撞或硬體效能驗收。預覽為素模，航空塗裝未改動。

## 保留與接縫檢查

- 原版模型的全部對照多邊形、起落架、控制面、轉子與收輪外殼快照雜湊完全一致；預設 fleetCatalog 完全一致。
- source、game runtime、機庫 geometry-core 三份生成結果相同；機庫下拉選項含兩版本，延遲載入與重複切換快取通過；A321 載入不新增 GLB 或模型資料請求。
- 9 個控制面、3 個起落架、2 個轉子群組保留。控制面與起落架資料完全相同，轉子 pivot／dir 完全相同。
- 8 個顯式鉸鏈的端點位移最大 ${v.maxHingeMotion.toExponential(3)}；起落架 0／0.25／0.5／0.75／1 五姿態座標有限。
- 7 個風扇相位的頂點對程序化進氣包絡最小徑向餘裕 ${fmt(end.minimumSampledFanRadialClearance)}；只屬局部頂點檢查，不能取代完整掃掠實體碰撞檢查。
- 新後緣 ${end.rearSeamPoints} 個邊界頂點至保留排氣段的最大距離 ${end.maximumRearSeamDistance.toExponential(3)}；新固定短艙沒有新增退化三角形。

## 成本、限制與下一步

全機三角形由 ${v.triangles.old.toLocaleString()} 增至 ${v.triangles.v2.toLocaleString()}（+${increase}%）。曲率高的前唇加密，但本輪尚未做 LOD 或硬體 FPS 驗收，這個面數成本必須保留在後續評估中。

前唇、後緣、吊架附近仍須近景確認；短艙主外殼上方被排除的扇區沒有純外殼精度認證。排氣段沿用原版，尚未針對 GLB 重建。機鼻和機身尚未精修。這一版是可比較、可回退的第一輪成果。

下一步建議先在機庫確認短艙近景與航空塗裝，再以相同流程整理機鼻有效外殼／玻璃分區，精修機鼻與主機身，暫不重做翼根和尾翼。

驗證檔：[幾何與雙向距離](validation.json) · [三份執行來源與機庫載入](runtime-validation.json) · [WebGL](webgl-validation.json) · [最終幾何、風扇與接縫](final-validation.json)。
`;
const surface=`# A321-200 v2：短艙獨立曲面誤差報告

本報告為第一輪短艙精修的開發期量測，不代表全機驗收。所有距離單位為 game unit。

## 固定對齊與來源

GLB SHA256：${v.inputs.reference}。沿用固定原始座標對齊，移除 Sketchfab_model 展示姿態，其餘子節點變換正常套用；沒有 ICP、逐部位平移或非等比縮放。

    s=6.18/757.2308
    [X,Y,Z]=[(raw.y+170.0646)*s,(raw.z+100.921)*s,(raw.x+7.544)*s]

X 朝機鼻、Y 朝上、Z 橫跨兩翼。GLB 原始單位沒有明確公制標註，因此不換算毫米。

## 擬合與外殼分區

擬合由右短艙 GLB 精確三角形切面取得 14 個外殼站、4 個內唇站與角向前緣，使用 5 個餘弦係數表達每站徑向形狀。上方約 ±20° 受吊架干擾，沒有直接當成外殼擬合點；該區由角向函數延伸，必須另行檢查。運行時沒有使用來源頂點或三角形。

驗證用的來源外殼遮罩獨立從 GLB 全材質局部體積建立：X=0.435–0.815，半徑 0.095–0.185、面法線主要朝徑向、排除上方吊架扇區，且面重心半徑距 GLB 自己的最外交點 <0.002。分區依重心，邊界三角形可以跨區。左右來源遮罩完整保存為 outer-mask-starboard.json.gz／outer-mask-port.json.gz。

## 曲面距離

${table}

GLB 正向用同一批 12,000 個面積分層隨機重心點比較兩版；每個模型另取 12,000 點反向比較參考外殼。PRNG 與擬合切面點不同，採精確點至三角形最近距離，以 BVH 加速。左側 GLB 沒有參與擬合。原始統計含平均、P95、取樣最大，詳見 validation.json。

${lips}

前唇區的獨立點取自 X=0.825–0.855、徑向 0.085–0.15 且排除上方扇區，每側 6,000 點；目標為各版全部飛機三角形。這是固定區域的正向距離，並非純前唇雙向認證。

## 重要限制

- 同一 GLB 的額外取樣驗證，不是另一份資料集或另一套解析器交叉認證。
- 距離無號；取樣最大不是連續 Hausdorff 上界，近距離不能證明法線、切線連續或沒有穿插。
- 主外殼成績不涵蓋上方吊架扇區、前唇、內壁與排氣段。沒有把隱藏面或高誤差點任意刪除後宣稱全機改善。
- 輪廓圖為相同相機下的空間裁切預覽；裁切內仍可能有翼面／吊架。不是純零件輪廓分割。
- WebGL 渲染姿態、鉸鏈端點和風扇餘裕檢查已完成；完整動畫碰撞、LOD、航空塗裝近景與硬體效能尚未驗收。

[主報告](report.md) · [數值 JSON](validation.json) · [前唇數值 JSON](lip-errors.json) · [量測分區與限制](../validate.cjs)
`;
a.fs.writeFileSync(a.path.join(a.out,'report.md'),md);a.fs.writeFileSync(a.path.join(a.out,'surface-errors.md'),surface);
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),inline=s=>esc(s).replace(/!\[([^\]]*)\]\(([^)]+)\)/g,'<a href="$2"><img loading="lazy" alt="$1" src="$2"></a>').replace(/\[([^\]]*)\]\(([^)]+)\)/g,'<a href="$2">$1</a>').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
function html(md){let s='',table=false,list=false,header=false;for(const line of md.split('\n')){if(line.startsWith('|')){if(!table){s+='<div class="scroll"><table>';table=true;header=true;}if(/^\|[-: |]+\|$/.test(line))continue;const tag=header?'th':'td';s+='<tr>'+line.slice(1,-1).split('|').map(x=>`<${tag}>${inline(x.trim())}</${tag}>`).join('')+'</tr>';header=false;continue;}if(table){s+='</table></div>';table=false;}if(line.startsWith('- ')){if(!list){s+='<ul>';list=true;}s+='<li>'+inline(line.slice(2))+'</li>';continue;}if(list){s+='</ul>';list=false;}const h=line.match(/^(#{1,3}) (.*)$/);if(h)s+=`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`;else if(line.trim())s+='<p>'+inline(line)+'</p>';}return s+(table?'</table></div>':'')+(list?'</ul>':'');}
const style='<style>body{margin:0;background:#edf2f7;color:#182d3c;font:16px/1.7 system-ui,"Microsoft JhengHei",sans-serif}main{max-width:1500px;margin:auto;padding:24px 40px;background:white}h1{font-size:30px}h2{border-top:2px solid #d6e1eb;padding-top:20px;margin-top:32px}a{color:#0875b1}img{max-width:100%;height:auto;display:block;margin:18px auto}table{border-collapse:collapse;width:100%;font-size:14px}td,th{padding:10px;border:1px solid #ccd8e2;text-align:left}th{background:#edf4fa}.scroll{overflow:auto}nav{position:sticky;top:0;background:#16354c;padding:12px 24px;z-index:1}nav a{color:#bce5ff;margin-right:22px}p{max-width:125ch}@media(max-width:700px){main{padding:15px}h1{font-size:23px}}</style>';
function page(title,body){return '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title>'+style+'</head><body><nav><a href="index.html">第一輪成果</a><a href="surface-errors.html">獨立曲面誤差</a><a href="../../../fleet-viewer/index.html?model=A321-200%20v2">開啟 v2 機庫</a><a href="webgl-comparison.png">WebGL 對照圖</a></nav><main>'+body+'</main></body></html>';}
a.fs.writeFileSync(a.path.join(a.out,'index.html'),page('A321-200 v2 短艙精修',html(md)));a.fs.writeFileSync(a.path.join(a.out,'surface-errors.html'),page('A321-200 v2 獨立曲面誤差',html(surface)));
for(const file of ['index.html','surface-errors.html'])for(const match of a.fs.readFileSync(a.path.join(a.out,file),'utf8').matchAll(/(?:href|src)="([^"]+)"/g))assert.ok(a.fs.existsSync(a.path.resolve(a.out,match[1].split('?')[0])),'Missing report link '+match[1]);
console.log('Wrote first-round report, independent error report, and review HTML.');
