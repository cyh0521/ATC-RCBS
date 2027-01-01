# 正式機型模組

- a321-200 — 兩種 A321 翼尖版本
- b737-800 — 遊戲、機場與機庫共用 b737-800.js。建置所需量測資料位於 dev/b738/measurements.json。
- atr72-600 — ATR 詳細模型、LOD、塗裝與動畫
- md-82 — MD-82 v2（MD-82_TWA.glb），以 node dev/md82/build-module.cjs 重建

共用組裝入口維持於 js/airport-geometry-runtime.js 及 viewer/assets/geometry-core.js。開發資料位於 dev。

### B737-800 機庫驗證

- `node dev/b738/build-module.cjs` 依各列選擇預測方式，以算術編碼保存整數差值或原始雙精度數值，重用前輪頂點。建置時核對還原結果，超過或等於 250,000 bytes 即停止。
- `node dev/b738/compare.cjs --optimized` 在 Windows Edge 以相同時間步長渲染未壓縮及最佳化模組，逐像素比較 17 組視角與動畫狀態及 57 幀動畫，輸出 `dev/b738/optimized.png`。
- `node dev/b738/compare.cjs --hangar` 載入實際機庫頁面並輸出 `dev/b738/hangar.png`。
- `node dev/b738/compare.cjs --controls` 驗證九組操縱面的轉軸、正負偏轉方向，輸出 `dev/b738/controls.png`。使用 `--baseline=基準模組路徑` 可指定左欄的基準版本。
- `node dev/b738/check-tracks.cjs` 在 61 個偏轉角度檢查襟翼與六個整流罩是否相交，並核對兩具風扇輪轂的同心度。
- `node dev/b738/compare.cjs --tracks` 渲染完整收放循環，輸出五視角對照圖 `tracks.png` 與四視角動畫 `tracks.webp`。
