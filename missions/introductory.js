window.ATC_MISSION = {
  "version": 1,
  "id": "introductory",
  "title": "教學任務・初階管制",
  "startMinutes": 510,
  "description": "上午 08:30 的金門尚義機場天氣晴朗、微風穩定（060° 10 浬），使用 06 跑道作業。本關以循序漸進的 4 階段引導你熟悉地面（GND）、塔臺（TWR）與高雄近場（APP）席位交接，完整體驗噴射機離場回滑、ILS 進場停靠空橋、ATR 交叉口起飛，以及進場機整備 6 分鐘後原地返航班號 +1 的作業流程。",
  "weather": {
    "preset": "morning",
    "dir": 60,
    "spd": 10
  },
  "flights": [
    {
      "id": "FE3081",
      "model": "MD-82",
      "livery": "fat",
      "airline": "遠東航空",
      "route": "往 台北松山 (RCSS)",
      "kind": "departure",
      "position": [
        1538.17,
        391.9,
        0
      ],
      "altitude": 0,
      "sched": 720,
      "enterAt": 0,
      "callAt": 40,
      "returnRoute": "",
      "returnDestZh": "",
      "returnDestEn": "",
      "callZh": "金門地面，2 號停機位，已抄收資訊 A，往台北松山，申請 IFR 離場許可，FE3081。",
      "callEn": "Kinmen Ground, FE3081 at Bay 2, Information Alpha, destination Songshan, request IFR clearance.",
      "approachAltitude": 4000,
      "variant": "standard"
    },
    {
      "id": "B78911",
      "model": "A321-200",
      "livery": "eva",
      "airline": "立榮航空",
      "route": "自 高雄 (RCKH)",
      "kind": "arrival",
      "position": [
        38,
        -33.7
      ],
      "altitude": 7500,
      "sched": 1320,
      "enterAt": 180,
      "callAt": 260,
      "returnRoute": "往 高雄 (RCKH)",
      "returnDestZh": "高雄",
      "returnDestEn": "Kaohsiung",
      "callZh": "高雄近場，自高雄起飛，CUBON 1C 到場，高度 7500 呎，已抄收資訊 A，請求進場指示，B78911。",
      "callEn": "Kaohsiung Approach, B78911 from Kaohsiung on CUBON 1C arrival, 7500 feet, Information Alpha, request approach.",
      "approachAltitude": 4000,
      "variant": "standard"
    },
    {
      "id": "GE232",
      "model": "ATR 72-600",
      "livery": "transasia",
      "airline": "復興航空",
      "route": "往 台北松山 (RCSS)",
      "kind": "departure",
      "position": [
        1473.83,
        396.86,
        0
      ],
      "altitude": 0,
      "sched": 1680,
      "enterAt": 0,
      "callAt": 520,
      "returnRoute": "",
      "returnDestZh": "",
      "returnDestEn": "",
      "callZh": "金門地面，5 號停機位，已抄收資訊 A，往台北松山，申請 IFR 離場許可，GE232。",
      "callEn": "Kinmen Ground, GE232 at Bay 5, Information Alpha, destination Songshan, request IFR clearance.",
      "approachAltitude": 4000,
      "variant": "standard"
    },
    {
      "id": "AE1262",
      "model": "B737-800",
      "livery": "mandarin",
      "airline": "華信航空",
      "route": "自 台北松山 (RCSS)",
      "kind": "arrival",
      "position": [
        44,
        -39.2
      ],
      "altitude": 8500,
      "sched": 2160,
      "enterAt": 900,
      "callAt": 1080,
      "returnRoute": "",
      "returnDestZh": "",
      "returnDestEn": "",
      "callZh": "高雄近場，自台北松山起飛，CUBON 1C 到場，高度 8500 呎，已抄收資訊 A，請求進場指示，AE1262。",
      "callEn": "Kaohsiung Approach, AE1262 from Songshan on CUBON 1C arrival, 8500 feet, Information Alpha, request approach.",
      "approachAltitude": 5000,
      "variant": "standard"
    }
  ],
  "events": [
    {
      "trigger": "time",
      "at": 20,
      "action": "message",
      "message": "【教學 1/4 · 離場流程】先於地面席（GND）選取 FE3081，依序核發離場許可、後推開車與經 N 滑行至 D，到位後交接塔臺（TWR）回滑 06 起飛並交接近場。"
    },
    {
      "trigger": "time",
      "at": 240,
      "action": "message",
      "message": "【教學 2/4 · 進場停靠】切換至近場席（APP）引導 B78911 執行 06 ILS 進場，交接塔臺核發落地與脫離道後，再由地面席引導至 1 或 2 號空橋位。"
    },
    {
      "trigger": "time",
      "at": 500,
      "action": "message",
      "message": "【教學 3/4 · 交叉口起飛】GE232 為 ATR 72-600 螺旋槳機，在 06 跑道可由 C 或 D 交叉口直接進跑道起飛，無須回滑跑道頭，可更有效率地錯開進場機。"
    },
    {
      "trigger": "phase",
      "flight": "B78911",
      "phase": "parked",
      "action": "message",
      "message": "【教學 4/4 · 原地返航】B78911 停妥 6 分鐘（遊戲時間）後將自動改以班號 B78912 申請返航高雄；請與進場中的 AE1262 協調跑道順序，必要時可先減速或於 SPICA 盤旋。"
    }
  ],
  "briefing": {
    "objective": "跟隨 4 階段教學提示，完成 2 架初始離場、2 架進場停靠與 1 架原地返航（B78911 → B78912），熟悉三席位交接與單跑道調度。",
    "focus": "1–2 號空橋位優先留給噴射機；ATR 72-600 可利用 C／D 交叉口快速起飛；核發降落許可前先確認跑道淨空。"
  }
};
