/* 🖼️ 参照デザインのアイコン（インラインSVG） */
/* 🖼️ 震源・震度・長周期・噴火警戒レベルのアイコンを、画像
   ファイルを持たずSVGで描く。色はdisplay.tsのパレット定数を使う。
 */
import {
  INTENSITY_COLORS,
  INTENSITY_LABELS,
  INTENSITY_MINI_COLORS,
  INTENSITY_MINI_TEXT_COLORS,
  INTENSITY_TEXT_COLORS,
  LONG_PERIOD_COLORS,
  VOLCANO_LEVEL_BG_COLORS,
  intensityKey,
} from './display.ts';

/**
 * 🌋 震源マーカーの種類。通常／到達先／仮想／テスト表示。
 */
export type EpicenterVariant = 'epicenter' | 'destination' | 'virtual' | 'test';

/**
 * 🌋 地図SVGの中へ置く震源マーカー。中心座標と大きさ（半径相当）
 * を受け取り、赤×淡黄縁・発光×・ピンク輪・青輪を描き分ける。
 */
export function EpicenterMark({
  x,
  y,
  size = 16,
  variant = 'epicenter',
}: {
  x: number;
  y: number;
  size?: number;
  variant?: EpicenterVariant;
}) {
  if (variant === 'virtual' || variant === 'test') {
    const color = variant === 'test' ? '#60B0F0' : '#FF9A9A';
    return (
      <g aria-label={variant === 'test' ? 'テスト震源' : '仮想震源'}>
        <circle
          cx={x}
          cy={y}
          r={size}
          fill="none"
          stroke={color}
          strokeOpacity={0.45}
          strokeWidth={size * 0.55}
        />
        <circle
          cx={x}
          cy={y}
          r={size}
          fill="none"
          stroke={color}
          strokeWidth={Math.max(2, size * 0.22)}
        />
      </g>
    );
  }
  const d = `M${x - size},${y - size} L${x + size},${y + size} M${x + size},${y - size} L${x - size},${y + size}`;
  return (
    <g aria-label="震源">
      {variant === 'destination' && (
        <path
          d={d}
          stroke="#FFD0D0"
          strokeOpacity={0.65}
          strokeWidth={size * 0.95}
          strokeLinecap="round"
          fill="none"
        />
      )}
      <path
        d={d}
        stroke="#FFF0B0"
        strokeWidth={size * 0.72}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={d}
        stroke="#E02020"
        strokeWidth={size * 0.42}
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

/**
 * 🌋 HTML側で使う震源アイコン（単体SVG）。
 */
export function EpicenterIcon({
  variant = 'epicenter',
  size = 28,
}: {
  variant?: EpicenterVariant;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label="震源"
    >
      <EpicenterMark x={50} y={50} size={32} variant={variant} />
    </svg>
  );
}

/**
 * 🌋 震度アイコン。四角（intensity）と丸（mini）を描き分ける。
 * 不明な震度は「-」の灰色バッジにする。
 */
export function IntensityIcon({
  value,
  shape = 'square',
  size = 34,
}: {
  value: string | null | undefined;
  shape?: 'square' | 'mini';
  size?: number;
}) {
  const key = intensityKey(value);
  const label = key ? (INTENSITY_LABELS[key] ?? key) : '-';
  const short = key ? key : '-';
  if (shape === 'mini') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        role="img"
        aria-label={`震度${label}`}
      >
        <circle
          cx={50}
          cy={50}
          r={44}
          fill={key ? INTENSITY_MINI_COLORS[key] : '#546e7a'}
          stroke={key === '7' ? '#E03030' : 'none'}
          strokeWidth={key === '7' ? 6 : 0}
        />
        <text
          x={50}
          y={64}
          textAnchor="middle"
          fontSize={short.length > 1 ? 36 : 44}
          fontWeight={800}
          fill={key ? INTENSITY_MINI_TEXT_COLORS[key] : '#ffffff'}
        >
          {short}
        </text>
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={`震度${label}`}
    >
      <rect
        x={6}
        y={6}
        width={88}
        height={88}
        rx={16}
        fill={key ? INTENSITY_COLORS[key] : '#546e7a'}
      />
      <text
        x={50}
        y={66}
        textAnchor="middle"
        fontSize={short.length > 1 ? 42 : 52}
        fontWeight={800}
        fill={key ? INTENSITY_TEXT_COLORS[key] : '#ffffff'}
      >
        {short}
      </text>
    </svg>
  );
}

/**
 * 🌋 長周期地震動階級アイコン（1〜4の四角）。
 */
export function LongPeriodIcon({
  level,
  size = 34,
}: {
  level: number | null | undefined;
  size?: number;
}) {
  const valid =
    typeof level === 'number' && Object.hasOwn(LONG_PERIOD_COLORS, level);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={valid ? `長周期地震動階級${level}` : '長周期地震動階級不明'}
    >
      <rect
        x={6}
        y={6}
        width={88}
        height={88}
        rx={16}
        fill={valid ? LONG_PERIOD_COLORS[level] : '#546e7a'}
      />
      <text
        x={50}
        y={66}
        textAnchor="middle"
        fontSize={52}
        fontWeight={800}
        fill={level === 2 ? '#111111' : '#ffffff'}
      >
        {valid ? level : '-'}
      </text>
    </svg>
  );
}

/**
 * 🌋 火山ピクトグラム（噴煙＋火口の山影）。
 */
export function VolcanoPictogram({size = 22}: {size?: number}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden
      style={{verticalAlign: '-4px', marginRight: 6}}
    >
      <g fill="currentColor">
        <circle cx="50" cy="18" r="11" />
        <circle cx="36" cy="27" r="7.5" />
        <circle cx="64" cy="27" r="7.5" />
        <path d="M8 88 L38 40 L46 50 L54 50 L62 40 L92 88 Z" />
      </g>
    </svg>
  );
}

/**
 * 🌋 噴火警戒レベルのピル表示。背景色の上にピクトグラムと
 * レベル数字を重ね、淡い背景（レベル1・2）では黒文字にする。
 */
export function VolcanoPill({
  level,
  label,
}: {
  level: number | null | undefined;
  label?: string | null;
}) {
  const valid =
    typeof level === 'number' && Object.hasOwn(VOLCANO_LEVEL_BG_COLORS, level);
  const dark = level === 1 || level === 2;
  return (
    <span
      className="display-volcano-pill"
      style={{
        background: valid ? VOLCANO_LEVEL_BG_COLORS[level] : '#546e7a',
        color: dark ? '#111111' : '#ffffff',
      }}
    >
      <VolcanoPictogram />
      噴火警戒レベル{valid ? level : '-'}
      {label ? `（${label}）` : ''}
    </span>
  );
}
