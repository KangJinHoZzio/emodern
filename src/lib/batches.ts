/** size개씩 나눠 차례로 처리합니다. 결과는 items와 순서가 같습니다. */
export async function mapInBatches<T, R>(
  items: readonly T[],
  size: number,
  run: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  for (let start = 0; start < items.length; start += size) {
    results.push(...(await Promise.all(items.slice(start, start + size).map(run))));
  }
  return results;
}

/** 한꺼번에 limit개까지 처리하면서, 끝나는 대로 items 순서에 맞춰 하나씩 내보냅니다. */
export async function* mapInOrder<T, R>(
  items: readonly T[],
  limit: number,
  run: (item: T) => Promise<R>,
): AsyncGenerator<R> {
  const pending: Promise<R>[] = [];
  let next = 0;
  function fill() {
    for (const item of items.slice(next, next + limit - pending.length)) {
      const result = run(item);
      // 앞 항목이 먼저 실패해 기다리지 않게 된 요청의 오류가 처리되지 않은 채 남지 않게 합니다.
      result.catch(() => {});
      pending.push(result);
      next += 1;
    }
  }
  fill();
  while (pending[0]) {
    const result = await pending[0];
    pending.shift();
    yield result;
    fill();
  }
}
