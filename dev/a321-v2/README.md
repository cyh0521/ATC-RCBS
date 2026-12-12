# A321-200 v2 開發與驗證

目前最新版已加入翼身交界與保護帶修正：[第五輪成果](junction/generated/index.html) · [獨立曲面與接縫誤差](junction/generated/surface-errors.html) · [重現與限制](junction/README.md)。[第四輪翼根紀錄](root/generated/index.html) · [第三輪主機身紀錄](body/generated/index.html) · [第二輪機鼻紀錄](nose/generated/index.html)。下方為保留的第一輪短艙紀錄。

獨立機型 `A321-200 v2` 的第一輪短艙精修。遊戲預設仍為原版 `A321-200`；GLB 僅供此資料夾的離線開發工具使用。

- [成果與同鏡頭對照](generated/index.html)
- [獨立曲面誤差報告](generated/surface-errors.html)
- [實際遊戲 WebGL 對照](generated/webgl-comparison.png)
- [機庫](../../fleet-viewer/index.html?model=A321-200%20v2)：機型下拉可切換原版與 v2。

## 架構

`js/aircraft/a321-v2.js` 保存截面係數與程序化生成函式。`a321V2` 共用原建模與動畫框架，透過可選的 engine 建模函式替換短艙；原版不傳入該函式，產出幾何與開發前快照一致。建造期間使用原 A321 起落架規格，完成後恢復 v2 機型名稱。

`install.cjs` 只同步必要的機型註冊、建模入口與短艙替換介面到 source、game runtime、機庫幾何副本，並接上兩個 HTML 入口。它不重建或還原其他機型的資料與工具。

第一輪保留排氣段與吊架；機鼻、機身、機翼和尾翼尚未精修。後續應維持分階段比較，避免同時更改固定機身與多組可動面。

## 重現

以下重現歷史短艙版，會暫時切回其幾何；完成後執行不帶 `--engine-only` 的 `build-module.cjs` 恢復最新版。機鼻版請使用 [第二輪流程](nose/README.md)。

初始原版基線已保存於 `generated/original.json.gz` 與 `generated/baseline.json`。請保留這份快照，不要以已改動的原版覆蓋。

依序執行：

```powershell
node dev/a321-v2/fit-engines.cjs
node dev/a321-v2/build-module.cjs --engine-only
node dev/a321-v2/install.cjs
node dev/a321-v2/validate.cjs
node dev/a321-v2/validate-runtime.cjs
node dev/a321-v2/render-comparison.cjs
powershell -NoProfile -ExecutionPolicy Bypass -File dev/a321-v2/compose-images.ps1
node dev/a321-v2/render-review.cjs
node dev/a321-v2/verify-final.cjs
node dev/a321-v2/report.cjs
```

`render-review.cjs` 使用本機 Edge headless／SwiftShader、暫存專用瀏覽器設定檔與短期 loopback HTTP 伺服器，保存實際 `createAirportRenderer` 畫面。這不是硬體 FPS 測試。`measure-engines.cjs` 是初步分區探索工具，正式分區與數值以 `validate.cjs` 為準。

所有曲面距離採 game unit，不將未明確記錄的 GLB 單位冒稱毫米。獨立取樣不使用擬合切面點，但仍是同一份 GLB；量測限制與來源分區須和改善數字一起保留。
