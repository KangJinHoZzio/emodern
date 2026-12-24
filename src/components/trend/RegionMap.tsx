"use client";

import korea from "@data/map/korea.json";
import { useState } from "react";
import { REGION_STEPS, REGIONS, type RegionId } from "@/config/regions";
import { formatCount, formatTenth } from "@/lib/format";
import { regionColor } from "@/lib/trend";
import type { RegionAudience } from "@/types/movie";

/** 지도 원본에 없는 섬. 경북에 속합니다. */
const EAST_ISLANDS = [{ x: 593.9, y: 147.7 }];

/** 전국 관객수를 몰라 비중을 정할 수 없는 동안 쓰는 색 */
const NEUTRAL = REGION_STEPS[3].color;

function describe(audience: number | null | undefined, share: number | null): string {
  if (audience === undefined) return "";
  if (audience === null) return "10위 밖";
  return `${formatCount(audience)}명${share === null ? "" : ` · ${formatTenth(share)}%`}`;
}

/** regions에 아직 없는 지역은 윤곽만 그립니다. */
export default function RegionMap({
  regions,
  nationwide,
  isDone,
}: {
  regions: RegionAudience[];
  /** 전국에서 10위 밖이면 null. 이때는 다 받은 뒤 지역 합계로 비중을 계산합니다. */
  nationwide: number | null;
  isDone: boolean;
}) {
  const [active, setActive] = useState<RegionId | null>(null);
  const total = regions.reduce((sum, { audience }) => sum + (audience ?? 0), 0);
  const base = nationwide ?? (isDone ? total : null);
  const rows = REGIONS.map(({ id, name }) => {
    const audience = regions.find((region) => region.id === id)?.audience;
    const share = audience && base ? (audience / base) * 100 : null;
    const color =
      audience === undefined
        ? "var(--raised)"
        : audience === null
          ? "transparent"
          : share === null
            ? NEUTRAL
            : regionColor(share);
    return { id, name, audience, share, color };
  });
  // 받는 동안 줄이 뒤바뀌지 않게 다 받은 뒤에 많은 순서로 놓습니다.
  if (isDone) rows.sort((a, b) => (b.audience ?? -1) - (a.audience ?? -1));
  const ranked = regions.filter(({ audience }) => audience !== null).length;
  const most = Math.max(1, ...regions.map(({ audience }) => audience ?? 0));
  const picked = rows.find(({ id }) => id === active);
  // 고른 지역의 테두리가 이웃에 가리지 않게 마지막에 그립니다.
  const drawn = [...rows].sort((a, b) => Number(a.id === active) - Number(b.id === active));

  return (
    <div className="region-map">
      <div>
        <p className="region-picked" aria-live="polite">
          {picked
            ? `${picked.name} ${describe(picked.audience, picked.share)}`
            : regions.length === 0
              ? "17개 시·도"
              : ranked === 0 && isDone
                ? "10위 안에 든 지역이 없습니다"
                : `${ranked}개 지역 합계 ${formatCount(total)}명`}
        </p>
        <svg
          viewBox={`0 0 ${korea.width} ${korea.height}`}
          role="img"
          aria-label="시·도별 관객수 지도. 값은 옆 목록에 있습니다."
          onPointerLeave={() => setActive(null)}
        >
          {drawn.map(({ id, audience, color }) => (
            <g
              key={id}
              className={audience === null ? "region region-empty" : "region"}
              data-active={id === active || undefined}
              style={{ fill: color }}
              onPointerEnter={() => setActive(id)}
              onClick={() => setActive(id)}
            >
              <path d={korea.paths[id]} />
              {id === "gyeongbuk" &&
                EAST_ISLANDS.map(({ x, y }) => <circle key={x} cx={x} cy={y} r={2.5} />)}
            </g>
          ))}
        </svg>
        <ul className="region-legend">
          {REGION_STEPS.map(({ color, label }) => (
            <li key={label}>
              <span style={{ background: color }} />
              {label}
            </li>
          ))}
          <li>
            <span className="region-none" />
            10위 밖
          </li>
        </ul>
      </div>
      <ol className="region-list">
        {rows.map(({ id, name, audience, share, color }) => (
          <li
            key={id}
            data-active={id === active || undefined}
            onPointerEnter={() => setActive(id)}
            onPointerLeave={() => setActive(null)}
          >
            <span>{name}</span>
            <span className="region-bar">
              {audience != null && (
                <span style={{ width: `${(audience / most) * 100}%`, background: color }} />
              )}
            </span>
            <span className="number">{describe(audience, null)}</span>
            <span className="number region-share">
              {share === null ? "" : `${formatTenth(share)}%`}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
