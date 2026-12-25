import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  KINDS,
  SEVERITY_LABEL,
  TOKEN_KEY,
  authHeaders,
  itemsOf,
  labelOf,
  magnitudeText,
  type EventDto,
} from './common.tsx';
import {atlasNative} from './api-base.ts';
import {
  INTENSITY_COLORS,
  INTENSITY_TEXT_COLORS,
  OUTAGE_LEGEND,
  INTENSITY_LABELS,
  INTENSITY_ORDER,
  JAPAN_RANGE,
  KIND_LABEL,
  TSUNAMI_LABEL,
  alertLevel,
  alertList,
  eewFillColor,
  eewPrefIntensity,
  kindColor,
  kindGroup,
  kindShortLabel,
  targetPrefectures,
  refBanner,
  refPanelRows,
  refTitle,
  nowcastFrames,
  nowcastTimeLabel,
  quakeBannerText,
  showWeatherChart,
  pickLiveDisplay,
  parseVoiceRate,
  DISPLAY_LAYOUTS,
  mergeBroadcastSettings,
  parseBroadcastSettings,
  resolveDemoScreen,
  type BroadcastSettings,
  pointInRings,
  railMagnitudeText,
  waveRadiiKm,
  type NowcastFrame,
  dedupeQuakes,
  depthText,
  elapsedText,
  displayDateTime,
  fitRange,
  hourlyQuakeCounts,
  intensityKey,
  intensityPointGroups,
  intensityRank,
  isJapanEvent,
  LAYER_COLOR,
  LAYER_KINDS,
  LAYER_LEGEND,
  MAP_LAYERS,
  MAP_LAYER_LABEL,
  WORLD_LAND,
  kyoshinCircles,
  outageByPref,
  outageColor,
  prefEventCounts,
  type MapLayer,
  newYearCountdown,
  otherInfoList,
  pickFocus,
  prefIntensity,
  severityRankOf,
  speechText,
  staleAgeText,
  streamTitle,
  summarize,
  type DisplayRange,
} from './display.ts';
import {
  EpicenterMark,
  IntensityIcon,
  LongPeriodIcon,
  VolcanoPill,
} from './icons.tsx';

/**
 * 💡 都道府県形状1件分（/api/v1/console-geo の応答）。
 */
interface PrefectureShape {
  name: string;
  label: [number, number];
  rings: string;
}

/**
 * 🖥️ 情報源1件分（常時表示で使う項目だけ）。
 */
interface SourceDto {
  id: string;
  displayName: string;
  health: string;
}

/* 🧪 URLパラメータ（#/broadcast?voice=0&sound=1&rotate=0&demo=eew）。
   OBSブラウザソース側で音声やローテーションを切り替えたり、
   配信前に警報表示と音をテストしたりするための入口。
 */
function displayParams(): URLSearchParams {
  const hashQuery = window.location.hash.split('?')[1] ?? '';
  const params = new URLSearchParams(hashQuery);
  for (const [k, v] of new URLSearchParams(window.location.search)) {
    if (!params.has(k)) params.set(k, v);
  }
  return params;
}

function demoEvent(kind: string): EventDto | null {
  const nowIso = new Date().toISOString();
  if (kind === 'eew') {
    // 🧪 参照画面相当のテスト表示（熊本・第12報・M6.7・震度7）。
    // 発生時刻は少し前に置き、P波・S波円が見える大きさにする。
    const area = (
      pref: string,
      name: string,
      scale: number,
      lg: number | null = null,
    ) => ({pref, name, scale, scaleTo: null, lgFrom: lg, lgTo: lg});
    return {
      id: 'demo-eew',
      kind: 'eew',
      title: '【テスト】緊急地震速報（警報） 熊本県熊本地方',
      body: '熊本県熊本地方で最大震度7程度の揺れが予想されます。（配信テスト表示）',
      region: '熊本県熊本地方',
      severity: 'critical',
      status: 'active',
      magnitude: 6.7,
      depthKm: 10,
      latitude: 32.8,
      longitude: 130.7,
      occurredAt: new Date(Date.now() - 45_000).toISOString(),
      source: null,
      maxIntensity: '7',
      eewState: 'warning',
      eewSerial: 12,
      warnAreas: [
        '熊本県',
        '長崎県',
        '鹿児島県',
        '宮崎県',
        '福岡県',
        '大分県',
        '佐賀県',
      ],
      areaScales: [
        area('熊本県', '熊本県熊本地方', 70, 4),
        area('熊本県', '熊本県阿蘇地方', 60, 3),
        area('熊本県', '熊本県天草・芦北地方', 55, 3),
        area('大分県', '大分県中部', 55, 2),
        area('宮崎県', '宮崎県北部平野部', 55, 2),
        area('鹿児島県', '鹿児島県薩摩地方', 50, 2),
        area('長崎県', '長崎県南西部', 50, 2),
        area('福岡県', '福岡県福岡地方', 45, 1),
        area('佐賀県', '佐賀県南部', 45, 1),
        area('山口県', '山口県西部', 40),
        area('広島県', '広島県南西部', 30),
        area('愛媛県', '愛媛県南予', 30),
        area('高知県', '高知県西部', 20),
        area('岡山県', '岡山県南部', 20),
        area('島根県', '島根県東部', 10),
      ],
    };
  }
  if (kind === 'tsunami') {
    // 🧪 津波警報のテスト表示（高さ・到達予想つき）。
    return {
      id: 'demo-tsunami',
      kind: 'tsunami',
      title: '【テスト】津波警報 熊本県天草・芦北沿岸',
      body: '予想される津波の高さは最大3mです。第1波の到達予想は14時20分です。海岸や川の河口付近から離れてください。（配信テスト表示）',
      region: '熊本県天草・芦北沿岸',
      severity: 'critical',
      status: 'active',
      magnitude: 6.7,
      depthKm: 10,
      latitude: 32.4,
      longitude: 130.4,
      occurredAt: nowIso,
      source: null,
      tsunamiStatus: 'warning',
      tsunamiGrade: 'Warning',
      tsunamiHeightM: 3,
      tsunamiHeightLabel: '3m',
      tsunamiArrivalLabel: '14時20分',
      tsunamiAreas: [
        {
          name: '熊本県天草・芦北沿岸',
          grade: 'Warning',
          maxHeightLabel: '3m',
          maxHeightValue: 3,
          arrivalTime: null,
          arrivalLabel: '14時20分',
        },
      ],
    };
  }
  if (kind === 'quake') {
    return {
      id: 'demo-quake',
      kind: 'quake',
      title: '【テスト】地震情報 熊本県熊本地方 M6.1',
      body: '震源地は熊本県熊本地方です。最大震度は5強です。（配信テスト表示）',
      region: '熊本県熊本地方',
      severity: 'high',
      status: 'active',
      magnitude: 6.1,
      depthKm: 10,
      latitude: 32.8,
      longitude: 130.7,
      occurredAt: nowIso,
      source: null,
      maxIntensity: '5強',
      tsunamiStatus: 'none',
      longPeriodClass: 2,
      tsunamiComment: '津波の心配はありません',
      intensityPoints: [
        {pref: '熊本県', addr: '熊本市', scale: '5+', isArea: false},
        {pref: '熊本県', addr: '宇城市', scale: '5-', isArea: false},
        {pref: '福岡県', addr: '大牟田市', scale: '4', isArea: false},
        {pref: '佐賀県', addr: '佐賀市', scale: '3', isArea: false},
        {pref: '長崎県', addr: '島原市', scale: '3', isArea: false},
        {pref: '大分県', addr: '日田市', scale: '2', isArea: false},
        {pref: '宮崎県', addr: '延岡市', scale: '2', isArea: false},
        {pref: '鹿児島県', addr: '出水市', scale: '1', isArea: false},
      ],
    };
  }
  // 🧪 全34種別のテスト表示（?demo=<kind>）。主指標が本文から
  // 読める形で置き、配信前に種別ごとの見え方を確認できる。
  const samples: Record<string, Partial<EventDto>> = {
    warning: {
      phenomena: ['大雨警報', '洪水警報'],
      detailAreas: ['熊本県熊本地方'],
      title: '【テスト】熊本県熊本地方 大雨警報・洪水警報',
      body: '熊本県熊本地方に大雨警報・洪水警報を発表しました。土砂災害や河川の増水に警戒してください。（配信テスト表示）',
      region: '熊本県熊本地方',
      severity: 'high',
      latitude: 32.8,
      longitude: 130.7,
    },
    typhoon: {
      typhoonNumber: 10,
      centralPressureHpa: 945,
      maxWindSpeedMs: 45,
      maxGustSpeedMs: 65,
      title: '【テスト】台風第10号 鹿児島県奄美地方へ接近',
      body: '台風第10号は中心気圧945hPa、中心付近の最大風速45m/s、最大瞬間風速65m/sで、北東へ時速25kmで進んでいます。（配信テスト表示）',
      region: '鹿児島県奄美地方の南',
      severity: 'high',
      latitude: 28.5,
      longitude: 129.5,
    },
    flood: {
      title: '【テスト】白川 氾濫警戒情報',
      body: '白川の水位は4.25mに達し、氾濫危険水位は4.50mです。河川の増水に警戒してください。（配信テスト表示）',
      region: '熊本県白川',
      severity: 'high',
      latitude: 32.81,
      longitude: 130.7,
    },
    sediment: {
      title: '【テスト】熊本県熊本地方 土砂災害警戒情報',
      body: '熊本県熊本地方では土砂災害の危険度が高まっています。崖や沢の近くから離れてください。（配信テスト表示）',
      region: '熊本県熊本地方',
      severity: 'high',
      latitude: 32.85,
      longitude: 130.75,
    },
    tornado: {
      title: '【テスト】熊本県熊本地方 竜巻注意情報',
      body: '熊本県熊本地方で竜巻などの激しい突風が発生しやすい気象状況です。空の様子に注意してください。（配信テスト表示）',
      region: '熊本県熊本地方',
      severity: 'medium',
      latitude: 32.8,
      longitude: 130.7,
    },
    'record-rain': {
      title: '【テスト】記録的短時間大雨情報 熊本県熊本地方',
      body: '熊本県熊本地方で1時間に120ミリの猛烈な雨が降りました。浸水や土砂災害に厳重に警戒してください。（配信テスト表示）',
      region: '熊本県熊本地方',
      severity: 'critical',
      latitude: 32.8,
      longitude: 130.7,
    },
    'linear-rain': {
      title: '【テスト】線状降水帯 熊本県熊本地方',
      body: '熊本県熊本地方に線状降水帯が発生し、1時間に90ミリの猛烈な雨が降っています。（配信テスト表示）',
      region: '熊本県熊本地方',
      severity: 'critical',
      latitude: 32.8,
      longitude: 130.7,
    },
    volcano: {
      volcanoLevel: 3,
      volcanoLevelLabel: '入山規制',
      title: '【テスト】火山名 桜島 噴火警戒レベル3',
      body: '現在、桜島は噴火警戒レベル3（入山規制）です。噴煙は火口縁上2,500mまで上がりました。（配信テスト表示）',
      region: '桜島',
      severity: 'high',
      latitude: 31.58,
      longitude: 130.66,
    },
    river: {
      riverName: '球磨川',
      stationName: '人吉',
      riverLevelM: 3.8,
      floodDangerLevelM: 4.2,
      title: '【テスト】球磨川 水位情報',
      body: '球磨川の水位は3.80mで、氾濫危険水位は4.20mです。水位の上昇に注意してください。（配信テスト表示）',
      region: '熊本県球磨川',
      severity: 'medium',
      latitude: 32.21,
      longitude: 130.62,
    },
    dam: {
      stationName: '市房ダム',
      damStorageRatePercent: 82.5,
      damOutflowM3s: 120,
      damDischarging: true,
      title: '【テスト】市房ダム 放流情報',
      body: '市房ダムは放流量120m³/sで放流を開始しました。下流河川の水位上昇に注意してください。（配信テスト表示）',
      region: '熊本県市房ダム',
      severity: 'medium',
      latitude: 32.28,
      longitude: 131.05,
    },
    heat: {
      wbgtMax: 33,
      alertLevel: 4,
      title: '【テスト】熱中症警戒アラート 熊本県',
      body: '熊本県では暑さ指数は33に達する見込みで、最高気温36度が予想されます。熱中症予防を徹底してください。（配信テスト表示）',
      region: '熊本県',
      severity: 'high',
      latitude: 32.8,
      longitude: 130.7,
    },
    evacuation: {
      evacuationLevel: 4,
      targetHouseholds: 12340,
      targetPeople: 28900,
      evacCity: '熊本市',
      evacDistricts: [{name: '中央区', category: '避難指示', level: 4}],
      title: '【テスト】避難指示 熊本市中央区 警戒レベル4',
      body: '警戒レベル4、避難指示を発令しました。対象は12,340世帯、28,900人です。危険な場所から全員避難してください。（配信テスト表示）',
      region: '熊本県熊本市中央区',
      severity: 'critical',
      latitude: 32.8,
      longitude: 130.71,
    },
    'quake-advisory': {
      title: '【テスト】南海トラフ地震臨時情報 調査中',
      body: '南海トラフ沿いで通常と異なる地殻活動が観測され、調査を開始しました。公式発表を確認してください。（配信テスト表示）',
      region: '南海トラフ沿い',
      severity: 'high',
      latitude: 33.5,
      longitude: 135.5,
    },
    'weather-info': {
      title: '【テスト】熊本県気象情報 大雨に関する情報',
      body: '熊本県では明日明け方にかけて大雨となる見込みです。土砂災害や河川の増水に注意してください。（配信テスト表示）',
      region: '熊本県',
      severity: 'medium',
      latitude: 32.8,
      longitude: 130.7,
    },
    'power-outage': {
      title: '【テスト】停電情報 熊本県熊本市',
      body: '熊本県熊本市で約43,560軒が停電しています。復旧見込みは事業者発表を確認してください。（配信テスト表示）',
      region: '熊本県熊本市',
      severity: 'high',
      latitude: 32.8,
      longitude: 130.71,
      households: 43560,
      previousHouseholds: 51200,
      companyName: '九州電力送配電',
      municipality: '熊本市',
    },
    'telecom-outage': {
      carrierName: 'テスト通信',
      telecomStatusLabel: 'つながりにくい',
      title: '【テスト】通信障害 熊本県の一部',
      body: '熊本県の一部で携帯電話がつながりにくい状況です。復旧作業を行っています。（配信テスト表示）',
      region: '熊本県',
      severity: 'medium',
      latitude: 32.8,
      longitude: 130.7,
    },
    tide: {
      stationName: '熊本港',
      tideLevelCm: 420,
      tideDepartureCm: 35,
      title: '【テスト】潮位情報 熊本港',
      body: '熊本港の潮位は平常より高くなっています。高潮に注意してください。（配信テスト表示）',
      region: '熊本港',
      severity: 'medium',
      latitude: 32.76,
      longitude: 130.58,
    },
    lightning: {
      title: '【テスト】雷注意報 熊本県熊本地方',
      body: '熊本県熊本地方では落雷や突風に注意してください。（配信テスト表示）',
      region: '熊本県熊本地方',
      severity: 'low',
      latitude: 32.8,
      longitude: 130.7,
    },
    'fdma-report': {
      reportNumber: 3,
      damageTotals: {deaths: 0, missing: 1, injuredTotal: 12, housesTotal: 34},
      title: '【テスト】消防庁情報 熊本県の被害状況',
      body: '熊本県内で住家被害の報告があります。詳細は公式発表を確認してください。（配信テスト表示）',
      region: '熊本県',
      severity: 'high',
      latitude: 32.8,
      longitude: 130.7,
    },
    'marine-warning': {
      title: '【テスト】海上暴風警報 有明海',
      body: '有明海では海上暴風警報を発表しました。船舶は厳重に警戒してください。（配信テスト表示）',
      region: '有明海',
      severity: 'high',
      latitude: 32.9,
      longitude: 130.3,
    },
    'marine-forecast': {
      title: '【テスト】海上予報 有明海',
      body: '有明海では風がやや強く、波が高い見込みです。（配信テスト表示）',
      region: '有明海',
      severity: 'low',
      latitude: 32.9,
      longitude: 130.3,
    },
    forecast: {
      weather: ['雨'],
      tempMin: 18,
      tempMax: 24,
      title: '【テスト】天気予報 熊本県熊本地方',
      body: '熊本県熊本地方は明日は雨で、最高気温24度が予想されます。（配信テスト表示）',
      region: '熊本県熊本地方',
      severity: 'info',
      latitude: 32.8,
      longitude: 130.7,
    },
    outlook: {
      title: '【テスト】天候見通し 九州北部地方',
      body: '九州北部地方では向こう1週間、平年より気温が高い見込みです。（配信テスト表示）',
      region: '九州北部地方',
      severity: 'info',
      latitude: 33.5,
      longitude: 130.9,
    },
    'road-closure': {
      // 🚧 道路規制の構造化諸元（代表値）。右パネルで全項目の
      // 表示を確認できるよう、nullになる項目も含めて揃える。
      roadPrefecture: '熊本県',
      roadName: '国道57号',
      roadSection: '熊本市〜大津町',
      roadSectionStart: '熊本市',
      roadSectionEnd: '大津町',
      roadCause: '土砂崩れ',
      roadDirection: '上下線',
      roadRestrictionType: '全面通行止め',
      roadCategory: '国道',
      roadSectionLengthKm: 12.3,
      restrictionStartedAt: '2026-12-23T09:00:00+09:00',
      restrictionScheduledEndAt: '2026-12-24T17:00:00+09:00',
      title: '【テスト】国道57号 通行止め',
      body: '国道57号は土砂崩れのため通行止めとなっています。迂回路を確認してください。（配信テスト表示）',
      region: '熊本県国道57号',
      severity: 'medium',
      latitude: 32.88,
      longitude: 131.05,
    },
    userquake: {
      title: '【テスト】地震感知 熊本県周辺',
      body: '熊本県周辺で揺れの感知報告が集まっています。公式発表を確認してください。（配信テスト表示）',
      region: '熊本県周辺',
      severity: 'medium',
      latitude: 32.8,
      longitude: 130.7,
    },
    'hazard-risk': {
      alertLevel: 4,
      alertLevelName: '非常に危険',
      hazardElements: {land: 4, inund: 4, floodMesh: 3},
      title: '【テスト】危険度分布 熊本県熊本地方',
      body: '熊本県熊本地方で土砂災害と浸水害の危険度が非常に高くなっています。（配信テスト表示）',
      region: '熊本県熊本地方',
      severity: 'high',
      latitude: 32.8,
      longitude: 130.7,
    },
    'air-quality': {
      stationName: '熊本',
      pm25: 68,
      title: '【テスト】大気質情報 熊本県',
      body: '熊本県ではPM2.5の濃度が高くなっています。外出時は注意してください。（配信テスト表示）',
      region: '熊本県',
      severity: 'low',
      latitude: 32.8,
      longitude: 130.7,
    },
    'traffic-anomaly': {
      // 🚧 traffic-anomalyにも道路規制の構造化諸元が来た場合の
      // 代表値（速度・渋滞長は元データに無いため出さない）。
      roadPrefecture: '熊本県',
      roadName: '九州自動車道',
      roadSection: '熊本IC〜植木IC',
      roadSectionStart: '熊本IC',
      roadSectionEnd: '植木IC',
      roadCause: '事故',
      roadDirection: '上り',
      roadRestrictionType: '車線規制',
      roadCategory: '高速道路',
      roadSectionLengthKm: 3.5,
      restrictionStartedAt: '2026-12-23T14:00:00+09:00',
      restrictionScheduledEndAt: '2026-12-23T18:00:00+09:00',
      title: '【テスト】交通異常 九州自動車道',
      body: '九州自動車道で車線規制が行われています。運転に注意してください。（配信テスト表示）',
      region: '九州自動車道',
      severity: 'low',
      latitude: 32.9,
      longitude: 130.75,
    },
    wave: {
      stationName: '天草',
      waveHeightM: 3.5,
      wavePeriodS: 8,
      waveDirectionJa: '南西',
      title: '【テスト】波浪注意報 熊本県天草・芦北地方',
      body: '熊本県天草・芦北地方では高波に注意してください。（配信テスト表示）',
      region: '熊本県天草・芦北地方',
      severity: 'low',
      latitude: 32.4,
      longitude: 130.2,
    },
    'global-alert': {
      globalAlertLevel: 'Orange',
      globalEventType: 'EQ',
      mmi: 7.2,
      title: '【テスト】海外災害情報 台湾東部で地震',
      body: '台湾東部で規模の大きな地震がありました。現地当局の発表を確認してください。（配信テスト表示）',
      region: '台湾東部',
      severity: 'high',
      magnitude: 6.4,
      depthKm: 20,
      maxIntensity: null,
      latitude: 23.9,
      longitude: 121.6,
    },
    'tide-info': {
      title: '【テスト】潮位情報 有明海沿岸',
      body: '有明海沿岸では満潮時刻前後に潮位が高くなります。浸水に注意してください。（配信テスト表示）',
      region: '有明海沿岸',
      severity: 'low',
      latitude: 32.9,
      longitude: 130.3,
    },
  };
  const sample = samples[kind];
  if (!sample) return null;
  return {
    title: sample.title ?? `【テスト】${kind}`,
    body: sample.body ?? null,
    region: sample.region ?? null,
    severity: sample.severity ?? 'medium',
    status: 'active',
    magnitude: sample.magnitude ?? null,
    depthKm: sample.depthKm ?? null,
    latitude: sample.latitude ?? null,
    longitude: sample.longitude ?? null,
    maxIntensity: sample.maxIntensity ?? null,
    tsunamiStatus: sample.tsunamiStatus ?? null,
    households: sample.households ?? null,
    previousHouseholds: sample.previousHouseholds ?? null,
    companyName: sample.companyName ?? null,
    municipality: sample.municipality ?? null,
    // 🧪 構造化フィールド（phenomena等）もそのまま渡す。
    ...sample,
    id: `demo-${kind}`,
    kind,
    occurredAt: nowIso,
    source: null,
  };
}

const MAP_W = 1000;
const MAP_H = 780;

/* 🔌 差分符号化リングの復号（core の decodeRings と同形式）。
   コンソールはパッケージ境界の都合で core を読めないため、
   形状データは HTTP で受け取り、復号だけここに持つ。
 */
function decodeRings(encoded: string): [number, number][][] {
  if (!encoded) return [];
  const rings: [number, number][][] = [];
  for (const ring of encoded.split(';')) {
    if (!ring) continue;
    const vals = ring.split(',').map(Number);
    if (
      vals.length < 6 ||
      vals.length % 2 !== 0 ||
      vals.some(v => !Number.isFinite(v))
    ) {
      continue;
    }
    const points: [number, number][] = [];
    let x = 0;
    let y = 0;
    for (let i = 0; i + 1 < vals.length; i += 2) {
      x += vals[i]!;
      y += vals[i + 1]!;
      points.push([x / 1000, y / 1000]);
    }
    rings.push(points);
  }
  return rings;
}

/* 🗺️ 経緯度からSVG座標への投影。東西は中緯度のcosで補正し、
   範囲が画面いっぱいに収まるよう中央へ寄せる。
 */
function projector(range: DisplayRange) {
  const cosLat = Math.cos(
    (((range.minLat + range.maxLat) / 2) * Math.PI) / 180,
  );
  const lonSpan = (range.maxLon - range.minLon) * cosLat;
  const latSpan = range.maxLat - range.minLat;
  const scale = Math.min(MAP_W / lonSpan, MAP_H / latSpan);
  const offsetX = (MAP_W - lonSpan * scale) / 2;
  const offsetY = (MAP_H - latSpan * scale) / 2;
  return (lon: number, lat: number) => ({
    x: offsetX + (lon - range.minLon) * cosLat * scale,
    y: offsetY + (range.maxLat - lat) * scale,
  });
}

const SEVERITY_COLOR: Record<string, string> = {
  info: '#4da3ff',
  low: '#3fb68b',
  medium: '#e8a13a',
  high: '#e5534b',
  critical: '#ff2d55',
};

/* 🌋 警報音。音声ファイルを持たず WebAudio で鳴らすため、OBS の
   ブラウザソースでもそのまま配信音声に乗る。緊急地震速報は
   高い音の連打、それ以外は二音のチャイム。
 */
let audioCtx: AudioContext | null = null;
function playAlertSound(event: EventDto): void {
  try {
    audioCtx ??= new AudioContext();
    void audioCtx.resume();
    const ctx = audioCtx;
    const tone = (freq: number, start: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(
        0.35,
        ctx.currentTime + start + 0.02,
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        ctx.currentTime + start + dur,
      );
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + dur + 0.05);
    };
    if (event.kind === 'eew' || event.severity === 'critical') {
      for (let i = 0; i < 6; i++) tone(1568, i * 0.22, 0.18);
    } else {
      tone(880, 0, 0.35);
      tone(1175, 0.28, 0.5);
    }
  } catch {
    /*
     * 🖥️ 音が出せない環境でも画面表示は続ける。
     */
  }
}

/* 🌋 時報チャイム。地震ライブ配信の定番として、正時に三音鳴らす。 */
function playTimeSignal(): void {
  try {
    audioCtx ??= new AudioContext();
    void audioCtx.resume();
    const ctx = audioCtx;
    [660, 660, 990].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + i * 0.45;
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.3, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  } catch {
    /*
     * 🖥️ 音が出せない環境でも表示は続ける。
     */
  }
}

/* ⚙️ 配信画面設定の保存キーとdemo種別ごとの地図層。
   優先順位は URLパラメータ ＞ 保存設定 ＞ 既定値。
 */
const SETTINGS_KEY = 'atlas-broadcast-settings';
const LAYER_BY_DEMO_KIND: Record<string, MapLayer> = {
  tsunami: 'tsunami',
  typhoon: 'typhoon',
  volcano: 'volcano',
  river: 'river',
  flood: 'river',
  dam: 'river',
  evacuation: 'evacuation',
  'power-outage': 'outage',
  'road-closure': 'transport',
  'traffic-anomaly': 'transport',
  'telecom-outage': 'transport',
  'global-alert': 'world',
};

function loadSettings(): BroadcastSettings {
  try {
    return parseBroadcastSettings(localStorage.getItem(SETTINGS_KEY));
  } catch {
    return {};
  }
}

/**
 * 🌋 常時表示モード。プロジェクター等へ全画面で出し続ける想定で、
 * 全情報源・全種別を監視し、注目事象へ自動で焦点を合わせ、
 * 状況要約・最新地震・地震リスト・全種別ティッカーを並べる。
 * 新しい重要情報が入ると画面上部で知らせ、読み上げも選べる。
 * broadcast=true は地震ライブ配信向けで、16:9固定・操作UIなし・
 * 警報音ありの OBS ブラウザソース用レイアウトになる。
 */
export function DisplayView({broadcast = false}: {broadcast?: boolean}) {
  const [events, setEvents] = useState<EventDto[]>([]);
  const [quakeEvents, setQuakeEvents] = useState<EventDto[]>([]);
  const [sources, setSources] = useState<SourceDto[]>([]);
  const [prefectures, setPrefectures] = useState<PrefectureShape[]>([]);
  const [live, setLive] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [lastSuccessAt, setLastSuccessAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date());
  /* 🧪 URLパラメータはhash変更でも即反映する。#/broadcast を開いた
     ままアドレスバーで ?demo=eew 等を足す・変える使い方でも効くよう、
     初回読み取りだけで固定しない。
   */
  const [params, setParams] = useState(displayParams);
  useEffect(() => {
    const onHash = () => setParams(displayParams());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  /* ⚙️ 画面上の設定（歯車パネル）。localStorageへ保存し、
     URLパラメータ指定がある項目はそちらを優先する。
   */
  const [settings, setSettings] = useState<BroadcastSettings>(loadSettings);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const updateSettings = useCallback((patch: BroadcastSettings) => {
    // ⚙️ demoの解除（空文字）は保存値自体を消す（merge側で処理）。
    const next = mergeBroadcastSettings(settingsRef.current, patch);
    settingsRef.current = next;
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      /* ⚙️ 保存できない環境ではこのタブ内だけに留める。 */
    }
  }, []);
  // 🧪 URLのdemoが保存設定より優先。URLを外すと保存設定へ戻る。
  const screen = resolveDemoScreen(params.get('demo'), settings);
  const demo = useMemo(() => demoEvent(screen), [screen]);
  const rotate = params.has('rotate')
    ? params.get('rotate') !== '0'
    : (settings.rotate ?? true);
  // 🌋 配信画面の既定は地震ライブ形式（左リスト＋天気図重ね
  // 地図＋下部バナー）。従来形式は layout=standard で開く。
  const layout =
    params.get('layout') ??
    settings.layout ??
    (broadcast ? 'live' : 'standard');
  const liveLayout = layout === 'live';
  const note = params.get('note') ?? settings.note ?? '';
  const streamUrl = params.get('url') ?? settings.url ?? '';
  const voiceRate = params.has('rate')
    ? parseVoiceRate(params.get('rate'))
    : (settings.rate ?? 1);
  const weatherSetting: 'auto' | 'on' | 'off' = params.has('weather')
    ? params.get('weather') === '1'
      ? 'on'
      : params.get('weather') === '0'
        ? 'off'
        : 'auto'
    : (settings.weather ?? 'auto');
  const guideOn = params.has('guide')
    ? params.get('guide') !== '0'
    : (settings.guide ?? true);
  const [voice, setVoice] = useState(
    params.has('voice')
      ? params.get('voice') !== '0'
      : (settings.voice ?? broadcast),
  );
  const [sound, setSound] = useState(
    params.has('sound')
      ? params.get('sound') !== '0'
      : (settings.sound ?? broadcast),
  );
  const [panel, setPanel] = useState(0);
  const [nationwide, setNationwide] = useState(false);
  const [telop, setTelop] = useState<EventDto | null>(null);
  const [subtitle, setSubtitle] = useState('');
  const [guideIndex, setGuideIndex] = useState(0);
  const [alert, setAlert] = useState<EventDto | null>(null);
  const [cursorIdle, setCursorIdle] = useState(false);
  const [mapLayer, setMapLayer] = useState<MapLayer>(() => {
    if (MAP_LAYERS.includes(params.get('layer') as MapLayer)) {
      return params.get('layer') as MapLayer;
    }
    if (settings.layer) return settings.layer;
    // 🧪 demo種別に合う地図層で開く（津波・火山・避難など）。
    return LAYER_BY_DEMO_KIND[screen] ?? 'quake';
  });
  // ⚙️ 手動トグル・キー操作・設定パネルで共通の変更経路。
  // URL指定中の項目は保存設定を上書きしない（優先順位維持）。
  const applyVoice = useCallback(
    (value: boolean) => {
      setVoice(value);
      if (!displayParams().has('voice')) updateSettings({voice: value});
    },
    [updateSettings],
  );
  const applySound = useCallback(
    (value: boolean) => {
      setSound(value);
      if (!displayParams().has('sound')) updateSettings({sound: value});
    },
    [updateSettings],
  );
  const applyLayer = useCallback(
    (value: MapLayer) => {
      setMapLayer(value);
      if (!displayParams().has('layer')) updateSettings({layer: value});
    },
    [updateSettings],
  );
  const [rainFrames, setRainFrames] = useState<NowcastFrame[]>([]);
  const [rainFrameIndex, setRainFrameIndex] = useState(0);
  const [rainFailed, setRainFailed] = useState(false);
  const [weatherChart, setWeatherChart] = useState<string | null>(null);
  const [weatherChartTime, setWeatherChartTime] = useState<string | null>(null);
  const seenAlertIds = useRef<Set<string> | null>(null);
  const seenQuakeIds = useRef<Set<string> | null>(null);
  const lastHourRef = useRef<number | null>(null);
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const soundRef = useRef(sound);
  soundRef.current = sound;
  /* 🧪 パラメータ変更への追従。手動トグルはパラメータが変わるまで
     保持し、voice/sound/layer/demo がURLで変わった時だけ上書きする。
   */
  const paramSyncRef = useRef({
    voice: params.get('voice'),
    sound: params.get('sound'),
    layer: params.get('layer'),
    demo: params.get('demo'),
  });
  useEffect(() => {
    const prev = paramSyncRef.current;
    const next = {
      voice: params.get('voice'),
      sound: params.get('sound'),
      layer: params.get('layer'),
      demo: params.get('demo'),
    };
    // ⚙️ URL指定が外れた項目は保存設定（無ければ既定）へ戻す。
    if (next.voice !== prev.voice) {
      setVoice(
        next.voice !== null
          ? next.voice !== '0'
          : (settingsRef.current.voice ?? broadcast),
      );
    }
    if (next.sound !== prev.sound) {
      setSound(
        next.sound !== null
          ? next.sound !== '0'
          : (settingsRef.current.sound ?? broadcast),
      );
    }
    if (next.layer !== prev.layer) {
      if (MAP_LAYERS.includes(next.layer as MapLayer)) {
        setMapLayer(next.layer as MapLayer);
      } else if (next.layer === null) {
        setMapLayer(
          settingsRef.current.layer ??
            LAYER_BY_DEMO_KIND[next.demo ?? settingsRef.current.demo ?? ''] ??
            'quake',
        );
      }
    } else if (next.demo !== prev.demo && !next.layer) {
      setMapLayer(
        LAYER_BY_DEMO_KIND[next.demo ?? settingsRef.current.demo ?? ''] ??
          settingsRef.current.layer ??
          'quake',
      );
    }
    paramSyncRef.current = next;
  }, [params, broadcast]);
  /* 🔊 音声解禁状態。ブラウザの自動再生制限でAudioContextが
     suspendedの間は警報音が鳴らないため、状態を画面に出し、
     最初のクリック/キー操作で解禁する。OBSブラウザソースは
     音声自動再生が許可されるため通常は最初からrunningになる。
   */
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  useEffect(() => {
    const unlock = () => {
      try {
        audioCtx ??= new AudioContext();
        void audioCtx.resume().then(() => {
          setAudioUnlocked(audioCtx?.state === 'running');
        });
      } catch {
        /*
         * 🖥️ 音が出せない環境でも画面表示は続ける。
         */
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.resume();
        window.speechSynthesis.getVoices();
      }
    };
    const check = () => {
      if (audioCtx?.state === 'running') setAudioUnlocked(true);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    // 🔊 OBSブラウザソースのように自動再生が許可された環境では、
    // 操作なしでもrunningになる。クリック待ち表示を誤って出さない
    // よう、起動時にも一度だけ解禁を試みる。
    unlock();
    const timer = setInterval(check, 2000);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      clearInterval(timer);
    };
  }, []);
  const rootRef = useRef<HTMLDivElement>(null);
  const goFullscreenRef = useRef<() => Promise<void>>(async () => undefined);
  const openPipRef = useRef<() => Promise<void>>(async () => undefined);

  /* 🖥️ 読み上げと字幕表示をまとめる。音声が聞き取れない視聴者にも
     内容が伝わるよう、読み上げ文を画面下部へ字幕として出す。
   */
  const speak = useCallback(
    (text: string, priority = false) => {
      setSubtitle(text);
      if ('speechSynthesis' in window) {
        /*
         * 💡 重要な速報は前の読み上げを止めて割り込む。
         * 音声は日本語の自然な声（Nanami等）を優先する。
         */
        if (priority) window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(speechText(text));
        utter.lang = 'ja-JP';
        utter.rate = voiceRate;
        utter.pitch = 1;
        const voices = window.speechSynthesis
          .getVoices()
          .filter(v => v.lang.startsWith('ja'));
        utter.voice =
          voices.find(v => /Nanami|Haruka|Ayumi/i.test(v.name)) ??
          voices.find(v => /Google/i.test(v.name)) ??
          voices[0] ??
          null;
        window.speechSynthesis.speak(utter);
      }
    },
    [voiceRate],
  );
  const speakRef = useRef(speak);
  speakRef.current = speak;
  /* 🧪 demo表示は音の確認も兼ねる。demo種別が変わるたびに一度だけ、
     警報音と読み上げをトグル設定どおりに鳴らす。自動再生制限で
     鳴らなかった場合は、解禁（クリック/キー）後に鳴らし直す。
   */
  const demoSoundRef = useRef<string>('');
  useEffect(() => {
    if (!demo) {
      demoSoundRef.current = '';
      return;
    }
    const key = `${demo.kind}:${audioUnlocked ? 'unlocked' : 'locked'}`;
    if (demoSoundRef.current === key) return;
    demoSoundRef.current = key;
    // 💡 URLで明示されたON/OFFを優先する（トグル同期の反映待ちでも
    // voice=0 / sound=0 を破らない）。
    const soundOn = params.has('sound')
      ? params.get('sound') !== '0'
      : soundRef.current;
    const voiceOn = params.has('voice')
      ? params.get('voice') !== '0'
      : voiceRef.current;
    if (soundOn) playAlertSound(demo);
    if (voiceOn) {
      speakRef.current(`テスト表示です。${demo.title}。`, true);
    }
  }, [demo, audioUnlocked, params]);
  useEffect(() => {
    if (!subtitle) return;
    const timer = setTimeout(() => setSubtitle(''), 8000);
    return () => clearTimeout(timer);
  }, [subtitle]);

  const reload = useCallback(async () => {
    try {
      // 🔐 EEW詳細（予想震度・警報対象・震源）は認証済みDTOでのみ
      // 届く。同タブで設定済みのトークンがあれば送り、無ければ
      // 公開summary表示へ倒す（OBS単体では未認証が通常）。
      let token = '';
      try {
        token = sessionStorage.getItem(TOKEN_KEY) ?? '';
      } catch {
        token = '';
      }
      const getJson = async (url: string): Promise<unknown> => {
        const r = await fetch(url, {headers: authHeaders(token)});
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<unknown>;
      };
      const [ev, qk, src] = await Promise.all([
        getJson('/api/v1/events?limit=200'),
        getJson('/api/v1/events?kind=quake&limit=60'),
        getJson('/api/v1/sources'),
      ]);
      setLastSuccessAt(Date.now());
      const nextEvents = itemsOf<EventDto>(ev);
      setEvents(nextEvents);
      setQuakeEvents(itemsOf<EventDto>(qk));
      setSources(itemsOf<SourceDto>(src));
      setLoaded(true);
      /* 🚀 新着の重要情報だけを知らせる。初回分は記録のみで、
         起動直後に過去分を読み上げたり点滅させたりしない。
       */
      const alertIds = nextEvents
        .filter(e => e.status === 'active' && severityRankOf(e.severity) >= 3)
        .map(e => e.id);
      if (seenAlertIds.current === null) {
        seenAlertIds.current = new Set(alertIds);
      } else {
        /* 🌦️ 大バナーと警報音は国内の直近情報だけ。海外災害や
           古い情報が後から同期されても速報扱いしない。
         */
        const fresh = nextEvents.find(
          e =>
            e.status === 'active' &&
            severityRankOf(e.severity) >= 3 &&
            isJapanEvent(e) &&
            e.occurredAt !== null &&
            Date.now() - Date.parse(e.occurredAt) < 30 * 60_000 &&
            !seenAlertIds.current!.has(e.id),
        );
        for (const id of alertIds) seenAlertIds.current.add(id);
        /* 🌋 新着地震は下部テロップで速報する。初回分は記録のみ。 */
        const quakeList = itemsOf<EventDto>(qk).filter(isJapanEvent);
        if (seenQuakeIds.current === null) {
          seenQuakeIds.current = new Set(quakeList.map(e => e.id));
        } else {
          const freshQuake = quakeList.find(
            e => !seenQuakeIds.current!.has(e.id),
          );
          for (const e of quakeList) seenQuakeIds.current.add(e.id);
          if (freshQuake) {
            setTelop(freshQuake);
            /* 🌋 震度3以上は速報モードとして、地図を焦点へ固定し
               情報パネルを観測点別震度へ寄せる。
             */
            if (intensityRank(freshQuake.maxIntensity) >= 2) {
              setNationwide(false);
              setPanel(2);
            }
            if (soundRef.current) playAlertSound(freshQuake);
            if (voiceRef.current) {
              speakRef.current(`地震情報です。${freshQuake.title}。`, true);
            }
          }
        }
        if (fresh) {
          setAlert(fresh);
          if (soundRef.current) playAlertSound(fresh);
          if (voiceRef.current) {
            speakRef.current(
              `ATLASからお知らせです。${fresh.title}。${fresh.body ?? ''}`,
              true,
            );
          }
        }
      }
    } catch {
      /*
       * 🚨 取得失敗時は前回表示を保ち、次の周期で再取得する。
       */
    }
  }, []);

  useEffect(() => {
    void reload();
    const timer = setInterval(() => void reload(), 30_000);
    const es = new EventSource('/api/v1/stream');
    let debounce: ReturnType<typeof setTimeout> | undefined;
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);
    es.addEventListener('event', () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => void reload(), 300);
    });
    return () => {
      clearInterval(timer);
      clearTimeout(debounce);
      es.close();
    };
  }, [reload]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/v1/console-geo')
      .then(r => (r.ok ? (r.json() as Promise<unknown>) : null))
      .then(raw => {
        if (cancelled || !raw || typeof raw !== 'object') return;
        const list = (raw as {prefectures?: unknown}).prefectures;
        if (Array.isArray(list)) {
          setPrefectures(list as PrefectureShape[]);
        }
      })
      .catch(() => {
        /*
         * 📋 形状が取れなくてもリストと要約は出す。
         */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  /* 🌦️ 情報パネルと地図範囲の自動ローテーション。警報表示中は
     地図を焦点へ固定し、視聴者が状況を追えるようにする。
   */
  useEffect(() => {
    if (!rotate) return;
    const panelTimer = setInterval(() => setPanel(v => v + 1), 18_000);
    // 🌋 配信画面（live）は震源周辺表示を維持し、全国表示へ
    // 自動で切り替えない（Mキーでの手動切替は可能）。
    const mapTimer = liveLayout
      ? undefined
      : setInterval(() => setNationwide(v => !v), 30_000);
    return () => {
      clearInterval(panelTimer);
      if (mapTimer) clearInterval(mapTimer);
    };
  }, [rotate, liveLayout]);
  useEffect(() => {
    if (alert) setNationwide(false);
  }, [alert]);
  useEffect(() => {
    if (!telop) return;
    const timer = setTimeout(() => setTelop(null), 18_000);
    return () => clearTimeout(timer);
  }, [telop]);

  useEffect(() => {
    const timer = setInterval(() => setGuideIndex(v => v + 1), 20_000);
    return () => clearInterval(timer);
  }, []);

  /* 💡 時報。正時になった瞬間に一度だけ鳴らし、読み上げもする。 */
  useEffect(() => {
    const hour = now.getHours();
    if (lastHourRef.current === null) {
      lastHourRef.current = hour;
      return;
    }
    if (hour !== lastHourRef.current && now.getMinutes() === 0) {
      lastHourRef.current = hour;
      if (soundRef.current) playTimeSignal();
      if (voiceRef.current) {
        speakRef.current(`${hour}時をお知らせします。`);
      }
    }
  }, [now]);

  /* 🧪 キー操作。T=音声テスト、M=全国/焦点切替、F=全画面、P=PiP、
     L=地図層切替、S=設定パネル、Esc=設定を閉じる。
     設定パネルの入力中はキー操作を奪わない。
   */
  const mapLayerRef = useRef(mapLayer);
  mapLayerRef.current = mapLayer;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) {
        if (e.key === 'Escape') setSettingsOpen(false);
        return;
      }
      if (e.key === 's' || e.key === 'S') {
        setSettingsOpen(v => !v);
      } else if (e.key === 'Escape') {
        setSettingsOpen(false);
      } else if (e.key === 't' || e.key === 'T') {
        // 💡 音声テストもトグル設定どおり。OFFのものは鳴らさない。
        if (soundRef.current) playTimeSignal();
        if (voiceRef.current) {
          speakRef.current('ATLAS音声テストです。');
        } else {
          setSubtitle(
            `音声テスト: 警報音${soundRef.current ? 'ON' : 'OFF'}・読み上げOFF`,
          );
        }
      } else if (e.key === 'm' || e.key === 'M') {
        setNationwide(v => !v);
      } else if (e.key === 'f' || e.key === 'F') {
        void goFullscreenRef.current();
      } else if (e.key === 'p' || e.key === 'P') {
        void openPipRef.current();
      } else if (e.key === 'l' || e.key === 'L') {
        applyLayer(
          MAP_LAYERS[
            (MAP_LAYERS.indexOf(mapLayerRef.current) + 1) % MAP_LAYERS.length
          ]!,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [applyLayer]);

  useEffect(() => {
    if (!alert) return;
    const timer = setTimeout(() => setAlert(null), 20_000);
    return () => clearTimeout(timer);
  }, [alert]);

  /* 💡 マウスが止まったらカーソルを消す（投影時の邪魔を減らす）。 */
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onMove = () => {
      setCursorIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setCursorIdle(true), 3000);
    };
    window.addEventListener('mousemove', onMove);
    onMove();
    return () => {
      window.removeEventListener('mousemove', onMove);
      clearTimeout(timer);
    };
  }, []);

  /* 🧪 デモ表示（?demo=eew / ?demo=quake）は実データの先頭へ
     テストイベントを差し込み、配信前の見え方と音を確認できる。
   */
  const allEvents = useMemo(
    () => (demo ? [demo, ...events] : events),
    [demo, events],
  );
  const quakes = useMemo(() => {
    const source =
      demo?.kind === 'quake' ? [demo, ...quakeEvents] : quakeEvents;
    const all = dedupeQuakes(source);
    const japan = all.filter(isJapanEvent);
    /* 🌋 震源地名も最大震度も無い「震源・震度情報」だけの報は、
       最新地震カードやリストに出しても情報にならないため外す。
     */
    const informative = japan.filter(
      q =>
        (q.region && q.region.trim() !== '震源・震度情報') ||
        (q.maxIntensity && q.maxIntensity !== '-'),
    );
    if (informative.length) return informative;
    return japan.length ? japan : all;
  }, [demo, quakeEvents]);
  const latestQuake = quakes[0] ?? null;
  const focus = useMemo(
    () => pickFocus(allEvents, quakes, now.getTime()),
    [allEvents, quakes, now],
  );
  const mapQuake = focus?.kind === 'quake' ? focus : latestQuake;
  const prefLabels = useMemo(
    () => new Map(prefectures.map(p => [p.name, p.label])),
    [prefectures],
  );
  /* 🌋 緊急地震速報は発生直後だけ全画面級に目立たせる。
     3分を過ぎたら通常画面へ戻す。
   */
  const eew = useMemo(
    () =>
      allEvents.find(
        e =>
          e.kind === 'eew' &&
          e.eewState !== 'cancelled' &&
          e.status === 'active' &&
          e.occurredAt !== null &&
          now.getTime() - Date.parse(e.occurredAt) < 180_000,
      ) ?? null,
    [allEvents, now],
  );
  // 🖥️ 表示中イベントの判定はpickLiveDisplayへ一本化する。
  // 地図範囲も同じ対象へ合わせ、焦点選定だけが別地域へ飛んで
  // パネル（茨城）と地図（九州）が食い違う形にしない。
  const {refEvent, refQuake, mapTarget} = pickLiveDisplay({
    liveLayout,
    eew,
    demo,
    alert,
    focus,
    mapQuake,
    mapLayer,
  });
  const range = useMemo(
    () =>
      mapLayer === 'world'
        ? {minLon: -180, maxLon: 180, minLat: -60, maxLat: 75}
        : nationwide || (liveLayout && mapLayer === 'rain' && !eew)
          ? liveLayout
            ? {minLon: 128.5, maxLon: 150.5, minLat: 30.0, maxLat: 47.0}
            : JAPAN_RANGE
          : // 🌋 live形式は表示中イベント（EEW／右パネル／地震情報）
            // の範囲を維持する。weather=1の天気図は背景重ねのみで、
            // 範囲・震度分布・震源表示は変えない。常時表示は従来
            // どおり焦点へ寄せる（全国表示はMキー・巡回切替時のみ）。
            fitRange(
              liveLayout
                ? (mapTarget ?? demo ?? alert ?? focus ?? mapQuake)
                : (demo ?? alert ?? focus ?? mapQuake),
              prefLabels,
            ),
    [
      mapLayer,
      nationwide,
      focus,
      prefLabels,
      liveLayout,
      alert,
      eew,
      demo,
      mapQuake,
      mapTarget,
    ],
  );
  /*
   * 🌦️ 雨雲レーダー層のときだけ、気象庁ナウキャストの
   * 最新時刻を取得する（5分ごとに更新）。
   */
  // 🌋 気象庁の実況天気図（等圧線・前線・高低気圧）を地図へ
  // 重ねる。地震ライブ形式でのみ取得し、10分ごとに更新する。
  // 取得できない場合は天気図なしで通常表示を続ける。
  useEffect(() => {
    if (!liveLayout) return;
    let cancelled = false;
    const load = async () => {
      try {
        const r = await fetch(
          'https://www.jma.go.jp/bosai/weather_map/data/list.json',
        );
        if (!r.ok) return;
        const data = (await r.json()) as {
          near?: {now?: string[]};
        };
        const files = data.near?.now ?? [];
        const file = files[files.length - 1];
        if (!file || cancelled) return;
        setWeatherChart(
          `https://www.jma.go.jp/bosai/weather_map/data/png/${file}`,
        );
        const m = file.match(/_(\d{4})(\d{2})(\d{2})(\d{2})\d{4}_MET_CHT/);
        setWeatherChartTime(
          m ? `${Number(m[2])}月${Number(m[3])}日 ${Number(m[4])}時` : null,
        );
      } catch {
        // 🌦️ 天気図は補助表示であり、失敗しても配信を止めない。
      }
    };
    void load();
    const timer = setInterval(load, 10 * 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [liveLayout]);

  useEffect(() => {
    if (mapLayer !== 'rain') return;
    let cancelled = false;
    const load = async () => {
      try {
        // 🌦️ N1は実況、N2は+5〜+60分の予報（2026-12-23実地確認）。
        // 予報だけ失敗した場合は観測のみで表示し、捏造しない。
        const getJson = async (name: string): Promise<unknown> => {
          const res = await fetch(
            `https://www.jma.go.jp/bosai/jmatile/data/nowc/${name}`,
          );
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json() as Promise<unknown>;
        };
        const [observed, forecast] = await Promise.all([
          getJson('targetTimes_N1.json'),
          getJson('targetTimes_N2.json').catch(() => null),
        ]);
        if (cancelled) return;
        const frames = nowcastFrames(observed, forecast);
        setRainFrames(frames);
        setRainFailed(frames.length === 0);
      } catch {
        if (!cancelled) setRainFailed(true);
      }
    };
    void load();
    const timer = setInterval(load, 300_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [mapLayer]);
  /* 🌦️ 雨雲フレームは観測→予測の順に自動巡回する。 */
  useEffect(() => {
    if (mapLayer !== 'rain' || rainFrames.length < 2) return;
    const timer = setInterval(
      () => setRainFrameIndex(v => (v + 1) % rainFrames.length),
      2_500,
    );
    return () => clearInterval(timer);
  }, [mapLayer, rainFrames.length]);
  const rainFrame =
    rainFrames.length > 0
      ? rainFrames[rainFrameIndex % rainFrames.length]!
      : null;
  const intensityByPref = useMemo(
    () => (eew ? eewPrefIntensity(eew) : prefIntensity(mapQuake)),
    [eew, mapQuake],
  );
  const warnPrefSet = useMemo(() => new Set(eew?.warnAreas ?? []), [eew]);
  const outages = useMemo(() => outageByPref(allEvents), [allEvents]);
  const layerPrefs = useMemo(
    () =>
      LAYER_KINDS[mapLayer]
        ? prefEventCounts(allEvents, LAYER_KINDS[mapLayer] ?? [])
        : new Map<string, number>(),
    [allEvents, mapLayer],
  );
  const layerEvents = useMemo(() => {
    const kinds = LAYER_KINDS[mapLayer];
    if (mapLayer === 'world') {
      return allEvents
        .filter(
          e =>
            e.status === 'active' &&
            typeof e.latitude === 'number' &&
            typeof e.longitude === 'number' &&
            e.kind === 'quake' &&
            !isJapanEvent(e) &&
            (e.magnitude ?? 0) >= 4.5,
        )
        .sort((a, b) => (b.magnitude ?? 0) - (a.magnitude ?? 0))
        .slice(0, 80);
    }
    if (!kinds) return [];
    return allEvents.filter(
      e =>
        kinds.includes(e.kind) &&
        e.status === 'active' &&
        typeof e.latitude === 'number' &&
        typeof e.longitude === 'number',
    );
  }, [allEvents, mapLayer]);
  const health = useMemo(
    () => ({
      total: sources.length,
      ok: sources.filter(s => s.health === 'ok').length,
      error: sources.filter(s => s.health === 'error').length,
      disabled: sources.filter(s => s.health === 'disabled').length,
    }),
    [sources],
  );
  const summary = useMemo(
    () => summarize(allEvents, quakes, health, now.getTime()),
    [allEvents, quakes, health, now],
  );
  const ticker = useMemo(() => {
    const recent = allEvents.filter(
      e =>
        e.occurredAt !== null &&
        e.title.trim() !== '震源・震度情報' &&
        e.region?.trim() !== '震源・震度情報' &&
        now.getTime() - Date.parse(e.occurredAt) < 48 * 3_600_000,
    );
    return (recent.length ? recent : allEvents).slice(0, 24);
  }, [allEvents, now]);
  const markers = useMemo(
    () =>
      allEvents.filter(
        e =>
          e.status === 'active' &&
          typeof e.latitude === 'number' &&
          typeof e.longitude === 'number' &&
          e.latitude >= range.minLat &&
          e.latitude <= range.maxLat &&
          e.longitude >= range.minLon &&
          e.longitude <= range.maxLon,
      ),
    [allEvents, range],
  );

  const alerts = useMemo(
    () => alertList(allEvents, now.getTime()),
    [allEvents, now],
  );
  const pointGroups = useMemo(() => intensityPointGroups(mapQuake), [mapQuake]);
  const others = useMemo(
    () => otherInfoList(allEvents, now.getTime()),
    [allEvents, now],
  );
  const hourly = useMemo(
    () => hourlyQuakeCounts(quakes, now.getTime()),
    [quakes, now],
  );
  const level = useMemo(
    () => alertLevel(allEvents, quakes, now.getTime()),
    [allEvents, quakes, now],
  );
  const todayQuakes = useMemo(() => {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return quakes.filter(
      q => q.occurredAt && Date.parse(q.occurredAt) >= start.getTime(),
    );
  }, [quakes, now]);
  const todayMax = todayQuakes.reduce<string | null>(
    (best, q) =>
      intensityRank(q.maxIntensity) > intensityRank(best)
        ? q.maxIntensity!
        : best,
    null,
  );
  const guides = [
    '避難判断には自治体・気象庁の公式発表を確認してください。',
    '揺れを感じたら、まず身の安全を確保してください。',
    'ATLASは全情報源を監視し、重要な情報を自動でお知らせします。',
    '配信画面の見方は概要欄をご覧ください。',
  ];
  const panelModes = [
    '状況要約',
    '警戒情報',
    '観測点別震度',
    'その他情報',
  ] as const;
  const panelMode = panelModes[panel % panelModes.length]!;

  const project = projector(range);
  const miniProject = projector(JAPAN_RANGE);
  const prefPaths = useMemo(
    () =>
      prefectures.map(p => ({
        name: p.name,
        label: p.label,
        rings: decodeRings(p.rings),
      })),
    [prefectures],
  );
  const pathOf = (
    rings: [number, number][][],
    proj: (lon: number, lat: number) => {x: number; y: number},
  ) =>
    rings
      .map(
        ring =>
          ring
            .map(([lon, lat], i) => {
              const p = proj(lon, lat);
              return `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ') + ' Z',
      )
      .join(' ');

  const goFullscreen = async () => {
    const native = atlasNative();
    if (native) {
      await native.enterFullscreen().catch(() => undefined);
      return;
    }
    try {
      await rootRef.current?.requestFullscreen();
      /* 🖥️ 画面が消えないよう、対応ブラウザではスリープを抑止する。 */
      const nav = navigator as Navigator & {
        wakeLock?: {request: (type: string) => Promise<unknown>};
      };
      await nav.wakeLock?.request('screen').catch(() => undefined);
    } catch {
      /*
       * 🖥️ 全画面にできなくても表示自体は続ける。
       */
    }
  };
  goFullscreenRef.current = goFullscreen;

  /*
   * 🖼️ ピクチャーインピクチャー（Document PiP、Edge/Chrome）。
   * 画面全体を最前面の小窓へ移し、閉じたら元の場所へ戻す。
   * Reactの描画は同じノードへ続くため更新は止まらない。
   */
  const openPip = async () => {
    const native = atlasNative();
    if (native) {
      await native.enterPip().catch(() => undefined);
      return;
    }
    const root = rootRef.current;
    const pip = (
      window as Window & {
        documentPictureInPicture?: {
          requestWindow: (opts: {
            width: number;
            height: number;
          }) => Promise<Window>;
        };
      }
    ).documentPictureInPicture;
    if (!root || !pip) return;
    try {
      const pipWindow = await pip.requestWindow({width: 960, height: 540});
      const style = pipWindow.document.createElement('style');
      let css = 'html,body{margin:0;background:#000;height:100%}';
      for (const sheet of document.styleSheets) {
        try {
          for (const rule of sheet.cssRules) css += rule.cssText;
        } catch {
          /* 🗺️ 読めないスタイルシートは飛ばす。 */
        }
      }
      style.textContent = css;
      pipWindow.document.head.append(style);
      pipWindow.document.title = 'ATLAS 地震・災害ライブ';
      const placeholder = document.createComment('atlas-pip');
      root.parentNode?.insertBefore(placeholder, root);
      pipWindow.document.body.append(root);
      pipWindow.addEventListener('pagehide', () => {
        placeholder.parentNode?.insertBefore(root, placeholder);
        placeholder.remove();
      });
    } catch {
      /*
       * 🖥️ PiPにできなくても表示自体は続ける。
       */
    }
  };
  openPipRef.current = openPip;

  // 🖥️ refEvent/refQuakeはpickLiveDisplayで判定済み（地図範囲と共通）。
  // 🌦️ 雨雲表示では地震の震度塗り・バッジ・震源×を出さない
  // （雨雲の上に地震マーカーが浮いて見えるため）。
  const showIntensity =
    mapLayer !== 'rain' && (!refEvent || refEvent.kind === 'tsunami');
  const epicenterEvent =
    mapLayer === 'rain'
      ? null
      : (eew ?? (refEvent && refEvent.kind !== 'tsunami' ? null : mapQuake));
  const epicenter =
    epicenterEvent &&
    typeof epicenterEvent.latitude === 'number' &&
    typeof epicenterEvent.longitude === 'number'
      ? project(epicenterEvent.longitude, epicenterEvent.latitude)
      : null;
  const miniEpicenter =
    latestQuake &&
    typeof latestQuake.latitude === 'number' &&
    typeof latestQuake.longitude === 'number'
      ? miniProject(latestQuake.longitude, latestQuake.latitude)
      : null;
  // 🗺️ 焦点イベントの対象都道府県（警報等の対象県強調用）。
  const targetPrefSet = targetPrefectures(refEvent);

  // 🌋 震度バッジの配置。県ラベル位置を基本とし、震源に近い
  // 場合だけ小さくずらす。候補は自県ポリゴンの内側に限るため、
  // 海上へ飛ぶことはない。陸上に置けない県はバッジを出さない。
  const inverseProject = (x: number, y: number): [number, number] => {
    const cosLat = Math.cos(
      (((range.minLat + range.maxLat) / 2) * Math.PI) / 180,
    );
    const lonSpan = (range.maxLon - range.minLon) * cosLat;
    const latSpan = range.maxLat - range.minLat;
    const scale = Math.min(MAP_W / lonSpan, MAP_H / latSpan);
    const offsetX = (MAP_W - lonSpan * scale) / 2;
    const offsetY = (MAP_H - latSpan * scale) / 2;
    return [
      range.minLon + (x - offsetX) / (cosLat * scale),
      range.maxLat - (y - offsetY) / scale,
    ];
  };
  const badgePoint = (
    base: {x: number; y: number},
    pref: string,
  ): {x: number; y: number} | null => {
    const shape = prefPaths.find(p => p.name === pref);
    const onLand = (pt: {x: number; y: number}) => {
      if (!shape) return true;
      const [lon, lat] = inverseProject(pt.x, pt.y);
      return pointInRings(lon, lat, shape.rings);
    };
    // 🗺️ ラベル位置が海上（長崎・鹿児島等）の県は、県内の
    // 陸地でラベルに最も近い点を探してバッジを置く。
    const landNearBase = (): {x: number; y: number} | null => {
      let found: {x: number; y: number} | null = null;
      let foundDist = Infinity;
      for (let dx = -132; dx <= 132; dx += 12) {
        for (let dy = -132; dy <= 132; dy += 12) {
          const cand = {x: base.x + dx, y: base.y + dy};
          const d = Math.hypot(dx, dy);
          if (d >= foundDist || !onLand(cand)) continue;
          found = cand;
          foundDist = d;
        }
      }
      return found;
    };
    if (!epicenter) return onLand(base) ? base : landNearBase();
    const dist = Math.hypot(base.x - epicenter.x, base.y - epicenter.y);
    if (dist >= 56) return onLand(base) ? base : landNearBase();
    const others = [...intensityByPref.keys()]
      .filter(name => name !== pref)
      .map(name => prefLabels.get(name))
      .filter((label): label is [number, number] => Boolean(label))
      .map(label => project(label[0], label[1]));
    let best: {x: number; y: number} | null = null;
    let bestScore = -1;
    for (const radius of [52, 40, 64]) {
      for (let i = 0; i < 12; i++) {
        const angle = (Math.PI / 6) * i;
        const cand = {
          x: base.x + Math.cos(angle) * radius,
          y: base.y + Math.sin(angle) * radius,
        };
        if (!onLand(cand)) continue;
        const epiDist = Math.hypot(cand.x - epicenter.x, cand.y - epicenter.y);
        if (epiDist < 40) continue;
        const otherDist = others.length
          ? Math.min(...others.map(o => Math.hypot(cand.x - o.x, cand.y - o.y)))
          : 999;
        const score = Math.min(epiDist, otherDist);
        if (score > bestScore) {
          bestScore = score;
          best = cand;
        }
      }
      if (best) break;
    }
    if (best) return best;
    return onLand(base) ? base : landNearBase();
  };
  const weekday = '日月火水木金土'[now.getDay()];
  const clock = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}(${weekday}) ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  return (
    <div
      ref={rootRef}
      className={[
        'display-root',
        cursorIdle || broadcast ? 'idle' : '',
        broadcast ? 'broadcast' : '',
        layout === 'map' ? 'layout-map' : '',
        layout === 'info' ? 'layout-info' : '',
        layout === 'chat' ? 'layout-chat' : '',
        layout === 'vertical' ? 'layout-vertical' : '',
        liveLayout ? 'layout-live' : '',
        alert || telop || eew ? 'alerting' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {broadcast && (
        <header className={`display-broadcast-bar level-${level.level}`}>
          <span className="display-broadcast-live">
            {staleAgeText(lastSuccessAt, now.getTime())
              ? `● ${staleAgeText(lastSuccessAt, now.getTime())}`
              : '● LIVE'}
          </span>
          <strong>ATLAS 地震・災害ライブ</strong>
          <span className="display-level-label">{level.label}</span>
          <span>
            全情報源 {health.ok}/{health.total} 監視中
            {health.error > 0 && (
              <span className="display-health-error">
                （異常{health.error}経路）
              </span>
            )}
          </span>
          <span>
            本日 地震{todayQuakes.length}件
            {todayMax ? `・最大震度${todayMax}` : ''}
          </span>
          <span className="display-broadcast-clock">{clock}</span>
        </header>
      )}
      <div className="display-main">
        {liveLayout && (
          <aside className="display-live-rail" aria-label="地震リスト">
            <div className="display-live-clock">
              <span>
                {now.getMonth() + 1}月{now.getDate()}日
                {['日', '月', '火', '水', '木', '金', '土'][now.getDay()]}曜日
              </span>
              <strong>
                {String(now.getHours()).padStart(2, '0')}:
                {String(now.getMinutes()).padStart(2, '0')}:
                {String(now.getSeconds()).padStart(2, '0')}
              </strong>
              <span>
                {weatherChartTime
                  ? `天気図 ${weatherChartTime}実況`
                  : '天気図 取得中'}
                {' ／ '}全情報源 {health.ok}/{health.total}
              </span>
            </div>
            <ol className="display-live-quakes">
              {(mapLayer === 'rain' || refEvent
                ? ticker
                    .filter(e => e.kind !== 'global-alert')
                    .slice(0, 12)
                    .map(e => ({
                      event: e,
                      // 🖥️ 地震行は表示モードによらず震度バッジ＋M表示。
                      quake:
                        e.kind === 'quake' || e.kind === 'eew'
                          ? (e as EventDto | null)
                          : null,
                    }))
                : quakes
                    .slice(0, 12)
                    .map(q => ({event: q, quake: q as EventDto | null}))
              ).map(({event: e, quake: q}) => (
                <li key={e.id}>
                  <span className="display-live-quake-time">
                    {displayDateTime(e.occurredAt).slice(5)}
                  </span>
                  <span
                    className="display-live-quake-region"
                    style={{color: kindColor(e.kind)}}
                    title={e.title}
                  >
                    {q ? (q.region ?? q.title) : (e.region ?? e.title)}
                  </span>
                  {q ? (
                    <span
                      className="display-live-quake-scale"
                      style={{
                        // 🌋 震度不明（未認証EEW summary等）は震度1の
                        // 色で誤認させず、中立色で「-」を出す。
                        background: intensityKey(q.maxIntensity)
                          ? INTENSITY_COLORS[intensityKey(q.maxIntensity)!]
                          : '#3a3f45',
                        color: intensityKey(q.maxIntensity)
                          ? INTENSITY_TEXT_COLORS[intensityKey(q.maxIntensity)!]
                          : '#ffffff',
                      }}
                    >
                      {q.maxIntensity ?? '-'}
                    </span>
                  ) : (
                    <span
                      className="display-live-kind"
                      style={{
                        gridColumn: 'span 2',
                        color: kindColor(e.kind),
                        borderColor: kindGroup(e.kind).accent,
                      }}
                    >
                      {kindShortLabel(e.kind)}
                    </span>
                  )}
                  <span className="display-live-quake-mag">
                    {q ? railMagnitudeText(q) : ''}
                  </span>
                </li>
              ))}
            </ol>
            <div className="display-live-logo">
              <strong>ATLAS</strong>
              <span>総合防災ライブ / DISASTER LIVE</span>
              <small>
                本日 地震{todayQuakes.length}件
                {todayMax ? `・最大震度${todayMax}` : ''}
              </small>
              <small className="display-live-credit">
                地図: Natural Earth・気象庁
              </small>
            </div>
          </aside>
        )}
        <section className="display-map" aria-label="震度分布図">
          {showWeatherChart({
            liveLayout,
            eew: Boolean(eew),
            mapLayer,
            refKind: refEvent?.kind ?? null,
            screen,
            weather: weatherSetting,
          }) &&
            weatherChart && (
              <img
                className="display-weather-chart"
                src={weatherChart}
                alt=""
                aria-hidden
              />
            )}
          <svg
            viewBox={`0 0 ${MAP_W} ${MAP_H}`}
            preserveAspectRatio="xMidYMid meet"
          >
            {mapLayer === 'world' &&
              WORLD_LAND.map((poly, i) => (
                <polygon
                  key={`land-${i}`}
                  points={poly
                    .map(([lon, lat]) => {
                      const pt = project(lon, lat);
                      return `${pt.x},${pt.y}`;
                    })
                    .join(' ')}
                  fill={liveLayout ? '#2b2b2e' : '#33413a'}
                  stroke={liveLayout ? '#8a8a8a' : '#d7e3ee'}
                  strokeWidth={1}
                />
              ))}
            {prefPaths.map(p => {
              const scale = intensityByPref.get(p.name);
              const outage = outages.get(p.name);
              const layerCount = layerPrefs.get(p.name);
              // 🌋 EEW塗りは予想震度色（5弱以上は警報の赤）。
              // 警報対象県は赤い太枠で区別し、バッジ色と食い違わせない。
              const fill =
                eew && scale
                  ? (eewFillColor(scale) ?? '#2b2b2e')
                  : eew && warnPrefSet.has(p.name)
                    ? '#E00000'
                    : mapLayer === 'outage' && outage
                      ? outageColor(outage.households)
                      : layerCount &&
                          (mapLayer === 'tsunami' ||
                            mapLayer === 'evacuation' ||
                            mapLayer === 'river')
                        ? mapLayer === 'evacuation' && layerCount > 1
                          ? '#E00000'
                          : LAYER_COLOR[mapLayer]
                        : scale && showIntensity
                          ? INTENSITY_COLORS[scale]
                          : refEvent && targetPrefSet.has(p.name)
                            ? kindGroup(refEvent.kind).accent
                            : liveLayout
                              ? '#2b2b2e'
                              : '#33413a';
              return (
                <path
                  key={p.name}
                  d={pathOf(p.rings, project)}
                  fill={fill}
                  fillOpacity={
                    (scale && showIntensity) ||
                    outage ||
                    layerCount ||
                    warnPrefSet.has(p.name)
                      ? 0.92
                      : refEvent && targetPrefSet.has(p.name)
                        ? 0.55
                        : 1
                  }
                  stroke={
                    eew && warnPrefSet.has(p.name)
                      ? '#ff2a2a'
                      : refEvent && targetPrefSet.has(p.name)
                        ? kindGroup(refEvent.kind).accent
                        : liveLayout
                          ? '#8a8a8a'
                          : '#d7e3ee'
                  }
                  strokeWidth={
                    eew && warnPrefSet.has(p.name)
                      ? 3.2
                      : refEvent && targetPrefSet.has(p.name)
                        ? 2.6
                        : scale || outage
                          ? 1.6
                          : 1
                  }
                >
                  <title>
                    {p.name}
                    {scale ? ` 震度${INTENSITY_LABELS[scale]}` : ''}
                    {outage
                      ? ` 停電 約${outage.households.toLocaleString()}軒`
                      : ''}
                  </title>
                </path>
              );
            })}
            {eew &&
              typeof eew.latitude === 'number' &&
              typeof eew.longitude === 'number' &&
              (() => {
                // 🌋 P波（青）・S波（ピンク）円。半径はwaveRadiiKmの
                // 概算（P6.0km/s・S3.5km/s、深さ補正あり）を
                // 緯度1度≒111kmで度へ換算する。
                const c = project(eew.longitude, eew.latitude);
                const elapsedSec = eew.occurredAt
                  ? Math.max(
                      0,
                      (now.getTime() - Date.parse(eew.occurredAt)) / 1000,
                    )
                  : 0;
                const {pKm, sKm} = waveRadiiKm(elapsedSec, eew.depthKm);
                const pxPerDeg =
                  MAP_W / Math.max(1, range.maxLon - range.minLon);
                const pxPerKm = pxPerDeg / 111;
                return (
                  <g aria-label="P波・S波の到達範囲（概算）">
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={pKm * pxPerKm}
                      fill="none"
                      stroke="#4da3ff"
                      strokeWidth={3}
                      strokeOpacity={0.9}
                    >
                      <title>P波到達範囲（概算）</title>
                    </circle>
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={sKm * pxPerKm}
                      fill="none"
                      stroke="#ff9a9a"
                      strokeWidth={3}
                      strokeOpacity={0.95}
                    >
                      <title>S波到達範囲（概算）</title>
                    </circle>
                  </g>
                );
              })()}
            {(!eew && mapLayer === 'alert' ? mapQuake : null) &&
              (() => {
                const src = mapQuake!;
                if (
                  typeof src.latitude !== 'number' ||
                  typeof src.longitude !== 'number'
                )
                  return null;
                const c = project(src.longitude, src.latitude);
                const pxPerDeg =
                  MAP_W / Math.max(1, range.maxLon - range.minLon);
                return (
                  <g aria-label="強震モニタ風 推定震度円">
                    {kyoshinCircles(src.magnitude ?? null, src.depthKm ?? null)
                      .slice()
                      .reverse()
                      .map(circle => (
                        <circle
                          key={circle.label}
                          cx={c.x}
                          cy={c.y}
                          r={circle.radiusDeg * pxPerDeg}
                          fill={circle.color}
                          fillOpacity={0.16}
                          stroke={circle.color}
                          strokeWidth={2}
                          strokeDasharray="8 5"
                        >
                          <title>{circle.label}（推定）</title>
                        </circle>
                      ))}
                  </g>
                );
              })()}
            {mapLayer === 'rain' &&
              rainFrame &&
              (() => {
                /*
                 * 🌦️ 気象庁ナウキャスト雨雲タイル（z=6）を
                 * 現在の地図範囲へ重ねる。
                 */
                const z = 6;
                const n = 2 ** z;
                const tileX = (lon: number) =>
                  Math.floor(((lon + 180) / 360) * n);
                const tileY = (lat: number) => {
                  const rad = (lat * Math.PI) / 180;
                  return Math.floor(
                    ((1 -
                      Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) /
                      2) *
                      n,
                  );
                };
                const lonOf = (x: number) => (x / n) * 360 - 180;
                const latOf = (y: number) =>
                  (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) /
                  Math.PI;
                const tiles = [];
                for (
                  let x = tileX(range.minLon);
                  x <= tileX(range.maxLon);
                  x++
                ) {
                  for (
                    let y = tileY(range.maxLat);
                    y <= tileY(range.minLat);
                    y++
                  ) {
                    const nw = project(lonOf(x), latOf(y));
                    const se = project(lonOf(x + 1), latOf(y + 1));
                    tiles.push(
                      <image
                        key={`${x}-${y}`}
                        href={`https://www.jma.go.jp/bosai/jmatile/data/nowc/${rainFrame.basetime}/none/${rainFrame.validtime}/surf/hrpns/${z}/${x}/${y}.png`}
                        x={nw.x}
                        y={nw.y}
                        width={se.x - nw.x}
                        height={se.y - nw.y}
                        opacity={0.75}
                        preserveAspectRatio="none"
                      />,
                    );
                  }
                }
                return <g aria-label="雨雲レーダー">{tiles}</g>;
              })()}
            {mapLayer === 'heat' &&
              quakes
                .filter(
                  q =>
                    typeof q.latitude === 'number' &&
                    typeof q.longitude === 'number',
                )
                .map(q => {
                  const pt = project(q.longitude!, q.latitude!);
                  return (
                    <circle
                      key={`heat-${q.id}`}
                      cx={pt.x}
                      cy={pt.y}
                      r={26}
                      fill={
                        INTENSITY_COLORS[intensityKey(q.maxIntensity) ?? '5-']
                      }
                      fillOpacity={0.18}
                    >
                      <title>{q.title}</title>
                    </circle>
                  );
                })}
            {layerEvents.map(e => {
              const pt = project(e.longitude!, e.latitude!);
              return (
                <g key={`layer-${e.id}`}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={
                      mapLayer === 'typhoon'
                        ? 34
                        : mapLayer === 'world'
                          ? 6
                          : 10
                    }
                    fill="none"
                    stroke={kindColor(e.kind)}
                    strokeWidth={2.5}
                    strokeDasharray={mapLayer === 'typhoon' ? '7 5' : undefined}
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={mapLayer === 'world' ? 3 : 5}
                    fill={kindColor(e.kind)}
                  />
                  <title>{e.title}</title>
                </g>
              );
            })}
            {mapLayer !== 'world' &&
              mapLayer !== 'rain' &&
              !(liveLayout && (eew || refQuake || refEvent)) &&
              quakes
                .filter(
                  q =>
                    q.id !== mapQuake?.id &&
                    typeof q.latitude === 'number' &&
                    typeof q.longitude === 'number' &&
                    q.latitude >= range.minLat &&
                    q.latitude <= range.maxLat &&
                    q.longitude >= range.minLon &&
                    q.longitude <= range.maxLon,
                )
                .map(q => {
                  const p = project(q.longitude!, q.latitude!);
                  const r =
                    typeof q.magnitude === 'number'
                      ? Math.max(3, Math.min(11, q.magnitude * 1.7))
                      : 4;
                  return (
                    <circle
                      key={`past-${q.id}`}
                      cx={p.x}
                      cy={p.y}
                      r={r}
                      fill="#ffb74d"
                      fillOpacity={0.55}
                      stroke="#ffffff"
                      strokeWidth={1}
                    >
                      <title>{q.title}</title>
                    </circle>
                  );
                })}
            {mapLayer !== 'world' &&
              mapLayer !== 'rain' &&
              !(liveLayout && (eew || refQuake || refEvent)) &&
              markers.map(e => {
                const p = project(e.longitude!, e.latitude!);
                const isFocus = focus?.id === e.id || refEvent?.id === e.id;
                return (
                  <circle
                    key={e.id}
                    cx={p.x}
                    cy={p.y}
                    r={isFocus ? 10 : 6}
                    fill={
                      liveLayout
                        ? kindColor(e.kind)
                        : (SEVERITY_COLOR[e.severity] ?? '#4da3ff')
                    }
                    fillOpacity={0.85}
                    stroke="#ffffff"
                    strokeWidth={isFocus ? 3 : 1.4}
                  >
                    <title>{e.title}</title>
                  </circle>
                );
              })}
            {mapLayer !== 'world' &&
              showIntensity &&
              [...intensityByPref.entries()].map(([pref, scale]) => {
                const label = prefLabels.get(pref);
                if (!label) return null;
                const base = project(label[0], label[1]);
                const p = badgePoint(base, pref);
                if (!p) return null;
                return (
                  <g key={pref} className="display-shindo-badge">
                    <rect
                      x={p.x - (INTENSITY_LABELS[scale]!.length > 1 ? 26 : 17)}
                      y={p.y - 17}
                      width={INTENSITY_LABELS[scale]!.length > 1 ? 52 : 34}
                      height={34}
                      rx={7}
                      fill={INTENSITY_COLORS[scale]}
                      stroke="#0a0a0c"
                      strokeWidth={1.4}
                    />
                    <text
                      x={p.x}
                      y={p.y + 8}
                      textAnchor="middle"
                      fill={INTENSITY_TEXT_COLORS[scale]}
                    >
                      {INTENSITY_LABELS[scale]}
                    </text>
                  </g>
                );
              })}
            {range.maxLon - range.minLon < 13 &&
              prefPaths.map(pref => {
                const base = project(pref.label[0], pref.label[1]);
                if (
                  base.x < 0 ||
                  base.x > MAP_W ||
                  base.y < 0 ||
                  base.y > MAP_H
                ) {
                  return null;
                }
                // 🗺️ 右パネルの下に隠れる県名は描かない
                // （パネルは地図右端約2割・上部約7割を占める）。
                if (
                  liveLayout &&
                  (eew || refEvent || refQuake || mapLayer === 'rain') &&
                  base.x > MAP_W * 0.8 &&
                  base.y < MAP_H * 0.74
                ) {
                  return null;
                }
                const pt =
                  (intensityByPref.has(pref.name)
                    ? badgePoint(base, pref.name)
                    : base) ?? base;
                return (
                  <text
                    key={`name-${pref.name}`}
                    className="display-pref-name"
                    x={pt.x}
                    y={pt.y + 30}
                    textAnchor="middle"
                  >
                    {pref.name}
                  </text>
                );
              })}
            {mapLayer !== 'world' && epicenter && (
              <g className="display-epicenter">
                <circle
                  className="display-epicenter-wave"
                  cx={epicenter.x}
                  cy={epicenter.y}
                  r={10}
                />
                <circle
                  className="display-epicenter-wave delay"
                  cx={epicenter.x}
                  cy={epicenter.y}
                  r={10}
                />
                {/* 🧪 テスト表示でも震源は赤×のみ（青輪は重なるため出さない）。 */}
                <EpicenterMark
                  x={epicenter.x}
                  y={epicenter.y}
                  size={eew ? 14 : 12}
                />
              </g>
            )}
          </svg>
          <div className="display-clock">
            <div>
              {clock}
              {staleAgeText(lastSuccessAt, now.getTime())
                ? ` ${staleAgeText(lastSuccessAt, now.getTime())}`
                : ''}
            </div>
            <div>{newYearCountdown(now)}</div>
          </div>
          <div className="display-legend" aria-label="地図凡例">
            {mapLayer === 'outage' ? (
              <>
                {OUTAGE_LEGEND.map(({color, label}) => (
                  <span key={label}>
                    <i style={{background: color}} />
                    {label}
                  </span>
                ))}
                <span className="display-legend-note">
                  停電戸数（{outages.size}都道府県）
                </span>
              </>
            ) : (
              <>
                {eew && intensityByPref.size > 0 ? (
                  <>
                    {(['1', '2', '3', '4'] as const).map(scale => (
                      <span key={scale}>
                        <i style={{background: eewFillColor(scale) ?? ''}} />
                        {scale}
                      </span>
                    ))}
                    <span>
                      <i style={{background: '#E00000'}} />
                      警報
                    </span>
                  </>
                ) : (
                  !eew &&
                  mapLayer === 'quake' &&
                  showIntensity &&
                  INTENSITY_ORDER.map(scale => (
                    <span key={scale}>
                      <i style={{background: INTENSITY_COLORS[scale]}} />
                      {INTENSITY_LABELS[scale]}
                    </span>
                  ))
                )}
                {!eew &&
                  LAYER_LEGEND[mapLayer].map(({color, label}) => (
                    <span key={label}>
                      <i style={{background: color}} />
                      {label}
                    </span>
                  ))}
                {refEvent && LAYER_LEGEND[mapLayer].length === 0 && (
                  <span>
                    <i style={{background: kindColor(refEvent.kind)}} />
                    {KIND_LABEL[refEvent.kind] ?? refEvent.kind}
                  </span>
                )}
                <span className="display-legend-note">
                  {eew
                    ? intensityByPref.size > 0
                      ? '予想震度'
                      : '予想震度（詳細なし）'
                    : mapLayer === 'quake'
                      ? showIntensity
                        ? '震度'
                        : refEvent
                          ? ''
                          : '震度'
                      : `${MAP_LAYER_LABEL[mapLayer]}${
                          layerEvents.length
                            ? ` ${layerEvents.length}件`
                            : layerPrefs.size
                              ? ` ${layerPrefs.size}都道府県`
                              : ''
                        }`}
                </span>
              </>
            )}
          </div>
          <div className="display-map-note">
            地図データ: Natural Earth
            {eew
              ? (eew.areaScales ?? []).length
                ? ' / 緊急地震速報の予想震度分布'
                : ' / 緊急地震速報（予想震度の詳細なし）'
              : refEvent
                ? ` / ${refTitle(refEvent)}`
                : mapLayer === 'quake' && mapQuake
                  ? ` / ${mapQuake.region ?? mapQuake.title}の震度分布`
                  : mapLayer !== 'quake'
                    ? ` / ${MAP_LAYER_LABEL[mapLayer]}`
                    : ''}
          </div>
          {focus && focus.kind !== 'quake' && !liveLayout && (
            <div className="display-focus">
              <span className="display-focus-kind">
                {KIND_LABEL[focus.kind] ?? focus.kind}
              </span>
              <span>{focus.title}</span>
            </div>
          )}
          {liveLayout && eew && (
            <>
              <div className="display-ref-title">
                <strong>
                  緊急地震速報（
                  {eew.eewState === 'warning' ? '警報' : '予報'}）
                </strong>
                <span>
                  {demo
                    ? 'テスト表示（熊本サンプル）'
                    : `${displayDateTime(eew.updatedAt ?? eew.occurredAt)} 更新`}
                </span>
              </div>
              <aside
                className="display-ref-panel eew"
                aria-label="緊急地震速報"
              >
                <div className="display-ref-serial">
                  {typeof eew.eewSerial === 'number'
                    ? `第${eew.eewSerial}報`
                    : '報数不明'}
                </div>
                <div className="display-ref-row">
                  <span>
                    震源地 <small>Epicenter</small>
                  </span>
                  <strong className="display-ref-region">
                    {eew.region ?? '-'}
                  </strong>
                </div>
                <div className="display-ref-row">
                  <span>
                    予想最大震度 <small>Max Intensity</small>
                  </span>
                  <strong>{eew.maxIntensity ?? '-'}</strong>
                </div>
                <div className="display-ref-row">
                  <span>
                    規模 <small>Magnitude</small>
                  </span>
                  <strong>
                    {typeof eew.magnitude === 'number'
                      ? eew.magnitude.toFixed(1)
                      : '-'}
                  </strong>
                </div>
                <div className="display-ref-row">
                  <span>
                    深さ <small>Depth</small>
                  </span>
                  <strong>
                    {typeof eew.depthKm === 'number'
                      ? `${Math.round(eew.depthKm)}`
                      : '-'}
                    {typeof eew.depthKm === 'number' && <small>km</small>}
                  </strong>
                </div>
                {(() => {
                  const lg = Math.max(
                    0,
                    ...(eew.areaScales ?? []).map(a => a.lgTo ?? 0),
                  );
                  return lg > 0 ? (
                    <div className="display-ref-row">
                      <span>
                        長周期地震動階級 <small>Long Period</small>
                      </span>
                      <strong className="display-ref-icon-row">
                        <LongPeriodIcon level={lg} size={44} />
                      </strong>
                    </div>
                  ) : null;
                })()}
                <div className="display-ref-note">
                  強い揺れに警戒してください。数値は推定値です。
                  {!(eew.areaScales ?? []).length &&
                    typeof eew.magnitude !== 'number' &&
                    '予想震度・震源の詳細は未取得です。公式発表を確認してください。'}
                  {eew.occurredAt
                    ? `（${elapsedText(eew.occurredAt, now.getTime())}）`
                    : ''}
                </div>
              </aside>
              <div className="display-ref-banner eew" role="alert">
                <span>次の地域では強い揺れに警戒</span>
                <strong>
                  {(eew.warnAreas ?? [])
                    .map(name => name.replace(/(県|府|都)$/, ''))
                    .join('　') || '警報対象地域を確認してください'}
                </strong>
              </div>
            </>
          )}
          {refQuake && (
            <>
              <div className="display-ref-title">
                <strong>震源・震度情報</strong>
                <span>
                  {demo
                    ? 'テスト表示'
                    : `${displayDateTime(refQuake.updatedAt ?? refQuake.occurredAt)} 更新`}
                </span>
              </div>
              <aside
                className="display-ref-panel quake"
                aria-label="震源・震度情報"
              >
                <div className="display-ref-row">
                  <span>
                    最大震度 <small>Max Intensity</small>
                  </span>
                  <strong>{refQuake.maxIntensity ?? '-'}</strong>
                </div>
                <div className="display-ref-row">
                  <span>
                    規模 <small>Magnitude</small>
                  </span>
                  <strong>
                    {typeof refQuake.magnitude === 'number'
                      ? refQuake.magnitude.toFixed(1)
                      : '-'}
                  </strong>
                </div>
                <div className="display-ref-row">
                  <span>
                    発生時刻 <small>Date</small>
                  </span>
                  <strong className="display-ref-time">
                    {displayDateTime(refQuake.occurredAt).slice(5)}
                  </strong>
                </div>
                <div className="display-ref-row">
                  <span>
                    震源地 <small>Epicenter</small>
                  </span>
                  <strong className="display-ref-region">
                    {refQuake.region ?? '-'}
                  </strong>
                </div>
                <div className="display-ref-row">
                  <span>
                    深さ <small>Depth</small>
                  </span>
                  <strong>
                    {typeof refQuake.depthKm === 'number'
                      ? `${Math.round(refQuake.depthKm)}`
                      : '-'}
                    {typeof refQuake.depthKm === 'number' && <small>km</small>}
                  </strong>
                </div>
                <div className="display-ref-row">
                  <span>
                    津波 <small>Tsunami</small>
                  </span>
                  <strong className="display-ref-tsunami">
                    {refQuake.tsunamiStatus === 'none'
                      ? '心配なし'
                      : refQuake.tsunamiStatus
                        ? (labelOf(TSUNAMI_LABEL, refQuake.tsunamiStatus) ??
                          '-')
                        : '-'}
                  </strong>
                </div>
              </aside>
              <div className="display-ref-banner quake">
                <strong
                  className={
                    quakeBannerText(refQuake).length > 64
                      ? 'display-ref-banner-xlong'
                      : quakeBannerText(refQuake).length > 42
                        ? 'display-ref-banner-long'
                        : undefined
                  }
                >
                  {quakeBannerText(refQuake)}
                </strong>
              </div>
            </>
          )}
          {refEvent && (
            <>
              <div className="display-ref-title">
                <strong>{refTitle(refEvent)}</strong>
                <span>
                  {demo
                    ? 'テスト表示'
                    : `${displayDateTime(refEvent.updatedAt ?? refEvent.occurredAt)} 更新`}
                </span>
              </div>
              <aside
                className="display-ref-panel generic"
                aria-label={refTitle(refEvent)}
                style={
                  {
                    '--ref-accent': kindGroup(refEvent.kind).accent,
                  } as CSSProperties
                }
              >
                <div
                  className="display-ref-serial"
                  style={{color: kindColor(refEvent.kind)}}
                >
                  {kindGroup(refEvent.kind).group}・
                  {KIND_LABEL[refEvent.kind] ?? refEvent.kind}
                </div>
                {refPanelRows(refEvent).map(row => (
                  <div
                    key={`${row.label}-${row.en}`}
                    className="display-ref-row"
                  >
                    <span>
                      {row.label} <small>{row.en}</small>
                    </span>
                    <strong
                      className={[
                        row.size === 'region'
                          ? 'display-ref-region'
                          : row.size === 'time'
                            ? 'display-ref-time'
                            : row.size === 'medium'
                              ? 'display-ref-medium'
                              : '',
                        // 🖥️ 長い文字列値はフォントを落として
                        // 意味の切れ目で折れるようにする。
                        row.value.length > 12
                          ? 'display-ref-xlong'
                          : row.value.length > 8
                            ? 'display-ref-long'
                            : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      {refEvent.kind === 'volcano' &&
                      row.label === '噴火警戒レベル' ? (
                        <VolcanoPill level={Number(row.value)} />
                      ) : (
                        <>
                          {row.value.split(/(?<=・|、)/).map((part, i) => (
                            <span key={i}>
                              {part}
                              <wbr />
                            </span>
                          ))}
                          {row.unit && <small>{row.unit}</small>}
                        </>
                      )}
                    </strong>
                  </div>
                ))}
                <div className="display-ref-note">
                  数値・対象は公式発表を確認してください。
                </div>
              </aside>
              <div
                className="display-ref-banner generic"
                role="alert"
                style={
                  {
                    '--ref-accent': kindGroup(refEvent.kind).accent,
                  } as CSSProperties
                }
              >
                <span>{refBanner(refEvent).head}</span>
                <strong
                  className={
                    refBanner(refEvent).main.length > 64
                      ? 'display-ref-banner-xlong'
                      : refBanner(refEvent).main.length > 42
                        ? 'display-ref-banner-long'
                        : undefined
                  }
                >
                  {refBanner(refEvent).main}
                </strong>
              </div>
            </>
          )}
          {liveLayout && mapLayer === 'rain' && (
            <>
              <div className="display-ref-title">
                <strong>高解像度降水ナウキャスト</strong>
                <span>
                  {now.getFullYear()}年{now.getMonth() + 1}月{now.getDate()}日{' '}
                  {String(now.getHours()).padStart(2, '0')}:
                  {String(now.getMinutes()).padStart(2, '0')} 現在
                </span>
                {rainFrame && (
                  <span className="display-ref-chip">
                    {nowcastTimeLabel(rainFrame.validtime)}{' '}
                    {rainFrame.offsetMin === 0 ? '観測' : '予測'}
                  </span>
                )}
              </div>
              <aside
                className="display-ref-panel rain"
                aria-label="降水ナウキャスト"
              >
                <div className="display-ref-panel-head">
                  <small>最新情報</small>
                  <strong>高解像度降水ナウキャスト</strong>
                </div>
                {rainFailed || rainFrames.length === 0 ? (
                  <div className="display-ref-note">
                    雨雲データを取得できていません。気象庁の発表を確認してください。
                  </div>
                ) : (
                  <ol className="display-rain-frames">
                    {rainFrames.map(frame => (
                      <li
                        key={`${frame.basetime}-${frame.validtime}`}
                        className={
                          rainFrame && frame.validtime === rainFrame.validtime
                            ? 'active'
                            : ''
                        }
                      >
                        <strong>
                          {nowcastTimeLabel(frame.validtime)}{' '}
                          {frame.offsetMin === 0 ? '観測' : '予測'}
                        </strong>
                        <span>
                          {frame.offsetMin === 0
                            ? '観測（実況）'
                            : `+${frame.offsetMin}分予測`}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
                {rainFrames.length > 0 && rainFrames.length < 7 && (
                  <div className="display-ref-note">
                    予測フレームは取得できた分だけ表示しています。
                  </div>
                )}
                <div className="display-rain-legend" aria-label="雨量凡例">
                  <span>0</span>
                  <i />
                  <span>80 mm/h</span>
                </div>
                <div className="display-ref-note">出典: 気象庁</div>
              </aside>
            </>
          )}
        </section>

        <aside className="display-side">
          <section className="display-assistant" aria-label="状況要約">
            <div className="display-assistant-head">
              <span className={live ? 'display-live on' : 'display-live'}>
                {live ? '● 監視中' : '○ 再接続中'}
              </span>
              <span>
                全情報源 {health.ok}/{health.total} 正常
              </span>
            </div>
            <div className="display-panel-tabs" aria-label="情報パネル">
              {panelModes.map((mode, i) => (
                <button
                  key={mode}
                  type="button"
                  className={panelMode === mode ? 'active' : ''}
                  onClick={() => setPanel(i)}
                >
                  {mode}
                </button>
              ))}
            </div>
            {!loaded ? (
              <p>全情報源へ接続しています…</p>
            ) : panelMode === '状況要約' ? (
              <>
                {summary.map(line => (
                  <p key={line}>{line}</p>
                ))}
                <div
                  className="display-hourly"
                  aria-label="直近24時間の地震回数"
                >
                  {hourly.map((count, i) => (
                    <span
                      key={i}
                      style={{
                        height: `${Math.max(8, (count / Math.max(1, ...hourly)) * 100)}%`,
                      }}
                      title={`${23 - i}時間前: ${count}件`}
                    />
                  ))}
                </div>
                <div className="display-hourly-label">
                  地震回数（直近24時間・1時間ごと）
                </div>
                <svg
                  className="display-trend"
                  viewBox="0 0 100 28"
                  preserveAspectRatio="none"
                  aria-label="震度推移"
                >
                  <polyline
                    fill="none"
                    stroke="#ffb74d"
                    strokeWidth={1.6}
                    points={quakes
                      .slice(0, 20)
                      .reverse()
                      .map((q, i, arr) => {
                        const x =
                          arr.length > 1 ? (i / (arr.length - 1)) * 100 : 50;
                        const y =
                          26 - Math.min(24, intensityRank(q.maxIntensity) * 3);
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                </svg>
                <div className="display-hourly-label">震度推移（直近20件）</div>
              </>
            ) : panelMode === '警戒情報' ? (
              alerts.length ? (
                <ul className="display-alert-list">
                  {alerts.map(e => (
                    <li key={e.id}>
                      <b
                        style={{
                          color: SEVERITY_COLOR[e.severity] ?? '#fff',
                        }}
                      >
                        {KIND_LABEL[e.kind] ?? e.kind}
                      </b>{' '}
                      {e.title}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>現在、警戒情報はありません。</p>
              )
            ) : panelMode === 'その他情報' ? (
              others.length ? (
                <ul className="display-alert-list">
                  {others.map(e => (
                    <li key={e.id}>
                      <b
                        style={{
                          color: SEVERITY_COLOR[e.severity] ?? '#fff',
                        }}
                      >
                        {KIND_LABEL[e.kind] ?? e.kind}
                      </b>{' '}
                      {e.title}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>その他情報の動きはありません。</p>
              )
            ) : pointGroups.length ? (
              <ul className="display-point-list">
                {pointGroups.map(g => (
                  <li key={g.scale}>
                    <span
                      className="display-point-scale"
                      style={{
                        background: INTENSITY_COLORS[g.scale],
                        color: INTENSITY_TEXT_COLORS[g.scale],
                      }}
                    >
                      震度{g.label}
                    </span>
                    <span>{g.places.slice(0, 8).join('、')}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>観測点別震度の情報はありません。</p>
            )}
            <div className="display-source-dots" aria-label="情報源の状態">
              {sources.map(s => (
                <span
                  key={s.id}
                  className={`display-dot health-${s.health}`}
                  title={`${s.displayName}: ${s.health}`}
                />
              ))}
            </div>
          </section>

          {latestQuake ? (
            <section className="display-latest" aria-label="最新の地震">
              <div className="display-latest-head">
                <span>
                  {displayDateTime(latestQuake.occurredAt)}ごろ（
                  {elapsedText(latestQuake.occurredAt, now.getTime())}）
                </span>
                <span>
                  {latestQuake.tsunamiStatus
                    ? (labelOf(TSUNAMI_LABEL, latestQuake.tsunamiStatus) ?? '')
                    : ''}
                </span>
              </div>
              <div className="display-latest-body">
                <div
                  className="display-max-shindo"
                  style={{
                    background:
                      INTENSITY_COLORS[
                        intensityKey(latestQuake.maxIntensity) ?? '1'
                      ],
                    color:
                      INTENSITY_TEXT_COLORS[
                        intensityKey(latestQuake.maxIntensity) ?? '1'
                      ],
                  }}
                >
                  <small>最大震度</small>
                  <strong>{latestQuake.maxIntensity ?? '-'}</strong>
                </div>
                <div className="display-latest-text">
                  <div className="display-latest-region">
                    {latestQuake.region ?? latestQuake.title}
                  </div>
                  <div>
                    {depthText(latestQuake.depthKm)}{' '}
                    <strong>{magnitudeText(latestQuake) ?? ''}</strong>
                  </div>
                </div>
                <svg
                  className="display-mini-map"
                  viewBox={`0 0 ${MAP_W} ${MAP_H}`}
                  preserveAspectRatio="xMidYMid meet"
                  aria-hidden
                >
                  {prefPaths.map(p => (
                    <path
                      key={p.name}
                      d={pathOf(p.rings, miniProject)}
                      fill={
                        intensityByPref.get(p.name)
                          ? INTENSITY_COLORS[intensityByPref.get(p.name)!]
                          : '#3a444d'
                      }
                      stroke="#8fa3b5"
                      strokeWidth={2}
                    />
                  ))}
                  {miniEpicenter && (
                    <EpicenterMark
                      x={miniEpicenter.x}
                      y={miniEpicenter.y}
                      size={30}
                    />
                  )}
                </svg>
              </div>
            </section>
          ) : (
            <section className="display-latest">
              <p>地震情報はまだありません。</p>
            </section>
          )}

          <ol className="display-quake-list" aria-label="最近の地震">
            {quakes.slice(1, 5).map(q => (
              <li key={q.id}>
                <div className="display-quake-main">
                  <div className="display-quake-meta">
                    <span>{displayDateTime(q.occurredAt)}ごろ</span>
                    <strong>{magnitudeText(q) ?? ''}</strong>
                    <span>{depthText(q.depthKm)}</span>
                  </div>
                  <div className="display-quake-region">
                    {q.region ?? q.title}
                  </div>
                </div>
                <div className="display-quake-shindo">
                  <IntensityIcon value={q.maxIntensity} size={56} />
                </div>
              </li>
            ))}
          </ol>
        </aside>
      </div>

      {(() => {
        const tsunamiEvent = allEvents.find(
          e =>
            e.status === 'active' &&
            e.tsunamiStatus &&
            ['watch', 'warning', 'non-effective', 'checking'].includes(
              e.tsunamiStatus,
            ),
        );
        if (!tsunamiEvent?.tsunamiStatus) return null;
        // 🌊 live形式で参照パネルが出ている間は重複表示しない。
        if (liveLayout && (refEvent || refQuake || eew)) return null;
        return (
          <div
            className={`display-tsunami tsunami-${tsunamiEvent.tsunamiStatus}`}
            role="alert"
          >
            <strong>
              {labelOf(TSUNAMI_LABEL, tsunamiEvent.tsunamiStatus) ?? ''}
            </strong>
            <span>
              {tsunamiEvent.region ?? tsunamiEvent.title}の地震に伴う情報です。
              海岸や川の河口付近から離れてください。
            </span>
          </div>
        );
      })()}

      {liveLayout &&
        (() => {
          // ⚠️ 下部バナー: 後発地震注意情報・南海トラフ臨時情報・
          // 津波警報級を常時表示する（地震ライブ形式）。
          const banner =
            eew || refEvent
              ? null
              : (allEvents.find(
                  e =>
                    e.status === 'active' &&
                    e.kind === 'quake-advisory' &&
                    severityRankOf(e.severity) >= 3,
                ) ??
                alerts.find(e => severityRankOf(e.severity) >= 4) ??
                null);
          if (!banner) return null;
          return (
            <div className="display-live-banner" role="alert">
              <strong>{banner.title}</strong>
              <span>
                {banner.body
                  ? banner.body.slice(0, 120)
                  : '公式発表を確認してください。'}
              </span>
            </div>
          );
        })()}

      {telop && (
        <div className="display-telop" role="status">
          <span className="display-telop-kind">地震情報</span>
          <strong>
            {telop.region ?? telop.title}
            {telop.maxIntensity ? ` 最大震度${telop.maxIntensity}` : ''}
            {magnitudeText(telop) ? ` ${magnitudeText(telop)}` : ''}
          </strong>
          <span>{displayDateTime(telop.occurredAt)}ごろ</span>
        </div>
      )}

      {subtitle && (
        <div className="display-subtitle" role="status">
          {subtitle}
        </div>
      )}
      {broadcast && guideOn && !subtitle && (
        <div className="display-guide">
          {guides[guideIndex % guides.length]}
        </div>
      )}
      {layout === 'chat' && (
        <div className="display-chat-space" aria-label="コメント欄スペース">
          コメント欄
        </div>
      )}

      <footer className="display-ticker" aria-label="全種別の最新情報">
        <div className="display-ticker-track">
          {[0, 1].map(copy => (
            <span
              key={copy}
              className="display-ticker-set"
              aria-hidden={copy === 1}
            >
              {ticker.map(e => (
                <span key={`${copy}-${e.id}`} className="display-ticker-item">
                  <b style={{color: SEVERITY_COLOR[e.severity] ?? '#fff'}}>
                    {KIND_LABEL[e.kind] ?? e.kind}
                  </b>{' '}
                  {e.title}
                  <span className="display-ticker-time">
                    {' '}
                    {displayDateTime(e.occurredAt)}
                  </span>
                </span>
              ))}
            </span>
          ))}
        </div>
      </footer>

      {['standby', 'break', 'ending'].includes(screen) && (
        <div className="display-screen" role="status">
          <div className="display-screen-title">
            {screen === 'standby'
              ? 'まもなく配信開始'
              : screen === 'break'
                ? '休憩中'
                : '配信終了'}
          </div>
          <div className="display-screen-sub">
            ATLAS 地震・災害ライブは全情報源の監視を続けています。
          </div>
          <div className="display-screen-clock">{clock}</div>
        </div>
      )}
      {note && <div className="display-note">{note}</div>}
      {streamUrl && <div className="display-stream-url">{streamUrl}</div>}
      {broadcast && guideOn && (
        <div className="display-audio-status" role="status">
          警報音{sound ? 'ON' : 'OFF'}・読み上げ{voice ? 'ON' : 'OFF'}
          {(sound || voice) && !audioUnlocked
            ? '（音声はクリックで有効化）'
            : ''}
        </div>
      )}

      {eew && !liveLayout && (
        <div className="display-eew" role="alert">
          <div className="display-eew-head">緊急地震速報</div>
          <div className="display-eew-title">{eew.title}</div>
          {eew.body && <div className="display-eew-body">{eew.body}</div>}
          <div className="display-eew-note">
            強い揺れに警戒してください。数値は推定値です。
            {eew.occurredAt
              ? `（${elapsedText(eew.occurredAt, now.getTime())}）`
              : ''}
          </div>
        </div>
      )}

      {alert && !eew && (
        <div className="display-alert" role="alert">
          <span className="display-alert-kind">
            {KIND_LABEL[alert.kind] ?? alert.kind}・
            {labelOf(SEVERITY_LABEL, alert.severity) ?? alert.severity}
          </span>
          <strong>{alert.title}</strong>
          <button type="button" onClick={() => setAlert(null)}>
            閉じる
          </button>
        </div>
      )}

      {!broadcast && (
        <nav className="display-controls" aria-label="常時表示の操作">
          <button type="button" onClick={() => void goFullscreen()}>
            全画面
          </button>
          <button type="button" onClick={() => void openPip()}>
            PiP（小窓）
          </button>
          <button
            type="button"
            onClick={() => {
              const native = atlasNative();
              if (native) {
                void native.setLandscape().catch(() => undefined);
              } else {
                // 🧩 screen は demo パラメータの文字列変数。
                // ブラウザ側は window.screen を使う。
                // lock は型定義に無いため、対応ブラウザだけ
                // 任意プロパティとして読む。
                const orientation = window.screen.orientation as
                  | (ScreenOrientation & {
                      lock?: (orientation: string) => Promise<void>;
                    })
                  | undefined;
                void orientation?.lock?.('landscape').catch(() => undefined);
              }
            }}
          >
            横画面
          </button>
          <button
            type="button"
            onClick={() => {
              const native = atlasNative();
              if (native) {
                void native.setOrientationAuto().catch(() => undefined);
              } else {
                window.screen.orientation?.unlock();
              }
            }}
          >
            向き自動
          </button>
          <button
            type="button"
            onClick={() =>
              applyLayer(
                MAP_LAYERS[
                  (MAP_LAYERS.indexOf(mapLayer) + 1) % MAP_LAYERS.length
                ]!,
              )
            }
          >
            地図:{MAP_LAYER_LABEL[mapLayer]}
          </button>
          <button
            type="button"
            aria-pressed={sound}
            onClick={() => applySound(!sound)}
          >
            警報音{sound ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            aria-pressed={voice}
            onClick={() => applyVoice(!voice)}
          >
            読み上げ{voice ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard
                ?.writeText(streamTitle(quakes, level, new Date()))
                .catch(() => undefined);
            }}
          >
            配信タイトルをコピー
          </button>
          <button
            type="button"
            onClick={() => {
              const text = [
                'ATLAS 地震・災害ライブ',
                '',
                '全34種別の災害・インフラ情報を自動監視し、',
                '地震・津波・警報などを速報します。',
                '',
                '【画面の見方】',
                '・左: 震度分布図（最新地震へ自動ズーム）',
                '・右上: 状況要約／警戒情報／観測点別震度',
                '・右下: 最新地震と最近の地震リスト',
                '・下部: 全種別の最新情報ティッカー',
                '',
                '※ATLASは非公式の情報集約です。',
                '避難判断には自治体・気象庁の公式発表を確認してください。',
              ].join('\n');
              void navigator.clipboard?.writeText(text).catch(() => undefined);
            }}
          >
            概要欄をコピー
          </button>
          <a href="#/broadcast">配信画面</a>
          <a href="#/">コンソールへ戻る</a>
        </nav>
      )}
      {/* ⚙️ 設定UI。歯車はマウス停止で自動的に消え、OBSキャプチャへ
          写り込まない。優先順位はURLパラメータ＞保存設定＞既定で、
          URL指定中の項目は「URL指定中」として変更できない。 */}
      <button
        type="button"
        className={`display-settings-gear${
          cursorIdle && !settingsOpen ? ' hidden' : ''
        }`}
        aria-label="配信画面の設定"
        aria-expanded={settingsOpen}
        onClick={() => setSettingsOpen(v => !v)}
      >
        ⚙
      </button>
      {settingsOpen && (
        <section className="display-settings" aria-label="配信画面の設定">
          <header>
            <strong>配信画面の設定</strong>
            <button type="button" onClick={() => setSettingsOpen(false)}>
              閉じる
            </button>
          </header>
          <p className="display-settings-hint">
            変更は即反映され、このブラウザに保存されます。
            URLパラメータ指定がある項目はそちらが優先されます。
          </p>
          {(
            [
              ['voice', '読み上げ', voice, applyVoice],
              ['sound', '警報音', sound, applySound],
              [
                'rotate',
                'ローテーション',
                rotate,
                (v: boolean) => updateSettings({rotate: v}),
              ],
              [
                'guide',
                '案内・音声状態チップ',
                guideOn,
                (v: boolean) => updateSettings({guide: v}),
              ],
            ] as const
          ).map(([key, label, value, apply]) => (
            <label key={key} className="display-settings-row">
              <span>
                {label}
                {params.has(key) && <small>URL指定中</small>}
              </span>
              <input
                type="checkbox"
                checked={value}
                disabled={params.has(key)}
                onChange={e => apply(e.target.checked)}
              />
            </label>
          ))}
          <label className="display-settings-row">
            <span>
              天気図{params.has('weather') && <small>URL指定中</small>}
            </span>
            <select
              value={weatherSetting}
              disabled={params.has('weather')}
              onChange={e =>
                updateSettings({
                  weather: e.target.value as 'auto' | 'on' | 'off',
                })
              }
            >
              <option value="auto">自動（待機・気象系のみ）</option>
              <option value="on">常時重ねる</option>
              <option value="off">出さない</option>
            </select>
          </label>
          <label className="display-settings-row">
            <span>地図層{params.has('layer') && <small>URL指定中</small>}</span>
            <select
              value={mapLayer}
              disabled={params.has('layer')}
              onChange={e => applyLayer(e.target.value as MapLayer)}
            >
              {MAP_LAYERS.map(layer => (
                <option key={layer} value={layer}>
                  {MAP_LAYER_LABEL[layer]}
                </option>
              ))}
            </select>
          </label>
          <label className="display-settings-row">
            <span>
              画面形式{params.has('layout') && <small>URL指定中</small>}
            </span>
            <select
              value={layout}
              disabled={params.has('layout')}
              onChange={e =>
                updateSettings({
                  layout: e.target.value as BroadcastSettings['layout'],
                })
              }
            >
              {DISPLAY_LAYOUTS.map(value => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="display-settings-row">
            <span>
              テスト表示{params.has('demo') && <small>URL指定中</small>}
            </span>
            <select
              value={screen}
              disabled={params.has('demo')}
              onChange={e => {
                const value = e.target.value;
                const layer = LAYER_BY_DEMO_KIND[value] ?? 'quake';
                updateSettings(
                  params.has('layer') ? {demo: value} : {demo: value, layer},
                );
                if (!params.has('layer')) setMapLayer(layer);
              }}
            >
              <option value="">なし（実データ）</option>
              <option value="standby">待機画面</option>
              <option value="break">休憩画面</option>
              <option value="ending">終了画面</option>
              {KINDS.map(kind => (
                <option key={kind} value={kind}>
                  {KIND_LABEL[kind] ?? kind}（{kind}）
                </option>
              ))}
            </select>
          </label>
          {screen && !params.has('demo') && (
            <button
              type="button"
              className="display-settings-clear-demo"
              onClick={() => {
                // 🧪 demoに合わせて変えた地図層も震度分布へ戻す。
                if (params.has('layer')) {
                  updateSettings({demo: ''});
                } else {
                  updateSettings({demo: '', layer: 'quake'});
                  setMapLayer('quake');
                }
              }}
            >
              テスト表示を解除
            </button>
          )}
          <label className="display-settings-row">
            <span>
              メモ（上部表示）{params.has('note') && <small>URL指定中</small>}
            </span>
            <input
              type="text"
              value={note}
              disabled={params.has('note')}
              maxLength={200}
              placeholder="例: まもなく開始"
              onChange={e => updateSettings({note: e.target.value})}
            />
          </label>
          <label className="display-settings-row">
            <span>
              配信URL表示{params.has('url') && <small>URL指定中</small>}
            </span>
            <input
              type="text"
              value={streamUrl}
              disabled={params.has('url')}
              maxLength={200}
              placeholder="例: youtube.com/@…"
              onChange={e => updateSettings({url: e.target.value})}
            />
          </label>
          <label className="display-settings-row">
            <span>
              読み上げ速度{params.has('rate') && <small>URL指定中</small>}
            </span>
            <input
              type="number"
              value={voiceRate}
              disabled={params.has('rate')}
              min={0.1}
              max={10}
              step={0.1}
              onChange={e =>
                updateSettings({rate: parseVoiceRate(e.target.value)})
              }
            />
          </label>
          <button
            type="button"
            className="display-settings-reset"
            onClick={() => {
              try {
                localStorage.removeItem(SETTINGS_KEY);
              } catch {
                /* ⚙️ 保存できない環境では画面内だけ初期化する。 */
              }
              settingsRef.current = {};
              setSettings({});
              if (!params.has('voice')) setVoice(broadcast);
              if (!params.has('sound')) setSound(broadcast);
              if (!params.has('layer')) {
                setMapLayer(
                  LAYER_BY_DEMO_KIND[params.get('demo') ?? ''] ?? 'quake',
                );
              }
            }}
          >
            保存設定を初期化
          </button>
        </section>
      )}
      <div className="display-disclaimer">
        ATLASは非公式の情報集約です。避難判断には公式発表を確認してください。
      </div>
    </div>
  );
}
