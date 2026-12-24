import "server-only";
import { MAX_RETRIES, REQUEST_TIMEOUT_MS, RETRY_DELAY_MS } from "@/config/api";

/** 주소, 키, 원본 오류를 담지 않습니다. Next.js가 서버 로그에 오류를 그대로 남기기 때문입니다. */
export class ApiError extends Error {
  constructor(
    service: string,
    reason: string,
    readonly retryable: boolean,
  ) {
    super(`${service} 요청 실패: ${reason}`);
    this.name = "ApiError";
  }
}

async function attempt(service: string, url: URL, init: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === "TimeoutError";
    throw new ApiError(service, isTimeout ? "시간 초과" : "연결 오류", true);
  }
  if (!response.ok) {
    throw new ApiError(
      service,
      `HTTP ${response.status}`,
      response.status === 429 || response.status >= 500,
    );
  }
  try {
    return await response.json();
  } catch {
    throw new ApiError(service, "응답을 읽을 수 없음", true);
  }
}

/**
 * 외부 API 공통 호출. 10초 제한, 일시적인 오류면 1초 뒤 1회 재시도합니다.
 * @param beforeAttempt 재시도를 포함해 실제로 요청을 보내기 직전마다 실행
 */
export async function fetchJson<T>(
  service: string,
  url: URL,
  init: RequestInit,
  beforeAttempt?: () => void,
): Promise<T> {
  for (let retries = 0; ; retries += 1) {
    beforeAttempt?.();
    try {
      return (await attempt(service, url, init)) as T;
    } catch (error) {
      if (!(error instanceof ApiError) || !error.retryable || retries >= MAX_RETRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
}
