# A321-200 v2 機鼻／駕駛艙精修

- [本輪成果與同鏡頭對照](generated/index.html)
- [獨立曲面誤差報告](generated/surface-errors.html)
- [遊戲 WebGL 前後預覽](generated/webgl-comparison.png)
- [機庫](../../../fleet-viewer/index.html?model=A321-200%20v2)

本輪只改 v2 機鼻、駕駛艙玻璃貼合及局部法線；保留原版、短艙、轉子、控制面、輪架與門板鉸鏈。前輪艙附近下腹設保護帶，主機身及翼腹整流罩仍待下一輪。

`generated/baseline.json.gz` 與 `generated/before-module.js` 是短艙版的歷史基線，不要覆蓋。`generated/after.json.gz` 為已量測的本輪模型；來源分類、排除理由與最差點均獨立保存。

## 重現本輪

```powershell
node dev/a321-v2/nose/fit.cjs
node dev/a321-v2/nose/install.cjs
node dev/a321-v2/build-module.cjs --nose-only
node dev/a321-v2/nose/validate.cjs
node dev/a321-v2/nose/validate-runtime.cjs
node dev/a321-v2/nose/verify-final.cjs
node dev/a321-v2/nose/render-comparison.cjs
powershell -NoProfile -ExecutionPolicy Bypass -File dev/a321-v2/nose/compose-images.ps1
node dev/a321-v2/nose/render-review.cjs
node dev/a321-v2/nose/report.cjs
```

`build-module.cjs` 會自動將此輪控制係數與 runtime.js 接入同一個遊戲模組；不新增執行時 GLB 載入。若僅調整法線或渲染標記，`verify-final.cjs` 先確認幾何雜湊與量測版一致，才更新版本驗證記錄。

若需重現歷史短艙版，可使用 `node dev/a321-v2/build-module.cjs --nose-only --engine-only`；這會將作用中的模組切回短艙版。完成後請執行不帶該旗標的命令重建最新 v2。歷史短艙報告保留在上一層 generated，不以本輪結果覆蓋。

分區是徑向最外層與材質／位置條件的開發診斷，並非完整語意分割。輪艙保護區的最大點仍未改善；俯視輪廓 IoU 有微幅下降。請將這些限制與平均／P95 改善一起閱讀。

