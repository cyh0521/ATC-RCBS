# A321-200 v2 主機身與翼腹精修

[成果與同鏡頭三方對照](generated/index.html) · [獨立曲面誤差報告](generated/surface-errors.html)

只修 v2 固定主機身與翼腹，沿用既有機鼻、駕駛艙、短艙、舵面及起落架機構。原版機型與預設機隊不變。GLB 不進入遊戲 runtime。

`generated/baseline.json.gz`、`before-module.js` 是前一輪機鼻版快照，不可覆寫。`baseline.cjs` 只供建立基線且拒絕覆寫。原候選分類誤差另存 `validation-candidate-mask.json`，完整 GLB 遮蔽追查另存 `local-mask-worst-investigation.json`；正式數值使用完整 GLB 遮蔽。

重現本輪（repo 根目錄）：

```powershell
node dev/a321-v2/body/fit.cjs
node dev/a321-v2/body/install.cjs
node dev/a321-v2/build-module.cjs --body-only
node dev/a321-v2/body/validate.cjs
node dev/a321-v2/body/validate-runtime.cjs
node dev/a321-v2/body/render-review.cjs
node dev/a321-v2/body/report.cjs
```

報告程式檢查量測快照、三份 runtime 輸出及 WebGL 模組指紋一致，並檢查退化面數、面數預算及輪胎取樣間距。WebGL 使用 Edge SwiftShader，不能代表硬體 FPS。輪胎垂直間距是相對檢查，既有負值仍待機構階段處理，不能視為完整碰撞認證。

要重現歷史機鼻版，使用 `build-module.cjs --nose-only`；完成後以不帶旗標的指令恢復最新版。
