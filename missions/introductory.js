window.ATC_MISSION = {
  "version": 1,
  "id": "introductory",
  "title": "初階管制",
  "description": "上午的金門尚義機場天氣晴朗，兩架離場航班正在機坪準備，三架來機也陸續加入進場序列。你將在地面、塔臺與高雄近場席位間切換，協調各航班的離到場作業。",
  "weather": {
    "preset": "morning",
    "dir": 60,
    "spd": 12
  },
  "flights": [
    {
      "id": "AE1262",
      "model": "B737-800",
      "livery": "mandarin-ci",
      "airline": "中華航空",
      "route": "往 台北松山 (TSA)",
      "kind": "departure",
      "position": [
        1476,
        307.6,
        0
      ],
      "altitude": 0,
      "sched": 240,
      "enterAt": 0,
      "callAt": 9.299999999999997,
      "returnRoute": "",
      "returnDestZh": "",
      "returnDestEn": "",
      "callZh": "金門地面，2 號停機位，已抄收資訊 A，往台北松山，申請 IFR 離場許可，AE1262。",
      "callEn": "Kinmen Ground, AE1262 at Bay 2, Information Alpha, destination Songshan, request IFR clearance.",
      "approachAltitude": 4000,
      "variant": "standard"
    },
    {
      "id": "B78911",
      "model": "A321-200",
      "livery": "eva",
      "airline": "立榮航空",
      "route": "自 高雄 (KHH)",
      "kind": "arrival",
      "position": [
        38,
        -33.7
      ],
      "altitude": 7500,
      "sched": 420,
      "enterAt": 0,
      "callAt": 26.880000000000003,
      "returnRoute": "往 高雄 (KHH)",
      "returnDestZh": "高雄",
      "returnDestEn": "Kaohsiung",
      "callZh": "高雄近場，CUBON 1C 到場，已抄收資訊 A，請求進場指示，B78911。",
      "callEn": "Kaohsiung Approach, B78911 on CUBON 1C arrival, Information Alpha, request approach.",
      "approachAltitude": 4000,
      "variant": "standard"
    },
    {
      "id": "B78806",
      "model": "ATR 72-600",
      "livery": "uni",
      "airline": "立榮航空",
      "route": "往 台北松山 (TSA)",
      "kind": "departure",
      "position": [
        1374,
        315.4,
        0
      ],
      "altitude": 0,
      "sched": 340,
      "enterAt": 0,
      "callAt": 46.89,
      "returnRoute": "",
      "returnDestZh": "",
      "returnDestEn": "",
      "callZh": "金門地面，5 號停機位，已抄收資訊 A，往台北松山，申請 IFR 離場許可，B78806。",
      "callEn": "Kinmen Ground, B78806 at Bay 5, Information Alpha, destination Songshan, request IFR clearance.",
      "approachAltitude": 4000,
      "variant": "standard"
    },
    {
      "id": "AE1285",
      "model": "ATR 72-600",
      "livery": "mandarin",
      "airline": "華信航空",
      "route": "自 台中 (RMQ)",
      "kind": "arrival",
      "position": [
        42,
        -37.5
      ],
      "altitude": 8500,
      "sched": 580,
      "enterAt": 0,
      "callAt": 76,
      "returnRoute": "往 嘉義 (CYI)",
      "returnDestZh": "嘉義",
      "returnDestEn": "Chiayi",
      "callZh": "高雄近場，自台中起飛，CUBON 1C 到場，高度 7500 呎，已抄收資訊 A，請求進場指示，AE1285。",
      "callEn": "Kaohsiung Approach, AE1285 from Taichung on CUBON 1C arrival, 7500 feet, Information Alpha, request approach.",
      "approachAltitude": 5000,
      "variant": "standard"
    },
    {
      "id": "FE3081",
      "model": "MD-82",
      "livery": "fat",
      "airline": "遠東航空",
      "route": "自 台北松山 (TSA)",
      "kind": "arrival",
      "position": [
        46,
        -41
      ],
      "altitude": 8500,
      "sched": 720,
      "enterAt": 156,
      "callAt": 166,
      "returnRoute": "往 台北松山 (TSA)",
      "returnDestZh": "台北松山",
      "returnDestEn": "Songshan",
      "callZh": "高雄近場，自台北松山起飛，CUBON 1C 到場，高度 8500 呎，已抄收資訊 A，請求進場指示，FE3081。",
      "callEn": "Kaohsiung Approach, FE3081 from Songshan on CUBON 1C arrival, 8500 feet, Information Alpha, request approach.",
      "approachAltitude": 5000,
      "variant": "standard"
    }
  ],
  "events": [],
  "briefing": {
    "objective": "完成兩架初始離場航班的放行與離場交接，安全引導三架來機落地、停妥，並完成其整備後的返程離場。",
    "focus": "離場班機必須使用主跑道滑向 06 跑道頭並迴轉，核發降落許可前先確認跑道使用狀況，必要時果斷告知重飛。"
  }
};
