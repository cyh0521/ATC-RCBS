# 開發工具

遊戲不載入本資料夾。工具從任何工作目錄啟動都以專案根目錄尋找 js、glb 與 vendor。

- 量測：`node tools/measure-md82.cjs`
- 測試：`node --test tools/test-md82-geometry.cjs`
- 來源擷取：`node tools/extract-md82-deployed-gear.cjs`（會更新模型資料）
- 預覽：`node tools/render-md82-source-compare.cjs`

`render-*.cjs` 的 PNG 輸出在 `tools/generated/`，可刪除後重新產生。完整測試中仍有舊收放／鼻輪假設，狀態見 update.md。
