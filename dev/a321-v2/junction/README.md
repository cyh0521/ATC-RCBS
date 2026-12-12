# A321-200 v2 翼身交界與保護帶修正

[同鏡頭成果](generated/index.html) · [獨立曲面與接縫報告](generated/surface-errors.html)

第五輪只調整內側固定翼面，新增 9 個跨度截面，沿用原 loft 列計算，不重新插值活動翼面邊界。GLB 的機身／整流罩與翼面共同外包絡提供 192 個位置的上下表面量測；缺失值保持 null。

內側 Z≤.29 的固定翼面點限制於目前機身外皮內側 0.003，避免貼合重疊閃爍；不移動機身。新增截面造成的零面積固定面予以清除。既有輪艙封閉面由第四輪程序化基準保留，避免內側翼面重新分段影響機構資料。這只增加生成時的暫存建造，不增加渲染副本，也不把 GLB 放進遊戲。

`generated/baseline.json.gz` 與 `before-module.js` 是第四輪不可覆寫快照。重現指令（repo 根目錄）：

```powershell
node dev/a321-v2/junction/fit.cjs
node dev/a321-v2/junction/install.cjs
node dev/a321-v2/build-module.cjs
node dev/a321-v2/junction/validate.cjs
node dev/a321-v2/junction/seams.cjs
node dev/a321-v2/junction/validate-runtime.cjs
node dev/a321-v2/junction/render-review.cjs
node dev/a321-v2/junction/report.cjs
```

歷史第四輪以 `build-module.cjs --root-only` 重現；完成後以無旗標恢復最新版。`install.cjs` 呼叫兩個小型同步工具，分別接上共用 loft 的可選固定截面與 A321 專用呼叫；其他機型不傳參數，原有流程保持一致。

報告包含雙向距離、取樣最大值、逐截面交點與切線角度、缺失交點、同鏡頭局部三方對照與實際遊戲動畫煙霧測試。翼身仍為重疊的程序化聯集，沒有宣稱焊接水密或全動作無碰撞；原輪艙負間距亦仍待後續機構工作。SwiftShader 不是硬體 FPS 驗證。
