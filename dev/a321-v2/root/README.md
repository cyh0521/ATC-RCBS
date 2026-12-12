# A321-200 v2 固定翼根精修

[成果與同鏡頭對照](generated/index.html) · [獨立曲面誤差](generated/surface-errors.html)

這輪修正固定翼根前段及中段，沿用主翼鉸鏈、活動面、輪架、輪門與前三輪機鼻／短艙／主機身。控制點由 GLB 截線取得；遊戲不載入 GLB。修正隨跨度及弦向漸出，沒有宣稱完成翼身封閉拓撲合併。

`generated/baseline.json.gz` 與 `before-module.js` 是第三輪快照，禁止覆寫。`inspection.json` 保留不同 GLB 部件的截面範圍；`root-controls.json` 保留原始上下包絡及缺失值。從 Z=.34 開始才套用控制，不使用更內側缺少完整上下表面的截面。

從 repo 根目錄重現：

```powershell
node dev/a321-v2/root/fit.cjs
node dev/a321-v2/root/install.cjs
node dev/a321-v2/build-module.cjs --root-only
node dev/a321-v2/root/validate.cjs
node dev/a321-v2/root/validate-runtime.cjs
node dev/a321-v2/root/render-review.cjs
node dev/a321-v2/root/report.cjs
```

歷史主機身版用 `build-module.cjs --body-only`；完成後用無旗標指令恢復最新版。修改原型時，三份 geometry 的 hook 只限 A321 函式，不修改共用 articulatedLoft 或其他機型。

驗證包括原 A321 指紋、所有起落架／活動面／轉子資料、固定面變動範圍、非有限值與退化面、雙向曲面距離、三份 runtime 一致性及實際 renderer。參考與模型使用相同垂直外包絡分類，排除 loft 內部橫向封口面。原始輪艙負間距與全動作碰撞證明仍列為後續工作；SwiftShader 截圖不代表硬體效能。
