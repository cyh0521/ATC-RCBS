window.ATC_MISSION = {
  "version": 1,
  "id": "dusk-rush",
  "title": "黃昏尖峰",
  "description": "傍晚的金門機場吹拂西南風，使用 24 跑道作業。3 架離場航班即將出發，7 架來機也將陸續進場，其中 5 架會在整備後返航。請在暮色降臨與陣風增強的尖峰時段中，妥善協調 6 個停機位與起降順序。",
  "weather": {
    "preset": "dusk",
    "dir": 230,
    "spd": 13
  },
  "flights": [
    {
      "id": "B78822",
      "model": "ATR 72-600",
      "livery": "uni",
      "airline": "立榮航空",
      "route": "往 台北松山 (RCSS)",
      "kind": "departure",
      "position": [
        1495.28,
        395.22,
        0
      ],
      "altitude": 0,
      "sched": 720,
      "enterAt": 0,
      "callAt": 40,
      "returnRoute": "",
      "returnDestZh": "",
      "returnDestEn": "",
      "callZh": "金門地面，4 號停機位，已抄收資訊 A，往台北松山，申請 IFR 離場許可，B78822。",
      "callEn": "Kinmen Ground, B78822 at Bay 4, Information Alpha, destination Songshan, request IFR clearance.",
      "approachAltitude": 4000,
      "variant": "standard"
    },
    {
      "id": "AE1272",
      "model": "B737-800",
      "livery": "mandarin",
      "airline": "華信航空",
      "route": "往 台北松山 (RCSS)",
      "kind": "departure",
      "position": [
        1559.62,
        391.9,
        0
      ],
      "altitude": 0,
      "sched": 1080,
      "enterAt": 0,
      "callAt": 136,
      "returnRoute": "",
      "returnDestZh": "",
      "returnDestEn": "",
      "callZh": "金門地面，1 號停機位，已抄收資訊 A，往台北松山，申請 IFR 離場許可，AE1272。",
      "callEn": "Kinmen Ground, AE1272 at Bay 1, Information Alpha, destination Songshan, request IFR clearance.",
      "approachAltitude": 4000,
      "variant": "standard"
    },
    {
      "id": "GE512",
      "model": "A321-100",
      "livery": "transasia",
      "airline": "復興航空",
      "route": "往 高雄 (RCKH)",
      "kind": "departure",
      "position": [
        1538.17,
        391.9,
        0
      ],
      "altitude": 0,
      "sched": 1440,
      "enterAt": 0,
      "callAt": 240,
      "returnRoute": "",
      "returnDestZh": "",
      "returnDestEn": "",
      "callZh": "金門地面，2 號停機位，已抄收資訊 A，往高雄，申請 IFR 離場許可，GE512。",
      "callEn": "Kinmen Ground, GE512 at Bay 2, Information Alpha, destination Kaohsiung, request IFR clearance.",
      "approachAltitude": 4000,
      "variant": "standard"
    },
    {
      "id": "B78961",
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
      "sched": 1560,
      "enterAt": 0,
      "callAt": 360,
      "returnRoute": "往 高雄 (RCKH)",
      "returnDestZh": "高雄",
      "returnDestEn": "Kaohsiung",
      "callZh": "高雄近場，自高雄起飛，CUBON 1C 到場，高度 7500 呎，已抄收資訊 A，請求進場指示，B78961。",
      "callEn": "Kaohsiung Approach, B78961 from Kaohsiung on CUBON 1C arrival, 7500 feet, Information Alpha, request approach.",
      "approachAltitude": 4000,
      "variant": "standard"
    },
    {
      "id": "AE767",
      "model": "ATR 72-600",
      "livery": "mandarin",
      "airline": "華信航空",
      "route": "自 台中 (RCMQ)",
      "kind": "arrival",
      "position": [
        41,
        -36.5
      ],
      "altitude": 8500,
      "sched": 2160,
      "enterAt": 360,
      "callAt": 480,
      "returnRoute": "往 嘉義 (RCKU)",
      "returnDestZh": "嘉義",
      "returnDestEn": "Chiayi",
      "callZh": "高雄近場，自台中起飛，CUBON 1C 到場，高度 8500 呎，已抄收資訊 A，請求進場指示，AE767。",
      "callEn": "Kaohsiung Approach, AE767 from Taichung on CUBON 1C arrival, 8500 feet, Information Alpha, request approach.",
      "approachAltitude": 5000,
      "variant": "standard"
    },
    {
      "id": "FE3065",
      "model": "MD-82",
      "livery": "fat",
      "airline": "遠東航空",
      "route": "自 台北松山 (RCSS)",
      "kind": "arrival",
      "position": [
        44,
        -39.2
      ],
      "altitude": 7500,
      "sched": 2640,
      "enterAt": 960,
      "callAt": 1080,
      "returnRoute": "往 台北松山 (RCSS)",
      "returnDestZh": "台北松山",
      "returnDestEn": "Songshan",
      "callZh": "高雄近場，自台北松山起飛，CUBON 1C 到場，高度 7500 呎，已抄收資訊 A，請求進場指示，FE3065。",
      "callEn": "Kaohsiung Approach, FE3065 from Songshan on CUBON 1C arrival, 7500 feet, Information Alpha, request approach.",
      "approachAltitude": 4000,
      "variant": "standard"
    },
    {
      "id": "FE365",
      "model": "ATR 72-600",
      "livery": "fat",
      "airline": "遠東航空",
      "route": "自 台南 (RCNN)",
      "kind": "arrival",
      "position": [
        42,
        -37.8
      ],
      "altitude": 8500,
      "sched": 3240,
      "enterAt": 1560,
      "callAt": 1680,
      "returnRoute": "往 台南 (RCNN)",
      "returnDestZh": "台南",
      "returnDestEn": "Tainan",
      "callZh": "高雄近場，自台南起飛，CUBON 1C 到場，高度 8500 呎，已抄收資訊 A，請求進場指示，FE365。",
      "callEn": "Kaohsiung Approach, FE365 from Tainan on CUBON 1C arrival, 8500 feet, Information Alpha, request approach.",
      "approachAltitude": 5000,
      "variant": "standard"
    },
    {
      "id": "AE1275",
      "model": "B737-800",
      "livery": "mandarin-ci",
      "airline": "華信航空",
      "route": "自 台北松山 (RCSS)",
      "kind": "arrival",
      "position": [
        45,
        -40
      ],
      "altitude": 7500,
      "sched": 3840,
      "enterAt": 2280,
      "callAt": 2400,
      "returnRoute": "往 台北松山 (RCSS)",
      "returnDestZh": "台北松山",
      "returnDestEn": "Songshan",
      "callZh": "高雄近場，自台北松山起飛，CUBON 1C 到場，高度 7500 呎，請求進場指示，AE1275。",
      "callEn": "Kaohsiung Approach, AE1275 from Songshan on CUBON 1C arrival, 7500 feet, request approach.",
      "approachAltitude": 4000,
      "variant": "standard"
    },
    {
      "id": "B78825",
      "model": "A321-200",
      "livery": "eva",
      "airline": "立榮航空",
      "route": "自 台北松山 (RCSS)",
      "kind": "arrival",
      "position": [
        44,
        -39
      ],
      "altitude": 8500,
      "sched": 4560,
      "enterAt": 3000,
      "callAt": 3120,
      "returnRoute": "",
      "returnDestZh": "",
      "returnDestEn": "",
      "callZh": "高雄近場，自台北松山起飛，CUBON 1C 到場，高度 8500 呎，請求進場指示，B78825。",
      "callEn": "Kaohsiung Approach, B78825 from Songshan on CUBON 1C arrival, 8500 feet, request approach.",
      "approachAltitude": 5000,
      "variant": "winglet"
    },
    {
      "id": "UL165",
      "model": "MD-82",
      "livery": "uland",
      "airline": "瑞聯航空",
      "route": "自 台中 (RCMQ)",
      "kind": "arrival",
      "position": [
        46,
        -41
      ],
      "altitude": 7500,
      "sched": 5280,
      "enterAt": 3600,
      "callAt": 3720,
      "returnRoute": "",
      "returnDestZh": "",
      "returnDestEn": "",
      "callZh": "高雄近場，自台中起飛，CUBON 1C 到場，高度 7500 呎，請求進場指示，UL165。",
      "callEn": "Kaohsiung Approach, UL165 from Taichung on CUBON 1C arrival, 7500 feet, request approach.",
      "approachAltitude": 4000,
      "variant": "standard"
    }
  ],
  "events": [
    {
      "trigger": "time",
      "at": 2400,
      "action": "weather",
      "preset": "dusk",
      "dir": 250,
      "spd": 19
    },
    {
      "trigger": "time",
      "at": 2400,
      "action": "message",
      "message": "氣象通報：傍晚西南氣流增強，地面風轉為 250° 19 浬，請留意 24 跑道進場間隔。"
    }
  ],
  "briefing": {
    "objective": "於黃昏 24 跑道作業時段完成 3 架初始離場、7 架進場與 5 架返程離場（共 15 次起降），安全引導末班過夜機停妥機位。",
    "focus": "• 1、2 號機坪配置有空橋，可優先留給B737-800或A321-200等機型。\n• 留意 24 跑道排隊起飛時的間距與進離場的間隔。"
  }
};
