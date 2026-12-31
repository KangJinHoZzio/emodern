"use client";

import Link from "next/link";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { coverOffset, isWrapping, visibleSideCount } from "@/lib/cover-flow";

const STEP_MS = 2_000;
const MAX_SIDE_COUNT = 4;
/** 포스터가 적어도 간격이 지나치게 벌어지지 않게 하는 최소 칸 수 */
const MIN_SPREAD = 3;
/** 휴대폰에서 양옆에 보여줄 포스터 수. globals.css의 휴대폰 간격과 함께 바꾸세요. */
const PHONE_SIDE_COUNT = 2;
const SWIPE_PX = 40;

export interface Cover {
  id: string;
  title: string;
  /** 상세 화면이 없으면 비워 둡니다. */
  href?: string;
  poster: ReactNode;
}

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * 포스터가 천천히 오른쪽으로 돌아가는 커버플로우.
 * 마우스를 올리거나 키보드로 들어오면 멈추고, 동작 줄이기 설정에서는 처음부터 멈춰 있습니다.
 */
export function CoverFlow({ covers }: { covers: Cover[] }) {
  const count = covers.length;
  const [{ center, previous }, setPosition] = useState({ center: 0, previous: 0 });
  const [isPlaying, setIsPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const isHeld = isHovered || isFocused;
  const touchStartX = useRef<number | null>(null);

  const move = (step: number) =>
    setPosition({ center: (center + step + count) % count, previous: center });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setIsPlaying(false);
  }, []);

  // center가 바뀔 때마다 다시 세므로 직접 넘긴 직후에 바로 또 넘어가지 않습니다.
  useEffect(() => {
    if (!isPlaying || isHeld || count < 2) return;
    const timer = setTimeout(
      () => setPosition({ center: (center - 1 + count) % count, previous: center }),
      STEP_MS,
    );
    return () => clearTimeout(timer);
  }, [center, count, isHeld, isPlaying]);

  const sideCount = visibleSideCount(count, MAX_SIDE_COUNT);
  return (
    <div
      className="cover-flow"
      onPointerEnter={(event) => event.pointerType === "mouse" && setIsHovered(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setIsHovered(false)}
      onFocus={(event) => setIsFocused(event.target.matches(":focus-visible"))}
      onBlur={() => setIsFocused(false)}
    >
      <ul
        className="cover-stage"
        style={{ "--sides": Math.max(sideCount, MIN_SPREAD) } as CSSProperties}
        onTouchStart={(event) => {
          touchStartX.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const start = touchStartX.current;
          const end = event.changedTouches[0]?.clientX;
          if (count < 2 || start === null || end === undefined) return;
          if (Math.abs(end - start) >= SWIPE_PX) move(end > start ? -1 : 1);
        }}
      >
        {covers.map(({ id, title, href, poster }, index) => {
          const offset = coverOffset(index, center, count);
          const distance = Math.abs(offset);
          const isCenter = offset === 0;
          return (
            <li
              key={id}
              className="cover"
              data-hidden={distance > sideCount || undefined}
              data-far={distance > PHONE_SIDE_COUNT || undefined}
              data-wrapping={
                isWrapping(coverOffset(index, previous, count), offset, count) || undefined
              }
              aria-hidden={!isCenter}
              style={
                {
                  "--offset": offset,
                  "--side": Math.sign(offset),
                  zIndex: count - distance,
                } as CSSProperties
              }
            >
              {href ? (
                <Link
                  href={href}
                  aria-label={title}
                  tabIndex={isCenter ? undefined : -1}
                  draggable={false}
                >
                  {poster}
                </Link>
              ) : (
                <div className="cover-face">{poster}</div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="cover-controls">
        {count > 1 && (
          <button type="button" aria-label="이전 포스터" onClick={() => move(-1)}>
            <Icon path="M15 5l-7 7 7 7" />
          </button>
        )}
        <p aria-live={isPlaying && !isHeld ? "off" : "polite"}>{covers[center]?.title}</p>
        {count > 1 && (
          <>
            <button type="button" aria-label="다음 포스터" onClick={() => move(1)}>
              <Icon path="M9 5l7 7-7 7" />
            </button>
            <button
              type="button"
              aria-label={isPlaying ? "자동 넘김 멈추기" : "자동 넘김 시작"}
              onClick={() => setIsPlaying(!isPlaying)}
            >
              <Icon path={isPlaying ? "M9 6v12M15 6v12" : "M8 5l11 7-11 7z"} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
