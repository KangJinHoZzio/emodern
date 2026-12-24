"use client";

import { Player } from "@remotion/player";
import { useState } from "react";
import {
  RANK_FRAMES,
  TREND_FPS,
  TREND_FRAMES,
  TrendVideo,
  type TrendVideoProps,
} from "@/components/trend/TrendVideo";

const WIDE = { width: 1120, height: 600 };
const NARROW = { width: 720, height: 940 };
/** 넓은 화면에서 지역별 관객수와 나란히 놓을 때 */
const HALF = { width: 900, height: 900 };

function pickSize() {
  if (window.matchMedia("(max-width: 720px)").matches) return NARROW;
  return window.matchMedia("(min-width: 1081px)").matches ? HALF : WIDE;
}

/** 받은 날까지만 그리다가 자료가 더 오면 이어서 재생합니다. 동작 줄이기 설정에서는 재생하지 않고 다 그려진 순위를 보여줍니다. */
export default function TrendPlayer(props: TrendVideoProps) {
  const [{ size, isStill }] = useState(() => ({
    size: pickSize(),
    isStill: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  }));
  return (
    <Player
      component={TrendVideo}
      inputProps={props}
      durationInFrames={TREND_FRAMES}
      fps={TREND_FPS}
      compositionWidth={size.width}
      compositionHeight={size.height}
      initialFrame={isStill ? RANK_FRAMES - 1 : 0}
      autoPlay={!isStill}
      controls
      numberOfSharedAudioTags={0}
      showVolumeControls={false}
      style={{ width: "100%" }}
    />
  );
}
