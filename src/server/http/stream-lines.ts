import "server-only";
import { KOBIS_LIMIT_NOTICE, LOAD_FAILED } from "@/config/notices";
import { KobisLimitError } from "@/server/kobis/call-limit";
import type { StreamEnd } from "@/types/movie";

/**
 * lines를 한 줄에 하나씩 JSON으로 보내고, 끝에 조회 시각이나 오류를 붙입니다.
 * 이미 보내기 시작한 뒤에는 상태 코드를 바꿀 수 없어 오류도 마지막 줄로 알립니다.
 */
export function streamLines<T extends object>(label: string, lines: AsyncGenerator<T>): Response {
  const encoder = new TextEncoder();
  const encode = (line: T | StreamEnd) => encoder.encode(`${JSON.stringify(line)}\n`);
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await lines.next();
        if (!done) {
          controller.enqueue(encode(value));
          return;
        }
        controller.enqueue(encode({ fetchedAt: new Date().toISOString() }));
      } catch (error) {
        console.error(`${label} 실패:`, error instanceof Error ? error.message : "알 수 없는 오류");
        const message = error instanceof KobisLimitError ? KOBIS_LIMIT_NOTICE : LOAD_FAILED;
        controller.enqueue(encode({ error: message }));
      }
      controller.close();
    },
    // 이용자가 화면을 떠나면 남은 KOBIS 요청을 보내지 않습니다.
    async cancel() {
      await lines.return(undefined);
    },
  });
  // no-transform: 압축하느라 모아 두지 않고 줄마다 바로 보내게 합니다.
  return new Response(body, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
    },
  });
}
