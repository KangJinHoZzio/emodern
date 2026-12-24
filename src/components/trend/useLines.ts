import { useEffect, useRef, useState } from "react";
import { type MovieApi, requestMovieApi } from "@/components/movie-api";
import { LOAD_FAILED } from "@/config/notices";
import type { StreamEnd } from "@/types/movie";

interface Lines<T> {
  lines: T[];
  /** 모두 받은 시각. 받는 중이면 null */
  fetchedAt: string | null;
  error: string | null;
}

const EMPTY = { lines: [], fetchedAt: null, error: null };

/** isStarted가 되면 조회해 응답을 줄 단위로 받는 대로 돌려줍니다. 화면을 떠나면 받기를 멈춥니다. */
export function useLines<T extends object>(
  movieCd: string,
  api: Exclude<MovieApi, "retention">,
  isStarted: boolean,
) {
  const [state, setState] = useState<Lines<T>>(EMPTY);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isStarted) return;
    const abort = new AbortController();
    setState(EMPTY);

    async function load() {
      const response = await requestMovieApi(movieCd, api, abort.signal);
      if (!response.ok || !response.body) throw new Error(`응답 ${response.status}`);
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (abort.signal.aborted) return void reader.cancel();
        // 마지막 줄 없이 끊겼으면 다 받지 못한 것입니다.
        if (done) throw new Error("응답이 중간에 끊겼습니다");
        const parts = (rest + value).split("\n");
        rest = parts.pop() ?? "";
        const received = parts.map((part) => JSON.parse(part) as T | StreamEnd);
        const last = received.at(-1);
        const isEnd = last !== undefined && ("fetchedAt" in last || "error" in last);
        const lines = (isEnd ? received.slice(0, -1) : received) as T[];
        setState((previous) => ({
          lines: [...previous.lines, ...lines],
          fetchedAt: isEnd && "fetchedAt" in last ? last.fetchedAt : null,
          error: isEnd && "error" in last ? last.error : null,
        }));
        if (isEnd) return;
      }
    }

    load().catch(() => {
      if (!abort.signal.aborted) setState((previous) => ({ ...previous, error: LOAD_FAILED }));
    });
    return () => abort.abort();
  }, [movieCd, api, isStarted, attempt]);

  return { ...state, retry: () => setAttempt((count) => count + 1) };
}

/** 요소가 화면에 한 번이라도 들어왔는지 */
export function useSeen<E extends Element>() {
  const ref = useRef<E>(null);
  const [isSeen, setIsSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setIsSeen(true);
        observer.disconnect();
      },
      { threshold: 0.2 },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, isSeen };
}
