import { useEffect } from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  Sequence,
  useBufferState,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { formatMonthDay } from "@/lib/dates";
import { formatCount } from "@/lib/format";
import { isWeekend, missingLabel, niceStep, toSegments } from "@/lib/trend";
import type { Trend } from "@/types/movie";

export const TREND_FPS = 30;
export const RANK_FRAMES = 6 * TREND_FPS;
export const TREND_FRAMES = RANK_FRAMES + 5 * TREND_FPS;

const RANKS = 10;
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

const COLOR = {
  text: "#f6f0e7",
  muted: "#c2ad9f",
  grid: "#4d3127",
  context: "#97796a",
  accent: "#f45b50",
  surface: "#2a1610",
};

export type TrendVideoProps = { trend: Trend; kobisMovieCd: string; openDate: string };

/** 그릴 날의 자료가 아직 오지 않았으면 재생을 멈추고 기다립니다. */
function useWait(isWaiting: boolean) {
  const buffer = useBufferState();
  useEffect(() => {
    if (!isWaiting) return;
    const { unblock } = buffer.delayPlayback();
    return unblock;
  }, [buffer, isWaiting]);
}

/** 휴대폰과 두 칸 배치에서는 좁게 줄어들므로 글자와 여백을 크게 잡습니다. */
function useLayout(dayCount: number, rightLabel: number) {
  const { width, height } = useVideoConfig();
  const isNarrow = width < 1000;
  const font = isNarrow ? 30 : 18;
  const left = isNarrow ? 84 : 64;
  const right = width - (isNarrow ? 28 : rightLabel);
  const top = isNarrow ? 250 : 130;
  const bottom = height - (isNarrow ? 130 : 88);
  return {
    width,
    height,
    isNarrow,
    font,
    left,
    right,
    top,
    bottom,
    /** 날짜 칸의 폭과 가운데 위치 */
    band: (right - left) / dayCount,
    x: (index: number) => left + ((right - left) * (index + 0.5)) / dayCount,
  };
}

type Layout = ReturnType<typeof useLayout>;

function Header({
  layout: { left, width, font, isNarrow },
  title,
  label,
  value,
}: {
  layout: Layout;
  title: string;
  label: string;
  value: string;
}) {
  const end = width - 28;
  return (
    <>
      <text x={isNarrow ? 28 : left} y={isNarrow ? 60 : 48} fill={COLOR.text} fontSize={font * 1.3} fontWeight={700}>
        {title}
      </text>
      <text
        x={isNarrow ? 28 : end}
        y={isNarrow ? 118 : 38}
        textAnchor={isNarrow ? "start" : "end"}
        fill={COLOR.muted}
        fontSize={font}
      >
        {label}
      </text>
      <text
        x={isNarrow ? 28 : end}
        y={isNarrow ? 184 : 84}
        textAnchor={isNarrow ? "start" : "end"}
        fill={COLOR.text}
        fontSize={font * 2.1}
        fontWeight={800}
      >
        {value}
      </text>
    </>
  );
}

function DateAxis({ layout: { x, bottom, font }, dates }: { layout: Layout; dates: string[] }) {
  const last = dates.length - 1;
  return dates.map((date, index) => {
    // 마지막 날과 겹치는 눈금은 뺍니다.
    if (index !== last && (index % 7 !== 0 || last - index < 4)) return null;
    const [, month, day] = date.split("-");
    return (
      <text key={date} x={x(index)} y={bottom + font * 2.2} textAnchor="middle" fill={COLOR.muted} fontSize={font}>
        {Number(month)}/{Number(day)}
      </text>
    );
  });
}

function RankScene({ trend, kobisMovieCd, openDate }: TrendVideoProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { dates, movies } = trend;
  const last = dates.length - 1;
  const layout = useLayout(dates.length, 250);
  const { width, height, left, right, top, bottom, font, isNarrow, x } = layout;
  const y = (rank: number) => top + ((bottom - top) * (rank - 1)) / (RANKS - 1);
  const lastLoaded = trend.audience.length - 1;
  const target = interpolate(frame, [0.5 * fps, 4.5 * fps], [0, last], CLAMP);
  useWait(lastLoaded < last && target >= lastLoaded);
  const progress = Math.max(0, Math.min(target, lastLoaded));
  const day = Math.floor(progress + 0.001);
  const labelOpacity = interpolate(frame, [4.5 * fps, 5 * fps], [0, 1], CLAMP);

  const own = movies.find((movie) => movie.kobisMovieCd === kobisMovieCd);
  const others = movies.filter((movie) => movie !== own);
  const rank = own?.ranks[day] ?? null;
  const next = own?.ranks[Math.min(day + 1, lastLoaded)] ?? null;
  const headRank = rank === null ? null : rank + ((next ?? rank) - rank) * (progress - day);
  const path = (points: { index: number; value: number }[]) =>
    points.map(({ index, value }, order) => `${order ? "L" : "M"}${x(index)} ${y(value)}`).join("");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
      <Header
        layout={layout}
        title={`${formatMonthDay(dates[0] ?? "")}~${formatMonthDay(dates[last] ?? "")} 순위 변화`}
        label={formatMonthDay(dates[day] ?? "")}
        value={lastLoaded < 0 ? "-" : rank === null ? missingLabel(dates[day] ?? "", openDate) : `${rank}위`}
      />
      {[1, 5, 10].map((line) => (
        <g key={line}>
          <line x1={left} x2={right} y1={y(line)} y2={y(line)} stroke={COLOR.grid} />
          <text x={left - 12} y={y(line) + font * 0.35} textAnchor="end" fill={COLOR.muted} fontSize={font}>
            {line}위
          </text>
        </g>
      ))}
      <DateAxis layout={layout} dates={dates} />
      <clipPath id="trend-rank-clip">
        <rect x={0} y={0} width={x(progress) + 1} height={height} />
      </clipPath>
      <g clipPath="url(#trend-rank-clip)" fill="none" strokeLinejoin="round" strokeLinecap="round">
        {others.flatMap((movie) =>
          toSegments(movie.ranks).map((points) => (
            <path
              key={`${movie.kobisMovieCd}-${points[0]?.index}`}
              // 하루만 순위에 든 영화도 점으로 보이게 제자리로 선을 긋습니다.
              d={points.length === 1 ? `${path(points)}h0.01` : path(points)}
              stroke={COLOR.context}
              strokeOpacity={0.45}
              strokeWidth={isNarrow ? 3 : 2}
            />
          )),
        )}
        {toSegments(own?.ranks ?? []).map((points) => (
          <g key={points[0]?.index}>
            <path d={path(points)} stroke={COLOR.surface} strokeWidth={isNarrow ? 14 : 9} />
            <path
              d={points.length === 1 ? `${path(points)}h0.01` : path(points)}
              stroke={COLOR.accent}
              strokeWidth={isNarrow ? 8 : 5}
            />
          </g>
        ))}
      </g>
      {headRank !== null && (
        <circle
          cx={x(progress)}
          cy={y(headRank)}
          r={isNarrow ? 14 : 9}
          fill={COLOR.accent}
          stroke={COLOR.surface}
          strokeWidth={3}
        />
      )}
      {!isNarrow && (
        <g opacity={labelOpacity} fontSize={font * 0.9}>
          {movies.map(({ kobisMovieCd: code, title, ranks }) => {
            const end = ranks[last];
            if (!end) return null;
            const isOwn = code === kobisMovieCd;
            return (
              <text
                key={code}
                x={right + 14}
                y={y(end) + font * 0.32}
                fill={isOwn ? COLOR.text : COLOR.muted}
                fontWeight={isOwn ? 800 : 500}
              >
                {[...title].length > 13 ? `${[...title].slice(0, 12).join("")}…` : title}
              </text>
            );
          })}
        </g>
      )}
    </svg>
  );
}

function formatAxis(value: number): string {
  return value >= 10_000 ? `${formatCount(value / 10_000)}만` : formatCount(value);
}

function AudienceScene({
  trend: { dates, audience, totalAudience },
  openDate,
}: Omit<TrendVideoProps, "kobisMovieCd">) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const last = dates.length - 1;
  useWait(audience.length < dates.length);
  const layout = useLayout(dates.length, 28);
  const { width, height, left, right, top, bottom, font, isNarrow, band, x } = layout;
  const max = Math.max(...audience.map((value) => value ?? 0), 1);
  const step = niceStep(max);
  const ceiling = Math.ceil(max / step) * step;
  const y = (value: number) => bottom - ((bottom - top) * value) / ceiling;
  /** 막대마다 시작하는 때(초) */
  const startOf = (index: number) => 0.3 + (2.8 * index) / Math.max(last, 1);
  const day = dates.findLastIndex((_, index) => frame >= startOf(index) * fps);
  const total = totalAudience.slice(0, day + 1).findLast((value) => value !== null) ?? null;
  const peak = audience.indexOf(max);
  const peakOpacity = interpolate(frame, [3.4 * fps, 3.8 * fps], [0, 1], CLAMP);
  const barWidth = Math.min(band - 3, 34);
  const legendY = height - (isNarrow ? 14 : 12);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
      <Header
        layout={layout}
        title="일별 관객수"
        label={`${formatMonthDay(dates[Math.max(day, 0)] ?? "")} 누적 관객`}
        value={total === null ? "-" : `${formatCount(total)}명`}
      />
      {Array.from({ length: Math.round(ceiling / step) + 1 }, (_, index) => index * step).map(
        (value) => (
          <g key={value}>
            <line x1={left} x2={right} y1={y(value)} y2={y(value)} stroke={COLOR.grid} />
            <text x={left - 12} y={y(value) + font * 0.35} textAnchor="end" fill={COLOR.muted} fontSize={font * 0.9}>
              {formatAxis(value)}
            </text>
          </g>
        ),
      )}
      <DateAxis layout={layout} dates={dates} />
      {dates.map((date, index) => {
        const value = audience[index];
        if (value === null || value === undefined) {
          if (date < openDate) return null;
          return (
            <text key={date} x={x(index)} y={bottom - 8} textAnchor="middle" fill={COLOR.muted} fontSize={font}>
              –
            </text>
          );
        }
        const growth = interpolate(
          frame,
          [startOf(index) * fps, (startOf(index) + 0.5) * fps],
          [0, 1],
          { ...CLAMP, easing: EASE_OUT },
        );
        const barHeight = (bottom - y(value)) * growth;
        const radius = Math.min(4, barHeight, barWidth / 2);
        const x0 = x(index) - barWidth / 2;
        const y0 = bottom - barHeight;
        return (
          <path
            key={date}
            d={`M${x0} ${bottom}V${y0 + radius}q0 ${-radius} ${radius} ${-radius}h${barWidth - radius * 2}q${radius} 0 ${radius} ${radius}V${bottom}Z`}
            fill={isWeekend(date) ? COLOR.accent : COLOR.context}
          />
        );
      })}
      {peak >= 0 && (
        <text
          x={Math.max(left + font * 3, Math.min(x(peak), right - font * 3))}
          y={y(max) - 10}
          textAnchor="middle"
          fill={COLOR.text}
          fontSize={font}
          fontWeight={700}
          opacity={peakOpacity}
        >
          {formatCount(max)}명
        </text>
      )}
      <g fontSize={font * 0.9} fill={COLOR.muted}>
        <rect x={left} y={legendY - font * 0.75} width={font * 0.8} height={font * 0.8} rx={3} fill={COLOR.accent} />
        <text x={left + font * 1.2} y={legendY}>토·일</text>
        <rect x={left + font * 5} y={legendY - font * 0.75} width={font * 0.8} height={font * 0.8} rx={3} fill={COLOR.context} />
        <text x={left + font * 6.2} y={legendY}>평일</text>
        {dates.some((date, index) => audience[index] === null && date >= openDate) && (
          <text x={left + font * 9.5} y={legendY}>– 10위 밖</text>
        )}
      </g>
    </svg>
  );
}

/** 순위 변화에 이어 일별 관객수를 보여주는 11초 장면 */
export function TrendVideo({ trend, kobisMovieCd, openDate }: TrendVideoProps) {
  return (
    <AbsoluteFill style={{ backgroundColor: COLOR.surface, fontFamily: "var(--font-body)" }}>
      <Sequence name="순위 변화" durationInFrames={RANK_FRAMES}>
        <RankScene trend={trend} kobisMovieCd={kobisMovieCd} openDate={openDate} />
      </Sequence>
      <Sequence name="일별 관객수" from={RANK_FRAMES}>
        <AudienceScene trend={trend} openDate={openDate} />
      </Sequence>
    </AbsoluteFill>
  );
}
