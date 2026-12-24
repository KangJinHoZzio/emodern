import { streamLines } from "@/server/http/stream-lines";
import { streamTrend } from "@/server/movies";

/** 이번 달 전국 일별 순위. 어느 영화를 그릴지는 화면에서 고릅니다. */
export function GET() {
  return streamLines("순위 변화 조회", streamTrend());
}
