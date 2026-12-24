const ENTITIES = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", " "],
]);

/** 한 번에 바꿔 두 번 풀리지 않게 합니다. 모르는 표기는 원문 그대로 둡니다. */
function decodeEntities(text: string): string {
  return text.replace(
    /&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi,
    (raw: string, decimal?: string, hex?: string, name?: string) => {
      if (name) return ENTITIES.get(name) ?? raw;
      const code = decimal ? Number(decimal) : Number.parseInt(hex ?? "", 16);
      return code <= 0x10ffff ? String.fromCodePoint(code) : raw;
    },
  );
}

/** b 태그로 강조된 글을 조각으로 나눕니다. HTML로 넣지 않고 글자로만 표시하기 위해서입니다. */
export function splitHighlights(html: string): { text: string; isMatch: boolean }[] {
  // 괄호로 묶어 나누면 홀수 번째 조각이 태그 안의 글입니다.
  return html
    .split(/<b>([\s\S]*?)<\/b>/i)
    .map((part, index) => ({ text: decodeEntities(part), isMatch: index % 2 === 1 }))
    .filter(({ text }) => text !== "");
}
