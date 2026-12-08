# 金門尚義機場（RCBS）航管模擬遊戲 — AI 接手交接文件

更新於 2026-12-08。本專案為純前端離線可玩之 3D 航空管制模擬遊戲（Three.js + 2D HUD），直接以瀏覽器開啟 [index.html](index.html) 或啟動本機靜態伺服器即可執行，無須安裝 npm 套件。

---

## 1. 目前架構與主要檔案

### 根目錄與開發資料
| 檔案／資料夾 | 職責 |
| --- | --- |
| [index.html](index.html) | 雙區 HUD 版面、上方工具列（`09:20` 時鐘、跑道 `06`/`24` 燈號、無框視角 `1–5`、時間倍率、`機場資訊`、齒輪設定視窗 `#tools-modal`）、開局簡報（`#briefing-modal`）、結算／事故畫面（`#result-modal`）。 |
| `js/` | 集中存放 12 個遊戲邏輯、3D 場景與金門地形圖資 `.js` 檔（以傳統 `<script defer src="js/...">` 載入，離線雙擊即可遊玩）。 |
| `vendor/` | 第三方 3D 引擎（`three.min.js`）。 |
| [ATC.md](ATC.md) | 整理自運安會（TTSB／ASC）金門相關調查報告抄件之中英雙語標準航管通話對照表。 |
| `_Data/` | 民航局 AIP 航圖 PDF（`010`–`180`）與參考文件。 |
| `test-airport-session.cjs` / `validate-airport.cjs` / `export-airport.cjs` | Node.js 單元測試、幾何驗證與 `.glb` 匯出腳本（已更新為讀取 `js/` 目錄）。 |

### `js/` 核心模組
| 檔案 | 職責 |
| --- | --- |
| [js/airport-session.js](js/airport-session.js) | 核心航管邏輯：4 架航班排程（含 `firstCallAt`）、寫實民航速度與時間、中英雙語 ATC 通話（`CH`/`EN` 即時切換、起降許可附即時風向風速）、ATIS 更新條件、頻道占用鎖定、移交接管流程、地面滑行平滑轉向與定速曲線、SPICA/SANDY 分層等待、衝突警戒與碰撞結束判定、計分。 |
| [js/airport-console.js](js/airport-console.js) | Style C 磷光綠 TMA/SMR 雷達繪製（兩階段標籤避讓與方位記憶防跳動）、三欄 EFSTS 管制條（半透明底色、席位燈呼吸閃爍、完成後滑出）、右側雙欄／四欄網格操作按鈕、3 頻道（`TWR`／`GND`／`APP`）獨立無線電跑馬燈、`CH`/`EN` 切換與設定視窗暫停控制。 |
| [js/airport-3d.js](js/airport-3d.js) | 5 組攝影機視角平滑切換（已選取追蹤中不重設鏡頭）、3D 航機直角無外框單行標籤（依縮放避讓機體、通話喇叭與閃爍 `!` 圖示、進場真實弧長與瞬時空速）、懸停預覽路徑、濃霧薄紗、夜間機場燈光光暈與觸地輪胎煙硝。 |
| [js/airport-lighting.js](js/airport-lighting.js) | Three.js WebGL 渲染器、5 種氣象天空與霧氣參數、夜間停機坪投光燈（`PointLight`）、地形 `polygonOffset` 與穩定陰影視錐（平坦地面不投射自陰影，消除視角 2 閃爍）、地形／跑道／水面著色器。 |
| [js/airport-geometry.js](js/airport-geometry.js) | 機型 3D 幾何與起落架／螺旋槳動畫（`flights` 陣列對應 `NB102`、`NB205`、`NB306`、`NB208`）。 |
| [js/airport-details.js](js/airport-details.js) | 跑道（`06`／`24` 數字採連續斜接 `ribbon()` 平滑曲線幾何）、滑行道標線（黃線收止於跑道邊緣）、空橋、助航燈具與地勤車輛。 |

---

## 2. 本階段已完成之核心系統與規則

### 關卡航班與寫實 `1x` 節奏
- **4 架航班**：
  - `NB102`（B737-800，`GND` 2 號機位 → 松山 TSA）
  - `NB205`（A321-200，`APP` 自高雄 KHH 經 `CUBON 1C` 到場，出生於 `CUBON` `6,500 ft`）
  - `NB306`（ATR 72-600，`GND` 東遠端機坪 → 松山 TSA）
  - `NB208`（B737-800，`APP` 自高雄 KHH 到場，由雷達外 `[42.0, -37.5]` `8,500 ft` 飛入，抵達 `CUBON` `7,500 ft` 時（`186s`）滑入顯示管制條並於 `196s` 報到）
- **速度倍率**：保留 **`1x`（預設真實速度）**、`2x`、`4x`。
- **機型速率表與自動算秒（[airport-session.js](js/airport-session.js)）**：
  - 以 `AIR_SPEEDS`（`jet` / `prop` 各階段目標空速 `kt`）搭配全域 `airPace = 3.5`，由 `buildAirLegs()` 依直線或貝茲弧長自動換算每段所需秒數，取代手動寫死各航班秒數。
  - `jet`：`arrival 250 kt`、`hold 210 kt`、`initial 200 kt`、`final 145 kt`、`climb 185 kt`、`depart 250 kt`、`missed 215 kt`。
  - `prop`（ATR 72-600）：`arrival 200 kt`、`hold 170 kt`、`initial 160 kt`、`final 118 kt`、`climb 145 kt`、`depart 195 kt`、`missed 175 kt`。
- **Jet vs. 螺旋槳（`isProp(f)`）性能區隔**：
  - `ATR 72-600` 空中進場與爬升耗時為 Jet 的 `1.28×`、RWY 06 支援 `D`/`C`（RWY 24 支援 `B`/`C`）交叉口直接進跑道起飛（`lineupInt`）、短場起飛（`26s`、`760 px`）、落地可由 `C`/`B` 提前脫離（`24s` 滑跑）。
  - `B737-800` / `A321-200` 須回滑跑道頭起飛（`34s`）、落地滑跑較長（`34–42s`，由 `B`/`A` 或 `C`/`D` 脫離）。

### 真實飛行物理、地面滑行與碰撞結束
- **離場與進場程序**：RWY 06 依 `CUBON 1A`（經 `BS001` → `INDIA` → `CUBON`）、RWY 24 依 `CUBON 1B`（經 `BS002` → `SANDY` → `CUBON`）；進場對齊中心線以約 `3.1°` 下滑道進場，含側風偏流（Crab）、陣風、Decrab 與拉平（`flare`），重飛（`toga`）爬升至 `700 ft` 以上再轉向 `SANDY`。
- **地面平滑滑行與轉向**：所有地面階段採用角速度平滑插值與 `'taxiStart'` 定速滑行曲線（`~8.5 px/s`），並依直線／弧長精算各段秒數、修正 `backtrack → turn` 共線控制點與 `A` 滑行道曲線，消除轉彎與脫離跑道時的突加速及跳動。地面移動時不顯示路徑（僅保留懸停按鈕時的 `previewRoute` 預覽）。
- **空域分層與高度限制**：到場機提供 `SPICA 盤旋等待`（`4000 / 5000 / 6000 ft`）與 `SANDY 盤旋等待`（`3000 / 4000 / 5000 ft`）；離場機於 `APP` 席提供 `接續 CUBON 1A 離場` 與最右側的 `限制高度 3000 呎`／`許可爬升 6000 呎`。
- **碰撞結束條件**：地面活躍航機距離 `< 18 px`（移動／占用跑道中）或空中 `500 ft` 以上航機水平 `< 0.3 NM` 且垂直 `< 250 ft` 時，立即觸發碰撞事故並以 `F` 級（`COLLISION`）結束遊戲。

### 中英雙語無線電通訊、ATIS 與自動交接
- **開局節奏與頻道**：播畢 `ATIS` 後依序錯開 `NB102` → `NB205` → `NB306` → `NB208` 呼叫；移除 `A/C` 頻道，航機發話／覆誦併入所屬 `TWR`、`GND`、`APP` 頻道顯示；內部 `'協調'` 紀錄不佔用頻道發話時間。
- **移交節奏**：`TWR`／`GND` 接管航機報到時不自動回話，直接顯示下一步操作選項；進場機落地觸地後 `1 秒` 才出現移交地面選項。
- **雙語（`CH` / `EN`）與 ATIS**：依 [ATC.md](ATC.md) 編寫雙語台詞，起降許可必帶即時風向風速；上方工具列 `機場資訊` 按鈕可顯示臨時 ATIS 跑馬燈（5 秒後隱藏）。

### 介面、雷達與 3D 標籤
- **雷達**：44 NM TMA／SMR 雷達，移除 TMA 移動殘影與 SMR 移動中路徑；`placeRadarTag()` 避開所有航機符號與既有標籤並記憶上一幀方位，消除跳動。
- **管制條與操作鈕**：半透明離／進場管制條，點選時左側邊條不加粗、未點選維持統一底色，有待處置事項（含 `gate` 離場放行與 `cleared` 後推）時右側席位燈維持原色呼吸閃爍。右側操作選項採 2 欄網格（`A–D` 滑行改 4 欄 `.cols-4`），底色分綠色 `act-go`、橘色 `act-land`、黃色 `act-warn`、藍綠色 `act-cmd`。
- **3D 標籤**：單行直角無外框標籤（左側 `6px` 離／進場色塊＋班號；離場不顯示狀態，進場顯示高度；通話中顯示喇叭聲波、待處置顯示閃爍 `!`），依縮放倍率避開機身並擴大 `planeInScene()` 至 `75,000 px`。

---

## 3. 已知待處理事項與後續建議

1. **更新單元測試 [test-airport-session.cjs](test-airport-session.cjs)**：
   - 該測試檔仍為早期版本規則（未涵蓋 `clearance` → `push06` 前置流程、`NB306`／`NB208` 寫實速度、`1x` 真實時間、碰撞結束與不自動回話）。本機環境未安裝 `node`，換至開發機後建議依現行 `AirportSession` 規格重寫測試案例並執行驗證：
     ```sh
     node --test test-airport-session.cjs
     node export-airport.cjs && node --max-old-space-size=4300 validate-airport.cjs
     ```
2. **可擴充方向**：
   - 讓 `NB306` 於 RWY 24 模式下也能選擇由 `C` 交叉口進跑道起飛，並讓 `clearance`／`release` 依所選跑道動態切換 `CUBON 1A`／`CUBON 1B`。
   - 增加機場突發狀況事件（例如：`airportStatus` 跑道異物檢查暫時關閉、或醫療專機優先進場）。
   - 為 ATR 72-600 與噴射機加入更多離場程序選擇（如 `SPRAY 1J` 雷達引導分流）。
   - 調整「視角 5 全景」預設中心點，避開左側 HUD 寬度，使 06 跑道頭不被左欄遮擋。
