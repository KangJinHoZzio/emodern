"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Trailer } from "@/types/movie";

/** 지나가는 마우스에는 열지 않습니다. */
const HOVER_DELAY_MS = 250;
const PLAYER_WIDTH = 640;
const EDGE = 16;

interface Player {
  left: number;
  top: number;
  width: number;
  isMuted: boolean;
}

const clamp = (value: number, max: number) => Math.max(EDGE, Math.min(value, max));

/**
 * 섬네일에 마우스를 올리면 그 자리에 틀 없는 큰 재생기를 띄우고, 벗어나면 닫습니다.
 * 브라우저가 소리 나는 자동 재생을 막으므로 마우스로 열 때는 소리를 끄고, 누르면 소리와 함께 엽니다.
 * YouTube 규정: 재생기는 화면 안에 모두 보여야 하고, 그 위에 다른 요소를 올리면 안 됩니다.
 */
export function TrailerThumb({ trailer, title }: { trailer: Trailer; title: string }) {
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [player, setPlayer] = useState<Player | null>(null);
  const isOpen = player !== null;

  const open = (isMuted: boolean) => {
    clearTimeout(timer.current);
    if (!root.current) return;
    const { clientWidth, clientHeight } = document.documentElement;
    const thumb = root.current.getBoundingClientRect();
    const width = Math.min(PLAYER_WIDTH, clientWidth - EDGE * 2);
    const height = Math.max(200, (width * 9) / 16);
    setPlayer({
      left: clamp(thumb.left + (thumb.width - width) / 2, clientWidth - width - EDGE),
      top: clamp(thumb.top + (thumb.height - height) / 2, clientHeight - height - EDGE),
      width,
      isMuted,
    });
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!isOpen) return;
    const close = () => setPlayer(null);
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && close();
    const onPointerDown = (event: PointerEvent) =>
      !root.current?.contains(event.target as Node) && close();
    window.addEventListener("scroll", close, { passive: true });
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("scroll", close);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [isOpen]);

  return (
    <div
      ref={root}
      className="trailer-thumb"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse" && !isOpen) {
          timer.current = setTimeout(() => open(true), HOVER_DELAY_MS);
        }
      }}
      onPointerLeave={(event) => {
        clearTimeout(timer.current);
        if (event.pointerType === "mouse" && !document.fullscreenElement) setPlayer(null);
      }}
    >
      <button type="button" aria-label={`${title} 예고편 재생`} onClick={() => open(false)}>
        <Image
          src={`https://i.ytimg.com/vi/${trailer.youtubeId}/mqdefault.jpg`}
          alt=""
          width={176}
          height={99}
        />
        <svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="rgb(17 17 17 / 0.75)" />
          <path d="M9.5 7.5l7 4.5-7 4.5z" fill="#fff" />
        </svg>
      </button>
      {player && (
        <iframe
          className="trailer-popup"
          style={{ left: player.left, top: player.top, width: player.width }}
          src={`https://www.youtube-nocookie.com/embed/${trailer.youtubeId}?autoplay=1&playsinline=1${player.isMuted ? "&mute=1" : ""}`}
          title={`예고편: ${trailer.name}`}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          // YouTube는 재생하는 사이트를 확인하므로 주소를 숨기면 오류 153이 납니다.
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      )}
    </div>
  );
}
