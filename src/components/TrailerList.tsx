"use client";

import Image from "next/image";
import { useState } from "react";
import { asset } from "@/lib/asset";
import type { Trailer } from "@/types/movie";

/** 큰 화면 아래에 두는 섬네일 수. 이보다 많으면 채널로 가는 버튼을 보여줍니다. */
const THUMB_COUNT = 4;

/** 샘플에는 영상이 없어 YouTube 대신 직접 그린 그림을 씁니다. */
function thumbnail(trailer: Trailer, size: "hqdefault" | "mqdefault", isSample: boolean) {
  return isSample
    ? asset(`/sample/trailers/${trailer.youtubeId}.svg`)
    : `https://i.ytimg.com/vi/${trailer.youtubeId}/${size}.jpg`;
}

function PlayIcon({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="rgb(17 17 17 / 0.75)" />
      <path d="M9.5 7.5l7 4.5-7 4.5z" fill="#fff" />
    </svg>
  );
}

/** 위에 큰 예고편, 아래에 다른 공식 예고편. 누르기 전에는 YouTube 재생기를 불러오지 않습니다. */
export function TrailerList({
  trailers,
  channel,
  isSample,
}: {
  /** 첫 영상이 큰 화면에 나옵니다. */
  trailers: Trailer[];
  channel: { name: string; url: string } | null;
  isSample: boolean;
}) {
  const [playing, setPlaying] = useState<Trailer | null>(null);
  const [first, ...others] = trailers;
  if (!first) return null;
  const main = playing ?? first;
  return (
    <div className="trailer-list">
      <h3>예고편</h3>
      {playing && isSample ? (
        <div className="trailer-main">
          <Image
            src={thumbnail(playing, "hqdefault", true)}
            alt=""
            width={480}
            height={270}
            unoptimized
          />
          <p className="trailer-empty" role="status">
            샘플이라 재생할 영상이 없습니다
          </p>
        </div>
      ) : playing ? (
        <iframe
          key={playing.youtubeId}
          src={`https://www.youtube-nocookie.com/embed/${playing.youtubeId}?autoplay=1&playsinline=1`}
          title={`예고편: ${playing.name}`}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          // YouTube는 재생하는 사이트를 확인하므로 주소를 숨기면 오류 153이 납니다.
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          className="trailer-main"
          aria-label={`${first.name} 재생`}
          onClick={() => setPlaying(first)}
        >
          <Image
            src={thumbnail(first, "hqdefault", isSample)}
            alt=""
            width={480}
            height={360}
            unoptimized={isSample}
          />
          <PlayIcon size={56} />
        </button>
      )}
      <p className="credit">
        {main.name}
        {!isSample && (
          <>
            {" · "}
            <a
              href={`https://www.youtube.com/watch?v=${main.youtubeId}`}
              target="_blank"
              rel="noopener"
            >
              YouTube에서 보기
            </a>
          </>
        )}
      </p>
      {others.length > 0 && (
        <>
          <h3>공식 예고편</h3>
          <ul>
            {others.slice(0, THUMB_COUNT).map((trailer) => (
              <li key={trailer.youtubeId}>
                <button
                  type="button"
                  aria-pressed={trailer === playing}
                  onClick={() => setPlaying(trailer)}
                >
                  <span className="trailer-image">
                    <Image
                      src={thumbnail(trailer, "mqdefault", isSample)}
                      alt=""
                      width={320}
                      height={180}
                      unoptimized={isSample}
                    />
                    <PlayIcon size={32} />
                  </span>
                  <span className="trailer-name">{trailer.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {others.length > THUMB_COUNT && channel && (
        <a className="trailer-more" href={channel.url} target="_blank" rel="noopener">
          유튜브 더보기
          <span>{channel.name} 채널</span>
        </a>
      )}
    </div>
  );
}
