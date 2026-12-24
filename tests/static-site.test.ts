import { describe, expect, it } from "vitest";
import * as live from "@/server/live";
import * as staticLive from "@/static/live";

describe("GitHub Pages용 사이트", () => {
  it("실제 API 함수를 빠짐없이 막아 둔다", () => {
    expect(Object.keys(staticLive).sort()).toEqual(Object.keys(live).sort());
    for (const call of Object.values(staticLive)) expect(call).toThrow("샘플 데이터만");
  });
});
