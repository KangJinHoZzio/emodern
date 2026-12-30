"use client";

import { type ReactNode, useState } from "react";
import { BoxOfficeTable } from "@/components/BoxOfficeTable";
import { SourceSection } from "@/components/SourceSection";
import {
  LIVE_NOTICE,
  LOAD_FAILED,
  PREVIOUS_DAY_NOTICE,
  SCREEN_LIMIT_NOTICE,
} from "@/config/notices";
import { formatBasis, previousDayInKorea } from "@/lib/dates";
import type { BoxOfficeEntry, Fetched } from "@/types/movie";

/** GitHub Pages에는 서버가 없어 다른 곳의 주소를 씁니다(next.config.ts). 빈 값이면 버튼을 숨깁니다. */
const API = process.env.NEXT_PUBLIC_BOX_OFFICE_API ?? "/api/box-office";

type State =
  | { status: "sample"; error?: string }
  | { status: "loading" }
  | { status: "live"; result: Fetched<BoxOfficeEntry[]> };

/**
 * 샘플 박스오피스(children)를 보여주다가 버튼을 누를 때만 실제 순위로 바꿉니다.
 * 가상 포스터와 실제 순위가 섞이지 않도록 children 전체를 바꿔 끼웁니다.
 */
export function LiveBoxOffice({ title, children }: { title: string; children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "sample" });

  async function load() {
    setState({ status: "loading" });
    try {
      const response = await fetch(API, { cache: "no-store" });
      const body = (await response.json()) as Fetched<BoxOfficeEntry[]> | { error: string };
      setState(
        "error" in body
          ? { status: "sample", error: body.error }
          : { status: "live", result: body },
      );
    } catch {
      setState({ status: "sample", error: LOAD_FAILED });
    }
  }

  const isLive = state.status === "live";
  const isLoading = state.status === "loading";
  return (
    <div data-live={isLive || undefined}>
      <div className="title-row">
        <h1>{title}</h1>
        {API && (
          <button
            type="button"
            className={isLive ? "button-quiet" : undefined}
            aria-disabled={isLoading}
            onClick={() => {
              if (isLive) setState({ status: "sample" });
              else if (!isLoading) void load();
            }}
          >
            {isLive ? "샘플로 돌아가기" : isLoading ? "조회하는 중입니다" : "실제 박스오피스 조회하기"}
          </button>
        )}
      </div>
      <p className="live-status" role="status">
        {isLive && LIVE_NOTICE}
        {state.status === "sample" && state.error && `${state.error.replace(/\.$/, "")}. 샘플 데이터를 계속 보여줍니다.`}
      </p>
      {isLive ? <LiveTable result={state.result} /> : children}
    </div>
  );
}

function LiveTable({ result: { data, baseDate, fetchedAt } }: { result: Fetched<BoxOfficeEntry[]> }) {
  return (
    <SourceSection source="kobis" isSample={false}>
      <p>
        {formatBasis(baseDate, fetchedAt)}. {PREVIOUS_DAY_NOTICE}
      </p>
      <BoxOfficeTable
        entries={data}
        baseDate={baseDate ?? previousDayInKorea(new Date(fetchedAt))}
        isLinked={false}
      />
      <p className="credit">{SCREEN_LIMIT_NOTICE}</p>
    </SourceSection>
  );
}
