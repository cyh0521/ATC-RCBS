# 金門尚義機場 RCBS 塔台管制模擬系統 — 交接文件
更新於 2026-12-31

## dev 清理補登

已將 111 個檢視圖片、動畫輸出、塗裝舊備份及過時驗收／效能報告移出 dev，約 46.6 MiB。保留建模量測資料、建置來源、檢查工具及歷史場站來源。本次僅清理產物，未重新建置模型。上述截圖與備份的歷史路徑目前不再存在於 dev，可從暫存備份目錄還原。

暫存備份位於 `C:\Users\wei40\AppData\Local\Temp\ATC-RCBS-dev-cleanup-256bd2fa8ea641468d851c50c66372fd`，系統清理暫存目錄後可能移除。

## 2026-12-31 補登機隊外觀、復興 A321 塗裝及燈光修正

本節補登本輪工作，以目前程式為準。下方舊版塗裝機號與燈光描述保留為歷史紀錄。

- **復興 A321-100 塗裝重建**（`dev/a321/transasia.js`、`dev/a321/build-module.cjs`、`js/aircraft/a321-200/a321-200.js`）依使用者提供的實機照片重畫中文、TransAsia Airways、紅色尾翼、金紫龍徽、銀色尾翼前緣、紅色翼尖與機號。目前採 B-22607，照片中 B-22606 僅作字形、比例及位置參考。中文逐字校正傾角與基線，英文使用向量輪廓，前後機號統一大小與粗細。修正機背三色帶接合、下端高度及後段貼圖造成的機號變形。舊繪製程式備份保留於 `dev/a321/transasia.before-B22607.js.bak` 和 `dev/a321/transasia.before-italic.js.bak`。塗裝仍以 viewer 的使用者目視驗收為準。
- **A321 翼根與機腹**（`dev/a321/devices.js`）修正翼根固定翼面的材質及法線銜接，細分局部面片改善光影過渡。主輪艙門沿用機腹材質與曲面法線，保留開合及內襯。修正機腹貼圖越界形成的三個長方形色塊，保留機腹防撞燈。活動翼面的軸心與收放行程維持既有設計。
- **A321 夜間客艙窗光**（`dev/a321/cabin/runtime.js`）新增獨立發光遮罩分支，只繪製客艙窗玻璃內部，排除艙門、門把及窗框。已重新產生共用模組，涵蓋 A321-100、A321-200 及兩種翼尖。左右各 47 扇客艙窗的遮罩範圍檢查通過。
- **後向航行燈與閃光燈**（`js/airport-lighting.js`）A321 系列參考使用者尾部照片加入尾錐面板、APU 出口及上下獨立燈罩，上方白色閃光、下方常亮航行燈。ATR 72-600 保留既有常亮尾燈，補上獨立尾錐白色閃光燈。B737-800 將常亮白燈移至左右翼尖後緣，尾錐設白色閃光燈。MD-82 左右翼尖後向常亮燈補上燈座並調整至貼合翼面，既有翼尖閃光效果繼續保留，尚未另製獨立後向閃光燈罩。
- **遊戲與 viewer 共用連動**（`js/airport-lighting.js`、`js/ultra-aircraft.js`）以 `grp.userData.strobeOn` 共用白色閃光計時。遊戲依飛行階段控制，viewer 依警示燈預覽開關控制。保留常亮航行燈的獨立控制及後向可見角度。主場景與 viewer 入口的燈光腳本快取版本更新至 `aftnav2`。
- **驗證範圍**塗裝及翼根修正曾完成機庫側面、俯視與局部實際渲染，成果由 `dev/a321/transasia-render.cjs`、`dev/b738/compare.cjs` 產生。最新尾燈工作依使用者要求僅執行數值檢查，五種機型燈具建立、有限幾何座標、遊戲／viewer 開關、閃光間隔及常亮獨立控制均通過，兩份燈光腳本語法檢查通過。未實際渲染最新尾錐燈組，也未重新驗收完整航管流程，尾錐外型與光效需由 viewer 目視確認。

## 2026-12-31 下午：前三項任務班表重整、場站標線／圍籬／下滑台與手機直向視角微調

本節記錄 `2026-12-30` 下午至 `2026-12-31` 下午於任務班表、場站細節與手機介面所做的更新（不含新風格場景）：

- **前三項任務班表依現有 5 家航空與機隊重整（`missions/introductory.js`、`missions/dusk-rush.js`、`missions/typhoon-eve.js`）**：
  - **教學任務（`missions/introductory.js`，4 架）**：將 5 號機位離場 `B78806` 調整為 **復興航空 `GE232`**（`ATR 72-600`、`transasia` 塗裝，往台北松山 `RCSS`）並同步更新教學提示 3/4；整合華信 `B737-800`（`AE1262`）、立榮 `A321-200`（`B78911`）、復興 `ATR 72-600`（`GE232`）與遠東 `MD-82`（`FE3081`）。
  - **黃昏尖峰（`missions/dusk-rush.js`，10 架）**：全數航線改為 4 碼 ICAO 代碼（`RCSS`、`RCKH`、`RCMQ`、`RCKU`、`RCNN`），並移除 0 開頭舊班號（`FE068`、`FE071`）；將 `FE068` 改為 **復興航空 `GE512`**（`A321-100`、`transasia`，往 `RCKH`）、`B78985` 改為 **遠東航空 `FE365`**（`ATR 72-600`、`fat`，`RCNN` 往返）、`FE071` 改為 **瑞聯航空 `UL165`**（`MD-82`、`uland`，自 `RCMQ` 過夜），完整涵蓋目前 5 家航空與所有機型／塗裝。
  - **颱風前夕（`missions/typhoon-eve.js`，9 架）**：將 `B78971` 改為 **復興航空 `GE237`**（`ATR 72-600`、`transasia`，`RCNN` 往返），並將 `FE075` 改為 **復興航空 `GE517`**（`A321-100`、`transasia`，`RCMQ` 往返），消除 0 開頭舊班號。
  - **驗證狀態**：已於 Node 透過 `MissionFormat.validate()` 驗證上述三份任務格式、班號、塗裝與事件皆無錯誤（`OK`）。
- **場站道肩、標線、圍籬與下滑台設施調整（`js/airport-details.js`、`js/airport-lighting.js`、`scene.html`）**：
  - 滑行道黃線兩側改採風化深灰黑邊框（`#363b38`，`mat 14`、`w*1.95`）並微調跑道道肩與鋪面疊層（移除與 `buildSite` 重複的道肩面，避免遠近視角閃爍差異）。
  - 機場南側／端頭圍籬改為連續密集的風化紅白垂直木條圍籬；新增紅白條紋下滑台機房（`stripedShelter`）與設施細節調整。
- **手機版直向視角切換面板（`js/airport-console.js`、`css/scene-mobile.css`、`js/airport-3d.js`、`scene.html`）**：
  - 於直向模式工具列新增相機按鈕與展開式視角選單（`#portrait-cam-wrap` / `#portrait-view-tray`），提供 6 組視角快速切換，並將重開機坪預設視角索引調整為 `6`。

## 2026-12-31 補登 MD-82 共用獨立模組、機身曲面與尾翼修正

本節記錄本輪 MD-82 模型與塗裝調整，以目前共用模組為準，取代先前原版與 0.8° 版本的描述。

- **獨立模組與版本統一**：採用 `js/aircraft/md-82/md-82.js`，遠東與瑞聯航空共用同一套幾何；舊版、水平校正版及 v2 選項統一至 `standard`。模型以 `dev/md82/geometry.js` 維護，由 `build-module.cjs` 產生模組，容量約 347 KiB。
- **機身曲面**：以 `_Data/model/MD-82_TWA.glb` 截面重建非對稱機身，採用水平校正版，調整直段、機鼻及後段收束，保留艙門底緣附近上下機身曲率轉折。機背不再沿用先前 0.8° 外觀版本。
- **共用扁平尾錐**：遠東與瑞聯皆採用扁平尾錐，修正末端長度、上下緣、圓角與尾翼根部過渡；尾部肩側格柵改為兩組斜向密集短孔。
- **垂直尾翼輪廓**：上一輪依照片調整造成中段翼寬不足、外觀高瘦，已重新從 TWA GLB 水平截面重建前後緣、翼頂圓弧及根部，修正右下角缺口。`dev/md82/fin-overlay.cjs` 將 GLB 輪廓疊在實際瀏覽器渲染圖上，成果為 `fin-overlay.png`。
- **方向舵接縫與活動結構**：移除只畫在遠航貼圖上的深色線，改用共用網格開口及隨方向舵轉動的內凹圓弧前緣。兩款塗裝均顯示同位置接縫，縫隙會隨偏轉角度改變；接縫不屬於航空公司塗裝。
- **遠東航空尾翼塗裝**：依提供的 B-28027 尾部照片調整 FAT 字樣、機號、雙白線與方向舵的相對位置，修正雙側字樣傾斜方向。字體細節及照片光影仍有差異。
- **瑞聯航空尾翼塗裝**：依使用者提供的實機側面照片，將標誌等比例放大約 22%，略向下調整，並同步更新夜間遮罩；確認雙側標誌完整顯示。
- **驗證與檢視成果**：使用本機 Chrome 實際渲染遠東及瑞聯雙側、斜後方，以及方向舵置中和左右偏轉。`dev/md82/check.cjs` 已通過模型載入、幾何座標、起落架網格及兩款塗裝共用方向舵幾何的一致性檢查；`tail.cjs --rudder` 輸出 `rudder-check.png`，一般模式輸出 `shared-tail.png`；`tail-photo.cjs` 輸出遠東實機照片並排圖 `tail-photo.png`。本節不代表已重新完成整場航管任務、效能基準或完整日夜飛行流程驗收。

## 2026-12-31 凌晨：新增瑞聯航空 MD-82（UL）與復興航空 A321-100（GE）塗裝

本節記錄 `2026-12-31` 凌晨新增之航空公司機隊塗裝、模型檢視室相容修正與實機照片校對結果（已於本機模型檢視室 `viewer/index.html` 載入 `MD-82` `uland` 與 `A321-100` `transasia`，確認外觀、字樣、尾翼圖案與前輪艙蓋於左右側面、斜前及前起落架近景皆正常渲染且無 JS Console 錯誤；尚未執行完整塔台航管任務流程測試）：

- **新增瑞聯航空 MD-82（代碼 `UL`，機號 `B-88898`）**：
  - **機隊與代碼註冊**：於 `js/fleet-paints.js` 的 `MD-82` 新增 `uland`（`瑞聯航空`／`標準塗裝 B-88898`），`airlineCodes` 新增 `uland: 'UL'` 並擴充 `airlineCode()` 對應 `瑞聯`、`U-Land`、`UL`；同步加入 `js/mission-format.js`、`js/mission-loader.js`、`js/airport-session.js`（自由模式機隊）與 `viewer/hangar.js`。
  - **幾何與部位配色（`js/airport-geometry.js`、`js/airport-geometry-runtime.js`、`viewer/assets/geometry-core.js`）**：新增 `UL888`（`uland`）機隊變體與 `liveryBand()` 分區；調整 `md82()` 使瑞聯航空採用白色機鼻雷達罩、淺灰機腹整流罩（`#d7dde0`）、全白 JT8D 發動機整流罩、白色 T 尾頂部整流罩、白色前起落架雙側艙蓋（`#f5f6f3`），並為垂直尾翼雙側啟用獨立 UV（`|right`）防止標誌鏡像。
  - **貼圖與塗裝細節（`js/airport-lighting.js`）**：為 `uland` 貼圖啟用 `THREE.sRGBEncoding`；繪製純白機身、深翠綠（`#006837`）＋白線＋深寶藍（`#0c216e`）腰線（前、後艙門底緣下方延伸並於引擎後方上揚包覆尾錐）、淺灰機腹（`#d7dde0`）、風擋下方深綠防眩光色塊、深藍灰艙門／逃生門框線、楷體／粗斜襯線 `瑞 聯 航 空`、`U-Land Group` 與前後 `B-88898` 編號；垂直尾翼繪製深藍「U」字與白邊綠色四瓣如意結（含夜間背光遮罩）。
- **新增復興航空 A321-100（代碼 `GE`，機號 `B-22606`，採用 A321-200 鯊鰭小翼版模組）**：
  - **機型與機隊註冊**：於 `js/fleet-variants.js` 新增 `A321-100`（`large`，`standard`：`鯊鰭小翼版`，共用 `a321V2` 建構器）；於 `js/fleet-paints.js` 的 `A321-100` 新增 `transasia`（`復興航空`／`標準塗裝 B-22606`）；同步加入 `js/mission-format.js`、`js/mission-loader.js`、`js/airport-session.js`（含 `bridgeDoors['A321-100']`）與三份幾何檔（`GE226` 及 `landingGearSpecs['A321-100']`）。
  - **塗裝繪製（`js/aircraft/a321-200/a321-200.js`）**：於 `a321V2Paints` 新增 `transasia`，包含純白機身、白色發動機與艙門、橘紅色鯊鰭小翼（`a321WingFence`）、向右前彎上揚的紅／金／深藍機頂三色弧線、加粗楷書 `復興航空`、粗斜體 `TransAsia Airways`、前後 `B-22606` 機號、`SIGMU` 與 `AIRBUS A321` 字樣；垂直尾翼以實機照片擷取之正圓金盤與深紫墨騰龍圖案（`#f23814`／`#d4a438`／`#24112c`）繪製，左右兩側皆朝向機鼻。
  - **相容性與檢視器修正**：將 `js/airport-3d.js`、`js/airport-lighting.js`、`js/ultra-aircraft.js`、`js/airport-geometry.js`、`js/airport-geometry-runtime.js`、`viewer/assets/geometry-core.js` 與 `viewer/model-loader.js` 內對 `A321-200` 的型號判斷擴充為支援 `A321-100`，並更新 `viewer/index.html` 腳本快取版本為 `?v=ge-a321-4`。

## 最新交接補登：機隊塗裝、班號規則與地面陰影修正

本節依目前工作目錄與 Git 差異補登，未另修改遊戲程式。下列項目已在程式中實作；本次未部署，也未進行完整遊戲或實機畫面驗收。

- **新增機隊與塗裝**：機隊目錄新增復興航空 `A321-100`（`transasia`，B-22606）、復興 ATR 72-600（B-22818）、遠東 ATR 72-600（B-28066）及瑞聯 MD-82（`uland`，B-88898）。同步擴充任務格式、自由模式初始機隊與後續隨機進場機隊。
- **A321-100 支援範圍**：目前共用 A321 v2 幾何建構器，新增復興機身字樣、三色飾帶、機號與尾翼徽記，並接上模型檢視器、空橋、航行燈、尾翼照明及機體特效。這是共用幾何的機型／塗裝擴充，不能視為已完成 A321-100 專用幾何差異校準。
- **ATR 與 MD-82 塗裝細節**：擴充 ATR 四家航空公司的機身與面板繪製，調整遠東發動機罩 UV 及輪艙門塗裝；四款 ATR 塗裝使用深色槳轂、黑色槳葉與黃色槳尖，槳尖色帶以幾何裁切分界。MD-82 新增瑞聯機身與尾翼標誌繪製。`dev/generated/` 有多組左右側、面板及螺旋槳檢視圖片，本次未逐張重新驗收。
- **航空代碼與班號集中管理**：`js/fleet-paints.js` 新增 `airlineCode()`、`nextCallsign()`，集中對應 AE／B7／FE／GE／UL；自由模式載入及持續產生航班改用共同介面，產生出入場配對時預留相鄰班號。`MISSION_RULES.md` 補上數字部分為 3 或 4 碼且不以 0 開頭的規範及部分航空公司的區間。尚未全面驗證班號耗盡時的備援碰撞與所有既有任務資料是否符合新規範。
- **地面標線與陰影**：`js/airport-details.js` 將標線作為接近鋪面的薄層處理，配合 polygon offset；`js/airport-lighting.js` 排除平面地景及標線材質投射陰影，保留接收陰影，調整繪製順序與雷達轉子可選欄位存取。靜態幾何來源、runtime 及 viewer 共用幾何副本亦有同步變更。實際地面接縫、陰影與不同畫質表現仍待驗收。
- **入口現況更正**：目前主場景已整併回根目錄 `scene.html`，首頁帶 `?mission=…` 的連結亦導向此頁；工作目錄已無 `scene-v2.html`。下方 12 月 28 日入口整併紀錄及現行程式優先於更早「一律導向 scene-v2.html」的歷史摘要，舊容量數值也不可當作目前場景容量。
- **本次驗證**：`node --check` 檢查 `js/fleet-paints.js`、`js/airport-lighting.js`、`js/aircraft/a321-200/a321-200.js`、`js/aircraft/atr72-600/atr72-600.js`、`js/mission-loader.js`、`js/airport-session.js` 均通過。本次僅語法檢查與差異核對，未重跑航管流程、班號生成或 WebGL 回歸；工作目錄變更與未追蹤圖片仍待納入後續交付。

## 2026-12-30 中午：1:1 航線與起降速度調校、重飛物理、載入進度條、音效與螺旋槳修復、資源瘦身與專案清理

本節記錄 `2026-12-30` 上午至中午在 1:1 跑道更新後，於 `js/airport-session.js`、`js/airport-site.js`、`js/airport-lighting.js`、`js/airport-audio.js`、`js/scene-bootstrap.js`、`js/airport-3d.js`、`scene.html`，以及資源瘦身與任務座標同步（`js/airport-geometry-runtime.js`、`js/kinmen-dem.js`、`js/aircraft/b737-800/b738-v2-*.js`、`missions/*.js`、`css/start-screen.css`、`css/mission-editor.css`、`assets/ui/*`）所做的全面檢視與修正：

- **1:1 跑道起降性能、脫離道與起落架時機修正（`js/airport-session.js`）**：
  - **RWY 24 落地脫離選項修正**：因應 1:1 更新後 `TWY B (1409)` 距 24 跑道頭僅 `429 m`（落地後可用距離僅 `203 m`），將 RWY 24 螺旋槳機脫離選項由 `B / C` 改為 `C (916 m) / D (1,376 m)`，噴射機改為 `D (1,302 m)` 脫離。
  - **統一 06 / 24 起飛滾行距離並區分機型**：改以起點相對距離計算，使雙向離地距離一致並反映機型差異（`ATR 72` `801 m`、`C-130` `~905 m`、`B738` `1,664 m`、`A321` `1,791 m`、`MD-82` `1,845 m`）；24 跑道離場通話改稱 `CUBON 1B`。
  - **起落架收放時機修正**：起飛階段（`takeoff`）納入收輪條件，通過 `~75 ft` AGL 即開始收輪；進場放輪提前至 `~1,605 ft` AGL（`68` 場景單位，FAP 前後），確保 `1,000 ft` 前完成落地構型。
  - **兩階段離場後推選單與進場輔助指令**：`cleared` 階段改為先選跑道（`RWY 06 / 24 後推`）再選方向（`後推朝西` / `後推朝東`）；`APP` 席於進入五邊前新增 `正常速度`（`resumeSpeed`）取消減速（進入五邊後自動清除 `slowed` 標籤）；進場下降至 `500 ft` AGL 仍未收到落地許可時，由機師透過無線電主動提醒確認。
- **空中分階段倍速、地面速度與重飛／折返物理平滑（`js/airport-session.js`、`js/airport-site.js`）**：
  - **分階段空速倍速（`STAGE_PACE`）**：遠端 `arrival / depart` 維持 `3.5×`，近場 `final` 調降為 `1.45×`、`climb / toga` 為 `1.65×`、`accel / missed` 為 `2.25–2.35×`；`roll` 滑跑秒數改依實際煞停距離與接地末速反推，消除接地瞬間 `-198 kt` 驟降與起飛離地後暴衝至 `600–1,200 kt` 的異常。
  - **重飛（Go-Around）與折返（Divert）物理**：`toga` 加入 `0.76*t + 0.24*t²` 發動機漸進加速、前 3～4 秒約 `30–35 ft` 安全慣性下沉改平再爬升，以及確認建立正爬升率（`t > 0.18`、`vsFps > 2`）後才收起落架；`divert` 俯仰目標改依實際垂直速率 `vsFps` 平滑計算（切換仰角速率由 `18.6°/s` 降至 `1.8°–3.1°/s`）。
  - **全場地面速度調校**：調降過快的地面滑行與轉彎速度（後推 `~5 kt`、滑行道直線 `~21 kt`、90° 轉彎／進跑道／脫離 `~15–19 kt`、跑道回滑 `~22–31 kt`、180° 迴轉坪 `~11.5 kt`、進機位 `~9.6 kt`）。
- **載入進度條、1:1 音效衰減、夕陽陰影與螺旋槳視覺修復（`js/scene-bootstrap.js`、`js/airport-3d.js`、`js/airport-audio.js`、`js/airport-lighting.js`、`scene.html`）**：
  - **真實分段載入進度條**：`scene-bootstrap.js` 每載入完一個腳本推進 `12% → 58%`，`airport-3d.js` 於管制席初始化（`62%`）、WebGL 渲染器（`70%`）、逐架建立航機模型（`70% → 82%`）、網格上傳（`86%`）、衛星圖資首幀（`93%`）至完成（`100%`）連續更新，消除停在 `12%` 後一次跳完的現象。
  - **1:1 場景音量補償**：將 `airport-audio.js` 距離衰減基準由舊尺度 `dist / 24` 調為 `dist / 42 (exp 1.45)`，並提升 `masterGain`（`0.72 / 0.48`）與 `sfxGain`（`0.90`）。
  - **螺旋槳 MSFS 風格動態模糊與停機靜止修正**：`airport-lighting.js` 新增共享放射狀羽化 6 瓣模糊貼圖 `getPropBlurTexture()`（含柔和米白槳尖光環），低轉速（`< 3.5`）顯示 6 片實體 3D 槳葉、高轉速平順過渡至無 30 FPS 頻閃晃動的羽化模糊盤（視覺角速度上限 `3.8 rad/s`）；修正 `gate / cleared` 狀態殘留轉速導致開場先轉再停的問題。
  - **黃昏陰影防抖動**：將 `sunLight.position` 的陰影方向量化為每 30 秒步進並提高最低陰影仰角至 `0.18`（`~10.3°`），消除任務 02 夕陽低角度下的陰影邊緣閃爍。
- **靜態幾何／DEM 壓縮瘦身、UI 圖檔最佳化、無用檔清理與任務 1:1 座標同步（`js/airport-geometry-runtime.js`、`js/kinmen-dem.js`、`js/aircraft/b737-800/b738-v2-*.js`、`missions/*.js`、`css/start-screen.css`、`css/mission-editor.css`、`assets/ui/*`）**：
  - **大型資料檔壓縮（總計縮減約 4.2 MB）**：`js/airport-geometry-runtime.js` 改以 Base64 `Float32Array` 頂點＋`Uint16Array` 索引（`_b64u8` / `_upPoly`）封裝（`2.89 MB → 317 KB`，`-89%`）；`js/kinmen-dem.js` 改以無失真 RLE-delta `Int16`＋Base64（`_demDec`）壓縮（`861 KB → 154 KB`，`-82%`）；`b738-v2-measurements.js`、`b738-v2-wing-measurements.js` 與 `b738-v2-detail-measurements.js` 浮點精度精簡至 5 位小數（合計 `1.99 MB → 944 KB`，`-53%`）。
  - **UI 圖檔最佳化與未使用檔案清理**：開場背景由 `assets/ui/kinmen-opening-painted-v2.png` 轉存為 `.jpg` 並更新 `css/start-screen.css` 與 `css/mission-editor.css` 引用，更新 `assets/ui/atr-chibi-cute-k.png`；移除未使用之舊 UI 圖檔與 `.prompt.txt`（`kinmen-opening-painted.png`、`loading-gameplay.jpg`、`loading-runway.jpg`、`atr-chibi*.png`、`control-tower*.png` 等），並刪除臨時／重複腳本（`js/apron-review-temp.js`、`js/link-check.js`、`viewer/assets/three.min.js`）。
  - **內建任務 1:1 停機位座標更新**：將 `missions/introductory.js`、`missions/dusk-rush.js`、`missions/typhoon-eve.js` 離場機初始停機位座標由舊 `1672×941` 直接更新為 1:1 `RCBS_LAYOUT` 座標（`1473.83–1559.62, 391.90–396.86`）。
- **驗證狀態**：已執行 `node --check` 驗證上述全部修改之 JS 檔案語法通過，並以 Node 腳本完成 1:1 全航線起降性能、速度連續性、重飛逐秒物理與地面各階段速度模擬驗證。

## 2026-12-30 凌晨：RCBS 1:1 真實比例與機場配置重構、效能修復、動態風場陣風與放大雷達升級

本節記錄 `2026-12-29` 深夜至 `2026-12-30` 凌晨於 `js/airport-site.js`、`viewer/exterior.js`、`js/airport-details.js`、`js/airport-lighting.js`、`js/ultra-terminal.js`、`js/ultra-coast.js`、`js/scene-v2.js`、`js/vegetation-v2.js`、`js/airport-landscape.js`、`js/compact.js`、`js/airport-session.js`、`js/mission-loader.js`、`js/mission-editor.js`、`js/airport-console.js`、`js/airport-3d.js`、`missions/typhoon-eve.js`、`css/scene-mobile.css` 與 `scene.html` 的更新（已於本機瀏覽器開啟 `scene.html` 確認 3D 全景、塔台、機坪近景與 SMR 雷達渲染無 JS Console 錯誤，並比對金門實拍照片驗證 A321 翼展與跑道寬度比例；動態完整起降壓線與輕量模式實測流暢度由使用者持續檢視回饋）。

- **RCBS 機場 1:1 真實比例統一與設施錯位修正（`js/airport-site.js`、`viewer/exterior.js`、`js/airport-details.js`、`js/airport-lighting.js`）**：
  - **統一比例基準**：金門本島、衛星底圖、OSM／DEM 與 3,004 m 跑道全長原本即對齊 `nmPx = 993`（`1 地圖單位 = 1.865 m`），但舊 `siteScale = 0.16` 造成飛機與航站相對跑道放大約 `1.6×`。現將 `siteScale` 改為 `(1852 / 993) / 7.2`（`≈ 0.259`）、主航站 `KINMEN_TERMINAL_LAYOUT.metresToMap` 改為 `993 / 1852`（`facade = 372`），並於 `airport-site.js` 建立共享座標表 `RCBS_LAYOUT`，使飛機、主航站、滑行道、跑道與金門島全部達成 1:1 對齊（A321-200 翼展佔跑道寬度由舊版 `59.6%` 修正為 `82.1%`，貼近真實金門 `79.6%`）。
  - **修正滑行道與三大停機坪順序（對齊 CAA 官方航圖與 Google Maps）**：
    - 跑道寬度由 `54 px` 縮回真實 `45 m`（`24.2 px`）；平行滑行道 `N` 距跑道中心線由 `~148.5 px` 調回真實 `175 m`（`~94 px`，寬 `23 m`）。
    - 聯絡道座標依官方中心線對齊：`D (780)` → *(460 m 空段)* → `C (1027)` → **軍用機坪／機棚（`1064–1240`）** → **7–9 號民航機坪（`1268–1386`）** → `B (1409)` → **主航站 1–6 號機坪（`1422–1586`、`terminalX = 1506`）** → `A (1628)`；徹底修正先前軍用機坪被擠到 `C` 西側、滑行先經過 `C` 才到軍用航站的問題。
    - 主塔台自然落在 `B` 聯絡道北側門口；新增之紅白格紋兩層終端監視雷達站（`kinmenTarRadar`，`viewer/exterior.js`）移回 `D` 聯絡道北側（`x = 815, z = 360`）；南側與西東端圍籬更新為風化局部破損紅白易折式柵欄（`fence-rw4`）。
- **Shader、地面動作、任務相容、雷達與相機同步（`js/airport-lighting.js`、`js/ultra-terminal.js`、`js/ultra-coast.js`、`js/scene-v2.js`、`js/airport-session.js`、`js/mission-loader.js`、`js/mission-editor.js`、`js/airport-console.js`、`js/airport-3d.js`）**：
  - 將地形、跑道、草皮、機坪磨耗、海岸線與烘焙陰影 Shader 內寫死的 `/.16` 全數改為動態 `siteScale`，同步修正 `ultra-coast.js` 近岸丘陵高程公式 `coastalHeight` 改吃 `siteScale`。
  - 更新 `airport-session.js` 的 `B / A`、`nx()`、1–6 號停機位、轉彎半徑（`standBend`）、跑道迴轉坪（`runwayTurn`）與脫離路徑，並於 `loadMission()` 加入舊 `1672×941` 停機位座標自動轉換，確保既有任務與使用者草稿無縫相容；同步更新 `mission-loader.js`、`mission-editor.js`、`airport-console.js`（2D SMR）與 `airport-3d.js`（塔台／跑道端視角、平移邊界與全景 3D 滑行道標籤）。
- **物件寬高比修正、森林零成本復茂與效能退化修復（`js/airport-lighting.js`、`js/airport-details.js`、`js/airport-landscape.js`、`js/vegetation-v2.js`、`js/compact.js`）**：
  - **修正變扁物件**：跑道等待牌與滑行導引牌恢復固定物理寬度基準並將 `runwaySigns` 面板對齊新底座；風向袋、ILS 定位台／下滑台天線與林間道路寬度同步縮回真實比例。
  - **零成本恢復樹林密度**：將 `vegetation-v2.js` 樹叢三軸等比例放大 `1.4×`（不變扁、覆蓋面積增為 `1.96×`、零新增 Draw Call／三角形），擴大 `contactImage` 樹影半徑至 `1.45`，並於 `airport-landscape.js` 收緊軍用／7–9 機坪後方過寬的樹木排除區（`z > 300` → `z > 358`）及同步補齊外圍過渡樹林樹幹高度。
  - **修復三項效能退化**：修正 `compact.js` `simplify()` 網格合併步距乘上 `siteScale / 0.16`（消除輕量模式 `2.62×` 多餘地形三角形）；`vegetation-v2.js` `patches()` 分塊邊長按比例放大（消除 `2.62×` 多餘 Draw Call）；`airport-lighting.js` 動態陰影追蹤半徑依 `siteScale / 0.16` 放大，恢復主航站日間陰影貼圖快取。
- **動態風場漂移、強陣風物理、手機整合風向盤與放大雷達升級（`missions/typhoon-eve.js`、`js/airport-session.js`、`js/airport-console.js`、`css/scene-mobile.css`、`scene.html`）**：
  - **ICAO 陣風與基準／即時風分離（`js/airport-session.js`）**：新增 `windGustKt()`、`setBaseWind()` 與 `tickWindDrift()`，將穩定的 ATIS／跑道開放基準風（`baseWind`）與每 `3.5–6.5` 秒於區間內微幅擺動的即時地面風（`wind`）分離；依 ICAO 規範於 `gust >= spd + 10` 時在 ATIS、塔臺起飛與落地許可播報最大陣風，側風重飛判定亦納入陣風有效風速；`missions/typhoon-eve.js` 補齊三階段陣風（`18G28KT → 24G36KT → 28G44KT`）與警報文案。
  - **強陣風與風切進場表現（`js/airport-session.js`）**：進場五邊加入非線性突發陣風脈衝（`gustSpike`）、較快的副翼反打修正、強風下輕微跑道中心線飄移與垂直風切浮動（接地前平滑歸零），並於強陣風重飛時加入 55% 機率延至 `65–130 ft` 極低空 TOGA 拉起。
  - **手機版整合式跑道風向盤與防繞圈修正（`scene.html`、`css/scene-mobile.css`、`js/airport-console.js`）**：新增 `72×72 px` 毛玻璃圓形儀表 `#mobile-wind-dial`（12 格刻度、外圈旋轉來風箭頭、中心風速與下方放大版 `06`/`24` 膠囊燈號，取代原 `#portrait-env-pill`；橫向位於右上工具列下方、直向位於左上角），並以 `stepAngle()` 累計最短夾角修正風標跨過 0°/360° 時繞一整圈的問題。
  - 升級放大雷達視窗（`#radar-modal`）支援 `TMA / SMR` 切換與 6 條標準進離場／重飛航路圖例勾選（`ILS 06/24`、`RWY 06/24 離場`、`RWY 06/24 重飛`），更新 `scene.html` 快取版本（`scene-mobile.css?v=wind-rose3`、`airport-session.js?v=wind-drift1`、`airport-console.js?v=wind-drift2`）。

## 2026-12-29 傍晚：任務 02／03 調整、颱風關場事件與分機型強側風降落姿態

本節記錄 `2026-12-29` 上午至傍晚於 `missions/dusk-rush.js`、`missions/typhoon-eve.js`、`MISSION_RULES.md`、`js/airport-session.js`、`js/mission-format.js`、`css/scene-mobile.css` 與 `scene.html` 的更新（尚未重跑瀏覽器實機與自動化回歸測試，待實機確認颱風關場折返航線與強側風降落姿態表現）。

- **任務 03「颱風前夕・搶班撤離」與颱風關場機制（`missions/typhoon-eve.js`、`js/airport-session.js`、`js/mission-format.js`、`scene.html`）**：
  - 初始場內離場班機由 3 架調整為 **2 架**（保留 1 號位 `AE1264` 與 4 號位 `B78812`，移除 2 號位 `FE064`，全關 9 架航班），並更新任務說明與簡報文字。
  - **連續兩次重飛才折返**：`divertOnGoAround` 支援數值門檻（任務 03 設為 `2`），於 `goAround()` 累計 `f._goArounds`（落地時歸零），第 1 次重飛依原流程回 `SPICA` 再次排隊，連續第 2 次重飛才觸發折返。
  - **移除近場席「指示折返本島」按鈕**：依真實民航管制權責（機場未關閉前轉降／折返由機長決定），從 `arrival` 與 `holding` 階段指令選單移除 `divert`。
  - **新增 `airportClose` 颱風關場事件**：於 `js/mission-format.js` 加入格式驗證、於 `js/airport-session.js` 實作關場處理（更新 ATIS 狀態、停止核發新進場／落地許可，已落地及場內班機仍可完成撤離），並於任務 03 遊戲時間 `4200` 秒（`15:10`）觸發關場。
  - **折返航線改沿既定程序航道（`divertFlight()`）**：修正原先直接拉直線飛往 `CUBON` 的問題，改依航機當下階段與位置銜接既定程序——`approach` 先執行標準重飛爬升至 `SANDY` 再經 `CUBON` 離場；`missed` 續飛至 `SANDY → CUBON`；`SPICA`／西側轉往 `SANDY → CUBON`；東側 `CUBON 1C` 來機則於南側劃出平滑左轉弧線接回 `CUBON` 航路返航。
- **分機型強側風降落姿態與去蟹形動畫升級（`js/airport-session.js`）**：
  - 新增 `approachWindProfile()`，針對 `ATR 72-600`、`B737-800`、`A321-200`、`MD-82`（與預留 `C-130`）分別設定進場空速、蟹形角上限（`11.5°–13.8°`）、陣風搖晃倍率／頻率、迎風壓翼上限（`2.1°–3.9°`）、拉平仰角與去蟹形視窗。
  - **真實蟹形與去蟹形時機**：於最後進場航段依 $\arcsin(V_{\text{側風}} / V_{\text{進場}})$ 計算蟹形角，維持至拉平階段（`p = 0.945 → 0.995`）才加速踩舵對正跑道中線；將偏航量 `f._crab` 與航跡轉向 `trackTurn` 拆離，消除去蟹形時的順風側錯誤滾轉，並於強側風（`> 6 kt`）去蟹形瞬間加入輕微迎風壓翼（Wing-low）於接地時自動回平。
  - **分級多頻陣風搖晃**：依風速、側風分量、降雨與機型敏感度疊加三組非整數倍頻率波形，並為每架航機加入獨立相位種子（`_gustSeed`），一路維持至接地前平順收斂歸零。
- **任務 02 簡報、任務規範與介面微調（`missions/dusk-rush.js`、`MISSION_RULES.md`、`css/scene-mobile.css`、`scene.html`）**：
  - 任務 02 標題簡化為「黃昏尖峰」，更新簡報內容並將任務提示改為列點格式。
  - `MISSION_RULES.md` 明確說明起始當地時間不限定於三組預設值（新任務與自由模式皆可變化），並修訂非原航線往返時應「重新分派新離場班號」。
  - 移除手機直式航班標籤選取狀態下紅色提醒圓點的白色外框（`css/scene-mobile.css`），更新 `scene.html` 快取版本為 `airport-session.js?v=typhoon-divert6`。

## 2026-12-29 下午：金門木麻黃植被、粗獷海岸草皮、紅白圍籬與手機接縫修復（`experiment/scenery-blend`）

本節記錄 `2026-12-29` 下午於分支 `experiment/scenery-blend`（`main` 維持未動）對 `js/vegetation-v2.js`、`js/airport-landscape.js`、`js/airport-region.js`、`js/airport-lighting.js`、`js/ultra-coast.js`、`js/scene-v2.js`、`js/airport-details.js`、`js/compact.js` 與 `scene.html` 的更新（全部修改 JS 檔皆已通過 `node --check` 語法檢查，並已於本機瀏覽器確認塔台機坪、06 跑道端與紅白圍籬 3D 畫面無 Console／Shader 錯誤；手機端 `compact` 裂縫修復與夜間模式關燈待實機 Push 後確認）。

- **樹木質感與金門在地植物配比升級（`js/vegetation-v2.js`、`js/airport-landscape.js`、`js/airport-region.js`、`js/ultra-coast.js`、`js/scene-v2.js`）**：
  - **修復大氣透視霧與夜間自發光**：於 `ultra-coast.js` 匯出冪等 `RCBSCoast.applyAerial`，讓延遲建立的 `Leaf sprays`、`Infield tussocks` 與遠景 `card` 正確套用大氣霧；並於 `vegetation-v2.js` 新增 `daylight(factor)` 隨 `scene-v2.js` 日照係數（夜間歸零）縮放 `emissive`，解決夜間樹林發綠光的問題。
  - **512×512 木麻黃羽毛針葉＋闊葉 Atlas 與近景頂冠**：重繪 `leafMap` 加入下垂羽毛狀針葉筆觸與細碎闊葉團塊（同步升級遠景 `stampMap` 為 256×256 有機葉團輪廓），為近景樹冠新增第 4 層傾斜頂冠葉簇，並修正葉片長寬比避免垂直拉長。
  - **金門防風林樹型與色調**：`airport-landscape.js` 改為寬幅蓬鬆闊葉、高瘦點綴樹與矮灌木三種錯落輪廓，配色調整為約 65% 灰松綠木麻黃搭配 35% 暖橄欖綠闊葉。
  - **機場外圍過渡緩衝林**：`airport-region.js` 匯出 `RCBSTerrain`（`elevation`、`onLand`），`airport-landscape.js` 新增 `Outer perimeter transition woodland`，沿 06 進場兩翼、北側山坡與 24 離場兩翼向外延伸密度漸淡的 3D 過渡樹群（避開跑道中心線與海域）。
- **草皮近距紋理、場內外融合與海灘／割草紋修正（`js/airport-lighting.js`、`js/scene-v2.js`、`js/ultra-coast.js`、`js/vegetation-v2.js`）**：
  - **512×512 無縫草皮 Albedo + Normal**：於 `airport-lighting.js` 程式生成可平鋪 `turfMap` 與切線空間 `turfNormal`（`anisotropy = 4`），搭配多尺度採樣與 `vergeTint` 路緣漸層，取代近距純雜訊模糊感；並將場內草皮色調調整為貼合金門海岸的粗獷橄欖綠、枯黃草斑與局部紅褐裸土，同時加寬邊界羽化並提高衛星圖混色比例。
  - **移除規律割草條紋**：移除 `scene-v2.js`（`swath`）與 `airport-lighting.js`（`cut`）兩層平行正弦波條紋，改為低頻不規則自然草色起伏。
  - **隔離海灘遮罩**：於 `airport-lighting.js`、`ultra-coast.js` 與 `scene-v2.js` 補上 `beachMask`，確保草皮著色與法線不滲入南側海灘沙地。
  - **聚焦並減半 3D 草叢負載**：`vegetation-v2.js` 將草叢改為 7 片較寬柔葉片、總容量由 `85,000` 降為 `48,000`（行動版 `6,500`），整體三角形數減少約 56%，並將 72% 草叢集中於機坪、N 滑行道、A–D 聯絡道與跑道肩近景區域。
- **紅白相間易折式圍籬與 24 跑道胎痕微調（`js/airport-details.js`、`js/airport-lighting.js`）**：
  - `airport-details.js` 將圍籬補回 06 西側圓弧繞行段、南側靠海段與 24 東側段，改為紅白交替成段柵欄柱（`#c8372d`／`#eceee8`）搭配雙道白色橫桿，並貼齊巡場道外側地表高度。
  - `airport-lighting.js` 將 24 跑道落地帶胎痕權重由 `0.89` 下修至 `0.52`，反映實際較低使用率。
- **手機模式 06 西側 L 型地形裂縫修復與快取更新（`js/compact.js`、`scene.html`）**：
  - 修正 `compact.js` 中 `simplify()` 區域網格保護框西側邊界（`x > -104` → `x > -240 && x < 252 && z > -82 && z < 130`，沙灘水線保護放寬至 `z < 126`），解決 06 跑道西側與海灘交界在 `compact` 模式下被拉扯出 L 型海水裂縫的問題。
  - 同步更新 `scene.html` 快取版本（`scenery-v3`、`fence-rw1`、`compact-seam2`）。

## 2026-12-29 凌晨：手機橫／直版暗色航電 EFSTS 管制條、全版本機型全稱與 WebGL 降級重試

本節記錄 `2026-12-28` 晚間至 `2026-12-29` 凌晨於 `css/scene-mobile.css`、`js/airport-console.js`、`js/airport-lighting.js` 與 `scene.html` 的更新（已透過無頭 Microsoft Edge 確認 `js/airport-console.js` V8 語法檢查為 `OK`，實際手機直／橫版與電腦版畫面由使用者即時檢視回饋微調）。

- **全版本機型顯示全稱與三版排版統一（`js/airport-console.js`、`scene.html`、`css/scene-mobile.css`）**：
  - 移除 `js/airport-console.js` 中桌面／手機橫版與手機直版的 `shortModel` 縮寫轉換，所有版本統一顯示機型全稱（`B737-800`、`A321-200`、`ATR 72-600`、`MD-82`）。
  - **電腦版（`scene.html`）**：調整 `.strip` 欄寬為 `1.28fr / 0.68fr / 1.04fr`、右欄改為「上行狀態、下行席位徽章」；統一程序文字（`.efsts-fix-main`）與狀態文字（`.strip-phase`）為 `700 11.5px/1.15 Consolas, "Microsoft JhengHei", system-ui`，壓薄 `.strip-seat`（`8.5px`、`padding: 1.5px 6px`）以與時刻等高對齊。
  - **手機橫版（`css/scene-mobile.css`）**：維持緊湊左欄 `--side-width: clamp(210px, 32vw, 278px)`，選中管制條改為精簡上下兩區（第二列橫跨顯示程序／跑道與時刻，底部內距 `6px` 避開進度條）；下方手風琴管制選項改為等寬 CSS Grid（1／2／3／4 欄依按鈕數自適應並與管制條左右切齊）。
  - **手機直版（`js/airport-console.js`、`css/scene-mobile.css`）**：補齊中／右欄垂直分隔線與航點 ICAO 徽章（`.strip-icao`），並統一中／右欄字體堆疊與字重（`700 clamp(12px, 3.3vw, 13.5px)/1.1`）。
- **離進場色系統一與手機橫／直版暗色航電 EFSTS 風格（`css/scene-mobile.css`、`js/airport-console.js`）**：
  - 確立全介面色彩分工：**離場（DEP）＝藍色系**、**進場（ARR）＝琥珀橘黃系**、**指令按鈕亮條／GND／開放跑道＝綠與琥珀語意色**；SMR／TMA 雷達離場目標亦同步由青綠改為天空藍 `#38bdf8`。
  - **手機直／橫版管制條轉為暗色航電模式**：離場採深海夜藍面板（`#16293d → #0f1d2c`）＋發光藍柱＋亮藍程序文字與半透明 `RCSS` 徽章；進場採深琥珀暗棕面板（`#2e2213 → #20170c`）＋發光橘柱＋亮金程序文字與半透明 `RCKH` 徽章；手機直版選中航班標籤連動改為深藍／深琥珀發光亮框＋純白字，操作提醒紅點移除白邊。
- **WebGL Renderer 建立失敗自動降級重試（`js/airport-lighting.js`）**：
  - `createAirportRenderer()` 新增三段式建立重試：依序嘗試完整參數（`antialias: !isPhone, powerPreference: 'high-performance'`）→ 關閉反鋸齒（`antialias: false`）→ 放寬 `failIfMajorPerformanceCaveat: false`，失敗時於 Console 輸出詳細錯誤以利排障。
- **快取版本更新（`scene.html`）**：`css/scene-mobile.css?v=landscape-glass17`、`js/airport-console.js?v=landscape-glass7`、`js/airport-lighting.js?v=runway-track7`。

## 2026-12-29 凌晨：音效最佳化、雙發螺旋槳先後啟閉、牽引車撤離修正與 06 跑道頭鋪面統一

本節記錄 `2026-12-29` 凌晨於 `js/airport-audio.js`、`js/airport-3d.js`、`js/airport-lighting.js`、`js/pushback.js` 與 `js/airport-details.js` 的更新（已以無頭 Microsoft Edge V8 完成各修改 JS 檔語法檢查及 `airport-audio.js` 5 機型與雙發啟閉流程測試；實際 3D 畫面表現與瀏覽器實聽平衡待使用者確認）。

- **機型音效全面最佳化與真實啟閉流程（`js/airport-audio.js`、`js/airport-3d.js`、`js/airport-lighting.js`）**：
  - **A321-200 與 MD-82 平衡調整**：於 `airport-audio.js` 為 A321-200（`a321`）新增發動機啟動約 2.6 秒後觸發的經典 **PTU 液壓「汪汪」測試聲**（`triggerA321Ptu()`），並微調進場氣流哨音與低推力風扇門檻；同時下修 MD-82（`md82`）的 `drive`（`3.10`）與 `jetGain`／`subGain`／`voiceBase`，保留 JT8D 低旁通比厚重粗獷感但與其他噴射機取得音量平衡。
  - **預留 `C-130` 聲道與起落架分化**：`resolveProfileKey()` 新增 `C-130`（`c130` 四發重型渦槳聲道）；`triggerGearClunk()` 與液壓收放聲改依各機型 `gearScale` 調整音高與撞擊厚度（ATR 72 較輕脆，噴射機與 C-130 較低沉厚重）。
  - **修復後推多段重啟與進場單發 Bug**：於 `airport-3d.js` 改以 `f._engineStartedAt` 與 `f._engineStoppedAt`（使用 `== null`／`!= null` 同時涵蓋初始 `undefined` 狀態）鎖定後推開車與停妥關車狀態，解決後推進入轉彎段時 `legT` 歸零導致發動機重複熄火重啟的問題，以及進場來機僅單邊螺旋槳轉動的問題。
  - **螺旋槳機先後啟動與慢速慣性滑轉關車**：`airport-3d.js` 為渦槳機提供獨立雙發目標轉速 `engineRpms = [左發, 右發]`（後推先起動右側，間隔 3.2 模擬秒再起動左側；停妥右側先切油、1 秒後左側切油）；`airport-lighting.js` 改為每具螺旋槳獨立維護轉速與旋轉角度並將關車減速率調慢至 `0.42`，`airport-audio.js` 同步改為獨立左右聲道（`rpm1`／`rpm2`）、氣體產生器起動馬達音（`triggerPropStarter()`）、落地 **Beta Range 負槳距反推**粗啞氣流聲，以及長慣性降轉關車（`tau = 2.65s`）。
  - **閒置聲道自動回收**：航機離場遠離或完全關車靜止超過 `3.5` 秒後，自動呼叫 `disposeVoice()` 釋放 Web Audio 節點。
- **牽引車後推撤離路徑修正（`js/pushback.js`）**：
  - 將解開拖桿後（`age >= 6` 秒）的撤離轉向改為 `x += sign * radius * Math.sin(turn)`、`yaw -= sign * turn`，使牽引車朝**遠離機鼻與發動機進氣危險區的外側**轉向機坪再駛回待命區，不再往機身方向回切；同步對齊撤離時拖桿旋轉方向與偏移位置。
- **RWY 06 跑道頭鋪面統一為完整瀝青跑道（`js/airport-details.js`）**：
  - 移除 RWY 06 西側（`x = 30–190`）原本覆蓋的沙色舊混凝土區塊與接縫格線，改以底下完整連貫的深色瀝青跑道面（`runwayMat`）呈現，並於最西端（`x = 30`）補上跑道端白色橫線，保留標準白色邊線、內移跑道頭箭頭與 `06` 跑道頭橫線。
- **手機版介面與雙步滑行確認調整（`css/scene-mobile.css`、`js/airport-console.js`、`scene.html`）**：
  - 於 `css/scene-mobile.css` 新增直式指令區 `data-count="4".."9"` 之 3 欄 × 2 列緊湊格線配置（`grid-auto-rows: 31px`），確保 4–9 個選項可完整容納於固定高度（`68px`）操作區內而不擠壓 3D 視野。
  - 配合 `js/airport-console.js` 的滑行／預覽雙步確認流程（`.taxi-options`、`.taxi-confirm-page`、`確認…` 與返回鍵），於手機版點擊滑行指令先顯示預覽路徑，再按下「確認」執行，降低誤觸風險。
  - 同步更新 `scene.html` 快取版本（含 `airport-audio.js?v=mobile-resume39`、`airport-console.js?v=landscape-glass7`、`airport-3d.js?v=label-glass5`、`airport-lighting.js?v=runway-track8` 等）。

## 2026-12-28 下午：3D 航機標籤毛玻璃改版、視角分流顯示與手機橫版 Glass HUD 升級

本節記錄 `2026-12-28` 下午於 `js/airport-3d.js`、`js/airport-console.js`、`css/scene-mobile.css` 與 `scene.html` 的更新（尚未於瀏覽器或實機執行自動化驗收，需由使用者於桌面與手機直／橫式畫面確認實際觀感）。

- **3D 鏡頭畫面航機標籤改版（`js/airport-3d.js`、`scene.html`）**：
  - 移除原本的直角黑底、左側直向色條與長指引線，改為配合手機直式 Glass HUD 語彙的**方案 B 毛玻璃圓角氣泡**（`7px` 圓角半透明深海藍底、無下方倒三角／無指引線），桌面與手機共用。
  - 外框與左側 `4.5px` 圓角 `DEP`／`ARR` 徽章統一採標準進離場配色（離場 `rgba(2,132,199,0.92)` 藍／進場 `rgba(217,119,6,0.92)` 橘），以線寬（選中 `1.6px`／未選中 `1.1px`）區分選取層次；移除手機直式舊 `+26px` 水平偏移，讓標籤置中懸浮於機身正上方。
  - **依視角類型分流顯示**：特寫與跟隨視角（視角 `1`、`2`、`6`）僅顯示目前選取航機之標籤；跑道端與全景俯視（視角 `3`、`4`、`5`）顯示畫面中所有可見航機，未選中標籤以 `0.76` 透明度退居背景，選取航機固定繪製於最上層。
- **手機橫版升級為 Glass HUD ＋ 手風琴式精簡管制條（`css/scene-mobile.css`、`js/airport-console.js`、`scene.html`）**：
  - 於 `js/airport-console.js` 新增 `mobileGlassHud()`，讓手機橫版共用直版的頂部毛玻璃環境／工具膠囊（`#portrait-env-pill`、`#portrait-tools-capsule`）、右下 3 顆圓形玻璃 FAB（`#portrait-fab-stack`：鏡頭／TMA／SMR）、雷達圖層晶片（`#portrait-radar-chips`）與左下浮動多頻道毛玻璃無線電氣泡。
  - **左上緊湊航班條（方案 B）**：未選中航班壓縮為 `26px` 單行超薄毛玻璃條（左側藍／橘圓角色條＋呼號＋紅點待命／通話波紋＋階段＋席位），可一次容納 7–9 班；選中航班原地展開為淺藍／淺橘 EFSTS 詳情卡。
  - **手風琴式指令展開**：於 `positionStripActions()` 將手機橫版之 `#actions` 直接插在選中 `.strip` 正下方（下方管制條自動順移讓位，超出左欄底部時自動 `scrollIntoView`），按鈕維持靠左 `flex-wrap` 與自然文字寬度（`flex: 0 0 auto; width: auto; height: 30px`），徹底避免與右上工具列或 3D 視野重疊。
  - 橫版展開雷達改為右側 3D 區域圓角浮層，保留左側航班條、頂部膠囊與右側 FAB 全程可互動。
- **快取版本更新（`scene.html`）**：`css/scene-mobile.css?v=landscape-glass2`、`js/airport-console.js?v=landscape-glass3`、`js/airport-3d.js?v=label-glass3`。

## 2026-12-28 凌晨：卡頓修復、載入加速、入口整併與手機直式 EFSTS 調整

本節記錄 `2026-12-28` 凌晨於 `scene.html`、`index.html`、`mission-editor.html`、`diagnostics.html`、`css/scene-mobile.css`、`js/scene-bootstrap.js`、`js/quality.js`、`js/airport-lighting.js`、`js/airport-3d.js`、`js/airport-session.js`、`js/airport-console.js`、`js/pushback.js`、`js/marshaller.js`、`js/mission-menu.js`、`js/start-screen.js`、`js/mission-editor.js` 與 `js/diagnostics-page.js` 的更新（已以無頭 Microsoft Edge 完成修改 JS 檔之 V8 語法檢查與 `scene.html?mission=introductory` 載入預載檢查，皆無執行期錯誤；實際 3D 渲染、夜間尾翼光影與手機直式實機手感待人工確認）。

- **運行停頓／凍結修復（`js/airport-lighting.js`、`js/airport-3d.js`、`js/quality.js`）**：
  - **固定夜間尾翼燈光池**：於 `airport-lighting.js` 建立常駐 4 盞關閉陰影的 `THREE.SpotLight`（`tailLightPool`），每影格動態配給距離鏡頭最近的 2 架可視班機（未使用槽位僅 `intensity = 0`），取代每架班機各自掛載／移除聚光燈，徹底消除黃昏／夜間班機進出時觸發 Three.js 全場景著色器重編譯的長時間停頓。
  - **機體幾何與模板共用**：於 `airport-3d.js` 新增 `airframeTemplateCache`（同 `model|livery|variant|color` 共用機體資料，並將 `warmAirframes` 改為依唯一模板溫和分幀預熱，手機端同步適用）；於 `airport-lighting.js` 新增靜態 `BufferGeometry` 快取（`staticGeoCache`，排除起落架蓋板與艙門等動態變形頂點），並將 `meshCache` 改為依各班機 `definition` 獨立保存 `THREE.Group` 實例。
  - **穩定自動畫質調節**：於 `quality.js` 將掉幀降階門檻由 `3` 秒放寬至 `6` 秒，並避免自動升降階於遊戲進行中翻轉 `shadow` 的開關狀態（`0 ↔ >0`），防止連鎖重編譯著色器。
- **任務載入加速（`js/scene-bootstrap.js`、`js/pushback.js`、`js/marshaller.js`、`js/airport-lighting.js`、`js/airport-3d.js`、`scene.html`）**：
  - `scene-bootstrap.js` 啟動時批次注入 `<link rel="preload">` 平行預載全部 35 支開局腳本與主衛星底圖（`region-sat-outer`、`kinmen-sat-hd`，自動對應 `-compact`），並將每支腳本後強制 `setTimeout(16)` 改為累積滿 `14ms` 才讓出主執行緒；`draw.prepare()` 同步改為 `12ms` 時間預算分幀。
  - 將 `js/tug-model.js`（3.0 MB）與 `js/marshaller-model.js`（0.87 MB）移出開局必載清單，改於 `finishLoading()` 進入畫面後以 `<script async>` 背景延遲載入，並於 `pushback.js` 與 `marshaller.js` 補上安全延遲初始化。
- **主場景入口整併為 `scene.html`**：
  - 移除原本的轉址頁 `scene.html`，將 `scene-v2.html` 重新命名為 `scene.html`，並同步更新 `mission-menu.js`、`start-screen.js`、`mission-editor.js`、`diagnostics-page.js` 與各入口頁快取版本（全專案 `.html`／`.js` 已無殘留 `scene-v2.html` 引用）。
- **狀態文字、機坪指揮員與大型機視角微調（`js/airport-session.js`、`js/airport-console.js`、`js/marshaller.js`、`js/airport-3d.js`）**：
  - `phaseNames.cleared` 由「已獲放行」改為「已放行」，手機直式管制條狀態欄同步電腦版 `phaseText`（含 `由 X 脫離`、`SPICA 4000'`／`SANDY 3000'`）。
  - 1、2 號機坪（`z <= 308`）指揮員鼻輪間距由 `1.1` 拉大至 `1.9` 並以 `siteZ(facade + 3.5)` 限位，站位更靠航站、避免貼近機鼻最終停妥位置。
  - 電腦版第一視角（`mode === 1`）依機型大小調整預設 `zoom`：小型機維持 `22`，非小型機拉遠至 `15`，避免近距跟拍時裁切 B737-800 尾翼。
- **手機直式 EFSTS 版面與標籤配色（`css/scene-mobile.css`、`scene.html`）**：
  - 透過 flex `order` 將直式下方控制台調整為：**管制條（`order: 1`）→ 航班標籤（`order: 2`）→ 指令按鈕（`order: 3`）**。
  - 航班標籤改為未選取時深底搭配離／進場同色系外框（DEP 青綠、ARR 琥珀黃），選取時（`aria-pressed=true`）改為同色系塗滿搭配高對比深色字體與狀態提示圖示。
  - 快取版本更新：`scene.html`（`scene-mobile.css?v=efsts-dark27`、`quality.js?v=quality-labels3`、`pushback.js?v=perf24`、`marshaller.js?v=perf24`、`airport-lighting.js?v=runway-track6`、`airport-session.js?v=free-mode3`、`airport-console.js?v=efsts-dark24`、`airport-3d.js?v=free-mode4`、`scene-bootstrap.js?v=parallel1`）、`index.html`（`quality.js?v=quality-labels3`、`mission-menu.js?v=ultra-entry2`、`start-screen.js?v=free-mode2`）、`mission-editor.html`（`mission-editor.js?v=clock4x-2`）、`diagnostics.html`（`diagnostics-page.js?v=startup2`）。

## 2026-12-26 上午：4x 遊戲時鐘、返航班號規則、任務 02、天氣重飛與自由模式

本節記錄 `2026-12-26` 上午於 `js/airport-site.js`、`js/airport-session.js`、`js/airport-console.js`、`js/airport-3d.js`、`js/mission-loader.js`、`js/mission-editor.js`、`js/mission-catalog.js`、`js/start-screen.js`、`missions/introductory.js`、`missions/dusk-rush.js`、`MISSION_RULES.md`、`index.html`、`scene-v2.html` 與 `mission-editor.html` 的更新（已以 PowerShell 驗證 `missions/dusk-rush.js` JSON 格式與班號唯一性，本機未安裝 `node`，尚未執行瀏覽器實機驗收）。

- **4x 遊戲時鐘與任務時間統一（`js/airport-site.js`、`js/airport-session.js`、`js/airport-console.js`、`js/mission-editor.js`、`missions/introductory.js`）**：
  - 新增 `GAME_CLOCK_SCALE = 4`（遊戲 1 分鐘 ＝ 實際 15 秒）；`kinmenMinutes()` 同步支援自訂起始時間 `ATC_MISSION.startMinutes`，預設上午起始仍維持 `09:20`（`560` 分）。
  - 任務檔與編輯器的 `enterAt`、`callAt`、`sched`、`events[].at` 與 `turnaroundSec` 全面改採遊戲時鐘秒數，載入任務時由 `toSimSec()` 除以 `4` 換算為底層模擬秒數，無線電通話與地面動畫節奏維持 1x 自然流速。
  - 航班條與手機選取卡片之 `ETD / ETA / ATD / ATA` 統一改用 `wallClock(...)` 顯示當地時間，班後「執勤用時」改為遊戲經過時間；同步將 `missions/introductory.js` 改寫為 4x 遊戲時鐘時間軸。
- **6 分鐘整備離場與原地返航班號自動加 1（`js/airport-session.js`）**：
  - 進場班機停妥後預設整備時間改為 `defaultTurnaroundGameSec = 360`（遊戲時間 6 分鐘 ＝ 實際 90 秒）。
  - 新增 `extractRouteCode()`（支援 ICAO 4 碼如 `RCSS`／`RCKH`／`RCMQ`／`RCKU`／`RCNN`／`RCQC` 並向下相容 3 碼）、`isSameReturnPlace()` 與 `incrementFlightId()`：返程目的地與原起飛地相同時自動將班號尾碼 `+1`（如 `AE1208` → `AE1209`），同時保留 `f.originalId` 供任務事件對應。
- **強側風、濕滑跑道與濃霧重飛機制（`js/airport-session.js`、`js/airport-console.js`）**：
  - 短五邊（≤ `250 ft`）依跑道側風分量判定重飛風險：乾跑道門檻 ATR `15 kt`／噴射機 `18 kt`（降雨或雨後濕滑跑道各降 `2 kt`），機率由 `8%` 起隨側風每 `1 kt` 增 `3.5%`（上限 `45%`）；濃霧（`fog`）天候亦有 `28%` 機率未見跑道重飛；同機再次進場機率減半，且天氣重飛不扣分、不計為玩家失誤。
  - `game.rain` 與介面 `#ultra-rain` 雙向同步並寫入 ATIS；降雨或濕滑跑道時落地滾行時間延長 `35%`。
- **任務 02「黃昏尖峰・西南氣流」（`missions/dusk-rush.js`、`js/mission-catalog.js`）**：
  - 新增 20–25 實際分鐘（80–100 遊戲分鐘）標準長任務，起始 `17:33`、西南風 `230° / 13 kt`（RWY 24），涵蓋立榮（`B7`）、華信（`AE`）、遠東（`FE`）全機型共 10 架航班（15 次起降）與中段陣風增強事件（`250° / 19 kt`），並註冊至 `js/mission-catalog.js`。
- **自由模式「無盡值班」（`index.html`、`js/start-screen.js`、`js/mission-loader.js`、`js/airport-session.js`、`js/airport-3d.js`、`js/airport-console.js`）**：
  - 首頁次按鈕由「遊戲教學」改為「**自由模式**（`ENDLESS SHIFT ∞`）」，點擊進入 `scene-v2.html?mission=free`。
  - 開局隨機產生 `07:00–20:30` 起始時間與對應初始天候；運作期間無結束時間限制，隨 4x 時鐘自然推進日夜與天候／降雨／風場變化，並依日尖峰／夜離峰曲線動態生成 ICAO 4 碼航線進場班機（支援 `ensureFlightEntry()` 動態建立 3D 機體與動態航班條，內建 6 機位防死鎖、整備時間微幅浮動、偶發 5 遊戲分鐘跑道巡檢／驅鳥與 `MEDEVAC` 醫療後送優先航班）。
- **任務編輯規範文件與快取版本（`MISSION_RULES.md`、`scene-v2.html`、`mission-editor.html`）**：
  - 建立 `MISSION_RULES.md`，完整記錄 4x 時鐘規則、6 分鐘整備、原地返航 `+1`、航空公司代碼（`B7`／`AE`／`FE`）與建議班號區間、ICAO 4 碼航點對照表、6 機位尺寸配置、20–25 分鐘標準任務準則與自由模式規則。
  - 更新快取參數：`scene-v2.html`（`mission-loader.js?v=free-mode2`、`airport-site.js?v=free-mode1`、`airport-session.js?v=free-mode2`、`airport-console.js?v=free-mode2`、`airport-3d.js?v=free-mode1`）、`index.html`（`start-screen.js?v=free-mode1`）與 `mission-editor.html`（`mission-editor.js?v=clock4x-1`）。

## 2026-12-26：滑行煞停平滑、EFSTS 深色介面統一與入門任務編組更新

本節記錄 `2026-12-26` 凌晨於 `js/airport-session.js`、`js/airport-console.js`、`missions/introductory.js`、`scene-v2.html`、`index.html` 與各 CSS 樣式檔的更新（本次僅整理文件，未重跑自動化測試或瀏覽器驗收）。

- **原地等待與繼續滑行加減速平滑（`js/airport-session.js`）**：`holdGround` 與 `resumeGround` 新增 `f.holdFactor`（`0..1`）與 `moveScale` 比例縮放；下達「原地等待」後於 `2.6` 模擬秒內平順煞停至 `0`，下達「繼續滑行」後於 `2.0` 模擬秒內平順加速回 `1`，消除滑行中急停／急衝現象（`scene-v2.html` 更新為 `airport-session.js?v=hold-brake2`）。
- **EFSTS 深色主題介面統一（`index.html`、`scene-v2.html`、`css/*`、`js/airport-console.js`）**：統一任務選單（`css/mission-menu.css?v=efsts-dark2`）、畫質視窗（`css/quality.css?v=efsts-dark1`）、場景彈窗（`css/scene-modals.css?v=efsts-dark1`）、手機介面（`css/scene-mobile.css?v=efsts-dark23`）與控制台腳本（`js/airport-console.js?v=efsts-dark21`）之 EFSTS 深色風格與快取版本。
- **入門任務編組更新（`missions/introductory.js`）**：入門關卡（`introductory`）五架航機更新為離場 `AE1262`（B737-800 中華航空 `mandarin-ci`，往 TSA）、進場 `B78911`（A321-200 立榮航空 `eva`，自 KHH）、離場 `B78806`（ATR 72-600 立榮航空 `uni`，往 TSA）、進場 `AE1285`（ATR 72-600 華信航空 `mandarin`，自 RMQ）與進場 `FE3081`（MD-82 遠東航空 `fat`，自 TSA）。

## 2026-12-25 午後：導演視角（視角 6）、跑道端追蹤與後推拖車連動

本節記錄 `2026-12-25` 午後於 `scene-v2.html`、`js/airport-3d.js`、`js/pushback.js`、`js/airport-lighting.js` 與 `css/scene-mobile.css` 的後續更新（本次僅整理文件，未重跑自動化測試或瀏覽器驗收）。

- **導演模式（視角 6，`scene-v2.html` + `js/airport-3d.js`）**：
  - `scene-v2.html` 於 `#views` 新增 `#view-6`（「視角 6：導演模式（自動運鏡）」），`js/airport-3d.js` 同步支援工具列點擊與數字鍵 `1`–`6` 切換（`?v=director-v6-10`）。
  - 實作 `director` 狀態機、`directorTargetShot()` 與 `directorPose()`：依目前選取航機的 `phase`、高度與進度自動選擇鏡位，涵蓋機腹前後仰拍（`bellyPose`：`belly-fwd`／`belly-aft`）、後推拖車視角（`tugPose`：`tug-pov`／`tug-follow`）、地勤引導員視角（`marshallerPose`：`marsh-pov`）及標準視角 `v1`–`v5`，並在 `takeoff→air`、`approach→roll`、`parking→parked` 過渡期間維持運鏡延續性；選取不同航機且目前處於視角 6 時會自動重新對焦。
- **跑道端自動追蹤（`js/airport-3d.js`）**：視角 3（06 跑道端）與視角 4（24 跑道端）於選取航機處於 `approach`、`roll`、`takeoff`、`air`、`missed` 階段（`runwayTrackPhases`）時，改由 `isRunwayTracking()`／`isFixedEyeTracking()`／`lookAtPose()` 鎖定並跟隨目標航機轉向。
- **後推拖車座標連動（`js/pushback.js`）**：`place()` 將拖車即時位置與航向寫入 `flight._tugPos = { x, z, yaw }`（於移除拖車時刪除），供 `tugPose()` 計算拖車視角；`scene-v2.html` 更新快取為 `pushback.js?v=perf23`。
- **場景光照與手機樣式快取（`js/airport-lighting.js`、`css/scene-mobile.css`、`scene-v2.html`）**：`scene-v2.html` 更新 `airport-lighting.js?v=runway-track4` 與 `scene-bootstrap.js?v=landscape-only1`，並配合 `css/scene-mobile.css` 橫直向提示與響應式調整；`airport-lighting.js` 維持手機端停用陰影貼圖與高畫質聚光燈陰影門檻（`!isPhone && q.shadow >= 2048`）及日間陰影快取。

## 最新進度摘要 任務入口、手機介面與音訊修正

### 交接狀態與下一步

- 最新完成：所有正式任務入口統一使用擬真場景，首頁畫質名稱移除「擬真」前綴；已完成四種入口的瀏覽器驗證與五項入口自動測試。
- 部署狀態：目前修改仍在本機工作目錄，尚未部署。
- 待驗證：部署後確認首頁選任務、帶 `?mission=…` 的直接連結、舊場景轉址及編輯器試玩；需實際確認完整 3D 地景、航機塗裝與手機操作。本次入口瀏覽器測試於 WebGL 建立前停止，不能作為完整場景繪製驗證。
- 擬真場景的位置、檔案容量與本次測試結果見下一節；先前手機工具列、雷達、航班提醒與音訊相關實機待驗證項目仍保留於各節。
- 本次已比對工作目錄中的程式差異，補齊先前更新並校正摘要中的舊描述。下方最新摘要代表目前行為，後文的經典／Ultra 雙入口、白點及舊工具列收合紀錄保留作為歷史，不代表現況。

### 直式下令回饋延長與未完成追查

- 成功下令且沒有後續選項時，原按鈕及已點選狀態保留時間由 0.5 秒延長至 1.5 秒，期間整組停用，之後返回進離場航班標籤。有後續指令或下令失敗時沿用原流程。修改位於 `js/airport-console.js`，尚未部署，最終 1.5 秒節奏待手機實機確認。
- AE102 的 N-D 至 06 跑道頭「沒有後續選項」追查曾依使用者指示停止，尚未完成手機直式完整流程驗證。已修正延遲原地等待造成的停止旗標問題，但不能視為此回報已完全解決。
- `dev/test-runway-entry.cjs` 原有四項隔離測試曾通過；後續新增的第五項測試用於驗證 01 任務完整流程，但測試 VM 缺少 `structuredClone` 而未通過，測試環境及完整流程仍待處理。不可將整支測試檔記為全部通過。

### 任務入口統一擬真場景

- 再次掃描正式入口，未發現仍載入經典場景的任務入口。首頁畫質選擇移除「擬真 ·」前綴，顯示自動、極致、平衡、輕量、行動。
- `node dev/check-mission-entry-browser.cjs` 在實際 Edge 驗證首頁選任務、首頁直接連結、舊 `scene.html` 連結及編輯器試玩四種入口，皆進入 `scene-v2.html`，載入 introductory 任務、五個航班及 AE102。測試使用場景診斷模式，在任務及介面初始化後、WebGL 建立前停止，未驗證完整 3D 繪製。結果在 `dev/generated/mission-entry-browser.json`。
- 擬真場景入口位於專案根目錄 `scene-v2.html`（41,789 bytes，約 40.8 KiB），資源分散於 `js/`、`css/`、`vendor/`、`viewer/` 及 `assets/`。包含入口 HTML 在內的 49 個直接引用檔案合計約 11.40 MiB；加上初階任務及實際選用的衛星圖約 12.05 MiB（精簡圖）或 17.11 MiB（完整圖）。此為未壓縮檔案容量，非記憶體或網路傳輸量，也非整個專案容量。
- 首頁任務選擇及帶 `?mission=…` 的首頁連結統一進入 `scene-v2.html`。首頁移除經典場景選項，畫質保留自動、極致、平衡、輕量、行動及可用的自訂設定。
- 任務編輯器試玩改用 `scene-v2.html?preview=1`，沿用瀏覽器內的試玩資料。`scene.html` 改為相容轉址頁，舊連結的查詢參數及 hash 會帶至擬真場景。
- `node --test dev/test-mission-entry.cjs` 五項通過，涵蓋首頁直達、各畫質任務連結、儲存畫質與選單、舊連結轉址及編輯器試玩。三支修改 JS 語法檢查通過。首頁與編輯器快取已更新，尚未部署。

### 雷達事件綁定與工具列手動收合

- 修正直式工具列搬移後雷達無法開啟。初始化現在從工具列搜尋雷達按鈕，涵蓋搬移到共用底框後的位置。
- 漢堡圖示改為展開／收合箭頭，展開後顯示向左的收合圖示。移除自動收合計時與雷達關閉時的自動收合，選單持續展開至使用者手動收合。
- 四項工具列回歸通過，另於實際 Edge 手機尺寸驗證搬移後的雷達面板開啟／關閉、關閉後選單仍展開及箭頭標籤。瀏覽器測試只載入實際工具列、樣式及面板事件，未載入 3D 航管場景。兩場景 console 快取更新，尚未部署，待實機確認。

### 工具列底框搬移後的樣式回歸修正

- 控制項移入共用底框後失去原 `.mobile-controls` 的 SVG 與按鈕排列樣式，造成快轉實心黑色及倍速文字錯位。已直接為底框內控制項補上水平 flex 排列、20px 線條 SVG 與固定對齊。
- `node dev/check-portrait-toolbar.cjs` 使用實際場景工具列、共用 CSS 與手機觸控尺寸在 Edge 渲染，確認快轉 SVG 無填色、圖示與文字垂直中心一致、按壓暫停鍵不位移。畫面在 `dev/generated/portrait-toolbar.png`。此測試只載入工具列，未載入 3D 場景；入口統一後測試來源已改為 `scene-v2.html`。
- 三項雷達收合回歸通過。兩個場景樣式快取更新，尚未部署，待手機實機確認。

### 直式工具列底框與雷達收合

- 指令紅燈移除邊框。左上暫停、倍速及展開工具改共用單一圓角背景，按壓取消向下位移，以減少切線與底框跳動。
- 此輪原先設定關閉雷達後收合，後續已改為完全手動收合：開啟與關閉雷達都保持工具列展開，直到點選收合箭頭。橫直式切換會將控制項放回對應容器。
- 三項工具列回歸與 console 語法檢查通過，兩個場景的樣式／console 快取已更新。尚未部署，待手機實機確認視覺及雷達操作。

### 航班提醒圖示置中與紅色燈號

- 直式標籤使用左右等寬剩餘欄及中間班號欄，聲波與指令燈號置中於班號右側剩餘空間。
- 可下令提示改為 6px 紅燈，以 1.4 秒週期淡入淡出。減少動態偏好時維持常亮。兩個場景的樣式快取已更新，尚未部署，待手機實機確認。


### 最後進場減速與直式滑行選單

- ILS 06／24 及目視 06／24 進入最後接地航段後移除減速選項。較早下達的減速只調整前段路徑，若指令延遲至最後航段才生效，維持最後航段速度。塔臺重飛選項仍依原流程提供。
- 直式滑行道選單恢復每列三格。路線選項與返回鍵依序排列，取消返回鍵固定在最右欄的設定。選取路線後的確認按鈕仍置於第二列第一格。
- `node --test dev/test-final-approach-speed.cjs` 六項通過，session 語法檢查通過。兩個場景的 CSS／session 快取已更新，尚未部署，待手機實機確認選單排列。

### WebGL 環境遺失與恢復處理

- 使用者截圖記錄 ANGLE／D3D11 RasterizerState 配置錯誤及 `GL_CONTEXT_LOST_KHR`。失效後原有 CPU 備援只繪製簡化航機，會出現地景消失、飛機缺少塗裝的畫面。尚待原裝置確認 GPU／驅動錯誤觸發條件。
- 現在 context lost 會暫停模擬並重設時間基準，擬真畫質降至 Lite／Mobile，停用自適應升級。恢復後保留暫停，提示使用者按繼續。
- 恢復處理等待 Three.js 完成同一事件，再清除應用層陰影快取、降低繪圖像素上限並重新上傳有來源資料的 Canvas／圖片貼圖。畫質調整會記入目前畫質設定，可從畫質視窗重新選擇。
- `node --test dev/test-webgl-recovery.cjs` 四項通過，涵蓋中斷暫停、恢復順序、失敗重試及貼圖／陰影重設。三支修改程式語法檢查通過。兩個場景快取已更新，尚未部署，待原裝置及實際 GPU context loss／restore 複驗。

### 可下令提醒只計算主要操作

- 航班列可下令提醒改以主要操作清單判定。僅剩減速、重飛、原地等待、等待起飛、盤旋或高度調整等選項時，不顯示提醒；目前提醒樣式為無邊框紅色淡入淡出燈號，取代此輪早期白點。
- 放行、後推、滑行、進跑道、起飛、移交、進場許可、落地、滑回機位及離場交接等操作仍顯示提醒。已原地等待的航班可用「繼續滑行」時也會提醒。
- 七組指令分類檢查及 console 語法檢查通過，兩個場景快取已更新。尚未部署，待手機實機確認。

### 直式航班標籤加寬與水平捲動

- 航班標籤依截圖回饋再縮至固定 84px，空間不足時以水平溢出顯示下一張的一部分。採水平觸控捲動與鄰近吸附。
- 班號置中，左右剩餘空間等寬，紅燈與聲波置中於右側剩餘空間，提醒切換時班號位置保持穩定。
- 選取航班、航班轉移進離場分類或版面寬度改變時，自動將所選標籤捲入可視範圍。平常畫面更新保留使用者的水平捲動位置，操作區關閉後再處理先前隱藏的航班列。
- 四項自動捲動回歸及三項跑馬燈回歸皆通過，console 語法檢查通過。兩個場景的 CSS／console 快取已更新。尚未部署，待手機實機確認字體、溢出提示與觸控滑動。

### 直式跑馬燈同步通話與模擬時間

- 直式訊息原先採固定像素速度與至少 4 秒動畫，造成短通話播放過慢，時間加速時仍維持原速。現在使用通話的 `dur` 與事件精確 `simTime`，由 `game.time` 控制動畫進度，倍速及暫停同步生效。每則播放一次並停留末端。
- 事件序號加入動畫識別，同文字的新通話會重新播放。版面寬度改變時按原通話時間恢復進度。兩個場景的 console／session 快取版本已更新。
- `node --test dev/test-portrait-marquee.cjs` 三項通過，涵蓋通話結束、倍速切換與暫停、重複通話及尺寸變更。console／session 語法檢查通過。尚未部署，待手機實機確認視覺節奏與選項時序。

### AE102 在 D 等待點後回滑停止的時序修正

- 已重現接近滑行終點時下達「原地等待」，延遲指令在抵達 D 後將 `held` 設為 true，接續回滑雖建立路線仍停止的情況。原地等待現在只在 taxi／parking 階段生效，進跑道許可會清除前段滑行的停止旗標。
- `node --test dev/test-runway-entry.cjs` 四項通過，涵蓋正常回滑、終點前延遲等待、既有停止旗標及途中等待。已更新兩個場景的 session 快取版本。本次重現仍可取得塔臺起飛選項，使用者所述「沒有後續選項」尚待手機完整流程複驗。修正尚未部署。

**部署狀態：以下整理的手機介面與音訊修正尚未部署。** 驗證結果沿用文末各輪紀錄，本次僅整理交接文件。

### 手機介面目前行為

- 任務選擇頁開啟說明時隱藏並停用背景列表，關閉後恢復。手機說明及選擇按鈕為 18px，長內容可在視窗內捲動。
- 經典與 Ultra 共用 `css/scene-modals.css`，統一任務說明、設定、畫質、放大雷達與結算視窗。遊戲內任務說明目前保留任務名稱、說明、提示及「任務開始」，正文為 16px。天候與建議跑道區、簡報小標及返回任務選單按鈕已移除。
- 直式頻道訊息從右側滑入一次後停留，重複更新沿用既有動畫。成功下令且沒有後續選項時，保留原按鈕文字及整組選項並停用約 1.5 秒，再返回航班列表。
- 直式滑行指令每列三格，路線與返回依序排列，返回鍵不固定最右側。選取路線只預覽，第二列第一格提供單格寬琥珀確認按鈕，點擊確認後送出指令並恢復原視角。
- 航班列固定 84px、不壓縮，班號置中，右側剩餘空間置中顯示通話聲波或 **6px 無邊框紅色淡入淡出燈號**。超出可水平滑動，選取航班自動捲入。提示僅套用手機直式，依航班實際席位、頻道狀態及主要操作判定；減少動態偏好時停止動畫。
- 鏡頭內的航班標籤移至航機附近並附指引線，離場薄荷綠、進場橘黃，標籤受畫面邊界限制。機型大小與外型設定統一由 `fleet-variants.js` 管理，任務攜帶 `modelSettings` 快照並優先套用。直式視角 1 大型倍率 30、小型 36，桌機與手機橫式為 22。
- 地面雷達已重整跑道、滑行道、機位及航班標籤，依中心線建立等寬跑道與垂直端線。六個機位號碼置於航廈輪廓內，滑行道字母顯示於路線之上。

### 音訊恢復目前行為

- 支援 `AudioContext` 的 `interrupted`／`suspended` 恢復，返回前景及 `pageshow` 時重試，並在捕獲階段的觸控與可信操作中再次嘗試。
- 加入並行恢復去重、卡住請求重試及診斷紀錄。互動時重新讀取 `document.hidden`，靜音狀態維持停用，解除靜音後可重試恢復。共用入口版本為 `mobile-resume39`。

### 已記錄的本機驗證

- Chrome 的 375×556、390×844、667×375 與 1280×720 測試涵蓋不同輪次的經典／Ultra 視窗範圍、捲動、任務開始、設定暫停／關閉及畫質操作，相關紀錄顯示通過。
- 直式實際放行與後推流程已檢查指令停用、延遲返回、路線預覽、拖曳縮放及確認後視角恢復。航班提示曾驗證進場通話、離場可下令及忙碌時提示消失。
- 機型分類已透過測試檔案介面驗證儲存重載、任務匯出解析及任務設定優先，測試後還原設定。原生檔案選擇與授權視窗仍待人工操作驗證。
- 音訊以 Chrome 實際 `AudioContext` 搭配模擬前景、`pageshow` 及觸控事件，確認 `suspended` 恢復、靜音維持及解除靜音恢復。該環境允許自動播放。
- 地面雷達以實際 Canvas 和測試航班檢查圖面、標籤、端線與點選座標。白點改色、提示限直式、確認按鈕等寬及任務說明最後精簡之後，文末尚無涵蓋全部最終修改的完整回歸紀錄。

### 尚未部署與待實機驗證

- **尚未部署**。後續部署須包含擬真入口、舊入口轉址、首頁、編輯器、共用腳本、樣式及快取版本更新，不再將經典場景當成獨立任務入口。
- **手機介面待實機驗證**。檢查橫直式切換、長文捲動、視窗操作、訊息隨模擬時間與倍速同步、1.5 秒下令回饋、三欄滑行預覽與確認、工具列手動收合、雷達開關，以及 84px 航班標籤／無邊框紅燈／聲波與左右滑動的顯示。
- **iPhone 音訊待實機驗證**。涵蓋背景切回、鎖屏解鎖、來電中斷、橫直式切換、靜音與解除靜音，確認系統 `interrupted` 後的恢復及實際可聽輸出。
- 補做最終手機介面與音訊的完整流程回歸，並記錄裝置、瀏覽器、版本及部署狀態。地面雷達與最新鏡頭倍率仍待完整 3D 及手機實機確認。

## 2026-12-23 手機直式航班標籤

- 航班標籤從鏡頭左上移至航機附近，以細指引線連接航機，維持 11px 字體、21px 高度及窄色條。標籤超出上緣時改放航機下方，左右限制於畫面內。
- 左側色條與指引線依航班類型配色，離場薄荷綠、進場橘黃色。
- 更新共用 js/airport-3d.js 及兩個場景入口的快取版本。手機實機畫面尚未驗證。

## 2026-12-22 上午 地勤模型與動作更新

- 本機上午 08:27 至 08:30 更新了牽引車與引導員模型、連動程式和兩個場景入口。工作區沒有 Git 紀錄可供比對，以下依現行程式與檔案時間整理。
- `js/tug-model.js` 與 `js/marshaller-model.js` 提供模型資料。`js/pushback.js` 共用模型讀取與手臂骨架綁定，駕駛的手臂隨操控部件移動，頭部隨轉向擺動並眨眼。
- `js/marshaller.js` 讓引導棒隨上臂與前臂動作，頭部隨來機距離調整俯仰。現行程式在多段進位路徑維持雙臂平伸，最後一段才執行招引、減速與停止動作。停妥後維持停止姿勢 18 秒再收棒，最多顯示 20 秒。
- `scene.html` 與 `scene-v2.html` 均載入兩個模型檔。模型檔和引導程式的快取參數為 `rig1`，後推程式為 `rig2`，取代下節所列的舊參數。
- 本機執行 `node dev/ground-check.cjs` 通過 96 組離場及 96 組到場，鼻輪取樣皆未超出標線。本次未在瀏覽器複驗地勤人物動作、解鉤回程及停機引導。

## 2026-12-21 至 2026-12-22 機坪後推、牽引車回程與停機引導

### 後推與牽引車回程

- **後推轉向**（`js/airport-session.js`、`js/pushback.js`、`js/airport-lighting.js`）。直線後推時，牽引車、牽引桿與機身對齊。入彎後，鼻輪依路徑切線轉向，牽引桿在車端接頭擺動並持續接在鼻輪上。以接頭的位移推算牽引車車身角度，讓固定車軸沿車身中線滾動，前輪依移動方向轉動，改善彎中的橫移。
- **解鉤與回程**（`js/pushback.js`）。牽引桿暫留在機鼻旁，牽引車先短距離倒離機鼻，再短停並將牽引桿切換至車尾掛點。接著由車頭帶入彎道，前進駛回機坪。搬桿以停頓及掛點切換呈現。
- **操作參考**。[Bristol Airport 航機後推程序](https://www.bristolairport.co.uk/media/3qbnrte3/brs-osi-go-017-aircraft-pushback-procedures-version-i.pdf) · [斯里蘭卡民航局機坪作業安全手冊](https://caa.lk/images/pdf/guidance_material/subject_specific/Airside_operation_safety_Manual_3rd_edition_2024_-_SLCAP_2100.pdf#page=63)

### 停機引導

- **站位與轉向**（`js/marshaller.js`）。引導員面向來機，站在靠航站的機位中線上，並依各機型的鼻輪停止位置保留空間。航機轉入機位時，依飛行員視角用對應側的棒招引，另一側手臂平伸。
- **直進與停止**。參考金門機場華信 ATR 72-600 的停妥影片，航機沿中線直進時雙棒同步向上招引，接近停止點時放低雙棒，停妥時於頭頂交叉並維持 18 秒。[金門機場停機引導實拍](https://www.youtube.com/shorts/lgJibKtwoNg) · [ICAO 地面引導手勢圖解](https://recursosdeaviacion.com/wp-content/uploads/2025/05/eawm_general.pdf#page=1138)
- **場景載入**。`scene.html` 與 `scene-v2.html` 同步更新，牽引車及引導員腳本的快取參數分別為 `towbar4` 與 `turn3`。

### 驗證狀態

- 在 Edge 的完整場景各跑完一次 B737-800 朝東、朝西後推，從俯視角檢查入彎和回正。另以半透明機身近拍和程式取樣確認牽引桿與鼻輪接合。
- `node dev/ground-check.cjs` 通過 96 組離場和 96 組到場，鼻輪取樣皆在標線範圍內。
- 以程式檢查雙向回程的行駛方向、引導員站位、手勢切換及停止姿勢維持時間。回程與停機引導的最後調整尚待完整場景目視確認。

## 2026-12-19 凌晨：夜景照明、進離場物理與場景細節修正

本節記錄 `2026-12-17` 深夜至 `2026-12-19` 凌晨於 `scene.html`、`js/airport-session.js`、`js/airport-console.js`、`js/airport-3d.js`、`js/airport-lighting.js`、`js/airport-details.js` 與 `js/airport-site.js` 的更新（本機未安裝 `node`，故尚未重跑自動化測試）。

- **行動端畫質平衡與貼圖上限（`scene.html`、`js/airport-lighting.js`、`js/airport-3d.js`）**：
  - 透過 `makeCanvasTex()` 將全平台 `4096×2048` 塗裝／遮罩貼圖統一縮放至上限 `2048px`（手機端 `1024px`）並即時釋放暫存 2D Canvas 記憶體；`vergeMask` 統一為 `2048×512`。
  - **iPad / 平板**恢復 Retina `dpr`（上限 `2`）、開啟 MSAA 抗鋸齒、`1024` 陰影貼圖與 `anisotropy = 4`；**手機**維持 `dpr <= 1.35`、關閉 MSAA 與陰影。
  - `scene.html` 快取版本參數更新為：`airport-session.js?v=mobile17`、`airport-site.js?v=mobile16`、`airport-lighting.js?v=mobile16`、`airport-details.js?v=mobile16`、`airport-3d.js?v=mobile10`、`airport-console.js?v=mobile4`。
- **管制席選項與雷達互動（`scene.html`、`js/airport-console.js`、`js/airport-3d.js`）**：
  - `.action-list` 恢復為一排兩欄（`grid-template-columns: repeat(2, max-content)`，滑行道 `A/B/C/D` 維持 `cols-4`）。
  - 離場完成（`phase === 'departed'`）航機於 TMA／SMR 雷達上維持可顯示提示資訊並點選切換視角。
- **夜景月光、ATR 72-600 夜間燈光與機場燈效（`js/airport-lighting.js`、`js/airport-3d.js`）**：
  - 調高 `night` 月光方向光強度（`0.16`、`0x9bbce6`）、環境光（`hemiI: 0.068`）與曝光度（`0.92`）。
  - 為 ATR 72-600（`uni`／`mandarin`）加上兩側 25 對客艙窗夜光 `emissiveMap`，並依實機 T 型尾翼於水平尾翼下緣前緣加入雙側 `SpotLight`（`0xfff2df`）照射垂直尾翼標誌。
  - `js/airport-3d.js` 的 `pt()` 補上 `f.pitch` 旋轉，並改從各機型 `cleanMesh` 讀取真實頂部閃燈 `af._beaconPos` 與翼尖航行燈 `af._navPos`，修正紅燈偏移及翼尖紅燈誤疊於機背的問題。
  - 提高近距離機場燈泡光暈上限至 `26 px` 並加上 `nearBoost`，同時對遠距藍色滑行道燈（`taxiFade`）與塔臺障礙燈（`obsFade`、`ptHalo` 距離縮放／透明衰減）做距離衰減，避免遠看機場過暈或外海看到巨大紅光團。
  - 地面材質加入分層 `polygonOffset`（地形 `+4`、草地 `+2`、鋪面 `-1`、跑道 `-2`、標線 `-4`）並將高空（`camY > 12`）`nearD` 係數提升至 `0.28`，消除起飛飛遠後回看跑道的 Z-fighting 閃爍。
- **進離場軌跡、滾轉傾角與場內標誌尺寸（`js/airport-session.js`、`js/airport-site.js`、`js/airport-lighting.js`、`js/airport-details.js`）**：
  - 移除 `targetPitch` 對 `accelSmooth` 的強制壓低（`.12`），消除過 `750 ft` 轉向時的機鼻下壓頓挫。
  - 調升協調轉彎 `bankGain`（噴射機 `4.8`、螺旋槳 `3.8`、`maxBankStep = .32 * step`）並收斂 `goAround()` 轉向 `SANDY` 的控制點（RWY 06 `[4600, rx(4600)]`、RWY 24 `[-2800, rx(-2800)]`），讓離場與重飛轉彎傾角更貼近真實（約 `16°–25°`）。
  - `vis06`／`vis24` 南側目視進場高度調整為 `1850 → 1600 → 1350 → 1080 → 820 ft`（約 `3.0°` 下滑道），修正東側來機進 `vis24` 時的急右大迴轉並加入弧線切入點 `entryCtrl`；`flare` 改為 `p > .94` 起 `(1 - fp) * (1 - .45 * fp)` 減輕末段下沉感。
  - 千呎牌縮小至 `0.35 × 0.35 × 0.06`（牌面 `0.32`、中心高 `0.245`）；跑道等待牌與滑行道方向牌縮小至高度 `0.22`（寬 `3.6`／`3.8`／`7.6`）並往外側移離中心線（`x + 26.5`、`x - 26`、`z = 421`）以確保翼尖淨空。

## 2026-12-17 晚間：行動裝置觸控、效能降載與檢視器變體

本節補充 `2026-12-17` 晚間於 `scene.html`、`js/airport-3d.js`、`js/airport-lighting.js`、`js/airport-session.js` 與 `viewer/hangar.js` 的後續更新（未重跑下方較早之自動化驗證）。

- **行動裝置響應式 HUD（`scene.html`）**：新增 `@media(max-width:1080px)`、`@media(max-width:768px)` 及橫向短螢幕 `@media(max-height:520px) and (max-width:960px)` 佈局規則，調整 `.hud-top`、`.hud-right`、`#radar-view`、`.strip`、`.action-list` 與 `.comms-panel` 尺寸與排列，並設定 `#view,#lit-scene{touch-action:none}` 避免瀏覽器預設捲動干擾。
- **多指觸控與雙指縮放（`js/airport-3d.js`）**：改以 `pointers` Map 追蹤多點觸控，支援單指旋轉／平移與雙指捏合縮放（`pinchDist`）；手機裝置（`isPhone`）將畫布 `dpr` 上限設為 `1.35`（其餘裝置維持 `2`）。
- **行動端 WebGL 降載（`js/airport-lighting.js`）**：新增 `isIPad`、`isPhone`、`isTablet`、`isMobile` 判斷。手機端停用陰影（`renderer.shadowMap.enabled = !isPhone`、`sunLight.castShadow = !isPhone`、`light.castShadow = !isPhone`）、將 `texMaxW` 降為 `1024`、`tex.anisotropy` 降為 `1` 並限制 `useDpr <= 1.35`；平板／手機陰影貼圖尺寸為 `1024`。`scene.html` 同步更新 `mobile*` 快取版本參數。
- **模型檢視器變體切換（`viewer/hangar.js`）**：新增 `variant` 下拉選單與 `FleetVariants.list()`／`selectedVariant()`，支援於檢視室切換機型變體及透過 `?variant=` 查詢參數指定。

## 2026-12-17 航管邏輯、進離場航線與場界調整

本節記錄 2026-12-17 在 `js/airport-session.js`、`js/airport-lighting.js` 與 `js/airport-details.js` 所做的修正。

### 高度管理與無線電指令時序（`js/airport-session.js`）

- **離場限高與盤旋高度平滑過渡**：`climb3000`、`climb6000`、`release` 及 `altSPICA*`、`altSANDY*` 改以 `_altManaged` 追蹤實際高度 `prevZ`，依機型速率（噴射機爬升 `60` 呎/模擬秒、下降 `50` 呎/模擬秒；螺旋槳機爬升 `45` 呎/模擬秒、下降 `40` 呎/模擬秒）平滑爬升／下降至目標高度，並同步修正 `targetPitch`，解決解除 3000 呎限高或接續離場時高度單幀跳變的問題。
- **指令延遲至管制員講完執行**：於 `say()` 記錄 `f.instEnd`，在 `tick()` 加入 `f.pendingActs` 佇列（並於 `goAround()` 及返程整備重置時清空）。將 `holdGround`、`ils`、`ils24`、`holdSpica*`、`holdSandy*`、`altSPICA*`、`altSANDY*`、`slow`、`climb3000`、`climb6000`、`release` 改為至少等管制員通話結束（`f.instEnd`）後才實際生效。
- **盤旋隔離警戒容錯**：兩架航機於同一等待點（`SPICA` 或 `SANDY`）盤旋且指定高度差 `>= 1,000 ft` 時，空中接近警戒垂直門檻放寬為 `850 ft`（其餘為 `950 ft`），避免標準 `1,000 ft` 隔離因浮點誤差誤觸警告。

### 進離場、重飛與盤旋航線（`js/airport-session.js`）

- **離場爬升與轉向規定對齊**：依 RCBS CAA eAIP 規定，RWY 06（CUBON 1A）與 RWY 24（CUBON 1B）離場皆調整為通過 `600 ft` 後於 `750 ft`（`x = 2250`／`x = -650`）開始轉向，並提高前段爬升高度以符合 `6.8%`（`414 ft/NM`）至 `2,000 ft` 的最低爬升梯度。
- **RWY 24 進場下滑道與落地拉平**：將 `ils24` 的 `fap24` 調整至 `[5650, rx(5650), 1380/sceneFeet]`（距接地點約 `4.18 NM`），使最後進場下滑角由原本 `4.38°` 修正為標準 `3.11°`（對齊真實 `3.1°`）。另將落地拉平（`flare`）起點由 `p > 0.78` 延後至 `p > 0.955`（並同步調整 `targetPitch` 至 `smooth(.93, .99, p)`），避免進場最後階段過低貼近跑道頭指示燈。
- **消除轉向切線折角**：修正 RWY 06／24 離場、ILS 06 切入 `SKIRT`、ILS 24 切入 `fap24` 及雙向重飛（`goAround`）的貝茲控制點，使進出跑道軸線 `rx(x)` 的銜接誤差降至 `0°`，消除轉彎晃動。
- **盤旋圈尺寸實務化**：`spicaHoldLegs` 與 `sandyHoldLegs` 由 `R = 1.1 NM`、`L = 2.8 NM` 調整為 `R = 1.25 NM`、`L = 4.0 NM`（總長約 `6.5 NM`、寬 `2.5 NM`），貼近 14,000 ft 以下標準 1 分鐘等待圈比例。

### 跑道標誌與場界（`js/airport-lighting.js`、`js/airport-details.js`）

- **移除 06 迴轉區千呎牌「8」**：`js/airport-lighting.js` 於 RWY 06 方向（`dir > 0`）略過 `n === 8`，移除位於 06 迴轉區阻擋路線的千呎剩餘距離牌。
- **24 跑道頭圍籬改為巡場便道**：`js/airport-details.js` 將東側繞過 24 跑道頭的路段拆分為 `east`，保留平鋪巡場便道，3D 圍籬立柱與橫桿僅沿南側海岸線 `p` 繪製，與 06 跑道頭便道一致。
- **千呎牌尺寸與跑道左側調整**：`js/airport-lighting.js` 將剩餘距離千呎牌改置於各起降方向視角的**左側**（`z = 544.3 - x * 0.0062 - dir * 35`：06 跑道放北側、24 跑道放南側），並將燈箱尺寸由 `0.65` 調整為 `0.45 × 0.45 × 0.07` 場景單位（牌面 `0.42`、中心高度 `0.30`）。

### 管制條 UI、指令選單與跟隨視角（`scene.html`、`js/airport-console.js`、`js/airport-3d.js`）

- **管制條改用 ICAO 代碼與預定時間**：`js/airport-console.js` 依各航班 `p.route` 動態轉換顯示中文城市與對應 4 碼 ICAO 膠囊徽章（`RCSS`、`RCKH`、`RCMQ`、`RCKU` 等）；中間欄於離場尚未放行（`gate`）時顯示 `待放行`、取得等待點後顯示 `06/D` 等，下排加入 `ETD`/`ETA`（起降後轉為 `ATD`/`ATA`）模擬時間。
- **單欄指令列與跟隨視角右移**：`scene.html` 將 `.action-list` 改為單欄直排（高度維持 `40px` 與管制條切齊，`cols-4` 短代碼橫排保留）；`js/airport-3d.js` 在桌面寬度（`w > 768`）下將視角 1、2 的跟隨攝影機焦點往左平移最多 `min(w * 0.085, 130)` 像素，讓飛機落在畫面偏右位置以避免被左側選單遮擋。

### `ILS 24` 對齊、南側目視進場與姿態平滑（`js/airport-session.js`、`js/airport-console.js`）

- **24 跑道進場改稱 `ILS 24`**：統一將原 `RWY 24`／`Runway 24 approach` 按鈕、管制條與陸空通話改為 `ILS 24`（`ILS Runway 24 approach`），對齊真實 RCBS `ILS RWY 24`（`ICSY`）。
- **新增 `06 / 24` 南側目視進場與天候限制**：新增 `vis06`（`目視 06 進場`）與 `vis24`（`目視 24 進場`），依 RCBS AD 2.24「北側禁止盤旋」原則沿跑道南側（海側約 `1.8 NM`）切入短五邊接地，管制條顯示 `VIS 06`／`VIS 24`；透過 `canVisualApproach()` 限制僅於能見度良好之日間／黃昏模式（`morning`、`crosswind`、`dusk`）提供，`fog` 與 `night` 模式隱藏。
- **空中姿態與轉向平滑化**：`js/airport-session.js` 新增轉向率低通平滑 `f._turnRate`、調降空中最大轉向率至 `0.24 rad/s` 與目標滾轉增益 `Math.atan(f._turnRate * 2.4)`（滾轉角速度上限 `0.26 rad/s` ≈ `14.9°/s`），並降低低空陣風晃動振幅；`air`/`missed`/`departed` 俯仰判斷改為幀率無關的垂直速率 `vsFps`。

### 本輪驗證狀態

- 已透過 `node --check` 驗證 `js/airport-session.js`、`js/airport-console.js`、`js/airport-lighting.js`、`js/airport-3d.js` 語法全數通過。
- 已執行 `node dev/ground-check.cjs` 驗證 96 組離場與 96 組到場地面路線通過（`out: 0`）。
- 已執行航線與姿態模擬審計（含 `ILS 06`、`ILS 24`、`VIS 06`、`VIS 24`、06/24 起飛與 `SPICA`/`SANDY` 盤旋），全數航線最大滾轉角速度皆控制在 `14.9°/s` 以內，且天候門檻 `morning: true`、`fog: false`、`night: false` 符合預期。

## 2026-12-16 場景、夜間燈光與視角操作更新

本節記錄目前工作區狀態。下方較早的原版／新版選單及驗收紀錄須依本節更新判讀。

### 航廈與環境

- 遊戲固定使用 `viewer/exterior.js` 新版航廈、兩座塔台及西側軍用航站。設定頁移除航廈選擇，遊戲移除原版航廈、空橋、塔台與附屬地勤車輛。
- 舊航站可由 Git 取回，另存 `dev/archive/airport-site-original.js`，封存檔不參與遊戲載入。
- 移除原版時曾漏掉三處 `terminalGroup()` 呼叫，導致場景建構中斷、樹木未生成，現已修正。
- 使用實際地形及 OSM 資料重新建構，八區樹林、場外林地、海岸林帶、道路、地面標線、燈具、風向袋、ILS 天線、雷達及太陽能板均有生成，無無效座標。此為程式檢查，修復後未另做遊戲目視驗收。
- 草地與鋪面交界增加不規則草色、土色過渡，維持平坦。軍用航站標語及國旗對齊高度。地面環視增加最低仰俯角限制並調整近裁切距離。

### 日照與夜景

- `kinmenMinutes()` 統一面板時間及太陽方向。一般情境由 09:20、黃昏由 17:33、夜間由 21:00 起算，光照及陰影隨遊戲時間變化。
- 跑道邊燈依 RCBS AD 2.14 調整為約 60 公尺間距，區分雙向燈色。06 為 720 公尺 SSALR、右側四燈 PAPI，24 為 420 公尺 MALSF。PAPI 紅白燈依相機角度變化。
- 燈具加入底座、短支架及燈罩，交叉口採嵌入式外觀。燈具及光點共用 `fieldLights` 座標，光點參與深度測試。尺寸及部分排列仍為視覺推估。
- 參考 `_Data/photo/跑道燈.jpg`、`夜間01.jpg`、`夜間02.jpg`，壓低地面及海面夜間反光，縮小遠燈光暈，機坪照明對齊燈桿並增加航站前方補光。
- 已用 Edge 軟體 WebGL 實際渲染 06 進場及兩側空拍，調整後圖片為 `dev/night-after-0.png`、`dev/night-after-1.png`、`dev/night-after-2.png`，該輪不屬效能驗收。
- 後續增加金城、金湖建築的零星暖色窗燈，滑行道藍燈亮度及光暈各增加約 25%。新版航廈與塔台部分窗格加入室內燈光，航空站招牌及登機門號碼可於夜間自發光。這些後續修改僅做程式檢查，未再截圖。

### 滑行道標誌與場界

- 跑道等待牌改為雙面，進跑道側顯示滑行道及跑道編號，脫離側保留黃底黑色雙實線、雙虛線的跑道邊界圖案。
- 依遊戲路線新增八組出口位置及方向牌。標示 A／B／C／D、N、TERMINAL、APRON 與箭頭，A 出口向左，B、C、D 向右。位置牌黑底黃字，滑行道方向牌黃底黑字，目的地牌黑底白字。
- 依 [FAA 標誌指南](https://www.faa.gov/airports/runway_safety/publications/Pilots-Guide-Airport-Signs-Markings.pdf) 區分用途。內容與位置依遊戲路線推估，未確認與金門現場逐一相符。
- 06 端衛星圖窄帶推估為巡場道路，移除該段突兀高圍籬並保留轉彎窄路，實際圍網尚未核實。
- 後續可核對加強型滑行道中心線、跑道側出口方向牌、滑行道實／虛邊線及跑道剩餘距離牌，尚未全部實作。

### 後推與視角

- 後推偏線源於機身中心彎道與標線的橫移距離不同，且未納入鼻輪位置。現依機型鼻輪至機身中心的距離計算轉向，並共用 `standBend` 標線尺寸。
- 修正當輪執行 `node dev/ground-check.cjs`，四種機型、六個機位、雙向跑道，共 96 次離場及 96 次到場通過。後推偏離樣本由 36,464 降至 0，最大偏移由 15.84 降至約 0.033 地圖單位。此為當輪結果，後續外觀修改未逐次重跑。
- 視角 5 曾試作斜俯視，依最新要求已恢復最初的正上方全場俯視。
- 選擇滑行、機位或進入跑道路徑前記住原視角，切至視角 5；指令成功送出後恢復原視角。指令失敗時保留待恢復視角。語法及操作邏輯檢查通過，最後一輪操作尚未遊戲目視複查。

## 2026-12-15 場景跨環境進度核對

- 依目前磁碟程式與提交 `c677a68`、`23cd774` 核對。共用模型檢視室已搬至 `viewer/`，入口 `viewer/index.html` 檢視航機、`viewer/terminal.html` 檢視場景，頁首可切換。下方 `fleet-viewer/` 路徑為歷史紀錄。
- 航廈共用模型為 `viewer/exterior.js` 的 `kinmenExterior()`，遊戲 `scene.html` 已載入。設定與工具保留「航廈外觀」原版／新版試用選單，HTML 預設仍為原版。新版隱藏舊航廈、舊塔台及既有地勤車輛群組，採用共用模型的航廈與塔台。
- 外觀已包含航廈立面、登機廊道與新舊兩座塔台。西側另由 `westApronBuildings()` 建立機棚與建築，遊戲以獨立群組放置並略過對應舊建築。場景資源版本目前為 exterior `west12`、lighting／landscape `west11`。
- 空橋已由先前的固定收合版進展為航班連動。`airport-session.js` 提供 `bridgeStand()`、`bridgeExtension()`，`airport-lighting.js` 以機體左前門位置計算接橋目標，驅動共用模型的空橋。支援表含 B737-800、A321-200、MD-82；伸縮時間 6 秒、卸客停留 40 秒，後推會等待空橋收回。此為目前程式邏輯核對，尚未重新驗收所有機型停靠與穿模。
- 最新清理提交已移除根目錄場景檢視截圖、舊材質對照頁及 `js/b738-glb.js`，保留 `dev/material-review/report.json` 等摘要。下方指向已移除對照頁或工具的內容僅供歷史參考。
- 本次僅核對程式、入口與提交紀錄並更新文件，未重新執行瀏覽器、FPS、完整任務及空橋動態驗收。後續應確認 1、2 號空橋對接／收回、3～6 號廊道與停機間距、新舊塔台及西側建築的日夜視角。
- Git 索引目前呈現大量同路徑「已暫存刪除」與「未追蹤」並存，不能直接視為實體檔案已刪除。本次未調整索引或其他環境修改，僅寫入本文件。

## 2026-12-14：接手狀態補充（A321 v2、材質及驗證）

### A321-200 v2 技術驗收與版本判讀

- 目前工作區已有多階段機鼻、機身、翼根、機翼、尾翼、起落架、操縱面及長榮塗裝改善，正式模組為 `js/aircraft/a321-200/a321-200.js`；建構順序由 `dev/a321/build-module.cjs` 管理。不要執行歷史階段的建構指令後直接當成最新版交付。
- 2026-12-13 最新技術驗收見 [最終技術驗收與機隊容量](dev/a321/final/report.md)。其結論為全白全細節模型通過該輪清理與保留檢查，可凍結外型及動畫；較早的 `release/report.md`「暫緩正式定版」及頂層 README「全白檢查版」是不同階段紀錄，須搭配 final 報告判讀。本次未重新執行整套驗收，不代表今日程式已再次通過。
- final 報告記錄固定網格退化三角形清理至 0、收輪翼根三面共邊由 2 降至 0，並比對有效幾何與動畫資料保留。645 組控制面角度、三組起落架各 41 個位置及 27 組聯動姿態未檢出報告範圍內穿插；並非窮舉所有連桿、避震及轉向狀態。
- 既有三視圖輪廓重疊率為側面 98.75%、正面 92.88%、俯視 97.19%；正面仍有較大差異。這是指定投影方法的結果，不代表全機逐面相同。兩具風扇目前依指定的 CFM56-5B 視覺配置為每具 36 葉，參考機實際引擎子型未被確定。
- final 報告含 Intel Iris 5100／Edge ANGLE D3D11 的實際 WebGL 多機測試，未新增 LOD；1080p 多機仍有限制。其 FPS 僅適用當時裝置、鏡頭及測試負載，不能當作完整遊戲最低效能保證。

### 共用塗裝材質反光

- `js/airport-lighting.js` 的三處貼圖塗裝材質入口已改用 `roughness=.65`、`metalness=.02`，降低原 `.36`／`.16` 設定的反光；目前白色琺瑯材質也使用 `.65`／`.02`，與一般金屬或玻璃材質分開。
- 既有 [材質對照頁](dev/material-review/generated/index.html) 與 `validation.json` 記錄當輪三處塗裝參數調整、幾何相同及 A321 v2／B737 的同鏡頭 WebGL 對照。該報告為先前版本的驗證，不應直接套用其整檔雜湊與「只改三處」結論到此後所有變更；本次僅核對目前參數，未重跑對照工具。
- 此調整處理高光強度與範圍，不能代替機身曲率、接縫與法線修正；也不代表所有機型材質均已目視驗收。

### 目前入口與本次檢查

- `index.html` 為任務選單，`scene.html` 為遊戲場景，`mission-editor.html` 為匯入／編輯／匯出任務與自訂塗裝的入口；機隊檢視室為 `fleet-viewer/index.html`。舊劇情工作台與根目錄工具指令僅作歷史參考，以目前檔案及 script 引用為準。
- 機隊檢視室目前透過 `assets/geometry-core.js`、`model-loader.js` 及 `js/aircraft/` 的機型模組載入模型，已不是早期直接載入單一 `airport-geometry.js` 的配置。新增或修正模型時須同時檢查遊戲 runtime 與機隊檢視器，不能只改歷史 source 副本。
- 本次環境已找到可執行的 Node.js。執行 `node --check` 檢查 `js/airport-audio.js`、`js/airport-console.js`、`js/fleet-paints.js`、`js/mission-editor.js`、`js/fleet-paint-editor.js`、`js/aircraft/a321-200/a321-200.js`，六支皆通過。這僅是語法檢查，未執行行為測試、瀏覽器或音訊驗收。
- `assets/audio/bgm.mp3` 目前不存在；配樂載入介面已實作，不能描述為已有可播放的背景音樂。

### 後續驗收

- 以目前程式重跑 A321 v2 的 final 檢查與所需 WebGL 對照，核對 source／runtime／機庫一致，並確認真實長榮塗裝與白模的驗收範圍不同。
- 驗證音效總開關與配樂開關、音訊解鎖、暫停／背景分頁、無線電避讓、得扣分與警告觸發；取得配樂音檔後另驗證載入及失敗行為。
- 驗證任務匯入、格式檢查、匯出、自訂塗裝持久化及遊戲／機庫可用組合；舊航管回歸與 MD-82 收放重建仍依下方限制追蹤。

## 2026-12-14：音效系統擴充與近期入口整理

本節依目前工作區檔案實作整理，補充下方較早紀錄。

### 音效與配樂系統（`js/airport-audio.js`、`js/airport-console.js`、`scene.html`）

- **介面操作更新**：`scene.html`「設定與工具」（`#tools-modal`）除既有的 `#sound`（`音效開`／`靜音`，同步控制引擎、無線電與介面音效）外，新增 `#music-btn`（`配樂開`／`配樂關`），透過 `AirportAudio.setMusicEnabled()` 切換背景配樂。
- **外部背景配樂（BGM）**：`ensureBgm()` 嘗試載入 `assets/audio/bgm.mp3`（循環播放、預設音量 `0.28`；目前工作區尚未放置該音檔，載入失敗時設 `bgmFailed = true` 靜默略過，不影響其餘音效）。模擬暫停時配樂音量降為 `0.18`，無線電發話／收訊避讓期間（`duckUntil`）降至 `0.14`。
- **無線電與介面音效層（`sfxGain`）**：`AirportAudio` 新增獨立 `sfxGain`（目標增益 `0.72`）與避讓壓低（`duckUntil` 期間引擎 `masterGain` 由 `0.46` 降至 `0.32`），提供：
  - `playPttTx()`：管制員發話 PTT 按鍵點擊、VHF 載波與靜噪尾音（`js/airport-console.js` 下達指令成功時呼叫）。
  - `playRadioRx(channel, isCheckIn)`：航機進場／席位無線電靜噪開啟與依 `GND`/`TWR`/`APP` 區分音高的提示音（含 `報到` 三音階提醒）。
  - `playSquelchTail()`：無線電跑馬燈結束時的靜噪尾音。
  - `playAlert()`：衝突警告橫幅出現時的三連雙音警報（`880 Hz` / `622.25 Hz`）。
  - `playScore(delta)`：得分／扣分提示音。
  - `playUiClick(kind)`：任務開始（`start`）、檢視 ATIS（`atis`）、切換語言（`lang`）與一般按鈕機械點擊聲；`js/airport-console.js` 優先呼叫上述 `AirportAudio` 方法，僅於不可用時退回原 `ping()`。
- **航機引擎與起落架音效強化**：
  - 噴射引擎（`createJetVoice`）改採非對稱軟削波排氣（`getExhaustCurve()`）、渦輪次低頻（`subFilter`/`subGain`）、高旁通氣流（`bypassFilter`/`bypassGain`）、噪聲調頻風扇（`fmFilter`/`fmGain`）與 `smoothedRpm` 平滑轉速升降。
  - 起落架收放維持 `createGearLayer()`、`scheduleImpact()` 與 `triggerGearClunk()`，以 `airFilter`、`panner` 與 `voiceGain` 進行 3D 空間衰減，區分開門（`start`）、放下雙段鎖定重擊（`downlock`）及收起上鎖接續 `80ms` 空心艙門關合（`uplock`）。

### 近期檔案與入口整理

- **任務與塗裝編輯**：`index.html` 右上角提供 `mission-editor.html`（「任務編輯」）入口，載入 `js/fleet-paints.js`、`js/mission-format.js`、`js/mission-editor.js` 與 `js/fleet-paint-editor.js`，支援匯入／編輯／驗證匯出任務 JS/JSON 及於瀏覽器本地新增自訂航空公司與塗裝；`fleet-viewer/index.html` 亦已掛載 `fleet-paint-editor.js`。
- **機型模組整合**：`scene.html` 與 `fleet-viewer/index.html` 已整合 `js/aircraft/a321-200/a321-200.js`、`js/aircraft/atr-*.js` 及 `js/airport-geometry-runtime.js`；開發用比對與檢視頁位於 `dev/a321/`。
- **驗證狀態（補正）**：目前接手環境可使用 Node.js；本次六支 JS 語法檢查通過，詳見上方補充。原先未執行的行為測試與瀏覽器／音訊驗收仍未完成。

## 2026-12-11：最新交接摘要與 ATR v2 進度

本節補充下方較早摘要；測試與畫面證據須依各自產生時間判讀。

### B737-800 v2

- 已有獨立程序化精修版及華航參考塗裝，與原版並存於機隊檢視室；正式關卡仍沿用原版。詳見下方 2026-12-10 的 v2 系列紀錄與 [B737-800 v2 開發紀錄](tools/b738-v2-development-notes.md)。
- 機身、短艙、吊架、翼面、翼端帆、機腹、滑軌外罩及尾翼接合已經多輪密集截面修正；仍為程序化近似，不宣稱全機逐面符合 GLB，亦未完成所有動畫角度的碰撞校準。
- `b738-original-mesh-lab/` 目前已不在專案根目錄；先前「尚未刪除」是歷史紀錄。本次未執行刪除，亦未確認先前移除方式。

### ATR 72-600 v2 與翼根接合

- 目前程式及機隊檢視室已包含 `ATR 72-600 v2`，立榮／華信兩款塗裝與原版並存。量測與驗證工具包括 `tools/measure-atr72-v2.cjs`、`tools/measure-atr72-v2-wings.cjs`、`tools/measure-atr72-v2-details.cjs`、`tools/test-atr72-v2.cjs`；操作及重建細節見 `tools/README.md`。
- v2 使用程序化量測樣本改善外殼、翼面、短艙與玻璃；測試程式包含原版、起落架來源幾何、螺旋槳葉及動畫資料保留斷言。這是現有實作與測試範圍說明，本次未重跑整組 v2 測試，不代表所有斷言已在今日重新通過。
- 翼根整流罩與機身交界使用可見表面裁切、截面裙邊及來源法線提示，減少內部重疊與接縫亮紋；未宣稱為封閉實體布林結果。塗裝沿用實際高度 UV 基準及 atlas 邊界內縮，避免側面文字被拉到機背。
- `tools/atr72-root-review.cjs --render` 可重建比較報告與圖像；`tools/generated/atr72-root-before.json.gz` 是修正前固定基準，不可用目前模型覆寫。比較包含來源 GLB／原版／v2、修正前後、八組截面及 UV 診斷。
- 既有 `tools/generated/atr72-root-review.json` 記錄 333 個獨立來源樣本：平均距離由 `0.000569506` 降至 `0.0000121664`，p95 由 `0.00271831` 降至 `0.000106480`（遊戲單位）。這是既有報告的局部抽樣統計；因下述新鮮度檢查未通過，不能當作今日程式重新量測的結果，也不是全機誤差上限。

### 本次驗證與既有瀏覽器證據

- 2026-12-11 執行 `node --test tools/test-atr72-root.cjs`：**12 項中 11 項通過、1 項失敗**。失敗項為報告時間戳須晚於程式與量測工具；需執行 `node tools/atr72-root-review.cjs --render` 重新產生後再驗證。本次僅更新文件，未重建產物或修改模型來消除失敗。
- 已存在 `tools/generated/atr72-webgl-verified-report.json`、`atr72-webgl-lod-final-report.json` 及 `atr72-glazing-webgl/after-report.json` 等瀏覽器報告與截圖。verified 報告涵蓋原版／v2、立榮／華信並記錄 `errors: []`；玻璃 after 報告記錄 Edge WebGL 2.0、Intel GPU 及空錯誤清單。
- 上述是既有執行證據，本次未操作瀏覽器，亦未核實所有報告與目前程式版本一致；不能將空錯誤清單視為玻璃、陰影、收放穿插或完整關卡均已目視通過。LOD／效能報告僅適用其記錄的環境及場景。

### 接手待辦

1. 先重建 ATR 翼根報告，重跑 `tools/test-atr72-root.cjs`；再依變更範圍執行 ATR v2／原版及來源起落架回歸，確認報告與程式同步。
2. 在 `fleet-viewer/index.html` 檢查 ATR v2 翼根接縫、玻璃與真實塗裝，以及收放／舵面偏轉的部件穿插；逐一區分原版及 v2 的驗收結果。
3. B737 v2 繼續核對外罩過渡、尾翼與方向舵接縫。MD-82 仍以放下外型為基準，舊收放推定測試暫停，後續須另行重建及驗收。
4. 舊航管測試更新仍列待辦；劇情編輯功能已移除。

## 2026-12-11：音效系統與操作說明

本節補齊現有音效模組（`js/airport-audio.js`）與相關介面操作說明，依目前程式實作整理。

### 架構與載入

- `scene.html` 載入 `js/airport-audio.js`（於 `js/airport-session.js` 之後、`js/airport-console.js` 與 `js/airport-3d.js` 之前），透過 `globalThis.AirportAudio` 提供 `update`、`setEnabled`、`isEnabled`、`unlock`、`reset` 與 `getContext`。
- 全系統皆以 Web Audio API 程序化即時合成，無外部音效檔依賴。

### 使用者操作與開關控制

- **切換開關**：點擊頂部工具列設定鈕（`#tools-btn`）開啟「設定與工具」視窗（`#tools-modal`，開啟期間會暫停模擬），點擊「無線電提示音」列的 `#sound` 按鈕可切換 `音效開`／`靜音`（預設開啟，`aria-pressed="true"`）。
- **同步範圍**：`#sound` 按鈕同時切換兩套聲音輸出——`js/airport-console.js` 的 `soundOn`（無線電與操作提示音 `ping()`）以及 `AirportAudio.setEnabled(soundOn)`（3D 航機引擎音效）。目前無引擎／提示音獨立開關、無音量滑桿，亦未設定專屬靜音快捷鍵。
- **音訊解鎖**：點擊開局簡報「任務開始」（`#start-shift`）會呼叫 `AirportAudio.unlock()`；`js/airport-audio.js` 亦監聽全域 `pointerdown` 與 `keydown`，於開啟狀態下自動恢復遭瀏覽器暫停的 `AudioContext`。
- **自動靜音與重設**：模擬暫停（`game.paused`）、任務結束（`game.done`）或切換至背景分頁（`document.hidden`）時，`masterGain` 會平滑降至 `0`；點擊重開執勤（`restartSession()`）會呼叫 `AirportAudio.reset()` 清除所有聲部與移動速度狀態。

### 程序化航機音效（`js/airport-audio.js` + `js/airport-3d.js`）

- `js/airport-3d.js` 每幀依航機 `phase` 與 `legT` 計算 `engineRpm`（例如 `pushback` 後段 `6.5`、地面待機 `7.5`、滑行 `9.5`、起飛 `7.5→13.2`、重飛 `missed` 最高 `14.1`、進場 `11.5`）、`groundContact` 及 `gear`（起落架開度 `0..1`），傳入 `AirportAudio.update()`。
- `PROFILES` 提供四款機型聲學設定：`b738`、`a321`、`md82`（噴射引擎風扇音調、低通排氣噪聲與核心低頻）及 `atr72`（匹配 `ATR|DH8|Q400|SF34`，採雙螺旋槳 BPF 基頻／次諧波、LFO 調變與渦輪軸噪聲）。
- 依攝影機視點動態計算 3D 距離衰減（低於 `0.004` 略過）、立體聲左右擺位（`StereoPannerNode`）、距離空氣低通濾波、速度都卜勒頻偏（`0.78–1.28`）、地面滾行／空中氣流噪聲層，以及落地滑跑（`roll`）反推力與重飛（`missed`）TOGA 推力加成。主輸出經 `masterGain`（啟用時目標值 `0.46`）接至 `DynamicsCompressorNode`。
- **起落架收放機件音效**：`createGearLayer()`、`scheduleImpact()` 與 `triggerGearClunk()` 依 `gear` 變化偵測收放作動——開始作動時觸發艙門解鎖輕擊（`start`）；作動期間輸出液壓泵音調（收起 `840 Hz`／放下 `620 Hz`，含都卜勒頻偏）與機件氣流噪聲；抵達端點時依方向區分：放下鎖定為雙段錯落低頻重擊（`downlock`），收起鎖定為高頻鎖扣聲接續 `80ms` 後的空心艙門關合重擊（`uplock`），並共用 `airFilter`、`panner` 與 `voiceGain` 進行 3D 空間衰減。

### 無線電與介面提示音（`js/airport-console.js`）

- `ping(freq, dur, vol)` 共用 `AirportAudio.getContext()`（若不可用則自行建立 `AudioContext`），以正弦波直接輸出至 `destination`。
- 觸發時機包括：任務開始（`660 Hz`）、檢視 ATIS（`740 Hz`）、開啟音效開關（`660 Hz`）、切換通話語言（`680 Hz`）、下達管制指令成功（`520 Hz`）、新無線電通報（非本席位且非 `協調` 頻道：含 `報到` 為 `880 Hz`，其餘 `740 Hz`），以及新警告橫幅（`320 Hz`）。

## 2026-12-10：B737 原始模型實驗資料夾清理判定

- 已檢查 `b738-original-mesh-lab/`：內含獨立實驗頁、來源資料副本、塗裝及展示腳本、結構報告與驗證截圖。
- 資料夾外僅 `update.md` 歷史紀錄提及其路徑；目前正式遊戲、機隊檢視室與工具未引用此資料夾。
- 可整個移除，不影響目前正式功能；會失去這份獨立實驗頁、分析報告及驗證證據。
- 本次僅記錄清理判定，尚未刪除資料夾，也未修改正式程式。

## 目前接手摘要（以此段及最新紀錄為準）

- 四款機型已進行 GLB 比例、截面、玻璃、翼面與機腹校準，並更新四家航空公司尾翼圖案。機身主要採程序化重建；依後續要求，ATR 放下起落架、B737 鼻輪及 MD-82 輪組／艙門與局部周邊改採離線擷取的來源幾何，仍未新增執行期 GLB 載入。
- MD-82 目前以放下外型核對為驗收基準。2026-12-09 最新紀錄為 13 項 MD-82 檢查通過，3 項舊收放推定測試暫停；不能以更早的收放測試通過紀錄宣稱現階段收放已完成驗收。本次文件整理未重跑這組模型測試。
- 地面滑行已有輪胎轉動、前輪轉向與接觸陰影；正式 WebGL、完整關卡、各機型收放及部件穿插仍待目視驗收，軟體備援的輪胎動作仍有限制。
- 工具集中於 `tools/`，使用方式見 `tools/README.md`，產圖輸出於 `tools/generated/`。下方歷史紀錄中的根目錄工具指令應改為 `node tools/<工具名>.cjs`。
- 最新入口為主遊戲 `index.html`、機隊檢視室 `fleet-viewer/index.html`；舊 `reviews/` 已從目前工作目錄移除。下方「驗收頁集中整理」為先前狀態，不再代表目前入口。

## 2026-12-10：機隊檢視室與任務整合進度

### 機隊檢視室

- `fleet-viewer/` 整合機型與塗裝選擇、素模／塗裝、日夜光照、全機／前輪／主輪觀察、起落架進度及循環收放、發動機與操縱面展示，以及視角與縮放控制。
- 目前 `fleet-viewer/index.html` 引用共用 `js/airport-geometry.js`、`js/airport-lighting.js` 與 `vendor/three.min.js`，便於檢視目前遊戲模型。起落架量測依據在 `fleet-viewer/landing-gear-source-notes.md`。
- 本次已核對頁面入口與引用，未啟動瀏覽器驗收；提供動畫控制不等於各機型動畫已驗收通過。

### 任務資料與遊戲載入（2026-12-11 更新）

- 劇情編輯功能與專用程式已移除，本機服務僅提供唯讀遊戲檔案與任務清單。
- 執行 `node tools/mission-server.cjs`，開啟 `http://127.0.0.1:8080/`。遊戲場景為 `scene.html?mission=introductory`。
- 任務資料存於 `missions/<id>.js`，由 `js/mission-loader.js` 載入；劇情 1 的 AE102 使用華航塗裝及 B737-800 v2。

### 本次驗證與待辦

- 2026-12-10 執行 `node --test tools/test-missions.cjs tools/test-airport-camera.cjs`：**16 項通過、0 項失敗**，涵蓋任務格式、載入與事件、段落平移、時間欄位及攝影機重設。
- 尚未驗收機隊檢視室的即時光照、玻璃與收放穿插；不得以本次單元測試取代上述驗收。
- 舊 `tools/test-airport-session.cjs` 仍含早期雙機與開場直接滑行假設，需配合目前 IFR 放行、覆誦及任務載入流程更新。新的任務測試不能視為完整航管回歸測試的替代。
- 後續先核對 MD-82 放下輪組與來源輪艙外型，再進行收放機構重建及全段穿插驗證；其他機型依機隊檢視室逐一完成正式 WebGL 驗收。

## 歷史紀錄閱讀方式

以下保留既有修改過程。各段測試數量是當時執行結果，並非目前完整測試總數；舊路徑、舊收放方案與「禁止搬用來源頂點」等早期方法，若已被後續明確要求及最新紀錄取代，不得再作為現行結論。

## 2026-12-09：驗收頁集中整理

- 6 個獨立驗收頁及 landing-gear-source-notes.md 移至 reviews/，新增 reviews/index.html 作為入口；主遊戲 index.html 留在根目錄。
- 修正共用 js 與 vendor 相對路徑，保留驗收頁互相連結。所有本地引用與內嵌腳本語法檢查通過。

## 2026-12-09：工具與預覽檔整理

- 根目錄 25 個 .cjs 集中至 tools/，修正 js、vendor、GLB 與工具間路徑；以專案根目錄尋找資料，不依賴啟動目錄。
- 刪除根目錄 9 張預覽／對照 PNG，保留 _Data 與 glb 中參考素材。之後 render 工具改輸出 tools/generated/。
- 使用說明在 tools/README.md。25 個工具語法／本地依賴路徑檢查通過，相關測試 23 項通過、3 項原先收放測試維持暫停。

## 2026-12-09：MD-82 放下輪組及周邊按原 GLB 修正

- 保留鼻輪、左右主輪及來源艙門的原始三角面／尺寸，並將兩組輪艙周邊曲面一併由來源替換；不再將狹窄範圍內的零碎面拼在人工矩形艙口上。
- 鼻輪局部範圍 x=2.5..3.04、z=±.24、y<=.34；主輪局部範圍 x=-.6...25、z=±.62、y<=.43。對來源與目前表面使用相同裁切體積，替換輪艙整流罩／翼根及鼻部艙口曲面；來源艙門另列避免重複。
- render-md82-source-compare.cjs 直接讀原始 GLB，輸出同角度素模對照 md82-source-versus-game.png：第 1/3 列為來源、第 2/4 列為目前模型。鼻輪多餘邊片已消除，主輪旁整流罩改回來源輪廓。
- 13 項 MD-82 檢查通過，含完整來源輪組三角面、原尺寸艙門、兩側輪艙區域垂直取樣下輪廓與原 GLB 差異 <1e-7。3 項舊收放推定測試仍暫停；本階段不宣稱收放驗收完成。即時 WebGL 尚未驗收。

## 2026-12-09：MD-82 重置為放下外型驗收階段

- 依使用者要求，先只核對 GLB 放下輪組及來源艙門；前幾版收放推定不視為驗收完成。
- 重新擷取五個來源起落架材質組（Material2.002/.003/.007、Material3.003/.015），移除原先狹窄空間篩選造成的後方連桿截斷。唯一三角面：鼻輪 830、左主輪 679、右主輪 671。不同材質含重疊面，僅移除同幾何重複面，不強制左右面數相同。
- 鼻輪來源艙門 24 面、主輪來源艙門 24 面，直接保持來源座標與尺寸，不作逆旋轉、拉伸或推定的大艙門。鼻輪艙口周圍 77 面亦換成來源幾何；移除人工輪艙壁與補邊。
- extract-md82-deployed-gear.cjs 可重現來源分離；md82-gear-deployed-review.html 固定 MD-82 100% 放下，提供前後輪、素模及各方向檢視。
- MD-82 12 項測試通過，含五組來源唯一三角面的無遺漏比對、來源艙門面與尺寸未修改；3 項舊收放推定測試明確暫停，留待之後重建。JS 語法通過，離線檢查放下畫面；即時 WebGL 尚未驗收。

## 2026-12-09：重新驗證 MD-82 收放與艙門尺寸

- 上一版只換來源三角面及補蒙皮，未驗證整個折疊輪組是否在機身內，本次補足此項。
- GLB 支柱旁的小板件併入輪組隨輪組收折；機翼端連接件另作固定組。輪艙蓋板由原蒙皮按折疊輪組包絡裁切，採放下／收妥皆閉合、中途開啟的循環；鼻輪左右各一葉、主輪每側一組。此機構屬反推模擬，來源無動畫，並非聲稱為原廠完整機構。
- 收妥主輪加入少量向內位移並依蒙皮求容納高度，鼻輪同樣依蒙皮求高度；放下端不變。已驗證移動組頂點在原機身上下殼之內。
- 修正 WebGL 更新後又將收妥輪組 visible 設回 true 的錯誤；蓋板保留原 UV 與塗裝材質。
- 13 項 MD-82 測試通過：來源頂點、收妥容納、機腹平整、輪艙蓋板端點與中途時序等；即時 WebGL 及過渡中的零件碰撞仍未完成驗收。

## 2026-12-09：MD-82 起落架及艙門改用 GLB 來源幾何

- 分離鼻輪 830 面、左右主輪各 615 面、鼻輪艙門 24 面與主輪艙門 24 面的來源三角面，取代程序簡化輪叉／支柱／輪胎與矩形鼻輪艙門。放下時保留所擷取來源幾何頂點，非宣稱整份 GLB 所有附件皆已辨識。
- 鼻輪艙口按輪組及來源小艙門區域縮回合理範圍。主輪保持左右外側各一片艙門，輪組向內收。
- 完全收妥時（extension <= .001），隱藏移動輪組與來源艙門，改由原機身／整流罩三角面裁切的蒙皮補回艙口；保留原貼圖座標，使收妥輪廓不受輪胎包絡撐高。WebGL 與離線輸出共用同一判定。此為端點蒙皮替換，來源沒有動作軌，收放鉸鏈及中間過渡仍為模擬設定。
- 15 項 MD-82 幾何與輪胎動作測試通過，含來源頂點比對及收妥蒙皮對原機身輪廓檢查；JS 語法通過。尚未完成即時 WebGL 驗收。

## 2026-12-09：MD-82 尾根過渡及鼻輪艙門平整化

- 尾翼根部新增 y=.64/.68/.70 的 GLB 量測前後緣截面，延伸低位前緣，配合曲面根部接合改善機背過渡。上部截面保留。
- 鼻輪艙門取消輪胎包絡高度網格，改為左右兩片剛性平面，按參考鼻部區域量測範圍重設長度與鉸鏈；並非逐面複製來源艙門。鼻輪艙側壁分段貼合機腹，避免長四邊形跨過曲面。
- 10 項 MD-82 測試（含根部接合與艙門平面／剛性）及語法檢查通過；離線檢視鼻輪收放階段。即時 WebGL 尚待驗收。

## 2026-12-09：MD-82 垂直尾翼根部接合

- 原尾翼根部固定在 y=.62，但後段尾錐上緣低於此值而留下縫隙。根部頂點改以當地機身橢圓截面計算高度，向蒙皮內重疊 .004；保留上方 GLB 尾翼截面、左右塗裝與方向舵鉸鏈。
- 新增固定尾翼及方向舵根部邊線取樣，確認兩側皆不懸空；9 項 MD-82 測試通過，語法檢查通過。尚未完成即時 WebGL 驗收。

## 2026-12-09：遠東右側 FAT 字向修正

- 右側尾翼獨立繪製反向標誌，讓從右側觀看的 FAT 字正常閱讀；保留底色、條帶、圖案位置及左側字向。
- 方向舵按貼圖分組建立材質，左右圖案共用原活動鉸鏈。
- 固定尾翼／方向舵左右分配檢查、8 項 MD-82 測試與語法檢查通過，尚未完成即時 WebGL 驗收。

## 2026-12-09：依四家航空公司參考圖更新尾翼圖案

- 從立榮、長榮、華信、遠東尾翼圖片擷取標誌色塊輪廓，以 Canvas 圖形寫入既有機身／尾翼貼圖，無需執行時載入參考圖片。遠東使用來源 FAT 字形，華信使用來源金色標誌。
- 尾翼幾何提供實際寬高與各高度前後緣座標，按物理比例設定標誌尺寸及位置；立榮橘色條沿實際後緣繪製。固定尾翼與方向舵沿用同一套 UV。涵蓋華信 B737 與 ATR、立榮 ATR、長榮 A321、遠東 MD-82。
- extract-tail-artwork.ps1 可重新從原圖擷取並更新嵌入資料。
- 五種機型／塗裝組合的 Canvas 呼叫與有限座標檢查通過，JS 語法通過。幾何回歸 19/20 通過；B737 舊測試仍要求簡化鼻輪頂點貼近舊支點，與先前已改用 GLB 鼻輪不符，本次未改動該起落架。尚未完成即時 WebGL 驗收。

## 2026-12-09：依使用者側視參考調整 B737 鼻輪艙門

- 鼻輪艙口向支柱後側延伸，兩片窄艙門分列支柱左右；調整鉸鏈斜度、末端輪廓及開啟角度為 82.8 度，維持閉合時共用中線。
- 輪艙長側壁分成 16 段取樣機腹曲面，避免僅連接端點產生外露黑色三角面。不增加後蓋板。
- JS 語法與 8 項相關測試通過，已產生離線階段圖；即時 WebGL 尚待驗收。

## 2026-12-09：B737 鼻輪艙外露側壁修正

- 修正固定高度輪艙側壁突出曲面機腹形成黑色凸片的問題；側壁下緣改採局部機腹高度，兩側艙門沿機腹斜度設鉸鏈，補齊曲面與直鉸鏈之間的蒙皮。
- 保留兩側開門與來源鼻輪幾何；完成離線階段圖檢查，尚未完成即時 WebGL 驗收。

## 2026-12-09：B737 鼻輪與 ATR 主艙門修正

- B737-800 鼻輪改用參考 GLB 的支柱、輪叉、雙輪及連桿三角面（1,006 面），移除簡化支柱與不屬於保留側門的懸空附件。保留兩側開門，不恢復後方蓋板。
- ATR 主艙門改用 GLB Door1／Door2 節點位置作鉸鏈，左右鏡像旋轉；依板面設定主板 160 度、小板反向 110 度，使收妥板面位於機腹並向內閉合。來源沒有收放動畫，閉合角度為幾何推算；維持主輪先內收、末段關門。放下端仍逐頂點符合來源。
- 8 項來源頂點、收妥艙門位置與輪胎動作測試通過，JS 語法檢查通過；離線產生收放階段檢視圖。尚未以即時 WebGL 畫面驗收。







## 航機地面滑行視覺改善
- 新增groundWheelMotion()，依模擬時間及實際世界位移累積帶方向行程：前進／後推反向、暫停與重繪不增加行程，傳送及空中位移不當成滑行。輪胎轉角為負行程／半徑。
- WebGL將輪胎與輪轂從支柱網格分離為獨立旋轉群組，主架收放階層保留；精確ATR來源Wheel部件也獨立分組，不修改來源頂點。前輪依軸距與路徑曲率偏轉，限制最大偏轉並平順回正。
- 輪胎下補上局部接觸陰影。遊戲item明確提供groundContact及motionTime，僅地面狀態調整輪組原始groundGap，改善ATR前輪浮高；驗收頁未提供該欄位，因此保持原始GLB幾何姿態。
- 既有taxiStart與brake起步／煞停曲線保留；對已大致對正的低高度曲線滑行，朝向跟隨路徑切線，減少旋轉限速讓機身落後路徑的橫滑。初始大角度轉向仍限速，未重寫完整前輪驅動路徑物理。
- 語法檢查通過。test-ground-wheel-motion.cjs、test-airport-camera.cjs、test-atr72-exact-landing-gear.cjs共10項通過，涵蓋位移正反轉、暫停／傳送、曲率轉向、輪組分離完整性與精確ATR資料不變。正式WebGL滑行視覺及完整關卡仍待目視驗收，軟體備援尚未加入獨立輪胎轉向／轉動。


## MD主輪艙門部件辨識修正
- 先前以x約-.32至-.09、z約.54的獨立小部件當成主輪艙門，實際上是較外側翼下整流罩，屬部件辨識錯誤，舊尺寸及對應測試不能作為主輪門依據。
- 改為直接提取主輪旁傾斜板，位於abs(z)約.3566至.4598、y約.1415至.2663；其正反面分散於md90a/material材質。extract-md82-main-doors.cjs去除重複繞序面，保留24個原始三角面，放下位置直接對照GLB。
- 移除遠離輪組的小平板與手工肋條；新門板使用來源輪廓與位置，不是任意放大舊板。左右仍各一組門。
- test-md82-main-door-reference.cjs驗證24面逐座標匹配，搭配MD幾何測試。舊通用起落架測試仍含錯誤小部件包絡／舊ATR配置假設，不得沿用其通過結論；新門板的全段收放及正式WebGL尚待重新驗收。


## 四機型機腹曲面改善
- B737／A321整流罩原橫向10段且未平滑法線，改為48段與smooth:true；四機型整流罩使用refineFairingStations()有界三次插值，每個原站位保留、插值不超越端點尺寸，減少縱向直線折痕。
- ATR翼根與機腹整流罩啟用平滑法線，移除硬切灰階色帶；修正sponson原24次迴圈卻每次pi/12導致繞完整圓周的取樣錯誤，改為正確半圓截面48段。
- 航機平滑法線改用面積加權，避免輪艙切口的細長小三角形以完整單位權重產生斜亮紋；地形維持原權重。輪艙硬邊與活動艙門仍分開，不把開口一起磨平。
- 語法檢查通過；test-b738-geometry.cjs、test-a321-geometry.cjs、test-atr72-geometry.cjs、test-atr72-exact-landing-gear.cjs、test-md82-geometry.cjs共28項通過，包含ATR精確起落架頂點未變。
- 更新並檢視landing-gear-main-review.png，離線幾何近照中的大塊折面明顯減少；此圖不是正式WebGL光照，實際陰影／接縫尚待遊戲畫面確認。


## ATR放下起落架依使用者要求精確複製
- 使用者明確要求100%複製GLB的放下外型，本次取代先前「只量測後程序化近似、不可搬用頂點」的工作方法，直接離線擷取原始幾何。未加入執行期GLB載入。
- extract-atr72-landing-gear.cjs擷取23個具名部件（39個材質primitive），共9204個三角面，套用完整節點階層與既有world-to-game統一變換。資料嵌入airport-geometry.js，可離線執行，記錄來源SHA256。
- 保留原始支柱、輪胎、輪轂、拖臂、轉向、減震與Door1／Door2及前架四片艙門；移除ATR通用替代支柱和斜撐。放下端點每一頂點與來源比對誤差<1e-12遊戲單位。前輪參考姿態浮高也保留，不再額外接地修正。
- 精確範圍為幾何與部件位置，不含GLB原塗裝貼圖及法線／材質完全一致的渲染。金屬、橡膠仍使用遊戲材質。收放使用現有程序化軸，GLB無動畫，新的原始門板與機構尚未重新完成全段收放驗收，不能沿用先前簡化模型的穿插通過結論。
- test-atr72-exact-landing-gear.cjs及test-atr72-geometry.cjs共11項通過，覆蓋兩款ATR塗裝；已更新離線近照。舊test-landing-gears.cjs包含簡化模型單片門／接地假設，對新的精確ATR資料已過時，後續收放修正應更新該測試，不得以放下端點通過當作全段通過。


## ATR主輪艙門最終驗證
- 主艙門改為左右各一片外側單向主面板，外緣涵蓋放下輪組範圍，避免最初內側對開片在進度40%穿過主架。
- ATR幾何及起落架相關27項測試全部通過，包含101個位置的主輪組與艙門三角面穿插檢查，以及先收輪後關門斷言。離線近照已更新。
- Door1/Door2外型仍採主面板加現有支柱通道的程序化近似；未宣稱等精度重建GLB全部面板細節。


## ATR主架與先收輪後關門修正
- 重新核對GLB的left/rightGear、Strut、Suspension、Door1及Door2，移除先前exposed:true的無門開口設定。
- 補上依Suspension包絡重建的拖臂、獨立斜向減震支柱與輪軸結構，保留GLB量測的雙輪半徑／胎寬／輪距。
- 主輪先向中央收攏，輪組在收起進度82%完成移動，86%後才開始關門；反向放下先開門再放輪，放下端保持門開。艙門使用目前程序化輪艙的活動面板，尚未等精度重建GLB Door1／Door2的全部不規則外型及鉸鏈機構。
- 新增ATR艙門存在、輪組就位後才關門的時序檢查，擴充全段主輪組對門板穿插檢查；正式WebGL仍待目視複核。


## MD-82 依GLB部件細化：外側主架蓋板
- 重新分離GLB連通部件，外側蓋板包絡約x=-.319991至-.089512、y=.183357至.278847、z=.532040至.548029。舊版以整個收納開口製成的大型矩形蓋板並非此部件，已移除。
- 以7點擬合輪廓重建可見蓋板、.0035厚度、內面補強肋與鉸鏈節，部署高度與縱向長度按GLB量測；內肋與鉸鏈小細節仍為程序化擬合，並非逐一搬入參考頂點。
- 移除MD通用輪艙外牆、支柱隨動長平片及封邊片，避免人工生成的紅色盒狀結構遮住起落架。保留細化油壓支柱、圓肩胎、內凹輪轂與管線。
- 新增可見外側蓋板部署包絡回歸；25項相關測試通過。此蓋板不再代表完整輪艙閉合面，因此MD主架已不套用「該單片完全遮蔽收妥輪胎」的舊斷言；完整內部輪艙封閉、真機多連桿與WebGL視覺驗收仍未完成。不得將部署外型改善描述為完整原廠機構等精度重建。
- 已重新產生並檢視landing-gear-main-review.png；先前盒狀外牆已移除，外側蓋板比例依GLB恢復。


## MD-82 起落架細節改善
- 依參考GLB主支柱包絡（x約-.18055至-.14563、y約.08679至.25811）增加獨立油壓筒、滑動活塞、端部套環及剪形連桿接頭，補上煞車管線。
- MD前／主輪改為48段旋轉截面圓肩輪胎，保留量測外徑／胎寬，加入內凹輪轂、輪圈及環列孔位，取代平直胎面與單色圓盤。小型孔位與管線是程序化視覺細節，非逐一對照GLB螺栓位置。
- 保留外側單片艙門與內收運動；24項相關回歸通過，包括完整收放穿板檢查。已更新離線近照；正式WebGL仍待目視驗收。此改善尚非原GLB全部起落架細節的等精度重建。


## MD-82 外側艙門與內收輪組配置更正
- 撤回前次將鉸鏈移到內側的處理。根因是輪艙外側邊界只依收妥輪組計算，落在放下輪胎掃掠範圍內；現在將放下輪胎外緣納入，艙門恢復左右外側，輪組位於門板內側向中央收起。
- 單片門開啟略越過垂直、向外讓出間隙，放下端保持開啟，避免門板反向掃入輪組。這是依使用者附圖的展示配置，開門角度仍是程序化擬合。
- 24項相關測試通過，包括外側鉸鏈位置斷言及101個進度的完整輪組對左右門板穿插檢查；更新離線驗收圖。正式WebGL仍待目視複核。


## MD-82 主輪穿板回饋修正
- 單片主輪艙門原先沿用外側鉸鏈，開啟後阻擋向內收起的主輪。三角面穿插檢查重現於放下進度約27%。
- 左右艙門改為內側鉸鏈、鏡射反轉開門方向，保留每側一片及既有開門時序。
- 新增101個進度位置的主輪組（含支柱、輪胎與隨動整流片）對左右門板三角面穿插檢查，避免只驗證收妥端點而漏掉中途碰撞。


## MD-82 主輪艙門附圖修正
- 主輪艙門由每側兩片對開改為每側一片完整平板，左右鏡射、各自單向開啟，合計兩片主輪艙門。
- 保留既有收放與艙門時序，新增單片覆蓋整個輪艙與左右鏡射方向檢查。


## B737 前輪艙蓋依使用者要求恢復兩側開啟
- 移除後側蓋板；前輪艙蓋恢復為兩片剛性平板，繞機身縱向鉸鏈向兩側開啟，放下時保持開啟。
- 保留前支柱、輪叉與扭力連桿的外型修正，更新艙蓋數量及方向回歸。


## B737 前輪艙蓋方向再校正
- 重新量測 GLB 兩片後側艙蓋，上端約 x=2.16,y=.289，下端約 x=2.04,y=.071，確認是往後下方傾斜，先前左右長門配置有誤。
- 後側蓋改沿橫向 z 鉸鏈轉動，放下姿態依上述端點重建；前方輪艙覆板獨立採開→輪架移動→關閉時序，不在放下時掛著兩片長側板。
- 軟體備援與 WebGL 共用每片艙門的開度計算，新增後側蓋斜率及前方覆板放下時關閉的回歸測試。GLB 是靜態模型，此項確認的是放下外型，並非原生動畫。


## B737 前架附圖回饋修正
- 前輪門取消輪胎包絡曲面細分，改為兩片獨立剛性平板與直線鉸鏈，移除曲面到直鉸鏈的封邊片，避免放下時呈現層疊白色碎片。
- 加粗前支柱，增加輪叉與扭力連桿；輪軸、輪胎及安裝高度維持 GLB 量測基準。
- 新增 B737 前門平面及片數回歸，搭配收妥遮蔽、鉸鏈與各階段檢查。正式 WebGL 附圖角度仍待目視複核。


## 本次接手更新：四機型起落架外型與收放（2026-12-09）
- 重新比對 B737、A321、ATR、MD 的 GLB，新增 `measure-landing-gears.cjs`，以三角面連通分量分離輪胎／支柱。四份 GLB 均無 animation channel，靜態部署尺寸與運動擬合須分開看待。詳細資料、來源及限制見 `landing-gear-source-notes.md`。
- 新增共用 `landingGearSpecs`、`installLandingGear()`、`landingGearPose()`、`landingGearMesh()`。修正輪胎半徑／寬度／輪距、輪軸站位、分段支柱、上段橫軸與剪形連桿，固定斜撐端點並讓連桿跟隨收放折疊。各機型仍為 3 組起落架，其他翼面及風扇資料結構保留。
- B737 前／主輪半徑改為 `.048352`／`.078994`，主支柱上段 y≈`.377`；A321 前輪 x 改為 `2.292825`，主輪橫距約 ±`.635631`。ATR／MD 修正雙輪間距、胎寬及支柱接點；參考模型浮高的前輪以 y=0 接地處理，沒有任意降低整個機體。
- `airport-lighting.js` 改用各組定義的方向／角度，移除「全部旋轉 .52π、接近完成就隱藏」；前輪向前、主輪向內收。新增輪艙、支柱開口與隨動整流片；B737 主輪收妥仍可見。A321／MD 主輪門先開、再收放、最後關閉，前輪門放下端保持開啟。輪艙保留上蒙皮，艙門依曲面與輪胎包絡貼合，沿傾斜鉸鏈旋轉；MD 主輪門採平順面板。輪胎橡膠與金屬分材質，素模模式遍歷子群組。
- `airport-session.js` 改用每機型 6–9 秒的視覺循環，取代原先約2.38秒；這是模擬時程，非原廠精確秒數。`airport-3d.js` 的軟體備援也改用同一姿態函式，避免輪架跨 50% 就切換顯示。
- 新增 `landing-gear-review.html`：可切換四機型／兩種 ATR 塗裝，檢視全機、前架或主架，拖動0–100%進度、反向自動收放、旋轉縮放、切換日夜與素模。四個既有機型驗收頁已加入入口。
- `render-landing-gears.cjs` 產生 `landing-gear-main-review.png`、`landing-gear-nose-review.png`。每列一機型（B737、A321、ATR、MD），每欄分別為100／65／35／0%放下進度，已檢視。此離線圖使用幾何色彩，不含正式遊戲塗裝貼圖及陰影。
- 驗證：新增 `test-landing-gears.cjs` 11 項，包含輪胎 GLB 比對、101 個收放中間狀態的輪組間隔、固定支點、艙門時序、斜撐端點、實際 WebGL 更新矩陣、曲面艙門與收妥輪胎間隙。與既有五組測試合計 **41 項通過**；已移除過時的 A321 靜態艙門斷言，機身最低點測試避開刻意開出的前輪艙。語法及差異格式檢查通過。
- **限制**：GLB 只能確認靜態外型，轉軸、收放角度、輪艙形狀與時序是程序化近似；ATR 尚未重建完整多剛體 trailing arm，MD 動作方向與艙門細節也未有逐格動態參考驗證。已測試的輪胎／艙門間隙不代表所有機構與整架機身碰撞皆已驗證，正式 WebGL 全視角／陰影仍待目視驗收。


## 本次接手更新：B737／A321 機背紅線修正（2026-12-09）
- 先前 ATR／MD-82 已改為暗紅小型信標燈罩，但 B737／A321 仍保留長度約機身 5% 的橘紅平面與 material 6（不受光照影響），因此驗收頁仍顯示長紅線。
- B737／A321 上下信標改用 `beaconHousing()`，固定尺寸 `.024 × .016`、圓頂高約 `.009`，依各自機身曲面定位，使用受光照的暗紅 material 3。此處修正熄滅燈罩外型，尚未加入 beacon 開關時序或閃爍。


## 本次接手更新：B737-800 互動驗收頁（2026-12-09）
- 新增 `b738-review.html`，載入正式遊戲的 B737-800（`flights[0]`、華信塗裝）及 WebGL 渲染器，提供斜前、正面、側面、俯視、素模與動畫切換。
- 已檢查頁內 JavaScript 語法、引用資源存在及機型選取；尚未完成瀏覽器 WebGL 實際畫面驗收。


## 本次接手更新：MD-82 數據校準（2026-12-09）
- 依 `glb/MD-82.glb` 重建 `md82()`；新增 `measure-md82.cjs`，正確解析 GLB chunk、accessor offset/stride、索引及完整節點 TRS／matrix。參考檔按材質拆分，單一引擎／翼面跨多個 mesh，因此使用空間分區及跨材質截面量測，不能以單一材質包圍盒代表部件尺寸。
- 座標：根節點旋轉 -90° X 後，world z 朝機鼻、world y 向上。`scale=.003579349467565649`；遊戲 `x=(worldZ+804.3586883544924)*scale`、`y=(worldY+.45106798410434573)*scale`、`z=(worldX-31.645904541015625)*scale`。等比例對齊完整飛機長 `6.25`（含後掠 T 尾翼），翼展 `4.548615`。GLB 只供離線量測，遊戲仍為程序化模型，未直接搬用 GLB 頂點。
- 機身：26 個縱向擬合站位、64 環向分段，修正機鼻下垂、客艙截面、高度及尾錐；半寬 `.232107`，客艙中心／上下輪廓隨縱向站位變化。機身尾錐約止於 `x=-2.52`，T 尾翼最後緣達 `-3.125`，不再用全長對稱橢圓代替機身。前輪艙附近 GLB 外框低點包含艙門／附件，機鼻下輪廓有排除該干擾的擬合處理；尾錐 `x<-2.2` 與機腹整流罩為分區擬合，非逐點誤差保證。
- 主翼：13 個展向站位，依 `z=1` 完整截面的弦向上下 ordinates 重建（取代舊八點翼型），同步修正弦長、後掠、上反角、滑軌及翼尖燈。兩段襟翼及副翼獨立分割，沒有固定後緣重疊。
- 引擎：依多材質截面重建兩具後置短艙，修正前緣 `x=-1.16233`、前置開口及後排氣 taper；右中心 `z=.41136175`、左中心 `z=-.4163628`，保留參考檔輕微不對稱。進氣道風扇退入 `x=-1.222`、中心高度 `.49635`，新增圓唇、深色內壁及實體風扇／spinner，避免風扇浮在唇口前方。吊架連接短艙與後機身。保留遠東紅白塗裝；排氣與吊架細節為程序化擬合。
- T 尾翼：7 個水平尾翼展向站位及 8 個垂尾高度站位，修正高度、後掠及頂端接合外廓。升降舵／方向舵與固定部分分開，全部 9 組舵面帶鉸鏈軸；動畫仍為剛體鉸鏈近似，不是完整真機襟翼滑軌運動。
- 起落架：主輪軸 `x=-.167594,z=±.341522`、半徑 `.086126`；前輪軸 `x=2.799451`、半徑 `.053163`。前輪參考最低點 `.008444`，遊戲調整接地為 `y=0`。改用分段圓管支柱、斜撐與 32 段輪胎；保留 3 組收放資料結構。
- 駕駛艙：依 `_Data/Airplane/MD-82_Front.jpg` 重建三片正前方主窗（含單片中央主窗）、兩側各兩片側窗及兩側眉窗。保留照片的前視 y/z 窗形，以實際三角化機鼻求交 x，分別處理左右兩側的三角剖分方向，避免理想橢圓與蒙皮的差異使窗角陷入；縱向傾角由鼻型推算，正面照片本身不足以單獨確定它。
- 原本機背常亮橘紅長條改為小型暗紅燈罩；此項僅 MD-82，本次未加入 beacon 開關／閃爍機制。遠東機身及尾翼紋理 UV、2 組風扇、3 組起落架及 9 組舵面保留。
- 驗證：`node --check js/airport-geometry.js`、`node --check js/airport-lighting.js`、`node --check measure-md82.cjs` 通過。`node --test test-md82-geometry.cjs test-atr72-geometry.cjs test-a321-geometry.cjs test-b738-geometry.cjs test-airport-camera.cjs` 共 **30 項通過**（MD-82 8、ATR 9、A321 6、B737 3、攝影機 4）。MD-82 測試包含抽樣機身半寬／高度、主翼、短艙、T 尾翼、垂尾、鉸鏈、接地及玻璃到蒙皮三角面的距離；抽樣輪廓容差約 `.002–.004` 遊戲單位，不代表完整表面或真機尺寸認證。
- 離線檢查：`node render-md82-review.cjs` 產生 `md82-review.png`（程序化模型；右下為舵面偏轉）與 `md82-reference.png`（原始 GLB 幾何），已檢視側、正、俯及斜視輪廓。`md82-review.html` 使用正式遊戲 WebGL 渲染器，可切換視角、素模及動畫。**正式塗裝紋理、光照、玻璃閃爍及完整收放／偏轉穿插仍待 WebGL 目視驗收**；離線圖不含正式貼圖，不可將它當成該驗收已完成。


## 本次接手更新：ATR 72-600 數據校準（2026-12-09）
- 依 `glb/ATR 72-600/source/ATR 72-600.glb` 重建 `atr72()`，GLB 僅供離線量測，未新增執行期載入或搬用原始頂點。新增 `measure-atr72.cjs`：解析 GLB chunk、accessor offset/stride、索引，完整套用場景節點階層的 TRS／matrix（此檔與 B737/A321 的展示用根節點情況不同），再做三角形截面量測。
- 座標：節點世界座標本身為 `+x` 朝機鼻、`+y` 向上。等比例縮放 `scale=0.13900977136202816`；遊戲座標 `x=(worldX+1.5840272903442392)*scale`、`y=(worldY+2.2792306292338296)*scale`、`z=worldZ*scale`。以參考檔機身整體縱向長度對齊既有 `L=3.77`。模型不是原廠尺寸認證資料，數值僅表示本參考檔的比例校準。
- 機身：隔離 livery 部件，排除主翼整流罩、起落架整流罩及門洞的干擾，使用 22 組機鼻／機尾／客艙站位與 64 段環向截面；客艙半寬 `.198144`、中心高度約 `.316835`、半高 `.180334`。重建高翼根部整流罩及主起落架整流罩，並使其融合機腹。
- 主翼：兩側翼展約 `3.80084`，以 11 個展向站位及量測的上下翼型 ordinates 重建。固定翼與兩段襟翼／副翼分開，保留前緣除冰帶及滑軌。參考檔襟翼存在下偏姿態，遊戲中性位後緣採輪廓擬合，不直接複製該下偏 y 值；主翼回歸驗證前段厚度及前緣，不能視為全翼型及所有襟翼姿態已精確驗收。
- 引擎：短艙使用 10 組縱向上下輪廓／半寬截面，修正進氣口、下巴進氣口及排氣管。螺旋槳旋轉中心 `x=.590349,y=.4652358,z=±.5730997`、半徑 `.258882`，spinner 最前端 `.670092`。葉片使用 14 個徑向站位的角寬／後掠量測重建六葉實體；截面工具另提供 `propellerEnvelope()` 與 `radialEnvelope()`。
- 尾翼：依量測重建垂尾輪廓及 8 站位 T 型水平尾翼，高度約 `.9665`、半展 `.487118`；升降舵／方向舵分離，9 組舵面全部使用鉸鏈軸旋轉。襟翼與舵面仍是剛體鉸鏈近似，非完整真機滑軌運動。
- 起落架：主輪中心 `x=.108434,z≈±.2879`、半徑 `.052856`；前輪中心 `x=1.651127`、半徑 `.036773`，使用分段圓管及斜撐。參考檔前輪最低點比主輪高 `.031949`，遊戲修正前輪為 `y=0` 接地，沒有把此參考姿態誤差帶入。主支柱連到機腹整流罩安裝點，而非在輪軸正上方懸空。
- 玻璃依 `_Data/Airplane/ATR 72-600_Front.jpg` 校準六片正面窗形、窗柱與側窗下斜方向，以前視 y/z 與機鼻曲面求交決定 x，增加貼合細分及窗框；照片不能單獨確定縱向傾角。保留立榮及華信塗裝 UV、3 組起落架、2 組螺旋槳與 9 組舵面。ATR 原本過長的常亮橘紅信標平面縮為暗紅小型燈罩，本次未新增 beacon 狀態／閃爍功能，也未改 B737/A321 的 beacon。
- 驗證：`node --check js/airport-geometry.js`、`node --check js/airport-lighting.js` 通過。`node --test test-atr72-geometry.cjs test-a321-geometry.cjs test-b738-geometry.cjs test-airport-camera.cjs` 共 **22 項通過**（ATR 9、A321 6、B737 3、攝影機 4）。ATR 機身及短艙抽樣截面容差 `.002` 遊戲單位；主翼前段上下輪廓 `.004`、T 尾翼輪廓 `.003`；槳葉角寬抽樣容差 `.006 rad`。測試不代表完整機體逐點誤差或真機尺寸保證。
- 離線驗收：執行 `node render-atr72-review.cjs` 產生 `atr72-review.png`（程序化模型；右下為舵面偏轉）與 `atr72-reference.png`（GLB 原始姿態），均已檢視側／前／頂／斜視圖。這些圖不包含正式塗裝紋理及遊戲光照。`atr72-review.html` 提供使用正式 WebGL 渲染器的視角、素模及動畫開關；**WebGL 塗裝／玻璃閃爍／陰影及收放穿插驗收仍待完成**，本機 file 頁面先前被瀏覽器政策阻擋，本次未繞過限制。


## 本次接手更新：視角 1 自動對齊與點選重設（2026-12-09）
- 恢復視角 1 的預設水平方位追蹤：每幀依航機與塔台的連線更新 yaw，維持原始 pitch `.22`；仍跟隨航機位置。
- 使用者手動旋轉時以 `camera.manualOrbit` 暫停預設角度更新，保留 360 度旋轉。切換視角或重新選取航機時清除此狀態。
- 移除 `select()` 對同一架航機的提前返回；點擊管制條、小／放大雷達目標或 3D 標籤均經此入口，可再次重設預設視角、俯仰與倍率，保留 550ms 平順轉場。視角 2 中選取航機仍維持視角 2；平移後選取則回到視角 1。重開關卡也清除手動旋轉狀態。
- `node --check js/airport-3d.js`、`node --check js/airport-console.js` 通過。新增 `test-airport-camera.cjs`，執行實際攝影機更新與輸入處理程式（省略場景繪製及動畫循環），4 項通過：移動中對齊、手動旋轉與同機重選、雷達／標籤重設、平移及視角 2 行為。尚未完成瀏覽器實際畫面驗收。


## 本次接手更新：A321 翼面分割與動畫銜接（2026-12-09）
- A321 主翼的固定翼面與襟翼／副翼改由同一組量測站位、翼型及 75% 弦長切線產生，移除原本完整主翼上疊加舵面的方式；水平尾翼與升降舵亦在 74% 弦長分割，並補上分割面及端面。
- 可動翼面保留 9 組動畫資料結構。襟翼、副翼與升降舵新增 `hingeAxis`、`hingeEnds`，WebGL 渲染器使用 quaternion 沿實際後掠／上反鉸鏈旋轉；其他機型與未提供鉸鏈資料的表面沿用原行為。各段內部曲線鉸鏈仍是剛體直軸近似，非真實 Fowler 襟翼滑軌運動。
- 前起落架艙門由機腹以下的獨立方片改為貼合機腹曲面的輪廓，並對齊前支柱附近；本次未新增艙門開合機構。
- 語法檢查 `node --check js/airport-geometry.js`、`node --check js/airport-lighting.js` 通過。`node --test test-a321-geometry.cjs test-b738-geometry.cjs` 共 **9 項通過**（A321 6、B737 3），新增後掠鉸鏈端點不漂移、偏轉座標有效、固定翼面不殘留於可動段後緣及前艙門貼合定位檢查。中性位主翼輪廓／厚度以固定與可動翼面聯集對照 GLB。
- 新增 `a321-review.html`，使用正式遊戲 WebGL 渲染器、材質與動畫路徑，可切換斜前／正面／側面／俯視、素模及翼面／起落架動畫。另有 `a321-review.png` 離線幾何四視圖（側面、正面、俯視、翼面偏轉斜視），不包含正式貼圖、光照或起落架收放驗收。
- **驗收限制**：本次瀏覽器安全政策阻擋 `file:` 頁面，未完成 WebGL 目視驗收。玻璃閃爍及側面傾角、長榮塗裝門窗、陰影、收放期間穿插與可動翼面內側曲線接縫仍須透過驗收頁及遊戲確認；不得以離線圖或 9 項測試取代該驗收。靜態程式檢查未發現可據以修改駕駛艙窗形或客艙門窗位置的新證據，因此保留現有照片校準。


## 機體外型改善作業方法（後續機型沿用）

### 參考資料與建模原則
- GLB 僅作為離線量測參考，從建模數據取得比例、截面與部件站位，再於 `js/airport-geometry.js` 的各機型函式中重建程序化幾何。不要將 GLB 頂點直接搬入遊戲，也不要新增執行期 GLB 載入。
- 使用 GLB 決定三維比例與站位，使用實機照片校準可辨識特徵（駕駛艙玻璃、窗框、機鼻輪廓等）。參考檔本身不等同原廠尺寸；若與照片或可靠尺寸資料不符，先記錄差異，避免把參考模型的誤差當成真機特徵。
- 保留各航空公司的塗裝、UV 與現有起落架、風扇、舵面動畫資料結構。幾何調整與貼圖調整應各自核對，避免用移動安全門等方式掩蓋翼根建模錯誤。

### 1. 離線量測與座標統一
1. 檢視 GLB 的節點階層、變換、材質及 mesh/accessor 邊界，辨識機身、機翼、玻璃、發動機與起落架。讀取頂點及索引時須處理 `bufferView.byteOffset`、`accessor.byteOffset`、`byteStride`、資料型別與圖元模式；目前兩支量測工具針對這兩份參考檔的三角形資料使用，並非完整通用 GLB 解析器。
2. 統一為遊戲座標：`+x` 朝機鼻、`+y` 向上、`z` 為左右翼展，輪胎最低點約為 `y=0`。明確記錄來源軸向、中心偏移及等比例縮放。展示用根節點的旋轉和平移可在確認模型本體軸向後排除，不能對未知檔案一律忽略節點變換。
3. 以指定縱向或翼展位置的平面與三角形求交，取得截面。依部件選擇 mesh，再排除尾翼、短艙、滑軌及起落架等干擾；整個模型的包圍盒不能直接當成機身截面。
4. 目前工具為 `measure-b738.cjs`、`measure-a321.cjs`。執行 `node measure-b738.cjs` 或 `node measure-a321.cjs` 可輸出參考截面；各機型的座標轉換公式記錄於下方更新段落。

### 2. 重建機身與翼面
- 機身以 `[u, widthScale, heightScale, centerY]` 站位重建，`u=x/機長`。在機鼻、駕駛艙與尾錐增加站位，依截面調整寬度、上下輪廓與中心高度，使用 `refineStations()` 平順連接，並封閉兩端。B737/A321 目前環向使用 64 段。
- 主翼、水平尾翼及小翼以展向站位描述前緣 `le`、後緣 `te`、高度 `y` 與厚度係數 `th`，再沿弦向建立翼型。用截面驗證弦長、後掠、上反角及上下表面的實際厚度，不能只核對前後緣。
- **已修正的厚度錯誤**：初版 B737 對翼型使用過大的倍率，造成主翼及水平尾翼膨脹，翼根逼近安全門。後續務必先正規化翼型，再以 GLB 截面驗證 `th × 翼型上下差`；增加翼型取樣點數不代表尺寸正確。
- 靜態翼面、襟翼、副翼、滑軌與樞軸應由同一組站位插值得出。仍須在遊戲中檢查可動表面與固定翼面的重疊、接縫及偏轉效果；保留動畫群組不代表動畫已完成驗收。

### 3. 依正面照片校準駕駛艙玻璃
- 先以機身寬度與高度作為照片比例基準，辨識中央窗柱、主窗上下緣、側窗外傾方向、窗框間距，以及是否有眉窗。正面照片中的左右方向與高度可以約束窗形，不能單獨確定縱向位置與前後傾角。
- 將照片校準出的窗戶角點表示為 `[橫向距離, 高度]`，以這些座標與機鼻曲面求交取得縱向位置。B737/A321 的局部 `cockpitPane()` 已採此方式，避免舊徑向投影改變正面窗形；其他機型使用前須配合其截面與求交範圍調整。
- 玻璃採曲面細分貼合機鼻，略向外偏移，使用外層窄金屬窗框及內層深色玻璃。檢查玻璃是否陷入機鼻、閃爍或被曲面遮住。B737 有獨立眉窗，A321 依附圖採六片主窗、不加眉窗。

### 4. 塗裝、發動機與起落架銜接
- 機體輪廓確定後，再核對 `js/airport-lighting.js` 的門窗貼圖。安全門窗戶應與客艙窗列對齊，並檢查門框與翼根的相對位置；B737 已修正安全門窗戶高度與門框尺寸。
- 發動機分別量測短艙中心、進氣口半徑、長度、離地間隙及吊架位置。風扇應位於進氣道內，排氣口、核心尾管及旋轉樞軸須隨短艙同步定位。
- 起落架分開核對輪胎半徑、輪距、輪軸位置、安裝點與機腹／翼下高度。不要僅因支柱看起來長就降低整架機身；先確認是否為過粗的方柱、缺少分段或側撐桿造成的視覺問題。B737/A321 已改用分段圓管支柱，輪胎接地仍以 `y=0` 為基準。

### 5. 驗證與交接
- 語法檢查：`node --check js/airport-geometry.js`；若調整塗裝，另執行 `node --check js/airport-lighting.js`。
- 幾何回歸：`node --test test-a321-geometry.cjs test-b738-geometry.cjs`。目前共 6 項通過，檢查有限座標、UV、動畫群組、起落架接點及輪胎接地，並對照參考 GLB 的主翼弦長與厚度。這些測試不涵蓋完整外型、玻璃視覺、貼圖或動畫播放。
- 檢視正面、側面、俯視與斜前方視角；離線三視圖可先確認輪廓，最終仍須在遊戲 WebGL 中檢查塗裝、陰影、窗框、部件穿插、起落架收放及舵面偏轉。
- 本次 B737/A321 已完成離線三視圖及幾何測試；**遊戲內視覺與動畫驗收尚未完成**。交接時須保留此狀態，並以最新機型更新段落及程式為準，較早章節的尺寸僅供歷史參考。

## 本次接手更新：A321-200 程序化外型
- 參考 `glb/A321-200.glb`，新增離線截面量測工具 `measure-a321.cjs`。以模型原始機身軸建立場景座標：`x=(GLB.y+170.0646)*6.18/757.2308`、`y=(GLB.z+100.921)*6.18/757.2308`、`z=(GLB.x+7.544)*6.18/757.2308`；不採用展示用根節點旋轉及平移，遊戲不載入 GLB。
- 依參考重建機鼻、機身及尾錐截面；機身半寬 `.298`、中心高度約 `.575`，翼展改為 `5.1477`。主翼使用 10 個站位、41 點翼型，並同步修正可動翼面、滑軌及翼尖圍籬位置。
- 依參考調整尾翼、發動機（中心橫距 `.938`、高度 `.316`）、風扇深度、機腹及起落架；保留長榮塗裝與 9 個可動舵面、3 組起落架及 2 組風扇。
- 前方玻璃依使用者提供的 Airbus 正面照片，調整為六片玻璃、窄中央窗柱、接近水平的主窗下緣及向外下斜的側窗。採正面座標與機鼻曲面求交，不加眉窗；正面照片不能單獨決定縱向傾角，仍由曲面推算。
- 已檢視離線三視圖。`node --test test-a321-geometry.cjs test-b738-geometry.cjs` 共 6 項通過；尚待遊戲內 WebGL 塗裝、光照與動畫驗收。

## 本次接手更新：B737-800 程序化外型
- 駕駛艙玻璃依 `_Data/Airplane/B737-800_Front.jpg` 調整：主窗下緣接近水平、窄中央窗柱、外側窗向下傾斜，眉窗各自分離。以正面高度／橫向座標與機鼻曲面求交，取代會改變窗形的徑向投影，保留曲面細分並加入窄金屬窗框。正面照片無法單獨確定縱向傾角，縱向位置由現有機鼻曲面推算，尚待遊戲內視覺確認。
- 截圖回饋修正：前次翼型厚度倍率過大，已將主翼及水平尾翼的翼型正規化，並以 GLB 主翼截面厚度新增回歸檢查。翼上安全門保留原縱向位置，修正門框尺寸及窗戶高度，與客艙窗列對齊。起落架保留參考模型的接地及安裝高度，將粗方柱改為分段圓形油壓支柱與側撐桿。最新幾何測試共 3 項通過；尚待遊戲內視覺驗收。
- 參考檔現位於 `glb/B737-800.glb`。遊戲未新增 GLB 載入，仍由 `b738()` 產生機體；以下尺寸取代本文較早的 B737 校準數值。
- 新增離線量測工具 `measure-b738.cjs`，讀取 accessor 的 offset/stride 與索引，以三角形截面量測機身及機翼。座標轉換為 `x=(GLB.y+.525)*5.48/38.916`、`y=(GLB.z+1.622)*5.48/38.916`、`z=(GLB.x-.0145)*5.48/38.916`；僅供開發使用。
- 重建機身截面（機身中心高度約 `.566`、機鼻尖 `.504`），修正尾錐與駕駛艙玻璃投影高度；機身環向提高至 64 段。
- 主翼改採 8 個量測站位、41 點翼型；修正翼根弦長、後掠與上反角，小翼改採 6 個站位。可動翼面與滑軌依同一組站位定位。
- 修正水平尾翼、垂直尾翼（頂端 `1.805`）、發動機中心高度（`.278`）、進氣道風扇深度，以及機腹與起落架銜接。保留華信塗裝、9 個舵面、3 組起落架及 2 組風扇。
- `node --test test-b738-geometry.cjs`：目前 3 項通過，涵蓋有限座標、UV、動畫群組、起落架連接、輪胎接地及 GLB 主翼輪廓與厚度比對；`node --check js/airport-geometry.js` 通過。已檢視離線三視圖，尚未完成遊戲內 WebGL 視覺與動畫驗收。

## 1. 目前架構與系統現況

### 1.1 模組與檔案結構
- [index.html](file:///d:/同步/文件/My%20Briefcase/Coding/ATC-RCBS/index.html)：主進入點，載入標準 12 支 `js/` 模組（已移除臨時的 `js/b738-glb.js` 載入標籤）。
- [js/airport-session.js](file:///d:/同步/文件/My%20Briefcase/Coding/ATC-RCBS/js/airport-session.js)：航班排程、物理運動、地面衝突與無線電狀態機。
- [js/airport-console.js](file:///d:/同步/文件/My%20Briefcase/Coding/ATC-RCBS/js/airport-console.js)：控制台進度條（`#roster-arr` / `#roster-dep`）與航管操作介面。
- [js/airport-3d.js](file:///d:/同步/文件/My%20Briefcase/Coding/ATC-RCBS/js/airport-3d.js)：3D 攝影機、鍵盤/滑鼠操作與航空器標籤計算。
- [js/airport-lighting.js](file:///d:/同步/文件/My%20Briefcase/Coding/ATC-RCBS/js/airport-lighting.js)：天空、海域著色器、場景光照與航空器 Mesh 派發。
- [js/airport-geometry.js](file:///d:/同步/文件/My%20Briefcase/Coding/ATC-RCBS/js/airport-geometry.js)：程序化機體幾何、機翼、起落架、發動機與塗裝紋理繪製。
- `glb/B737-800.glb`、`glb/A321-200.glb`：僅作為 B737-800 與 A321-200 外型量測及比例校準參考檔。

### 1.2 航班與管制邏輯（`airport-session.js` / `airport-console.js`）
- **ATIS 延遲開播**：開場延遲 `2s` 透過 `pendingRadio.push({at:2,channel:'ATIS',...})` 播放，並同步設定 `chBusy.ATIS = 2 + d0`。
- **延遲進場與覆誦狀態分離（`spawnAt` vs `moveAfter`）**：
  - `FE308` 等延遲出現航班改由 `spawnAt = at4 + 80` 控制出現時機，`moveAfter` 專用於無線電覆誦等待。
  - `tick()`、`gndActive`、`airActive` 與 3D 可見度檢查改以 `spawnAt > game.time` 過濾，修正航空器於後推/滑行/進跑道/起飛覆誦期間短暫消失的問題。
  - `updateConsole()` 改以 `spawnAt` 控制進度條顯示，並於轉場（`isDepFlight(p)` 變更）時動態將進度條於 `#roster-arr` 與 `#roster-dep` 之間搬移。
- **重飛（`missed`）爬升時機**：等待塔台語音結束並由航空器開始覆誦時（`f.pendingGoAround = f.replyAt`）才開始爬升。
- **全數 1–6 號停機位開放與衝突陷阱**：`vacated` 時無條件開放 `stand1`–`stand6`（移除佔用檢查），並於 `gndActive` 保留 `gate`/`cleared`/`parked` 航空器，使誤滑進已佔用機坪觸發地面接近/碰撞。
- **平順接地減速曲線**：`flare` 採用 `t*(1.3 - 0.3*t)`，`rollout` 採用 `t*(1.82 - 0.82*t)`（`rollDur` 為螺旋槳 `18s`、B/C 類噴射機 `24s`、A/D 類噴射機 `30s`），消除接地瞬間急煞現象，並同步更新 `airport-3d.js` 的標籤速度計算。

### 1.3 3D 視角、操作與海域著色（`airport-3d.js` / `airport-lighting.js`）
- **視角與快捷鍵**：
  - 視角 1（塔台視角）支援 360° 水平自由旋轉（僅在視角 2 覆寫 `camera.yaw`），並修正水平拖曳方向（`camera.yaw -= dx * .006`）。
  - 新增 `P` / `p` 鍵盤快捷鍵切換模擬暫停/繼續。
- **遠海與天空防止裁切**：
  - 新增 `skyMesh`（`SphereGeometry(15000, 32, 18), renderOrder: -2`）與 `farSeaMesh`（`CircleGeometry(14800, 64)`，克隆 `waterMat` 並設 `depthWrite: false, depthTest: false, renderOrder: -1`），每幀跟隨 `(cam.x, cam.z)` 移動並依高度切換 `farD = camY > 40 ? 22000 : 17000`，消除地平線裁切與海域 Z-fighting。
- **金門海峽水面著色器（`kinmen-water-v3`）**：
  - 結合多尺度海湧、海流色塊、白沫（`foamFade`）、依距離衰減的高頻漣漪（`hfFade` over `140–1400`）、Fresnel `horizonCol` 反射，以及金門/烈嶼沿岸淺海青綠色漸層（`shelf`、`shallow`）。

### 1.4 機體幾何與 `AE102` (`B737-800`) 精準校準（`airport-geometry.js` / `airport-lighting.js`）
- **實心封口與曲面擋風玻璃**：
  - 全 4 款機型（`atr72`、`b738`、`a321`、`md82`）皆補上 40 面 `closeNoseCap()`（中心對齊 `(uTip*L, cyTip, 0)` 並修正繞序）與 `closeTailCap()`，消除機鼻與機尾空洞。
  - 新增 `drawCurvedSkin()`（4 段圓周細分）與 `skinXYZ()` 繪製黑色擋風玻璃（`#11151a`–`#161c24`）。
- **回歸程序化幾何與全機數據校準（`AE102` / `b738()`）**：
  - 已移除 `getMeshGroup()` 內的 `flights[0]` GLB 覆蓋，保留華信航空塗裝、9 個舵面連動與起落架收放動畫。
  - 全面參照 `glb/B737-800/B737-800.glb` 幾何數據進行校準：
    - 翼展與站位：`span: 5.21`、平滑機鼻與尾錐站位。
    - 駕駛艙窗戶：依 GLB `Object_3` 投影精確繪製 6 面主擋風玻璃與 4 面眉窗。
    - 機翼與小翼：5 段曲面 Blended Winglet（頂端至 `y = .905`）。
    - CFM56-7B 發動機短艙：`nFront = .162*L`、`nLen = .098*L`、`nr = .114`、`ny = .208`、`nz = ±.788`，附銅鈦色核心尾噴管。
    - 尾翼與起落架：校準水平尾翼（`y = .555→.665, z = .98`）與垂直尾翼（`y = 1.66`）；前起落架位於 `L*.394`（附阻力撐桿與滑行燈），主起落架位於 `-L*.005, z = ±.425`（附斜側撐桿）。

## 2. 待辦與已知事項 (Pending Items)
- **自動化測試與環境說明**：
  - **Node.js 環境差異**：原開發用本機 Windows 環境未安裝 `node`，故未於本機執行 `.cjs` 測試；於具備 Node.js（如 v24.x）的環境中可直接執行 `node --test test-airport-session.cjs`。
  - **修復 `test-airport-session.cjs`（接手首要工作）**：該測試仍停留在早期雙機舊版 API，導致目前 6 項測試全數失敗，需依現行 `js/airport-session.js` 更新：
    1. 離場指令已改為 `clearance` → `push06` / `push24` → `taxiD` / `taxiC`（已無舊指令 `taxi`），且須配合無線電覆誦等待（`moveAfter`）。
    2. 進跑道指令已由舊的 `backtrack` 改為 `lineup` / `lineupInt`。
    3. 目前共有 5 架飛機（含 `B7205`、`AE208`、`FE308` 到場後透過 `returnRoute` 轉場離場），並非 `B7205` 停妥即結束 `game.done === true`；航段時長亦改以 `airPace = 3.5` 與 `AIR_SPEEDS` 計算。
    4. 建議補齊新機制驗證：ATIS `2s` 延遲開播、`spawnAt` 延遲進場（`FE308`）、`missed` 等待覆誦才爬升、1–6 號停機位全開放與佔用衝突、`flare` / `rollout` 減速曲線。
  - **`validate-airport.cjs` 說明**：該腳本第 14 行會讀取早期靜態場景匯出檔 `coastal-airport.glb`；工作區目前未附該匯出檔屬正常狀況，不影響即時模擬與航管測試，接手驗證請以 `test-airport-session.cjs` 為主。
- **後續優化與清理**：
  - 若需進一步統一各機型精度，可比照 `b738()` 方式為 `A321-200`、`ATR 72-600`、`MD-82` 進行 3D 尺寸校準。
  - 磁碟上仍留有未載入的 `js/b738-glb.js` 與 `airport-lighting.js` 內的未使用輔助函式 `buildB738GlbGroup()`，確認無需保留後可予清理。


## 2026-12-10 — B737-800 第二組塗裝

- 機隊檢視器新增「第二組 · 華航參考塗裝」(`mandarin-ci`)，第一組 `mandarin` 華信經典雙藍線與金色海東青保持原樣。依使用者指定，第二組使用 CHINA AIRLINES／中華航空字樣、藍色機腹及華航梅花尾翼，並非華信金色標誌。
- 外觀參考：https://sketchfab.com/3d-models/china-airlines-b-737-800-587558b4d3ac4b2eb6e8fcdb47a445b7 。依公開預覽重建配色與位置，未取得或使用該模型原始貼圖；細部不代表與原資產逐像素相同。
- 梅花輪廓取自華航官方 2024 Sustainability Report 第 2 頁向量圖形，於 Canvas 程式繪製；來源 https://calec.china-airlines.com/csr/en/download/2024/2024-en-CSR.pdf 。不需執行時網路下載。
- 第二組為機隊檢視器專用變體，透過 `ATC_FLEET_VIEWER` 啟用。原始關卡航班清單及任務編輯器不增加航班。
- 檢查：`node --test tools/test-b738-liveries.cjs` 三項通過；確認兩組幾何相同、各自的塗裝 key、起落架／舵面／發動機群組，以及預設航班數不變。實際瀏覽器已確認雙組選單、切換與收起起落架操作。

- 第二輪校正：已成功操作 Sketchfab 嵌入模型旋轉與縮放。修正第二組為機鼻寬、向翼根收細的雙藍色帶，機腹保留白色；調整尾翼淡紫藍色覆蓋區與前段註冊編號。

- 第三輪：確認先前 Chrome SwiftShader 環境落入 Sketchfab fallback-sprite，並非真正 3D。另開不強制 SwiftShader 的 Chrome 後已啟動可連續旋轉的 WebGL 畫布，確認機腹、兩側及翼端帆。第二組調整為淡紫藍色中後機腹、白色前機鼻下緣與向後收束的深藍色帶；翼端帆移除重複深藍條，改為深藍下段、淡紫藍中段、白色頂端，沿曲面細分分色。第一組塗裝繪製區塊 SHA256 保持 aa0a237eeba70f0313e193b749544bb0d62ac27920810c8e5d9229b7eee769e9。仍為依視覺參考重建，未取得原貼圖，不宣稱完全重合。


## 2026-12-10 — B738 原始網格獨立驗證版
- 新增 `b738-original-mesh-lab/index.html`，正式遊戲及機隊檢視器不載入此版。來源 `_Data/glb/B737-800.glb`，保留原始 42,265 個三角面、法線與原 UV，提供原材質／雙塗裝投影／素模。
- 原 GLB 無骨架與動畫，部件以連通網格及位置分類，提供三組起落架與操縱面測試。動作轉軸、艙門、封邊、碰撞與襟翼滑軌尚未完成，不能作為正式動畫替代。
- 詳細檢查結果、來源授權及限制見 `b738-original-mesh-lab/structure-report.md`；瀏覽器驗證證據為同資料夾 `validation.json` 與三張 preview PNG。


## 2026-12-10 — B737-800 v2 外型精修版
- 新增機隊檢視器機型 `B737-800 v2`，與原 `B737-800` 並存，使用華航第二組塗裝。正式關卡仍沿用原型。
- `js/aircraft/b737-800/b738-v2.js` + `js/aircraft/b737-800/b738-v2-measurements.js` 使用 GLB 離線密集量測的機身 260 截面與兩引擎各 61 截面生成曲面。保留原版三組起落架、9 組操縱面與風扇旋轉架構。
- `node tools/test-b738-v2.cjs` 已通過，瀏覽器側面、正面、斜前及動畫控制檢查通過。開口樣本填補、誤差比較範圍及重建方法詳見 `tools/generated/b738-v2-report.md`，不可將截面誤差解讀為全機外型完全一致。


## 2026-12-10 — v2 同角度比對、黑玻璃與機腹修正
- 當時建立同座標、比例、鏡頭、光照的原 GLB／v2 比較頁，可選機鼻、引擎及全機身。比較頁及截圖已於 2026-12-11 移除；發現與限制已歸檔至 [B737-800 v2 開發紀錄](tools/b738-v2-development-notes.md)。
- v2 駕駛艙玻璃改純黑不反光材質，移出外殼避免白斑；機腹整流罩整合單層外殼，移除交疊鋸齒；量測殘差做雙向平滑，引擎補齊連續進氣唇和內壁。
- 原版 b738() 雜湊與先前相同；動畫結構維持。尚有機鼻局部曲率、引擎後部／吊架及既有艙門細節差異。


## 2026-12-10 — v2 機鼻底緣、尾噴管與吊架精修
- 追加來源量測工具 `tools/measure-b738-v2-refinement.py`，機鼻下緣排除輪艙內壁誤測、尾噴管採獨立中心及外徑截面、吊架由翼下接合區截面封閉重建。
- 原版 b738() 雜湊不變；既有起落架／操縱面／風扇動畫架構保留。
- 同角度比較頁與截圖已更新，測試結果及重建順序見 [B737-800 v2 開發紀錄](tools/b738-v2-development-notes.md)。


## 2026-12-10 — v2 機翼、翼端帆及尾翼精修
- 新增翼面離線截面量測工具與程序化 loft helper，修正主翼厚度／弧度、翼端帆彎折與厚度、水平尾翼翼根及垂直尾翼收束；比較頁新增三類觀察區與修正前後影像。
- 可動翼面中立形狀配合量測外型重塑，但原有 9 組動畫支點、軸線、控制角度／時序機制保留。華航尾翼圖案使用 v2 尺寸獨立快取，原版 b738() 雜湊不變。
- `node tools/test-b738-v2.cjs` 驗證量測輪廓、有限座標、動畫參數、黑色玻璃與單層機腹。詳細限制與重建順序見 [B737-800 v2 開發紀錄](tools/b738-v2-development-notes.md)。


## 2026-12-10：v2 局部接縫、滑軌外罩與機腹曲線

- 僅修改獨立 B737-800 v2。原版 b738() 以 LF 正規化後 SHA256 仍為 `1c341c4234ca673908381bec99d9553097982b7430bddf587583890f319957b4`。
- 滑軌外罩：舊版每側四個估算外罩改為來源每側三個主要外罩；每個使用 47 個縱向截面、32 個徑向取樣，補齊封口。內側合併原檔導軌與外罩量測；同時從翼面量測排除獨立外罩，避免重複包入翼面。
- 機腹：移除估算橢圓包絡，以 111 個縱向截面、96 角向取樣中的下半部射線重建單層機殼。有效下半部量測 4,975 點，242 個缺值依鄰近截面插補；平滑來源開口與小接縫，前後及側面漸接原機身。
- 固定尾翼獨立量測 97 個截面，與方向舵分開生成，移除額外接縫覆片；面板接縫做厚度平滑。尾翼梅花與華航機身塗裝沿用原 v2 材質。
- 同角度比較頁新增「滑軌外罩」「機腹曲線」「尾翼接縫」與「斜下」視角。已檢視側面、機腹與斜下截圖；本輪修正前截圖使用 `*-before.png`。
- 驗證：`node tools/test-b738-v2.cjs`、`node tools/test-b738-liveries.cjs`；保留 9 組操縱面、3 組起落架、2 組風扇介面及原動畫支點／軸。實際機隊檢視器載入華航塗裝，啟動控制面與引擎、收起起落架至 0%，無 Runtime errors。
- 限制：仍為截面程序化近似；外罩前部與機翼交界、尾翼低處銜接、輪艙細節尚非 GLB 逐面一致。現有動畫沿用，不代表所有極限角度的部件碰撞均已完成驗收。
- 完整重建順序：`python tools/measure-b738-v2.py` → `python tools/measure-b738-v2-refinement.py` → `python tools/measure-b738-v2-wings.py` → `python tools/measure-b738-v2-details.py` → `node tools/build-b738-v2-comparison.cjs`。


## 2026-12-10：v2 外罩前部與尾翼下緣銜接續修

- 中間／外側外罩的前部位於 GLB 主翼連通網格，先前只量測獨立外罩，因此前端缺段。新增四片 65 × 41 密集下表面，合併主翼與後段交界取樣；面板邊界採三次小幅平滑並漸接翼面。移除這四個外罩不適當的尖錐前封口，保留內側外罩與後端封口。
- 水平尾翼：移除向內外推的翼根，改用 96 個來源截面，翼根前緣由約 x=-1.995 修正為來源約 x=-2.459（最內側截面）；修正前伸與翹起。
- 垂直尾翼：205 個固定面截面延伸至 y=0.70，取消根部統一 0.05 厚度限制，恢復來源根部擴展。固定面依 v2 同一機身殼裁除內部／共面區，交界落回機殼；方向舵原動畫支點、軸及材質路徑保留。
- 外罩前段獨立驗證：132 個未參與烘焙的 GLB 比對點，平均高度誤差 0.040991 → 0.000674、最大修正後誤差 0.005742（場景單位）。此結果只代表這些外罩前段下表面點，不能推論全機或所有接縫的誤差。工具 `python tools/check-b738-v2-junctions.py`，結果 `tools/generated/b738-v2-junction-errors.json`。
- 對照圖保持相同座標、比例、鏡頭與光照。`tracks-belly-r6.png`、`junction-side-r6.png` 為本輪修改前，無 r6 後綴為修改後；比較頁也支援 `tracksOnly=1` 隔離獨立外罩（隔離來源不含主翼內的前段）。
- 原版 b738() 的 LF 正規化 SHA256 未變；9 組操縱面、3 組起落架、2 組風扇動畫設定與華航塗裝保留。測試：`node tools/test-b738-v2.cjs`、`node tools/test-b738-liveries.cjs`、上述獨立點驗證。實際檢視器控制面／引擎及起落架 0% 回歸檢查。
- 仍屬程序化近似：外罩前後段有局部平滑過渡差異，尾翼下緣及方向舵局部接縫在放大／平面光照下仍可見；不宣稱已與 GLB 逐面相同或完成所有動畫角度的碰撞校準。


## 2026-12-15 機坪標線第一輪修正

- 交叉檢視使用者提供的 Google Maps 與 Apple Maps 衛星圖，兩者放大控制皆達可用上限。
- `js/airport-details.js` 將橫跨六機位的連續白色斑馬紋改為 3～6 號停機區側邊與尾端的分段路徑，移除兩塊尚無影像依據的紅色實心區。1、2 號的細部地面區域、黃色停止線與引導線暫保留，仍待更清楚影像確認。
- 本輪依既有地圖座標目視估算，並非地理測量成果。未更動航機停機座標或空橋動畫。尚待瀏覽器目視驗收及細部對位。
- 參考 Google https://www.google.com/maps/@24.434703,118.367779,113m/data=!3m1!1e3 與 Apple https://maps.apple.com/frame?map=satellite&center=24.434846%2C118.368326&span=0.001788%2C0.003334 。

- 遊戲俯視驗收已完成第一輪截圖，六機位由左至右為 6～1。發現 6 號斑馬紋尾段可能與服務車道重疊，現有白色外框、橫向服務車道與黃色轉彎半徑仍需對照衛星圖修正，尚未通過精確對位驗收。臨時驗收頁已移除。

## 2026-12-15 機坪標線第二輪與畫面核對

- 更正先前「服務車道」判讀。遊戲既有 z=340 灰色橫帶及虛線無法從兩份衛星圖確認，已移除，另移除 z=330 橫向虛線。Google 靠滑行道側雖可見成對白色虛線，其位置與原遊戲橫帶不同，Apple 未清楚呈現，本輪暫不重建此部分。
- 移除六機位共用的制式白色 U 框。3～6 號步行斑馬紋補上航廈側短段，保留側邊與尾段分段配置，尾段不再與灰色橫帶重疊。
- 六機位黃色引導線改以較細線寬、雙向平滑曲線連到現有 N 滑行道基準，現有停止線及航機停止位置保留。曲線與通道尺寸為依衛星圖目視估算，尚非測量定版。
- 已在實際 WebGL 遊戲模型上以臨時固定俯視鏡頭確認六機位完整顯示、橫帶移除及曲線連續，並保存 apron-1-6-corrected.jpg 截圖。JavaScript 語法檢查通過，臨時頁已移除；scene.html 增加標線模組快取版本。
- 尚待更高解析參考確認各機型停止線、地面編號與個別設備區框線。本輪未驗收動態滑行路徑與新雙向引導線完全重合，不宣稱精確對位完成。

- 第三輪補正遺漏。重新核對 Apple 衛星圖後，斑馬紋繪製範圍由 3～6 號擴至 1～6 號，另補 6 號西側空地獨立三邊通道，不新增停機位。先前因只繪製四個機位而漏畫 1、2 號，並非有空橋就不需要地面通道。西側及 1、2 號沿用目視估算座標，仍待畫面對位，語法檢查通過。快取版本 apron-20261215-3。

- 第四輪統一斑馬紋。地面七處使用同一 zebra() 函式，白條長寬 2.2 × 1.15 地圖單位、節距 2.4，完整白條置中排列，避免末端裁切成碎條。移除共用航廈廊道在 apron 模式自帶的另一套密集白條，防止 6 號與地面標線尺寸不一致。各段通道總長度仍依目前估算配置，西側通道較窄，尚非精確測繪。
- 已用遊戲 WebGL 固定俯視鏡頭核對左側獨立區與 6～1 號共七處完整入鏡，保存 apron-seven-zebras.jpg。兩支修改 JS 語法檢查通過，臨時驗收頁已清除。空橋下部分白條與機體遮蔽仍依實際模型顯示。
第五輪依機坪近照與先前衛星全景修正。3～6 號從廊道端點引出短段，再分岔至機位側邊。1、2 號與西側空地獨立配置。白條寬 0.38、節距 0.76 地圖單位，移除黑底黃短線占位圖形。已用新版航廈俯視檢查，轉折位置依遊戲機體調整，黃色停止線及設備框未精確校準。

## 2026-12-15 機坪旅客動線改採遊戲停機位置

以 6～1 號進場終點及 34 單位機位間距配置白條，3～6 號從廊道口接出，1、2 號保留地面備用線，西側空地接至 6 號。前後分支分別參考噴射機前門與 ATR 後門，黃色短線為遊戲對位參考。未改航機運動與空橋。已檢查初階任務 B737、ATR 俯視畫面。相鄰大型機翼尖間距小，未驗證所有機型組合及動態通行。

- 依使用者要求移除 6 號機坪西側無明確用途的獨立斑馬紋與其接線，保留 1～6 號旅客動線。標線快取版更新為 apron-20261215-7，JS 語法檢查通過。

## 2026-12-15 四機型停止線

六機位依 landingGearSpecs 鼻輪軸距換算四條停止線，從航廈向外依序為 MD-82、A321、B738、ATR。一般滑入曲線採 24 單位，初階任務及備用航班 2、5 號起點對齊到場座標。已核對四款模型輪軸、靜態多機俯視與 1、2 號接橋。未驗證所有動態轉彎及後推。

## 2026-12-15 機坪編號、空橋與設備框

六機位引導線左側加入黃底黑字編號，右側設白色設備框。1、2 號空橋基座旁加紅色斜紋區，依遊戲配置示意，未量測完整伸縮範圍。N 滑行道及分支採共同中心線，相鄰機位曲線改在中點相接。已通過語法檢查與新版航廈俯視檢查。航機動態路徑仍沿用既有轉彎參數。

## 2026-12-15 兩座空橋對位

1、2 號停機深度統一為 307.6，調整到場終點、任務編輯器及舊 1 號預設離場座標轉換。紅框按基座、收合端與最遠接橋端預留空間，前段步道移至框外，停止線左端縮短。使用兩架 B737-800 靜態對照收合與接橋。其他機型依前門位置估算，未逐幀驗證。

## 2026-12-15 A321 與 MD-82 空橋行程

移除 1 號右側獨立弧線。兩處紅框靠機身側擴寬 0.93 地圖單位，縮短相鄰停止線端點。接橋端退回 0.01 模型公尺。兩機型互換 1、2 號各測 121 個往返位置。相對舊框最大突出 A321 0.1792、MD-82 0.5889，均小於加寬量。密封端與機身取樣頂點最小間距約 0.0098、0.0086 模型公尺。檢查主要活動件包圍盒及機身頂點，未作所有三角面連續碰撞測試。

## N 滑行道與鼻輪對位

依 Google、Apple 機坪段衛星圖，沿遊戲 N 中心線配置分段雙線、道肩短線及機位分支圓形編號。一般進位曲線採橫向 17、縱向 24，A 端銜接採 nx。前進 taxi、parking 依鼻輪軸位置計算前方路徑交點。已測 B737 從 N 向西轉 B，後推與近距離特殊進位仍需個別檢查。

### 2026-12-15　N 滑行道與機坪對位
- 比對 Google Maps、Apple 地圖，將 B 移至 6 號西側，更新場景、雷達及滑行路徑，補 B 兩側橫向標記、彎道路肩短線，收齊 D 接點。位置按遊戲比例估算。
- 後推依各機型鼻輪軸位置反推機身座標，滑往 A 的最後一段延伸方向計算，保留停等點。
- B737-800、A321-200、ATR 72-600、MD-82 各測 1～6 號，雙向後推 48 組，經 A/B/C/D 滑出及進坪各 96 組。每 0.05 秒計算鼻輪中心至最近黃線線段距離，最大約 0.044 圖面單位，最窄導引線半寬 0.2。單機路徑測試，不含機翼淨空與交通衝突。

### 2026-12-15　A、B、C、D 聯絡道
- 比對 Google 與 Apple 衛星圖，補上跑道端導引曲線、彎口鋪面、肩線短條與深色底等待線，移除紅框。為避開 A 曲線，縮短 24 入口白條並移動編號。位置與比例為遊戲估算。
- 依鼻輪軸距設定停等，距第一條實線中心 6 圖面單位。進跑道和落地滑跑銜接脫離時預先計算轉向。
- 4 型 × 4 道，滑至等待點 16、進跑道 32、落地脫離 16、ATR 交叉口 4，共 68 組。每 0.05 秒量測鼻輪軸縱向投影至最近導引線段或跑道軸線，最大偏差 0.1704 圖面單位（MD-82 由 A 脫離），黃線最小半寬 0.425。未含跑道頭 180 度迴轉及多機衝突。

### 2026-12-15　06／24 跑道與夜景
- 參考 Google 和 Apple 衛星圖重整位移入口箭頭、入口白條、瞄準點、接地區、海側加寬段和 24 端折線。迴轉黃線為遊戲設計，入口白條縮短以避開導引線。
- 兩端用共用曲線繪製與滑行，依鼻輪軸距提前轉向。跑道邊燈和光暈避開聯絡口與加寬段，調整機坪光源範圍與進場燈光暈，移開東端天線架。燈光為視覺近似。
- 4 型各由 A～D 進入兩方向，另含 ATR 四組交叉口起飛。36 組自等待點至離地，含 28 組回滑迴轉，每 0.05 秒量鼻輪縱向投影至最近導引線或跑道軸，最大約 0.00755 圖面單位。未驗證主輪、翼尖淨空及真機轉向限制。

### 2026-12-15　跑道黃線與輪胎接地
- 跑道轉彎、進出口曲線及端外折線改為 #dcc682。滑行道、機坪保持 #e8bf53。
- 壓縮鋪面與標線高度，最高標記為 0.0932，輪胎接地基準 0.0962，補償俯仰與側傾。調整俯視深度精度及備用繪圖順序。
- 修正 24 最後進場段與模擬跑道軸線的夾角。node dev/ground-check.cjs 可重跑四機型六機位 96 組離場與 96 組到場。每 0.05 秒檢查鼻輪平面投影與最近導引線或跑道軸。單機測試，不含多機衝突或全航程。

### 2026-12-15　相機反光修正
- 自訂相機依投影模式設定 Three.js 正交旗標，將觀察座標轉為負 Z 朝前。透視鏡頭使用實際視點並補償投影矩陣，保留畫面與 HUD 對位。
- 比對 24 跑道俯視及 ATR 72 機鼻近景，原有局部亮斑消失。另檢視夜景與透視畫面。未更動材質、燈光強度或滑行路徑。

### 2026-12-15 跑道兩端與海岸
- 06 內移入口前增加分格鋪面及白箭頭，24 外側改雙、單人字紋。依 RCBS AD 2.12、2.14、2.19 調整兩端航向台、滑降台和 06 右側 PAPI。鋪面材質及設備外型為衛星圖估算。
- 延伸場區地形至兩端航向台外，修正全島地形遮蓋。增加乾草色差、排水溝分段、巡場道圍籬與東側海堤。
- ground-check 到離場各 96 組，所有階段 out=0。日間俯視、斜視截圖驗收。

### 2026-12-15 草地、林帶與跑道磨耗
- 依 Google 與 Apple 衛星圖估算 06 北側樹林、海側防風林及裸土分布。以連續材質取代分格色塊，修正區域地形覆蓋沙灘。
- 跑道黃線獨立淡化與斑駁處理，瀝青增添色差，兩端接地區沿中線兩側模擬積膠。保持原有路徑。
- 日間四視角檢查及 ground-check 到離場各 96 組，out 均為 0。

### 2026-12-15 接地積膠與混凝土磨耗
- 06／24 接地區以斷續縱向輪痕及局部積膠覆蓋瀝青與中線，保留原有導引線幾何。
- 機坪及滑行道改用鋪面內的接縫、色差與修補板塊，1～6 坪增加示意主輪痕。磨耗為視覺模擬。
- 日間四視角截圖確認，ground-check 到離場各 96 組，out 均為 0。

### 2026-12-15 機坪與滑行道混凝土材質
- 接縫對比降低 60%，依畫面比例淡出。板塊色差降低 75%，改用連續風化色斑、局部修補與柔化輪痕。四個日間視角確認，未更動標線及路徑。

### 2026-12-15 機坪標線舊化
- 1～6 坪引導線、停止線、方框與轉彎編號、行人斑馬紋、設備框及 1、2 坪紅色空橋區加入局部褪色。保留遊戲用地面編號，位置未經現場核實。日間全景及近景、到離場各 96 組驗收。

### 2026-12-15 機坪編號及軍用航站外觀
- 移除六個機坪方框號碼與轉入圓形號碼，保留航廈牆面號碼及引導線。遊戲與檢視室共用的軍用航站增加國旗、字牌褪色及屋簷雨痕。保留原標語。日間截圖、到離場各 96 組驗收。

### 2026-12-15 西側航站與機坪
- 參照照片調整屋頂、迷彩牆、柱廊和招牌，取消綠屋面條紋。依 Google 與 Apple 影像改為三處雙向弧線，內側圓角依淡痕估繪，省略地面編號。日間截圖檢查，既有到離場測試各 96 組通過。

### 2026-12-15 軍用航站側俯視驗收
- 擷取軍用航站左右兩側斜俯視圖，確認綠色主屋頂、迷彩外牆、白色航站、左側棚廠、柱廊及屋頂標語的相對位置。
- 本次僅進行畫面驗收，未再修改模型、標線或航機路徑。

### 2026-12-16 夜間助航燈與地圖核對
- 補 A–D 聯絡道藍色邊燈、等待線兩側交替黃色警戒燈，以及 06／24 端分開控制的順序閃光。俯視燈點隨縮放調整尺寸。
- 到場與離場各 96 組路徑檢查通過。已檢視聯絡道與 06 端夜間俯視畫面，後續仍須驗收完整夜間場景。
- Google Maps 已從全場視野實際拖曳、放大至 24 端、東側聯絡道及航廈機坪，核對跑道頭、端外箭紋鋪面與航廈配置。上一輪只查看使用者提供的 06 端視野，本次補作移動與縮放。
- 衛星圖無法逐盞確認助航燈及閃光頻率。燈位含依場景鋪面推估的部分，不視為測繪成果。
- 待續核對西側各聯絡道與 06 端外側設備，並驗收千呎牌照明、指示牌、障礙燈和機坪照明。

### 2026-12-16 西端比對與夜間照明第二階段
- 實際移動、拉近 Google Maps 西側與 06 端，核對混凝土長條鋪面、白箭頭區與端外設備區。設備型號與逐盞燈位仍無法由衛星圖確認。
- 機坪高桿照明改為朝機坪方向的柔邊聚光燈，限制向四周散射，保留航廈補光。
- 等待位置及滑行道指示牌加入日夜亮度調節，降低牌面過亮。
- JavaScript 語法檢查通過。本階段仍待夜間畫面驗收，千呎牌及障礙燈尚未完成。

### 2026-12-16 千呎牌與障礙燈
- 加入雙向剩餘距離千呎牌，依現有 3004 公尺跑道尺度換算，每千呎配置，黑底白字並與其他指示牌共用日夜亮度。
- 主塔台與雷達塔補深度測試的紅色障礙燈。
- 千呎牌位置為遊戲尺度推算，尚未逐面核實實際設置位置。
- 語法及到離場路徑回歸測試已執行。夜間驗收頁的瀏覽器載入逾時，本批仍待畫面驗收，未產出可交付截圖。

### 2026-12-16 夜間畫面重試
- 成功進入夜間場景並截圖，確認先前導航逾時後頁面其實已載入至任務簡報，非已證實的場景啟動失敗。瀏覽器未記錄 error。
- 畫面可見機坪光照、藍色邊燈與等待位置燈。發現草地溢光亮斑後，收窄聚光角並調近照射目標。
- 收窄後語法檢查通過，仍待對照截圖。千呎牌及障礙燈近景尚未逐一驗收。

## iPhone SE2 任務載入崩潰排查

- 使用者回報輕量與行動畫質在任務載入時偶發 Edge 分頁崩潰，成功進入後可正常遊玩。尚無裝置崩潰紀錄，原因未確定。
- 手機停用載入完成後的未出場機體背景預建，改沿用出場時 ensureAirframe 的按需建立入口，減少初期保留的模型。兩個場景同步更新腳本快取版本。
- JavaScript 語法檢查與預建／按需入口檢查通過。仍待 iPhone SE2 實機重複載入確認，尚未宣稱修復。

## Ultra 手機載入植被記憶體調整

- 查明低畫質原先仍先配置最多 85,000 組草叢再減少繪製。改為草叢密度大於零時才建立草叢遮罩與模型。輕量模式不建立，切換畫質後可按需建立。
- 手機草叢配置上限降至 8,500 組，Mobile 10% 顯示其全部，手機較高畫質亦沿用此上限。桌機上限維持 85,000。分塊完成後釋放草叢來源幾何，遮罩讀取後釋放 Canvas。
- 腳本語法檢查通過。尚待 iPhone SE2 實機反覆進入任務確認，未證實分頁崩潰已消除。

## 草叢依畫質按需建立修正

- 取代前節手機固定 8,500 組上限。輕量草叢零配置，Mobile 按需配置最多 8,500 組，高畫質與 Ultra 按需配置完整 85,000 組，再按各設定密度顯示。
- 切換容量時先移除舊分塊並釋放幾何、材質與實例資源，再建立新容量。降回輕量釋放全部草叢，不保留完整容量快取。
- 使用實際 updateGrass 函式做隔離測試，驗證輕量初始零配置、Mobile 初始僅 8,500、重複更新不重建、高畫質切換才建立 85,000，以及釋放先於重建。語法檢查通過。
- 上述確認限於草叢配置路徑，未量測 SE2 的整體記憶體峰值，仍待實機重複載入與畫質切換驗證。
## Ultra 低畫質樹葉、接觸貼圖與反射配置

- 葉片層數為零時不建立樹葉實例及分塊。切換到啟用葉片的畫質後按需建立，回到零葉片則移除並釋放幾何、實例與材質。共用 256px 葉片圖集仍供樹冠使用。
- 輕量與 Mobile 樹冠接觸遮罩使用 512×192，高畫質恢復 2048×768；換尺寸時釋放舊 GPU 貼圖及 Canvas。
- 簡化資產的建築陰影烘焙貼圖由 2048×768 降為 512×192，保留世界座標覆蓋及相同比例柔化，烘焙後釋放來源 Canvas。此烘焙僅用於簡化資產。
- 已查航廈／地面反射目標按實際啟用的 glass／puddles 選項建立，預設低畫質值為零。後製初始目標僅 1×1，關閉後製時直接繪製，未改完整反射與後製效果。
- 使用專案 Three.js 和模擬 Canvas 進行植被場景測試，驗證低畫質不建立樹葉、Mobile 僅 8,500 草叢、高畫質恢復葉片／85,000 草叢／完整接觸貼圖，以及降級釋放後再次升級。語法檢查通過。測試未涵蓋 GPU 實際上傳與 iPhone SE2 記憶體量測，仍待瀏覽器與實機驗收。

## 電腦版 Ultra 畫面與鍵鼠回歸驗證

- 使用桌機 Chrome、1280×720、實際 WebGL 場景測試。經由設定與工具的畫質表單套用設定，依序驗證輕量 → Mobile → Ultra → 輕量 → Ultra。
- 輕量初始草叢與葉片均為零，Mobile 草叢 8,500、葉片零，兩者未使用反射繪圖目標。切回 Ultra 後恢復完整草叢容量、葉片、4096 陰影設定與完整後製選項。反覆升降畫質後恢復成功。
- 透視及降雨測試確認實際建立 1536×896 反射目標與 1280×720 後製目標。已目視檢查俯視植被／機坪／跑道和降雨透視畫面，未見黑畫面或場景缺失。
- 滑鼠點選飛機、滾輪縮放、左鍵旋轉、右鍵平移、P 暫停／繼續與數字視角鍵通過。瀏覽器 Runtime／console error 記錄為零，WebGL context 未失效。
- 測試使用本機靜態伺服器及無頭 Chrome，診斷攔截只存在測試伺服器回應，未寫入遊戲腳本。結果不代表 iPhone SE2 實機穩定性或長時間效能驗收。
## iPhone SE2 載入再排查：衛星影像解碼尖峰

- 查明三張衛星圖在輕量與 Mobile 仍使用原始影像，尺寸為 4096×2368、4096×2048、4096×4096，原始 RGBA 約 133 MiB，尚未計入 GPU 貼圖及 mipmap。此為明確資源負擔，尚無 SE2 崩潰紀錄可證實唯一原因。
- 新增 assets/region-sat-outer-compact.jpg（1024×592）、kinmen-sat-hd-compact.jpg（1024×512）、kinmen-sat-near-compact.jpg（1024×1024），RGBA 合計約 8.3 MiB。輕量與 Mobile 使用小圖，高畫質與 Ultra 按需載入原圖；經典場景手機亦使用小圖。
- 衛星圖改為逐張載入。畫質切換取消舊的未完成請求，忽略過期回呼，替換貼圖時釋放舊 GPU 資源及影像來源。低畫質各向異性上限 2，高畫質維持 16。兩個入口更新 airport-lighting 快取版本為 satellite-memory1。
- 隔離測試通過小圖初始路徑、逐張載入、恢復原圖、替換釋放與快速切換取消。桌機 Chrome 實際請求檢查確認輕量未請求三張原圖，切到 Ultra 後原圖載入，畫質往返及鍵鼠回歸通過，無 Runtime／console error 或 WebGL 失效。
- 本次核對 GitHub Pages 的 scene-v2.html 仍引用 airport-lighting.js?v=draw27，尚未包含本機 satellite-memory1 修正。需將三張新增圖片與修改後的 JS、入口一併部署，才能在手機測試修正版。
- 桌機瀏覽器模擬不能代替 iPhone SE2 的 WebKit、記憶體限制與實機崩潰驗證。
- 補充驗證：Chrome iPhone UA／觸控模擬完成四次任務進入（輕量、Mobile、輕量、Mobile），均只請求小型衛星圖，無 Runtime error 或 WebGL context lost。此結果不等同 SE2 實機穩定性保證。

## SE2 分階段初始化紀錄與隔離測試

- 新增 diagnostics.html、js/diagnostics-page.js、js/scene-diagnostics.js。正常場景啟動會在同一瀏覽器本機儲存初始化紀錄，保留最近四次；每個 checkpoint 只寫入本次紀錄，歷史只在新任務建立時輪替，減少診斷自身的配置負擔。沒有向外傳送紀錄。
- 紀錄包含模組載入、console、WebGL 建立、renderer、衛星圖請求／解碼、額外植被、航廈、個別機體、場景項目組裝、逐網格建立、首幀 GPU 提交與首幀返回。捕捉 JavaScript／Promise／資源／console 錯誤及 WebGL context lost／restored，並保留尚未完成階段。
- 診斷頁提供完整載入及五個停止點（模組後、WebGL 前、renderer 後、機體後、首幀前），另可分別停用衛星、額外植被、航廈、機體、天候與機體特效。停用僅在 diagnostics=1 明確啟用時生效。刻意停止及關頁也會留下未完成紀錄，需配合測試參數判讀。
- 修正初始化順序風險。WebGL context 事件在 renderer 建立前註冊；Ultra 模組依序載入並讓出主執行緒；renderer、機體及場景網格分批建立，首幀之前先準備網格。移除固定 2.5／3 秒強制完成載入，改為首幀返回且必要衛星圖就緒後才完成。
- 初始 WebGL 建立失敗時顯示載入失敗並留紀錄。畫質、模型、材質、反射設定保留。診斷停用航廈也會略過依賴航廈的簡化資產烘焙。
- Chrome 實際 WebGL 測試通過五個停止點、五個停用測試、跨導覽保留四次紀錄。隔離測試期間無 Runtime／console error。紀錄輪替及明確啟用開關的隔離測試亦通過。
- 桌機 1280×720 的輕量 → Mobile → Ultra → 輕量 → Ultra 畫質恢復，以及滑鼠選機、滾輪、左鍵旋轉、右鍵平移、P／數字快捷鍵均通過，完整植被、原圖與反射恢復。拖曳自動化已改為傳送一致的按鍵狀態，避免測試工具在拖曳中釋放 capture 造成誤判。
- Chrome iPhone UA／觸控模擬反覆進入四次輕量／Mobile 任務通過。此測試不能重現 SE2 的 WebKit 程序或 GPU 崩潰。SE2 實際崩潰階段與根因尚待裝置紀錄確認，未宣稱問題已根治。
- 部署本批全部修改與新檔案後，使用同一台 SE2、同一個 Edge 開啟 diagnostics.html，選 Mobile 執行完整載入。若崩潰，重新進診斷頁複製紀錄；依尚未完成階段與隔離結果繼續定位。
- 補充回歸：共用初始化改動後，經典場景可正常完成首幀與進入任務，數字視角切換通過。

## SE2 實機初始化紀錄與手機視角 1

- 使用者提供兩筆 SE2／iOS 18.7.2／Edge Mobile 完整初始化紀錄，兩筆 complete=true、active=[]，均完成 renderer、mesh-preparation、gpu-first-submit、first-frame 與 ready。ready 分別約 38.70 秒與 15.24 秒，無錯誤或 WebGL 失效事件。第二筆為一般入口。原先偶發崩潰的唯一原因仍未確認。
- 手機視角 1 依管制條右緣、HUD 右側安全邊界及 Canvas 原點計算可用空間中央，保留塔台至航機的 yaw 與原有俯角。預設追蹤倍率由 14 調至 22，約為原先 1.57 倍。
- 追蹤中的水平位移使用即時縮放倍率，確保捏合縮放與單指旋轉後仍維持航機在可用區域中央。橫直向切換依目前版面重算。桌機沿用原倍率與位移公式。
- Chrome iPhone UA／觸控模擬在 667×375、375×556 檢查投影位置、塔台方向、單指旋轉及捏合縮放通過，另以 1280×720 桌機檢查原有視角 1 公式與倍率通過。未記錄 Runtime／console error。手機實機畫面仍待使用者確認。
- 經典與 Ultra 的 airport-3d.js 快取版本均更新為 mobile-follow-center1。
## 手機管制條 ICAO 代碼單行顯示

- 手機 ICAO 機場代碼字級由 9px 改為 7px，縮小徽章內距與字距，目的地列改為單行。代碼固定保留寬度，過長城市名稱以省略號呈現，避免代碼被擠到第三行。桌機規則沿用原設定。
- Chrome 手機模擬於 375×556 及 667×375 核對 ICAO 與目的地文字垂直置中相同、代碼完整位於列內，較長目的地也維持同列。手機視角 1、拖曳、捏合縮放與桌機追蹤視角回歸通過。無 Runtime／console error。
- 兩個入口的 scene-mobile.css 快取版本更新為 icao-compact1。手機實機顯示仍待使用者確認。
## 手機工具列無框圖示與高度縮減

- 手機工具列圖示按鈕與相機選單移除外框，未選取背景透明。選取、暫停、開啟雷達及工具狀態保留黃色提示；跑道進場／占用警示色仍保留。
- 工具列上下內距由 4px 改為 2px，控制項高度由 26px 改為 22px，圖示寬度 24px。667×375 橫式工具列高度由 36px 降為 28px；375×556 直式亦可排成單列。桌機規則未改。
- Chrome 手機模擬確認未選取圖示 border=0、背景透明，選取雷達呈黃色。視角 1 置中、單指旋轉、捏合縮放及桌機追蹤視角回歸通過。已擷取橫式、直式及選取狀態畫面，無 Runtime／console error。
- 兩個入口 scene-mobile.css 快取版本更新為 toolbar-flat1。
## 手機 ATIS 訊息欄格式統一

- ATIS 改為獨立標籤加黑底訊息框，與無線電欄共用視覺規格：19px 高、標籤間距 5px、訊息內距 9px 與相同背景／細框。移除包覆整列的玻璃底、外框及額外內距，保留原跑馬燈流程。
- Chrome 手機模擬橫直向確認 ATIS 顯示、背景／高度／內距與無線電訊息欄一致。工具列、手機視角追蹤、捏合及桌機追蹤視角回歸通過，無 Runtime／console error。
- 兩個入口 scene-mobile.css 快取版本更新為 atis-message1，已擷取橫直向畫面。此項樣式調整套用於手機版。
## 指令數量確認與手機橫式限定

- 以現行 AirportSession.actions／targetSeat 實際邏輯核對合法狀態，正常遊戲最多六個選項。晴朗到場有兩個 ILS、兩個目視及兩個盤旋入口；盤旋中為兩個 ILS、兩個目視及兩個高度變更；脫離後可選 1～6 號機位。移交條件不會讓這些六選項狀態再加一個。
- 新增 js/scene-orientation.js，兩個場景入口加入橫放提示 dialog。移除手機專用直式排版，手機直向時顯示提示並阻擋操作，模擬時間凍結；橫放後繼續，保留使用者原本的手動暫停狀態。
- Ultra 在首次直向開啟時，先等待橫放才開始載入 3D 模組。載入中轉向會在下一個模組／機體／網格邊界等待，避免 resize 事件在網格準備完成前提前送出首幀。遊戲暫停期間 previous 時戳持續重設，恢復後不補跑直向等待時間。
- 支援 ScreenOrientation.lock 的手機瀏覽器，在使用者操作時嘗試全螢幕與 landscape 鎖定；失敗時保留手動橫放提示。iPhone 採橫放提示並提示必要時解除系統直向鎖定。原生 API 有瀏覽器及全螢幕前置限制，無法保證由網頁強制改變 iPhone 系統方向。[MDN ScreenOrientation.lock](https://developer.mozilla.org/en-US/docs/Web/API/ScreenOrientation/lock)
- Chrome iPhone UA、375×556／667×375 模擬並停用原生 lock API：首次直向尚未載入 THREE／game；載入中轉向暫停模組與網格；橫放完成 first-frame／ready；遊戲中直向凍結時間與阻擋快捷鍵；恢復不追時；原先手動暫停仍保留。全數通過，無 Runtime／console error。
- 原生鎖向的隔離測試通過可信使用者操作限制、全螢幕前置步驟與拒絕時的提示退回。桌機 Ultra 全畫質切換恢復、反射及鍵鼠回歸通過。SE2 實機方向操作仍待確認。
- 快取版本更新為 landscape-only1，新增 scene-orientation.js?v=landscape1，部署時需包含新增檔案。
## 手機與桌機管制選項精簡文字套用

- 依使用者確認的 53 項原文對照表更新共用 AirportSession.actions 顯示文字，06～09 保留 A／B／C／D 單字母。跑道採 06／24 前綴，盤旋、高度、落地脫離、機位及移交選項使用確認後的簡寫。兩個原本不同字樣的 6000 呎爬升指令統一顯示「升至 6000 呎」。
- 席位資料增加 shortLabel 供移交按鈕使用，完整站名仍供通話與其他既有欄位使用。指令鍵值與排序經 132,192 個狀態比對一致，53 項原文皆符合指定對照，模擬及通話程式來源比對一致。
- Chrome 實際 WebGL 測試涵蓋經典／Ultra × 手機觸控模擬／桌機滑鼠四種組合。點選離場許可後航機進入 cleared，後推文字、六個進場選項、盤旋高度選單／返回、六個機位選項驗證通過，無 Runtime／console error 或 WebGL 失效。
- node dev/ground-check.cjs 到場與離場各 96 組通過，各階段鼻輪取樣 out=0。JavaScript 語法檢查通過。
- 手機與電腦共用同一組精簡按鈕文字；兩個入口 airport-session.js 快取版本同步更新為 command-labels1。
## 管制選項保留原定位與遮擋修正

- 管制選項持續顯示於選取航班旁，保留桌機 14px、手機 12px 的水平間距。一般 HUD 堆疊中指令區層級提升至 100，工具列／ATIS、雷達、訊息、一般提示與 FPS 面板均位於其下；阻擋式設定及任務視窗維持獨立層級。
- 將既有警示、分數提示及 FPS 面板納入同一 HUD 堆疊，固定位置規則沿用。指令區加不透明深色底，避免底下元件文字透出，尤其在無線電忙碌、按鈕呈半透明時。
- 指令區以按鈕實際範圍計算高度，超出視窗底部時向上收齊，連接指示隨選取航班調整。高度超過安全可視範圍時提供區內捲動，手機按鈕不壓縮。避開以包含偽元素的 scrollHeight 推算高度，以免連接指示造成定位偏移。
- Chrome 實際場景檢查經典／Ultra × 桌機／手機模擬四組合，六選項在工具列、ATIS、雷達及 FPS 開啟下的九點命中檢查通過，水平定位維持原間距。568×280 小型橫向視窗、近底部航班、加高選項捲到末項、觸控／滑鼠下令及設定視窗層級均通過。
- 另以全畫面 FPS 背景壓力畫面核對指令仍清晰可見。全程無 Runtime／console error。手機實機顯示仍待部署後確認。
- 兩個入口 scene-mobile.css 與 airport-console.js 快取版本更新為 action-priority1。
## 管制選項背景透明與桌機視角 1 拉近

- 依使用者要求將管制選項區背景改為透明，保留既有按鈕色彩、航班旁定位及指令優先層級。
- 桌機與手機視角 1 的預設追蹤倍率統一為 22，桌機由原本 14 拉近，約為原先 1.57 倍。追蹤偏移依即時縮放倍率計算，縮放後維持畫面定位；塔台至航機方向沿用原公式。
- Chrome 實際場景驗證經典／Ultra × 桌機／手機模擬四種組合：選項區背景為透明、預設倍率 22、投影位置及塔台方向正確。桌機滾輪／旋轉、手機捏合及切回視角 1 重設倍率皆通過，無 Runtime／console error 或 WebGL 失效。已擷取桌機與手機畫面核對。
- 兩個入口 scene-mobile.css 快取版本更新為 actions-transparent1，airport-3d.js 更新為 follow-close2。實機畫面仍待部署後確認。

## 手機直式版面（經典與 Ultra）
- 解除手機強制橫放提示與自動橫向鎖定，橫直旋轉沿用同一個任務、renderer、選取航班與暫停狀態。
- 直式工具列 34px、進離場航班列 64px、所選管制條 52px、管制選項／狀態區 78px、訊息區 144px；另預留系統安全邊界。使用 100dvh，只有鏡頭吸收手機高度及瀏覽器工具列的差異。
- 航班列沿用原有選取按鈕，只顯示班號與 ICAO，可左右滑動；詳細管制條只顯示所選一個。指令沿用原本 handler，以三欄兩列顯示；沒有指令時顯示航班目前階段／通話狀態。
- 直式 ATIS、TWR、GND、APP 固定保留各頻道最新訊息，長訊息可在各訊息框內捲動。橫式與桌機保留原訊息動畫和版面。
- 驗證：本機 Chrome 觸控模擬，經典／Ultra 的 390×744、390×844、375×556 直式、667×375 橫式及 1280×720 桌機。確認高度差只影響鏡頭、指令生效、六個選項可點選、航班觸控選取、單指拖曳、雙指縮放、無指令狀態、訊息保留、旋轉保留選取、桌機鍵盤與滑鼠縮放／旋轉回歸；無 Runtime 錯誤或 WebGL context loss。尚未實機 iPhone 驗證，未部署。


## 直式視覺依核准模擬圖調整
- 直式改為深色藍黑底、青綠分隔線、金色選取框；航班列只顯示班號／ICAO，提供左右瀏覽按鈕。
- 所選航班顯示班號、進離場標籤與航線／機型／狀態摘要，取代原本淺色三格管制條。指令採綠色與等待警示琥珀色。
- 工具列加入返回任務選單、鏡頭角落顯示視角與所選班號。訊息直接由 ATIS 開始，不放「訊息」標題；TWR／GND／APP 在直式顯示中文席位名稱，其他版面保留英文。
- 固定區域高度不變；經典／Ultra 直式自動驗證包含指令、六鍵命中、觸控選取／拖曳／縮放、高度差、訊息保留及旋轉／桌機鍵盤回歸。尚未部署或實機驗證。


## 直式鏡頭覆蓋指令與配色定稿
- 管制選項直接覆蓋鏡頭底部，依指令數量呈現一列或兩列，取消獨立操作帶。
- 離場航班使用深藍綠底、青綠細框與白字，選取時提高框線亮度。管制選項使用深綠／深琥珀純色及 1px 同色系亮框，無漸層或陰影。
- 保留鏡頭與航班列分隔線，管制條摘要到訊息區分隔線及 ATIS 上緣均實測 14px。近場訊息底部保留 14px 與安全區域。
- 管制條加入「往／自 城市 ICAO」標籤，摘要顯示航空公司、機型與狀態；移除鏡頭左上角視角與班號。
- 經典與 Ultra 本機瀏覽器驗證六個指令可點選、兩列覆蓋位置與樣式、間距及機坪視角。未部署，尚未實機 iPhone 驗證。


## 手機直式視角 5 縱向俯視
- 僅手機直式視角 5 使用 90 度相機方向，依鏡頭高度取景，跑道沿畫面長邊排列。航班與滑行道畫布標籤維持正向，機場地面標線隨實景旋轉。
- 平面拖曳使用相機方向反算座標，雙指縮放保留；觸控按住滑行指令可顯示路線預覽。選定後沿用原本的視角恢復邏輯。
- 經典／Ultra 實際離場放行、後推至 ready、顯示 B/C/D 選項、路線預覽、觸控拖曳、雙指縮放、選定滑行道後回視角 1 均驗證通過。另驗證橫式與桌機視角 5 方向維持原樣。
- 本機 390×844 直式截圖完成，尚未部署或實機 iPhone 驗證。

## SE2 直式鏡頭高度與航班列切換指令
- 移除原本獨立的管制選項／狀態區，將其 76px 高度交回鏡頭，並移除航班列與航班摘要間的分隔線。375×556 的網頁可用區中，鏡頭由 140px 增至 216px；ATIS、塔臺、地面與近場訊息區保持原位置。
- 點選進離場航班標籤後，若該航班有可用指令，原進離場列表改為兩欄指令，最多六鍵放在同一個 86px 區域內。指令沿用原 handler，保留滑行預覽與確認流程。沒有可用指令時保留航班列表。
- 指令顯示時，可點所選航班摘要中的「‹ 航班」返回進離場列表。橫向及桌機維持原指令位置與操作。
- 直式鏡頭僅顯示所選航班的固定左上角標籤，取消跟隨機身位置的指引線及其他航班浮動標籤。標籤沿用既有班號、高度、通話／警示內容。
- 經典與 Ultra 均以本機 Edge、iPhone UA、觸控及 375×556 可用區驗證航班／指令切換、實際離場許可、六鍵兩欄命中、返回列表、鏡頭增加高度、訊息區位置與橫向切回，未出現 Runtime 錯誤。已完成 Ultra SE2 直式模擬截圖，所選班號固定在鏡頭左上角。
- 兩個入口的 scene-mobile.css、airport-console.js、airport-3d.js 快取版本同步為 portrait-roster-actions20。尚未部署或進行 SE2 實機驗證。

## 直式管制選項三欄兩列與分隔線間距
- 管制選項依核准參考圖改為每排三個、最多兩排。航班列班號標籤與指令按鈕共用 26px 高度，原有航班／指令區替換及返回航班列表操作繼續沿用。
- 恢復所選航班管制條上方的青綠分隔線。鏡頭到航班／指令區、航班／指令區到管制條、管制條到訊息區的分隔線上下間距統一為 10px，取代原本的 14px。
- 六個指令佔用 76px；只有一排指令時縮為 46px，釋出的高度交給鏡頭。375×556 SE2 可用區在六個指令時，鏡頭高度為 246px。
- Ultra 實際場景以 iPhone UA／觸控模擬確認六鍵為三欄兩列且全部可命中、航班標籤與指令等高、各內容分隔線兩側均為 10px、單排指令收合及管制條分隔線存在。無 Runtime 錯誤。共用樣式同步套用經典場景。
- 兩個入口的 scene-mobile.css 快取版本更新為 portrait-three-columns21。尚未部署或進行 SE2 實機驗證。



## 直式手機視角 1 自動注視機身中心
- 直式跟隨鏡頭依各機型 cleanMesh 的高度範圍計算注視高度，並依目前縮放與鏡頭高度補償投影的 52% 垂直基準，使航機自動靠近畫面中央。高度資料以機型物件快取，避免每幀掃描模型。
- 沿用原本塔台到航機的水平角度及航機位置基準，僅在直式視角 1 提高注視點；縮放與跟隨仍由原本的鏡頭流程更新。
- 經典與 Ultra 的 SE2 375×556 觸控模擬均確認 viewMode=1、tracking=true，塔台方向角差為 0，注視高度會自動提高。兩個入口 airport-3d.js 快取版本同步為 portrait-follow-center22。
- 截圖從正常自動跟隨狀態擷取，未使用先前單張截圖的手動取景修正。尚未部署或進行 SE2 實機驗證。


## 直式大型機鏡頭、目視進場與取消按鈕
- 直式視角 1 的非螺旋槳機預設倍率由 32 改為 26，螺旋槳機維持 32，沿用機身注視高度與原本塔台方向。C-130 系列辨識為螺旋槳機。
- 民航機在 arrival 與 holding 階段均不提供目視進場。canVisualApproach 改為檢查航班機型，僅 C-130 系列於原有允許天候下提供；game.issue 仍經過可用指令檢查，民航機無法直接執行 vis06／vis24。
- 移除直式鏡頭下方、航班／指令區上緣的分隔線；保留管制條摘要上緣與訊息區分隔線。
- 管制條摘要移除「‹ 航班」。直式管制選項加入紫色「取消」，可在頻道占用時返回進離場列表，清除滑行預覽與確認狀態，並恢復預覽前的鏡頭。預留未來 C-130 六項指令加取消的三列空間。
- Ultra 實際場景驗證民航機目視選項移除、直接執行目視指令遭拒、取消返回列表及舊返回標籤移除。另以瀏覽器檢查最終分隔線為 0px、取消配色不同及三欄排列；以程式驗證直式噴射機／螺旋槳機倍率、C-130 型號與天候限制。
- 經典與 Ultra 共用修正，相關 CSS、session、console 與 3D 腳本快取版本更新為 portrait-cancel23。尚未部署或實機驗證。


## 直式雷達大視窗與工具列精簡
- 移除直式工具列左側返回首頁圖示，以及工具列和鏡頭之間的分隔線。
- 直式空中／地面雷達開啟時，顯示工具列與大雷達視窗，視窗保留外框及四周 8px 邊距。航班、指令、訊息、ATIS、警示及 FPS 面板暫時隱藏；再次點同一個工具列雷達圖示返回原畫面。鏡頭採 visibility 隱藏以保留 renderer 尺寸。
- 地面雷達依直式視角 5 的方向旋轉 90 度，跑道沿畫面長邊排列。座標、航向向量、航班標籤及點選目標共用旋轉後的轉換；標籤文字保持正向。
- 375×556 瀏覽器觸控版面檢查經典與 Ultra，確認視窗範圍 x=8..367、y=42..548，雷達畫布高度 504px、其他區域隱藏、關閉後恢復且 renderer 尺寸保留。另驗證旋轉後的地圖座標、航向與點選目標。未進行新的完整 3D 或實機驗證。
- 兩個入口 scene-mobile.css 與 airport-console.js 快取版本同步為 portrait-radar24。尚未部署。


## 直式完整空中雷達、航班時間及跑馬燈
- 直式空中雷達改用完整版內容，顯示全部進離場／重飛航路、航點、地形障礙高度及距離標記，採桌機完整版的取景尺度。地面雷達維持縱向 90 度方向。
- 所選航班的機場代碼標籤旁增加起飛／抵達時間。未起降時顯示預定時間，actualTime 有值後改顯示實際時間；提示文字區分預計與實際，時間變動會更新摘要。
- 紫色「取消」按鈕改稱「返回」。指令區即使只有一排，也保留與航班列表相同的兩列高度；未來超過六鍵時仍可擴充。
- 直式 ATIS／塔臺／地面／近場繼續保留最新訊息，超出欄寬時以循環跑馬燈顯示，首尾各短停約 800ms。訊息內容或欄寬變動才重建動畫，重開任務及橫直切換會重設對應動畫狀態。
- 直式工具列恢復時間倍率按鈕，沿用 1x → 2x → 4x → 1x 循環；縮小圖示間距以容納 SE2 工具列。
- 瀏覽器驗證三段倍率循環、預定／實際時間更新、完整雷達繪製參數、單排／雙排指令區均為 76px、跑馬燈實際位移及不中斷重建、320px／375px 工具列未溢出。未進行新的完整 3D 或實機驗證。
- 經典與 Ultra 共用修正，CSS 與 console 快取版本同步為 portrait-complete25。尚未部署。


## 離場指示與手機空中雷達航路說明
- 共用 release 按鈕文字由「CUBON 1A 離場」改為「離場指示」，經典與 Ultra、手機及桌機均套用。實際指令及無線電程序名稱沿用原有內容。
- 手機空中雷達呈現完整六條進場／離場／重飛航路、航點、地形高度與航班標記，調整手機取景尺度，為 CUBON 等外圍航點標籤保留空間。
- 雷達圖面下方新增獨立說明區，顯示可勾選的六條航路名稱、路徑序列及 N／KINMEN TMA／SMAC／10 NM 說明。勾選狀態與既有桌機放大雷達選項同步，圖面不再覆蓋這段說明。地面雷達不顯示空中航路說明區。
- 手機橫直向皆套用，橫式限制視窗高度於可見範圍，較長說明可在下方區域捲動。
- 瀏覽器驗證經典與 Ultra 的六條說明、下方排列、航路勾選同步、地面模式隱藏說明及無重複 ID；375×556 直式圖面高 378px，667×375 橫式圖面與說明均在視窗範圍內。未進行新的完整 3D 或實機驗證。
- CSS、console 與 session 快取版本同步為 mobile-tma-legend27。尚未部署。


## 手機空中雷達說明放大與圖層勾選
- 雷達下方航路名稱、序列及方向／尺度說明統一放大為 12px，新增 13px 的「航線、航點、航班」總開關。總開關與六條個別航路勾選沿用既有桌機雷達設定，手機、桌機狀態同步。
- 航點／航班開關直接控制手機空中雷達繪製，航線總開關同步勾選或取消六條航路；個別航路選取會更新總開關。
- 手機完整版雷達也套用陸地資料截斷邊緣的透明淡出，只處理陸地圖層，航線、航點、數字與航班標記維持原有清晰度。
- 瀏覽器驗證三個總開關、六航路聯動、圖層參數與 12px 說明文字；以實際 Canvas 檢查淡出圖層，邊緣透明度低、內部保持不透明。未進行新的完整 3D 或實機驗證。
- 經典與 Ultra 共用樣式及 console，快取版本更新為 mobile-radar-layers28。尚未部署。


## 手機空中雷達聚焦金門與距離標記層級
- 手機完整版空中雷達移除太武山周邊三組障礙三角圖示及 445／551／932 高度、RCBS 文字與島上的 1500／2000 字樣；其他航點與跑道軸線繼續顯示。
- 以右下方 CUBON 為縮放錨點放大主要地圖，為右側及下方的航點名稱保留邊距，允許左側與北側陸地被裁切，使金門島與主要航路佔用更多畫面。維持等比例縮放。
- 10NM 至 40NM 數字改在陸地、航路及航班之後繪製，加上深色描邊。手機取景改變時會在距離圈上選擇可見位置，避免文字落到視窗外。
- 實際 Canvas 搭配目前 OSM 資料驗證移除指定文字、其餘航點保留、CUBON 位置與邊距、四個距離數字存在且繪製層級在陸地之上。未進行新的完整 3D 或實機驗證。
- 經典與 Ultra 的 console 快取版本同步更新為 mobile-tma-focus29。尚未部署。


## 地面雷達圖面重新設計
- 地面雷達新增淡網格及陸海底色層次，重整跑道／滑行道／機坪與航廈配色。補上清楚的 06／24 跑道編號，手機也會顯示。
- 細化跑道入口與中心線、N 主滑行道及 A／B／C／D 支線中心線、跑道等待線、六個停機位停靠線及機位號碼。加入保持正向的地名標籤與隨圖面方向顯示的北向指示。
- 航班標籤增加深色襯底，所選航班增加圓環。沿用原有航機位置、旋轉轉換及點選座標；直式仍維持與視角 5 相同的 90 度方向。
- 實際 Canvas 以測試航班驗證 06／24、A／B／C／D／N、1～6 機位與航廈標籤、標籤可視邊界、三架航班的旋轉後命中座標，並檢查橫式繪製。已擷取地面雷達圖面預覽，預覽航班位置為測試資料。未進行新的完整 3D 或實機驗證。
- 經典與 Ultra 共用 console，快取版本更新為 smr-detail30。尚未部署。


## 地面雷達跑道端線與標籤修整
- 移除「航廈」文字，將 1～6 機位號碼排列在航廈輪廓內，保持字體正向。
- 原跑道示意多邊形端點不一致，改用 rx 中心線與垂直法向量建立等寬跑道，兩端邊線均與中心線垂直。
- A／B／C／D／N 標籤移至靜態標線與路線預覽之後繪製，標籤底色遮住下方線條，避免黃色滑行中心線穿過字母。
- 實際 Canvas 驗證跑道端線與中心線內積為 0、六個機位號碼位於航廈多邊形內、滑行道標籤繪製層級晚於黃線、航廈文字移除及三個航班點選目標保留。已更新圖面預覽，航班位置為測試資料。未進行新的完整 3D 或實機驗證。
- 經典與 Ultra 共用 console，快取版本更新為 smr-refined31。尚未部署。

## 手機任務選擇與說明視窗
- 移除縮圖上的點選查看說明提示。開啟說明時隱藏並停用背景任務列表，關閉後恢復。
- 初階管制任務說明改為使用者指定文字，共用任務資料同步供各平台使用。
- 放大說明至 18px、說明頁選擇此任務按鈕至 18px，手機橫直式長內容可在視窗內捲動。
- 本機 Chrome 375×556 與 667×375 驗證隱藏／恢復、字級、說明內容與長文捲動通過。未部署或實機驗證。

## 遊戲內任務說明精簡
- 經典與 Ultra 進入遊戲後的簡報只保留任務說明、任務提示、天候狀況與建議跑道，移除任務目標及跑道欄位中的模擬節奏。
- 01 任務提示改為使用者指定的 06 跑道頭回滑／迴轉、降落前確認跑道與必要時重飛提醒。
- 兩場景結構與腳本語法檢查通過，尚未部署。

## 直式訊息單次滑入
- 直式頻道訊息改從欄位右緣滑入，播放一次後停留末端，不再循環。沿用訊息與欄寬簽章避免每幀重播。
- 驗證右緣起點、單次動畫及重複更新不重啟通過，腳本語法檢查通過。
- 現行直式視角1依螺旋槳機／其他機型區分，預設倍率32／26，桌機與手機橫式皆為22。

## 機型大小與直式鏡頭倍率
- FleetVariants 增加 large／small 設定與瀏覽器儲存 rcbs.model-settings.v1；viewer 新增機型設定區塊。ATR 72-600 預設小型，其餘現有機型及未有模型的 C-130 預設大型。
- 任務匯出、編輯器草稿、JSON 及試玩資料攜帶 modelSettings，場景優先使用任務內分類。
- 直式視角1大型30／小型36，桌機與手機橫式22不變。
- 預設值、C130、儲存重載、匯出解析往返與語法檢查通過；未進行本次瀏覽器完整3D或實機驗證，未部署。

## 機型設定整合
- 移除獨立 model-settings.js，外型版本與 aircraftSettings 大小分類統一由 fleet-variants.js 管理。viewer 儲存更新該檔案的設定區段，保留外型建構器與共用邏輯；任務匯出沿用 modelSettings 快照。
- 速度表維持 airport-session.js，與鏡頭大小分類獨立。預設值與儲存區段格式檢查通過，尚未實機驗證。

## 機型分類整合驗證
- 本機 Chrome 操作 viewer 將 B737-800 改小型，執行儲存按鈕，由測試檔案介面寫回實際 fleet-variants.js，重新載入 viewer 確認仍為小型。原生系統檔案選擇與授權視窗未自動操作。
- 場景讀取後匯出任務再解析，分類保留；刻意改變全域分類確認任務設定優先。直式小型36、大型30，橫式與桌機皆22，驗證通過且無 Runtime 錯誤。
- finally 還原測試前的專案設定檔。未部署。

## 手機音訊中斷恢復
- 發現 unlock 只處理 suspended，未處理 iOS interrupted；visibilitychange 返回前景只調音量未嘗試恢復。
- 補上 interrupted／suspended resume、前景與 pageshow 恢復、捕獲階段觸控互動重試、並行恢復去重及狀態診斷紀錄。保留靜音與背景狀態。
- 模擬狀態測試與語法檢查通過。尚未實機 iPhone 複現或確認所有失聲原因，未部署。

## 手機音效恢復與靜音回歸
- Chrome 375×556／667×375 實際 AudioContext 搭配模擬 visibilitychange、pageshow 與觸控事件，驗證 suspended 恢復、靜音不恢復、解除靜音恢復通過。測試環境允許自動播放，未驗證 iPhone 系統 interrupted 或實際可聽輸出。
- 補正恢復請求卡住可重試、可信操作與解除靜音重試，以及互動時重讀 document.hidden 避免漏送前景事件後仍被舊背景旗標擋住。
- 共用音效入口更新 mobile-resume39。未部署，待 iPhone 橫直式實機背景／鎖屏／來電測試。

## 任務簡報移除天候與跑道區
- 經典／Ultra 移除天候狀況與建議跑道區及其 DOM 更新，保留任務說明與任務提示。語法與差異檢查通過，未部署。
- 已以 imagegen 提供深色彈跳視窗風格提案，尚未套用提案視覺。

## 遊戲內彈跳視窗統一風格
- 新增 css/scene-modals.css，共用於經典／Ultra 任務說明、設定、畫質、放大雷達及結算視窗。採不透明深藍黑內容、青綠框線與分隔線、琥珀主要按鈕、灰藍次要按鈕。
- 任務說明正文16px，青綠段落標題與琥珀側線提示；移除簡報 ATIS 徽章。長內容於限制高度的視窗內捲動。
- 本機 Chrome 經典／Ultra × 390×844、375×556、667×375、1280×720 檢查視窗範圍、樣式、任務開始、設定暫停／關閉、Ultra 畫質開關通過，無 Runtime 錯誤。截取手機直式任務說明。尚未實機或部署。

## 任務說明標頭精簡
- 經典與 Ultra 移除 MISSION BRIEFING / 任務簡報小標，保留任務名稱。任務提示側線沿用提醒層級設計。

## 任務說明操作精簡
- 移除經典與 Ultra 遊戲內任務說明的返回任務選單按鈕，保留右側任務開始。
- 01 任務提示的 06 前後加入半形空格。

## 直式成功下令的短暫回饋
- 指令成功且無後續選項時，保留原按鈕文字與整組選項，全部停用約1.5秒後返回航班列表。未成功下令不觸發；有後續指令沿用通話占用停用。
- 經典／Ultra 本機375×556驗證離場許可後後推選項停用、後推成功後原按鈕保留且全組停用、延遲返回列表通過。未部署。

## 直式滑行道預覽與確認分列
- 第一列保留滑行道選項與原文字，選取後加亮框並預覽；第二列新增較寬琥珀確認按鈕，返回功能保留於右側。第一列重點選不下令，確認按鈕才正式送出並恢復原視角。
- 經典／Ultra 本機實際放行、後推、預覽、拖曳縮放及確認恢復視角驗證通過，已擷取 Ultra 指令展開實際畫面。未部署或實機驗證。

## 滑行確認按鈕等寬
- 直式第二列確認按鈕改為單一網格寬度，與第一列選項及返回按鈕同尺寸，保留琥珀色。

## 手機航班列通話與可下令提示
- 航班通話顯示輕微脈動聲波，可下令且頻道空閒顯示琥珀圓點，沿用原配色與選取樣式。未選取航班以其實際席位檢查可用指令，避免目前席位造成漏提示。減少動態偏好時取消脈動。
- 經典與Ultra正常開局推進至進場報到，同時驗證離場可下令圓點、進場通話聲波及頻道忙碌時圓點消失，擷取實際畫面。未部署。

## 手機航班狀態提示橫式確認
- 保留6px白點／1px深框，以及直式選取離場深青綠、進場深棕色聲波。橫式沿用淺色管制條對應的深色文字作為聲波色。
- 經典與Ultra 667×375觸控模擬正常流程驗證進離場選取通話聲波、白點及指示器位於按鈕內，不遮班號。已擷取橫式畫面。尚未部署或實機驗證。

## 航班提示限直式
- 白色圓點與聲波提示樣式限手機直式，移除橫式提示及其預留內距。鏡頭內航機標籤未改動。
