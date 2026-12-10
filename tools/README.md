# 開發工具

遊戲不載入本資料夾。工具從任何工作目錄啟動都以專案根目錄尋找 js、glb 與 vendor。

- 量測：`node tools/measure-md82.cjs`
- 測試：`node --test tools/test-md82-geometry.cjs`
- 來源擷取：`node tools/extract-md82-deployed-gear.cjs`（會更新模型資料）
- 預覽：`node tools/render-md82-source-compare.cjs`

`render-*.cjs` 的 PNG 輸出在 `tools/generated/`，可刪除後重新產生。完整測試中仍有舊收放／鼻輪假設，狀態見 update.md。

## 任務工作台

執行 `node tools/mission-server.cjs`，開啟 http://127.0.0.1:8080/mission-editor/ 。操作與任務格式見 [工作台說明](../mission-editor/README.md)。

## 場景選單（2026-12-10）

- 首頁 `index.html` 為淺藍色任務選單，桌面每頁四張卡；窄螢幕改成兩欄。目前保留八個任務位置（兩頁），第 2–8 個為尚未開放的位置；新增實際任務會依序填入。分頁可點頁碼或左右箭頭。
- 遊戲在 `scene.html?mission=introductory`。選單只讀取任務文字與縮圖，點選後才載入 3D 引擎。既有 `/?mission=<id>` 預覽網址會轉入場景頁。
- 靜態網站新增任務：建立 `missions/<id>.js`，將真實場景截圖放入 `assets/missions/`，再於 `js/mission-catalog.js` 增加 `{id,image}`。名稱及簡介直接讀任務原文；簡介取第一段。
- 任務工作台伺服器會自動列出新存的任務；可再於目錄補齊截圖與標籤。未提供截圖時顯示準備中，不借用其他任務的截圖。
- 簡報保留情境背景、任務目標、管制重點與氣象；移除航班列表與操作說明。確認「任務開始」前模擬保持暫停。
- 瀏覽器整合驗證：啟動 `ATC_PORT=8091` 的任務伺服器與專用無頭 Edge（CDP 埠 9229、初始 `about:blank`），執行 `node tools/test-mission-menu.cjs`；`--capture` 可更新第一個任務的實際場景截圖。測試輸出圖片放在 `tools/generated/`。

選單採固定卡片高度（依螢幕尺寸調整），短簡介不改變卡高；簡介過長時以摘要顯示，完整文字保留於任務簡報。分頁緊接任務卡，換頁不捲動焦點。頁首為放大的自然比例 Q 版 ATR，白色與粉藍虛構塗裝、K 字尾翼；圖示及生成提示在 assets/ui/atr-chibi-light.*。

### 任務選單對話視窗

`index.html` 的 `#mission-dialog` 為原生 `<dialog>`，會以 `showModal()` 顯示於頂層並提供背景遮罩、焦點隔離。選單樣式與 3D 場景保持獨立，選擇任務後才導向 `scene.html`。

之後的開頭畫面可呼叫 `window.ATCMenuDialog.open()` 開啟、`window.ATCMenuDialog.close()` 關閉；切換會保留目前分頁。現階段尚無開頭畫面的返回入口，Escape 不會自行關閉選單；接入開頭畫面時可將 `cancel` 事件改成返回該畫面。視窗依螢幕高度採緊湊排版：桌面橫排四卡、平板雙欄橫式卡、手機雙欄直式卡；卡片及控制均維持在視窗內，不顯示捲軸。標題初始焦點不繪製外框，按鈕仍保留鍵盤焦點提示。
