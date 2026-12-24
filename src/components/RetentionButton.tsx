"use client";

import { useState } from "react";
import { requestMovieApi } from "@/components/movie-api";
import { LOAD_FAILED, RETENTION_BASIS, RETENTION_UNAVAILABLE } from "@/config/notices";
import { formatBasis, formatMonthDay } from "@/lib/dates";
import { formatTenth } from "@/lib/format";
import type { Retention } from "@/types/movie";

type State = { status: "idle" | "loading" } | { status: "failed"; message: string } | Retention;

function describe(state: State): string {
  switch (state.status) {
    case "idle":
      return "";
    case "loading":
      return "계산하는 중입니다";
    case "failed":
      return state.message;
    case "notReady":
      return state.readyDate
        ? `${formatMonthDay(state.readyDate)}부터 계산할 수 있습니다.`
        : "개봉일 정보가 없어 계산할 수 없습니다.";
    case "done":
      return state.percent === null
        ? `${RETENTION_UNAVAILABLE}: 14일 중 순위 밖인 날이 있습니다.`
        : `${formatTenth(state.percent)}%`;
  }
}

/** 누를 때만 /api/movies/[movieCd]/retention을 호출합니다. */
export function RetentionButton({
  movieCd,
  initial,
}: {
  movieCd: string;
  /** 아직 계산할 수 없는 영화면 그 이유, 계산할 수 있으면 null */
  initial: Extract<Retention, { status: "notReady" }> | null;
}) {
  const [state, setState] = useState<State>(initial ?? { status: "idle" });

  async function calculate() {
    setState({ status: "loading" });
    try {
      const response = await requestMovieApi(movieCd, "retention");
      const body = (await response.json()) as Retention | { error: string };
      setState("error" in body ? { status: "failed", message: body.error } : body);
    } catch {
      setState({ status: "failed", message: LOAD_FAILED });
    }
  }

  const hasValue = state.status === "done" && state.percent !== null;
  return (
    <div className="metric">
      <h3>2주차 관객 유지율</h3>
      <button
        type="button"
        onClick={calculate}
        disabled={state.status === "notReady" || state.status === "loading"}
      >
        계산하기
      </button>
      <p className={hasValue ? "result result-value" : "result"} aria-live="polite">
        {describe(state)}
      </p>
      <p className="credit">
        {RETENTION_BASIS}
        {state.status === "done" && ` · ${formatBasis(null, state.fetchedAt)}`}
      </p>
    </div>
  );
}
