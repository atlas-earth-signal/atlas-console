import {describe, test} from 'node:test';
import {expect} from 'expect';
import {KINDS} from './common.ts';
import type {EventDto} from './common.ts';
import {
  INTENSITY_COLORS,
  INTENSITY_MINI_COLORS,
  LONG_PERIOD_COLORS,
  VOLCANO_LEVEL_BG_COLORS,
  alertList,
  eewFillColor,
  eewPrefIntensity,
  intensityKeyFromP2pCode,
  KIND_GROUPS,
  LAYER_LEGEND,
  MAP_LAYERS,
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
  mergeBroadcastSettings,
  parseBroadcastSettings,
  resolveDemoScreen,
  pointInRings,
  railMagnitudeText,
  waveRadiiKm,
  dedupeQuakes,
  depthText,
  fitRange,
  hourlyQuakeCounts,
  isJapanEvent,
  JAPAN_RANGE,
  intensityKey,
  intensityPointGroups,
  kyoshinCircles,
  newYearCountdown,
  outageByPref,
  outageColor,
  pickFocus,
  prefIntensity,
  speechText,
  staleAgeText,
  summarize,
} from './display.ts';

function ev(partial: Partial<EventDto>): EventDto {
  return {
    id: 'e',
    kind: 'quake',
    title: 't',
    body: null,
    region: null,
    severity: 'info',
    status: 'active',
    magnitude: null,
    latitude: null,
    longitude: null,
    occurredAt: null,
    source: null,
    ...partial,
  };
}

describe('display mode helpers', () => {
  test('japan range covers Okinawa to offshore Hokkaido', () => {
    // 🖥️ 与那国島・沖縄本島・北海道東方沖（東経147度）が
    // 全国表示の範囲内にあること。
    for (const [lon, lat] of [
      [122.9, 24.5],
      [127.7, 26.2],
      [147.0, 43.7],
    ] as const) {
      expect(lon).toBeGreaterThanOrEqual(JAPAN_RANGE.minLon);
      expect(lon).toBeLessThanOrEqual(JAPAN_RANGE.maxLon);
      expect(lat).toBeGreaterThanOrEqual(JAPAN_RANGE.minLat);
      expect(lat).toBeLessThanOrEqual(JAPAN_RANGE.maxLat);
    }
  });

  test('far-field tsunami stays a domestic alert', () => {
    // 🌋 カムチャツカ震源の津波報は震度点を持たないが、日本向け
    // 警報として国内関連に残ること。通常の海外小地震は落ちる。
    expect(
      isJapanEvent(ev({kind: 'tsunami', latitude: 52.5, longitude: 160.0})),
    ).toBe(true);
    expect(
      isJapanEvent(ev({kind: 'quake', latitude: 52.5, longitude: 160.0})),
    ).toBe(true);
    expect(
      isJapanEvent(
        ev({
          kind: 'quake',
          latitude: -33.4,
          longitude: -70.6,
          magnitude: 6.0,
        }),
      ),
    ).toBe(false);
  });

  test('dedupeQuakes bundles the same quake from several routes', () => {
    const base = {
      region: '熊本県熊本地方',
      magnitude: 2.8,
      occurredAt: '2026-12-14T18:58:20+09:00',
    };
    const quakes = dedupeQuakes([
      ev({id: 'a', ...base}),
      ev({
        id: 'b',
        ...base,
        occurredAt: '2026-12-14T18:58:45+09:00',
        maxIntensity: '1',
        intensityPoints: [
          {pref: '熊本県', addr: '熊本市', scale: '1', isArea: false},
        ],
      }),
      ev({
        id: 'c',
        region: '八丈島東方沖',
        magnitude: 4.8,
        occurredAt: '2026-12-14T17:56:00+09:00',
      }),
      ev({id: 'd', kind: 'dam', occurredAt: '2026-12-14T19:00:00+09:00'}),
    ]);
    expect(quakes.map(q => q.id)).toEqual(['b', 'c']);
  });

  test('prefIntensity keeps the strongest scale per prefecture', () => {
    const map = prefIntensity(
      ev({
        intensityPoints: [
          {pref: '熊本県', addr: 'a', scale: '1', isArea: false},
          {pref: '熊本県', addr: 'b', scale: '3', isArea: false},
          {pref: '福岡県', addr: 'c', scale: '5弱', isArea: false},
          {pref: '佐賀県', addr: 'd', scale: 'x', isArea: false},
        ],
      }),
    );
    expect(map.get('熊本県')).toBe('3');
    expect(map.get('福岡県')).toBe('5-');
    expect(map.has('佐賀県')).toBe(false);
    expect(intensityKey('6強')).toBe('6+');
    expect(intensityKey('constructor')).toBeNull();
  });

  test('fitRange zooms to the focus and falls back to Japan', () => {
    const labels = new Map<string, [number, number]>([
      ['熊本県', [130.7, 32.8]],
    ]);
    const range = fitRange(
      ev({
        latitude: 32.7,
        longitude: 130.6,
        intensityPoints: [
          {pref: '熊本県', addr: 'a', scale: '1', isArea: false},
        ],
      }),
      labels,
    );
    expect(range.minLon).toBeLessThan(130.6);
    expect(range.maxLon).toBeGreaterThan(130.7);
    expect(range.maxLon - range.minLon).toBeGreaterThan(5);
    expect(fitRange(null, labels).maxLat).toBeGreaterThan(45);
    expect(fitRange(ev({}), labels).minLon).toBe(122.5);
  });

  test('fitRange caps the span for far-field epicentres', () => {
    const labels = new Map<string, [number, number]>([
      ['北海道', [142.0, 43.5]],
    ]);
    const range = fitRange(
      ev({
        kind: 'tsunami',
        latitude: 52.5,
        longitude: 160.0,
        intensityPoints: [
          {pref: '北海道', addr: 'a', scale: '1', isArea: false},
        ],
      }),
      labels,
    );
    expect(range.maxLon - range.minLon).toBeLessThanOrEqual(30);
    expect(range.maxLat - range.minLat).toBeLessThanOrEqual(22);
    expect(range.minLon).toBeLessThan(160.0);
    expect(range.maxLon).toBeGreaterThan(160.0);
  });

  test('pickFocus prefers recent high severity, else latest quake', () => {
    const now = Date.parse('2026-12-16T13:00:00+09:00');
    const quake = ev({
      id: 'q',
      occurredAt: '2026-12-16T12:00:00+09:00',
    });
    const warning = ev({
      id: 'w',
      kind: 'warning',
      severity: 'high',
      occurredAt: '2026-12-16T12:30:00+09:00',
    });
    expect(pickFocus([quake, warning], [quake], now)?.id).toBe('w');
    expect(pickFocus([quake], [quake], now)?.id).toBe('q');
    const old = ev({
      id: 'old',
      kind: 'warning',
      severity: 'critical',
      occurredAt: '2026-12-15T00:00:00+09:00',
    });
    expect(pickFocus([quake, old], [quake], now)?.id).toBe('q');
  });

  test('summarize reports quakes, alerts, kinds and source health', () => {
    const now = Date.parse('2026-12-16T13:00:00+09:00');
    const quake = ev({
      region: '熊本県熊本地方',
      maxIntensity: '1',
      occurredAt: '2026-12-16T12:00:00+09:00',
    });
    const lines = summarize(
      [quake],
      [quake],
      {total: 19, ok: 12, error: 5, disabled: 2},
      now,
    );
    expect(lines[0]).toContain('地震は1件');
    expect(lines[0]).toContain('震度1');
    expect(lines.join('')).toContain('19経路中12経路が正常');
    expect(lines.join('')).toContain('異常5経路');
  });

  test('hourly counts, point groups and alert list', () => {
    const now = Date.parse('2026-12-16T13:30:00+09:00');
    const counts = hourlyQuakeCounts(
      [
        ev({occurredAt: '2026-12-16T13:10:00+09:00'}),
        ev({occurredAt: '2026-12-16T12:10:00+09:00'}),
        ev({occurredAt: '2026-12-14T12:10:00+09:00'}),
      ],
      now,
    );
    expect(counts).toHaveLength(24);
    expect(counts[23]).toBe(1);
    expect(counts[22]).toBe(1);
    const groups = intensityPointGroups(
      ev({
        intensityPoints: [
          {pref: '熊本県', addr: '熊本市', scale: '5+', isArea: false},
          {pref: '福岡県', addr: '大牟田市', scale: '4', isArea: false},
          {pref: '熊本県', addr: '熊本市', scale: '5+', isArea: false},
        ],
      }),
    );
    expect(groups[0]).toEqual({
      scale: '5+',
      label: '5強',
      places: ['熊本市'],
    });
    const alerts = alertList(
      [
        ev({
          id: 'a',
          kind: 'warning',
          severity: 'medium',
          occurredAt: '2026-12-16T12:00:00+09:00',
        }),
        ev({
          id: 'b',
          kind: 'quake',
          severity: 'high',
          occurredAt: '2026-12-16T12:30:00+09:00',
        }),
      ],
      now,
    );
    expect(alerts.map(e => e.id)).toEqual(['a']);
  });

  test('countdown and depth text', () => {
    expect(newYearCountdown(new Date(2026, 11, 31, 23, 59, 0))).toContain(
      '0日 0時間 1分 0秒',
    );
    expect(depthText(5)).toBe('深さごく浅い');
    expect(depthText(42.4)).toBe('深さ42km');
    expect(depthText(null)).toBe('');
  });
});

describe('speechText', () => {
  test('normalizes units, abbreviations and intensity', () => {
    const out = speechText(
      'ATLASからお知らせです。震度5弱、M6.1、深さ10km、EEW【警戒レベル 緑・低】',
    );
    expect(out).toContain('アトラス');
    expect(out).toContain('しんどごじゃく');
    expect(out).toContain('マグニチュード6.1');
    expect(out).toContain('10キロメートル');
    expect(out).toContain('緊急地震速報');
    expect(out).not.toContain('【');
  });
  test('truncates long text to first sentences', () => {
    const out = speechText('一文目です。二文目です。三文目です。四文目です。');
    expect(out).toBe('一文目です。二文目です。三文目です。');
  });
});

describe('outage map helpers', () => {
  test('aggregates outage households by prefecture', () => {
    const map = outageByPref([
      ev({
        kind: 'power-outage',
        status: 'active',
        region: '千葉県千葉市',
        title: '停電情報 千葉県千葉市',
        body: '約1,200軒が停電しています',
      }),
      ev({
        kind: 'power-outage',
        status: 'active',
        region: '千葉県船橋市',
        title: '停電情報',
        body: '約300戸',
      }),
      ev({
        kind: 'power-outage',
        status: 'recovered',
        region: '東京都',
        title: '復旧',
        body: '約999軒',
      }),
    ]);
    expect(map.get('千葉県')).toEqual({households: 1500, count: 2});
    expect(map.has('東京都')).toBe(false);
    expect(outageColor(50)).toBe('#FFF3B0');
    expect(outageColor(500)).toBe('#FFD60A');
    expect(outageColor(1500)).toBe('#FF9500');
    expect(outageColor(15000)).toBe('#E00000');
  });
  test('kyoshin circles grow with magnitude', () => {
    const small = kyoshinCircles(4, 10);
    const big = kyoshinCircles(7, 10);
    expect(big[0]!.radiusDeg).toBeGreaterThan(small[0]!.radiusDeg);
    expect(big).toHaveLength(4);
  });
});

describe('reference design palette and helpers', () => {
  test('intensity palette matches the reference icons', () => {
    expect(INTENSITY_COLORS).toEqual({
      '1': '#406070',
      '2': '#2070E0',
      '3': '#00B8B8',
      '4': '#FFFF60',
      '5-': '#FFB000',
      '5+': '#FF8000',
      '6-': '#E00000',
      '6+': '#A00000',
      '7': '#900090',
    });
    expect(INTENSITY_MINI_COLORS['7']).toBe('#111111');
    expect(LONG_PERIOD_COLORS[4]).toBe('#900020');
    expect(VOLCANO_LEVEL_BG_COLORS[5]).toBe('#6010A0');
  });
  test('eew areaScales aggregate to prefecture max intensity', () => {
    const map = eewPrefIntensity(
      ev({
        kind: 'eew',
        areaScales: [
          {
            pref: '熊本県',
            name: 'a',
            scale: 45,
            scaleTo: null,
            lgFrom: 1,
            lgTo: 1,
          },
          {
            pref: '熊本県',
            name: 'b',
            scale: 70,
            scaleTo: null,
            lgFrom: 4,
            lgTo: 4,
          },
          {
            pref: '福岡県',
            name: 'c',
            scale: 99,
            scaleTo: null,
            lgFrom: null,
            lgTo: null,
          },
        ],
      }),
    );
    expect(map.get('熊本県')).toBe('7');
    expect(map.has('福岡県')).toBe(false);
    expect(intensityKeyFromP2pCode(55)).toBe('6-');
    expect(intensityKeyFromP2pCode(99)).toBeNull();
  });
  test('wave radii grow with elapsed time and respect depth', () => {
    expect(waveRadiiKm(0, 10)).toEqual({pKm: 0, sKm: 0});
    const r = waveRadiiKm(60, 10);
    expect(r.pKm).toBeGreaterThan(r.sKm);
    expect(r.sKm).toBeGreaterThan(200);
    expect(waveRadiiKm(10, 100).pKm).toBe(0);
  });
  test('kind colors and quake banner text', () => {
    expect(kindColor('warning')).toBe('#ffd60a');
    expect(kindColor('volcano')).toBe('#c792ff');
    expect(kindColor('quake')).toBe('#ffffff');
    const text = quakeBannerText(
      ev({
        region: '熊本県天草・芦北地方',
        magnitude: 2.5,
        depthKm: 10,
        maxIntensity: '1',
        occurredAt: '2026-12-17T01:01:00+09:00',
      }),
    );
    expect(text).toContain('熊本県天草・芦北地方を震源とする地震がありました');
    expect(text).toContain('地震の規模はM2.5');
  });
  test('nowcast frames pick observation and +10min forecast steps', () => {
    const observed = [
      {basetime: '20261223050000', validtime: '20261223050000'},
      {basetime: '20261223045500', validtime: '20261223045500'},
    ];
    const forecast = [5, 10, 20, 30, 40, 50, 60].map(min => ({
      basetime: '20261223050000',
      validtime: `2026122305${String(min).padStart(2, '0')}00`.replace(
        '056000',
        '060000',
      ),
    }));
    const frames = nowcastFrames(observed, forecast);
    expect(frames.map(f => f.offsetMin)).toEqual([0, 10, 20, 30, 40, 50, 60]);
    expect(nowcastTimeLabel('20261223050000')).toBe('14:00');
    expect(nowcastFrames(observed, null)).toHaveLength(1);
    expect(nowcastFrames(null, forecast)).toEqual([]);
    // 🌦️ 実況と予報の基準時刻がずれても予報を落とさない。
    const shifted = nowcastFrames(
      [{basetime: '20261223050500', validtime: '20261223050500'}],
      forecast,
    );
    expect(shifted.map(f => f.offsetMin)).toEqual([0, 10, 20, 30, 40, 50, 60]);
  });
  test('panel rows dedupe same values and hide severity when rich', () => {
    const warning = refPanelRows(
      ev({
        kind: 'warning',
        title: '大雨警報',
        phenomena: ['大雨警報', '洪水警報'],
        detailAreas: ['熊本県熊本地方'],
        region: '熊本県熊本地方',
        severity: 'high',
        status: 'active',
        occurredAt: '2026-12-23T14:05:00+09:00',
      }),
    );
    expect(warning.filter(r => r.value === '熊本県熊本地方')).toHaveLength(1);
    expect(warning.map(r => r.label)).not.toContain('重要度');
    expect(warning.map(r => r.label)).not.toContain('状態');
    // 🖥️ 主指標が少ない種別では重要度・状態を補完として出す。
    const sparse = refPanelRows(
      ev({
        kind: 'outlook',
        title: '天候見通し',
        region: '九州北部地方',
        severity: 'info',
        status: 'active',
        occurredAt: '2026-12-23T14:05:00+09:00',
      }),
    );
    expect(sparse.map(r => r.label)).toContain('重要度');
    expect(kindShortLabel('warning')).toBe('気象警報');
    expect(
      targetPrefectures(
        ev({kind: 'warning', title: '警報', region: '熊本県熊本地方'}),
      ).has('熊本県'),
    ).toBe(true);
  });
  test('typhoon range includes the mainland context', () => {
    const range = fitRange(
      ev({kind: 'typhoon', latitude: 28.5, longitude: 129.5}),
      new Map(),
    );
    expect(range.maxLat).toBeGreaterThan(33);
    expect(range.maxLon - range.minLon).toBeGreaterThan(11);
  });
  test('outage households field wins over body text', () => {
    const map = outageByPref([
      ev({
        kind: 'power-outage',
        status: 'active',
        region: '京都府舞鶴市',
        title: '停電情報',
        body: '約999軒',
        households: 43560,
        previousHouseholds: null,
        companyName: '関西電力送配電',
        municipality: '舞鶴市',
      }),
    ]);
    expect(map.get('京都府')).toEqual({households: 43560, count: 1});
  });
});

describe('all-kind reference design', () => {
  test('classification covers all 34 kinds', () => {
    expect(KINDS).toHaveLength(34);
    for (const kind of KINDS) {
      expect(KIND_GROUPS[kind]).toBeDefined();
      expect(kindColor(kind)).toMatch(/^#/);
      expect(kindGroup(kind).accent).toMatch(/^#/);
    }
    expect(kindColor('warning')).toBe('#ffd60a');
    expect(kindColor('volcano')).toBe('#c792ff');
    expect(kindColor('tsunami')).toBe('#7fd4ff');
    expect(kindColor('evacuation')).toBe('#ffb74d');
    expect(kindColor('quake')).toBe('#ffffff');
    expect(kindColor('unknown-kind')).toBe('#ffffff');
  });
  test('panel rows extract main metrics without fabrication', () => {
    const tsunami = refPanelRows(
      ev({
        kind: 'tsunami',
        title: '津波警報',
        body: '予想される津波の高さは最大3mです。到達予想は14時20分です。',
        region: '熊本県沿岸',
        tsunamiStatus: 'warning',
        occurredAt: '2026-12-23T14:05:00+09:00',
      }),
    );
    expect(tsunami.map(r => r.value)).toContain('3');
    expect(tsunami.map(r => r.value)).toContain('14時20分');
    const typhoon = refPanelRows(
      ev({
        kind: 'typhoon',
        title: '台風情報',
        body: '中心気圧945hPa、最大風速45m/sで北東へ時速25kmで進んでいます。',
        region: '奄美地方の南',
      }),
    );
    expect(typhoon.map(r => r.value)).toEqual(
      expect.arrayContaining(['945', '45', '北東へ時速25km']),
    );
    const evacuation = refPanelRows(
      ev({
        kind: 'evacuation',
        title: '避難指示',
        body: '警戒レベル4。対象は12,340世帯、28,900人です。',
        region: '熊本市',
      }),
    );
    expect(evacuation.map(r => r.value)).toEqual(
      expect.arrayContaining(['4', '12,340', '28,900']),
    );
    const volcano = refPanelRows(
      ev({
        kind: 'volcano',
        title: '桜島',
        body: '噴火警戒レベル3（入山規制）です。',
        region: '桜島',
      }),
    );
    expect(volcano[0]).toMatchObject({label: '噴火警戒レベル', value: '3'});
    // 💡 値が無い種別でも地域・重要度だけで行が作れること。
    for (const kind of KINDS) {
      const rows = refPanelRows(
        ev({kind, title: 't', region: '熊本県', severity: 'medium'}),
      );
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every(r => r.value !== 'NaN')).toBe(true);
    }
  });
  test('eew fill colors follow the reference legend', () => {
    expect(eewFillColor('1')).toBe('#406070');
    expect(eewFillColor('2')).toBe('#2070E0');
    expect(eewFillColor('3')).toBe('#7FE3C0');
    expect(eewFillColor('4')).toBe('#FFF3B0');
    for (const scale of ['5-', '5+', '6-', '6+', '7']) {
      expect(eewFillColor(scale)).toBe('#E00000');
    }
    expect(eewFillColor(null)).toBeNull();
    expect(eewFillColor('9')).toBeNull();
  });
  test('panel rows prefer structured DTO fields over body text', () => {
    const typhoon = refPanelRows(
      ev({
        kind: 'typhoon',
        title: '台風情報',
        body: '中心気圧999hPa、最大風速10m/sです。',
        region: '奄美地方の南',
        typhoonNumber: 10,
        centralPressureHpa: 945,
        maxWindSpeedMs: 45,
        maxGustSpeedMs: 65,
      }),
    );
    expect(typhoon.map(r => r.value)).toEqual(
      expect.arrayContaining(['第10号', '945', '45', '65']),
    );
    expect(typhoon.map(r => r.value)).not.toContain('999');
    const tsunami = refPanelRows(
      ev({
        kind: 'tsunami',
        title: '津波警報',
        body: '高さは最大1mです。',
        region: '熊本県沿岸',
        tsunamiStatus: 'warning',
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
      }),
    );
    expect(tsunami.map(r => r.value)).toEqual(
      expect.arrayContaining(['3m', '14時20分', '熊本県天草・芦北沿岸']),
    );
    const river = refPanelRows(
      ev({
        kind: 'river',
        title: '水位情報',
        region: '熊本県球磨川',
        riverName: '球磨川',
        stationName: '人吉',
        riverLevelM: 3.8,
        floodDangerLevelM: 4.2,
        riverState: '上昇中',
      }),
    );
    expect(river.map(r => r.value)).toEqual(
      expect.arrayContaining(['球磨川', '人吉', '3.80', '4.20', '上昇中']),
    );
    const fdma = refPanelRows(
      ev({
        kind: 'fdma-report',
        title: '消防庁情報',
        region: '熊本県',
        reportNumber: 3,
        damageTotals: {
          deaths: 0,
          missing: 1,
          injuredTotal: 12,
          housesTotal: 34,
        },
      }),
    );
    expect(fdma.map(r => r.value)).toEqual(
      expect.arrayContaining(['3', '0', '1', '12', '34']),
    );
    // 💡 nullの構造化フィールドでは行を作らない。
    const empty = refPanelRows(
      ev({
        kind: 'dam',
        title: 'ダム情報',
        region: '市房ダム',
        damStorageRatePercent: null,
        damInflowM3s: null,
      }),
    );
    expect(empty.map(r => r.label)).not.toContain('貯水率');
    expect(empty.map(r => r.label)).not.toContain('流入量');
  });
  test('road restriction rows show structured specs, nulls omitted', () => {
    // 🚧 全項目そろった道路規制は諸元8項目を全部出す（対象地域・
    // 発表時刻は行数上限で落ちる）。延長は渋滞長と表示しない。
    const full = refPanelRows(
      ev({
        kind: 'road-closure',
        title: '国道57号 通行止め',
        region: '熊本県国道57号',
        occurredAt: '2026-12-23T14:05:00+09:00',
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
      }),
    );
    expect(full.map(r => r.label)).toEqual([
      '規制種別',
      '路線',
      '区間',
      '方向',
      '原因',
      '規制延長',
      '開始',
      '解除予定',
    ]);
    expect(full.map(r => r.value)).toEqual([
      '全面通行止め',
      '国道57号',
      '熊本市〜大津町',
      '上下線',
      '土砂崩れ',
      '12.3',
      '12/23 09:00',
      '12/24 17:00',
    ]);
    expect(full.find(r => r.label === '規制延長')?.unit).toBe('km');
    expect(full.map(r => r.label)).not.toContain('渋滞長');
    // 🚧 null項目は行を作らず、区間は始点〜終点で補う。
    // 不正な日時・0以下の延長も出さない。
    const sparse = refPanelRows(
      ev({
        kind: 'traffic-anomaly',
        title: '交通異常 九州自動車道',
        region: '九州自動車道',
        roadName: '九州自動車道',
        roadSection: null,
        roadSectionStart: '熊本IC',
        roadSectionEnd: '植木IC',
        roadCause: '事故',
        roadDirection: null,
        roadRestrictionType: null,
        roadSectionLengthKm: 0,
        restrictionStartedAt: 'not-a-date',
        restrictionScheduledEndAt: null,
      }),
    );
    expect(sparse.map(r => r.label)).toEqual(
      expect.arrayContaining(['路線', '区間', '原因']),
    );
    expect(sparse.find(r => r.label === '区間')?.value).toBe('熊本IC〜植木IC');
    expect(sparse.find(r => r.label === '原因')?.value).toBe('事故');
    for (const label of ['規制種別', '方向', '規制延長', '開始', '解除予定']) {
      expect(sparse.map(r => r.label)).not.toContain(label);
    }
  });
  test('title, banner and layer legends cover every kind and layer', () => {
    expect(
      refTitle(ev({kind: 'tsunami', tsunamiStatus: 'watch', title: 'x'})),
    ).toBe('津波注意報');
    for (const kind of KINDS) {
      const e = ev({
        kind,
        title: 'タイトル',
        body: '説明文です。次の文です。',
        region: '熊本県',
      });
      expect(refTitle(e).length).toBeGreaterThan(0);
      expect(refBanner(e).head.length).toBeGreaterThan(0);
      expect(refBanner(e).main).toContain('熊本県');
    }
    for (const layer of MAP_LAYERS) {
      expect(LAYER_LEGEND[layer]).toBeDefined();
    }
    expect(LAYER_LEGEND.volcano).toHaveLength(5);
    expect(LAYER_LEGEND.tsunami.length).toBeGreaterThan(0);
  });

  test('weather chart stays off quake and alert screens', () => {
    const base = {
      liveLayout: true,
      eew: false,
      mapLayer: 'quake',
      refKind: null,
      screen: '',
      weather: 'auto' as const,
    };
    // 🌋 地震画面（焦点なし・refQuake表示）では出さない。
    expect(showWeatherChart(base)).toBe(false);
    expect(showWeatherChart({...base, refKind: 'tsunami'})).toBe(false);
    expect(showWeatherChart({...base, refKind: 'volcano'})).toBe(false);
    expect(showWeatherChart({...base, eew: true, refKind: 'warning'})).toBe(
      false,
    );
    // 🌦️ 気象系の焦点と待機画面、明示指定でのみ出す。
    expect(showWeatherChart({...base, refKind: 'warning'})).toBe(true);
    expect(showWeatherChart({...base, refKind: 'typhoon'})).toBe(true);
    expect(showWeatherChart({...base, screen: 'standby'})).toBe(true);
    // 🌦️ weather=1は地震画面でも背景重ねとして出す（範囲は別判定）。
    expect(showWeatherChart({...base, weather: 'on'})).toBe(true);
    // 🌦️ weather=0は待機・気象系でも出さない。EEW・雨雲では
    // weather=1でも出さない。
    expect(
      showWeatherChart({...base, refKind: 'warning', weather: 'off'}),
    ).toBe(false);
    expect(showWeatherChart({...base, screen: 'standby', weather: 'off'})).toBe(
      false,
    );
    expect(showWeatherChart({...base, eew: true, weather: 'on'})).toBe(false);
    expect(
      showWeatherChart({...base, mapLayer: 'rain', refKind: 'warning'}),
    ).toBe(false);
  });

  test('pointInRings keeps badges on land', () => {
    const rings: [number, number][][] = [
      [
        [140, 35],
        [141, 35],
        [141, 36],
        [140, 36],
        [140, 35],
      ],
    ];
    expect(pointInRings(140.5, 35.5, rings)).toBe(true);
    expect(pointInRings(140.5, 34.5, rings)).toBe(false);
    expect(pointInRings(139.5, 35.5, rings)).toBe(false);
  });

  test('live map target follows the displayed event, not the focus', () => {
    // 🌋 実機欠陥の再現条件: 茨城県南部M3.3を表示中、別地域
    // （九州）の中重要度イベントが焦点になっても、パネルと
    // 地図範囲は地震のまま一致する。
    const quake = ev({
      id: 'ibaraki',
      kind: 'quake',
      region: '茨城県南部',
      severity: 'low',
      magnitude: 3.3,
      latitude: 36.1,
      longitude: 140.1,
    });
    const kyushu = ev({
      id: 'kyushu',
      kind: 'warning',
      region: '熊本県熊本地方',
      severity: 'medium',
      latitude: 32.8,
      longitude: 130.7,
    });
    const base = {
      liveLayout: true,
      eew: null,
      demo: null,
      alert: null,
      focus: kyushu,
      mapQuake: quake,
      mapLayer: 'quake',
    };
    const shown = pickLiveDisplay(base);
    expect(shown.refEvent).toBeNull();
    expect(shown.refQuake?.id).toBe('ibaraki');
    expect(shown.mapTarget?.id).toBe('ibaraki');
    // 🌦️ 高重要度の焦点はパネルと地図の両方を奪う（一致したまま）。
    const high = {...kyushu, severity: 'high'};
    const shownHigh = pickLiveDisplay({...base, focus: high});
    expect(shownHigh.refEvent?.id).toBe('kyushu');
    expect(shownHigh.refQuake).toBeNull();
    expect(shownHigh.mapTarget?.id).toBe('kyushu');
    // 🌧️ 雨雲層では表示イベントなし（地図は全国表示へ倒す）。
    const rain = pickLiveDisplay({...base, mapLayer: 'rain'});
    expect(rain.refEvent).toBeNull();
    expect(rain.refQuake).toBeNull();
    expect(rain.mapTarget).toBeNull();
    // 🖥️ live以外では判定しない（常時表示は焦点追従のまま）。
    const standard = pickLiveDisplay({...base, liveLayout: false});
    expect(standard.mapTarget).toBeNull();
  });

  test('voice rate falls back to 1 and clamps to the speech range', () => {
    expect(parseVoiceRate(null)).toBe(1);
    expect(parseVoiceRate('')).toBe(1);
    expect(parseVoiceRate('abc')).toBe(1);
    expect(parseVoiceRate('0')).toBe(1);
    expect(parseVoiceRate('-2')).toBe(1);
    expect(parseVoiceRate('1.5')).toBe(1.5);
    expect(parseVoiceRate('100')).toBe(10);
    expect(parseVoiceRate('0.01')).toBe(0.1);
  });

  test('saved broadcast settings are validated field by field', () => {
    expect(parseBroadcastSettings(null)).toEqual({});
    expect(parseBroadcastSettings('not json')).toEqual({});
    expect(parseBroadcastSettings('[1]')).toEqual({});
    expect(
      parseBroadcastSettings(
        JSON.stringify({
          voice: false,
          sound: 'yes',
          rotate: true,
          weather: 'on',
          layer: 'rain',
          layout: 'vertical',
          note: 'メモ',
          url: 'example.com',
          demo: 'eew',
          rate: 100,
        }),
      ),
    ).toEqual({
      voice: false,
      rotate: true,
      weather: 'on',
      layer: 'rain',
      layout: 'vertical',
      note: 'メモ',
      url: 'example.com',
      demo: 'eew',
      rate: 10,
    });
    // ⚙️ 未知の層・形式・demoは落とし、他項目は残す。
    expect(
      parseBroadcastSettings(
        JSON.stringify({
          layer: 'nope',
          layout: 'nope',
          demo: 'nope',
          guide: false,
        }),
      ),
    ).toEqual({guide: false});
  });

  test('rail magnitude is one line without type suffix', () => {
    expect(railMagnitudeText({magnitude: 4.9})).toBe('M4.9');
    expect(railMagnitudeText({magnitude: 5})).toBe('M5.0');
    expect(railMagnitudeText({magnitude: null})).toBe('');
  });
});

// 🧪 demo永続化の仕様固定。localStorage自体はDOM依存のため、
// 保存（マージ→JSON化）と再読み込み（検証付き読み取り→解決）の
// 往復で、設定UI・解除ボタン・URL優先の挙動を固定する。
describe('broadcast demo settings persistence', () => {
  test('demo chosen in settings is saved and restored after reload', () => {
    // ⚙️ 設定UIの選択はdemoと種別に合う地図層をまとめて保存する。
    const saved = mergeBroadcastSettings(
      {voice: false},
      {demo: 'tsunami', layer: 'tsunami'},
    );
    const reloaded = parseBroadcastSettings(JSON.stringify(saved));
    expect(reloaded).toEqual({
      voice: false,
      demo: 'tsunami',
      layer: 'tsunami',
    });
    expect(resolveDemoScreen(null, reloaded)).toBe('tsunami');
    // 🧪 全34種別と待機・休憩・終了画面が保存・復元できる。
    for (const demo of [...KINDS, 'standby', 'break', 'ending']) {
      const roundTrip = parseBroadcastSettings(
        JSON.stringify(mergeBroadcastSettings({}, {demo})),
      );
      expect(resolveDemoScreen(null, roundTrip)).toBe(demo);
    }
  });

  test('clearing demo removes the saved value itself', () => {
    // 🧪 解除ボタンはdemoを空文字にし、地図層も震度分布へ戻す。
    const cleared = mergeBroadcastSettings(
      {voice: false, demo: 'tsunami', layer: 'tsunami'},
      {demo: '', layer: 'quake'},
    );
    expect(cleared).toEqual({voice: false, layer: 'quake'});
    expect(JSON.stringify(cleared)).not.toContain('"demo"');
    // ⚙️ 再読み込み後も実データのままで、解除前へ戻らない。
    const reloaded = parseBroadcastSettings(JSON.stringify(cleared));
    expect(resolveDemoScreen(null, reloaded)).toBe('');
    // 🧪 「なし（実データ）」選択だけでも保存値は消える。
    expect(mergeBroadcastSettings({demo: 'eew'}, {demo: ''})).toEqual({});
    // ⚙️ 旧形式で保存された空文字も「なし」として復元される。
    expect(resolveDemoScreen(null, parseBroadcastSettings('{"demo":""}'))).toBe(
      '',
    );
  });

  test('URL demo overrides the saved demo without rewriting it', () => {
    const settings = {demo: 'eew'};
    expect(resolveDemoScreen('quake', settings)).toBe('quake');
    // 🧪 ?demo=（空文字）は保存設定を残したまま実データを出す。
    expect(resolveDemoScreen('', settings)).toBe('');
    // 🧪 不正な種別名もURL指定として優先される（画面側では
    // テスト表示にならず実データが出る）。
    expect(resolveDemoScreen('nope', settings)).toBe('nope');
    expect(settings).toEqual({demo: 'eew'});
  });

  test('removing URL demo falls back to the saved demo', () => {
    const settings = parseBroadcastSettings('{"demo":"standby"}');
    expect(resolveDemoScreen('eew', settings)).toBe('eew');
    // 🧪 URLから外すと解除にはならず、保存されていた表示へ戻る。
    expect(resolveDemoScreen(null, settings)).toBe('standby');
    expect(resolveDemoScreen(null, {})).toBe('');
  });

  test('invalid saved demo is dropped on reload, other settings stay', () => {
    const reloaded = parseBroadcastSettings(
      JSON.stringify({demo: 'nope', voice: false}),
    );
    expect(reloaded).toEqual({voice: false});
    expect(resolveDemoScreen(null, reloaded)).toBe('');
  });
});

describe('staleAgeText', () => {
  test('fresh or unknown data shows no stale label', () => {
    expect(staleAgeText(null, 1_000_000)).toBeNull();
    expect(staleAgeText(1_000_000, 1_000_000)).toBeNull();
    expect(staleAgeText(1_000_000, 1_090_000)).toBeNull();
  });

  test('stale data carries the age of the last successful fetch', () => {
    expect(staleAgeText(0, 91_000)).toBe('更新停止中（最終取得 1分前）');
    expect(staleAgeText(0, 59 * 60_000)).toBe('更新停止中（最終取得 59分前）');
    expect(staleAgeText(0, 60 * 60_000)).toBe('更新停止中（最終取得 1時間前）');
    expect(staleAgeText(0, 125 * 60_000)).toBe(
      '更新停止中（最終取得 2時間5分前）',
    );
    expect(staleAgeText(0, 49 * 3_600_000)).toBe(
      '更新停止中（最終取得 2日前）',
    );
  });
});
