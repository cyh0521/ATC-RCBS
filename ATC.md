# 金門尚義機場（RCBS）中英雙語航管通話參考資料

本文件整理自國家運輸安全調查委員會（TTSB，前身為飛安會 ASC）歷年涉及金門機場之飛航事故調查報告通聯抄件，以及民航局飛航指南（AIP）RCBS 席位與程序規範，作為本模擬遊戲無線電台詞設計之基準。

---

## 1. 官方參考來源與席位頻率

### 參考調查報告
- **立榮航空 B7-695（DASH-8-300）金門機場重落地失事案**（`ASC-AOR-12-07-001`）：含高雄近場臺、金門塔臺與航機之無線電／平面通訊錄音抄件及 ATIS 報文比對。
- **遠東航空 FE061（MD-82）金門風速超限落地事件**（103 年 6 月 16 日）：含高雄近場臺交接、金門塔臺通報即時風向風速及落地許可抄件。
- **中興航空 BK-117（B-77008）金門機場夜間墜海事故**（97 年 4 月 10 日）：含近場臺與金門塔臺夜間天氣與飛航資料通報紀錄。
- **安捷航空 B-86002（Tecnam P2012）金門機場落地爆胎案**（`TTSB-AOR-25-11-001`）：含 RWY 06 落地前後航管通聯紀錄。

### 金門（RCBS）管制席位與頻率
| 席位代碼 | 中文名稱 | 英文無線電呼號 | 頻率 |
| --- | --- | --- | --- |
| `GND` | 金門地面 | `Kinmen Ground` | `126.2` |
| `TWR` | 金門塔臺 | `Kinmen Tower` | `118.0` |
| `APP` | 高雄近場 | `Kaohsiung Approach` | `124.6` |

### 實務通話三大特徵
1. **首次聯繫確認 ATIS 代碼**：離場與到場機組於初始呼叫時會報出已抄收之情報字母（如 `Information Alpha`／`資訊 A`）。
2. **起飛與落地許可必帶即時風向風速**：塔臺核發起飛或落地許可時，固定附帶地面風向與風速（如 `Wind 060 at 12`／`地面風 060° 12 浬`）。
3. **滑行道字母採北約音標**：英文通話中 `A/B/C/D/N` 依序讀作 `Alpha / Bravo / Charlie / Delta / November`。

---

## 2. 中英雙語標準通話對照表

### A. ATIS 廣播與開局報到
| 情境 | 中文通話 | 英文通話（ICAO Phraseology） |
| --- | --- | --- |
| **ATIS 廣播** | 金門資訊 A，晴朗能見度 10KM，風向 060° 12KT，使用跑道 06，跑道開放作業。 | `Kinmen Information Alpha, visibility 10 kilometers, wind 060 at 12 knots, Runway 06 in use, airfield open.` |
| **離場首次呼叫** | 金門地面，2 號停機位，已抄收資訊 A，往台北松山，申請 IFR 離場許可，NB102。 | `Kinmen Ground, NB102 at Bay 2, Information Alpha, destination Songshan, request IFR clearance.` |
| **到場首次呼叫** | 高雄近場，CUBON 1C 到場，已抄收資訊 A，請求進場指示，NB205。 | `Kaohsiung Approach, NB205 on CUBON 1C arrival, Information Alpha, request approach.` |

### B. GND 金門地面席（126.2）
| 指令 | 管制員發話（中 / 英） | 機組覆誦（中 / 英） |
| --- | --- | --- |
| **離場許可** | NB102，許可依 CUBON 1A 離場，初始爬升 6000 呎，應答機 4210。<br>`NB102, cleared to Songshan via CUBON 1A departure, climb 6000 feet, squawk 4210.` | 許可 CUBON 1A 離場，6000 呎，應答機 4210，NB102。<br>`Cleared CUBON 1A, 6000 feet, squawk 4210, NB102.` |
| **後推開車** | NB102，使用 06 跑道，許可後推開車，機頭朝西對正 N。<br>`NB102, Runway 06, pushback and start approved, face west on November.` | 使用 06 跑道，後推朝西，NB102。<br>`Runway 06, pushback approved, face west, NB102.` |
| **滑行許可** | NB102，經 N 滑行至 D，06 跑道外等待。<br>`NB102, taxi via November, hold short of Runway 06 at Delta.` | 經 N 至 D，跑道外等待，NB102。<br>`Via November, hold short Delta, NB102.` |
| **原地等待／繼續** | NB102，原地等待。 / 繼續滑行。<br>`NB102, hold position.` / `Continue taxi.` | 原地等待，NB102。 / 繼續滑行，NB102。<br>`Hold position, NB102.` / `Continue taxi, NB102.` |
| **滑回停機位** | NB205，經 B、N 滑行至 3 號停機位。<br>`NB205, taxi to Bay 3 via Bravo and November.` | 經 B、N 至 3 號停機位，NB205。<br>`Via Bravo and November to Bay 3, NB205.` |

### C. TWR 金門塔臺席（118.0）
| 指令 | 管制員發話（中 / 英） | 機組覆誦（中 / 英） |
| --- | --- | --- |
| **回滑跑道頭** | NB102，進入跑道，回滑至 06 跑道頭對正待命。<br>`NB102, line up and backtrack Runway 06 and wait.` | 進跑道回滑 06 對正待命，NB102。<br>`Line up and backtrack Runway 06, NB102.` |
| **交叉口進跑道** | NB306，由 C 進入 06 跑道對正待命。<br>`NB306, via Charlie, line up Runway 06 and wait.` | 由 C 進 06 跑道待命，NB306。<br>`Via Charlie, line up Runway 06, NB306.` |
| **起飛許可（含風向風速）** | NB102，地面風 060° 12 浬，06 跑道，許可起飛。<br>`NB102, wind 060 at 12, Runway 06, cleared for takeoff.` | 06 跑道許可起飛，NB102。<br>`Runway 06, cleared for takeoff, NB102.` |
| **落地許可（含風向風速）** | NB205，地面風 060° 12 浬，06 跑道許可落地，由 B 脫離。<br>`NB205, wind 060 at 12, Runway 06, cleared to land, vacate via Bravo.` | 06 跑道許可落地，由 B 脫離，NB205。<br>`Cleared to land Runway 06, vacate Bravo, NB205.` |
| **重飛** | NB205，執行重飛，爬升至 3000 呎。<br>`NB205, go around, climb to 3000 feet.` | 重飛，爬升 3000 呎，NB205。<br>`Going around, climbing 3000 feet, NB205.` |

### D. APP 高雄近場席（124.6）與席位交接
| 指令 | 管制員發話（中 / 英） | 機組覆誦（中 / 英） |
| --- | --- | --- |
| **進場許可** | NB205，許可 06 跑道 ILS 進場，通過 SKIRT 報到。<br>`NB205, cleared ILS Runway 06 approach, report passing SKIRT.` | 許可 ILS 06 進場，NB205。<br>`Cleared ILS 06 approach, NB205.` |
| **盤旋等待** | NB208，於 SPICA 盤旋等待，保持 5000 呎。<br>`NB208, hold at SPICA, maintain 5000 feet.` | SPICA 等待 5000 呎，NB208。<br>`Hold at SPICA, 5000 feet, NB208.` |
| **減速間隔** | NB208，減速進場，保持間隔。<br>`NB208, reduce approach speed for spacing.` | 減速進場，NB208。<br>`Reducing speed, NB208.` |
| **離場高度限制／爬升** | NB102，保持 3000 呎，注意交通。 / 許可爬升至 6000 呎。<br>`NB102, maintain 3000 feet, traffic.` / `Climb and maintain 6000 feet.` | 保持 3000 呎，NB102。 / 爬升 6000 呎，NB102。<br>`Maintain 3000, NB102.` / `Climbing 6000, NB102.` |
| **離場接續離場** | NB102，接續 CUBON 1A 離場。<br>`NB102, resume CUBON 1A departure.` | 繼續 CUBON 1A，NB102。<br>`Resume CUBON 1A, NB102.` |
| **席位交接** | NB205，聯絡金門塔臺 118.0。<br>`NB205, contact Kinmen Tower 118.0.` | 轉 118.0，NB205。<br>`Contact Tower 118.0, NB205.` |
